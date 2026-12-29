import { useEffect, useState, type ReactNode } from "react";
import { LogoMark } from "./Logo";

const STEPS = ["Mengocok matcha", "Menata meja", "Menghangatkan dapur", "Hampir siap"];

/** Layar muat Ordelia: sebuah cangkir yang terisi pelan mengikuti progres, uap tipis naik dari permukaannya,
 *  dan langkah persiapan yang berganti dengan lembut. Tanpa cincin berputar: cukup satu gerak yang tenang.
 *  `tone` mengikuti mode terang/gelap; website restoran memberi warna temanya sendiri lewat accent/bg/gold. */
export function LuxLoader({ title = "Ordelia", sub, steps = STEPS, mark, accent = "#12804f", bg, gold = "#5fd38a", tone }: {
  title?: string; sub?: string; steps?: string[]; mark?: ReactNode; accent?: string; bg?: string; gold?: string; tone?: "light" | "dark";
}) {
  const dark = (tone ?? (typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light")) === "dark";
  const base = bg ?? (dark ? "#11150f" : "#f6f7ee");
  const ink = dark ? "#eef3e6" : "#0f5a3c";
  const soft = dark ? "#9aa58d" : "#717c6a";
  const cup = dark ? "#eef1e2" : "#ffffff";
  const rim = dark ? "#46523c" : "#cfd8bd";
  const [i, setI] = useState(0);
  const [p, setP] = useState(10);
  useEffect(() => {
    const a = setInterval(() => setI((n) => (n + 1) % steps.length), 1500);
    // progres semu yang melambat mendekati 90%: terasa bergerak tanpa pernah "selesai" palsu
    const b = setInterval(() => setP((v) => v + (90 - v) * 0.08), 160);
    return () => { clearInterval(a); clearInterval(b); };
  }, [steps.length]);
  // tinggi isi cangkir (y 30 → 86 di koordinat SVG)
  const top = 86 - (p / 100) * 52;

  return (
    <div role="status" aria-live="polite" aria-label={`${title}: ${sub || steps[i]}`}
      className="calm-loader fixed inset-0 z-[200] grid place-items-center overflow-hidden text-center"
      style={{ background: base }}>
      {/* cahaya jendela pagi: satu bidang terang miring yang bergeser sangat pelan */}
      <span aria-hidden className="calm-window pointer-events-none absolute -top-1/4 left-[8%] h-[150%] w-[38%] -rotate-[18deg]" style={{ background: `linear-gradient(90deg, transparent, ${dark ? "rgba(255,240,220,.05)" : "rgba(255,255,255,.55)"}, transparent)` }} />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3" style={{ background: `linear-gradient(0deg, color-mix(in srgb, ${accent} ${dark ? 18 : 9}%, transparent), transparent)` }} />

      <div className="relative flex flex-col items-center px-6">
        <div className="relative h-[150px] w-[160px]">
          {/* uap */}
          <svg aria-hidden viewBox="0 0 160 60" className="absolute inset-x-0 -top-2 h-[60px] w-full overflow-visible">
            {[52, 72, 92].map((x, k) => (
              <path key={x} className="calm-steam" style={{ animationDelay: `${k * 0.55}s` }} d={`M${x} 56c-7-8 7-14 0-22s7-14 0-22`} fill="none" stroke={dark ? "#cbd5bf" : "#b5c2a2"} strokeWidth="2.4" strokeLinecap="round" />
            ))}
          </svg>
          <svg aria-hidden viewBox="0 0 160 110" className="absolute inset-x-0 bottom-0 h-[110px] w-full">
            <defs>
              <clipPath id="calm-cup"><path d="M30 24h92l-6 54a14 14 0 0 1-14 12H50a14 14 0 0 1-14-12z" /></clipPath>
            </defs>
            {/* tatakan */}
            <ellipse cx="76" cy="98" rx="62" ry="8" fill={rim} opacity=".55" />
            <ellipse cx="76" cy="95" rx="56" ry="6.5" fill={cup} stroke={rim} />
            {/* pegangan */}
            <path d="M120 38c14-2 20 8 16 18s-12 12-20 10" fill="none" stroke={cup} strokeWidth="9" strokeLinecap="round" />
            <path d="M120 38c14-2 20 8 16 18s-12 12-20 10" fill="none" stroke={rim} strokeWidth="1" strokeLinecap="round" opacity=".8" />
            {/* badan cangkir */}
            <path d="M30 24h92l-6 54a14 14 0 0 1-14 12H50a14 14 0 0 1-14-12z" fill={cup} stroke={rim} />
            {/* isi: kopi susu yang naik + gelombang kecil di permukaan */}
            <g clipPath="url(#calm-cup)">
              <rect x="20" y={top} width="120" height="90" fill={gold} style={{ transition: "y .3s ease-out" }} />
              <path className="calm-wave" d={`M0 ${top}q10 -3 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0v8H0z`} fill={gold} style={{ filter: "brightness(1.12)" }} />
              <rect x="20" y={top + 10} width="120" height="90" fill={dark ? "#0f5a3c" : "#3d5a30"} opacity=".22" />
            </g>
            <ellipse cx="76" cy="24" rx="46" ry="3.2" fill="none" stroke={rim} />
          </svg>
          {/* tanda rumah makan / Ordelia di badan cangkir */}
          <span className="absolute bottom-[34px] left-[50px] grid size-[40px] place-items-center overflow-hidden rounded-full shadow-[0_6px_16px_-8px_rgba(40,60,30,.6)] ring-2" style={{ ["--tw-ring-color" as any]: cup }}>
            {mark ?? <LogoMark size={40} />}
          </span>
        </div>

        <p className="calm-rise mt-7 font-display text-[2rem] leading-tight font-medium" style={{ color: ink }}>{title}</p>
        <div className="calm-rise relative mt-2 h-6 w-72 overflow-hidden [animation-delay:.15s]">
          {sub ? <p className="text-[0.875rem]" style={{ color: soft }}>{sub}</p>
            : <p key={i} className="calm-step text-[0.875rem]" style={{ color: soft }}>{steps[i]}…</p>}
        </div>
        <span aria-hidden className="calm-rise mt-5 flex gap-1.5 [animation-delay:.25s]">
          {[0, 1, 2].map((k) => <span key={k} className="calm-dot size-1.5 rounded-full" style={{ background: ["#12804f", "#e4566e", "#f2b84b"][k], animationDelay: `${k * 0.18}s` }} />)}
        </span>
      </div>
    </div>
  );
}
