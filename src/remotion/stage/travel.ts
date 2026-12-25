import type { RideGeo } from "./ride";
import { FLOOR, H, W } from "./catalog";
import { eased } from "./curves";
import { noise, rand } from "./seed";
import type { Ease, SetMotion } from "./types";

/**
 * TRAVELLING SETS (A10, MASTER §6 item 20): the world scrolls past a moving carrier at parallax speeds.
 *
 * Why it is built this way:
 *  - A place is a LAYER STACK (MASTER §2.1: sky, far, mid, near, bed, front). Each layer slides by the ground
 *    distance times its parallax factor, so the far hills creep and the roadside poles whip past.
 *  - Nothing is a fixed backdrop that repeats. Each layer is an endless row of CELLS; what stands in cell i is a
 *    seeded draw from the region's recipe (a weighted grammar of parts), keyed by the cell's absolute index. So the
 *    strip never shows a seam or a loop, the same frame always draws the same, and another seed is another road.
 *  - `through` lists regions in order (city → highway → village): the shot's distance is shared between them and
 *    every layer changes region at the same MOMENT (a cell takes the region of the time it crosses the centre), so
 *    the far skyline gives way to the treeline when the roadside does, with a gate or culvert at the join.
 *  - Closed form (T1): the state at a frame depends on that frame only. Other vehicles come in seeded time slots,
 *    their position a line in time; the ride's bounce is seeded noise.
 *
 * Pure data here; travel.tsx draws it. Everything is lenient: a bad `travel` is null, a bad number its default.
 */

// ───────────── the vocabulary ─────────────
export const CARRIERS = ["feet", "rickshaw", "cycle", "motorbike", "cng", "car", "bus", "train", "boat", "launch", "plane"] as const;
export type Carrier = (typeof CARRIERS)[number];
export const REGIONS = ["city", "village", "field", "river", "highway", "forest", "beach", "sky", "roofs"] as const;
export type Region = (typeof REGIONS)[number];
export const TRAVEL_VIEWS = ["side", "window"] as const;
export type TravelView = (typeof TRAVEL_VIEWS)[number];
export type TravelLight = "day" | "evening" | "night";
/** what the carrier runs on: it decides the near ground band, whatever region the world is */
export type Bed = "road" | "path" | "rail" | "water" | "air";

/** ground speed in stage px per second for a named speed (a walker's stride is ~150 px) */
export const SPEEDS = { stroll: 110, walk: 200, run: 480, ride: 650, fast: 1200, flight: 2000 } as const;
/** a carrier's own cruising speed when the director names none */
const CARRIER_SPEED: Record<Carrier, number> = { feet: 200, rickshaw: 420, cycle: 380, motorbike: 820, cng: 760, car: 1050, bus: 900, train: 1500, boat: 220, launch: 320, plane: 260 };
const CARRIER_BED: Record<Carrier, Bed> = { feet: "path", rickshaw: "road", cycle: "road", motorbike: "road", cng: "road", car: "road", bus: "road", train: "rail", boat: "water", launch: "water", plane: "air" };
/** where a carrier is happiest when the director names no region */
const CARRIER_HOME: Record<Carrier, Region[]> = { feet: ["village"], rickshaw: ["city"], cycle: ["village"], motorbike: ["highway"], cng: ["city", "highway"], car: ["highway"], bus: ["highway", "field"], train: ["field", "village"], boat: ["river"], launch: ["river"], plane: ["sky"] };

export type Travel = {
  carrier: Carrier;
  /** the carrier drawn this many times its size (phase2.ts sets it, for a style whose people have bodies of their own) */
  big?: number;
  /** the driver's place measured to its driver (figure/ride.ts `measured`): the crank or the foot pegs where these legs reach them, in the vehicle's own px; the 2D and the 3D vehicle are both drawn by it */
  geo?: RideGeo;
  /** regions in the order they pass (at most 4); one region loops for the whole shot */
  through: Region[];
  /** ground speed, stage px per second (> 0) */
  speed: number;
  view: TravelView;
  /** 1: the carrier heads right (the world scrolls left; screen direction "going there"); -1 heads left */
  dir: 1 | -1;
  light: TravelLight;
  /** 0..1: how busy the other lane is (scaled by each region's own traffic) */
  traffic: number;
  /** a speed curve over the shot: multiplies `speed` (a bus pulling away, a launch slowing to the ghat) */
  speedKeys?: { t: number; v: number; ease?: Ease }[];
  /** who rides or drives it, and everybody the words put on it (cast ids); left out, the seating decides (figure/ride.ts aboard) */
  driver?: string; riders?: string[];
  /** the ride of the shot before, going on while they talk */
  goesOn?: boolean;
  /**
   * The story's own memory put this picture together (lib/studio/ledger-stage.ts): who sits where is said by their spot
   * (`@x,y:on.<id>.drive`, catalog.ts floorSpot), everybody else stands on the road. `with`: a second vehicle in the
   * same picture (a race, a chase), each at its own `cx`, `lane` px further back, `size` times as big as alone.
   */
  told?: boolean; /** whose size a bicycle is cut to while nobody sits on it */ fit?: string; id?: string; cx?: number; lane?: number; size?: number; with?: Travel[];
  /** it stands still here: people get on and off, or it has broken down */
  stands?: boolean;
  /** by the road, and left behind as the ride goes on */
  roadside?: string[];
  /** on foot: who runs or walks along with the picture, each at the place their keys give them, so a distance between two can shrink or grow; everybody else is as they are */
  gait?: Record<string, "run" | "walk">;
  /** how far each of them gains (+) or falls back (-) while the shot lasts, px: nobody goes in fits and starts */
  drift?: Record<string, number>;
};

