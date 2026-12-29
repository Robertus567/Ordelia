import { useMemo, useState } from "react";
import { Search, Plus, Check, X, Smartphone, User, MoreHorizontal, ClipboardCheck, Flame, CircleCheckBig, Ban } from "lucide-react";
import { toast } from "../../store/toast";
import { useWs, act, useMe } from "../../store/ws";
import type { Order, OrderItem } from "../../domain/types";
import { billPlace, staffName, tableState, tableLabel, openBillOfTable } from "../../domain/logic";
import { canEdit } from "../../domain/roles";
import { Badge, Button, Empty, Field, Modal, PageHead, ReasonDialog, Select } from "../../ui/kit";
import { ago, cx, money, time, startOfDay, uid } from "../../lib/format";
import { ItemChip } from "../parts/order";
import { OrderComposer } from "../parts/TableSheet";
import { useNow } from "../useNow";

type Tab = "cek" | "jalan" | "selesai" | "batal";
const stageOf = (o: Order): Tab => {
  if (o.status === "pending") return "cek";
  if (o.status === "rejected") return "batal";
  const live = o.items.filter((i) => i.status !== "void");
  if (!live.length) return "batal";
  return live.some((i) => i.status !== "served") ? "jalan" : "selesai";
};

const STAGES: { v: Tab; label: string; I: typeof Flame; c: [string, string, string] }[] = [
  { v: "cek", label: "Perlu dicek", I: ClipboardCheck, c: ["#ffd977", "#e0951f", "#fff1c9"] },
  { v: "jalan", label: "Berjalan", I: Flame, c: ["#5fcf4e", "#17a463", "#dcf5e3"] },
  { v: "selesai", label: "Selesai", I: CircleCheckBig, c: ["#7cc2f0", "#3d7fd6", "#e1ebf4"] },
  { v: "batal", label: "Dibatalkan", I: Ban, c: ["#f49aa8", "#e0566e", "#fde3e8"] },
];

