import { create } from "zustand";

/**
 * Intro sambutan saat ruang kerja berhasil dibuka: tampil setiap kali ruang kerja dibuka.
 * `key` berubah tiap kali intro dimulai → kamera 3D (Rig) memakai ini untuk terbang masuk.
 */
export const useIntro = create<{ on: boolean; key: number; flown: number; start: () => void; end: () => void }>((set) => ({
  on: false,
  key: 0,
  /** key intro yang terbang kameranya sudah dimulai oleh ruang 3D (layar sambutan menunggu ini) */
  flown: 0,
  start: () => set((s) => ({ on: true, key: s.key + 1 })),
  end: () => set({ on: false }),
}));

/**
 * Sudah tampil untuk (rumah makan, akun) mana saja selama ruang kerja ini terbuka.
 * Disimpan di memori, bukan sessionStorage: intro selalu muncul tiap kali aplikasi dibuka
 * (muat ulang, atau masuk lagi dari beranda), tetapi tidak berulang saat pindah menu di dalam aplikasi.
 */
const seen = new Set<string>();
const seenKey = (ws: string, user: string) => `${ws}:${user}`;
export function introSeen(ws: string, user: string) {
  return seen.has(seenKey(ws, user));
}
export function markIntro(ws: string, user: string) {
  seen.add(seenKey(ws, user));
}
/** Dipanggil saat ruang kerja ditutup (keluar ke beranda), agar intro tampil lagi ketika dibuka kembali. */
export function resetIntro() {
  seen.clear();
}
