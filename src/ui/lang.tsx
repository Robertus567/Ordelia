import { create } from "zustand";
import { cx } from "../lib/format";

/*
  Bahasa tampilan ID/EN.
  Teks aplikasi ditulis dalam bahasa Indonesia. Saat EN aktif, penerjemah memantau DOM dan menukar setiap teks
  (termasuk placeholder, title, aria-label) dengan padanannya dari kamus `i18n-en.json`. Teks berpola seperti
  "{0} menit lalu" dicocokkan sebagai templat. Isian pengguna tidak disentuh; teks website restoran hanya diganti bila
  cocok dengan kamus (teks bawaan), jadi tulisan pemilik sendiri yang tidak ada di kamus tetap apa adanya.
  Kamus dimuat terpisah (lazy) sehingga pengguna bahasa Indonesia tidak mengunduhnya.
*/
export type Lang = "id" | "en";
const KEY = "od:lang";

const initial = (): Lang => {
  try { return localStorage.getItem(KEY) === "en" ? "en" : "id"; } catch { return "id"; }
};

export const useLang = create<{ lang: Lang; ready: boolean; set: (l: Lang) => void }>((set) => ({
  lang: initial(),
  ready: false,
  set: (lang) => {
    set({ lang });
    try { localStorage.setItem(KEY, lang); } catch {}
    void apply(lang);
  },
}));

/* ---------- kamus ---------- */
type Tpl = { re: RegExp; out: string; order: number[]; lit: string; all: number };
let dict: Record<string, string> | null = null;
let tpls: Tpl[] = [];
let lower: Map<string, string> = new Map();
const cache = new Map<string, string | null>();
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function loadDict() {
  if (dict) return;
  const mod = await import("../i18n-en.json");
  dict = (mod.default || mod) as Record<string, string>;
  tpls = [];
  lower = new Map();
  for (const [k, v] of Object.entries(dict)) {
    const lk = k.toLowerCase();
    if (!lower.has(lk)) lower.set(lk, v);
    if (!/\{\d+\}/.test(k)) continue;
    const parts = k.split(/\{(\d+)\}/);
    const order: number[] = [];
    let src = "^";
    parts.forEach((p, i) => { if (i % 2) { order.push(+p); src += "(.+?)"; } else src += esc(p); });
    const lits = parts.filter((_, i) => i % 2 === 0).sort((a, b) => b.length - a.length);
    if (!lits[0] || lits[0].trim().length < 2) continue; // templat tanpa teks tetap (mis. "{0}{1}") tidak berguna
    tpls.push({ re: new RegExp(src + "$", "s"), out: v, order, lit: lits[0], all: lits.join("").length });
  }
  // templat dengan teks tetap terpanjang dicoba lebih dulu (lebih spesifik)
  tpls.sort((a, b) => b.lit.length - a.lit.length || b.all - a.all);
}

