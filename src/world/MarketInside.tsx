import { memo, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import type { Ingredient, IngredientCategory } from "../domain/types";
import { MARKET } from "./City";
import { useCanvasTex, SANS, SERIF } from "./tex";
import { X, Cy, S, Glow, GEO, ctex } from "./luxe";
import { Chibi, lookFor, type ChibiHandle } from "./chibi";
import type { CamPose } from "./layout";
import { RIDE } from "./rideState";

/* Pasar Rumah Kaca: aula belanja beratap kaca melengkung dengan rangka besi hijau, lantai terakota,
   kios-kios berkanopi belang, mezanin kayu bertangga lebar, kasir berupa kios bundar, dan gerobak promo.
   Kamera bergerak setinggi mata: ke lorong, ke rak produk, dan ke kasir. */

export type MarketFocus = null | { kind: "product"; id: string } | { kind: "aisle"; cat: string } | { kind: "cashier" };

const ORDER: IngredientCategory[] = ["Protein", "Sayur & buah", "Bumbu & rempah", "Bahan pokok", "Minuman", "Kemasan"];
const TONES: Record<IngredientCategory, string[]> = {
  Protein: ["#d98c7c", "#e8b9a0", "#f0e6cf", "#c96a5a"], "Sayur & buah": ["#5f9a4a", "#d24a2f", "#e2b33c", "#8bbf5a", "#f08a3a"], "Bumbu & rempah": ["#c46a3a", "#8f2f26", "#e0c493", "#6a3a22"],
  "Bahan pokok": ["#f2efe5", "#e4c58a", "#d9b070", "#c9a46a"], Minuman: ["#3b2a20", "#5e8a3c", "#f4f2ec", "#b8323e"], Kemasan: ["#e8e1d4", "#b5a789", "#d6cfc2"],
  Lainnya: ["#7a5c9e", "#d9a6b8", "#5f8fa6", "#e0c493", "#9a6a4a"],
};
/** Kategori custom (bukan bawaan) masuk ke rak "Lainnya". */
export const OTHER_AISLE = "Lainnya";
export const aisleOf = (cat: string) => (ORDER.includes(cat) ? cat : OTHER_AISLE);
export const DECK = 5.4; // tinggi lantai mezanin
const AISLE_Z0 = -15, AISLE_LEN = 11;

export interface MarketLayout {
  aisles: Record<string, CamPose>;
  levelOf: Record<string, number>;
  cats: { cat: IngredientCategory; x: number; y: number; items: Ingredient[] }[];
  products: Record<string, { x: number; y: number; z: number; cam: CamPose; level: number }>;
  cashier: CamPose;
  entrance: CamPose;
}

/** Posisi semua lorong & produk (koordinat dunia). Dipakai kamera, label, dan model. */
export function marketLayout(ingredients: Ingredient[]): MarketLayout {
  const mx = MARKET.x, mz = MARKET.z;
  const present = [...ORDER, OTHER_AISLE].filter((c) => ingredients.some((i) => aisleOf(i.category) === c));
  const half = Math.ceil(present.length / 2);
  const cats = present.map((cat, k) => {
    const level = k < half ? 0 : 1;
    const idx = level ? k - half : k;
    return { cat, x: -18 + idx * 9, y: level * DECK, items: ingredients.filter((i) => aisleOf(i.category) === cat) };
  });
  const aisles: Record<string, CamPose> = {}, levelOf: Record<string, number> = {};
  const products: MarketLayout["products"] = {};
  for (const c of cats) {
    const lv = c.y > 0 ? 1 : 0;
    levelOf[c.cat] = lv;
    aisles[c.cat] = [mx + c.x + 3.4, c.y + 1.75, mz + (lv ? -3.0 : -1.2), mx + c.x + 0.3, c.y + 1.1, mz - 11];
    c.items.forEach((it, i) => {
      const z = AISLE_Z0 + ((i + 0.5) * AISLE_LEN) / c.items.length;
      products[it.id] = { x: mx + c.x + 1.0, y: c.y + (i % 2 ? 1.3 : 2.15), z: mz + z, level: lv, cam: [mx + c.x + 4.3, c.y + 1.85, mz + z + 2.9, mx + c.x + 0.8, c.y + 1.1, mz + z - 0.3] };
    });
  }
  return { aisles, levelOf, cats, products, cashier: [mx - 1.6, 2.3, mz + 16.2, mx - 6, 1.0, mz + 10.5], entrance: [mx + 6, 2.1, mz + 15.8, mx + 3, 2.4, mz - 6] };
}

export const MarketInside = memo(function MarketInside({ ingredients, cart, onPick, night, xmas, quality }: { ingredients: Ingredient[]; cart: Record<string, number>; onPick: (i: Ingredient) => void; night: boolean; xmas: boolean; quality: "low" | "high" }) {
  const lay = useMemo(() => marketLayout(ingredients), [ingredients]);
  const inCart = Object.values(cart).reduce((a, b) => a + b, 0);
  const hi = quality === "high";
  return (
    <group position={[MARKET.x, 0, MARKET.z]}>
      <Hall night={night} xmas={xmas} />
      <Deck />
      <Stairs x={22.6} />
      {lay.cats.map((c) => <Banner key={c.cat} cat={c.cat} x={c.x} y={c.y} />)}
      {[-18, -6, 6, 18].map((x) => <HangingPlant key={x} p={[x, 7.4, 6]} />)}
      {[-12, 0, 12].map((x) => <Pendant key={x} p={[x, 8.2, 11.5]} night={night} light={hi && x === 0} />)}
      {[-18, -9, 0, 9].map((x) => <Pendant key={"d" + x} p={[x + 4.5, DECK - 0.5, -6]} night={night} small />)}
      {hi && <pointLight position={[0, 4.4, -9]} intensity={5} distance={22} decay={1.5} color="#fff1d6" />}
      {hi && <pointLight position={[0, DECK + 4.2, -9]} intensity={5} distance={22} decay={1.5} color="#fff1d6" />}

      {lay.cats.map((c) => <Aisle key={c.cat} cat={c.cat} x={c.x} y={c.y} items={c.items} cart={cart} onPick={onPick} />)}
      <Checkout items={inCart} xmas={xmas} />
      <HerbBed p={[12, 0, 13]} />
      <Cart p={[-12, 0, 6]} tone={["#e0566e", "#ffd977", "#5fcf4e", "#f2a93b"]} label="Segar dari kebun" stripe="#e0566e" />
      <Cart p={[-3, 0, 6.2]} tone={["#f6ecd8", "#c46a3a", "#8a6fd0", "#f2a93b"]} label="Bumbu nusantara" stripe="#17a463" r={0.3} />
      <BreadCart p={[17.5, 0, 14.4]} />
      {[[-26, 16.4], [26, 16.4], [-26, -0.6], [-26, 7]].map(([x, z], i) => <Olive key={i} p={[x, 0, z]} />)}
      {xmas && <group position={[-20, 0, 12]}><XmasBig /></group>}
      <Shoppers xmas={xmas} n={hi ? 4 : 2} />
    </group>
  );
});

/* ---------- bahan ---------- */
const _mt = new Map<string, THREE.Material>();
const mat = (k: string, f: () => THREE.Material) => { let m = _mt.get(k); if (!m) { m = f(); _mt.set(k, m); } return m; };
const MK = {
  get iron() { return mat("iron", () => new THREE.MeshStandardMaterial({ color: "#1f6b4f", roughness: 0.45, metalness: 0.35 })); },
  get ironLight() { return mat("ironL", () => new THREE.MeshStandardMaterial({ color: "#2f8d68", roughness: 0.45, metalness: 0.3 })); },
  get oak() { return mat("oak", () => new THREE.MeshStandardMaterial({ color: "#d8a96c", roughness: 0.7 })); },
  get oakDark() { return mat("oakD", () => new THREE.MeshStandardMaterial({ color: "#a8743f", roughness: 0.75 })); },
  get cream() { return mat("cream", () => new THREE.MeshStandardMaterial({ color: "#fbf5e6", roughness: 0.8 })); },
  get terra() { return mat("terra", () => new THREE.MeshStandardMaterial({ color: "#c9734a", roughness: 0.85 })); },
  get mint() { return mat("mint", () => new THREE.MeshStandardMaterial({ color: "#bfe8cf", roughness: 0.6 })); },
  get butter() { return mat("butter", () => new THREE.MeshStandardMaterial({ color: "#ffd977", roughness: 0.6 })); },
  get leaf() { return mat("leaf", () => new THREE.MeshStandardMaterial({ color: "#4fae52", roughness: 0.85 })); },
  get leafDark() { return mat("leafD", () => new THREE.MeshStandardMaterial({ color: "#2f7d45", roughness: 0.85 })); },
  get glass() { return mat("glass", () => new THREE.MeshStandardMaterial({ color: "#dff4ec", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })); },
  get roofGlass() { return mat("rglass", () => new THREE.MeshStandardMaterial({ color: "#e9fbf1", roughness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); },
};
const flat = (c: string) => mat("f" + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
const stripes = (a: string, b: string) => mat("st" + a + b, () => new THREE.MeshStandardMaterial({ map: ctex("st" + a + b, 128, 16, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 16, 0, 16, 16); } }), roughness: 0.8, side: THREE.DoubleSide }));

/** Satu InstancedMesh untuk banyak balok berbahan sama (rangka, anak tangga, jeruji). */
function Bars({ list, m }: { list: [number, number, number, number, number, number][]; m: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    list.forEach(([x, y, z, w, h, d], i) => { o.position.set(x, y + h / 2, z); o.scale.set(w, h, d); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [list]);
  return <instancedMesh ref={ref} args={[GEO.box, m, list.length]} receiveShadow />;
}

/* ---------- aula rumah kaca ---------- */
function Hall({ night, xmas }: { night: boolean; xmas: boolean }) {
  const floor = useMemo(() => new THREE.MeshStandardMaterial({ map: ctex("terra-hb", 256, 256, (g, r) => {
    g.fillStyle = "#f3e4cf"; g.fillRect(0, 0, 256, 256);
    // ubin terakota pola tulang ikan
    for (let y = -64; y < 320; y += 32) for (let x = -64; x < 320; x += 64) for (const k of [0, 1]) {
      g.save(); g.translate(x + k * 32, y + k * 32); g.rotate(k ? Math.PI / 4 : -Math.PI / 4);
      const t = ["#d98a5f", "#cf7b52", "#e39a6e", "#c9734a"][Math.floor(r() * 4)]; g.fillStyle = t; g.fillRect(-21, -9, 42, 18); g.restore();
    }
  }), roughness: 0.75 }), []);
  const ribs = useMemo(() => {
    const out: [number, number, number, number, number, number][] = [];
    for (let x = -28; x <= 28; x += 4) { out.push([x, 0, -18, 0.22, 8, 0.22], [x, 0, 18, 0.22, 8, 0.22]); }
    for (let z = -18; z <= 18; z += 4) { out.push([-28, 0, z, 0.22, 8, 0.22], [28, 0, z, 0.22, 8, 0.22]); }
    for (const y of [1.2, 4.6]) { out.push([0, y, -18, 56, 0.14, 0.18], [-28, y, 0, 0.18, 0.14, 36], [28, y, 0, 0.18, 0.14, 36]); out.push([-15.5, y, 18, 25, 0.14, 0.18], [15.5, y, 18, 25, 0.14, 0.18]); }
    out.push([0, 7.9, -18, 56, 0.3, 0.3], [0, 7.9, 18, 56, 0.3, 0.3], [-28, 7.9, 0, 0.3, 0.3, 36], [28, 7.9, 0, 0.3, 0.3, 36]);
    return out;
  }, []);
  // atap kaca melengkung: setengah tabung sepanjang x, rusuk melengkung tiap 4 m
  const roof = useMemo(() => new THREE.CylinderGeometry(18, 18, 56, 28, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), []);
  const rib = useMemo(() => new THREE.TorusGeometry(18, 0.12, 6, 28, Math.PI), []);
  // malam: kaca atap & dinding ikut gelap (langit malam terlihat), diubah di tempat agar tidak memicu bake ulang
  useLayoutEffect(() => {
    (MK.roofGlass as THREE.MeshStandardMaterial).color.set(night ? "#22364d" : "#e9fbf1");
    (MK.roofGlass as THREE.MeshStandardMaterial).opacity = night ? 0.42 : 0.55;
    (MK.glass as THREE.MeshStandardMaterial).color.set(night ? "#2a4058" : "#dff4ec");
  }, [night]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floor}><planeGeometry args={[56, 36]} onUpdate={(g) => { const uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 9, uv.getY(i) * 6); uv.needsUpdate = true; }} /></mesh>
      {/* alas dinding bata krem setinggi pinggang, di atasnya kaca */}
      <X p={[0, 0, -17.9]} s={[56, 1.2, 0.2]} m={MK.cream} cast={false} />
      <X p={[-27.9, 0, 0]} s={[0.2, 1.2, 36]} m={MK.cream} cast={false} />
      <X p={[27.9, 0, 0]} s={[0.2, 1.2, 36]} m={MK.cream} cast={false} />
      <mesh position={[0, 4.6, -17.95]} material={MK.glass}><planeGeometry args={[56, 6.8]} /></mesh>
      <mesh position={[-27.95, 4.6, 0]} rotation={[0, Math.PI / 2, 0]} material={MK.glass}><planeGeometry args={[36, 6.8]} /></mesh>
      <mesh position={[27.95, 4.6, 0]} rotation={[0, Math.PI / 2, 0]} material={MK.glass}><planeGeometry args={[36, 6.8]} /></mesh>
      <mesh position={[0, 4, 18]} material={MK.glass}><planeGeometry args={[56, 8]} /></mesh>
      <Bars list={ribs} m={MK.iron} />
      {/* pintu lengkung depan */}
      <mesh position={[0, 3.2, 18]} rotation={[0, 0, 0]}><torusGeometry args={[2.4, 0.16, 8, 24, Math.PI]} /><primitive object={MK.iron} attach="material" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 16.4]} material={flat("#2f8d68")}><planeGeometry args={[5, 2.4]} /></mesh>
      <group position={[0, 7.9, 0]} scale={[1, 0.3, 1]}>
        <mesh geometry={roof} material={MK.roofGlass} />
        {Array.from({ length: 15 }).map((_, i) => <mesh key={i} geometry={rib} material={MK.iron} position={[-28 + i * 4, 0, 0]} rotation={[0, Math.PI / 2, 0]} />)}
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 30]}><planeGeometry args={[120, 24]} /><meshStandardMaterial color={xmas ? "#eef1f4" : night ? "#2c3a30" : "#e9dcc3"} /></mesh>
      {/* lantai luar tanah untuk tanaman sepanjang dinding belakang */}
      <X p={[0, 0, -17]} s={[54, 0.5, 1.4]} m={MK.oakDark} cast={false} />
      <Hedge x0={-26} x1={26} z={-17} />
    </group>
  );
}
function Hedge({ x0, x1, z }: { x0: number; x1: number; z: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const pts = useMemo(() => { const o: [number, number, number][] = []; for (let x = x0; x <= x1; x += 0.9) o.push([x, 0.75 + (Math.abs(Math.sin(x * 3.1)) * 0.25), 0.4 + Math.abs(Math.sin(x)) * 0.25]); return o; }, [x0, x1]);
  useLayoutEffect(() => { const o = new THREE.Object3D(); pts.forEach(([x, y, s], i) => { o.position.set(x, y, z); o.scale.setScalar(s); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); }); ref.current!.instanceMatrix.needsUpdate = true; }, [pts, z]);
  return <instancedMesh ref={ref} args={[GEO.sph, MK.leaf, pts.length]} />;
}