// ───────────── lenient reading ─────────────
const fin = (v: unknown, d: number) => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : d; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ALIAS: Record<string, string> = {
  rikshaw: "rickshaw", riksha: "rickshaw", bicycle: "cycle", bike: "cycle", motorcycle: "motorbike", scooter: "motorbike", autorickshaw: "cng", tempo: "cng", taxi: "car", jeep: "car", microbus: "car", coach: "bus", rail: "train",
  nouka: "boat", nauka: "boat", ship: "launch", ferry: "launch", steamer: "launch", aeroplane: "plane", airplane: "plane", flight: "plane", walk: "feet", run: "feet", foot: "feet",
  town: "city", street: "city", market: "city", bazaar: "city", haat_bazar: "city", old_dhaka_lane: "city", road: "highway", motorway: "highway", paddy: "field", paddy_field: "field", fields: "field",
  village_path: "village", gram: "village", nodi: "river", river_bank: "river", riverbank: "river", jungle: "forest", sundarbans: "forest", woods: "forest", sea: "beach", coast: "beach", clouds: "sky", air: "sky", rooftop: "roofs", rooftops: "roofs", roof: "roofs", terrace: "roofs",
};
const norm = (s: unknown) => (typeof s === "string" ? s.trim().toLowerCase().replace(/[\s-]+/g, "_") : "");
const asCarrier = (s: unknown): Carrier | undefined => { const k = ALIAS[norm(s)] ?? norm(s); return (CARRIERS as readonly string[]).includes(k) ? (k as Carrier) : undefined; };
const asRegion = (s: unknown): Region | undefined => { const k = ALIAS[norm(s)] ?? norm(s); return (REGIONS as readonly string[]).includes(k) ? (k as Region) : undefined; };

/**
 * Reads a director's `travel` leniently: `{carrier, through, speed, view, dir, light, traffic}` where `through` may
 * be one region, a list, or "city → village"; `speed` a name (SPEEDS) or px/s; `dir` "right"/"left"/±1. Returns
 * null when there is nothing to travel on, never throws.
 */
export function readTravel(raw: unknown): Travel | null {
  try {
    if (typeof raw === "string") raw = { carrier: raw };
    if (!raw || typeof raw !== "object") return null;
    const r = raw as Record<string, unknown>;
    const carrier = asCarrier(r.carrier ?? r.vehicle ?? r.by) ?? (r.view === "window" ? "bus" : undefined);
    if (!carrier) return null;
    const thr = Array.isArray(r.through) ? r.through : typeof r.through === "string" ? r.through.split(/→|->|,|>|\|/) : r.region !== undefined ? [r.region] : [];
    let through = thr.map(asRegion).filter((x): x is Region => !!x).slice(0, 4);
    // an aeroplane flies over places; anything else cannot travel through the sky
    if (carrier === "plane") through = ["sky"];
    else through = through.filter((x) => x !== "sky");
    if (!through.length) through = CARRIER_HOME[carrier];
    const sp = typeof r.speed === "string" && r.speed in SPEEDS ? SPEEDS[r.speed as keyof typeof SPEEDS] : fin(r.speed, CARRIER_SPEED[carrier]);
    const view: TravelView = r.view === "window" || r.view === "inside" ? "window" : carrier === "plane" ? "window" : "side";
    const dir: 1 | -1 = r.dir === "left" || r.dir === -1 || r.dir === "-1" ? -1 : 1;
    const light: TravelLight = r.light === "night" || r.light === "lit" ? "night" : r.light === "evening" || r.light === "dusk" ? "evening" : "day";
    const out: Travel = { carrier, through, speed: clamp(sp, 20, 4000), view, dir, light, traffic: clamp(fin(r.traffic, 0.6), 0, 1) };
    if (Array.isArray(r.speedKeys)) {
      const ks = r.speedKeys.filter((k): k is Record<string, unknown> => !!k && typeof k === "object").map((k) => ({ t: clamp(fin(k.t, 0), 0, 1), v: clamp(fin(k.v, 1), 0, 3) })).sort((a, b) => a.t - b.t).slice(0, 8);
      if (ks.length) out.speedKeys = ks;
    }
    if (typeof r.driver === "string" && r.driver) out.driver = r.driver.slice(0, 40);
    if (Array.isArray(r.riders) && r.riders.length) out.riders = r.riders.filter((x): x is string => typeof x === "string").slice(0, 6);
    if (r.goesOn === true) out.goesOn = true;
    if (r.told === true) {
      out.told = true;
      if (typeof r.id === "string" && /^[a-z]+\d*$/.test(r.id)) out.id = r.id;
      if (r.cx !== undefined) out.cx = clamp(fin(r.cx, W / 2), -200, W + 200);
      if (typeof r.fit === "string") out.fit = r.fit;
      if (r.lane !== undefined) out.lane = clamp(fin(r.lane, 0), 0, 260);
      if (r.size !== undefined) out.size = clamp(fin(r.size, 1), 0.4, 1.2);
      if (r.stands === true) { out.stands = true; out.speedKeys = [{ t: 0, v: 0 }]; }
      if (Array.isArray(r.roadside)) out.roadside = r.roadside.filter((x): x is string => typeof x === "string").slice(0, 6);
      if (r.gait && typeof r.gait === "object") { const g = Object.fromEntries(Object.entries(r.gait).filter((x): x is [string, "run" | "walk"] => x[1] === "run" || x[1] === "walk").slice(0, 8)); if (Object.keys(g).length) out.gait = g; if (r.drift && typeof r.drift === "object") out.drift = Object.fromEntries(Object.entries(r.drift).filter(([k]) => k in g).map(([k, v]) => [k, clamp(fin(v, 0), -1400, 1400)])); }
      if (Array.isArray(r.with)) { const l = r.with.map((x) => readTravel(x)).filter((x): x is Travel => !!x).slice(0, 2); if (l.length) out.with = l; }
    }
    return out;
  } catch {
    return null;
  }
}

