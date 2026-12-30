/* Uji logika usaha Ordelia dari ujung ke ujung: alur nyata antar fitur dijalankan lewat reducer
   yang sama dengan server, lalu angka stok, kas, poin, dan status dicek satu per satu.
   Jalankan: npm run uji */
import { reduce, type Action, type ActionInput, DomainError } from "../src/domain/reducer.js";
import { seedDemo, seedFresh } from "../src/domain/seed.js";
import { availabilityAll, billTotals, openBillOfTable, salesNet, tableState } from "../src/domain/logic.js";
import { guestState } from "../src/domain/public.js";
import type { WorkspaceState } from "../src/domain/types.js";

let pass = 0, failN = 0;
const ok = (cond: unknown, msg: string) => { if (cond) pass++; else { failN++; console.log("  ✗ " + msg); } };
const eq = (a: unknown, b: unknown, msg: string) => ok(a === b, `${msg} (dapat ${JSON.stringify(a)}, harus ${JSON.stringify(b)})`);
const section = (t: string) => console.log("• " + t);

let n = 0;
let clock = Date.UTC(2027, 0, 5, 5, 0); // Selasa 12.00 WIB
const run = (s: WorkspaceState, input: ActionInput, actor: Action["actor"]) => reduce(s, { ...(input as any), id: `t${++n}`, at: clock, actor });
const rejects = (s: WorkspaceState, input: ActionInput, actor: Action["actor"], msg: string) => {
  try { run(s, input, actor); ok(false, `${msg}: seharusnya ditolak`); }
  catch (e) { ok(e instanceof DomainError, `${msg}: galat bukan DomainError (${e})`); }
};

const owner = { staffId: "s1", role: "owner" as const };
const cashier = { staffId: "s3", role: "cashier" as const };
const chef = { staffId: "s4", role: "chef" as const };
const waiter = { staffId: "s5", role: "waiter" as const };
const cust = (id: string, name = "Tamu Uji") => ({ guest: true as const, customerId: id, customer: { name, phone: "081234567890", email: `${id}@uji.id` } });

let s = seedDemo("ujiws0001", clock);
const ids = new Set(s.staff.map((x) => x.id));
for (const a of [owner, cashier, chef, waiter]) if (!ids.has(a.staffId)) { const r = s.staff.find((x) => x.role === a.role)!; (a as any).staffId = r.id; }

const freeTable = (st: WorkspaceState) => st.tables.find((t) => tableState(st, t, clock) === "free" && !(st.bookings || []).some((b) => b.status === "booked" && b.tableId === t.id))!;
const sellable = (st: WorkspaceState, min = 3) => { const av = availabilityAll(st); return st.menu.filter((m) => m.active && m.recipe.length && av[m.id].portions >= min); };
const ts = (st: WorkspaceState, t: { id: string }) => tableState(st, st.tables.find((x) => x.id === t.id)!, clock);
const stockOf = (st: WorkspaceState, id: string) => st.ingredients.find((i) => i.id === id)!.stock;