/* ---------- mezanin kayu & tangga ---------- */
function Deck() {
  const rail = useMemo(() => {
    const o: [number, number, number, number, number, number][] = [];
    for (let x = -27.5; x <= 19.5; x += 0.5) o.push([x, DECK, -2.05, 0.04, 1.05, 0.04]);
    o.push([-4, DECK + 1.05, -2.05, 47, 0.08, 0.12], [-4, DECK + 0.1, -2.05, 47, 0.05, 0.06]);
    for (const x of [-21, -7, 7]) o.push([x, 0, -2.4, 0.42, DECK - 0.3, 0.42]);
    return o;
  }, []);
  return (
    <group>
      <mesh position={[0, DECK - 0.15, -10]} material={MK.oak} receiveShadow castShadow><boxGeometry args={[56, 0.3, 16]} /></mesh>
      <X p={[0, DECK - 0.42, -2.04]} s={[56, 0.3, 0.1]} m={MK.iron} cast={false} />
      <Bars list={rail} m={MK.iron} />
      {/* pot gantung di pagar mezanin dengan daun menjuntai */}
      {[-24, -16, -8, 0, 8, 16].map((x) => <group key={x} position={[x, DECK + 1.05, -1.85]}>
        <X p={[0, -0.35, 0]} s={[1.6, 0.35, 0.35]} m={MK.terra} cast={false} />
        {[-0.6, -0.2, 0.2, 0.6].map((dx, k) => <mesh key={k} geometry={GEO.sph} material={k % 2 ? MK.leaf : MK.leafDark} position={[dx, -0.25 - (k % 2) * 0.35, 0.12]} scale={[0.22, 0.42, 0.16]} />)}
      </group>)}
    </group>
  );
}
function Stairs({ x }: { x: number }) {
  const n = 16, z0 = 8, z1 = -2;
  const steps = useMemo(() => Array.from({ length: n }, (_, i) => [x, (DECK / n) * i, z0 - ((z0 - z1) / n) * (i + 0.5), 4.2, DECK / n, (z0 - z1) / n + 0.02] as [number, number, number, number, number, number]), [x]);
  const len = Math.hypot(DECK, z0 - z1), ang = Math.atan2(DECK, z0 - z1);
  return (
    <group>
      <Bars list={steps} m={MK.oak} />
      {[-2.15, 2.15].map((dx) => <group key={dx} position={[x + dx, DECK / 2, (z0 + z1) / 2]} rotation={[ang, 0, 0]}>
        <mesh material={MK.iron}><boxGeometry args={[0.14, 0.5, len]} /></mesh>
        <mesh material={MK.iron} position={[0, 1.0, 0]}><boxGeometry args={[0.08, 0.08, len]} /></mesh>
        {Array.from({ length: 8 }).map((_, i) => <mesh key={i} material={MK.iron} position={[0, 0.5, -len / 2 + (i + 0.5) * (len / 8)]}><boxGeometry args={[0.04, 1, 0.04]} /></mesh>)}
      </group>)}
    </group>
  );
}

