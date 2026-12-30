import { createPortal } from "react-dom";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, Footprints, ArrowUpDown, X, ArrowLeft, ArrowRight, Camera, User, Lock, ShoppingBasket, Info, Briefcase, Leaf, Sprout, Bike } from "lucide-react";
import { useMood } from "../../world/mood";
import { useWs, useMe } from "../../store/ws";
import { can, canShop as canShopRole, ROLE_LABEL } from "../../domain/roles";
import type { Area } from "../../domain/roles";
import { NAV, TONE } from "../nav";
import { TableSheet } from "../parts/TableSheet";
import { useBadges, IconTile, useSide } from "../Shell";
import { Plan2D } from "../../world/Plan2D";
import { useCart } from "../parts/shop";
import { toast } from "../../store/toast";
import { cx } from "../../lib/format";
import { play } from "../../lib/sfx";
import type { Scene, Near, WalkMode, Trip } from "../../world/World";
import { planFor, type PlacedTable, type Spot } from "../../world/layout";
import type { MarketFocus } from "../../world/MarketInside";
import type { Table } from "../../domain/types";
import { hasWebGL, isMobile } from "../../world/env";
import { Joystick } from "../../world/Joystick";
import { MarketHud } from "../../world/MarketHud";
import { useMedia } from "../useNow";
import { useIntro } from "../intro";

const World = lazy(() => import("../../world/World").then((m) => ({ default: m.World })));

/** Keterangan benda yang bukan halaman fitur. */
const EXTRA: Record<string, { eyebrow: string; text: string }> = {
  toilet: { eyebrow: "Fasilitas tamu", text: "Toilet berpintu dengan sekat privasi, bilik WC tertutup, dan wastafel terrazzo bercermin bulat." },
  wastafel: { eyebrow: "Fasilitas tamu", text: "Wastafel terrazzo dengan sabun daun sereh untuk cuci tangan sebelum dan sesudah makan." },
  lift: { eyebrow: "Antar lantai", text: "Lift kaca berbingkai kayu menghubungkan semua lantai. Pilih lantai tujuan di bawah." },
  kantor: { eyebrow: "Ruang keuangan", text: "Brankas & buku kas, layar ringkasan, komputer website, papan tim, dan lemari pengaturan. Pilih bendanya:" },
  lounge: { eyebrow: "Fasilitas tamu", text: "Ruang keluarga di lantai 2: sofa empuk, kursi sage, dan sudut baca untuk rombongan keluarga yang ingin lebih tenang." },
  akuarium: { eyebrow: "Kebun kedai", text: "Rak kebun mini berisi daun mint, kemangi, serai, dan daun teh yang dipetik segar oleh dapur. Tamu sering berfoto di sini." },
  exit: { eyebrow: "Pintu depan", text: "Keluar ke jalan. Dari sini kamu bisa naik skuter ke Greenhouse Grand Market untuk belanja bahan." },
};
const GROUP_EYEBROW: Record<string, string> = { layan: "Layanan", usaha: "Usaha", tamu: "Tamu & promosi", lain: "Pengelolaan", ruang: "Ringkasan" };
const greet = (d = new Date()) => { const h = d.getHours(); return h < 11 ? "Selamat pagi" : h < 15 ? "Selamat siang" : h < 18 ? "Selamat sore" : "Selamat malam"; };

