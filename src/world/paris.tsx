import { useMemo } from "react";
import * as THREE from "three";
import { ctex } from "./luxe";

/* Pemandangan dari jendela saat mode jalan: jalan kota taman tropis (deretan ruko pastel beratap genteng,
   pohon kelapa, bukit hijau & gunung di kejauhan) yang dilukis di kanvas panorama. Siang, malam, dan Natal berbeda. */

function paint(g: CanvasRenderingContext2D, r: () => number, night: boolean, xmas: boolean) {
  const W = 2048, H = 640;
  const sky = g.createLinearGradient(0, 0, 0, H * 0.75);
  if (night) { sky.addColorStop(0, "#081624"); sky.addColorStop(0.55, "#163246"); sky.addColorStop(1, "#2d5a5a"); }
  else if (xmas) { sky.addColorStop(0, "#9fbfd0"); sky.addColorStop(0.6, "#dbe8ee"); sky.addColorStop(1, "#f2f1ea"); }
  else { sky.addColorStop(0, "#6fc3e6"); sky.addColorStop(0.55, "#bfe8f2"); sky.addColorStop(1, "#f2fbe8"); }
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  if (night) for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.fillRect(r() * W, r() * H * 0.45, 1.5, 1.5); }
  if (night) { g.fillStyle = "#fff4d6"; g.beginPath(); g.arc(1620, 90, 26, 0, 7); g.fill(); }
  else if (!xmas) { for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(255,255,255,.7)"; const x = r() * W, y = 40 + r() * 120; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + k * 26, y + (k % 2) * 8, 34, 14, 0, 0, 7); g.fill(); } } }
  // gunung & bukit berlapis
  const hill = (base: number, amp: number, col: string, seed: number) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, base - Math.sin(x / 210 + seed) * amp - Math.sin(x / 77 + seed * 2) * amp * 0.3);
    g.lineTo(W, H); g.closePath(); g.fill();
  };
  g.fillStyle = night ? "#1d3a44" : xmas ? "#c9d6dc" : "#8fc7b8";
  g.beginPath(); g.moveTo(760, 330); g.lineTo(1030, 120); g.lineTo(1080, 128); g.lineTo(1380, 330); g.closePath(); g.fill();
  if (xmas || !night) { g.fillStyle = xmas ? "#ffffff" : "rgba(255,255,255,.55)"; g.beginPath(); g.moveTo(1000, 144); g.lineTo(1030, 120); g.lineTo(1080, 128); g.lineTo(1112, 152); g.closePath(); g.fill(); }
  hill(330, 34, night ? "#1f4a3e" : xmas ? "#d9e4e0" : "#7cc68c", 1);
  hill(370, 26, night ? "#183c32" : xmas ? "#e4ece8" : "#5fb07a", 3);
  // deretan ruko pastel
  let x = 0;
  const walls = ["#dff5e3", "#fde3e8", "#fff1c9", "#ffe1cc", "#e1ebf4", "#f7efe0"];
  const roofs = ["#c4703f", "#e0566e", "#3f9a63", "#0b8580", "#d98a3a"];
  while (x < W) {
    const w = 130 + r() * 90, h = 150 + r() * 110, base = H - 40;
    const wall = night ? "#2f3f46" : xmas ? "#eef0ee" : walls[Math.floor(r() * walls.length)];
    g.fillStyle = wall; g.fillRect(x, base - h, w - 4, h);
    // atap genteng limasan
    g.fillStyle = xmas ? "#ffffff" : night ? "#3a2a2a" : roofs[Math.floor(r() * roofs.length)];
    g.beginPath(); g.moveTo(x - 10, base - h + 4); g.lineTo(x + w * 0.25, base - h - 46); g.lineTo(x + w * 0.75 - 4, base - h - 46); g.lineTo(x + w + 6, base - h + 4); g.closePath(); g.fill();
    g.strokeStyle = "rgba(0,0,0,.12)"; g.lineWidth = 1; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x - 10 + k * 8, base - h + 4 - k * 12); g.lineTo(x + w + 6 - k * 8, base - h + 4 - k * 12); g.stroke(); }
    // jendela krepyak & balkon kayu
    for (let fl = 0; fl < 2; fl++) {
      const y = base - h + 24 + fl * 58;
      for (let c = x + 16; c < x + w - 34; c += 40) {
        const lit = night && r() > 0.35;
        g.fillStyle = lit ? "#ffd892" : night ? "#16242a" : "#7fb7c2"; g.fillRect(c, y, 22, 32);
        g.fillStyle = night ? "#2a3a3e" : "#c9a26f"; g.fillRect(c - 6, y, 5, 32); g.fillRect(c + 23, y, 5, 32);
        g.fillStyle = "#f49aa8"; g.fillRect(c - 2, y + 32, 26, 5);
      }
    }
    // toko lantai dasar dengan kanopi bergaris
    g.fillStyle = night ? "#ffcf86" : "#f7f1e3"; g.fillRect(x + 10, base - 56, w - 24, 50);
    const aw = ["#17a463", "#e0566e", "#f2a93b", "#0b8580"][Math.floor(r() * 4)];
    for (let s2 = x + 6; s2 < x + w - 10; s2 += 16) { g.fillStyle = (s2 - x) % 32 < 16 ? aw : "#fffaf0"; g.fillRect(s2, base - 74, 16, 20); }
    if (xmas) for (let s2 = x; s2 < x + w; s2 += 10) { g.fillStyle = ["#ff5a5a", "#ffd34d", "#7ad0ff"][Math.floor(s2 / 10) % 3]; g.beginPath(); g.arc(s2, base - 76, 2.5, 0, 7); g.fill(); }
    x += w;
  }
  // pohon kelapa
  for (let px = 90; px < W; px += 260 + r() * 120) {
    const base = H - 40, top = base - 230 - r() * 60;
    g.strokeStyle = night ? "#3a3026" : "#9a7650"; g.lineWidth = 9; g.beginPath(); g.moveTo(px, base); g.quadraticCurveTo(px + 24, (base + top) / 2, px + 10, top); g.stroke();
    g.fillStyle = night ? "#1f4a3e" : xmas ? "#5f9a7a" : "#3f9a63";
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.55; g.save(); g.translate(px + 10, top); g.rotate(a); g.beginPath(); g.ellipse(46, 0, 50, 11, 0.25, 0, 7); g.fill(); g.restore(); }
  }
  // trotoar & lampu jalan
  g.fillStyle = night ? "#22302e" : xmas ? "#e8ecf0" : "#d8c9ac"; g.fillRect(0, H - 40, W, 40);
  for (let lx = 60; lx < W; lx += 220) {
    g.fillStyle = "#26302a"; g.fillRect(lx, H - 170, 5, 130);
    g.beginPath(); g.arc(lx + 2, H - 174, 10, Math.PI, 0); g.fill();
    if (night) { const gr = g.createRadialGradient(lx + 2, H - 176, 2, lx + 2, H - 176, 60); gr.addColorStop(0, "rgba(255,230,160,.9)"); gr.addColorStop(1, "rgba(255,210,130,0)"); g.fillStyle = gr; g.fillRect(lx - 60, H - 236, 124, 120); }
  }
  if (xmas) for (let i = 0; i < 900; i++) { g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.arc(r() * W, r() * H, 1 + r() * 1.6, 0, 7); g.fill(); }
}

