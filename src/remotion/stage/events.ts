import type { Curve, CurveKey, Keyed, Shot, ShotEvent } from "./types";
import { curveAt, eased, valueAt } from "./curves";
import { noise, rand } from "./seed";
import { BASE, FLOOR, H, W, type Layout } from "./catalog";

/**
 * CHANGE INSIDE A SHOT, the 2D half (MASTER item 28 part 1, A7): what a prop or a place becomes while the shot plays.
 *
 * Two families, both pure numbers (no drawing; eventsview.tsx draws them) and closed form (T1): the state at a frame
 * depends only on that frame, the shot's seed and the plan, never on the frame drawn before it.
 *
 *  - PROP STATES, read from ordinary curves (types.ts `Curve`) on a piece's parameter:
 *      fill       0..1   a glass filling, a kolshi emptying (with a slosh while the level moves, and a pour)
 *      count      0..N   five mangoes become two as they are eaten; the top one lifts and fades as it goes
 *      condition  0..1   clean → dirty, whole → cracked, fresh → rotten: a stain that SPREADS from a seeded spot
 *      cut        0..1   a fruit cut in half, paper torn, a rope cut: the line runs across, then the halves part
 *    The contract keeps any parameter on a piece (contract.ts RANGE: unknown params within ±10000), so these need no
 *    contract change: `{ "target": "glass1", "param": "fill", "keys": [[0, 0.1], [1, 0.9]] }`.
 *
 *  - 2D EVENTS, from `shot.events` (types.ts ShotEvent): collapse (a wall or a hut falls in pieces), grow (a seed
 *    becomes a plant, a sapling a banyan), timelapse (the sun arcs, shadows sweep, a building rises), transform_set
 *    (the day market becomes the empty night street, a room gets decorated) and erode (the riverbank breaks into the
 *    river: a Bangla P1 beat). Each one is a plan made once from the seed (the shards of a wall are cut before it
 *    falls, never at random per frame) and a state at shot time t.
 *
 * Impacts go on the contact bus: `eventContacts` lists the frames where a shard lands, a chunk of bank hits the water
 * or the halves of a cut fruit drop, in the shape contact.ts pushes, so the thud and the dust land on the frame the
 * picture shows. Nothing here is used by a shot that has no such curve or event: old reels play exactly as before.
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const r1 = (v: number) => Math.round(v * 10) / 10;
export type Pt = { x: number; y: number };
/** a box on the stage (1080 × 1920 stage px): top-left corner, width and height */
export type PieceBox = { x: number; y: number; w: number; h: number };

// ═════════════════════════════ where a piece is ═════════════════════════════

/**
 * The box a set piece fills on the stage, for the events that act on it. Pieces are drawn upward from the floor
 * line (pieces.tsx draws in negative y), so a standing piece's box sits on FLOOR; a tall one (a hut, a tree, a
 * building) reaches ~780 px up; a wall piece hangs round its `wallY`; a rug lies on the floor in front.
 * Null when the layout has no such piece.
 */
export function pieceBox(layout: Pick<Layout, "placed"> | null | undefined, id: string): PieceBox | null {
  const p = layout?.placed?.find((q) => q.id === id);
  if (!p) return null;
  const w = fin(p.w, 300), x = fin(p.x, 0), def = p.def;
  if (def?.row === "wall") { const cy = fin(def.wallY, 500), h = Math.min(520, w * 0.85); return { x, y: cy - h / 2, w, h }; }
  if (def?.row === "floor") return { x, y: FLOOR + 40, w, h: Math.min(BASE + 200, 360) };
  const h = def?.tall ? (p.kind === "tree" ? 900 : 780) : Math.max(120, Math.min(700, -2 * fin(def?.mark?.dy, -120) + 60));
  return { x, y: FLOOR - h, w, h };
}

/** how far through an event's own span [t, t + d] the shot is at time t (0 before, 1 after) */
export function spanOf(ev: { t: number; d?: number }, t: number): number {
  const d = Math.max(0.02, fin(ev.d, 0.3));
  return clamp((fin(t, 0) - fin(ev.t, 0)) / d);
}

// ═════════════════════════════ prop states from curves ═════════════════════════════

/** the piece parameters this file reads (any other parameter is the piece's own business) */
export const PROP_STATE_PARAMS = ["fill", "count", "condition", "cut"] as const;
export type PropStateParam = (typeof PROP_STATE_PARAMS)[number];

/** The curves of a shot on one piece's state parameters, as param → curve (the last one written wins). */
export function propCurves(curves: readonly Curve[] | undefined, id: string): Partial<Record<PropStateParam, Curve>> {
  const out: Partial<Record<PropStateParam, Curve>> = {};
  if (!Array.isArray(curves)) return out;
  for (const c of curves) if (c && c.target === id && (PROP_STATE_PARAMS as readonly string[]).includes(c.param) && Array.isArray(c.keys) && c.keys.length) out[c.param as PropStateParam] = c;
  return out;
}

// ── fill ──
export type FillNow = {
  /** 0 empty .. 1 full */
  level: number;
  /** level per second (+ filling, − emptying) */
  rate: number;
  /** 0..1: how much the surface sloshes (it moves while the level changes and settles after) */
  slosh: number;
  /** a stream is pouring in (filling) or out (emptying) */
  pour: "in" | "out" | null;
};
/**
 * A container's fill at shot time t (`sec` is the shot length, so the rate is per second). A fixed number is a
 * still level. The slosh is the level's recent movement (a short look back), so it settles by itself when the
 * curve stops: closed form, no state carried between frames.
 */
export function fillAt(k: Keyed | undefined, t: number, sec = 4): FillNow {
  const at = (u: number) => clamp(valueAt(k, clamp(u), 0));
  const level = at(t);
  if (!Array.isArray(k)) return { level, rate: 0, slosh: 0, pour: null };
  const s = Math.max(0.1, fin(sec, 4)), e = 0.12 / s;
  const rate = (at(t + e * 0.5) - at(t - e * 0.5)) / (e * s);
  // the surface remembers the last ~0.4 s of movement: still sloshing just after the pour stops
  let moved = 0;
  for (let i = 1; i <= 4; i++) moved = Math.max(moved, Math.abs(at(t - (i * 0.1) / s) - at(t - ((i - 1) * 0.1) / s)) * (1 - (i - 1) * 0.2));
  return { level, rate, slosh: clamp(moved * 18 + Math.abs(rate) * 0.6), pour: rate > 0.04 ? "in" : rate < -0.04 ? "out" : null };
}