/* 1. Pesanan staf → dapur → antar → bayar: stok, kas, meja */
section("Pesanan staf sampai lunas");
{
  const t = freeTable(s);
  const m = sellable(s)[0];
  const ingId = m.recipe[0].ingredientId, per = m.recipe.filter((r) => r.ingredientId === ingId).reduce((a, r) => a + r.qty, 0);
  const st0 = stockOf(s, ingId), av0 = availabilityAll(s)[m.id].portions, cash0 = salesNet(s, 0, 9e15);
  s = run(s, { type: "bill/open", billId: "b1", service: "dinein", tableId: t.id, guestName: "Uji", guests: 2 }, waiter);
  rejects(s, { type: "bill/open", billId: "b1x", service: "dinein", tableId: t.id, guestName: "Lain", guests: 2 }, waiter, "meja terisi dibuka lagi");
  rejects(s, { type: "bill/request", billId: "b1" }, waiter, "minta tagihan tanpa pesanan");
  rejects(s, { type: "order/place", orderId: "o1", billId: "b1", lines: [{ menuId: m.id, qty: 2, note: "" }], note: "" }, chef, "koki mencatat pesanan");
  s = run(s, { type: "order/place", orderId: "o1", billId: "b1", lines: [{ menuId: m.id, qty: 2, note: "" }], note: "" }, waiter);
  eq(stockOf(s, ingId), st0, "stok fisik belum terpotong saat dipesan");
  eq(availabilityAll(s)[m.id].portions, av0 - 2, "porsi tersedia berkurang (dicadangkan)");
  rejects(s, { type: "bill/pay", billId: "b1", method: "cash", discount: 0, received: 1e6 }, cashier, "bayar saat masih dimasak");
  const it = s.orders.find((o) => o.id === "o1")!.items[0];
  s = run(s, { type: "item/start", orderId: "o1", itemId: it.id }, chef);
  ok(Math.abs(stockOf(s, ingId) - (st0 - per * 2)) < 0.01, "stok terpotong sesuai takaran saat mulai masak");
  eq(availabilityAll(s)[m.id].portions, av0 - 2, "porsi tidak terhitung dua kali setelah dimasak");
  s = run(s, { type: "item/ready", orderId: "o1", itemId: it.id }, chef);
  s = run(s, { type: "item/serve", orderId: "o1", itemId: it.id }, waiter);
  const tot = billTotals(s, s.bills.find((b) => b.id === "b1")!);
  eq(tot.subtotal, m.price * 2, "subtotal = harga × jumlah");
  eq(tot.total, tot.subtotal + tot.service + tot.tax, "total = subtotal + layanan + pajak");
  rejects(s, { type: "bill/pay", billId: "b1", method: "cash", discount: 0, received: tot.total - 1 }, cashier, "uang tunai kurang");
  rejects(s, { type: "bill/pay", billId: "b1", method: "cash", discount: Math.ceil(tot.subtotal * 0.5), received: 1e6 }, cashier, "kasir diskon di atas 20%");
  rejects(s, { type: "bill/pay", billId: "b1", method: "cash", discount: NaN, received: 1e6 }, cashier, "diskon bukan angka");
  rejects(s, { type: "bill/leave", billId: "b1" }, waiter, "tamu pulang sebelum bayar");
  s = run(s, { type: "bill/pay", billId: "b1", method: "cash", discount: 0, received: tot.total + 5000 }, cashier);
  const b = s.bills.find((x) => x.id === "b1")!;
  eq(b.status, "paid", "tagihan lunas");
  eq(b.payment!.change, 5000, "kembalian benar");
  eq(salesNet(s, 0, 9e15) - cash0, tot.total, "buku kas bertambah sebesar total");
  eq(ts(s, t), "paid", "meja: sudah bayar, tamu masih duduk");
  rejects(s, { type: "bill/pay", billId: "b1", method: "cash", discount: 0, received: 1e6 }, cashier, "bayar dua kali");
  s = run(s, { type: "bill/leave", billId: "b1" }, waiter);
  eq(ts(s, t), "dirty", "meja perlu dibersihkan setelah tamu pulang");
  s = run(s, { type: "table/clean", tableId: t.id }, waiter);
  eq(ts(s, t), "free", "meja kosong lagi");
}

