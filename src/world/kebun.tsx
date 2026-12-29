import { useMemo } from "react";
import * as THREE from "three";
import type { WorkspaceState } from "../domain/types";
import { loyaltyOf, promosToday } from "../domain/loyalty";
import { LM, GEO, X, Cy, S, Glow } from "./luxe";
import { useCanvasTex, SERIF, SANS } from "./tex";
import { W } from "./layout";

/* Benda khas Ordelia "Kebun Matcha": teras taman di depan kedai, papan Pelanggan setia,
   dan rak kebun mini (rempah & daun teh) pengganti akuarium. */

type V3 = [number, number, number];
const _m = new Map<string, THREE.Material>();
const mm = (k: string, c: string, rough = 0.7, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => {
  let m = _m.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: rough, ...extra }); _m.set(k, m); }
  return m;
};
const LEAF = ["#5fb07a", "#3f9a63", "#7cc68c", "#2f8a5c"];

/** Gumpalan daun (semak) dari beberapa bola. */
function Bush({ p, s = 1, tone = 0, flowers }: { p: V3; s?: number; tone?: number; flowers?: string }) {
  const pts = useMemo(() => [[0, 0.22, 0, 0.26], [0.18, 0.18, 0.05, 0.2], [-0.17, 0.17, -0.04, 0.2], [0.03, 0.34, -0.08, 0.18]], []);
  return (
    <group position={p} scale={s}>
      {pts.map(([x, y, z, r], i) => <S key={i} p={[x, y, z]} r={r} m={mm("leaf" + ((tone + i) % 4), LEAF[(tone + i) % 4], 0.85)} />)}
      {flowers && [[0.12, 0.42, 0.12], [-0.15, 0.36, 0.14], [0.2, 0.3, -0.12]].map(([x, y, z], i) => <S key={"f" + i} p={[x, y, z]} r={0.045} m={mm("fl" + flowers, flowers, 0.5)} />)}
    </group>
  );
}

/** Pot tanaman keramik dengan semak. */
export function PotPlant({ p, s = 1, pot = "#f3ecdf", tone = 0, flowers }: { p: V3; s?: number; pot?: string; tone?: number; flowers?: string }) {
  return (
    <group position={p} scale={s}>
      <Cy p={[0, 0, 0]} r={0.2} r2={0.26} h={0.42} m={mm("pot" + pot, pot, 0.5)} />
      <Cy p={[0, 0.4, 0]} r={0.23} h={0.03} m={mm("soil", "#6b4a32", 1)} />
      <Bush p={[0, 0.38, 0]} s={0.95} tone={tone} flowers={flowers} />
    </group>
  );
}