// ── count ──
export const COUNT_KINDS = ["mango", "fish", "roti", "egg", "banana", "litchi", "book", "coin", "paper", "sweet", "pitha", "brick"] as const;
export type CountKind = (typeof COUNT_KINDS)[number];
/** one thing in a pile, in the pile's own frame: (0, 0) is the middle of its base, y goes up as negative */
export type PileItem = { x: number; y: number; r: number; rot: number; tint: number };
export type CountNow = {
  /** how many are still there (the leaving one included while it goes) */
  n: number;
  /** the pile, bottom first; items[i] is shown when i < n */
  items: PileItem[];
  /** the top one on its way out: its index and how far gone (0..1: it lifts, tilts and fades) */
  leaving: { i: number; k: number } | null;
};
/** how big each kind sits in a pile, in px (before the pile's own scale) */
const ITEM_R: Record<CountKind, number> = { mango: 34, fish: 40, roti: 44, egg: 24, banana: 40, litchi: 18, book: 46, coin: 16, paper: 48, sweet: 22, pitha: 30, brick: 36 };
/** flat things stack in a column; round things pile in a pyramid */
const STACKS = new Set<CountKind>(["roti", "book", "coin", "paper", "brick"]);
export const countKind = (v: unknown): CountKind => (COUNT_KINDS as readonly string[]).includes(String(v)) ? (v as CountKind) : "mango";

/**
 * A seeded pile of `max` things (≤ 24): round things (mangoes, eggs, litchis) in a loose pyramid, flat ones (roti,
 * books, coins) in a leaning column. The same seed always gives the same pile; a different seed a different one,
 * so two reels with a plate of mangoes do not show the same plate.
 */
export function pileOf(kind: CountKind, max: number, seed: number): PileItem[] {
  const n = Math.max(0, Math.min(24, Math.round(fin(max, 5)))), r = ITEM_R[kind] ?? 30;
  const out: PileItem[] = [];
  if (STACKS.has(kind)) {
    const step = kind === "coin" ? 6 : kind === "roti" ? 9 : kind === "paper" ? 5 : kind === "brick" ? 34 : 22;
    for (let i = 0; i < n; i++) out.push({ x: r1((rand(seed, `pile.${i}.x`) - 0.5) * r * 0.35), y: r1(-i * step - step / 2), r, rot: r1((rand(seed, `pile.${i}.rot`) - 0.5) * 10), tint: rand(seed, `pile.${i}.tint`) });
    return out;
  }
  // a pyramid: the bottom row holds `base`, each row one fewer, in the gaps of the row below
  const base = Math.max(1, Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2));
  let row = 0, placed = 0;
  while (placed < n) {
    const cap = Math.max(1, base - row), here = Math.min(cap, n - placed);
    for (let c = 0; c < here; c++) {
      const i = placed + c;
      out.push({ x: r1((c - (here - 1) / 2) * r * 1.75 + (rand(seed, `pile.${i}.x`) - 0.5) * r * 0.4), y: r1(-r * 0.85 - row * r * 1.45 + (rand(seed, `pile.${i}.y`) - 0.5) * r * 0.2), r: r1(r * (0.88 + rand(seed, `pile.${i}.r`) * 0.24)), rot: r1((rand(seed, `pile.${i}.rot`) - 0.5) * 50), tint: rand(seed, `pile.${i}.tint`) });
    }
    placed += here; row++;
  }
  return out;
}

/** how long (shot time) one thing takes to leave the pile when the count steps down */
const LEAVE = 0.07;
/**
 * The count at shot time t. A smooth curve counts down continuously: the top thing leaves as the value passes
 * through it. A `step` curve holds each count; the thing removed at a step still takes LEAVE to go, so a step
 * never makes a mango vanish in one frame.
 */
export function countAt(k: Keyed | undefined, t: number, opts: { step?: boolean; max?: number; kind?: unknown; seed?: number } = {}): CountNow {
  const keys = Array.isArray(k) ? (k as CurveKey[]) : null;
  const top = Math.max(0, Math.min(24, Math.round(fin(opts.max, keys ? Math.max(0, ...keys.map((q) => fin(q.v, 0))) : fin(k, 5)))));
  const items = pileOf(countKind(opts.kind), top, fin(opts.seed, 1));
  const v = clamp(keys ? curveAt(keys, t, top, !!opts.step) : fin(k, top), 0, top);
  if (opts.step && keys) {
    // the newest step down at or before t: the thing it took is still on its way for LEAVE
    let last: { t: number; from: number; to: number } | null = null;
    for (let i = 1; i < keys.length; i++) if (keys[i].t <= t && keys[i].v < keys[i - 1].v) last = { t: keys[i].t, from: keys[i - 1].v, to: keys[i].v };
    const n = Math.round(v);
    if (last && t - last.t < LEAVE && Math.round(last.to) === n) return { n: Math.min(top, n + 1), items, leaving: { i: n, k: clamp((t - last.t) / LEAVE) } };
    return { n, items, leaving: null };
  }
  const n = Math.ceil(v - 1e-6), frac = n - v;
  return { n, items, leaving: frac > 0.001 && n > 0 ? { i: n - 1, k: clamp(frac) } : null };
}

// ── condition ──
export const CONDITION_KINDS = ["dirt", "crack", "rot", "rust", "wet", "stain", "wear"] as const;
export type ConditionKind = (typeof CONDITION_KINDS)[number];
export const conditionKind = (v: unknown): ConditionKind => (CONDITION_KINDS as readonly string[]).includes(String(v)) ? (v as ConditionKind) : "dirt";
export type ConditionNow = {
  k: number; kind: ConditionKind;
  /** blotches (dirt, rot, rust, wet, stain, wear): in the box's own 0..1 frame, `a` 0..1 how far grown */
  marks: { x: number; y: number; r: number; a: number }[];
  /** crack segments in the 0..1 frame, each drawn as far as `a` along it */
  cracks: { x0: number; y0: number; x1: number; y1: number; a: number; w: number }[];
};
/**
 * The condition of a prop at amount k (0 clean or whole, 1 ruined), as marks that SPREAD outward from a seeded
 * spot (MASTER A7: "a mask that spreads, so cracks and rot grow outward rather than fading uniformly"). Every
 * mark has its own threshold: nearer the origin it appears earlier. The plan depends only on the seed.
 */
