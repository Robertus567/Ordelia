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

type Member = { m: THREE.Mesh; e: number[]; mat: number; geo: number; sh: number };
type Group = { mesh: THREE.Mesh; ms: Member[] };
const _inv = new THREE.Matrix4(), _rel = new THREE.Matrix4();
/** Matriks mesh relatif terhadap akar penggabung (pakai `_inv` yang sudah diisi): gerakan akar (karakter berjalan,
 *  kepala menoleh) bukan gerakan mesh. */
function relOf(m: THREE.Object3D) { return Array.from(_rel.multiplyMatrices(_inv, m.matrixWorld).elements); }
function setInv(root: THREE.Object3D) { _inv.copy(root.matrixWorld).invert(); }

function same(a: number[], b: ArrayLike<number>) { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-5) return false; return true; }
const matId = (m: THREE.Mesh) => (Array.isArray(m.material) ? -1 : (m.material as THREE.Material).id);
const shOf = (m: THREE.Mesh) => (m.castShadow ? 2 : 0) + (m.receiveShadow ? 1 : 0);

function eligible(m: THREE.Mesh) {
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return false;
  if (m.userData.__live || m.children.length || Array.isArray(m.material)) return false;
  const mat = m.material as THREE.Material;
  if (!mat || (m.geometry as THREE.BufferGeometry).morphAttributes.position) return false;
  return !!m.geometry.attributes.position;
}

/* Bertahap: tiap kelompok gabungan (satu material) berdiri sendiri. Bila sebagian adegan berubah (mode malam mengganti
   material lampu, pesanan baru muncul di meja), hanya kelompok yang anggotanya berubah yang dibongkar; mesh yang
   berubah lalu digabung lagi setelah diam beberapa saat, tanpa menyentuh ±1.500 mesh lain. */
export function Bake({ children, off = false }: { children: ReactNode; off?: boolean }) {
  const root = useRef<THREE.Group>(null);
  const out = useRef<THREE.Group>(null);
  const s = useRef({ f: 0, groups: [] as Group[], snap: new Map<THREE.Mesh, { e: number[]; n: number }>(), tried: 0 });

  const dissolve = (g: Group) => {
    for (const k of g.ms) { k.m.visible = true; delete k.m.userData.__bk; }
    out.current?.remove(g.mesh); g.mesh.geometry.dispose();
  };
  const unbakeAll = () => { const st = s.current; st.groups.forEach(dissolve); st.groups = []; st.snap.clear(); st.tried = 0; };
  useEffect(() => unbakeAll, []);
  useEffect(() => { if (off) unbakeAll(); }, [off]);

  /** Kumpulkan mesh yang terlihat (mesh asli yang kita sembunyikan dihitung terlihat). */
  const collect = () => {
    const list: THREE.Mesh[] = [];
    const walk = (o: THREE.Object3D) => {
      for (const c of o.children) {
        if (c === out.current || c.userData.live || c.userData.bakeRoot) continue; // penggabung bersarang mengurus dirinya sendiri
        if (!(c.visible || c.userData.__bk)) continue;
        const m = c as THREE.Mesh;
        if (m.isMesh && !m.userData.__live) list.push(m);
        walk(c);
      }
    };
    if (root.current) walk(root.current);
    return list;
  };

  const bake = (list: THREE.Mesh[]) => {
    const o = out.current!;
    const buckets = new Map<string, { mat: THREE.Material; flip: boolean; cast: boolean; recv: boolean; order: number; ms: THREE.Mesh[]; rel: THREE.Matrix4[] }>();
    for (const m of list) {
      const g = m.geometry as THREE.BufferGeometry;
      const rel = new THREE.Matrix4().multiplyMatrices(_inv, m.matrixWorld);
      const flip = rel.determinant() < 0;
      const key = [matId(m), flip ? 1 : 0, m.castShadow ? 1 : 0, m.receiveShadow ? 1 : 0, m.renderOrder, g.index ? 1 : 0, Object.keys(g.attributes).sort().join(",")].join("|");
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat: m.material as THREE.Material, flip, cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder, ms: [], rel: [] }));
      b.ms.push(m); b.rel.push(rel);
    }
    for (const b of buckets.values()) {
      if (b.ms.length < 2) continue; // satu mesh tidak perlu digabung
      const geos = b.ms.map((m, i) => {
        const g = (m.geometry as THREE.BufferGeometry).clone();
        g.morphAttributes = {};
        g.applyMatrix4(b.flip ? FLIP.clone().multiply(b.rel[i]) : b.rel[i]);
        return g;
      });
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
      const ms = b.ms.map((m) => { m.visible = false; m.userData.__bk = true; return { m, e: relOf(m), mat: matId(m), geo: m.geometry.id, sh: shOf(m) }; });
      s.current.groups.push({ mesh, ms });
    }
  };

  useFrame(() => {
    const st = s.current;
    if (off || ++st.f % EVERY || !root.current) return;
    root.current.updateMatrixWorld();
    setInv(root.current);
    const list = collect();
    const present = new Set(list);
    // 1. kelompok yang anggotanya hilang, berganti material/geometri, atau bergerak: bongkar kelompok itu saja
    st.groups = st.groups.filter((g) => {
      let ok = true;
      for (const k of g.ms) {
        const m = k.m;
        if (!present.has(m) || matId(m) !== k.mat || m.geometry.id !== k.geo || shOf(m) !== k.sh) { ok = false; continue; }
        if (!same(k.e, relOf(m))) { ok = false; m.userData.__moves = (m.userData.__moves || 0) + 1; if (m.userData.__moves >= 2) m.userData.__live = true; } // sering bergerak (pintu, lift): jangan digabung lagi
      }
      if (!ok) dissolve(g);
      return ok;
    });
    // 2. mesh lepas: hitung berapa pemeriksaan ia diam; yang bergerak terus (karakter, api lilin) tidak pernah siap
    const snap = new Map<THREE.Mesh, { e: number[]; n: number }>();
    const ready: THREE.Mesh[] = [];
    let h = 7;
    for (const m of list) {
      if (m.userData.__bk || !eligible(m)) continue;
      const e = relOf(m), prev = st.snap.get(m);
      const n = prev && same(prev.e, e) ? prev.n + 1 : 0;
      snap.set(m, { e, n });
      if (n >= SETTLE) { ready.push(m); h = (Math.imul(h, 31) + m.id) | 0; h = (Math.imul(h, 31) + matId(m)) | 0; }
    }
    st.snap = snap;
    // 3. gabungkan yang sudah tenang (sekali per himpunan; mesh tunggal per material tidak dicoba berulang)
    if (ready.length >= 2 && h !== st.tried) { st.tried = h; bake(ready); }
    if (import.meta.env.DEV && !hasBakeAncestor(root.current)) (window as any).__odBake = { meshes: list.length, merged: st.groups.reduce((a, g) => a + g.ms.length, 0), draws: st.groups.length };
  });

  return (
    <group ref={root} userData={{ bakeRoot: true }}>
      {children}
      <group ref={out} />
    </group>
  );
}

function hasBakeAncestor(o: THREE.Object3D) { for (let q = o.parent; q; q = q.parent) if (q.userData.bakeRoot) return true; return false; }