/* 2. Tamu dari HP: bayar di muka + voucher + promo, item dibatalkan, pengembalian */
section("Tamu HP: bayar di muka, voucher, pembatalan item, pengembalian");
{
  // pelanggan baru: dapat poin dari pemilik, tukar jadi voucher, lalu dipakai bayar dari HP
  const c = cust("c-uji2", "Uji Dua");
  s = run(s, { type: "bill/open", billId: "b2pre", service: "takeaway", tableId: null, guestName: "Uji", guests: 1 }, c); // jadi member
  s = run(s, { type: "bill/void", billId: "b2pre", reason: "Uji" }, owner);
  const rw = s.loyalty!.rewards.filter((r) => r.active).sort((a, b) => a.cost - b.cost)[0];
  s = run(s, { type: "loyalty/adjust", customerId: "c-uji2", delta: rw.cost, note: "Hadiah uji" }, owner);
  s = run(s, { type: "loyalty/redeem", voucherId: "v-uji2", rewardId: rw.id }, c);
  const L = s.loyalty!;
  const v = L.vouchers.find((x) => x.id === "v-uji2")!;
  eq(v.status, "ready", "voucher hasil tukar poin siap");
  const mem0 = L.members.find((x) => x.customerId === "c-uji2")!;
  const t = freeTable(s);
  const menu = sellable(s, 6);
  // susun pesanan ≥ syarat voucher
  const a = menu[0], bM = menu[1];
  const qa = Math.max(1, Math.ceil(v.minSpend / a.price));
  s = run(s, { type: "bill/open", billId: "b2", service: "dinein", tableId: t.id, guestName: "Uji", guests: 2 }, c);
  rejects(s, { type: "bill/open", billId: "b2b", service: "dinein", tableId: freeTable(s).id, guestName: "Uji", guests: 2 }, c, "satu akun menempati dua meja");
  rejects(s, { type: "order/place", orderId: "o2x", billId: "b2", lines: [{ menuId: a.id, qty: 1, note: "" }], note: "" }, cust("c-orang-lain"), "tamu lain memesan di tagihan orang");
  rejects(s, { type: "order/place", orderId: "o2x", billId: "b2", lines: [{ menuId: a.id, qty: 1, note: "" }], note: "" }, { guest: true, billId: "b2" } as any, "id tagihan palsu dari perangkat");
  rejects(s, { type: "order/place", orderId: "o2x", billId: "b2", lines: [{ menuId: a.id, qty: 1.5, note: "" }], note: "" }, c, "jumlah pecahan");
  const cash0 = salesNet(s, 0, 9e15);
  s = run(s, { type: "order/place", orderId: "o2", billId: "b2", lines: [{ menuId: a.id, qty: qa, note: "" }, { menuId: bM.id, qty: 1, note: "" }], note: "", prepay: "qris", voucherId: v.id }, c);
  const b = s.bills.find((x) => x.id === "b2")!;
  const paid = b.prepayments![0].amount;
  eq(s.loyalty!.vouchers.find((x) => x.id === v.id)!.status, "held", "voucher ditahan tagihan");
  eq(salesNet(s, 0, 9e15) - cash0, paid, "uang dari HP langsung masuk kas");
  eq(s.orders.find((o) => o.id === "o2")!.status, "confirmed", "pesanan berbayar langsung ke dapur");
  // tamu membatalkan item B (masih antre)
  const itB = s.orders.find((o) => o.id === "o2")!.items[1];
  s = run(s, { type: "item/void", orderId: "o2", itemId: itB.id, reason: "" }, c);
  // masak & antar sisanya
  const itA = s.orders.find((o) => o.id === "o2")!.items[0];
  rejects(s, { type: "item/void", orderId: "o2", itemId: itA.id, reason: "" }, cust("c-orang-lain"), "tamu lain membatalkan item orang");
  for (const ty of ["item/start", "item/ready"] as const) s = run(s, { type: ty, orderId: "o2", itemId: itA.id }, chef);
  s = run(s, { type: "item/serve", orderId: "o2", itemId: itA.id }, waiter);
  const t2 = billTotals(s, s.bills.find((x) => x.id === "b2")!);
  const subNow = a.price * qa;
  eq(t2.subtotal, subNow, "item batal tidak ditagih");
  const cashMid = salesNet(s, 0, 9e15);
  s = run(s, { type: "bill/leave", billId: "b2" }, c);
  const b2 = s.bills.find((x) => x.id === "b2")!;
  eq(b2.status, "paid", "tamu menutup sendiri kunjungan yang sudah lunas");
  const expRefund = paid - t2.total;
  if (subNow >= v.minSpend) {
    ok(expRefund > 0, "ada kelebihan bayar karena item dibatalkan");
    eq(cashMid - salesNet(s, 0, 9e15), expRefund, "pengembalian tercatat di kas");
    eq(s.loyalty!.vouchers.find((x) => x.id === v.id)!.status, "used", "voucher terpakai saat lunas");
  }
  const mem1 = s.loyalty!.members.find((x) => x.customerId === "c-uji2")!;
  eq(mem1.visits, mem0.visits + 1, "kunjungan member +1");
  ok(mem1.points >= mem0.points, "poin bertambah dari belanja bersih");
  eq(mem1.spend - mem0.spend, t2.subtotal - t2.perk, "total belanja member = subtotal − potongan");
  eq(ts(s, t), "dirty", "meja kotor setelah tamu pulang");
  // privasi: tamu lain tidak melihat kabar & pembayaran tagihan ini
  const other = guestState(s, "c-orang-lain");
  ok(!other.notices.some((x) => x.billId === "b2"), "kabar tagihan tidak bocor ke tamu lain");
  ok(!other.bills.find((x) => x.id === "b2")!.prepayments, "pembayaran tamu lain disembunyikan");
  ok(guestState(s, "c-uji2").notices.some((x) => x.billId === "b2"), "pemilik tagihan tetap melihat kabarnya");
}