export function conditionAt(k: unknown, kind0: unknown, seed: number): ConditionNow {
  const amt = clamp(fin(k, 0)), kind = conditionKind(kind0);
  const ox = 0.25 + rand(seed, "cond.ox") * 0.5, oy = 0.25 + rand(seed, "cond.oy") * 0.5;
  const marks: ConditionNow["marks"] = [], cracks: ConditionNow["cracks"] = [];
  if (kind === "crack") {
    // a branching crack: three arms from the origin, each a jagged walk; segments further along open later
    for (let arm = 0; arm < 3; arm++) {
      let x = ox, y = oy, ang = (arm / 3) * Math.PI * 2 + rand(seed, `cr.${arm}`) * 1.2;
      for (let s = 0; s < 6; s++) {
        ang += (rand(seed, `cr.${arm}.${s}`) - 0.5) * 1.1;
        const len = 0.07 + rand(seed, `cr.${arm}.${s}.l`) * 0.06;
        const x1 = clamp(x + Math.cos(ang) * len, 0.02, 0.98), y1 = clamp(y + Math.sin(ang) * len, 0.02, 0.98);
        const th = (s / 6) * 0.85 + arm * 0.04;
        const a = clamp((amt - th) / 0.16);
        if (a > 0) cracks.push({ x0: r1(x * 1000) / 1000, y0: r1(y * 1000) / 1000, x1: r1(x1 * 1000) / 1000, y1: r1(y1 * 1000) / 1000, a, w: 1 - s / 8 });
        // a little side branch now and then
        if (s > 0 && rand(seed, `cr.${arm}.${s}.b`) > 0.6) {
          const ba = ang + (rand(seed, `cr.${arm}.${s}.bd`) > 0.5 ? 1 : -1) * 0.9, bl = len * 0.6;
          const bb = clamp((amt - th - 0.08) / 0.14);
          if (bb > 0) cracks.push({ x0: x1, y0: y1, x1: clamp(x1 + Math.cos(ba) * bl), y1: clamp(y1 + Math.sin(ba) * bl), a: bb, w: 0.45 });
        }
        x = x1; y = y1;
      }
    }
    return { k: amt, kind, marks, cracks };
  }
  const n = kind === "wear" ? 10 : 14;
  for (let i = 0; i < n; i++) {
    // the first mark sits on the origin and starts at once; the rest start later the further out they are
    const x = i ? rand(seed, `cm.${i}.x`) : ox, y = i ? rand(seed, `cm.${i}.y`) : oy;
    const dist = Math.hypot(x - ox, y - oy) / 0.9;
    const th = i ? clamp(dist * 0.7 + rand(seed, `cm.${i}.j`) * 0.12) : 0;
    const a = clamp((amt - th) / 0.22);
    if (a > 0) marks.push({ x: r1(x * 1000) / 1000, y: r1(y * 1000) / 1000, r: 0.05 + rand(seed, `cm.${i}.r`) * (kind === "wet" ? 0.14 : 0.09), a });
  }
  return { k: amt, kind, marks, cracks };
}

// ── cut ──
export const CUT_KINDS = ["fruit", "paper", "rope", "cloth", "bread", "wood"] as const;
export type CutKind = (typeof CUT_KINDS)[number];
export const cutKind = (v: unknown): CutKind => (CUT_KINDS as readonly string[]).includes(String(v)) ? (v as CutKind) : "fruit";
export type CutNow = {
  kind: CutKind;
  /** 0 whole .. 1 apart */
  p: number;
  phase: "whole" | "cutting" | "apart";
  /** how far the cut line has run across (0..1) */
  line: number;
  /** each half's move, in px for a box of the given size: the two halves part sideways (or drop, for a rope) */
  gap: number; drop: number; tilt: number;
  /** a torn edge: zig-zag offsets along the line (0..1 frame), seeded; a clean cut has none */
  jag: number[];
};
/** the part of `cut` that runs the line across; the rest parts the halves */
const CUT_LINE = 0.55;
/**
 * A cut at progress p (a fruit cut in half, paper torn, a rope cut). The line runs across first, then the halves
 * part: a fruit's halves fall open sideways, paper tears and pulls apart with a twist, a rope's ends drop.
 * `size` is the prop's size in px (gap and drop scale with it).
 */
export function cutAt(p0: unknown, kind0: unknown, seed: number, size = 120): CutNow {
  const p = clamp(fin(p0, 0)), kind = cutKind(kind0), s = Math.max(10, fin(size, 120));
  const line = clamp(p / CUT_LINE), part = eased(clamp((p - CUT_LINE) / (1 - CUT_LINE)), "out");
  const torn = kind === "paper" || kind === "cloth" || kind === "bread";
  const jag = torn ? Array.from({ length: 9 }, (_, i) => r1((rand(seed, `jag.${i}`) - 0.5) * (kind === "bread" ? 0.12 : 0.08) * 1000) / 1000) : [];
  const gap = kind === "rope" ? part * s * 0.12 : kind === "fruit" ? part * s * 0.28 : kind === "wood" ? part * s * 0.2 : part * s * 0.22;
  const drop = kind === "rope" ? part * s * 0.35 : kind === "fruit" ? part * s * 0.06 : 0;
  const tilt = kind === "fruit" ? part * 28 : kind === "rope" ? part * 70 : kind === "wood" ? part * 12 : part * 9;
  return { kind, p, phase: p <= 0 ? "whole" : p < CUT_LINE ? "cutting" : "apart", line, gap: r1(gap), drop: r1(drop), tilt: r1(tilt), jag };
}

// ═════════════════════════════ 2D events ═════════════════════════════

/** the events this file plays (handoff and the camera events belong to other files) */
export const EVENTS_2D = ["collapse", "grow", "timelapse", "transform_set", "erode"] as const;
type Ev<K extends ShotEvent["kind"]> = Extract<ShotEvent, { kind: K }>;
const G = 2600; // px / s², a cartoon gravity: things fall fast and read

// ── collapse ──
export type Shard = {
  /** the shard's outline before it falls (stage px) and its centre */
  poly: Pt[]; cx: number; cy: number; area: number;
  /** when it lets go (seconds after the event starts), its sideways speed and spin, where it comes to rest */
  delay: number; vx: number; spin: number; restY: number;
  /** seconds from letting go to landing */
  fall: number;
};
export type CollapsePlan = { box: PieceBox; shards: Shard[]; floorY: number };
/**
 * Cuts a piece's box into 8–16 shards ONCE, from the seed (MASTER A7: "pre-fracture once, not at render time"):
 * rows of slanted bands, each split by jittered cuts, so the pieces look broken rather than gridded. Shards lower
 * down let go first (the base gives), the top ones a moment later and further out.
 */
