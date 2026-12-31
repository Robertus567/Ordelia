import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { RIDE } from "./rideState";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { B, C, mat } from "./parts";
import { useCanvasTex, SERIF, SANS } from "./tex";
import { STOREY } from "./layout";
import { StreetLamps, StringLights, Wreath, XmasTree } from "./decor";
import { Stroll } from "./MarketInside";
import { lookFor } from "./chibi";
import { ctex } from "./luxe";
import { blobMat, buildingMaterial, carGeos, crownGeo, grassTex, pavingTex, roadTex } from "./cityfx";

/* Kota di sekitar rumah makan. Semua yang berulang memakai InstancedMesh: ratusan benda, belasan draw call. */
export const MARKET = { x: 92, z: -96 }; // pusat supermarket
const ROAD_Z = 16, ROAD2_Z = -60, ROAD_X = 44;

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

export function City({ quality, night = false, xmas = false, shadows = false, lite = false }: { floors: number; name: string; quality: "low" | "high"; night?: boolean; xmas?: boolean; shadows?: boolean; lite?: boolean }) {
  // lite: pemandangan dari jendela restoran (mode jalan). Gedung versi ringan, tanpa supermarket di kejauhan
  // (tak terlihat dari jendela), mobil & pejalan kaki lebih sedikit.
  if (lite) quality = "low";
  const lamps = useMemo(() => { const o: [number, number][] = []; for (let x = -260; x <= 260; x += 18) { o.push([x + 3, ROAD_Z - 4.6], [x + 12, ROAD_Z + 4.6]); if (Math.abs(x + 6 - MARKET.x) > 16) o.push([x + 6, ROAD2_Z + 4.6]); } for (let z = -260; z <= 120; z += 18) o.push([ROAD_X - 4.6, z]); return o.filter(([x, z]) => !(Math.abs(x - ROAD_X) < 11 && (Math.abs(z - ROAD_Z) < 11 || Math.abs(z - ROAD2_Z) < 11))); }, []);
  return (
    <group>
      <Ground xmas={xmas} night={night} />
      <Roads xmas={xmas} night={night} />
      <Blocks quality={quality} night={night} xmas={xmas} shadows={shadows} />
      <Trees xmas={xmas} shadows={shadows} />
      <StreetLamps pts={lamps} night={night} />
      <Cars count={lite ? 10 : quality === "high" ? 26 : 14} night={night} shadows={shadows} />
      <Walkers count={lite ? 4 : quality === "high" ? 10 : 5} xmas={xmas} />
      {!lite && <Market night={night} xmas={xmas} />}
    </group>
  );
}

function Ground({ xmas, night }: { xmas: boolean; night: boolean }) {
  // material dibuat sekali per musim; siang/malam cukup mengganti warnanya (tanpa unggah ulang tekstur ke GPU)
  const m = useMemo(() => { const t = grassTex(xmas).clone(); t.needsUpdate = true; t.repeat.set(240, 240); return new THREE.MeshStandardMaterial({ map: t, roughness: 1 }); }, [xmas]);
  useEffect(() => () => { m.map?.dispose(); m.dispose(); }, [m]);
  useLayoutEffect(() => { m.color.set(night ? "#6f8f74" : "#ffffff"); }, [m, night]);
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow material={m}><planeGeometry args={[2400, 2400]} /></mesh>;
}

/** Jalan bertekstur aspal bermarka + trotoar paving berkanstin yang terputus rapi di simpang. */
function Roads({ xmas, night }: { xmas: boolean; night: boolean }) {
  const tint = night ? "#8c97a0" : "#ffffff";
  const road = useMemo(() => { const t = roadTex(xmas).clone(); t.needsUpdate = true; t.repeat.set(140, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }); }, [xmas]);
  const roadV = useMemo(() => { const m = road.clone(); m.map = road.map!.clone(); m.map.needsUpdate = true; m.map.center.set(0.5, 0.5); m.map.rotation = Math.PI / 2; m.map.repeat.set(140, 1); return m; }, [road]);
  const plain = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.95 }), []);
  useEffect(() => () => { for (const x of [road, roadV]) { x.map?.dispose(); x.dispose(); } }, [road, roadV]);
  useEffect(() => () => plain.dispose(), [plain]);
  useLayoutEffect(() => { road.color.set(tint); roadV.color.set(tint); plain.color.set(night ? "#3f4544" : "#4b5150"); }, [road, roadV, plain, tint, night]);
  const curb = mat(xmas ? "#f2f4f6" : "#d9d6cf", { rough: 0.8 });
  // ruas trotoar: [pusat, panjang, posisi silang, mendatar?]
  const segs = useMemo(() => {
    const out: { c: number; len: number; at: number; h: boolean }[] = [];
    const cut = (a: number, b: number, at: number, h: boolean, gaps: number[]) => {
      let s0 = a;
      for (const g of [...gaps].sort((x, y) => x - y)) { if (g - 4 > s0) out.push({ c: (s0 + g - 4) / 2, len: g - 4 - s0, at, h }); s0 = g + 4; }
      if (b > s0) out.push({ c: (s0 + b) / 2, len: b - s0, at, h });
    };
    for (const z of [ROAD_Z, ROAD2_Z]) for (const k of [-1, 1]) cut(-700, 700, z + k * 5.75, true, [ROAD_X]);
    for (const k of [-1, 1]) cut(-760, 640, ROAD_X + k * 5.75, false, [ROAD_Z, ROAD2_Z]);
    return out;
  }, []);
  const paveMats = useMemo(() => segs.map((sg) => {
    const t = pavingTex(xmas).clone(); t.needsUpdate = true;
    if (!sg.h) { t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; }
    t.repeat.set(sg.len / 4, 1.75);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, color: tint });
  }), [segs, xmas, tint]);
  return (
    <group>
      {[ROAD_Z, ROAD2_Z].map((z) => <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]} material={road} receiveShadow><planeGeometry args={[1400, 8]} /></mesh>)}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X, 0.002, -60]} material={roadV} receiveShadow><planeGeometry args={[8, 1400]} /></mesh>
      {segs.map((sg, i) => {
        const side = sg.h ? Math.sign(sg.at - (Math.abs(sg.at - ROAD_Z) < 7 ? ROAD_Z : ROAD2_Z)) : Math.sign(sg.at - ROAD_X);
        const curbAt = sg.at - side * 1.65;
        return (
          <group key={i}>
            <mesh position={sg.h ? [sg.c, 0.07, sg.at] : [sg.at, 0.07, sg.c]} material={paveMats[i]} receiveShadow><boxGeometry args={sg.h ? [sg.len, 0.14, 3.5] : [3.5, 0.14, sg.len]} /></mesh>
            <mesh position={sg.h ? [sg.c, 0.09, curbAt] : [curbAt, 0.09, sg.c]} material={curb} receiveShadow><boxGeometry args={sg.h ? [sg.len, 0.18, 0.22] : [0.22, 0.18, sg.len]} /></mesh>
          </group>
        );
      })}
      {/* simpang: aspal polos menutup marka yang berpotongan */}
      {[ROAD_Z, ROAD2_Z].map((z) => <mesh key={"x" + z} rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X, 0.004, z]} material={plain} receiveShadow><planeGeometry args={[8, 8]} /></mesh>)}
      {[ROAD_Z, ROAD2_Z].map((z) => [-1, 1].map((k) => <mesh key={"c" + z + k} rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X, 0.003, z + k * 5.75]} material={plain} receiveShadow><planeGeometry args={[8, 3.5]} /></mesh>))}
      {[ROAD_Z, ROAD2_Z].map((z) => [-1, 1].map((k) => <mesh key={"v" + z + k} rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X + k * 5.75, 0.003, z]} material={plain} receiveShadow><planeGeometry args={[3.5, 8]} /></mesh>))}
      {/* zebra cross di depan rumah makan & di simpang */}
      {Array.from({ length: 8 }).map((_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-3.5 + i, 0.012, ROAD_Z]} material={mat("#f3efe4", { rough: 0.6 })}><planeGeometry args={[0.5, 7]} /></mesh>)}
      {[ROAD_Z, ROAD2_Z].map((z) => Array.from({ length: 7 }).map((_, i) => <mesh key={"zx" + z + i} rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X - 6.6, 0.012, z - 3 + i]} material={mat("#f3efe4", { rough: 0.6 })}><planeGeometry args={[2.4, 0.5]} /></mesh>))}
    </group>
  );
}

