import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

/* Bahan & perabot interior "Kebun Matcha" Ordelia: parket herringbone oak muda, terrazzo krem bertabur hijau-pink,
   dinding plester sage bercorak daun, panel kayu bilah, kursi beludru blush & sage, lampu gantung rotan.
   Semua tekstur digambar sendiri di kanvas (tanpa aset luar) dan dipakai bersama lewat cache. */

type V3 = [number, number, number];
function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

const texCache = new Map<string, THREE.CanvasTexture>();
export function ctex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void, color = true) {
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!, rng(key.length * 977 + w));
  t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  texCache.set(key, t);
  return t;
}

/* ---------- tekstur ---------- */
function veins(g: CanvasRenderingContext2D, r: () => number, w: number, h: number, col: string, n: number, width: number) {
  g.strokeStyle = col; g.lineCap = "round";
  for (let i = 0; i < n; i++) {
    let x = r() * w, y = r() * h, a = r() * Math.PI * 2;
    g.lineWidth = width * (0.4 + r());
    g.globalAlpha = 0.25 + r() * 0.5;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 60; k++) { a += (r() - 0.5) * 0.6; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); if (r() < 0.04) g.lineWidth *= 0.7; }
    g.stroke();
  }
  g.globalAlpha = 1;
}
function marble(base: [string, string], vein: string, seedKey: string) {
  return ctex("marble" + seedKey, 512, 512, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, base[0]); gr.addColorStop(1, base[1]);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; g.beginPath(); g.arc(r() * 512, r() * 512, 20 + r() * 90, 0, 7); g.fill(); }
    veins(g, r, 512, 512, vein, 7, 2.2);
    veins(g, r, 512, 512, vein, 16, 0.7);
  });
}
export const TEX = {
  get parquet() {
    return ctex("parquet", 512, 512, (g, r) => {
      const S = 64, T = 32;
      const tones = ["#dcb98f", "#d2ad80", "#e4c49b", "#caa275", "#dfbd93", "#d6b186"];
      g.fillStyle = "#a9835b"; g.fillRect(0, 0, 512, 512);
      for (let s = 0; s < 8; s++) {
        const x0 = s * S, up = s % 2 === 0;
        for (let y = -S - T; y < 512 + S; y += T) {
          const yl = up ? y : y - S, yr = up ? y - S : y;
          g.fillStyle = tones[Math.floor(r() * tones.length)];
          g.beginPath(); g.moveTo(x0 + 1, yl + 1); g.lineTo(x0 + S - 1, yr + 1); g.lineTo(x0 + S - 1, yr + T - 1); g.lineTo(x0 + 1, yl + T - 1); g.closePath(); g.fill();
          g.strokeStyle = "rgba(140,96,54,.28)"; g.lineWidth = 0.8;
          for (let k = 0; k < 3; k++) { const o = 6 + r() * (T - 12); g.beginPath(); g.moveTo(x0 + 3, yl + o); g.lineTo(x0 + S - 3, yr + o + (r() - 0.5) * 3); g.stroke(); }
          g.fillStyle = "rgba(255,248,232,.12)"; g.beginPath(); g.moveTo(x0 + 1, yl + 1); g.lineTo(x0 + S - 1, yr + 1); g.lineTo(x0 + S - 1, yr + 5); g.lineTo(x0 + 1, yl + 5); g.fill();
        }
      }
    });
  },
  get marbleW() { return marble(["#f3eee8", "#e2d9cf"], "#8d8177", "W"); },
  get marbleN() {
    // terrazzo krem bertabur serpih hijau matcha, pink, dan mentega (meja kasir, konter, lift)
    return ctex("terrazzo", 512, 512, (g, r) => {
      g.fillStyle = "#f3ecdf"; g.fillRect(0, 0, 512, 512);
      const chips = ["#5fb07a", "#2f8a5c", "#f2a3b5", "#f3cf6e", "#c9d9c0", "#e8b89a"];
      for (let i = 0; i < 900; i++) {
        g.fillStyle = chips[Math.floor(r() * chips.length)]; g.globalAlpha = 0.55 + r() * 0.45;
        const x = r() * 512, y = r() * 512, s = 2 + r() * (r() < 0.12 ? 11 : 5);
        g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * (0.6 + r()), y); g.lineTo(x + s * 0.2, y + s); g.lineTo(x - s * (0.4 + r()), y + s * 0.3); g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
    });
  },
  get marbleG() { return marble(["#dcefd9", "#c6e2c4"], "#7fae86", "G"); },
  get marbleR() { return marble(["#e9cfcf", "#d8b5b8"], "#a07a80", "R"); },
  get bistro() {
    return ctex("bistro", 256, 256, (g) => {
      g.fillStyle = "#2f8a5c"; g.fillRect(0, 0, 256, 256);
      const s = 32, c = 9;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const px = x * s, py = y * s;
        g.fillStyle = (x + y) % 5 === 0 ? "#dcefd9" : "#f7f3ea";
        g.beginPath(); g.moveTo(px + c, py + 1); g.lineTo(px + s - c, py + 1); g.lineTo(px + s - 1, py + c); g.lineTo(px + s - 1, py + s - c); g.lineTo(px + s - c, py + s - 1); g.lineTo(px + c, py + s - 1); g.lineTo(px + 1, py + s - c); g.lineTo(px + 1, py + c); g.closePath(); g.fill();
      }
    });
  },
  get damask() {
    return ctex("sage-wall", 256, 256, (g, r) => {
      g.fillStyle = "#cfe5c9"; g.fillRect(0, 0, 256, 256);
      // plester kapur: bercak lembut terang-gelap
      for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${r() > 0.5 ? "255,255,245" : "120,160,110"},${r() * 0.08})`; g.beginPath(); g.arc(r() * 256, r() * 256, 6 + r() * 30, 0, 7); g.fill(); }
      // ranting daun kecil
      const sprig = (cx: number, cy: number, a: number) => {
        g.save(); g.translate(cx, cy); g.rotate(a);
        g.strokeStyle = "rgba(70,130,85,.35)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 14); g.quadraticCurveTo(2, 0, 0, -16); g.stroke();
        g.fillStyle = "rgba(80,150,95,.28)";
        for (let k = -1; k <= 1; k++) for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(sx * 5, k * 8, 5, 2.4, sx * 0.6, 0, 7); g.fill(); }
        g.restore();
      };
      for (const [x, y, a] of [[64, 64, 0.3], [192, 192, -0.4], [192, 64, 2.6], [64, 192, -2.8]]) sprig(x, y, a);
    });
  },
  get wainscot() {
    // panel bilah kayu oak (fluted) setinggi pinggang
    return ctex("slat", 256, 256, (g, r) => {
      g.fillStyle = "#d9bc92"; g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 16) {
        const gr = g.createLinearGradient(x, 0, x + 16, 0);
        gr.addColorStop(0, "rgba(120,80,40,.28)"); gr.addColorStop(0.25, "rgba(255,245,225,.22)"); gr.addColorStop(0.8, "rgba(255,245,225,0)"); gr.addColorStop(1, "rgba(120,80,40,.3)");
        g.fillStyle = gr; g.fillRect(x, 0, 16, 256);
      }
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(150,105,60,${r() * 0.18})`; g.lineWidth = 0.6; const x = r() * 256; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 4, 256); g.stroke(); }
    });
  },
  get walnut() {
    return ctex("walnut", 256, 256, (g, r) => {
      g.fillStyle = "#cfa878"; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(${r() > 0.5 ? "232,200,150" : "140,98,58"},${0.2 + r() * 0.3})`; g.lineWidth = 0.5 + r() * 1.4; const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(90, y + (r() - 0.5) * 12, 170, y + (r() - 0.5) * 12, 256, y); g.stroke(); }
    });
  },
  get ceiling() {
    return ctex("ceiling-oak", 256, 256, (g) => {
      g.fillStyle = "#f8f3e8"; g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#d9bc92"; g.fillRect(0, 0, 256, 22); g.fillRect(0, 128, 256, 22);
      g.fillStyle = "rgba(150,105,60,.25)"; g.fillRect(0, 20, 256, 2); g.fillRect(0, 148, 256, 2);
    });
  },
  get velvet() {
    return ctex("velvet", 128, 128, (g, r) => {
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * 128, r() * 128, 2, 2); }
    });
  },
  get glow() {
    return ctex("glow", 128, 128, (g) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, "rgba(255,236,200,1)"); gr.addColorStop(0.18, "rgba(255,206,140,.55)"); gr.addColorStop(0.5, "rgba(255,170,90,.12)"); gr.addColorStop(1, "rgba(255,150,80,0)");
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
  },
};

/* ---------- material ---------- */
const mc = new Map<string, THREE.Material>();
function memo<T extends THREE.Material>(k: string, make: () => T): T { let m = mc.get(k) as T | undefined; if (!m) { m = make(); mc.set(k, m); } return m; }
export const LM = {
  get gold() { return memo("gold", () => new THREE.MeshStandardMaterial({ color: "#e3c38c", metalness: 0, roughness: 0.58 })); }, // oak terang matte (bukan emas)
  get brass() { return memo("brass", () => new THREE.MeshStandardMaterial({ color: "#5fa86a", metalness: 0.25, roughness: 0.45 })); }, // logam hijau sage
  get copper() { return memo("copper", () => new THREE.MeshStandardMaterial({ color: "#c56b3c", metalness: 1, roughness: 0.3 })); },
  get chrome() { return memo("chrome", () => new THREE.MeshStandardMaterial({ color: "#d9dde0", metalness: 1, roughness: 0.18 })); },
  get steel() { return memo("steel", () => new THREE.MeshStandardMaterial({ color: "#9aa1a5", metalness: 0.85, roughness: 0.38 })); },
  get blackEnamel() { return memo("ben", () => new THREE.MeshStandardMaterial({ color: "#1f4a35", metalness: 0.25, roughness: 0.3 })); },
  get bordeauxEnamel() { return memo("bre", () => new THREE.MeshStandardMaterial({ color: "#2f8a5c", metalness: 0.3, roughness: 0.3 })); },
  get walnut() { return memo("walnut", () => new THREE.MeshStandardMaterial({ map: TEX.walnut, roughness: 0.55, color: "#ffffff" })); },
  get walnutDark() { return memo("walnutD", () => new THREE.MeshStandardMaterial({ map: TEX.walnut, roughness: 0.5, color: "#d8c4ab" })); },
  get marbleW() { return memo("mW", () => new THREE.MeshStandardMaterial({ map: TEX.marbleW, roughness: 0.16, metalness: 0.02 })); },
  get marbleN() { return memo("mN", () => new THREE.MeshStandardMaterial({ map: TEX.marbleN, roughness: 0.3, metalness: 0.02 })); },
  get marbleG() { return memo("mG", () => new THREE.MeshStandardMaterial({ map: TEX.marbleG, roughness: 0.16 })); },
  get marbleR() { return memo("mR", () => new THREE.MeshStandardMaterial({ map: TEX.marbleR, roughness: 0.18 })); },
  get velvet() { return memo("velvet", () => new THREE.MeshPhysicalMaterial({ color: "#efa9b8", roughness: 0.85, sheen: 1, sheenColor: new THREE.Color("#ffe1e8"), sheenRoughness: 0.45, map: TEX.velvet })); },
  get velvetGreen() { return memo("velvetG", () => new THREE.MeshPhysicalMaterial({ color: "#7fbf86", roughness: 0.85, sheen: 1, sheenColor: new THREE.Color("#dff5d8"), sheenRoughness: 0.45, map: TEX.velvet })); },
  get leather() { return memo("leather", () => new THREE.MeshStandardMaterial({ color: "#c08a52", roughness: 0.48 })); },
  get linen() { return memo("linen", () => new THREE.MeshStandardMaterial({ color: "#f6efe4", roughness: 0.92 })); },
  get porcelain() { return memo("porc", () => new THREE.MeshStandardMaterial({ color: "#fbf8f2", roughness: 0.2 })); },
  get glass() { return memo("glass", () => new THREE.MeshStandardMaterial({ color: "#e8f1f2", roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false })); },
  get window() { return memo("win", () => new THREE.MeshStandardMaterial({ color: "#d4e6ea", roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false })); },
  get crystal() { return memo("crys", () => new THREE.MeshStandardMaterial({ color: "#fff6e6", roughness: 0.05, metalness: 0.2, emissive: new THREE.Color("#ffd9a0"), emissiveIntensity: 0.6, transparent: true, opacity: 0.85 })); },
  get bulb() { return memo("bulb", () => new THREE.MeshBasicMaterial({ color: "#fff1d0", toneMapped: false })); },
  get flame() { return memo("flame", () => new THREE.MeshBasicMaterial({ color: "#ffd58a", toneMapped: false })); },
  get wax() { return memo("wax", () => new THREE.MeshStandardMaterial({ color: "#f5ecdc", roughness: 0.6, emissive: new THREE.Color("#ffb867"), emissiveIntensity: 0.12 })); },
  get wine() { return memo("wine", () => new THREE.MeshStandardMaterial({ color: "#e78fa3", roughness: 0.3, metalness: 0.1 })); },
  get bottleG() { return memo("botG", () => new THREE.MeshStandardMaterial({ color: "#3f9a63", roughness: 0.25, metalness: 0.15 })); },
  get rattan() { return memo("rattan", () => new THREE.MeshStandardMaterial({ map: rattanTex(), color: "#ffffff", roughness: 0.8, side: THREE.DoubleSide })); },
};

/* ---------- geometri bersama ---------- */
export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 28),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  sph: new THREE.SphereGeometry(1, 14, 10),
  cone: new THREE.ConeGeometry(1, 1, 20),
  torus: new THREE.TorusGeometry(1, 0.06, 8, 40),
  oct: new THREE.OctahedronGeometry(1, 0),
  glassBowl: new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.03, 0.01), new THREE.Vector2(0.038, 0.05), new THREE.Vector2(0.032, 0.09), new THREE.Vector2(0.03, 0.1)], 14),
  cloche: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
};

const uvCache = new Map<string, THREE.BoxGeometry>();
/** Kotak dengan UV per meter (tekstur tidak melar di dinding panjang). */
export function uvBox(w: number, h: number, d: number, unit = 1.2) {
  const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${unit}`;
  let g = uvCache.get(k);
  if (g) return g;
  g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / unit, uv.getY(i) * dims[f][1] / unit); }
  uv.needsUpdate = true;
  uvCache.set(k, g);
  return g;
}

