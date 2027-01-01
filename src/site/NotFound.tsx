import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Map } from "lucide-react";
import { LogoMark } from "../ui/Logo";

/** Halaman 404 bertema Kebun Matcha: tunas layu di pot, alamat yang salah ditampilkan, dua jalan pulang. */
export default function NotFound() {
  const { pathname } = useLocation();
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-paper px-5 py-12 text-ink">
      {/* cahaya lembut di latar */}
      <div aria-hidden className="pointer-events-none absolute -top-32 -left-24 size-96 rounded-full bg-[#5fcf4e]/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-32 size-96 rounded-full bg-[#f49aa8]/25 blur-3xl" />

      <div className="relative grid w-full max-w-md justify-items-center text-center">
        <Link to="/" aria-label="Ordelia, ke beranda" className="mb-8"><LogoMark size={44} /></Link>

        <svg viewBox="0 0 200 170" aria-hidden className="w-52 max-w-full">
          {/* tunas yang merunduk */}
          <path d="M100 112 C100 86 96 70 112 52" stroke="#17a463" strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M112 52 C126 40 146 46 150 60 C134 66 120 64 112 52 Z" fill="#5fcf4e" />
          <path d="M104 80 C90 66 70 68 64 80 C78 90 94 90 104 80 Z" fill="#17a463" />
          {/* pot tanah liat */}
          <path d="M62 112 H138 L130 158 H70 Z" fill="#f2a93b" />
          <rect x="56" y="104" width="88" height="14" rx="7" fill="#ffd977" />
          <text x="100" y="146" textAnchor="middle" fontFamily="DM Serif Display, serif" fontSize="24" fill="#fff8e6">404</text>
        </svg>

        <p className="mt-6 text-[0.8rem] font-extrabold tracking-[0.2em] text-[#e0566e] uppercase">Tunas ini tersesat</p>
        <h1 className="mt-2 font-display text-[clamp(2rem,8vw,2.75rem)] leading-tight">Halaman tidak ditemukan</h1>
        <p className="mt-3 text-[0.95rem] leading-relaxed text-ink-2">
          Alamat <code className="rounded-md bg-paper-2 px-1.5 py-0.5 font-mono text-[0.85rem] [overflow-wrap:anywhere]">{pathname}</code> tidak tumbuh di kebun Ordelia. Mungkin tautannya salah ketik atau halamannya sudah dipindah.
        </p>

        <div className="mt-8 flex w-full flex-wrap justify-center gap-3">
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[linear-gradient(135deg,#5fcf4e,#17a463_55%,#0b8580)] px-5 font-semibold text-white shadow-[0_12px_24px_-14px_rgba(11,133,128,.9)] transition-transform hover:-translate-y-0.5">
            <ArrowLeft size={18} />Ke beranda
          </Link>
          <Link to="/app" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-2 bg-card px-5 font-semibold text-ink transition-colors hover:bg-paper-2">
            <Map size={18} />Buka denah kedai
          </Link>
        </div>
      </div>
    </main>
  );
}