/** how many times its size a carrier is drawn alone in the picture, so that people of every width fit on it (figure/ride.ts ROOM) */
export const RIDE_BIG: Partial<Record<Carrier, number>> = { rickshaw: 1.08, cycle: 0.98, motorbike: 1.0, cng: 1.62, car: 1.42, bus: 0.86, boat: 0.94, launch: 0.8, train: 0.85 };
/** every vehicle of the picture, the one in front first */
/** the seed a road is drawn from: where the story's vehicles stand still it is one place, the same at every cut */
export const roadSeed = (tr: Travel, own: number, reel: number | undefined): number => (tr.told && tr.stands ? (reel ?? 0) + 7 : own);
export const fleetOf = (tr: Travel): Travel[] => (tr.with?.length ? [tr, ...tr.with] : [tr]);
export const bedOf = (tr: Pick<Travel, "carrier">): Bed => CARRIER_BED[tr.carrier] ?? "road";

// ───────────── distance: the integral of speed, in closed form ─────────────
/**
 * Ground distance (stage px) covered by shot time t (0..1). With speed keys the speed changes linearly between
 * keys, so the distance is the exact integral (trapezoids), still a function of t alone.
 */
export function distanceAt(tr: Travel, t: number, durSec: number): number {
  const dur = Math.max(0.01, fin(durSec, 4)), tt = clamp(fin(t, 0), 0, 1);
  const ks = tr.speedKeys;
  if (!ks || !ks.length) return tr.speed * tt * dur;
  const v = (u: number) => { if (u <= ks[0].t) return ks[0].v; for (let i = 1; i < ks.length; i++) if (u <= ks[i].t) { const a = ks[i - 1], b = ks[i]; return a.v + (b.v - a.v) * (b.t > a.t ? (u - a.t) / (b.t - a.t) : 1); } return ks[ks.length - 1].v; };
  const marks = [0, ...ks.map((k) => k.t).filter((x) => x > 0 && x < tt), tt];
  let d = 0;
  for (let i = 1; i < marks.length; i++) d += ((v(marks[i - 1]) + v(marks[i])) / 2) * (marks[i] - marks[i - 1]);
  return d * tr.speed * dur;
}

// ───────────── the layer stack ─────────────
export type LayerName = "sky" | "far" | "mid" | "near" | "bed" | "front";
/** parallax factor (share of ground speed), cell width (px) and base line (stage y) of each layer */
export const LAYERS: Record<LayerName, { factor: number; cell: number; y: number }> = {
  sky: { factor: 0.03, cell: 420, y: 0 },
  far: { factor: 0.1, cell: 240, y: FLOOR - 40 },
  mid: { factor: 0.34, cell: 250, y: FLOOR + 70 },
  near: { factor: 1, cell: 190, y: FLOOR + 210 },
  bed: { factor: 1, cell: 240, y: FLOOR + 230 },
  front: { factor: 1.7, cell: 620, y: H + 30 },
};
export const HORIZON = FLOOR - 40;
/** where a road carrier's wheels touch, the far traffic lane, a hull's waterline */
export const GROUND_Y = FLOOR + 420;
export const LANE_Y = FLOOR + 300;

type Weighted = [string, number][];
/** each region's grammar: weighted parts per layer, plus its traffic level and what the far line is */
type Recipe = { far: Weighted; mid: Weighted; near: Weighted; front: Weighted; sky: Weighted; traffic: number; pool: Weighted; water?: "mid" };
const R: Record<Region, Recipe> = {
  city: { sky: [["cloud", 3], ["birds", 1], ["none", 2]], far: [["skyline", 5], ["tower", 2]], mid: [["building", 5], ["shop", 3], ["mosque", 1], ["billboard", 1]], near: [["pole", 3], ["stall", 2], ["lamp", 2], ["sign", 1], ["bush", 1]], front: [["pole", 2], ["none", 3]], traffic: 1, pool: [["rickshaw", 4], ["cng", 3], ["bus", 2], ["car", 2], ["cycle", 1]] },
  village: { sky: [["cloud", 3], ["birds", 2], ["none", 1]], far: [["treeline", 4], ["hill", 1]], mid: [["hut", 3], ["palm", 3], ["banana", 2], ["pond", 1], ["haystack", 1], ["tree", 2]], near: [["tree", 3], ["bush", 2], ["fence", 2], ["cow", 1], ["none", 2]], front: [["grass", 3], ["none", 3]], traffic: 0.3, pool: [["rickshaw", 3], ["cycle", 3], ["cng", 1]] },
  field: { sky: [["cloud", 3], ["birds", 2], ["none", 1]], far: [["treeline", 3], ["hill", 1], ["flat", 2]], mid: [["paddy", 5], ["haystack", 2], ["tree", 2], ["egret", 1], ["hut", 1]], near: [["pole", 2], ["bush", 1], ["scarecrow", 1], ["none", 3], ["paddy", 2]], front: [["grass", 2], ["none", 4]], traffic: 0.25, pool: [["cycle", 2], ["rickshaw", 1], ["bus", 1], ["truck", 1]] },
  river: { sky: [["cloud", 3], ["birds", 2], ["none", 1]], far: [["treeline", 3], ["flat", 3]], mid: [["boat", 3], ["launch", 1], ["none", 3], ["netpole", 1]], near: [["reeds", 2], ["none", 3], ["post", 1], ["bush", 1]], front: [["reeds", 1], ["none", 4]], traffic: 0.35, pool: [["boat", 3], ["launch", 1]], water: "mid" },
  highway: { sky: [["cloud", 3], ["none", 2]], far: [["treeline", 3], ["hill", 2], ["tower", 1]], mid: [["tree", 4], ["factory", 1], ["billboard", 2], ["paddy", 2], ["none", 1]], near: [["pole", 3], ["kmpost", 2], ["tree", 2], ["sign", 1]], front: [["pole", 2], ["none", 3]], traffic: 0.8, pool: [["bus", 3], ["truck", 3], ["car", 3], ["cng", 1]] },
  forest: { sky: [["cloud", 2], ["birds", 2], ["none", 2]], far: [["treeline", 5], ["hill", 1]], mid: [["tree", 5], ["palm", 1], ["bush", 2]], near: [["tree", 3], ["bush", 3], ["none", 1]], front: [["tree", 2], ["grass", 2], ["none", 2]], traffic: 0.15, pool: [["cycle", 1], ["car", 1]] },
  beach: { sky: [["cloud", 3], ["birds", 2]], far: [["sea", 1]], mid: [["palm", 3], ["boat", 2], ["none", 3]], near: [["palm", 2], ["none", 3], ["bush", 1]], front: [["grass", 1], ["none", 4]], traffic: 0.2, pool: [["cng", 1], ["cycle", 1]], water: "mid" },
  // over the roofs of a town: the tops of the houses beyond a low rail, the towers far off
  roofs: { sky: [["cloud", 3], ["birds", 2], ["none", 1]], far: [["skyline", 4], ["tower", 2]], mid: [["building", 6], ["none", 1]], near: [["fence", 6], ["pole", 1]], front: [["none", 1]], traffic: 0, pool: [["car", 1]] },
  sky: { sky: [["cloud", 5]], far: [["fields", 1]], mid: [["cloud", 3], ["none", 2]], near: [["cloud", 2], ["none", 3]], front: [["none", 1]], traffic: 0.05, pool: [["plane", 1]] },
};
/** regions whose parts are seen through a gate, a culvert or a bridge where they meet the next */
const JOIN: Partial<Record<Region, string>> = { river: "bridge", city: "gate", village: "gate" };

