import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { B, C, mat } from "./parts";
import { useCanvasTex, SERIF, SANS } from "./tex";
import { STOREY } from "./layout";
import { StreetLamps, StringLights, Wreath, XmasTree } from "./decor";
import { Stroll } from "./MarketInside";
import { lookFor } from "./chibi";

/* Kota di sekitar rumah makan. Semua yang berulang memakai InstancedMesh: ratusan benda, belasan draw call. */
export const MARKET = { x: 92, z: -96 }; // pusat supermarket
const ROAD_Z = 16, ROAD2_Z = -60, ROAD_X = 44;

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

export function City({ quality, night = false, xmas = false }: { floors: number; name: string; quality: "low" | "high"; night?: boolean; xmas?: boolean }) {
  const lamps = useMemo(() => { const o: [number, number][] = []; for (let x = -260; x <= 260; x += 18) { o.push([x + 3, ROAD_Z - 4.6], [x + 12, ROAD_Z + 4.6], [x + 6, ROAD2_Z + 4.6]); } for (let z = -260; z <= 120; z += 18) o.push([ROAD_X - 4.6, z]); return o; }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow material={mat(xmas ? "#eef2f6" : night ? "#2f4a36" : "#a8dc95")}><planeGeometry args={[2400, 2400]} /></mesh>
      <Roads xmas={xmas} />
      <Blocks quality={quality} night={night} xmas={xmas} />
      <Trees xmas={xmas} />
      <StreetLamps pts={lamps} night={night} />
      <Cars count={quality === "high" ? 26 : 14} />
      <Walkers count={quality === "high" ? 10 : 5} xmas={xmas} />
      <Market />
    </group>
  );
}

function Roads({ xmas }: { xmas: boolean }) {
  const walk = xmas ? "#e6ebf1" : "#f1e6d0";
  const dash = useMemo(() => Array.from({ length: 70 }, (_, i) => -350 + i * 10), []);
  return (
    <group>
      {/* jalan depan, jalan belakang, jalan melintang */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, ROAD_Z]} material={mat("#5d6460", { rough: 0.95 })}><planeGeometry args={[1400, 8]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, ROAD2_Z]} material={mat("#5d6460", { rough: 0.95 })}><planeGeometry args={[1400, 8]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X, 0.002, -60]} material={mat("#5d6460", { rough: 0.95 })}><planeGeometry args={[8, 1400]} /></mesh>
      {dash.map((x) => <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, ROAD_Z]} material={mat("#efe9d8")}><planeGeometry args={[3, 0.18]} /></mesh>)}
      {dash.map((x) => <mesh key={"b" + x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, ROAD2_Z]} material={mat("#efe9d8")}><planeGeometry args={[3, 0.18]} /></mesh>)}
      {/* trotoar */}
      <B p={[0, 0, ROAD_Z - 5.75]} s={[1400, 0.14, 3.5]} c={walk} cast={false} />
      <B p={[0, 0, ROAD_Z + 5.75]} s={[1400, 0.14, 3.5]} c={walk} cast={false} />
      <B p={[0, 0, ROAD2_Z - 5.75]} s={[1400, 0.14, 3.5]} c={walk} cast={false} />
      <B p={[0, 0, ROAD2_Z + 5.75]} s={[1400, 0.14, 3.5]} c={walk} cast={false} />
      {/* zebra cross di depan rumah makan */}
      {Array.from({ length: 8 }).map((_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-3.5 + i, 0.012, ROAD_Z]} material={mat("#f3efe4")}><planeGeometry args={[0.5, 7]} /></mesh>)}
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
      {/* kanopi bergaris hijau-krem dengan tepi bergelombang */}
      {Array.from({ length: 16 }).map((_, k) => <mesh key={k} position={[-7.5 + k + 0.5, 2.25, 9.15]} rotation={[0.42, 0, 0]} material={mat(k % 2 ? "#f7f1e3" : "#17a463", { rough: 0.85 })}><boxGeometry args={[1, 0.05, 2.1]} /></mesh>)}
      {Array.from({ length: 16 }).map((_, k) => <mesh key={"s" + k} position={[-7.5 + k + 0.5, 1.82, 10.1]} rotation={[Math.PI / 2, 0, 0]} material={mat(k % 2 ? "#f7f1e3" : "#17a463", { rough: 0.85 })}><cylinderGeometry args={[0.5, 0.5, 0.05, 12, 1, false, 0, Math.PI]} /></mesh>)}
      {xmas && !base && <Wreath p={[0, 1.95, 8.35]} />}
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