/* ---------- primitif ---------- */
export function X({ p, s, m, r, cast = true, onClick }: { p: V3; s: V3; m: THREE.Material; r?: number; cast?: boolean; onClick?: (e: any) => void }) {
  return <mesh geometry={GEO.box} material={m} position={[p[0], p[1] + s[1] / 2, p[2]]} scale={s} rotation={r ? [0, r, 0] : undefined} castShadow={cast} receiveShadow onClick={onClick} />;
}
export function Cy({ p, r, h, m, r2, seg }: { p: V3; r: number; h: number; m: THREE.Material; r2?: number; seg?: number }) {
  if (r2 !== undefined) return <mesh material={m} position={[p[0], p[1] + h / 2, p[2]]} castShadow receiveShadow><cylinderGeometry args={[r2, r, h, seg ?? 24]} /></mesh>;
  return <mesh geometry={seg === 8 ? GEO.cyl8 : GEO.cyl} material={m} position={[p[0], p[1] + h / 2, p[2]]} scale={[r, h, r]} castShadow receiveShadow />;
}
export function S({ p, r, m, s }: { p: V3; r: number; m: THREE.Material; s?: V3 }) {
  return <mesh geometry={GEO.sph} material={m} position={p} scale={s ? [s[0] * r, s[1] * r, s[2] * r] : r} castShadow />;
}
export function Grp({ p = [0, 0, 0], r = 0, children, s }: { p?: V3; r?: number; children: ReactNode; s?: number }) {
  return <group position={p} rotation={[0, r, 0]} scale={s}>{children}</group>;
}

