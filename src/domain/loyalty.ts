import type { Bill, Loyalty, LoyaltyConfig, Member, Promo, TierId, Voucher, WorkspaceState } from "./types.js";

/* ===== Loyalitas & promo pelanggan =====
   Aturan dibuat sederhana supaya mudah dijelaskan ke kasir dan tamu:
   - Setiap kelipatan belanja bersih (default Rp 10.000) = 1 poin. Tingkat member menambah bonus poin.
   - Tingkat naik dari total belanja sepanjang masa: Kenalan → Langganan → Sahabat.
   - Poin ditukar jadi voucher potongan rupiah (punya syarat belanja minimal & masa berlaku).
   - Promo terjadwal berlaku di hari & jam tertentu, bisa khusus tingkat tertentu.
   - Satu tagihan maksimal satu voucher dan satu promo. Nilai potongan dikunci saat dipakai. */

export const TIER_ORDER: TierId[] = ["kenalan", "langganan", "sahabat"];

export const DEFAULT_LOYALTY: Loyalty = {
  config: {
    enabled: true,
    earnPer: 10000,
    voucherDays: 30,
    tiers: [
      { id: "kenalan", name: "Kenalan", minSpend: 0, bonusPct: 0, perk: "Dapat poin dari setiap kunjungan" },
      { id: "langganan", name: "Langganan", minSpend: 500000, bonusPct: 10, perk: "Bonus poin 10% dan promo khusus Langganan" },
      { id: "sahabat", name: "Sahabat", minSpend: 1500000, bonusPct: 25, perk: "Bonus poin 25% dan promo khusus Sahabat" },
    ],
  },
  rewards: [],
  promos: [],
  members: [],
  vouchers: [],
};

export const loyaltyOf = (s: Pick<WorkspaceState, "loyalty">): Loyalty => s.loyalty || DEFAULT_LOYALTY;

export function tierOf(c: LoyaltyConfig, spend: number): TierId {
  let t: TierId = "kenalan";
  for (const id of TIER_ORDER) {
    const x = c.tiers.find((y) => y.id === id);
    if (x && spend >= x.minSpend) t = id;
  }
  return t;
}
export const tierName = (c: LoyaltyConfig, id: TierId) => c.tiers.find((t) => t.id === id)?.name || id;

/** Tingkat berikutnya dan sisa belanja untuk mencapainya. */
export function nextTier(c: LoyaltyConfig, m: Pick<Member, "spend" | "tier">) {
  const i = TIER_ORDER.indexOf(m.tier);
  const nx = TIER_ORDER[i + 1];
  if (!nx) return null;
  const t = c.tiers.find((x) => x.id === nx)!;
  return { tier: t, left: Math.max(0, t.minSpend - m.spend), progress: Math.min(1, m.spend / Math.max(1, t.minSpend)) };
}

/** Poin dari belanja bersih, termasuk bonus tingkat. */
export function pointsFor(c: LoyaltyConfig, tier: TierId, net: number) {
  if (!c.enabled || net <= 0 || c.earnPer <= 0) return 0;
  const base = Math.floor(net / c.earnPer);
  const bonus = c.tiers.find((t) => t.id === tier)?.bonusPct || 0;
  return base + Math.floor((base * bonus) / 100);
}

export const memberOf = (s: Pick<WorkspaceState, "loyalty">, customerId?: string) =>
  customerId ? loyaltyOf(s).members.find((m) => m.customerId === customerId) || null : null;