/** Teras taman di depan kedai: dek kayu, kotak tanaman, dua meja bistro berpayung, dan lampu untai. */
export function Terrace({ HH, night }: { HH: number; night: boolean }) {
  const D = 3.0;
  const deck = useMemo(() => new THREE.MeshStandardMaterial({ map: LM.walnut.map!, color: "#efe0c8", roughness: 0.7 }), []);
  const parasol = [mm("para-a", "#f3a6b6", 0.8, { side: THREE.DoubleSide }), mm("para-b", "#9fd6a6", 0.8, { side: THREE.DoubleSide })];
  return (
    <group position={[0, 0, HH]}>
      {/* dek kayu & jalan setapak terrazzo ke pintu */}
      <mesh material={deck} position={[0, 0.03, D / 2 + 0.1]} receiveShadow><boxGeometry args={[W * 2, 0.06, D]} /></mesh>
      <mesh material={LM.marbleN} position={[0, 0.065, D / 2 + 0.1]} receiveShadow><boxGeometry args={[2.2, 0.02, D]} /></mesh>
      {/* kotak tanaman di tepi dek */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <X p={[sx * 7.3, 0.06, D - 0.05]} s={[8.6, 0.42, 0.5]} m={LM.walnutDark} />
          {Array.from({ length: 9 }).map((_, i) => <Bush key={i} p={[sx * (3.4 + i * 0.95), 0.45, D - 0.05]} s={0.85} tone={i} flowers={i % 3 === 0 ? (sx > 0 ? "#f39bb0" : "#f3cf6e") : undefined} />)}
        </group>
      ))}
      {/* meja bistro berpayung */}
      {[[-6.2, 0], [6.2, 1]].map(([x, k]) => (
        <group key={x} position={[x, 0.06, D / 2 - 0.1]}>
          <Cy p={[0, 0, 0]} r={0.22} h={0.03} m={LM.blackEnamel} />
          <Cy p={[0, 0, 0]} r={0.03} h={0.72} m={LM.blackEnamel} />
          <Cy p={[0, 0.72, 0]} r={0.42} h={0.035} m={LM.marbleN} />
          {[0, Math.PI].map((a) => (
            <group key={a} position={[Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72]} rotation={[0, a + Math.PI, 0]}>
              <X p={[0, 0.42, 0]} s={[0.4, 0.04, 0.38]} m={mm("rattanSeat", "#d8b07a", 0.8)} />
              {[[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.15], [0.17, 0.15]].map(([lx, lz], i) => <X key={i} p={[lx, 0, lz]} s={[0.03, 0.42, 0.03]} m={LM.blackEnamel} cast={false} />)}
              <X p={[0, 0.44, -0.18]} s={[0.4, 0.42, 0.03]} m={mm("rattanSeat", "#d8b07a", 0.8)} />
            </group>
          ))}
          <Cy p={[0, 0.75, 0]} r={0.018} h={1.7} m={LM.walnut} />
          <mesh material={parasol[k]} position={[0, 2.3, 0]} castShadow><coneGeometry args={[1.25, 0.5, 8, 1, true]} /></mesh>
          <S p={[0, 2.56, 0]} r={0.04} m={LM.walnut} />
          <PotPlant p={[0.95, 0, -0.6]} s={0.7} pot={k ? "#fde3e8" : "#fff3c4"} tone={k * 2} />
        </group>
      ))}
      {/* lampu untai di atas dek */}
      {Array.from({ length: 22 }).map((_, i) => {
        const x = -10.5 + i * 1.0, y = 2.6 - Math.sin((i / 21) * Math.PI) * 0.35;
        return (
          <group key={i}>
            <mesh geometry={GEO.sph} material={LM.bulb} position={[x, y, D - 0.2]} scale={0.045} />
            {night && i % 2 === 0 && <Glow p={[x, y, D - 0.2]} s={0.55} o={0.8} color="#ffe2a8" />}
          </group>
        );
      })}
      {[-10.9, 10.9].map((x) => <Cy key={x} p={[x, 0.06, D - 0.2]} r={0.04} h={2.6} m={LM.blackEnamel} />)}
    </group>
  );
}