/** Gedung kedai Ordelia: plester krem, kusen kayu oak, atap pelana hijau matcha, kanopi bergaris hijau-krem,
    papan nama hijau bergradasi, dan pot bunga blush. Tinggi mengikuti jumlah lantai (maks 5). */
export function Building({ floors, name, base, night = false, xmas = false }: { floors: number; name: string; base?: boolean; night?: boolean; xmas?: boolean }) {
  const n = Math.max(1, Math.min(5, floors));
  const sign = useCanvasTex(1024, 160, (g) => {
    const gr = g.createLinearGradient(0, 0, 1024, 0); gr.addColorStop(0, "#5fcf4e"); gr.addColorStop(0.55, "#17a463"); gr.addColorStop(1, "#0b8580");
    g.fillStyle = gr; g.beginPath(); g.roundRect(0, 0, 1024, 160, 80); g.fill();
    g.fillStyle = "#ffffff"; g.font = `400 80px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle";
    let s = 80; while (g.measureText(name).width > 880 && s > 30) { s -= 4; g.font = `400 ${s}px ${SERIF}`; }
    g.fillText(name, 512, 84);
  }, [name]);
  const plaster = xmas ? "#f6f3ee" : "#f7efe0";
  const oak = "#cfa878";
  const sage = "#9fd6a6";
  const win = night ? "#ffe0a0" : "#bfe3e6";
  const roof = xmas ? "#f7f9fb" : "#3f9a63";
  return (
    <group>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} position={[0, i * STOREY, 0]}>
          <B p={[0, 0, -11]} s={[24.4, STOREY, 0.3]} c={plaster} />
          <B p={[-12.1, 0, -1.5]} s={[0.3, STOREY, 19.4]} c={plaster} />
          <B p={[12.1, 0, -1.5]} s={[0.3, STOREY, 19.4]} c={plaster} />
          {i === 0 ? (
            <>
              <B p={[0, 0, 8.05]} s={[24.4, 0.7, 0.3]} c={sage} />
              <B p={[0, 0.7, 8]} s={[23.6, 2.2, 0.08]} c={win} o={{ opacity: night ? 0.85 : 0.5, rough: 0.05, metal: 0.2, emissive: night ? "#c88a3e" : undefined }} cast={false} />
              {Array.from({ length: 9 }).map((_, k) => <B key={k} p={[-12 + k * 3, 0, 8.12]} s={[0.18, STOREY, 0.18]} c={oak} />)}
              <B p={[0, 2.9, 8.12]} s={[24.6, 0.5, 0.3]} c={plaster} />
              <B p={[0, 2.88, 8.3]} s={[24.6, 0.06, 0.1]} c={oak} cast={false} />
            </>
          ) : (
            <>
              <B p={[0, 0, 8.05]} s={[24.4, STOREY, 0.25]} c={plaster} />
              {Array.from({ length: 6 }).map((_, k) => (
                <group key={k}>
                  {/* jendela lengkung berkusen kayu & kotak bunga */}
                  <B p={[-10 + k * 4, 0.7, 8.2]} s={[1.5, 1.9, 0.06]} c={win} o={{ emissive: night ? "#c88a3e" : undefined, rough: 0.1, metal: 0.2 }} cast={false} />
                  <mesh position={[-10 + k * 4, 2.6, 8.2]} material={mat(win, { emissive: night ? "#c88a3e" : undefined })}><circleGeometry args={[0.75, 16, 0, Math.PI]} /></mesh>
                  <B p={[-10 + k * 4, 0.55, 8.35]} s={[1.9, 0.26, 0.4]} c={oak} cast={false} />
                  {[-0.6, -0.2, 0.2, 0.6].map((dx, j) => <mesh key={dx} position={[-10 + k * 4 + dx, 0.92, 8.38]} material={mat(j % 2 ? "#f49aa8" : "#5fb07a")}><sphereGeometry args={[0.2, 8, 6]} /></mesh>)}
                </group>
              ))}
              <B p={[0, STOREY - 0.12, 8.2]} s={[24.6, 0.12, 0.3]} c={sage} cast={false} />
            </>
          )}
        </group>
      ))}
      {!base && <>
        {/* atap pelana hijau */}
        <B p={[0, n * STOREY, -1.5]} s={[24.8, 0.25, 19.8]} c={sage} />
        <mesh position={[0, n * STOREY + 1.3, -1.5]} rotation={[-Math.PI / 2, 0, 0]} scale={[25.4 / 1.732, 20.4, 2.4]} material={mat(roof, { rough: 0.6 })} castShadow><cylinderGeometry args={[1, 1, 1, 3]} /></mesh>
      </>}
      {!base && <mesh position={[0, 2.66, 8.34]}><planeGeometry args={[9, 0.5]} /><meshBasicMaterial map={sign} toneMapped={false} transparent /></mesh>}
      {xmas && !base && <Wreath p={[0, 1.95, 8.35]} />}
      <Storefront night={night} xmas={xmas} />
    </group>
  );
}

/** Bagian luar depan gedung (kanopi, pot, teras, lampu untai). Dipakai gedung di kota dan juga tampil dari dalam
    restoran saat mode jalan, supaya pemandangan dari jendela sama dengan kota saat perjalanan. */
export function Storefront({ night = false, xmas = false }: { night?: boolean; xmas?: boolean }) {
  return (
    <group>
        {/* kanopi bergaris hijau-krem dengan tepi bergelombang */}
        {Array.from({ length: 16 }).map((_, k) => <mesh key={k} position={[-7.5 + k + 0.5, 2.25, 9.15]} rotation={[0.42, 0, 0]} material={mat(k % 2 ? "#f7f1e3" : "#17a463", { rough: 0.85 })}><boxGeometry args={[1, 0.05, 2.1]} /></mesh>)}
        {Array.from({ length: 16 }).map((_, k) => <mesh key={"s" + k} position={[-7.5 + k + 0.5, 1.82, 10.1]} rotation={[Math.PI / 2, 0, 0]} material={mat(k % 2 ? "#f7f1e3" : "#17a463", { rough: 0.85 })}><cylinderGeometry args={[0.5, 0.5, 0.05, 12, 1, false, 0, Math.PI]} /></mesh>)}
        {xmas && <XmasTree p={[-9.5, 0, 10.6]} s={1.1} night={night} />}
        {[-9.8, 9.8].map((x) => <group key={x}><B p={[x, 0, 9.6]} s={[0.8, 0.55, 0.8]} c="#f49aa8" /><mesh position={[x, 1.1, 9.6]} material={mat("#5fb07a")}><sphereGeometry args={[0.6, 12, 10]} /></mesh></group>)}
        {/* teras: meja bistro & kursi rotan */}
        {[-5, -2.6, 2.6, 5].map((x) => <group key={x} position={[x, 0, 10.6]}>
          <B p={[0, 0, 0]} s={[0.05, 0.72, 0.05]} c="#26302a" />
          <mesh position={[0, 0.74, 0]} material={mat("#f3ecdf", { rough: 0.3 })}><cylinderGeometry args={[0.32, 0.32, 0.03, 20]} /></mesh>
          {[-0.45, 0.45].map((dx) => <B key={dx} p={[dx, 0.42, 0]} s={[0.36, 0.04, 0.36]} c="#d8b07a" />)}
        </group>)}
        <B p={[0, -0.01, 9.6]} s={[24.4, 0.02, 3]} c={xmas ? "#eef2f7" : "#e9dcc3"} cast={false} />
        <StringLights a={[-12.2, 3.2, 8.5]} b={[12.2, 3.2, 8.5]} n={30} sag={0.2} night={night} />
    </group>
  );
}

function Blocks({ quality, night, xmas, shadows }: { quality: "low" | "high"; night: boolean; xmas: boolean; shadows: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const caps = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const r = rng(7);
    const out: { x: number; z: number; w: number; d: number; h: number; c: THREE.Color }[] = [];
    const tones = ["#dff5e3", "#fde3e8", "#fff1c9", "#ffe1cc", "#e1ebf4", "#f7efe0", "#d4efe9", "#f3e1f2", "#e8f6c8", "#fff7e6"];
    const step = quality === "high" ? 15 : 19;
    for (let x = -330; x <= 330; x += step)
      for (let z = -330; z <= 160; z += step) {
        if ((Math.abs(x) > 200 || z < -220) && r() < 0.35) continue;
        const near = (v: number, c: number, m: number) => Math.abs(v - c) < m;
        if (near(z, ROAD_Z, 13) || near(z, ROAD2_Z, 13) || near(x, ROAD_X, 13)) continue;
        if (Math.abs(x) < 24 && z > -26 && z < 12) continue;
        if (x > -16 && x < 70 && z > 12 && z < 80) continue; // sudut pandang kamera ke gedung tetap terbuka
        if (x > MARKET.x - 44 && x < MARKET.x + 44 && z > MARKET.z - 40 && z < ROAD2_Z - 6) continue;
        if (x > 0 && x < 90 && z > -70 && z < 20 && Math.abs(z - ROAD2_Z) < 16) continue;
        if (x > MARKET.x - 26 && x < MARKET.x + 26 && z > ROAD2_Z && z < 4) continue; // taman depan pasar: kamera tiba melihat fasad utuh
        const w = 8 + r() * 5, d = 8 + r() * 5;
        const far = Math.hypot(x - 40, z + 40) > 120;
        out.push({ x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2, w, d, h: (far ? 10 : 5) + r() * (far ? 40 : 16), c: new THREE.Color(tones[Math.floor(r() * tones.length)]) });
      }
    return out;
  }, [quality]);
  const bmat = useMemo(() => buildingMaterial(false), []);
  useEffect(() => () => bmat.dispose(), [bmat]);
  useLayoutEffect(() => { bmat.emissive.set(night ? "#ffcf7a" : "#000000"); bmat.emissiveIntensity = night ? 1.15 : 0; }, [bmat, night]);
  useLayoutEffect(() => {
    const m = ref.current!; const o = new THREE.Object3D();
    const dim = new THREE.Color("#2c3e4a");
    items.forEach((b, i) => {
      o.position.set(b.x, b.h / 2, b.z); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, night ? b.c.clone().lerp(dim, 0.62) : b.c);
      if (caps.current) {
        // atap genteng warna-warni (salju putih saat Natal)
        o.position.set(b.x, b.h + 0.2, b.z); o.scale.set(b.w + 0.36, 0.4, b.d + 0.36); o.updateMatrix(); caps.current.setMatrixAt(i, o.matrix);
        caps.current.setColorAt(i, new THREE.Color(xmas ? "#ffffff" : ["#3f9a63", "#e0566e", "#f2a93b", "#0b8580", "#c4703f"][i % 5]));
      }
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (caps.current) { caps.current.instanceMatrix.needsUpdate = true; if (caps.current.instanceColor) caps.current.instanceColor.needsUpdate = true; }
  }, [items, night, xmas]);
  return (
    <group>
      <instancedMesh key={night ? "n" : "d"} ref={ref} args={[undefined, bmat, items.length]} castShadow={shadows} receiveShadow><boxGeometry /></instancedMesh>
      <instancedMesh ref={caps} args={[undefined, undefined, items.length]} castShadow={shadows} receiveShadow><boxGeometry /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    </group>
  );
}

function Trees({ xmas, shadows }: { xmas: boolean; shadows: boolean }) {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const snow = useRef<THREE.InstancedMesh>(null);
  const shade = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(crownGeo, []);
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), []);
  const blob = useMemo(() => blobMat(0.42), []);
  const pts = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = -260; x <= 260; x += 12) { if (Math.abs(x) > 14) out.push([x, ROAD_Z - 6.6]); out.push([x + 6, ROAD_Z + 6.6]); if (Math.abs(x - MARKET.x) > 26) out.push([x, ROAD2_Z + 6.6]); }
    // taman depan pasar
    for (const [dx, dz] of [[-20, 14], [-12, 26], [12, 22], [20, 12], [-22, 36], [18, 40], [0, 44]]) out.push([MARKET.x + dx, ROAD2_Z + 10 + dz]);
    return out;
  }, []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    pts.forEach(([x, z], i) => {
      const sc = 1.25 + ((i * 37) % 10) / 18;
      o.rotation.set(0, (i * 1.7) % 6.28, 0);
      o.position.set(x, 1.1, z); o.scale.set(0.2, 2.2, 0.2); o.updateMatrix(); trunk.current!.setMatrixAt(i, o.matrix);
      o.position.set(x, 2.55 + sc * 0.55, z); o.scale.set(sc, sc * 0.92, sc); o.updateMatrix(); crown.current!.setMatrixAt(i, o.matrix);
      crown.current!.setColorAt(i, new THREE.Color(xmas ? (i % 2 ? "#2f6a46" : "#3a7a52") : ["#5fbf4e", "#3f9a63", "#6cc07c", "#8cc95e", "#f39bb0"][i % 5]));
      if (snow.current) { o.position.set(x, 2.55 + sc * 1.05, z); o.scale.set(sc * 0.85, sc * 0.4, sc * 0.85); o.updateMatrix(); snow.current.setMatrixAt(i, o.matrix); }
      o.rotation.set(-Math.PI / 2, 0, 0); o.position.set(x + 0.5, 0.03, z + 0.35); o.scale.set(sc * 3.6, sc * 3.6, 1); o.updateMatrix(); shade.current!.setMatrixAt(i, o.matrix);
    });
    trunk.current!.instanceMatrix.needsUpdate = crown.current!.instanceMatrix.needsUpdate = shade.current!.instanceMatrix.needsUpdate = true;
    crown.current!.instanceColor!.needsUpdate = true;
    if (snow.current) snow.current.instanceMatrix.needsUpdate = true;
  }, [pts, xmas]);
  return (
    <group>
      <instancedMesh ref={trunk} args={[undefined, mat("#7a5638", { rough: 0.95 }), pts.length]} castShadow={shadows}><cylinderGeometry args={[0.7, 1, 1, 7]} /></instancedMesh>
      <instancedMesh ref={crown} args={[geo, leaf, pts.length]} castShadow={shadows} receiveShadow />
      {xmas && <instancedMesh ref={snow} args={[undefined, mat("#ffffff", { rough: 1 }), pts.length]}><sphereGeometry args={[1, 10, 6]} /></instancedMesh>}
      <instancedMesh ref={shade} args={[undefined, blob, pts.length]} renderOrder={1}><planeGeometry /></instancedMesh>
    </group>
  );
}

/* Mobil: bodi membulat diwarnai per instance, kaca & roda gelap, pelek, lampu; bayangan kontak ikut berjalan. */
function Cars({ count, night, shadows }: { count: number; night: boolean; shadows: boolean }) {
  const geo = useMemo(carGeos, []);
  const body = useRef<THREE.InstancedMesh>(null);
  const dark = useRef<THREE.InstancedMesh>(null);
  const rims = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.InstancedMesh>(null);
  const tail = useRef<THREE.InstancedMesh>(null);
  const shade = useRef<THREE.InstancedMesh>(null);
  const blob = useMemo(() => blobMat(0.5), []);
  const shadeGeo = useMemo(() => new THREE.PlaneGeometry(2.8, 5.2).rotateX(-Math.PI / 2).translate(0, 0.03, 0), []);
  const cars = useMemo(() => {
    const r = rng(11);
    const tones = ["#9fd6a6", "#f7f1e3", "#f49aa8", "#7cc2f0", "#ffd977", "#5fcf4e", "#ffb38a", "#c9b2e6"];
    return Array.from({ length: count }, (_, i) => {
      const lane = i % 5; // 0,1: jalan depan; 2: jalan belakang; 3,4: jalan melintang
      return { lane, t: r() * 700, speed: 7 + r() * 6, v: 9, c: new THREE.Color(tones[i % tones.length]) };
    });
  }, [count]);
  useLayoutEffect(() => { cars.forEach((c, i) => body.current!.setColorAt(i, c.c)); body.current!.instanceColor!.needsUpdate = true; }, [cars]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const all = [body.current, dark.current, rims.current, head.current, tail.current, shade.current];
    cars.forEach((c, i) => {
      // mobil memberi jalan pada skuter: mengerem bila skuter di depannya, menyingkir maju bila skuter tepat di belakang
      let want = c.speed;
      if (RIDE.on) {
        const s0 = c.t - 350;
        const [px, pz, fx, fz] = c.lane === 0 ? [s0, ROAD_Z - 1.3, 1, 0] : c.lane === 1 ? [-s0, ROAD_Z + 1.3, -1, 0]
          : c.lane === 2 ? (i % 2 ? [-s0, ROAD2_Z + 1.3, -1, 0] : [s0, ROAD2_Z - 1.3, 1, 0])
          : c.lane === 3 ? [ROAD_X - 1.3, -s0 - 60, 0, -1] : [ROAD_X + 1.3, s0 - 60, 0, 1];
        const dx = RIDE.p.x - px, dz = RIDE.p.z - pz;
        const ahead = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
        if (side < 4.6 && ahead > -3.2 && ahead < 16) want = 0;
        // dekat sekali dari arah mana pun: berhenti
        if (Math.hypot(dx, dz) < 7 && ahead > -2) want = 0;
        // perempatan: bila skuter mendekati/melintas, mobil menunggu di garis henti, yang sudah di tengah lanjut keluar
        for (const iz of [ROAD_Z, ROAD2_Z]) {
          if (Math.hypot(RIDE.p.x - ROAD_X, RIDE.p.z - iz) > 26) continue;
          const ix = ROAD_X - px, iz2 = iz - pz;
          const toI = ix * fx + iz2 * fz, off = Math.abs(ix * fz - iz2 * fx);
          if (off < 3 && toI > 5 && toI < 24) want = 0;
        }
        
      }
      c.v += (want - c.v) * Math.min(1, d * (want < c.v ? 12 : 1.5));
      c.t = (c.t + c.v * d + 700) % 700;
      const s = c.t - 350;
      if (c.lane === 0) { o.position.set(s, 0, ROAD_Z - 1.3); o.rotation.y = Math.PI / 2; }
      else if (c.lane === 1) { o.position.set(-s, 0, ROAD_Z + 1.3); o.rotation.y = -Math.PI / 2; }
      else if (c.lane === 2) { o.position.set(s, 0, ROAD2_Z + (i % 2 ? 1.3 : -1.3)); o.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2; if (i % 2) o.position.x = -s; }
      else if (c.lane === 3) { o.position.set(ROAD_X - 1.3, 0, -s - 60); o.rotation.y = Math.PI; }
      else { o.position.set(ROAD_X + 1.3, 0, s - 60); o.rotation.y = 0; }
      o.updateMatrix();
      for (const m of all) m?.setMatrixAt(i, o.matrix);
    });
    for (const m of all) if (m) m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <instancedMesh ref={body} args={[geo.body, undefined, cars.length]} frustumCulled={false} castShadow={shadows}><meshStandardMaterial roughness={0.32} metalness={0.25} envMapIntensity={1.2} /></instancedMesh>
      <instancedMesh ref={dark} args={[geo.dark, mat("#1d2427", { rough: 0.18, metal: 0.4 }), cars.length]} frustumCulled={false} />
      <instancedMesh ref={rims} args={[geo.rims, mat("#cfd6d6", { rough: 0.3, metal: 0.8 }), cars.length]} frustumCulled={false} />
      <instancedMesh ref={head} args={[geo.head, mat("#fffbe8", { emissive: night ? "#fff1c0" : "#8a8470" }), cars.length]} frustumCulled={false} />
      <instancedMesh ref={tail} args={[geo.tail, mat("#e0405a", { emissive: night ? "#ff3048" : "#5a1018" }), cars.length]} frustumCulled={false} />
      <instancedMesh ref={shade} args={[shadeGeo, blob, cars.length]} frustumCulled={false} renderOrder={1} />
    </group>
  );
}

/** Pejalan kaki chibi di trotoar depan rumah makan & alun-alun supermarket. */
function Walkers({ count, xmas }: { count: number; xmas: boolean }) {
  const routes = useMemo(() => {
    const r = rng(23);
    return Array.from({ length: count }, (_, i) => {
      const nearShop = i % 3 === 2;
      if (nearShop) { const z = ROAD2_Z - 8 - r() * 6; return { a: [MARKET.x - 18 + r() * 8, z] as [number, number], b: [MARKET.x + 10 + r() * 8, z] as [number, number], i }; }
      const z = i % 2 ? ROAD_Z - 5 - r() * 1.4 : ROAD_Z + 5 + r() * 1.4;
      const x0 = -40 + r() * 30;
      return { a: [x0, z] as [number, number], b: [x0 + 40 + r() * 30, z] as [number, number], i };
    });
  }, [count]);
  return <>{routes.map((w) => <Stroll key={w.i} dodge a={w.a} b={w.b} look={lookFor(w.i % 2 ? "dress" : w.i % 3 ? "casual" : "suit", 50 + w.i * 11, xmas)} speed={1 + (w.i % 3) * 0.15} />)}</>;
}

/** Greenhouse Grand Market: gedung belanja bertingkat bergaya grand hall. Podium tiga lantai berdinding kaca di antara pilaster batu,
    list kuningan, menara sudut berkubah tembaga, dua lantai atas yang mundur bertingkat dengan teras taman berbalustrade,
    atap rumah kaca di puncak, portiko berpilar di pintu masuk, dan papan nama hijau-emas. Kaca memantulkan langit (env map),
    semua massa memberi & menerima bayangan matahari. */
export function Market({ night = false, xmas = false }: { night?: boolean; xmas?: boolean }) {
  const sign = useCanvasTex(1024, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#14684a"); gr.addColorStop(1, "#0a3f2d");
    g.fillStyle = gr; g.beginPath(); g.roundRect(6, 6, 1012, 244, 40); g.fill();
    const br = g.createLinearGradient(0, 0, 1024, 0); br.addColorStop(0, "#b8893c"); br.addColorStop(0.5, "#f5dc9a"); br.addColorStop(1, "#b8893c");
    g.strokeStyle = br; g.lineWidth = 10; g.beginPath(); g.roundRect(10, 10, 1004, 236, 36); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.roundRect(26, 26, 972, 204, 26); g.stroke();
    g.fillStyle = "#fbf3df"; g.font = `400 104px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Greenhouse", 512, 112);
    g.fillStyle = br; g.font = `800 30px ${SANS}`; g.fillText("G R A N D   M A R K E T   ·   E S T .  2 0 2 6", 512, 196);
  }, []);
  const plate = useCanvasTex(1024, 96, (g) => {
    g.fillStyle = "#f4ecdc"; g.fillRect(0, 0, 1024, 96);
    g.fillStyle = "#8a6a2c"; g.font = `800 40px ${SANS}`; g.textAlign = "center"; g.textBaseline = "middle";
    const t = "FRESH PRODUCE  ·  BUTCHERY  ·  BAKERY  ·  PANTRY"; let f = 40;
    while (g.measureText(t).width > 940 && f > 18) { f -= 2; g.font = `800 ${f}px ${SANS}`; }
    g.fillText(t, 512, 50);
  }, []);
  const M = useMemo(() => {
    const stoneT = ctex("mstone", 256, 256, (g, r) => {
      g.fillStyle = "#f3ecdf"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 1600; i++) { g.fillStyle = r() > 0.5 ? "rgba(120,100,70,.05)" : "rgba(255,255,255,.35)"; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
      g.fillStyle = "rgba(110,90,60,.12)"; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 2);
      for (let y = 0; y < 256; y += 32) for (let x = (y / 32) % 2 ? 0 : 64; x < 256; x += 128) g.fillRect(x, y, 2, 32);
    });
    stoneT.repeat.set(6, 3);
    const glassT = ctex("mglass", 128, 256, (g, r) => {
      const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#e3f4f6"); gr.addColorStop(0.35, "#9fcfd6"); gr.addColorStop(0.7, "#5f9aa6"); gr.addColorStop(1, "#3f6f78");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 256);
      g.fillStyle = "rgba(255,236,190,.35)"; g.fillRect(6, 150, 116, 10); // lampu interior
      for (let x = 8; x < 120; x += 22) { g.fillStyle = "rgba(40,70,60,.28)"; g.fillRect(x, 190, 14, 60); } // siluet rak
      g.fillStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.moveTo(0, 60); g.lineTo(60, 0); g.lineTo(90, 0); g.lineTo(0, 100); g.closePath(); g.fill();
      g.fillStyle = "#1c6b4d"; g.fillRect(0, 0, 4, 256); g.fillRect(124, 0, 4, 256); g.fillRect(0, 0, 128, 4); g.fillRect(0, 252, 128, 4); g.fillRect(0, 126, 128, 3);
      for (let i = 0; i < 200; i++) { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(r() * 128, r() * 256, 1, 6); }
    });
    const glassLit = ctex("mglassLit", 128, 256, (g) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, 128, 256);
      const gr = g.createLinearGradient(0, 130, 0, 256); gr.addColorStop(0, "#ffe3a8"); gr.addColorStop(1, "#c98a3a");
      g.fillStyle = gr; g.fillRect(4, 130, 120, 122); g.fillStyle = "#fff2cc"; g.fillRect(6, 150, 116, 10);
    });
    const glass = (rx: number, ry: number) => { const t = glassT.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); const e = glassLit.clone(); e.needsUpdate = true; e.repeat.set(rx, ry);
      return new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.08, envMapIntensity: 1.5, emissiveMap: e, emissive: new THREE.Color(night ? "#ffd38a" : "#000000"), emissiveIntensity: night ? 1.2 : 0 }); };
    return {
      stone: new THREE.MeshStandardMaterial({ map: stoneT, color: night ? "#cfc6b8" : "#ffffff", roughness: 0.78 }),
      stoneD: new THREE.MeshStandardMaterial({ color: night ? "#a9a091" : "#e4d8c4", roughness: 0.85 }),
      brass: new THREE.MeshStandardMaterial({ color: "#d2ab5f", metalness: 0.9, roughness: 0.26, envMapIntensity: 1.4 }),
      green: new THREE.MeshStandardMaterial({ color: "#17704f", metalness: 0.35, roughness: 0.38 }),
      copper: new THREE.MeshStandardMaterial({ color: xmas ? "#f4f7fa" : "#3f9a73", metalness: 0.45, roughness: 0.42, envMapIntensity: 1.2 }),
      roofGlass: new THREE.MeshStandardMaterial({ color: "#cdeee2", metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.55, envMapIntensity: 1.6, side: THREE.DoubleSide }),
      revolve: new THREE.MeshStandardMaterial({ color: "#a9d6cc", metalness: 0.5, roughness: 0.05, transparent: true, opacity: 0.45, envMapIntensity: 1.6, side: THREE.DoubleSide }),
      door: new THREE.MeshStandardMaterial({ color: "#3d5c55", metalness: 0.7, roughness: 0.12, envMapIntensity: 1.5, emissive: new THREE.Color(night ? "#ffcf86" : "#000"), emissiveIntensity: night ? 0.6 : 0 }),
      awning: new THREE.MeshStandardMaterial({ color: "#0f5f42", roughness: 0.7 }),
      water: new THREE.MeshStandardMaterial({ color: "#7cc8d8", metalness: 0.6, roughness: 0.05, envMapIntensity: 1.8 }),
      spray: new THREE.MeshStandardMaterial({ color: "#e8f7fb", transparent: true, opacity: 0.45, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
      blossomP: new THREE.MeshStandardMaterial({ color: "#f49aa8", roughness: 0.8 }),
      blossomY: new THREE.MeshStandardMaterial({ color: "#ffd977", roughness: 0.8 }),
      wood: new THREE.MeshStandardMaterial({ color: "#b98a5a", roughness: 0.7 }),
      leaf: new THREE.MeshStandardMaterial({ color: xmas ? "#2f6a46" : "#4fae5c", roughness: 0.85 }),
      podGlass: glass(10, 3), upGlass: glass(9, 2), topGlass: glass(6, 1),
    };
  }, [night, xmas]);
  const car = useMemo(carGeos, []);
  const carShade = useMemo(() => blobMat(0.5), []);
  const plaza = useMemo(() => { const t = pavingTex(xmas).clone(); t.needsUpdate = true; t.repeat.set(15, 9); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); }, [xmas]);
  const balRef = useRef<THREE.InstancedMesh>(null);
  const balPts = useMemo(() => { const o: [number, number, number][] = []; for (let x = -27; x <= 27.01; x += 1.2) o.push([x, 16.45, 17.4]); for (let x = -22; x <= 22.01; x += 1.2) o.push([x, 26.35, 8.4]); return o; }, []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    balPts.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.scale.set(0.16, 0.9, 0.16); o.updateMatrix(); balRef.current!.setMatrixAt(i, o.matrix); });
    balRef.current!.instanceMatrix.needsUpdate = true;
  }, [balPts]);
  const { x, z } = MARKET;
  const S = (p: [number, number, number], s: [number, number, number], m: THREE.Material, cast = true) =>
    <mesh position={p} scale={s} material={m} castShadow={cast} receiveShadow><boxGeometry /></mesh>;
  return (
    <group position={[x, 0, z]}>
      {/* podium tiga lantai */}
      {S([0, 0.3, 0], [60.6, 0.6, 36.6], M.stoneD)}
      {S([0, 7.8, 0], [58, 15, 36], M.stone)}
      <mesh position={[0, 7.6, 18.03]} material={M.podGlass} receiveShadow><planeGeometry args={[50, 14.2]} /></mesh>
      {Array.from({ length: 11 }).map((_, k) => <group key={k}>{S([-25 + k * 5, 7.8, 18.3], [0.7, 15, 0.7], M.stone)}</group>)}
      {[5.3, 10.3].map((y) => <group key={y}>{S([0, y, 18.45], [56.6, 0.28, 0.5], M.brass, false)}</group>)}
      {S([0, 15.5, 0.2], [59.4, 1, 37], M.stone)}
      {S([0, 16.05, 18.55], [59.6, 0.12, 0.4], M.brass, false)}
      {/* menara sudut berkubah */}
      {[-1, 1].map((k) => (
        <group key={k} position={[k * 29.2, 0, 15.6]}>
          <mesh position={[0, 9.5, 0]} material={M.stone} castShadow receiveShadow><cylinderGeometry args={[3.2, 3.4, 19, 28]} /></mesh>
          {[5.3, 10.3, 15.3, 19].map((y) => <mesh key={y} position={[0, y, 0]} material={M.brass} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[3.32, 0.12, 8, 36]} /></mesh>)}
          <mesh position={[0, 19, 0]} material={M.copper} castShadow><sphereGeometry args={[3.35, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
          <mesh position={[0, 22.6, 0]} material={M.brass}><coneGeometry args={[0.3, 1.6, 10]} /></mesh>
          <mesh position={[0, 23.5, 0]} material={M.brass}><sphereGeometry args={[0.22, 12, 10]} /></mesh>
        </group>
      ))}
      {/* teras taman di atap podium */}
      <instancedMesh ref={balRef} args={[undefined, M.stone, balPts.length]} castShadow><cylinderGeometry args={[1, 1, 1, 8]} /></instancedMesh>
      {S([0, 16.95, 17.4], [55, 0.14, 0.3], M.stone, false)}
      {S([0, 26.85, 8.4], [45, 0.14, 0.3], M.stone, false)}
      {[-20, -12, 12, 20].map((px) => <group key={px}>{S([px, 16.4, 13.5], [3, 0.8, 1.4], M.stoneD)}<mesh position={[px, 17.3, 13.5]} scale={[1.6, 0.9, 0.8]} material={M.leaf} castShadow><sphereGeometry args={[1, 16, 12]} /></mesh></group>)}
      {/* dua lantai atas yang mundur bertingkat */}
      {S([0, 20.5, -4], [46, 10, 26], M.stone)}
      <mesh position={[0, 20.6, 9.03]} material={M.upGlass} receiveShadow><planeGeometry args={[42, 9]} /></mesh>
      {Array.from({ length: 10 }).map((_, k) => <group key={k}>{S([-21 + k * (42 / 9), 20.6, 9.2], [0.32, 9.2, 0.32], M.green, false)}</group>)}
      {S([0, 25.6, -3.8], [46.8, 0.6, 26.8], M.stone)}
      {S([0, 25.95, 9.6], [46.8, 0.12, 0.3], M.brass, false)}
      {S([0, 28.9, -6], [30, 6, 18], M.stone)}
      <mesh position={[0, 28.9, 3.03]} material={M.topGlass}><planeGeometry args={[27, 5.2]} /></mesh>
      {S([0, 32, -6], [30.8, 0.5, 18.8], M.stone)}
      {/* atap rumah kaca di puncak */}
      <mesh position={[0, 32.2, -6]} rotation={[0, 0, Math.PI / 2]} material={M.roofGlass}><cylinderGeometry args={[7, 7, 28, 28, 1, true, 0, Math.PI]} /></mesh>
      {Array.from({ length: 9 }).map((_, k) => <mesh key={k} position={[-14 + k * 3.5, 32.2, -6]} rotation={[0, Math.PI / 2, 0]} material={M.green}><torusGeometry args={[7, 0.14, 6, 28, Math.PI]} /></mesh>)}
      <mesh position={[0, 39.2, -6]} rotation={[0, 0, Math.PI / 2]} material={M.brass}><cylinderGeometry args={[0.18, 0.18, 28, 8]} /></mesh>
      <mesh position={[0, 41.2, -6]} material={M.brass}><coneGeometry args={[0.35, 3.2, 10]} /></mesh>
      {/* papan nama hijau-emas */}
      {S([0, 14.3, 18.8], [23, 6, 0.3], M.brass)}
      <mesh position={[0, 14.3, 18.97]}><planeGeometry args={[22.4, 5.6]} /><meshBasicMaterial map={sign} toneMapped={false} transparent /></mesh>
      {/* portiko berpilar di pintu masuk */}
      {[-9, -3.6, 3.6, 9].map((px) => (
        <group key={px} position={[px, 0, 23.6]}>
          {S([0, 0.75, 0], [1.3, 0.5, 1.3], M.stoneD)}
          <mesh position={[0, 4.15, 0]} material={M.stone} castShadow receiveShadow><cylinderGeometry args={[0.38, 0.46, 6.4, 20]} /></mesh>
          {S([0, 7.5, 0], [1.2, 0.35, 1.2], M.brass)}
        </group>
      ))}
      {S([0, 8.3, 21.1], [21.6, 1.3, 6.4], M.stone)}
      {S([0, 9.0, 21.1], [22.2, 0.14, 7], M.brass, false)}
      <mesh position={[0, 8.3, 24.32]}><planeGeometry args={[18, 1.0]} /><meshStandardMaterial map={plate} roughness={0.6} /></mesh>
      {S([0, 0.25, 21.3], [22, 0.5, 6.6], M.stoneD)}
      {S([0, 0.12, 25.1], [23, 0.25, 1.2], M.stoneD)}
      <mesh position={[0, 2.6, 18.8]} material={M.revolve}><cylinderGeometry args={[1.7, 1.7, 4.2, 28, 1, true]} /></mesh>
      <mesh position={[0, 4.8, 18.8]} material={M.brass} castShadow><cylinderGeometry args={[1.85, 1.85, 0.3, 28]} /></mesh>
      {[0, 1].map((k) => <mesh key={k} position={[0, 2.6, 18.8]} rotation={[0, k * Math.PI / 2 + 0.4, 0]} material={M.brass}><boxGeometry args={[3.3, 4.1, 0.05]} /></mesh>)}
      {[-5.5, 5.5].map((px) => <mesh key={px} position={[px, 2.6, 18.2]} material={M.door}><planeGeometry args={[4, 4.2]} /></mesh>)}
      {/* kanopi hijau tua di jendela lantai dasar */}
      {[-22.5, -17.5, -12.5, 12.5, 17.5, 22.5].map((px) => <mesh key={px} position={[px, 4.5, 19.3]} rotation={[0.5, 0, 0]} material={M.awning} castShadow><boxGeometry args={[4.4, 0.08, 2.2]} /></mesh>)}
      {/* pelataran, parkir, pot topiari */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 27]} material={plaza} receiveShadow><planeGeometry args={[60, 18]} /></mesh>
      {Array.from({ length: 12 }).map((_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-27 + i * 5, 0.02, 31]} material={mat("#f7f3ea")}><planeGeometry args={[0.15, 6]} /></mesh>)}
      {[-22, -12, 13, 23].map((px, i) => (
        <group key={px} position={[px + 2.5, 0, 31]}>
          <mesh geometry={car.body} material={mat(["#f7f1e3", "#7cc2f0", "#ffd977", "#f49aa8"][i], { rough: 0.32, metal: 0.25 })} castShadow receiveShadow />
          <mesh geometry={car.dark} material={mat("#1d2427", { rough: 0.18, metal: 0.4 })} />
          <mesh geometry={car.rims} material={mat("#cfd6d6", { rough: 0.3, metal: 0.8 })} />
          <mesh geometry={car.head} material={mat("#fffbe8")} /><mesh geometry={car.tail} material={mat("#e0405a")} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} material={carShade} renderOrder={1}><planeGeometry args={[2.8, 5.2]} /></mesh>
        </group>
      ))}
      {/* taman kota di seberang jalan: boulevard paving, air mancur, bedeng bunga, bangku */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 62]} material={plaza} receiveShadow><planeGeometry args={[7, 32]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-13, 0.016, 64]} material={plaza} receiveShadow><circleGeometry args={[8, 40]} /></mesh>
      <group position={[-13, 0, 64]}>
        <mesh position={[0, 0.35, 0]} material={M.stone} castShadow receiveShadow><cylinderGeometry args={[3.6, 3.8, 0.7, 36]} /></mesh>
        <mesh position={[0, 0.66, 0]} material={M.water} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[3.3, 36]} /></mesh>
        <mesh position={[0, 1.1, 0]} material={M.stone} castShadow><cylinderGeometry args={[0.35, 0.5, 1.4, 16]} /></mesh>
        <mesh position={[0, 1.85, 0]} material={M.stone} castShadow><cylinderGeometry args={[1.4, 0.4, 0.35, 28]} /></mesh>
        <mesh position={[0, 2.03, 0]} material={M.water} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1.25, 28]} /></mesh>
        <mesh position={[0, 2.5, 0]} material={M.brass}><sphereGeometry args={[0.28, 16, 12]} /></mesh>
        <mesh position={[0, 3.1, 0]} material={M.spray}><coneGeometry args={[0.5, 1.4, 16, 1, true]} /></mesh>
      </group>
      {[[-24, 56], [-24, 72], [-3.5, 54], [6.5, 56], [6.5, 70], [-3.5, 72]].map(([bx, bz], i) => (
        <group key={"bed" + i} position={[bx, 0, bz]}>
          <mesh position={[0, 0.2, 0]} material={M.stoneD} receiveShadow><boxGeometry args={[4.4, 0.4, 2.2]} /></mesh>
          {Array.from({ length: 8 }).map((_, k) => <mesh key={k} position={[-1.6 + (k % 4) * 1.07, 0.62, k < 4 ? -0.45 : 0.45]} material={k % 3 === 0 ? M.blossomY : k % 2 ? M.blossomP : M.leaf} castShadow><sphereGeometry args={[0.42, 12, 10]} /></mesh>)}
        </group>
      ))}
      {[[-6.2, 60], [-6.2, 66], [9, 63]].map(([bx, bz], i) => (
        <group key={"bench" + i} position={[bx, 0, bz]} rotation={[0, bx < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
          <mesh position={[0, 0.48, 0]} material={M.wood} castShadow><boxGeometry args={[2, 0.08, 0.5]} /></mesh>
          <mesh position={[0, 0.82, -0.22]} material={M.wood} castShadow><boxGeometry args={[2, 0.4, 0.06]} /></mesh>
          {[-0.85, 0.85].map((lx) => <mesh key={lx} position={[lx, 0.24, 0]} material={M.green}><boxGeometry args={[0.08, 0.48, 0.5]} /></mesh>)}
        </group>
      ))}
      {[-16, -12.5, 12.5, 16].map((px) => (
        <group key={"p" + px} position={[px, 0, 22.8]}>
          {S([0, 0.45, 0], [1.3, 0.9, 1.3], M.stoneD)}
          {S([0, 0.92, 0], [1.4, 0.06, 1.4], M.brass, false)}
          <mesh position={[0, 2.1, 0]} material={M.leaf} castShadow><coneGeometry args={[0.75, 2.4, 14]} /></mesh>
        </group>
      ))}
    </group>
  );
}