export function collapsePlan(box: PieceBox, seed: number, floorY = FLOOR + 30): CollapsePlan {
  const b = { x: fin(box.x, 0), y: fin(box.y, FLOOR - 400), w: Math.max(40, fin(box.w, 300)), h: Math.max(40, fin(box.h, 400)) };
  const rows = 3 + Math.floor(rand(seed, "col.rows") * 2);
  // row lines: y at the left edge and at the right edge (a slant), so bands are not level
  const ys: [number, number][] = [[b.y, b.y]];
  for (let r = 1; r < rows; r++) {
    const base = b.y + (b.h * r) / rows, sl = (rand(seed, `col.sl.${r}`) - 0.5) * b.h * 0.18;
    ys.push([base - sl, base + sl]);
  }
  ys.push([b.y + b.h, b.y + b.h]);
  const yAt = (r: number, u: number) => ys[r][0] + (ys[r][1] - ys[r][0]) * u;
  const shards: Shard[] = [];
  for (let r = 0; r < rows; r++) {
    const cols = 2 + Math.floor(rand(seed, `col.c.${r}`) * (b.w > 380 ? 3 : 2));
    // cut positions at the top and bottom of the band, jittered separately: the cuts lean
    const cut = (edge: "t" | "b") => [0, ...Array.from({ length: cols - 1 }, (_, c) => clamp((c + 1) / cols + ((rand(seed, `col.${edge}.${r}.${c}`) - 0.5) * 0.3) / cols, 0.05, 0.95)), 1];
    const top = cut("t"), bot = cut("b");
    for (let c = 0; c < cols; c++) {
      const poly: Pt[] = [
        { x: b.x + top[c] * b.w, y: yAt(r, top[c]) }, { x: b.x + top[c + 1] * b.w, y: yAt(r, top[c + 1]) },
        { x: b.x + bot[c + 1] * b.w, y: yAt(r + 1, bot[c + 1]) }, { x: b.x + bot[c] * b.w, y: yAt(r + 1, bot[c]) },
      ].map((q) => ({ x: r1(q.x), y: r1(q.y) }));
      const cx = poly.reduce((s, q) => s + q.x, 0) / 4, cy = poly.reduce((s, q) => s + q.y, 0) / 4;
      const area = Math.abs(poly.reduce((s, q, i) => { const n = poly[(i + 1) % 4]; return s + q.x * n.y - n.x * q.y; }, 0)) / 2;
      const i = shards.length, height = (b.y + b.h - cy) / b.h; // 0 at the base .. 1 at the top
      const out = (cx - (b.x + b.w / 2)) / (b.w / 2);
      const restY = floorY - 18 - rand(seed, `col.rest.${i}`) * Math.min(90, b.h * 0.14) - (1 - height) * 26;
      const delay = r1((0.04 + height * 0.22 + rand(seed, `col.d.${i}`) * 0.1) * 100) / 100;
      const drop = Math.max(4, restY - cy);
      shards.push({ poly, cx: r1(cx), cy: r1(cy), area: Math.round(area), delay, vx: r1(out * (90 + height * 260) + (rand(seed, `col.vx.${i}`) - 0.5) * 120), spin: r1((rand(seed, `col.sp.${i}`) - 0.5) * 260 + out * 120), restY: r1(restY), fall: Math.sqrt((2 * drop) / G) });
    }
  }
  return { box: b, shards, floorY };
}
export type ShardNow = { i: number; dx: number; dy: number; rot: number; landed: boolean };
export type CollapseNow = { p: number; started: boolean; shards: ShardNow[]; dust: { x: number; y: number; w: number; h: number; a: number } | null; shake: number };
/**
 * The collapse at shot time t (`sec` the shot's length in seconds). Each shard falls freely after its delay
 * (y = ½gτ², a sideways drift, a spin), lands on its rest line, bounces once and lies there. A dust front rises
 * from the base as the first shards hit and thins out, hiding the crude bits (A7).
 */
export function collapseAt(ev: { t: number; d?: number }, plan: CollapsePlan, t: number, sec = 4): CollapseNow {
  const s = Math.max(0.1, fin(sec, 4)), tau0 = (fin(t, 0) - fin(ev.t, 0)) * s;
  if (tau0 <= 0) return { p: 0, started: false, shards: plan.shards.map((_, i) => ({ i, dx: 0, dy: 0, rot: 0, landed: false })), dust: null, shake: 0 };
  let firstLand = Infinity, lastLand = 0;
  const shards = plan.shards.map((sh, i): ShardNow => {
    const tau = tau0 - sh.delay;
    const land = sh.delay + sh.fall;
    firstLand = Math.min(firstLand, land); lastLand = Math.max(lastLand, land);
    if (tau <= 0) return { i, dx: 0, dy: 0, rot: 0, landed: false };
    if (tau < sh.fall) return { i, dx: r1(sh.vx * tau), dy: r1(0.5 * G * tau * tau), rot: r1(sh.spin * tau), landed: false };
    // after landing: a small bounce that dies away, a little slide, and the shard lies still
    const after = tau - sh.fall, bounce = Math.abs(Math.sin(after * 14)) * Math.exp(-after * 9) * 22;
    return { i, dx: r1(sh.vx * sh.fall + sh.vx * 0.12 * (1 - Math.exp(-after * 6))), dy: r1(sh.restY - sh.cy - bounce), rot: r1(sh.spin * sh.fall), landed: true };
  });
  const sinceHit = tau0 - firstLand;
  const b = plan.box;
  const dust = sinceHit > -0.05 ? { x: r1(b.x + b.w / 2), y: plan.floorY, w: r1(b.w * (1.1 + clamp(sinceHit / 1.2) * 0.9)), h: r1(b.h * (0.25 + clamp(sinceHit / 0.9) * 0.55)), a: r1(clamp(1 - Math.max(0, sinceHit - 0.4) / 1.6) * clamp((sinceHit + 0.05) / 0.2) * 100) / 100 } : null;
  const shake = sinceHit >= 0 && sinceHit < 0.5 ? r1((1 - sinceHit / 0.5) * 100) / 100 : 0;
  return { p: clamp(tau0 / Math.max(0.1, lastLand + 0.6)), started: true, shards, dust, shake };
}

// ── grow ──
export const GROW_KINDS = ["plant", "tree", "banyan", "flower", "paddy", "bamboo"] as const;
export type GrowKind = (typeof GROW_KINDS)[number];
export const growKind = (v: unknown, pieceKind?: string): GrowKind => {
  const s = String(v ?? "").toLowerCase();
  if ((GROW_KINDS as readonly string[]).includes(s)) return s as GrowKind;
  if (/bot|banyan|ashwat/.test(s)) return "banyan";
  if (/dhan|rice|paddy/.test(s)) return "paddy";
  if (/bash|bamboo/.test(s)) return "bamboo";
  if (/flower|phul|rose|shapla|lotus/.test(s)) return "flower";
  if (/tree|gach|mango|jackfruit|coconut/.test(s)) return "tree";
  return pieceKind === "tree" ? "tree" : "plant";
};
/** a part of a growing plant: a stem or branch segment (from → to, width) or a leaf / bloom / clump, each with its reveal window */
export type GrowSeg = { x0: number; y0: number; x1: number; y1: number; w: number; th0: number; th1: number; root?: boolean };
export type GrowLeaf = { x: number; y: number; r: number; rot: number; th0: number; th1: number; kind: "leaf" | "clump" | "bloom" | "grain" };
export type GrowPlan = { kind: GrowKind; base: Pt; segs: GrowSeg[]; leaves: GrowLeaf[] };
/**
 * A plant's whole growth, planned from the seed: trunk first, then branches, then leaves (MASTER A7: "a part reveal,
 * trunk first, branches, leaves"). Coordinates are stage px; `box` is where it may grow (base at its bottom middle).
 */