const DAYS: Record<string, string> = { Senin: "Monday", Selasa: "Tuesday", Rabu: "Wednesday", Kamis: "Thursday", Jumat: "Friday", Sabtu: "Saturday", Minggu: "Sunday" };
const MONTHS: Record<string, string> = { Januari: "January", Februari: "February", Maret: "March", April: "April", Mei: "May", Juni: "June", Juli: "July", Agustus: "August", September: "September", Oktober: "October", November: "November", Desember: "December", Agu: "Aug", Okt: "Oct", Des: "Dec" };
const DM = [...Object.keys(DAYS), ...Object.keys(MONTHS)];
const WORDS = new RegExp(`\\b(${[...DM, ...DM.map((w) => w.toUpperCase())].join("|")})\\b`, "g");
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
const dayMonth = (w: string) => {
  const k = cap(w); const out = DAYS[k] || MONTHS[k];
  if (!out) return w;
  return w === w.toUpperCase() && w.length > 1 ? out.toUpperCase() : out;
};
/** Kata sambung Indonesia yang hampir tak pernah muncul di nama/kode: isian templat yang memuatnya berarti salah tangkap. */
const ID_WORDS = new RegExp(`(^|[^A-Za-zÀ-ÿ])(${("yang dan di ke dari untuk dengan sudah belum tidak akan bisa ini itu saat setelah sebelum atau juga lagi selalu masih supaya agar bila kalau sedang tetap hanya dulu sini sana " +
  "bahan belanja meja tamu pesanan dapur kasir harga tagihan bayar lunas pemilik kedai masuk keluar simpan hapus ubah tambah pilih cari kosong habis siap antar masak lantai kursi orang buka tutup uang poin hadiah potongan berlaku tingkat halaman perawatan lainnya gaji sewa listrik terisi dibersihkan ikut terkait semua baru perlu lewat pakai tiap setiap punya kami anda kita mereka jadi sampai oleh pada ada bukan boleh harus cukup lebih kurang banyak sedikit masing terakhir kursi gedung datang pernah").split(" ").join("|")})(?=$|[^A-Za-zÀ-ÿ])`, "i");
/** Pemisah yang aman: "Tanda pengenal · Le Calme", "Lift: Pindah lantai". */
const SEPS = [" · ", ": ", " — ", " – ", " / ", ", "];

/** Terjemahkan satu teks utuh (tanpa spasi di tepi). null bila tidak dikenal. */
/** "1 portions" → "1 portion": templat Inggris ditulis jamak, angka 1 dibuat tunggal. */
const PLURAL = /(^|[^\d.,])1 (portions|items|orders|tables|guests|people|minutes|hours|days|packs|bills|menus|dishes|seats|units|times|floors|staff members|notifications|bookings|points|steps|ingredients|visits|members|vouchers|rewards|promos|records|photos|reviews|sections|pages)\b/g;
const IRREG: Record<string, string> = { people: "person", dishes: "dish" };
const singular = (s: string) => s.replace(PLURAL, (_, pre, w) => `${pre}1 ${IRREG[w] || w.replace(/s$/, "")}`);

function trCore(core: string, depth = 0): string | null {
  if (!dict) return null;
  // hasil "tidak dikenal" dari kedalaman rekursi lebih dalam bisa keliru (templat dimatikan di sana), jadi hanya
  // hasil di tingkat teratas yang boleh disimpan sebagai null
  const hit = cache.get(core);
  if (hit !== undefined && (hit !== null || depth === 0)) return hit;
  let out: string | null = dict[core] ?? null;
  if (out == null && depth < 6) {
    for (const t of tpls) {
      if (!core.includes(t.lit)) continue;
      const m = t.re.exec(core);
      if (!m) continue;
      const vals: Record<number, string> = {};
      let bad = false;
      t.order.forEach((n, i) => {
        const v = m[i + 1]; const tv = trCore(v.trim(), depth + 1);
        // isian templat biasanya nama, angka, atau kode. Kata-kata kecil biasa yang tak dikenal berarti templat ini
        // salah tangkap (mis. "Meja {0}" pada "Meja saat ini"), jadi jangan dipakai.
        if ((tv == null && /^[a-z][a-z\s-]*$/.test(v.trim()) && v.trim().length > 2) || ID_WORDS.test(tv ?? v)) bad = true;
        vals[n] = tv ?? v;
      });
      if (bad) continue;
      out = singular(t.out.replace(/\{(\d+)\}/g, (_, n) => vals[+n] ?? ""));
      break;
    }
  }
  // HURUF BESAR SEMUA (label bergaya kapital): cocokkan tanpa membedakan huruf
  if (out == null && /[A-Z]/.test(core) && core === core.toUpperCase()) {
    const v = lower.get(core.toLowerCase());
    if (v != null) out = v.toUpperCase();
  }
  // teks gabungan dengan pemisah: terjemahkan tiap bagian, nama/angka dibiarkan
  if (out == null && depth < 6) {
    for (const sep of SEPS) {
      if (!core.includes(sep)) continue;
      const at = core.indexOf(sep);
      const parts = [core.slice(0, at), core.slice(at + sep.length)];
      let any = false;
      const tr2 = parts.map((x) => { const t = x.trim() ? trCore(x.trim(), depth + 1) : null; if (t != null && t !== x.trim()) any = true; return t ?? x; });
      // bagian yang tetap berbahasa Indonesia berarti pemisahan ini belum tuntas: jangan hasilkan teks campuran
      if (any && !tr2.some((x) => ID_WORDS.test(x))) { out = tr2.join(sep); break; }
    }
  }
  if (out == null && WORDS.test(core)) { WORDS.lastIndex = 0; out = core.replace(WORDS, dayMonth); }
  WORDS.lastIndex = 0;
  if (cache.size > 20000) cache.clear();
  if (out != null || depth === 0) cache.set(core, out);
  return out;
}