/** Ruang 3D. `panel`: halaman fitur sedang terbuka di atasnya (kendali disembunyikan, mode jalan dijeda). */
export default function Room({ panel = false }: { panel?: boolean }) {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const badges = useBadges();
  const introOn = useIntro((s) => s.on);
  const introKey = useIntro((s) => s.key);
  const mobile = useMemo(isMobile, []);
  const gl = useMemo(hasWebGL, []);
  // sebagian peramban HP (atau mode "situs desktop") melaporkan pointer: fine, jadi cek juga kemampuan sentuh
  const coarseMq = useMedia("(any-pointer: coarse)");
  const coarse = coarseMq || (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) || (typeof window !== "undefined" && "ontouchstart" in window);
  const { night } = useMood();
  const floors = useMemo(() => ws.floors.slice().sort((a, b) => a.level - b.level), [ws.floors]);
  const [floorId, setFloorId] = useState(floors[0].id);
  const [walk, setWalk] = useState<WalkMode>("off");
  const [scene, setScene] = useState<Scene>("inside");
  const [trip, setTrip] = useState<Trip | null>(null);
  const [flash, setFlash] = useState(false);
  const [lift, setLift] = useState(false);
  const [table, setTable] = useState<Table | null>(null);
  const [near, setNear] = useState<Near>(null);
  // kartu info benda saat mode jalan (lift, wastafel, fitur terkunci, …): tampil tanpa keluar dari mode jalan
  const [info, setInfo] = useState<Spot | null>(null);
  const [mFocus, setMFocus] = useState<MarketFocus>(null);
  const joy = useRef({ x: 0, y: 0 });
  const cart = useCart((s) => s.lines);
  const addCart = useCart((s) => s.add);
  const floor = ws.floors.find((f) => f.id === floorId) || floors[0];
  const canShop = canShopRole(me.role);
  const plan = useMemo(() => planFor(floor, ws.tables.filter((t) => t.floorId === floor.id)), [floor, ws.tables]);
  const ground = useMemo(() => planFor(floors[0], ws.tables.filter((t) => t.floorId === floors[0].id)), [floors, ws.tables]);

  // ?fokus=<area|id benda>: kamera terbang ke benda fitur
  const loc = useLocation();
  const sideOpen = useSide((s) => s.open);
  // halaman fitur terbuka sebagai panel: kamera menghadap benda fiturnya di belakang panel (kecuali sedang berjalan)
  const routeArea = panel ? NAV.find((n) => n.to !== "/app" && (loc.pathname === n.to || loc.pathname.startsWith(n.to + "/")))?.area : undefined;
  // bagian kantor (keuangan, ringkasan, tim, website, pengaturan) menghadap meja kantor di 3D
  const OFFICE = ["keuangan", "ringkasan", "tim", "website", "pengaturan"];
  const fokus = params.get("fokus") || (panel && walk === "off" && routeArea ? (OFFICE.includes(routeArea) ? "kantor" : routeArea) : null);
  const focus: Spot | null = useMemo(() => {
    if (!fokus || scene !== "inside") return null;
    return plan.spots.find((s) => s.id === fokus) || plan.spots.find((s) => s.area === fokus) || null;
  }, [fokus, plan, scene]);
  useEffect(() => {
    if (!fokus || focus) return;
    // fitur hanya ada di lantai dasar → pindah lantai
    if (ground.spots.some((s) => s.id === fokus || s.area === fokus) && floor.id !== floors[0].id) { setFloorId(floors[0].id); return; }
    // benda yang hanya ada di lantai atas (mis. ruang keluarga) → pindah ke lantai pertama yang memilikinya
    const up = floors.find((f) => f.id !== floor.id && f.level > 1 && planFor(f, ws.tables.filter((t) => t.floorId === f.id)).spots.some((s) => s.id === fokus));
    if (up) { setFloorId(up.id); return; }
    if ((fokus === "notifikasi" || fokus === "ruang") && params.has("fokus")) clearFocus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fokus, focus]);
  useEffect(() => { if (focus && !panel) { setWalk("off"); play("whoosh"); } }, [focus?.id]);
  useEffect(() => { setInfo(null); }, [walk, floorId]);
  const setFocus = (id: string) => { params.set("fokus", id); setParams(params); };
  const clearFocus = useCallback(() => { params.delete("fokus"); setParams(params); }, [params, setParams]);

  useEffect(() => { if (!ws.floors.some((f) => f.id === floorId)) setFloorId(floors[0].id); }, [ws.floors]);
  // dari halaman Belanja: ?ke=supermarket langsung berangkat
  useEffect(() => {
    if (params.get("ke") !== "supermarket" || !gl) return;
    const id = window.setTimeout(() => { params.delete("ke"); setParams(params, { replace: true }); go("market"); }, 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get("ke")]);

  /* transisi tirai daun → naik skuter → tirai daun → tiba */
  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const go = (to: "market" | "inside") => {
    setLift(false); setWalk("off"); setNear(null); clearFocusSilently();
    play("whoosh"); setFlash(true);
    later(() => { setScene("trip"); setTrip({ to, key: Date.now() }); openWhenReady(); }, 620);
  };
  const arrive = (to: "market" | "inside") => {
    setFlash(true);
    later(() => { setTrip(null); setScene(to); setMFocus(null); openWhenReady(() => play("open")); }, 620);
  };
  /** Tirai baru dibuka setelah adegan berikutnya selesai disiapkan (shader terkompilasi), paling lama 2,5 detik. */
  const openWhenReady = (after?: () => void) => {
    let done = false;
    const open = () => { if (done) return; done = true; window.removeEventListener("od:scene-ready", open); setFlash(false); after?.(); };
    window.addEventListener("od:scene-ready", open);
    later(open, 2500);
  };
  const clearFocusSilently = () => { if (params.has("fokus")) { params.delete("fokus"); setParams(params, { replace: true }); } };

  const openSpot = (s: Spot) => {
    // meja kantor berlabel "Keuangan": langsung buka halaman Keuangan, tanpa pilihan lain
    const area = s.area === "kantor" ? "keuangan" : s.area;
    const item = NAV.find((n) => n.area === area && n.to !== "/app");
    const allowed = !!item && can(me.role, item.area);
    // saat mode jalan, buka panel langsung dan tetap berjalan setelah panel ditutup
    if (allowed && (s.area === "kantor" || walk !== "off")) { play("open"); nav(item!.to); return; }
    // benda tanpa halaman fitur (lift, wastafel, toilet, pintu) atau fitur yang terkunci untuk peran ini:
    // saat berjalan cukup tampilkan kartunya, kamera tidak dipindah ke mode fokus (mode jalan tetap aktif)
    if (walk !== "off") { play("tap"); setInfo(s); return; }
    setFocus(s.id);
  };
  const openTable = (pt: PlacedTable) => {
    if (can(me.role, "meja")) setTable(pt.table);
    else toast({ tone: "info", title: `Meja ${pt.table.code}`, body: "Pengelolaan meja dilakukan pelayan atau kasir." });
  };
  const useNear = () => { if (!near) return; near.kind === "spot" ? openSpot(near.spot) : openTable(near.table); };

  // papan ketik: V ganti kamera, E buka benda terdekat, Esc keluar fokus/mode jalan
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (panel || (e.target as HTMLElement)?.closest?.("input,textarea,select,[role=dialog]")) return;
      if (walk !== "off" && (e.key === "v" || e.key === "V")) { setWalk((w) => (w === "tps" ? "fps" : "tps")); play("tap"); }
      if (walk !== "off" && (e.key === "e" || e.key === "E")) useNear();
      if (e.key === "Escape") { if (info) setInfo(null); else if (focus) clearFocus(); else if (walk !== "off") setWalk("off"); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const busy = scene === "trip" || flash;
  const bg = night ? "radial-gradient(120% 90% at 50% 8%, #1d5a57 0%, #0f3433 55%, #071a1a 100%)" : "radial-gradient(120% 95% at 50% 10%, #fbfdf4 0%, #e2f3e2 55%, #b4dcc3 100%)";

  return (
    <div className="relative h-[calc(100dvh-64px)] overflow-hidden lg:h-dvh" style={{ background: scene === "inside" && walk === "off" ? bg : "#0c201d" }}>
      {gl ? (
        <Suspense fallback={<Loading night={night} />}>
          <World className="!absolute inset-0" ws={ws} viewer={me.role} floorId={floor.id} scene={scene} walk={walk} quality={mobile ? "low" : "high"}
            focus={focus} trip={trip} onTripDone={arrive}
            onSpot={openSpot} onTable={openTable} onNear={setNear} paused={panel} badges={{ ...badges, belanja: undefined }} walkInput={joy}
            cart={cart} marketFocus={mFocus} labels={!focus && !panel && !introOn} intro={introOn ? introKey : undefined}
            onPickProduct={(i) => { addCart(i.id); setMFocus({ kind: "product", id: i.id }); toast({ tone: "good", title: `${i.name} masuk keranjang`, body: `+1 ${i.pack.label}` }); }} liftOpen={lift || focus?.area === "lift"} />
        </Suspense>
      ) : (
        <div className="absolute inset-0 overflow-auto p-3 pt-20 pb-24 md:p-8 md:pt-24">
          <div className="mx-auto aspect-[3/2] max-w-5xl min-w-[560px] rounded-2xl bg-card p-2 shadow-sm ring-1 ring-line">
            <Plan2D ws={ws} floorId={floor.id} viewer={me.role} onSpot={(s) => { const n = NAV.find((x) => x.area === s.area); if (n && can(me.role, n.area)) nav(n.to); }} onTable={openTable} badges={badges} />
          </div>
        </div>
      )}

      {/* judul sudut pandang */}
      {scene === "inside" && !panel && (
        <div className={cx("pointer-events-none absolute top-3 z-40 hidden max-w-[min(440px,calc(100%-560px))] items-center gap-3 rounded-full bg-card/92 py-1.5 pr-5 pl-1.5 text-ink shadow-[0_14px_36px_-20px_rgba(30,70,30,.6)] ring-1 ring-line backdrop-blur-xl anim-rise md:flex", "left-4")}>
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white font-display text-[1.15rem]">{(ws.settings.name.trim()[0] || "O").toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate font-display text-[1.08rem] leading-tight">{greet()}, {me.name.replace(/^(bu|pak|mas|mbak)\s+/i, "").split(/\s+/)[0]}</span>
            <span className="block truncate text-[0.75rem] font-bold text-[#137a4b]">{ws.settings.name} · {ROLE_LABEL[me.role]} · Lt {floor.level} {floor.label || floor.name}</span>
          </span>
        </div>
      )}

      {/* lift (desktop) */}
      {scene === "inside" && !focus && !panel && walk === "off" && floors.length > 1 && (
        <div className="absolute top-24 right-4 z-10 hidden flex-col items-center gap-1 rounded-full bg-card/92 p-1.5 shadow-[0_14px_36px_-20px_rgba(30,70,30,.6)] ring-1 ring-line backdrop-blur-xl md:flex" aria-label="Pilih lantai">
          <ArrowUpDown size={14} className="my-1 text-[#137a4b]" />
          {floors.slice().reverse().map((f) => (
            <button key={f.id} type="button" onClick={() => { setFloorId(f.id); play("tap"); }} aria-current={f.id === floor.id ? "true" : undefined} title={f.label || f.name}
              className={cx("grid size-9 place-items-center rounded-full text-[0.8125rem] font-semibold transition-all num", f.id === floor.id ? "bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white shadow" : "text-ink-2 hover:bg-paper-2")}>{f.level}</button>
          ))}
        </div>
      )}

      {/* kartu fokus (ala kamera ke benda) */}
      {scene === "inside" && walk !== "off" && info && !panel && !focus && <FocusCard key={"jalan-" + info.id} spot={info} role={me.role} badges={badges} night={night} walking
        onBack={() => setInfo(null)} onOpen={(to) => { setInfo(null); nav(to); }}
        onPick={(area) => { const n = NAV.find((x) => x.area === area && x.to !== "/app"); setInfo(null); if (n) nav(n.to); }}
        onShop={canShop ? () => { setInfo(null); go("market"); } : undefined}
        floors={floors} floorId={floor.id} onFloor={(id) => { setFloorId(id); setInfo(null); play("tap"); }} />}
      {scene === "inside" && focus && !panel && <FocusCard key={focus.id} spot={focus} role={me.role} badges={badges} night={night}
        onBack={clearFocus} onOpen={(to) => nav(to)} onPick={setFocus} onShop={canShop ? () => go("market") : undefined}
        floors={floors} floorId={floor.id} onFloor={(id) => { setFloorId(id); clearFocus(); }} />}

      {/* mode jalan */}
      {scene === "inside" && walk !== "off" && !panel && (
        <>
          {coarse && !info && <div className="absolute bottom-24 left-4 z-10"><Joystick out={joy} /></div>}
          {!info && <p className="pointer-events-none absolute inset-x-0 bottom-[92px] z-10 mx-auto w-max max-w-[calc(100%-24px)] rounded-full bg-card/92 px-4 py-2 text-center text-[0.75rem] text-ink-2 ring-1 ring-line backdrop-blur max-sm:hidden">
            {coarse ? "Joystick: berjalan · Geser layar: menoleh · Ketuk benda: buka fitur" : <>WASD atau panah: berjalan · Seret mouse: menoleh · <b className="text-[#137a4b]">V</b> ganti kamera · <b className="text-[#137a4b]">E</b> / klik benda: buka fitur · Shift: lari</>}
          </p>}
          {near && !info && (
            <div className="absolute right-4 bottom-24 z-10 flex max-w-[280px] items-center gap-3 rounded-2xl bg-card px-3.5 py-3 text-ink shadow-[0_18px_44px_-20px_rgba(30,70,30,.6)] ring-1 ring-line anim-rise">
              <div className="min-w-0"><p className="truncate font-semibold">{near.kind === "spot" ? near.spot.label : `Meja ${near.table.table.code}`}</p><p className="truncate text-[0.75rem] text-ink-3">{near.kind === "spot" ? near.spot.desc : `${near.table.seats} kursi`}</p></div>
              <button type="button" onClick={useNear} className="h-10 shrink-0 rounded-full bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white px-4 font-bold btn-shine">Buka{!coarse && <kbd className="ml-1.5 rounded bg-white/25 px-1 text-[0.6875rem]">E</kbd>}</button>
            </div>
          )}
        </>
      )}

      {/* bilah alat bawah */}
      {scene === "inside" && !busy && !focus && !panel && (
        <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center px-3">
          <div role="toolbar" aria-label="Kendali kamera" className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-card/94 p-1.5 text-ink shadow-[0_18px_44px_-20px_rgba(30,70,30,.65)] ring-1 ring-line backdrop-blur-xl no-scrollbar">
            <Tool on={walk === "off" && !focus} onClick={() => { setWalk("off"); clearFocus(); }} icon={<Eye size={16} />} compact={walk !== "off"}><span className="max-[379px]:hidden">Lihat semua</span><span className="min-[380px]:hidden">Semua</span></Tool>
            <Tool on={walk !== "off"} onClick={() => { clearFocusSilently(); setWalk(walk === "off" ? "tps" : "off"); play("open"); }} icon={<Footprints size={16} />}><span className="max-[379px]:hidden">Mode jalan</span><span className="min-[380px]:hidden">Jalan</span></Tool>
            {walk !== "off" && <>
              <span className="mx-0.5 h-6 w-px bg-line-2" />
              <Tool on={walk === "tps"} onClick={() => setWalk("tps")} icon={<User size={16} />} compact>Orang ketiga</Tool>
              <Tool on={walk === "fps"} onClick={() => setWalk("fps")} icon={<Camera size={16} />} compact>Orang pertama</Tool>
            </>}
            {floors.length > 1 && <Tool on={false} onClick={() => setLift(true)} icon={<ArrowUpDown size={16} />} className="md:hidden">Lt {floor.level}</Tool>}
            {canShop && <><span className="mx-0.5 h-6 w-px bg-line-2 max-sm:mx-0" /><Tool on={false} onClick={() => go("market")} icon={<Bike size={16} />} compact>Supermarket</Tool></>}
          </div>
        </div>
      )}

      {/* perjalanan */}
      {scene === "trip" && trip && (
        <div className="absolute inset-x-0 top-20 z-20 flex flex-col items-center gap-3 text-center anim-rise">
          <p className="rounded-full border border-white/25 bg-[#0b3d2a]/55 px-5 py-2 font-display text-[1.25rem] text-white backdrop-blur">{trip.to === "market" ? "Naik skuter ke Greenhouse Grand Market…" : `Pulang ke ${ws.settings.name}…`}</p>
        </div>
      )}
      {(scene === "trip" || flash) && (
        <button type="button" onClick={() => { const to = trip?.to ?? (scene === "market" ? "inside" : "market"); timers.current.forEach(clearTimeout); arrive(to); }}
          className="absolute right-5 bottom-6 z-[60] inline-flex h-10 items-center gap-1.5 rounded-full bg-white/90 px-4 text-[0.875rem] font-semibold text-[#0f2a27] shadow-lg hover:bg-white">Lewati<ArrowRight size={15} /></button>
      )}
      {scene === "market" && !busy && <MarketHud ws={ws} canBuy={canShopRole(me.role)} onBack={() => go("inside")}
        focus={mFocus} onFocus={setMFocus} />}

      {/* tirai daun: lingkaran hijau membesar dari tombol bawah, lalu menyusut membuka pemandangan baru */}
      <div aria-hidden className={cx("pointer-events-none absolute inset-0 z-50 grid place-items-center overflow-hidden bg-[radial-gradient(circle_at_50%_100%,#5fcf4e_0%,#17a463_45%,#0b8580_100%)] transition-[clip-path] duration-[520ms] ease-[cubic-bezier(.65,0,.35,1)]",
        flash ? "[clip-path:circle(150%_at_50%_100%)]" : "[clip-path:circle(0%_at_50%_100%)]")}>
        {[[12, 18, -20], [82, 14, 35], [24, 72, 60], [74, 66, -45], [50, 30, 10], [8, 48, 80], [90, 44, -70]].map(([x, y, r], i) => (
          <Leaf key={i} size={i % 2 ? 54 : 38} strokeWidth={1.4} className="absolute text-white/25" style={{ left: `${x}%`, top: `${y}%`, rotate: `${r}deg` }} />
        ))}
        <span className="flex flex-col items-center gap-2 text-white">
          <span className="grid size-16 place-items-center rounded-full bg-white/20 ring-1 ring-white/40"><Sprout size={30} /></span>
          <span className="font-display text-[1.4rem]">{trip?.to === "inside" || scene === "market" ? `Pulang ke ${ws.settings.name}` : "Berangkat ke pasar"}</span>
        </span>
      </div>

      {/* panel lift (HP) */}
      {lift && createPortal(
        <div className="fixed inset-0 z-[97] grid place-items-end bg-[#0b3d2a]/35 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-sm anim-fade md:place-items-center" onClick={() => setLift(false)}>
          <div role="dialog" aria-modal="true" aria-label="Lift: pilih lantai" className="w-full max-w-xs overflow-hidden rounded-3xl bg-card shadow-2xl anim-rise" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4"><p className="font-display text-[1.2rem]">Lift · pilih lantai</p><button type="button" onClick={() => setLift(false)} aria-label="Tutup" className="grid size-9 place-items-center rounded-full hover:bg-paper"><X size={17} /></button></div>
            <FloorList floors={floors} current={floor.id} onPick={(id) => { setFloorId(id); setLift(false); play("tap"); }} />
          </div>
        </div>, document.body)}
      <TableSheet ws={ws} table={table} onClose={() => setTable(null)} />
    </div>
  );
}

function Loading({ night }: { night: boolean }) {
  return <div className={cx("grid h-full place-items-center font-display text-[1.25rem] italic", night ? "text-[#fbfdf6]/80" : "text-ink-2")}><span className="anim-pulse">Menata ruang…</span></div>;
}

/** Kartu fokus fitur: judul, keterangan, angka penting, tombol Kembali & Buka. */
function FocusCard({ spot, role, badges, night, onBack, onOpen, onPick, onShop, floors, floorId, onFloor, walking }: {
  spot: Spot; role: string; badges: Partial<Record<string, number>>; night: boolean; walking?: boolean; onBack: () => void; onOpen: (to: string) => void; onPick: (id: string) => void; onShop?: () => void;
  floors: { id: string; level: number; name: string; label?: string }[]; floorId: string; onFloor: (id: string) => void;
}) {
  const item = NAV.find((n) => n.area === spot.area);
  const extra = EXTRA[spot.id] || EXTRA[spot.area];
  const allowed = item ? can(role as any, item.area) : true;
  const openRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { const t = setTimeout(() => openRef.current?.focus({ preventScroll: true }), 700); return () => clearTimeout(t); }, []);
  const b = item ? badges[item.area] : undefined;
  const tone = item ? TONE[item.area as Area] : null;
  return (
    <section aria-label={`Fokus: ${spot.label}`} className={cx("absolute left-4 z-20 w-[min(400px,calc(100%-32px))] overflow-hidden rounded-3xl bg-card/96 text-ink shadow-[0_30px_70px_-30px_rgba(30,70,30,.65)] ring-1 ring-line backdrop-blur-xl anim-rise max-md:bottom-3 max-md:left-3 max-md:w-[calc(100%-24px)]", walking ? "bottom-[76px] max-md:bottom-[76px] max-h-[calc(100%-96px)] !overflow-y-auto" : "bottom-4")}>
      <div className="h-1.5 w-full bg-[linear-gradient(90deg,#5fcf4e,#17a463,#0b8580,#f49aa8,#ffd977)]" />
      <div className="p-5">
        <div className="flex items-start gap-3">
          {item && <span className="mt-0.5 shrink-0"><IconTile area={item.area} icon={item.icon} active size={44} /></span>}
          {!item && <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white">{spot.area === "lift" ? <ArrowUpDown size={20} /> : spot.area === "exit" ? <Bike size={20} /> : spot.area === "kantor" ? <Briefcase size={20} /> : <Info size={20} />}</span>}
          <div className="min-w-0 flex-1">
            <p className="text-[0.75rem] font-bold text-[#137a4b]">{item ? GROUP_EYEBROW[item.group] : extra?.eyebrow} · {spot.label}</p>
            <h2 className="mt-0.5 font-display text-[1.6rem] leading-tight">{item?.label || spot.label}</h2>
          </div>
          {!!b && <span className="shrink-0 rounded-full px-2.5 py-1 text-[0.75rem] font-bold text-white" style={{ background: tone?.[2] }}>{b} baru</span>}
        </div>
        <p className="mt-3 text-[0.9rem] leading-relaxed text-ink-2">{item?.hint || extra?.text || spot.desc}</p>
        {item && !allowed && <p className="mt-3 flex items-start gap-2 rounded-xl bg-paper-2 px-3 py-2 text-[0.8125rem] text-ink-2"><Lock size={14} className="mt-0.5 shrink-0 text-[#137a4b]" />Bagian ini tidak dipakai peran {ROLE_LABEL[role as keyof typeof ROLE_LABEL]?.toLowerCase()}. Ganti pengguna untuk membukanya.</p>}
        {spot.area === "kantor" && (
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {NAV.filter((n) => ["ringkasan", "keuangan", "website", "tim", "pengaturan"].includes(n.area) && can(role as any, n.area)).map((n) => (
              <button key={n.area} type="button" onClick={() => onPick(n.area)} className="flex items-center gap-2 rounded-2xl border border-line px-2.5 py-2 text-left text-[0.8125rem] font-semibold transition-colors hover:border-[#17a463]/50 hover:bg-[#ecf9ee]">
                <IconTile area={n.area} icon={n.icon} size={28} />{n.short || n.label}
              </button>
            ))}
          </div>
        )}
        {spot.area === "lift" && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {floors.map((f) => <button key={f.id} type="button" onClick={() => onFloor(f.id)} aria-current={f.id === floorId ? "true" : undefined}
              className={cx("h-9 rounded-full px-3.5 text-[0.8125rem] font-semibold transition-colors", f.id === floorId ? "bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white" : "border border-line hover:bg-paper-2")}>{`Lt ${f.level}${f.label ? ` · ${f.label}` : ""}`}</button>)}
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={onBack} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-2 px-4 text-[0.875rem] font-semibold transition-colors hover:bg-paper-2"><ArrowLeft size={16} />{walking ? "Tutup" : "Kembali"}</button>
          {item && allowed && <button ref={openRef} type="button" onClick={() => onOpen(item.to)} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white px-5 text-[0.9rem] font-bold ring-gold btn-shine">Buka {item.short || item.label}<ArrowRight size={16} /></button>}
          {(spot.id === "belanja" || spot.area === "exit") && onShop && <button type="button" onClick={onShop} className="inline-flex h-11 items-center gap-2 rounded-full border border-[#f2a7b8] bg-[#fff0f3] px-4 text-[0.875rem] font-semibold text-[#c23e58] hover:bg-[#fde3e8]"><ShoppingBasket size={16} />Ke supermarket</button>}
        </div>
        <p className="mt-3 text-[0.75rem] text-ink-3">{walking ? "Tetap di mode jalan · Esc untuk menutup kartu" : "Seret untuk memutar kamera · Esc untuk kembali"}</p>
      </div>
    </section>
  );
}

function FloorList({ floors, current, onPick }: { floors: { id: string; level: number; name: string; label?: string }[]; current: string; onPick: (id: string) => void }) {
  const ws = useWs((s) => s.ws)!;
  return (
    <ul className="max-h-[60vh] overflow-y-auto p-2 scroll-thin">
      {floors.slice().reverse().map((f) => {
        const ts = ws.tables.filter((t) => t.floorId === f.id);
        const busy = ts.filter((t) => ws.bills.some((b) => b.tableId === t.id && (b.status === "open" || b.status === "requested"))).length;
        return (
          <li key={f.id}>
            <button type="button" onClick={() => onPick(f.id)} aria-current={f.id === current ? "true" : undefined}
              className={cx("flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-paper", f.id === current && "bg-forest-soft")}>
              <span className={cx("grid size-9 shrink-0 place-items-center rounded-full text-[0.875rem] font-bold num", f.id === current ? "bg-forest text-white" : "border border-line-2")}>{f.level}</span>
              <span className="min-w-0"><span className="block truncate text-[0.9rem] font-semibold">{f.label || f.name}</span><span className="text-[0.75rem] text-ink-3">{busy}/{ts.length} meja terisi</span></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Tool({ on, onClick, icon, children, disabled, className, compact }: { on: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode; disabled?: boolean; className?: string; compact?: boolean }) {
  return <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} title={typeof children === "string" ? children : undefined}
    className={cx("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[0.8125rem] font-semibold whitespace-nowrap transition-all disabled:opacity-40 max-sm:gap-1 max-sm:px-2.5", compact && "max-sm:px-2.5", on ? "bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] text-white shadow-[0_6px_18px_-8px_rgba(23,164,99,.8)]" : "text-ink-2 hover:bg-paper-2 hover:text-ink", className)}>
    {icon}<span className={compact ? "max-sm:sr-only" : undefined}>{children}</span></button>;
}