const pick = (w: Weighted, u: number) => { const tot = w.reduce((s, [, n]) => s + n, 0); let a = u * tot; for (const [k, n] of w) { a -= n; if (a < 0) return k; } return w[w.length - 1][0]; };

export type TravelItem = {
  layer: LayerName;
  kind: string;
  /** screen x of the item's centre and its base line (stage px) */
  x: number; y: number;
  /** size multiplier and a 0..1 seeded variant (height, colour, how many windows) */
  s: number; v: number;
  /** the absolute cell index: a stable key, the same item frame after frame */
  i: number;
  region: Region;
  /** the ground it stands on is this much lower than ours, px: houses seen from a roof */
  sink?: number;
  /** the item stands at a join between two regions */
  join?: boolean;
};
export type OtherVehicle = { kind: string; x: number; y: number; s: number; face: 1 | -1; v: number; k: number };

export type TravelNow = {
  /** ground distance so far (px) and the speed right now (px/s) */
  dist: number; speed: number;
  /** where the regions blend: the region at screen centre now, the next one, and 0..1 between them */
  region: Region; bed: Bed;
  /** each layer's scroll offset (px, before direction) */
  offset: Record<LayerName, number>;
  items: TravelItem[];
  others: OtherVehicle[];
  /** the ride: bounce (px, + up) and sway (degrees) of the carrier and everyone on it */
  bob: number; sway: number;
  /** wheels and paddles turn by distance, so they never slide: wheel angle for a 1 px radius (radians) */
  roll: number;
};

/** which region a shot time belongs to (the distance is shared evenly between the regions in `through`) */
export const regionAtTime = (tr: Travel, u: number): Region => tr.through[clamp(Math.floor(clamp(u, 0, 0.9999) * tr.through.length), 0, tr.through.length - 1)] ?? "village";

