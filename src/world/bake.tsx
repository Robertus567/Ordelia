import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* Penggabung benda diam (static batching).
   Ruang restoran tersusun dari ±2.000 mesh kecil (bola, kotak, tabung) dengan ±170 material. Menggambarnya satu per
   satu berarti ±2.000 draw call per frame: berat di laptop ber-GPU bawaan. <Bake> menggabungkan mesh diam yang
   materialnya sama menjadi satu mesh, sehingga tampilan identik tetapi draw call turun drastis.
   - Mesh asli tetap ada (disembunyikan), jadi klik/hover tetap bekerja: raycaster three.js tidak memeriksa `visible`.
   - Material dipakai bersama, jadi perubahan warna/opasitas material (cincin berdenyut, lampu malam) tetap tampil.
   - Mesh yang bergerak (karakter, api lilin, pintu) terdeteksi sendiri dan tidak ikut digabung.
   - Bila isi adegan berubah (pesanan baru, meja berganti status), gabungan dibongkar seketika lalu dibuat ulang
     setelah adegan tenang kembali. Subpohon ber-userData.live tidak pernah digabung. */

const EVERY = 12; // periksa tiap 12 frame
const SETTLE = 3; // ... dan gabung setelah 3 pemeriksaan berturut-turut tanpa perubahan
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);

type Kept = { m: THREE.Mesh; e: number[] };
const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
/** Matriks mesh relatif terhadap akar penggabung: gerakan akar (karakter berjalan, kepala menoleh) bukan gerakan mesh. */
function relOf(root: THREE.Object3D, m: THREE.Object3D) { _inv.copy(root.matrixWorld).invert(); return Array.from(_rel.multiplyMatrices(_inv, m.matrixWorld).elements); }

function same(a: number[], b: ArrayLike<number>) { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false; return true; }

function eligible(m: THREE.Mesh) {
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return false;
  if (m.userData.__live || m.children.length || Array.isArray(m.material)) return false;
  const mat = m.material as THREE.Material;
  if (!mat || (m.geometry as THREE.BufferGeometry).morphAttributes.position) return false;
  return !!m.geometry.attributes.position;
}

