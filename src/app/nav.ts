import { Map, Sunrise, ReceiptText, CookingPot, ConciergeBell, HandCoins, BookOpen, Boxes, PiggyBank, HeartHandshake, UsersRound, PanelsTopLeft, SlidersHorizontal, BellRing, type LucideIcon } from "lucide-react";
import type { Area } from "../domain/roles";
import type { Role } from "../domain/types";

export type NavGroup = "ruang" | "layan" | "usaha" | "tamu" | "lain";
export interface NavItem { area: Area; to: string; label: string; short?: string; icon: LucideIcon; group: NavGroup; hint: string }

/** Warna tiap bagian: [latar lembut, warna ikon, warna padat saat aktif].
 *  Semua diambil dari benda di kedai (daun, teh, kayu, karamel, bata, tinta), diredam agar tenang
 *  dan tetap bisa dibedakan satu sama lain. */
export const TONE: Record<Area, [string, string, string]> = {
  ruang: ["#e5ece3", "#3f5d4a", "#3f5d4a"],
  ringkasan: ["#f6e9da", "#9a5f30", "#a2683a"],
  pesanan: ["#e2ecef", "#35596b", "#3d6478"],
  dapur: ["#f7e3da", "#a4492e", "#b5553a"],
  meja: ["#e6eee0", "#4d6a35", "#5b7a40"],
  kasir: ["#efe6d8", "#5a4030", "#5a4030"],
  menu: ["#f8ecd3", "#8d5f12", "#a06d1a"],
  persediaan: ["#e1ecea", "#2f6660", "#36736c"],
  keuangan: ["#e6e8f0", "#3e4a77", "#46538a"],
  loyalitas: ["#f5e4e0", "#9a4a45", "#a8534d"],
  tim: ["#ece6ef", "#5e4a70", "#6a5580"],
  website: ["#e3ebf1", "#365d7f", "#3e6a90"],
  pengaturan: ["#ebe7e1", "#5b5148", "#6a5f54"],
  notifikasi: ["#f7e3da", "#a4492e", "#b5553a"],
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