/** the shot time (0..1) at which the carrier has covered ground distance d (the distance curve is monotone) */
function timeOfDistance(tr: Travel, d: number, dur: number, total = distanceAt(tr, 1, dur)): number {
  if (d <= 0) return 0;
  if (d >= total) return 1;
  if (!tr.speedKeys?.length) return d / Math.max(1e-6, total);
  let lo = 0, hi = 1;
  for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (distanceAt(tr, m, dur) < d) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/**
 * The region a layer's cell belongs to: the region of the moment the cell passes screen centre (its world x less
 * half a screen, over the layer's parallax factor, is the ground distance of that moment). So every layer changes
 * region at the same moment, and the drawing (water bands) can ask the same question as the item list.
 */
export function regionOfCell(tr: Travel, layer: LayerName, cell: number, durSec: number, total?: number): Region {
  const L = LAYERS[layer], dur = Math.max(0.01, fin(durSec, 4));
  return regionAtTime(tr, timeOfDistance(tr, (cell * L.cell + L.cell / 2 - W / 2) / Math.max(1e-6, L.factor), dur, total ?? distanceAt(tr, 1, dur)));
}

/**
 * The travelling world at shot time t (0..1) of a shot `durSec` long. `seed` is the shot's seed. Items are listed
 * back to front within each layer (sky first). Items off screen are not listed.
 */
export function travelAt(tr: Travel, t: number, durSec: number, seed: number): TravelNow {
  const dur = Math.max(0.01, fin(durSec, 4)), tt = clamp(fin(t, 0), 0, 1);
  const dist = distanceAt(tr, tt, dur);
  const dt = 0.5 / dur, speed = (distanceAt(tr, Math.min(1, tt + dt), dur) - distanceAt(tr, Math.max(0, tt - dt), dur)) / Math.max(1e-6, (Math.min(1, tt + dt) - Math.max(0, tt - dt)) * dur);
  const total = Math.max(1, distanceAt(tr, 1, dur));
  // a cell's region is the region of the moment it is at screen centre: that moment is where the distance curve
  // reaches (cell world x − W/2)/factor; a binary search on the (monotone) distance finds it in closed form
  const timeOfDist = (d: number) => timeOfDistance(tr, d, dur, total);
  const items: TravelItem[] = [];
  const offset = {} as Record<LayerName, number>;
  const bed = bedOf(tr);
  for (const name of Object.keys(LAYERS) as LayerName[]) {
    const L = LAYERS[name];
    const off = dist * L.factor;
    offset[name] = off;
    if (name === "bed") continue;
    // the world starts with a half screen of road already behind the carrier, so the strip is full at t=0
    const first = Math.floor((off - 200) / L.cell), last = Math.floor((off + W + 200) / L.cell);
    for (let i = first; i <= last; i++) {
      const wx = i * L.cell + L.cell / 2;
      const regionFor = (cell: number) => regionOfCell(tr, name, cell, dur, total);
      const region = regionFor(i);
      const rec = R[region];
      // the far line of the air is fields far below; of the sea, the sea itself; it never "joins"
      let kind = pick(rec[name as "sky" | "far" | "mid" | "near" | "front"], rand(seed, `tr.${name}.${i}`));
      const prev = regionFor(i - 1);
      const join = name === "near" && prev !== region && region !== "sky" ? true : false;
      // on the water the join is a landing (ghat) on the bank, never a road gate
      if (join) kind = bed === "water" ? "ghat" : JOIN[region] ?? JOIN[prev] ?? "gate";
      // poles keep a rhythm along roads and rails (every third cell) so wires can run between them
      else if (name === "near" && (region === "highway" || region === "city" || region === "field") && (bed === "road" || bed === "rail") && ((i % 3) + 3) % 3 === 0) kind = "pole";
      // a boat's near bank, a train's embankment: the bed decides what is close enough to whip past
      if (name === "near" && bed === "water" && !rec.water && kind !== "bridge") kind = rand(seed, `tr.bank.${i}`) < 0.5 ? "reeds" : kind;
      if (kind === "none") continue;
      const jitter = (rand(seed, `tr.${name}.${i}.dx`) - 0.5) * L.cell * (name === "near" && kind === "pole" ? 0 : 0.5);
      const sx = wx + jitter - off;
      if (sx < -L.cell - 260 || sx > W + L.cell + 260) continue;
      const v = rand(seed, `tr.${name}.${i}.v`);
      const s = name === "far" ? 0.85 + v * 0.4 : name === "mid" ? 0.8 + v * 0.35 : name === "near" ? 0.9 + v * 0.25 : name === "front" ? 1.6 + v * 0.6 : 0.7 + v * 0.6;
      const y = name === "sky" ? 140 + rand(seed, `tr.sky.${i}.y`) * 640 : L.y + (name === "mid" ? (rand(seed, `tr.mid.${i}.y`) - 0.5) * 30 : 0), sink = region === "roofs" && name === "mid" ? 190 : 0;
      items.push({ layer: name, kind, x: tr.dir === 1 ? sx : W - sx, y, s, v, i, region, ...(sink ? { sink } : {}), ...(join ? { join } : {}) });
    }
  }
  const others = otherVehicles(tr, tt, dur, seed, dist);
  // the ride: a rickshaw bumps on a rough road, a bus sways, a train clacks, a launch rolls on the swell
  const sec = tt * dur;
  const rough: Record<Carrier, [number, number, number]> = { feet: [0, 0, 1], rickshaw: [6, 1.4, 7], cycle: [3, 0.6, 6], motorbike: [3, 0.5, 9], cng: [4, 1, 9], car: [2, 0.4, 8], bus: [4, 1.2, 5], train: [2, 0.6, 11], boat: [7, 2.6, 0.5], launch: [5, 1.6, 0.35], plane: [3, 0.8, 2] };
  const [amp, swayA, freq] = rough[tr.carrier] ?? [0, 0, 1];
  const moving = clamp(speed / Math.max(1, tr.speed), 0, 1.5);
  const water = bed === "water";
  const bob = water ? amp * Math.sin(sec * Math.PI * 2 * freq + rand(seed, "tr.bob") * 6) : amp * moving * (Math.abs(noise(seed, "tr.bob", sec * freq)) * 2 - 0.6);
  const sway = water ? swayA * Math.sin(sec * Math.PI * 2 * freq * 0.8 + 1 + rand(seed, "tr.sway") * 6) : swayA * moving * noise(seed, "tr.sway", sec * freq * 0.4);
  const reg = regionAtTime(tr, timeOfDist(dist));
  return { dist, speed, region: reg, bed, offset, items, others, bob, sway, roll: dist * tr.dir };
}

/**
 * Other vehicles in the far lane: one seeded slot every `gap` seconds; a vehicle in slot k comes in at the screen
 * edge at its slot time and moves at its own speed relative to ours (oncoming ones fly past, slower ones in our
 * direction are overtaken, faster ones overtake us). A line in time per vehicle, so it is closed form.
 */
function otherVehicles(tr: Travel, t: number, dur: number, seed: number, dist: number): OtherVehicle[] {
  if (tr.carrier === "plane" || (tr.carrier === "feet" && tr.through.every((r) => r !== "city"))) return [];
  const out: OtherVehicle[] = [];
  const sec = t * dur, gap = 1.1, own = tr.speed;
  const lane = bedOf(tr) === "rail" ? null : bedOf(tr);
  if (!lane) return out;
  for (let k = Math.floor((sec - 6) / gap); k <= Math.floor(sec / gap) + 1; k++) {
    const tk = k * gap + rand(seed, `tr.o.${k}.t`) * gap * 0.6;
    if (tk > sec || tk < -6) continue;
    const region = regionAtTime(tr, tk / dur);
    const rec = R[region];
    if (rand(seed, `tr.o.${k}.on`) > rec.traffic * tr.traffic) continue;
    let kind = pick(rec.pool, rand(seed, `tr.o.${k}.kind`));
    // on water only boats; on a road no boats
    const isBoat = kind === "boat" || kind === "launch";
    if (lane === "water" && !isBoat) kind = "boat";
    if (lane !== "water" && isBoat) continue;
    const oncoming = rand(seed, `tr.o.${k}.dir`) < 0.6;
    const ownSpeed = CARRIER_SPEED[kind as Carrier] ?? 700;
    const vo = ownSpeed * (0.7 + rand(seed, `tr.o.${k}.v`) * 0.6);
    // screen speed of the other vehicle, in the direction of our travel (− means it moves back past us)
    const rel = oncoming ? -(own + vo) : vo - own;
    if (Math.abs(rel) < 40) continue;
    const enter = rel < 0 ? W + 300 : -300;
    const x = enter + rel * (sec - tk);
    if (x < -400 || x > W + 400) continue;
    const xs = tr.dir === 1 ? x : W - x;
    const face: 1 | -1 = (oncoming ? -tr.dir : tr.dir) as 1 | -1;
    out.push({ kind, x: xs, y: lane === "water" ? FLOOR + 150 : LANE_Y, s: lane === "water" ? 0.55 : 0.62, face, v: rand(seed, `tr.o.${k}.c`), k });
  }
  void dist;
  return out.sort((a, b) => a.k - b.k);
}

/** a road, a rail or water band repeats with this period (px): the bed is drawn from offset mod period, seamlessly */
export const BED_PERIOD: Record<Bed, number> = { road: 240, path: 180, rail: 90, water: 200, air: 600 };
export const bedPhase = (now: TravelNow, bed: Bed) => ((now.offset.bed % BED_PERIOD[bed]) + BED_PERIOD[bed]) % BED_PERIOD[bed];

// ───────────── the carrier: where it stands and where people sit on it ─────────────
export type Seat = { x: number; y: number; kind: "sit" | "stand" | "drive"; scale: number; face: 1 | -1;
  /** the driver's seat: where the hip, hands and feet go (ride.ts), in the vehicle's own px from the anchor, facing right */
  ride?: RideGeo };
/**
 * Where each vehicle's driver rides, in the vehicle's own drawing (travelview.tsx drawVehicle, facing right, base at
 * 0,0): the saddle, the handlebar grip and the crank of a cycle and a rickshaw (drawn there with their pedals), a
 * CNG's handlebar and footboard, a car's and a bus's steering wheel, the boatman's steering oar.
 */
export const CARRIER_RIDE: Partial<Record<Carrier, RideGeo>> = {
  rickshaw: { kind: "pedal", hip: { x: 175, y: -240 }, bar: { x: 258, y: -276 }, crank: { x: 150, y: -102, r: 28 }, lean: 16 },
  cycle: { kind: "pedal", hip: { x: -60, y: -237 }, bar: { x: 92, y: -256 }, crank: { x: -10, y: -88, r: 30 }, lean: 24 },
  motorbike: { kind: "drive", hip: { x: -30, y: -176 }, bar: { x: 104, y: -244 }, rest: { x: 34, y: -62 }, lean: 12 },
  cng: { kind: "drive", hip: { x: 112, y: -150 }, bar: { x: 196, y: -196 }, rest: { x: 196, y: -70 }, lean: 10 },
  car: { kind: "drive", hip: { x: 92, y: -122 }, bar: { x: 162, y: -176 }, rest: { x: 186, y: -72 }, lean: 6 },
  bus: { kind: "drive", hip: { x: 262, y: -268 }, bar: { x: 332, y: -306 }, rest: { x: 350, y: -192 }, lean: 6 },
  boat: { kind: "row", hip: { x: -236, y: -290 }, bar: { x: -205, y: -322 }, bar2: { x: -220, y: -295 }, lean: -4, stand: true },
};
/**
 * Where the carrier is drawn (stage px: the centre of its base) and the seats actors can take on it, for the side
 * view. The wiring agent puts actors on these (they inherit the ride's bob and sway). Facing follows `dir`.
 * The driver's seat (kind "drive", or the boat's oar) is placed under its ride's hip; a second passenger sits a
 * little behind and higher (further back in depth, smaller), never 80 px beside the first on the same bench.
 */
export function carrierAnchor(tr: Travel): { x: number; y: number; seats: Seat[] } {
  const d = tr.dir, cx = tr.cx ?? W / 2, y = (bedOf(tr) === "water" ? GROUND_Y - 10 : GROUND_Y) - (tr.lane ?? 0), B = tr.big ?? 1, p = (q: { x: number; y: number }) => ({ x: q.x * B, y: q.y * B });
  const at = (dx: number, dy: number, kind: Seat["kind"], scale = 1.05): Seat => ({ x: cx + dx * d * B, y: y + dy * B, kind, scale, face: d });
  // the driver's spot: under the ride's hip by a seated hip's height (the fit puts the hip exactly on the seat)
  const drive = (c: Carrier, scale = 1): Seat => { const g0 = (c === tr.carrier && tr.geo) || CARRIER_RIDE[c]!, g: RideGeo = B === 1 ? g0 : { ...g0, hip: p(g0.hip), ...(g0.bar ? { bar: p(g0.bar) } : {}), ...(g0.bar2 ? { bar2: p(g0.bar2) } : {}), ...(g0.rest ? { rest: p(g0.rest) } : {}), ...(g0.crank ? { crank: { ...p(g0.crank), r: g0.crank.r * B } } : {}) }; if (B !== 1) { const s = at(0, 0, g.stand ? "stand" : "drive", scale); return { ...s, x: cx + g.hip.x * d, y: y + g.hip.y + (g.stand ? 224 * B : 20) * scale, ride: g }; } return { ...at(g.hip.x, g.hip.y + (g.stand ? 224 : 20) * scale, g.stand ? "stand" : "drive", scale), ride: g }; };
  switch (tr.carrier) {
    case "rickshaw": return { x: cx, y, seats: [at(-18, -176, "sit"), at(-112, -192, "sit", 0.95), drive("rickshaw")] };
    case "cycle": return { x: cx, y, seats: [drive("cycle"), at(-164, -206, "sit", 0.95)] };
    case "motorbike": return { x: cx, y, seats: [drive("motorbike"), at(-118, -178, "sit", 0.96)] };
    case "cng": return { x: cx, y, seats: [at(-70, -150, "sit"), at(-122, -160, "sit", 0.96), drive("cng")] };
    case "car": return { x: cx, y, seats: [at(-110, -140, "sit", 0.9), drive("car", 0.9)] };
    case "bus": return { x: cx, y, seats: [at(-260, -250, "sit", 0.85), at(-40, -250, "sit", 0.85), drive("bus", 0.85)] };
    case "train": return { x: cx, y, seats: [at(-200, -290, "sit", 0.8), at(150, -290, "sit", 0.8)] };
    case "boat": return { x: cx, y, seats: [at(-60, -60, "sit"), at(90, -60, "sit"), drive("boat")] };
    case "launch": return { x: cx, y, seats: [at(-240, -150, "stand", 0.85), at(0, -150, "stand", 0.85), at(200, -150, "stand", 0.85)] };
    default: return { x: cx, y, seats: [at(0, 0, "stand", 1.25)] };
  }
}

/**
 * The set motion that suits a carrier (A17 × A10): a launch rolls on the swell, a country boat rocks more, a bus on
 * a broken road pitches a little. The wiring agent may hand this to setAt so people and loose things on the deck
 * react (setmotion.ts footingAt / looseAt). Null for carriers that do not rock.
 */
export function carrierSetMotion(tr: Travel): SetMotion | null {
  switch (tr.carrier) {
    case "launch": return { frame: "world", pivot: "keel", rock: { period: 3.4, roll: 2.5, pitch: 0.6 }, keys: [], loose: "slide", actors: "brace" };
    case "boat": return { frame: "world", pivot: "keel", rock: { period: 2.4, roll: 4, pitch: 0.8 }, keys: [], loose: "slide", actors: "brace" };
    case "bus": case "rickshaw": case "cng": return { frame: "world", pivot: "keel", rock: { period: 1.6, roll: 0.8, pitch: 0.4 }, keys: [], loose: "fixed", actors: "brace" };
    case "train": return { frame: "world", pivot: "keel", rock: { period: 1.1, roll: 0.5, pitch: 0 }, keys: [], loose: "fixed", actors: "brace" };
    default: return null;
  }
}

// ───────────── props moving on paths (World S4) ─────────────
export const PATH_KINDS = ["line", "arc", "bounce", "kite", "river", "points", "flutter"] as const;
export type PathKind = (typeof PATH_KINDS)[number];
export const PATH_PROPS = ["ball", "kite", "boat", "paper_plane", "bird", "leaf", "rickshaw", "cycle", "car", "bus", "cow", "balloon"] as const;
export type PathPropKind = (typeof PATH_PROPS)[number];
type Pt = { x: number; y: number };
export type PropPath = {
  id: string;
  prop: PathPropKind;
  path: PathKind;
  from: Pt; to: Pt;
  /** waypoints for `points` (a Catmull-Rom curve through them) */
  points?: Pt[];
  /** when it sets off and arrives (shot time 0..1) and how it eases */
  t0: number; t1: number; ease?: Ease;
  /** arc or first-bounce height (px); kite sway (px) */
  height: number;
  /** size multiplier */
  scale: number;
  /** keep going round (the path restarts) */
  loop?: boolean;
};

const pt = (v: unknown, d: Pt): Pt => {
  if (Array.isArray(v)) return { x: fin(v[0], d.x), y: fin(v[1], d.y) };
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; const x = fin(o.x, d.x), y = fin(o.y, d.y); return Math.abs(x) <= 1 && Math.abs(y) <= 1 && (x !== 0 || y !== 0) ? { x: x * W, y: y * H } : { x, y }; }
  return d;
};
/** reads a prop-on-a-path leniently; points may be stage px or 0..1 shares of the stage */
export function readPropPath(raw: unknown, n = 0): PropPath | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const prop = (PATH_PROPS as readonly string[]).includes(norm(r.prop ?? r.kind)) ? (norm(r.prop ?? r.kind) as PathPropKind) : null;
  if (!prop) return null;
  const defPath: Record<PathPropKind, PathKind> = { ball: "bounce", kite: "kite", boat: "river", paper_plane: "flutter", bird: "arc", leaf: "flutter", rickshaw: "line", cycle: "line", car: "line", bus: "line", cow: "line", balloon: "flutter" };
  const pk = norm(r.path ?? r.along);
  const path = (PATH_KINDS as readonly string[]).includes(pk) ? (pk as PathKind) : defPath[prop];
  const points = Array.isArray(r.points) ? r.points.slice(0, 8).map((p) => pt(p, { x: W / 2, y: H / 2 })) : undefined;
  const from = pt(r.from, points?.[0] ?? { x: 160, y: FLOOR + 380 }), to = pt(r.to, points?.[points.length - 1] ?? { x: 920, y: FLOOR + 380 });
  const t0 = clamp(fin(r.t0 ?? r.t, 0), 0, 1), t1 = clamp(fin(r.t1, fin(r.d, NaN) > 0 ? t0 + fin(r.d, 0.6) : 1), t0 + 0.02, 1);
  const ease = typeof r.ease === "string" && ["linear", "in", "out", "inOut", "hold", "back"].includes(r.ease) ? (r.ease as Ease) : undefined;
  return { id: typeof r.id === "string" && r.id ? r.id.slice(0, 24) : `path${n + 1}`, prop, path, from, to, ...(points && points.length >= 2 ? { points } : {}), t0, t1, ...(ease ? { ease } : {}), height: clamp(fin(r.height, path === "bounce" ? 420 : path === "kite" ? 60 : 260), 0, 1400), scale: clamp(fin(r.scale, 1), 0.2, 4), ...(r.loop ? { loop: true } : {}) };
}

