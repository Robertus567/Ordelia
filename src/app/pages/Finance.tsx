import { useEffect, useMemo, useRef, useState } from "react";
import { Trash2, Bot, ArrowDownLeft, ArrowUpRight, Download, Wallet, TrendingUp, TrendingDown, Scale, CalendarDays, ChevronDown, Receipt, ShoppingBasket, Users, Zap, House, Flame, Wrench, CircleDot, Banknote, QrCode, CreditCard, Landmark, HeartHandshake } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import type { FinanceCategory, PayMethod } from "../../domain/types";
import { canEdit } from "../../domain/roles";
import { PAY_LABEL } from "../../domain/reducer";
import { staffName, salesNet, cogs, uncostedSales } from "../../domain/logic";
import { Button, Card, CardHead, Field, Input, Modal, PageHead, Segmented, Select, Empty } from "../../ui/kit";
import { Bars, SERIES } from "../../ui/Bars";
import { DAY, cx, dateShort, money, startOfDay, time, uid } from "../../lib/format";
import { toast } from "../../store/toast";

const OUT_CATS: FinanceCategory[] = ["Belanja bahan", "Gaji", "Listrik & air", "Sewa", "Gas", "Perawatan", "Lainnya"];
const IN_CATS: FinanceCategory[] = ["Penjualan", "Lainnya"];
type Period = "today" | "7" | "30";

