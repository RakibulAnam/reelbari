import type { THING_PATTERNS, Thing, ThingPart } from "../schema";
import type { Prim, PropPlan } from "./types";

/**
 * A PropPlan as the studio's Thing (src/remotion/schema.ts): up to 32 parts on a 100 x 100 canvas, floor at y 100,
 * drawn by the stage's own ThingParts in every style. This is how a library prop reaches today's reels without
 * touching the stage: the studio puts the Thing in the timeline as it would an AI-designed one. Curves become the
 * nearest Thing shape (each base part records its shape as a hint); patterns become a part's pattern; marks too
 * small to see at prop size are dropped first when there are more than 32.
 */
const PAT: Record<string, (typeof THING_PATTERNS)[number]> = { stripes: "stripes", bands: "bands", band: "band", border: "bands", checks: "checks", weave: "checks", dots: "dots", floral: "dots", alpona: "dots" };
const ROLE: Partial<Record<NonNullable<Prim["role"]>, ThingPart["role"]>> = { wheel: "wheel", flame: "flame", glow: "glow", leaf: "leaf", glass: "window", screen: "window", lid: "roof" };

// The numbers are put in range here as ThingSchema would (check:props compares the two): a page draws props too, and would load the whole reader of schemas for it.
const at = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const inRange = (p: ThingPart): ThingPart => ({
  shape: p.shape, role: p.role, x: at(p.x, -20, 120), y: at(p.y, -20, 120), w: at(p.w, 0.5, 120), h: at(p.h, 0.5, 120), rot: at(p.rot, -180, 180), color: p.color.toLowerCase(), opacity: at(p.opacity, 0.1, 1),
  ...(p.sides !== undefined ? { sides: p.sides } : {}), ...(p.round !== undefined ? { round: p.round } : {}), ...(p.taper !== undefined ? { taper: p.taper } : {}), ...(p.thick !== undefined ? { thick: p.thick } : {}),
  ...(p.color2 !== undefined ? { color2: p.color2.toLowerCase() } : {}), ...(p.pattern !== undefined ? { pattern: p.pattern, count: p.count } : {}), ...(p.text !== undefined ? { text: p.text.trim() || undefined } : {}),
});

export function planToThing(plan: PropPlan, id?: string, opts: { height?: number } = {}): Thing {
  const W = Math.max(1, plan?.w ?? 100), H = Math.max(1, plan?.h ?? 100);
  const s = 94 / Math.max(W, H);
  const X = (x: number) => 50 + x * s, Y = (y: number) => 98 + y * s;
  const parts: (ThingPart & { _d?: string; _area: number })[] = [];
  const bySrc = new Map<string, number>();
  for (const p of plan?.prims ?? []) {
    if (p.pat && p.clip) {
      const i = bySrc.get(p.clip);
      const pat = PAT[p.pat];
      if (i !== undefined && pat && !parts[i].pattern) parts[i] = { ...parts[i], pattern: pat, color2: (p.stroke ?? p.fill ?? "#ffffff").slice(0, 7), count: 4 } as typeof parts[number];
      continue;
    }
    const h = p.hint;
    if (!h || p.role === "shadow" || p.role === "steam" || p.role === "smoke" || (p.op ?? 1) < 0.15) continue;
    const color = (p.fill ?? p.stroke ?? "").slice(0, 7);
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) continue;
    const w = Math.max(0.6, h.w * s), hh = Math.max(0.6, h.h * s);
    let part: ThingPart;
    const base = { role: ROLE[p.role ?? "body"] ?? (parts.length ? "detail" : "body"), x: X(h.cx), y: Y(h.cy), rot: Math.max(-180, Math.min(180, h.rot ?? 0)), color, opacity: Math.max(0.1, Math.min(1, p.op ?? 1)) } as const;
    switch (h.shape) {
      case "line": part = { ...base, shape: "line", w: Math.max(1, h.w * s), h: Math.max(0.6, (h.thick ?? 3) * s), thick: Math.max(0.4, Math.min(30, (h.thick ?? 3) * s)) } as ThingPart; break;
      case "capsule": part = { ...base, shape: "capsule", w, h: hh } as ThingPart; break;
      case "trapezoid": part = { ...base, shape: "trapezoid", w, h: hh, taper: Math.max(0.1, Math.min(3, h.taper ?? 1)) } as ThingPart; break;
      case "ring": part = { ...base, shape: "ring", w, h: hh, thick: Math.max(0.4, Math.min(30, (h.thick ?? 3) * s)) } as ThingPart; break;
      case "round": part = { ...base, shape: "round", w, h: hh, round: Math.max(0, Math.min(1, h.round ?? 0.4)) } as ThingPart; break;
      case "poly": part = { ...base, shape: "poly", w, h: hh, sides: 4 } as ThingPart; break;
      case "rect": case "ellipse": case "dome": case "cylinder": case "lens": case "drop": case "triangle": case "moon": case "blob": case "sheet": part = { ...base, shape: h.shape, w, h: hh } as ThingPart; break;
      default: part = { ...base, shape: "ellipse", w, h: hh } as ThingPart;
    }
    if (p.text) part = { ...base, shape: "text", w: Math.max(4, w), h: Math.max(3, hh), text: p.text.str.slice(0, 14), role: "detail" } as ThingPart;
    if (part.w * part.h < 1.2 && part.shape !== "line") continue;
    bySrc.set(p.d, parts.length);
    parts.push({ ...part, _area: part.w * part.h });
  }
  // keep the 32 biggest, in drawing order
  let keep = parts;
  if (keep.length > 32) { const cut = [...keep].sort((a, b) => b._area - a._area)[31]._area; keep = keep.filter((p) => p._area >= cut).slice(0, 32); }
  const clean = keep.map(({ _area, _d, ...p }) => { void _area; void _d; return p; });
  const name = { id: (id ?? plan?.id ?? "prop").slice(0, 24).trim().toLowerCase().replace(/\s+/g, "-"), what: (plan?.name?.en ?? "prop").trim().slice(0, 120) }, tall = opts.height ?? Math.max(W, H) / 600;
  // (a part whose place is not a number spoils the whole prop: it comes without parts, as from the schema)
  if (![tall, ...clean.flatMap((p) => [p.x, p.y, p.w, p.h, p.rot, p.opacity])].every(Number.isFinite)) return { ...name, height: 1, motion: "still", seeThrough: 0, glow: null, parts: [], voice: "" };
  return { ...name, look: `${plan?.says ?? ""} (from the prop library: ${plan?.signature ?? ""})`.slice(0, 900).trim(), height: at(tall, 0.08, 5), motion: "still", seeThrough: 0, glow: null, parts: clean.map((p) => inRange(p as ThingPart)), voice: "" };
}
