import { useId } from "react";
import { cx } from "../lib/format";

/* Logo Ordelia: cangkir dilihat dari atas.
   - piring tatakan bulat krem dengan bibir cangkir espresso (huruf "O"),
   - isi matcha latte dengan seni latte berbentuk daun (rosetta) putih susu,
   - gagang cangkir berwarna blush sebagai aksen ceria.
   Bentuk dasar lingkaran (bukan ubin persegi) agar langsung terbaca sebagai cangkir di ukuran favicon. */
export function LogoMark({ size = 36, className }: { size?: number; className?: string; invert?: boolean }) {
  const id = useId().replace(/:/g, "");
  const thin = size < 30;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={cx("shrink-0", className)} aria-hidden>
      <defs>
        <radialGradient id={`s${id}`} cx="20" cy="16" r="30" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#eef3e2" /></radialGradient>
        <radialGradient id={`c${id}`} cx="22" cy="20" r="16" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#e2f8d4" /><stop offset=".7" stopColor="#a6e58f" /><stop offset="1" stopColor="#2fbf71" /></radialGradient>
      </defs>
      {/* tatakan */}
      <circle cx="24" cy="24" r="23" fill={`url(#s${id})`} />
      <circle cx="24" cy="24" r="22.4" fill="none" stroke="#cfd8bd" strokeWidth=".8" />
      {/* pegangan cangkir */}
      <rect x="37.2" y="21.4" width="7" height="5.2" rx="2.6" fill="#e4566e" />
      {/* bibir cangkir + isi kopi susu */}
      <circle cx="23" cy="24" r="15" fill="#12804f" />
      <circle cx="23" cy="24" r={thin ? 11.6 : 12.4} fill={`url(#c${id})`} />
      {/* daun rosetta */}
      <path d="M23 15.4c4.6 2.6 6.4 6.2 5.6 9.6-.7 3-3 5.4-5.6 7.2-2.6-1.8-4.9-4.2-5.6-7.2-.8-3.4 1-7 5.6-9.6z" fill="#fffdf3" />
      {!thin && <path d="M23 17.6v13.2M23 21.2l-2.6-1.6M23 21.2l2.6-1.6M23 24.6l-3.4-2M23 24.6l3.4-2M23 28l-2.8-1.6M23 28l2.8-1.6" stroke="#5fcf4e" strokeWidth=".9" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

/** Logo lengkap: tanda cangkir + nama satu baris. Teks diberi tinggi baris tetap agar sejajar tengah dengan tanda. */
export function Logo({ className, invert, size = 38 }: { className?: string; invert?: boolean; size?: number }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} />
      <Wordmark invert={invert} />
    </span>
  );
}

/** Nama "Ordelia": serif tegas; titik di atas "i" diganti daun kecil berwarna blush. */
export function Wordmark({ invert, className }: { invert?: boolean; className?: string }) {
  return (
    <span className={cx("flex h-[1.2em] items-center font-display text-[1.6rem] tracking-[-0.01em] whitespace-nowrap", invert ? "text-[#fbfdf6]" : "text-[#0f5a3c]", className)}>
      <span className="leading-none">Ordel</span>
      <span className="relative leading-none">ı<span aria-hidden className={cx("absolute top-[0.02em] left-1/2 h-[0.2em] w-[0.14em] -translate-x-1/2 rotate-[24deg] rounded-full", invert ? "bg-[#f5a3b0]" : "bg-[#e4566e]")} /></span>
      <span className="leading-none">a</span>
    </span>
  );
}
