import { Children, cloneElement, isValidElement, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { i18nCanvas, useLangKey } from "../ui/lang";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { hasWebGL, isMobile } from "../world/env";

/* Model 3D halaman profil Ordelia: "pulau kebun". Setiap benda berdiri di atas pulau rumput kecil yang melayang,
   diwarnai dengan shading kartun (tiga tingkat terang) dan garis tepi gelap: tanpa logam, tanpa emas.
   Semua dibangun dari bentuk dasar (tanpa file model); kanvas hanya berjalan saat terlihat di layar. */

export type ModelKind = "kedai" | "qr" | "wajan" | "nampan" | "tablet" | "peti" | "keranjang" | "buku" | "layar" | "tunas" | "pager";

const C = {
  leaf: "#5fcf4e", grass: "#7ed957", grass2: "#4fb84a", soil: "#c98d5e", soil2: "#a86d43",
  green: "#17a463", teal: "#0b8580", pink: "#f49aa8", rose: "#e0566e", butter: "#ffd977", amber: "#f2a93b",
  cream: "#fffaf0", ink: "#1f3a2c", sky: "#8fd3f4", lilac: "#c7b6f5",
};

/** Gradasi tiga anak tangga untuk MeshToonMaterial. */
let RAMP: THREE.DataTexture | null = null;
function ramp() {
  if (RAMP) return RAMP;
  const d = new Uint8Array([90, 90, 90, 255, 175, 175, 175, 255, 255, 255, 255, 255]);
  RAMP = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  RAMP.minFilter = RAMP.magFilter = THREE.NearestFilter;
  RAMP.needsUpdate = true;
  return RAMP;
}
const T = ({ c, e, o }: { c: string; e?: string; o?: number }) => (
  <meshToonMaterial color={c} gradientMap={ramp()} emissive={e || "#000"} emissiveIntensity={e ? 0.9 : 0} transparent={o != null} opacity={o ?? 1} />
);
/** Garis tepi kartun: salinan sedikit lebih besar, sisi belakang, warna tinta. */
function Ink({ children, s = 1.045 }: { children: ReactNode; s?: number }) {
  return <>{Children.map(children, (c) => isValidElement(c) ? cloneElement(c as React.ReactElement<{ scale?: number }>, { scale: s }) : c)}</>;
}
const INK = <meshBasicMaterial color={C.ink} side={THREE.BackSide} />;

/** Pulau rumput melayang: tempat setiap model berdiri. */
function Island({ r = 1.45, children, flowers = true }: { r?: number; children?: ReactNode; flowers?: boolean }) {
  const bits = useMemo(() => Array.from({ length: 9 }, (_, i) => { const a = i * 2.39 + 0.4, d = r * (0.72 + ((i * 37) % 20) / 100); return [Math.cos(a) * d, Math.sin(a) * d, i] as const; }), [r]);
  return (
    <group>
      <mesh position={[0, -0.11, 0]}><cylinderGeometry args={[r, r * 0.97, 0.22, 40]} /><T c={C.grass} /></mesh>
      <Ink s={1.025}><mesh position={[0, -0.11, 0]}><cylinderGeometry args={[r, r * 0.97, 0.22, 40]} />{INK}</mesh></Ink>
      <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[r * 0.97, r * 0.9, 0.08, 40]} /><T c={C.grass2} /></mesh>
      <mesh position={[0, -0.72, 0]}><cylinderGeometry args={[r * 0.9, r * 0.22, 0.86, 9]} /><T c={C.soil} /></mesh>
      <mesh position={[0, -0.6, 0]}><cylinderGeometry args={[r * 0.74, r * 0.62, 0.05, 9]} /><T c={C.soil2} /></mesh>
      <mesh position={[0.2, -1.22, 0.1]}><coneGeometry args={[0.12, 0.3, 6]} /><T c={C.soil2} /></mesh>
      {flowers && bits.map(([x, z, i]) => i % 3 === 0
        ? <group key={i} position={[x, 0, z]}><mesh position={[0, 0.06, 0]}><sphereGeometry args={[0.07, 10, 8]} /><T c={i % 2 ? C.pink : C.butter} /></mesh><mesh position={[0, 0.06, 0]}><sphereGeometry args={[0.03, 8, 6]} /><T c={C.cream} /></mesh></group>
        : <mesh key={i} position={[x, 0.07, z]} rotation-z={(i % 4) * 0.2}><coneGeometry args={[0.05, 0.18, 5]} /><T c={C.grass2} /></mesh>)}
      {children}
    </group>
  );
}

