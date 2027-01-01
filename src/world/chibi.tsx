import { Fragment } from "react";
import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import * as THREE from "three";
import { Bake } from "./bake";
import { useFrame } from "@react-three/fiber";

/* Karakter "mochi kebun" khas Ordelia: badan bulat seperti kue mochi, kepala besar mulus, mata titik oval,
   pipi merona bulat, dan (untuk staf) sehelai tunas daun di ubun-ubun. Diwarnai shading kartun tiga tingkat.
   Setiap peran punya penanda sendiri: pemilik berkacamata bulat & kardigan hijau, koki bertopi jamur,
   pelayan berbandana & celemek, kasir bertopi visor merah muda, tamu bermahkota bunga.
   Satu komponen untuk pemain, staf, tamu, dan pejalan kaki; gerak diatur lewat ref tanpa render ulang React. */

export type Outfit = "maid" | "chef" | "waiter" | "cashier" | "owner" | "casual" | "dress" | "suit" | "girl";
export interface Look {
  outfit: Outfit;
  skin?: string;
  hair?: string;
  hairStyle?: "long" | "bob" | "short" | "bun" | "twin" | "wavy";
  top?: string;
  bottom?: string;
  accent?: string;
  eyes?: string;
  hat?: "none" | "santa" | "toque" | "band" | "beret";
  /** staf Ordelia: tunas daun di kepala */
  sprout?: boolean;
  fem?: boolean;
}

const FAIR = "#fde9dc";
const SKIN = ["#fbe3d0", "#f2cbaa", "#dfab83", "#bf875f", "#f6d6bb"];
const HAIR = ["#1b1818", "#211c1b", "#1e1a1d"];
const TOPS = ["#5fcf4e", "#f49aa8", "#ffd977", "#8fd3f4", "#c7b6f5", "#ff9b6b", "#19a7b8", "#fff4e0"];
const BOTTOMS = ["#1f3a2c", "#34506b", "#6b4a2e", "#3f3a52"];

