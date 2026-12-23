import type { Thing, ThingPart } from "../schema";

/**
 * PARTS THAT BEHAVE ON THEIR OWN. A part of a thing can carry a `move`: a fan's blade goes round, a lid swings up, a
 * drawer slides out, a clock's hand turns, a wrapping comes off, a door shows its other side. Here that is worked out
 * for one moment and the parts are put where they are then, as an ordinary thing: every 2D style draws it with its own
 * hand and knows nothing of movement. The 3D styles keep the still form and turn each moving part of it (`movedFrom`).
 */
export const MOVE_KINDS = ["spin", "orbit", "swing", "slide", "beat", "hinge", "peel", "show", "hide"] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];
/** what of the thing's state drives it: running or not, how far open, which side of it is seen */
export type MoveBy = "on" | "open" | "side";
export type PartMove = {
  /** spin: round in the plane we see (a wheel, a clock hand); orbit: round an upright pole, seen a little from below (a ceiling fan's blade); swing: turns by `amount` as it opens; slide: goes `dx`, `dy` as it opens; beat: to and fro for ever; hinge: opens like a door or a book, about an upright edge at `x`; peel: comes off as it opens; show / hide: is there only when open / only when shut */
  k: MoveKind;
  /** the point it turns about, on the 100 x 100 canvas */
  x: number; y: number;
  by?: MoveBy;
  /** swing, beat: degrees; spin, orbit: the degrees it starts at */
  amount?: number;
  /** spin, orbit: turns a second; beat: beats a second */
  rate?: number;
  dx?: number; dy?: number;
  /** it does not listen: this one keeps going when the thing is switched off */
  own?: boolean;
  /** it is not there at all while this is on: a handle that is only on one side of a door that opens */
  off?: MoveBy;
};
export type MoveState = { on: number; open: number; side: number; /** seconds it has been running, slowing down and all */ run: number; sec: number };
export const AT_REST: MoveState = { on: 1, open: 0, side: 0, run: 0, sec: 0 };