/** Silinder panorama + jalan berbatu di luar gedung (hanya saat mode jalan). */
export function ParisBackdrop({ night, xmas, depth }: { night: boolean; xmas: boolean; depth: number }) {
  const tex = useMemo(() => {
    const t = ctex(`paris${night ? "n" : "d"}${xmas ? "x" : ""}`, 2048, 640, (g, r) => paint(g, r, night, xmas));
    t.wrapS = THREE.RepeatWrapping; t.repeat.set(3, 1);
    return t;
  }, [night, xmas]);
  const cobble = useMemo(() => ctex(`cobble${xmas ? "x" : ""}`, 256, 256, (g, r) => {
    // paving blok terakota-krem bersela rumput
    g.fillStyle = xmas ? "#dfe5ea" : "#8fc47e"; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) {
      const v = r();
      g.fillStyle = xmas ? `rgb(${225 + v * 25},${230 + v * 20},${235 + v * 15})` : v > 0.5 ? "#e9d2ac" : v > 0.2 ? "#dcbf94" : "#d39a7a";
      g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14);
    }
  }), [xmas]);
  const radius = 46;
  return (
    <group position={[0, 0, depth / 2 - 4]}>
      <mesh position={[0, 13, 0]}>
        <cylinderGeometry args={[radius, radius, 30, 64, 1, true]} />
        <meshBasicMaterial map={tex} side={THREE.BackSide} toneMapped={false} fog={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <circleGeometry args={[radius, 48]} />
        <meshStandardMaterial map={cobble} roughness={0.85} onUpdate={(m) => { if (m.map) { m.map.repeat.set(26, 26); } }} />
      </mesh>
    </group>
  );
}