/** Cahaya lembut (sprite aditif) untuk lampu & lilin. */
export function Glow({ p, s = 1, o = 1, color = "#ffd8a0" }: { p: V3; s?: number; o?: number; color?: string }) {
  const mt = useMemo(() => new THREE.SpriteMaterial({ map: TEX.glow, color, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [color, o]);
  return <sprite material={mt} position={p} scale={[s, s, s]} />;
}

/** Lilin dalam gelas kuningan, nyala berkedip halus. */
export function Candle({ p, night }: { p: V3; night: boolean }) {
  const fl = useRef<THREE.Mesh>(null);
  const seed = useMemo(() => Math.random() * 10, []);
  useFrame(({ clock }) => { if (fl.current) { const t = clock.elapsedTime * 9 + seed; fl.current.scale.set(0.012, 0.03 + Math.sin(t) * 0.004 + Math.sin(t * 2.3) * 0.003, 0.012); } });
  return (
    <group position={p}>
      <Cy p={[0, 0, 0]} r={0.035} h={0.012} m={LM.brass} />
      <Cy p={[0, 0.012, 0]} r={0.026} h={0.07} m={LM.wax} />
      <mesh ref={fl} geometry={GEO.sph} material={LM.flame} position={[0, 0.11, 0]} scale={[0.012, 0.03, 0.012]} />
      <mesh geometry={GEO.cyl} material={LM.glass} position={[0, 0.06, 0]} scale={[0.045, 0.12, 0.045]} />
      <Glow p={[0, 0.11, 0]} s={night ? 0.55 : 0.32} o={night ? 0.9 : 0.55} />
    </group>
  );
}

function rattanTex() {
  return ctex("rattan", 128, 128, (g) => {
    g.fillStyle = "#c99b5e"; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#e9c98f"; g.lineWidth = 3;
    for (let k = -128; k < 256; k += 12) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke(); g.beginPath(); g.moveTo(k + 128, 0); g.lineTo(k, 128); g.stroke(); }
    g.strokeStyle = "rgba(110,70,30,.35)"; g.lineWidth = 1;
    for (let k = -128; k < 256; k += 12) { g.beginPath(); g.moveTo(k + 3, 0); g.lineTo(k + 131, 128); g.stroke(); }
  });
}
/** Lampu gantung rotan anyaman berbentuk kubah dengan bola lampu hangat (pengganti lampu kristal). */
export function Chandelier({ p, night, light, s = 1, ceil = 3.4 }: { p: V3; night: boolean; light?: boolean; s?: number; ceil?: number }) {
  const drop = ceil - p[1];
  return (
    <group position={p} scale={s}>
      <mesh geometry={GEO.cyl8} material={LM.blackEnamel} position={[0, drop / 2, 0]} scale={[0.008, drop, 0.008]} />
      <Cy p={[0, drop - 0.03, 0]} r={0.07} h={0.03} m={LM.walnut} />
      <mesh geometry={GEO.cloche} material={LM.rattan} position={[0, -0.12, 0]} scale={[0.5, 0.42, 0.5]} castShadow />
      <mesh geometry={GEO.torus} material={LM.walnut} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.12, 0]} scale={[0.5, 0.5, 0.5]} />
      <Cy p={[0, 0.2, 0]} r={0.045} h={0.1} m={LM.walnut} />
      <mesh geometry={GEO.sph} material={LM.bulb} position={[0, -0.04, 0]} scale={0.09} />
      <Glow p={[0, -0.12, 0]} s={night ? 2.4 : 1.5} o={night ? 0.6 : 0.38} color="#ffe2a8" />
      {light && <pointLight position={[0, -0.2, 0]} color="#ffe0a8" intensity={night ? 7 : 4} distance={8.5} decay={1.6} />}
    </group>
  );
}

