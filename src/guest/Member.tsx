import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Crown, Gift, Ticket, TicketPercent, Clock, Sparkles, Check } from "lucide-react";
import type { Bill, CustomerProfile, TierId, WorkspaceState } from "../domain/types";
import { TIER_ORDER, loyaltyOf, memberOf, nextTier, promoAmount, promoBlock, promoLive, promoValueText, promoWhen, promosToday, tierName, voucherBlock, vouchersOf } from "../domain/loyalty";
import { billTotals } from "../domain/logic";
import { act } from "../store/ws";
import { toast } from "../store/toast";
import { Badge, Button, Empty, Modal } from "../ui/kit";
import { cx, money, uid, dateShort } from "../lib/format";

const GRAD: Record<TierId, string> = {
  kenalan: "linear-gradient(135deg,#fff3c4,#ffd98f)",
  langganan: "linear-gradient(135deg,#ffe1e8,#ffb8c8)",
  sahabat: "linear-gradient(135deg,#5fcf4e,#17a463 55%,#0b8580)",
};
const INK: Record<TierId, string> = { kenalan: "#6b4a00", langganan: "#8a2a40", sahabat: "#ffffff" };

/** Halaman member untuk tamu: kartu poin, progres tingkat, tukar poin, voucher, promo hari ini, riwayat. */
export function MemberPage({ ws, customer, base }: { ws: WorkspaceState; customer: CustomerProfile; base: string }) {
  const L = loyaltyOf(ws);
  const m = memberOf(ws, customer.id);
  const [confirm, setConfirm] = useState<string | null>(null);
  const now = Date.now();
  const back = <Link to={base} className="mb-4 inline-flex items-center gap-1.5 text-[0.875rem] font-semibold text-ink-2 hover:text-forest"><ArrowLeft size={16} />Kembali</Link>;
  if (!L.config.enabled) return <div>{back}<Empty title="Program member sedang istirahat" desc="Poin dan voucher yang sudah ada tetap aman. Coba lagi nanti." /></div>;
  if (!m) return <div>{back}<Empty title="Akunmu belum tercatat sebagai member" desc="Kartu member dibuat otomatis saat kamu memesan atau booking dari akun ini." /></div>;
  const nx = nextTier(L.config, m);
  const tier = L.config.tiers.find((t) => t.id === m.tier)!;
  const vouchers = vouchersOf(ws, m.customerId);
  const ready = vouchers.filter((v) => v.status === "ready" && v.expiresAt > now);
  const rewards = L.rewards.filter((r) => r.active).sort((a, b) => a.cost - b.cost);
  const promos = promosToday(ws, now);
  const r = rewards.find((x) => x.id === confirm);
  const redeem = () => {
    if (!r) return;
    const x = act({ type: "loyalty/redeem", voucherId: uid("v"), rewardId: r.id } as any, { asGuest: true });
    if (x.ok) { toast({ tone: "good", title: "Voucher siap dipakai", body: `${r.name}. Tunjukkan kodenya ke kasir atau pilih di tagihanmu.` }); setConfirm(null); }
  };

  return (
    <div>
      {back}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* kartu member */}
        <section aria-label="Kartu member" className="relative overflow-hidden rounded-[28px] p-6 shadow-[0_24px_50px_-30px_rgba(16,90,60,.6)] md:p-7" style={{ background: GRAD[m.tier], color: INK[m.tier] }}>
          <span aria-hidden className="absolute -top-16 -right-16 size-56 rounded-full bg-white/20" />
          <span aria-hidden className="absolute -bottom-20 left-1/3 size-48 rounded-full bg-white/10" />
          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[0.8125rem] font-semibold opacity-80">{ws.settings.name} · Member</p>
                <h1 className="mt-1 font-display text-[1.7rem] leading-tight break-words">{m.name}</h1>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/80 px-3 py-1 text-[0.8125rem] font-bold" style={{ color: m.tier === "sahabat" ? "#0f5a3c" : INK[m.tier] }}><Crown size={14} />{tier.name}</span>
            </div>
            <p className="mt-6 font-display text-[3.2rem] leading-none num">{m.points}<span className="ml-2 font-sans text-[1rem] font-semibold opacity-80">poin</span></p>
            <p className="mt-1 text-[0.875rem] opacity-85">{tier.perk}</p>
            {nx ? (
              <div className="mt-5">
                <div className="flex justify-between gap-3 text-[0.78rem] font-semibold opacity-85"><span>{tier.name}</span><span>{nx.tier.name}</span></div>
                <div className={cx("mt-1.5 h-2.5 overflow-hidden rounded-full", m.tier === "sahabat" ? "bg-white/25" : "bg-white/60")}><div className="h-full rounded-full bg-current" style={{ width: `${Math.max(4, nx.progress * 100)}%` }} /></div>
                <p className="mt-1.5 text-[0.84rem] opacity-90">Belanja <b>{money(nx.left)}</b> lagi untuk jadi {nx.tier.name}.</p>
              </div>
            ) : <p className="mt-5 text-[0.875rem] font-semibold">Kamu sudah di tingkat tertinggi. Terima kasih sudah setia.</p>}
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-current/15 pt-4 text-[0.78rem]">
              <div><dt className="opacity-75">Kunjungan</dt><dd className="text-[1rem] font-bold num">{m.visits}×</dd></div>
              <div><dt className="opacity-75">Voucher aktif</dt><dd className="text-[1rem] font-bold num">{ready.length}</dd></div>
              <div><dt className="opacity-75">Sejak</dt><dd className="text-[1rem] font-bold whitespace-nowrap">{dateShort(m.joinedAt)}</dd></div>
            </dl>
          </div>
        </section>

        {/* tukar poin */}
        <section aria-labelledby="tk-h" className="card p-5">
          <h2 id="tk-h" className="flex items-center gap-2 font-display text-[1.3rem]"><Gift size={19} className="text-[#c4475c]" />Tukar poin</h2>
          <p className="mt-0.5 text-[0.84rem] text-ink-3">1 poin dari setiap {money(L.config.earnPer)} belanja. Voucher berlaku {L.config.voucherDays} hari.</p>
          {rewards.length ? (
            <ul className="mt-4 grid gap-2.5">
              {rewards.map((x) => {
                const can = m.points >= x.cost;
                return (
                  <li key={x.id} className={cx("flex items-center gap-3 rounded-[18px] p-3 ring-1", can ? "bg-[#fff8e1] ring-[#f6dc95] dark:bg-[#2e2716] dark:ring-[#5a4720]" : "bg-paper-2 ring-line")}>
                    <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-center dark:bg-card"><span><span className="block font-display text-[1.15rem] leading-none text-[#8f600c] num dark:text-[#f3d98f]">{x.cost}</span><span className="text-[0.64rem] font-bold text-ink-3">poin</span></span></span>
                    <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{x.name}</span><span className="block text-[0.78rem] text-ink-3">{x.minSpend ? `Untuk belanja min. ${money(x.minSpend)}` : "Tanpa minimal belanja"}</span></span>
                    {can ? <Button size="sm" onClick={() => setConfirm(x.id)}>Tukar</Button>
                      : <span className="shrink-0 text-right text-[0.75rem] font-semibold text-ink-3">kurang<br /><span className="num">{x.cost - m.points}</span> poin</span>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-4 rounded-[16px] bg-paper-2 px-4 py-3 text-[0.875rem] text-ink-3">Belum ada hadiah yang bisa ditukar.</p>}
        </section>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <section aria-labelledby="vc-h" className="card p-5">
          <h2 id="vc-h" className="flex items-center gap-2 font-display text-[1.2rem]"><Ticket size={18} className="text-[#c4475c]" />Voucher saya</h2>
          {vouchers.length ? (
            <ul className="mt-3 grid gap-2">
              {vouchers.slice(0, 6).map((v) => {
                const live = v.status === "ready" && v.expiresAt > now;
                return (
                  <li key={v.id} className={cx("rounded-[16px] border-2 border-dashed px-3.5 py-2.5", live ? "border-[#f2a7b4] bg-[#fff5f7] dark:border-[#6a3440] dark:bg-[#2a1c1f]" : "border-line bg-paper-2 opacity-75")}>
                    <div className="flex items-center justify-between gap-2"><span className="font-mono text-[0.95rem] font-bold tracking-wider">{v.code}</span><Badge tone={live ? "good" : v.status === "held" ? "info" : "neutral"}>{live ? "Siap" : v.status === "held" ? "Dipakai" : v.status === "used" ? "Terpakai" : "Kedaluwarsa"}</Badge></div>
                    <p className="mt-0.5 text-[0.8125rem] text-ink-2">{v.name}{v.minSpend ? ` · min. ${money(v.minSpend)}` : ""}</p>
                    <p className="text-[0.72rem] text-ink-3">Berlaku s.d. {dateShort(v.expiresAt)}</p>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-[0.875rem] text-ink-3">Belum ada voucher. Tukar poinmu di atas.</p>}
        </section>

        <section aria-labelledby="pr-h" className="card p-5">
          <h2 id="pr-h" className="flex items-center gap-2 font-display text-[1.2rem]"><TicketPercent size={18} className="text-[#8f600c]" />Promo hari ini</h2>
          {promos.length ? (
            <ul className="mt-3 grid gap-2">
              {promos.map((p) => {
                const live = promoLive(p, now);
                const forMe = !p.tiers.length || p.tiers.includes(m.tier);
                return (
                  <li key={p.id} className="rounded-[16px] bg-[#fff8e1] px-3.5 py-2.5 dark:bg-[#2e2716]">
                    <div className="flex items-start justify-between gap-2"><span className="min-w-0 font-semibold leading-snug">{p.name}</span><Badge tone={live ? "good" : "info"}>{live ? "Berjalan" : "Nanti"}</Badge></div>
                    <p className="text-[0.8125rem] text-ink-2">{promoValueText(p)}{p.minSpend ? ` · min. ${money(p.minSpend)}` : ""}</p>
                    <p className="flex items-center gap-1 text-[0.72rem] text-ink-3"><Clock size={12} />{promoWhen(p)}{!forMe ? ` · khusus ${p.tiers.map((t) => tierName(L.config, t)).join(", ")}` : ""}</p>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-[0.875rem] text-ink-3">Tidak ada promo hari ini.</p>}
        </section>

        <section aria-labelledby="rw-h" className="card p-5">
          <h2 id="rw-h" className="flex items-center gap-2 font-display text-[1.2rem]"><Sparkles size={18} className="text-forest" />Riwayat poin</h2>
          {m.history.length ? (
            <ol className="mt-3 grid max-h-[300px] gap-1 overflow-y-auto pr-1 scroll-thin">
              {m.history.map((h, i) => (
                <li key={i} className="flex items-center gap-3 py-1.5">
                  <span className={cx("grid h-7 min-w-[48px] shrink-0 place-items-center rounded-full px-2 text-[0.78rem] font-bold num", h.delta >= 0 ? "bg-[#dcf5e3] text-[#137a4b]" : "bg-[#fde3e8] text-[#c4475c]")}>{h.delta > 0 ? "+" : ""}{h.delta}</span>
                  <span className="min-w-0 flex-1 text-[0.84rem] leading-snug">{h.note}</span>
                  <span className="shrink-0 text-[0.72rem] text-ink-3">{dateShort(h.at)}</span>
                </li>
              ))}
            </ol>
          ) : <p className="mt-3 text-[0.875rem] text-ink-3">Poin pertamamu masuk setelah tagihan lunas.</p>}
        </section>
      </div>

      <section aria-label="Tingkat member" className="mt-5 grid gap-3 sm:grid-cols-3">
        {TIER_ORDER.map((id) => {
          const t = L.config.tiers.find((x) => x.id === id)!;
          const me = id === m.tier;
          return (
            <div key={id} className={cx("rounded-[20px] p-4", me && "ring-2 ring-offset-2 ring-offset-paper ring-forest")} style={{ background: GRAD[id], color: INK[id] }}>
              <p className="flex items-center justify-between gap-2 font-display text-[1.15rem]">{t.name}{me && <span className="inline-flex items-center gap-1 rounded-full bg-white/85 px-2 py-0.5 font-sans text-[0.7rem] font-bold text-[#0f5a3c]"><Check size={12} />Kamu</span>}</p>
              <p className="text-[0.78rem] opacity-85">{t.minSpend ? `Total belanja ${money(t.minSpend)}` : "Saat mendaftar"}</p>
              <p className="mt-1.5 text-[0.84rem]">{t.perk}</p>
            </div>
          );
        })}
      </section>

      <Modal open={!!r} onClose={() => setConfirm(null)} title="Tukar poin?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Batal</Button><Button onClick={redeem}>Tukar {r?.cost} poin</Button></>}>
        {r && <p className="text-[0.9375rem] text-ink-2"><b>{r.name}</b>{r.minSpend ? ` untuk belanja minimal ${money(r.minSpend)}` : ""}. Saldo poinmu jadi <b className="num">{m.points - r.cost}</b>. Voucher berlaku {L.config.voucherDays} hari dan tidak bisa dikembalikan jadi poin.</p>}
      </Modal>
    </div>
  );
}

/** Pilihan voucher & promo di tagihan tamu yang sedang berjalan. */
export function GuestPerks({ ws, bill }: { ws: WorkspaceState; bill: Bill }) {
  const L = loyaltyOf(ws);
  if (!L.config.enabled || bill.status === "paid" || bill.status === "void") return null;
  const now = Date.now();
  const t = billTotals(ws, bill);
  const base = t.subtotal - t.perk;
  const m = memberOf(ws, bill.customerId);
  const hasV = bill.perks?.some((p) => p.kind === "voucher");
  const hasP = bill.perks?.some((p) => p.kind === "promo");
  const vouchers = m ? vouchersOf(ws, m.customerId).filter((v) => v.status === "ready" || (v.status === "held" && v.billId === bill.id)) : [];
  const promos = L.promos.filter((p) => promoLive(p, now) && (!p.tiers.length || (m && p.tiers.includes(m.tier))));
  if (!vouchers.length && !promos.length) return null;
  const run = (a: any, ok: string) => { const r = act(a, { asGuest: true }); if (r.ok) toast({ tone: "good", title: ok }); };
  const Row = ({ on, icon, title, sub, block, onUse, onOff }: { on: boolean; icon: React.ReactNode; title: string; sub: string; block: string | null; onUse: () => void; onOff: () => void }) => (
    <li className={cx("flex items-center gap-2.5 rounded-[14px] border border-dashed px-3 py-2", on ? "border-forest bg-forest-soft/60" : "border-line-2")}>
      {icon}
      <span className="min-w-0 flex-1"><span className="block text-[0.84rem] leading-snug font-semibold">{title}</span><span className="block text-[0.72rem] text-ink-3">{block || sub}</span></span>
      {on ? <button type="button" onClick={onOff} className="h-8 shrink-0 rounded-full px-3 text-[0.75rem] font-semibold text-ink-2 ring-1 ring-line-2 hover:text-bad">Lepas</button>
        : <button type="button" disabled={!!block} onClick={onUse} className="h-8 shrink-0 rounded-full bg-forest px-3 text-[0.75rem] font-semibold text-white disabled:opacity-40">Pakai</button>}
    </li>
  );
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="mb-2 text-[0.8125rem] font-bold text-ink-2">Potongan untukmu</p>
      <ul className="grid gap-1.5">
        {vouchers.map((v) => {
          const on = !!bill.perks?.some((p) => p.kind === "voucher" && p.id === v.id);
          return <Row key={v.id} on={on} icon={<Ticket size={16} className="shrink-0 text-[#c4475c]" />} title={`${v.name}`} sub={`${v.code}${v.minSpend ? ` · min. ${money(v.minSpend)}` : ""}`}
            block={on ? null : hasV ? "Satu tagihan satu voucher." : voucherBlock(v, now, base, bill.id)}
            onUse={() => run({ type: "bill/perk", billId: bill.id, kind: "voucher", refId: v.id }, `Voucher ${v.code} dipakai`)} onOff={() => run({ type: "bill/perk", billId: bill.id, kind: "voucher", refId: v.id, remove: true }, "Voucher dilepas")} />;
        })}
        {promos.map((p) => {
          const on = !!bill.perks?.some((x) => x.kind === "promo" && x.id === p.id);
          return <Row key={p.id} on={on} icon={<TicketPercent size={16} className="shrink-0 text-[#8f600c]" />} title={`${p.name} · ${promoValueText(p)}`} sub={`Hemat ${money(promoAmount(p, base))} sekarang`}
            block={on ? null : hasP ? "Satu tagihan satu promo." : promoBlock(ws, p, now, base, bill.customerId)}
            onUse={() => run({ type: "bill/perk", billId: bill.id, kind: "promo", refId: p.id }, `Promo ${p.name} dipasang`)} onOff={() => run({ type: "bill/perk", billId: bill.id, kind: "promo", refId: p.id, remove: true }, "Promo dilepas")} />;
        })}
      </ul>
    </div>
  );
}
