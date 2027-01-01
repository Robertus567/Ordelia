import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Smartphone, ChefHat, HandPlatter, Wallet, Crown, UserCog, Package, ShoppingCart, Globe, BookOpen, Sparkles, Layers, Sprout, Check, Eye, Building } from "lucide-react";
import { SiteChrome } from "./Chrome";
import { Showcase } from "./ShowcaseLazy";
import type { ModelKind } from "./Models";
import { seedDemo } from "../domain/seed";
import { hasWebGL, isMobile } from "../world/env";
import { Plan2D } from "../world/Plan2D";
import type { Spot } from "../world/layout";
import { cx } from "../lib/format";

const World = lazy(() => import("../world/World").then((m) => ({ default: m.World })));

export default function Landing() {
  useEffect(() => { document.title = "Ordelia · Kebun kerja untuk rumah makan kecil"; }, []);
  return (
    <SiteChrome>
      {/* Pembuka: rata tengah, denah 3D di jendela lebar di bawahnya */}
      <section className="relative overflow-hidden px-4 pt-10 pb-16 sm:px-5 md:pt-16">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_20%_20%,rgba(95,207,78,.22),transparent),radial-gradient(50%_60%_at_85%_10%,rgba(244,154,168,.22),transparent),radial-gradient(40%_50%_at_60%_60%,rgba(255,217,119,.22),transparent)]" />
        <div className="anim-rise relative mx-auto max-w-4xl text-center">
          <div className="flex flex-wrap justify-center gap-2">
            {["Warung", "Rumah makan", "Resto keluarga", "Kedai kopi"].map((t, i) => <span key={t} className={cx("light-island rounded-lg px-2.5 py-1 text-[0.78rem] font-extrabold shadow-[2px_2px_0_rgba(15,90,60,.85)]", ["bg-[#c9f0c0] text-[#0f5a3c] -rotate-2", "bg-[#ffd977] text-[#5a3d00] rotate-1", "bg-[#fbd0d7] text-[#8a2236] -rotate-1", "bg-[#cdeef0] text-[#0b5c58] rotate-2"][i])}>{t}</span>)}
          </div>
          <h1 className="mt-6 font-display text-[clamp(2rem,10.5vw,2.6rem)] leading-[1.04] tracking-[-0.015em] md:text-[4.3rem]">Satu kebun kerja untuk <span className="relative min-[400px]:whitespace-nowrap"><span className="relative z-10 bg-[linear-gradient(100deg,#17a463,#0b8580_45%,#e0566e)] bg-clip-text text-transparent">semua yang tumbuh</span><svg aria-hidden viewBox="0 0 300 20" className="absolute -bottom-1 left-0 h-3 w-full text-[#ffd977]"><path d="M3 14 C80 3 200 3 297 12" stroke="currentColor" strokeWidth="7" fill="none" strokeLinecap="round" /></svg></span> di rumah makan Anda.</h1>
          <p className="mx-auto mt-6 max-w-2xl text-[1.0625rem] leading-[1.7] text-ink-2">Tamu memesan dari HP, dapur memasak berurutan, stok terpotong sendiri, kasir menutup tagihan, dan buku kas mencatat semuanya. Anda tinggal melihat dari denah 3D kedai Anda sendiri.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/coba" className="btn-shine group inline-flex h-[52px] items-center gap-2 rounded-2xl bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] px-6 text-[1rem] font-extrabold text-[#ffffff]"><Crown size={18} />Coba sebagai pemilik<ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></Link>
            <Link to="/coba/staf" className="inline-flex h-[52px] items-center gap-2 rounded-2xl border-2 border-[#0f5a3c] bg-card px-6 text-[1rem] font-extrabold text-[#0f5a3c] shadow-[3px_3px_0_#0f5a3c] transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#0f5a3c]"><UserCog size={18} />Coba sebagai karyawan</Link>
          </div>
          <p className="mt-4 text-[0.875rem] text-ink-3">Mode coba memakai data contoh dan tidak mengubah apa pun. <Link to="/masuk?daftar=1" className="font-bold text-[#0f5a3c] underline decoration-[#f49aa8] decoration-2 underline-offset-4">Daftarkan rumah makan</Link></p>
        </div>
        <Preview />
      </section>

      <DayStrip />
      <Roles />
      <Flow />
      <Modules />

      {/* Penutup: kupon coba */}
      <section className="mx-auto max-w-5xl px-4 sm:px-5">
        <div className="relative grid overflow-hidden rounded-[28px] bg-[linear-gradient(120deg,#5fcf4e,#17a463_45%,#0b8580)] text-[#ffffff] md:grid-cols-[1fr_auto_260px]">
          <div className="p-8 md:p-12">
            <p className="inline-flex rotate-[-2deg] rounded-md bg-[#ffd977] px-2.5 py-0.5 text-[0.75rem] font-extrabold tracking-wide text-[#5a3d00] uppercase">Kupon coba · gratis</p>
            <h2 className="mt-4 font-display text-[2.1rem] leading-tight md:text-[2.7rem]">Lima menit di Le Calme, rasakan jam makan siang yang tenang.</h2>
            <p className="mt-3 max-w-xl text-[#e8fff0]">2 lantai, 12 meja, 18 menu dengan resep lengkap, dan pesanan yang sedang berjalan. Antar satu pesanan dari meja sampai lunas.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/coba" className="inline-flex h-12 items-center gap-2 rounded-xl bg-[#ffffff] px-6 font-extrabold text-[#0f5a3c] transition-transform hover:-translate-y-0.5">Pakai kupon<ArrowRight size={17} /></Link>
              <Link to="/faq" className="inline-flex h-12 items-center rounded-xl border-2 border-white/50 px-6 font-extrabold transition-colors hover:bg-white/10">Ada pertanyaan dulu?</Link>
            </div>
          </div>
          <div aria-hidden className="relative hidden w-0 border-l-[3px] border-dashed border-white/50 md:block"><span className="absolute -top-4 -left-[17px] size-8 rounded-full bg-paper" /><span className="absolute -bottom-4 -left-[17px] size-8 rounded-full bg-paper" /></div>
          <Showcase kind="kedai" className="relative h-56 md:h-auto" />
        </div>
      </section>
    </SiteChrome>
  );
}