/** Lampu dinding kuningan dengan kap kain. */
export function Sconce({ p, r = 0, night }: { p: V3; r?: number; night: boolean }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, -0.12, 0.02]} s={[0.1, 0.24, 0.03]} m={LM.gold} cast={false} />
      <mesh geometry={GEO.cyl8} material={LM.gold} position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} scale={[0.01, 0.22, 0.01]} />
      <mesh material={LM.linen} position={[0, 0.1, 0.22]}><cylinderGeometry args={[0.06, 0.1, 0.14, 16, 1, true]} /></mesh>
      <mesh geometry={GEO.sph} material={LM.bulb} position={[0, 0.06, 0.22]} scale={0.03} />
      <Glow p={[0, 0.08, 0.24]} s={night ? 1.1 : 0.7} o={0.7} />
    </group>
  );
}

/** Kursi bistro: rangka walnut, dudukan & sandaran beludru, kaki bertutup kuningan. */
export function VelvetChair({ p, r = 0, green }: { p: V3; r?: number; green?: boolean }) {
  const v = green ? LM.velvetGreen : LM.velvet;
  return (
    <group position={p} rotation={[0, r, 0]}>
      {[[-0.19, -0.17], [0.19, -0.17], [-0.19, 0.17], [0.19, 0.17]].map(([x, z], i) => (
        <group key={i}>
          <mesh material={LM.walnutDark} position={[x, 0.22, z]}><cylinderGeometry args={[0.02, 0.016, 0.44, 8]} /></mesh>
          <Cy p={[x, 0, z]} r={0.02} h={0.03} m={LM.brass} seg={8} />
        </group>
      ))}
      <X p={[0, 0.42, 0]} s={[0.46, 0.05, 0.42]} m={LM.walnutDark} />
      <mesh geometry={GEO.sph} material={v} position={[0, 0.49, 0.01]} scale={[0.23, 0.05, 0.21]} castShadow />
      <X p={[0, 0.46, -0.2]} s={[0.44, 0.5, 0.04]} m={LM.walnutDark} />
      <mesh geometry={GEO.sph} material={v} position={[0, 0.72, -0.17]} scale={[0.2, 0.2, 0.035]} castShadow />
      <mesh geometry={GEO.cyl8} material={LM.gold} position={[0, 0.97, -0.2]} rotation={[0, 0, Math.PI / 2]} scale={[0.012, 0.44, 0.012]} />
    </group>
  );
}

