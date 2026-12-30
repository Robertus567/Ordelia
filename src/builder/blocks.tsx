import { Fragment, Suspense, lazy, useLayoutEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { Clock, MapPin, Phone, MessageCircle, ChevronDown, Star, ArrowRight, Flame, Navigation, HeartHandshake, UserPlus, ReceiptText, Gift, Sparkles, CalendarClock, Quote } from "lucide-react";
import type { Block, ContactItem, ContactPlatform, Cta, LinkTarget, SiteFont, SitePage, SiteTheme } from "../domain/types";
import type { PublicView, PublicMenu } from "../domain/public";
import { promoWhen, promoValueText } from "../domain/loyalty";
import { FoodArt } from "../ui/FoodArt";
import { cx, money } from "../lib/format";
import { SiteAccount } from "../guest/SiteAccount";
import { trNow, useLangKey } from "../ui/lang";

/* ===== Tema website kedai =====
   Setiap tema punya tiga warna: utama (tombol & harga), "pop" (aksen ceria), dan "sun" (sorotan hangat).
   Warna utama sudah diuji agar teks putih di atasnya dan harga di atas latar tetap terbaca. */
type Vars = { bg: string; surface: string; ink: string; muted: string; accent: string; accentInk: string; soft: string; line: string; brass: string; pop: string; popSoft: string; sun: string; sunSoft: string; grad: string };
export const THEMES: Record<SiteTheme, { name: string; desc: string; vars: Vars; serif: boolean; dark?: boolean }> = {
  calme: { name: "Kebun", desc: "Hijau segar, merah muda, dan kuning mentega", serif: true, vars: { bg: "#fbfcf6", surface: "#ffffff", ink: "#1d2a1f", muted: "#596657", accent: "#12804f", accentInk: "#ffffff", soft: "#e3f6e6", line: "#e3eadb", brass: "#d99a1e", pop: "#e4566e", popSoft: "#fde6ea", sun: "#f2b84b", sunSoft: "#fff3d1", grad: "linear-gradient(120deg,#4cc760 0%,#17a463 50%,#0b8580 100%)" } },
  latte: { name: "Latte", desc: "Krem susu, karamel, dan merah muda pudar", serif: true, vars: { bg: "#fcf7f1", surface: "#fffdfa", ink: "#2e2119", muted: "#6c5b4e", accent: "#9a5b34", accentInk: "#ffffff", soft: "#f4e6d5", line: "#ecdccb", brass: "#c88a3a", pop: "#d9707a", popSoft: "#fbe4e2", sun: "#e8b25c", sunSoft: "#fbefd8", grad: "linear-gradient(120deg,#c98a57 0%,#9a5b34 100%)" } },
  matcha: { name: "Matcha pekat", desc: "Hijau teh tua dengan sentuhan sakura", serif: true, vars: { bg: "#f1f7ec", surface: "#fbfdf8", ink: "#16261a", muted: "#4f6352", accent: "#2b6b37", accentInk: "#ffffff", soft: "#d9ebcf", line: "#d1e1c6", brass: "#b39a2f", pop: "#c4577a", popSoft: "#f6dde6", sun: "#e2c454", sunSoft: "#f6efcd", grad: "linear-gradient(120deg,#5a9e4f 0%,#2b6b37 100%)" } },
  espresso: { name: "Espresso", desc: "Gelap hangat untuk makan malam", serif: true, dark: true, vars: { bg: "#1b1714", surface: "#25201c", ink: "#f5ede2", muted: "#bfb0a0", accent: "#f0bd72", accentInk: "#1b1714", soft: "#2f2823", line: "#3b332c", brass: "#f0bd72", pop: "#f39a9a", popSoft: "#3b2828", sun: "#f5cd76", sunSoft: "#3a3021", grad: "linear-gradient(120deg,#f6d38e 0%,#e0a053 100%)" } },
  senja: { name: "Senja", desc: "Jingga matahari terbenam dan ungu lembut", serif: false, vars: { bg: "#fff8f2", surface: "#ffffff", ink: "#2b1a1a", muted: "#6c5552", accent: "#c4462a", accentInk: "#ffffff", soft: "#fde4d7", line: "#f3dccf", brass: "#e9a13b", pop: "#8a5cc8", popSoft: "#ece2f8", sun: "#f6c453", sunSoft: "#fff1cf", grad: "linear-gradient(120deg,#f08a4b 0%,#c4462a 100%)" } },
  linen: { name: "Linen", desc: "Putih bersih dengan biru laut", serif: false, vars: { bg: "#f7f8f6", surface: "#ffffff", ink: "#1c1e21", muted: "#5b6066", accent: "#2b5a88", accentInk: "#ffffff", soft: "#e3ecf5", line: "#e1e4e7", brass: "#b88a4a", pop: "#d0567a", popSoft: "#f8e1ea", sun: "#e6b84b", sunSoft: "#f8efd6", grad: "linear-gradient(120deg,#4c86bd 0%,#2b5a88 100%)" } },
};
export const themeOf = (t?: string): SiteTheme => (t && t in THEMES ? (t as SiteTheme) : "calme");

/* ===== Huruf: pasangan judul & isi ===== */
export const FONTS: Record<SiteFont, { name: string; desc: string; display: string; body: string }> = {
  klasik: { name: "Teduh", desc: "DM Serif Display + Nunito", display: '"DM Serif Display", Georgia, serif', body: '"Nunito Variable", ui-sans-serif, system-ui, sans-serif' },
  modern: { name: "Bistro", desc: "Fraunces hangat + Manrope rapi", display: '"Fraunces Variable", Georgia, serif', body: '"Manrope Variable", ui-sans-serif, system-ui, sans-serif' },
  anggun: { name: "Anggun", desc: "Cormorant tipis + DM Sans", display: '"Cormorant Variable", Garamond, Georgia, serif', body: '"DM Sans Variable", ui-sans-serif, system-ui, sans-serif' },
  hangat: { name: "Hangat", desc: "Playfair Display + Outfit", display: '"Playfair Display Variable", Georgia, serif', body: '"Outfit Variable", ui-sans-serif, system-ui, sans-serif' },
  bersih: { name: "Bersih", desc: "Manrope untuk judul dan isi", display: '"Manrope Variable", ui-sans-serif, system-ui, sans-serif', body: '"Manrope Variable", ui-sans-serif, system-ui, sans-serif' },
};
const HEAD_SCALE = { s: 0.86, m: 1, l: 1.14 } as const;
const HEAD_WEIGHT = { light: 400, regular: 500, bold: 700 } as const;
export const fontStyle = (site: { font?: SiteFont; headScale?: "s" | "m" | "l"; headWeight?: "light" | "regular" | "bold" }): CSSProperties => {
  const f = FONTS[site.font || "klasik"] || FONTS.klasik;
  return { ["--font-display" as any]: f.display, ["--font-sans" as any]: f.body, ["--s-hs" as any]: HEAD_SCALE[site.headScale || "m"], ["--s-hw" as any]: HEAD_WEIGHT[site.headWeight || "regular"] };
};
export const themeStyle = (t: SiteTheme): CSSProperties => ({
  ...Object.fromEntries(Object.entries(THEMES[themeOf(t)].vars).map(([k, v]) => [`--s-${k}`, v])),
  // aksen untuk teks kecil: dicampur dengan tinta supaya tetap terbaca (kontras ≥ 4.5:1) di semua tema
  ["--s-brassInk" as any]: "color-mix(in oklab, var(--s-brass) 62%, var(--s-ink))",
  ["--s-popInk" as any]: "color-mix(in oklab, var(--s-pop) 78%, var(--s-ink))",
}) as CSSProperties;

/* tiga warna bergiliran untuk kartu, nomor, dan stiker */
const TRIO = [
  { bg: "var(--s-soft)", fg: "var(--s-accent)" },
  { bg: "var(--s-popSoft)", fg: "var(--s-popInk)" },
  { bg: "var(--s-sunSoft)", fg: "var(--s-brassInk)" },
] as const;
const trio = (i: number) => TRIO[((i % 3) + 3) % 3];

/* ===== Tautan ===== */
export interface EditCtx { on: (blockId: string, path: string, value: string) => void; live?: (blockId: string, path: string, value: string) => void; begin?: () => void; focus?: (blockId: string, path: string) => void }
export interface LinkCtx { view: PublicView; base: string; onNav?: (pageId: string, blockId?: string) => void; edit?: EditCtx }
export function resolve(to: LinkTarget, c: LinkCtx): { href?: string; external?: boolean; label: string } {
  const pageOf = (id: string) => c.view.site.pages.find((p) => p.id === id);
  const wa = (c.view.settings.whatsapp || "").replace(/\D/g, "").replace(/^0/, "62");
  switch (to.kind) {
    case "page": { const p = pageOf(to.pageId); return { href: p ? `${c.base}${p.slug ? "/" + p.slug : ""}` : undefined, label: p ? `Halaman ${p.title}` : "Halaman terhapus" }; }
    case "section": { const p = pageOf(to.pageId); return { href: p ? `${c.base}${p.slug ? "/" + p.slug : ""}#${to.blockId}` : undefined, label: p ? `Bagian di ${p.title}` : "Bagian terhapus" }; }
    case "order": return { href: `/tamu/${c.view.id}`, label: "Halaman pesan online" };
    case "whatsapp": return { href: `https://wa.me/${wa}${to.text ? `?text=${encodeURIComponent(to.text)}` : ""}`, external: true, label: "Chat WhatsApp" };
    case "phone": return { href: `tel:${(c.view.settings.phone || "").replace(/\s/g, "")}`, label: "Telepon" };
    case "maps": return { href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.view.settings.name} ${c.view.settings.address} ${c.view.settings.city}`)}`, external: true, label: "Google Maps" };
    case "url": return { href: to.url || undefined, external: true, label: to.url };
    default: return { label: "Tanpa tautan" };
  }
}

