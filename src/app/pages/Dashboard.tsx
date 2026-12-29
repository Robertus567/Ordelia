import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, AlertTriangle, Clock, PackageX, Armchair, ArrowRight, TrendingUp, TrendingDown, HeartHandshake, Leaf } from "lucide-react";
import { useWs, useMe } from "../../store/ws";
import { availabilityAll, ingredientState, tableState, kitchenTickets, billPlace, salesNet } from "../../domain/logic";
import type { DailyInput, DailyOutput } from "../../domain/ai-shared";
import { askAi, AI_SOURCE_LABEL } from "../../lib/ai";
import { Button, Card, CardHead, Badge } from "../../ui/kit";
import { Bars, SERIES } from "../../ui/Bars";
import { DAY, cx, dateLong, dateShort, money, qtyUnit, startOfDay } from "../../lib/format";
import { useNow } from "../useNow";
import { TABLE_STYLE } from "./Tables";

export default function Dashboard() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const now = useNow(30000);
  const today = startOfDay(now);
  const paid = (from: number, to: number) => ws.bills.filter((b) => b.status === "paid" && b.payment && b.payment.paidAt >= from && b.payment.paidAt < to);
  const tBills = paid(today, today + DAY);
  // angka penjualan diambil dari buku Keuangan (sama persis dengan Keuangan → Penjualan bersih)
  const sales = salesNet(ws, today, today + DAY);
  const salesY = salesNet(ws, today - DAY, now - DAY);
  const salesYFull = salesNet(ws, today - DAY, today);
  const diff = salesY ? Math.round(((sales - salesY) / salesY) * 100) : null;
  const avail = useMemo(() => availabilityAll(ws), [ws]);
  const soldOut = ws.menu.filter((m) => m.active && (avail[m.id]?.portions ?? 0) <= 0);
  const low = ws.ingredients.filter((i) => ingredientState(i) !== "ok").sort((a, b) => a.stock / Math.max(1, a.safeMin) - b.stock / Math.max(1, b.safeMin));
  const tickets = kitchenTickets(ws);
  const late = tickets.flatMap((t) => t.items.map((item) => ({ item, place: billPlace(ws, t.bill) }))).filter((t) => t.item.status !== "ready" && (now - (t.item.at.cooking || t.item.at.queued)) / 60000 > ws.settings.lateAfterMin);
  const openBills = ws.bills.filter((b) => b.status === "open" || b.status === "requested");
  const top = useMemo(() => {
    const m = new Map<string, number>();
    const ids = new Set(tBills.map((b) => b.id));
    ws.orders.filter((o) => ids.has(o.billId)).forEach((o) => o.items.filter((i) => i.status === "served").forEach((i) => m.set(i.name, (m.get(i.name) || 0) + i.qty)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [ws.orders, tBills]);
  const cookTimes = ws.orders.flatMap((o) => o.items).filter((i) => i.at.cooking && i.at.ready && i.at.ready >= today).map((i) => (i.at.ready! - i.at.cooking!) / 60000);
  const avgCook = cookTimes.length ? Math.round(cookTimes.reduce((a, b) => a + b, 0) / cookTimes.length) : 0;
  const chart = Array.from({ length: 14 }, (_, k) => {
    const d0 = today - (13 - k) * DAY;
    const v = salesNet(ws, d0, d0 + DAY);
    return { label: k === 13 ? "Hari ini" : String(new Date(d0).getDate()), full: dateShort(d0), values: [v] };
  });
  const hour = new Date(now).getHours();
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";

  const L = ws.loyalty;
  const memberToday = new Set(tBills.filter((b) => b.customerId && L?.members.some((m) => m.customerId === b.customerId)).map((b) => b.customerId)).size;
  const pointsToday = tBills.reduce((t, b) => t + (b.payment?.points || 0), 0);
  const perkToday = tBills.reduce((t, b) => t + (b.payment?.perk || 0), 0);
  const busyTables = ws.tables.filter((t) => tableState(ws, t) !== "free").length;
  const alerts = late.length + soldOut.length + low.length + ws.tables.filter((t) => t.needsCleaning).length;

  return (
    <div>
      {/* Papan pagi: sapaan dan angka utama dalam satu bidang, bukan deretan kartu */}
      <section className="card relative mb-5 overflow-hidden bg-window p-0">
        <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-64 rounded-full bg-forest-soft opacity-70" />
        <div className="relative grid gap-6 p-5 md:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-display text-[0.98rem] text-brass italic"><span aria-hidden className="size-1.5 rounded-full bg-current" />{dateLong(now)}</p>
            <h1 className="mt-1 text-[2rem] leading-[1.08] font-medium md:text-[2.5rem]">{greet}, {shortName(me.name)}.</h1>
            <p className="mt-2 max-w-[56ch] text-[0.9375rem] text-ink-2">Begini suasana {ws.settings.name} saat ini. {alerts ? <>Ada <b className="text-ink">{alerts} hal</b> yang sebaiknya disentuh lebih dulu.</> : "Tidak ada yang mendesak, semuanya berjalan tenang."}</p>
          </div>
          <div className="lg:text-right">
            <p className="text-[0.8125rem] font-semibold text-ink-3">Penjualan hari ini</p>
            <p className="font-display text-[2.6rem] leading-none font-medium whitespace-nowrap num md:text-[3rem]">{money(sales)}</p>
            <p className="mt-1.5 text-[0.8125rem] text-ink-3">{diff === null ? (salesYFull ? `Kemarin seharian ${money(salesYFull)}` : "Kemarin belum ada penjualan") : <span className={cx("inline-flex items-center gap-1 font-semibold", diff >= 0 ? "text-ok" : "text-bad")}>{diff >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}{`${diff >= 0 ? "Naik" : "Turun"} ${Math.abs(diff)}% dari jam yang sama kemarin`}</span>}</p>
          </div>
        </div>
        <dl className="relative grid grid-cols-2 border-t border-line/80 bg-card/60 md:grid-cols-4 md:divide-x md:divide-line/80">
          <Figure color="#4a7fd6" label="Tagihan lunas" value={String(tBills.length)} sub={tBills.length ? `rata-rata ${money(tBills.reduce((t, b) => t + b.payment!.total, 0) / tBills.length)}` : "belum ada"} />
          <Figure color="#36b0c4" label="Tamu dilayani" value={String(openBills.length)} sub={`${busyTables} dari ${ws.tables.length} meja terisi`} />
          <Figure color="#ef8a3c" label="Rata-rata masak" value={avgCook ? `${avgCook} mnt` : "–"} sub={late.length ? <span className="text-bad">{late.length} lewat {ws.settings.lateAfterMin} menit</span> : "tidak ada yang terlambat"} />
          <Figure color="#e4566e" label="Member belanja" value={String(memberToday)} sub={pointsToday ? `+${pointsToday} poin dibagikan` : "belum ada poin hari ini"} />
        </dl>
      </section>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        {/* kolom kiri: yang mendesak lebih dulu */}
        <div className="grid content-start gap-5 xl:order-none">
          <Card>
            <CardHead icon={<AlertTriangle size={16} />} title="Perlu ditangani" desc={alerts ? "Urut dari yang paling mendesak." : undefined} />
            <ol className="relative grid gap-1 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-line">
              {late.slice(0, 3).map((t) => <Alert key={t.item.id} icon={<Clock size={15} />} tone="bad" to="/app/dapur" title={`${t.item.qty}× ${t.item.name} terlambat`} body={`${t.place} · sudah ${Math.round((now - (t.item.at.cooking || t.item.at.queued)) / 60000)} menit`} />)}
              {soldOut.slice(0, 4).map((m) => <Alert key={m.id} icon={<PackageX size={15} />} tone="bad" to="/app/persediaan?tab=belanja" title={`${m.name} habis`} body={avail[m.id]?.limiting ? `Kurang ${avail[m.id].limiting!.ingredient.name}. Tamu belum bisa memesan.` : "Tamu belum bisa memesan hidangan ini."} />)}
              {low.slice(0, 5).map((i) => <Alert key={i.id} icon={<AlertTriangle size={15} />} tone={ingredientState(i) === "low" ? "warn" : "bad"} to="/app/persediaan" title={`${i.name}: sisa ${qtyUnit(i.stock, i.unit)}`} body={`Batas aman ${qtyUnit(i.safeMin, i.unit)}`} />)}
              {ws.tables.filter((t) => t.needsCleaning).slice(0, 3).map((t) => <Alert key={t.id} icon={<Armchair size={15} />} tone="warn" to="/app/meja" title={`Meja ${t.code} belum dirapikan`} body="Tamu baru belum bisa duduk di sini." />)}
              {!late.length && !soldOut.length && !low.length && <li className="relative rounded-[14px] bg-ok-soft px-4 py-6 text-center font-display text-ok italic">Semua berjalan tenang. Tidak ada yang mendesak.</li>}
            </ol>
          </Card>
          <DailyBrief input={{ restaurant: ws.settings.name, sales, salesYesterday: salesY, bills: tBills.length, avgTicket: tBills.length ? Math.round(sales / tBills.length) : 0, topMenus: top.map(([n]) => n).slice(0, 3), soldOut: soldOut.map((m) => m.name).slice(0, 4), lowStock: low.map((i) => i.name).slice(0, 5), avgCookMin: avgCook, lateCount: late.length, openBills: openBills.length }} />
        </div>

        {/* kolom kanan: tren, meja, menu laris, pelanggan setia */}
        <div className="grid content-start gap-5">
          <Card>
            <CardHead title="Penjualan 14 hari" desc="Dari pembayaran yang sudah lunas." right={<Link to="/app/keuangan" className="inline-flex items-center gap-1 text-[0.875rem] font-semibold text-forest hover:underline">Buku kas<ArrowRight size={14} /></Link>} />
            <Bars data={chart} series={[{ name: "Penjualan", color: SERIES.in }]} highlightLast height={190} />
          </Card>
          <div className="grid gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <Card>
              <CardHead title="Meja saat ini" right={<Link to="/app/meja" className="inline-flex items-center gap-1 text-[0.875rem] font-semibold text-forest hover:underline">Buka<ArrowRight size={14} /></Link>} />
              <div className="grid gap-4">
                {ws.floors.slice().sort((a, b) => a.level - b.level).map((f) => {
                  const ts = ws.tables.filter((t) => t.floorId === f.id);
                  return (
                    <div key={f.id}>
                      <p className="mb-2 font-display text-[0.92rem] text-ink-2 italic">{`${f.name}${f.label ? ` · ${f.label}` : ""}`}</p>
                      <div className="flex flex-wrap gap-2">
                        {ts.map((t) => { const s = tableState(ws, t); return <span key={t.id} title={`${t.code}`} className={cx("grid size-10 place-items-center rounded-full border text-[0.72rem] font-semibold num", TABLE_STYLE[s].tile)}>{t.code}</span>; })}
                        {!ts.length && <span className="text-[0.8125rem] text-ink-3">Belum ada meja.</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card>
              <CardHead title="Paling dicari hari ini" />
              {!top.length ? <p className="text-ink-3">Belum ada hidangan yang terjual hari ini.</p> : (
                <ol className="grid gap-3">
                  {top.map(([n, q]) => (
                    <li key={n}>
                      <div className="flex items-baseline justify-between gap-3 text-[0.9rem]"><span className="truncate">{n}</span><span className="shrink-0 text-[0.8125rem] text-ink-3 num">{q} porsi</span></div>
                      <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full bg-paper-2"><span className="block h-full rounded-full" style={{ width: `${Math.max(8, (q / top[0][1]) * 100)}%`, background: ["#ef8a3c", "#e4566e", "#5f9e45", "#4a7fd6", "#a35bc4"][top.findIndex((x) => x[0] === n) % 5] }} /></span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
          <Card className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-[image:var(--grad-blush)] text-white"><HeartHandshake size={18} /></span>
              <div>
                <p className="font-display text-[1.12rem]">Pelanggan setia</p>
                <p className="text-[0.875rem] text-ink-2">{L?.members.length || 0} member terdaftar · potongan voucher & promo hari ini {money(perkToday)}.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {[["/app/loyalitas", "Lihat member"], ["/app/persediaan?tab=belanja", "Belanja bahan"], ["/app/menu", "Ubah menu"], ["/app/website", "Website kedai"]].map(([to, l]) => (
                <Link key={to} to={to} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-paper-2 px-3.5 text-[0.8125rem] font-semibold text-ink-2 transition-colors hover:bg-forest hover:text-[#ffffff]">{l}</Link>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Figure({ label, value, sub, color }: { label: string; value: string; sub: React.ReactNode; color: string }) {
  return <div className="@container px-5 py-3.5 md:px-6"><dt className="flex items-center gap-1.5 text-[0.75rem] font-bold text-ink-3"><span className="size-2 rounded-full" style={{ background: color }} />{label}</dt><dd className="mt-0.5 font-display text-[min(1.6rem,14cqw)] leading-tight whitespace-nowrap num">{value}</dd><dd className="text-[0.75rem] text-ink-3">{sub}</dd></div>;
}
function Alert({ icon, tone, title, body, to }: { icon: React.ReactNode; tone: "warn" | "bad"; title: string; body: string; to: string }) {
  return (
    <li className="relative"><Link to={to} className="group flex gap-3 rounded-[14px] px-1 py-2 transition-colors hover:bg-paper">
      <span className={cx("relative z-10 grid size-[30px] shrink-0 place-items-center rounded-full ring-4 ring-card", tone === "bad" ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn")}>{icon}</span>
      <span className="min-w-0 pt-0.5"><span className="block text-[0.875rem] leading-snug font-semibold">{title}</span><span className="block text-[0.8125rem] text-ink-3">{body}</span></span>
    </Link></li>
  );
}

function DailyBrief({ input }: { input: DailyInput }) {
  const [res, setRes] = useState<{ data: DailyOutput; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); const r = await askAi<DailyOutput>("daily", input); setRes({ data: r.data, note: r.message || AI_SOURCE_LABEL[r.source] }); setBusy(false); };
  return (
    <Card className="relative overflow-hidden border-[#cfe3b8] bg-forest-soft">
      <p className="flex items-center gap-2 font-display text-[1.05rem] text-forest"><Leaf size={16} />Catatan harian</p>
      {res ? (
        <>
          <p className="mt-2 font-display text-[1.25rem] leading-snug">{res.data.headline}</p>
          <ul className="mt-3 grid gap-1.5 text-[0.9rem] text-ink-2">{res.data.points.map((p, i) => <li key={i} className="flex gap-2"><span className="text-forest">·</span>{p}</li>)}</ul>
          <p className="mt-3 rounded-[12px] bg-card px-3 py-2 text-[0.9rem]"><b className="text-forest">Langkah berikutnya:</b> {res.data.action}</p>
          <p className="mt-2 text-[0.75rem] text-ink-3">{res.note}</p>
        </>
      ) : <p className="mt-1.5 text-[0.9rem] text-ink-2">Ringkasan pendek hari ini dan satu saran yang bisa langsung dikerjakan, dibaca dari penjualan, stok, dan kecepatan dapur.</p>}
      <Button className="mt-4" size="sm" loading={busy} icon={<Sparkles size={15} />} onClick={run}>{res ? "Perbarui catatan" : "Tulis catatan"}</Button>
    </Card>
  );
}
export { Badge };

export function shortName(n: string) { const w = n.split(" "); return /^(bu|pak|mas|mbak|kak)$/i.test(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0]; }
