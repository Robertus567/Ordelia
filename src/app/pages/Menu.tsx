import { useMemo, useState } from "react";
import { Plus, Search, Pencil, Flame, Sparkles, Trash2, EyeOff, Eye, Info, PlayCircle, ArrowUp, ArrowDown, Link2, Upload, X } from "lucide-react";
import { RecipeBody, VideoPlayer } from "../parts/Recipe";
import { putVideo, validVideoUrl } from "../../lib/videoStore";
import { useWs, act, useMe } from "../../store/ws";
import type { MenuItem, MenuCategory, RecipeLine } from "../../domain/types";
import { availabilityAll, recipeCost } from "../../domain/logic";
import { canEdit } from "../../domain/roles";
import { Badge, Button, Empty, Field, Input, Modal, PageHead, Segmented, Select, Textarea, Switch } from "../../ui/kit";
import { cx, money, qtyUnit, uid } from "../../lib/format";
import { FoodArt, ART_OPTIONS } from "../../ui/FoodArt";
import { CATS, availText } from "../parts/order";
import { askAi, AI_SOURCE_LABEL } from "../../lib/ai";
import { toast } from "../../store/toast";

const blank = (): MenuItem => ({ id: uid("m"), name: "", category: "Makanan utama", price: 0, desc: "", art: "rice-plate", recipe: [], steps: [], active: true, prepMin: 10, spicy: 0 });

/** Warna per kategori: [gradasi chip awal, akhir/teks, latar kartu awal, akhir]. */
const CAT_TINT: Record<string, [string, string, string, string]> = {
  all: ["#5fcf4e", "#17a463", "#e8f7e3", "#d3efdc"],
  "Makanan utama": ["#ffb36b", "#e0782b", "#fff0dd", "#ffe2c2"],
  "Lauk": ["#ff9b85", "#d4553b", "#ffe8e1", "#ffd5c9"],
  "Sayur": ["#8fdc6a", "#3c9a2a", "#ebf8e2", "#d6f0c6"],
  "Camilan": ["#ffd977", "#d9951c", "#fff7d6", "#ffecb0"],
  "Minuman": ["#7cc2f0", "#2f78c8", "#e4f2fb", "#cfe6f7"],
  "Penutup": ["#f49aa8", "#d84a64", "#fde8ec", "#fbd3db"],
};

