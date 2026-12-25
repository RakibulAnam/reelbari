import type React from "react";
import { fromHsl, hsl, lum, parse, type RGB } from "../../restyle";

/**
 * Rubber Hose's paint box: one warm black for every line, and a printer's handful of colours that have yellowed with the
 * reel. Whatever a story asks for becomes the nearest of them, so people, props and places belong to one picture.
 * Skin and fur keep closer to life: a face is known by it, and nobody is ever painted black with white hands.
 */
export const INK = "#211712", CREAM = "#f6e8c9", BONE = "#fbf2dc", SEPIA = "#6d4f38";
const hex = (c: RGB) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
export const blend = (a: string, b: string, k: number): string => { const p = parse(a), q = parse(b); return p && q ? hex(p.map((v, i) => v + (q[i] - v) * k) as RGB) : a; };
/**
 * Three stocks of film: the warm one of the house, a cold one for a night with something in it, and a silver one, almost without
 * colour, for what is sad or true. Whoever works out the frame (show.ts) puts the stock in; every colour comes out of it.
 */
type Stock = "warm" | "cold" | "silver"; let stock: Stock = "warm";
export const film = (s: Stock): void => { stock = s; };
export const stockNow = (): Stock => stock;
const cast = (c: string, k: number): string => { if (stock === "warm") return c; const p = parse(c); if (!p) return c; const y = lum(p) * 255; return stock === "silver" ? hex(p.map((v, i) => v + (y * [1.03, 0.98, 0.88][i] - v) * 0.42 * k) as RGB) : hex(p.map((v, i) => v + ((y * 0.45 + v * 0.55) * [0.82, 0.97, 1.02][i] - v) * k) as RGB); };
const memo = new Map<string, string>();
/** the poster colour nearest to a colour; near-black is the ink itself */
export function poster(c: string | undefined): string {
  const k = c ?? "", key = `${stock}${k}`, had = memo.get(key); if (had) return had;
  const rgb = parse(k); let out = CREAM;
  if (rgb) {
    const [h, s, l] = hsl(rgb), y = lum(rgb);
    if (y < 0.15 || (y < 0.24 && s < 0.35)) out = INK;
    else if (s < 0.15) out = y > 0.86 ? BONE : y > 0.64 ? "#d9cbb0" : y > 0.42 ? "#a89a86" : "#6f6358";
    else if (l > 0.86) out = blend(BONE, k, 0.25);
    else if (h >= 14 && h < 46 && s < 0.6 && l < 0.62) out = l < 0.3 ? "#5f3d29" : l < 0.45 ? "#94623c" : "#c4935c";
    else {
      const f = h < 14 || h >= 340 ? "#c4432f" : h < 36 ? "#d9782f" : h < 62 ? "#e3ad3b" : h < 95 ? "#a5a848" : h < 160 ? "#6b9566" : h < 195 ? "#4f8f88" : h < 250 ? "#56809c" : h < 292 ? "#80627f" : "#c96f77";
      out = l > 0.72 ? blend(f, BONE, 0.42) : l < 0.32 ? blend(f, INK, 0.36) : f;
    }
  }
  out = cast(out, 1); memo.set(key, out); return out;
}
/** skin, fur and feathers: their own colour, warmed and a little lighter, never as dark as the line round them */
export function living(c: string): string {
  const k = `s${stock}${c}`, had = memo.get(k); if (had) return had;
  const rgb = parse(c); let out = "#e2b184";
  if (rgb) { const [h, s, l] = hsl(rgb); out = s < 0.13 ? blend(c, "#d8c3a0", 0.28) : fromHsl(h, Math.min(0.72, s * 0.95), Math.max(0.33, Math.min(0.88, l + 0.05))); if (s < 0.13 && lum(rgb) < 0.3) out = blend(c, "#a08a72", 0.38); }
  out = cast(out, stock === "cold" ? 0.3 : 0.7); memo.set(k, out); return out;
}
export const dark = (c: string) => { const p = parse(c); return !!p && lum(p) < 0.24; };
export const line = (w: number, stroke = INK) => ({ fill: "none", stroke, strokeWidth: Math.round(w * 10) / 10, strokeLinecap: "round", strokeLinejoin: "round" }) as const satisfies React.SVGProps<SVGPathElement>;
