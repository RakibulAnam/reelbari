import { stuffIn } from "./stuff";
import type { Thing, ThingPart } from "../schema";
import { matchProp, propFor } from "./plan";
import { readState } from "./states";

/**
 * WHAT IS TRUE OF A THING AFTER SOMETHING WAS DONE TO IT: torn, broken, wet, empty, open. A library prop knows how to draw itself
 * so (states.ts); of everything else the parts are taken as they are and changed: two halves apart, a crack and shards, drops, lines
 * of writing. The result is an ordinary thing, so every style and the 3D stage draw it in their own hand. Pure.
 */
export const AFTER = ["open", "closed", "torn", "broken", "cut", "empty", "full", "wet", "dirty", "clean", "written", "folded", "lit", "out", /* (one of the two it was torn or broken into) */ "half", /* (a cloth over somebody who lies there) */ "draped", /* (its lid is somewhere else) */ "bare"] as const;
export type After = (typeof AFTER)[number];
type P = Partial<ThingPart> & { shape: string };
const p = (shape: string, x: number, y: number, w: number, h: number, color: string, more: Omit<P, "shape"> = {}): ThingPart => ({ shape, role: "detail", x, y, w, h, rot: 0, color, opacity: 1, ...more }) as ThingPart;
/** the words a library prop is asked with, for the states it has a drawing of */
const PROP: Partial<Record<After, string>> = { open: "open", closed: "closed", broken: "broken", empty: "empty", full: "full", wet: "wet", dirty: "dirty", folded: "folded", lit: "lit", out: "unlit" };
const SHEET = /letter|note|paper|page|envelope|ticket|photo|certificate|newspaper|poster|card|picture|map|cloth|shirt|scarf|bread|loaf|sandwich|ruti|roti|leaf|চিঠি|কাগজ/i, FLAT = /letter|note|paper|page|envelope|certificate|newspaper|চিঠি|কাগজ/i;
/** what gives way under a blow instead of breaking in two */ const MUSH = /cake|\bpie\b|\btart|pudding|pastry|dough|sand ?-?castle|tomato|melon|\beggs?\b|pumpkin|jelly|snowman|কেক/i;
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
  const [k, stuff] = word.split(":") as [After, string?]; if (!(AFTER as readonly string[]).includes(k)) return th; let m = made.get(th); if (!m) made.set(th, (m = new Map())); const had = m.get(word); if (had) return had;
  const said = `${th.id} ${th.what ?? ""}`, out = ((): Thing => {
    if (th.prop && PROP[k] && !(k === "broken" && MUSH.test(said) && th.parts.length) && knows(th.prop.words, PROP[k])) return { ...th, prop: { ...th.prop, state: PROP[k] } } as Thing;
    const l = th.parts, b = bounds(l), w = Math.max(10, b.x1 - b.x0), h = Math.max(10, b.y1 - b.y0), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, body = [...l].sort((q, r) => r.w * r.h - q.w * q.h)[0], col = body?.color ?? "#d8cdb8", own = (parts: ThingPart[], what = th.what, k2 = 1): Thing => ({ ...th, prop: undefined, height: (th.height ?? 0.2) * k2, what, parts: parts.slice(0, 72) }) as Thing;
    /* (what was cracked or broken from the start looks so already) */ if (!l.length || k === "broken" && /\b(?:crack(?:s|ed)?|broken|chipped)\b|ফাটা|ভাঙা/i.test(`${th.what ?? ""}`.replace(/\b(?:not|never|un)[ -]?(?:cracked|broken|chipped)\b/gi, ""))) return th;
    switch (k) {
      case "half": { const side = stuff === "r" ? 1 : -1, cut = 50 - side * w * 0.14; return own([...half(l, side, -24, 0), ...[0, 1, 2, 3].map((i) => p("triangle", cut, b.y0 + h * (0.12 + i * 0.09), 7, 8, "#3a332e", { rot: side * -90 }))], ""); }
      case "torn": case "cut": { const zig = (side: 1 | -1) => (k === "cut" || !SHEET.test(said) ? [] : [0, 1, 2].map((i) => p("triangle", 50 + side * 7, 28 + i * 20, 11, 15, col, { rot: -90 * side }))); return own([...half(l, -1, k === "cut" ? 4 : 7, k === "cut" ? 5 : 13), ...zig(-1), ...half(l, 1, k === "cut" ? 4 : 7, k === "cut" ? 5 : 13), ...zig(1)], ""); }
      // (what is soft is flat in the middle, its two ends stand up, and what was in it is all around)
      case "broken": if (MUSH.test(said)) { const lie = b.y1, cream = /tomato|melon|cherry/i.test(said) ? "#e2574a" : /egg/i.test(said) ? "#f6c33c" : /sand|clay|dough|mud/i.test(said) ? col : "#fff6e6", put = (side: 1 | -1) => l.filter((q) => q.w > w * 0.3).map((q) => ({ ...q, x: cx + side * w * 0.36 + (q.x - cx) * 0.42, y: lie - (lie - q.y) * 0.62, w: Math.max(2, q.w * 0.42), h: Math.max(1, q.h * 0.66), rot: (q.rot ?? 0) + side * 17 })); return own([...put(-1), ...put(1), p("ellipse", cx, lie - 5, w * 1.15, 17, cream), p("blob", cx - w * 0.1, lie - 12, w * 0.4, 15, cream), ...[[-0.72, 2, 15], [0.75, 1, 17], [-0.5, 24, 9], [0.52, 30, 11], [0.95, 14, 8]].map(([x, y, r]) => p("blob", cx + w * x, lie - y, r, r * 0.8, cream))].map((q) => ({ ...q, x: 50 + (q.x - 50) * 0.55, y: lie - (lie - q.y) * 0.55, w: q.w * 0.55, h: q.h * 0.55 })), "", 1.8); }
        return own([...half(l, -1, 2, 16), ...half(l, 1, 5, 24), p("triangle", 18, 96, 13, 9, col, { rot: 14 }), p("triangle", 84, 95, 16, 10, col, { rot: -20 }), p("triangle", 52, 97, 10, 7, col)], "");
      case "open":
        // a sheet unfolds: a big page with its creases; anything with a mouth has its lid beside it and dark inside
        if (FLAT.test(said)) return own([p("rect", 50, 50, 96, 96, "#f6efdc", { role: "body" }), ...[24, 37, 63, 76].map((y, i) => p("line", 48 - (i % 2) * 6, y, 52 - (i % 2) * 12, 3, "#6b6f80", { thick: 2.6 })), p("line", 50, 50, 96, 2, "#c9bd9f", { thick: 1.6 })], "", 1.55);
        // a door: the dark way through its frame, and the slab turned aside
        if (/\b(?:doors?|gates?|doorway|portal)\b/i.test(said)) return own([...l, p("round", cx, b.y0 + h * 0.56, w * 0.72, h * 0.86, "#1d1814", { round: 0.12 }), ...l.filter((q) => q.w < w * 0.86 && (q.opacity ?? 1) > 0.3).map((q) => ({ ...q, role: "detail" as const, x: b.x0 + w * 0.06 + (q.x - b.x0) * 0.26, w: Math.max(1, q.w * 0.26) }))], "");
        return own([p("ellipse", cx + w * 0.42, b.y0 - 8, w * 0.95, Math.min(16, h * 0.24), col, { rot: 38 }), ...l, p("ellipse", cx, b.y0 + Math.min(7, h * 0.1), w * 0.86, Math.min(15, h * 0.2), "#33261f")], "");
      case "closed": return th;
      case "bare": { const top = l.filter((q) => q.role === "roof" && q.y + q.h / 2 < b.y0 + h * 0.34), rest = l.filter((q) => !top.includes(q)), c = bounds(rest); return own([...rest, p("ellipse", (c.x0 + c.x1) / 2, c.y0 + 2, (c.x1 - c.x0) * 0.8, 7, "#33261f")]); }
      case "draped": return own([p("dome", 50, 84, 100, 32, col), ...[-1, 0, 1].map((i) => p("line", 50 + i * 27, 86 + i * i * 3, 24, 3, "#00000030", { rot: i * 24 + 78 })), p("round", 50, 97, 104, 6, body.color)], "", 0.9);
      // (in a hand that tilts it by 105 degrees: what runs out of the mouth goes straight down then)
      case "wet": return own([...l, ...[[0.2, 0.3], [0.7, 0.2], [0.45, 0.62], [0.82, 0.7]].map(([x, y]) => p("drop", b.x0 + w * x, b.y0 + h * y, 8, 12, "#6db7e8")), p("drop", cx - w * 0.2, b.y1 + 3, 8, 13, "#8fd0f5"), p("drop", cx + w * 0.25, b.y1 + 1, 7, 11, "#8fd0f5")]);
      case "dirty": return own([...l, ...[[0.28, 0.35], [0.66, 0.55], [0.4, 0.78]].map(([x, y], i) => p("blob", b.x0 + w * x, b.y0 + h * y, w * (0.26 - i * 0.04), h * 0.18, i % 2 ? "#5a4632" : "#7a5a3a"))]);
      case "clean": return own([...l, p("star", b.x1 - w * 0.1, b.y0 + h * 0.14, 20, 20, "#fffbe0"), p("star", b.x0 + w * 0.16, b.y0 + h * 0.4, 13, 13, "#fffbe0"), p("star", b.x1 - w * 0.2, b.y1 - h * 0.2, 11, 11, "#fffbe0")]);
      case "empty": return own([...l, p("ellipse", cx, b.y0 + Math.min(7, h * 0.12), w * 0.72, Math.min(12, h * 0.18), "#3a332e")]);
      case "full": return own([...l, p("ellipse", cx, b.y0 + Math.min(7, h * 0.12), w * 0.72, Math.min(12, h * 0.18), stuff ?? "#9fd4ee")]);
      case "written": return own([...l, ...[0.26, 0.42, 0.58, 0.74].map((y, i) => p("line", cx - (i === 3 ? w * 0.14 : 0), b.y0 + h * y, w * (i === 3 ? 0.36 : 0.64), 3, /black ?board|board/i.test(said) ? "#f4f1e4" : "#2c3f78", { thick: Math.max(2, Math.min(4, h * 0.035)), rot: i % 2 ? 1.5 : -1 }))]);
      case "folded": return own(l.map((q) => ({ ...q, y: 100 - (100 - q.y) * 0.5, h: Math.max(1, q.h * 0.5) })).concat(p("line", cx, 100 - (100 - cy) * 0.5, w, 2, "#8c826c", { thick: 2 })), "");
      case "lit": /* (what has its flame inside, behind glass, gets no second one on its handle) */ if (/lantern|hurricane|harri?ken|lamp(?!ion)|হারিকেন|লণ্ঠন/i.test(said) && l.some((q) => q.role === "flame" || /glass|flame|fire/.test(`${q.role ?? ""}`))) return own(l); return own([...l, p("drop", cx, b.y0 - 9, 15, 24, "#f7a62b", { role: "flame" }), p("drop", cx, b.y0 - 6, 7, 13, "#fff0a8", { role: "flame" })]);
      case "out": return own([...l.filter((q) => q.role !== "flame" && q.role !== "glow"), p("blob", cx + 3, b.y0 - 12, 9, 12, "#9a9aa0", { opacity: 0.7 }), p("blob", cx - 3, b.y0 - 26, 13, 13, "#b4b4ba", { opacity: 0.65 })]);
    }
  })();
  m.set(word, out); return out;
}
/** (every drawing keeps inside its own square) */
const within = (l: ThingPart[], k: number): ThingPart[] => l.map((q) => ({ ...q, x: 50 + (q.x - 50) * k, y: 100 - (100 - q.y) * k, w: q.w * k, h: q.h * k }) as ThingPart);
const stuffOf = (id: string) => stuffIn(id.replace(/-/g, " ").replace("blackink", "ink"));
/** what was tipped out, lying on the floor: a heap with grains about it, or a puddle with drops. Wider than high */
export function spillParts(id: string): ThingPart[] {
  const s = stuffOf(id), c = s?.color ?? "#6db7e8"; if (!s || s.wet) return within([p("ellipse", 50, 91, 150, 15, c, { role: "body" }), p("ellipse", 4, 95, 60, 9, c), p("ellipse", 104, 94, 54, 9, c), p("ellipse", 38, 89, 60, 4, "#ffffff", { opacity: 0.45 }), ...[[-32, 92, 11], [136, 91, 9], [148, 96, 6]].map(([x, y, w]) => p("ellipse", x, y, w, w * 0.45, c))], 0.44);
  return within([p("ellipse", 50, 93, 190, 13, c, { role: "body", opacity: 0.9 }), p("dome", 46, 80, 92, 28, c), p("dome", 84, 86, 56, 16, c), p("dome", 8, 87, 50, 14, c), ...[[-52, 92, 9], [-36, 96, 6], [148, 92, 8], [132, 96, 6], [-20, 86, 6], [122, 86, 7], [160, 95, 5], [-58, 96, 5]].map(([x, y, w]) => p("ellipse", x, y, w, w * 0.6, c))], 0.44);
}
/** what runs out of a mouth, on its way down: a thread with drops, or a broad fall of grains */
export function streamParts(id: string): ThingPart[] {
  const s = stuffOf(id), c = s?.color ?? "#6db7e8"; if (!s || s.wet) return [/* (it leaves the lip in one, narrows, sways, and comes apart into drops lower down) */ ...[[50, 7, 13, 15], [51, 18, 9, 18], [52, 31, 7, 18], [51, 44, 6, 17], [49.5, 56, 6, 15], [48.5, 67, 6.5, 13]].map(([x, y, w, h]) => p("ellipse", x, y, w, h, c, { role: "body", opacity: 0.92 })), ...[[49, 78, 7, 10], [52, 87, 6, 8], [46, 90, 5, 7], [56, 78, 4, 6], [43, 80, 3.5, 5], [50, 96, 8, 6], [39, 96, 5, 4], [61, 95, 5, 4]].map(([x, y, w, h]) => p("drop", x, y, w, h, c, { opacity: 0.9 })), p("ellipse", 49, 14, 3, 14, "#ffffff", { opacity: 0.55 }), p("ellipse", 50, 36, 2, 14, "#ffffff", { opacity: 0.45 })];
  return [p("round", 50, 46, 15, 90, c, { role: "body" }), p("round", 50, 70, 23, 56, c), ...[[37, 40, 5], [64, 34, 5], [34, 62, 6], [67, 58, 6], [31, 82, 6], [70, 80, 7], [40, 95, 6], [61, 95, 6], [36, 20, 4], [62, 14, 4]].map(([x, y, w]) => p("ellipse", x, y, w, w, c))];
}
/** the thing with a word on its front */
export function lettered(th: Thing, word: string | undefined): Thing {
  if (!word || !th.parts.length || th.creature || th.recipe || th.parts.some((q) => q.shape === "text")) return th; const b = bounds(th.parts), w = b.x1 - b.x0, h = b.y1 - b.y0, tw = Math.max(20, w * 0.8), hh = Math.min(h * 0.4, (tw / Math.max(3, word.length)) * 1.5), y = b.y0 + h * 0.6;
  if (/(?:^|-)(?:bowl|dish)$/.test(th.id)) /* (a bowl with a name on it stays a bowl) */ return { ...th, prop: undefined, what: "bowl", height: 0.26, parts: [p("ellipse", 50, 30, 96, 26, "#c8443a", { role: "body" }), p("ellipse", 50, 29, 82, 17, "#7d2620"), p("trapezoid", 50, 62, 94, 64, "#d9564a", { taper: 0.3, rot: 180, role: "body" }), p("round", 50, 95, 56, 9, "#a93a31", { round: 0.4 }), p("text", 50, 64, 64, Math.min(34, (64 / Math.max(3, word.length)) * 2), "#fff8e6", { text: word })] } as Thing;
  return { ...th, prop: undefined, what: "", /* (what is written on it is there to be read) */ height: Math.max(th.height ?? 0, 0.42), parts: [...th.parts.slice(0, 60), p("round", (b.x0 + b.x1) / 2, y, tw, hh * 1.35, "#fff8e6"), p("text", (b.x0 + b.x1) / 2, y, tw * 0.92, hh, "#2b2320", { text: word })] } as Thing;
}
/** a hand brake come off: its lever with a red grip, the rod, the block that rubbed the wheel */
export const brakeParts = (): ThingPart[] => [p("round", 44, 48, 9, 70, "#5b626c", { role: "body", rot: 16 }), p("round", 33, 14, 17, 26, "#c8382c", { rot: 16 }), p("ellipse", 54, 80, 22, 22, "#3a3f47"), p("ellipse", 54, 80, 9, 9, "#c9ced6"), p("round", 74, 88, 40, 14, "#7a5636"), p("round", 74, 95, 44, 7, "#3a3f47")];
/** one length of a rope or of a chain, upright: the next one goes on where it ends */
export const ropeParts = (chain: boolean, c = chain ? "#8d96a3" : "#c9a060"): ThingPart[] => chain ? [0, 1, 2, 3].flatMap((i) => [p("ring", 50, 14 + i * 24, i % 2 ? 10 : 17, 30, i % 2 ? "#6b7480" : c, { role: "body", thick: 5 })]) : [p("round", 50, 50, 9, 100, c, { role: "body" }), ...[10, 30, 50, 70, 90].map((y) => p("line", 50, y, 10, 2.5, "#8a6636", { thick: 2.5, rot: 35 }))];