export default function Menu() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const edit = canEdit(me.role, "menu");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<MenuCategory | "all">("all");
  const [filter, setFilter] = useState<"all" | "out" | "hidden">("all");
  const [draft, setDraft] = useState<MenuItem | null>(null);
  const [view, setView] = useState<MenuItem | null>(null);
  const avail = useMemo(() => availabilityAll(ws), [ws]);
  const ings = useMemo(() => new Map(ws.ingredients.map((i) => [i.id, i])), [ws.ingredients]);
  const outCount = ws.menu.filter((m) => m.active && (avail[m.id]?.portions ?? 0) <= 0).length;
  const list = ws.menu.filter((m) => (cat === "all" || m.category === cat) && (!q || m.name.toLowerCase().includes(q.toLowerCase())) &&
    (filter === "all" ? true : filter === "out" ? m.active && (avail[m.id]?.portions ?? 0) <= 0 : !m.active));

  return (
    <div>
      <PageHead how={["Tambahkan hidangan beserta harga, kategori, dan fotonya.", "Isi takaran bahan per porsi agar gudang berkurang sendiri setiap kali dimasak.", "Hidangan otomatis bertanda habis ketika bahannya tidak lagi cukup."]} eyebrow="Mengelola" title="Menu & takaran" desc="Dari takaran per porsi, Ordelia tahu modal setiap hidangan dan kapan hidangan itu harus ditandai habis."
        actions={edit && <Button icon={<Plus size={17} />} onClick={() => setDraft(blank())}>Menu baru</Button>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[210px_minmax(0,1fr)]">
        {/* pembatas buku: satu pita per kategori */}
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <label className="relative mb-3 block"><span className="sr-only">Cari menu</span><Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu…" className="h-11 w-full rounded-xl border border-line-2 bg-card pr-3 pl-9 text-[0.9rem] field-ring" /></label>
          <div role="radiogroup" aria-label="Kategori" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible">
            {(["all", ...CATS] as const).map((c) => {
              const on = cat === c;
              const n = c === "all" ? ws.menu.length : ws.menu.filter((m) => m.category === c).length;
              const col = c === "all" ? CAT_TINT.all : CAT_TINT[c] || CAT_TINT.all;
              return (
                <button key={c} type="button" role="radio" aria-checked={on} onClick={() => setCat(c as any)}
                  className={cx("relative flex shrink-0 items-center gap-2 py-2.5 pr-3 pl-4 text-left text-[0.9rem] font-bold transition-all lg:rounded-r-xl lg:rounded-l-none rounded-xl", on ? "text-white lg:translate-x-2" : "bg-card text-ink-2 ring-1 ring-line hover:lg:translate-x-1")}
                  style={on ? { background: `linear-gradient(90deg, ${col[1]}, ${col[0]})`, clipPath: "polygon(0 0, 100% 0, calc(100% - 12px) 50%, 100% 100%, 0 100%)", paddingRight: 22 } : undefined}>
                  <span aria-hidden className="absolute inset-y-1.5 left-1.5 w-1 rounded-full" style={{ background: on ? "#ffffff88" : col[0] }} />
                  <span className="flex-1 whitespace-nowrap">{c === "all" ? "Semua" : c}</span>
                  <span className={cx("font-mono text-[0.75rem]", on ? "text-white/85" : "text-ink-3")}>{n}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-3"><Segmented label="Saring" value={filter} onChange={setFilter} options={[{ value: "all", label: "Semua" }, { value: "out", label: "Habis", count: outCount }, { value: "hidden", label: "Sembunyi" }]} /></div>
        </aside>
        {/* lembar menu cetak */}
        <div className="od-menu relative min-w-0 rounded-[6px] bg-[#fffdf6] px-4 py-6 shadow-[0_1px_0_#e7dcc3,0_24px_50px_-36px_rgba(60,50,20,.7)] ring-1 ring-[#eadfc6] md:px-9 dark:bg-[#1d2219] dark:ring-[#33402c]">
          <p className="text-center font-mono text-[0.7rem] tracking-[0.32em] text-[#a8743f]">— {ws.settings.name.toUpperCase()} —</p>
          <h2 className="mt-1 text-center font-display text-[2rem] leading-none">{cat === "all" ? "Daftar Menu" : cat}</h2>
          <div aria-hidden className="mx-auto mt-3 mb-5 flex w-40 items-center gap-2 text-[#c9a46a]"><span className="h-px flex-1 bg-current" /><Flame size={12} /><span className="h-px flex-1 bg-current" /></div>
          {list.length ? (
            <ul className="grid gap-x-10 gap-y-1 xl:grid-cols-2">
              {list.map((m) => {
                const a = avail[m.id];
                const out = (a?.portions ?? 0) <= 0;
                const cost = recipeCost(m, ings);
                const margin = m.price ? Math.round(((m.price - cost) / m.price) * 100) : 0;
                const tint = CAT_TINT[m.category] || CAT_TINT.all;
                return (
                  <li key={m.id} className={cx("group relative border-b border-dashed border-[#e6dcc4] py-3 dark:border-[#33402c]", !m.active && "opacity-55")}>
                    <button type="button" onClick={() => setView(m)} className="flex w-full items-start gap-3 text-left">
                      <span className="relative grid size-16 shrink-0 place-items-center rounded-full" style={{ background: `radial-gradient(circle, #ffffff 0 45%, ${tint[2]} 46%)` }}>
                        <FoodArt art={m.art} photo={m.photo} size={50} className={cx(out && "grayscale")} />
                        {m.spicy > 0 && <span className="absolute -right-1 -bottom-1 inline-flex rounded-full bg-white px-1 py-0.5 text-chili shadow" aria-label={`Pedas ${m.spicy}`}>{Array.from({ length: m.spicy }).map((_, i) => <Flame key={i} size={10} />)}</span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className={cx("font-display text-[1.12rem] leading-snug", out && m.active && "line-through decoration-[#e0566e]/70")}>{m.name}</span>
                          <span aria-hidden className="mb-1 min-w-4 flex-1 border-b-2 border-dotted border-[#d8c9a6]" />
                          <span className="shrink-0 font-mono text-[0.95rem] font-bold text-[#137a4b] dark:text-[#9fe08d] num">{money(m.price)}</span>
                        </span>
                        <span className="line-clamp-2 block text-[0.82rem] leading-relaxed text-ink-3 italic">{m.desc || "—"}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {!m.active ? <Badge>Disembunyikan</Badge> : out ? <Badge tone="bad">Habis</Badge> : a?.portions <= 5 ? <Badge tone="warn">Sisa {a.portions} porsi</Badge> : <Badge tone="good">Tersedia{a?.noRecipe ? "" : ` · ${a.portions >= 99 ? "99+" : a.portions} porsi`}</Badge>}
                          {m.video && <Badge><PlayCircle size={12} />Video</Badge>}
                          {edit && <span className="inline-flex items-center gap-1.5 text-[0.72rem] text-ink-3">modal <b className="num">{money(cost)}</b> · <b className={cx("num", margin < 40 ? "text-warn" : "text-[#137a4b] dark:text-[#9fe08d]")}>margin {margin}%</b></span>}
                        </span>
                        {out && m.active && a?.limiting && <span className="mt-1 block text-[0.78rem] text-bad">{availText(a)}: sisa {qtyUnit(a.limiting.free, a.limiting.ingredient.unit)}, butuh {qtyUnit(a.limiting.need, a.limiting.ingredient.unit)} per porsi.</span>}
                      </span>
                    </button>
                    {edit && <span className="absolute top-2 right-0 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-lg:opacity-100 max-lg:static max-lg:mt-2 max-lg:justify-end">
                      <button type="button" aria-label={m.active ? `Sembunyikan ${m.name}` : `Tampilkan ${m.name}`} title={m.active ? "Sembunyikan dari tamu" : "Tampilkan lagi"} onClick={() => act({ type: "menu/toggle", menuId: m.id, active: !m.active } as any)} className="grid size-8 place-items-center rounded-full bg-card text-ink-2 shadow ring-1 ring-line hover:text-ink">{m.active ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                      <button type="button" aria-label={`Ubah ${m.name}`} onClick={() => setDraft(structuredClone(m))} className="grid size-8 place-items-center rounded-full bg-card text-ink-2 shadow ring-1 ring-line hover:text-ink"><Pencil size={14} /></button>
                    </span>}
                  </li>
                );
              })}
            </ul>
          ) : <Empty title="Tidak ada menu di sini" desc={filter === "out" ? "Semua menu sedang bisa dipesan." : "Ubah saringan atau tambah menu baru."} />}
        </div>
      </div>

      <Modal open={!!view} onClose={() => setView(null)} title={view?.name || ""} desc={view ? `${view.category} · ${money(view.price)} · target masak ${view.prepMin} menit` : ""} size="lg">
        {view && (
          <div className="grid gap-4">
            <p className="text-ink-2">{view.desc}</p>
            <RecipeBody m={view} ings={ings} />
          </div>
        )}
      </Modal>
      {draft && <MenuEditor draft={draft} onClose={() => setDraft(null)} />}
    </div>
  );
}

function MenuEditor({ draft, onClose }: { draft: MenuItem; onClose: () => void }) {
  const ws = useWs((s) => s.ws)!;
  const [m, setM] = useState<MenuItem>(draft);
  const [err, setErr] = useState<Record<string, string>>({});
  const [ai, setAi] = useState<{ busy: boolean; note?: string }>({ busy: false });
  const [confirmDel, setConfirmDel] = useState(false);
  const isNew = !ws.menu.some((x) => x.id === m.id);
  const ings = new Map(ws.ingredients.map((i) => [i.id, i]));
  const cost = recipeCost(m, ings);
  const margin = m.price ? Math.round(((m.price - cost) / m.price) * 100) : 0;
  const set = (p: Partial<MenuItem>) => setM({ ...m, ...p });
  const setLine = (i: number, p: Partial<RecipeLine>) => set({ recipe: m.recipe.map((r, j) => (j === i ? { ...r, ...p } : r)) });

  const save = () => {
    const e: Record<string, string> = {};
    if (!m.name.trim()) e.name = "Nama menu wajib diisi.";
    if (!(m.price >= 500)) e.price = "Harga minimal Rp 500.";
    if (m.recipe.some((r) => !r.ingredientId)) e.recipe = "Pilih bahan untuk setiap baris resep, atau hapus barisnya.";
    else if (m.recipe.some((r) => !(r.qty > 0))) e.recipe = "Takaran setiap bahan harus lebih dari 0.";
    else if (new Set(m.recipe.map((r) => r.ingredientId)).size !== m.recipe.length) e.recipe = "Ada bahan yang dimasukkan dua kali.";
    const steps = (m.steps || []).map((x) => x.trim()).filter(Boolean);
    if (m.video && !m.video.startsWith("local:") && !m.video.startsWith("/video/") && !validVideoUrl(m.video)) e.video = "Tautan video belum dikenali. Pakai tautan YouTube, Google Drive, Vimeo, atau file .mp4 (https).";
    setErr(e);
    if (Object.keys(e).length) return;
    const r = act({ type: "menu/save", item: { ...m, steps, video: m.video || undefined } } as any);
    if (r.ok) { toast({ tone: "good", title: isNew ? "Menu ditambahkan" : "Menu disimpan", body: m.name }); onClose(); }
    else setErr({ name: r.error });
  };
  const writeAi = async () => {
    if (!m.name.trim()) { setErr({ name: "Isi nama menu dulu supaya AI tahu apa yang ditulis." }); return; }
    setAi({ busy: true });
    const res = await askAi<{ desc: string }>("menu-desc", { name: m.name, category: m.category, ingredients: m.recipe.map((r) => ings.get(r.ingredientId)?.name || "").filter(Boolean), spicy: m.spicy });
    set({ desc: res.data.desc });
    setAi({ busy: false, note: res.message || AI_SOURCE_LABEL[res.source] });
  };

  return (
    <Modal open onClose={onClose} title={isNew ? "Menu baru" : `Ubah ${draft.name}`} size="lg"
      footer={<div className="flex w-full items-center gap-2">
        {!isNew && (confirmDel ? <><span className="text-[0.8125rem] text-bad">Hapus permanen?</span><Button size="sm" variant="danger" onClick={() => { if (act({ type: "menu/delete", menuId: m.id } as any).ok) onClose(); }}>Ya, hapus</Button><Button size="sm" variant="ghost" onClick={() => setConfirmDel(false)}>Tidak</Button></>
          : <Button size="sm" variant="ghost" className="text-bad" icon={<Trash2 size={15} />} onClick={() => setConfirmDel(true)}>Hapus</Button>)}
        <span className="flex-1" /><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan menu</Button></div>}>
      <div className="grid gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama menu" required error={err.name}><Input value={m.name} onChange={(e) => { set({ name: e.target.value }); setErr({ ...err, name: "" }); }} maxLength={50} placeholder="Contoh: Nasi Ayam Penyet" invalid={!!err.name} /></Field>
          <Field label="Harga jual" required error={err.price}><Input inputMode="numeric" prefix="Rp" value={m.price ? m.price.toLocaleString("id-ID") : ""} onChange={(e) => { set({ price: Number(e.target.value.replace(/\D/g, "")) }); setErr({ ...err, price: "" }); }} placeholder="25.000" invalid={!!err.price} /></Field>
          <Field label="Kategori"><Select value={m.category} onChange={(e) => set({ category: e.target.value as any })}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target masak"><Input type="number" min={1} max={120} suffix="menit" value={m.prepMin} onChange={(e) => set({ prepMin: Math.max(1, Number(e.target.value) || 1) })} /></Field>
            <Field label="Tingkat pedas"><Select value={m.spicy} onChange={(e) => set({ spicy: Number(e.target.value) as any })}><option value={0}>Tidak pedas</option><option value={1}>Sedikit</option><option value={2}>Sedang</option><option value={3}>Pedas</option></Select></Field>
          </div>
        </div>
        <Field label="Deskripsi" hint={ai.note ? <span className="inline-flex items-center gap-1"><Sparkles size={12} />{ai.note}</span> : "Tampil di layar tamu dan website. Satu kalimat cukup."}>
          <Textarea value={m.desc} onChange={(e) => set({ desc: e.target.value })} maxLength={220} placeholder="Apa yang membuat menu ini istimewa?" />
          <div><Button size="sm" variant="secondary" icon={<Sparkles size={14} />} loading={ai.busy} onClick={writeAi}>Tulis dengan AI</Button></div>
        </Field>
        <Field label="Gambar di menu">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pilih ilustrasi">
            {ART_OPTIONS.map((o) => (
              <button key={o.key} type="button" role="radio" aria-checked={m.art === o.key} onClick={() => set({ art: o.key, photo: undefined })} title={o.label} className={cx("rounded-md border p-1 transition-colors", m.art === o.key && !m.photo ? "border-forest bg-forest-soft" : "border-line hover:border-ink-3")}>
                <FoodArt art={o.key} size={40} /><span className="sr-only">{o.label}</span>
              </button>
            ))}
            <label className="grid h-[50px] cursor-pointer place-items-center rounded-md border border-dashed border-line-2 px-3 text-[0.8125rem] font-semibold text-ink-2 hover:border-ink-3">
              {m.photo ? "Ganti foto" : "Unggah foto"}
              <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
                const f = e.target.files?.[0]; if (!f) return;
                if (f.size > 4_000_000) { toast({ tone: "bad", title: "Foto terlalu besar", body: "Maksimal 4 MB." }); return; }
                const img = new Image(); const url = URL.createObjectURL(f);
                img.onload = () => { const c = document.createElement("canvas"); const s = 240; c.width = s; c.height = s; const ctx = c.getContext("2d")!; const k = Math.max(s / img.width, s / img.height); ctx.drawImage(img, (s - img.width * k) / 2, (s - img.height * k) / 2, img.width * k, img.height * k); set({ photo: c.toDataURL("image/jpeg", 0.8) }); URL.revokeObjectURL(url); };
                img.src = url;
              }} />
            </label>
          </div>
        </Field>
        <section className="rounded-lg border border-line bg-paper p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-sans text-[0.9375rem] font-semibold tracking-normal">Resep per porsi</h3>
            <p className="text-[0.8125rem] text-ink-2">Modal <b className="num">{money(cost)}</b> · margin <b className={cx("num", margin < 40 && "text-warn")}>{margin}%</b></p>
          </div>
          <p className="mb-3 flex items-start gap-1.5 text-[0.8125rem] text-ink-3"><Info size={14} className="mt-0.5 shrink-0" />Saat koki menekan “Masak”, takaran ini dikalikan jumlah porsi lalu dipotong dari stok.</p>
          <div className="grid gap-2">
            {m.recipe.map((r, i) => {
              const g = ings.get(r.ingredientId);
              return (
                <div key={i} className="grid grid-cols-[1fr_120px_40px] items-center gap-2">
                  <Select aria-label={`Bahan ${i + 1}`} value={r.ingredientId} onChange={(e) => setLine(i, { ingredientId: e.target.value })}>
                    <option value="">Pilih bahan</option>
                    {ws.ingredients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </Select>
                  <Input aria-label={`Takaran ${g?.name || ""}`} type="number" min={0} step="any" value={r.qty || ""} suffix={g?.unit || ""} onChange={(e) => setLine(i, { qty: Number(e.target.value) })} />
                  <button type="button" aria-label="Hapus baris" onClick={() => set({ recipe: m.recipe.filter((_, j) => j !== i) })} className="grid size-10 place-items-center rounded-md text-ink-3 hover:bg-bad-soft hover:text-bad"><Trash2 size={16} /></button>
                </div>
              );
            })}
            {err.recipe && <p role="alert" className="text-[0.8125rem] font-medium text-bad">{err.recipe}</p>}
            <div><Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => set({ recipe: [...m.recipe, { ingredientId: "", qty: 0 }] })}>Tambah bahan</Button></div>
          </div>
        </section>
        <section className="rounded-lg border border-line bg-paper p-4">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-sans text-[0.9375rem] font-semibold tracking-normal">Cara memasak</h3>
            <p className="text-[0.8125rem] text-ink-3">{(m.steps || []).length} langkah · tampil di layar dapur</p>
          </div>
          <ol className="grid gap-2">
            {(m.steps || []).map((st, i, arr) => (
              <li key={i} className="grid grid-cols-[28px_1fr_auto] items-start gap-2">
                <span className="mt-2.5 grid size-7 place-items-center rounded-full bg-[linear-gradient(135deg,#fff1c9,#d9a12e)] text-[0.75rem] font-bold text-[#2a180c] num">{i + 1}</span>
                <Textarea aria-label={`Langkah ${i + 1}`} rows={2} value={st} maxLength={300} placeholder="Contoh: Tumis bumbu halus sampai harum." onChange={(e) => set({ steps: arr.map((x, j) => (j === i ? e.target.value : x)) })} />
                <div className="flex flex-col">
                  <button type="button" aria-label={`Naikkan langkah ${i + 1}`} disabled={i === 0} onClick={() => { const a = [...arr]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; set({ steps: a }); }} className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-paper-2 disabled:opacity-30"><ArrowUp size={14} /></button>
                  <button type="button" aria-label={`Turunkan langkah ${i + 1}`} disabled={i === arr.length - 1} onClick={() => { const a = [...arr]; [a[i + 1], a[i]] = [a[i], a[i + 1]]; set({ steps: a }); }} className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-paper-2 disabled:opacity-30"><ArrowDown size={14} /></button>
                  <button type="button" aria-label={`Hapus langkah ${i + 1}`} onClick={() => set({ steps: arr.filter((_, j) => j !== i) })} className="grid size-7 place-items-center rounded-md text-ink-3 hover:bg-bad-soft hover:text-bad"><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ol>
          {err.steps && <p role="alert" className="mt-2 text-[0.8125rem] font-medium text-bad">{err.steps}</p>}
          <div className="mt-2"><Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => set({ steps: [...(m.steps || []), ""] })} disabled={(m.steps || []).length >= 20}>Tambah langkah</Button></div>
        </section>
        <VideoField m={m} set={set} error={err.video} clearErr={() => setErr({ ...err, video: "" })} />
        <Switch checked={m.active} onChange={(v) => set({ active: v })} label="Dijual" desc="Matikan untuk menyembunyikan menu dari tamu tanpa menghapusnya." />
      </div>
    </Modal>
  );
}

/** Video tutorial opsional: tautan (dibagikan ke semua perangkat) atau unggah file (tersimpan di perangkat ini). */
function VideoField({ m, set, error, clearErr }: { m: MenuItem; set: (p: Partial<MenuItem>) => void; error?: string; clearErr: () => void }) {
  const kind: "none" | "link" | "file" = !m.video && m.video !== "" ? "none" : m.video?.startsWith("local:") ? "file" : "link";
  const [mode, setMode] = useState<"none" | "link" | "file">(kind);
  const [busy, setBusy] = useState(false);
  const pick = (v: "none" | "link" | "file") => { setMode(v); clearErr(); if (v === "none") set({ video: undefined }); else if (v === "link" && m.video?.startsWith("local:")) set({ video: "" }); };
  return (
    <section className="rounded-lg border border-line bg-paper p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-sans text-[0.9375rem] font-semibold tracking-normal">Video tutorial <span className="font-normal text-ink-3">(opsional)</span></h3>
        <Segmented size="sm" label="Sumber video" value={mode} onChange={pick} options={[{ value: "none", label: "Tidak ada" }, { value: "link", label: <span className="inline-flex items-center gap-1"><Link2 size={13} />Tautan</span> }, { value: "file", label: <span className="inline-flex items-center gap-1"><Upload size={13} />Unggah</span> }]} />
      </div>
      {mode === "link" && (
        <Field label="Tautan video" error={error} hint="YouTube, Google Drive, Vimeo, atau file .mp4. Bisa diputar di semua perangkat staf.">
          <Input value={m.video?.startsWith("local:") ? "" : m.video || ""} onChange={(e) => { set({ video: e.target.value.trim() }); clearErr(); }} placeholder="https://youtu.be/…" invalid={!!error} inputMode="url" />
        </Field>
      )}
      {mode === "file" && (
        <div className="grid gap-2">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-2 bg-card px-4 py-5 text-[0.875rem] font-semibold text-ink-2 transition-colors hover:border-forest hover:text-forest focus-within:ring-2 focus-within:ring-[#f2b84b]">
            <Upload size={16} />{busy ? "Menyimpan…" : m.video?.startsWith("local:") ? "Ganti file video" : "Pilih file video (maks. 60 MB)"}
            <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              if (f.size > 60_000_000) { toast({ tone: "bad", title: "Video terlalu besar", body: "Maksimal 60 MB. Untuk video panjang, pakai tautan YouTube." }); return; }
              setBusy(true);
              try { const id = uid("vid"); await putVideo(id, f); set({ video: "local:" + id }); toast({ tone: "good", title: "Video tersimpan", body: f.name }); }
              catch { toast({ tone: "bad", title: "Gagal menyimpan video", body: "Penyimpanan browser penuh atau diblokir." }); }
              setBusy(false);
            }} />
          </label>
          <p className="flex items-start gap-1.5 text-[0.8125rem] text-ink-3"><Info size={14} className="mt-0.5 shrink-0" />File disimpan di perangkat ini agar sinkronisasi tetap ringan. Agar bisa diputar di perangkat dapur lain, gunakan tautan.</p>
        </div>
      )}
      {m.video && mode !== "none" && (m.video.startsWith("local:") || m.video.startsWith("/video/") || validVideoUrl(m.video)) && (
        <div className="mt-3 grid gap-2">
          <VideoPlayer src={m.video} title={m.name || "menu"} />
          <div><Button size="sm" variant="ghost" icon={<X size={14} />} onClick={() => pick("none")}>Hapus video</Button></div>
        </div>
      )}
    </section>
  );
}