export function growPlan(kind0: unknown, box: PieceBox, seed: number): GrowPlan {
  const kind = growKind(kind0);
  const b = { x: fin(box.x, 400), y: fin(box.y, FLOOR - 600), w: Math.max(60, fin(box.w, 300)), h: Math.max(60, fin(box.h, 600)) };
  const base = { x: r1(b.x + b.w / 2), y: r1(b.y + b.h) };
  const segs: GrowSeg[] = [], leaves: GrowLeaf[] = [];
  const R = (s: string) => rand(seed, `grow.${s}`);
  if (kind === "paddy" || kind === "bamboo") {
    const n = kind === "paddy" ? 9 : 4;
    for (let i = 0; i < n; i++) {
      const lean = (i - (n - 1) / 2) * (kind === "paddy" ? 0.12 : 0.05) + (R(`c${i}`) - 0.5) * 0.08, tall = b.h * (0.7 + R(`h${i}`) * 0.3);
      const th = (i / n) * 0.25;
      const pieces = kind === "bamboo" ? 6 : 3;
      let x = base.x + (i - (n - 1) / 2) * (kind === "paddy" ? 8 : 34), y = base.y;
      for (let s = 0; s < pieces; s++) {
        const x1 = x + Math.sin(lean) * (tall / pieces) * (1 + s * 0.4), y1 = y - tall / pieces;
        segs.push({ x0: r1(x), y0: r1(y), x1: r1(x1), y1: r1(y1), w: kind === "bamboo" ? 16 : 5, th0: th + (s / pieces) * 0.6, th1: th + ((s + 1) / pieces) * 0.6 });
        if (kind === "bamboo") leaves.push({ x: r1(x1), y: r1(y1), r: 26, rot: lean * 57 + (s % 2 ? 40 : -40), th0: th + ((s + 1) / pieces) * 0.6, th1: th + ((s + 1) / pieces) * 0.6 + 0.12, kind: "leaf" });
        x = x1; y = y1;
      }
      if (kind === "paddy") leaves.push({ x: r1(x), y: r1(y), r: 16, rot: lean * 57 + 20, th0: 0.75 + R(`g${i}`) * 0.1, th1: 0.95, kind: "grain" });
    }
    return { kind, base, segs, leaves };
  }
  if (kind === "plant" || kind === "flower") {
    // a sapling: one stem that bends a little, leaf pairs up it; a flower opens on top
    const tall = b.h * 0.92, n = 5;
    let x = base.x, y = base.y, ang = -Math.PI / 2;
    for (let s = 0; s < n; s++) {
      ang += (R(`st${s}`) - 0.5) * 0.25;
      const x1 = x + Math.cos(ang) * (tall / n), y1 = y + Math.sin(ang) * (tall / n);
      segs.push({ x0: r1(x), y0: r1(y), x1: r1(x1), y1: r1(y1), w: 9 - s, th0: (s / n) * 0.7, th1: ((s + 1) / n) * 0.7 });
      if (s > 0) for (const side of [-1, 1]) leaves.push({ x: r1(x), y: r1(y), r: 30 - s * 2 + R(`lf${s}${side}`) * 8, rot: side * (50 + R(`la${s}${side}`) * 25), th0: (s / n) * 0.7 + 0.05, th1: (s / n) * 0.7 + 0.25, kind: "leaf" });
      x = x1; y = y1;
    }
    leaves.push({ x: r1(x), y: r1(y), r: kind === "flower" ? 34 : 22, rot: 0, th0: 0.72, th1: 0.95, kind: kind === "flower" ? "bloom" : "leaf" });
    return { kind, base, segs, leaves };
  }
  // a tree: a trunk, branches forking twice, clumps of leaves at the tips; a banyan also drops aerial roots
  const trunkH = b.h * (kind === "banyan" ? 0.42 : 0.5), trunkW = Math.min(70, b.w * 0.16);
  segs.push({ x0: base.x, y0: base.y, x1: r1(base.x + (R("tr") - 0.5) * 30), y1: r1(base.y - trunkH), w: trunkW, th0: 0, th1: 0.35 });
  const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number, th: number, tag: string) => {
    const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
    const dur = 0.16;
    segs.push({ x0: r1(x), y0: r1(y), x1: r1(x1), y1: r1(y1), w: r1(w), th0: th, th1: th + dur });
    if (depth >= 2) {
      leaves.push({ x: r1(x1), y: r1(y1), r: r1(b.w * (kind === "banyan" ? 0.22 : 0.2) * (0.8 + R(`cl${tag}`) * 0.4)), rot: 0, th0: th + dur * 0.6, th1: Math.min(1, th + dur + 0.25), kind: "clump" });
      if (kind === "banyan" && R(`rt${tag}`) > 0.35) segs.push({ x0: r1(x1), y0: r1(y1), x1: r1(x1 + (R(`rx${tag}`) - 0.5) * 20), y1: r1(base.y), w: 4, th0: Math.min(0.97, th + dur + 0.2), th1: 1, root: true });
      return;
    }
    const spread = kind === "banyan" ? 0.75 : 0.55;
    for (const side of [-1, 1]) branch(x1, y1, ang + side * spread + (R(`a${tag}${side}`) - 0.5) * 0.3, len * 0.72, w * 0.6, depth + 1, th + dur, `${tag}${side > 0 ? "r" : "l"}`);
  };
  const top = segs[0];
  const len = b.h * (kind === "banyan" ? 0.3 : 0.26);
  branch(top.x1, top.y1, -Math.PI / 2 - (kind === "banyan" ? 0.7 : 0.45), len, trunkW * 0.62, 0, 0.32, "L");
  branch(top.x1, top.y1, -Math.PI / 2 + (kind === "banyan" ? 0.7 : 0.45), len, trunkW * 0.62, 0, 0.34, "R");
  branch(top.x1, top.y1, -Math.PI / 2 + (R("mid") - 0.5) * 0.2, len * 0.9, trunkW * 0.5, 1, 0.38, "M");
  return { kind, base, segs, leaves };
}
/** how far grown each part is at growth p: a stem segment's length share, a leaf's size share */
export const revealOf = (th0: number, th1: number, p: number) => clamp((p - th0) / Math.max(0.01, th1 - th0));
/** the growth at shot time t: an ease-out (fast first, slowing as it matures), 0 before the event, 1 after */
export const growAt = (ev: { t: number; d?: number }, t: number) => eased(spanOf(ev, t), "out");

