import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Chibi, lookFor } from "./chibi";
import { MARKET } from "./City";

/* Perjalanan Ordelia ke pasar: bukan terbang di atas atap, tapi naik skuter pengantar di jalan raya
   (lajur kiri, khas jalan Indonesia), dengan kamera mengikuti dari belakang. */

export const RIDE = { on: false, p: new THREE.Vector3(), yaw: 0, roll: 0, bob: 0 };
const ROAD_Z = 16, ROAD2_Z = -60, ROAD_X = 44;

/** Titik jalur skuter (y = 0) dari depan kedai ke pelataran pasar. */
const ROUTE: [number, number][] = [
  [-3, 12.4], [3, 13.6], [12, ROAD_Z - 1.5], [30, ROAD_Z - 1.5], [ROAD_X - 3.5, ROAD_Z - 2.2],
  [ROAD_X - 1.6, ROAD_Z - 7], [ROAD_X - 1.6, -10], [ROAD_X - 1.6, ROAD2_Z + 7], [ROAD_X + 3, ROAD2_Z - 1.6],
  [64, ROAD2_Z - 1.6], [MARKET.x - 10, ROAD2_Z - 2.2], [MARKET.x - 3, ROAD2_Z - 5], [MARKET.x, ROAD2_Z - 7],
];

export function ridePath(to: "market" | "inside") {
  const pts = ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z));
  if (to === "inside") pts.reverse();
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  // titik akhir yang dipandang kamera: fasad pasar / fasad kedai
  const goal = to === "market" ? new THREE.Vector3(MARKET.x, 5.2, MARKET.z + 18) : new THREE.Vector3(0, 2.4, 8);
  return { curve, goal, len: curve.getLength() };
}

const tmp = { f: new THREE.Vector3(), cam: new THREE.Vector3(), look: new THREE.Vector3() };
/** Pose kamera kejar di titik e (0..1). Mengisi RIDE untuk skuter. Mengembalikan [posisi, arah pandang]. */
export function ridePose(r: ReturnType<typeof ridePath>, e: number, t: number) {
  const p = r.curve.getPointAt(e);
  const f = r.curve.getTangentAt(Math.min(0.999, e)).normalize();
  const f2 = r.curve.getTangentAt(Math.min(0.999, e + 0.03)).normalize();
  const yaw = Math.atan2(f.x, f.z);
  const turn = Math.atan2(f.x * f2.z - f.z * f2.x, f.x * f2.x + f.z * f2.z);
  RIDE.on = true; RIDE.p.copy(p); RIDE.yaw = yaw; RIDE.roll = THREE.MathUtils.clamp(-turn * 4, -0.35, 0.35); RIDE.bob = Math.sin(t * 22) * 0.015;
  // kamera di belakang & sedikit di atas; di akhir naik pelan sambil menatap fasad tujuan
  const end = THREE.MathUtils.smoothstep(e, 0.82, 1);
  const back = 4.6 + end * 7, up = 2.1 + end * 2.4;
  tmp.cam.copy(p).addScaledVector(f, -back); tmp.cam.y = up;
  tmp.look.copy(p).addScaledVector(f, 6); tmp.look.y = 1.1;
  tmp.look.lerp(r.goal, end);
  return [tmp.cam, tmp.look] as const;
}

/** Skuter matcha dengan kotak antar blush dan pengendara. */
export function Scooter({ xmas }: { xmas: boolean }) {
  const g = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const m = useMemo(() => ({
    body: new THREE.MeshStandardMaterial({ color: "#5fcf4e", roughness: 0.35, metalness: 0.15 }),
    cream: new THREE.MeshStandardMaterial({ color: "#f7f1e3", roughness: 0.5 }),
    dark: new THREE.MeshStandardMaterial({ color: "#26302a", roughness: 0.6 }),
    box: new THREE.MeshStandardMaterial({ color: "#f49aa8", roughness: 0.5 }),
    lamp: new THREE.MeshBasicMaterial({ color: "#fff3c4", toneMapped: false }),
    chrome: new THREE.MeshStandardMaterial({ color: "#d9e2dd", metalness: 0.9, roughness: 0.25 }),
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
    <group position={[0, 0.27, z]}>
      <mesh material={m.dark} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.2, 0.08, 10, 20]} /></mesh>
      <mesh material={m.chrome} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.1, 0.1, 12]} /></mesh>
    </group>
  );
  return (
    <group ref={g} visible={false}>
      <group ref={tilt}>
        {wheel(0.62)}{wheel(-0.6)}
        {/* dek & bodi belakang */}
        <mesh material={m.body} position={[0, 0.38, -0.05]} castShadow><boxGeometry args={[0.36, 0.12, 0.9]} /></mesh>
        <mesh material={m.body} position={[0, 0.58, -0.42]} castShadow><capsuleGeometry args={[0.2, 0.42, 6, 12]} /></mesh>
        <mesh material={m.cream} position={[0, 0.86, -0.38]}><boxGeometry args={[0.32, 0.08, 0.6]} /></mesh>
        {/* tiang depan, perisai, setang, lampu */}
        <mesh material={m.body} position={[0, 0.72, 0.5]} rotation={[-0.32, 0, 0]} castShadow><boxGeometry args={[0.4, 0.78, 0.12]} /></mesh>
        <mesh material={m.chrome} position={[0, 1.12, 0.6]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.66, 8]} /></mesh>
        <mesh material={m.lamp} position={[0, 1.02, 0.68]}><sphereGeometry args={[0.08, 12, 10]} /></mesh>
        <mesh material={m.body} position={[0, 0.5, 0.64]}><boxGeometry args={[0.24, 0.12, 0.34]} /></mesh>
        {/* kotak antar belakang */}
        <mesh material={m.box} position={[0, 1.13, -0.74]} castShadow><boxGeometry args={[0.5, 0.42, 0.44]} /></mesh>
        <mesh material={m.cream} position={[0, 1.13, -0.965]}><circleGeometry args={[0.12, 16]} /></mesh>
        <mesh material={m.body} position={[0, 1.13, -0.968]} rotation={[0, 0, 0.6]}><circleGeometry args={[0.06, 3]} /></mesh>
        <Chibi look={look} p={[0, 0.5, -0.32]} sit auto="none" />
      </group>
    </group>
  );
}
