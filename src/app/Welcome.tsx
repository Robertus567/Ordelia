import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CalendarCheck2, ChefHat, PackageSearch, Crown } from "lucide-react";
import { useWs, useMe } from "../store/ws";
import { ROLE_LABEL } from "../domain/roles";
import { kitchenTickets } from "../domain/logic";
import { k3Css, k3Html } from "../ui/kedai3d";
import { useIntro, introSeen, markIntro, resetIntro } from "./intro";
import { cx } from "../lib/format";

const greet = (h: number) => (h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam");
const first = (n: string) => n.replace(/^(bu|pak|mas|mbak)\s+/i, "").split(/\s+/)[0];

/** Memulai intro setiap kali ruang kerja dibuka dan siap (dipanggil dari Shell). */
export function useWelcomeTrigger() {
  const ws = useWs((s) => s.ws);
  const me = useMe();
  const start = useIntro((s) => s.start);
  useEffect(() => resetIntro, []);
  useEffect(() => {
    if (!ws || !me) return;
    let force = false;
    try { force = localStorage.getItem("od:intro") === "always"; } catch {}
    // uji otomatis (Playwright, dsb.) tidak perlu intro sinematik kecuali diminta
    if (!force && (introSeen(ws.id, me.id) || navigator.webdriver)) return;
    markIntro(ws.id, me.id);
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws?.id, me?.id]);
}

/**
 * Sambutan setelah ruang kerja berhasil dibuka.
 *  - Tampilan 3D: bilah sinematik + kartu sambutan, sementara kamera terbang memutar turun ke denah (lihat Rig).
 *  - Tampilan 2D: dua daun pintu kedai (CSS 3D) yang berayun terbuka memperlihatkan halaman.
 */
export function WelcomeIntro({ is3d }: { is3d: boolean }) {
  const on = useIntro((s) => s.on);
  const end = useIntro((s) => s.end);
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const [phase, setPhase] = useState<"in" | "out">("in");
  const btn = useRef<HTMLButtonElement>(null);
  const reduce = useMemo(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const kedai = useMemo(() => k3Html(ws.settings.name), [ws.settings.name]);

  const stats = useMemo(() => {
    const now = new Date(); const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const kitchen = kitchenTickets(ws).length;
    const low = ws.ingredients.filter((i) => i.stock < i.safeMin).length;
    const book = (ws.bookings || []).filter((b) => b.status === "booked" && b.at >= d0 && b.at < d0 + 864e5).length;
    return [
      { icon: ChefHat, n: kitchen, label: kitchen ? "pesanan di dapur" : "dapur masih lengang", c: ["#ffb37a", "#e5762a"] },
      { icon: CalendarCheck2, n: book, label: "booking hari ini", c: ["#ff9fb0", "#e0566e"] },
      { icon: PackageSearch, n: low, label: low ? "bahan perlu dibeli" : "stok semua aman", c: ["#ffd977", "#d9951c"] },
    ];
  }, [ws]);

  // lama tampil: 3D mengikuti terbang kamera (±3,9 dtk), 2D pintu terbuka setelah 3 dtk
  const life = reduce ? 2600 : is3d ? 4600 : 3400;
  const key = useIntro((s) => s.key);
  const flown = useIntro((s) => s.flown);
  // 3D: tunggu kamera mulai terbang (ruang 3D bisa butuh beberapa detik di HP lambat); bila 15 dtk belum siap, sambutan ditutup
  const ready = !is3d || flown === key;
  useEffect(() => {
    if (!on) return;
    setPhase("in");
    btn.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, [on]);
  useEffect(() => {
    if (!on || ready) return;
    const t1 = window.setTimeout(() => setPhase("out"), 15000);
    return () => clearTimeout(t1);
  }, [on, ready]);
  useEffect(() => {
    if (!on || !ready) return;
    if (import.meta.env.DEV && typeof (window as any).__odIntroT === "number") return; // uji tangkapan layar: kartu ditahan
    const t1 = window.setTimeout(() => setPhase("out"), life);
    return () => clearTimeout(t1);
  }, [on, ready, life]);
  useEffect(() => {
    if (phase !== "out" || !on) return;
    const t = window.setTimeout(end, reduce ? 250 : is3d ? 700 : 1250);
    return () => clearTimeout(t);
  }, [phase, on, end, is3d, reduce]);
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setPhase("out"); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on]);

  if (!on) return null;
  const out = phase === "out";
  const hour = new Date().getHours();
  const date = new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" });

  const card = (
    <div className={cx("wi-card pointer-events-auto w-[min(560px,calc(100vw-24px))] rounded-[28px] bg-card/95 p-5 text-left shadow-[0_40px_90px_-30px_rgba(20,60,30,.55)] ring-1 ring-white/70 backdrop-blur-xl sm:p-6 dark:ring-white/10", out && "wi-card-out")}>
      <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] font-bold text-[#137a4b] dark:text-[#7fe0a6]">
        {greet(hour)}, {first(me.name)}
        <span className="inline-flex items-center gap-1 rounded-full bg-[#fff3cf] px-2 py-0.5 text-[0.72rem] text-[#a86d0c] dark:bg-[#3a3016] dark:text-[#f2c15b]"><Crown size={11} />{ROLE_LABEL[me.role]}</span>
        <span className="basis-full font-semibold text-ink-3 sm:basis-auto"><span className="hidden sm:inline">· </span>{date}</span>
      </p>
      <h2 className="mt-1.5 font-display text-[clamp(1.6rem,5.4vw,2.35rem)] leading-[1.1] text-ink">Selamat datang di <span className="bg-[linear-gradient(120deg,#17a463,#0b8580)] bg-clip-text text-transparent">{ws.settings.name}</span></h2>
      <p className="mt-1.5 hidden text-[0.9rem] text-ink-2 min-[420px]:block">Kedai sudah dibuka. Ini ringkasan singkat sebelum mulai bekerja.</p>
      <ul className="mt-3.5 grid grid-cols-3 gap-2 sm:mt-4">
        {stats.map((s, i) => (
          <li key={i} className="wi-stat flex min-w-0 flex-col items-start gap-2 rounded-[18px] bg-paper-2/70 p-2.5 ring-1 ring-line" style={{ animationDelay: `${0.45 + i * 0.12}s` }}>
            <span className="grid size-8 shrink-0 place-items-center rounded-[11px] text-white shadow-sm sm:size-9 sm:rounded-[12px]" style={{ background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})` }}><s.icon size={17} /></span>
            <span className="min-w-0"><b className="block font-display text-[1.35rem] leading-none num">{s.n}</b><span className="mt-0.5 block text-[0.75rem] leading-tight text-ink-3">{s.label}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button ref={btn} type="button" onClick={() => setPhase("out")} className="inline-flex h-11 items-center gap-2 rounded-full bg-[linear-gradient(135deg,#5fcf4e,#17a463_55%,#0b8580)] px-5 text-[0.9rem] font-bold text-white shadow-[0_12px_26px_-12px_#17a463] transition-transform hover:-translate-y-0.5">Mulai bekerja<ArrowRight size={16} /></button>
        <button type="button" onClick={() => setPhase("out")} className="h-11 rounded-full px-4 text-[0.85rem] font-semibold text-ink-3 hover:bg-paper-2 hover:text-ink">Lewati intro</button>
        <span aria-hidden className="ml-auto hidden h-1 w-24 overflow-hidden rounded-full bg-line sm:block">{ready && <span className="wi-bar block h-full rounded-full bg-[linear-gradient(90deg,#f49aa8,#17a463)]" style={{ animationDuration: `${life}ms` }} />}</span>
      </div>
    </div>
  );

  return (
    <div role="dialog" aria-modal="false" aria-label={`Selamat datang di ${ws.settings.name}`} className={cx("wi fixed inset-0 z-[150]", is3d ? "pointer-events-none" : "", reduce && "wi-reduce")}>
      <style>{WI_CSS + (is3d ? "" : k3Css)}</style>
      {is3d ? (
        <>
          {/* bilah sinematik atas-bawah selama kamera terbang */}
          <span aria-hidden className={cx("wi-bar-t absolute inset-x-0 top-0 h-[9vh] bg-[linear-gradient(180deg,#0a2a1c,#0a2a1c00)]", out && "wi-bars-out")} />
          <span aria-hidden className={cx("wi-bar-b absolute inset-x-0 bottom-0 h-[16vh] bg-[linear-gradient(0deg,#0a2a1cd0,#0a2a1c00)]", out && "wi-bars-out")} />
          <div className="absolute inset-x-0 bottom-[max(18px,env(safe-area-inset-bottom))] flex justify-center px-3 sm:bottom-8">{card}</div>
        </>
      ) : (
        <div className="wi-stage absolute inset-0 overflow-hidden" style={{ perspective: "1400px" }}>
          {/* dua daun pintu kedai: berayun terbuka ke dalam layar */}
          <div className={cx("wi-door wi-door-l", out && "wi-open")}><span className="wi-knob right-5" /></div>
          <div className={cx("wi-door wi-door-r", out && "wi-open")}><span className="wi-knob left-5" /></div>
          <div className={cx("absolute inset-0 grid place-items-center overflow-y-auto px-3 py-6", out && "wi-content-out")}>
            <div className="flex flex-col items-center gap-2">
              <div className="wi-kedai scale-[.9] sm:scale-110" dangerouslySetInnerHTML={{ __html: kedai }} />
              {card}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const WI_CSS = `
.wi-card{animation:wi-card .8s cubic-bezier(.2,.9,.25,1.1) .25s both}
.wi-card-out{animation:wi-card-out .45s ease-in both}
.wi-stat{animation:wi-stat .5s cubic-bezier(.2,.9,.25,1.2) both}
.wi-bar{width:100%;transform-origin:0 50%;animation:wi-bar linear both}
.wi-bar-t{animation:wi-bt .7s cubic-bezier(.2,.8,.2,1) both}.wi-bar-b{animation:wi-bb .7s cubic-bezier(.2,.8,.2,1) both}
.wi-bars-out.wi-bar-t{animation:wi-bt .6s ease-in reverse both}.wi-bars-out.wi-bar-b{animation:wi-bb .6s ease-in reverse both}
.wi-door{position:absolute;top:0;bottom:0;width:50.5%;background:linear-gradient(160deg,#5fcf4e 0%,#17a463 48%,#0b8580 100%);box-shadow:inset 0 0 0 10px rgba(255,255,255,.12),inset 0 0 0 11px rgba(255,255,255,.18);transition:transform 1.1s cubic-bezier(.65,0,.25,1) .18s,filter 1.1s .18s;backface-visibility:hidden}
.wi-door::before{content:"";position:absolute;inset:9% 12%;border-radius:999px 999px 18px 18px;background:linear-gradient(180deg,rgba(255,255,255,.2),rgba(255,255,255,.05));box-shadow:inset 0 0 0 2px rgba(255,255,255,.25)}
.wi-door-l{left:0;transform-origin:0 50%}.wi-door-r{right:0;transform-origin:100% 50%;background:linear-gradient(200deg,#5fcf4e 0%,#17a463 48%,#0b8580 100%)}
.wi-door-l.wi-open{transform:rotateY(100deg);filter:brightness(.6)}.wi-door-r.wi-open{transform:rotateY(-100deg);filter:brightness(.6)}
.wi-knob{position:absolute;top:50%;width:14px;height:44px;margin-top:-22px;border-radius:99px;background:linear-gradient(180deg,#ffe9a8,#f2a93b);box-shadow:0 4px 10px rgba(0,0,0,.25)}
.wi-content-out{animation:wi-zoom .35s cubic-bezier(.5,0,.75,0) both}
.wi-kedai{animation:wi-pop .9s cubic-bezier(.2,.9,.25,1.2) both}
.wi-kedai .k3{--k3-awn:#ffd977}
@keyframes wi-card{from{opacity:0;transform:translateY(26px) scale(.96)}to{opacity:1;transform:none}}
@keyframes wi-card-out{to{opacity:0;transform:translateY(16px) scale(.97)}}
@keyframes wi-stat{from{opacity:0;transform:translateY(10px) scale(.9)}to{opacity:1;transform:none}}
@keyframes wi-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes wi-bt{from{transform:translateY(-100%)}}@keyframes wi-bb{from{transform:translateY(100%)}}
@keyframes wi-zoom{to{opacity:0;transform:scale(1.35)}}
@keyframes wi-pop{from{opacity:0;transform:translateY(20px) scale(.7)}}
.wi-reduce *{animation-duration:.01s!important;transition-duration:.25s!important}
.wi-reduce .wi-door.wi-open{transform:none;opacity:0}
`.replace(/\n/g, "");
