import { useEffect, useMemo, useState } from "react";
import { Receipt as ReceiptIcon, Banknote, QrCode, CreditCard, Landmark, ShoppingBag, Printer, AlertCircle, CheckCircle2, ChevronRight, DoorOpen, HandCoins, Utensils } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import type { Bill, PayMethod } from "../../domain/types";
import { billPlace, billStage, BILL_STAGE_LABEL, billTotals, payBlockers, readyToServe, discountCap, CASHIER_DISC_MAX_PCT } from "../../domain/logic";
import { PAY_LABEL } from "../../domain/reducer";
import { Badge, Button, Card, CardHead, Empty, Field, Input, Modal, PageHead, Segmented } from "../../ui/kit";
import { cx, money, startOfDay, time, uid } from "../../lib/format";
import { BillLines, MenuPicker } from "../parts/order";
import { MemberPerks, TierBadge } from "../parts/loyalty";
import { memberOf } from "../../domain/loyalty";
import { Receipt, printReceipt } from "../parts/Receipt";
import { useMedia } from "../useNow";
import { toast } from "../../store/toast";

const METHOD_ICON: Record<PayMethod, any> = { cash: Banknote, qris: QrCode, debit: CreditCard, transfer: Landmark };

function quickCash(total: number) {
  const opts = new Set<number>([total]);
  for (const step of [10000, 20000, 50000, 100000]) opts.add(Math.ceil(total / step) * step);
  opts.add(Math.ceil(total / 100000) * 100000 + 100000);
  return [...opts].filter((x) => x >= total).sort((a, b) => a - b).slice(0, 5);
}

