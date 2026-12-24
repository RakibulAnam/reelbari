/**
 * Light and Shadow's own block of a shot (shot.own.lightShadow): the lamp and what it does. x, y = its middle in 0..1 of the
 * picture, r = radius / 1920, k = strength 0..1; t and d = shares of the shot.
 *   { lamp: "oil", x: 0.7, y: 0.25, r: 0.65, k: 0.9, mask: "window", moves: [{ t: 0.4, d: 0.2, kind: "pass", from: "bus" }] }
 *
 * A move with x, y, r or k leaves the lamp there; `pass`, `flash`, `eclipse` and `gutter` give it back. Several shades say
 * whose shadow is seen, where and how big, and when it comes: { t: 0.1, d: 0.4, who: "tom", on: "wall", from: 1.8, to: 1.1 }.
 */
export type LightMove = { t: number; d: number; kind: "hold" | "rise" | "set" | "pass" | "swing" | "gutter" | "out" | "on" | "door" | "approach" | "sweep" | "eclipse" | "flash"; x?: number; y?: number; r?: number; k?: number; /** the thing it comes from */ from?: string };
export type LightPlan = { lamp: string; x: number; y: number; r: number; k: number; mask?: "none" | "door" | "window" | "blinds" | "arch" | "keyhole" | "leaves"; moves: LightMove[]; shades?: Shade[] };
/** a shadow that acts: size against its owner at the start and at the end; alone: its owner is not in the picture yet */
export type Shade = { t: number; d: number; who: string; on: "wall" | "floor" | "door"; from: number; to: number; alone?: boolean };
/** open: how wide a door of light stands, 0..1; flip: the picture is shown as its negative; hidden: how much of the lamp something covers */
export type LightNow = { x: number; y: number; r: number; k: number; open?: number; flip?: boolean; hidden?: number };
const KINDS: readonly string[] = ["hold", "rise", "set", "pass", "swing", "gutter", "out", "on", "door", "approach", "sweep", "eclipse", "flash"], MASKS: readonly string[] = ["none", "door", "window", "blinds", "arch", "keyhole", "leaves"];
const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
/** Lenient: a damaged move is left out; null when it is no light plan. Never throws. */
export function readLightPlan(raw: unknown): LightPlan | null {
  const r = raw as LightPlan | null;
  if (!r || typeof r !== "object" || typeof r.lamp !== "string" || ![r.x, r.y, r.r, r.k].every(fin)) return null;
  const moves = (Array.isArray(r.moves) ? r.moves : []).filter((m) => m && typeof m === "object" && fin(m.t) && fin(m.d) && KINDS.includes(m.kind) && [m.x, m.y, m.r, m.k].every((v) => v === undefined || fin(v)));
  const shades = (Array.isArray(r.shades) ? r.shades : []).filter((q) => q && typeof q === "object" && typeof q.who === "string" && [q.t, q.d, q.from, q.to].every(fin) && ["wall", "floor", "door"].includes(q.on));
  return { lamp: r.lamp, x: r.x, y: r.y, r: r.r, k: r.k, ...(MASKS.includes(r.mask!) ? { mask: r.mask } : {}), moves: [...moves].sort((a, b) => a.t - b.t), ...(shades.length ? { shades } : {}) };
}
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u, soft = (u: number) => { const q = clamp(u); return q * q * (3 - 2 * q); };
/** a number -1..1 that wanders smoothly and is the same for the same seed and place */
const wander = (seed: number, x: number): number => { const n = (i: number) => { let h = Math.imul(i | 0, 374761393) ^ Math.imul(seed | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1; }, i = Math.floor(x); return mix(n(i), n(i + 1), soft(x - i)); };
/** what the light never does: leave the picture black for longer than this, seconds. A slit of it stays */
export const DARK = 0.8, SLIT = 0.06;
/**
 * The lamp at t (share of the shot); seed for a flame's flicker; sec = the shot's length. Pure, so any frame can be drawn alone.
 */
export function lightAt(p: LightPlan, t: number, seed: number, sec = 4): LightNow {
  let x = p.x, y = p.y, r = p.r, k = p.k, open = p.mask === "door" ? 1 : undefined, flip = false, hidden = 0; const s = t * sec;
  for (const m of p.moves) {
    const a = m.t * sec, d = Math.max(1 / 30, m.d * sec), u = (s - a) / d, on = u >= 0, e = soft(u), live = u >= 0 && u < 1, to = (v: number | undefined, d0: number) => (v === undefined ? d0 : v);
    if (m.kind === "door") open = on ? e : 0;
    if (!on) continue;
    switch (m.kind) {
      case "hold": break;
      case "rise": y = mix(y, to(m.y, y - 0.2), e); x = mix(x, to(m.x, x), e); r = mix(r, to(m.r, r), e); k = mix(k, to(m.k, k), e); break;
      case "set": y = mix(y, to(m.y, y + 0.2), e); x = mix(x, to(m.x, x), e); r = mix(r, to(m.r, r), e); k = mix(k, to(m.k, k), e); break;
      case "approach": case "door": x = mix(x, to(m.x, x), e); y = mix(y, to(m.y, y), e); r = mix(r, to(m.r, r), e); k = mix(k, to(m.k, k), e); break;
      // headlights: from one side to the other and gone
      case "pass": if (live) { const q = clamp(u); x = mix(to(m.x, -0.2), 1 - to(m.x, -0.2), q); y = to(m.y, 0.5); r = mix(0.05, to(m.r, 0.22), q); k = Math.max(k, to(m.k, 1)); } break;
      // a hanging bulb: 2.6 s a swing, dying down over 8 s
      case "swing": { const q = s - a; x += Math.sin((q / 2.6) * Math.PI * 2) * mix(0.09, 0.03, clamp(q / 8)); break; }
      case "gutter": if (live) { const f = s * 30; k *= 1 - 0.1 * Math.abs(wander(seed, f / 3)) - 0.06 * Math.abs(wander(seed + 7, f / 11)); for (const at of [0.35 + 0.2 * wander(seed, 91), 0.8]) if (Math.abs(s - a - at * d) < 0.05) k = Math.min(k, 0.45 * p.k); } break;
      case "out": k = mix(k, to(m.k, SLIT), clamp((s - a) / 0.2)); break;
      case "on": k = mix(k, to(m.k, p.k), clamp((s - a) / Math.min(0.33, d))); x = to(m.x, x); y = to(m.y, y); r = to(m.r, r); break;
      // a torch or a lighthouse
      case "sweep": x = mix(x, to(m.x, 1 - x), e); break;
      // something passes before the lamp: only its edge is lit
      case "eclipse": if (live) hidden = soft(Math.min(u, 1 - u) * 4); break;
      // two frames, three frames, one frame, and never more in two seconds
      case "flash": { const f = Math.floor((s - a) * 30 + 1e-6); flip = (f >= 0 && f < 2) || f === 5; if (f < 6) k = Math.max(k, 1); break; }
    }
  }
  return { x, y, r: Math.max(0.02, r), k: clamp(k, SLIT, 1), ...(open !== undefined ? { open } : {}), ...(flip ? { flip } : {}), ...(hidden ? { hidden } : {}) };
}
/** the shadow on the ground of somebody `tall` px high whose feet are at (x, y), all in px of a 1080 x 1920 picture; horizon: 0..1 */
export function groundShadow(l: LightNow, x: number, tall: number, horizon = 0.62): { dx: number; len: number; from: number; to: number } {
  const high = clamp((horizon - l.y) / Math.max(0.1, horizon)), len = tall * clamp(0.35 + 1.5 * (1 - high), 0.35, 1.9); return { dx: ((x - l.x * 1080) / 900) * len, len, from: 0.62 * l.k, to: 0.15 * l.k };
}
/** near: 0 at the wall .. 1 at the lamp: how much bigger the shadow is than its owner, and how soft its edge, px */
export const wallShadow = (near: number): { size: number; edge: number } => ({ size: 1 + 1.4 * clamp(near), edge: 3 + 14 * clamp(near) });
export function shadeAt(q: Shade, t: number): { size: number; k: number } | null { if (t < q.t || t > q.t + q.d) return null; const u = (t - q.t) / Math.max(1e-6, q.d); return { size: mix(q.from, q.to, soft(u)), k: soft(Math.min(1, u * 5)) }; }
