import { LuxLoader } from "../ui/LuxLoader";
import { FeatureIntro } from "./FeatureIntro";
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ThemeToggle } from "../ui/theme";
import { LangToggle } from "../ui/lang";
import { Bell, LogOut, CloudOff, Cloud, HardDrive, X, Pin, PinOff, Crown, Sparkles, Box, Square, TreePine, LayoutGrid, ChevronDown } from "lucide-react";
import { create } from "zustand";
import { useMood } from "../world/mood";
import { hasWebGL } from "../world/env";
import { SoundToggle } from "../site/Chrome";
import { useWs, useMe, act } from "../store/ws";
import { NAV, GROUP_LABEL, GROUP_ORDER, MOBILE_TABS, TONE, HOME_2D, type NavItem } from "./nav";
import { can, ROLE_LABEL, type Area } from "../domain/roles";
import { LogoMark, Wordmark } from "../ui/Logo";
import { cx } from "../lib/format";
import { NoticePanel, useMyNotices, useNoticeToasts } from "./notices";
import { Button, Skeleton } from "../ui/kit";
import { kitchenTickets, readyToServe } from "../domain/logic";
import { WelcomeIntro, useWelcomeTrigger } from "./Welcome";

/* Gerbang: memuat rumah makan & memastikan perangkat tahu siapa penggunanya */
export function AppGate() {
  const [sp] = useSearchParams();
  const status = useWs((s) => s.status);
  const boot = useWs((s) => s.boot);
  const loc = useLocation();
  const me = useMe();
  useEffect(() => { boot(sp.get("ws")); }, [sp.get("ws")]);
  if (status === "missing") return <Navigate to="/masuk" replace />;
  if (status === "error") return <Centered title="Server belum terjangkau" desc="Periksa koneksi internet, lalu muat ulang halaman ini." action={<Button onClick={() => location.reload()}>Muat ulang</Button>} />;
  if (status !== "ready") return <Loading />;
  if (!me && !loc.pathname.startsWith("/app/masuk")) return <Navigate to={`/masuk?ws=${useWs.getState().ws!.id}`} replace />;
  return <Outlet />;
}

export function Loading() {
  return <LuxLoader />;
}
export function Centered({ title, desc, action }: { title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div className="max-w-md">
        <LogoMark size={40} className="mx-auto mb-5" />
        <h1 className="text-[1.75rem] font-semibold">{title}</h1>
        {desc && <p className="mt-2 text-ink-2">{desc}</p>}
        {action && <div className="mt-5">{action}</div>}
      </div>
    </div>
  );
}

/** Bagian yang hanya boleh dibuka peran tertentu */
export function Guard({ area, children }: { area: Area; children: ReactNode }) {
  const me = useMe();
  if (!me) return null;
  if (!can(me.role, area))
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <h1 className="text-[1.75rem] font-semibold">{`Bagian ini bukan untuk peran ${ROLE_LABEL[me.role]}`}</h1>
        <p className="mt-2 text-ink-2">Ordelia hanya membuka bagian yang dibutuhkan peranmu, supaya layar tetap lapang. Minta pemilik kedai bila perlu akses.</p>
        <Link to="/app" className="btn-shine mt-5 inline-flex h-11 items-center rounded-full bg-forest px-5 font-semibold text-[#ffffff]">Kembali ke denah</Link>
      </div>
    );
  return <>{children}</>;
}

function SyncDot() {
  const mode = useWs((s) => s.mode);
  const offline = useWs((s) => s.offline);
  const queue = useWs((s) => s.queue.length);
  const [label, Icon, color] = mode === "local"
    ? ["Tersimpan di perangkat ini", HardDrive, "text-ink-3"]
    : offline ? ["Offline · disimpan sementara", CloudOff, "text-warn"]
    : queue ? ["Menyimpan…", Cloud, "text-ink-3"] : ["Tersinkron", Cloud, "text-ok"];
  return <span title={label} role="img" aria-label={label} className={cx("hidden size-9 place-items-center sm:grid", color)}><Icon size={16} /></span>;
}

