import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { i18nCanvas, useLangKey } from "../ui/lang";

/** Tekstur dari kanvas 2D, digambar ulang saat font siap. */
/** `mirror`: benda berada di kelompok bercermin (denah Ordelia), jadi teksturnya dibalik lagi agar tulisan terbaca. */
export function useCanvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, deps: unknown[], mirror = false) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (mirror) { t.repeat.x = -1; t.offset.x = 1; }
    return t;
  }, [w, h, mirror]);
  const lang = useLangKey();
  useEffect(() => {
    const g = (tex.image as HTMLCanvasElement).getContext("2d")!;
    i18nCanvas(g);
    const paint = () => { g.clearRect(0, 0, w, h); draw(g); tex.needsUpdate = true; };
    paint();
    let live = true;
    document.fonts?.ready.then(() => live && paint());
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex, lang, ...deps]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}
export const SERIF = '"DM Serif Display", Georgia, serif';
export const SANS = '"Nunito Variable", "Nunito", system-ui, sans-serif';

export { hasWebGL, isMobile } from "./env";