/** Ayunan pelan: bergoyang kiri-kanan (bukan berputar penuh), condong ke arah kursor. */
function Sway({ children, speed = 1 }: { children: ReactNode; speed?: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock, pointer }) => {
    const t = clock.elapsedTime * speed;
    if (!g.current) return;
    g.current.position.y = Math.sin(t * 1.1) * 0.06;
    g.current.rotation.y = -0.5 + Math.sin(t * 0.45) * 0.55 + pointer.x * 0.3;
    g.current.rotation.x = -pointer.y * 0.1;
  });
  return <group ref={g}>{children}</group>;
}

/** Kanvas bertekstur sederhana untuk layar & kertas. */
function useTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const lang = useLangKey();
  return useMemo(() => {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d")!; i18nCanvas(g); draw(g);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
}
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

/* ---------------- model ---------------- */

function Kedai() {
  const smoke = useRef<THREE.Group>(null);
  useFrame(({ clock }) => smoke.current?.children.forEach((m, i) => { const t = (clock.elapsedTime * 0.4 + i / 3) % 1; m.position.y = 1.65 + t * 0.7; m.scale.setScalar(0.08 + t * 0.12); }));
  return (
    <Island>
      <group position={[-0.1, 0, -0.1]}>
        <mesh position={[0, 0.42, 0]}><boxGeometry args={[1.3, 0.84, 0.95]} /><T c={C.cream} /></mesh>
        <Ink><mesh position={[0, 0.42, 0]}><boxGeometry args={[1.3, 0.84, 0.95]} />{INK}</mesh></Ink>
        <mesh position={[0, 1.08, 0]} rotation-y={Math.PI / 4} scale={[1, 1, 1]}><coneGeometry args={[1.05, 0.55, 4]} /><T c={C.green} /></mesh>
        <mesh position={[0.38, 1.25, -0.15]}><boxGeometry args={[0.16, 0.35, 0.16]} /><T c={C.rose} /></mesh>
        <group ref={smoke}>{[0, 1, 2].map((i) => <mesh key={i} position={[0.38, 1.6, -0.15]}><sphereGeometry args={[1, 10, 8]} /><T c="#ffffff" o={0.8} /></mesh>)}</group>
        {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[-0.6 + i * 0.2, 0.78, 0.6]} rotation-x={0.6}><boxGeometry args={[0.2, 0.04, 0.34]} /><T c={i % 2 ? C.cream : C.pink} /></mesh>)}
        <mesh position={[0, 0.28, 0.48]}><boxGeometry args={[0.3, 0.52, 0.02]} /><T c={C.teal} /></mesh>
        {[-0.42, 0.42].map((x) => <mesh key={x} position={[x, 0.42, 0.48]}><boxGeometry args={[0.28, 0.24, 0.02]} /><T c={C.butter} e="#ffcf55" /></mesh>)}
        <mesh position={[0, 0.94, 0.49]}><boxGeometry args={[0.7, 0.13, 0.02]} /><T c={C.ink} /></mesh>
      </group>
      <group position={[0.95, 0, 0.45]}>
        <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.05, 0.06, 0.4, 6]} /><T c={C.soil2} /></mesh>
        <mesh position={[0, 0.55, 0]}><icosahedronGeometry args={[0.3, 0]} /><T c={C.leaf} /></mesh>
        <mesh position={[0, 0.82, 0]}><icosahedronGeometry args={[0.2, 0]} /><T c={C.grass2} /></mesh>
      </group>
      <mesh position={[-0.9, 0.1, 0.65]}><boxGeometry args={[0.4, 0.06, 0.16]} /><T c={C.amber} /></mesh>
    </Island>
  );
}