/** Hitungan kecil di samping menu: berapa hal yang menunggu peran ini */
export function useBadges() {
  const ws = useWs((s) => s.ws)!;
  return useMemo(() => {
    const tickets = kitchenTickets(ws);
    return {
      pesanan: ws.orders.filter((o) => o.status === "pending").length,
      dapur: tickets.reduce((a, t) => a + t.items.filter((i) => i.status === "queued").length, 0),
      meja: readyToServe(ws).length + ws.tables.filter((t) => t.needsCleaning).length,
      kasir: ws.bills.filter((b) => b.status === "requested").length,
      persediaan: ws.ingredients.filter((i) => i.stock < i.safeMin).length,
    } as Partial<Record<Area, number>>;
  }, [ws]);
}

const SIDE_KEY = "od:side-pin";
/** open = menu samping disematkan (selalu lebar). Bila tidak, menu tampil sebagai deretan ikon
 *  dan melebar otomatis saat kursor berada di logo / menu, lalu menyempit lagi saat kursor pergi. */
export const useSide = create<{ open: boolean; set: (o: boolean) => void }>((set) => ({
  open: (() => { try { return localStorage.getItem(SIDE_KEY) === "1"; } catch { return false; } })(),
  set: (open) => { try { localStorage.setItem(SIDE_KEY, open ? "1" : "0"); } catch {} set({ open }); },
}));
const LAST_KEY = "od:last2d";
const VIEW_KEY = "od:view";
/** Mode tampilan: 3D = ruang 3D selalu di belakang, halaman fitur terbuka sebagai panel di atasnya; 2D = halaman kerja biasa. */
export const useView = create<{ view: "3d" | "2d"; set: (v: "3d" | "2d") => void }>((set) => ({
  // setiap kali masuk workspace selalu mulai dari 3D; pilihan 2D hanya berlaku selama sesi itu
  view: "3d",
  set: (view) => { try { localStorage.setItem(VIEW_KEY, view); } catch {} set({ view }); },
}));
const Room = lazy(() => import("./pages/Room"));

/** Halaman indeks /app: di mode 2D langsung ke halaman kerja terakhir. */
export function AppIndex() {
  const view = useView((s) => s.view);
  const me = useMe()!;
  const gl = useMemo(hasWebGL, []);
  if (view === "3d" && gl) return null; // ruang 3D digambar oleh Shell
  if (!gl) return <Suspense fallback={null}><Room /></Suspense>;
  let last = HOME_2D[me.role];
  try { last = localStorage.getItem(LAST_KEY) || last; } catch {}
  return <Navigate to={last} replace />;
}

/** Ikon bagian: ubin pastel berwarna khas tiap bagian; saat aktif berubah jadi gradasi penuh. */
export function IconTile({ area, icon: I, active, size = 34 }: { area: Area; icon: NavItem["icon"]; active?: boolean; size?: number }) {
  const [soft, ink, solid] = TONE[area] || TONE.ruang;
  return (
    <span className={cx("icon-tile grid shrink-0 place-items-center transition-all duration-300", active && "is-on")}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.36), background: active ? `linear-gradient(135deg, ${solid}, ${ink})` : soft, color: active ? "#fff" : ink, boxShadow: active ? `0 6px 14px -6px ${solid}` : undefined, ["--tile-soft" as any]: soft, ["--tile-ink" as any]: ink }}>
      <I size={Math.round(size * 0.52)} strokeWidth={2} />
    </span>
  );
}

const RAIL_W = 68, RAIL_WIDE = 256;

/** Sapaan sesuai jam: membuat ruang kerja terasa seperti kedai yang baru dibuka. */
function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam";
}
const firstName = (n: string) => n.replace(/^(bu|pak|mas|mbak)\s+/i, "").split(/\s+/)[0];