/** Kubah langit bergradasi (siang/malam/Natal) supaya cakrawala jelas & tidak "kosong". */
export function SkyDome({ night, xmas, radius = 900 }: { night: boolean; xmas: boolean; radius?: number }) {
  const mat = useMemo(() => {
    const top = new THREE.Color(night ? "#061420" : xmas ? "#8fa6bd" : "#3fa7d6");
    const mid = new THREE.Color(night ? "#16324a" : xmas ? "#d5dde6" : "#a6def0");
    const hor = new THREE.Color(night ? "#2d5a5a" : xmas ? "#f1ece6" : "#eefbe6");
    return new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: top }, mid: { value: mid }, hor: { value: hor }, stars: { value: night ? 1 : 0 },
        sun: { value: new THREE.Vector3(...(night ? [-0.45, 0.62, 0.35] : [0.52, 0.62, 0.42]) as [number, number, number]).normalize() },
        sunCol: { value: new THREE.Color(night ? "#fff4d6" : "#fff3d1") }, cloud: { value: xmas ? 0.85 : night ? 0.25 : 0.62 } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform float stars; uniform vec3 sun; uniform vec3 sunCol; uniform float cloud;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        void main(){ float y = clamp(vP.y, -1.0, 1.0);
          vec3 c = y < 0.0 ? hor : (y < 0.25 ? mix(hor, mid, y / 0.25) : mix(mid, top, (y - 0.25) / 0.75));
          float sd = max(dot(vP, sun), 0.0);
          c += sunCol * (pow(sd, 900.0) * 1.6 + pow(sd, 40.0) * 0.28 + pow(sd, 6.0) * 0.08);
          if (y > 0.02) {
            vec2 q = vP.xz / (y + 0.18) * 1.6;
            float n = n2(q) * 0.55 + n2(q * 2.1 + 3.7) * 0.3 + n2(q * 4.3 + 9.1) * 0.15;
            float cl = smoothstep(0.52, 0.78, n) * cloud * smoothstep(0.02, 0.25, y);
            vec3 cc = mix(vec3(1.0), sunCol, 0.25) * (0.86 + 0.14 * n);
            c = mix(c, stars > 0.5 ? c * 1.25 + 0.05 : cc, cl);
          }
          if (stars > 0.5 && y > 0.1) { vec3 q = floor(vP * 420.0); float s = step(0.9975, h(q)); c += vec3(s) * 0.9 * y; }
          gl_FragColor = vec4(c, 1.0); }`,
    });
  }, [night, xmas]);
  return <mesh material={mat} scale={radius} renderOrder={-1}><sphereGeometry args={[1, 32, 16]} /></mesh>;
}
