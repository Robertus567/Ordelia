import { lazy, Suspense, useEffect, useId, useMemo, useState } from "react";
import { useTheme } from "../../ui/theme";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Trash2, PackageMinus, ClipboardCheck, Pencil, ShoppingBasket, AlertTriangle, CircleCheckBig, TrendingDown, PackageX, Boxes, History, Coins, ChefHat } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import type { Ingredient, IngredientCategory, Unit, MoveType } from "../../domain/types";
import { ingredientState, ING_STATE_LABEL, reservedMap, staffName, unitsOf, ingCatsOf, type IngState } from "../../domain/logic";
import { useCart } from "../parts/shop";
const ShoppingTab = lazy(() => import("./Shopping"));
import { canEdit } from "../../domain/roles";
import { Button, Empty, Field, Input, LinkButton, Modal, PageHead, Select, Card, CardHead } from "../../ui/kit";
import { ago, cx, money, num, qtyUnit, uid } from "../../lib/format";
import { toast } from "../../store/toast";

export const STATE_TONE: Record<IngState, "good" | "warn" | "bad"> = { ok: "good", low: "warn", below: "bad", empty: "bad" };
const MOVE_LABEL: Record<MoveType, string> = { purchase: "Belanja", usage: "Dipakai masak", waste: "Terbuang", adjust: "Hitung ulang" };

/** Warna status stok: [terang, pekat, latar lembut]. */
const STATE_COL: Record<IngState, [string, string, string]> = {
  ok: ["#5fcf4e", "#17a463", "#dcf5e3"],
  low: ["#ffd977", "#e0951f", "#fff1c9"],
  below: ["#f49aa8", "#e0566e", "#fde3e8"],
  empty: ["#ff8f8f", "#c8364a", "#ffe0e0"],
};
const STATE_ICON: Record<IngState, typeof CircleCheckBig> = { ok: CircleCheckBig, low: TrendingDown, below: AlertTriangle, empty: PackageX };
const STATE_SUB: Record<IngState, string> = { ok: "Di atas batas aman", low: "Mendekati batas aman", below: "Segera belanja", empty: "Menu terkait ikut habis" };
/** Warna tiap kategori bahan: [terang, pekat, latar]. Kategori buatan sendiri memakai warna "lain". */
const ING_TINT: Record<string, [string, string, string]> = {
  all: ["#5fcf4e", "#17a463", "#e8f7e3"],
  Protein: ["#ff9b85", "#d4553b", "#ffe8e1"],
  "Sayur & buah": ["#8fdc6a", "#3c9a2a", "#ebf8e2"],
  "Bumbu & rempah": ["#ffb36b", "#d86f1f", "#fff0dd"],
  "Bahan pokok": ["#ffd977", "#c98a12", "#fff7d6"],
  Minuman: ["#7cc2f0", "#2f78c8", "#e4f2fb"],
  Kemasan: ["#c3a6f2", "#7b55c9", "#f1eafc"],
  lain: ["#6fd3c4", "#14897d", "#e0f6f2"],
};
const tintOf = (c: string) => ING_TINT[c] || ING_TINT.lain;

const TABS = [
  { v: "stok", label: "Rak bahan", short: "Rak", I: Boxes, c: ["#5fcf4e", "#17a463", "#dcf5e3"] },
  { v: "belanja", label: "Belanja", short: "Belanja", I: ShoppingBasket, c: ["#ffd977", "#e0951f", "#fff1c9"] },
  { v: "riwayat", label: "Riwayat stok", short: "Riwayat", I: History, c: ["#7cc2f0", "#3d7fd6", "#e1ebf4"] },
] as const;