const geo = {
  ball: new THREE.SphereGeometry(1, 16, 12),
  cap: new THREE.CapsuleGeometry(1, 1, 6, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  skirt: new THREE.CylinderGeometry(0.6, 1, 1, 22, 1, true),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
  leaf: new THREE.SphereGeometry(1, 10, 8),
  ring: new THREE.TorusGeometry(1, 0.16, 8, 24),
  arc: new THREE.TorusGeometry(1, 0.28, 6, 14, Math.PI * 0.8),
};
let RAMP: THREE.DataTexture | null = null;
function ramp() {
  if (RAMP) return RAMP;
  RAMP = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 190, 190, 190, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter; RAMP.needsUpdate = true;
  return RAMP;
}
const mats = new Map<string, THREE.MeshToonMaterial>();
/* Di kota saat malam cahayanya redup, sehingga toon ramp jatuh ke pita tergelap dan karakter tampak seperti siluet hitam.
   Cahaya isi lembut (emissive = warna bahan sendiri) menjaga warnanya tetap terbaca tanpa menerangi kota. */
let GLOW = 0;
const glowOf = (x: THREE.MeshToonMaterial) => { x.emissive.copy(x.color); x.emissiveIntensity = GLOW; };
export function setChibiGlow(v: number) {
  if (v === GLOW) return;
  GLOW = v; mats.forEach(glowOf);
}
function m(c: string) {
  let x = mats.get(c);
  if (!x) { x = new THREE.MeshToonMaterial({ color: c, gradientMap: ramp() }); glowOf(x); mats.set(c, x); }
  return x;
}
const eyeMat = new THREE.MeshBasicMaterial({ color: "#1f2a22" });
const shineMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
const fairMat = new THREE.MeshToonMaterial({ color: "#fff0e6", emissive: "#f7d9c8", emissiveIntensity: 0.35, gradientMap: ramp() });
const irisMat = new THREE.MeshBasicMaterial({ color: "#6b3f2a" });
const lidMat = new THREE.MeshBasicMaterial({ color: "#2a1d18" });
const lipMat = new THREE.MeshBasicMaterial({ color: "#e0566e" });
const blushMat = new THREE.MeshBasicMaterial({ color: "#ff8fa3", transparent: true, opacity: 0.6, depthWrite: false });

export function lookFor(kind: Outfit, seed = 0, xmas = false): Look {
  const r = (n: number) => Math.abs(Math.sin(seed * 12.9898 + n * 78.233)) % 1;
  const pick = <T,>(a: readonly T[], n: number) => a[Math.floor(r(n) * a.length)];
  const skin = pick(SKIN, 1), hair = pick(HAIR, 2);
  const santa = xmas && r(7) > 0.45;
  const hat = santa ? "santa" : "none";
  switch (kind) {
    case "girl": return { outfit: "girl", fem: true, skin: "#fbe3d0", hair: "#1b1818", hairStyle: "twin", top: "#c7b6f5", bottom: "#fffaf0", accent: "#f49aa8", hat: xmas ? "santa" : "none" };
    case "chef": return { outfit: "chef", sprout: true, fem: true, skin: FAIR, hair, hairStyle: "bob", top: "#fffaf0", bottom: "#1f3a2c", accent: "#5fcf4e", hat: xmas ? "santa" : "toque" };
    case "maid":
    case "waiter": return { outfit: "waiter", sprout: true, fem: true, skin: FAIR, hair, hairStyle: seed % 2 ? "bun" : "bob", top: "#19a7b8", bottom: "#1f3a2c", accent: "#ffd977", hat: xmas ? "santa" : "band" };
    case "cashier": return { outfit: "cashier", sprout: true, fem: true, skin: FAIR, hair: "#1b1818", hairStyle: "bob", top: "#f49aa8", bottom: "#fffaf0", accent: "#e0566e", hat: xmas ? "santa" : "beret" };
    case "owner": return { outfit: "owner", sprout: true, fem: true, skin: FAIR, hair: "#1b1818", hairStyle: "wavy", top: "#b08ff0", bottom: "#fff6e8", accent: "#ffd977", hat };
    case "suit": return { outfit: "suit", skin, hair, hairStyle: pick(["short", "bob"] as const, 5), top: pick(["#34506b", "#3f3a52", "#2f5d4c"] as const, 4), bottom: "#1f2a22", accent: pick(TOPS, 6), hat };
    case "dress": return { outfit: "dress", fem: true, skin, hair, hairStyle: pick(["bob", "twin", "bun", "short"] as const, 5), top: pick(TOPS, 4), bottom: "#fffaf0", accent: pick(TOPS, 6), hat };
    default: return { outfit: "casual", skin, hair, hairStyle: pick(["short", "bob", "bun"] as const, 5), top: pick(TOPS, 4), bottom: pick(BOTTOMS, 6), accent: "#fffaf0", hat };
  }
}

export interface ChibiHandle { group: THREE.Group | null; setPose: (walk: number, phase: number) => void }

type V3 = [number, number, number];
const P = ({ g, mt, p, s, r }: { g: THREE.BufferGeometry; mt: THREE.Material; p: V3; s: V3 | number; r?: V3 }) => (
  <mesh geometry={g} material={mt} position={p} scale={s as any} rotation={r} castShadow />
);

/**
 * Mochi: tinggi ±1,45 m. `walk` 0..1 mengatur ayunan tangan/kaki; `sit` membuat pose duduk.
 * Bila `auto`, karakter bergerak sendiri (idle memantul pelan / berjalan di tempat / memasak / makan / melambai).
 */
export const Chibi = forwardRef<ChibiHandle, { look: Look; p?: V3; r?: number; s?: number; sit?: boolean; auto?: "idle" | "walk" | "wave" | "cook" | "eat" | "none"; wave?: boolean }>(
  function Chibi({ look, p = [0, 0, 0], r = 0, s = 1, sit, auto = "idle" }, ref) {
    const root = useRef<THREE.Group>(null);
    const body = useRef<THREE.Group>(null);
    const head = useRef<THREE.Group>(null);
    const sprout = useRef<THREE.Group>(null);
    const la = useRef<THREE.Group>(null), ra = useRef<THREE.Group>(null), ll = useRef<THREE.Group>(null), rl = useRef<THREE.Group>(null);
    const pose = useRef({ walk: 0, phase: 0 });
    const seed = useMemo(() => Math.random() * 10, []);
    useImperativeHandle(ref, () => ({ group: root.current, setPose: (walk, phase) => { pose.current.walk = walk; pose.current.phase = phase; } }), []);
    useFrame(({ clock }) => {
      const t = clock.elapsedTime + seed;
      let walk = pose.current.walk, ph = pose.current.phase;
      if (auto === "walk") { walk = 1; ph = t * 7; }
      const sw = Math.sin(ph) * 0.7 * walk;
      if (la.current) { la.current.rotation.x = sit ? -0.6 : auto === "wave" ? 0 : sw; la.current.rotation.z = 0.25; }
      if (ra.current) { ra.current.rotation.x = auto === "eat" ? -1.3 - Math.max(0, Math.sin(t * 1.6)) * 0.9 : sit ? -0.6 : auto === "cook" ? -1.05 + Math.sin(t * 6) * 0.25 : -sw; ra.current.rotation.z = auto === "wave" ? -2.5 - Math.sin(t * 6) * 0.35 : -0.25; }
      if (ll.current) ll.current.rotation.x = sit ? -1.45 : -sw;
      if (rl.current) rl.current.rotation.x = sit ? -1.45 : sw;
      if (body.current) {
        // pantulan mochi: saat berjalan badan memantul & sedikit memipih
        const b = walk ? Math.abs(Math.sin(ph)) : 0;
        body.current.position.y = sit ? -0.28 : walk ? b * 0.06 : Math.sin(t * 2) * 0.01;
        body.current.scale.set(1 + (walk ? (1 - b) * 0.03 : 0), 1 - (walk ? (1 - b) * 0.04 : Math.sin(t * 2) * 0.008), 1);
      }
      if (head.current && auto === "eat") { head.current.rotation.x = Math.max(0, Math.sin(t * 1.6)) * 0.12; head.current.rotation.y = 0; head.current.rotation.z = 0; }
      else if (head.current) { head.current.rotation.z = walk ? Math.sin(ph) * 0.06 : Math.sin(t * 0.9) * 0.05; head.current.rotation.y = walk ? 0 : Math.sin(t * 0.37) * 0.22; }
      if (sprout.current) sprout.current.rotation.z = Math.sin(t * 3) * 0.18 + (walk ? Math.sin(ph) * 0.25 : 0);
    });
    const L = look;
    const skin = L.skin === FAIR ? fairMat : m(L.skin || SKIN[0]);
    const hair = m(L.hair || HAIR[0]);
    const top = m(L.top || "#fff");
    const bottom = m(L.bottom || "#333");
    const accent = m(L.accent || "#5fcf4e");
    const cream = m("#fffaf0");
    const shoe = m(L.outfit === "girl" ? "#e0566e" : "#2a3a30");
    const leafM = m("#5fcf4e"), leafD = m("#17a463");
    const skirt = L.outfit === "dress" || L.outfit === "girl" || (!!L.fem && (L.outfit === "owner" || L.outfit === "cashier"));
    const hs = L.hairStyle || "short";
    return (
      <group ref={root} position={p} rotation={[0, r, 0]} scale={s}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><circleGeometry args={[0.3, 20]} /><meshBasicMaterial color="#0f3a2b" transparent opacity={0.2} depthWrite={false} /></mesh>
        <group ref={body}>
          <Bake>
          {/* kaki pendek & sepatu bulat */}
          {[[-0.09, ll], [0.09, rl]].map(([x, rf], i) => (
            <group key={i} ref={rf as any} position={[x as number, 0.3, 0]}>
              <P g={geo.cap} mt={bottom} p={[0, -0.11, 0]} s={[0.07, 0.07, 0.07]} />
              <P g={geo.ball} mt={shoe} p={[0, -0.26, 0.03]} s={[0.085, 0.06, 0.11]} />
            </group>
          ))}
          {/* badan mochi */}
          <P g={geo.ball} mt={top} p={[0, 0.52, 0]} s={[0.24, 0.27, 0.2]} />
          {!skirt && <P g={geo.ball} mt={bottom} p={[0, 0.36, 0]} s={[0.215, 0.1, 0.18]} />}
          {skirt && <mesh geometry={geo.skirt} material={L.outfit === "girl" || L.outfit === "dress" ? top : bottom} position={[0, 0.36, 0]} scale={[0.27, 0.2, 0.24]} castShadow />}
          {skirt && <mesh geometry={geo.ring} material={cream} position={[0, 0.265, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.27, 0.24, 0.3]} />}
          {/* penanda peran */}
          {L.outfit === "owner" && <>
            {/* kardigan terbuka: kemeja krem di tengah, bros daun kuning */}
            <P g={geo.ball} mt={cream} p={[0, 0.56, 0.155]} s={[0.07, 0.17, 0.05]} />
            <P g={geo.leaf} mt={accent} p={[0.12, 0.64, 0.16]} s={[0.035, 0.022, 0.015]} r={[0, 0, 0.6]} />
          </>}
          {L.outfit === "chef" && <>
            <mesh geometry={geo.ring} material={accent} position={[0, 0.74, 0.02]} rotation={[Math.PI / 2 - 0.15, 0, 0]} scale={[0.13, 0.12, 0.35]} />
            <P g={geo.ball} mt={accent} p={[0.05, 0.69, 0.15]} s={[0.05, 0.035, 0.02]} r={[0, 0, -0.5]} />
            {[0.58, 0.5].map((y) => <P key={y} g={geo.ball} mt={m("#17a463")} p={[0, y, 0.2]} s={0.018} />)}
          </>}
          {L.outfit === "waiter" && <>
            {/* celemek pipih menempel di badan: tali pinggang, kain, saku */}
            <P g={geo.ball} mt={cream} p={[0, 0.43, 0.175]} s={[0.15, 0.1, 0.012]} />
            <P g={geo.ball} mt={accent} p={[0.05, 0.42, 0.188]} s={[0.035, 0.025, 0.006]} />
          </>}
          {L.outfit === "cashier" && <>
            <P g={geo.ball} mt={cream} p={[0, 0.7, 0.13]} s={[0.08, 0.04, 0.03]} />
            <P g={geo.ball} mt={cream} p={[-0.11, 0.6, 0.165]} s={[0.04, 0.05, 0.012]} />
          </>}
          {L.outfit === "girl" && <P g={geo.ball} mt={accent} p={[0, 0.64, 0.17]} s={[0.05, 0.035, 0.02]} />}
          {L.outfit === "suit" && <P g={geo.ball} mt={accent} p={[0, 0.58, 0.17]} s={[0.025, 0.08, 0.015]} />}
          {/* lengan pendek & tangan bulat */}
          {[[-0.235, la], [0.235, ra]].map(([x, rf], i) => (
            <group key={i} ref={rf as any} position={[x as number, 0.64, 0]}>
              <P g={geo.cap} mt={top} p={[0, -0.09, 0]} s={[0.055, 0.07, 0.055]} />
              <P g={geo.ball} mt={L.outfit === "chef" ? cream : skin} p={[0, -0.2, 0]} s={0.055} />
            </group>
          ))}
          {/* kepala */}
          <group ref={head} position={[0, 0.98, 0]}>
            <Bake>
            <P g={geo.ball} mt={skin} p={[0, 0, 0]} s={[0.31, 0.28, 0.28]} />
            {/* mata titik oval + kilau kecil */}
            {[-0.095, 0.095].map((x) => (
              <group key={x} position={[x, -0.05, 0.252]} rotation={[0, x * 1.4, 0]}>
                {L.fem ? <>
                  {/* mata besar: putih tipis, iris cokelat, pupil, dua kilau, garis bulu mata atas + lentik */}
                  <mesh geometry={geo.ball} material={eyeMat} scale={[0.034, 0.05, 0.012]} />
                  <mesh geometry={geo.ball} material={irisMat} position={[0, -0.008, 0.004]} scale={[0.027, 0.036, 0.01]} />
                  <mesh geometry={geo.ball} material={eyeMat} position={[0, -0.006, 0.008]} scale={[0.013, 0.018, 0.008]} />
                  <mesh geometry={geo.ball} material={shineMat} position={[x > 0 ? -0.01 : 0.01, 0.016, 0.012]} scale={[0.011, 0.012, 0.006]} />
                  <mesh geometry={geo.ball} material={shineMat} position={[x > 0 ? 0.01 : -0.01, -0.022, 0.012]} scale={0.005} />
                  <mesh geometry={geo.ball} material={lidMat} position={[0, 0.042, 0.004]} scale={[0.04, 0.009, 0.008]} />
                  <mesh geometry={geo.ball} material={lidMat} position={[x > 0 ? 0.036 : -0.036, 0.046, 0.002]} rotation={[0, 0, x > 0 ? -0.6 : 0.6]} scale={[0.018, 0.006, 0.006]} />
                </> : <>
                  <mesh geometry={geo.ball} material={eyeMat} scale={[0.024, 0.04, 0.012]} />
                  <mesh geometry={geo.ball} material={shineMat} position={[0.008, 0.016, 0.008]} scale={0.008} />
                </>}
              </group>
            ))}
            {/* mulut senyum kecil */}
            <mesh geometry={geo.arc} material={L.fem ? lipMat : eyeMat} position={[0, -0.125, 0.255]} rotation={[0, 0, Math.PI + Math.PI * 0.1]} scale={L.fem ? 0.022 : 0.03} />
            {[-0.155, 0.155].map((x) => <mesh key={x} geometry={geo.ball} material={blushMat} position={[x, -0.1, 0.22]} rotation={[0, x * 3, 0]} scale={L.fem ? [0.055, 0.03, 0.01] : [0.05, 0.035, 0.01]} />)}
            {/* kacamata bulat pemilik */}
            {L.outfit === "owner" && <>
              {[-0.095, 0.095].map((x) => <mesh key={x} geometry={geo.ring} material={eyeMat} position={[x, -0.05, 0.262]} rotation={[0, x * 1.4, 0]} scale={[0.064, 0.064, 0.18]} />)}
              <P g={geo.cyl} mt={eyeMat} p={[0, -0.04, 0.276]} s={[0.006, 0.05, 0.006]} r={[0, 0, Math.PI / 2]} />
            </>}
            {/* rambut: helm mulus + poni samping satu sapuan */}
            <mesh geometry={geo.dome} material={hair} position={[0, 0.03, -0.02]} rotation={[-0.24, 0, 0]} scale={[0.325, 0.31, 0.3]} castShadow />
            {hs === "wavy" ? <>
              {/* gaya anime: poni runcing berhelai, sisakan dahi & mata terlihat */}
              {([[-0.19, 0.08, 0.2, 0.35], [-0.1, 0.07, 0.25, 0.12], [-0.01, 0.075, 0.265, -0.05], [0.09, 0.07, 0.255, -0.2], [0.18, 0.085, 0.21, -0.38]] as const).map(([x, y, z, rz], i) => <P key={i} g={geo.ball} mt={hair} p={[x, y, z]} s={[0.058, 0.115, 0.05]} r={[-0.25, 0, rz]} />)}
              {/* helai samping panjang lurus membingkai wajah, ujung melengkung ke dalam */}
              {[-1, 1].map((k) => <Fragment key={k}>
                <P g={geo.ball} mt={hair} p={[k * 0.272, -0.17, 0.07]} s={[0.055, 0.25, 0.07]} r={[0.08, 0, k * 0.06]} />
                <P g={geo.ball} mt={hair} p={[k * 0.255, -0.4, 0.1]} s={[0.045, 0.06, 0.055]} />
              </Fragment>)}
              {/* rambut belakang lurus panjang sampai pinggang */}
              <P g={geo.ball} mt={hair} p={[0, -0.04, -0.12]} s={[0.315, 0.28, 0.21]} />
              <P g={geo.ball} mt={hair} p={[0, -0.36, -0.2]} s={[0.29, 0.42, 0.11]} r={[0.12, 0, 0]} />
              <P g={geo.ball} mt={hair} p={[0, -0.7, -0.27]} s={[0.24, 0.1, 0.08]} />
              {/* pita besar di sisi kepala */}
              <group position={[0.2, 0.2, 0.08]} rotation={[0, 0.4, -0.35]}>
                <P g={geo.ball} mt={m("#f49aa8")} p={[-0.07, 0.01, 0]} s={[0.075, 0.05, 0.03]} r={[0, 0, 0.35]} />
                <P g={geo.ball} mt={m("#f49aa8")} p={[0.07, 0.01, 0]} s={[0.075, 0.05, 0.03]} r={[0, 0, -0.35]} />
                <P g={geo.ball} mt={m("#e0566e")} p={[0, 0, 0.012]} s={0.03} />
                <P g={geo.ball} mt={m("#f49aa8")} p={[-0.03, -0.06, -0.005]} s={[0.02, 0.05, 0.015]} r={[0, 0, -0.3]} />
                <P g={geo.ball} mt={m("#f49aa8")} p={[0.03, -0.06, -0.005]} s={[0.02, 0.05, 0.015]} r={[0, 0, 0.3]} />
              </group>
            </> : <P g={geo.ball} mt={hair} p={[-0.1, 0.17, 0.17]} s={[0.2, 0.08, 0.12]} r={[0.3, 0, 0.25]} />}
            {hs !== "short" && hs !== "wavy" && <P g={geo.ball} mt={hair} p={[0, -0.06, -0.12]} s={[0.3, hs === "bob" ? 0.22 : 0.27, 0.2]} />}
            {hs === "bob" && [-1, 1].map((k) => <P key={k} g={geo.ball} mt={hair} p={[k * 0.27, -0.1, 0.02]} s={[0.07, 0.14, 0.12]} />)}
            {hs === "long" && <P g={geo.cap} mt={hair} p={[0, -0.32, -0.16]} s={[0.21, 0.18, 0.08]} />}
            {hs === "twin" && [-1, 1].map((k) => <P key={k} g={geo.ball} mt={hair} p={[k * 0.3, -0.14, -0.04]} s={0.1} />)}
            {hs === "bun" && <P g={geo.ball} mt={hair} p={[0, 0.22, -0.18]} s={0.1} />}
            {/* tunas daun staf Ordelia */}
            {L.sprout && L.hat !== "toque" && L.hat !== "santa" && (
              <group ref={sprout} position={[0.02, 0.29, 0]}>
                <P g={geo.cyl} mt={leafD} p={[0, 0.04, 0]} s={[0.008, 0.08, 0.008]} />
                <P g={geo.leaf} mt={leafM} p={[-0.045, 0.09, 0]} s={[0.05, 0.022, 0.03]} r={[0, 0, 0.5]} />
                <P g={geo.leaf} mt={leafD} p={[0.045, 0.1, 0]} s={[0.05, 0.022, 0.03]} r={[0, 0, -0.5]} />
              </group>
            )}
            {/* topi per peran */}
            {L.hat === "toque" && <>
              <P g={geo.cyl} mt={cream} p={[0, 0.3, 0]} s={[0.215, 0.16, 0.215]} />
              <P g={geo.ball} mt={cream} p={[0, 0.42, 0]} s={[0.29, 0.15, 0.27]} />
              <P g={geo.cyl} mt={accent} p={[0, 0.26, 0]} s={[0.22, 0.04, 0.22]} />
              <P g={geo.leaf} mt={leafM} p={[0.17, 0.33, 0.12]} s={[0.05, 0.022, 0.03]} r={[0, -0.6, 0.6]} />
            </>}
            {L.hat === "band" && <>
              <mesh geometry={geo.ring} material={accent} position={[0, 0.12, 0]} rotation={[Math.PI / 2 + 0.2, 0, 0]} scale={[0.3, 0.29, 0.4]} />
              <P g={geo.ball} mt={accent} p={[-0.24, 0.16, -0.17]} s={[0.05, 0.035, 0.03]} r={[0, 0.5, 0.6]} />
            </>}
            {L.hat === "beret" && <>
              <mesh geometry={geo.dome} material={accent} position={[0, 0.12, 0]} scale={[0.31, 0.16, 0.3]} />
              <P g={geo.ball} mt={accent} p={[0, 0.13, 0.27]} s={[0.22, 0.02, 0.12]} r={[0.25, 0, 0]} />
            </>}
            {L.outfit === "girl" && L.hat !== "santa" && [0, 1, 2, 3, 4, 5, 6].map((i) => {
              const a = -1.4 + i * 0.47;
              return <P key={i} g={geo.ball} mt={m(i % 2 ? "#ffd977" : "#f49aa8")} p={[Math.sin(a) * 0.29, 0.24 + Math.cos(a) * 0.04, Math.cos(a) * 0.15]} s={0.05} />;
            })}
            {L.hat === "santa" && (
              // ikut sumbu & kemiringan helm rambut, sedikit lebih besar di segala arah: rambut tidak bisa menembus topi
              <group position={[0, 0.03, -0.02]} rotation={[-0.24, 0, 0]}>
                <mesh geometry={geo.dome} material={m("#e0566e")} position={[0, 0.09, 0]} scale={[0.338, 0.245, 0.315]} />
                <mesh geometry={geo.ring} material={cream} position={[0, 0.095, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[0.345, 0.322, 0.62]} />
                <group position={[0, 0.25, -0.02]} rotation={[-0.4, 0, -0.32]}>
                  <mesh position={[0, 0.19, 0]} material={m("#e0566e")}><coneGeometry args={[0.2, 0.4, 18]} /></mesh>
                  <P g={geo.ball} mt={cream} p={[0, 0.4, 0]} s={0.06} />
                </group>
              </group>
            )}
            </Bake>
          </group>
          </Bake>
        </group>
      </group>
    );
  },
);