/* ---------- lampu & tanaman gantung ---------- */
function Pendant({ p, night, light, small }: { p: [number, number, number]; night: boolean; light?: boolean; small?: boolean }) {
  const s = small ? 0.6 : 1;
  return (
    <group position={p} scale={s}>
      <mesh geometry={GEO.cyl8} material={MK.iron} position={[0, 1.6, 0]} scale={[0.015, 3.2, 0.015]} />
      <mesh material={MK.ironLight} position={[0, 0.1, 0]}><coneGeometry args={[0.55, 0.45, 20, 1, true]} /></mesh>
      <S p={[0, -0.05, 0]} r={0.16} m={glowMat()} />
      <Glow p={[0, -0.25, 0]} s={night ? 2.8 : 1.8} o={0.4} />
      {light && <pointLight position={[0, -0.4, 0]} intensity={7} distance={16} decay={1.5} color="#fff0d6" />}
    </group>
  );
}
let _gm: THREE.MeshBasicMaterial | null = null;
const glowMat = () => (_gm ??= new THREE.MeshBasicMaterial({ color: "#fff4dc", toneMapped: false }));
function HangingPlant({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      {[-1, 1].map((k) => <mesh key={k} geometry={GEO.cyl8} material={MK.oakDark} position={[k * 0.25, 1.3, 0]} rotation={[0, 0, k * 0.12]} scale={[0.01, 2.6, 0.01]} />)}
      <mesh material={MK.terra}><cylinderGeometry args={[0.42, 0.3, 0.4, 14]} /></mesh>
      <mesh geometry={GEO.sph} material={MK.leaf} position={[0, 0.28, 0]} scale={[0.5, 0.3, 0.5]} />
      {Array.from({ length: 6 }).map((_, i) => { const a = (i / 6) * Math.PI * 2; return <mesh key={i} geometry={GEO.sph} material={i % 2 ? MK.leaf : MK.leafDark} position={[Math.cos(a) * 0.38, -0.45 - (i % 3) * 0.2, Math.sin(a) * 0.38]} scale={[0.12, 0.5 + (i % 3) * 0.15, 0.12]} />; })}
    </group>
  );
}

