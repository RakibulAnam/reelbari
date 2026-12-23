// STUB: a steady lamp; `proposals` moves it
/**
 * Light and Shadow's own block of a shot (shot.own.lightShadow): the lamp and what it does. x, y = its middle in 0..1 of the
 * picture, r = radius / 1920, k = strength 0..1; t and d = shares of the shot.
 *   { lamp: "window", x: 0.7, y: 0.25, r: 0.65, k: 0.9, mask: "window", moves: [{ t: 0.4, d: 0.2, kind: "pass", from: "bus" }] }
 */
export type LightMove = { t: number; d: number; kind: "hold" | "rise" | "set" | "pass" | "swing" | "gutter" | "out" | "on" | "door" | "approach" | "sweep" | "eclipse" | "flash"; x?: number; y?: number; r?: number; k?: number; /** the thing it comes from */ from?: string };
export type LightPlan = { lamp: string; x: number; y: number; r: number; k: number; mask?: "none" | "door" | "window" | "blinds" | "arch" | "keyhole" | "leaves"; moves: LightMove[] };
export type LightNow = { x: number; y: number; r: number; k: number };
const KINDS: readonly string[] = ["hold", "rise", "set", "pass", "swing", "gutter", "out", "on", "door", "approach", "sweep", "eclipse", "flash"], MASKS: readonly string[] = ["none", "door", "window", "blinds", "arch", "keyhole", "leaves"];
const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Lenient: a damaged move is left out; null when it is no light plan. Never throws. */
export function readLightPlan(raw: unknown): LightPlan | null {
  const r = raw as LightPlan | null;
  if (!r || typeof r !== "object" || typeof r.lamp !== "string" || ![r.x, r.y, r.r, r.k].every(fin)) return null;
  const moves = (Array.isArray(r.moves) ? r.moves : []).filter((m) => m && typeof m === "object" && fin(m.t) && fin(m.d) && KINDS.includes(m.kind) && [m.x, m.y, m.r, m.k].every((v) => v === undefined || fin(v)));
  return { lamp: r.lamp, x: r.x, y: r.y, r: r.r, k: r.k, ...(MASKS.includes(r.mask!) ? { mask: r.mask } : {}), moves };
}
/** the lamp at t (share of the shot); seed for a flame's flicker */
export function lightAt(p: LightPlan, _t: number, _seed: number): LightNow { return { x: p.x, y: p.y, r: p.r, k: p.k }; }