/** a Catmull-Rom point at u (0..1) along a list of points, by equal segments */
function spline(ps: Pt[], u: number): Pt {
  if (ps.length === 1) return ps[0];
  const n = ps.length - 1, f = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), s = f - i;
  const p0 = ps[Math.max(0, i - 1)], p1 = ps[i], p2 = ps[i + 1], p3 = ps[Math.min(n, i + 2)];
  const c = (a: number, b: number, cc: number, d: number) => 0.5 * (2 * b + (-a + cc) * s + (2 * a - 5 * b + 4 * cc - d) * s * s + (-a + 3 * b - 3 * cc + d) * s * s * s);
  return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
}
const BOUNCE_E = 0.55, BOUNCES = 5;
/** hop k's share of the whole bounce time (each hop is shorter by the restitution) */
const hops = () => { const d = [...Array(BOUNCES)].map((_, k) => Math.pow(BOUNCE_E, k)); const tot = d.reduce((a, b) => a + b, 0); return d.map((x) => x / tot); };

export type PropNow = { on: boolean; x: number; y: number; rot: number; scale: number; u: number; face: 1 | -1; string?: { x: number; y: number } };
/**
 * Where a prop on a path is at shot time t. `on` is false before it sets off (it waits at `from`, drawn) — it is
 * always drawn; `u` is how far along (0..1). Rotation follows the tangent for vehicles and boats, spins for a ball.
 */
