/**
 * Water with depth (A6), as pure numbers: where the water is in a set, how high it stands at any spot, where a
 * body standing in it is cut by the surface, how a floating thing bobs and drifts, and how rain lands on it.
 * No drawing here: water.tsx draws from these numbers, and the 3D stage can read the same regions later.
 *
 * The idea that keeps it cheap (10-abilities A6): water is a horizontal cut. A region is a patch of the floor plane
 * (screen x and floor-row y) with a depth profile. At a spot the surface stands `depthPx` above the ground, scaled by
 * the row's perspective, so a person walking forward into a river sinks naturally, and a rising flood re-cuts
 * every body each frame.
 *
 * Everything is lenient: any input that is not understood becomes "no water", never an exception.
 */
import { BASE, FLOOR, H, W } from "./catalog";
import { noise, rand } from "./seed";

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const smooth = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };

/** what kind of water a region is: it decides the colours, the waves, the flow and how the bank looks */
export const WATER_KINDS = ["river", "pond", "flood", "sea", "bath"] as const;
export type WaterKind = (typeof WATER_KINDS)[number];
/** where a region sits on the floor: the whole floor, a band in front of or behind the people, a side, or a pool */
export const WATER_PLACES = ["all", "front", "back", "left", "right", "pool"] as const;
export type WaterPlace = (typeof WATER_PLACES)[number];
export const WATER_COLOURS = ["clear", "muddy", "dark", "night"] as const;
export type WaterColour = (typeof WATER_COLOURS)[number];

/**
 * The full height of a set at a scale-1 floor row, in pixels. Water levels are shares of it (contract v2: level 0
 * is the floor, 1 the top of the set). A grown person (540 px at scale 1) is a little over half of it, so level
 * 0.3 is about waist deep and 0.55 closes over a head, as in a room 2.7 m high.
 */
export const SET_PX = 1000;
/** a person's drawn height at scale 1 (rig.tsx's standing figure) */
export const BODY_PX = 540;

/** One region as the renderer uses it: all numbers in stage pixels. */
export type WaterRegion = {
  id: string;
  kind: WaterKind;
  place: WaterPlace;
  /** the patch of floor it covers (for a pool, the ellipse's bounding box) */
  x0: number; x1: number; y0: number; y1: number;
  /** 0..1 of the set height at the region's deepest */
  level: number;
  /** how far (px) from the bank the bed slopes down to full depth; 0 = a wall-sided container */
  shelf: number;
  /** -1..1: which way and how fast it flows (+ = to the right) */
  flow: number;
  /** wave height in px at a scale-1 row */
  amp: number;
  palette: WaterPalette;
  /** a small vessel (a bath, a bucket, a kolshi): its own rim, never cuts anything outside it */
  container: boolean;
  /** seeded phase so two regions never ripple in step */
  phase: number;
};
export type WaterPalette = { top: string; deep: string; line: string; foam: string; glint: string; tint: string; opacity: number };

const PALETTES: Record<WaterColour, WaterPalette> = {
  clear: { top: "#7cc6ec", deep: "#2f7fb8", line: "#1d4f7a", foam: "#ffffff", glint: "#eaf8ff", tint: "#3d8cc4", opacity: 0.78 },
  muddy: { top: "#b49a66", deep: "#7a6136", line: "#4e3c1e", foam: "#f3ead4", glint: "#fff5da", tint: "#8a6d3a", opacity: 0.86 },
  dark: { top: "#3f6f72", deep: "#173a3f", line: "#0c2226", foam: "#d6ece6", glint: "#cfeee6", tint: "#24504f", opacity: 0.84 },
  night: { top: "#2c4a86", deep: "#101d44", line: "#070d24", foam: "#b9c8f0", glint: "#dfe8ff", tint: "#1b2c62", opacity: 0.82 },
};
/** the kind's own habits: colour when none is named, wave height and flow when none is given */
const KIND: Record<WaterKind, { colour: WaterColour; amp: number; flow: number; shelf: number }> = {
  river: { colour: "clear", amp: 7, flow: 0.5, shelf: 260 },
  pond: { colour: "dark", amp: 4, flow: 0, shelf: 160 },
  flood: { colour: "muddy", amp: 6, flow: 0.2, shelf: 0 },
  sea: { colour: "clear", amp: 16, flow: 0, shelf: 340 },
  bath: { colour: "clear", amp: 2.5, flow: 0, shelf: 0 },
};