function Qr() {
  const phone = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (phone.current) { phone.current.position.y = 1.25 + Math.sin(clock.elapsedTime * 1.6) * 0.1; phone.current.rotation.z = Math.sin(clock.elapsedTime) * 0.08; } });
  const qr = useTex(128, 128, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 128); g.fillStyle = C.ink; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if ((x * 7 + y * 13 + x * y) % 3 === 0 || (x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5)) g.fillRect(10 + x * 12, 10 + y * 12, 11, 11); });
  const scr = useTex(160, 300, (g) => {
    const gr = g.createLinearGradient(0, 0, 160, 0); gr.addColorStop(0, C.leaf); gr.addColorStop(1, C.teal); g.fillStyle = gr; g.fillRect(0, 0, 160, 300);
    g.fillStyle = "#fff"; g.font = "700 17px sans-serif"; g.fillText("Meja A3", 14, 30);
    const cols = [C.pink, C.butter, "#c9f0c0"];
    for (let i = 0; i < 3; i++) { g.fillStyle = "#fff"; rr(g, 10, 48 + i * 70, 140, 60, 12); g.fillStyle = cols[i]; g.beginPath(); g.arc(38, 78 + i * 70, 18, 0, 7); g.fill(); g.fillStyle = "#cfe3d6"; rr(g, 64, 66 + i * 70, 70, 9, 4); g.fillStyle = C.green; rr(g, 64, 82 + i * 70, 40, 9, 4); }
    g.fillStyle = C.butter; rr(g, 14, 262, 132, 28, 14);
  });
  return (
    <Island>
      <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.07, 0.12, 0.7, 10]} /><T c={C.cream} /></mesh>
      <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.75, 0.75, 0.07, 32]} /><T c={C.pink} /></mesh>
      <Ink><mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.75, 0.75, 0.07, 32]} />{INK}</mesh></Ink>
      <group position={[0.25, 0.76, -0.15]} rotation-y={-0.3}>
        <mesh position={[0, 0.2, 0]} rotation-x={-0.15}><boxGeometry args={[0.36, 0.42, 0.05]} /><T c={C.green} /></mesh>
        <mesh position={[0, 0.22, 0.03]} rotation-x={-0.15}><planeGeometry args={[0.28, 0.28]} /><meshBasicMaterial map={qr} /></mesh>
      </group>
      <mesh position={[-0.35, 0.82, 0.2]}><cylinderGeometry args={[0.09, 0.07, 0.18, 14]} /><T c={C.sky} o={0.75} /></mesh>
      <group ref={phone} position={[-0.25, 1.25, 0.3]} rotation-x={-0.2}>
        <mesh><boxGeometry args={[0.5, 0.92, 0.06]} /><T c={C.ink} /></mesh>
        <mesh position={[0, 0, 0.031]}><planeGeometry args={[0.44, 0.84]} /><meshBasicMaterial map={scr} toneMapped={false} /></mesh>
      </group>
    </Island>
  );
}

function Wajan() {
  const bits = useRef<THREE.Group>(null), fire = useRef<THREE.Group>(null), wok = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (wok.current) wok.current.rotation.z = Math.sin(t * 3) * 0.08;
    bits.current?.children.forEach((m, i) => { const p = (t * 1.3 + i * 0.17) % 1; m.position.y = 0.95 + Math.sin(p * Math.PI) * 0.75; m.rotation.x = t * 3 + i; });
    fire.current?.children.forEach((m, i) => { m.scale.y = 0.8 + Math.sin(t * 12 + i * 2) * 0.25; });
  });
  return (
    <Island>
      <mesh position={[0, 0.3, 0]}><boxGeometry args={[1.2, 0.6, 0.85]} /><T c={C.cream} /></mesh>
      <Ink><mesh position={[0, 0.3, 0]}><boxGeometry args={[1.2, 0.6, 0.85]} />{INK}</mesh></Ink>
      {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.3, 0.43]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.07, 0.07, 0.04, 14]} /><T c={C.rose} /></mesh>)}
      <group ref={fire} position={[0, 0.62, 0]}>{[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[Math.cos(i * 1.26) * 0.2, 0.08, Math.sin(i * 1.26) * 0.2]}><coneGeometry args={[0.07, 0.22, 6]} /><T c={i % 2 ? C.amber : C.butter} e={i % 2 ? "#ff9b2e" : "#ffd24d"} /></mesh>)}</group>
      <group ref={wok} position={[0, 0.82, 0]}>
        <mesh rotation-x={Math.PI}><sphereGeometry args={[0.55, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2.6]} /><meshToonMaterial color="#3f5d55" gradientMap={ramp()} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0.78, 0.08, 0]} rotation-z={-0.25}><cylinderGeometry args={[0.04, 0.05, 0.6, 8]} /><T c={C.soil2} /></mesh>
        <mesh position={[0, -0.12, 0]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.38, 24]} /><T c={C.amber} /></mesh>
      </group>
      <group ref={bits}>{[C.rose, C.leaf, C.butter, "#ff8a5b", C.leaf].map((c, i) => <mesh key={i} position={[Math.cos(i * 1.3) * 0.2, 1, Math.sin(i * 1.3) * 0.15]}><boxGeometry args={[0.1, 0.1, 0.1]} /><T c={c} /></mesh>)}</group>
    </Island>
  );
}