function Blocks({ quality, night, xmas }: { quality: "low" | "high"; night: boolean; xmas: boolean }) {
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
        const w = 8 + r() * 5, d = 8 + r() * 5;
        const far = Math.hypot(x - 40, z + 40) > 120;
        out.push({ x: x + (r() - 0.5) * 2, z: z + (r() - 0.5) * 2, w, d, h: (far ? 10 : 5) + r() * (far ? 40 : 16), c: new THREE.Color(tones[Math.floor(r() * tones.length)]) });
      }
    return out;
  }, [quality]);
  const tex = useCanvasTex(64, 128, (g) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 64, 128);
    for (let y = 8; y < 128; y += 32) for (let x = 6; x < 64; x += 20) {
      g.fillStyle = "#c9a26f"; g.fillRect(x - 2, y - 2, 16, 20);
      g.fillStyle = "#7fb7c2"; g.fillRect(x, y, 12, 16);
      g.fillStyle = "#f49aa8"; g.fillRect(x - 2, y + 15, 16, 3);
    }
  }, []);
  const lit = useCanvasTex(64, 128, (g) => {
    g.fillStyle = "#000000"; g.fillRect(0, 0, 64, 128);
    let k = 0;
    for (let y = 8; y < 128; y += 32) for (let x = 6; x < 64; x += 20) { k++; if (k % 5 !== 2) { g.fillStyle = k % 3 ? "#ffd27a" : "#ffe9b8"; g.fillRect(x, y, 12, 16); } }
  }, []);
  useLayoutEffect(() => {
    const m = ref.current!; const o = new THREE.Object3D();
    const dim = new THREE.Color("#2c3e4a");
    items.forEach((b, i) => {
      o.position.set(b.x, b.h / 2, b.z); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, night ? b.c.clone().lerp(dim, 0.62) : b.c);
      if (caps.current) {
        // atap genteng warna-warni (salju putih saat Natal)
        o.position.set(b.x, b.h + 0.25, b.z); o.scale.set(b.w + 0.5, 0.5, b.d + 0.5); o.updateMatrix(); caps.current.setMatrixAt(i, o.matrix);
        caps.current.setColorAt(i, new THREE.Color(xmas ? "#ffffff" : ["#3f9a63", "#e0566e", "#f2a93b", "#0b8580", "#c4703f"][i % 5]));
      }
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (caps.current) { caps.current.instanceMatrix.needsUpdate = true; if (caps.current.instanceColor) caps.current.instanceColor.needsUpdate = true; }
    for (const t of [tex, lit]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3); }
  }, [items, tex, lit, night, xmas]);
  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, items.length]} castShadow={false} receiveShadow><boxGeometry /><meshStandardMaterial map={tex} roughness={0.9} emissiveMap={lit} emissive={night ? "#ffcf7a" : "#000000"} emissiveIntensity={night ? 1.1 : 0} /></instancedMesh>
      <instancedMesh ref={caps} args={[undefined, undefined, items.length]}><boxGeometry /><meshStandardMaterial roughness={0.7} /></instancedMesh>
    </group>
  );
}

function Trees({ xmas }: { xmas: boolean }) {
  const trunk = useRef<THREE.InstancedMesh>(null);
  const crown = useRef<THREE.InstancedMesh>(null);
  const snow = useRef<THREE.InstancedMesh>(null);
  const pts = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = -260; x <= 260; x += 12) { if (Math.abs(x) > 14) out.push([x, ROAD_Z - 6.6]); out.push([x + 6, ROAD_Z + 6.6]); if (Math.abs(x - MARKET.x) > 26) out.push([x, ROAD2_Z + 6.6]); }
    return out;
  }, []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    pts.forEach(([x, z], i) => {
      o.position.set(x, 1, z); o.scale.set(0.18, 2, 0.18); o.updateMatrix(); trunk.current!.setMatrixAt(i, o.matrix);
      const sc = 1.3 + ((i * 37) % 10) / 20;
      o.position.set(x, 2.8, z); o.scale.setScalar(sc); o.updateMatrix(); crown.current!.setMatrixAt(i, o.matrix);
      crown.current!.setColorAt(i, new THREE.Color(xmas ? (i % 2 ? "#2f6a46" : "#3a7a52") : ["#5fcf4e", "#3f9a63", "#7cc68c", "#9bd36a", "#f39bb0"][i % 5]));
      if (snow.current) { o.position.set(x, 2.8 + sc * 0.55, z); o.scale.set(sc * 0.8, sc * 0.35, sc * 0.8); o.updateMatrix(); snow.current.setMatrixAt(i, o.matrix); }
    });
    trunk.current!.instanceMatrix.needsUpdate = crown.current!.instanceMatrix.needsUpdate = true;
    crown.current!.instanceColor!.needsUpdate = true;
    if (snow.current) snow.current.instanceMatrix.needsUpdate = true;
  }, [pts, xmas]);
  return (
    <group>
      <instancedMesh ref={trunk} args={[undefined, mat("#6b4b33"), pts.length]}><cylinderGeometry args={[1, 1, 1, 6]} /></instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, pts.length]}><sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial roughness={0.85} /></instancedMesh>
      {xmas && <instancedMesh ref={snow} args={[undefined, mat("#ffffff", { rough: 1 }), pts.length]}><sphereGeometry args={[1, 8, 6]} /></instancedMesh>}
    </group>
  );
}