/* ---------- papan lorong: bendera kain menggantung, menghadap pintu masuk ---------- */
function Banner({ cat, x, y }: { cat: string; x: number; y: number }) {
  const tone = (TONES[cat as IngredientCategory] || TONES[OTHER_AISLE])[0];
  const tex = useCanvasTex(256, 384, (g) => {
    g.fillStyle = "#fbf5e6"; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 0); g.lineTo(256, 330); g.lineTo(128, 384); g.lineTo(0, 330); g.closePath(); g.fill();
    g.fillStyle = "#17a463"; g.fillRect(0, 0, 256, 56);
    g.fillStyle = tone; g.beginPath(); g.arc(128, 150, 58, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.font = `800 64px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(cat.slice(0, 1), 128, 154);
    g.fillStyle = "#0f3a28"; g.font = `400 40px ${SERIF}`;
    const words = cat.split(" "); const lines: string[] = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > 220 && cur) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur); lines.forEach((l, i) => g.fillText(l, 128, 250 + i * 44 - (lines.length - 1) * 22));
  }, [cat, tone]);
  return (
    <group position={[x, y + (y ? 3.2 : 3.6), AISLE_Z0 + AISLE_LEN + 0.6]}>
      <mesh geometry={GEO.cyl8} material={MK.iron} rotation={[0, 0, Math.PI / 2]} position={[0, 0.85, 0]} scale={[0.03, 1.5, 0.03]} />
      <mesh><planeGeometry args={[1.2, 1.8]} /><meshBasicMaterial map={tex} transparent toneMapped={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** Lorong: rak besi pastel berisi toples (bahan kering), kios berkanopi dengan peti miring (sayur & buah), konter deli (protein). */
function Aisle({ cat, x, y, items, cart, onPick }: { cat: IngredientCategory; x: number; y: number; items: Ingredient[]; cart: Record<string, number>; onPick: (i: Ingredient) => void }) {
  const tones = TONES[cat] || TONES[OTHER_AISLE];
  const kind = cat === "Protein" ? "deli" : cat === "Sayur & buah" ? "stall" : "shelf";
  const inst = useRef<THREE.InstancedMesh>(null);
  const zc0 = AISLE_Z0 + AISLE_LEN / 2;
  const slots = useMemo(() => {
    const out: { x: number; y: number; z: number; s: [number, number, number]; c: string }[] = [];
    items.forEach((it, i) => {
      const zc = AISLE_Z0 + ((i + 0.5) * AISLE_LEN) / items.length;
      const span = AISLE_LEN / items.length - 0.3;
      const tone = tones[i % tones.length];
      const per = Math.max(2, Math.floor(span / 0.3));
      for (const side of [-1, 1]) {
        const levels = kind === "shelf" ? [0.45, 1.0, 1.55, 2.1] : kind === "stall" ? [0.78] : [0.8];
        levels.forEach((ly, li) => {
          for (let k = 0; k < per; k++) {
            if ((k + li + i) % 6 === 5) continue;
            const z = zc - span / 2 + (k + 0.5) * (span / per);
            if (kind === "stall") for (const row of [0, 1]) out.push({ x: side * (0.35 + row * 0.3), y: ly - row * 0.14 + 0.05, z, s: [0.12, 0.12, 0.12], c: (k + row) % 4 === 3 ? tones[(i + 1) % tones.length] : tone });
            else out.push({ x: side * (kind === "shelf" ? 0.52 : 0.45), y: ly, z, s: kind === "shelf" ? [0.11, 0.26 + ((k + li) % 3) * 0.05, 0.11] : [0.14, 0.06, 0.12], c: (k + li) % 4 === 3 ? tones[(i + 1) % tones.length] : tone });
          }
        });
      }
    });
    return out;
  }, [items, kind, tones]);
  useLayoutEffect(() => {
    const m = inst.current; if (!m) return;
    const o = new THREE.Object3D(); const col = new THREE.Color();
    slots.forEach((s, i) => { o.position.set(s.x, s.y + s.s[1] / 2, s.z); o.scale.set(...s.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.set(s.c)); });
    m.count = slots.length; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [slots]);
  const geo = kind === "shelf" ? jarGeo() : GEO.sph;
  const cap = flat(tones[0]);
  return (
    <group position={[x, y, 0]}>
      {kind === "shelf" && <>
        <X p={[0, 0, zc0]} s={[0.08, 2.4, AISLE_LEN + 0.2]} m={MK.mint} />
        {[0.42, 0.97, 1.52, 2.07].map((ly) => [-1, 1].map((sd) => <X key={ly + ":" + sd} p={[sd * 0.5, ly - 0.03, zc0]} s={[0.6, 0.04, AISLE_LEN + 0.2]} m={MK.oak} cast={false} />))}
        {[-1, 1].map((sd) => [-1, 1].map((e) => <X key={sd + ":" + e} p={[sd * 0.78, 0, zc0 + e * (AISLE_LEN / 2 + 0.1)]} s={[0.06, 2.45, 0.06]} m={MK.iron} cast={false} />))}
        {/* tutup ujung rak berwarna kategori */}
        <X p={[0, 0, AISLE_Z0 + AISLE_LEN + 0.2]} s={[1.7, 2.5, 0.12]} m={cap} />
        <X p={[0, 2.5, AISLE_Z0 + AISLE_LEN + 0.2]} s={[1.8, 0.1, 0.16]} m={MK.iron} cast={false} />
      </>}
      {kind === "stall" && <>
        {[-1, 1].map((sd) => <group key={sd}>
          <X p={[sd * 0.5, 0, zc0]} s={[0.9, 0.7, AISLE_LEN]} m={MK.oakDark} />
          {/* peti miring menghadap pembeli */}
          <mesh position={[sd * 0.5, 0.78, zc0]} rotation={[0, 0, -sd * 0.28]} material={MK.oak}><boxGeometry args={[0.95, 0.08, AISLE_LEN]} /></mesh>
          {/* kanopi belang */}
          <group position={[sd * 0.85, 2.4, zc0]} rotation={[0, 0, -sd * 0.32]}>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={stripes("#ffffff", tones[0] === "#5f9a4a" ? "#17a463" : "#e0566e")}><planeGeometry args={[AISLE_LEN + 0.4, 1.1]} /></mesh>
          </group>
          {[AISLE_Z0, AISLE_Z0 + AISLE_LEN].map((z) => <X key={z} p={[sd * 1.3, 0, z]} s={[0.06, 2.25, 0.06]} m={MK.iron} cast={false} />)}
        </group>)}
        <X p={[0, 0, zc0]} s={[0.14, 1.4, AISLE_LEN]} m={MK.oakDark} />
      </>}
      {kind === "deli" && <>
        {[-1, 1].map((sd) => <group key={sd}>
          <X p={[sd * 0.45, 0, zc0]} s={[0.9, 0.75, AISLE_LEN]} m={MK.cream} />
          <X p={[sd * 0.45, 0.2, zc0]} s={[0.92, 0.12, AISLE_LEN + 0.02]} m={MK.butter} cast={false} />
          <X p={[sd * 0.45, 0.75, zc0]} s={[0.86, 0.02, AISLE_LEN - 0.1]} m={iceMat()} cast={false} />
          <mesh position={[sd * 0.82, 1.0, zc0]} rotation={[0, 0, sd * 0.4]} material={MK.glass}><boxGeometry args={[0.02, 0.55, AISLE_LEN]} /></mesh>
        </group>)}
        <X p={[0, 0, zc0]} s={[0.14, 1.6, AISLE_LEN]} m={MK.ironLight} />
      </>}
      <instancedMesh ref={inst} args={[geo, undefined, Math.max(1, slots.length)]} castShadow receiveShadow><meshStandardMaterial roughness={0.5} /></instancedMesh>
      {items.map((it, i) => {
        const zc = AISLE_Z0 + ((i + 0.5) * AISLE_LEN) / items.length;
        return (
          <mesh key={it.id} position={[0, 1.3, zc]} visible={false} onClick={(e) => { e.stopPropagation(); onPick(it); }}
            onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }} onPointerOut={() => (document.body.style.cursor = "")}>
            <boxGeometry args={[1.6, 2.6, AISLE_LEN / items.length - 0.1]} />
          </mesh>
        );
      })}
      {/* label harga: kartu hijau, berubah kuning bila sudah di keranjang */}
      {items.map((it, i) => <X key={"p" + it.id} p={[0.86, 0.36, AISLE_Z0 + ((i + 0.5) * AISLE_LEN) / items.length]} s={[0.02, 0.14, 0.34]} m={cart[it.id] ? MK.butter : MK.ironLight} cast={false} />)}
    </group>
  );
}
let _jar: THREE.CylinderGeometry | null = null;
const jarGeo = () => (_jar ??= new THREE.CylinderGeometry(1, 1, 1, 10));
let _ice: THREE.MeshBasicMaterial | null = null;
const iceMat = () => (_ice ??= new THREE.MeshBasicMaterial({ color: "#e6f7ff", toneMapped: false }));

/** Kasir: tiga kios bundar kayu berpayung belang; barang di keranjang tampil di meja kios tengah. */
function Checkout({ items, xmas }: { items: number; xmas: boolean }) {
  const screen = useCanvasTex(256, 128, (g) => { g.fillStyle = "#0f3a28"; g.fillRect(0, 0, 256, 128); g.fillStyle = "#bff0c8"; g.font = `700 24px ${SANS}`; g.fillText("KASIR", 18, 40); g.font = `600 20px ${SANS}`; g.fillStyle = "#ffd977"; g.fillText(`${items} kemasan`, 18, 82); }, [items]);
  const umb = [["#ffffff", "#17a463"], ["#ffffff", "#e0566e"], ["#ffffff", "#f2a93b"]];
  return (
    <group>
      {[-14, -6, 2].map((x, k) => (
        <group key={x} position={[x, 0, 11]}>
          <mesh material={MK.oak} position={[0, 0.48, 0]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.3, 0.96, 28, 1, true, Math.PI * 1.2, Math.PI * 1.6]} /></mesh>
          <mesh material={MK.oakDark} position={[0, 0.5, 0]}><cylinderGeometry args={[1.18, 1.18, 0.95, 20, 1, true]} /></mesh>
          <mesh material={MK.cream} position={[0, 0.98, 0]} receiveShadow><cylinderGeometry args={[1.38, 1.38, 0.06, 32]} /></mesh>
          <mesh material={MK.iron} position={[0, 0.94, 0]}><torusGeometry args={[1.38, 0.035, 6, 32]} /></mesh>
          {/* payung belang di atas kios */}
          <mesh geometry={GEO.cyl8} material={MK.iron} position={[0, 2.1, 0]} scale={[0.04, 2.2, 0.04]} />
          <mesh position={[0, 3.35, 0]} material={stripes(umb[k][0], umb[k][1])}><coneGeometry args={[1.9, 0.7, 16, 1, true]} /></mesh>
          <LaneFlag n={k + 1} p={[0, 3.95, 0]} />
          <group position={[0.6, 1.0, -0.6]} rotation={[0, -0.6, 0]}><X p={[0, 0, 0]} s={[0.05, 0.3, 0.05]} m={MK.iron} /><X p={[0, 0.3, 0]} s={[0.44, 0.28, 0.04]} m={MK.iron} />{k === 1 && <mesh position={[0, 0.44, 0.025]}><planeGeometry args={[0.4, 0.24]} /><meshBasicMaterial map={screen} toneMapped={false} /></mesh>}</group>
          {k === 1 && Array.from({ length: Math.min(items, 9) }).map((_, i) => <X key={i} p={[-0.6 + (i % 3) * 0.34, 1.01, 0.1 + Math.floor(i / 3) * 0.34]} s={[0.24, 0.16 + (i % 3) * 0.05, 0.26]} m={[MK.oak, MK.cream, MK.butter][i % 3]} />)}
        </group>
      ))}
      {/* kasir berdiri di sisi meja kios, menghadap pembeli: tidak tertanam di dalam lingkaran meja dan terlihat utuh dari kamera kasir */}
      <Chibi look={lookFor("cashier", 9, xmas)} p={[-4.25, 0, 10.9]} r={0.45} auto="idle" />
      <Chibi look={lookFor("cashier", 13, xmas)} p={[-12.25, 0, 10.9]} r={0.45} auto="idle" />
    </group>
  );
}
function LaneFlag({ n, p }: { n: number; p: [number, number, number] }) {
  const tex = useCanvasTex(128, 128, (g) => {
    g.fillStyle = "#fbf5e6"; g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#17a463"; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#0f3a28"; g.font = `400 66px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n), 64, 70);
  }, [n]);
  return <mesh position={p}><circleGeometry args={[0.3, 28]} /><meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide} /></mesh>;
}