function Nampan() {
  const chk = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (chk.current) { const s = 1 + Math.max(0, Math.sin(clock.elapsedTime * 2)) * 0.15; chk.current.scale.setScalar(s); chk.current.rotation.y = clock.elapsedTime; } });
  return (
    <Island>
      <group position={[0, 0.25, 0]} rotation-y={0.3}>
        <mesh><boxGeometry args={[1.6, 0.08, 1.05]} /><T c={C.teal} /></mesh>
        <Ink s={1.02}><mesh><boxGeometry args={[1.6, 0.08, 1.05]} />{INK}</mesh></Ink>
        <group position={[-0.4, 0.04, 0]}>
          <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.34, 0.2, 0.3, 24]} /><T c={C.cream} /></mesh>
          <mesh position={[0, 0.3, 0]} scale={[1, 0.55, 1]}><sphereGeometry args={[0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /><T c="#ffffff" /></mesh>
          <mesh position={[0.12, 0.42, 0.08]}><sphereGeometry args={[0.06, 10, 8]} /><T c={C.rose} /></mesh>
        </group>
        <group position={[0.38, 0.04, -0.15]}>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.36, 0.34, 0.05, 24]} /><T c={C.pink} /></mesh>
          {[-0.12, 0, 0.12].map((z, i) => <group key={i} position={[0, 0.1, z]} rotation-z={Math.PI / 2}><mesh><cylinderGeometry args={[0.01, 0.01, 0.6, 5]} /><T c={C.soil} /></mesh>{[-0.12, 0, 0.12].map((y) => <mesh key={y} position={[0, y, 0]}><boxGeometry args={[0.08, 0.08, 0.08]} /><T c="#9a4b26" /></mesh>)}</group>)}
        </group>
        <group position={[0.5, 0.04, 0.32]}>
          <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.12, 0.1, 0.42, 16]} /><T c={C.butter} o={0.85} /></mesh>
          <mesh position={[0.04, 0.48, 0]} rotation-z={-0.2}><cylinderGeometry args={[0.015, 0.015, 0.3, 6]} /><T c={C.rose} /></mesh>
        </group>
      </group>
      <group ref={chk} position={[0.95, 1.25, -0.1]}>
        <mesh><cylinderGeometry args={[0.22, 0.22, 0.06, 24]} /><T c={C.green} /></mesh>
        <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.08, 0.12, 20, 1, 0, Math.PI * 1.2]} /><meshBasicMaterial color="#fff" /></mesh>
      </group>
    </Island>
  );
}