/** perspective of a floor row: the scale a person standing at screen y is drawn at (catalog spots: 0.86 at the
 *  back row, 1.25 at the front) */
export function rowScale(y: number): number {
  return clamp(0.86 + (fin(y, FLOOR + BASE) - (FLOOR + BASE)) * 0.0026, 0.6, 1.6);
}

/** a hex colour, or undefined */
const hex = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined);
const pick = <T extends string>(list: readonly T[], v: unknown): T | undefined => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined);
const shade = (c: string, k: number) => {
  const n = parseInt(c.slice(1), 16), f = (v: number) => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255)).toString(16).padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

/** A palette from a kind, a named colour or a hex surface colour; night darkens any of them. */
export function waterPalette(kind: WaterKind, colour?: unknown, night = false): WaterPalette {
  const named = pick(WATER_COLOURS, colour);
  const base = PALETTES[night && named !== "muddy" ? "night" : named ?? KIND[kind].colour];
  const h = hex(colour);
  const p = h ? { ...base, top: h, deep: shade(h, -0.45), line: shade(h, -0.7), tint: shade(h, -0.2) } : base;
  return night && named === "muddy" ? { ...p, top: shade(p.top, -0.45), deep: shade(p.deep, -0.45), tint: shade(p.tint, -0.4) } : p;
}

/** The input a region may be given in (the director's lenient form). Every field is optional. */
export type WaterRegionInput = {
  id?: string; kind?: string; region?: string; place?: string;
  level?: number; flow?: number | string; colour?: string; color?: string;
  /** pool or container: centre x and floor-row y, width and (pool) depth of the ellipse, in stage px or 0..1 shares */
  x?: number; y?: number; w?: number; h?: number;
  /** front/back bands: the bank line (floor-row y, px or 0..1 of the floor band) */
  bank?: number; shelf?: number;
};
/** what the set says about the place, to guess a region when the shot only gives a level */
export type WaterSetHint = { place?: "room" | "outdoor" | string; backdrop?: string; night?: boolean };

const FLOWS: Record<string, number> = { still: 0, slow: 0.25, river: 0.6, flood: 0.4, sea: 0 };
/** a share of the floor band (0..1) or stage px, to stage px */
const floorY = (v: number) => (v >= 0 && v <= 1 ? FLOOR + v * (H - FLOOR) : v);
const stageX = (v: number) => (v >= 0 && v <= 1 ? v * W : v);

/** One lenient region. Returns null for anything that cannot be water. */
export function readRegion(raw: unknown, i: number, hint: WaterSetHint = {}, seed = 1): WaterRegion | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as WaterRegionInput;
  const room = hint.place === "room";
  const kind = pick(WATER_KINDS, r.kind) ?? (room ? "flood" : hint.backdrop === "river" ? "river" : hint.backdrop === "sea" ? "sea" : "pond");
  const place = pick(WATER_PLACES, r.place ?? r.region) ?? (kind === "flood" ? "all" : kind === "bath" || kind === "pond" ? "pool" : kind === "sea" ? "back" : "front");
  const level = clamp(fin(r.level, kind === "bath" ? 0.6 : 0.25));
  const flowRaw = typeof r.flow === "string" ? FLOWS[r.flow] : r.flow;
  const flow = clamp(fin(flowRaw, KIND[kind].flow), -1, 1);
  const k = KIND[kind];
  let x0 = 0, x1 = W, y0 = FLOOR, y1 = H + 40;
  if (place === "front") { y0 = floorY(fin(r.bank, FLOOR + 150)); }
  else if (place === "back") { y1 = floorY(fin(r.bank, FLOOR + 170)); }
  else if (place === "left") { x1 = stageX(fin(r.bank, 0.42)); }
  else if (place === "right") { x0 = stageX(fin(r.bank, 0.58)); }
  else if (place === "pool") {
    // a pool is an ellipse on the floor; a bath or bucket is small, a pond wide
    const cx = stageX(fin(r.x, 0.5)), cy = floorY(fin(r.y, kind === "bath" ? 0.5 : 0.42));
    const w = fin(r.w, kind === "bath" ? 300 : 760), h = fin(r.h, w * (kind === "bath" ? 0.3 : 0.34));
    const ww = w > 0 && w <= 1 ? w * W : w;
    const hh = h > 0 && h <= 1 ? h * (H - FLOOR) : h;
    x0 = cx - ww / 2; x1 = cx + ww / 2; y0 = cy - hh / 2; y1 = cy + hh / 2;
  }
  if (!(x1 - x0 > 8) || !(y1 - y0 > 4)) return null;
  const id = typeof r.id === "string" && r.id ? r.id : `water${i}`;
  return {
    id, kind, place, x0, x1, y0, y1, level, flow,
    shelf: Math.max(0, fin(r.shelf, k.shelf)), amp: k.amp,
    palette: waterPalette(kind, r.colour ?? r.color, !!hint.night),
    container: kind === "bath",
    phase: rand(seed, `water.${id}`) * Math.PI * 2,
  };
}