/** Gerobak promo beroda dua dengan payung dan papan kapur. */
function Cart({ p, tone, label, stripe, r = 0 }: { p: [number, number, number]; tone: string[]; label: string; stripe: string; r?: number }) {
  const tex = useCanvasTex(256, 128, (g) => {
    g.fillStyle = "#24332b"; g.fillRect(0, 0, 256, 128); g.strokeStyle = "#a8743f"; g.lineWidth = 10; g.strokeRect(5, 5, 246, 118);
    g.fillStyle = "#fbf5e6"; g.font = `400 32px ${SERIF}`; g.textAlign = "center"; g.fillText(label, 128, 58);
    g.fillStyle = "#ffd977"; g.font = `800 18px ${SANS}`; g.fillText("PILIHAN MINGGU INI", 128, 96);
  }, [label]);
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, 0.45, 0]} s={[2.2, 0.55, 1.1]} m={MK.oak} />
      <X p={[0, 1.0, 0]} s={[2.1, 0.06, 1.0]} m={MK.oakDark} cast={false} />
      {[-1, 1].map((k) => <mesh key={k} material={MK.iron} position={[k * 0.6, 0.42, 0.58]} rotation={[0, 0, 0]}><torusGeometry args={[0.38, 0.06, 6, 20]} /></mesh>)}
      {Array.from({ length: 12 }).map((_, i) => <S key={i} p={[-0.8 + (i % 6) * 0.32, 1.13 + Math.floor(i / 6) * 0.14, -0.2 + Math.floor(i / 6) * 0.3]} r={0.13} m={flat(tone[i % tone.length])} />)}
      <mesh geometry={GEO.cyl8} material={MK.iron} position={[0.9, 1.7, -0.4]} scale={[0.035, 1.4, 0.035]} />
      <mesh position={[0.9, 2.55, -0.4]} material={stripes("#ffffff", stripe)}><coneGeometry args={[1.3, 0.5, 14, 1, true]} /></mesh>
      <mesh position={[-1.25, 1.4, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[0.9, 0.45]} /><meshBasicMaterial map={tex} toneMapped={false} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}