export default function Finance() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const edit = canEdit(me.role, "keuangan");
  const [period, setPeriod] = useState<Period>("7");
  const [kind, setKind] = useState<"all" | "in" | "out">("all");
  const [adding, setAdding] = useState<"in" | "out" | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const today = startOfDay(Date.now());
  const from = period === "today" ? today : today - (Number(period) - 1) * DAY;
  const entries = useMemo(() => ws.finance.filter((f) => f.at >= from), [ws.finance, from]);
  const inSum = entries.filter((e) => e.type === "in").reduce((t, e) => t + e.amount, 0);
  const outSum = entries.filter((e) => e.type === "out").reduce((t, e) => t + e.amount, 0);
  const sales = salesNet(ws, from, today + DAY);
  const hpp = cogs(ws, from, today + DAY);
  // penjualan manual tanpa data modal tidak ikut laba kotor, supaya margin tidak tampak 100%
  const manual = Math.min(uncostedSales(ws, from, today + DAY), Math.max(0, sales));
  const costed = sales - manual;
  const gross = costed - hpp;
  const cash = inSum - outSum;
  // potongan program pelanggan setia (voucher tukar poin & promo) pada tagihan lunas di periode ini
  const perkSum = useMemo(() => {
    let v = 0, p = 0, n = 0;
    for (const b of ws.bills) {
      if (b.status !== "paid" || !b.perks?.length) continue;
      const at = b.payment?.paidAt || 0;
      if (at < from || at >= today + DAY) continue;
      n++;
      for (const x of b.perks) if (x.kind === "voucher") v += x.amount; else p += x.amount;
    }
    return { v, p, n };
  }, [ws.bills, from, today]);
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    entries.filter((e) => e.type === "out").forEach((e) => m.set(e.category, (m.get(e.category) || 0) + e.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [entries]);
  const byMethod = useMemo(() => {
    const m: Record<string, number> = {};
    entries.filter((e) => e.type === "in").forEach((e) => (m[e.method] = (m[e.method] || 0) + e.amount));
    return m;
  }, [entries]);
  const days = period === "30" ? 30 : 14;
  const chart = useMemo(() => Array.from({ length: days }, (_, k) => {
    const d0 = today - (days - 1 - k) * DAY;
    const es = ws.finance.filter((f) => f.at >= d0 && f.at < d0 + DAY);
    const dt = new Date(d0);
    return { label: String(dt.getDate()), full: dateShort(d0), values: [es.filter((e) => e.type === "in").reduce((t, e) => t + e.amount, 0), es.filter((e) => e.type === "out").reduce((t, e) => t + e.amount, 0)] };
  }), [ws.finance, today, days]);
  const ledger = entries.filter((e) => kind === "all" || e.type === kind);

  const exportCsv = () => {
    const rows = [["Tanggal", "Jam", "Jenis", "Kategori", "Metode", "Jumlah", "Catatan", "Dicatat oleh", "Otomatis"], ...ledger.map((e) => [dateShort(e.at), time(e.at), e.type === "in" ? "Masuk" : "Keluar", e.category, PAY_LABEL[e.method], String(e.amount), e.note, staffName(ws, e.by), e.auto ? "ya" : "tidak"])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = `keuangan-${ws.settings.slug}-${period}.csv`;
    a.click();
  };

  const [shown, setShown] = useState(40);
  // grafik mengisi tinggi kartu (di layar lebar kolom kanan lebih tinggi) supaya tidak ada ruang kosong
  const box = useRef<HTMLDivElement>(null);
  const [chartH, setChartH] = useState(230);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setChartH(Math.max(230, Math.min(600, Math.round(e.contentRect.height) - 50))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const groups = useMemo(() => {
    const g: { day: number; items: typeof ledger; net: number }[] = [];
    for (const e of ledger.slice(0, shown)) {
      const d = startOfDay(e.at);
      let cur = g[g.length - 1];
      if (!cur || cur.day !== d) g.push((cur = { day: d, items: [], net: 0 }));
      cur.items.push(e);
    }
    // total harian dihitung dari semua catatan hari itu, bukan hanya yang sedang tampil
    g.forEach((x) => (x.net = ledger.filter((e) => startOfDay(e.at) === x.day).reduce((t, e) => t + (e.type === "in" ? e.amount : -e.amount), 0)));
    return g;
  }, [ledger, shown]);
  const methodTotal = Object.values(byMethod).reduce((a, b) => a + b, 0);
  const rangeLabel = period === "today" ? dayLabel(today, today) : `${dateShort(from)} – ${dateShort(today)}`;

  return (
    <div>
      <PageHead how={["Setiap pembayaran di kasir atau dari HP tamu langsung tercatat sebagai uang masuk.", "Belanja bahan dari Stok & belanja tercatat sebagai uang keluar, lengkap dengan rinciannya.", "Gaji, listrik, sewa, dan biaya lain dicatat lewat tombol Uang keluar."]} eyebrow="Mengelola" title="Buku kas" desc="Penjualan dan belanja bahan menulis dirinya sendiri di buku ini. Potongan voucher & promo member ikut tercatat terpisah."
        actions={edit && <><Button variant="secondary" icon={<ArrowDownLeft size={17} />} onClick={() => setAdding("in")}>Uang masuk</Button><Button icon={<ArrowUpRight size={17} />} onClick={() => setAdding("out")}>Uang keluar</Button></>} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Periode" className="inline-flex gap-1 rounded-full bg-card p-1 ring-1 ring-line">
          {([["today", "Hari ini"], ["7", "7 hari"], ["30", "30 hari"]] as [Period, string][]).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={period === v} onClick={() => { setPeriod(v); setShown(40); }}
              className={cx("h-9 rounded-full px-4 text-[0.875rem] font-bold transition-all", period === v ? "bg-[linear-gradient(135deg,#5fcf4e,#17a463)] text-white shadow-[0_8px_18px_-10px_#17a463]" : "text-ink-2 hover:text-ink")}>{l}</button>
          ))}
        </div>
        <p className="inline-flex items-center gap-2 text-[0.875rem] font-semibold text-ink-2"><CalendarDays size={16} className="text-forest" />{rangeLabel}</p>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.25fr)_repeat(3,minmax(0,1fr))]">
        <div className="relative overflow-hidden rounded-[24px] p-5 text-white shadow-[0_20px_40px_-26px_#0b8580]" style={{ background: cash < 0 ? "linear-gradient(135deg,#f49aa8,#e0566e 55%,#b8344f)" : "linear-gradient(135deg,#5fcf4e,#17a463 55%,#0b8580)" }}>
          <Wallet aria-hidden size={120} strokeWidth={1.2} className="pointer-events-none absolute -right-5 -bottom-6 opacity-15" />
          <p className="text-[0.875rem] font-bold text-white/90">Selisih kas</p>
          <p className="mt-1 font-display text-[2.1rem] leading-tight num">{cash < 0 ? "−" : ""}{money(Math.abs(cash))}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-[0.8125rem] font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1"><ArrowDownLeft size={14} />{money(inSum)}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1"><ArrowUpRight size={14} />{money(outSum)}</span>
          </div>
          <p className="mt-2 max-w-[34ch] text-[0.75rem] leading-snug text-white/85">Masuk dikurangi keluar. Bukan laba: stok yang dibeli tapi belum terpakai ikut terhitung.</p>
        </div>
        <Tile icon={TrendingUp} label="Uang masuk" value={money(inSum)} c={["#3cc8f5", SERIES.in, "#ebe8ff"]} sub={`Penjualan bersih ${money(sales)}${inSum - sales > 0 ? ` · lainnya ${money(inSum - sales)}` : ""}`} />
        <Tile icon={TrendingDown} label="Uang keluar" value={money(outSum)} c={["#ffb03b", SERIES.out, "#ffe6ea"]} sub={outSum ? `Terbesar: ${byCat[0]?.[0] || "-"}` : "Belum ada pengeluaran"} />
        <Tile icon={Scale} label="Laba kotor" value={`${gross < 0 ? "−" : ""}${money(Math.abs(gross))}`} bad={gross < 0} c={["#ffd977", "#d98a12", "#fff3cf"]}
          sub={costed > 0 ? `Penjualan ${money(costed)} − modal bahan ${money(hpp)}` : "Belum ada penjualan dari kasir"} badge={costed > 0 ? `margin ${Math.round((gross / costed) * 100)}%` : undefined}
          note={manual > 0 ? `${money(manual)} penjualan manual tidak dihitung (modal tidak diketahui)` : undefined} />
      </div>

      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card className="flex flex-col">
          <CardHead title={`Arus kas ${days} hari terakhir`} desc="Arahkan kursor atau ketuk batang untuk melihat angkanya." />
          <div ref={box} className="relative min-h-[280px] flex-1"><div className="absolute inset-x-0 top-0"><Bars data={chart} series={[{ name: "Uang masuk", color: SERIES.in }, { name: "Uang keluar", color: SERIES.out }]} height={chartH} /></div></div>
        </Card>
        <div className="grid content-start gap-5">
          <Card>
            <CardHead title="Ke mana uang keluar" desc={outSum ? `${byCat.length} kategori · total ${money(outSum)}` : undefined} />
            {!byCat.length ? <p className="text-[0.875rem] text-ink-3">Belum ada pengeluaran di periode ini.</p> : (
              <>
                <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-line" role="img" aria-label={byCat.map(([c, v]) => `${c} ${Math.round((v / outSum) * 100)}%`).join(", ")}>
                  {byCat.map(([c, v], i) => <span key={c} className={cx("h-full", i > 0 && "border-l-2 border-card")} style={{ width: `${(v / outSum) * 100}%`, background: catStyle(c).c }} />)}
                </div>
                <ul className="grid gap-2">
                  {byCat.map(([c, v]) => { const st = catStyle(c); return (
                    <li key={c} className="flex items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl" style={{ background: st.soft, color: st.c }}><st.I size={15} /></span>
                      <span className="min-w-0 flex-1 text-[0.875rem]">{c}</span>
                      <span className="text-[0.75rem] text-ink-3 num">{Math.round((v / outSum) * 100)}%</span>
                      <span className="w-[7.5rem] text-right text-[0.875rem] font-semibold num">{money(v)}</span>
                    </li>); })}
                </ul>
              </>
            )}
          </Card>
          <Card>
            <CardHead title="Pemasukan per metode" />
            <ul className="grid grid-cols-2 gap-2">
              {(["cash", "qris", "debit", "transfer"] as PayMethod[]).map((m) => { const st = METHOD[m]; const v = byMethod[m] || 0; return (
                <li key={m} className="rounded-[16px] p-3" style={{ background: st.soft }}>
                  <p className="flex items-center gap-1.5 text-[0.8125rem] font-bold" style={{ color: st.c }}><st.I size={15} />{PAY_LABEL[m]}</p>
                  <p className="mt-1 text-[0.9375rem] font-bold num">{money(v)}</p>
                  <div className="mt-1.5 h-1.5 rounded-full bg-white/70"><div className="h-full rounded-full" style={{ width: `${methodTotal ? (v / methodTotal) * 100 : 0}%`, background: st.c }} /></div>
                </li>); })}
            </ul>
            <div className="mt-4 rounded-[16px] bg-[linear-gradient(120deg,#fde3e8,#fff3c4)] px-3.5 py-3 text-[0.8125rem] dark:bg-[linear-gradient(120deg,#3d2229,#3a3016)]">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="inline-flex items-center gap-1.5 font-bold text-[#c23d5a]"><HeartHandshake size={15} />Potongan pelanggan setia</span><b className="font-display text-[1.15rem] num">{money(perkSum.v + perkSum.p)}</b></div>
              <p className="mt-1 text-ink-3">{perkSum.n} tagihan · voucher tukar poin {money(perkSum.v)} · promo {money(perkSum.p)}. Sudah dipotong dari uang masuk.</p>
            </div>
          </Card>
        </div>
      </div>

      <Card pad={false}>
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
          <div className="flex-1"><h2 className="font-display text-[1.3rem] leading-tight">Catatan kas</h2><p className="text-[0.8125rem] text-ink-3">{ledger.length} catatan di periode ini</p></div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="Jenis catatan" className="inline-flex gap-1 rounded-full bg-paper-2 p-1">
              {([["all", "Semua"], ["in", "Masuk"], ["out", "Keluar"]] as ["all" | "in" | "out", string][]).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={kind === v} onClick={() => { setKind(v); setShown(40); }}
                  className={cx("h-8 rounded-full px-3.5 text-[0.8125rem] font-bold transition-all", kind === v ? "text-white" : "text-ink-2 hover:text-ink")}
                  style={kind === v ? { background: v === "in" ? `linear-gradient(135deg,#3cc8f5,${SERIES.in})` : v === "out" ? `linear-gradient(135deg,#ffb03b,${SERIES.out})` : "linear-gradient(135deg,#5fcf4e,#17a463)" } : undefined}>{l}</button>
              ))}
            </div>
            <Button size="sm" variant="secondary" icon={<Download size={14} />} onClick={exportCsv}>Unduh CSV</Button>
          </div>
        </div>
        {!ledger.length ? <Empty title="Belum ada catatan" desc="Catatan muncul otomatis saat ada pembayaran atau belanja." /> : (
          <div>
            {groups.map((g) => (
              <section key={g.day} aria-label={dayLabel(g.day, today)}>
                <h3 className="sticky top-0 z-[1] flex items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 py-2 font-sans text-[0.8125rem] font-bold tracking-normal text-ink-2 backdrop-blur">
                  <span>{dayLabel(g.day, today)}</span>
                  <span className={cx("num", g.net < 0 ? "text-bad" : "text-ok")}>{g.net < 0 ? "−" : "+"}{money(Math.abs(g.net))}</span>
                </h3>
                <ul className="divide-y divide-line">
                  {g.items.map((e) => { const st = catStyle(e.category); return (
                    <li key={e.id} className="flex items-start gap-3 px-4 py-3">
                      <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl" style={{ background: st.soft, color: st.c }}><st.I size={18} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">{e.category}{e.auto && <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-[0.7rem] font-bold text-ink-3"><Bot size={11} />otomatis</span>}</p>
                        <p className="text-[0.8125rem] text-ink-3"><span className="num">{time(e.at)}</span> · {e.note} · {staffName(ws, e.by)} · {PAY_LABEL[e.method]}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className={cx("text-right text-[0.9375rem] font-bold whitespace-nowrap num", e.type === "in" ? "text-ok" : "text-bad")}>{e.type === "in" ? "+" : "−"}{money(e.amount)}</span>
                        {edit && !e.auto && <button type="button" aria-label="Hapus catatan" onClick={() => setDel(e.id)} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-bad-soft hover:text-bad"><Trash2 size={15} /></button>}
                      </div>
                    </li>); })}
                </ul>
              </section>
            ))}
            {ledger.length > shown && (
              <div className="border-t border-line p-3 text-center">
                <Button variant="ghost" icon={<ChevronDown size={16} />} onClick={() => setShown((n) => n + 60)}>Tampilkan lagi ({ledger.length - shown} catatan)</Button>
              </div>
            )}
          </div>
        )}
      </Card>
      {adding && <EntryDialog kind={adding} onClose={() => setAdding(null)} />}
      <Modal open={!!del} onClose={() => setDel(null)} size="sm" title="Hapus catatan ini?" desc="Catatan otomatis (penjualan dan belanja) tidak bisa dihapus dari sini."
        footer={<><Button variant="ghost" onClick={() => setDel(null)}>Batal</Button><Button variant="danger" onClick={() => { if (act({ type: "finance/delete", entryId: del! } as any).ok) setDel(null); }}>Hapus</Button></>}><span /></Modal>
    </div>
  );
}

