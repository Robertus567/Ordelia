import { useEffect, useMemo, useRef, useState } from "react";
import { Trash2, Bot, ArrowDownLeft, ArrowUpRight, Download, Wallet, TrendingUp, TrendingDown, Scale, CalendarDays, Receipt, ShoppingBasket, Users, Zap, House, Flame, Wrench, CircleDot, Banknote, QrCode, CreditCard, Landmark, HeartHandshake, ChevronLeft, ChevronRight } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import { trNow } from "../../ui/lang";
import type { FinanceCategory, PayMethod } from "../../domain/types";
import { canEdit } from "../../domain/roles";
import { PAY_LABEL } from "../../domain/reducer";
import { staffName, salesNet, cogs, uncostedSales, taxCollected } from "../../domain/logic";
import { Button, Field, Input, Modal, PageHead, Segmented, Select, Empty } from "../../ui/kit";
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
  // pajak PB1 disetor ke pemerintah, jadi tidak dihitung sebagai laba
  const tax = Math.min(taxCollected(ws, from, today + DAY), Math.max(0, costed));
  const gross = costed - tax - hpp;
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
    const rows = [["Tanggal", "Jam", "Jenis", "Kategori", "Metode", "Jumlah", "Catatan", "Dicatat oleh", "Otomatis"], ...ledger.map((e) => [dateShort(e.at), time(e.at), e.type === "in" ? "Uang masuk" : "Uang keluar", e.category, PAY_LABEL[e.method], String(e.amount), e.note, staffName(ws, e.by), e.auto ? "ya" : "tidak"])];
    // ikut bahasa tampilan: kolom & label bawaan diterjemahkan, catatan dan nama tetap apa adanya
    const tx = (c: string, i: number, r: number) => (r === 0 || i === 2 || i === 3 || i === 4 || i === 8 ? trNow(c) : c);
    const csv = rows.map((r, ri) => r.map((c, i) => `"${tx(String(c), i, ri).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv" }));
    a.download = `keuangan-${ws.settings.slug}-${period}.csv`;
    a.click();
  };

  // grafik mengisi lebar halaman buku kanan
  const box = useRef<HTMLDivElement>(null);
  const [chartH, setChartH] = useState(200);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setChartH(Math.max(180, Math.min(260, Math.round(e.contentRect.width * 0.42)))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  // catatan kas dibagi per lembar; pindah lembar dengan animasi membalik halaman
  const PER = 8;
  const [sheet, setSheet] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const sheets = Math.max(1, Math.ceil(ledger.length / PER));
  const sh = Math.min(sheet, sheets - 1);
  const flip = (d: 1 | -1) => { const n = Math.max(0, Math.min(sheets - 1, sh + d)); if (n !== sh) { setDir(d); setSheet(n); } };
  const groups = useMemo(() => {
    const g: { day: number; items: typeof ledger; net: number }[] = [];
    for (const e of ledger.slice(sh * PER, sh * PER + PER)) {
      const d = startOfDay(e.at);
      let cur = g[g.length - 1];
      if (!cur || cur.day !== d) g.push((cur = { day: d, items: [], net: 0 }));
      cur.items.push(e);
    }
    g.forEach((x) => (x.net = ledger.filter((e) => startOfDay(e.at) === x.day).reduce((t, e) => t + (e.type === "in" ? e.amount : -e.amount), 0)));
    return g;
  }, [ledger, sh]);
  const methodTotal = Object.values(byMethod).reduce((a, b) => a + b, 0);
  const rangeLabel = period === "today" ? dayLabel(today, today) : `${dateShort(from)} – ${dateShort(today)}`;
  const margin = costed - tax > 0 ? Math.round((gross / (costed - tax)) * 100) : null;

  return (
    <div>
      <PageHead how={["Setiap pembayaran di kasir atau dari HP tamu langsung tercatat sebagai uang masuk.", "Belanja bahan dari Stok & belanja tercatat sebagai uang keluar, lengkap dengan rinciannya.", "Gaji, listrik, sewa, dan biaya lain dicatat lewat tombol Uang keluar."]} eyebrow="Mengelola" title="Buku kas" desc="Penjualan dan belanja bahan menulis dirinya sendiri di buku ini. Potongan voucher & promo member ikut tercatat terpisah." />

      {/* pembatas buku: periode sebagai pita yang menjulur di atas buku */}
      <div className="relative mx-auto max-w-[1180px]">
        <div className="flex flex-wrap items-end justify-between gap-3 px-4 sm:px-8">
          <div role="radiogroup" aria-label="Periode" className="flex items-end gap-1.5">
            {([["today", "Hari ini", "#f49aa8"], ["7", "7 hari", "#ffd977"], ["30", "30 hari", "#8fd3f4"]] as [Period, string, string][]).map(([v, l, c]) => (
              <button key={v} type="button" role="radio" aria-checked={period === v} onClick={() => { setPeriod(v); setSheet(0); }}
                className={cx("relative rounded-t-xl px-4 font-extrabold text-[#1f3a2c] transition-all", period === v ? "h-12 pt-2 shadow-[0_-4px_10px_-6px_rgba(0,0,0,.3)]" : "h-9 opacity-75 hover:h-10 hover:opacity-100")} style={{ background: c }}>
                {l}{period === v && <span aria-hidden className="absolute inset-x-0 -bottom-2 h-2" style={{ background: c }} />}
              </button>
            ))}
          </div>
          <p className="inline-flex items-center gap-2 pb-2 text-[0.875rem] font-semibold text-ink-2"><CalendarDays size={16} className="text-forest" />{rangeLabel}</p>
        </div>

        <div className="relative rounded-[18px] bg-[linear-gradient(135deg,#17a463,#0b8580)] p-2 shadow-[0_30px_60px_-30px_rgba(11,133,128,.7)] sm:p-3">
          {/* catatan tempel untuk mencatat uang masuk / keluar */}
          {edit && (
            <div className="absolute top-[44%] -right-2 z-10 hidden flex-col gap-2 xl:flex">
              <button type="button" onClick={() => setAdding("in")} className="light-island flex h-11 items-center gap-1.5 rounded-r-xl rounded-l-sm bg-[#c9f0c0] pr-4 pl-3 font-extrabold text-[#0f5a3c] shadow-md transition-transform hover:translate-x-1"><ArrowDownLeft size={16} />Uang masuk</button>
              <button type="button" onClick={() => setAdding("out")} className="light-island flex h-11 items-center gap-1.5 rounded-r-xl rounded-l-sm bg-[#fbd0d7] pr-4 pl-3 font-extrabold text-[#8a2236] shadow-md transition-transform hover:translate-x-1"><ArrowUpRight size={16} />Uang keluar</button>
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[12px] lg:grid-cols-2">
            {/* ===== halaman kiri: ringkasan ===== */}
            <section aria-label="Ringkasan" className="od-paper relative p-5 pl-12 sm:p-8 sm:pl-16 lg:shadow-[inset_-26px_0_30px_-26px_rgba(0,0,0,.35)]">
              <p className="font-mono text-[0.75rem] font-bold tracking-wide text-[#e0566e] uppercase">Halaman ringkasan</p>
              <p className="mt-2 text-[0.9rem] font-bold text-ink-2">Selisih kas</p>
              <p className={cx("font-display text-[2.6rem] leading-none num", cash < 0 ? "text-bad" : "text-[#0f5a3c] dark:text-[#9fe08d]")}>{cash < 0 ? "−" : ""}{money(Math.abs(cash))}</p>
              <p className="mt-1 max-w-[42ch] text-[0.78rem] leading-snug text-ink-3">Masuk dikurangi keluar. Bukan laba: stok yang dibeli tapi belum terpakai ikut terhitung.</p>
              {edit && <div className="mt-3 flex gap-2 xl:hidden"><Button size="sm" variant="secondary" icon={<ArrowDownLeft size={15} />} onClick={() => setAdding("in")}>Uang masuk</Button><Button size="sm" icon={<ArrowUpRight size={15} />} onClick={() => setAdding("out")}>Uang keluar</Button></div>}

              <table className="mt-5 w-full text-[0.9rem]">
                <tbody>
                  <Line label="Uang masuk" icon={TrendingUp} tone="#0b8580" value={money(inSum)} sub={`Penjualan bersih ${money(sales)}${inSum - sales > 0 ? ` · lainnya ${money(inSum - sales)}` : ""}`} />
                  <Line label="Uang keluar" icon={TrendingDown} tone="#e0566e" value={`− ${money(outSum)}`} sub={outSum ? `Terbesar: ${byCat[0]?.[0] || "-"}` : "Belum ada pengeluaran"} />
                  <Line label="Laba kotor" icon={Scale} tone="#d98a12" value={`${gross < 0 ? "−" : ""}${money(Math.abs(gross))}`} bad={gross < 0} sub={costed > 0 ? `Penjualan ${money(costed)}${tax ? ` − pajak ${money(tax)}` : ""} − modal bahan ${money(hpp)}${margin != null ? ` · margin ${margin}%` : ""}` : "Belum ada penjualan dari kasir"} note={manual > 0 ? `${money(manual)} penjualan manual tidak dihitung (modal tidak diketahui)` : undefined} />
                  <Line label="Potongan pelanggan setia" icon={HeartHandshake} tone="#c23d5a" value={money(perkSum.v + perkSum.p)} sub={`${perkSum.n} tagihan · voucher tukar poin ${money(perkSum.v)} · promo ${money(perkSum.p)}. Sudah dipotong dari uang masuk.`} />
                </tbody>
              </table>

              <h3 className="mt-7 font-display text-[1.3rem]">Ke mana uang keluar</h3>
              {!byCat.length ? <p className="mt-1 text-[0.875rem] text-ink-3">Belum ada pengeluaran di periode ini.</p> : (
                <ul className="mt-2 grid gap-1.5" aria-label={byCat.map(([c, v]) => `${c} ${Math.round((v / outSum) * 100)}%`).join(", ")}>
                  {byCat.map(([c, v]) => { const st = catStyle(c); const pc = Math.round((v / outSum) * 100); return (
                    <li key={c} className="grid grid-cols-[1.6rem_minmax(0,1fr)_auto] items-center gap-x-2">
                      <st.I size={16} style={{ color: st.c }} />
                      <span className="relative min-w-0 text-[0.875rem] leading-snug [overflow-wrap:anywhere]"><span aria-hidden className="absolute inset-y-0.5 left-0 rounded-sm opacity-40" style={{ width: `${pc}%`, background: st.c }} /><span className="relative">{c} <span className="text-ink-3 num">· {pc}%</span></span></span>
                      <span className="text-[0.875rem] font-bold num">{money(v)}</span>
                    </li>); })}
                </ul>
              )}

              <h3 className="mt-7 font-display text-[1.3rem]">Pemasukan per metode</h3>
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(["cash", "qris", "debit", "transfer"] as PayMethod[]).map((m, i) => { const st = METHOD[m]; const v = byMethod[m] || 0; const pc = methodTotal ? Math.round((v / methodTotal) * 100) : 0; return (
                  <li key={m} className="grid justify-items-center text-center" style={{ transform: `rotate(${[-4, 3, -2, 5][i]}deg)` }}>
                    <span className="grid size-[74px] place-items-center rounded-full border-[3px] border-dashed bg-white/50 dark:bg-white/5" style={{ borderColor: st.c, color: st.c }}><span className="grid justify-items-center leading-none"><st.I size={18} /><b className="mt-1 text-[1rem]">{pc}%</b></span></span>
                    <span className="mt-1.5 text-[0.78rem] font-bold" style={{ color: st.c }}>{PAY_LABEL[m]}</span>
                    <span className="text-[0.78rem] font-semibold num">{money(v)}</span>
                  </li>); })}
              </ul>
            </section>

            {/* ===== halaman kanan: grafik + catatan kas per lembar ===== */}
            <section aria-label="Catatan kas" className="od-paper relative flex flex-col border-t-2 border-dashed border-[#17a463]/25 p-5 pl-12 sm:p-8 sm:pl-16 lg:border-t-0 lg:shadow-[inset_26px_0_30px_-26px_rgba(0,0,0,.3)]">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-mono text-[0.75rem] font-bold tracking-wide text-[#e0566e] uppercase">Arus kas {days} hari</p><p className="text-[0.78rem] text-ink-3">Ketuk batang untuk melihat angkanya.</p></div>
                <Button size="sm" variant="ghost" icon={<Download size={14} />} onClick={exportCsv}>CSV</Button>
              </div>
              <div ref={box} className="mt-2"><Bars data={chart} series={[{ name: "Uang masuk", color: SERIES.in }, { name: "Uang keluar", color: SERIES.out }]} height={chartH} /></div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[1.3rem]">Catatan kas <span className="font-sans text-[0.8rem] text-ink-3">· {ledger.length} catatan</span></h3>
                <div role="radiogroup" aria-label="Jenis catatan" className="inline-flex gap-1">
                  {([["all", "Semua"], ["in", "Masuk"], ["out", "Keluar"]] as ["all" | "in" | "out", string][]).map(([v, l]) => (
                    <button key={v} type="button" role="radio" aria-checked={kind === v} onClick={() => { setKind(v); setSheet(0); }} data-en={v === "in" ? "Money in" : v === "out" ? "Money out" : undefined}
                      className={cx("h-8 rounded-lg border-2 px-3 text-[0.8125rem] font-extrabold transition-colors", kind === v ? "border-[#1f3a2c] bg-[#1f3a2c] text-[#ffffff] dark:border-[#bfe8b3] dark:bg-[#bfe8b3] dark:text-[#10241a]" : "border-[#1f3a2c]/20 text-ink-2 hover:border-[#1f3a2c]/50")}>{l}</button>
                  ))}
                </div>
              </div>
              {!ledger.length ? <Empty title="Belum ada catatan" desc="Catatan muncul otomatis saat ada pembayaran atau belanja." /> : (
                <div key={sh + kind + period} className={cx("mt-2 min-h-[360px] flex-1 origin-left", dir > 0 ? "od-flip" : "od-flip-back")}>
                  {groups.map((g) => (
                    <section key={g.day} aria-label={dayLabel(g.day, today)} className="mt-2">
                      <h4 className="flex items-baseline justify-between gap-3 font-display text-[1.02rem] text-[#0b8580] dark:text-[#7fd8cf]">
                        <span>{dayLabel(g.day, today)}</span>
                        <span className={cx("font-sans text-[0.8125rem] font-bold num", g.net < 0 ? "text-bad" : "text-ok")}>{g.net < 0 ? "−" : "+"}{money(Math.abs(g.net))}</span>
                      </h4>
                      <ul>
                        {g.items.map((e) => { const st = catStyle(e.category); return (
                          <li key={e.id} className="flex min-h-8 items-center gap-2.5 py-1">
                            <st.I size={15} className="shrink-0" style={{ color: st.c }} />
                            <div className="min-w-0 flex-1 leading-tight">
                              <p className="text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{e.category}{e.auto && <Bot size={12} aria-label="otomatis" className="ml-1 inline text-ink-3" />}<span className="font-normal text-ink-3"> · {e.note}</span></p>
                              <p className="text-[0.72rem] text-ink-3"><span className="num">{time(e.at)}</span> · {staffName(ws, e.by)} · {PAY_LABEL[e.method]}</p>
                            </div>
                            <span className={cx("text-right text-[0.9rem] font-bold whitespace-nowrap num", e.type === "in" ? "text-ok" : "text-bad")}>{e.type === "in" ? "+" : "−"}{money(e.amount)}</span>
                            {edit && !e.auto && <button type="button" aria-label="Hapus catatan" onClick={() => setDel(e.id)} className="grid size-7 place-items-center rounded-full text-ink-3 hover:bg-bad-soft hover:text-bad"><Trash2 size={14} /></button>}
                          </li>); })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
              {ledger.length > 0 && (
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#17a463]/20 pt-3">
                  <button type="button" onClick={() => flip(-1)} disabled={sh === 0} className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[0.85rem] font-extrabold text-[#0f5a3c] hover:bg-[#17a463]/10 disabled:opacity-35 dark:text-[#bfe8b3]"><ChevronLeft size={16} />Lembar sebelumnya</button>
                  <span className="font-mono text-[0.8rem] font-bold text-ink-3">{sh + 1} / {sheets}</span>
                  <button type="button" onClick={() => flip(1)} disabled={sh >= sheets - 1} className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[0.85rem] font-extrabold text-[#0f5a3c] hover:bg-[#17a463]/10 disabled:opacity-35 dark:text-[#bfe8b3]">Balik lembar<ChevronRight size={16} /></button>
                </div>
              )}
            </section>
          </div>
          {/* punggung buku */}
          <div aria-hidden className="pointer-events-none absolute inset-y-3 left-1/2 hidden w-3 -translate-x-1/2 bg-[linear-gradient(90deg,rgba(0,0,0,.18),rgba(0,0,0,0)_40%,rgba(0,0,0,0)_60%,rgba(0,0,0,.18))] lg:block" />
        </div>
      </div>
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

/** Satu baris buku: ikon tinta, label, nilai rata kanan, keterangan kecil di bawahnya. */
function Line({ icon: I, label, value, tone, sub, note, bad }: { icon: typeof Wallet; label: string; value: string; tone: string; sub?: string; note?: string; bad?: boolean }) {
  return (
    <tr className="border-b border-dashed border-[#17a463]/30 align-top">
      <td className="w-7 py-2.5"><I size={17} style={{ color: tone }} /></td>
      <td className="py-2.5 pr-2"><p className="font-bold">{label}</p>{sub && <p className="text-[0.75rem] leading-snug text-ink-3">{sub}</p>}{note && <p className="text-[0.72rem] leading-snug text-ink-3 italic">{note}</p>}</td>
      <td className={cx("py-2.5 text-right font-display text-[1.25rem] whitespace-nowrap num", bad && "text-bad")}>{value}</td>
    </tr>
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