export function tr(s: string): string {
  if (!/[A-Za-zÀ-ÿ]/.test(s)) return s;
  // titik pemisah di tepi ("· Ruang makan utama") bukan bagian kalimat: lepas dulu, pasang lagi sesudahnya
  const lead = s.match(/^\s*(?:[·•]\s+)?/)![0], trail = s.match(/(?:\s+[·•])?\s*$/)![0];
  const core = norm(s.slice(lead.length, s.length - trail.length));
  if (!core) return s;
  const out = trCore(core);
  if (out == null || out === core) return s;
  return lead + out + trail;
}

/** Untuk teks yang digambar di kanvas (papan 3D): terjemahkan bila EN aktif. */
export const trNow = (s: string) => (current === "en" ? tr(s) : s);
/** Kunci yang berubah saat bahasa diganti / kamus selesai dimuat: pakai sebagai dependensi gambar ulang. */
export const useLangKey = () => useLang((s) => s.lang + (s.ready ? "1" : "0"));

/** Bungkus konteks kanvas: semua fillText/measureText diterjemahkan dulu. */
export function i18nCanvas(g: CanvasRenderingContext2D) {
  const own = g as CanvasRenderingContext2D & { __i18n?: boolean };
  if (own.__i18n) return;
  own.__i18n = true;
  const ft = g.fillText.bind(g), st = g.strokeText.bind(g), mt = g.measureText.bind(g);
  g.fillText = (t: string, x: number, y: number, w?: number) => (w == null ? ft(trNow(String(t)), x, y) : ft(trNow(String(t)), x, y, w));
  g.strokeText = (t: string, x: number, y: number, w?: number) => (w == null ? st(trNow(String(t)), x, y) : st(trNow(String(t)), x, y, w));
  g.measureText = (t: string) => mt(trNow(String(t)));
}

/* ---------- penerapan ke DOM ---------- */
type Rec = { src: string; out: string };
const textRec = new WeakMap<Text, Rec>();
const attrRec = new WeakMap<Element, Record<string, Rec>>();
const ATTRS = ["placeholder", "title", "aria-label", "alt", "data-ph"] as const;
let current: Lang = "id";
let obs: MutationObserver | null = null;

/** Lewati elemen ini? Kolom yang sedang bisa diketik (contenteditable) dilewati untuk teksnya saja: labelnya
 *  (aria-label, placeholder) tetap diterjemahkan, tetapi isinya milik pengguna. */
const skipEl = (el: Element | null, text = true): boolean => {
  for (let e = el; e; e = e.parentElement) {
    const tag = e.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "CODE" || tag === "NOSCRIPT") return true;
    if (text && tag === "TEXTAREA") return true;
    if (e.hasAttribute("data-no-i18n") || e.getAttribute("translate") === "no") return true;
    if (text && (e as HTMLElement).isContentEditable) return true;
  }
  return false;
};