function PayPanel({ bill, onPaid }: { bill: Bill; onPaid: (b: Bill) => void }) {
  const ws = useWs((s) => s.ws)!;
  const [method, setMethod] = useState<PayMethod>("cash");
  const [disc, setDisc] = useState("");
  const [recv, setRecv] = useState("");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setMethod("cash"); setDisc(""); setRecv(""); setErr(null); }, [bill.id]);
  const discount = Number(disc.replace(/\D/g, "")) || 0;
  const t = billTotals(ws, bill, discount);
  const received = Number(recv.replace(/\D/g, "")) || 0;
  const blockers = payBlockers(ws, bill);
  const ready = readyToServe(ws).filter((r) => r.bill.id === bill.id);
  const me = useMe()!;
  const boss = me.role === "owner" || me.role === "deputy";
  // diskon penuh = makan gratis: hanya pemilik/wakil, dan tombolnya tidak boleh berbunyi "lunas" bila tidak ada uang masuk
  const cap = discountCap(t.subtotal, boss);
  const discErr = discount > t.subtotal - t.perk ? (t.perk ? "Diskon tidak boleh melebihi subtotal setelah potongan voucher/promo." : "Diskon tidak boleh melebihi subtotal.") : discount > cap ? `Diskon di atas ${CASHIER_DISC_MAX_PCT}% (maks. ${money(cap)}) hanya bisa diberikan pemilik atau wakil pemilik.` : null;
  // tamu yang sudah membayar sebagian dari HP: kasir hanya menagih sisanya
  const due = Math.max(0, t.total - t.paid);
  const pay = () => {
    if (discErr) return;
    if (method === "cash" && received < due) { setErr(received ? `Uang kurang ${money(due - received)}.` : "Isi uang yang diterima dari tamu."); return; }
    const r = act({ type: "bill/pay", billId: bill.id, method, discount, received: method === "cash" ? received : due } as any);
    if (r.ok) {
      toast({ tone: "good", title: due > 0 ? `Lunas ${money(due)}` : t.paid > 0 ? "Tagihan ditutup, sudah dibayar dari HP" : "Tagihan ditutup tanpa pembayaran", body: `${billPlace(ws, bill)} · ${PAY_LABEL[method]}${method === "cash" && received > due ? ` · kembalian ${money(received - due)}` : ""}` });
      onPaid(bill);
    }
  };
  return (
    <div className="grid gap-4">
      <BillLines ws={ws} bill={bill} discount={discount} />
      <MemberPerks ws={ws} bill={bill} canManage />
      {!!blockers.length && (
        <div role="alert" className="rounded-[14px] border border-[#ecc9c1] bg-bad-soft p-3 text-[0.875rem] text-bad">
          <p className="mb-1 flex items-center gap-1.5 font-semibold"><AlertCircle size={15} />Belum bisa dibayar</p>
          <ul className="list-disc pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          {!!ready.length && (
            <div className="mt-2 flex flex-wrap gap-2">{ready.map(({ order, item }) => <Button key={item.id} size="sm" variant="secondary" onClick={() => act({ type: "item/serve", orderId: order.id, itemId: item.id } as any)}>Serahkan {item.qty}× {item.name}</Button>)}</div>
          )}
        </div>
      )}
      {!blockers.length && (
        <div className="grid gap-4 border-t border-dashed border-line-2 pt-4">
          <Field label="Cara bayar">
            <div role="radiogroup" aria-label="Cara bayar" className="flex flex-wrap gap-1.5">
              {(Object.keys(PAY_LABEL) as PayMethod[]).map((m) => {
                const I = METHOD_ICON[m];
                return <button key={m} type="button" role="radio" aria-checked={method === m} onClick={() => { setMethod(m); setErr(null); }} className={cx("inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[0.875rem] font-semibold transition-colors", method === m ? "border-transparent bg-forest text-white" : "border-line-2 bg-card text-ink-2 hover:border-ink-3")}><I size={17} className="shrink-0" />{PAY_LABEL[m]}</button>;
              })}
            </div>
          </Field>
          <Field label="Diskon kasir (opsional)" error={discErr} hint={boss ? "Potongan rupiah sebelum pajak di luar voucher & promo member, misal ganti rugi." : `Potongan rupiah sebelum pajak. Kasir maks. ${CASHIER_DISC_MAX_PCT}% (${money(cap)}); lebih dari itu oleh pemilik atau wakil.`}>
            <Input inputMode="numeric" prefix="Rp" value={disc} onChange={(e) => setDisc(e.target.value.replace(/\D/g, "") ? Number(e.target.value.replace(/\D/g, "")).toLocaleString("id-ID") : "")} placeholder="0" invalid={!!discErr} />
          </Field>
          {method === "cash" && (
            <Field label="Uang diterima" error={err} required>
              <Input inputMode="numeric" prefix="Rp" value={recv} onChange={(e) => { setErr(null); setRecv(e.target.value.replace(/\D/g, "") ? Number(e.target.value.replace(/\D/g, "")).toLocaleString("id-ID") : ""); }} placeholder="Ketik nominal, atau pilih tombol di bawah" invalid={!!err} />
              <div className="flex flex-wrap gap-1.5">{quickCash(due).map((v, i) => <button key={v} type="button" onClick={() => { setRecv(v.toLocaleString("id-ID")); setErr(null); }} className="rounded-full border border-line-2 bg-card px-3 py-1.5 text-[0.8125rem] font-semibold hover:border-forest num">{i === 0 ? "Uang pas" : money(v)}</button>)}</div>
            </Field>
          )}
          {method === "cash" && due > 0 && received >= due && <p className="flex items-baseline justify-between rounded-[14px] bg-ok-soft px-3.5 py-2.5 text-ok"><span className="font-semibold">Kembalian</span><span className="font-display text-[1.35rem] font-semibold num">{money(received - due)}</span></p>}
          {method === "qris" && <p className="rounded-[14px] bg-paper px-3.5 py-2.5 text-[0.875rem] text-ink-2">Arahkan tamu memindai QRIS di meja kasir, lalu cek notifikasi dana masuk sebelum menekan tombol di bawah.</p>}
          <Button size="lg" icon={<CheckCircle2 size={18} />} onClick={pay} disabled={!!discErr}>{due > 0 ? `Terima ${money(due)}` : t.paid > 0 ? "Tutup tagihan (sudah lunas dari HP)" : t.subtotal > 0 ? "Tutup tagihan tanpa bayar (diskon penuh)" : "Tutup tagihan (Rp 0)"}</Button>
        </div>
      )}
    </div>
  );
}

