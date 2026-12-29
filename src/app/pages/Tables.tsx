import { useMemo, useState } from "react";
import { HandPlatter, CheckCircle2, Users, Sparkles, Receipt, Clock, CalendarCheck2, Phone, DoorOpen, UserX } from "lucide-react";
import { useWs, act } from "../../store/ws";
import { billPlace, billStage, BILL_STAGE_LABEL, openBillOfTable, readyToServe, tableState, TABLE_STATE_LABEL, tableLabel, heldBooking, BOOK_BEFORE_MIN, BOOK_GRACE_MIN, type TableState } from "../../domain/logic";
import { hhmm, dayDate, PAY_LABEL } from "../../domain/reducer";
import type { Booking } from "../../domain/types";
import { Badge, Button, Empty, PageHead, ReasonDialog, Segmented } from "../../ui/kit";
import { cx, minutesSince, money, uid } from "../../lib/format";
import { useNow } from "../useNow";
import { TableSheet } from "../parts/TableSheet";
import { countItems } from "../parts/order";

export const TABLE_STYLE: Record<TableState, { tile: string; dot: string }> = {
  free: { tile: "border-line bg-card hover:border-forest", dot: "bg-line-2" },
  reserved: { tile: "border-[#cdb6e6] bg-[#f4edfb] hover:border-[#8b5cc8]", dot: "bg-[#8b5cc8]" },
  occupied: { tile: "border-[#86e0a3] bg-forest-soft hover:border-forest", dot: "bg-forest" },
  requested: { tile: "border-[#e2c58d] bg-warn-soft hover:border-warn", dot: "bg-warn" },
  paid: { tile: "border-[#b9c8ea] bg-[#eef2fb] hover:border-[#4d6fd0]", dot: "bg-[#4d6fd0]" },
  dirty: { tile: "border-dashed border-line-2 bg-paper-2 hover:border-ink-3", dot: "bg-ink-3" },
};

/** Warna lingkaran meja per keadaan: [isi, garis/kursi terisi, teks]. */
const TOKEN: Record<TableState, [string, string, string]> = {
  free: ["#ffffff", "#cfd8bd", "#4f5a49"],
  reserved: ["#f1e6fb", "#9b6fd6", "#5b3590"],
  occupied: ["#dcf5e3", "#17a463", "#0f5f3a"],
  requested: ["#fff1c9", "#e0951f", "#6d4b14"],
  paid: ["#e1ebf4", "#3d7fd6", "#244c8a"],
  dirty: ["#eef1e2", "#a2ab96", "#4f5a49"],
};

/** Meja bundar dengan titik kursi di sekelilingnya; kursi terisi berwarna. */
function TableToken({ code, seats, guests, st }: { code: string; seats: number; guests: number; st: TableState }) {
  const [fill, line, ink] = TOKEN[st];
  const n = Math.max(2, Math.min(10, seats));
  return (
    <span className="relative mx-auto grid size-[104px] place-items-center" aria-hidden>
      {Array.from({ length: n }).map((_, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return <span key={i} className="absolute size-3.5 rounded-full ring-2 ring-card" style={{ left: 52 + Math.cos(a) * 45 - 7, top: 52 + Math.sin(a) * 45 - 7, background: i < guests ? line : "#e3e8d6" }} />;
      })}
      <span className={cx("grid size-[68px] place-items-center rounded-full", st === "dirty" && "border-dashed")} style={{ background: fill, border: `3px solid ${line}`, color: ink }}>
        <span className="font-display text-[1.45rem] leading-none">{code}</span>
      </span>
    </span>
  );
}