/** Persediaan & belanja dalam satu halaman: tab Rak bahan, Belanja, dan Riwayat stok. */
export default function Stock() {
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get("tab") as "stok" | "belanja" | "riwayat") || "stok";
  const setTab = (t: string) => { const n = new URLSearchParams(sp); if (t === "stok") n.delete("tab"); else n.set("tab", t); setSp(n, { replace: true }); };
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const [newSeq, setNewSeq] = useState(0);
  const cartN = useCart((s) => Object.values(s.lines).reduce((a, b) => a + b, 0));
  const warn = ws.ingredients.filter((i) => ingredientState(i) !== "ok").length;
  const count = { stok: warn, belanja: cartN, riwayat: 0 } as Record<string, number>;
  const actions = tab === "stok" ? <>
    {warn > 0 && <Button variant="brass" icon={<ShoppingBasket size={17} />} onClick={() => setTab("belanja")}>Belanja {warn}<span className="max-sm:hidden">&nbsp;bahan</span></Button>}
    {canEdit(me.role, "menu") && <Button icon={<Plus size={17} />} onClick={() => setNewSeq((n) => n + 1)}>Bahan baru</Button>}
  </> : undefined;
  return (
    <div>
      <PageHead actions={actions} how={["Isi gudang berkurang sendiri setiap kali koki menekan Masak.", "Bahan yang jatuh di bawah batas aman otomatis masuk daftar belanja.", "Belanja langsung dari sini atau berjalan ke pasar swalayan 3D. Biayanya masuk Buku kas."]} eyebrow="Mengelola" title="Stok & belanja" desc="Setiap bahan adalah satu toples di rak: isinya turun saat dimasak dan naik saat dibeli. Semua belanja tercatat ke Buku kas." />
      <div role="tablist" aria-label="Bagian persediaan" className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
        {TABS.map((t) => {
          const on = tab === t.v;
          return (
            <button key={t.v} type="button" role="tab" aria-selected={on} onClick={() => setTab(t.v)}
              className={cx("flex min-w-0 items-center gap-2.5 rounded-[20px] p-2.5 text-left ring-1 transition-all sm:p-3", on ? "text-white shadow-[0_14px_28px_-16px_var(--c)] ring-transparent" : "bg-card ring-line hover:ring-line-2")}
              style={{ ["--c" as any]: t.c[1], background: on ? `linear-gradient(135deg, ${t.c[0]}, ${t.c[1]})` : undefined }}>
              <span className={cx("grid size-9 shrink-0 place-items-center rounded-2xl max-sm:hidden", on && "bg-white/25")} style={on ? undefined : { background: t.c[2], color: t.c[1] }}><t.I size={18} /></span>
              <span className="min-w-0 flex-1 text-[0.875rem] leading-tight font-bold sm:text-[0.9375rem]"><span className="sm:hidden">{t.short}</span><span className="max-sm:hidden">{t.label}</span></span>
              {count[t.v] > 0 && <span className={cx("grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[0.75rem] font-bold num", on ? "bg-white/25" : "text-white")} style={on ? undefined : { background: t.c[1] }}>{count[t.v]}</span>}
            </button>
          );
        })}
      </div>
      {tab === "belanja" ? <Suspense fallback={null}><ShoppingTab /></Suspense>
        : tab === "riwayat" ? <Card><CardHead title="Riwayat keluar-masuk stok" desc="Belanja, pemakaian masak, bahan terbuang, dan hitung ulang." /><MoveList /></Card>
        : <StockTab newSeq={newSeq} />}
    </div>
  );
}