/* Mobil low-poly: bodi (diwarnai per instance) + kabin/roda gelap. */
function carGeo() {
  const body = mergeGeometries([new THREE.BoxGeometry(1.8, 0.6, 4).translate(0, 0.6, 0), new THREE.BoxGeometry(1.6, 0.55, 2).translate(0, 1.15, 0.2)].map((g) => g.toNonIndexed()));
  const wheels: THREE.BufferGeometry[] = [];
  for (const x of [-0.85, 0.85]) for (const z of [-1.3, 1.3]) wheels.push(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10).rotateZ(Math.PI / 2).translate(x, 0.33, z).toNonIndexed());
  wheels.push(new THREE.BoxGeometry(1.62, 0.45, 2.02).translate(0, 1.15, 0.2).toNonIndexed());
  return { body, dark: mergeGeometries(wheels) };
}
function Cars({ count }: { count: number }) {
  const geo = useMemo(carGeo, []);
  const body = useRef<THREE.InstancedMesh>(null);
  const dark = useRef<THREE.InstancedMesh>(null);
  const cars = useMemo(() => {
    const r = rng(11);
    const tones = ["#9fd6a6", "#f7f1e3", "#f49aa8", "#7cc2f0", "#ffd977", "#5fcf4e", "#ffb38a", "#c9b2e6"];
    return Array.from({ length: count }, (_, i) => {
      const lane = i % 5; // 0,1: jalan depan; 2: jalan belakang; 3,4: jalan melintang
      return { lane, t: r() * 700, speed: 7 + r() * 6, c: new THREE.Color(tones[i % tones.length]) };
    });
  }, [count]);
  useLayoutEffect(() => { cars.forEach((c, i) => body.current!.setColorAt(i, c.c)); body.current!.instanceColor!.needsUpdate = true; }, [cars]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    cars.forEach((c, i) => {
      c.t = (c.t + c.speed * d) % 700;
      const s = c.t - 350;
      if (c.lane === 0) { o.position.set(s, 0, ROAD_Z - 2); o.rotation.y = Math.PI / 2; }
      else if (c.lane === 1) { o.position.set(-s, 0, ROAD_Z + 2); o.rotation.y = -Math.PI / 2; }
      else if (c.lane === 2) { o.position.set(s, 0, ROAD2_Z + (i % 2 ? 2 : -2)); o.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2; if (i % 2) o.position.x = -s; }
      else if (c.lane === 3) { o.position.set(ROAD_X - 2, 0, -s - 60); o.rotation.y = Math.PI; }
      else { o.position.set(ROAD_X + 2, 0, s - 60); o.rotation.y = 0; }
      o.updateMatrix();
      body.current!.setMatrixAt(i, o.matrix); dark.current!.setMatrixAt(i, o.matrix);
    });
    body.current!.instanceMatrix.needsUpdate = dark.current!.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <instancedMesh ref={body} args={[geo.body, undefined, cars.length]} frustumCulled={false}><meshStandardMaterial roughness={0.45} metalness={0.3} /></instancedMesh>
      <instancedMesh ref={dark} args={[geo.dark, mat("#24292c", { rough: 0.5 }), cars.length]} frustumCulled={false} />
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
  return <>{routes.map((w) => <Stroll key={w.i} a={w.a} b={w.b} look={lookFor(w.i % 2 ? "dress" : w.i % 3 ? "casual" : "suit", 50 + w.i * 11, xmas)} speed={1 + (w.i % 3) * 0.15} />)}</>;
}

/** Segar Sentosa Market: gedung putih berbingkai hijau dengan atap rumah kaca melengkung, kanopi bergaris, dan parkir sepeda. */
export function Market() {
  const sign = useCanvasTex(1024, 200, (g) => {
    g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(0, 0, 1024, 200, 100); g.fill();
    g.strokeStyle = "#17a463"; g.lineWidth = 10; g.beginPath(); g.roundRect(8, 8, 1008, 184, 92); g.stroke();
    g.fillStyle = "#0b3d2a"; g.font = `400 86px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("Segar Sentosa", 512, 84);
    g.fillStyle = "#e0566e"; g.font = `800 28px ${SANS}`; g.fillText("PASAR SEGAR · SAYUR · DAGING · BUMBU", 512, 152);
  }, []);
  const { x, z } = MARKET;
  const frame = "#17a463";
  return (
    <group position={[x, 0, z]}>
      {[0, 1, 2].map((lv) => (
        <group key={lv} position={[0, lv * 5.5, 0]}>
          <B p={[0, 0, 0]} s={[56, 5.5, 36]} c="#fbf8f1" />
          <B p={[0, 0, 18.05]} s={[50, lv === 0 ? 4.2 : 3.8, 0.12]} c="#cdeee0" o={{ opacity: 0.7, rough: 0.05, metal: 0.2 }} cast={false} />
          {Array.from({ length: 11 }).map((_, k) => <B key={k} p={[-25 + k * 5, 0, 18.15]} s={[0.22, 5.5, 0.22]} c={frame} cast={false} />)}
          <B p={[0, lv === 0 ? 4.25 : 3.85, 18.12]} s={[56.2, 0.3, 0.4]} c={frame} cast={false} />
          <B p={[0, 5.3, 18.2]} s={[56.4, 0.2, 0.5]} c="#f7f1e3" cast={false} />
        </group>
      ))}
      {/* atap rumah kaca melengkung */}
      <mesh position={[0, 16.5, 0]} rotation={[0, 0, Math.PI / 2]} material={mat("#bfe8d2", { opacity: 0.8, rough: 0.1, metal: 0.1 })}><cylinderGeometry args={[18, 18, 56, 24, 1, false, Math.PI / 2, Math.PI]} /></mesh>
      {Array.from({ length: 8 }).map((_, k) => <mesh key={k} position={[-24.5 + k * 7, 16.5, 0]} rotation={[0, Math.PI / 2, 0]} material={mat(frame)}><torusGeometry args={[18, 0.18, 6, 24, Math.PI]} /></mesh>)}
      <mesh position={[0, 13.9, 18.4]}><planeGeometry args={[24, 4.7]} /><meshBasicMaterial map={sign} toneMapped={false} transparent /></mesh>
      {/* kanopi pintu masuk bergaris pink-krem */}
      {Array.from({ length: 18 }).map((_, k) => <B key={k} p={[-8.5 + k, 4.4, 21.5]} s={[1, 0.22, 7]} c={k % 2 ? "#fbf8f1" : "#f49aa8"} />)}
      {[-8.6, 8.6].map((px) => <B key={px} p={[px, 0, 24.6]} s={[0.3, 4.4, 0.3]} c={frame} />)}
      {/* pelataran, parkir, pot pohon */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 27]} material={mat("#efe6d4", { rough: 0.9 })}><planeGeometry args={[60, 18]} /></mesh>
      {Array.from({ length: 12 }).map((_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-27 + i * 5, 0.02, 31]} material={mat("#9fd6a6")}><planeGeometry args={[0.15, 6]} /></mesh>)}
      {[-22, -12, 13, 23].map((px, i) => <B key={px} p={[px, 0, 31]} s={[1.8, 1.4, 4]} c={["#f7f1e3", "#7cc2f0", "#ffd977", "#f49aa8"][i]} />)}
      {[-14, -6, 6, 14].map((px, i) => <group key={"p" + px}><B p={[px, 0, 22.5]} s={[1.2, 0.6, 1.2]} c={i % 2 ? "#fff1c9" : "#fde3e8"} /><mesh position={[px, 1.15, 22.5]} material={mat("#5fcf4e")}><sphereGeometry args={[0.7, 12, 10]} /></mesh></group>)}
    </group>
  );
}
