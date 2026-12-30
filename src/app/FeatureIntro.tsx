import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Area } from "../domain/roles";
import { TONE, type NavItem } from "./nav";

/** Pembuka singkat (< 1 detik) setiap kali sebuah tab fitur dibuka: satu benda 3D khas fitur itu
 *  bergerak sekali, lalu memudar. Dibuat dengan CSS 3D supaya ringan dan tidak memuat WebGL lagi.
 *  Tidak tampil saat halaman pertama dimuat, dan dilewati bila pengguna memilih gerak dikurangi. */
const DUR = 950;

export function FeatureIntro({ item, path }: { item?: NavItem; path: string }) {
  const [show, setShow] = useState<{ key: number; item: NavItem } | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!item || item.area === "ruang") return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setShow({ key: Date.now(), item });
    const t = setTimeout(() => setShow(null), DUR);
    return () => clearTimeout(t);
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!show) return null;
  const [soft, ink, hot] = TONE[show.item.area];
  return (
    <div key={show.key} onClick={() => setShow(null)} aria-hidden
      className="fi-wrap fixed inset-0 z-[70] grid place-items-center"
      style={{ ["--fi-soft" as any]: soft, ["--fi-ink" as any]: ink, ["--fi-hot" as any]: hot, animationDuration: `${DUR}ms` }}>
      <div className="grid justify-items-center gap-5">
        <div className="fi-stage"><div className="fi-cam">{SCENES[show.item.area]?.(ink, hot, soft)}</div></div>
        <p className="fi-label font-display text-[1.6rem]" style={{ color: ink }}>{show.item.label}</p>
      </div>
    </div>
  );
}

/* ---------- bangun ruang dasar ---------- */
type V = { x?: number; y?: number; z?: number };
const at = ({ x = 0, y = 0, z = 0 }: V, extra = "") => `translate3d(${x}px, ${y}px, ${z}px) ${extra}`;

/** Balok dengan enam sisi. Titik asal di tengah balok. */
function Box({ w, h, d, c, top, side, p = {}, cls, style }: { w: number; h: number; d: number; c: string; top?: string; side?: string; p?: V; cls?: string; style?: CSSProperties }) {
  const f = (tw: number, th: number, tr: string, bg: string): ReactNode => (
    <span className="fi-face" style={{ width: tw, height: th, marginLeft: -tw / 2, marginTop: -th / 2, transform: tr, background: bg }} />
  );
  const s = side || c, t = top || c;
  return (
    <span className={`fi-obj ${cls || ""}`} style={{ ...style, transform: at(p, (style?.transform as string) || "") }}>
      {f(w, h, `translateZ(${d / 2}px)`, c)}
      {f(w, h, `rotateY(180deg) translateZ(${d / 2}px)`, s)}
      {f(d, h, `rotateY(90deg) translateZ(${w / 2}px)`, s)}
      {f(d, h, `rotateY(-90deg) translateZ(${w / 2}px)`, s)}
      {f(w, d, `rotateX(90deg) translateZ(${h / 2}px)`, t)}
      {f(w, d, `rotateX(-90deg) translateZ(${h / 2}px)`, s)}
    </span>
  );
}
/** Piringan tebal: tumpukan lapisan bundar tipis, cukup meyakinkan dari sudut miring. */
function Disc({ r, t = 10, c, edge, p = {}, cls, style, children }: { r: number; t?: number; c: string; edge?: string; p?: V; cls?: string; style?: CSSProperties; children?: ReactNode }) {
  const n = Math.max(2, Math.round(t / 2));
  return (
    <span className={`fi-obj ${cls || ""}`} style={{ ...style, transform: at(p, (style?.transform as string) || "") }}>
      {Array.from({ length: n }).map((_, i) => (
        <span key={i} className="fi-face rounded-full" style={{ width: r * 2, height: r * 2, marginLeft: -r, marginTop: -r, transform: `rotateX(90deg) translateZ(${-t / 2 + (i * t) / (n - 1)}px)`, background: i === n - 1 ? c : edge || c }}>
          {i === n - 1 && children}
        </span>
      ))}
    </span>
  );
}
/** Bidang datar tegak. */
function Plane({ w, h, c, p = {}, cls, style, children }: { w: number; h: number; c: string; p?: V; cls?: string; style?: CSSProperties; children?: ReactNode }) {
  return <span className={`fi-face ${cls || ""}`} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: at(p), background: c, ...style }}>{children}</span>;
}