export default function Orders() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  useNow(30000);
  const edit = canEdit(me.role, "pesanan");
  const [tab, setTab] = useState<Tab>(() => (ws.orders.some((o) => o.status === "pending") ? "cek" : "jalan"));
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<Order | null>(null);
  const [voiding, setVoiding] = useState<{ o: Order; it: OrderItem } | null>(null);
  const [newOrder, setNewOrder] = useState(false);
  const [target, setTarget] = useState("");
  const [composeBill, setComposeBill] = useState<string | null>(null);

  const today = startOfDay(Date.now());
  const bills = useMemo(() => new Map(ws.bills.map((b) => [b.id, b])), [ws.bills]);
  const all = ws.orders.filter((o) => o.createdAt >= today - 86400000 || stageOf(o) === "jalan" || stageOf(o) === "cek");
  const groups: Record<Tab, Order[]> = { cek: [], jalan: [], selesai: [], batal: [] };
  for (const o of all) groups[stageOf(o)].push(o);
  const shown = groups[tab].filter((o) => {
    if (!q) return true;
    const b = bills.get(o.billId);
    const hay = `${o.no} ${b ? billPlace(ws, b) : ""} ${b?.guestName || ""} ${o.items.map((i) => i.name).join(" ")}`.toLowerCase();
    return hay.includes(q.toLowerCase());
  }).sort((a, b) => (tab === "selesai" || tab === "batal" ? b.createdAt - a.createdAt : a.createdAt - b.createdAt));
  const order = ws.orders.find((o) => o.id === openId) || null;
  /* Tab Dibatalkan dihitung per item: item yang dibatalkan dari pesanan yang masih berjalan pun masuk,
     dan pesanan yang ditolak utuh tampil sebagai satu baris. Pesanan aslinya tetap di tab tahapnya. */
  type Cancel = { key: string; o: Order; at: number; items: OrderItem[]; reason: string; whole: boolean; wasted: boolean };
  const cancels: Cancel[] = useMemo(() => {
    const out: Cancel[] = [];
    for (const o of ws.orders) {
      if (o.status === "rejected") { if (o.createdAt >= today) out.push({ key: o.id, o, at: o.createdAt, items: o.items, reason: o.rejectReason || "Ditolak", whole: true, wasted: false }); continue; }
      for (const it of o.items) if (it.status === "void" && (it.at.void || o.createdAt) >= today)
        out.push({ key: it.id, o, at: it.at.void || o.createdAt, items: [it], reason: it.voidReason || "Dibatalkan", whole: false, wasted: !!it.wasted });
    }
    return out.sort((a, b) => b.at - a.at);
  }, [ws.orders, today]);
  const cancelShown = cancels.filter((c) => {
    if (!q) return true;
    const b = bills.get(c.o.billId);
    return `${c.o.no} ${b ? billPlace(ws, b) : ""} ${b?.guestName || ""} ${c.items.map((i) => i.name).join(" ")} ${c.reason}`.toLowerCase().includes(q.toLowerCase());
  });

  const startNew = () => {
    if (target === "takeaway") return; // ditangani di kasir
    const t = ws.tables.find((x) => x.id === target);
    if (!t) return;
    const existing = openBillOfTable(ws, t.id);
    if (existing && existing.status === "paid") { toast({ tone: "warn", title: `Meja ${t.code} sudah lunas`, body: "Tandai tamu pulang dulu, lalu dudukkan tamu baru." }); return; }
    if (existing) { setComposeBill(existing.id); setNewOrder(false); return; }
    const billId = uid("b");
    if (act({ type: "bill/open", billId, service: "dinein", tableId: t.id, guestName: "", guests: Math.min(2, t.seats) } as any).ok) { setComposeBill(billId); setNewOrder(false); }
  };

  return (
    <div>
      <PageHead how={["Pesanan dari HP tamu menunggu di Perlu dicek. Terima, atau tolak dengan alasan yang jelas.", "Pesanan yang diterima langsung muncul di Dapur, dan statusnya ikut bergerak di sini.", "Hidangan yang batal tersimpan di tab Dibatalkan beserta alasannya."]} eyebrow="Melayani" title="Daftar pesanan" desc="Perjalanan setiap pesanan: dicek, dimasak, diantar, lunas. Pesanan dari HP tamu bertanda ikon ponsel."
        actions={edit && <Button icon={<Plus size={17} />} onClick={() => { setTarget(""); setNewOrder(true); }}>Pesanan baru</Button>} />
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-stretch">
        <div role="tablist" aria-label="Tahap pesanan" className="grid flex-1 grid-cols-2 gap-2 lg:grid-cols-4">
          {STAGES.map((st) => {
            const n = st.v === "batal" ? cancels.length : groups[st.v].length;
            const on = tab === st.v;
            return (
              <button key={st.v} type="button" role="tab" aria-selected={on} onClick={() => setTab(st.v)}
                className={cx("flex items-center gap-3 rounded-[20px] p-3 text-left ring-1 transition-all", on ? "text-white shadow-[0_14px_28px_-16px_var(--c)] ring-transparent" : "bg-card ring-line hover:ring-line-2")}
                style={{ ["--c" as any]: st.c[1], background: on ? `linear-gradient(135deg, ${st.c[0]}, ${st.c[1]})` : undefined }}>
                <span className={cx("grid size-10 shrink-0 place-items-center rounded-2xl", on ? "bg-white/25" : "")} style={on ? undefined : { background: st.c[2], color: st.c[1] }}><st.I size={19} /></span>
                <span className="min-w-0 flex-1"><span className={cx("block text-[0.8125rem] font-bold", on ? "text-white/90" : "text-ink-2")}>{st.label}</span><span className="block font-display text-[1.5rem] leading-none num">{n}</span></span>
              </button>
            );
          })}
        </div>
        <label className="relative block md:w-72 md:self-end">
          <span className="sr-only">Cari pesanan</span>
          <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nomor, meja, nama, menu…" className="h-11 w-full rounded-full border border-line-2 bg-card pr-4 pl-9 text-[0.9rem] field-ring xl:h-full xl:min-h-[64px] xl:rounded-[20px]" />
        </label>
      </div>
      {tab === "cek" && !!groups.cek.length && <p className="mb-3 rounded-md bg-brass-soft px-3 py-2 text-[0.875rem] text-[#6d4b14]">Pastikan pesanan tamu masuk akal (jumlah, meja, catatan) sebelum diteruskan ke dapur. Pengaturan ini bisa dimatikan di Pengaturan.</p>}
      {tab === "batal" ? (cancelShown.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {cancelShown.map((c) => {
            const b = bills.get(c.o.billId);
            const lost = c.items.reduce((a, i) => a + i.price * i.qty, 0);
            return (
              <li key={c.key}>
                <button type="button" onClick={() => setOpenId(c.o.id)} className="flex w-full items-start gap-3 rounded-lg border border-line bg-card p-3.5 text-left transition-colors hover:border-ink-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-bad-soft text-bad"><X size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2"><span className="font-semibold">{c.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</span>
                      {c.whole ? <Badge tone="bad">Pesanan ditolak</Badge> : <Badge tone="neutral">1 item dari {c.o.no}</Badge>}
                      {c.wasted && <Badge tone="warn">Bahan terbuang</Badge>}</span>
                    <span className="mt-0.5 block text-[0.875rem] text-ink-2">{b ? billPlace(ws, b) : "—"} · <span className="font-mono text-ink-3">{c.o.no}</span> · {time(c.at)}</span>
                    <span className="mt-1 block text-[0.8125rem] text-bad">Alasan: {c.reason}</span>
                  </span>
                  <span className="hidden text-right md:block"><span className="block font-semibold text-ink-3 line-through num">{money(lost)}</span><span className="text-[0.75rem] text-ink-3">tidak ditagih</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <Empty title="Tidak ada pembatalan hari ini" desc={q ? "Coba kata kunci lain." : "Item yang dibatalkan dari meja mana pun akan tampil di sini beserta alasannya."} />)
      : shown.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-2">
          {shown.map((o) => {
            const b = bills.get(o.billId);
            const live = o.items.filter((i) => i.status !== "void");
            const served = live.filter((i) => i.status === "served").length;
            const total = live.reduce((a, i) => a + i.price * i.qty, 0);
            const steps = [
              { label: "Dicek", done: o.status !== "pending" },
              { label: "Dimasak", done: live.some((i) => i.status !== "queued") },
              { label: "Diantar", done: live.length > 0 && served === live.length },
              { label: "Lunas", done: b?.status === "paid" },
            ];
            const guest = o.source === "guest";
            return (
              <li key={o.id} className="flex">
                <div className="flex w-full flex-col overflow-hidden rounded-[22px] bg-card ring-1 ring-line transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(30,70,30,.55)]">
                  <button type="button" onClick={() => setOpenId(o.id)} className="flex flex-1 flex-col gap-3 p-4 text-left">
                    <span className="flex items-start gap-3">
                      <span className={cx("grid size-11 shrink-0 place-items-center rounded-2xl", guest ? "bg-[#fde3e8] text-[#c4475c]" : "bg-[#dcf5e3] text-[#137a4b]")} title={guest ? "Dipesan tamu dari HP" : `Dicatat ${staffName(ws, o.createdBy)}`}>{guest ? <Smartphone size={19} /> : <User size={19} />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-[1.15rem] leading-tight">{b ? billPlace(ws, b) : "—"}</span>
                        <span className="mt-0.5 block text-[0.8125rem] text-ink-3"><span className="font-mono">{o.no}</span> · {time(o.createdAt)} · {ago(o.createdAt)}{guest ? " · dari HP tamu" : ""}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-paper-2 px-3 py-1 text-[0.875rem] font-bold num">{money(total)}</span>
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      {(o.status === "rejected" ? o.items : live).slice(0, 6).map((i) => <span key={i.id} className={cx("rounded-full px-2.5 py-1 text-[0.8125rem] font-semibold", i.status === "served" ? "bg-[#dcf5e3] text-[#137a4b]" : "bg-paper-2 text-ink-2")}>{i.qty}× {i.name}</span>)}
                      {live.length > 6 && <span className="rounded-full bg-paper-2 px-2.5 py-1 text-[0.8125rem] text-ink-3">+{live.length - 6} lagi</span>}
                    </span>
                    {o.status !== "rejected" && (
                      <span className="flex items-center" aria-label={`Tahap: ${steps.filter((x) => x.done).map((x) => x.label).join(", ") || "baru masuk"}`}>
                        {steps.map((st, k) => (
                          <span key={st.label} className={cx("flex items-center", k < steps.length - 1 && "flex-1")}>
                            <span className="flex flex-col items-center gap-1">
                              <span className={cx("grid size-6 place-items-center rounded-full text-white", st.done ? "bg-[linear-gradient(135deg,#5fcf4e,#17a463)]" : "bg-paper-3")}>{st.done && <Check size={13} strokeWidth={3} />}</span>
                              <span className={cx("text-[0.72rem] font-semibold whitespace-nowrap", st.done ? "text-[#137a4b]" : "text-ink-3")}>{st.label}</span>
                            </span>
                            {k < steps.length - 1 && <span className={cx("mx-1 mb-5 h-[3px] flex-1 rounded-full", steps[k + 1].done ? "bg-[#5fcf4e]" : "bg-paper-3")} />}
                          </span>
                        ))}
                      </span>
                    )}
                    {o.rejectReason && <span className="block text-[0.8125rem] text-bad">Ditolak: {o.rejectReason}</span>}
                    {o.status !== "rejected" && o.items.some((i) => i.status === "void") && <span className="inline-flex w-fit items-center gap-1 rounded-full bg-bad-soft px-2 py-0.5 text-[0.75rem] font-semibold text-bad"><X size={12} />{o.items.filter((i) => i.status === "void").length} item dibatalkan</span>}
                  </button>
                  {tab === "cek" && edit && (
                    <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-paper/50 px-4 py-3">
                      <Button size="sm" variant="danger" icon={<X size={15} />} onClick={() => setRejecting(o)}>Tolak</Button>
                      <Button size="sm" icon={<Check size={15} />} onClick={() => act({ type: "order/confirm", orderId: o.id } as any)}>Teruskan ke dapur</Button>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <Empty title={{ cek: "Tidak ada yang perlu dicek", jalan: "Tidak ada pesanan berjalan", selesai: "Belum ada yang selesai hari ini", batal: "Tidak ada pembatalan" }[tab]} desc={q ? "Coba kata kunci lain." : undefined} />}

      <Modal open={!!order} onClose={() => setOpenId(null)} side title={order ? `Pesanan ${order.no}` : ""} desc={order && bills.get(order.billId) ? `${billPlace(ws, bills.get(order.billId)!)} · ${time(order.createdAt)} · ${order.source === "guest" ? "dari HP tamu" : `dicatat ${staffName(ws, order.createdBy)}`}` : ""}>
        {order && (
          <div className="grid gap-4">
            {order.note && <p className="rounded-md bg-brass-soft px-3 py-2 text-[0.875rem]">Catatan: {order.note}</p>}
            <ul className="divide-y divide-line">
              {order.items.map((it) => (
                <li key={it.id} className="flex items-start gap-3 py-3">
                  <span className="w-7 font-semibold num">{it.qty}×</span>
                  <div className="min-w-0 flex-1">
                    <p className={cx("font-medium", it.status === "void" && "line-through text-ink-3")}>{it.name}</p>
                    {it.note && <p className="text-[0.8125rem] text-chili">“{it.note}”</p>}
                    <div className="mt-1 flex flex-wrap items-center gap-2"><ItemChip s={order.status === "pending" ? "queued" : it.status} />
                      <span className="text-[0.75rem] text-ink-3">{[it.at.cooking && `masak ${time(it.at.cooking)}${it.chefId ? ` (${staffName(ws, it.chefId)})` : ""}`, it.at.ready && `siap ${time(it.at.ready)}`, it.at.served && `diantar ${time(it.at.served)}${it.waiterId ? ` (${staffName(ws, it.waiterId)})` : ""}`].filter(Boolean).join(" · ")}</span></div>
                    {it.voidReason && <p className="mt-1 text-[0.8125rem] text-bad">{it.voidReason}{it.wasted ? " · bahan terbuang" : ""}</p>}
                  </div>
                  <div className="flex items-center gap-1">
                    {edit && it.status === "ready" && <Button size="sm" onClick={() => act({ type: "item/serve", orderId: order.id, itemId: it.id } as any)}>Diantar</Button>}
                    {edit && order.status === "confirmed" && it.status !== "void" && it.status !== "served" && <button type="button" aria-label={`Batalkan ${it.name}`} onClick={() => setVoiding({ o: order, it })} className="grid size-9 place-items-center rounded-md text-ink-3 hover:bg-paper-2"><MoreHorizontal size={17} /></button>}
                  </div>
                </li>
              ))}
            </ul>
            {order.status === "pending" && edit && (
              <div className="flex flex-wrap gap-2"><Button icon={<Check size={16} />} onClick={() => act({ type: "order/confirm", orderId: order.id } as any)}>Teruskan ke dapur</Button><Button variant="danger" onClick={() => setRejecting(order)}>Tolak pesanan</Button></div>
            )}
            {order.status === "confirmed" && edit && bills.get(order.billId)?.status !== "paid" && <Button variant="secondary" icon={<Plus size={16} />} onClick={() => { setComposeBill(order.billId); setOpenId(null); }}>Tambah pesanan untuk meja ini</Button>}
          </div>
        )}
      </Modal>

      <Modal open={newOrder} onClose={() => setNewOrder(false)} title="Pesanan baru" desc="Pilih meja. Untuk pesanan bungkus, gunakan halaman Kasir." size="sm"
        footer={<><Button variant="ghost" onClick={() => setNewOrder(false)}>Batal</Button><Button disabled={!target} onClick={startNew}>Lanjut pilih menu</Button></>}>
        <Field label="Meja" hint="Meja yang sedang terisi akan menambah pesanan ke tagihan yang sama.">
          <Select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">Pilih meja</option>
            {ws.floors.map((f) => (
              <optgroup key={f.id} label={f.name}>
                {ws.tables.filter((t) => t.floorId === f.id).map((t) => { const st = tableState(ws, t); return <option key={t.id} value={t.id} disabled={st === "dirty"}>{tableLabel(ws, t.id)} · {st === "free" ? "kosong" : st === "dirty" ? "perlu dibersihkan" : "terisi"}</option>; })}
              </optgroup>
            ))}
          </Select>
        </Field>
      </Modal>
      <OrderComposer ws={ws} bill={ws.bills.find((b) => b.id === composeBill) || null} open={!!composeBill} onClose={() => setComposeBill(null)} />
      <ReasonDialog open={!!rejecting} onClose={() => setRejecting(null)} title={`Tolak pesanan ${rejecting?.no ?? ""}?`} desc="Tamu akan melihat alasan ini di HP-nya." presets={["Meja tidak sesuai", "Pesanan ganda", "Dapur sudah tutup"]} confirmLabel="Tolak pesanan"
        onConfirm={(reason) => !!rejecting && act({ type: "order/reject", orderId: rejecting.id, reason } as any).ok} />
      <ReasonDialog open={!!voiding} onClose={() => setVoiding(null)} title={`Batalkan ${voiding?.it.name ?? ""}?`} desc={voiding && voiding.it.status !== "queued" ? "Sudah dimasak: bahan tercatat terbuang dan pemilik diberi tahu." : "Belum dimasak: bahan dikembalikan ke stok."}
        presets={["Tamu membatalkan", "Terlalu lama", "Salah input"]} confirmLabel="Batalkan item"
        onConfirm={(reason) => !!voiding && act({ type: "item/void", orderId: voiding.o.id, itemId: voiding.it.id, reason } as any).ok} />
    </div>
  );
}