/** Tautan umum (bukan tombol): halaman internal memakai onNav di editor. */
function Go({ to, c, className, children, label, href }: { to: LinkTarget; c: LinkCtx; className?: string; children: ReactNode; label?: string; href?: string }) {
  if (href) return <a href={c.edit ? undefined : href} aria-label={label} className={className}>{children}</a>;
  if (to.kind === "none") return <div className={className}>{children}</div>;
  const r = resolve(to, c);
  if (c.onNav && (to.kind === "page" || to.kind === "section")) return <button type="button" aria-label={label} className={cx("text-left", className)} onClick={() => c.onNav!(to.pageId, to.kind === "section" ? to.blockId : undefined)}>{children}</button>;
  if (!r.href) return <div className={className}>{children}</div>;
  return <a href={r.href} aria-label={label} className={className} target={r.external ? "_blank" : undefined} rel={r.external ? "noopener noreferrer" : undefined}>{children}</a>;
}

export function CtaButton({ cta, c, variant = "solid", className, href }: { cta?: Cta; c: LinkCtx; variant?: "solid" | "line" | "light" | "ghost"; className?: string; href?: string }) {
  if (!cta?.label || (cta.to.kind === "none" && !href)) return null;
  const cls = cx("group/cta inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2.5 text-center text-[0.95rem] font-bold transition-all duration-300 hover:-translate-y-0.5",
    variant === "solid" ? "bg-[var(--s-accent)] [background-image:var(--s-grad)] text-[var(--s-accentInk)] shadow-[0_14px_30px_-14px_var(--s-accent)] hover:shadow-[0_20px_40px_-14px_var(--s-accent)]"
      : variant === "light" ? "bg-[var(--s-surface)] text-[var(--s-ink)] shadow-[0_12px_30px_-16px_rgba(0,0,0,.45)]"
        : variant === "ghost" ? "min-h-0 px-0 py-0 text-[var(--s-accent)] underline decoration-[var(--s-pop)] decoration-2 underline-offset-[6px] hover:translate-y-0"
          : "border-2 border-[var(--s-line)] bg-[var(--s-surface)] text-[var(--s-ink)] hover:border-[var(--s-accent)]", className);
  return <Go to={cta.to} c={c} href={href} className={cls}>{cta.label}{variant !== "ghost" && <ArrowRight size={16} className="shrink-0 transition-transform group-hover/cta:translate-x-1" />}</Go>;
}

/* kata berstrip ("terburu-buru") tidak boleh terpotong di akhir baris judul */
function keepWords(t: string): ReactNode {
  if (!t.includes("-")) return t;
  return t.split(/(\s+)/).map((w, i) => (w.includes("-") ? <span key={i} className="whitespace-nowrap">{w}</span> : <Fragment key={i}>{w}</Fragment>));
}

/* ===== Teks yang bisa diubah langsung di kanvas (tersambung ke panel samping) ===== */
const getAt = (o: any, path: string) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);
export function Ed({ c, b, k, as: Tag = "span", className, multiline, ph }: { c: LinkCtx; b: Block; k: string; as?: ElementType; className?: string; multiline?: boolean; ph?: string }) {
  const v: string = getAt(b.props, k) ?? "";
  const ref = useRef<HTMLElement>(null);
  const orig = useRef(v);
  // mode EN: teks bawaan yang ada di kamus ditampilkan dalam bahasa Inggris. Saat kolom diketik, teks aslinya
  // dikembalikan supaya yang tersimpan tetap isi milik pemilik, bukan hasil terjemahan.
  const lang = useLangKey();
  const shown = (t: string) => trNow(t);
  // isi teks dikelola langsung (bukan oleh React) agar kursor tidak meloncat saat mengetik
  useLayoutEffect(() => { const el = ref.current; if (!el || !c.edit || document.activeElement === el) return; const t = shown(v); if (el.innerText !== t) el.innerText = t; }, [v, c.edit, lang]);
  if (!c.edit) return v ? <Tag className={className}>{keepWords(shown(v))}</Tag> : null;
  const ed = c.edit;
  const read = (el: HTMLElement) => el.innerText.replace(/\u00a0/g, " ").replace(/\n$/, "");
  return (
    <Tag ref={ref} className={cx(className, "cursor-text rounded-[6px] outline-none transition-[background,box-shadow] hover:bg-[var(--s-sun)]/15 focus:bg-[var(--s-sun)]/15 focus:shadow-[0_0_0_2px_var(--s-sun)] empty:before:opacity-45 empty:before:content-[attr(data-ph)]")}
      contentEditable suppressContentEditableWarning spellCheck={false} data-ph={ph || "Ketik di sini…"} data-field={k} role="textbox" aria-label={ph || k} aria-multiline={!!multiline}
      onClick={(e: React.MouseEvent) => { e.stopPropagation(); e.preventDefault(); }}
      onFocus={(e: React.FocusEvent<HTMLElement>) => { orig.current = v; if (e.currentTarget.innerText !== v) e.currentTarget.innerText = v; ed.begin?.(); ed.focus?.(b.id, k); }}
      onInput={(e: React.FormEvent<HTMLElement>) => (ed.live || ed.on)(b.id, k, read(e.currentTarget))}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === "Enter" && (!multiline || e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.blur(); }
        if (e.key === "Escape") { e.currentTarget.innerText = orig.current; (ed.live || ed.on)(b.id, k, orig.current); e.currentTarget.blur(); }
      }}
      onPaste={(e: React.ClipboardEvent) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
      onBlur={(e: React.FocusEvent<HTMLElement>) => { const el = e.currentTarget; const t = read(el).trim(); if (t !== v) (ed.live || ed.on)(b.id, k, t); const d = shown(t); if (el.innerText !== d) el.innerText = d; }} />
  );
}

