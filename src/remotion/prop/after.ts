import type { Thing, ThingPart } from "../schema";
import { matchProp, propFor } from "./plan";
import { readState } from "./states";

/**
 * WHAT IS TRUE OF A THING AFTER SOMETHING WAS DONE TO IT: torn, broken, wet, empty, open. A library prop knows how to draw itself
 * so (states.ts); of everything else the parts are taken as they are and changed: two halves apart, a crack and shards, drops, lines
 * of writing. The result is an ordinary thing, so every style and the 3D stage draw it in their own hand. Pure.
 */
export const AFTER = ["open", "closed", "torn", "broken", "cut", "empty", "full", "wet", "dirty", "clean", "written", "folded", "lit", "out", /* only while it lasts */ "pour"] as const;
export type After = (typeof AFTER)[number];
type P = Partial<ThingPart> & { shape: string };
const p = (shape: string, x: number, y: number, w: number, h: number, color: string, more: Omit<P, "shape"> = {}): ThingPart => ({ shape, role: "detail", x, y, w, h, rot: 0, color, opacity: 1, ...more }) as ThingPart;
/** the words a library prop is asked with, for the states it has a drawing of */
const PROP: Partial<Record<After, string>> = { open: "open", closed: "closed", broken: "broken", empty: "empty", full: "full", wet: "wet", dirty: "dirty", folded: "folded", lit: "lit", out: "unlit" };
const SHEET = /letter|note|paper|page|envelope|ticket|photo|certificate|newspaper|poster|card|picture|map|cloth|shirt|scarf|bread|loaf|sandwich|ruti|roti|leaf|চিঠি|কাগজ/i, FLAT = /letter|note|paper|page|envelope|certificate|newspaper|চিঠি|কাগজ/i;
const bounds = (l: readonly ThingPart[]) => l.filter((q) => (q.opacity ?? 1) > 0.3 && q.role !== "glow").reduce((b, q) => ({ x0: Math.min(b.x0, q.x - q.w / 2), x1: Math.max(b.x1, q.x + q.w / 2), y0: Math.min(b.y0, q.y - q.h / 2), y1: Math.max(b.y1, q.y + q.h / 2) }), { x0: 100, x1: 0, y0: 100, y1: 0 });
/** one half of the thing on its own: pressed into its side, moved off and turned */
const half = (l: readonly ThingPart[], side: 1 | -1, gap: number, turn: number): ThingPart[] => {
  const a = (turn * side * Math.PI) / 180, cx = 50 + side * (24 + gap), cy = 52; return l.map((q) => { const x = (q.x - 50) * 0.5, y = q.y - 50; return { ...q, x: cx + x * Math.cos(a) - y * Math.sin(a), y: cy + x * Math.sin(a) + y * Math.cos(a), w: Math.max(1, q.w * 0.5), h: q.h, rot: (q.rot ?? 0) + turn * side }; });
};
/** whether the library really draws this thing another way in that state (what it says it can do is more than what is drawn) */
const knows = (what: string, state: string): boolean => { if (!matchProp(what).id || !Object.keys(readState(state)).length) return false; const as = (w?: string) => JSON.stringify(propFor(what, { seed: 3, ...(w ? { state: w } : {}) }).prims); return as(state) !== as(); };
const made = new WeakMap<Thing, Map<string, Thing>>();
/** the thing as it is after that; the thing itself when there is nothing to show */
export function afterThing(th: Thing, word: string): Thing {
  const k = word as After; if (!(AFTER as readonly string[]).includes(k)) return th; let m = made.get(th); if (!m) made.set(th, (m = new Map())); const had = m.get(k); if (had) return had;
  const said = `${th.id} ${th.what ?? ""}`, out = ((): Thing => {
    if (th.prop && PROP[k] && knows(th.prop.words, PROP[k])) return { ...th, prop: { ...th.prop, state: PROP[k] } } as Thing;
    const l = th.parts, b = bounds(l), w = Math.max(10, b.x1 - b.x0), h = Math.max(10, b.y1 - b.y0), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, body = [...l].sort((q, r) => r.w * r.h - q.w * q.h)[0], col = body?.color ?? "#d8cdb8", own = (parts: ThingPart[], what = th.what, k2 = 1): Thing => ({ ...th, prop: undefined, height: (th.height ?? 0.2) * k2, what, parts: parts.slice(0, 72) }) as Thing;
    if (!l.length) return th;
    switch (k) {
      case "torn": case "cut": { const zig = (side: 1 | -1) => (k === "cut" || !SHEET.test(said) ? [] : [0, 1, 2].map((i) => p("triangle", 50 + side * 7, 28 + i * 20, 11, 15, col, { rot: -90 * side }))); return own([...half(l, -1, k === "cut" ? 4 : 7, k === "cut" ? 5 : 13), ...zig(-1), ...half(l, 1, k === "cut" ? 4 : 7, k === "cut" ? 5 : 13), ...zig(1)], ""); }
      case "broken": return own([...half(l, -1, 2, 16), ...half(l, 1, 5, 24), p("triangle", 18, 96, 13, 9, col, { rot: 14 }), p("triangle", 84, 95, 16, 10, col, { rot: -20 }), p("triangle", 52, 97, 10, 7, col)], "");
      case "open":
        // a sheet unfolds: a big page with its creases; anything with a mouth has its lid beside it and dark inside
        if (FLAT.test(said)) return own([p("rect", 50, 50, 96, 96, "#f6efdc", { role: "body" }), ...[24, 37, 63, 76].map((y, i) => p("line", 48 - (i % 2) * 6, y, 52 - (i % 2) * 12, 3, "#6b6f80", { thick: 2.6 })), p("line", 50, 50, 96, 2, "#c9bd9f", { thick: 1.6 })], "", 1.55);
        return own([p("ellipse", cx + w * 0.42, b.y0 - 8, w * 0.95, Math.min(16, h * 0.24), col, { rot: 38 }), ...l, p("ellipse", cx, b.y0 + Math.min(7, h * 0.1), w * 0.86, Math.min(15, h * 0.2), "#33261f")], "");
      case "closed": return th;
      // (in a hand that tilts it by 105 degrees: what runs out of the mouth goes straight down then)
      case "pour": { const c = /milk|rice|sugar|flour|salt/i.test(said) ? "#f4f0e2" : /tea|coffee/i.test(said) ? "#8a5a34" : /oil|honey/i.test(said) ? "#e0a93a" : "#6db7e8", at = (q: number): [number, number] => [b.x1 - w * 0.12 + 0.966 * q, b.y0 + 4 - 0.259 * q]; const [x, y] = at(46); return own([...l, p("line", x, y, 92, 8, c, { rot: -15, thick: 8 }), ...[100, 116].map((q, i) => p("ellipse", at(q)[0], at(q)[1] + (i ? 5 : -4), 9 - i * 2, 9 - i * 2, c))], ""); }
      case "wet": return own([...l, ...[[0.2, 0.3], [0.7, 0.2], [0.45, 0.62], [0.82, 0.7]].map(([x, y]) => p("drop", b.x0 + w * x, b.y0 + h * y, 8, 12, "#6db7e8")), p("drop", cx - w * 0.2, b.y1 + 3, 8, 13, "#8fd0f5"), p("drop", cx + w * 0.25, b.y1 + 1, 7, 11, "#8fd0f5")]);
      case "dirty": return own([...l, ...[[0.28, 0.35], [0.66, 0.55], [0.4, 0.78]].map(([x, y], i) => p("blob", b.x0 + w * x, b.y0 + h * y, w * (0.26 - i * 0.04), h * 0.18, i % 2 ? "#5a4632" : "#7a5a3a"))]);
      case "clean": return own([...l, p("star", b.x1 - w * 0.1, b.y0 + h * 0.14, 20, 20, "#fffbe0"), p("star", b.x0 + w * 0.16, b.y0 + h * 0.4, 13, 13, "#fffbe0"), p("star", b.x1 - w * 0.2, b.y1 - h * 0.2, 11, 11, "#fffbe0")]);
      case "empty": return own([...l, p("ellipse", cx, b.y0 + Math.min(7, h * 0.12), w * 0.72, Math.min(12, h * 0.18), "#3a332e")]);
      case "full": return own([...l, p("ellipse", cx, b.y0 + Math.min(7, h * 0.12), w * 0.72, Math.min(12, h * 0.18), "#9fd4ee")]);
      case "written": return own([...l, ...[0.26, 0.42, 0.58, 0.74].map((y, i) => p("line", cx - (i === 3 ? w * 0.14 : 0), b.y0 + h * y, w * (i === 3 ? 0.36 : 0.64), 3, /black ?board|board/i.test(said) ? "#f4f1e4" : "#2c3f78", { thick: Math.max(2, Math.min(4, h * 0.035)), rot: i % 2 ? 1.5 : -1 }))]);
      case "folded": return own(l.map((q) => ({ ...q, y: 100 - (100 - q.y) * 0.5, h: Math.max(1, q.h * 0.5) })).concat(p("line", cx, 100 - (100 - cy) * 0.5, w, 2, "#8c826c", { thick: 2 })), "");
      case "lit": return own([...l, p("drop", cx, b.y0 - 9, 15, 24, "#f7a62b", { role: "flame" }), p("drop", cx, b.y0 - 6, 7, 13, "#fff0a8", { role: "flame" })]);
      case "out": return own([...l.filter((q) => q.role !== "flame" && q.role !== "glow"), p("blob", cx + 3, b.y0 - 12, 9, 12, "#9a9aa0", { opacity: 0.7 }), p("blob", cx - 3, b.y0 - 26, 13, 13, "#b4b4ba", { opacity: 0.65 })]);
    }
  })();
  m.set(k, out); return out;
}