function BreadCart({ p }: { p: [number, number, number] }) {
  return (
    <group position={p} rotation={[0, Math.PI, 0]}>
      <X p={[0, 0, 0]} s={[2.6, 0.9, 1.0]} m={MK.oak} />
      {[0, 1].map((t) => <X key={t} p={[0, 0.9 + t * 0.45, -0.15 - t * 0.15]} s={[2.5, 0.04, 0.55]} m={MK.oakDark} cast={false} />)}
      {Array.from({ length: 10 }).map((_, i) => <S key={i} p={[-1.05 + (i % 5) * 0.52, i < 5 ? 1.0 : 1.45, i < 5 ? -0.1 : -0.3]} r={0.15} s={[1.4, 0.7, 0.8]} m={flat(i % 3 ? "#d9a45a" : "#b9783a")} />)}
      {[-1.25, 1.25].map((x) => <X key={x} p={[x, 0.9, -0.45]} s={[0.05, 1.5, 0.05]} m={MK.iron} cast={false} />)}
      <mesh position={[0, 2.45, -0.15]} rotation={[-0.45, 0, 0]} material={stripes("#fbf5e6", "#f2a93b")}><planeGeometry args={[2.7, 0.75]} /></mesh>
    </group>
  );
}
/** Bedeng herba: kotak kayu tinggi berisi kemangi, daun bawang, sereh. */
function HerbBed({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      <X p={[0, 0, 0]} s={[3, 0.7, 1.2]} m={MK.oakDark} />
      <X p={[0, 0.7, 0]} s={[2.8, 0.05, 1.0]} m={flat("#6b4a2e")} cast={false} />
      {Array.from({ length: 12 }).map((_, i) => <mesh key={i} geometry={GEO.sph} material={i % 3 ? MK.leaf : MK.leafDark} position={[-1.2 + (i % 6) * 0.48, 0.92 + (i % 2) * 0.08, -0.25 + Math.floor(i / 6) * 0.5]} scale={[0.22, 0.28 + (i % 3) * 0.08, 0.22]} />)}
    </group>
  );
}
/** Pohon zaitun kecil di pot terakota. */
function Olive({ p }: { p: [number, number, number] }) {
  return (
    <group position={p}>
      <mesh material={MK.terra} position={[0, 0.4, 0]}><cylinderGeometry args={[0.55, 0.42, 0.8, 16]} /></mesh>
      <Cy p={[0, 0.8, 0]} r={0.07} h={1.4} m={MK.oakDark} />
      {[[0, 2.5, 0, 0.75], [0.4, 2.2, 0.2, 0.5], [-0.4, 2.25, -0.1, 0.55], [0.1, 2.85, -0.2, 0.45]].map(([x, y, z, r], i) => <mesh key={i} geometry={GEO.sph} material={i % 2 ? flat("#8fae7a") : flat("#6f9a64")} position={[x, y, z]} scale={r} />)}
    </group>
  );
}

