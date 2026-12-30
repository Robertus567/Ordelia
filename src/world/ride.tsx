import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Chibi, lookFor } from "./chibi";
import { MARKET } from "./City";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { blobTex } from "./cityfx";

/* Perjalanan Ordelia ke pasar: bukan terbang di atas atap, tapi naik skuter pengantar di jalan raya
   (lajur kiri, khas jalan Indonesia), dengan kamera mengikuti dari belakang. */

import { RIDE } from "./rideState";
export { RIDE };
const ROAD_Z = 16, ROAD2_Z = -60, ROAD_X = 44;

/* Lajur skuter: 2,9 m dari garis tengah di sisi kiri arah jalan (mobil di 1,3 m), jadi ada jarak ±0,5 m ke mobil
   dan ±0,9 m ke trotoar. Belok kiri menyusuri sudut dalam (radius 1,1 m), belok kanan melebar lewat tengah perempatan.
   Rute pulang punya jalur sendiri di lajur seberang, bukan rute berangkat yang dibalik (itu melawan arus). */
const L = 2.9;
const arc = (cx: number, cz: number, r: number, a0: number, a1: number): [number, number][] =>
  [0, 0.25, 0.5, 0.75, 1].map((k) => { const a = a0 + (a1 - a0) * k; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const D = Math.PI / 180;
const GO: [number, number][] = [
  [-3, 12.4], [3, 12.8], [10, ROAD_Z - L], [24, ROAD_Z - L], [ROAD_X - 6, ROAD_Z - L],
  ...arc(ROAD_X - 4, ROAD_Z - 4, 4 - L, 90 * D, 0),
  [ROAD_X - L, 4], [ROAD_X - L, -30], [ROAD_X - L, ROAD2_Z + 4],
  ...arc(ROAD_X + 4, ROAD2_Z + 4, 4 + L, 180 * D, 270 * D).slice(1),
  [ROAD_X + 10, ROAD2_Z - L], [64, ROAD2_Z - L], [MARKET.x - 9, ROAD2_Z - L], [MARKET.x - 1.6, ROAD2_Z - 4.4], [MARKET.x, ROAD2_Z - 7], [MARKET.x, ROAD2_Z - 9.6],
];
const BACK: [number, number][] = [
  [MARKET.x, ROAD2_Z - 9.6], [MARKET.x, ROAD2_Z - 6.6], [MARKET.x - 0.4, ROAD2_Z - 3], [MARKET.x - 2, ROAD2_Z + 0.2], [MARKET.x - 4.5, ROAD2_Z + 2.4], [MARKET.x - 8, ROAD2_Z + L], [64, ROAD2_Z + L], [ROAD_X + 8, ROAD2_Z + L],
  ...arc(ROAD_X + 4, ROAD2_Z + 4, 4 - L, 270 * D, 180 * D),
  [ROAD_X + L, ROAD2_Z + 10], [ROAD_X + L, -30], [ROAD_X + L, ROAD_Z - 4],
  ...arc(ROAD_X - 4, ROAD_Z - 4, 4 + L, 0, 90 * D).slice(1),
  [ROAD_X - 10, ROAD_Z + L], [20, ROAD_Z + L], [11, ROAD_Z + 2.6], [5, ROAD_Z - 1.4], [1, 12.8], [-3, 12.4],
];

export function ridePath(to: "market" | "inside") {
  const pts = (to === "market" ? GO : BACK).map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  // titik akhir yang dipandang kamera: fasad pasar / fasad kedai
  const goal = to === "market" ? new THREE.Vector3(MARKET.x, 5.2, MARKET.z + 18) : new THREE.Vector3(0, 2.4, 8);
  return { curve, goal, len: curve.getLength() };
}

const tmp = { f: new THREE.Vector3(), cam: new THREE.Vector3(), look: new THREE.Vector3(), end: new THREE.Vector3() };
/** Pose kamera kejar di titik e (0..1). Mengisi RIDE untuk skuter. Mengembalikan [posisi, arah pandang].
    Di akhir kamera mundur & turun di bawah kanopi, sejauh yang perlu agar papan nama tujuan muat utuh di layar apa pun. */
export function ridePose(r: ReturnType<typeof ridePath>, e: number, t: number, aspect = 1.6) {
  const p = r.curve.getPointAt(e);
  const f = r.curve.getTangentAt(Math.min(0.999, e)).normalize();
  const f2 = r.curve.getTangentAt(Math.min(0.999, e + 0.03)).normalize();
  const yaw = Math.atan2(f.x, f.z);
  const turn = Math.atan2(f.x * f2.z - f.z * f2.x, f.x * f2.x + f.z * f2.z);
  RIDE.on = true; RIDE.p.copy(p); RIDE.yaw = yaw; RIDE.roll = THREE.MathUtils.clamp(-turn * 4, -0.35, 0.35); RIDE.bob = Math.sin(t * 22) * 0.012;
  tmp.cam.copy(p).addScaledVector(f, -5.4); tmp.cam.y = 2.35;
  tmp.look.copy(p).addScaledVector(f, 7); tmp.look.y = 1.25;
  const end = THREE.MathUtils.smoothstep(e, 0.86, 1);
  if (end > 0) {
    // jarak agar lebar papan (pasar ±13 m, kedai ±7 m) muat: fov akhir 52°, tan(26°) ≈ 0,488
    const market = r.goal.y > 4;
    const half = market ? 14 : 8;
    const dist = Math.max(market ? 26 : 15, half / (0.488 * Math.max(0.3, aspect)));
    const fin = tmp.end.copy(r.goal);
    const tall = aspect < 1;
    if (market) fin.set(r.goal.x, tall ? 4.6 : 3.2, r.goal.z + dist + 2);
    else fin.set(r.goal.x + Math.min(dist, 30) * 0.35, 2.3, r.goal.z + Math.min(dist, 30));
    tmp.cam.lerp(fin, end);
    tmp.look.lerp(market ? tmp.end.set(r.goal.x, tall ? 11 : 8.6, r.goal.z) : r.goal, end);
  }
  // pengaman: kamera tidak pernah menempel ke pengendara (min. 4,6 m mendatar)
  const dx = tmp.cam.x - p.x, dz = tmp.cam.z - p.z, d = Math.hypot(dx, dz);
  if (d < 4.6) { const k = d > 0.01 ? 4.6 / d : 0; if (k) { tmp.cam.x = p.x + dx * k; tmp.cam.z = p.z + dz * k; } else tmp.cam.addScaledVector(f, -4.6); }
  return [tmp.cam, tmp.look] as const;
}

const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r);

/** Skuter klasik bergaya vespa: bodi belakang membulat, pelindung kaki melengkung, spakbor depan, setang berspion,
    jok cokelat, kotak antar blush di rak belakang, pengendara chibi, dan bayangan kontak di aspal. */
export function Scooter({ xmas, night = false }: { xmas: boolean; night?: boolean }) {
  const g = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const m = useMemo(() => ({
    body: new THREE.MeshStandardMaterial({ color: "#6fd35c", roughness: 0.28, metalness: 0.1, envMapIntensity: 1.3 }),
    cream: new THREE.MeshStandardMaterial({ color: "#fbf5e8", roughness: 0.4 }),
    seat: new THREE.MeshStandardMaterial({ color: "#6b4a33", roughness: 0.55 }),
    tire: new THREE.MeshStandardMaterial({ color: "#1f2422", roughness: 0.8 }),
    box: new THREE.MeshStandardMaterial({ color: "#f49aa8", roughness: 0.45 }),
    lamp: new THREE.MeshStandardMaterial({ color: "#fffbe6", emissive: new THREE.Color("#fff1c0"), emissiveIntensity: night ? 2.2 : 0.6 }),
    tail: new THREE.MeshStandardMaterial({ color: "#e0405a", emissive: new THREE.Color("#ff2040"), emissiveIntensity: night ? 1.6 : 0.3 }),
    chrome: new THREE.MeshStandardMaterial({ color: "#e4ebe8", metalness: 0.95, roughness: 0.18 }),
    shade: new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: 0.55, depthWrite: false }),
  }), [night]);
  const geo = useMemo(() => ({
    floor: rb(0.36, 0.07, 0.66, 0.03), shield: rb(0.46, 0.72, 0.08, 0.04), head: rb(0.34, 0.15, 0.2, 0.06),
    seat: rb(0.3, 0.1, 0.62, 0.05), box: rb(0.44, 0.38, 0.42, 0.06), rack: rb(0.4, 0.03, 0.42, 0.01),
  }), []);
  const look = useMemo(() => lookFor("owner", 2, xmas), [xmas]);
  useFrame(() => {
    if (!g.current) return;
    g.current.visible = RIDE.on;
    g.current.position.set(RIDE.p.x, RIDE.bob, RIDE.p.z);
    g.current.rotation.y = RIDE.yaw;
    if (tilt.current) tilt.current.rotation.z = RIDE.roll;
  });
  const wheel = (z: number) => (
    <group position={[0, 0.24, z]}>
      <mesh material={m.tire} rotation={[0, Math.PI / 2, 0]} castShadow><torusGeometry args={[0.17, 0.075, 12, 24]} /></mesh>
      <mesh material={m.chrome} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 0.09, 16]} /></mesh>
      <mesh material={m.body} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.05, 0.05, 0.11, 10]} /></mesh>
    </group>
  );
  return (
    <group ref={g} visible={false}>
      <mesh material={m.shade} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, -0.05]} renderOrder={1}><planeGeometry args={[1.1, 2.2]} /></mesh>
      <group ref={tilt}>
        {wheel(0.6)}{wheel(-0.58)}
        {/* dek kaki & bodi belakang membulat (khas vespa) */}
        <mesh geometry={geo.floor} material={m.cream} position={[0, 0.33, 0.06]} castShadow />
        <mesh material={m.body} position={[0, 0.52, -0.42]} scale={[0.27, 0.24, 0.46]} castShadow><sphereGeometry args={[1, 24, 16]} /></mesh>
        <mesh material={m.cream} position={[0, 0.5, -0.12]} scale={[0.2, 0.12, 0.08]}><sphereGeometry args={[1, 16, 10]} /></mesh>
        <mesh geometry={geo.seat} material={m.seat} position={[0, 0.8, -0.34]} castShadow />
        {/* pelindung kaki, spakbor depan, tiang kemudi */}
        <mesh geometry={geo.shield} material={m.body} position={[0, 0.66, 0.42]} rotation={[-0.22, 0, 0]} castShadow />
        <mesh material={m.body} position={[0, 0.4, 0.6]} scale={[0.15, 0.12, 0.28]} castShadow><sphereGeometry args={[1, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        <mesh material={m.chrome} position={[0, 0.78, 0.56]} rotation={[-0.22, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.62, 10]} /></mesh>
        <mesh geometry={geo.head} material={m.body} position={[0, 1.1, 0.6]} castShadow />
        <mesh material={m.chrome} position={[0, 1.13, 0.58]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.02, 0.02, 0.72, 8]} /></mesh>
        {[-1, 1].map((k) => <group key={k}>
          <mesh material={m.tire} position={[k * 0.33, 1.13, 0.58]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.032, 0.032, 0.11, 8]} /></mesh>
          <mesh material={m.chrome} position={[k * 0.22, 1.27, 0.6]} rotation={[0, 0, k * 0.3]}><cylinderGeometry args={[0.01, 0.01, 0.26, 6]} /></mesh>
          <mesh material={m.chrome} position={[k * 0.26, 1.4, 0.6]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.06, 0.06, 0.02, 14]} /></mesh>
        </group>)}
        <mesh material={m.lamp} position={[0, 1.1, 0.71]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.075, 0.075, 0.04, 16]} /></mesh>
        <mesh material={m.tail} position={[0, 0.6, -0.89]}><boxGeometry args={[0.14, 0.06, 0.03]} /></mesh>
        {/* rak & kotak antar */}
        <mesh geometry={geo.rack} material={m.chrome} position={[0, 0.89, -0.78]} />
        <mesh geometry={geo.box} material={m.box} position={[0, 1.1, -0.8]} castShadow />
        <mesh material={m.cream} position={[0, 1.12, -1.012]}><circleGeometry args={[0.1, 20]} /></mesh>
        <mesh material={m.body} position={[0, 1.12, -1.014]} rotation={[0, Math.PI, 0]}><circleGeometry args={[0.05, 16]} /></mesh>
        <Chibi look={look} p={[0, 0.47, -0.26]} sit auto="none" />
      </group>
    </group>
  );
}
