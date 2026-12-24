import type { Body, Part, Recipe } from "../../recipe";

/** What the words say about somebody and a picture of 360 dots can show: eyes that glow, a hood that lies on the shoulders. */
/** eyes the words call glowing */
export const glows = (r: Recipe): boolean => /glowing\s+(?:\w+\s+)?eyes|eyes\s+(?:that\s+)?(?:glow|shine|burn)|চোখ\s*(?:দুটো\s*)?(?:জ্বল|জ্বলজ্বল)/i.test(r.says ?? "");

/** the hood of a hoodie, lying on the shoulders behind the neck, and its two strings */
export function hood(b: Body): Part[] {
  const g = b.recipe.garments.findIndex((q) => q.slot === "top" && /hood/i.test(q.what)); if (g < 0 || b.form !== "upright" || b.head.onBody) return [];
  const like = b.parts.find((p) => p.what === "garment" && p.group === "torso" && p.of?.list === "garments" && p.of.i === g); if (!like) return []; const h = b.head.h, rx = b.head.rx, s = `s${b.spine.n - 1}`, top = b.girth(0.97), y = b.spine.seg;
  const part = (id: string, shape: Part["shape"], color: string): Part => ({ ...like, id: `hood.${id}`, pattern: undefined, color, color2: undefined, layer: 2, what: "worn", shape }) as Part, dark = `#${[1, 3, 5].map((i) => Math.round(parseInt(like.color.slice(i, i + 2), 16) * 0.74).toString(16).padStart(2, "0")).join("")}`;
  return [
    part("roll", { kind: "solid", solid: "ring", bone: s, at: [0, y * 0.98, -0.16 * h], size: [rx * 1.0, h * 0.24, rx * 1.0], rot: [14, 0, 0] }, like.color), part("sack", { kind: "solid", solid: "ball", bone: s, at: [0, y * 0.86, -(top.rz + rx * 0.42)], size: [rx * 0.98, h * 0.7, rx * 0.56], rot: [0, 0, 0] }, dark),
    ...[-1, 1].map((q) => part(`string${q}`, { kind: "solid", solid: "ball", bone: s, at: [q * rx * 0.26, y * 0.5, b.girth(0.8).rz + b.girth(0.8).cz + 0.05 * h], size: [0.035 * h, 0.3 * h, 0.03 * h], rot: [0, 0, 0] }, "#f4ead6")),
  ];
}
