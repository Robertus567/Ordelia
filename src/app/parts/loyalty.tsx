import { useMemo, useState } from "react";
import { HeartHandshake, Search, Ticket, TicketPercent, X, Gift, UserRoundCheck } from "lucide-react";
import type { Bill, TierId, WorkspaceState } from "../../domain/types";
import { loyaltyOf, memberOf, nextTier, promoBlock, promoAmount, promoLive, promoValueText, promoWhen, tierName, voucherBlock, vouchersOf } from "../../domain/loyalty";
import { billTotals } from "../../domain/logic";
import { act } from "../../store/ws";
import { toast } from "../../store/toast";
import { cx, money, uid, dateShort } from "../../lib/format";

/** Warna tiap tingkat member: kenalan = oat, langganan = karamel, sahabat = sage tua. */
export const TIER_TONE: Record<TierId, { bg: string; ink: string; ring: string }> = {
  kenalan: { bg: "#eef1e2", ink: "#3d5a30", ring: "#cfd8bd" },
  langganan: { bg: "#fff1c9", ink: "#8f600c", ring: "#f3d98f" },
  sahabat: { bg: "#dcf5e3", ink: "#3d7a2c", ring: "#bcd9a0" },
};

export function TierBadge({ ws, tier, className }: { ws: WorkspaceState; tier: TierId; className?: string }) {
  const t = TIER_TONE[tier];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-[2px] text-[0.72rem] font-semibold whitespace-nowrap ring-1", className)} style={{ background: t.bg, color: t.ink, ["--tw-ring-color" as any]: t.ring }}><HeartHandshake size={11} />{tierName(loyaltyOf(ws).config, tier)}</span>;
}

/** Baris potongan loyalitas di rincian tagihan. */
export function PerkLines({ bill }: { bill: Bill }) {
  if (!bill.perks?.length) return null;
  return (
    <>
      {bill.perks.map((p) => (
        <div key={p.kind + p.id} className="flex justify-between gap-3 text-[#e0566e]">
          <dt className="min-w-0 truncate">{p.kind === "voucher" ? "Voucher" : "Promo"} · {p.name}{p.orderId ? " (dibayar di muka)" : ""}</dt>
          <dd className="shrink-0 num">−{money(p.amount)}</dd>
        </div>
      ))}
    </>
  );
}