/** Warna & ikon per kategori kas: dipakai sama di batang pengeluaran dan buku kas. */
const CAT_STYLE: Record<FinanceCategory, { I: typeof Wallet; c: string; soft: string }> = {
  Penjualan: { I: Receipt, c: "#17a463", soft: "#dcf5e3" },
  "Belanja bahan": { I: ShoppingBasket, c: "#e0951f", soft: "#fff1c9" },
  Gaji: { I: Users, c: "#7b55c9", soft: "#efe7fc" },
  "Listrik & air": { I: Zap, c: "#2f78c8", soft: "#e1eefb" },
  Sewa: { I: House, c: "#e0566e", soft: "#fde3e8" },
  Gas: { I: Flame, c: "#e5532e", soft: "#ffe6dc" },
  Perawatan: { I: Wrench, c: "#14897d", soft: "#dcf4f0" },
  Lainnya: { I: CircleDot, c: "#6b7a70", soft: "#eceee9" },
};
const catStyle = (c: string) => CAT_STYLE[c as FinanceCategory] || CAT_STYLE.Lainnya;
const METHOD: Record<PayMethod, { I: typeof Wallet; c: string; soft: string }> = {
  cash: { I: Banknote, c: "#17a463", soft: "#e3f6e8" },
  qris: { I: QrCode, c: "#7b55c9", soft: "#efe7fc" },
  debit: { I: CreditCard, c: "#2f78c8", soft: "#e1eefb" },
  transfer: { I: Landmark, c: "#d98a12", soft: "#fff3cf" },
};
const dayLabel = (d: number, today: number) => {
  const base = new Date(d).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "short" });
  return d === today ? `Hari ini · ${base}` : d === today - DAY ? `Kemarin · ${base}` : base.charAt(0).toUpperCase() + base.slice(1);
};

