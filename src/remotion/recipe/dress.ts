import type { Garment, Recipe } from "./schema";

/**
 * NOBODY LOOKS UNDRESSED. Whatever a recipe says about clothes is put on here before the body is built, so every style
 * and every saved reel gets it: cloth that could pass for skin takes a colour that cannot, a sari is always a blouse, a
 * wrapped skirt and an end over the shoulder, and a lungi, a dhoti or a sari comes down over the shins it covers.
 * New garments go to the end of the list: `Part.of.i` still points at the garment it always did.
 */
const lab = (c: string): [number, number, number] => { const v = parseInt(c.slice(1), 16), [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((q) => { const x = q / 255; return x > 0.04045 ? ((x + 0.055) / 1.055) ** 2.4 : x / 12.92; }), f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), X = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), Y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), Z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
/** how different two colours look, about 0 (the same) to 100 (black and white) */
export function colourGap(a: string, b: string): number { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
const mixHex = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;
/** the tones people's skin has, light to dark: somewhere between beige and brown, never strong. A style's own few paints turn all of them into its skin colour */
const fleshy = (c: string): boolean => { const [L, a, b] = lab(c), C = Math.hypot(a, b), h = (Math.atan2(b, a) * 180) / Math.PI; return L > 24 && L < 95 && C > 11 && C < 46 && h > 32 && h < (L > 78 ? 96 : 80); };
/** a colour for cloth on this skin: as it is when nobody can take it for skin, else the nearest that is plainly cloth */
export function clothOn(skin: string, c: string): string {
  const gap = colourGap(c, skin); if (gap >= 24 && !(fleshy(c) && gap < 62)) return c;
  const [L] = lab(c), pale = L > 76, ways = pale ? ["#fbfaf5", "#dfeaf4"] : ["#a3293b", "#2c6a78", "#3d5a2f", "#2b3558"];
  // cream becomes white cotton; a brown or a terracotta goes to a red, and to a blue or a green on a skin that is red itself
  for (const k of pale ? [0.8, 1] : [0.7, 0.85, 1]) for (const w of ways) { const q = mixHex(c, w, k); if (colourGap(q, skin) >= 26 && !fleshy(q)) return q; }
  /* (white cloth on a very fair skin stays white: never a blue suit where the story says a white one) */ return pale || lab(skin)[0] <= 60 ? "#fbfaf5" : "#2c5a78";
}
/** in clay the cut, the collar and the shadow tell cloth from skin: a brown stays the brown the story said, only darker or lighter than the skin */
const clayOn = (skin: string, c: string): string => { if (colourGap(c, skin) >= 17) return c; const [a] = lab(c), [b] = lab(skin); return mixHex(c, a <= b ? "#1f1410" : "#fbf4e4", 0.38); };
export const SARI = /\bsar(?:i|ee|ie)s?\b|শাড়ি|শাড়ি/i;
const END = /\bend\b|pallu|anchal|aanchal|achol|আঁচল/i, WRAPS = /lungi|dhoti|dhuti|sarong|লুঙ্গি|ধুতি/i, UP = /short|half|folded|hitched|tucked|knee|loin|mini/i;
export const isSari = (g: Garment | undefined): boolean => !!g && ["full", "bottom", "top", "outer"].includes(g.slot) && SARI.test(g.what) && !END.test(g.what) && !/blouse/i.test(g.what);
export const isSariEnd = (g: Garment | undefined): boolean => !!g && g.slot === "drape" && END.test(g.what);

const known = new WeakMap<Recipe, Recipe>();
export function dressed(r: Recipe): Recipe {
  const had = known.get(r); if (had) return had; let out = r; if (r.garments.length && (r.plan === "biped" || r.plan === "mix")) out = { ...r, garments: wardrobe(r) }; known.set(r, out); return out;
}
function wardrobe(r: Recipe): Garment[] {
  const skin = r.colors.skin, list = r.garments.map((g): Garment => {
    const q = { ...g }; if (["top", "full", "bottom", "outer", "drape"].includes(g.slot)) q.color = r.build?.style === "clay" ? clayOn(skin, g.color) : clothOn(skin, g.color);
    if (WRAPS.test(g.what) && g.slot === "bottom" && !UP.test(g.what)) q.length = Math.max(0.84, g.length); if (isSari(g)) { q.length = Math.max(0.9, g.length); if (g.slot === "top" || g.slot === "outer") q.slot = "full"; q.shape = "wrap"; } return q;
  });
  const sari = list.find(isSari); if (!sari) return list;
  const end = list.find((g) => (g.slot === "neck" || g.slot === "drape" || g.slot === "outer") && END.test(g.what));
  // (only its own words say it is one: a "cape" or a "wrap" would be laid round both shoulders)
  if (end) Object.assign(end, { slot: "drape", what: "sari end", shape: "loose", length: Math.max(0.5, end.length) }); else list.push({ ...sari, slot: "drape", what: "sari end", shape: "loose", pattern: "none", length: 0.7, parts: [] });
  if (!list.some((g) => g.slot === "top" && !isSari(g))) {
    const want = [sari.color2, "#a3293b", "#2c6a78", "#4a2a55", "#fbfaf5"].flatMap((c) => (c ? [clothOn(skin, c)] : [])); const color = want.find((c) => colourGap(c, skin) > 34 && colourGap(c, sari.color) > 25) ?? "#2b3558";
    list.push({ ...sari, slot: "top", what: "blouse", shape: "fitted", color, color2: undefined, pattern: "none", length: 0, flare: 0.1, sleeve: 0.4, parts: [] });
  } else for (const g of list) if (g.slot === "top" && !isSari(g)) { g.sleeve = Math.max(0.3, g.sleeve ?? 0.4); if (!/blouse/i.test(g.what)) g.what = `${g.what} blouse`; g.length = 0; }
  return list;
}