/** Bagian "Member & potongan" di kasir: hubungkan member, pasang voucher hasil tukar poin, atau promo yang sedang berjalan. */
export function MemberPerks({ ws, bill, canManage }: { ws: WorkspaceState; bill: Bill; canManage: boolean }) {
  const L = loyaltyOf(ws);
  const [q, setQ] = useState("");
  const [find, setFind] = useState(false);
  const now = Date.now();
  const t = billTotals(ws, bill);
  const base = t.subtotal - t.perk; // dasar syarat belanja untuk potongan berikutnya
  const m = memberOf(ws, bill.customerId);
  const hits = useMemo(() => {
    const k = q.trim().toLowerCase().replace(/\s+/g, "");
    if (k.length < 2) return [];
    return L.members.filter((x) => (x.name.toLowerCase().replace(/\s+/g, "") + "|" + x.email.toLowerCase() + "|" + x.phone.replace(/\D/g, "")).includes(k.replace(/^\+?62/, "0"))).slice(0, 5);
  }, [q, L.members]);
  if (!L.config.enabled) return null;
  const hasV = bill.perks?.some((p) => p.kind === "voucher");
  const hasP = bill.perks?.some((p) => p.kind === "promo");
  const run = (a: any, ok: string) => { const r = act(a); if (r.ok) toast({ tone: "good", title: ok }); return r.ok; };
  const vouchers = m ? vouchersOf(ws, m.customerId).filter((v) => v.status === "ready" || (v.status === "held" && v.billId === bill.id)) : [];
  const promos = L.promos.filter((p) => promoLive(p, now));
  const nx = m ? nextTier(L.config, m) : null;

  return (
    <section aria-label="Member dan potongan" className="rounded-[18px] border border-[#f6d3d6] bg-[#fff5f5] p-3.5 dark:border-[#4a2a30] dark:bg-[#2a1c1f]">
      <div className="mb-2.5 flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-[#fde3e1] text-[#e0566e] dark:bg-[#3d2229] dark:text-[#f2a7b4]"><HeartHandshake size={15} /></span>
        <p className="flex-1 font-display text-[1.02rem]">Member & potongan</p>
        {m && canManage && !hasV && <button type="button" onClick={() => run({ type: "bill/member", billId: bill.id, customerId: null }, "Member dilepas dari tagihan")} className="text-[0.75rem] font-semibold text-ink-3 hover:text-bad">Lepas member</button>}
      </div>

      {m ? (
        <div className="mb-3 flex items-center gap-3 rounded-[14px] bg-card px-3 py-2.5 ring-1 ring-line">
          <UserRoundCheck size={18} className="shrink-0 text-forest" />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-1.5 text-[0.9rem] font-semibold"><span className="truncate">{m.name}</span><TierBadge ws={ws} tier={m.tier} /></p>
            <p className="text-[0.75rem] text-ink-3"><b className="text-ink-2 num">{m.points}</b> poin · {m.visits}× berkunjung{nx ? ` · ${money(nx.left)} lagi ke ${nx.tier.name}` : ""}</p>
          </div>
        </div>
      ) : canManage && (
        <div className="mb-3">
          {!find ? (
            <button type="button" onClick={() => setFind(true)} className="flex w-full items-center gap-2 rounded-[14px] border border-dashed border-line-2 bg-card px-3 py-2.5 text-left text-[0.875rem] text-ink-2 hover:border-forest hover:text-forest"><Search size={16} />Tamu punya akun member? Cari nama, email, atau nomor HP</button>
          ) : (
            <div className="rounded-[14px] bg-card p-2 ring-1 ring-line">
              <div className="flex items-center gap-2 px-1.5">
                <Search size={16} className="text-ink-3" />
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik minimal 2 huruf atau angka" aria-label="Cari member" className="h-9 min-w-0 flex-1 bg-transparent text-[0.9rem] outline-none" />
                <button type="button" aria-label="Tutup pencarian" onClick={() => { setFind(false); setQ(""); }} className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-paper-2"><X size={15} /></button>
              </div>
              {q.trim().length >= 2 && (
                <ul className="mt-1 grid gap-0.5 border-t border-line pt-1">
                  {hits.map((x) => (
                    <li key={x.customerId}><button type="button" onClick={() => { if (run({ type: "bill/member", billId: bill.id, customerId: x.customerId }, `${x.name} terhubung ke tagihan`)) { setFind(false); setQ(""); } }} className="flex w-full items-center gap-2 rounded-[10px] px-2 py-2 text-left hover:bg-paper">
                      <span className="min-w-0 flex-1"><span className="block truncate text-[0.875rem] font-semibold">{x.name}</span><span className="block truncate text-[0.75rem] text-ink-3">{x.phone || x.email} · {x.points} poin</span></span>
                      <TierBadge ws={ws} tier={x.tier} />
                    </button></li>
                  ))}
                  {!hits.length && <li className="px-2 py-2 text-[0.8125rem] text-ink-3">Tidak ada member yang cocok. Tamu bisa daftar sendiri di website kedai, poinnya tercatat sejak kunjungan berikutnya.</li>}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* voucher milik member */}
      {m && (
        <div className="mb-3">
          <p className="mb-1.5 text-[0.75rem] font-semibold text-ink-3">Voucher {m.name.split(" ")[0]}</p>
          {vouchers.length ? (
            <ul className="grid gap-1.5">
              {vouchers.map((v) => {
                const on = bill.perks?.some((p) => p.kind === "voucher" && p.id === v.id);
                const block = on ? null : hasV ? "Satu tagihan hanya bisa memakai satu voucher." : voucherBlock(v, now, base, bill.id);
                return (
                  <li key={v.id} className={cx("flex items-center gap-2.5 rounded-[12px] border border-dashed px-2.5 py-2", on ? "border-[#ec9aa8] bg-card" : "border-line-2 bg-card/70")}>
                    <Ticket size={16} className="shrink-0 text-[#e0566e]" />
                    <span className="min-w-0 flex-1"><span className="block text-[0.84rem] leading-snug font-semibold [overflow-wrap:anywhere]">{v.name} <span className="font-mono text-[0.72rem] font-medium text-ink-3">{v.code}</span></span><span className="block text-[0.72rem] text-ink-3">−{money(v.amount)}{v.minSpend ? ` · min. ${money(v.minSpend)}` : ""} · s.d. {dateShort(v.expiresAt)}</span></span>
                    {canManage && (on
                      ? <button type="button" onClick={() => run({ type: "bill/perk", billId: bill.id, kind: "voucher", refId: v.id, remove: true }, "Voucher dilepas")} className="h-8 shrink-0 rounded-full px-3 text-[0.75rem] font-semibold text-ink-2 ring-1 ring-line-2 hover:text-bad">Lepas</button>
                      : <button type="button" disabled={!!block} title={block || undefined} onClick={() => run({ type: "bill/perk", billId: bill.id, kind: "voucher", refId: v.id }, `Voucher ${v.code} dipakai`)} className="h-8 shrink-0 rounded-full bg-forest px-3 text-[0.75rem] font-bold text-white disabled:opacity-35">Pakai</button>)}
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-[0.8125rem] text-ink-3">Belum ada voucher aktif.</p>}
          {canManage && !hasV && !!L.rewards.filter((r) => r.active && r.cost <= m.points).length && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {L.rewards.filter((r) => r.active && r.cost <= m.points).map((r) => (
                <button key={r.id} type="button" onClick={() => run({ type: "loyalty/redeem", voucherId: uid("v"), rewardId: r.id, customerId: m.customerId }, `${r.cost} poin ditukar: ${r.name}`)} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-card px-3 text-[0.75rem] font-semibold text-ink-2 ring-1 ring-line-2 hover:text-forest hover:ring-forest"><Gift size={13} />Tukar {r.cost} poin · {r.name}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* promo yang sedang berjalan */}
      <p className="mb-1.5 text-[0.75rem] font-semibold text-ink-3">Promo yang berlaku sekarang</p>
      {promos.length ? (
        <ul className="grid gap-1.5">
          {promos.map((p) => {
            const on = bill.perks?.some((x) => x.kind === "promo" && x.id === p.id);
            const block = on ? null : hasP ? "Satu tagihan hanya bisa memakai satu promo." : promoBlock(ws, p, now, base, bill.customerId);
            const amt = promoAmount(p, base);
            return (
              <li key={p.id} className="flex items-center gap-2.5 rounded-[12px] bg-card px-2.5 py-2 ring-1 ring-line">
                <TicketPercent size={16} className="shrink-0 text-brass" />
                <span className="min-w-0 flex-1"><span className="block text-[0.84rem] leading-snug font-semibold [overflow-wrap:anywhere]">{p.name} · {promoValueText(p)}</span><span className="block text-[0.72rem] text-ink-3 [overflow-wrap:anywhere]">{promoWhen(p)}{p.minSpend ? ` · min. ${money(p.minSpend)}` : ""}{!on && !block && amt ? ` · hemat ${money(amt)}` : ""}</span></span>
                {canManage && (on
                  ? <button type="button" onClick={() => run({ type: "bill/perk", billId: bill.id, kind: "promo", refId: p.id, remove: true }, "Promo dilepas")} className="h-8 shrink-0 rounded-full px-3 text-[0.75rem] font-semibold text-ink-2 ring-1 ring-line-2 hover:text-bad">Lepas</button>
                  : <button type="button" disabled={!!block} title={block || undefined} onClick={() => run({ type: "bill/perk", billId: bill.id, kind: "promo", refId: p.id }, `Promo ${p.name} dipasang`)} className="h-8 shrink-0 rounded-full bg-forest px-3 text-[0.75rem] font-bold text-white disabled:opacity-35">Pasang</button>)}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-[0.8125rem] text-ink-3">Tidak ada promo yang berjalan pada jam ini.</p>}
      {m && <p className="mt-3 text-[0.72rem] text-ink-3">Poin dihitung otomatis setelah lunas: 1 poin tiap {money(L.config.earnPer)} belanja bersih{(L.config.tiers.find((x) => x.id === m.tier)?.bonusPct || 0) ? `, plus bonus ${L.config.tiers.find((x) => x.id === m.tier)!.bonusPct}% tingkat ${tierName(L.config, m.tier)}` : ""}.</p>}
    </section>
  );
}