/**
 * The water regions of a shot. `water` may be:
 *  - the contract v2 WaterPlan ({ level, flow -1..1, color }) whose level is already resolved to a number
 *    (`pl.waterLevel`): one region guessed from the set (a room floods all over, a river set gets a river in front);
 *  - an array of WaterRegionInput, or `{ regions: [...] }` (a richer direction), each optionally keyed by `levels`
 *    (id → level now) so one region can rise while another stays.
 * `level` (pl.waterLevel) overrides the level of the guessed region. Anything else: no water (empty list).
 */
export function waterRegions(water: unknown, opts: { level?: number | null; hint?: WaterSetHint; seed?: number; levels?: Record<string, number> } = {}): WaterRegion[] {
  const hint = opts.hint ?? {}, seed = fin(opts.seed, 1);
  const list: unknown[] = Array.isArray(water) ? water : water && typeof water === "object" && Array.isArray((water as { regions?: unknown }).regions) ? (water as { regions: unknown[] }).regions : [];
  const out: WaterRegion[] = [];
  if (list.length) {
    for (const [i, raw] of list.slice(0, 4).entries()) {
      const r = readRegion(raw, i, hint, seed);
      if (!r) continue;
      const lv = opts.levels?.[r.id];
      out.push(Number.isFinite(lv) ? { ...r, level: clamp(lv as number) } : r);
    }
  } else if (water && typeof water === "object" || typeof opts.level === "number") {
    // a plain WaterPlan: its level is a keyed value the player has already resolved
    const w = (water && typeof water === "object" ? water : {}) as { flow?: unknown; color?: unknown; colour?: unknown; level?: unknown };
    const level = typeof opts.level === "number" && Number.isFinite(opts.level) ? opts.level : typeof w.level === "number" ? w.level : undefined;
    if (level === undefined) return [];
    const r = readRegion({ level, flow: typeof w.flow === "number" ? w.flow : undefined, color: w.color ?? w.colour }, 0, hint, seed);
    if (r) out.push(r);
  }
  // one waterline per shot (A6 rules): beyond the first open region, only containers are kept
  let open = 0;
  return out.filter((r) => r.container || open++ === 0);
}

/** Is a floor point inside a region (for a pool, inside its ellipse)? */
export function inRegion(r: WaterRegion, x: number, y: number): boolean {
  if (!(x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1)) return false;
  if (r.place !== "pool") return true;
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, rx = (r.x1 - r.x0) / 2, ry = (r.y1 - r.y0) / 2;
  return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
}

/** how far into the region a point is from its nearest bank, in px (Infinity: no bank, a room flood) */
function fromBank(r: WaterRegion, x: number, y: number): number {
  switch (r.place) {
    case "all": return Infinity;
    case "front": return y - r.y0;
    case "back": return r.y1 - y;
    case "left": return r.x1 - x;
    case "right": return x - r.x0;
    default: {
      // a pool: 1 at the centre, 0 at the rim, in units of its short half-axis
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, rx = (r.x1 - r.x0) / 2, ry = (r.y1 - r.y0) / 2;
      const d = 1 - Math.sqrt(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2);
      return d * Math.min(rx, ry * 3);
    }
  }
}

/** The water's height above the ground at a floor point, in px at that row's scale (0 when dry or outside). */
export function depthPxAt(r: WaterRegion, x: number, y: number, scale?: number): number {
  if (!inRegion(r, x, y)) return 0;
  const k = Number.isFinite(scale) && (scale as number) > 0 ? (scale as number) : rowScale(y);
  const d = fromBank(r, x, y);
  const slope = r.shelf > 0 && Number.isFinite(d) ? smooth(d / r.shelf) : 1;
  // a container's water stands in a vessel: its height is a share of the vessel, not of the room
  const full = r.container ? r.level * (r.y1 - r.y0) * 1.6 : r.level * SET_PX * k;
  return full * slope;
}