/** Posisi kursi di sekeliling meja (dipakai meja & tamu yang duduk). */
export function chairSpots(seats: number, r: number) {
  const long = seats > 4;
  const w = long ? r * 2.8 : r * 1.9, d = long ? r * 1.7 : r * 1.9;
  const out: { p: V3; r: number }[] = [];
  if (!long) {
    const ang = seats <= 2 ? [0, Math.PI] : [0, Math.PI / 2, Math.PI, -Math.PI / 2].slice(0, seats);
    ang.forEach((a) => out.push({ p: [Math.sin(a) * (r + 0.36), 0, -Math.cos(a) * (r + 0.36)], r: -a })); // kursi menghadap pusat meja
    return { out, w, d, long };
  }
  const per = Math.ceil(seats / 2);
  for (let i = 0; i < per; i++) {
    const x = -w / 2 + (w / per) * (i + 0.5);
    out.push({ p: [x, 0, -d / 2 - 0.3], r: 0 });
    if (out.length < seats) out.push({ p: [x, 0, d / 2 + 0.3], r: Math.PI });
  }
  return { out: out.slice(0, seats), w, d, long };
}

const FOOD = ["#c4642f", "#e6c15a", "#8a3b22", "#5f8a3a", "#d4893c", "#b2452f"];
/** Meja makan marmer berkaki kuningan, lengkap dengan piring berbibir emas, gelas, lilin. */
export function LuxeTable({ seats, r, ring, dishes = 0, dirty, night, pulse, quality }: { seats: number; r: number; ring: string; dishes?: number; dirty?: boolean; night: boolean; pulse?: boolean; quality: "low" | "high" }) {
  const { out, w, d, long } = chairSpots(seats, r);
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (pulse && ringRef.current) (ringRef.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(clock.elapsedTime * 4) * 0.25; });
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: ring, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), [ring]);
  const places = out.map((c) => [c.p[0] * 0.55, c.p[2] * (long ? 0.62 : 0.55), c.r] as const);
  return (
    <group>
      {/* halo status meja di lantai */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} material={ringMat}>
        {long ? <ringGeometry args={[Math.max(w, d) * 0.62 + 0.25, Math.max(w, d) * 0.62 + 0.36, 48]} /> : <ringGeometry args={[r + 0.62, r + 0.72, 48]} />}
      </mesh>
      {/* kaki & alas kuningan */}
      {long ? [-w / 2 + 0.3, w / 2 - 0.3].map((x) => <group key={x}><Cy p={[x, 0, 0]} r={0.2} h={0.03} m={LM.brass} /><Cy p={[x, 0.03, 0]} r={0.04} h={0.7} m={LM.brass} /></group>)
        : <><Cy p={[0, 0, 0]} r={0.26} h={0.035} m={LM.brass} /><Cy p={[0, 0.035, 0]} r={0.05} h={0.7} m={LM.brass} r2={0.035} /></>}
      {long ? <X p={[0, 0.735, 0]} s={[w, 0.04, d]} m={LM.marbleW} /> : <Cy p={[0, 0.735, 0]} r={r} h={0.04} m={LM.marbleW} />}
      {long ? <X p={[0, 0.725, 0]} s={[w + 0.03, 0.012, d + 0.03]} m={LM.gold} cast={false} /> : <Cy p={[0, 0.726, 0]} r={r + 0.012} h={0.012} m={LM.gold} />}
      {out.map((c, i) => <VelvetChair key={i} p={c.p} r={c.r} />)}
      {places.map(([x, z, a], i) => (
        <group key={i} position={[x, 0.775, z]} rotation={[0, a, 0]}>
          <Cy p={[0, 0, 0]} r={0.13} h={0.006} m={LM.gold} />
          <Cy p={[0, 0.006, 0]} r={0.11} h={0.008} m={LM.porcelain} />
          {i < dishes && !dirty && <mesh geometry={GEO.sph} material={memo("food" + (i % FOOD.length), () => new THREE.MeshStandardMaterial({ color: FOOD[i % FOOD.length], roughness: 0.6 }))} position={[0, 0.03, 0]} scale={[0.065, 0.035, 0.065]} />}
          {i < dishes && dirty && <mesh geometry={GEO.sph} material={LM.linen} position={[0.04, 0.02, 0.02]} scale={[0.05, 0.012, 0.03]} />}
          <X p={[0.14, 0, 0]} s={[0.012, 0.003, 0.13]} m={LM.chrome} cast={false} />
          <X p={[-0.14, 0, 0]} s={[0.012, 0.003, 0.13]} m={LM.chrome} cast={false} />
          {quality === "high" && <group position={[0.12, 0, 0.12]}>
            <Cy p={[0, 0, 0]} r={0.025} h={0.004} m={LM.glass} />
            <mesh geometry={GEO.cyl8} material={LM.glass} position={[0, 0.04, 0]} scale={[0.005, 0.08, 0.005]} />
            <mesh geometry={GEO.glassBowl} material={LM.glass} position={[0, 0.08, 0]} />
            {i < dishes && !dirty && <mesh geometry={GEO.cyl} material={LM.wine} position={[0, 0.1, 0]} scale={[0.028, 0.02, 0.028]} />}
          </group>}
        </group>
      ))}
      <Candle p={[0, 0.755, 0]} night={night} />
      {quality === "high" && !long && <group position={[0.16, 0.755, -0.05]}><Cy p={[0, 0, 0]} r={0.02} h={0.1} m={LM.glass} /><S p={[0, 0.13, 0]} r={0.03} m={memo("rose", () => new THREE.MeshStandardMaterial({ color: "#c8223e", roughness: 0.5 }))} /></group>}
    </group>
  );
}

