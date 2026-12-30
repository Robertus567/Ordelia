import { useMemo } from "react";
import type { WorkspaceState } from "../domain/types";
import { tableState, TABLE_STATE_LABEL } from "../domain/logic";
import { planFor, spotAllowed, W, H as H0, TABLE_TONE, TABLE_DOT, type PlacedTable, type Spot } from "./layout";

const FLOOR2D: Record<string, string> = { kitchen: "#fff0dd", storage: "#fff7d6", office: "#e4f2fb", lift: "#e3ead8", "wc-m": "#e1eefb", "wc-f": "#fde8ec", lounge: "#f1eafc", hall: "#eef6e6", dining: "#dcf5e3" };

/** Denah 2D (SVG) dari data yang sama dengan 3D. Ringan, tajam, dan bisa dipakai dengan papan ketik. */
export function Plan2D({ ws, floorId, viewer, onSpot, onTable, badges = {}, pickTable, openTable }: { ws: WorkspaceState; floorId: string; viewer: string; onSpot?: (s: Spot) => void; onTable?: (t: PlacedTable) => void; badges?: Partial<Record<string, number>>; pickTable?: string | null; openTable?: (t: import("../domain/types").Table) => boolean }) {
  const floor = ws.floors.find((f) => f.id === floorId) || ws.floors[0];
  const plan = useMemo(() => planFor(floor, ws.tables.filter((t) => t.floorId === floor.id)), [floor, ws.tables]);
  const guest = viewer === "guest";
  const H = plan.H, HB = H0;
  const pad = 0.6;
  const key = (fn: () => void) => (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } };
  return (
    <svg viewBox={`${-W - pad} ${-HB - pad} ${2 * W + 2 * pad} ${HB + H + 2 * pad}`} className="h-full w-full" role="group" aria-label={`Denah ${floor.name}`}>
      <rect x={-W} y={-HB} width={2 * W} height={HB + H} fill="#f6faf1" />
      {plan.rooms.filter((r) => r.kind !== "dining").map((r) => {
        const closed = guest && r.staffOnly;
        return (
          <g key={r.id}>
            <rect x={r.x0} y={r.z0} width={r.x1 - r.x0} height={r.z1 - r.z0} fill={closed ? "#c9d4c2" : FLOOR2D[r.kind]} />
            <text x={(r.x0 + r.x1) / 2} y={r.z0 + 0.75} textAnchor="middle" fontSize={0.5} fontWeight={600} fill={closed ? "#3f5446" : "#2f4a3c"} fontFamily="Jost Variable, sans-serif">{r.name}{closed ? " · staf" : ""}</text>
          </g>
        );
      })}
      {plan.walls.map((w, i) => w.kind === "door" ? (
        <path key={i} d={`M ${w.swing === -1 ? w.x1 : w.x0} ${w.z0} l 0 ${-(Math.abs(w.x1 - w.x0))} A ${Math.abs(w.x1 - w.x0)} ${Math.abs(w.x1 - w.x0)} 0 0 ${w.swing === -1 ? 0 : 1} ${w.swing === -1 ? w.x0 : w.x1} ${w.z0}`} fill="none" stroke="#9fb3a8" strokeWidth={0.05} />
      ) : <line key={i} x1={w.x0} y1={w.z0} x2={w.x1} y2={w.z1} stroke={w.glass || w.kind === "win" ? "#7cc2f0" : w.kind === "hatch" ? "#c99a62" : "#1f3a2c"} strokeWidth={w.h >= 3 ? 0.22 : w.kind ? 0.12 : 0.14} strokeLinecap="square" />)}
      {plan.level === 1 && <><rect x={-10.9} y={5.25} width={3.8} height={0.75} rx={0.1} fill="#17a463" /><rect x={-9.6} y={-2.78} width={3.2} height={0.55} fill="#a8763f" /></>}
      {plan.tables.map((pt) => {
        const st = tableState(ws, pt.table);
        const chosen = pickTable === pt.table.id;
        const open = openTable ? openTable(pt.table) : st === "free";
        const canPick = !!onTable && (!guest || open || chosen);
        const s = pt.r * 2.1;
        const fill = chosen ? "#ffd977" : guest ? (open ? "#b8ef9e" : st === "reserved" ? "#e4d6ef" : "#dfe5dc") : TABLE_TONE[st];
        return (
          <g key={pt.table.id} transform={`translate(${pt.x} ${pt.z})`} role={canPick ? "button" : undefined} tabIndex={canPick ? 0 : -1} aria-label={`Meja ${pt.table.code}, ${pt.seats} kursi, ${guest ? (open ? "bisa dipilih" : st === "reserved" ? "dipesan" : "terisi") : TABLE_STATE_LABEL[st]}`}
            onClick={() => canPick && onTable?.(pt)} onKeyDown={key(() => canPick && onTable?.(pt))} className={canPick ? "cursor-pointer outline-none [&:focus-visible>rect]:stroke-brass [&:focus-visible>rect]:stroke-[0.12]" : ""}>
            <rect x={-s / 2} y={-s / 2} width={s} height={s} rx={0.18} fill={fill} stroke={guest ? (chosen ? "#f2a93b" : open ? "#17a463" : "#9fb3a8") : TABLE_DOT[st]} strokeWidth={0.06} strokeDasharray={st === "dirty" && !guest ? "0.15 0.1" : undefined} />
            <text y={0.16} textAnchor="middle" fontSize={Math.min(0.48, s * 0.42)} fontWeight={700} fill="#13261d" fontFamily="Jost Variable, sans-serif">{pt.table.code}</text>
          </g>
        );
      })}
      {plan.spots.filter((s) => spotAllowed(s, viewer) && !s.sub).map((s) => {
        const b = badges[s.area];
        const wpx = s.label.length * 0.27 + 0.9;
        return (
          <g key={s.id} transform={`translate(${s.x} ${s.z})`} role={onSpot ? "button" : undefined} tabIndex={onSpot ? 0 : -1} aria-label={`${s.label}: ${s.desc}`} onClick={() => onSpot?.(s)} onKeyDown={key(() => onSpot?.(s))} className={onSpot ? "cursor-pointer outline-none [&:focus-visible>rect]:stroke-brass-2 [&:focus-visible>rect]:stroke-[0.1]" : ""}>
            <rect x={-wpx / 2} y={-0.36} width={wpx} height={0.72} rx={0.36} fill="#0b5e43" />
            <text y={0.17} textAnchor="middle" fontSize={0.44} fontWeight={600} fill="#fff" fontFamily="Jost Variable, sans-serif">{s.label}</text>
            {!!b && <g transform={`translate(${wpx / 2} -0.36)`}><circle r={0.3} fill="#e0566e" /><text y={0.12} textAnchor="middle" fontSize={0.34} fontWeight={700} fill="#fff">{b}</text></g>}
          </g>
        );
      })}
      <text x={0} y={H + 0.45} textAnchor="middle" fontSize={0.42} fill="#5d7266" fontFamily="Jost Variable, sans-serif">{plan.level === 1 ? "▲ Pintu masuk dari jalan" : "Depan gedung (jendela kaca)"}</text>
    </svg>
  );
}