/* ===== Kerangka ===== */
type Tone = "plain" | "tint" | "surface";
const Wrap = ({ id, children, tone = "plain", className }: { id: string; children: ReactNode; tone?: Tone; className?: string }) => (
  <section id={id} className={cx("relative scroll-mt-24 px-5 py-16 @3xl:px-8 @3xl:py-24", tone === "surface" && "bg-[var(--s-surface)]", className)}>
    {tone === "tint" && <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,var(--s-soft)_0%,var(--s-bg)_45%,var(--s-sunSoft)_100%)] opacity-80" />}
    <div className="relative mx-auto max-w-6xl">{children}</div>
  </section>
);
/** Stiker kecil di atas judul: pil berwarna dengan titik. */
function Sticker({ c, b, k, center }: { c: LinkCtx; b: Block; k: string; center?: boolean }) {
  if (!b.props[k] && !c.edit) return null;
  return (
    <div className={cx("mb-4 flex", center && "justify-center")}>
      <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-[var(--s-popSoft)] px-3.5 py-1.5 text-[0.8rem] font-bold text-[var(--s-popInk)]">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-[var(--s-pop)]" />
        <Ed c={c} b={b} k={k} className="min-w-0" ph="Teks kecil" />
      </span>
    </div>
  );
}
const h2Cls = (serif: boolean) => cx("text-balance text-[length:calc(1.9rem*var(--s-hs,1))] leading-[1.1] @3xl:text-[length:calc(2.7rem*var(--s-hs,1))]", serif ? "font-display" : "font-sans font-extrabold tracking-[-0.02em]");
function Head({ b, c, serif, center, titleKey = "title", textKey, ph }: { b: Block; c: LinkCtx; serif: boolean; center?: boolean; titleKey?: string; textKey?: string; ph?: string }) {
  return (
    <div className={cx("max-w-2xl", center && "mx-auto text-center")}>
      <Sticker c={c} b={b} k="eyebrow" center={center} />
      <Ed c={c} b={b} k={titleKey} as="h2" className={cx(h2Cls(serif), "block")} ph={ph || "Judul bagian"} />
      {textKey && <Ed c={c} b={b} k={textKey} as="p" multiline className="mt-4 block text-pretty text-[1.0625rem] leading-relaxed text-[var(--s-muted)]" ph="Keterangan singkat" />}
    </div>
  );
}

/* ===== Kartu kontak per platform ===== */
export const PLATFORMS: Record<ContactPlatform, { label: string; auto?: LinkTarget; ph: string; color: string }> = {
  lokasi: { label: "Lokasi", auto: { kind: "maps" }, ph: "Alamat atau patokan", color: "#e4566e" },
  whatsapp: { label: "WhatsApp", auto: { kind: "whatsapp" }, ph: "0812 …", color: "#1fa855" },
  telepon: { label: "Telepon", auto: { kind: "phone" }, ph: "024 …", color: "#3b7dd8" },
  instagram: { label: "Instagram", ph: "@namaresto", color: "#d6417d" },
  facebook: { label: "Facebook", ph: "Nama halaman", color: "#2f63c9" },
  tiktok: { label: "TikTok", ph: "@namaresto", color: "#1d1d1f" },
  youtube: { label: "YouTube", ph: "Nama kanal", color: "#d93025" },
  x: { label: "X", ph: "@namaresto", color: "#1d1d1f" },
};
export function PlatformIcon({ p, size = 20 }: { p: ContactPlatform; size?: number }) {
  const s = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (p) {
    case "lokasi": return <MapPin size={size} />;
    case "whatsapp": return <MessageCircle size={size} />;
    case "telepon": return <Phone size={size} />;
    case "instagram": return <svg {...s}><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" /></svg>;
    case "facebook": return <svg {...s}><path d="M14.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4A21 21 0 0 0 15.4 4c-2.3 0-3.9 1.4-3.9 4v2.5H9v3h2.5V21" /></svg>;
    case "tiktok": return <svg {...s}><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" /><path d="M14 3c.4 2.6 2.2 4.4 5 4.6" /></svg>;
    case "youtube": return <svg {...s}><rect x="2.5" y="5.5" width="19" height="13" rx="4" /><path d="M10.5 9.3v5.4l4.6-2.7z" fill="currentColor" stroke="none" /></svg>;
    case "x": return <svg {...s}><path d="M4 4l16 16M20 4L4 20" /></svg>;
  }
}
export function contactTarget(it: ContactItem): LinkTarget { return it.to?.kind && it.to.kind !== "none" ? it.to : PLATFORMS[it.platform]?.auto || { kind: "none" }; }
export function defaultContacts(): ContactItem[] {
  return [
    { platform: "lokasi", text: "", to: { kind: "maps" } },
    { platform: "whatsapp", text: "", to: { kind: "whatsapp" } },
    { platform: "instagram", text: "@rumahmakan", to: { kind: "url", url: "https://instagram.com/" } },
  ];
}

/* ===== Blok ===== */
export function BlockView({ b, c, theme, page }: { b: Block; c: LinkCtx; theme: SiteTheme; page: SitePage }) {
  const serif = THEMES[themeOf(theme)].serif;
  void page;
  const P = { b, c, serif };
  switch (b.type) {
    case "hero": return <Hero {...P} />;
    case "signature": return <Signature {...P} />;
    case "menu": return <MenuBlock {...P} />;
    case "about": return <About {...P} />;
    case "hours": return <Hours {...P} />;
    case "location": return <Location {...P} />;
    case "reviews": return <Reviews {...P} />;
    case "faq": return <Faq {...P} />;
    case "loyalty": return <Loyalty {...P} />;
    case "virtual":
      return (
        <Wrap id={b.id} tone="tint">
          <div className="mb-10"><Head b={b} c={c} serif={serif} textKey="text" ph="Kedai virtual" /></div>
          <div className="rounded-[34px] bg-[var(--s-surface)] p-2 shadow-[0_30px_70px_-40px_rgba(0,0,0,.45)] ring-1 ring-[var(--s-line)] @3xl:p-3">
            <Suspense fallback={<div className="grid aspect-[16/9] place-items-center rounded-[28px] bg-[var(--s-soft)] text-[var(--s-muted)]">Memuat ruang 3D…</div>}>
              <Virtual3D view={c.view} live={!c.edit} />
            </Suspense>
          </div>
        </Wrap>
      );
    case "text":
      return (
        <Wrap id={b.id}>
          <div className="mx-auto max-w-3xl text-center">
            <Head b={b} c={c} serif={serif} textKey="text" center />
            {b.props.button?.label && <div className="mt-8 flex justify-center"><CtaButton cta={b.props.button} c={c} /></div>}
          </div>
        </Wrap>
      );
  }
  return null;
}
type BP = { b: Block; c: LinkCtx; serif: boolean };
const disp = (serif: boolean) => (serif ? "font-display" : "font-sans font-extrabold tracking-[-0.01em]");
const pick = (menu: PublicMenu[], ids?: string[]) => (ids || []).map((id) => menu.find((m) => m.id === id)).filter(Boolean) as PublicMenu[];

/* --- Sambutan: judul di tengah, lalu meja saji kayu dengan tiga piring (utama di tengah, dua andalan di sisi),
       jam buka & kota tergantung sebagai label dari tepi meja --- */
