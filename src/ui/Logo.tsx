import { useId } from "react";
import { cx } from "../lib/format";

/* Logo Ordelia: cangkir dilihat dari atas.
   - piring tatakan bulat krem dengan bibir cangkir espresso (huruf "O"),
   - di dalamnya seni latte berbentuk daun (rosetta) berwarna sage: tanda tenang dan "rumahan",
   - satu titik karamel kecil di tepi sebagai pegangan cangkir.
   Bentuk dasar lingkaran (bukan ubin persegi) agar langsung terbaca sebagai cangkir di ukuran favicon. */
export function LogoMark({ size = 36, className }: { size?: number; className?: string; invert?: boolean }) {
  const id = useId().replace(/:/g, "");
  const thin = size < 30;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={cx("shrink-0", className)} aria-hidden>
      <defs>
        <radialGradient id={`s${id}`} cx="20" cy="16" r="30" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fffaf1" /><stop offset="1" stopColor="#ecdfcb" /></radialGradient>
        <radialGradient id={`c${id}`} cx="22" cy="20" r="16" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#f3e6d2" /><stop offset=".75" stopColor="#e4cfb1" /><stop offset="1" stopColor="#c9a582" /></radialGradient>
      </defs>
      {/* tatakan */}
      <circle cx="24" cy="24" r="23" fill={`url(#s${id})`} />
      <circle cx="24" cy="24" r="22.4" fill="none" stroke="#d5c7b3" strokeWidth=".8" />
      {/* pegangan cangkir */}
      <rect x="37.2" y="21.4" width="7" height="5.2" rx="2.6" fill="#3a2a20" />
      {/* bibir cangkir + isi kopi susu */}
      <circle cx="23" cy="24" r="15" fill="#3a2a20" />
      <circle cx="23" cy="24" r={thin ? 11.6 : 12.4} fill={`url(#c${id})`} />
      {/* daun rosetta */}
      <path d="M23 15.4c4.6 2.6 6.4 6.2 5.6 9.6-.7 3-3 5.4-5.6 7.2-2.6-1.8-4.9-4.2-5.6-7.2-.8-3.4 1-7 5.6-9.6z" fill="#3f5d4a" />
      {!thin && <path d="M23 17.6v13.2M23 21.2l-2.6-1.6M23 21.2l2.6-1.6M23 24.6l-3.4-2M23 24.6l3.4-2M23 28l-2.8-1.6M23 28l2.8-1.6" stroke="#e5ece3" strokeWidth=".9" strokeLinecap="round" fill="none" />}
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

/** Nama "Ordelia": serif lembut; titik di atas "i" diganti biji kopi kecil. */
export function Wordmark({ invert, className }: { invert?: boolean; className?: string }) {
  return (
    <span className={cx("flex h-[1.2em] items-center font-display text-[1.6rem] font-medium tracking-[-0.02em] whitespace-nowrap", invert ? "text-[#f6efe3]" : "text-[#3a2a20]", className)} style={{ fontVariationSettings: '"SOFT" 100, "opsz" 72' }}>
      <span className="leading-none">Ordel</span>
      <span className="relative leading-none">ı<span aria-hidden className={cx("absolute top-[0.02em] left-1/2 h-[0.2em] w-[0.14em] -translate-x-1/2 rotate-[24deg] rounded-full", invert ? "bg-[#a9c7ae]" : "bg-[#3f5d4a]")} /></span>
      <span className="leading-none">a</span>
    </span>
  );
}