/** The surface's ripple at screen x and frame f, in px (+ = down). Seeded per region; flow slides it sideways. */
export function waveAt(r: WaterRegion, x: number, f: number, k = 1): number {
  const drift = f * r.flow * 2.2;
  const a = Math.sin((x - drift) / 46 + f / 9 + r.phase) * 0.6 + Math.sin((x - drift * 0.6) / 19 - f / 6 + r.phase * 1.7) * 0.4;
  // the sea breathes: a slow swell under the chop
  const swell = r.kind === "sea" ? Math.sin(f / 28 + x / 300 + r.phase) * 1.6 : 0;
  return (a + swell) * r.amp * k;
}

/**
 * Two ways water meets the ground, and both are drawn as one horizontal cut:
 *  - RAISED (a room flood, `place: "all"`): the water stands on the floor, so its surface is lifted above every row
 *    by the depth there, and a body keeps its feet where they were;
 *  - SUNKEN (a river, pond or sea with a bank, and a vessel): the surface IS the floor plane (the dry bank is at water
 *    level) and the bed falls away under it, so a body standing in it is pushed DOWN by the depth and cut at its row.
 *    Walking forward into a river therefore sinks a person naturally, and the cut always meets the drawn surface.
 */
export const raised = (r: WaterRegion) => r.place === "all";
/** a vessel's surface sits below its rim when it is not full (rain filling a bucket raises it) */
export const containerDrop = (r: WaterRegion) => (r.container ? (1 - r.level) * (r.y1 - r.y0) * 0.5 : 0);

/** Where a body standing at a floor point is cut by the water: the screen y of the line, how far the body is pushed
 *  down (`sink`, px; 0 for a raised flood), and how deep it is (0..1+ of the body). null when the point is dry.
 *  `height` is the body's drawn height in px (default a person at that scale). */
export type WaterCutNow = { region: WaterRegion; lineY: number; sink: number; depthPx: number; depth: number; wave: number };
export function cutAt(regions: readonly WaterRegion[], x: number, y: number, f: number, opts: { scale?: number; height?: number } = {}): WaterCutNow | null {
  for (const r of regions) {
    const d = depthPxAt(r, x, y, opts.scale);
    if (d < 2) continue;
    const k = Number.isFinite(opts.scale) && (opts.scale as number) > 0 ? (opts.scale as number) : rowScale(y);
    const height = Number.isFinite(opts.height) && (opts.height as number) > 0 ? (opts.height as number) : BODY_PX * k;
    const wave = waveAt(r, x, f, k * 0.5);
    const up = raised(r);
    return { region: r, lineY: (up ? y - d : y + containerDrop(r)) + wave, sink: up ? 0 : d, depthPx: d, depth: d / height, wave };
  }
  return null;
}

/**
 * The cut for one actor: true region-based when the shot has water and the actor stands in it; otherwise the
 * Phase-1 per-actor `depth` (0..1 of the body), kept so old timelines draw exactly as before (no sink).
 */
export function actorCut(regions: readonly WaterRegion[], a: { x: number; y: number; scale: number; thingPx?: number; tune?: { depth?: number }; spot?: string; layer?: string }, f: number): { lineY: number; sink: number; depth: number; region: WaterRegion | null } | null {
  const tall = a.thingPx ?? BODY_PX * a.scale;
  // somebody on a chair or a table is lifted out of a flood by it: the water stands on the floor under the piece
  const on = !!a.spot?.includes(".") && a.layer !== "floor" || /\.(?:top|branch2?|roof)$/.test(a.spot ?? ""), floorY = on ? Math.max(a.y, FLOOR + BASE) : a.y;
  let r = cutAt(regions ?? [], a.x, floorY, f, { scale: a.thingPx ? undefined : a.scale, height: tall });
  if (r && on && raised(r.region) && r.lineY > a.y + 60) r = null;
  if (r) return { lineY: r.lineY, sink: r.sink, depth: r.depth, region: r.region };
  const d = a.tune?.depth;
  if (typeof d === "number" && Number.isFinite(d) && d > 0.01) return { lineY: a.y - clamp(d) * tall * 1.04, sink: 0, depth: clamp(d), region: null };
  return null;
}

/** The far edge of a region's visible surface at frame f: for a room flood, the line on the back wall. */
export function surfaceTop(r: WaterRegion): number {
  if (r.place === "all") return FLOOR - r.level * SET_PX * 0.8;
  return r.y0 + containerDrop(r);
}

