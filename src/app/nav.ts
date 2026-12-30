import { Map, Sunrise, ReceiptText, CookingPot, ConciergeBell, HandCoins, BookOpen, Boxes, PiggyBank, HeartHandshake, UsersRound, PanelsTopLeft, SlidersHorizontal, BellRing, type LucideIcon } from "lucide-react";
import type { Area } from "../domain/roles";
import type { Role } from "../domain/types";

export type NavGroup = "ruang" | "layan" | "usaha" | "tamu" | "lain";
export interface NavItem { area: Area; to: string; label: string; short?: string; icon: LucideIcon; group: NavGroup; hint: string }

/** Warna tiap bagian: [latar lembut, warna ikon, warna padat saat aktif].
 *  Semua diambil dari benda di kedai (daun, teh, kayu, karamel, bata, tinta), diredam agar tenang
 *  dan tetap bisa dibedakan satu sama lain. */
/** Warna tiap bagian: [latar pastel, warna ikon (lebih pekat, kontras AA), warna cerah untuk gradasi aktif].
 *  Palet "Kebun Matcha": setiap bagian punya warnanya sendiri supaya mudah dikenali sekilas. */
export const TONE: Record<Area, [string, string, string]> = {
  ruang: ["#dcf5e3", "#137a4b", "#1fa463"],
  ringkasan: ["#fbf2e0", "#aa7a18", "#e0a020"],
  pesanan: ["#e6edf9", "#3861a3", "#4a7fd6"],
  dapur: ["#fcebe8", "#b25446", "#ea6f5c"],
  meja: ["#e3f4f7", "#298695", "#36b0c4"],
  kasir: ["#fdefe4", "#b6692e", "#ef8a3c"],
  menu: ["#e2f2ef", "#247d6d", "#2fa58f"],
  persediaan: ["#efebf8", "#69549e", "#8a6fd0"],
  keuangan: ["#fbeaf2", "#aa5279", "#e06c9f"],
  loyalitas: ["#fbe7eb", "#ad4154", "#e4566e"],
  tim: ["#f2e8f7", "#7c4595", "#a35bc4"],
  website: ["#e8ebfa", "#4454a4", "#5a6fd8"],
  pengaturan: ["#dcf3f6", "#0b6f86", "#19a7b8"],
  notifikasi: ["#fcebe8", "#b25446", "#ea6f5c"],
};

/** Halaman awal tampilan 2D untuk tiap peran */
export const HOME_2D: Record<Role, string> = { owner: "/app/ringkasan", deputy: "/app/ringkasan", cashier: "/app/kasir", chef: "/app/dapur", waiter: "/app/meja" };

export const NAV: NavItem[] = [
  { area: "ruang", to: "/app", label: "Denah kedai", short: "Denah", icon: Map, group: "ruang", hint: "Kedai dalam 3D atau denah datar. Ketuk sebuah sudut untuk membuka pekerjaannya." },
  { area: "ringkasan", to: "/app/ringkasan", label: "Hari ini", icon: Sunrise, group: "ruang", hint: "Omzet, bahan yang menipis, dan keadaan meja dalam sekali lihat." },
  { area: "pesanan", to: "/app/pesanan", label: "Daftar pesanan", short: "Pesanan", icon: ReceiptText, group: "layan", hint: "Setiap pesanan dari diterima sampai lunas, lengkap dengan jejaknya." },
  { area: "dapur", to: "/app/dapur", label: "Dapur", icon: CookingPot, group: "layan", hint: "Antrean masak per hidangan: mulai, selesai, siap diantar." },
  { area: "meja", to: "/app/meja", label: "Meja & sajian", short: "Meja", icon: ConciergeBell, group: "layan", hint: "Siapa duduk di mana, hidangan yang menunggu diantar, meja yang perlu dirapikan." },
  { area: "kasir", to: "/app/kasir", label: "Kasir", icon: HandCoins, group: "layan", hint: "Tagihan, pembayaran, pesanan bawa pulang, dan voucher member." },
  { area: "menu", to: "/app/menu", label: "Menu & takaran", short: "Menu", icon: BookOpen, group: "usaha", hint: "Hidangan, harga, dan takaran bahan setiap porsi." },
  { area: "persediaan", to: "/app/persediaan", label: "Stok & belanja", short: "Stok", icon: Boxes, group: "usaha", hint: "Isi gudang, belanja ke pasar swalayan, dan catatan keluar-masuk bahan." },
  { area: "keuangan", to: "/app/keuangan", label: "Buku kas", short: "Kas", icon: PiggyBank, group: "usaha", hint: "Uang masuk, uang keluar, dan laba kotor per periode." },
  { area: "loyalitas", to: "/app/loyalitas", label: "Pelanggan setia", short: "Setia", icon: HeartHandshake, group: "tamu", hint: "Member, poin, tingkatan, hadiah tukar poin, dan promo berjadwal." },
  { area: "website", to: "/app/website", label: "Website kedai", short: "Website", icon: PanelsTopLeft, group: "tamu", hint: "Susun halaman kedai untuk tamu tanpa menulis kode." },
  { area: "tim", to: "/app/tim", label: "Tim kedai", short: "Tim", icon: UsersRound, group: "lain", hint: "Anggota tim, peran, dan bagian yang boleh mereka buka." },
  { area: "pengaturan", to: "/app/pengaturan", label: "Pengaturan", icon: SlidersHorizontal, group: "lain", hint: "Profil usaha, lantai & meja, pajak, dan perangkat." },
  { area: "notifikasi", to: "/app/notifikasi", label: "Kabar", icon: BellRing, group: "lain", hint: "Semua kabar penting untuk peranmu." },
];

export const GROUP_LABEL: Record<NavGroup, string> = { ruang: "", layan: "Melayani", usaha: "Mengelola", tamu: "Tamu", lain: "Kedai" };
export const GROUP_ORDER: NavGroup[] = ["ruang", "layan", "usaha", "tamu", "lain"];

/** Tab bawah di HP: 4 jalan pintas paling sering dipakai per peran + "Lainnya" */
export const MOBILE_TABS: Record<Role, Area[]> = {
  owner: ["ruang", "ringkasan", "pesanan", "loyalitas"],
  deputy: ["ruang", "pesanan", "kasir", "persediaan"],
  cashier: ["ruang", "kasir", "pesanan", "loyalitas"],
  chef: ["ruang", "dapur", "persediaan", "menu"],
  waiter: ["ruang", "meja", "pesanan", "menu"],
};