function doText(n: Text) {
  const cur = n.data;
  const rec = textRec.get(n);
  if (current === "id") { if (rec && cur === rec.out) n.data = rec.src; return; }
  if (rec && cur === rec.out) return;
  if (!/[A-Za-zÀ-ÿ]/.test(cur)) return;
  const p = n.parentElement;
  if (!p || skipEl(p)) return;
  const override = p.getAttribute("data-en");
  const out = override != null && p.childNodes.length === 1 ? override : tr(cur);
  if (import.meta.env.DEV && out === cur) {
    const w = window as unknown as { __i18nMiss?: Set<string> };
    (w.__i18nMiss ??= new Set()).add(norm(cur));
  }
  if (out !== cur) { textRec.set(n, { src: cur, out }); n.data = out; }
}

function doAttrs(el: Element) {
  if (current === "en" && skipEl(el, false)) return;
  let recs = attrRec.get(el);
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (cur == null) continue;
    const rec = recs?.[a];
    if (current === "id") { if (rec && cur === rec.out) el.setAttribute(a, rec.src); continue; }
    if (rec && cur === rec.out) continue;
    const out = tr(cur);
    if (import.meta.env.DEV && out === cur) {
      const w = window as unknown as { __i18nMiss?: Set<string> };
      (w.__i18nMiss ??= new Set()).add("@" + a + ": " + norm(cur));
    }
    if (out !== cur) { if (!recs) attrRec.set(el, (recs = {})); recs[a] = { src: cur, out }; el.setAttribute(a, out); }
  }
}

function walk(root: Node) {
  if (root.nodeType === 3) { doText(root as Text); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1 && skipEl(root as Element, false)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && skipEl(n as Element, false) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  if (root.nodeType === 1) doAttrs(root as Element);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n as Text) : doAttrs(n as Element);
}

async function apply(lang: Lang) {
  current = lang;
  document.documentElement.lang = lang;
  if (lang === "en") {
    await loadDict();
    if (current !== "en") return;
    if (!useLang.getState().ready) useLang.setState({ ready: true });
    walk(document.documentElement);
    if (!obs) {
      obs = new MutationObserver((list) => {
        for (const m of list) {
          if (m.type === "characterData") doText(m.target as Text);
          else if (m.type === "attributes") doAttrs(m.target as Element);
          else m.addedNodes.forEach((n) => walk(n));
        }
      });
      obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    }
  } else {
    obs?.disconnect(); obs = null;
    walk(document.documentElement); // kembalikan teks asli
  }
}

/** Panggil sekali saat aplikasi mulai. */
export function startLang() { if (initial() === "en") void apply("en"); }

/** Tombol ID/EN untuk navbar. */
export function LangToggle({ className }: { className?: string }) {
  const { lang, set } = useLang();
  return (
    <div role="group" aria-label="Bahasa / Language" translate="no" data-no-i18n
      className={cx("relative inline-grid h-9 shrink-0 grid-cols-2 items-center rounded-full bg-[#eef1e2]/70 p-0.5 text-[0.72rem] font-bold tracking-[0.06em]", className)}>
      <span aria-hidden className={cx("absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-forest shadow-[0_4px_10px_-4px_rgba(79,143,58,.7)] transition-transform duration-300 ease-[var(--ease-soft)]", lang === "en" && "translate-x-full")} />
      {(["id", "en"] as const).map((l) => (
        <button key={l} type="button" onClick={() => set(l)} aria-pressed={lang === l}
          title={l === "id" ? "Bahasa Indonesia" : "English"} aria-label={l === "id" ? "Bahasa Indonesia" : "English"}
          className={cx("relative z-10 grid h-8 w-9 place-items-center rounded-full uppercase transition-colors", lang === l ? "text-[#ffffff]" : "text-ink-2 hover:text-ink")}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** Untuk uji otomatis kamus (tests/), bukan untuk UI. */
export const __loadDict = loadDict;