// ── timelapse ──
export type TimelapseNow = {
  p: number;
  /** the hour on the story clock (24 h; past 24 wraps) */
  hour: number;
  /** the sun (or moon) disc on the stage, and whether it is up */
  sun: { x: number; y: number; up: number; moon: boolean };
  /** the shadow of a 1 px tall thing: dx sideways, and its length (shadows sweep from long-left to long-right) */
  shadow: { dx: number; len: number; a: number };
  /** clouds race: an offset in px that grows fast through the event */
  clouds: number;
  /** the sky's wash over the picture: a colour and its strength */
  sky: { color: string; a: number };
  /** what the subject does in the time-lapse: a building rises floor by floor, a plant grows, or nothing */
  rise: number; grow: number;
};
/** the time-lapse's start and end hours: `to` may name the end ("dusk", "night", "morning") */
export function timelapseHours(to: unknown): [number, number] {
  const s = String(to ?? "").toLowerCase();
  if (/night|raat|rat/.test(s)) return [8, 22];
  if (/dusk|evening|sandhya|shondha|sunset/.test(s)) return [7, 18.5];
  if (/dawn|morning|sokal|bhor|sunrise/.test(s)) return [3, 9];
  if (/days|week|month|year|season/.test(s)) return [6, 6 + 24 * 3];
  return [6.5, 17.5];
}
const SKY: [number, string][] = [[0, "#16204a"], [5, "#2b2f6b"], [6, "#ff9a6a"], [8, "#fff3c4"], [12, "#ffffff"], [16.5, "#fff0c0"], [18, "#ff8a4c"], [19, "#5a3a7a"], [21, "#16204a"], [24, "#16204a"]];
function mixHex(a: string, b: string, u: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * clamp(u)).toString(16).padStart(2, "0")).join("");
}
function skyAt(h: number): { color: string; a: number } {
  const hh = ((h % 24) + 24) % 24;
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1][0] <= hh) i++;
  const [h0, c0] = SKY[i], [h1, c1] = SKY[i + 1];
  const color = mixHex(c0, c1, (hh - h0) / Math.max(0.01, h1 - h0));
  const day = hh >= 7.5 && hh <= 16.5;
  return { color, a: day ? 0.04 : hh >= 20 || hh < 5 ? 0.42 : 0.24 };
}
/**
 * A time-lapse at shot time t: the story clock runs from its start hour to its end hour across the event's span,
 * the sun arcs from the left (rise) over the top to the right (set), a moon takes over at night, shadows swing
 * and stretch, clouds race, and the subject rises or grows. `subject` says what kind of piece the event is on.
 */
export function timelapseAt(ev: { t: number; d?: number; to?: string }, t: number, subject: "building" | "plant" | "none" = "none"): TimelapseNow {
  const p = spanOf(ev, t);
  const [h0, h1] = timelapseHours(ev.to);
  const hour = h0 + (h1 - h0) * p;
  const hh = ((hour % 24) + 24) % 24;
  const day = hh >= 5.5 && hh <= 18.6;
  // the sun on an arc over the stage: x from left to right, y high at noon; the moon on its own arc at night
  const u = day ? clamp((hh - 6) / 12, -0.05, 1.05) : (((hh - 18.6 + 24) % 24) / 10.9);
  const up = Math.sin(clamp(u) * Math.PI);
  const sun = { x: r1(80 + clamp(u, -0.05, 1.05) * (W - 160)), y: r1(FLOOR - 120 - up * 820), up: r1(up * 100) / 100, moon: !day };
  const side = clamp((u - 0.5) * 2, -1, 1), elev = Math.max(0.12, up * 1.35);
  const len = Math.min(1.8, 0.35 / Math.tan(elev * 0.9) + 0.12);
  const shadow = { dx: r1(-side * len * 100) / 100, len: r1(len * 100) / 100, a: day ? r1((0.22 + (1 - up) * 0.12) * 100) / 100 : 0.08 };
  return { p, hour: r1(hour * 10) / 10, sun, shadow, clouds: r1(p * (h1 - h0) * 140), sky: skyAt(hour), rise: subject === "building" ? eased(p, "inOut") : 0, grow: subject === "plant" ? eased(p, "out") : 0 };
}
/** what a time-lapse on a piece of this kind does to it */
export const timelapseSubject = (pieceKind: string | undefined): "building" | "plant" | "none" =>
  pieceKind === "building" || pieceKind === "hut" || pieceKind === "stall" || pieceKind === "shop" ? "building" : pieceKind === "tree" || pieceKind === "plant" ? "plant" : "none";

/** a building rising: how many floors, and how far each is built (scaffold, walls, windows lit) */
export type RiseNow = { floors: { y: number; h: number; walls: number; lit: number }[]; scaffold: number; crane: number };
export function riseAt(box: PieceBox, k: number, seed: number): RiseNow {
  const n = Math.max(3, Math.min(9, Math.round(fin(box.h, 600) / 110)));
  const fh = fin(box.h, 600) / n, kk = clamp(fin(k, 0));
  const floors = Array.from({ length: n }, (_, i) => {
    const th = (i / n) * 0.8;
    return { y: r1(box.y + box.h - (i + 1) * fh), h: r1(fh), walls: clamp((kk - th) / 0.16), lit: rand(seed, `rise.lit.${i}`) > 0.4 ? clamp((kk - 0.85) / 0.1) : 0 };
  });
  return { floors, scaffold: clamp(kk / 0.15) * (1 - clamp((kk - 0.85) / 0.12)), crane: clamp(kk / 0.1) * (1 - clamp((kk - 0.9) / 0.1)) };
}

// ── transform_set ──
export type TransformMask =
  | { kind: "circle"; cx: number; cy: number; r: number; wobble: number[] }
  | { kind: "cells"; cells: { x: number; y: number; w: number; h: number }[] }
  | { kind: "fold"; k: number }
  | { kind: "stretch"; k: number }
  | { kind: "slide"; x: number };
export type TransformNow = { p: number; style: Ev<"transform_set">["style"]; mask: TransformMask; done: boolean; started: boolean };
/**
 * A change of place inside a shot at time t (the day market becomes the empty night street; a bare room is
 * decorated). The NEW place shows through a mask that grows: a ragged circle spreading from `origin` (spread),
 * cells turning over at seeded moments (dissolve), the old picture folding up like a page (fold), stretching away
 * (stretch) or the new one sliding in (slide). `origin` is a point on the stage (the caller resolves an id).
 */