/** Sofa panjang beludru berkancing (banquette) menempel dinding. */
export function Banquette({ p, len, r = 0 }: { p: V3; len: number; r?: number }) {
  const n = Math.max(2, Math.round(len / 0.55));
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, 0, 0]} s={[len, 0.4, 0.62]} m={LM.walnutDark} />
      <X p={[0, 0.4, 0.02]} s={[len - 0.04, 0.1, 0.58]} m={LM.velvet} />
      <X p={[0, 0.4, -0.27]} s={[len, 0.82, 0.12]} m={LM.walnutDark} />
      {Array.from({ length: n }).map((_, i) => <mesh key={i} geometry={GEO.sph} material={LM.velvet} position={[-len / 2 + (len / n) * (i + 0.5), 0.86, -0.18]} scale={[len / n / 2 - 0.01, 0.3, 0.07]} castShadow />)}
      <mesh geometry={GEO.cyl8} material={LM.gold} position={[0, 1.23, -0.27]} rotation={[0, 0, Math.PI / 2]} scale={[0.02, len, 0.02]} />
    </group>
  );
}

/** Rak toples bumbu & selai berlampu belakang (pengganti rak anggur). */
export function WineWall({ p, w = 3, h = 2.6, r = 0, night }: { p: V3; w?: number; h?: number; r?: number; night: boolean }) {
  const cols = Math.floor(w / 0.17), rows = 6;
  const ref = useRef<THREE.InstancedMesh>(null);
  const backlit = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useLayoutEffect(() => { backlit.color.set(night ? "#f3b469" : "#e6b67a"); }, [backlit, night]);
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, 0, -0.18]} s={[w + 0.2, h + 0.1, 0.06]} m={LM.walnutDark} cast={false} />
      <mesh material={backlit} position={[0, h / 2 + 0.05, -0.145]}><planeGeometry args={[w - 0.1, h - 0.3]} /></mesh>
      {Array.from({ length: rows + 1 }).map((_, i) => <X key={i} p={[0, 0.1 + i * ((h - 0.25) / rows), -0.05]} s={[w, 0.025, 0.26]} m={LM.walnut} cast={false} />)}
      {[-w / 2, w / 2].map((x) => <X key={x} p={[x, 0, -0.05]} s={[0.08, h + 0.1, 0.3]} m={LM.walnut} />)}
      <X p={[0, h + 0.05, -0.05]} s={[w + 0.2, 0.08, 0.32]} m={LM.gold} cast={false} />
      <instancedMesh ref={(m) => {
        if (!m || (m as any)._done) return; (m as any)._done = true; ref.current = m;
        const o = new THREE.Object3D(); let k = 0;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
          if ((x * 7 + y * 3) % 11 === 0) continue;
          o.position.set(-w / 2 + 0.12 + x * ((w - 0.24) / (cols - 1)), 0.1 + y * ((h - 0.25) / rows) + 0.09, -0.05); o.rotation.set(0, 0, 0); o.scale.set(0.055, 0.16, 0.055); o.updateMatrix(); m.setMatrixAt(k++, o.matrix);
        }
        m.count = k; m.instanceMatrix.needsUpdate = true;
      }} args={[GEO.cyl8, LM.bottleG, cols * rows]} />
      <Glow p={[0, h / 2, 0.1]} s={w * 1.2} o={night ? 0.35 : 0.2} color="#ffbf73" />
    </group>
  );
}

