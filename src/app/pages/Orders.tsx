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

// c: [gradien terang, gradien gelap, latar angka, teks angka (cukup gelap untuk dibaca di latar angka)]
const STAGES: { v: Tab; label: string; I: typeof Flame; c: [string, string, string, string] }[] = [
  { v: "cek", label: "Perlu dicek", I: ClipboardCheck, c: ["#ffd977", "#e0951f", "#fff1c9", "#7a4d00"] },
  { v: "jalan", label: "Berjalan", I: Flame, c: ["#5fcf4e", "#17a463", "#dcf5e3", "#0f6b3f"] },
  { v: "selesai", label: "Selesai", I: CircleCheckBig, c: ["#7cc2f0", "#3d7fd6", "#e1ebf4", "#24539c"] },
  { v: "batal", label: "Dibatalkan", I: Ban, c: ["#f49aa8", "#e0566e", "#fde3e8", "#a8293f"] },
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
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* rel tahap: daftar tegak di layar lebar, deretan geser di HP */}
        <aside className="lg:sticky lg:top-4 lg:self-start">
          <div role="tablist" aria-label="Tahap pesanan" aria-orientation="vertical" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-col lg:overflow-visible">
            {STAGES.map((st, k) => {
              const n = st.v === "batal" ? cancels.length : groups[st.v].length;
              const on = tab === st.v;
              return (
                <button key={st.v} type="button" role="tab" aria-selected={on} onClick={() => setTab(st.v)}
                  className={cx("relative flex shrink-0 items-center gap-3 rounded-2xl py-2.5 pr-3 pl-2.5 text-left transition-colors", on ? "bg-card shadow-[0_10px_24px_-18px_rgba(15,90,60,.8)] ring-2" : "hover:bg-card/70")}
                  style={on ? { ["--tw-ring-color" as any]: st.c[1] } : undefined}>
                  <span className="relative grid size-10 shrink-0 place-items-center rounded-full text-white" style={{ background: `linear-gradient(135deg, ${st.c[0]}, ${st.c[1]})` }}><st.I size={18} /></span>
                  {k < STAGES.length - 1 && <span aria-hidden className="absolute top-[52px] left-[29px] hidden h-4 w-[3px] rounded-full bg-paper-3 lg:block" />}
                  <span className="min-w-0 flex-1 text-[0.9rem] font-extrabold whitespace-nowrap">{st.label}</span>
                  <span className="rounded-lg px-2 py-0.5 font-mono text-[0.9rem] font-bold" style={{ background: st.c[2], color: st.c[3] }}>{n}</span>
                </button>
              );
            })}
          </div>
          <label className="relative mt-3 block">
            <span className="sr-only">Cari pesanan</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nomor, meja, menu…" className="h-11 w-full rounded-xl border border-line-2 bg-card pr-3 pl-9 text-[0.9rem] field-ring" />
          </label>
        </aside>
        <div className="min-w-0">
      {tab === "cek" && !!groups.cek.length && <p className="mb-3 rounded-xl bg-brass-soft px-3 py-2 text-[0.875rem] text-[#6d4b14]">Pastikan pesanan tamu masuk akal (jumlah, meja, catatan) sebelum diteruskan ke dapur. Pengaturan ini bisa dimatikan di Pengaturan.</p>}
      {tab === "batal" ? (cancelShown.length ? (
        <ul className="grid gap-2">
          {cancelShown.map((c) => {
            const b = bills.get(c.o.billId);
            const lost = c.items.reduce((a, i) => a + i.price * i.qty, 0);
            return (
              <li key={c.key}>
                <button type="button" onClick={() => setOpenId(c.o.id)} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-xl border-l-4 border-[#e0566e] bg-card p-3.5 text-left ring-1 ring-line transition-shadow hover:shadow-md">
                  <span className="rounded-md bg-[#fde3e8] px-2 py-1 font-mono text-[0.85rem] font-extrabold text-[#c23d5a]">{c.o.no}</span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2"><span className="font-bold line-through decoration-[#e0566e]/60">{c.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</span>
                      {c.whole ? <Badge tone="bad">Pesanan ditolak</Badge> : <Badge tone="neutral">1 item</Badge>}
                      {c.wasted && <Badge tone="warn">Bahan terbuang</Badge>}</span>
                    <span className="mt-0.5 block text-[0.85rem] text-ink-2">{b ? billPlace(ws, b) : "—"} · {time(c.at)} · <span className="text-bad">{c.reason}</span></span>
                  </span>
                  <span className="text-right"><span className="block font-semibold text-ink-3 line-through num">{money(lost)}</span><span className="text-[0.72rem] text-ink-3">tidak ditagih</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <Empty title="Tidak ada pembatalan hari ini" desc={q ? "Coba kata kunci lain." : "Item yang dibatalkan dari meja mana pun akan tampil di sini beserta alasannya."} />)
      : shown.length ? (
        <ul className="grid gap-3">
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
            const at = steps.filter((x) => x.done).length; // posisi token di jalur
            const guest = o.source === "guest";
            return (
              <li key={o.id} className="overflow-hidden rounded-2xl bg-card ring-1 ring-line transition-shadow hover:shadow-[0_18px_40px_-28px_rgba(30,70,30,.55)]">
                <button type="button" onClick={() => setOpenId(o.id)} className="grid w-full gap-3 p-4 text-left md:grid-cols-[minmax(0,1fr)_minmax(0,300px)] md:items-center">
                  <span className="flex min-w-0 items-start gap-3">
                    <span className="grid shrink-0 justify-items-center gap-1">
                      <span className="rounded-lg bg-[#1f3a2c] px-2 py-1 font-mono text-[0.9rem] font-extrabold text-[#ffffff] dark:bg-[#bfe8b3] dark:text-[#10241a]">{o.no}</span>
                      <span className={cx("inline-flex items-center gap-1 text-[0.7rem] font-bold", guest ? "text-[#c23d5a]" : "text-[#0b8580]")} title={guest ? "Dipesan tamu dari HP" : `Dicatat ${staffName(ws, o.createdBy)}`}>{guest ? <Smartphone size={12} /> : <User size={12} />}{guest ? "HP tamu" : "Pelayan"}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2"><span className="truncate font-display text-[1.15rem] leading-tight">{b ? billPlace(ws, b) : "—"}</span><span className="shrink-0 font-bold num">{money(total)}</span></span>
                      <span className="block text-[0.78rem] text-ink-3">{time(o.createdAt)} · {ago(o.createdAt)}</span>
                      <span className="mt-1.5 block text-[0.85rem] leading-relaxed text-ink-2">
                        {(o.status === "rejected" ? o.items : live).slice(0, 6).map((i, k) => <span key={i.id}>{k > 0 && <span className="text-ink-3"> · </span>}<span className={cx(i.status === "served" && "font-bold text-[#137a4b] dark:text-[#9fe08d]")}>{i.qty}× {i.name}{i.status === "served" && " ✓"}</span></span>)}
                        {live.length > 6 && <span className="text-ink-3"> · +{live.length - 6} lagi</span>}
                      </span>
                      {o.rejectReason && <span className="block text-[0.8125rem] text-bad">Ditolak: {o.rejectReason}</span>}
                      {o.status !== "rejected" && o.items.some((i) => i.status === "void") && <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-md bg-bad-soft px-2 py-0.5 text-[0.72rem] font-bold text-bad"><X size={12} />{o.items.filter((i) => i.status === "void").length} item dibatalkan</span>}
                    </span>
                  </span>
                  {o.status !== "rejected" && (
                    /* jalur pelacakan: garis putus-putus dengan token pesanan di stasiun terakhir yang dilalui */
                    <span className="relative block px-2 pt-1 pb-6" aria-label={`Tahap: ${steps.filter((x) => x.done).map((x) => x.label).join(", ") || "baru masuk"}`}>
                      <span aria-hidden className="absolute top-[13px] right-4 left-4 h-[3px] bg-[repeating-linear-gradient(90deg,#b9dcc4_0_6px,transparent_6px_11px)]" />
                      <span aria-hidden className="absolute top-[13px] left-4 h-[3px] rounded-full bg-[#17a463] transition-[width] duration-500" style={{ width: `calc((100% - 2rem) * ${Math.max(0, at - 1) / 3})` }} />
                      <span className="relative flex justify-between">
                        {steps.map((st, k) => (
                          <span key={st.label} className="relative grid w-0 justify-items-center">
                            <span className={cx("grid size-[22px] place-items-center rounded-md border-2", st.done ? "border-[#17a463] bg-[#17a463] text-white" : "border-[#b9dcc4] bg-card")}>{st.done && <Check size={12} strokeWidth={3} />}</span>
                            {k === at - 1 && <span aria-hidden className="absolute -top-3.5 text-[0.9rem]">🛎️</span>}
                            <span className={cx("absolute top-7 text-[0.7rem] font-bold whitespace-nowrap", st.done ? "text-[#137a4b] dark:text-[#9fe08d]" : "text-ink-3")}>{st.label}</span>
                          </span>
                        ))}
                      </span>
                    </span>
                  )}
                </button>
                {tab === "cek" && edit && (
                  <div className="flex flex-wrap justify-end gap-2 border-t border-dashed border-line-2 bg-[#fff8e1] px-4 py-2.5 dark:bg-[#2a2614]">
                    <Button size="sm" variant="danger" icon={<X size={15} />} onClick={() => setRejecting(o)}>Tolak</Button>
                    <Button size="sm" icon={<Check size={15} />} onClick={() => act({ type: "order/confirm", orderId: o.id } as any)}>Teruskan ke dapur</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : <Empty title={{ cek: "Tidak ada yang perlu dicek", jalan: "Tidak ada pesanan berjalan", selesai: "Belum ada yang selesai hari ini", batal: "Tidak ada pembatalan" }[tab]} desc={q ? "Coba kata kunci lain." : undefined} />}
        </div>
      </div>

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
