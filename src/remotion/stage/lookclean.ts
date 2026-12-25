import type { Look, Mark } from "./design";

/**
 * Reads a stored character design however it arrives. Designs come from a cheap model: every number is clamped,
 * every list capped, a mark that would bury the face is left out, and nothing here ever throws. (Kept free of
 * drawing code so the schema can use it on the server, and of the reader of schemas, which a page would load for this alone: what
 * leaves here is in range already, and check:look holds it against LookSchema.)
 */
/** where a mark is pinned: it moves with that part of the skeleton */
export const ANCHORS = ["head", "neck", "chest", "waist", "handNear", "handFar", "back", "feet"] as const;
type Garment = Look["top"];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const parse = (c: string): number[] | null => {
  let m = /^#?([0-9a-f]{3})$/i.exec(c);
  if (m) return m[1].split("").map((h) => parseInt(h + h, 16));
  m = /^#?([0-9a-f]{6})$/i.exec(c);
  return m ? [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) : null;
};
const SHAPES = ["blob", "rect", "tri", "line", "ring"] as const;
const PATTERNS = ["plain", "stripes", "checks", "dots", "border", "floral"] as const;
const LENGTHS = ["chest", "waist", "hip", "knee", "ankle"] as const;
const CUTS = ["fitted", "straight", "flared", "draped"] as const;
const SLEEVES = ["none", "short", "long"] as const;
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);
const numOf = (v: unknown, lo: number, hi: number, d: number) => { const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN; return Number.isFinite(n) ? clamp(n, lo, hi) : d; };
const hexOf = (v: unknown, d: string) => { const rgb = typeof v === "string" ? parse(v.trim().toLowerCase()) : null; return rgb ? `#${rgb.map((c) => clamp(Math.round(c), 0, 255).toString(16).padStart(2, "0")).join("")}` : d; };
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (typeof v === "string" ? list.find((x) => x.toLowerCase() === v.trim().toLowerCase()) ?? d : d);
const pair = (v: unknown): [unknown, unknown] => (Array.isArray(v) ? [v[0], v[1]] : obj(v) ? [obj(v)!.x ?? obj(v)!.w, obj(v)!.y ?? obj(v)!.h] : [v, v]);

function cleanMark(raw: unknown, where: "hair" | "face" | "extra"): Mark | null {
  const m = obj(raw);
  if (!m) return null;
  const behind = m.behind === true;
  const [ax, ay] = pair(m.at), [sw, sh] = pair(m.size);
  let w = numOf(sw, 0.02, 6, 0.3), h = numOf(sh, 0.02, 8, 0.3);
  const shape = pick(m.shape, SHAPES, "blob");
  // something on the face bigger than the face itself is a mistake, not a feature
  if (where === "face" && !behind && shape !== "line" && Math.max(w, h) > 3.2) return null;
  if (where === "hair" && !behind) { w = Math.min(w, 3.4); h = Math.min(h, 3.4); }
  if (where === "hair" && behind) { w = Math.min(w, 4.2); h = Math.min(h, 6); }
  if (where === "extra") { w = Math.min(w, 5); h = Math.min(h, 7); }
  const head = where !== "extra";
  const turn = numOf(m.turn, -180, 180, 0);
  return { shape, at: [numOf(ax, head ? -2.5 : -4, head ? 2.5 : 4, 0), numOf(ay, head ? -3 : -4, head ? 5 : 8, 0)], size: [w, h], color: hexOf(m.color, "#2a2430"), ...(turn ? { turn } : {}), ...(behind ? { behind } : {}) };
}
const marksOf = (v: unknown, where: "hair" | "face" | "extra", max: number) => (Array.isArray(v) ? v : []).slice(0, max * 3).map((m) => cleanMark(m, where)).filter((m): m is Mark => !!m).slice(0, max);
function cleanGarment(raw: unknown, length: Garment["length"], color: string): Garment {
  const g = obj(raw) ?? {};
  const c2 = g.color2 === undefined || g.color2 === null ? undefined : hexOf(g.color2, "");
  return { color: hexOf(g.color, color), ...(c2 ? { color2: c2 } : {}), pattern: pick(g.pattern, PATTERNS, "plain"), length: pick(g.length, LENGTHS, length), ...(g.sleeves === undefined || g.sleeves === null ? {} : { sleeves: pick(g.sleeves, SLEEVES, "long") }), cut: pick(g.cut, CUTS, "straight") };
}
/** Reads whatever was stored as a look: every number clamped, every list capped, nonsense left out. Never throws. */
export function cleanLook(raw: unknown): Look | undefined {
  const r = obj(raw);
  if (!r) return undefined;
  try {
    const h = numOf(r.height, 0.01, 400, 1);
    return {
      says: typeof r.says === "string" ? r.says.slice(0, 160) : "",
      // a height given in centimetres is still a height
      height: clamp(h > 3 ? h / 170 : h, 0.55, 1.2),
      weight: numOf(r.weight, -1, 1, 0),
      skin: hexOf(r.skin, "#c68e62"),
      hair: marksOf(r.hair, "hair", 8),
      face: marksOf(r.face, "face", 8),
      top: cleanGarment(r.top, "waist", "#3f6fb5"),
      ...(obj(r.bottom) ? { bottom: cleanGarment(r.bottom, "ankle", "#3b3f52") } : {}),
      ...(r.shoes === undefined || r.shoes === null ? {} : { shoes: hexOf(r.shoes, "#2b2d3a") }),
      extras: (Array.isArray(r.extras) ? r.extras : []).slice(0, 8).map((e) => { const x = obj(e); if (!x) return null; const marks = marksOf(x.marks, "extra", 6); return marks.length ? { on: pick(x.on, ANCHORS, "chest"), what: typeof x.what === "string" ? x.what.slice(0, 40) : "", marks } : null; }).filter((e): e is Look["extras"][number] => !!e)
        // Loose shapes pinned to the torso (a scarf as two bars, a sash) read as meaningless crosses on the body.
        // What is worn on the body is said by the garment itself; free shapes stay where they read: on the head and on the back. What is held in a hand is a story object, drawn by the engine at a size that reads; a loose ring or bar by the hand looked like a mistake.
        .filter((e) => e.on === "head" || e.on === "back").slice(0, 4),
    };
  } catch { return undefined; }
}