/** Cermin berbingkai emas berukir (puncak melengkung). */
export function GildedMirror({ p, r = 0, w = 1.1, h = 1.6 }: { p: V3; r?: number; w?: number; h?: number }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, -h / 2 - 0.06, 0]} s={[w + 0.14, h + 0.12, 0.05]} m={LM.gold} cast={false} />
      <mesh position={[0, h / 2 + 0.02, 0.0]} material={LM.gold}><circleGeometry args={[w / 2 + 0.07, 32, 0, Math.PI]} /></mesh>
      <mesh position={[0, 0, 0.03]} material={LM.chrome}><planeGeometry args={[w, h]} /></mesh>
      <mesh position={[0, h / 2, 0.03]} material={LM.chrome}><circleGeometry args={[w / 2, 32, 0, Math.PI]} /></mesh>
      <S p={[0, h / 2 + w / 2 + 0.08, 0.03]} r={0.06} m={LM.gold} />
    </group>
  );
}

/** Lukisan cat minyak (dibuat dari kanvas) dengan bingkai emas tebal. */
export function OilPainting({ p, r = 0, w = 1.1, h = 0.8, kind = 0 }: { p: V3; r?: number; w?: number; h?: number; kind?: number }) {
  // cetakan botani: kertas krem, satu tanaman (daun monstera / ranting zaitun / pakis) dengan cap nama Latin
  const t = ctex("botani" + kind, 256, 192, (g, rnd) => {
    g.fillStyle = ["#fbf6e8", "#f3f8ee", "#fdf1f0"][kind % 3]; g.fillRect(0, 0, 256, 192);
    const leaf = ["#2f8a5c", "#6aa84f", "#17a463"][kind % 3], vein = "rgba(255,255,255,.55)";
    g.strokeStyle = "#3f6b4a"; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 178); g.quadraticCurveTo(122, 110, 128, 24); g.stroke();
    const n = kind % 3 === 2 ? 11 : 6;
    for (let i = 0; i < n; i++) {
      const y = 40 + i * (130 / n), side = i % 2 ? 1 : -1, len = kind % 3 === 0 ? 58 : 34 + rnd() * 10;
      g.save(); g.translate(127, y); g.rotate(side * (0.9 - i * 0.03));
      g.fillStyle = leaf; g.beginPath(); g.ellipse(side * len / 2, 0, len / 2, kind % 3 === 0 ? 20 : 8, 0, 0, 7); g.fill();
      g.strokeStyle = vein; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(side * len, 0); g.stroke();
      g.restore();
    }
    if (kind % 3 === 1) for (let i = 0; i < 5; i++) { g.fillStyle = "#ffd977"; g.beginPath(); g.arc(110 + rnd() * 40, 50 + rnd() * 100, 4, 0, 7); g.fill(); }
    g.fillStyle = "#5d7266"; g.font = "italic 11px serif"; g.textAlign = "center"; g.fillText(["Monstera deliciosa", "Olea europaea", "Nephrolepis"][kind % 3], 128, 188);
    g.strokeStyle = "rgba(93,114,102,.35)"; g.lineWidth = 1; g.strokeRect(8, 8, 240, 176);
  });
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, -h / 2 - 0.09, 0]} s={[w + 0.18, h + 0.18, 0.06]} m={LM.gold} cast={false} />
      <mesh position={[0, 0, 0.035]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={t} roughness={0.7} /></mesh>
      <mesh position={[0, h / 2 + 0.2, 0.05]} rotation={[0.5, 0, 0]} material={LM.brass}><cylinderGeometry args={[0.015, 0.015, w * 0.5, 8]} /></mesh>
    </group>
  );
}