function Tablet() {
  const paper = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (paper.current) { const p = (clock.elapsedTime * 0.35) % 1; paper.current.scale.y = 0.15 + p; paper.current.position.y = 0.58 + (0.15 + p) * 0.25; } });
  const scr = useTex(256, 180, (g) => {
    g.fillStyle = "#f4fbef"; g.fillRect(0, 0, 256, 180);
    const gr = g.createLinearGradient(0, 0, 256, 0); gr.addColorStop(0, C.leaf); gr.addColorStop(1, C.teal); g.fillStyle = gr; rr(g, 12, 12, 232, 64, 14);
    g.fillStyle = "#fff"; g.font = "600 14px sans-serif"; g.fillText("Total", 26, 36); g.font = "800 24px sans-serif"; g.fillText("Rp 128.000", 26, 64);
    const cs = [C.butter, C.pink, "#c9f0c0", "#cfe3ff"]; ["Tunai", "QRIS", "Debit", "Transfer"].forEach((l, i) => { g.fillStyle = cs[i]; rr(g, 12 + (i % 2) * 118, 88 + Math.floor(i / 2) * 44, 110, 36, 10); g.fillStyle = C.ink; g.font = "700 14px sans-serif"; g.fillText(l, 26 + (i % 2) * 118, 111 + Math.floor(i / 2) * 44); });
  });
  return (
    <Island>
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[1.5, 0.4, 0.8]} /><T c={C.cream} /></mesh>
      <Ink><mesh position={[0, 0.2, 0]}><boxGeometry args={[1.5, 0.4, 0.8]} />{INK}</mesh></Ink>
      <group position={[-0.2, 0.4, -0.05]}>
        <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.04, 0.12, 0.25, 10]} /><T c={C.ink} /></mesh>
        <group position={[0, 0.5, 0]} rotation-x={-0.3}>
          <mesh><boxGeometry args={[0.92, 0.66, 0.05]} /><T c={C.ink} /></mesh>
          <mesh position={[0, 0, 0.026]}><planeGeometry args={[0.84, 0.58]} /><meshBasicMaterial map={scr} toneMapped={false} /></mesh>
        </group>
      </group>
      <group position={[0.5, 0.4, 0.05]}>
        <mesh position={[0, 0.09, 0]}><boxGeometry args={[0.34, 0.18, 0.3]} /><T c={C.pink} /></mesh>
        <mesh ref={paper} position={[0, 0.6, 0.02]}><boxGeometry args={[0.24, 0.5, 0.01]} /><T c="#ffffff" /></mesh>
      </group>
      {[0, 1, 2, 3].map((i) => <mesh key={i} position={[0.95, 0.05 + i * 0.07, 0.55]}><cylinderGeometry args={[0.13, 0.13, 0.06, 18]} /><T c={i % 2 ? C.amber : C.butter} /></mesh>)}
    </Island>
  );
}

function Peti() {
  const tag = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (tag.current) tag.current.rotation.z = Math.sin(clock.elapsedTime * 2) * 0.15; });
  return (
    <Island>
      <group position={[0, 0.02, 0]} rotation-y={0.2}>
        {[0, 1, 2].map((i) => <mesh key={"f" + i} position={[0, 0.1 + i * 0.17, 0.46]}><boxGeometry args={[1.3, 0.12, 0.05]} /><T c="#e0a868" /></mesh>)}
        {[0, 1, 2].map((i) => <mesh key={"b" + i} position={[0, 0.1 + i * 0.17, -0.46]}><boxGeometry args={[1.3, 0.12, 0.05]} /><T c="#e0a868" /></mesh>)}
        {[-1, 1].map((s) => [0, 1, 2].map((i) => <mesh key={s + "s" + i} position={[s * 0.63, 0.1 + i * 0.17, 0]}><boxGeometry args={[0.05, 0.12, 0.92]} /><T c="#d1955a" /></mesh>))}
        <mesh position={[0, 0.04, 0]}><boxGeometry args={[1.26, 0.04, 0.9]} /><T c="#b7783f" /></mesh>
        {[[-0.35, 0.2, C.rose, 0.18], [0.0, 0.08, C.rose, 0.17], [0.32, -0.18, C.leaf, 0.25], [-0.25, -0.2, C.butter, 0.16], [0.35, 0.22, C.amber, 0.15]].map(([x, z, c, r], i) => <mesh key={i} position={[x as number, 0.52, z as number]}><sphereGeometry args={[r as number, 16, 12]} /><T c={c as string} /></mesh>)}
        {[-0.1, 0.05].map((x, i) => <mesh key={i} position={[x, 0.62, -0.25 + i * 0.1]} rotation={[0.3, 0, 1.2 + i * 0.4]}><coneGeometry args={[0.06, 0.45, 8]} /><T c="#ff8a3d" /></mesh>)}
      </group>
      <group ref={tag} position={[0.75, 0.9, 0.5]}>
        <mesh position={[0, -0.15, 0]}><cylinderGeometry args={[0.01, 0.01, 0.3, 4]} /><T c={C.ink} /></mesh>
        <mesh position={[0, -0.36, 0]}><boxGeometry args={[0.34, 0.18, 0.03]} /><T c={C.green} /></mesh>
      </group>
    </Island>
  );
}