export function Bake({ children, off = false }: { children: ReactNode; off?: boolean }) {
  const root = useRef<THREE.Group>(null);
  const out = useRef<THREE.Group>(null);
  const s = useRef({ f: 0, sig: 0, calm: 0, baked: [] as Kept[], snap: new Map<THREE.Mesh, number[]>() });

  const unbake = () => {
    const st = s.current;
    for (const k of st.baked) { k.m.visible = true; delete k.m.userData.__bk; }
    st.baked = [];
    const o = out.current;
    if (o) for (const c of [...o.children]) { o.remove(c); (c as THREE.Mesh).geometry.dispose(); }
  };
  useEffect(() => unbake, []);
  useEffect(() => { if (off) { unbake(); s.current.sig = 0; s.current.calm = 0; } }, [off]);

  /** Kumpulkan mesh yang terlihat (mesh asli yang kita sembunyikan dihitung terlihat) dan sidik jarinya. */
  const collect = () => {
    const list: THREE.Mesh[] = [];
    let h = 7;
    const walk = (o: THREE.Object3D) => {
      for (const c of o.children) {
        if (c === out.current || c.userData.live || c.userData.bakeRoot) continue; // penggabung bersarang mengurus dirinya sendiri
        const shown = c.visible || c.userData.__bk;
        if (!shown) continue;
        const m = c as THREE.Mesh;
        if (m.isMesh && !m.userData.__live) {
          list.push(m);
          h = (Math.imul(h, 31) + m.id) | 0;
          h = (Math.imul(h, 31) + (m.geometry as THREE.BufferGeometry).id) | 0;
          h = (Math.imul(h, 31) + (Array.isArray(m.material) ? 1 : (m.material as THREE.Material).id)) | 0;
          h = (Math.imul(h, 31) + (m.castShadow ? 2 : 0) + (m.receiveShadow ? 1 : 0)) | 0;
        }
        walk(c);
      }
    };
    if (root.current) walk(root.current);
    return { list, h: h || 1 };
  };

  const bake = (list: THREE.Mesh[]) => {
    const r = root.current!, o = out.current!;
    r.updateMatrixWorld(true);
    const inv = r.matrixWorld.clone().invert();
    const buckets = new Map<string, { mat: THREE.Material; flip: boolean; cast: boolean; recv: boolean; order: number; ms: THREE.Mesh[] }>();
    for (const m of list) {
      if (!eligible(m)) continue;
      const g = m.geometry as THREE.BufferGeometry;
      const rel = inv.clone().multiply(m.matrixWorld);
      const flip = rel.determinant() < 0;
      const key = [(m.material as THREE.Material).id, flip ? 1 : 0, m.castShadow ? 1 : 0, m.receiveShadow ? 1 : 0, m.renderOrder, g.index ? 1 : 0, Object.keys(g.attributes).sort().join(",")].join("|");
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat: m.material as THREE.Material, flip, cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder, ms: [] }));
      b.ms.push(m);
    }
    const kept: Kept[] = [];
    for (const b of buckets.values()) {
      if (b.ms.length < 2) continue; // satu mesh tidak perlu digabung
      const geos: THREE.BufferGeometry[] = [];
      for (const m of b.ms) {
        const g = (m.geometry as THREE.BufferGeometry).clone();
        g.morphAttributes = {};
        const rel = inv.clone().multiply(m.matrixWorld);
        g.applyMatrix4(b.flip ? FLIP.clone().multiply(rel) : rel);
        geos.push(g);
      }
      let merged: THREE.BufferGeometry | null = null;
      try { merged = mergeGeometries(geos, false); } catch { merged = null; }
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, b.mat);
      if (b.flip) mesh.scale.set(-1, 1, 1);
      mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.renderOrder = b.order;
      mesh.raycast = () => {}; // klik tetap ditangani mesh asli
      mesh.userData.baked = true;
      o.add(mesh);
      for (const m of b.ms) { m.visible = false; m.userData.__bk = true; kept.push({ m, e: relOf(r, m) }); }
    }
    s.current.baked = kept;
  };

  useFrame(() => {
    const st = s.current;
    if (off || ++st.f % EVERY) return;
    const { list, h } = collect();
    if (h !== st.sig) {
      // isi adegan berubah: bongkar gabungan seketika agar tidak ada benda "hantu", lalu tunggu adegan tenang
      unbake();
      st.sig = h; st.calm = 0;
      st.snap = new Map(list.map((m) => [m, relOf(root.current!, m)]));
      return;
    }
    if (st.baked.length) {
      // benda yang tadinya diam ternyata bergerak (pintu, lift): keluarkan dari gabungan
      let moved = false;
      for (const k of st.baked) if (!same(k.e, relOf(root.current!, k.m))) { k.m.userData.__live = true; moved = true; }
      if (moved) { unbake(); st.sig = 0; st.calm = 0; }
      return;
    }
    if (++st.calm < SETTLE) return;
    // yang bergerak selama masa tenang (karakter, api lilin) ditandai hidup dan tidak digabung
    const still = list.filter((m) => { const e = st.snap.get(m); if (e && same(e, relOf(root.current!, m))) return true; m.userData.__live = true; return false; });
    bake(still);
    if (import.meta.env.DEV && !(root.current!.parent && hasBakeAncestor(root.current!))) (window as any).__odBake = { meshes: list.length, merged: st.baked.length, draws: out.current?.children.length };
  });

  return (
    <group ref={root} userData={{ bakeRoot: true }}>
      {children}
      <group ref={out} />
    </group>
  );
}

function hasBakeAncestor(o: THREE.Object3D) { for (let q = o.parent; q; q = q.parent) if (q.userData.bakeRoot) return true; return false; }