export function Shell() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const nav = useNavigate();
  const loc = useLocation();
  const [bell, setBell] = useState(false);
  const [more, setMore] = useState(false);
  const side = useSide();
  const viewer = { role: me.role, reader: me.id };
  const { unread } = useMyNotices(viewer);
  useNoticeToasts(viewer);
  useWelcomeTrigger();
  const badges = useBadges();
  const items = NAV.filter((n) => can(me.role, n.area));
  const tabs = MOBILE_TABS[me.role].map((a) => items.find((i) => i.area === a)!).filter(Boolean);
  const current = items.slice().sort((a, b) => b.to.length - a.to.length).find((i) => loc.pathname === i.to || loc.pathname.startsWith(i.to + "/"));
  const gl = useMemo(hasWebGL, []);
  const view = useView((s) => s.view);
  const setView = useView((s) => s.set);
  const view3d = gl && view === "3d";
  const panel = view3d && loc.pathname !== "/app";
  const immersive = view3d;
  const home2d = HOME_2D[me.role];
  const logout = useWs((s) => s.logout);
  const signOut = async () => { const id = useWs.getState().ws?.id; await logout(); nav(`/masuk${id ? `?ws=${id}` : ""}`, { replace: true }); };

  // ingat halaman fitur terakhir supaya tombol 2D kembali ke sana
  useEffect(() => { if (loc.pathname !== "/app") try { localStorage.setItem(LAST_KEY, loc.pathname); } catch {} }, [loc.pathname]);
  const go2d = () => { setView("2d"); if (loc.pathname === "/app") { let last = home2d; try { last = localStorage.getItem(LAST_KEY) || home2d; } catch {} const fokus = new URLSearchParams(loc.search).get("fokus"); const f = fokus && items.find((i) => i.area === fokus); nav(f && f.to !== "/app" ? f.to : last); } };
  // kembali ke 3D: halaman yang sedang dibuka tetap terbuka sebagai panel di atas ruang 3D (kamera tidak melompat)
  const go3d = () => { setView("3d"); };
  // masuk workspace (Shell dipasang) → tampilan pertama selalu 3D
  useEffect(() => { if (gl) setView("3d"); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** "Denah kedai" selalu membuka tampilan 3D; bagian lain terbuka sebagai panel bila sedang 3D. */
  const pick = (i: NavItem) => (e: React.MouseEvent) => {
    if (i.area !== "ruang" || e.metaKey || e.ctrlKey) return;
    if (gl) setView("3d");
  };
  const closePanel = () => nav("/app");

  // Pengingat berbasis waktu (masak terlambat, makanan menunggu diantar, reservasi, voucher kedaluwarsa) — dicek tiap 30 detik
  useEffect(() => {
    const t = setInterval(() => {
      const s = useWs.getState().ws;
      if (!s) return;
      const now = Date.now();
      const due = s.orders.some((o) => o.status === "confirmed" && o.items.some((it) => {
        const m = s.menu.find((x) => x.id === it.menuId);
        return (it.status === "cooking" && !it.lateFlag && it.at.cooking && m && now - it.at.cooking > (m.prepMin + s.settings.lateAfterMin) * 60000) ||
          (it.status === "ready" && !it.waitFlag && it.at.ready && now - it.at.ready > 4 * 60000);
      }));
      const bk = (s.bookings || []).some((b) => b.status === "booked" && ((!(b.reminded || []).includes("soon") && now >= b.at - 3600e3 && now < b.at) || (!(b.reminded || []).includes("late") && now >= b.at + 15 * 60000) || now > b.at + 30 * 60000));
      const vc = (s.loyalty?.vouchers || []).some((v) => v.status === "ready" && (v.expiresAt <= now || (!v.warned && v.expiresAt - now < 3 * 864e5)));
      if (due || bk || vc) act({ type: "tick" } as any, { silent: true });
    }, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { setMore(false); setBell(false); }, [loc.pathname]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "\\" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); side.set(!side.open); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [side]);

  const sideOpen = side.open;
  // melebar saat kursor di logo (langsung) atau di deretan ikon (setelah jeda singkat), menyempit saat kursor pergi
  const [hover, setHover] = useState(false);
  const hoverT = useRef<number>(0);
  const hoverIn = (delay: number) => { clearTimeout(hoverT.current); if (delay) hoverT.current = window.setTimeout(() => setHover(true), delay); else setHover(true); };
  const hoverOut = () => { clearTimeout(hoverT.current); hoverT.current = window.setTimeout(() => setHover(false), 220); };
  useEffect(() => () => clearTimeout(hoverT.current), []);
  useEffect(() => { setHover(false); }, [loc.pathname]);
  const wide = sideOpen || hover;
  const now = new Date();
  return (
    <div className="min-h-dvh bg-paper" style={{ ["--rail" as any]: `${(sideOpen ? RAIL_WIDE : RAIL_W) + 24}px`, ["--rail-live" as any]: `${(wide ? RAIL_WIDE : RAIL_W) + 24}px` }}>
      <a href="#isi" className="skip-link">Lompat ke isi halaman</a>
      {/* Menu samping desktop: papan espresso yang melayang, melebar saat kursor di atasnya atau disematkan */}
      <aside aria-label="Menu samping" onMouseEnter={() => hoverIn(360)} onMouseLeave={hoverOut} onFocus={() => hoverIn(0)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) hoverOut(); }}
        className={cx("side-rail fixed top-3 bottom-3 left-3 z-40 hidden flex-col overflow-hidden rounded-[26px] bg-[linear-gradient(180deg,#ffffff_0%,#f3f8e9_100%)] text-ink ring-1 ring-line transition-[width,box-shadow] duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)] lg:flex dark:bg-[linear-gradient(180deg,#1b2217_0%,#161c13_100%)]",
          wide && !sideOpen ? "shadow-[30px_0_70px_-30px_rgba(40,70,30,.45)]" : "shadow-[0_18px_40px_-26px_rgba(40,70,30,.4)]")} style={{ width: wide ? RAIL_WIDE : RAIL_W }} data-wide={wide || undefined}>
        <div className="side-head flex h-[70px] shrink-0 items-center justify-between pr-2.5 pl-[14px]" onMouseEnter={() => hoverIn(0)}>
          <Link to="/app" aria-label="Ordelia, ke denah kedai" className="flex shrink-0 items-center gap-2.5"><LogoMark size={40} />
            <span aria-hidden className={cx("transition-[opacity,transform] duration-300", wide ? "opacity-100" : "-translate-x-2 opacity-0")}><Wordmark className="text-[1.5rem]" /></span></Link>
          <button type="button" onClick={() => side.set(!sideOpen)} tabIndex={wide ? 0 : -1} title={sideOpen ? "Lepas sematan: menu menyempit saat kursor pergi (Ctrl+\\)" : "Sematkan menu agar selalu terbuka (Ctrl+\\)"} aria-label={sideOpen ? "Lepas sematan menu samping" : "Sematkan menu samping"} aria-pressed={sideOpen}
            className={cx("grid size-9 shrink-0 place-items-center rounded-full text-ink-3 transition-[opacity,background-color,color] duration-300 hover:bg-forest-soft hover:text-forest", wide ? "opacity-100" : "pointer-events-none opacity-0")}>{sideOpen ? <PinOff size={16} /> : <Pin size={16} />}</button>
        </div>
        <div className={cx("grid transition-[grid-template-rows,opacity] duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)]", wide ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} aria-hidden={!wide}>
          <div className="min-h-0 overflow-hidden">
            <div className="mx-3 mt-0.5 mb-2 w-[232px] rounded-[18px] bg-[linear-gradient(120deg,#e7f5d2_0%,#fde3e1_60%,#fff1c9_100%)] p-3.5 ring-1 ring-[#e3ecd0] dark:bg-[linear-gradient(120deg,#22301c_0%,#33222a_60%,#332c18_100%)] dark:ring-white/8">
              <p className="truncate font-display text-[1.1rem] leading-snug" title={ws.settings.name}>{ws.settings.name}</p>
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.75rem] text-ink-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 font-bold text-[#b0721a] shadow-sm dark:bg-black/30 dark:text-[#f2c15b]"><Crown size={11} />{ROLE_LABEL[me.role]}</span>
                {ws.floors.length} lantai · {ws.tables.length} meja
              </p>
              {ws.demo && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-forest px-2.5 py-0.5 text-[0.6875rem] font-bold text-white"><Sparkles size={11} />Mode coba · data contoh</p>}
            </div>
          </div>
        </div>
        <nav aria-label="Menu utama" className="side-nav min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 pt-1 pb-3 scroll-thin">
          {GROUP_ORDER.map((g, gi) => {
            const list = items.filter((i) => i.group === g && i.area !== "notifikasi");
            if (!list.length) return null;
            return (
              <div key={g} className="mb-1">
                {gi > 0 && <div className="side-sep relative h-7">
                  <span aria-hidden className={cx("absolute top-1/2 left-[22px] size-1 rounded-full bg-line-2 transition-opacity duration-300", wide ? "opacity-0" : "opacity-100")} />
                  {GROUP_LABEL[g] && <p className={cx("absolute bottom-1 left-3.5 text-[0.68rem] font-extrabold tracking-[0.16em] whitespace-nowrap text-ink-3 uppercase transition-opacity duration-300", wide ? "opacity-100" : "opacity-0")}>{GROUP_LABEL[g]}</p>}
                </div>}
                <div className="grid gap-0.5">{list.map((i) => <SideLink key={i.to} item={i} badge={badges[i.area]} onClick={pick(i)} wide={wide} focused={immersive && new URLSearchParams(loc.search).get("fokus") === i.area} />)}</div>
              </div>
            );
          })}
        </nav>
        <div className="side-foot border-t border-line px-2.5 py-2.5">
          <div className={cx("flex items-center gap-3 overflow-hidden rounded-full py-0.5 pl-[3px] transition-[width] duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)]", wide ? "w-[236px]" : "w-[46px]")}>
            <span title={wide ? undefined : `${me.name} · ${ROLE_LABEL[me.role]}`}><Avatar name={me.name} size={40} /></span>
            <div className={cx("min-w-0 flex-1 transition-opacity duration-300", wide ? "opacity-100" : "opacity-0")}>
              <p className="truncate text-[0.875rem] font-semibold">{me.name}</p>
              <p className="text-[0.75rem] text-ink-3">{ROLE_LABEL[me.role]}</p>
            </div>
            <button type="button" onClick={signOut} tabIndex={wide ? 0 : -1} aria-hidden={!wide} title="Keluar" aria-label="Keluar dari akun" className={cx("grid size-9 shrink-0 place-items-center rounded-full text-ink-3 transition-opacity duration-300 hover:bg-[#fde3e1] hover:text-[#e0566e]", wide ? "opacity-100" : "pointer-events-none opacity-0")}><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      <div className="transition-[padding] duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)] lg:pl-[var(--rail)]">
        {/* Bilah atas: sapaan di kiri, kendali tampilan di kanan */}
        <header className={cx("z-30 pt-safe", immersive ? "absolute inset-x-0 top-0 lg:pointer-events-none lg:left-[var(--rail)] lg:z-40" : "sticky top-0 bg-paper/80 backdrop-blur-xl")}>
          <div className={cx("relative flex h-16 items-center gap-2 px-3 md:px-5", immersive && "lg:pt-2")}>
            <Link to="/app" className="shrink-0 lg:hidden" aria-label="Ke denah kedai"><LogoMark size={34} /></Link>
            <div className="min-w-0 flex-1">
              {!immersive && <>
                {/* judul fitur sudah ada di spanduk halaman; bilah atas cukup sapaan & nama kedai */}
                <p className="hidden truncate font-display text-[1.05rem] leading-tight min-[420px]:block">{greeting(now)}, {firstName(me.name)}</p>
                <p className="hidden truncate text-[0.75rem] font-semibold text-[#137a4b] sm:block">{ws.settings.name}{current && current.area !== "ruang" ? ` · ${current.label}` : ""}</p>
              </>}
              {/* di ruang 3D, sapaan tampil di kartu judul milik halaman Denah (tidak dobel/bertumpuk) */}
            </div>
            {/* HP kecil (<380px): bilah dirapatkan supaya tidak mendorong halaman melebar ke kanan */}
            <div className={cx("pointer-events-auto flex shrink-0 items-center gap-1 rounded-full p-1 max-[379px]:gap-0 max-[379px]:[&_.size-9]:size-8", immersive ? "bg-card/92 shadow-[0_12px_30px_-18px_rgba(40,60,30,.6)] ring-1 ring-line backdrop-blur-xl" : "bg-card ring-1 ring-line")}>
              <ViewSwitch is3d={immersive} on3d={go3d} on2d={go2d} />
              <span className="mx-1 hidden h-5 w-px bg-line-2 sm:block" />
              <MoodButtons />
              <SoundToggle className="hidden size-9 sm:grid" />
              <div className="relative">
                <button data-bell type="button" onClick={() => setBell((b) => !b)} aria-label={`Kabar${unread ? `, ${unread} belum dibaca` : ""}`} aria-expanded={bell}
                  className="relative grid size-9 place-items-center rounded-full text-ink-2 transition-colors hover:bg-paper-2 hover:text-ink">
                  <Bell size={18} />
                  {!!unread && <span className="absolute -top-0.5 -right-0.5 h-[18px] min-w-[18px] rounded-full bg-chili px-1 text-center text-[11px] leading-[18px] font-bold text-white num">{unread > 99 ? "99+" : unread}</span>}
                </button>
                <NoticePanel open={bell} onClose={() => setBell(false)} viewer={viewer} />
              </div>
              <button type="button" onClick={() => setMore(true)} className="lg:hidden" aria-label={`${me.name}, menu akun`}><Avatar name={me.name} size={32} /></button>
            </div>
          </div>
        </header>

        {view3d ? (
          <>
            <div className="anim-fade"><Suspense fallback={<div className="h-dvh" />}><Room panel={panel} /></Suspense></div>
            {panel && <FeaturePanel item={current} onClose={closePanel}><Outlet /></FeaturePanel>}
            {!panel && <Outlet />}
          </>
        ) : (
          <main id="isi" tabIndex={-1} className="page-in mx-auto w-full max-w-[1240px] px-4 pt-4 pb-32 md:px-6 md:pt-6 lg:pb-12">
            <Outlet />
          </main>
        )}
      </div>

      <WelcomeIntro is3d={view3d && !panel} />
      <FeatureIntro item={current} path={loc.pathname} />

      {/* Tab bawah HP/tablet: pil putih yang melayang; tab aktif selebar labelnya */}
      <nav aria-label="Menu cepat" className="fixed inset-x-3 bottom-3 z-40 mb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-1 rounded-full bg-card/95 p-1.5 shadow-[0_18px_40px_-16px_rgba(40,70,30,.45)] ring-1 ring-line backdrop-blur-xl">
          {tabs.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.to === "/app"} onClick={pick(i)} aria-label={i.label}
              className={({ isActive }) => cx("relative flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-full text-[0.78rem] font-semibold transition-[background-color,color] duration-300", isActive ? "shrink-0 px-3.5 text-white" : "flex-1 text-ink-3")}>
              {({ isActive }) => (<>
                {isActive && <span aria-hidden className="absolute inset-0 -z-10 rounded-full" style={{ background: `linear-gradient(135deg, ${TONE[i.area][2]}, ${TONE[i.area][1]})` }} />}
                <i.icon size={19} strokeWidth={isActive ? 2.2 : 1.9} style={isActive ? undefined : { color: TONE[i.area][1] }} />
                {isActive && <span className="whitespace-nowrap">{i.short || i.label}</span>}
                {!!badges[i.area] && <span className="absolute top-0.5 right-[22%] min-w-[16px] rounded-full bg-chili px-1 text-[10px] leading-4 text-white ring-2 ring-card num">{badges[i.area]}</span>}
              </>)}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMore(true)} aria-label="Semua bagian" className="flex h-11 grow items-center justify-center rounded-full text-ink-3"><LayoutGrid size={19} /></button>
        </div>
      </nav>

      {more && (
        <div className="fixed inset-0 z-[96] lg:hidden" role="dialog" aria-modal="true" aria-label="Semua bagian">
          <div className="absolute inset-0 bg-[#1f2a1c]/45 anim-fade" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-[28px] bg-paper pb-safe anim-sheet">
            <div className="sticky top-0 z-10 bg-paper px-5 pt-2.5 pb-3">
              <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line-2" />
              <div className="flex items-center justify-between">
                <div className="flex min-w-0 items-center gap-3"><Avatar name={me.name} /><div className="min-w-0"><p className="truncate text-[0.95rem] font-semibold">{me.name}</p><p className="truncate text-[0.75rem] text-ink-3">{ROLE_LABEL[me.role]} · {ws.settings.name}</p></div></div>
                <div className="flex items-center gap-1"><LangToggle /><button type="button" onClick={() => setMore(false)} aria-label="Tutup" className="grid size-10 place-items-center rounded-full hover:bg-paper-2"><X size={20} /></button></div>
              </div>
            </div>
            {GROUP_ORDER.map((g) => {
              const list = items.filter((i) => i.group === g);
              if (!list.length) return null;
              return (
                <section key={g} className="px-4 pb-3">
                  {GROUP_LABEL[g] && <p className="px-1 pb-1.5 font-display text-[0.85rem] text-ink-3 italic">{GROUP_LABEL[g]}</p>}
                  <ul className="grid grid-cols-2 gap-2">
                    {list.map((i) => (
                      <li key={i.to}>
                        <Link to={i.to} onClick={pick(i)} className="relative flex h-full flex-col gap-2 rounded-[18px] bg-card p-3 ring-1 ring-line">
                          <IconTile area={i.area} icon={i.icon} size={36} />
                          <span className="text-[0.9rem] leading-tight font-semibold">{i.label}</span>
                          {!!badges[i.area] && <span className="absolute top-3 right-3 rounded-full bg-chili px-2 text-[11px] leading-5 font-bold text-white num">{badges[i.area]}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            <div className="px-4 pb-4"><button type="button" onClick={signOut} className="flex w-full items-center justify-center gap-2 rounded-full bg-bad-soft py-3 text-[0.9375rem] font-semibold text-bad"><LogOut size={17} />Keluar</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Panel halaman fitur di atas ruang 3D: lembaran yang naik dari bawah seperti nampan, ruang tetap hidup di atasnya.
 *  Esc / tombol kembali untuk menutup. */
function FeaturePanel({ item, onClose, children }: { item?: NavItem; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("[role=dialog][aria-modal=true]")) onClose(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <section aria-label={item?.label || "Panel"} className="fixed inset-x-0 top-[64px] bottom-[76px] z-[35] flex flex-col overflow-hidden rounded-t-[26px] bg-paper shadow-[0_-24px_70px_-30px_rgba(40,70,30,.6)] ring-1 ring-line anim-tray lg:top-3 lg:right-3 lg:bottom-3 lg:left-[var(--rail-live)] lg:rounded-[26px] lg:transition-[left] lg:duration-[420ms] lg:ease-[cubic-bezier(.22,1,.36,1)]">
      <div className="flex shrink-0 items-center gap-3 px-4 pt-3 pb-2.5 md:px-6 lg:min-h-[64px] lg:pr-[var(--tools-w,430px)]">
        {item && <IconTile area={item.area} icon={item.icon} active size={34} />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[0.72rem] text-ink-3"><button type="button" onClick={onClose} className="hover:text-forest hover:underline">Denah kedai</button><span className="mx-1.5">/</span>{item?.short || item?.label}</p>
          <p className="truncate font-display text-[1.25rem] leading-tight">{item?.label}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Tutup panel, kembali ke denah 3D" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper-2 px-3.5 text-[0.8125rem] font-bold text-ink-2 transition-colors hover:bg-forest hover:text-white"><ChevronDown size={16} /><span className="hidden sm:inline">Kembali ke denah</span></button>
      </div>
      <span aria-hidden className="mx-4 h-px shrink-0 bg-line md:mx-6" />
      <main id="isi" tabIndex={-1} className="panel-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-thin">
        <div className="mx-auto w-full max-w-[1180px] px-4 pt-5 pb-10 md:px-6">{children}</div>
      </main>
    </section>
  );
}

/** Saklar 3D / 2D: 3D = denah kedai, 2D = halaman kerja biasa. */
function ViewSwitch({ is3d, on3d, on2d }: { is3d: boolean; on3d: () => void; on2d: () => void }) {
  const gl = useMemo(hasWebGL, []);
  return (
    <div role="radiogroup" aria-label="Tampilan" className="relative inline-flex rounded-full bg-paper-2 p-0.5">
      <span aria-hidden className={cx("absolute inset-y-0.5 w-[calc(50%-2px)] rounded-full bg-forest transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)]", is3d ? "translate-x-0.5" : "translate-x-[calc(100%+2px)]")} />
      <button type="button" role="radio" aria-checked={is3d} disabled={!gl} onClick={on3d} className={cx("relative z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-semibold transition-colors disabled:opacity-40 max-[379px]:px-2.5", is3d ? "text-white" : "text-ink-2")}><Box size={15} className="max-[379px]:hidden" />3D</button>
      <button type="button" role="radio" aria-checked={!is3d} onClick={on2d} className={cx("relative z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-semibold transition-colors max-[379px]:px-2.5", !is3d ? "text-white" : "text-ink-2")}><Square size={14} className="max-[379px]:hidden" />2D</button>
    </div>
  );
}

function MoodButtons() {
  const { xmas, set } = useMood();
  return (
    <>
      <span className="hidden sm:contents"><LangToggle /></span>
      <ThemeToggle />
      <button type="button" onClick={() => set({ xmas: !xmas })} aria-pressed={xmas} title={xmas ? "Dekorasi Natal: nyala" : "Dekorasi Natal: mati"} aria-label={xmas ? "Matikan dekorasi Natal" : "Nyalakan dekorasi Natal"} className={cx("grid size-9 place-items-center rounded-full transition-colors", xmas ? "bg-[linear-gradient(135deg,#e0566e,#12804f)] text-white" : "text-ink-2 hover:bg-paper-2")}><TreePine size={17} /></button>
    </>
  );
}

function SideLink({ item, badge, onClick, focused, wide }: { item: NavItem; badge?: number; onClick?: (e: React.MouseEvent) => void; focused?: boolean; wide: boolean }) {
  const [soft, ink, solid] = TONE[item.area];
  return (
    <NavLink to={item.to} end={item.to === "/app"} onClick={onClick} title={wide ? undefined : item.label} aria-label={wide ? undefined : `${item.label}${badge ? `, ${badge} baru` : ""}`}
      className={({ isActive }) => cx("side-link group relative flex h-11 items-center gap-3 rounded-full pr-2 pl-[5px] text-[0.9rem] whitespace-nowrap transition-[width,background-color,color] duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)]", wide ? "w-[236px]" : "w-[46px]",
        isActive || focused ? "side-on font-bold text-ink" : "font-semibold text-ink-2 hover:bg-white/80 hover:text-ink dark:hover:bg-white/5")}
      style={({ isActive }) => (isActive || focused) && wide ? { background: soft, ["--link-solid" as any]: solid } : undefined}>
      {({ isActive }) => {
        const on = isActive || focused;
        return (<>
          <span className={cx("icon-tile relative grid size-9 shrink-0 place-items-center rounded-[13px] transition-[background,color,box-shadow] duration-300", on && "is-on")} style={{ background: on ? `linear-gradient(135deg, ${solid}, ${ink})` : soft, color: on ? "#fff" : ink, boxShadow: on ? `0 6px 14px -6px ${solid}` : undefined, ["--tile-soft" as any]: soft, ["--tile-ink" as any]: ink }}>
            <item.icon size={18} strokeWidth={2} />
            {!!badge && !wide && <span className="absolute -top-1 -right-1 min-w-[17px] rounded-full bg-chili px-1 text-center text-[10px] leading-[17px] font-bold text-white ring-2 ring-card num">{badge > 99 ? "99+" : badge}</span>}
          </span>
          {/* label & angka dipangkas di wadahnya sendiri, supaya titik notifikasi di pojok ikon tidak ikut terpotong */}
          <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <span className={cx("min-w-0 flex-1 truncate transition-[opacity,transform] duration-300", wide ? "translate-x-0 opacity-100" : "-translate-x-1 opacity-0")}>{item.label}</span>
            {!!badge && <span className={cx("min-w-[22px] shrink-0 rounded-full bg-chili px-1.5 text-center text-[11px] leading-5 font-bold text-white transition-opacity duration-300 num", wide ? "opacity-100" : "opacity-0")}>{badge}</span>}
          </span>
        </>);
      }}
    </NavLink>
  );
}

export function Avatar({ name, size = 36, ring = "var(--color-card)" }: { name: string; size?: number; ring?: string }) {
  const init = name.replace(/^(bu|pak|mas|mbak)\s+/i, "").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 5;
  const bg = ["linear-gradient(135deg,#5fcf4e,#12804f)", "linear-gradient(135deg,#f2b84b,#e08a1e)", "linear-gradient(135deg,#6fb7e6,#3f7fc8)", "linear-gradient(135deg,#f49aa8,#e0566e)", "linear-gradient(135deg,#b49be6,#7f5fd0)"][hue];
  return <span className="grid shrink-0 place-items-center rounded-full font-semibold text-white" style={{ width: size, height: size, background: bg, fontSize: size * 0.36, boxShadow: `0 0 0 2px ${ring}` }} aria-hidden>{init}</span>;
}

export function PageSkeleton() {
  return <div className="grid gap-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-40" /><Skeleton className="h-64" /></div>;
}