function Keranjang() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (g.current) g.current.rotation.z = Math.sin(clock.elapsedTime * 1.4) * 0.06; });
  return (
    <Island>
      <group ref={g} position={[0, 0.05, 0]}>
        <mesh position={[0, 0.32, 0]}><cylinderGeometry args={[0.72, 0.55, 0.6, 16, 1, true]} /><meshToonMaterial color={C.rose} gradientMap={ramp()} side={THREE.DoubleSide} /></mesh>
        {[0.12, 0.32, 0.52].map((y) => <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.56 + y * 0.27, 0.025, 6, 32]} /><T c={C.pink} /></mesh>)}
        <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.55, 0.55, 0.04, 16]} /><T c="#c2405a" /></mesh>
        <mesh position={[0, 0.62, 0]} rotation-y={Math.PI / 2}><torusGeometry args={[0.6, 0.04, 8, 24, Math.PI]} /><T c={C.teal} /></mesh>
        <mesh position={[-0.15, 0.78, 0.1]} rotation={[0.3, 0.4, 0.8]}><capsuleGeometry args={[0.1, 0.6, 6, 10]} /><T c="#e9b064" /></mesh>
        <mesh position={[0.25, 0.75, -0.15]}><cylinderGeometry args={[0.1, 0.1, 0.45, 12]} /><T c={C.sky} /></mesh>
        <mesh position={[0.25, 1.02, -0.15]}><cylinderGeometry args={[0.04, 0.06, 0.12, 8]} /><T c={C.teal} /></mesh>
        <mesh position={[0.2, 0.7, 0.25]}><sphereGeometry args={[0.15, 14, 10]} /><T c={C.leaf} /></mesh>
        <mesh position={[-0.3, 0.66, -0.2]}><sphereGeometry args={[0.13, 14, 10]} /><T c={C.butter} /></mesh>
      </group>
    </Island>
  );
}