export function transformAt(ev: Pick<Ev<"transform_set">, "t" | "d" | "style">, t: number, seed: number, origin?: Pt | null): TransformNow {
  const raw = spanOf(ev, t), p = eased(raw, "inOut");
  const style = (["spread", "dissolve", "fold", "stretch", "slide"] as const).includes(ev.style) ? ev.style : "dissolve";
  let mask: TransformMask;
  if (style === "spread") {
    const o = origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) ? origin : { x: W / 2, y: FLOOR };
    const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - o.x, y - o.y)));
    mask = { kind: "circle", cx: r1(o.x), cy: r1(o.y), r: r1(p * far * 1.12), wobble: Array.from({ length: 16 }, (_, i) => r1((0.86 + rand(seed, `tf.w.${i}`) * 0.28) * 1000) / 1000) };
  } else if (style === "dissolve") {
    // 9 × 16 cells of 120 px; each turns at its own seeded moment, runs along a row merged into one rect
    const cells: { x: number; y: number; w: number; h: number }[] = [];
    for (let r = 0; r < 16; r++) {
      let run = -1;
      for (let c = 0; c <= 9; c++) {
        const on = c < 9 && p > rand(seed, `tf.c.${r}.${c}`) * 0.92 + 0.04 * ((r + c) % 2);
        if (on && run < 0) run = c;
        if (!on && run >= 0) { cells.push({ x: run * 120, y: r * 120, w: (c - run) * 120, h: 120 }); run = -1; }
      }
    }
    mask = { kind: "cells", cells };
  } else if (style === "fold") mask = { kind: "fold", k: p };
  else if (style === "stretch") mask = { kind: "stretch", k: p };
  else mask = { kind: "slide", x: r1(W * (1 - p)) };
  return { p, style, mask, done: raw >= 1, started: raw > 0 };
}
/** the path of a spread mask: a circle with a ragged, seeded edge (so the change creeps rather than draws a compass line) */
export function spreadPath(m: Extract<TransformMask, { kind: "circle" }>): string {
  if (m.r <= 0.5) return "";
  const n = m.wobble.length;
  return m.wobble.map((w, i) => { const a = (i / n) * Math.PI * 2; return `${i ? "L" : "M"}${r1(m.cx + Math.cos(a) * m.r * w)} ${r1(m.cy + Math.sin(a) * m.r * w)}`; }).join(" ") + " Z";
}

// ── erode ──
export type ErodePlan = {
  /** the land before any of it goes (stage px): its top (the bank's crest) and the water line below it */
  land: PieceBox; waterY: number;
  /** which side the water is on */
  side: 1 | -1;
  chunks: { poly: Pt[]; th: number; w: number; h: number; pivot: Pt }[];
};
/**
 * Plans a riverbank breaking into the river: the land box, the water on one side, and 4–6 chunks cut from the
 * water's edge inward, each a slab with a ragged top and a slanted back. The chunk at the edge goes first, the
 * next a beat later (thresholds in the event's own 0..1 span). `region` "left"/"right" says where the LAND is.
 */
export function erodePlan(region: string, seed: number, box?: PieceBox | null): ErodePlan {
  const landLeft = !/right/.test(region);
  const land: PieceBox = box ?? (landLeft ? { x: 0, y: FLOOR + 120, w: 640, h: H - FLOOR - 120 } : { x: W - 640, y: FLOOR + 120, w: 640, h: H - FLOOR - 120 });
  const side: 1 | -1 = landLeft ? 1 : -1;
  const waterY = land.y + Math.min(160, land.h * 0.3);
  const n = 4 + Math.floor(rand(seed, "er.n") * 3);
  const edge = side > 0 ? land.x + land.w : land.x;
  const chunks: ErodePlan["chunks"] = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    // the chunks together take at most 60% of the land: a bank is left standing when the erosion stops
    const w = Math.min(95 + rand(seed, `er.w.${i}`) * 60, (land.w * 0.6) / n);
    const x0 = edge - side * at, x1 = edge - side * (at + w);
    const lean = (rand(seed, `er.l.${i}`) - 0.3) * 30 * side;
    const top0 = land.y + (rand(seed, `er.t0.${i}`) - 0.5) * 14, top1 = land.y + (rand(seed, `er.t1.${i}`) - 0.5) * 14;
    const bottom = waterY + 140 + rand(seed, `er.b.${i}`) * 50;
    const poly = [{ x: x0, y: top0 }, { x: (x0 + x1) / 2, y: land.y - 4 - rand(seed, `er.m.${i}`) * 10 }, { x: x1, y: top1 }, { x: x1 + lean, y: bottom }, { x: x0, y: bottom }].map((q) => ({ x: r1(q.x), y: r1(q.y) }));
    chunks.push({ poly, th: r1((i / n) * 0.78 * 100 + rand(seed, `er.th.${i}`) * 4) / 100, w: r1(w), h: r1(bottom - land.y), pivot: { x: r1(x0), y: r1(bottom) } });
    at += w;
  }
  return { land, waterY: r1(waterY), side, chunks };
}
export type ChunkNow = { i: number; crack: number; rot: number; dy: number; dx: number; a: number; gone: boolean };
export type ErodeNow = { p: number; chunks: ChunkNow[]; splashes: { x: number; y: number; r: number; a: number }[]; edgeX: number };
/** one chunk's life in its own time u: a crack opens behind it, it leans out over the water, then slides in */
const CHUNK_SPAN = 0.22;
export function erodeAt(ev: { t: number; d?: number }, plan: ErodePlan, t: number): ErodeNow {
  const p = spanOf(ev, t);
  const splashes: ErodeNow["splashes"] = [];
  let edgeX = plan.side > 0 ? plan.land.x + plan.land.w : plan.land.x;
  const chunks = plan.chunks.map((c, i): ChunkNow => {
    const u = clamp((p - c.th) / CHUNK_SPAN);
    const crack = clamp(u / 0.35), lean = eased(clamp((u - 0.3) / 0.4), "in"), sink = eased(clamp((u - 0.62) / 0.38), "in");
    const rot = r1(plan.side * (lean * 22 + sink * 30));
    const dy = r1(sink * (c.h * 0.95)), dx = r1(plan.side * (lean * 12 + sink * 40));
    // the splash where it hits the water: a ring that grows and fades
    const hit = u - 0.66;
    if (hit > 0 && hit < 0.4) splashes.push({ x: r1(c.pivot.x + plan.side * c.w * 0.5), y: plan.waterY, r: r1(20 + hit * 260), a: r1((1 - hit / 0.4) * 100) / 100 });
    const gone = u >= 1;
    if (u > 0.62) edgeX = c.pivot.x - plan.side * c.w;
    return { i, crack, rot, dy, dx, a: r1(clamp(1 - (sink - 0.55) / 0.45) * 100) / 100, gone };
  });
  return { p, chunks, splashes, edgeX: r1(edgeX) };
}