const W = "#ffffff", CREAM = "#fff8e6", BUTTER = "#ffd977", AMBER = "#f2a93b", LEAF = "#5fcf4e", GREEN = "#17a463", PINK = "#f49aa8", ROSE = "#e0566e";

/* ---------- satu adegan per fitur ---------- */
const SCENES: Partial<Record<Area, (ink: string, hot: string, soft: string) => ReactNode>> = {
  // matahari terbit dari balik bukit
  ringkasan: () => (<>
    <Disc r={34} t={8} c={BUTTER} edge={AMBER} cls="fi-rise" p={{ y: 6, z: -20 }} style={{ transform: "rotateX(-90deg)" }} />
    <Box w={170} h={34} d={90} c="#8fdc7a" top="#6fcf5c" side="#3fae55" p={{ y: 30 }} />
  </>),
  // struk keluar dari mesin dan menggulung turun
  pesanan: (ink) => (<>
    <Box w={120} h={46} d={80} c={ink} top="#5a86c9" side="#2c4f87" p={{ y: -6 }} />
    <span className="fi-obj" style={{ transform: "translate3d(0,-28px,0)" }}>
      <Plane w={74} h={120} c={W} cls="fi-unroll" style={{ transformOrigin: "50% 100%", boxShadow: "0 0 0 2px #3861a333", backgroundImage: "repeating-linear-gradient(180deg,transparent 0 14px,#dbe5f5 14px 16px)" }} />
    </span>
  </>),
  // panci, tutupnya terangkat dan uap naik
  dapur: (ink, hot) => (<>
    <Box w={110} h={60} d={110} c={hot} top="#3a2a26" side={ink} p={{ y: 20 }} />
    <span className="fi-obj fi-lid" style={{ transform: "translate3d(0,-12px,0)" }}><Disc r={60} t={12} c="#d9e0de" edge="#8f9a97" /><Box w={18} h={10} d={18} c="#5b6462" p={{ y: -8 }} /></span>
    {[-24, 0, 24].map((x, i) => <span key={x} className="fi-steam" style={{ transform: `translate3d(${x}px,-30px,0)`, animationDelay: `${i * 90}ms` }} />)}
  </>),
  // tudung saji terangkat dari piring di atas meja
  meja: (ink, hot) => (<>
    <Disc r={74} t={10} c="#f6ecd8" edge="#c9b48a" p={{ y: 30 }} />
    <Disc r={36} t={4} c={W} edge="#dfe6e3" p={{ y: 22 }} />
    <span className="fi-obj fi-cloche" style={{ transform: "translate3d(0,0,0)" }}><Disc r={34} t={30} c={hot} edge={ink} /><Disc r={7} t={8} c={BUTTER} p={{ y: -18 }} /></span>
  </>),
  // koin berputar lalu jatuh ke laci kasir
  kasir: (ink, hot) => (<>
    <Box w={150} h={36} d={90} c={hot} top={ink} side="#9a5524" p={{ y: 34 }} />
    <Disc r={30} t={8} c={BUTTER} edge={AMBER} cls="fi-coin" p={{ y: -30 }} style={{ transform: "rotateZ(90deg)" }} />
  </>),
  // buku menu terbuka
  menu: (ink, hot) => (<span className="fi-obj" style={{ transform: "rotateX(60deg)" }}>
    <Plane w={88} h={120} c={CREAM} p={{ x: 44 }} style={{ backgroundImage: "repeating-linear-gradient(180deg,transparent 0 16px,#e6dcc3 16px 17px)" }} />
    <Plane w={88} h={120} c={hot} cls="fi-cover" p={{ x: 0 }} style={{ transformOrigin: "0 50%", left: 44, border: `4px solid ${ink}` }} />
  </span>),
  // tiga peti jatuh bertumpuk
  persediaan: (ink, hot) => (<>
    <Box w={64} h={52} d={64} c={hot} top="#c9b7ef" side={ink} cls="fi-drop" p={{ x: -36, y: 36 }} />
    <Box w={64} h={52} d={64} c={BUTTER} top="#ffe9a8" side={AMBER} cls="fi-drop" p={{ x: 36, y: 36 }} style={{ animationDelay: "90ms" }} />
    <Box w={64} h={52} d={64} c={LEAF} top="#a6eb98" side={GREEN} cls="fi-drop" p={{ y: -18 }} style={{ animationDelay: "180ms" }} />
  </>),
  // tumpukan koin naik seperti grafik
  keuangan: () => (<>
    {[0, 1, 2].map((col) => Array.from({ length: col + 2 }).map((_, k) => (
      <Disc key={`${col}-${k}`} r={22} t={8} c={BUTTER} edge={AMBER} cls="fi-stack" p={{ x: (col - 1) * 58, y: 40 - k * 12 }} style={{ animationDelay: `${col * 80 + k * 50}ms` }} />
    )))}
  </>),
  // kartu member berbalik memperlihatkan hati
  loyalitas: (ink, hot) => (<span className="fi-obj fi-flip">
    <Plane w={150} h={94} c={`linear-gradient(135deg, ${PINK}, ${ROSE})`} style={{ borderRadius: 14, backfaceVisibility: "hidden" }}><span className="grid h-full place-items-center text-[2.4rem] text-white">♥</span></Plane>
    <Plane w={150} h={94} c={`linear-gradient(135deg, ${hot}, ${ink})`} style={{ borderRadius: 14, transform: "rotateY(180deg)", backfaceVisibility: "hidden" }} />
  </span>),
  // tiga kartu nama mengipas
  tim: (ink, hot) => (<>
    {[[-1, PINK], [0, hot], [1, LEAF]].map(([k, c]) => (
      <span key={k as number} className="fi-obj fi-fan" style={{ ["--k" as any]: k }}>
        <Plane w={70} h={96} c={W} style={{ borderRadius: 12, border: `3px solid ${ink}`, transformOrigin: "50% 100%" }}>
          <span className="mx-auto mt-3 block size-8 rounded-full" style={{ background: c as string }} />
          <span className="mx-auto mt-3 block h-1.5 w-10 rounded-full" style={{ background: soft(ink) }} />
        </Plane>
      </span>
    ))}
  </>),
  // lapisan halaman web terpisah ke depan (tampilan terurai)
  website: (ink, hot, soft) => (<>
    {[[W, 0], [soft, 1], [hot, 2]].map(([c, k]) => (
      <span key={k as number} className="fi-obj fi-layer" style={{ ["--k" as any]: k }}>
        <Plane w={150} h={100} c={c as string} style={{ borderRadius: 12, border: `3px solid ${ink}`, opacity: (k as number) === 2 ? 0.85 : 1 }} />
      </span>
    ))}
  </>),
  // roda gigi berputar
  pengaturan: (ink, hot) => (<span className="fi-obj fi-gear">
    <Disc r={44} t={14} c={hot} edge={ink} />
    {Array.from({ length: 8 }).map((_, i) => <Box key={i} w={18} h={14} d={18} c={hot} top={hot} side={ink} style={{ transform: `rotateY(${i * 45}deg) translateZ(48px)` }} />)}
    <Disc r={14} t={16} c={W} edge="#dfe6e3" />
  </span>),
  // lonceng berayun
  notifikasi: (ink, hot) => (<span className="fi-obj fi-swing">
    <Disc r={40} t={40} c={hot} edge={ink} p={{ y: 10 }} />
    <Disc r={24} t={30} c={hot} edge={ink} p={{ y: -22 }} />
    <Disc r={10} t={10} c={BUTTER} edge={AMBER} p={{ y: 38 }} />
  </span>),
};
const soft = (c: string) => `${c}55`;