/** Papan "Pelanggan setia": jumlah member, poin hari ini, dan promo yang berlaku. Berdiri dekat kasir. */
export function LoyaltyStand({ p, r = 0, ws }: { p: V3; r?: number; ws: WorkspaceState }) {
  const L = loyaltyOf(ws);
  const promos = promosToday(ws, Date.now()).slice(0, 2);
  const key = `${L.members.length}|${L.config.enabled}|${promos.map((x) => x.name).join()}`;
  const tex = useCanvasTex(420, 560, (g) => {
    const gr = g.createLinearGradient(0, 0, 420, 560); gr.addColorStop(0, "#fde3e8"); gr.addColorStop(0.55, "#fff3c4"); gr.addColorStop(1, "#dcf5e3");
    g.fillStyle = gr; g.fillRect(0, 0, 420, 560);
    g.strokeStyle = "#e0566e"; g.lineWidth = 6; g.strokeRect(14, 14, 392, 532);
    // hati
    g.fillStyle = "#e0566e"; g.save(); g.translate(210, 92); g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-44, -4, -26, -42, 0, -20); g.bezierCurveTo(26, -42, 44, -4, 0, 26); g.fill(); g.restore();
    g.textAlign = "center"; g.fillStyle = "#0b3d2a";
    g.font = `400 44px ${SERIF}`; g.fillText("Pelanggan setia", 210, 168);
    g.font = `700 22px ${SANS}`; g.fillStyle = "#137a4b"; g.fillText(L.config.enabled ? `${L.members.length} member · kumpulkan poin` : "Program sedang istirahat", 210, 204);
    g.fillStyle = "#0b3d2a"; g.font = `600 20px ${SANS}`;
    g.fillText(`1 poin tiap Rp ${L.config.earnPer.toLocaleString("id-ID")}`, 210, 246);
    g.font = `800 18px ${SANS}`; g.fillStyle = "#a3374b"; g.fillText("PROMO HARI INI", 210, 300);
    promos.forEach((x, i) => {
      const y = 330 + i * 78;
      g.fillStyle = "rgba(255,255,255,.85)"; g.beginPath(); g.roundRect(40, y, 340, 62, 16); g.fill();
      g.fillStyle = "#0b3d2a"; g.font = `700 20px ${SANS}`; g.fillText(x.name.slice(0, 24), 210, y + 27);
      g.fillStyle = "#137a4b"; g.font = `600 16px ${SANS}`; g.fillText(`${x.from.replace(":", ".")}–${x.to.replace(":", ".")}`, 210, y + 50);
    });
    if (!promos.length) { g.fillStyle = "#4a5a50"; g.font = `600 18px ${SANS}`; g.fillText("Tanya kasir soal voucher poinmu", 210, 352); }
    g.fillStyle = "#0b3d2a"; g.font = `700 17px ${SANS}`; g.fillText("Daftar di website · scan QR meja", 210, 520);
  }, [key], true);
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, 0, 0]} s={[0.62, 0.06, 0.4]} m={LM.walnut} />
      {[-0.26, 0.26].map((x) => <X key={x} p={[x, 0.06, 0]} s={[0.04, 1.86, 0.04]} m={LM.walnut} />)}
      <X p={[0, 0.5, 0]} s={[0.66, 1.32, 0.05]} m={LM.walnutDark} />
      <mesh position={[0, 1.16, 0.03]}><planeGeometry args={[0.6, 0.8]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
      <PotPlant p={[0.55, 0, 0.1]} s={0.65} pot="#fde3e8" flowers="#f39bb0" tone={1} />
    </group>
  );
}

/** Rak kebun mini: tiga tingkat pot rempah & daun teh dengan lampu tanam hangat (posisi bekas akuarium, lebar 2,2 m). */
export function HerbWall({ p, r = 0, night = false }: { p: V3; r?: number; night?: boolean }) {
  const W2 = 2.2;
  const pots = ["#f3ecdf", "#fde3e8", "#fff3c4", "#dcf5e3"];
  return (
    <group position={p} rotation={[0, r, 0]}>
      <X p={[0, 0, 0]} s={[W2, 0.7, 0.5]} m={LM.walnutDark} />
      <X p={[0, 0.7, 0]} s={[W2 + 0.04, 0.04, 0.54]} m={LM.marbleN} />
      {[-1, 1].map((k) => <X key={k} p={[k * (W2 / 2 - 0.03), 0.74, -0.15]} s={[0.05, 1.5, 0.22]} m={LM.walnut} />)}
      {[1.2, 1.75].map((y) => <X key={y} p={[0, y, -0.15]} s={[W2 - 0.05, 0.035, 0.24]} m={LM.walnut} />)}
      {[0.74, 1.235, 1.785].map((y, row) => Array.from({ length: 5 }).map((_, i) => (
        <group key={row + ":" + i} position={[-0.86 + i * 0.43, y, row ? -0.15 : 0.02]} scale={row ? 0.6 : 0.75}>
          <Cy p={[0, 0, 0]} r={0.13} r2={0.16} h={0.22} m={mm("hp" + ((i + row) % 4), pots[(i + row) % 4], 0.5)} />
          <Bush p={[0, 0.18, 0]} s={0.6} tone={i + row} flowers={(i + row) % 4 === 1 ? "#f3cf6e" : undefined} />
        </group>
      )))}
      <X p={[0, 2.22, -0.15]} s={[W2 - 0.1, 0.04, 0.12]} m={LM.blackEnamel} />
      <Glow p={[0, 2.12, 0]} s={night ? 2.2 : 1.2} o={night ? 0.55 : 0.3} color="#fff0c0" />
    </group>
  );
}