// ═════════════════════════════ what the events replace ═════════════════════════════

/**
 * The pieces whose own drawing an event replaces at shot time t: a collapsing piece is drawn as its shards once it
 * lets go; a growing plant (or a time-lapse plant) is drawn by the grower for the whole shot; a rising building in
 * a time-lapse by the riser. The wiring skips these in the set's own pass.
 */
export function replacedPieces(shot: Pick<Shot, "events"> | null | undefined, t: number, kindOf: (id: string) => string | undefined = () => undefined): Set<string> {
  const out = new Set<string>();
  for (const e of Array.isArray(shot?.events) ? shot!.events : []) {
    if (!e || typeof e !== "object") continue;
    if (e.kind === "collapse" && t >= e.t) out.add(e.on);
    else if (e.kind === "grow") out.add(e.on);
    else if (e.kind === "timelapse" && timelapseSubject(kindOf(e.on)) !== "none") out.add(e.on);
  }
  return out;
}

// ═════════════════════════════ the contact bus ═════════════════════════════

/** a contact as contact.ts pushes it (it adds `sec` and `at`): frame of the reel, shot, kind, place, strength */
export type EventContact = { f: number; shot: number; kind: "fall" | "drop" | "bang" | "land"; x: number; y: number; strength: number; on?: string; thing?: string; text?: string; source: "set" | "action" };
export type EventCtx = {
  /** the shot's index, its first frame in the reel and its length in frames */
  shot: number; s0: number; len: number; fps: number; seed: number;
  /** where a piece is (pieceBox over the shot's layout); null when it is not there */
  boxOf: (id: string) => PieceBox | null;
  kindOf?: (id: string) => string | undefined;
};
/**
 * The impacts of one shot's events and cuts, for the contact bus: the first shards of a collapse hitting the floor
 * (a fall), the main mass (a bang, the loudest) and the last one settling (a drop); every chunk of an eroding bank
 * hitting the water; the halves of a cut fruit or a cut rope dropping. Frames come from the same plans the picture
 * draws (collapsePlan, erodePlan, cutAt), so the sound lands where the picture shows it. Never throws.
 */
export function eventContacts(shot: Pick<Shot, "events" | "curves"> | null | undefined, c: EventCtx): EventContact[] {
  const out: EventContact[] = [];
  try {
    if (!shot || !(c.len > 0)) return out;
    const fps = fin(c.fps, 30) || 30, sec = c.len / fps;
    const frameOfT = (t: number) => Math.round(c.s0 + clamp(t) * c.len);
    for (const e of Array.isArray(shot.events) ? shot.events : []) {
      if (!e || typeof e !== "object") continue;
      if (e.kind === "collapse") {
        const box = c.boxOf(e.on);
        if (!box) continue;
        const plan = collapsePlan(box, eventSeed(c.seed, e.on));
        const lands = plan.shards.map((s) => ({ t: e.t + (s.delay + s.fall) / sec, s })).filter((l) => l.t <= 1).sort((a, b) => a.t - b.t);
        if (!lands.length) continue;
        const big = lands.slice().sort((a, b) => b.s.area - a.s.area)[0];
        const first = lands[0], last = lands[lands.length - 1];
        out.push({ f: frameOfT(first.t), shot: c.shot, kind: "fall", x: first.s.cx, y: plan.floorY, strength: 0.6, on: e.on, source: "set" });
        if (big !== first) out.push({ f: frameOfT(big.t), shot: c.shot, kind: "bang", x: big.s.cx, y: plan.floorY, strength: 0.9, on: e.on, source: "set" });
        if (last !== first && last !== big) out.push({ f: frameOfT(last.t), shot: c.shot, kind: "drop", x: last.s.cx, y: plan.floorY, strength: 0.3, on: e.on, source: "set" });
      } else if (e.kind === "erode") {
        const plan = erodePlan(e.region, eventSeed(c.seed, e.region), c.boxOf(e.region));
        for (const ch of plan.chunks.slice(0, 6)) {
          const t = e.t + (ch.th + CHUNK_SPAN * 0.66) * Math.max(0.02, e.d);
          if (t > 1) continue;
          out.push({ f: frameOfT(t), shot: c.shot, kind: "fall", x: r1(ch.pivot.x + plan.side * ch.w * 0.5), y: plan.waterY, strength: clamp(0.35 + ch.w / 300), thing: "splash", on: e.region, source: "set" });
        }
      }
    }
    // a cut: when the halves part (the line has run across), they drop; a rope's end falls further and harder
    for (const cv of Array.isArray(shot.curves) ? shot.curves : []) {
      if (!cv || cv.param !== "cut" || !Array.isArray(cv.keys)) continue;
      const box = c.boxOf(cv.target);
      if (!box) continue;
      // the first moment the curve passes the parting point, found on a fine grid (curves are cheap)
      let prev = curveAt(cv.keys, 0, 0, !!cv.step);
      for (let i = 1; i <= 200; i++) {
        const t = i / 200, v = curveAt(cv.keys, t, 0, !!cv.step);
        if (prev < CUT_LINE + 0.05 && v >= CUT_LINE + 0.05) { out.push({ f: frameOfT(t + 0.06), shot: c.shot, kind: "drop", x: r1(box.x + box.w / 2), y: r1(box.y + box.h), strength: c.kindOf?.(cv.target) === "rope" ? 0.45 : 0.25, on: cv.target, source: "set" }); break; }
        prev = v;
      }
    }
  } catch { /* a broken event makes no contacts; the picture still plays */ }
  return out.sort((a, b) => a.f - b.f);
}

/** a small stable number for an id, so two events in one shot plan differently from the same shot seed */
export function hashId(id: string): number {
  let h = 0x9e3779b1;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x85ebca6b) >>> 0;
  return h >>> 0;
}

/** the seed one event plans with: the shot's seed and the id it acts on (the picture and the contacts both use it) */
export const eventSeed = (seed: number, id: string) => ((fin(seed, 0) >>> 0) ^ hashId(String(id))) >>> 0;

/** a soft dust edge for the collapse cloud (seeded bumps along the top), as offsets 0..1 */
export function dustBumps(seed: number, n = 9): number[] {
  return Array.from({ length: n }, (_, i) => r1((0.6 + rand(seed, `dust.${i}`) * 0.4) * 100) / 100);
}
/** a gentle per-frame shimmer (−1..1) for water and leaves, seeded and closed form */
export const shimmer = (seed: number, salt: string, f: number) => noise(seed, salt, f / 24);