export function pathAt(p: PropPath, t: number, durSec: number, seed: number): PropNow {
  const dur = Math.max(0.01, fin(durSec, 4)), span = Math.max(0.02, p.t1 - p.t0);
  let raw = (clamp(fin(t, 0), 0, 1) - p.t0) / span;
  if (p.loop) raw = raw < 0 ? 0 : raw - Math.floor(raw);
  const u0 = clamp(raw, 0, 1);
  const u = p.path === "bounce" ? u0 : eased(u0, p.ease ?? (p.path === "kite" ? "out" : p.path === "line" || p.path === "river" ? "inOut" : undefined));
  const sec = clamp(fin(t, 0), 0, 1) * dur;
  const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
  const face: 1 | -1 = p.to.x >= p.from.x ? 1 : -1;
  const pos = (k: number): Pt => {
    switch (p.path) {
      case "arc": return { x: lerp(p.from.x, p.to.x, k), y: lerp(p.from.y, p.to.y, k) - 4 * p.height * k * (1 - k) };
      case "points": return spline(p.points ?? [p.from, p.to], k);
      case "river": { const x = lerp(p.from.x, p.to.x, k), y = lerp(p.from.y, p.to.y, k); return { x, y: y + Math.sin(k * Math.PI * 2.2) * 18 }; }
      case "flutter": { const x = lerp(p.from.x, p.to.x, k), y = lerp(p.from.y, p.to.y, k); return { x: x + noise(seed, `${p.id}.fx`, k * 3) * 60, y: y + Math.sin(k * Math.PI * 5) * 30 }; }
      case "kite": {
        // the kite climbs from the flyer's hand to its place in the sky, then hangs there swaying in the wind
        const x = lerp(p.from.x, p.to.x, k), y = lerp(p.from.y, p.to.y, k);
        return { x: x + noise(seed, `${p.id}.kx`, sec * 0.7) * p.height * k, y: y + noise(seed, `${p.id}.ky`, sec * 0.9 + 3) * p.height * 0.6 * k };
      }
      case "bounce": {
        // closed form bounces: each hop is a parabola, lower and shorter than the last by the restitution
        const d = hops();
        let a = 0, k2 = 0, s = 0;
        for (; k2 < d.length; k2++) { if (k <= a + d[k2] || k2 === d.length - 1) { s = clamp((k - a) / d[k2], 0, 1); break; } a += d[k2]; }
        const base = lerp(p.from.y, p.to.y, k);
        // the first hop starts at the top when thrown from above (from is higher than the ground at to)
        const hk = p.height * Math.pow(BOUNCE_E, 2 * k2);
        return { x: lerp(p.from.x, p.to.x, k), y: base - 4 * hk * s * (1 - s) };
      }
      default: return { x: lerp(p.from.x, p.to.x, k), y: lerp(p.from.y, p.to.y, k) };
    }
  };
  const here = pos(u), ahead = pos(Math.min(1, u + 0.01)), back = pos(Math.max(0, u - 0.01));
  const ang = (Math.atan2(ahead.y - back.y, ahead.x - back.x) * 180) / Math.PI;
  let rot = 0;
  if (p.prop === "ball") rot = ((u * Math.abs(p.to.x - p.from.x)) / (28 * p.scale)) * (180 / Math.PI) * face;
  else if (p.prop === "kite") rot = noise(seed, `${p.id}.kr`, sec * 1.3) * 16;
  else if (p.prop === "boat") rot = Math.sin(sec * 2.4 + rand(seed, p.id) * 6) * 3;
  else if (p.prop === "paper_plane" || p.prop === "bird" || p.prop === "leaf") rot = face === 1 ? ang : ang - 180;
  else if (p.path === "line" || p.path === "points") rot = Math.abs(ang) < 60 || Math.abs(ang) > 120 ? (face === 1 ? ang : ang - 180) * 0.5 : 0;
  if (p.prop === "leaf") rot += Math.sin(sec * 5) * 40;
  const on = fin(t, 0) >= p.t0 && (p.loop || u0 < 1 || p.path === "kite");
  return { on, x: here.x, y: here.y, rot, scale: p.scale, u: u0, face, ...(p.prop === "kite" ? { string: { x: p.from.x, y: p.from.y } } : {}) };
}

/**
 * The moments a prop on a path lands (a ball's bounces), for the contact bus: shot time, place, strength. The
 * wiring agent adds these as `land` contacts so the thud and the dust happen on the frame the picture shows it.
 */
export function pathContacts(p: PropPath): { t: number; x: number; y: number; strength: number; kind: "land" }[] {
  if (p.path !== "bounce") return p.path === "arc" && (p.prop === "ball") ? [{ t: p.t1, x: p.to.x, y: p.to.y, strength: 0.5, kind: "land" }] : [];
  const out: { t: number; x: number; y: number; strength: number; kind: "land" }[] = [];
  const d = hops(), span = p.t1 - p.t0;
  let a = 0;
  for (let k = 0; k < d.length; k++) {
    a += d[k];
    const t = p.t0 + a * span;
    if (t > 1) break;
    out.push({ t, x: p.from.x + (p.to.x - p.from.x) * a, y: p.from.y + (p.to.y - p.from.y) * a, strength: Math.round(clamp(0.7 * Math.pow(BOUNCE_E, k), 0.05, 1) * 100) / 100, kind: "land" });
  }
  return out;
}