export default function Tables() {
  const ws = useWs((s) => s.ws)!;
  const now = useNow(30000);
  const [floor, setFloor] = useState(ws.floors[0]?.id);
  const [openId, setOpenId] = useState<string | null>(null);
  const ready = useMemo(() => readyToServe(ws), [ws]);
  const table = ws.tables.find((t) => t.id === openId) || null;
  const pending = ws.orders.filter((o) => o.status === "pending");

  const floorStats = ws.floors.map((f) => {
    const ts = ws.tables.filter((t) => t.floorId === f.id);
    return { f, used: ts.filter((t) => tableState(ws, t) !== "free").length, total: ts.length };
  });
  const tables = ws.tables.filter((t) => t.floorId === floor);

  return (
    <div>
      <PageHead how={["Ketuk meja kosong untuk mempersilakan tamu duduk dan mencatat jumlah orangnya.", "Hidangan yang selesai dimasak muncul di Siap diantar. Tekan Diantar setelah sampai di meja.", "Reservasi dari website tampil di bagian Booking. Tekan Tamu datang ketika mereka tiba."]} eyebrow="Melayani" title="Meja & sajian" desc="Ketuk sebuah meja untuk mempersilakan tamu duduk, mencatat pesanan, atau meneruskan tagihan ke kasir." />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 xl:order-1">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {ws.floors.length > 1 ? (
          <Segmented label="Pilih lantai" value={floor} onChange={setFloor} options={floorStats.map(({ f, used, total }) => ({ value: f.id, label: <>{f.name}<span className="font-medium opacity-70 num"> {used}/{total}</span></> }))} />
        ) : <h2 className="font-sans text-[1rem] font-semibold tracking-normal">{ws.floors[0]?.name}</h2>}
      </div>
      <ul className="mb-4 flex flex-wrap gap-1.5 text-[0.75rem] font-semibold text-ink-2" aria-label="Keterangan warna">
        {(Object.keys(TABLE_STATE_LABEL) as TableState[]).map((k) => <li key={k} className="flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 ring-1 ring-line"><span className="size-3 rounded-full" style={{ background: TOKEN[k][0], border: `2px solid ${TOKEN[k][1]}` }} />{TABLE_STATE_LABEL[k]}</li>)}
      </ul>
      {tables.length ? (
        <ul className="grid grid-cols-2 gap-3 rounded-[28px] bg-[linear-gradient(135deg,#f7f1e3,#eef7e8)] p-3 ring-1 ring-line sm:grid-cols-3 md:p-4 lg:grid-cols-4 dark:bg-none">
          {tables.map((t) => {
            const st = tableState(ws, t);
            const bill = openBillOfTable(ws, t.id);
            const stage = bill ? billStage(ws, bill) : null;
            const hasReady = bill && ready.some((r) => r.bill.id === bill.id);
            return (
              <li key={t.id}>
                <button type="button" onClick={() => setOpenId(t.id)} aria-label={`Meja ${t.code}, ${TABLE_STATE_LABEL[st]}`} className="flex h-full w-full flex-col items-center rounded-[22px] bg-card/85 px-2.5 pt-3 pb-3 text-center ring-1 ring-line transition-all hover:-translate-y-0.5 hover:shadow-[0_16px_30px_-22px_rgba(30,70,30,.7)]">
                  <TableToken code={t.code} seats={t.seats} guests={bill ? bill.guests : 0} st={st} />
                  <span className="mt-1 flex w-full min-w-0 flex-col items-center">
                    {bill ? (<>
                      <span className="block max-w-full truncate text-[0.875rem] font-bold">{bill.guestName || "Tamu"}</span>
                      <span className={cx("flex max-w-full items-center gap-1 truncate text-[0.75rem]", hasReady ? "font-semibold text-forest" : stage === "requested" ? "font-semibold text-warn" : "text-ink-2")}>
                        {hasReady ? <HandPlatter size={12} /> : stage === "requested" ? <Receipt size={12} /> : null}{hasReady ? "Antar sekarang" : BILL_STAGE_LABEL[stage!]}
                      </span>
                      <span className="block text-[0.72rem] text-ink-3 num">{bill.guests}/{t.seats} orang · {countItems(ws, bill.id)} item · {minutesSince(bill.openedAt, now)}′</span>
                    </>) : st === "reserved" ? <ReservedNote tableId={t.id} now={now} />
                    : st === "dirty" ? (
                      <span className="flex items-center gap-1 text-[0.8125rem] font-semibold text-ink-2"><Sparkles size={13} />Perlu dibersihkan</span>
                    ) : <span className="flex items-center gap-1 text-[0.8125rem] text-ink-3"><Users size={13} />Kosong · {t.seats} kursi</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <Empty title="Belum ada meja di lantai ini" desc="Pemilik bisa menambah meja di Pengaturan → Lantai & meja." />}
      </div>
      <aside className="grid min-w-0 gap-4 xl:order-2 xl:sticky xl:top-24">
      <section aria-labelledby="siap" className="rounded-[24px] bg-card p-4 ring-1 ring-line">
        <h2 id="siap" className="mb-3 flex items-center gap-2.5 font-display text-[1.15rem]"><span className="grid size-9 place-items-center rounded-2xl bg-[linear-gradient(135deg,#5fcf4e,#17a463)] text-white"><HandPlatter size={17} /></span>Siap diantar <span className="rounded-full bg-[#dcf5e3] px-2.5 font-sans text-[0.8125rem] font-bold text-[#137a4b] num">{ready.length}</span></h2>
        {ready.length ? (
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {ready.map(({ order, bill, item }) => {
              const w = minutesSince(item.at.ready || now, now);
              return (
                <li key={item.id} className={cx("flex items-center gap-3 rounded-2xl p-3 ring-1", w >= 4 ? "bg-warn-soft/60 ring-warn" : "bg-paper/60 ring-line")}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug"><span className="num">{item.qty}×</span> {item.name}</p>
                    <p className="text-[0.8125rem] text-ink-3">{billPlace(ws, bill)} · <span className={cx(w >= 4 && "font-semibold text-warn")}><Clock size={12} className="inline -mt-0.5" /> {w}′ di konter</span></p>
                  </div>
                  <Button size="sm" icon={<CheckCircle2 size={15} />} onClick={() => act({ type: "item/serve", orderId: order.id, itemId: item.id } as any)}>Diantar</Button>
                </li>
              );
            })}
          </ul>
        ) : <p className="rounded-2xl bg-paper/60 px-4 py-4 text-[0.875rem] text-ink-3">Belum ada masakan siap. Kamu akan dapat notifikasi saat koki menandai siap.</p>}
        {!!pending.length && <p className="mt-2 text-[0.875rem] text-warn">{pending.length} pesanan tamu menunggu dicek di halaman <a href="/app/pesanan" className="font-semibold underline">Pesanan</a>.</p>}
      </section>

      <Bookings />
      </aside>
      </div>

      <TableSheet ws={ws} table={table} onClose={() => setOpenId(null)} />
    </div>
  );
}

function ReservedNote({ tableId, now }: { tableId: string; now: number }) {
  const ws = useWs((s) => s.ws)!;
  const hb = heldBooking(ws, tableId, now);
  return (
    <span className="block text-[0.8125rem]">
      <span className="flex items-center gap-1 font-semibold text-[#5b3590]"><CalendarCheck2 size={13} />Dipesan {hb ? hhmm(hb.at) : ""}</span>
      {hb && <span className="block truncate text-ink-3">{hb.name} · {hb.party} orang</span>}
    </span>
  );
}

/** Booking dari website / HP pelanggan: dudukkan saat datang, tandai tidak datang, atau batalkan. */
function Bookings() {
  const ws = useWs((s) => s.ws)!;
  const now = useNow(30000);
  const [cancel, setCancel] = useState<Booking | null>(null);
  const list = (ws.bookings || []).filter((b) => b.status === "booked").sort((a, b) => a.at - b.at);
  if (!list.length) return null;
  const today = list.filter((b) => dayDate(b.at) === dayDate(now));
  return (
    <section aria-labelledby="bk" className="rounded-[24px] bg-card p-4 ring-1 ring-line">
      <h2 id="bk" className="mb-3 flex flex-wrap items-center gap-2.5 font-display text-[1.15rem]"><span className="grid size-9 place-items-center rounded-2xl bg-[linear-gradient(135deg,#c9a2f2,#8b5cc8)] text-white"><CalendarCheck2 size={17} /></span>Booking <span className="rounded-full bg-[#f1e6fb] px-2.5 font-sans text-[0.8125rem] font-bold text-[#5b3590] num">{list.length}</span>{!!today.length && <span className="font-sans text-[0.8125rem] text-ink-3">{today.length} hari ini</span>}</h2>
      <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
        {list.slice(0, 9).map((b) => {
          const canSeat = now >= b.at - BOOK_BEFORE_MIN * 60000;
          const late = now > b.at + BOOK_GRACE_MIN * 60000;
          const items = b.lines.reduce((a, l) => a + l.qty, 0);
          return (
            <li key={b.id} className={cx("rounded-2xl p-3 ring-1", late ? "bg-warn-soft/60 ring-warn" : "bg-paper/60 ring-line")}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold leading-snug">{dayDate(b.at) === dayDate(now) ? "Hari ini" : dayDate(b.at)}, {hhmm(b.at)} · {tableLabel(ws, b.tableId)}</p>
                  <p className="truncate text-[0.8125rem] text-ink-2">{b.name} · {b.party} orang · <span className="font-mono text-ink-3">{b.no}</span></p>
                  <p className="mt-0.5 flex items-center gap-1 text-[0.75rem] text-ink-3"><Phone size={11} />{b.phone}{b.note ? ` · “${b.note}”` : ""}</p>
                </div>
                {items ? <Badge tone={b.paid ? "good" : "brass"} className="shrink-0">{items} item · {b.paid ? `lunas ${PAY_LABEL[b.paid.method]}` : "bayar di kasir"}</Badge> : null}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <Button size="sm" icon={<DoorOpen size={14} />} disabled={!canSeat} onClick={() => act({ type: "booking/arrive", bookingId: b.id, billId: uid("b"), orderId: uid("o") } as any)}>{canSeat ? "Tamu datang" : `Check-in ${hhmm(b.at - BOOK_BEFORE_MIN * 60000)}`}</Button>
                {late && <Button size="sm" variant="secondary" icon={<UserX size={14} />} onClick={() => act({ type: "booking/noshow", bookingId: b.id } as any)}>Tidak datang</Button>}
                <Button size="sm" variant="ghost" onClick={() => setCancel(b)}>Batalkan</Button>
              </div>
            </li>
          );
        })}
      </ul>
      <ReasonDialog open={!!cancel} onClose={() => setCancel(null)} title={`Batalkan booking ${cancel?.no || ""}`}
        desc={cancel?.paid ? `Uang ${money(cancel.paid.amount)} dikembalikan ke tamu lewat ${PAY_LABEL[cancel.paid.method]} dan tercatat di keuangan.` : "Tamu akan menerima kabar pembatalan di HP-nya."}
        confirmLabel="Batalkan booking" presets={["Rumah makan tutup mendadak", "Meja dipakai acara", "Permintaan tamu lewat telepon"]}
        onConfirm={(reason) => { const r = act({ type: "booking/cancel", bookingId: cancel!.id, reason } as any); if (r.ok) setCancel(null); return r.ok; }} />
    </section>
  );
}