/* 3. Semua item dibatalkan setelah bayar di muka: uang kembali penuh, voucher kembali, bukan kunjungan */
section("Batal total setelah bayar di muka");
{
  const id = "c-uji3", c = cust(id, "Uji Tiga");
  const t = freeTable(s);
  const m = sellable(s)[0];
  s = run(s, { type: "bill/open", billId: "b3", service: "dinein", tableId: t.id, guestName: "Uji", guests: 1 }, c);
  eq(!!s.loyalty!.members.find((x) => x.customerId === id), true, "akun pelanggan otomatis jadi member");
  s = run(s, { type: "order/place", orderId: "o3", billId: "b3", lines: [{ menuId: m.id, qty: 1, note: "" }], note: "", prepay: "debit" }, c);
  const cash0 = salesNet(s, 0, 9e15);
  const it = s.orders.find((o) => o.id === "o3")!.items[0];
  s = run(s, { type: "item/void", orderId: "o3", itemId: it.id, reason: "" }, c);
  s = run(s, { type: "bill/leave", billId: "b3" }, c);
  const b = s.bills.find((x) => x.id === "b3")!;
  eq(b.status, "paid", "kunjungan tertutup");
  eq(salesNet(s, 0, 9e15), cash0 - b.prepayments![0].amount, "uang dikembalikan penuh");
  eq(s.loyalty!.members.find((x) => x.customerId === id)!.visits, 0, "batal total tidak dihitung kunjungan");
}

/* 4. Pembatalan tagihan oleh staf */
section("Pembatalan tagihan");
{
  const t = freeTable(s);
  const m = sellable(s)[0];
  s = run(s, { type: "bill/open", billId: "b4", service: "dinein", tableId: t.id, guestName: "", guests: 2 }, waiter);
  s = run(s, { type: "order/place", orderId: "o4", billId: "b4", lines: [{ menuId: m.id, qty: 1, note: "" }], note: "" }, waiter);
  const it = s.orders.find((o) => o.id === "o4")!.items[0];
  s = run(s, { type: "item/start", orderId: "o4", itemId: it.id }, chef);
  rejects(s, { type: "bill/void", billId: "b4", reason: "uji" }, waiter, "pelayan membatalkan tagihan yang sudah dimasak");
  rejects(s, { type: "bill/void", billId: "b4", reason: " " }, owner, "batal tanpa alasan");
  s = run(s, { type: "bill/void", billId: "b4", reason: "Tamu pergi" }, owner);
  const it2 = s.orders.find((o) => o.id === "o4")!.items[0];
  eq(it2.status, "void", "item ikut batal");
  eq(it2.wasted, true, "masakan yang sudah dimasak tercatat terbuang");
  eq(ts(s, t), "dirty", "meja dirapikan setelah batal");
}