function XmasBig() {
  const g = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1f4a32", roughness: 0.85 }), []);
  return (
    <group>
      {[[0.4, 2, 1.8], [1.9, 1.7, 1.4], [3.2, 1.4, 1.0], [4.3, 1.1, 0.6]].map(([y, h, r], i) => <mesh key={i} material={g} position={[0, y + h / 2, 0]}><coneGeometry args={[r, h, 14]} /></mesh>)}
      {Array.from({ length: 26 }).map((_, i) => { const a = i * 2.3, y = 0.8 + (i % 13) * 0.33, rr = 1.6 - (y - 0.6) * 0.33; return <S key={i} p={[Math.cos(a) * rr, y, Math.sin(a) * rr]} r={0.09} m={i % 2 ? MK.butter : flat("#e0566e")} />; })}
      <mesh position={[0, 5.6, 0]} material={MK.butter}><octahedronGeometry args={[0.3, 0]} /></mesh>
    </group>
  );
}

/** Pengunjung lain berjalan di lantai dasar. */
function Shoppers({ xmas, n }: { xmas: boolean; n: number }) {
  const routes: [number, number][][] = [[[-22, 4], [10, 4]], [[-4, -1], [-4, 9]], [[14, 2], [14, 9]], [[-10, 6], [6, 6]]];
  return <>{routes.slice(0, n).map((r, i) => <Stroll key={i} a={r[0]} b={r[1]} look={lookFor(i % 2 ? "dress" : "casual", 30 + i * 7, xmas)} speed={0.9 + i * 0.12} />)}</>;
}
export function Stroll({ a, b, look, speed = 1, dodge }: { a: [number, number]; b: [number, number]; look: ReturnType<typeof lookFor>; speed?: number; dodge?: boolean }) {
  const off = useRef(new THREE.Vector2());
  const ref = useRef<ChibiHandle>(null);
  const t = useRef(Math.random());
  const dir = useRef(1);
  useFrame((_, dt) => {
    const g = ref.current?.group; if (!g) return;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    t.current += (dir.current * Math.min(dt, 0.05) * speed) / len;
    if (t.current > 1) { t.current = 1; dir.current = -1; } if (t.current < 0) { t.current = 0; dir.current = 1; }
    const px = a[0] + (b[0] - a[0]) * t.current, pz = a[1] + (b[1] - a[1]) * t.current;
    // pejalan kaki menepi bila skuter mendekat, lalu kembali ke jalurnya
    const o = off.current;
    if (dodge && RIDE.on) {
      const dx = px + o.x - RIDE.p.x, dz = pz + o.y - RIDE.p.z, dd = Math.hypot(dx, dz);
      if (dd < 4.5) { const k = ((4.5 - dd) / Math.max(dd, 0.3)) * Math.min(dt, 0.05) * 9; o.x += dx * k; o.y += dz * k; }
    } else o.multiplyScalar(1 - Math.min(dt, 0.05) * 1.5);
    g.position.set(px + o.x, 0, pz + o.y);
    const yaw = Math.atan2((b[0] - a[0]) * dir.current, (b[1] - a[1]) * dir.current);
    let dy = yaw - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.rotation.y += dy * 0.15;
    ref.current!.setPose(1, t.current * len * 6);
  });
  return <Chibi ref={ref} look={look} p={[a[0], 0, a[1]]} auto="none" />;
}