function Hero({ b, c, serif }: BP) {
  const p = b.props, s = c.view.settings, menu = c.view.menu;
  const feat = menu.filter((m) => m.featured);
  const fav = feat[0] || menu[0];
  const sides = (feat.length > 1 ? feat : menu).filter((m) => m.id !== fav?.id).slice(0, 2);
  return (
    <section id={b.id} className="relative overflow-hidden px-5 pt-12 pb-10 text-center @3xl:px-8 @3xl:pt-20">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[70%] bg-[radial-gradient(60%_70%_at_50%_0%,var(--s-soft),transparent_70%)]" />
      <div className="relative mx-auto max-w-4xl">
        <div className="flex justify-center"><Sticker c={c} b={b} k="eyebrow" center /></div>
        <Ed c={c} b={b} k="title" as="h1" multiline className={cx("mx-auto block max-w-[18ch] text-balance text-[length:calc(2.5rem*var(--s-hs,1))] leading-[1.04] @3xl:text-[length:calc(4.2rem*var(--s-hs,1))]", disp(serif))} ph="Judul utama" />
        <Ed c={c} b={b} k="text" as="p" multiline className="mx-auto mt-5 block max-w-[56ch] text-pretty text-[1.0625rem] leading-relaxed text-[var(--s-muted)] @3xl:text-[1.15rem]" ph="Kalimat pembuka" />
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3"><CtaButton cta={p.primary} c={c} /><CtaButton cta={p.secondary} c={c} variant="line" /></div>
      </div>
      {/* meja saji */}
      <div className="relative mx-auto mt-12 max-w-5xl">
        <div className="relative z-10 flex items-end justify-center gap-[3%] px-2">
          {sides[0] && <figure className="mb-3 hidden w-[24%] max-w-[210px] -rotate-6 @2xl:block">
            <div className="grid aspect-square place-items-center rounded-full bg-[var(--s-surface)] p-[8%] shadow-[0_26px_40px_-26px_rgba(0,0,0,.55)] ring-[6px] ring-[var(--s-sunSoft)]"><FoodArt art={sides[0].art} photo={sides[0].photo} size={170} className="size-full" /></div>
            <figcaption className="mt-2 truncate text-[0.85rem] font-bold">{sides[0].name}</figcaption>
          </figure>}
          <figure className="relative w-[78%] max-w-[360px] @2xl:w-[38%]">
            <div className="grid aspect-square place-items-center overflow-hidden rounded-full bg-[var(--s-surface)] p-[7%] shadow-[0_40px_60px_-34px_rgba(0,0,0,.6)] ring-[10px] ring-[var(--s-soft)]">
              {p.photo ? <img src={p.photo} alt="" className="size-full rounded-full object-cover" /> : <FoodArt art={p.art || fav?.art || "rice-plate"} size={300} className="size-full" />}
            </div>
            {fav && <figcaption className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[var(--s-pop)] px-3.5 py-1.5 text-[0.8rem] font-extrabold whitespace-nowrap text-white shadow-[0_12px_26px_-12px_var(--s-pop)]"><Star size={13} className="fill-current" />Favorit: {fav.name}</figcaption>}
          </figure>
          {sides[1] && <figure className="mb-3 hidden w-[24%] max-w-[210px] rotate-6 @2xl:block">
            <div className="grid aspect-square place-items-center rounded-full bg-[var(--s-surface)] p-[8%] shadow-[0_26px_40px_-26px_rgba(0,0,0,.55)] ring-[6px] ring-[var(--s-popSoft)]"><FoodArt art={sides[1].art} photo={sides[1].photo} size={170} className="size-full" /></div>
            <figcaption className="mt-2 truncate text-[0.85rem] font-bold">{sides[1].name}</figcaption>
          </figure>}
        </div>
        {/* papan meja kayu */}
        <div aria-hidden className="relative -mt-10 h-14 rounded-[18px] bg-[linear-gradient(#d9a066,#b97c45)] shadow-[0_18px_30px_-18px_rgba(90,50,10,.7)] [background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.08)_0_2px,transparent_2px_90px),linear-gradient(#d9a066,#b97c45)]" />
        {/* label tergantung */}
        <div className="flex flex-wrap justify-center gap-2 @md:gap-6 @3xl:gap-16">
          {[{ icon: <Clock size={15} />, t: todayHours(s), bg: "var(--s-sun)", fg: "#3a2a00" }, ...(s.city ? [{ icon: <MapPin size={15} />, t: s.city, bg: "var(--s-surface)", fg: "var(--s-ink)" }] : [])].map((x, i) => (
            <span key={i} className={cx("flex flex-col items-center", i ? "rotate-3" : "-rotate-3")}>
              <span aria-hidden className="h-5 w-px bg-[var(--s-muted)]/60" />
              <span className="inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-[0.78rem] font-bold whitespace-nowrap @md:gap-2 @md:px-3.5 @md:py-2 @md:text-[0.875rem] shadow-[0_10px_20px_-12px_rgba(0,0,0,.5)] ring-1 ring-black/5" style={{ background: x.bg, color: x.fg }}>{x.icon}{x.t}</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --- Menu andalan: daftar peringkat zigzag, piring menyembul keluar kartu, nomor besar, label harga tergantung --- */
function Signature({ b, c, serif }: BP) {
  const p = b.props, menu = c.view.menu;
  const auto = (menu.filter((m) => m.featured).length ? menu.filter((m) => m.featured) : menu.slice().sort((a, x) => x.price - a.price)).slice(0, p.count || 3);
  const list = p.mode === "manual" ? pick(menu, p.ids) : auto;
  return (
    <Wrap id={b.id}>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6"><Head b={b} c={c} serif={serif} /><CtaButton cta={p.cta} c={c} variant="line" /></div>
      {list.length ? (
        <ol className="grid gap-8 @3xl:gap-6">
          {list.map((m, i) => { const flip = i % 2 === 1; return (
            <li key={m.id} className={cx("group relative flex flex-col items-center gap-4 rounded-[34px] px-5 pt-5 pb-6 @2xl:flex-row @2xl:gap-8 @2xl:py-6", flip ? "@2xl:flex-row-reverse @2xl:pl-10 @2xl:pr-6 @3xl:ml-[8%]" : "@2xl:pr-10 @2xl:pl-6 @3xl:mr-[8%]")} style={{ background: trio(i).bg }}>
              <span aria-hidden className={cx("pointer-events-none absolute top-2 hidden font-display text-[7rem] leading-none opacity-25 @2xl:block", flip ? "left-5" : "right-5")} style={{ color: trio(i).fg }}>{String(i + 1).padStart(2, "0")}</span>
              <div className="relative shrink-0">
                <div className="grid size-[170px] place-items-center rounded-full bg-[var(--s-surface)] p-3 shadow-[0_24px_40px_-24px_rgba(0,0,0,.55)] @2xl:size-[190px]">
                  <FoodArt art={m.art} photo={m.photo} size={160} className={cx("transition-transform duration-700 group-hover:rotate-12", m.portions <= 0 && "grayscale")} />
                </div>
                {m.portions <= 0 && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-[var(--s-ink)] px-3 py-1 text-[0.75rem] font-bold whitespace-nowrap text-[var(--s-bg)]">Habis hari ini</span>}
              </div>
              <div className={cx("relative min-w-0 flex-1 text-center", flip ? "@2xl:text-right" : "@2xl:text-left")}>
                <p className="text-[0.78rem] font-extrabold tracking-[0.18em] uppercase" style={{ color: trio(i).fg }}>Andalan no. {i + 1}</p>
                <h3 className={cx("mt-1 text-[1.6rem] leading-tight @3xl:text-[1.9rem]", disp(serif))}>{m.name}</h3>
                <p className="mt-2 text-[0.98rem] leading-relaxed text-[var(--s-muted)]">{m.desc}</p>
                <div className={cx("mt-4 flex flex-wrap items-center justify-center gap-3", flip ? "@2xl:justify-end" : "@2xl:justify-start")}>
                  <span className="relative inline-flex items-center rounded-[10px] bg-[var(--s-surface)] py-1.5 pr-3.5 pl-6 text-[1rem] font-extrabold shadow-[0_8px_18px_-10px_rgba(0,0,0,.5)] num [clip-path:polygon(14px_0,100%_0,100%_100%,14px_100%,0_50%)]"><span aria-hidden className="absolute left-[16px] size-1.5 rounded-full bg-[var(--s-muted)]/50" />{money(m.price)}</span>
                  {m.spicy > 0 && <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--s-surface)] px-2.5 py-1 text-[#d0362b]" aria-label={`Pedas ${m.spicy}`}>{Array.from({ length: m.spicy }).map((_, k) => <Flame key={k} size={13} />)}</span>}
                </div>
              </div>
            </li>
          ); })}
        </ol>
      ) : <EmptyNote c={c}>Pilih hidangan di panel samping.</EmptyNote>}
    </Wrap>
  );
}

/* --- Daftar menu: pil kategori di atas, lalu kartu kategori dengan baris menu --- */
function MenuBlock({ b, c, serif }: BP) {
  const p = b.props, menu = c.view.menu;
  const base = p.mode === "manual" ? pick(menu, p.ids) : menu;
  const shown = base.filter((m) => p.showSoldOut || m.portions > 0);
  const cats = [...new Set(shown.map((m) => m.category))];
  const [cat, setCat] = useState<string>("");
  const list = cat ? cats.filter((x) => x === cat) : cats;
  return (
    <Wrap id={b.id}>
      {(p.title || p.eyebrow || c.edit) && <div className="mb-10"><Head b={b} c={c} serif={serif} center ph="Judul (opsional)" /></div>}
      {cats.length > 1 && (
        <div className="mb-8 flex flex-wrap justify-center gap-2" role="group" aria-label="Saring kategori">
          {["", ...cats].map((x, i) => (
            <button key={x || "semua"} type="button" aria-pressed={cat === x} onClick={() => setCat(x)}
              className={cx("rounded-full px-4 py-2 text-[0.875rem] font-bold transition-colors", cat === x ? "bg-[var(--s-accent)] [background-image:var(--s-grad)] text-[var(--s-accentInk)]" : "bg-[var(--s-surface)] text-[var(--s-ink)] ring-1 ring-[var(--s-line)] hover:ring-[var(--s-accent)]")}>
              {x ? <span className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: trio(i - 1).fg }} />{x}</span> : "Semua"}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10">
        {list.map((ct) => { const i = cats.indexOf(ct); const items = shown.filter((m) => m.category === ct); return (
          <div key={ct} className="grid grid-cols-[minmax(0,1fr)] gap-5 @3xl:grid-cols-[200px_minmax(0,1fr)] @3xl:gap-8">
            <h3 className={cx("flex items-center gap-3 self-start text-[1.5rem] leading-tight @3xl:sticky @3xl:top-24 @3xl:flex-col @3xl:items-start", disp(serif))}>
              <span className="grid h-12 min-w-12 place-items-center rounded-full px-3 font-sans text-[1.05rem] font-extrabold" style={{ background: trio(i).bg, color: trio(i).fg }}>{items.length}</span>
              <span className="min-w-0">{ct}<span aria-hidden className="mt-2 hidden h-1.5 w-12 rounded-full @3xl:block" style={{ background: trio(i).fg }} /></span>
            </h3>
            <ul className="grid gap-x-4 gap-y-10 pt-8 @md:grid-cols-2 @4xl:grid-cols-3">
              {items.map((m) => (
                <li key={m.id} className={cx("relative flex flex-col rounded-[24px] bg-[var(--s-surface)] px-4 pt-14 pb-4 text-center ring-1 ring-[var(--s-line)]", m.portions <= 0 && "opacity-60")}>
                  <span className="absolute -top-8 left-1/2 grid size-[84px] -translate-x-1/2 place-items-center rounded-full bg-[var(--s-surface)] shadow-[0_14px_24px_-14px_rgba(0,0,0,.5)] ring-4" style={{ ["--tw-ring-color" as any]: trio(i).bg }}><FoodArt art={m.art} photo={m.photo} size={70} className={m.portions <= 0 ? "grayscale" : ""} /></span>
                  <p className={cx("text-[1.1rem] leading-snug", disp(serif))}>{m.name}{m.spicy > 0 && <span className="ml-1 inline-flex align-middle text-[#d0362b]" aria-label={`Pedas ${m.spicy}`}>{Array.from({ length: m.spicy }).map((_, k) => <Flame key={k} size={12} />)}</span>}</p>
                  <p className="mt-1 line-clamp-3 flex-1 text-[0.875rem] leading-relaxed text-[var(--s-muted)]">{m.desc}</p>
                  <p className="mt-3 border-t border-dashed border-[var(--s-line)] pt-2.5 text-[1rem] font-extrabold num" style={{ color: trio(i).fg }}>{m.portions <= 0 ? "Habis hari ini" : money(m.price)}</p>
                </li>
              ))}
            </ul>
          </div>
        ); })}
      </div>
      {!shown.length && <EmptyNote c={c}>Belum ada menu yang ditampilkan.</EmptyNote>}
      {p.showOrderBar !== false && (
        <div className="mt-10 flex flex-wrap items-center gap-4 rounded-[30px] bg-[linear-gradient(120deg,var(--s-soft),var(--s-sunSoft))] px-6 py-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--s-surface)] text-[var(--s-accent)]"><ReceiptText size={20} /></span>
          <p className="min-w-[14rem] flex-1 text-[0.98rem] font-semibold">Sudah di kedai? Pindai kode di meja dan pesan langsung dari HP.</p>
          <CtaButton cta={{ label: "Pesan dari meja", to: { kind: "order" } }} c={c} />
        </div>
      )}
    </Wrap>
  );
}

/* --- Cerita usaha: halaman buku catatan bergaris dengan pita penanda, angka sebagai cap bundar di kaki halaman --- */
function About({ b, c, serif }: BP) {
  const p = b.props;
  const stats = [1, 2, 3].filter((k) => p[`stat${k}`] || c.edit);
  return (
    <Wrap id={b.id} tone="tint">
      <div className="relative mx-auto max-w-3xl">
        <div className="relative rounded-[10px_28px_28px_10px] bg-[var(--s-surface)] py-9 pr-6 pl-12 shadow-[0_30px_60px_-40px_rgba(0,0,0,.6),inset_10px_0_0_var(--s-soft)] ring-1 ring-[var(--s-line)] @3xl:py-12 @3xl:pr-12 @3xl:pl-20 [background-image:repeating-linear-gradient(transparent_0_31px,var(--s-line)_31px_32px)] [background-position:0_10px]">
          <span aria-hidden className="absolute -top-2 right-10 h-16 w-7 bg-[var(--s-pop)] [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)]" />
          <span aria-hidden className="absolute inset-y-6 left-5 flex flex-col justify-around @3xl:left-8">{Array.from({ length: 6 }).map((_, i) => <span key={i} className="size-3 rounded-full bg-[var(--s-bg)] shadow-[inset_0_1px_2px_rgba(0,0,0,.25)]" />)}</span>
          <Head b={b} c={c} serif={serif} />
          <Ed c={c} b={b} k="text" as="p" multiline className="mt-4 block text-pretty text-[1.0625rem] leading-[32px] text-[var(--s-muted)]" ph="Cerita usaha" />
        </div>
        {!!stats.length && (
          <dl className="relative -mt-6 flex flex-wrap justify-center gap-2 px-2 @md:gap-4 @3xl:-mt-10 @3xl:gap-8">
            {stats.map((k, i) => (
              <div key={k} className={cx("grid size-[104px] place-items-center rounded-full border-[3px] border-double text-center shadow-[0_16px_30px_-20px_rgba(0,0,0,.5)] @md:size-[132px] @3xl:size-[148px]", i === 0 ? "-rotate-6" : i === 1 ? "rotate-3" : "-rotate-2")} style={{ background: trio(i).bg, color: trio(i).fg, borderColor: trio(i).fg }}>
                <span className="px-3">
                  <dd className={cx("block text-[1.15rem] leading-none @md:text-[1.5rem]", disp(serif))}><Ed c={c} b={b} k={`stat${k}`} className="block" ph="Angka" /></dd>
                  <dt className="mt-1 text-[0.6rem] leading-tight font-extrabold tracking-wide uppercase @md:mt-1.5 @md:text-[0.75rem]"><Ed c={c} b={b} k={`stat${k}Label`} className="block" ph="Keterangan" /></dt>
                </span>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Wrap>
  );
}

/* --- Jam buka: kartu status + ubin per hari --- */
function Hours({ b, c, serif }: BP) {
  const p = b.props, s = c.view.settings;
  const idx = (new Date().getDay() + 6) % 7;
  const manual = p.mode === "manual" && p.rows?.length;
  const rows: { day: string; open: string; close: string; closed?: boolean }[] = manual ? p.rows : s.hours;
  return (
    <Wrap id={b.id}>
      <div className="grid items-start gap-10 @4xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        <div>
          <Head b={b} c={c} serif={serif} ph="Jam buka" />
          <p className="mt-6 inline-flex items-center gap-2.5 rounded-full bg-[var(--s-soft)] px-4 py-2 text-[0.9rem] font-bold text-[var(--s-accent)]"><span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-50" /><span className="relative inline-flex size-2.5 rounded-full bg-current" /></span>{todayHours(s)}</p>
          {(p.note || c.edit) && <Ed c={c} b={b} k="note" as="p" multiline className="mt-4 block max-w-sm text-[0.9375rem] text-[var(--s-muted)]" ph="Catatan (mis. tutup saat Idulfitri)" />}
        </div>
        <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-4">
          {rows.map((h, i) => { const today = i === idx && !manual; return (
            <li key={h.day + i} className={cx("rounded-[22px] p-4", today ? "bg-[var(--s-accent)] [background-image:var(--s-grad)] text-[var(--s-accentInk)] shadow-[0_18px_40px_-22px_var(--s-accent)]" : "bg-[var(--s-surface)] ring-1 ring-[var(--s-line)]")}>
              <span className="block text-[0.95rem] font-extrabold">{h.day}</span>
              {today && <span className="mt-0.5 block text-[0.72rem] font-bold uppercase opacity-90">Hari ini</span>}
              <span className={cx("mt-2 block text-[0.9rem] num", !today && h.closed && "text-[var(--s-muted)]")}>{h.closed ? "Tutup" : `${h.open}–${h.close}`}</span>
            </li>
          ); })}
        </ul>
      </div>
    </Wrap>
  );
}

/* --- Lokasi & kontak: tiket alamat + tombol kontak berwarna khas tiap platform --- */
function Location({ b, c, serif }: BP) {
  const p = b.props, s = c.view.settings;
  const items: ContactItem[] = (p.items?.length ? p.items : defaultContacts()).filter((it: ContactItem) => it.platform !== "lokasi");
  const textOf = (it: ContactItem) => it.text || (it.platform === "whatsapp" ? s.whatsapp : it.platform === "telepon" ? s.phone : PLATFORMS[it.platform].label);
  const addr = (p.items || []).find((it: ContactItem) => it.platform === "lokasi")?.text || `${s.address}, ${s.city}`;
  return (
    <Wrap id={b.id} tone="tint">
      <div className="mb-10"><Head b={b} c={c} serif={serif} ph="Lokasi & kontak" /></div>
      {/* kartu pos: alamat di kiri, perangko kontak di kanan */}
      <div className="relative grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[22px] bg-[var(--s-surface)] shadow-[0_30px_60px_-40px_rgba(0,0,0,.6)] ring-1 ring-[var(--s-line)] @3xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <span aria-hidden className="absolute inset-x-0 top-0 h-2 [background:repeating-linear-gradient(135deg,var(--s-pop)_0_14px,var(--s-surface)_14px_22px,var(--s-accent)_22px_36px,var(--s-surface)_36px_44px)]" />
        <div className="relative p-7 pt-9 @3xl:p-10 @3xl:pt-12">
          <p className="text-[0.75rem] font-extrabold tracking-[0.24em] text-[var(--s-muted)] uppercase">Kirim tamu ke</p>
          <p className={cx("mt-3 text-balance text-[1.5rem] leading-snug @3xl:text-[1.85rem]", disp(serif))}>{addr}</p>
          <div aria-hidden className="mt-4 grid gap-3">{[0, 1].map((i) => <span key={i} className="h-px bg-[var(--s-line)]" />)}</div>
          {(p.note || c.edit) && <Ed c={c} b={b} k="note" as="p" multiline className="mt-4 block text-[0.9375rem] leading-relaxed text-[var(--s-muted)] italic" ph="Petunjuk arah, patokan, info parkir" />}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Go to={{ kind: "maps" }} c={c} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--s-accent)] [background-image:var(--s-grad)] px-6 text-[0.92rem] font-bold text-[var(--s-accentInk)] transition-transform hover:-translate-y-0.5"><Navigation size={16} />Petunjuk arah</Go>
            <span className="inline-flex items-center gap-2 text-[0.85rem] font-semibold text-[var(--s-muted)]"><Clock size={14} />{todayHours(s)}</span>
          </div>
          {/* cap pos */}
          <span aria-hidden className="pointer-events-none absolute right-6 bottom-6 hidden size-24 -rotate-12 place-items-center rounded-full border-2 border-dashed border-[var(--s-pop)]/50 text-center text-[0.62rem] leading-tight font-extrabold tracking-[0.14em] text-[var(--s-pop)]/70 uppercase @xl:grid">{(s.city || "Kota").slice(0, 14)}<br />★<br />{s.name.slice(0, 14)}</span>
        </div>
        <div className="border-t-2 border-dashed border-[var(--s-line)] p-6 @3xl:border-t-0 @3xl:border-l-2 @3xl:p-8">
          <ul className="grid grid-cols-2 gap-3 @xl:grid-cols-3 @3xl:grid-cols-2">
            {items.map((it, i) => (
              <li key={i} className={i % 2 ? "rotate-1" : "-rotate-1"}>
                <Go to={contactTarget(it)} c={c} label={`${PLATFORMS[it.platform]?.label}: ${textOf(it)}`} className="group flex h-full flex-col items-center gap-2 rounded-[4px] border-[3px] border-dotted border-[var(--s-line)] bg-[var(--s-surface)] p-2 text-center shadow-[0_8px_16px_-12px_rgba(0,0,0,.45)] transition-transform hover:-translate-y-1 hover:rotate-0">
                  <span className="grid w-full place-items-center rounded-[6px] py-3 text-white" style={{ background: PLATFORMS[it.platform]?.color }}><PlatformIcon p={it.platform} size={24} /></span>
                  <span className="text-[0.72rem] font-bold text-[var(--s-muted)]">{PLATFORMS[it.platform]?.label}</span>
                  <span className="w-full truncate text-[0.82rem] font-extrabold">{textOf(it)}</span>
                </Go>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Wrap>
  );
}

/* --- Ulasan: catatan tempel berwarna yang sedikit miring --- */
function Reviews({ b, c, serif }: BP) {
  const items = b.props.items || [];
  return (
    <Wrap id={b.id}>
      <Head b={b} c={c} serif={serif} center ph="Kata tamu" />
      <div className="mt-12 grid gap-6 @3xl:grid-cols-3">{items.map((r: any, i: number) => (
        <figure key={i} className={cx("flex flex-col rounded-[28px] p-7 transition-transform duration-500 hover:rotate-0", i % 3 === 0 ? "@3xl:-rotate-1" : i % 3 === 1 ? "@3xl:rotate-1 @3xl:translate-y-3" : "@3xl:-rotate-[0.6deg]")} style={{ background: trio(i).bg }}>
          <div className="flex gap-0.5 text-[var(--s-sun)]" aria-label={`${r.rating || 5} dari 5 bintang`}>{Array.from({ length: 5 }).map((_, k) => <Star key={k} size={16} className={k < (r.rating || 5) ? "fill-current" : "opacity-30"} />)}</div>
          <blockquote className={cx("mt-4 flex-1 text-pretty text-[1.0625rem] leading-relaxed", serif && "font-display text-[1.15rem]")}>“<Ed c={c} b={b} k={`items.${i}.text`} multiline ph="Isi ulasan" />”</blockquote>
          <figcaption className="mt-6 flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--s-surface)] text-[0.9rem] font-extrabold" style={{ color: trio(i).fg }}>{(r.name || "?").trim().charAt(0).toUpperCase()}</span>
            <Ed c={c} b={b} k={`items.${i}.name`} className="min-w-0 text-[0.9rem] font-bold" ph="Nama tamu" />
          </figcaption>
        </figure>
      ))}</div>
    </Wrap>
  );
}

/* --- Tanya jawab: percakapan chat — pertanyaan tamu di kanan, jawaban kedai di kiri; ketuk pertanyaan untuk membuka --- */
function Faq({ b, c, serif }: BP) {
  const items = b.props.items || [];
  return (
    <Wrap id={b.id}>
      <Head b={b} c={c} serif={serif} center ph="Tanya jawab" />
      <div className="mx-auto mt-10 max-w-2xl rounded-[30px] bg-[var(--s-soft)] p-4 @3xl:p-7">
        <div className="grid gap-4">{items.map((f: any, i: number) => (
          <details key={i} open={!!c.edit || i === 0} className="group grid gap-2">
            <summary className="ml-auto flex max-w-[88%] cursor-pointer list-none items-center gap-2 rounded-[20px] rounded-br-[6px] bg-[var(--s-accent)] [background-image:var(--s-grad)] px-4 py-3 text-[1rem] font-bold text-[var(--s-accentInk)] shadow-[0_10px_20px_-14px_rgba(0,0,0,.5)]">
              <Ed c={c} b={b} k={`items.${i}.q`} className="min-w-0 flex-1" ph="Pertanyaan" />
              <ChevronDown size={16} className="shrink-0 opacity-80 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-2 flex max-w-[92%] items-end gap-2">
              <span className="shrink-0"><SiteLogo view={c.view} size={30} /></span>
              <Ed c={c} b={b} k={`items.${i}.a`} as="p" multiline className="block rounded-[20px] rounded-bl-[6px] bg-[var(--s-surface)] px-4 py-3 leading-relaxed text-[var(--s-ink)] shadow-[0_10px_20px_-16px_rgba(0,0,0,.45)]" ph="Jawaban" />
            </div>
          </details>
        ))}</div>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t border-dashed border-[var(--s-line)] pt-5 text-[0.9rem] text-[var(--s-muted)]">Pertanyaan lain? <CtaButton cta={{ label: "Tanya lewat WhatsApp", to: { kind: "whatsapp" } }} c={c} variant="ghost" /></div>
      </div>
    </Wrap>
  );
}

/* --- Pelanggan setia: cara kerja, tingkat member, promo, dan hadiah tukar poin --- */
function Loyalty({ b, c, serif }: BP) {
  const p = b.props, L = c.view.loyalty;
  if (!L?.config.enabled) return c.edit ? <Wrap id={b.id}><EmptyNote c={c}>Program member sedang dimatikan di bagian Pelanggan setia, jadi bagian ini disembunyikan dari tamu.</EmptyNote></Wrap> : null;
  const per = L.config.earnPer;
  const steps = [
    { icon: UserPlus, t: "Daftar sekali", d: "Buat akun dengan email atau nomor HP." },
    { icon: ReceiptText, t: "Makan & bayar", d: `Setiap ${money(per)} belanja jadi 1 poin, masuk otomatis setelah lunas.` },
    { icon: Gift, t: "Tukar poin", d: "Poin berubah jadi voucher potongan untuk kunjungan berikutnya." },
  ];
  const href = p.cta?.to?.kind && p.cta.to.kind !== "none" ? undefined : `/tamu/${c.view.id}/member`;
  return (
    <Wrap id={b.id} tone="tint">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6"><Head b={b} c={c} serif={serif} textKey="text" ph="Program member" /><CtaButton cta={p.cta} c={c} href={href} /></div>
      <ol className="grid gap-4 @3xl:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.t} className="flex gap-4 rounded-[26px] bg-[var(--s-surface)] p-5 ring-1 ring-[var(--s-line)]">
            <span className="relative grid size-12 shrink-0 place-items-center rounded-[16px]" style={{ background: trio(i).bg, color: trio(i).fg }}><s.icon size={21} /><span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-[var(--s-ink)] text-[0.68rem] font-extrabold text-[var(--s-bg)]">{i + 1}</span></span>
            <span className="min-w-0"><span className="block font-extrabold">{s.t}</span><span className="mt-1 block text-[0.9rem] leading-snug text-[var(--s-muted)]">{s.d}</span></span>
          </li>
        ))}
      </ol>
      {p.showTiers !== false && (
        <div className="mt-6 grid gap-4 @3xl:grid-cols-3">
          {L.config.tiers.map((t, i) => (
            <div key={t.id} className={cx("relative rounded-[28px] p-6", i === 2 ? "bg-[var(--s-accent)] [background-image:var(--s-grad)] text-[var(--s-accentInk)]" : "")} style={i === 2 ? undefined : { background: trio(i === 0 ? 2 : 1).bg }}>
              <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.75rem] font-extrabold", i === 2 ? "bg-white/20" : "bg-[var(--s-surface)]")}><HeartHandshake size={13} />Tingkat {i + 1}</span>
              <p className={cx("mt-3 text-[1.6rem] leading-tight", disp(serif))}>{t.name}</p>
              <p className={cx("mt-1 text-[0.875rem] font-semibold", i === 2 ? "opacity-90" : "text-[var(--s-muted)]")}>{t.minSpend ? `Total belanja mulai ${money(t.minSpend)}` : "Langsung saat mendaftar"}</p>
              <p className="mt-4 text-[0.95rem] leading-snug">{t.perk}</p>
              {t.bonusPct > 0 && <p className={cx("mt-4 w-fit rounded-full px-3 py-1 text-[0.8rem] font-extrabold", i === 2 ? "bg-white/20" : "bg-[var(--s-surface)]")}>+{t.bonusPct}% bonus poin</p>}
            </div>
          ))}
        </div>
      )}
      {((p.showPromos !== false && !!L.promos.length) || (p.showRewards !== false && !!L.rewards.length)) && (
        <div className="mt-6 grid gap-4 @3xl:grid-cols-2">
          {p.showPromos !== false && !!L.promos.length && (
            <div className="rounded-[28px] bg-[var(--s-surface)] p-6 ring-1 ring-[var(--s-line)]">
              <p className="flex items-center gap-2 font-extrabold"><CalendarClock size={18} className="text-[var(--s-pop)]" />Promo terjadwal</p>
              <ul className="mt-4 grid gap-3">{L.promos.slice(0, 4).map((x) => (
                <li key={x.id} className="flex items-start gap-3 rounded-[18px] bg-[var(--s-popSoft)] p-3.5">
                  <span className="shrink-0 rounded-full bg-[var(--s-pop)] px-2.5 py-1 text-[0.78rem] font-extrabold text-white">{x.kind === "percent" ? `${x.value}%` : "Hemat"}</span>
                  <span className="min-w-0"><span className="block font-bold">{x.name} · {promoValueText(x)}</span><span className="block text-[0.85rem] text-[var(--s-muted)]">{promoWhen(x)}{x.minSpend ? ` · min. ${money(x.minSpend)}` : ""}{x.tiers.length ? ` · khusus ${x.tiers.map((id) => L.config.tiers.find((t) => t.id === id)?.name).join(", ")}` : ""}</span></span>
                </li>
              ))}</ul>
            </div>
          )}
          {p.showRewards !== false && !!L.rewards.length && (
            <div className="rounded-[28px] bg-[var(--s-surface)] p-6 ring-1 ring-[var(--s-line)]">
              <p className="flex items-center gap-2 font-extrabold"><Sparkles size={18} className="text-[var(--s-brass)]" />Tukar poin jadi potongan</p>
              <ul className="mt-4 grid gap-3">{L.rewards.slice(0, 4).map((r) => (
                <li key={r.id} className="flex items-center gap-3 rounded-[18px] bg-[var(--s-sunSoft)] p-3.5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--s-surface)] text-center text-[0.78rem] leading-tight font-extrabold text-[var(--s-brassInk)]">{r.cost}<br />poin</span>
                  <span className="min-w-0"><span className="block font-bold">{r.name}</span><span className="block text-[0.85rem] text-[var(--s-muted)]">Tukar {r.cost} poin{r.minSpend ? ` · berlaku untuk belanja min. ${money(r.minSpend)}` : ""}</span></span>
                </li>
              ))}</ul>
            </div>
          )}
        </div>
      )}
    </Wrap>
  );
}

const EmptyNote = ({ c, children }: { c: LinkCtx; children: ReactNode }) => (c.edit ? <p className="rounded-[24px] border-2 border-dashed border-[var(--s-sun)] p-8 text-center text-[var(--s-muted)]">{children}</p> : null);


export function todayHours(s: PublicView["settings"]) {
  const h = s.hours[(new Date().getDay() + 6) % 7];
  if (!h || h.closed) return "Hari ini tutup";
  const now = new Date(); const cur = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return cur >= h.open && cur < h.close ? `Buka sekarang · sampai ${h.close}` : `Hari ini ${h.open}–${h.close}`;
}

const Virtual3D = lazy(() => import("./Virtual3D"));

/* ===== Halaman lengkap: navigasi, blok, kaki ===== */
export function SiteLogo({ view, size = 40 }: { view: PublicView; size?: number }) {
  if (view.site.logo) return <img src={view.site.logo} alt="" width={size} height={size} className="shrink-0 rounded-[30%] object-cover ring-2 ring-[var(--s-surface)]" style={{ width: size, height: size }} />;
  return <span className="grid shrink-0 place-items-center rounded-[30%] bg-[var(--s-accent)] [background-image:var(--s-grad)] font-display text-[var(--s-accentInk)]" style={{ width: size, height: size, fontSize: size * 0.48 }}>{(view.settings.name || "?").trim().charAt(0).toUpperCase()}</span>;
}

export function SitePageView({ view, page, c, mobileNav, setMobileNav, wrap, wrapHeader }: { view: PublicView; page: SitePage; c: LinkCtx; mobileNav: boolean; setMobileNav: (v: boolean) => void; wrap?: (b: Block, node: ReactNode) => ReactNode; wrapHeader?: (node: ReactNode) => ReactNode }) {
  const t = themeOf(view.site.theme);
  const serif = THEMES[t].serif;
  const nav = view.site.pages.filter((p) => p.inNav);
  const link = (p: SitePage, foot?: boolean) => {
    const href = `${c.base}${p.slug ? "/" + p.slug : ""}`;
    const on = p.id === page.id;
    const cls = foot ? "font-semibold hover:text-[var(--s-accent)]" : cx("rounded-full px-3.5 py-2 text-[0.92rem] font-bold whitespace-nowrap transition-colors", on ? "bg-[var(--s-soft)] text-[var(--s-accent)]" : "hover:bg-[var(--s-ink)]/[.04]");
    return c.onNav ? <button key={p.id} type="button" aria-current={on ? "page" : undefined} className={cx(cls, "text-left")} onClick={() => { c.onNav!(p.id); setMobileNav(false); }}>{p.title}</button> : <a key={p.id} href={href} aria-current={on ? "page" : undefined} className={cls}>{p.title}</a>;
  };
  const contacts: ContactItem[] = view.site.pages.flatMap((p) => p.blocks).find((b) => b.type === "location" && !b.hidden)?.props.items || [];
  return (
    <div style={{ ...themeStyle(t), ...fontStyle(view.site) }} className="site-root @container min-h-full bg-[var(--s-bg)] font-sans text-[var(--s-ink)]">
      {(wrapHeader || ((n: ReactNode) => n))(<header className="sticky top-0 z-20 bg-[var(--s-bg)]/88 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-6xl items-center gap-4 px-5 @3xl:px-8">
          <span className="flex min-w-0 flex-1 items-center gap-3"><SiteLogo view={view} /><span className={cx("min-w-0 truncate text-[1.2rem]", disp(serif))} title={view.settings.name}>{view.settings.name}</span></span>
          <nav aria-label="Menu website" className="hidden items-center gap-1 rounded-full bg-[var(--s-surface)] p-1 ring-1 ring-[var(--s-line)] @4xl:flex">{nav.map((p) => link(p))}</nav>
          <span className="flex flex-1 items-center justify-end gap-2"><span className="hidden @2xl:block"><CtaButton cta={view.site.navCta} c={c} className="min-h-10 px-5 py-2 text-[0.875rem]" /></span>
            <SiteAccount wsId={view.id} restoName={view.settings.name} preview={!!c.edit} />
            <button type="button" className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--s-surface)] ring-1 ring-[var(--s-line)] @4xl:hidden" aria-label="Buka menu halaman" aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)}><span className="grid gap-1.5"><span className="h-0.5 w-4 rounded bg-current" /><span className="h-0.5 w-4 rounded bg-current" /></span></button></span>
        </div>
        {mobileNav && <nav className="mx-4 mb-3 grid gap-1 rounded-[24px] bg-[var(--s-surface)] p-3 ring-1 ring-[var(--s-line)] @4xl:hidden">{nav.map((p) => link(p))}<div className="mt-2"><CtaButton cta={view.site.navCta} c={c} className="w-full" /></div></nav>}
      </header>)}
      <main>{page.blocks.filter((b) => !b.hidden).map((b) => { const n = <BlockView key={b.id} b={b} c={c} theme={t} page={page} />; return wrap ? wrap(b, n) : n; })}</main>
      <footer className="px-3 pb-3 @3xl:px-5 @3xl:pb-5">
        <div className="rounded-[36px] bg-[linear-gradient(140deg,var(--s-soft)_0%,var(--s-popSoft)_55%,var(--s-sunSoft)_100%)] px-6 pt-12 pb-8 @3xl:px-10">
          <div className="mx-auto grid max-w-6xl gap-10 text-[0.92rem] @3xl:grid-cols-[1.4fr_1fr_1fr]">
            <div className="min-w-0"><p className={cx("flex items-center gap-3 text-[1.5rem]", disp(serif))}><SiteLogo view={view} size={46} /><span className="min-w-0 break-words">{view.settings.name}</span></p><p className="mt-3 max-w-sm text-[var(--s-muted)]">{view.settings.tagline}</p>
              {!!contacts.length && <div className="mt-6 flex flex-wrap gap-2">{contacts.map((it, i) => <Go key={i} to={contactTarget(it)} c={c} label={PLATFORMS[it.platform]?.label} className="grid size-10 place-items-center rounded-full text-white transition-transform hover:-translate-y-0.5"><span className="grid size-10 place-items-center rounded-full" style={{ background: PLATFORMS[it.platform]?.color }}><PlatformIcon p={it.platform} size={17} /></span></Go>)}</div>}
            </div>
            <div><p className="mb-3 text-[0.8rem] font-extrabold text-[var(--s-popInk)]">Kunjungi</p><p className="text-[var(--s-muted)]">{view.settings.address}{view.settings.city ? `, ${view.settings.city}` : ""}</p><p className="mt-1 text-[var(--s-muted)]">{view.settings.phone}</p><p className="mt-1 font-semibold text-[var(--s-accent)]">{todayHours(view.settings)}</p></div>
            <div><p className="mb-3 text-[0.8rem] font-extrabold text-[var(--s-popInk)]">Halaman</p><div className="flex flex-col items-start gap-2">{nav.map((p) => link(p, true))}</div></div>
          </div>
          <p className="mx-auto mt-10 max-w-6xl border-t border-[var(--s-ink)]/10 pt-5 text-[0.8rem] text-[var(--s-muted)]">© {new Date().getFullYear()} {view.settings.name} · Website dibuat dengan <a href="/" className="font-bold underline underline-offset-2">Ordelia</a></p>
        </div>
      </footer>
    </div>
  );
}