/* 5. Pesanan tamu perlu dicek + tolak */
section("Pesanan tamu menunggu dicek");
{
  s = run(s, { type: "settings/save", settings: { ...s.settings, guestOrderNeedsConfirm: true } }, owner);
  const id = "c-uji5", c = cust(id);
  const t = freeTable(s);
  const m = sellable(s)[0];
  const av0 = availabilityAll(s)[m.id].portions;
  s = run(s, { type: "bill/open", billId: "b5", service: "dinein", tableId: t.id, guestName: "", guests: 1 }, c);
  s = run(s, { type: "order/place", orderId: "o5", billId: "b5", lines: [{ menuId: m.id, qty: 1, note: "" }], note: "" }, c);
  eq(s.orders.find((o) => o.id === "o5")!.status, "pending", "pesanan tamu menunggu dicek");
  eq(availabilityAll(s)[m.id].portions, av0 - 1, "pesanan menunggu tetap mencadangkan porsi");
  rejects(s, { type: "item/start", orderId: "o5", itemId: "o5-0" }, chef, "dapur memasak pesanan yang belum dicek");
  s = run(s, { type: "order/reject", orderId: "o5", reason: "Salah meja" }, waiter);
  eq(availabilityAll(s)[m.id].portions, av0, "porsi kembali setelah pesanan ditolak");
  s = run(s, { type: "bill/void", billId: "b5", reason: "Uji" }, waiter);
  s = run(s, { type: "settings/save", settings: { ...s.settings, guestOrderNeedsConfirm: false } }, owner);
}

/* 6. Stok habis → menu habis → belanja → menu kembali */
section("Stok, menu habis, belanja");
{
  const m = sellable(s)[0];
  const r = m.recipe[0];
  const g = s.ingredients.find((i) => i.id === r.ingredientId)!;
  s = run(s, { type: "stock/adjust", ingredientId: g.id, mode: "count", qty: 0, note: "uji habis" }, owner);
  eq(availabilityAll(s)[m.id].portions, 0, "menu habis saat bahan 0");
  ok(s.notices.some((x) => x.kind === "menu-soldout" && x.title.startsWith(m.name)), "kabar menu habis terkirim");
  const t = freeTable(s);
  s = run(s, { type: "bill/open", billId: "b6", service: "dinein", tableId: t.id, guestName: "", guests: 1 }, waiter);
  rejects(s, { type: "order/place", orderId: "o6", billId: "b6", lines: [{ menuId: m.id, qty: 1, note: "" }], note: "" }, waiter, "memesan menu habis");
  rejects(s, { type: "stock/adjust", ingredientId: g.id, mode: "count", qty: NaN, note: "x" }, owner, "hitung ulang bukan angka");
  rejects(s, { type: "stock/adjust", ingredientId: g.id, mode: "waste", qty: 5, note: "x" }, owner, "buang melebihi stok");
  const kas0 = s.finance.filter((f) => f.type === "out").reduce((a, f) => a + f.amount, 0);
  s = run(s, { type: "purchase/record", purchaseId: "p1", supplier: "Pasar", lines: [{ ingredientId: g.id, packs: 2, packSize: g.pack.size, packPrice: g.pack.price }] as any, method: "cash", via: "manual" }, owner);
  ok(Math.abs(stockOf(s, g.id) - 2 * g.pack.size) < 0.01, "stok bertambah sesuai belanja");
  eq(s.finance.filter((f) => f.type === "out").reduce((a, f) => a + f.amount, 0) - kas0, 2 * g.pack.price, "belanja tercatat uang keluar");
  ok(availabilityAll(s)[m.id].portions > 0, "menu bisa dipesan lagi");
  rejects(s, { type: "purchase/record", purchaseId: "p2", supplier: "Pasar", lines: [{ ingredientId: g.id, packs: 0.5, packSize: 1, packPrice: 1 }] as any, method: "cash", via: "manual" }, owner, "jumlah kemasan pecahan");
  rejects(s, { type: "ing/delete", ingredientId: g.id }, owner, "hapus bahan yang dipakai resep");
  s = run(s, { type: "bill/void", billId: "b6", reason: "Uji" }, waiter);
}