export default function Cashier() {
  const ws = useWs((s) => s.ws)!;
  const wide = useMedia("(min-width: 1024px)");
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"tagih" | "makan" | "bungkus" | "lunas">("tagih");
  const [paid, setPaid] = useState<string | null>(null);
  const [takeaway, setTakeaway] = useState(false);
  const [tkName, setTkName] = useState("");
  const [tkErr, setTkErr] = useState<string | null>(null);

  const open = ws.bills.filter((b) => b.status === "open" || b.status === "requested");
  const lists = {
    tagih: open.filter((b) => b.status === "requested").sort((a, b) => (a.requestedAt || 0) - (b.requestedAt || 0)),
    makan: open.filter((b) => b.status === "open" && b.type === "dinein"),
    bungkus: open.filter((b) => b.type === "takeaway" && b.status === "open"),
    lunas: ws.bills.filter((b) => b.status === "paid" && b.type === "dinein" && !b.leftAt).sort((a, b) => (a.payment?.paidAt || 0) - (b.payment?.paidAt || 0)),
  };
  const leave = (b: Bill) => { if (act({ type: "bill/leave", billId: b.id } as any).ok) toast({ tone: "good", title: "Tamu sudah pulang", body: `${billPlace(ws, b)} siap dibersihkan pelayan.` }); };
  useEffect(() => { if (!lists.tagih.length && tab === "tagih" && lists.bungkus.length) setTab("bungkus"); }, []);
  const bill = ws.bills.find((b) => b.id === sel) || null;
  const paidBill = ws.bills.find((b) => b.id === paid) || null;
  const today = startOfDay(Date.now());
  const todays = ws.bills.filter((b) => b.status === "paid" && (b.payment?.paidAt || 0) >= today);
  const byMethod = useMemo(() => {
    const m: Record<string, number> = {};
    for (const b of todays) m[b.payment!.method] = (m[b.payment!.method] || 0) + b.payment!.total;
    return m;
  }, [todays.length]);

  const startTakeaway = (lines: any[], note: string) => {
    if (!tkName.trim()) { setTkErr("Tulis nama pemesan agar mudah dipanggil saat siap."); return false; }
    const billId = uid("b");
    if (!act({ type: "bill/open", billId, service: "takeaway", tableId: null, guestName: tkName.trim(), guests: 1 } as any).ok) return false;
    const r = act({ type: "order/place", orderId: uid("o"), billId, lines, note } as any);
    if (r.ok) { toast({ tone: "good", title: "Pesanan bungkus masuk dapur", body: `Atas nama ${tkName.trim()}.` }); setTakeaway(false); setTkName(""); setTab("bungkus"); }
    return r.ok;
  };

  const total = todays.reduce((a, b) => a + b.payment!.total, 0);
  const perkSum = todays.reduce((a, b) => a + (b.payment?.perk || 0), 0);
  const METHOD_TONE: Record<PayMethod, string> = { cash: "#5f9e45", qris: "#4a7fd6", debit: "#ef8a3c", transfer: "#a35bc4" };
  const TABS = [["tagih", "Minta bayar", HandCoins], ["makan", "Masih makan", Utensils], ["bungkus", "Bawa pulang", ShoppingBag], ["lunas", "Lunas", DoorOpen]] as const;

  const List = (
    <div className="grid gap-3">
      <div role="tablist" aria-label="Daftar tagihan" className="flex flex-wrap gap-1.5">
        {TABS.map(([v, l, I]) => (
          <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} title={v === "lunas" ? "Sudah lunas, tamu belum pulang" : undefined} className={cx("inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[0.8125rem] font-semibold transition-colors", tab === v ? "bg-forest text-white" : "bg-card text-ink-2 ring-1 ring-line hover:text-ink")}>
            <I size={15} />{l}
            <span className={cx("rounded-full px-1.5 text-[11px] num", tab === v ? "bg-white/25 text-white" : "bg-paper-2 text-ink-2")}>{lists[v].length}</span>
          </button>
        ))}
      </div>
      {lists[tab].length ? (
        <ul className="grid gap-2">
          {tab === "lunas" ? lists.lunas.map((b) => (
            <li key={b.id} className="stub flex items-center gap-3 rounded-[16px] bg-card py-3 pr-3 pl-4 ring-1 ring-line">
              <PlaceDot ws={ws} bill={b} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{billPlace(ws, b)}</p>
                <p className="text-[0.8125rem] text-ink-3"><span className="font-mono">{b.no}</span> · lunas {time(b.payment?.paidAt || 0)} · {PAY_LABEL[b.payment!.method]}</p>
              </div>
              <Button size="sm" variant="secondary" icon={<DoorOpen size={15} />} onClick={() => leave(b)}>Tamu pulang</Button>
            </li>
          )) : lists[tab].map((b) => {
            const st = billStage(ws, b);
            const t = billTotals(ws, b);
            const m = memberOf(ws, b.customerId);
            return (
              <li key={b.id}>
                <button type="button" onClick={() => setSel(b.id)} aria-current={sel === b.id} className={cx("stub flex w-full items-center gap-3 rounded-[16px] bg-card py-3 pr-3 pl-4 text-left ring-1 transition-[box-shadow,transform]", sel === b.id ? "ring-2 ring-forest" : "ring-line hover:-translate-y-px hover:ring-line-2")}>
                  <PlaceDot ws={ws} bill={b} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{b.guestName || `${b.guests} orang`}</p>
                    <p className="truncate text-[0.78rem] text-ink-3"><span className="font-mono">{b.no}</span> · buka {time(b.openedAt)}</p>
                    <span className="mt-1.5 flex flex-wrap gap-1"><Badge tone={st === "requested" ? "warn" : st === "to-serve" ? "forest" : "neutral"} dot>{BILL_STAGE_LABEL[st]}</Badge>{m && <TierBadge ws={ws} tier={m.tier} />}</span>
                  </div>
                  <span className="text-right"><span className="block font-display text-[1.2rem] num">{money(Math.max(0, t.total - t.paid))}</span>{t.paid > 0 && <span className="block text-[0.72rem] text-ok">{t.total - t.paid <= 0 ? "Lunas dari HP" : `Dibayar ${money(t.paid)}`}</span>}{t.perk > 0 && <span className="block text-[0.72rem] text-[#c4475c]">hemat {money(t.perk)}</span>}</span>
                  <ChevronRight size={16} className="text-ink-3" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : <Empty title={{ tagih: "Belum ada yang minta tagihan", makan: "Tidak ada meja yang sedang makan", bungkus: "Tidak ada pesanan bawa pulang", lunas: "Semua tamu yang lunas sudah pulang" }[tab]} desc={tab === "tagih" ? "Saat tamu atau pelayan meminta tagihan, meja itu muncul di sini dan kamu mendapat kabar." : tab === "lunas" ? "Setelah membayar, tandai tamu pulang di sini agar meja bisa dirapikan dan denah 3D ikut kosong." : undefined} />}
    </div>
  );

  return (
    <div>
      <PageHead how={["Buka tagihan dari daftar kiri. Yang sudah minta bayar selalu naik ke atas.", "Hubungkan member bila tamu punya akun, lalu pasang voucher atau promo yang berlaku.", "Pilih cara bayar dan tekan Terima. Uang masuk ke Buku kas, poin member bertambah sendiri."]} eyebrow="Melayani" title="Kasir" desc="Satu meja, satu tagihan. Pembayaran yang sudah dilakukan dari HP tamu dipotong otomatis, dan poin member dihitung setelah lunas."
        actions={<Button icon={<ShoppingBag size={17} />} onClick={() => setTakeaway(true)}>Pesanan bawa pulang</Button>} />
      {/* Laci kas: satu bidang dengan pita komposisi cara bayar */}
      <section aria-label="Laci kas hari ini" className="card mb-5 p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.8125rem] font-semibold text-ink-3">Laci kas hari ini</p>
            <p className="font-display text-[2rem] leading-tight num">{money(total)}</p>
          </div>
          <p className="text-[0.8125rem] text-ink-3">{todays.length} tagihan lunas{perkSum ? <> · potongan member <b className="text-[#c4475c] num">{money(perkSum)}</b></> : null}</p>
        </div>
        <div aria-hidden className="mt-3 flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-paper-2">
          {(Object.keys(PAY_LABEL) as PayMethod[]).filter((m) => byMethod[m]).map((m) => <span key={m} style={{ width: `${(byMethod[m] / Math.max(1, total)) * 100}%`, background: METHOD_TONE[m] }} />)}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
          {(Object.keys(PAY_LABEL) as PayMethod[]).map((m) => <li key={m} className="flex items-center gap-2 text-[0.8125rem]"><span className="size-2.5 rounded-full" style={{ background: METHOD_TONE[m] }} /><span className="text-ink-2">{PAY_LABEL[m]}</span><b className="font-semibold num">{money(byMethod[m] || 0)}</b></li>)}
        </ul>
      </section>
      {wide ? (
        <div className="grid grid-cols-[minmax(320px,400px)_1fr] gap-5">
          <div>{List}</div>
          <div className="nota card relative self-start p-5 pt-6">{bill ? (<><div className="mb-3 flex items-start gap-3 border-b border-dashed border-line-2 pb-3"><PlaceDot ws={ws} bill={bill} big /><div className="min-w-0 flex-1"><p className="font-display text-[1.3rem] leading-tight">{billPlace(ws, bill)}</p><p className="text-[0.8125rem] text-ink-3"><span className="font-mono">{bill.no}</span> · {bill.guests} orang{bill.guestName ? ` · ${bill.guestName}` : ""}</p></div><ReceiptIcon size={18} className="text-ink-3" /></div><PayPanel bill={bill} onPaid={(b) => { setPaid(b.id); setSel(null); }} /></>) : <Empty title="Pilih sebuah tagihan" desc="Rincian, member, potongan, dan pembayaran akan tampil di nota ini." />}</div>
        </div>
      ) : (
        <>
          {List}
          <Modal open={!!bill} onClose={() => setSel(null)} title={bill ? billPlace(ws, bill) : ""} desc={bill ? `${bill.no} · ${bill.guests} orang` : ""}>
            {bill && <PayPanel bill={bill} onPaid={(b) => { setPaid(b.id); setSel(null); }} />}
          </Modal>
        </>
      )}
      <Modal open={!!paidBill} onClose={() => setPaid(null)} title="Pembayaran berhasil" desc="Struk siap dicetak atau ditunjukkan ke tamu." size="sm"
        footer={<><Button variant="secondary" icon={<Printer size={16} />} onClick={printReceipt}>Cetak struk</Button>{paidBill && paidBill.type === "dinein" && !paidBill.leftAt && <Button variant="secondary" icon={<DoorOpen size={16} />} onClick={() => { leave(paidBill); setPaid(null); }}>Tamu langsung pulang</Button>}<Button onClick={() => { setPaid(null); if (paidBill?.type === "dinein" && !paidBill.leftAt) setTab("lunas"); }}>Selesai</Button></>}>
        {paidBill && <div className="bg-paper-2 py-4"><Receipt ws={ws} bill={paidBill} /></div>}
      </Modal>
      <Modal open={takeaway} onClose={() => setTakeaway(false)} title="Pesanan bawa pulang" desc="Untuk tamu yang menunggu di kasir atau pengemudi ojek online." size="xl">
        <div className="mb-4 max-w-sm"><Field label="Atas nama" required error={tkErr}><Input value={tkName} onChange={(e) => { setTkName(e.target.value); setTkErr(null); }} placeholder="Contoh: Ojol · Sinta" maxLength={30} invalid={!!tkErr} /></Field></div>
        <MenuPicker ws={ws} submitLabel="Kirim ke dapur" onSubmit={startTakeaway} />
      </Modal>
    </div>
  );
}

/** Lingkaran kode meja (atau tas untuk bawa pulang) di depan setiap tagihan. */
function PlaceDot({ ws, bill, big }: { ws: any; bill: Bill; big?: boolean }) {
  const code = bill.tableId ? ws.tables.find((t: any) => t.id === bill.tableId)?.code : null;
  return <span className={cx("grid shrink-0 place-items-center rounded-full bg-paper-2 font-semibold text-ink-2 num", big ? "size-12 text-[0.95rem]" : "size-10 text-[0.8rem]")}>{code || <ShoppingBag size={big ? 19 : 16} />}</span>;
}