/** Tirai beludru dengan pengikat emas. */
export function Drape({ p, r = 0, h = 3, side = 1 }: { p: V3; r?: number; h?: number; side?: 1 | -1 }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      {[0, 1, 2, 3].map((i) => <mesh key={i} geometry={GEO.cyl8} material={LM.velvet} position={[side * i * 0.09, h / 2, 0.06 + (i % 2) * 0.03]} scale={[0.07, h, 0.06]} castShadow />)}
      <mesh geometry={GEO.torus} material={LM.gold} position={[side * 0.13, 1.1, 0.08]} rotation={[Math.PI / 2, 0, 0]} scale={[0.2, 0.2, 0.5]} />
    </group>
  );
}

/** Pot kuningan berisi pohon topiari. */
export function Topiary({ p, s = 1 }: { p: V3; s?: number }) {
  const leaf = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2f5a36", roughness: 0.9 }), []);
  return (
    <group position={p} scale={s}>
      <Cy p={[0, 0, 0]} r={0.2} h={0.42} m={LM.brass} r2={0.26} />
      <mesh geometry={GEO.cyl8} material={LM.walnutDark} position={[0, 0.7, 0]} scale={[0.025, 0.6, 0.025]} />
      <mesh geometry={GEO.sph} material={leaf} position={[0, 1.15, 0]} scale={0.32} castShadow />
      <mesh geometry={GEO.sph} material={leaf} position={[0, 0.62, 0]} scale={0.2} castShadow />
    </group>
  );
}

/** Tudung saji emas (cloche) di atas piring. */
export function Cloche({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <Cy p={[0, 0, 0]} r={0.15} h={0.01} m={LM.porcelain} />
      <mesh geometry={GEO.cloche} material={LM.gold} position={[0, 0.01, 0]} scale={[0.12, 0.1, 0.12]} castShadow />
      <S p={[0, 0.12, 0]} r={0.018} m={LM.gold} />
    </group>
  );
}