function Buku() {
  const page = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (page.current) { const p = (clock.elapsedTime * 0.3) % 1; page.current.rotation.z = -Math.min(1, Math.max(0, (p - 0.2) / 0.5)) * Math.PI * 0.92; } });
  const left = useTex(200, 260, (g) => { g.fillStyle = "#fffdf5"; g.fillRect(0, 0, 200, 260); g.strokeStyle = "#cfe8d4"; g.lineWidth = 2; for (let y = 40; y < 260; y += 24) { g.beginPath(); g.moveTo(14, y); g.lineTo(186, y); g.stroke(); } g.fillStyle = C.green; g.font = "700 18px serif"; g.fillText("Buku kas", 16, 28); ["Masuk", "Keluar", "Belanja", "Gaji"].forEach((t, i) => { g.fillStyle = C.ink; g.font = "14px sans-serif"; g.fillText(t, 16, 60 + i * 24); g.fillStyle = i ? C.rose : C.green; g.fillText(i ? "−" : "+", 160, 60 + i * 24); }); });
  const right = useTex(200, 260, (g) => { g.fillStyle = "#fffdf5"; g.fillRect(0, 0, 200, 260); const hs = [60, 95, 70, 130, 110, 160]; hs.forEach((h, i) => { g.fillStyle = i % 2 ? C.teal : C.leaf; rr(g, 20 + i * 28, 230 - h, 20, h, 6); }); g.strokeStyle = C.rose; g.lineWidth = 4; g.beginPath(); hs.forEach((h, i) => g.lineTo(30 + i * 28, 210 - h * 0.8)); g.stroke(); });
  return (
    <Island>
      <group position={[0, 0.12, 0]} rotation-x={-0.1}>
        <mesh position={[0, 0, 0]}><boxGeometry args={[1.9, 0.08, 1.3]} /><T c={C.green} /></mesh>
        <Ink s={1.02}><mesh><boxGeometry args={[1.9, 0.08, 1.3]} />{INK}</mesh></Ink>
        <mesh position={[-0.45, 0.06, 0]} rotation={[-Math.PI / 2, 0.06, 0]}><planeGeometry args={[0.86, 1.2]} /><meshBasicMaterial map={left} /></mesh>
        <mesh position={[0.45, 0.06, 0]} rotation={[-Math.PI / 2, -0.06, 0]}><planeGeometry args={[0.86, 1.2]} /><meshBasicMaterial map={right} /></mesh>
        <group ref={page} position={[0, 0.07, 0]}>
          <mesh position={[0.43, 0, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.86, 1.2]} /><meshToonMaterial color="#fffaf0" gradientMap={ramp()} side={THREE.DoubleSide} /></mesh>
        </group>
        <mesh position={[0, 0.06, 0.64]}><boxGeometry args={[0.06, 0.02, 0.06]} /><T c={C.rose} /></mesh>
      </group>
      <mesh position={[0.95, 0.35, -0.55]} rotation={[0.2, 0, -0.9]}><cylinderGeometry args={[0.03, 0.03, 0.7, 8]} /><T c={C.butter} /></mesh>
      {[0, 1, 2].map((i) => <mesh key={i} position={[-1.0, 0.05 + i * 0.07, 0.6]}><cylinderGeometry args={[0.14, 0.14, 0.06, 18]} /><T c={C.butter} /></mesh>)}
    </Island>
  );
}

function Layar() {
  const blocks = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, k = (Math.sin(t * 0.9) + 1) / 2;
    const b = blocks.current?.children; if (!b) return;
    b[1].position.y = THREE.MathUtils.lerp(0.62, 0.22, k); b[2].position.y = THREE.MathUtils.lerp(0.22, 0.62, k);
    b[1].position.z = 0.08 + Math.sin(k * Math.PI) * 0.18;
  });
  return (
    <Island>
      <group position={[0, 0.85, 0]}>
        <mesh><boxGeometry args={[1.7, 1.25, 0.08]} /><T c="#ffffff" /></mesh>
        <Ink s={1.02}><mesh><boxGeometry args={[1.7, 1.25, 0.08]} />{INK}</mesh></Ink>
        <mesh position={[0, 0.54, 0.045]}><boxGeometry args={[1.7, 0.16, 0.01]} /><T c={C.teal} /></mesh>
        {[C.rose, C.butter, C.leaf].map((c, i) => <mesh key={c} position={[-0.72 + i * 0.1, 0.54, 0.055]}><circleGeometry args={[0.03, 12]} /><meshBasicMaterial color={c} /></mesh>)}
        <group ref={blocks} position={[0, -0.42, 0]}>
          <mesh position={[0, 0.98, 0.06]}><boxGeometry args={[1.5, 0.12, 0.04]} /><T c={C.leaf} /></mesh>
          <mesh position={[0, 0.62, 0.06]}><boxGeometry args={[1.5, 0.3, 0.05]} /><T c={C.pink} /></mesh>
          <mesh position={[0, 0.22, 0.06]}><boxGeometry args={[1.5, 0.3, 0.05]} /><T c={C.butter} /></mesh>
        </group>
      </group>
      <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.08, 0.22, 0.24, 12]} /><T c={C.ink} /></mesh>
      <mesh position={[0.95, 0.5, 0.45]} rotation={[0, -0.5, 0.4]}><coneGeometry args={[0.1, 0.24, 3]} /><T c={C.ink} /></mesh>
    </Island>
  );
}