/* ---------- Promo ---------- */
const WIB = 7 * 3600e3;
const toMin = (x: string) => { const [h, m] = x.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
export const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** Promo sedang berjalan pada waktu `at` (hari & jam WIB, rentang tanggal). */
export function promoLive(p: Promo, at: number) {
  if (!p.active) return false;
  if (p.start && at < p.start) return false;
  if (p.end && at > p.end) return false;
  const d = new Date(at + WIB);
  if (p.days.length && !p.days.includes(d.getUTCDay())) return false;
  const now = d.getUTCHours() * 60 + d.getUTCMinutes();
  const a = toMin(p.from), b = toMin(p.to);
  return a <= b ? now >= a && now < b : now >= a || now < b; // promo lewat tengah malam
}

/** Besar potongan promo untuk subtotal tertentu. */
export function promoAmount(p: Promo, subtotal: number) {
  if (subtotal <= 0) return 0;
  const raw = p.kind === "percent" ? Math.floor((subtotal * p.value) / 100) : p.value;
  const capped = p.kind === "percent" && p.cap > 0 ? Math.min(raw, p.cap) : raw;
  return Math.max(0, Math.min(subtotal, Math.round(capped)));
}

/** Alasan promo tidak bisa dipakai (null = bisa). */
export function promoBlock(s: Pick<WorkspaceState, "loyalty">, p: Promo, at: number, subtotal: number, customerId?: string): string | null {
  if (!promoLive(p, at)) return `Promo “${p.name}” tidak berlaku pada jam ini.`;
  if (p.tiers.length) {
    const m = memberOf(s, customerId);
    if (!m) return `Promo “${p.name}” khusus member. Hubungkan akun member dulu.`;
    if (!p.tiers.includes(m.tier)) return `Promo “${p.name}” khusus member ${p.tiers.map((t) => tierName(loyaltyOf(s).config, t)).join(" / ")}.`;
  }
  if (subtotal < p.minSpend) return `Promo “${p.name}” butuh belanja minimal Rp ${p.minSpend.toLocaleString("id-ID")}.`;
  return null;
}

/** Promo paling menguntungkan tamu saat ini. */
export function bestPromo(s: Pick<WorkspaceState, "loyalty">, at: number, subtotal: number, customerId?: string) {
  let best: { promo: Promo; amount: number } | null = null;
  for (const p of loyaltyOf(s).promos) {
    if (promoBlock(s, p, at, subtotal, customerId)) continue;
    const amount = promoAmount(p, subtotal);
    if (amount > 0 && (!best || amount > best.amount)) best = { promo: p, amount };
  }
  return best;
}

/** Promo yang berlaku hari ini (untuk ditampilkan ke tamu), berjalan atau belum. */
export function promosToday(s: Pick<WorkspaceState, "loyalty">, at: number) {
  const d = new Date(at + WIB).getUTCDay();
  return loyaltyOf(s).promos.filter((p) => p.active && (!p.days.length || p.days.includes(d)) && (!p.end || p.end >= at) && (!p.start || p.start <= at + 864e5));
}

export function promoWhen(p: Promo) {
  const days = !p.days.length || p.days.length === 7 ? "Setiap hari" : p.days.length === 5 && [1, 2, 3, 4, 5].every((x) => p.days.includes(x)) ? "Senin–Jumat" : p.days.length === 2 && p.days.includes(0) && p.days.includes(6) ? "Sabtu & Minggu" : [...p.days].sort().map((x) => DAY_SHORT[x]).join(", ");
  return `${days} · ${p.from.replace(":", ".")}–${p.to.replace(":", ".")}`;
}
export const promoValueText = (p: Promo) =>
  p.kind === "percent" ? `${p.value}%${p.cap ? ` (maks. Rp ${p.cap.toLocaleString("id-ID")})` : ""}` : `Rp ${p.value.toLocaleString("id-ID")}`;

/* ---------- Voucher ---------- */
export function voucherBlock(v: Voucher, at: number, subtotal: number, billId?: string): string | null {
  if (v.status === "used") return `Voucher ${v.code} sudah dipakai.`;
  if (v.status === "cancelled") return `Voucher ${v.code} sudah dibatalkan.`;
  if (v.status === "expired" || at > v.expiresAt) return `Voucher ${v.code} sudah kedaluwarsa.`;
  if (v.status === "held" && v.billId !== billId) return `Voucher ${v.code} sedang dipakai di tagihan lain.`;
  if (subtotal < v.minSpend) return `Voucher ${v.code} butuh belanja minimal Rp ${v.minSpend.toLocaleString("id-ID")}.`;
  return null;
}
export const vouchersOf = (s: Pick<WorkspaceState, "loyalty">, customerId?: string) =>
  customerId ? loyaltyOf(s).vouchers.filter((v) => v.customerId === customerId) : [];

/** Kode voucher yang mudah dibacakan (tanpa huruf mirip seperti O/0, I/1). */
export function voucherCode(seed: string, n: number) {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let h = 2166136261;
  for (const ch of seed + n) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  let out = "";
  for (let i = 0; i < 4; i++) { out += A[h % A.length]; h = Math.floor(h / A.length) + i * 7919; }
  return `ORD-${out}`;
}

/* ---------- Potongan di tagihan ---------- */
/** Total potongan loyalitas di tagihan, tidak pernah melebihi subtotal. */
export function perkTotal(bill: Pick<Bill, "perks">, subtotal: number) {
  const sum = (bill.perks || []).reduce((a, p) => a + p.amount, 0);
  return Math.max(0, Math.min(subtotal, sum));
}