function StockTab({ newSeq }: { newSeq: number }) {
  const dark = useTheme((t) => t.dark);
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const edit = canEdit(me.role, "persediaan");
  const [q, setQ] = useState("");
  const [f, setF] = useState<"all" | IngState>("all");
  const [cat, setCat] = useState<IngredientCategory | "all">("all");
  const [draft, setDraft] = useState<{ item: Ingredient; isNew: boolean } | null>(null);
  const [adj, setAdj] = useState<{ ing: Ingredient; mode: "waste" | "count" } | null>(null);
  const [hist, setHist] = useState<Ingredient | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => {
    if (newSeq) setDraft({ isNew: true, item: { id: uid("i"), name: "", unit: "g", category: "Bahan pokok", stock: 0, safeMin: 0, costPerUnit: 0, pack: { size: 1000, label: "1 kg", price: 0 } } });
  }, [newSeq]);
  const reserved = useMemo(() => reservedMap(ws), [ws]);
  const counts = useMemo(() => {
    const c = { ok: 0, low: 0, below: 0, empty: 0 } as Record<IngState, number>;
    ws.ingredients.forEach((i) => c[ingredientState(i)]++);
    return c;
  }, [ws.ingredients]);
  const usedBy = (id: string) => ws.menu.filter((m) => m.recipe.some((r) => r.ingredientId === id));
  const cats = ingCatsOf(ws).filter((c) => ws.ingredients.some((i) => i.category === c));
  const list = ws.ingredients
    .filter((i) => (cat === "all" || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())))
    .filter((i) => f === "all" || ingredientState(i) === f)
    .sort((a, b) => order(ingredientState(a)) - order(ingredientState(b)) || a.name.localeCompare(b.name));
  const value = ws.ingredients.reduce((t, i) => t + i.stock * i.costPerUnit, 0);

  return (
    <div>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {(["ok", "low", "below", "empty"] as IngState[]).map((st) => (
          <SumTile key={st} st={st} value={counts[st]} active={f === st} onClick={() => setF(f === st ? "all" : st)} />
        ))}
      </div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="radiogroup" aria-label="Kategori bahan" className="flex flex-wrap gap-2">
          {(["all", ...cats] as string[]).map((c) => {
            const on = cat === c;
            const n = c === "all" ? ws.ingredients.length : ws.ingredients.filter((i) => i.category === c).length;
            const col = c === "all" ? ING_TINT.all : tintOf(c);
            return (
              <button key={c} type="button" role="radio" aria-checked={on} onClick={() => setCat(c as any)}
                className={cx("inline-flex items-center gap-2 rounded-full py-1.5 pr-2 pl-3.5 text-[0.875rem] font-bold ring-1 transition-all", on ? "text-white ring-transparent" : "bg-card text-ink-2 ring-line hover:ring-line-2")}
                style={on ? { background: `linear-gradient(135deg, ${col[0]}, ${col[1]})` } : undefined}>
                {c === "all" ? "Semua rak" : c}
                <span className={cx("grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[0.75rem] num", on ? "bg-white/25" : "bg-paper-2")}>{n}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
          <p className="inline-flex h-11 items-center gap-2 rounded-full bg-card px-4 text-[0.8125rem] text-ink-2 ring-1 ring-line"><Coins size={16} style={{ color: "#e0951f" }} />Nilai stok <b className="text-ink num">{money(value)}</b></p>
          <label className="relative block sm:flex-1 lg:w-60 lg:flex-none"><span className="sr-only">Cari bahan</span><Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari bahan…" className="h-11 w-full rounded-full border border-line-2 bg-card pr-4 pl-10 text-[0.9rem] field-ring" /></label>
        </div>
      </div>
      {!list.length ? <Empty title="Tidak ada bahan di sini" desc="Ubah saringan atau tambah bahan baru." /> : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
          {(cat === "all" ? cats : [cat]).map((c) => {
            const row = list.filter((i) => i.category === c);
            if (!row.length) return null;
            const tint = tintOf(c);
            const open = row.find((i) => i.id === pick);
            return (
              <section key={c} aria-label={`Rak ${c}`} className="relative">
                {/* papan nama rak digantung */}
                <div className="relative z-10 mb-[-6px] ml-4 inline-flex items-center gap-2 rounded-t-xl px-3.5 pt-1.5 pb-2.5 text-[0.82rem] font-extrabold text-white shadow-[0_6px_14px_-8px_rgba(0,0,0,.5)]" style={{ background: `linear-gradient(135deg, ${tint[0]}, ${tint[1]})` }}>
                  {c}<span className="rounded-full bg-white/25 px-1.5 font-mono text-[0.7rem]">{row.length}</span>
                </div>
                <div className="rounded-[22px] bg-[linear-gradient(180deg,#f6efe1,#efe4cc)] px-3 pt-4 ring-1 ring-[#e2d3b2] dark:bg-[linear-gradient(180deg,#26241c,#201e17)] dark:ring-[#3a3526]">
                  <ul className="flex gap-2 overflow-x-auto pb-0 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible">
                    {row.map((i) => {
                      const st = ingredientState(i);
                      const col = STATE_COL[st];
                      const on = pick === i.id;
                      return (
                        <li key={i.id} className="shrink-0">
                          <button type="button" onClick={() => setPick(on ? null : i.id)} aria-expanded={on}
                            className={cx("group relative flex w-[112px] flex-col items-center rounded-t-2xl px-1.5 pt-1 pb-2 text-center transition-transform", on ? "-translate-y-2 bg-white/80 dark:bg-white/10" : "hover:-translate-y-1")}>
                            {st !== "ok" && <span className="absolute top-0 right-2 z-10 size-3 rounded-full ring-2 ring-white" style={{ background: col[1] }} aria-hidden />}
                            <Jar stock={i.stock} safe={i.safeMin} state={st} lid={tint[1]} label={`Stok ${i.name}: ${qtyUnit(i.stock, i.unit)}, batas aman ${qtyUnit(i.safeMin, i.unit)}`} />
                            {/* label toples */}
                            <span className="mt-1 block w-full rounded-md bg-[#fffdf6] px-1.5 py-1 shadow-[0_1px_0_#d9caa6] ring-1 ring-[#e6dabd] dark:bg-[#2c2a20] dark:ring-[#443e2c]">
                              <span className="block truncate text-[0.78rem] leading-tight font-bold">{i.name}</span>
                              <span className="block font-mono text-[0.75rem] font-bold num" style={{ color: st === "ok" ? undefined : dark ? col[0] : col[1] }}>{qtyUnit(i.stock, i.unit)}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {/* papan rak kayu */}
                  <div aria-hidden className="-mx-3 h-4 rounded-b-[22px] bg-[linear-gradient(180deg,#c99a62,#a8763f)] shadow-[inset_0_2px_0_rgba(255,255,255,.35),0_10px_18px_-12px_rgba(80,50,20,.8)]" />
                </div>
                {open && (() => {
                  const i = open; const st = ingredientState(i); const col = STATE_COL[st]; const res = reserved[i.id] || 0; const menus = usedBy(i.id);
                  return (
                    <div className="od-drawer mx-3 rounded-b-[20px] border-x border-b border-dashed border-[#d9c7a0] bg-card px-4 pt-3 pb-3 shadow-[0_18px_30px_-26px_rgba(0,0,0,.6)]">
                      <div className="flex flex-wrap items-start gap-x-6 gap-y-2">
                        <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                          <button type="button" onClick={() => setHist(i)} className="text-left font-display text-[1.2rem] leading-snug [overflow-wrap:anywhere] hover:text-forest hover:underline" title="Lihat riwayat stok">{i.name}</button>
                          <p className="text-[0.8125rem] text-ink-2">{menus.length ? <>Untuk {menus.slice(0, 3).map((m) => m.name).join(", ")}{menus.length > 3 && ` +${menus.length - 3}`}</> : <span className="text-ink-3">Belum dipakai di resep mana pun</span>}</p>
                        </div>
                        {/* HP: nama di baris sendiri, angka dalam kisi rapi di bawahnya (tidak saling tindih) */}
                        <dl className="grid w-full grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 gap-y-1 text-[0.8125rem] sm:flex sm:w-auto sm:flex-wrap sm:gap-x-5">
                          <div className="min-w-0"><dt className="text-ink-3">Status</dt><dd className="flex items-start gap-1 font-bold leading-snug" style={{ color: col[1] }}><span className="mt-[0.45em] size-1.5 shrink-0 rounded-full" style={{ background: col[1] }} />{ING_STATE_LABEL[st]}</dd></div>
                          <div><dt className="text-ink-3">Isi</dt><dd className="font-bold num">{qtyUnit(i.stock, i.unit)}</dd></div>
                          <div><dt className="text-ink-3">Aman ≥</dt><dd className="font-bold num">{qtyUnit(i.safeMin, i.unit)}</dd></div>
                          {res > 0 && <div><dt className="text-ink-3">Dipesan</dt><dd className="font-bold num">{qtyUnit(res, i.unit)}</dd></div>}
                        </dl>
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-1 border-t border-dashed border-line pt-2">
                        <Button size="sm" variant="ghost" icon={<History size={14} />} onClick={() => setHist(i)}>Riwayat</Button>
                        {edit && <Button size="sm" variant="ghost" icon={<PackageMinus size={14} />} onClick={() => setAdj({ ing: i, mode: "waste" })}>Buang</Button>}
                        {edit && <Button size="sm" variant="ghost" icon={<ClipboardCheck size={14} />} onClick={() => setAdj({ ing: i, mode: "count" })}>Hitung ulang</Button>}
                        {canEdit(me.role, "menu") && <Button size="sm" variant="ghost" icon={<Pencil size={14} />} onClick={() => setDraft({ isNew: false, item: structuredClone(i) })}>Ubah</Button>}
                      </div>
                    </div>
                  );
                })()}
              </section>
            );
          })}
        </div>
      )}
      {adj && <AdjustDialog ing={adj.ing} mode={adj.mode} onClose={() => setAdj(null)} />}
      {draft && <IngEditor {...draft} onClose={() => setDraft(null)} />}
      <Modal open={!!hist} onClose={() => setHist(null)} title={hist ? `Riwayat ${hist.name}` : ""} desc="Setiap perubahan stok tercatat: siapa, kapan, dan kenapa." side>
        {hist && <MoveList ingredientId={hist.id} unit={hist.unit} />}
      </Modal>
    </div>
  );
}
const order = (s: IngState) => ({ empty: 0, below: 1, low: 2, ok: 3 }[s]);

/** Toples kaca: tinggi isi = stok terhadap 3× batas aman, garis putus-putus = batas aman. */
function Jar({ stock, safe, state, lid, label }: { stock: number; safe: number; state: IngState; lid: string; label: string }) {
  const id = useId().replace(/:/g, "");
  const cap = Math.max(safe * 3, stock, 1);
  const top = 26, bot = 94, h = bot - top;
  const fill = stock > 0 ? Math.max(0.06, Math.min(1, stock / cap)) : 0;
  const y = bot - h * fill;
  const safeY = bot - h * Math.min(1, safe / cap);
  const [c0, c1] = STATE_COL[state];
  return (
    <svg viewBox="0 0 64 100" className="h-[96px] w-auto drop-shadow-[0_8px_10px_rgba(40,60,40,.18)]" role="img" aria-label={label}>
      <defs>
        <clipPath id={`b${id}`}><rect x="7" y={top - 4} width="50" height={h + 4} rx="12" /></clipPath>
        <linearGradient id={`f${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c0} /><stop offset="1" stopColor={c1} /></linearGradient>
      </defs>
      <rect x="7" y={top - 4} width="50" height={h + 4} rx="12" fill="#ffffff" fillOpacity="0.75" stroke="#cfd9d0" strokeWidth="1.5" />
      <g clipPath={`url(#b${id})`}>
        {fill > 0 && <>
          <rect x="0" y={y} width="64" height={bot - y + 4} fill={`url(#f${id})`} />
          <ellipse cx="32" cy={y} rx="26" ry="3" fill={c0} />
          {[14, 27, 41, 48, 21, 36].map((x, k) => <circle key={k} cx={x} cy={y + 8 + ((k * 7) % Math.max(4, bot - y - 10))} r={k % 2 ? 1.6 : 2.2} fill="#fff" fillOpacity="0.35" />)}
        </>}
      </g>
      {safe > 0 && <line x1="9" x2="55" y1={safeY} y2={safeY} stroke="#36443b" strokeOpacity="0.55" strokeWidth="1.3" strokeDasharray="3 2.5" />}
      <rect x="12" y={top} width="5" height={h - 10} rx="2.5" fill="#fff" fillOpacity="0.6" />
      <rect x="11" y="11" width="42" height="9" rx="3" fill="#e9efe9" stroke="#cfd9d0" strokeWidth="1.2" />
      <rect x="9" y="3" width="46" height="10" rx="4" fill={lid} />
      <rect x="13" y="5" width="16" height="2.4" rx="1.2" fill="#fff" fillOpacity="0.45" />
    </svg>
  );
}

function SumTile({ st, value, active, onClick }: { st: IngState; value: number; active: boolean; onClick: () => void }) {
  const c = STATE_COL[st]; const I = STATE_ICON[st];
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx("flex min-w-0 items-center gap-3 rounded-[20px] p-3 text-left ring-1 transition-all", active ? "text-white shadow-[0_14px_28px_-16px_var(--c)] ring-transparent" : "bg-card ring-line hover:ring-line-2")}
      style={{ ["--c" as any]: c[1], background: active ? `linear-gradient(135deg, ${c[0]}, ${c[1]})` : undefined }}>
      <span className={cx("grid size-10 shrink-0 place-items-center rounded-2xl", active && "bg-white/25")} style={active ? undefined : { background: c[2], color: c[1] }}><I size={19} /></span>
      <span className="min-w-0 flex-1">
        <span className={cx("block text-[0.8125rem] leading-tight font-bold", active ? "text-white/90" : "text-ink-2")}>{ING_STATE_LABEL[st]}</span>
        <span className="block font-display text-[1.5rem] leading-none num">{value}</span>
        <span className={cx("mt-0.5 block text-[0.72rem] leading-tight max-sm:hidden", active ? "text-white/85" : "text-ink-3")}>{STATE_SUB[st]}</span>
      </span>
    </button>
  );
}

const MOVE_STYLE: Record<MoveType, { I: typeof Boxes; c: [string, string] }> = {
  purchase: { I: ShoppingBasket, c: ["#17a463", "#dcf5e3"] },
  usage: { I: ChefHat, c: ["#d86f1f", "#fff0dd"] },
  waste: { I: Trash2, c: ["#e0566e", "#fde3e8"] },
  adjust: { I: ClipboardCheck, c: ["#3d7fd6", "#e1ebf4"] },
};

export function MoveList({ ingredientId, unit }: { ingredientId?: string; unit?: Unit }) {
  const ws = useWs((s) => s.ws)!;
  const ings = new Map(ws.ingredients.map((i) => [i.id, i]));
  const list = ws.moves.filter((m) => !ingredientId || m.ingredientId === ingredientId).slice(0, 80);
  if (!list.length) return <p className="py-8 text-center text-ink-3">Belum ada perubahan stok.</p>;
  return (
    <ul className="divide-y divide-line">
      {list.map((m) => {
        const g = ings.get(m.ingredientId);
        const u = unit || g?.unit || "g";
        return (
          <li key={m.id} className="flex items-start gap-3 py-2.5">
            {(() => { const v = MOVE_STYLE[m.type]; return <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: v.c[1], color: v.c[0] }}><v.I size={16} /></span>; })()}
            <div className="min-w-0 flex-1">
              <p className="text-[0.875rem] font-semibold">{!ingredientId && g ? `${g.name} · ` : ""}{MOVE_LABEL[m.type]}</p>
              <p className="text-[0.8125rem] text-ink-3">{m.note} · {staffName(ws, m.by)} · {ago(m.at)}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className={cx("num text-[0.875rem] font-semibold", m.delta < 0 ? "text-bad" : "text-ok")}>{m.delta > 0 ? "+" : "−"}{qtyUnit(Math.abs(m.delta), u)}</p>
              <p className="num text-[0.75rem] text-ink-3">sisa {qtyUnit(m.balance, u)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AdjustDialog({ ing, mode, onClose }: { ing: Ingredient; mode: "waste" | "count"; onClose: () => void }) {
  const [qty, setQty] = useState(mode === "count" ? String(ing.stock) : "");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const presets = mode === "waste" ? ["Basi / busuk", "Jatuh / tumpah", "Salah masak", "Kedaluwarsa"] : ["Stok opname mingguan", "Selisih hitung", "Bahan dipinjam"];
  const n = Number(qty.replace(",", "."));
  const submit = () => {
    if (!(n >= 0) || qty === "") return setErr("Isi jumlah dengan angka.");
    if (mode === "waste" && n <= 0) return setErr("Jumlah terbuang harus lebih dari 0.");
    if (mode === "waste" && n > ing.stock) return setErr(`Stok hanya ${qtyUnit(ing.stock, ing.unit)}.`);
    if (!note.trim()) return setErr("Tulis alasannya supaya pemilik tahu.");
    const r = act({ type: "stock/adjust", ingredientId: ing.id, mode, qty: n, note: note.trim() } as any);
    if (r.ok) { toast({ tone: "good", title: mode === "waste" ? "Bahan terbuang dicatat" : "Stok diperbarui", body: ing.name }); onClose(); }
  };
  return (
    <Modal open onClose={onClose} size="sm" title={mode === "waste" ? `Catat ${ing.name} terbuang` : `Hitung ulang ${ing.name}`}
      desc={mode === "waste" ? "Stok dikurangi dan nilainya dicatat sebagai kerugian bahan." : `Tulis jumlah yang benar-benar ada di rak. Tercatat sekarang: ${qtyUnit(ing.stock, ing.unit)}.`}
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button variant={mode === "waste" ? "danger" : "primary"} onClick={submit}>Simpan</Button></>}>
      <div className="grid gap-4">
        <Field label={mode === "waste" ? "Jumlah terbuang" : "Jumlah sebenarnya"} required error={err && !note ? null : err}>
          <Input autoFocus inputMode="decimal" value={qty} suffix={ing.unit} onChange={(e) => { setQty(e.target.value); setErr(""); }} invalid={!!err} />
        </Field>
        <Field label="Alasan" required>
          <div className="flex flex-wrap gap-1.5">{presets.map((p) => <button key={p} type="button" onClick={() => { setNote(p); setErr(""); }} className={cx("rounded-full border px-3 py-1 text-[0.8125rem]", note === p ? "border-forest bg-forest-soft text-forest" : "border-line-2 hover:border-ink-3")}>{p}</button>)}</div>
          <Input value={note} onChange={(e) => { setNote(e.target.value); setErr(""); }} placeholder="Atau tulis sendiri" maxLength={80} />
        </Field>
        {mode === "count" && qty !== "" && n >= 0 && n !== ing.stock && <p className="rounded-md bg-paper px-3 py-2 text-[0.875rem]">Selisih <b className={cx("num", n < ing.stock ? "text-bad" : "text-ok")}>{n > ing.stock ? "+" : "−"}{qtyUnit(Math.abs(n - ing.stock), ing.unit)}</b></p>}
      </div>
    </Modal>
  );
}

function IngEditor({ item, isNew, onClose }: { item: Ingredient; isNew: boolean; onClose: () => void }) {
  const ws = useWs((s) => s.ws)!;
  const [g, setG] = useState(item);
  const [err, setErr] = useState<Record<string, string>>({});
  const [del, setDel] = useState(false);
  const used = ws.menu.filter((m) => m.recipe.some((r) => r.ingredientId === g.id));
  const set = (p: Partial<Ingredient>) => setG({ ...g, ...p });
  const save = () => {
    const e: Record<string, string> = {};
    if (!g.name.trim()) e.name = "Nama bahan wajib diisi.";
    else if (ws.ingredients.some((x) => x.id !== g.id && x.name.toLowerCase() === g.name.trim().toLowerCase())) e.name = "Sudah ada bahan dengan nama ini.";
    if (!(g.safeMin >= 0)) e.safeMin = "Batas aman tidak boleh negatif.";
    if (!(g.pack.size > 0)) e.pack = "Isi kemasan harus lebih dari 0.";
    if (!(g.pack.price > 0)) e.price = "Harga kemasan wajib diisi supaya modal menu bisa dihitung.";
    if (isNew && !(g.stock >= 0)) e.stock = "Stok awal tidak boleh negatif.";
    setErr(e);
    if (Object.keys(e).length) return;
    const it = { ...g, name: g.name.trim(), costPerUnit: g.pack.price / g.pack.size };
    if (act({ type: "ing/save", item: it, isNew } as any).ok) { toast({ tone: "good", title: isNew ? "Bahan ditambahkan" : "Bahan disimpan", body: it.name }); onClose(); }
  };
  return (
    <Modal open onClose={onClose} title={isNew ? "Bahan baru" : `Ubah ${item.name}`}
      footer={<div className="flex w-full items-center gap-2">
        {!isNew && (used.length ? <span className="text-[0.8125rem] text-ink-3">Dipakai {used.length} menu, tidak bisa dihapus.</span> : del ? <><Button size="sm" variant="danger" onClick={() => act({ type: "ing/delete", ingredientId: g.id } as any).ok && onClose()}>Ya, hapus</Button><Button size="sm" variant="ghost" onClick={() => setDel(false)}>Tidak</Button></> : <Button size="sm" variant="ghost" className="text-bad" icon={<Trash2 size={15} />} onClick={() => setDel(true)}>Hapus</Button>)}
        <span className="flex-1" /><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></div>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama bahan" required error={err.name} className="sm:col-span-2"><Input value={g.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} placeholder="Contoh: Daging sapi" invalid={!!err.name} /></Field>
        <ListSelect label="Kategori" list="ingCategories" value={g.category} options={ingCatsOf(ws)} onChange={(v) => set({ category: v })} max={24} addLabel="Kategori baru…"
          hint="Kategori di luar bawaan tampil di rak “Lainnya” di supermarket 3D." />
        <ListSelect label="Satuan" list="units" value={g.unit} options={unitsOf(ws)} onChange={(v) => set({ unit: v })} max={12} addLabel="Satuan baru…"
          hint={!isNew && g.unit !== item.unit ? `Angka stok, batas aman, & resep tidak dikonversi otomatis dari “${item.unit}”. Periksa kembali.` : "Satuan terkecil yang dipakai di resep."} />
        {isNew && <Field label="Stok awal" error={err.stock}><Input type="number" min={0} value={g.stock} suffix={g.unit} onChange={(e) => set({ stock: Number(e.target.value) })} /></Field>}
        <Field label="Batas aman" required error={err.safeMin} hint="Di bawah angka ini, pemilik dan koki diberi peringatan."><Input type="number" min={0} value={g.safeMin} suffix={g.unit} onChange={(e) => set({ safeMin: Number(e.target.value) })} invalid={!!err.safeMin} /></Field>
        <fieldset className="grid gap-3 rounded-lg border border-line bg-paper p-4 sm:col-span-2 sm:grid-cols-3">
          <legend className="px-1 text-[0.8125rem] font-semibold text-ink-2">Kemasan di supermarket</legend>
          <Field label="Nama kemasan"><Input value={g.pack.label} onChange={(e) => set({ pack: { ...g.pack, label: e.target.value } })} placeholder="1 kg" maxLength={20} /></Field>
          <Field label="Isi" error={err.pack}><Input type="number" min={0} value={g.pack.size} suffix={g.unit} onChange={(e) => set({ pack: { ...g.pack, size: Number(e.target.value) } })} invalid={!!err.pack} /></Field>
          <Field label="Harga" error={err.price}><Input inputMode="numeric" prefix="Rp" value={g.pack.price ? g.pack.price.toLocaleString("id-ID") : ""} onChange={(e) => set({ pack: { ...g.pack, price: Number(e.target.value.replace(/\D/g, "")) } })} invalid={!!err.price} /></Field>
          {g.pack.size > 0 && g.pack.price > 0 && <p className="text-[0.8125rem] text-ink-3 sm:col-span-3">= {money(g.pack.price / g.pack.size)} per {g.unit}. Dipakai untuk menghitung modal tiap menu.</p>}
        </fieldset>
      </div>
    </Modal>
  );
}

/** Pilihan dari daftar bersama (satuan / kategori) + opsi menambah item baru yang berlaku di semua bahan. */
function ListSelect({ label, list, value, options, onChange, max, addLabel, hint }: { label: string; list: "units" | "ingCategories"; value: string; options: string[]; onChange: (v: string) => void; max: number; addLabel: string; hint?: string }) {
  const [adding, setAdding] = useState(false);
  const [v, setV] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const save = () => {
    const t = v.trim();
    if (!t) return setErr("Isi namanya dulu.");
    if (options.some((o) => o.toLowerCase() === t.toLowerCase())) { onChange(options.find((o) => o.toLowerCase() === t.toLowerCase())!); setAdding(false); setV(""); return; }
    const r = act({ type: "list/add", list, value: t } as any);
    if (r.ok) { onChange(t); setAdding(false); setV(""); toast({ tone: "good", title: `${label} “${t}” ditambahkan`, body: "Bisa dipakai di semua bahan." }); }
  };
  return (
    <Field label={label} hint={adding ? `Maksimal ${max} karakter. Berlaku untuk semua bahan.` : hint} error={err}>
      {adding ? (
        <div className="flex gap-2">
          <Input autoFocus value={v} maxLength={max} onChange={(e) => { setV(e.target.value); setErr(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") { e.stopPropagation(); setAdding(false); } }} placeholder={list === "units" ? "Contoh: toples" : "Contoh: Kue & roti"} invalid={!!err} />
          <Button onClick={save}>Tambah</Button><Button variant="ghost" onClick={() => setAdding(false)}>Batal</Button>
        </div>
      ) : (
        <Select value={value} onChange={(e) => { if (e.target.value === "__add") { setAdding(true); return; } onChange(e.target.value); }}>
          {!options.includes(value) && value && <option value={value}>{value}</option>}
          {options.map((o) => <option key={o} value={o}>{o}</option>)}
          <option value="__add">＋ {addLabel}</option>
        </Select>
      )}
    </Field>
  );
}

export function LowStockBanner() {
  const ws = useWs((s) => s.ws)!;
  const bad = ws.ingredients.filter((i) => ingredientState(i) !== "ok");
  if (!bad.length) return null;
  return (
    <Card className="border-warn/40 bg-warn-soft">
      <CardHead icon={<AlertTriangle size={18} className="text-warn" />} title={`${bad.length} bahan perlu dibeli`} desc={bad.slice(0, 4).map((i) => `${i.name} (${qtyUnit(i.stock, i.unit)})`).join(", ") + (bad.length > 4 ? "…" : "")} right={<LinkButton size="sm" to="/app/persediaan?tab=belanja" variant="brass">Belanja</LinkButton>} />
    </Card>
  );
}
export { num };