function Tunas() {
  const orb = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (orb.current) { orb.current.rotation.y = t * 0.9; orb.current.children.forEach((m, i) => { m.position.y = 1.2 + Math.sin(t * 2 + i) * 0.12; const s = 0.7 + Math.sin(t * 3 + i * 2) * 0.3; m.scale.setScalar(s); }); } });
  return (
    <Island>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.38, 0.28, 0.5, 20]} /><T c={C.rose} /></mesh>
      <Ink><mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.38, 0.28, 0.5, 20]} />{INK}</mesh></Ink>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.35, 0.35, 0.03, 20]} /><T c={C.soil2} /></mesh>
      <mesh position={[0, 0.8, 0]}><cylinderGeometry args={[0.03, 0.04, 0.6, 6]} /><T c={C.grass2} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.22, 1.05, 0]} rotation-z={-s * 0.7} scale={[1, 0.35, 0.6]}><sphereGeometry args={[0.26, 16, 10]} /><T c={C.leaf} /></mesh>)}
      <mesh position={[0, 1.18, 0]}><octahedronGeometry args={[0.13, 0]} /><T c={C.butter} e="#ffd24d" /></mesh>
      <group ref={orb}>{[0, 1, 2, 3].map((i) => <mesh key={i} position={[Math.cos(i * 1.57) * 0.75, 1.2, Math.sin(i * 1.57) * 0.75]}><octahedronGeometry args={[0.07, 0]} /><T c={i % 2 ? C.pink : C.sky} e={i % 2 ? "#ff9fb2" : "#8fd3f4"} /></mesh>)}</group>
    </Island>
  );
}

function Pager() {
  const rings = useRef<THREE.Group>(null), led = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rings.current?.children.forEach((m, i) => { const p = (t * 0.7 + i / 3) % 1; m.scale.setScalar(0.4 + p * 1.6); ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.7; });
    if (led.current) (led.current.material as THREE.MeshToonMaterial).emissiveIntensity = 0.4 + (Math.sin(t * 8) > 0 ? 0.9 : 0);
  });
  return (
    <Island>
      {[0, 1, 2].map((i) => <group key={i} position={[0, 0.06 + i * 0.13, 0]} rotation-y={i * 0.25}>
        <mesh><boxGeometry args={[0.8, 0.11, 0.8]} /><T c={i === 2 ? C.green : i ? C.butter : C.pink} /></mesh>
        <Ink s={1.03}><mesh><boxGeometry args={[0.8, 0.11, 0.8]} />{INK}</mesh></Ink>
      </group>)}
      <mesh ref={led} position={[0, 0.39, 0]}><cylinderGeometry args={[0.12, 0.12, 0.04, 18]} /><T c={C.rose} e={C.rose} /></mesh>
      <group ref={rings} position={[0, 0.42, 0]}>{[0, 1, 2].map((i) => <mesh key={i} rotation-x={-Math.PI / 2}><ringGeometry args={[0.3, 0.34, 32]} /><meshBasicMaterial color={C.leaf} transparent depthWrite={false} /></mesh>)}</group>
    </Island>
  );
}

const KINDS: Record<ModelKind, () => ReactNode> = { kedai: Kedai, qr: Qr, wajan: Wajan, nampan: Nampan, tablet: Tablet, peti: Peti, keranjang: Keranjang, buku: Buku, layar: Layar, tunas: Tunas, pager: Pager };

/** Panggung model: cahaya siang yang cerah, tanpa lingkungan pantul. Hanya berjalan saat terlihat. */
export function Showcase({ kind, className, zoom = 1 }: { kind: ModelKind; className?: string; zoom?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState(false);
  const [gl] = useState(() => typeof document !== "undefined" && hasWebGL());
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVis(e.isIntersecting), { rootMargin: "80px" });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const K = KINDS[kind];
  return (
    <div ref={ref} className={className} aria-hidden>
      {gl && vis && (
        <Suspense fallback={null}>
          <Canvas dpr={isMobile() ? [1, 1.5] : [1, 2]} camera={{ position: [0, 1.9, 4.5 / zoom], fov: 34 }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} onCreated={({ camera }) => camera.lookAt(0, 0.3, 0)}>
            <hemisphereLight args={["#ffffff", "#7ed957", 1.1]} />
            <directionalLight position={[2.5, 5, 3]} intensity={2.2} color="#fffbe8" />
            <Sway><group position={[0, 0.1, 0]}><K /></group></Sway>
          </Canvas>
        </Suspense>
      )}
    </div>
  );
}
