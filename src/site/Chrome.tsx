import { ThemeToggle } from "../ui/theme";
import { LangToggle } from "../ui/lang";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, ArrowRight, Volume2, VolumeX, LogIn, Sprout, Home, LayoutGrid, Users, MessageCircleQuestion } from "lucide-react";
import { useSound } from "../lib/sfx";
import { Showcase } from "./ShowcaseLazy";
import type { ModelKind } from "./Models";
import { Logo } from "../ui/Logo";
import { cx } from "../lib/format";

const NAV = [["/", "Beranda", Home], ["/fitur", "Fitur", LayoutGrid], ["/panduan", "Panduan peran", Users], ["/faq", "Tanya jawab", MessageCircleQuestion]] as const;

/** Kerangka situs profil Ordelia: navigasi rata kiri bergaya stabilo, kaki halaman kebun yang terang. */
export function SiteChrome({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => { const f = () => setScrolled(window.scrollY > 8); f(); window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f); }, []);
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">Lewati ke isi</a>
      <div aria-hidden className="h-1 bg-[linear-gradient(90deg,#5fcf4e,#17a463,#0b8580,#f49aa8,#ffd977)]" />
      <header className={cx("sticky top-0 z-30 transition-[background,box-shadow] duration-300", scrolled ? "bg-paper/85 shadow-[0_10px_30px_-22px_rgba(15,90,60,.6)] backdrop-blur-xl" : "bg-transparent")}>
        <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-3 px-4 sm:px-5">
          <Link to="/" aria-label="Ordelia, beranda" className="min-w-0 shrink-0"><Logo className="max-[420px]:gap-2 max-[420px]:[&>span:last-child]:text-[1.32rem] max-[420px]:[&>svg]:size-[32px]" /></Link>
          <span aria-hidden className="ml-2 hidden h-6 w-px bg-line-2 xl:block" />
          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 xl:flex">
            {NAV.map(([to, l]) => (
              <NavLink key={to} to={to} end className={({ isActive }) => cx("od-nav group relative px-3 py-2 text-[0.9375rem] font-bold whitespace-nowrap transition-colors duration-200", isActive ? "text-[#0f5a3c]" : "text-ink-2 hover:text-[#0f5a3c]")}>
                {({ isActive }) => <>
                  <span className="od-mark relative z-10">{l}</span>
                  <span aria-hidden className={cx("absolute right-3 -bottom-0.5 left-3 h-[5px] origin-left rounded-full bg-[linear-gradient(90deg,#5fcf4e,#0b8580)] transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)]", isActive ? "scale-x-100" : "scale-x-0")} />
                  {isActive && <Sprout aria-hidden size={13} className="absolute -top-1 right-0.5 text-[#17a463]" />}
                </>}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1.5">
            <span className="hidden sm:contents"><LangToggle /></span>
            <ThemeToggle />
            <SoundToggle className="hidden sm:grid" />
            <Link to="/masuk" className="hidden h-10 items-center gap-1.5 rounded-xl px-3 text-[0.9375rem] font-bold text-[#0f5a3c] transition-colors hover:bg-[#e4f5df] sm:inline-flex"><LogIn size={17} />Masuk</Link>
            <Link to="/coba" className="btn-shine inline-flex h-10 items-center gap-1.5 rounded-xl bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] px-3.5 text-[0.9rem] font-extrabold whitespace-nowrap text-[#ffffff] sm:px-4">Coba demo<ArrowRight size={16} className="hidden sm:block" /></Link>
            <button type="button" className="grid size-10 place-items-center rounded-xl xl:hidden" aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</button>
          </div>
        </div>
        {open && (
          <nav aria-label="Navigasi utama" className="anim-rise mx-3 mb-3 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-card p-2 shadow-[var(--shadow-2)] xl:hidden">
            {NAV.map(([to, l, I]) => <NavLink key={to} to={to} end className={({ isActive }) => cx("flex items-center gap-2.5 rounded-xl px-3 py-3 text-[0.95rem] font-bold", isActive ? "bg-[linear-gradient(120deg,#5fcf4e,#0b8580)] text-[#ffffff]" : "bg-paper-2 text-ink")}><I size={18} />{l}</NavLink>)}
            <Link to="/masuk" className="flex items-center gap-2.5 rounded-xl bg-paper-2 px-3 py-3 font-bold"><LogIn size={18} />Masuk / Daftar</Link>
            <div className="flex items-center justify-between rounded-xl bg-paper-2 px-3 py-2"><span className="font-bold">Bahasa</span><LangToggle /></div>
          </nav>
        )}
      </header>
      <main id="isi">{children}</main>
      <footer className="mt-24 px-3 pb-3 sm:px-5 sm:pb-5">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[linear-gradient(135deg,#e9f8e2,#dff3ee_55%,#fde8ec)] dark:bg-[linear-gradient(135deg,#17271a,#122624_55%,#2a1c20)]">
          <svg aria-hidden viewBox="0 0 1200 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full text-[#bfe8b3] opacity-60 dark:text-[#21402a]"><path fill="currentColor" d="M0 70 C150 20 300 110 460 60 S760 10 900 60 1100 100 1200 50 V120 H0Z" /></svg>
          <div className="relative grid gap-10 p-7 sm:p-10 md:grid-cols-[1.3fr_2fr] md:p-12">
            <div>
              <Logo />
              <p className="mt-4 max-w-sm text-[0.9375rem] leading-relaxed text-ink-2">Pesanan, dapur, stok, belanja, kasir, buku kas, pelanggan setia, dan website restoran, tumbuh bersama di satu kebun kerja untuk UMKM kuliner.</p>
              <Link to="/coba" className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-ink px-5 font-extrabold text-paper transition-transform hover:-translate-y-0.5">Tanam data contoh, coba sekarang<ArrowRight size={16} /></Link>
            </div>
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
              <FootCol title="Produk" links={[["/fitur", "Semua fitur"], ["/fitur#stok", "Stok & resep"], ["/fitur#website", "Website restoran"], ["/fitur#ai", "Bantuan AI"]]} />
              <FootCol title="Belajar" links={[["/panduan", "Panduan per peran"], ["/faq", "Tanya jawab"], ["/coba", "Coba demo pemilik"]]} />
              <FootCol title="Akses" links={[["/masuk", "Masuk"], ["/masuk?daftar=1", "Daftarkan rumah makan"], ["/coba/staf", "Coba sebagai karyawan"]]} />
            </div>
          </div>
          <p className="relative flex flex-wrap items-center justify-between gap-2 border-t border-[#0f5a3c]/10 px-7 py-5 text-[0.8125rem] text-ink-2 sm:px-10 md:px-12"><span>© {new Date().getFullYear()} Ordelia</span><span>Karya untuk ITC 9.0 · Digitalisasi UMKM</span></p>
        </div>
      </footer>
    </div>
  );
}

/** Label kecil di bawah tombol ikon saat disorot (desktop). */
export function Tip({ children }: { children: ReactNode }) {
  return <span role="tooltip" className="pointer-events-none absolute top-[calc(100%+8px)] left-1/2 z-40 -translate-x-1/2 translate-y-1 rounded-lg bg-[#0f3a2b] px-2.5 py-1 text-[0.75rem] font-semibold whitespace-nowrap text-[#fbfdf6] opacity-0 shadow-lg transition duration-200 group-hover/door:translate-y-0 group-hover/door:opacity-100 group-focus-visible/door:opacity-100">{children}</span>;
}

function FootCol({ title, links }: { title: string; links: readonly (readonly [string, string])[] }) {
  return <div><p className="mb-3 inline-flex rounded-full bg-white/70 px-2.5 py-1 text-[0.72rem] font-extrabold tracking-[0.08em] text-[#0f5a3c] uppercase dark:bg-white/10 dark:text-[#bfe8b3]">{title}</p><ul className="grid gap-2">{links.map(([to, l]) => <li key={to + l}><Link to={to} className="od-mark text-[0.9375rem] font-semibold text-ink-2 transition-colors hover:text-[#0f5a3c]">{l}</Link></li>)}</ul></div>;
}

/** Judul halaman: spanduk kebun berpola titik, stiker kecil, model 3D berdiri di "pot" bulat. */
export function PageIntro({ eyebrow, title, children, model }: { eyebrow: string; title: ReactNode; children?: ReactNode; model?: ModelKind }) {
  return (
    <section className="px-3 pt-3 sm:px-5">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[radial-gradient(#17a46322_1.5px,transparent_1.5px),linear-gradient(135deg,#effae8,#e3f5f1_60%,#fff3d6)] [background-size:18px_18px,auto] dark:bg-[radial-gradient(#5fcf4e22_1.5px,transparent_1.5px),linear-gradient(135deg,#16261a,#122624_60%,#2a2414)]">
        <div className={cx("relative grid items-center gap-6 px-6 py-10 sm:px-10 md:py-14", model && "md:grid-cols-[1.5fr_1fr]")}>
          <div className="anim-rise">
            <p className="mb-4 inline-flex -rotate-2 items-center gap-1.5 rounded-lg bg-[#ffd977] px-3 py-1 text-[0.8rem] font-extrabold text-[#5a3d00] shadow-[2px_3px_0_#0f5a3c]"><Sprout size={14} />{eyebrow}</p>
            <h1 className="max-w-3xl font-display text-[2.4rem] leading-[1.06] tracking-[-0.01em] md:text-[3.4rem]">{title}</h1>
            {children && <div className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-2">{children}</div>}
          </div>
          {model && (
            <div className="relative mx-auto aspect-square w-full max-w-[320px]">
              <div aria-hidden className="absolute inset-[8%] rounded-full bg-[conic-gradient(from_200deg,#5fcf4e,#0b8580,#f49aa8,#ffd977,#5fcf4e)] p-[6px] opacity-80"><div className="size-full rounded-full bg-[#f7fbf2] dark:bg-[#16241a]" /></div>
              <Showcase kind={model} className="absolute inset-0" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function SoundToggle({ className }: { className?: string }) {
  const { on, toggle } = useSound();
  return (
    <button type="button" onClick={toggle} aria-pressed={on} aria-label={on ? "Matikan efek suara" : "Nyalakan efek suara"} title={on ? "Efek suara: nyala" : "Efek suara: mati"}
      className={cx("grid size-10 place-items-center rounded-xl text-ink-2 transition-colors hover:bg-[#e4f5df] hover:text-[#0f5a3c]", className)}>
      {on ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  );
}
