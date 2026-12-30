import { useEffect, useMemo, useState, type ReactNode } from "react";
import { k3Css, k3Html } from "./kedai3d";
import { trNow, useLangKey } from "./lang";

const STEPS = ["Membuka pintu kedai", "Menata meja", "Menghangatkan dapur", "Hampir siap"];

/** Layar muat Ordelia: kedai mini 3D (CSS 3D, tanpa WebGL) tersusun balok demi balok lalu berputar pelan,
 *  dengan langkah persiapan yang berganti dan bilah progres. Ringan & langsung tampil di perangkat apa pun.
 *  `tone` mengikuti mode terang/gelap; website restoran memberi warna temanya sendiri lewat accent/bg/gold. */
export function LuxLoader({ title = "Ordelia", sub, steps = STEPS, mark, accent = "#17a463", bg, gold = "#f49aa8", tone }: {
  title?: string; sub?: string; steps?: string[]; mark?: ReactNode; accent?: string; bg?: string; gold?: string; tone?: "light" | "dark";
}) {
  const dark = (tone ?? (typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light")) === "dark";
  const base = bg ?? (dark ? "#11150f" : "#f6f7ee");
  const ink = dark ? "#eef3e6" : "#0f5a3c";
  const soft = dark ? "#9aa58d" : "#717c6a";
  const [i, setI] = useState(0);
  const [p, setP] = useState(10);
  useEffect(() => {
    const a = setInterval(() => setI((n) => (n + 1) % steps.length), 1500);
    // progres semu yang melambat mendekati 90%: terasa bergerak tanpa pernah "selesai" palsu
    const b = setInterval(() => setP((v) => v + (90 - v) * 0.08), 160);
    return () => { clearInterval(a); clearInterval(b); };
  }, [steps.length]);
  const lang = useLangKey();
  const html = useMemo(() => k3Html(trNow(title)), [title, lang]);

  return (
    <div role="status" aria-live="polite" aria-label={trNow(`${title}: ${sub || steps[i]}`)}
      className="calm-loader fixed inset-0 z-[200] grid place-items-center overflow-hidden text-center"
      style={{ background: base }}>
      <style>{k3Css}</style>
      {/* cahaya jendela pagi: satu bidang terang miring yang bergeser sangat pelan */}
      <span aria-hidden className="calm-window pointer-events-none absolute -top-1/4 left-[8%] h-[150%] w-[38%] -rotate-[18deg]" style={{ background: `linear-gradient(90deg, transparent, ${dark ? "rgba(255,240,220,.05)" : "rgba(255,255,255,.55)"}, transparent)` }} />
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3" style={{ background: `linear-gradient(0deg, color-mix(in srgb, ${accent} ${dark ? 18 : 9}%, transparent), transparent)` }} />

      <div className="relative flex flex-col items-center px-6">
        {/* kedai 3D (CSS 3D) yang tersusun lalu berputar pelan */}
        <div style={{ ["--k3-roof" as any]: accent, ["--k3-awn" as any]: gold }} dangerouslySetInnerHTML={{ __html: html }} />
        {mark && <span className="-mt-3 grid size-11 place-items-center overflow-hidden rounded-full shadow-[0_6px_16px_-8px_rgba(40,60,30,.6)] ring-2 ring-white">{mark}</span>}
        <p className="calm-rise mt-3 font-display text-[2rem] leading-tight font-medium" style={{ color: ink }}>{title}</p>
        <div className="calm-rise relative mt-2 h-6 w-72 overflow-hidden [animation-delay:.15s]">
          {sub ? <p className="text-[0.875rem]" style={{ color: soft }}>{trNow(sub)}</p>
            : <p key={i} className="calm-step text-[0.875rem]" style={{ color: soft }}>{`${trNow(steps[i])}…`}</p>}
        </div>
        <span aria-hidden className="calm-rise mt-4 block h-1.5 w-52 overflow-hidden rounded-full [animation-delay:.25s]" style={{ background: dark ? "rgba(255,255,255,.1)" : "rgba(15,90,60,.1)" }}>
          <span className="block h-full rounded-full transition-[width] duration-300 ease-out" style={{ width: `${p}%`, background: `linear-gradient(90deg, ${gold}, ${accent})` }} />
        </span>
      </div>
    </div>
  );
}