const num = (v: unknown, lo: number, hi: number, d?: number): number | undefined => { const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
/** a move from whatever a model wrote; undefined when it is none. Never throws. */
export function readMove(raw: unknown): PartMove | undefined {
  const o = typeof raw === "string" ? { k: raw } : raw; if (!o || typeof o !== "object" || Array.isArray(o)) return undefined;
  const r = o as Record<string, unknown>, k = String(r.k ?? r.kind ?? r.type ?? "").trim().toLowerCase() as MoveKind; if (!MOVE_KINDS.includes(k)) return undefined;
  const by = String(r.by ?? "").toLowerCase(), x = num(r.x ?? r.px, -20, 120), y = num(r.y ?? r.py, -20, 120), out: PartMove = { k, x: x ?? NaN, y: y ?? NaN };
  if (by === "on" || by === "open" || by === "side") out.by = by;
  for (const [n, lo, hi] of [["amount", -360, 360], ["rate", -6, 6], ["dx", -120, 120], ["dy", -120, 120]] as const) { const v = num(r[n], lo, hi); if (v !== undefined) out[n] = v; }
  if (r.off === "on" || r.off === "open" || r.off === "side") out.off = r.off;
  if (r.own === true || r.own === "true") out.own = true;
  return out;
}
export const hasMoves = (th: Pick<Thing, "parts"> | undefined): boolean => !!th?.parts?.some((p) => p.move);

const RAD = Math.PI / 180, clamp = (v: number) => Math.max(0, Math.min(1, v)), ease = (v: number) => { const u = clamp(v); return u * u * (3 - 2 * u); };
/** where a part turns: what was written, else its own middle */
const pivot = (m: PartMove, p: ThingPart) => ({ x: Number.isFinite(m.x) ? m.x : p.x, y: Number.isFinite(m.y) ? m.y : p.y });
export type Turned = { x: number; y: number; /** degrees, clockwise as seen */ rot: number; dx: number; dy: number; /** orbit: degrees round the pole */ round?: number; /** hinge: degrees it stands open */ door?: number; gone: boolean; op: number };
/** what a part is doing at this moment */
export function turnedBy(m: PartMove, p: ThingPart, s: MoveState): Turned {
  if (m.off && s[m.off] > 0.5) return { ...pivot(m, p), rot: 0, dx: 0, dy: 0, gone: true, op: 0 };
  const c = pivot(m, p), v = m.by === "side" ? s.side : m.by === "on" ? s.on : s.open, still = { ...c, rot: 0, dx: 0, dy: 0, gone: false, op: 1 }, run = m.own ? s.sec : s.run;
  switch (m.k) {
    case "spin": return { ...still, rot: (m.amount ?? 0) + run * (m.rate ?? 0.5) * 360 };
    case "orbit": return { ...still, round: (m.amount ?? 0) + run * (m.rate ?? 0.6) * 360 };
    case "beat": return { ...still, rot: Math.sin((m.own || s.on > 0.5 ? s.sec : 0) * (m.rate ?? 1) * Math.PI * 2) * (m.amount ?? 16) };
    case "swing": return { ...still, rot: ease(v) * (m.amount ?? -70) };
    case "hinge": return { ...still, door: ease(v) * (m.amount ?? 72) };
    case "slide": return { ...still, dx: ease(v) * (m.dx ?? 0), dy: ease(v) * (m.dy ?? 0) };
    // paper torn off: it goes down and away, and is gone
    case "peel": { const u = clamp(v); return { ...still, rot: u * (m.amount ?? 34), dx: u * (m.dx ?? 26), dy: u * u * (m.dy ?? 60), gone: u > 0.97, op: 1 - Math.max(0, u - 0.6) * 2.4 }; }
    case "show": return { ...still, gone: v < 0.5 };
    default: return { ...still, gone: v >= 0.5 };
  }
}
/** how flat a circle round the pole looks from where we stand */
const FLAT = 0.3;
const from = new WeakMap<Thing, { still: Thing; s: MoveState }>();
/** the still thing a moved one was made of, and its moment */
export const movedFrom = (th: Thing) => from.get(th);
/** a part painted inside the one before it goes where that one goes */
export function movesOf(parts: readonly ThingPart[]): (PartMove | undefined)[] { let lead: PartMove | undefined; return parts.map((p) => { if (!p.clip) lead = p.move; return p.move ?? (p.clip ? lead : undefined); }); }
export function movedThing(th: Thing, s: MoveState): Thing {
  if (!hasMoves(th)) return th;
  const moves = movesOf(th.parts), parts = th.parts.flatMap((p, i) => {
    const m = moves[i]; if (!m) return [p]; const lead = p.clip ? th.parts.slice(0, i).reverse().find((q) => !q.clip) ?? p : p, q = turnedBy(m, lead, s); if (q.gone) return [];
    if (q.round !== undefined) {
      // it lies along the pole's right hand in the drawing: put round the pole, long when it is seen from the side and short when it points at us
      const a = q.round * RAD, ux = Math.cos(a), uy = Math.sin(a) * FLAT, k = Math.hypot(ux, uy), d = p.x - q.x;
      return [{ ...p, x: q.x + d * ux, y: q.y + d * uy + (p.y - q.y), w: Math.max(p.h * 0.6, p.w * k), h: p.h * (0.5 + 0.5 * Math.abs(Math.sin(a))), rot: Math.atan2(uy, ux) / RAD }];
    }
    // a door on its hinge: narrower the further it stands open, and its free edge a little lower, as it comes towards us
    if (q.door !== undefined) { const k = Math.max(0.12, Math.cos(q.door * RAD)), d = p.x - q.x; return [{ ...p, x: q.x + d * k, y: p.y + Math.abs(d) * Math.sin(q.door * RAD) * 0.06, w: Math.max(0.8, p.w * k) }]; }
    const a = q.rot * RAD, x = p.x - q.x, y = p.y - q.y;
    return [{ ...p, x: q.x + x * Math.cos(a) - y * Math.sin(a) + q.dx, y: q.y + x * Math.sin(a) + y * Math.cos(a) + q.dy, rot: (p.rot ?? 0) + q.rot, opacity: Math.max(0.1, (p.opacity ?? 1) * q.op) }];
  });
  const out = { ...th, parts } as Thing; from.set(out, { still: th, s }); return out;
}

export type StateKey = { f: number; on?: number; open?: number; side?: number; over?: number };
/** a thing's state at frame g from its keys: what runs slows down over a second when it is switched off, it does not freeze */
export function stateAt(keys: readonly StateKey[], g: number, fps: number): MoveState {
  const out: MoveState = { on: 1, open: 0, side: 0, run: 0, sec: g / fps }, sorted = [...keys].sort((a, b) => a.f - b.f), TAU = 0.45;
  for (const n of ["open", "side"] as const) for (const k of sorted) if (k[n] !== undefined && g >= k.f) out[n] = out[n] + (k[n]! - out[n]) * ease((g - k.f) / Math.max(1, (k.over ?? 0.35) * fps));
  let speed = 1, goal = 1, at = 0; const on = sorted.filter((k) => k.on !== undefined); if (on[0] && on[0].f <= 0) { speed = goal = on[0].on!; }
  const go = (to: number) => { const dt = Math.max(0, to - at); out.run += goal * dt + (speed - goal) * TAU * (1 - Math.exp(-dt / TAU)); speed = goal + (speed - goal) * Math.exp(-dt / TAU); at = Math.max(at, to); };
  for (const k of on) { if (k.f > g) break; go(k.f / fps); goal = k.on!; }
  go(g / fps); out.on = goal; return out;
}