// ───────────── floating things ─────────────
export const FLOAT_STATES = ["bob", "drift", "sink"] as const;
export type FloatState = (typeof FLOAT_STATES)[number];
export type FloatInput = { id?: string; x?: number; y?: number; size?: number; state?: string; sinkAt?: number; sinkOver?: number };
export type FloatNow = { id: string; x: number; y: number; rot: number; size: number; under: number; visible: boolean; ripple: number };

/**
 * A floating thing on a region at frame f: it sits ON the surface (its waterline is the region's line at its spot,
 * not the floor), bobs with a seeded phase, drifts with the flow (wrapping across the region), and when `sink` it
 * goes under over `sinkOver` of the shot from `sinkAt`. `shotT` is 0..1 through the shot.
 */
export function floatAt(r: WaterRegion, item: FloatInput, i: number, f: number, shotT: number, seed = 1): FloatNow {
  const id = typeof item.id === "string" && item.id ? item.id : `float${i}`;
  const p = rand(seed, `float.${id}`) * Math.PI * 2;
  const size = clamp(fin(item.size, 110), 20, 400);
  const state = pick(FLOAT_STATES, item.state) ?? (r.flow !== 0 ? "drift" : "bob");
  const span = r.x1 - r.x0;
  let x = r.x0 + clamp(fin(item.x, 0.2 + ((i * 0.37) % 0.6))) * span;
  if (item.x !== undefined && (item.x as number) > 1) x = item.x as number;
  if (state === "drift") x = r.x0 + ((((x - r.x0) + f * r.flow * 1.8) % span) + span) % span;
  const yRow = item.y !== undefined ? floorY(fin(item.y, 0.5)) : r.place === "all" ? FLOOR + 200 + ((i * 131) % 380) : clamp((r.y0 + r.y1) / 2 + ((i * 97) % 120) - 60, r.y0 + 20, Math.min(r.y1, H) - 20);
  const d = depthPxAt(r, x, yRow) || (r.place === "all" ? r.level * SET_PX * rowScale(yRow) : 0);
  const bob = Math.sin(f / 13 + p) * size * 0.05 + noise(seed, `bob.${id}`, f / 40) * size * 0.03;
  const rot = Math.sin(f / 17 + p * 1.3) * 7 + r.flow * 4;
  const sinkAt = clamp(fin(item.sinkAt, 0.5)), sinkOver = Math.max(0.02, fin(item.sinkOver, 0.3));
  const under = state === "sink" ? smooth((clamp(fin(shotT, 0)) - sinkAt) / sinkOver) : 0;
  // on a raised flood the surface is lifted by the depth; on a river, pond or vessel it is the row itself
  const surf = raised(r) ? yRow - d : yRow + containerDrop(r);
  const y = surf + waveAt(r, x, f, rowScale(yRow) * 0.5) + bob + under * size * 0.9;
  return { id, x, y, rot: rot * (1 - under * 0.5), size, under, visible: under < 0.98 && d > 1, ripple: ((f + Math.floor(p * 9)) % 36) / 36 };
}

// ───────────── rain on water ─────────────
/** Rain landing on a region: rings that open and fade, seeded so they never land in step. `intensity` 0..1. */
export function rainRings(r: WaterRegion, f: number, intensity: number, seed = 1, max = 26): { x: number; y: number; rx: number; ry: number; op: number }[] {
  const k = clamp(fin(intensity, 0));
  const n = Math.round(max * k);
  const out: { x: number; y: number; rx: number; ry: number; op: number }[] = [];
  const top = Math.max(surfaceTop(r), 0), bot = Math.min(r.y1, H);
  if (!(bot - top > 4)) return out;
  for (let i = 0; i < n; i++) {
    const per = 16, off = Math.floor(rand(seed, `rr${i}`) * per), cyc = Math.floor((f + off) / per), u = ((f + off) % per) / per;
    const x = r.x0 + rand(seed, `rx${i}.${cyc}`) * (r.x1 - r.x0), y = top + rand(seed, `ry${i}.${cyc}`) * (bot - top);
    if (!inRegion(r, x, Math.max(y, r.y0))) continue;
    const s = rowScale(y), rad = (6 + u * 26) * s;
    out.push({ x, y, rx: rad, ry: rad * 0.32, op: 0.75 * (1 - u) });
  }
  return out;
}
