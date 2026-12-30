import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plane, Search, Sparkles, Plus, Receipt as ReceiptIcon, ShoppingCart, ChevronRight } from "lucide-react";
import { useWs } from "../../store/ws";
import { ingredientState } from "../../domain/logic";
import { Button, Card, CardHead, Field, Input, Modal, Segmented, Select } from "../../ui/kit";
import { cx, dateShort, money, qtyUnit, time } from "../../lib/format";
import { CartPanel, useCart, useRestockAi, stockBadge, cartTotal } from "../parts/shop";
import { ingCatsOf } from "../../domain/logic";
import { staffName } from "../../domain/logic";

export default function Shopping() {
  const ws = useWs((s) => s.ws)!;
  const add = useCart((s) => s.add);
  const lines = useCart((s) => s.lines);
  const ai = useRestockAi();
  const [days, setDays] = useState<"3" | "7">("3");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [via, setVia] = useState<"supermarket" | "manual">("supermarket");
  const [supplier, setSupplier] = useState("Pasar Johar");
  const list = useMemo(() => ws.ingredients
    .filter((i) => (cat === "all" || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (ingredientState(a) === "ok" ? 1 : 0) - (ingredientState(b) === "ok" ? 1 : 0) || a.name.localeCompare(b.name)), [ws.ingredients, q, cat]);
  const count = Object.values(lines).reduce((a, b) => a + b, 0);
  const [cartOpen, setCartOpen] = useState(false);
  const cart = (
    <>
      <div className="mb-4 grid gap-3">
        <Segmented size="sm" label="Tempat belanja" value={via} onChange={(v) => { setVia(v); setSupplier(v === "supermarket" ? "Greenhouse Grand Market" : "Pasar Johar"); }} options={[{ value: "supermarket", label: "Supermarket" }, { value: "manual", label: "Pasar / pemasok" }]} />
        {via === "manual" && <Field label="Nama pasar atau pemasok"><Input value={supplier} onChange={(e) => setSupplier(e.target.value)} maxLength={40} /></Field>}
      </div>
      <CartPanel ws={ws} supplier={via === "supermarket" ? "Greenhouse Grand Market" : supplier || "Pemasok"} via={via} onDone={() => setCartOpen(false)} />
    </>
  );

  return (
    <div className="@container">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[0.9rem] text-ink-2">Isi keranjang, bayar, dan stok langsung bertambah. Pengeluaran tercatat otomatis di Keuangan.</p>
        <Link to="/app?ke=supermarket" className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 font-semibold text-white hover:bg-forest-2"><Plane size={17} />Terbang ke supermarket 3D</Link>
      </div>
      <div className="grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 content-start gap-5 [grid-template-columns:minmax(0,1fr)]">
          <Card className="relative overflow-hidden border-0 bg-[linear-gradient(135deg,#0b5e43,#17a463_60%,#5fcf4e)] text-white shadow-[6px_6px_0_#ffd977]">
            <span aria-hidden className="pointer-events-none absolute -top-10 -right-8 size-40 rounded-full bg-[#ffd977]/25" />
            <div className="relative flex flex-wrap items-center gap-4">
              <div className="min-w-[240px] flex-1">
                <p className="flex items-center gap-2 text-[0.8125rem] font-semibold text-brass-2"><Sparkles size={15} />Saran belanja</p>
                <p className="mt-1 font-display text-[1.375rem] leading-snug">Biar AI hitung berapa yang perlu dibeli.</p>
                <p className="mt-1 text-[0.875rem] text-white/70">Dihitung dari stok sekarang, batas aman, dan pemakaian 7 hari terakhir. Hasilnya masuk keranjang, kamu tetap bisa ubah.</p>
                {ai.note && <p className="mt-3 rounded-md bg-white/10 px-3 py-2 text-[0.875rem]">{ai.note}{ai.source && <span className="mt-0.5 block text-[0.75rem] text-white/60">{ai.source}</span>}</p>}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                <div className="rounded-md bg-white/10 p-1"><Segmented size="sm" label="Aman untuk berapa hari" value={days} onChange={setDays} options={[{ value: "3", label: "Aman 3 hari" }, { value: "7", label: "Aman 7 hari" }]} /></div>
                <Button variant="brass" loading={ai.busy} icon={<Sparkles size={16} />} onClick={() => ai.run(Number(days))}>Isi keranjang otomatis</Button>
              </div>
            </div>
          </Card>
          <section aria-label="Daftar bahan" className="relative overflow-hidden rounded-[8px] bg-[#fffdf3] shadow-[0_24px_40px_-30px_rgba(60,50,20,.7)] ring-1 ring-[#eadfc2] dark:bg-[#1f231b] dark:ring-[#34402c]">
            {/* jilid spiral */}
            <div aria-hidden className="flex h-7 items-center justify-around bg-[linear-gradient(180deg,#17a463,#0b8580)] px-4">{Array.from({ length: 14 }, (_, k) => <span key={k} className="h-4 w-2.5 rounded-full bg-[#f6f1e2] shadow-[inset_0_-2px_0_rgba(0,0,0,.2)]" />)}</div>
            <div className="flex flex-col gap-2 border-b-2 border-[#f2b8c2] px-4 py-3 sm:flex-row sm:items-center sm:pl-14">
              <h2 className="flex-1 font-display text-[1.35rem]">Catatan belanja</h2>
              <Select aria-label="Kategori" value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-44"><option value="all">Semua kategori</option>{ingCatsOf(ws).map((c) => <option key={c}>{c}</option>)}</Select>
              <label className="relative block sm:w-52"><span className="sr-only">Cari bahan</span><Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari…" className="h-10 w-full rounded-md border border-line-2 bg-card pr-3 pl-9 text-[0.9rem]" /></label>
            </div>
            <ul className="relative bg-[repeating-linear-gradient(180deg,transparent_0_55px,#cfe3f0_55px_56px)] before:absolute before:inset-y-0 before:left-10 before:w-px before:bg-[#f2b8c2] max-sm:before:hidden dark:bg-[repeating-linear-gradient(180deg,transparent_0_55px,#2d3a40_55px_56px)]">
              {list.map((i) => {
                const st = ingredientState(i);
                const inCart = lines[i.id] || 0;
                return (
                  <li key={i.id} className="relative flex min-h-14 items-center gap-3 py-1.5 pr-3 pl-4 sm:pl-14">
                    <span aria-hidden className={cx("grid size-5 shrink-0 place-items-center rounded-[4px] border-2 text-[0.7rem] font-black sm:absolute sm:left-[11px]", inCart ? "border-[#17a463] bg-[#17a463] text-white" : "border-[#9fb3a8]")}>{inCart ? "✓" : ""}</span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold"><span className={cx(st !== "ok" && "bg-[linear-gradient(transparent_55%,#ffd977_55%)] px-0.5 dark:bg-[linear-gradient(transparent_62%,rgba(242,169,59,.38)_62%)]", inCart > 0 && "line-through decoration-[#17a463] decoration-2")}>{i.name}</span>{stockBadge(ws, i.id)}</p>
                      <p className="text-[0.78rem] text-ink-3">Sisa {qtyUnit(i.stock, i.unit)} · aman ≥ {qtyUnit(i.safeMin, i.unit)} · {i.pack.label} {money(i.pack.price)}</p>
                    </div>
                    {inCart ? <span className="font-mono text-[0.8rem] font-bold text-[#17a463] whitespace-nowrap">×{inCart}</span> : null}
                    <button type="button" onClick={() => add(i.id)} aria-label={`Tambah ${i.name} ke keranjang`} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border-2 border-dashed border-[#17a463] px-2.5 text-[0.78rem] font-bold text-[#137a4b] transition-colors hover:border-solid hover:bg-[#17a463] hover:text-white dark:text-[#9fe08d]"><Plus size={13} />{i.pack.label}</button>
                  </li>
                );
              })}
            </ul>
          </section>
          <PurchaseHistory />
        </div>
        {/* keranjang: kolom lengket di layar lebar; di layar sempit jadi bilah melayang di bawah */}
        <div className="hidden @4xl:sticky @4xl:top-2 @4xl:block @4xl:self-start">
          <Card>
            <CardHead icon={<ShoppingCart size={18} />} title={`Keranjang${count ? ` · ${count} kemasan` : ""}`} desc="Dibayar dari kas rumah makan." />
            {cart}
          </Card>
        </div>
      </div>
      {count > 0 && (
        <button type="button" onClick={() => setCartOpen(true)} className="sticky bottom-3 z-20 mt-4 flex w-full items-center gap-3 rounded-2xl bg-[linear-gradient(135deg,#0f5a3c,#12804f)] px-4 py-3 text-left text-white shadow-[0_18px_40px_-16px_rgba(44,74,36,.8)] @4xl:hidden">
          <span className="grid size-10 place-items-center rounded-xl bg-white/15"><ShoppingCart size={19} /></span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">Keranjang · {count} kemasan</span><span className="text-[0.8125rem] text-white/75 num">{money(cartTotal(ws, lines))}</span></span>
          <span className="inline-flex items-center gap-1 font-semibold">Bayar<ChevronRight size={16} /></span>
        </button>
      )}
      <Modal open={cartOpen} onClose={() => setCartOpen(false)} title={`Keranjang · ${count} kemasan`} desc="Dibayar dari kas rumah makan." side>{cart}</Modal>
    </div>
  );
}

function PurchaseHistory() {
  const ws = useWs((s) => s.ws)!;
  const [open, setOpen] = useState<string | null>(null);
  const list = ws.purchases.slice().sort((a, b) => b.at - a.at).slice(0, 12);
  return (
    <section aria-label="Riwayat belanja">
      <h2 className="mb-2 flex items-center gap-2 font-display text-[1.2rem]"><ReceiptIcon size={18} />Nota belanja</h2>
      {!list.length ? <p className="text-ink-3">Belum ada belanja.</p> : (
        <ul className="-mx-1 flex gap-3 overflow-x-auto px-1 pt-1 pb-3 [scrollbar-width:thin]">
          {list.map((p, k) => {
            const on = open === p.id;
            return (
              <li key={p.id} className="w-[210px] shrink-0" style={{ rotate: `${[-1, 0.8, -0.4, 1.2][k % 4]}deg` }}>
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : p.id)} className="block w-full bg-[#fffef8] px-3.5 pt-3 pb-5 text-left font-mono text-[0.74rem] text-[#2b3a30] shadow-[0_12px_20px_-14px_rgba(0,0,0,.5)] [mask:conic-gradient(from_-45deg_at_bottom,#0000,#000_1deg_89deg,#0000_90deg)_50%/12px_100%] dark:bg-[#ecebe0]">
                  <span className="block text-center text-[0.8rem] font-bold">{p.supplier}</span>
                  <span className="block text-center text-[#7a877e]">{p.no} · {dateShort(p.at)} {time(p.at)}</span>
                  <span className="my-1.5 block border-t border-dashed border-[#b8c2ba]" />
                  {(on ? p.lines : p.lines.slice(0, 3)).map((l) => { const g = ws.ingredients.find((i) => i.id === l.ingredientId); return <span key={l.ingredientId} className="flex justify-between gap-2"><span className="truncate">{l.packs}× {g?.name || "Bahan terhapus"}</span><span className="num">{(l.packs * l.packPrice / 1000).toLocaleString("id-ID")}rb</span></span>; })}
                  {!on && p.lines.length > 3 && <span className="block text-[#7a877e]">+{p.lines.length - 3} bahan lagi…</span>}
                  <span className="my-1.5 block border-t border-dashed border-[#b8c2ba]" />
                  <span className="flex justify-between font-bold"><span>TOTAL</span><span className="num">{money(p.total)}</span></span>
                  <span className="block text-[#7a877e]">oleh {staffName(ws, p.by)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