/* 7. Booking: buat, bentrok, datang, hangus otomatis */
section("Booking meja");
{
  const id = "c-uji7", c = cust(id, "Uji Booking");
  const t = freeTable(s);
  const when = clock + 3 * 3600e3; // 15.00 WIB
  const m = sellable(s)[0];
  const cash0 = salesNet(s, 0, 9e15);
  s = run(s, { type: "booking/create", bookingId: "k1", tableId: t.id, when, party: 2, note: "", lines: [{ menuId: m.id, qty: 1, note: "" }], pay: "qris" }, c);
  const bk = s.bookings!.find((x) => x.id === "k1")!;
  ok(!!bk.paid, "pesanan booking dibayar di muka");
  eq(salesNet(s, 0, 9e15) - cash0, bk.paid!.amount, "uang booking masuk kas");
  rejects(s, { type: "booking/create", bookingId: "k2", tableId: t.id, when: when + 3600e3, party: 2, note: "", lines: [], pay: "cash" }, cust("c-lain7"), "booking bentrok di meja sama");
  rejects(s, { type: "booking/create", bookingId: "k3", tableId: freeTable(s).id, when, party: 2, note: "", lines: [], pay: "cash" }, c, "satu akun booking dua meja di jam sama");
  rejects(s, { type: "table/remove", tableId: t.id }, owner, "hapus meja yang dibooking");
  rejects(s, { type: "booking/arrive", bookingId: "k1", billId: "bk1", orderId: "ok1" }, c, "check-in terlalu awal");
  clock = when - 10 * 60000;
  rejects(s, { type: "bill/open", billId: "bx", service: "dinein", tableId: t.id, guestName: "", guests: 2 }, waiter, "tamu lain duduk di meja dibooking");
  s = run(s, { type: "booking/arrive", bookingId: "k1", billId: "bk1", orderId: "ok1" }, c);
  const b = s.bills.find((x) => x.id === "bk1")!;
  eq(b.customerId, id, "tagihan booking milik pemesan");
  eq(s.orders.filter((o) => o.billId === "bk1").length, 1, "pesanan booking masuk dapur");
  eq(billTotals(s, b).due, 0, "pesanan booking sudah lunas");
  s = run(s, { type: "bill/void", billId: "bk1", reason: "Uji" }, owner);
  eq(salesNet(s, 0, 9e15), cash0, "batal setelah datang: uang booking dikembalikan");
  // booking kedua hangus otomatis
  const t2 = freeTable(s);
  const w2 = clock + 2 * 3600e3;
  s = run(s, { type: "booking/create", bookingId: "k4", tableId: t2.id, when: w2, party: 2, note: "", lines: [{ menuId: m.id, qty: 1, note: "" }], pay: "debit" }, c);
  const c4 = salesNet(s, 0, 9e15);
  clock = w2 + 31 * 60000;
  rejects(s, { type: "booking/arrive", bookingId: "k4", billId: "bk4", orderId: "ok4" }, c, "check-in setelah booking hangus");
  s = run(s, { type: "tick" } as any, owner);
  eq(s.bookings!.find((x) => x.id === "k4")!.status, "noshow", "booking hangus otomatis");
  ok(salesNet(s, 0, 9e15) < c4, "uang booking hangus dikembalikan");
  eq(ts(s, t2), "free", "meja booking hangus bebas lagi");
}

