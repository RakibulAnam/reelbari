import { EASES, type Curve, type CurveKey, type Ease, type Keyed } from "./types";

/**
 * The curves core (A7): any number in a shot can change within it. A curve is a list of keys [{t, v, ease}] over
 * the shot's own time (0..1); between two keys the value moves with the ease of the key it is heading to. Before
 * the first key it is the first value, after the last key the last value. Pure numbers and closed form (T1), so a
 * frame always plays the same, whichever frame was played before it.
 */

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** how far along (0..1) a move is, shaped by its ease */
export function eased(u: number, ease: Ease | undefined): number {
  const t = clamp01(u);
  switch (ease) {
    case "in": return t * t * t;
    case "out": return 1 - Math.pow(1 - t, 3);
    case "inOut": return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case "hold": return t >= 1 ? 1 : 0;
    case "back": { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
    default: return t;
  }
}

/** The value of a curve at shot time t. An empty curve is `fallback`; `step` holds each key until the next. */
export function curveAt(keys0: readonly CurveKey[] | undefined, t: number, fallback = 0, step = false): number {
  if (!Array.isArray(keys0) || !keys0.length) return fallback;
  // a stored curve is trusted only as far as it is well formed: anything else in it is skipped
  const keys = keys0.every((k) => k && Number.isFinite(k.t) && Number.isFinite(k.v)) ? keys0 : keys0.filter((k) => k && Number.isFinite(k.t) && Number.isFinite(k.v));
  if (!keys.length) return fallback;
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    if (t > b.t) continue;
    const a = keys[i - 1];
    if (step) return t >= b.t ? b.v : a.v;
    const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 1;
    return a.v + (b.v - a.v) * eased(u, b.ease);
  }
  return keys[keys.length - 1].v;
}

/** A number that may be fixed or keyed, at shot time t. Anything that is neither is `fallback`. */
export function valueAt(k: Keyed | undefined | null, t: number, fallback: number): number {
  if (typeof k === "number") return Number.isFinite(k) ? k : fallback;
  if (Array.isArray(k)) return curveAt(k, t, fallback);
  return fallback;
}

/** Every curve of a shot at shot time t, as "target.param" → value (the last curve on a pair wins). */
export function curvesAt(curves: readonly Curve[] | undefined, t: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!Array.isArray(curves)) return out;
  for (const c of curves) {
    if (!c || typeof c.target !== "string" || typeof c.param !== "string" || !Array.isArray(c.keys) || !c.keys.length) continue;
    const v = curveAt(c.keys, t, 0, !!c.step);
    if (Number.isFinite(v)) out[`${c.target}.${c.param}`] = v;
  }
  return out;
}

/** The curve values for one target ("shot", an actor id, a piece id), as param → value. */
export function curvesFor(values: Record<string, number>, target: string): Record<string, number> {
  const out: Record<string, number> = {};
  const pre = target + ".";
  for (const k in values) if (k.startsWith(pre)) out[k.slice(pre.length)] = values[k];
  return out;
}

// ───────────── lenient reading (used by the validator) ─────────────
const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };

/**
 * Reads curve keys the way a director might write them: [{t, v, ease}], [{t, value}], [[t, v], ...] or
 * {"0": 17, "1": 19}. Times are clamped to 0..1 and sorted; values to [lo, hi]; at most `max` keys. Returns
 * undefined when nothing usable is left, so a bad curve is dropped, never thrown.
 */
export function readKeys(raw: unknown, lo: number, hi: number, max = 12): CurveKey[] | undefined {
  let list: unknown[] = [];
  if (Array.isArray(raw)) list = raw;
  else if (raw && typeof raw === "object") list = Object.entries(raw as Record<string, unknown>).map(([t, v]) => ({ t, v }));
  const keys: CurveKey[] = [];
  for (const k of list) {
    const o: Record<string, unknown> | null = Array.isArray(k) ? { t: k[0], v: k[1], ease: k[2] } : k && typeof k === "object" ? (k as Record<string, unknown>) : null;
    if (!o) continue;
    const t = num(o.t ?? o.at), v = num(o.v ?? o.value);
    if (t === undefined || v === undefined) continue;
    const e = typeof o.ease === "string" && (EASES as readonly string[]).includes(o.ease) ? (o.ease as Ease) : undefined;
    keys.push({ t: clamp01(t), v: Math.max(lo, Math.min(hi, v)), ...(e && e !== "linear" ? { ease: e } : {}) });
  }
  keys.sort((a, b) => a.t - b.t);
  // two keys at the same moment: the later one written wins
  const out = keys.filter((k, i) => i === keys.length - 1 || keys[i + 1].t !== k.t).slice(0, max);
  return out.length ? out : undefined;
}

/** A number or a curve, clamped to [lo, hi]. */
export function readKeyed(raw: unknown, lo: number, hi: number): Keyed | undefined {
  const n = num(raw);
  if (n !== undefined) return Math.max(lo, Math.min(hi, n));
  return readKeys(raw, lo, hi);
}
