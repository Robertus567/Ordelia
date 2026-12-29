import { create } from "zustand";

/**
 * Intro sambutan saat ruang kerja berhasil dibuka: tampil sekali per sesi peramban untuk tiap akun & rumah makan.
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

const seenKey = (ws: string, user: string) => `od:intro:${ws}:${user}`;
export function introSeen(ws: string, user: string) {
  try { return sessionStorage.getItem(seenKey(ws, user)) === "1"; } catch { return true; }
}
export function markIntro(ws: string, user: string) {
  try { sessionStorage.setItem(seenKey(ws, user), "1"); } catch {}
}