/* 8. Loyalitas: tukar poin, poin kurang, hak akses */
section("Loyalitas");
{
  const L = s.loyalty!;
  const rich = L.members.slice().sort((a, b) => b.points - a.points)[0];
  const rw = L.rewards.filter((r) => r.active).sort((a, b) => a.cost - b.cost)[0];
  const p0 = rich.points;
  s = run(s, { type: "loyalty/redeem", voucherId: "vx1", rewardId: rw.id }, cust(rich.customerId, rich.name));
  eq(s.loyalty!.members.find((x) => x.customerId === rich.customerId)!.points, p0 - rw.cost, "poin berkurang saat ditukar");
  const poor = s.loyalty!.members.find((m) => m.points < rw.cost);
  if (poor) rejects(s, { type: "loyalty/redeem", voucherId: "vx2", rewardId: rw.id }, cust(poor.customerId), "tukar poin yang tidak cukup");
  rejects(s, { type: "loyalty/adjust", customerId: rich.customerId, delta: 5, note: "x" }, cashier, "kasir mengubah poin");
  rejects(s, { type: "loyalty/adjust", customerId: rich.customerId, delta: 1.5, note: "x" }, owner, "poin pecahan");
  // voucher orang lain tidak bisa dipakai di tagihan sendiri
  const t = freeTable(s);
  const me = cust("c-uji8");
  s = run(s, { type: "bill/open", billId: "b8", service: "dinein", tableId: t.id, guestName: "", guests: 1 }, me);
  rejects(s, { type: "bill/perk", billId: "b8", kind: "voucher", refId: "vx1" }, me, "memakai voucher milik orang lain");
  s = run(s, { type: "bill/void", billId: "b8", reason: "Uji" }, owner);
}

/* 9. Hak akses & data tidak valid */
section("Hak akses & validasi");
{
  rejects(s, { type: "finance/add", entryId: "f1", kind: "out", category: "Gaji", amount: 100000, method: "cash", note: "x" }, cashier, "kasir mencatat keuangan");
  rejects(s, { type: "menu/save", item: { ...s.menu[0], price: NaN } }, owner, "harga menu bukan angka");
  rejects(s, { type: "staff/remove", staffId: owner.staffId }, owner, "pemilik menghapus diri sendiri");
  rejects(s, { type: "floor/add", floorId: "fx", tables: 3, seats: 0 }, owner, "lantai baru dengan 0 kursi");
  rejects(s, { type: "settings/save", settings: { ...s.settings, hours: [{ day: "Senin", open: "22:00", close: "10:00" }] } }, owner, "jam tutup sebelum jam buka");
  const before = s.notices[0]?.readBy.length;
  const s2 = run(s, { type: "notice/read", ids: [s.notices[0].id], reader: "s-orang-lain" }, cashier);
  eq(s2.notices[0].readBy.length, before, "tidak bisa menandai dibaca atas nama orang lain");
  rejects(s, { type: "bill/open", billId: "bz", service: "dinein", tableId: s.tables[0].id, guestName: "", guests: 1 }, chef, "koki membuka tagihan");
}

/* 10. Rumah makan baru tanpa data */
section("Rumah makan baru");
{
  let f = seedFresh("ujiws0002", { name: "Kedai Uji", ownerName: "Pemilik", ownerEmail: "p@uji.id", floors: 1, tables: 4, withSampleMenu: false }, clock);
  ok(f.tables.length === 4 && f.menu.length === 0, "meja & menu awal sesuai pilihan");
  f = run(f, { type: "bill/open", billId: "bf", service: "takeaway", tableId: null, guestName: "Bungkus", guests: 1 }, { staffId: "s-owner", role: "owner" });
  rejects(f, { type: "order/place", orderId: "of", billId: "bf", lines: [{ menuId: "tidak-ada", qty: 1, note: "" }], note: "" }, { staffId: "s-owner", role: "owner" }, "memesan menu yang tidak ada");
  ok(!openBillOfTable(f, f.tables[0].id), "tagihan bungkus tidak menempati meja");
}

console.log(`\n${pass} cek lolos, ${failN} gagal`);
if (failN) process.exit(1);