function Head({ tag, title, text, center }: { tag: string; title: string; text?: string; center?: boolean }) {
  return (
    <div className={cx("max-w-2xl", center && "mx-auto text-center")}>
      <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#e4f5df] px-3 py-1 text-[0.8rem] font-extrabold text-[#0f5a3c] dark:bg-[#1d3322] dark:text-[#bfe8b3]"><Sprout size={14} />{tag}</p>
      <h2 className="font-display text-[2.1rem] leading-[1.08] tracking-[-0.01em] md:text-[2.8rem]">{title}</h2>
      {text && <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2">{text}</p>}
    </div>
  );
}

/** Sehari di rumah makan: lini waktu mendatar yang bisa digeser. */
function DayStrip() {
  const DAY = [
    ["07.00", "Buka kedai", "Stok dicek, bahan menipis sudah ditandai sejak semalam.", "#c9f0c0"],
    ["09.30", "Belanja", "Terbang ke supermarket 3D, stok & buku kas terisi.", "#cdeef0"],
    ["11.45", "Jam ramai", "Tamu memesan dari QR meja, dapur menerima antrean.", "#ffd977"],
    ["13.10", "Tagihan", "Kasir menerima QRIS, poin pelanggan setia bertambah.", "#fbd0d7"],
    ["17.00", "Promo sore", "Kupon pelanggan setia terkirim, website ikut menampilkan.", "#e6dcfb"],
    ["21.30", "Tutup buku", "Ringkasan AI: penjualan, menu terlaris, saran belanja besok.", "#c9f0c0"],
  ] as const;
  return (
    <section aria-label="Sehari di rumah makan" className="border-y border-line bg-paper-2 py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-5">
        <p className="mb-5 font-display text-[1.5rem]">Sehari di Le Calme <span className="text-ink-3">· geser untuk melihat</span></p>
        <ol className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:thin] sm:mx-0 sm:px-0">
          {DAY.map(([t, h, d, c], i) => (
            <li key={t} className="relative w-[230px] shrink-0 snap-start">
              <div className="mb-3 flex items-center gap-2"><span className="rounded-md px-2 py-0.5 font-mono text-[0.85rem] font-bold text-[#1f3a2c]" style={{ background: c }}>{t}</span>{i < DAY.length - 1 && <span aria-hidden className="h-[2px] flex-1 bg-[repeating-linear-gradient(90deg,#17a463_0_6px,transparent_6px_12px)]" />}</div>
              <div className="h-full rounded-2xl border border-line bg-card p-4"><p className="font-extrabold">{h}</p><p className="mt-1 text-[0.9rem] leading-relaxed text-ink-2">{d}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Peran: pilih wajah di kiri, kartu tanda pengenal di kanan menunjukkan apa yang dilihat peran itu. */
function Roles() {
  const [ix, setIx] = useState(0);
  const r = ROLES[ix];
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-5 md:py-24">
      <Head tag="Enam peran, satu sumber data" title="Setiap orang hanya melihat pekerjaannya." text="Saat masuk, kamera langsung terbang ke ruang kerja peran tersebut. Pelayan tidak melihat keuangan, koki tidak melihat kasir, tamu tidak bisa masuk dapur." />
      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div role="tablist" aria-label="Peran" className="grid grid-cols-3 gap-3">
          {ROLES.map((x, i) => (
            <button key={x.name} type="button" role="tab" aria-selected={ix === i} onClick={() => setIx(i)} className={cx("group flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center transition-all", ix === i ? "border-[#0f5a3c] bg-card shadow-[4px_4px_0_#0f5a3c]" : "border-transparent hover:bg-paper-2")}>
              <span className="grid size-16 place-items-center rounded-full text-white transition-transform group-hover:scale-105" style={{ background: x.grad }}><x.icon size={26} /></span>
              <span className="text-[0.9rem] font-extrabold">{x.name}</span>
            </button>
          ))}
        </div>
        <div key={r.name} className="anim-rise relative mx-auto w-full max-w-md">
          <div aria-hidden className="mx-auto h-10 w-3 rounded-b bg-[linear-gradient(#0b8580,#17a463)]" />
          <div className="relative -mt-1 overflow-hidden rounded-[26px] border border-line bg-card shadow-[0_30px_60px_-34px_rgba(15,90,60,.6)]">
            <div aria-hidden className="absolute top-3 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full bg-paper-3" />
            <div className="px-6 pt-8 pb-5 text-white" style={{ background: r.grad }}>
              <p className="text-[0.75rem] font-extrabold tracking-[0.14em] uppercase opacity-85">Tanda pengenal · Le Calme</p>
              <div className="mt-3 flex items-center gap-3"><span className="grid size-14 place-items-center rounded-2xl bg-white/25"><r.icon size={26} /></span><p className="font-display text-[1.9rem] leading-none">{r.name}</p></div>
            </div>
            <div className="p-6">
              <p className="leading-relaxed text-ink-2">{r.text}</p>
              <p className="mt-5 mb-2 text-[0.78rem] font-extrabold tracking-wide text-ink-3 uppercase">Yang terbuka untuknya</p>
              <ul className="flex flex-wrap gap-2">{r.sees.map((s) => <li key={s} className="inline-flex items-center gap-1 rounded-lg bg-paper-2 px-2.5 py-1 text-[0.85rem] font-bold"><Check size={13} className="text-[#17a463]" strokeWidth={3} />{s}</li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Alur satu pesanan: lima stasiun di jalur bertitik, token pesanan meluncur ke stasiun aktif. */
function Flow() {
  const [ix, setIx] = useState(0);
  const [auto, setAuto] = useState(true);
  useEffect(() => { if (!auto) return; const t = setInterval(() => setIx((i) => (i + 1) % FLOW.length), 4200); return () => clearInterval(t); }, [auto]);
  const f = FLOW[ix];
  return (
    <section className="bg-[linear-gradient(180deg,transparent,#e7f7e2_20%,#e1f4f1_80%,transparent)] py-20 dark:bg-[linear-gradient(180deg,transparent,#15241a_20%,#122421_80%,transparent)]">
      <div className="mx-auto max-w-6xl px-4 sm:px-5">
        <Head center tag="Alur satu pesanan" title="Dari meja ke dapur ke kasir, tanpa kertas yang tercecer." />
        <div className="relative mt-12">
          <div aria-hidden className="absolute top-7 right-[10%] left-[10%] h-[3px] bg-[repeating-linear-gradient(90deg,#17a463_0_10px,transparent_10px_18px)]" />
          <div aria-hidden className="absolute top-7 left-[10%] h-[3px] bg-[#17a463] transition-[width] duration-700" style={{ width: `${(ix / (FLOW.length - 1)) * 80}%` }} />
          <ol role="tablist" aria-label="Langkah alur pesanan" className="relative grid grid-cols-5">
            {FLOW.map((x, i) => (
              <li key={x.t} className="flex justify-center">
                <button type="button" role="tab" aria-selected={ix === i} onClick={() => { setIx(i); setAuto(false); }} className="group flex flex-col items-center gap-2">
                  <span className={cx("grid size-14 place-items-center rounded-full border-[3px] transition-all duration-300", i <= ix ? "border-[#17a463] bg-[#17a463] text-white" : "border-[#b9dcc4] bg-card text-[#0f5a3c]", ix === i && "scale-110 shadow-[0_0_0_6px_rgba(95,207,78,.25)]")}><x.icon size={22} /></span>
                  <span className={cx("max-w-[7rem] text-center text-[0.8rem] font-extrabold leading-tight sm:text-[0.9rem]", ix === i ? "text-[#0f5a3c] dark:text-[#bfe8b3]" : "text-ink-3")}>{x.t}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div key={ix} className="anim-rise mx-auto mt-10 grid max-w-4xl items-center gap-6 rounded-[28px] border border-line bg-card p-6 md:grid-cols-[1fr_300px] md:p-8">
          <div>
            <p className="font-mono text-[0.85rem] font-bold text-[#e0566e]">Langkah {ix + 1} dari {FLOW.length}</p>
            <h3 className="mt-1 font-display text-[1.9rem]">{f.t}</h3>
            <p className="mt-2 leading-relaxed text-ink-2">{f.d}</p>
            <p className="mt-4 inline-flex rounded-lg bg-[#fff3cc] px-3 py-1.5 text-[0.875rem] font-bold text-[#5a3d00]">{f.cap}</p>
          </div>
          <Showcase kind={f.model} className="h-60 md:h-72" />
        </div>
      </div>
    </section>
  );
}

/** Isi aplikasi: panel akordeon mendatar. Panel aktif melebar dan memperlihatkan model 3D. */
function Modules() {
  const [ix, setIx] = useState(0);
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 sm:px-5 md:py-24">
      <Head tag="Yang ada di dalamnya" title="Katalog menu, transaksi, dan pergerakan stok saling terhubung." />
      <div className="mt-10 flex flex-col gap-3 lg:h-[440px] lg:flex-row">
        {MODULES.map((m, i) => {
          const on = ix === i;
          return (
            <div key={m.t} onMouseEnter={() => setIx(i)} className={cx("relative overflow-hidden rounded-[26px] transition-[flex-grow] duration-500 ease-[cubic-bezier(.22,1,.36,1)]", on ? "lg:flex-[5]" : "lg:flex-1")} style={{ background: m.bg }}>
              <button type="button" aria-expanded={on} onClick={() => setIx(i)} className={cx("flex w-full items-center gap-3 p-5 text-left", !on && "lg:h-full lg:flex-col lg:justify-between lg:py-6")}>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/80 text-[#0f5a3c]"><m.icon size={20} /></span>
                <span className={cx("font-display text-[1.35rem] leading-tight text-[#1f3a2c]", !on && "lg:[writing-mode:vertical-rl] lg:rotate-180")}>{m.t}</span>
              </button>
              {on && (
                <div className="anim-rise grid gap-2 px-5 pb-6 lg:absolute lg:inset-x-0 lg:bottom-0 lg:grid-cols-[1fr_220px] lg:items-end">
                  <div>
                    <p className="max-w-md leading-relaxed text-[#2c4a39]">{m.d}</p>
                    <Link to={m.to} className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#1f3a2c] px-4 text-[0.9rem] font-extrabold text-[#ffffff]">Pelajari<ArrowRight size={15} /></Link>
                  </div>
                  <Showcase kind={m.model} className="h-48 lg:h-60" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Pratinjau 3D di jendela lebar: tab "lihat sebagai" dan lantai ada di bilah atas jendela. */
function Preview() {
  const ws = useMemo(() => seedDemo("pratinjau01"), []);
  const [viewer, setViewer] = useState<"owner" | "guest">("owner");
  const [floorIx, setFloorIx] = useState(0);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [visible, setVisible] = useState(false);
  const [gl] = useState(() => hasWebGL());
  const box = useRef<HTMLDivElement>(null);
  const floor = ws.floors[floorIx];
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px" });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);
  const caption = viewer === "owner"
    ? floorIx === 0 ? "Pemilik melihat semua ruang: dapur, gudang bahan, kantor, kasir, toilet, dan ruang makan." : "Lantai atas: meja tamu, ruang keluarga, toilet pria & wanita, wastafel, dan lift."
    : "Pelanggan hanya melihat ruang yang boleh dimasuki: meja makan, toilet, wastafel, dan lift.";
  const tab = (on: boolean) => cx("inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[0.85rem] font-extrabold transition-colors", on ? "bg-[#ffffff] text-[#0f5a3c] shadow-sm" : "text-[#e8fff0] hover:bg-white/15");
  return (
    <figure className="relative mx-auto mt-12 max-w-5xl">
      <div className="overflow-hidden rounded-[24px] border-[3px] border-[#0f5a3c] bg-card shadow-[8px_8px_0_#0f5a3c]">
        <div className="flex flex-wrap items-center gap-2 bg-[linear-gradient(120deg,#5fcf4e,#17a463_50%,#0b8580)] px-3 py-2">
          <span aria-hidden className="mr-1 hidden gap-1.5 sm:flex"><i className="size-3 rounded-full bg-[#f49aa8]" /><i className="size-3 rounded-full bg-[#ffd977]" /><i className="size-3 rounded-full bg-[#ffffff]" /></span>
          <div role="radiogroup" aria-label="Lihat sebagai" className="flex gap-1">
            {([["owner", "Pemilik", Eye], ["guest", "Pelanggan", Smartphone]] as const).map(([v, l, I]) => <button key={v} type="button" role="radio" aria-checked={viewer === v} onClick={() => { setViewer(v); setSpot(null); }} className={tab(viewer === v)}><I size={14} />{l}</button>)}
          </div>
          <div role="radiogroup" aria-label="Lantai" className="ml-auto flex gap-1">
            {ws.floors.map((f, i) => <button key={f.id} type="button" role="radio" aria-checked={floorIx === i} onClick={() => { setFloorIx(i); setSpot(null); }} className={tab(floorIx === i)}><Building size={14} />Lt {f.level}</button>)}
          </div>
        </div>
        <div ref={box} className="relative aspect-[4/3] bg-[radial-gradient(120%_95%_at_50%_10%,#fbfdf4,#e2f3e2_55%,#b4dcc3)] sm:aspect-[16/9]">
          {gl ? (visible && (
            <Suspense fallback={<div className="absolute inset-0 grid place-items-center text-[0.875rem] text-ink-3">Menyiapkan denah 3D…</div>}>
              <World key={viewer + floor.id} ws={ws} viewer={viewer} floorId={floor.id} scene="inside" quality={isMobile() ? "low" : "high"} autoRotate gentleWheel labels onSpot={setSpot} onTable={() => setSpot(null)} />
            </Suspense>
          )) : <div className="absolute inset-0 p-2"><Plan2D ws={ws} floorId={floor.id} viewer={viewer} onSpot={setSpot} /></div>}
          {spot && <div role="status" className="anim-rise absolute right-3 bottom-3 left-3 rounded-xl border-2 border-[#0f5a3c] bg-card px-4 py-3 text-[0.875rem] shadow-[3px_3px_0_#0f5a3c]"><b>{spot.label}.</b> {spot.desc}</div>}
        </div>
      </div>
      <span aria-hidden className="absolute -top-11 right-4 hidden rotate-3 rounded-xl bg-[#ffd977] px-3 py-2 text-[0.85rem] font-extrabold text-[#5a3d00] shadow-[3px_3px_0_#0f5a3c] md:block">Denah asli, bukan gambar contoh</span>
      <span aria-hidden className="absolute -bottom-4 -left-3 hidden -rotate-3 rounded-xl bg-[#fbd0d7] px-3 py-2 text-[0.85rem] font-extrabold text-[#8a2236] shadow-[3px_3px_0_#0f5a3c] md:block">Klik label ruang ✿</span>
      <figcaption className="mx-auto mt-6 max-w-3xl text-center text-[0.875rem] leading-relaxed text-ink-3">{caption} Seret untuk memutar, Ctrl + scroll untuk memperbesar.</figcaption>
    </figure>
  );
}

const ROLES = [
  { name: "Pemilik", icon: Crown, grad: "linear-gradient(135deg,#f2a93b,#e0566e)", text: "Melihat penjualan, stok, keuangan, tim, dan website. Mengatur lantai, meja, dan menu.", sees: ["Semua ruang", "Buku kas", "Tim", "Website", "Pengaturan"] },
  { name: "Wakil pemilik", icon: UserCog, grad: "linear-gradient(135deg,#6b8cf0,#3c55c2)", text: "Menjalankan operasional harian: belanja bahan, mengatur menu, memantau pesanan.", sees: ["Pesanan", "Menu", "Stok & belanja", "Pelanggan setia"] },
  { name: "Kasir", icon: Wallet, grad: "linear-gradient(135deg,#5fcf4e,#17a463)", text: "Menerima tunai, QRIS, debit, transfer. Kembalian dihitung, struk siap dicetak.", sees: ["Kasir", "Pesanan", "Poin pelanggan"] },
  { name: "Koki", icon: ChefHat, grad: "linear-gradient(135deg,#ff8a5b,#e0566e)", text: "Antrean masak urut waktu. Tekan Masak, bahan terpotong. Tekan Siap, pelayan dikabari.", sees: ["Dapur", "Resep", "Stok bahan"] },
  { name: "Pelayan", icon: HandPlatter, grad: "linear-gradient(135deg,#19a7b8,#0b8580)", text: "Mencatat pesanan di meja, mengantar masakan yang siap, membersihkan meja.", sees: ["Meja & sajian", "Pesanan"] },
  { name: "Pelanggan", icon: Smartphone, grad: "linear-gradient(135deg,#b48cf0,#7a52c7)", text: "Pindai QR di meja, pesan dari HP, pantau status masakan, lalu minta tagihan.", sees: ["Menu di HP", "Pesananku", "Kartu member"] },
];
const FLOW: { t: string; icon: typeof Crown; model: ModelKind; cap: string; d: string }[] = [
  { t: "Tamu memesan", icon: Smartphone, model: "qr", cap: "QR di meja → menu di HP tamu", d: "Dari HP lewat QR meja, atau dicatat pelayan. Menu yang bahannya kurang otomatis tertulis Habis." },
  { t: "Dapur memasak", icon: ChefHat, model: "wajan", cap: "Tekan Masak → bahan terpotong dari stok", d: "Saat koki menekan Masak, bahan dipotong dari stok sesuai resep. Video cara masak bisa dibuka di layar dapur." },
  { t: "Masakan siap", icon: HandPlatter, model: "nampan", cap: "Pelayan dikabari, hidangan diantar", d: "Pelayan mendapat notifikasi dan menandai sudah diantar." },
  { t: "Minta tagihan", icon: Sparkles, model: "pager", cap: "Satu tombol, kasir langsung tahu", d: "Tamu menekan satu tombol, kasir langsung melihatnya di urutan teratas." },
  { t: "Lunas & tercatat", icon: Wallet, model: "tablet", cap: "Pemasukan masuk buku kas otomatis", d: "Pemasukan masuk ke buku kas otomatis, poin pelanggan bertambah, meja ditandai perlu dibersihkan." },
];
type Mod = { t: string; icon: typeof Layers; to: string; model: ModelKind; bg: string; d: string };
const MODULES: Mod[] = [
  { t: "Menu & takaran", icon: Layers, to: "/fitur#menu", model: "nampan", bg: "linear-gradient(160deg,#d8f5cf,#b5e8a6)", d: "Harga, modal per porsi, margin, takaran bahan, dan video cara masak untuk setiap menu." },
  { t: "Stok bahan", icon: Package, to: "/fitur#stok", model: "peti", bg: "linear-gradient(160deg,#fff1c2,#ffd977)", d: "Batas aman per bahan, riwayat keluar-masuk, peringatan menipis dan habis." },
  { t: "Belanja", icon: ShoppingCart, to: "/fitur#belanja", model: "keranjang", bg: "linear-gradient(160deg,#fde1e6,#f6b3bf)", d: "Terbang ke supermarket 3D, ambil bahan dari rak, bayar di kasir; stok dan buku kas terisi." },
  { t: "Buku kas", icon: BookOpen, to: "/fitur#keuangan", model: "buku", bg: "linear-gradient(160deg,#d6f2ef,#a6dfd9)", d: "Arus kas harian, belanja per kategori, metode bayar, ekspor CSV." },
  { t: "Website", icon: Globe, to: "/fitur#website", model: "layar", bg: "linear-gradient(160deg,#ece4ff,#cdbdf7)", d: "Susun halaman dari widget, seret untuk menukar urutan, terbit tanpa domain." },
  { t: "Bantuan AI", icon: Sparkles, to: "/fitur#ai", model: "tunas", bg: "linear-gradient(160deg,#e3f5ff,#b9e2f7)", d: "Ringkasan harian, saran belanja, deskripsi menu, dan asisten tamu dengan Gemini." },
];