function Tile({ icon: I, label, value, c, sub, badge, note, bad }: { icon: typeof Wallet; label: string; value: string; c: [string, string, string]; sub?: string; badge?: string; note?: string; bad?: boolean }) {
  return (
    <div className="rounded-[24px] p-5 ring-1 ring-line" style={{ background: `linear-gradient(160deg, ${c[2]}, var(--color-card) 75%)` }}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[0.875rem] font-bold text-ink-2"><span className="grid size-8 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]})` }}><I size={16} /></span>{label}</p>
        {badge && <span className="rounded-full px-2 py-0.5 text-[0.72rem] font-bold whitespace-nowrap" style={{ background: c[2], color: c[1] }}>{badge}</span>}
      </div>
      <p className={cx("mt-2 font-display text-[1.75rem] leading-tight num", bad && "text-bad")}>{value}</p>
      {sub && <p className="mt-0.5 text-[0.75rem] leading-snug text-ink-3">{sub}</p>}
      {note && <p className="mt-1 text-[0.72rem] leading-snug text-ink-3 italic">{note}</p>}
    </div>
  );
}

function EntryDialog({ kind, onClose }: { kind: "in" | "out"; onClose: () => void }) {
  const cats = kind === "in" ? IN_CATS : OUT_CATS;
  const [cat, setCat] = useState<FinanceCategory>(kind === "in" ? "Lainnya" : "Gaji");
  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<PayMethod>("cash");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const save = () => {
    const e: Record<string, string> = {};
    if (!(amount >= 1000)) e.amount = "Jumlah minimal Rp 1.000.";
    if (amount > 1_000_000_000) e.amount = "Jumlah terlalu besar. Periksa lagi angkanya.";
    if (!note.trim()) e.note = "Tulis keterangan singkat, misalnya “Gaji Kenneth minggu ke-2”.";
    setErr(e);
    if (Object.keys(e).length) return;
    if (act({ type: "finance/add", entryId: uid("f"), kind, category: cat, amount, method, note: note.trim() } as any).ok) { toast({ tone: "good", title: kind === "in" ? "Uang masuk dicatat" : "Uang keluar dicatat", body: `${cat} · ${money(amount)}` }); onClose(); }
  };
  return (
    <Modal open onClose={onClose} size="sm" title={kind === "in" ? "Catat uang masuk" : "Catat uang keluar"} desc={kind === "out" ? "Untuk belanja bahan, pakai halaman Belanja supaya stok ikut bertambah." : "Penjualan dari kasir sudah tercatat otomatis."}
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></>}>
      <div className="grid gap-4">
        <Field label="Kategori"><Select value={cat} onChange={(e) => setCat(e.target.value as FinanceCategory)}>{cats.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <Field label="Jumlah" required error={err.amount}><Input autoFocus inputMode="numeric" prefix="Rp" value={amount ? amount.toLocaleString("id-ID") : ""} onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, "")))} invalid={!!err.amount} /></Field>
        <Field label="Metode"><Segmented size="sm" label="Metode" value={method} onChange={setMethod} options={(["cash", "transfer", "qris", "debit"] as PayMethod[]).map((m) => ({ value: m, label: PAY_LABEL[m] }))} /></Field>
        <Field label="Keterangan" required error={err.note}><Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} invalid={!!err.note} /></Field>
      </div>
    </Modal>
  );
}
