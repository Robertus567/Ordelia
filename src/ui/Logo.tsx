import { useId } from "react";
import { cx } from "../lib/format";

/* Logo Ordelia: piring dilihat dari atas.
   - lingkar piring terbuka di kanan atas = siklus pesanan (dicatat, dimasak, diantar, dibayar) yang terus berputar,
   - dari ujung lingkaran tumbuh sehelai daun = usaha kecil yang bertumbuh,
   - satu titik keemasan di tengah piring = sajian / pesanan itu sendiri.
   Tanpa ubin latar; satu bentuk tegas yang tetap terbaca di 16 px. */
export function LogoMark({ size = 36, className, invert }: { size?: number; className?: string; invert?: boolean }) {
  const id = useId().replace(/:/g, "");
  const ring = invert ? ["#3fc47a", "#5fd27e", "#86e08a"] : ["#0b5e43", "#12895a", "#1fae68"];
  const leaf = invert ? ["#86e08a", "#b8f09a"] : ["#1fae68", "#7ddc63"];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={cx("shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id={`r${id}`} x1="8" y1="42" x2="40" y2="12" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={ring[0]} /><stop offset=".6" stopColor={ring[1]} /><stop offset="1" stopColor={ring[2]} /></linearGradient>
        <linearGradient id={`l${id}`} x1="38" y1="21" x2="44" y2="4" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={leaf[0]} /><stop offset="1" stopColor={leaf[1]} /></linearGradient>
        <radialGradient id={`d${id}`} cx="22.8" cy="23.6" r="5.4" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ffe9a8" /><stop offset="1" stopColor="#ef9f2f" /></radialGradient>
      </defs>
      <g transform="translate(-3.2 2.2) translate(24 24) scale(.97) translate(-24 -24)">
        <path d="M38.49 21.12A15 15 0 1 1 26.6 10.23" fill="none" stroke={`url(#r${id})`} strokeWidth={size < 24 ? 6 : 5.2} strokeLinecap="round" />
        <path d="M35.98 21.79C34.5 14.6 37.4 8.4 44.2 3.4C46.2 10.4 44.6 16.6 41 20.45Z" fill={`url(#l${id})`} />
        {size >= 28 && <path d="M38.5 19.6C38.9 14.6 40.6 9.8 43.4 6" stroke="#fff" strokeOpacity=".8" strokeWidth=".9" strokeLinecap="round" fill="none" />}
        <circle cx="24" cy="25" r={size < 24 ? 5.4 : 4.6} fill={`url(#d${id})`} />
      </g>
    </svg>
  );
}

/** Logo lengkap: tanda cangkir + nama satu baris. Teks diberi tinggi baris tetap agar sejajar tengah dengan tanda. */
export function Logo({ className, invert, size = 38 }: { className?: string; invert?: boolean; size?: number }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <LogoMark size={size} invert={invert} />
      <Wordmark invert={invert} />
    </span>
  );
}

/** Nama "Ordelia": serif tegas, tanpa hiasan; jarak huruf sedikit dirapatkan. */
export function Wordmark({ invert, className }: { invert?: boolean; className?: string }) {
  return (
    <span className={cx("flex h-[1.2em] items-center font-display text-[1.6rem] leading-none tracking-[-0.015em] whitespace-nowrap", invert ? "text-[#fbf5e6]" : "text-[#0f3a28] dark:text-[#eaf6df]", className)}>Ordelia</span>
  );
}
