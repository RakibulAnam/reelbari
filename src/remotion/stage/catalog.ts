/**
 * The set kit: what a place can be built from, and where everything ends up.
 *
 * No place is prebuilt. A set is a shell (a room, or the outdoors with a backdrop) plus pieces chosen for the
 * story and put along the back of the stage. Each piece brings its own spots (where an actor can lie, sit or
 * stand in it) and its own behaviour (a door opens, a clock runs, a lamp lights). A story that needs something
 * the kit does not have designs it as a "thing" (parts on a 100 x 100 canvas, schema.ts) and it becomes a piece
 * like any other. This file is pure data and layout: the server reads it to check a direction, the renderer to
 * draw it.
 */
import type { Build, Solid } from "./design";
import type { RideGeo } from "./ride";

export const W = 1080, H = 1920;
/** where the back wall (or the horizon) meets the floor */
export const FLOOR = 1240;
/** furniture stands this far in front of the wall line */
export const BASE = 222;

export type SpotKind = "stand" | "sit" | "lie";
export type SpotDef = { dx: number; dy: number; scale: number; kind: SpotKind; layer: "piece" | "floor"; face?: 1 | -1; clip?: boolean;
  /** a driver's seat: the saddle, handlebar and pedals in stage px from the spot, facing the piece's way (ride.ts) */
  ride?: RideGeo;
  /** a seat on the floor itself (a mat): sitting there is cross-legged */
  ground?: boolean };
export type PieceDef = {
  w: number;
  row: "wall" | "back" | "floor";
  /** reaches up the wall, so nothing can hang above it */
  tall?: boolean;
  /** drawn mirrored when it stands on the right half */
  mirror?: boolean;
  where: "room" | "outdoor" | "any";
  /** centre height for wall pieces */
  wallY?: number;
  spots?: Record<string, SpotDef>;
  /** what the camera frames for an insert: offset from the piece's left edge and the floor line, and box height */
  mark: { dx: number; dy: number; h: number };
  /** what it can do, for the director: open (0..1), knock (0..1), value, on (0..1) */
  can?: ("open" | "knock" | "value" | "on")[];
  /** one line for the director */
  says: string;
};

const sit = (dx: number, face: 1 | -1, layer: "piece" | "floor" = "floor"): SpotDef => ({ dx, dy: 94, scale: 1.2, kind: "sit", layer, face });
const ground = (dx: number, face: 1 | -1): SpotDef => ({ dx, dy: 430, scale: 1.2, kind: "sit", layer: "floor", face, ground: true });
const stand = (dx: number, dy = 8, scale = 1.1, layer: "piece" | "floor" = "piece", clip = false): SpotDef => ({ dx, dy, scale, kind: "stand", layer, clip });

export const PIECES: Record<string, PieceDef> = {
  // on the wall
  window: { w: 392, row: "wall", where: "room", wallY: 520, mark: { dx: 196, dy: -720, h: 820 }, says: "grilled window with curtains; shows the sky (moon at night)" },
  clock: { w: 160, row: "wall", where: "room", wallY: 310, mark: { dx: 60, dy: -870, h: 640 }, can: ["value"], says: "wall clock; value = time in minutes since 12:00 (2:00 = 120), can run forward" },
  calendar: { w: 130, row: "wall", where: "room", wallY: 610, mark: { dx: 65, dy: -630, h: 600 }, says: "wall calendar" },
  picture: { w: 200, row: "wall", where: "room", wallY: 500, mark: { dx: 100, dy: -740, h: 640 }, says: "framed picture" },
  blackboard: { w: 560, row: "wall", where: "room", wallY: 600, mark: { dx: 280, dy: -640, h: 900 }, says: "classroom blackboard; label = what is written on it" },
  sign: { w: 460, row: "wall", where: "any", wallY: 330, mark: { dx: 230, dy: -910, h: 620 }, says: "signboard; label = its words (shop name, office name)" },
  tv: { w: 360, row: "wall", where: "room", wallY: 640, mark: { dx: 180, dy: -600, h: 760 }, can: ["on"], says: "wall TV; on = 1 lights the room with its glow" },
  // against the back
  door: { w: 306, row: "back", tall: true, where: "room", spots: { in: stand(153, 8, 1.1, "piece", true), outside: stand(430, 8, 1.1, "piece", true) }, mark: { dx: 113, dy: -345, h: 1000 }, can: ["open", "knock"], says: "door to the next room. Someone arriving starts at door.outside (unseen), and walks to door.in when it opens" },
  bed: { w: 660, row: "back", mirror: true, where: "room", spots: { lie: { dx: 342, dy: 90, scale: 1.2, kind: "lie", layer: "piece", face: 1 }, sit: sit(570, 1) }, mark: { dx: 330, dy: 10, h: 900 }, says: "bed with pillow and blanket (the blanket covers whoever lies in it)" },
  sofa: { w: 560, row: "back", where: "room", spots: { sitL: sit(148, 1), sitR: sit(412, -1) }, mark: { dx: 280, dy: -20, h: 900 }, says: "two-seat sofa; the two sit facing each other" },
  desk: { w: 470, row: "back", mirror: true, where: "room", spots: { sit: sit(120, 1, "piece") }, mark: { dx: 250, dy: -40, h: 900 }, says: "study or office desk with a chair, books and a lamp" },
  table: { w: 540, row: "back", where: "any", spots: { sitL: sit(86, 1, "piece"), sitR: sit(454, -1, "piece") }, mark: { dx: 270, dy: -20, h: 900 }, says: "dining table with a chair at each end" },
  chair: { w: 200, row: "back", mirror: true, where: "any", spots: { sit: sit(92, 1) }, mark: { dx: 100, dy: -20, h: 800 }, says: "a chair" },
  bench: { w: 460, row: "back", where: "any", spots: { sitL: sit(98, 1), sitR: sit(362, -1) }, mark: { dx: 230, dy: 0, h: 860 }, says: "wooden bench for two" },
  almirah: { w: 270, row: "back", tall: true, where: "room", mark: { dx: 135, dy: -260, h: 1000 }, says: "steel almirah (wardrobe)" },
  shelf: { w: 260, row: "back", tall: true, where: "room", mark: { dx: 130, dy: -260, h: 1000 }, says: "bookshelf" },
  fridge: { w: 220, row: "back", tall: true, where: "room", mark: { dx: 110, dy: -200, h: 900 }, can: ["open"], says: "fridge" },
  counter: { w: 520, row: "back", where: "any", spots: { behind: stand(260, 120, 1.15) }, mark: { dx: 260, dy: -80, h: 900 }, says: "shop or office counter; the keeper stands at counter.behind" },
  stall: { w: 600, row: "back", tall: true, where: "outdoor", spots: { behind: stand(300, 120, 1.15) }, mark: { dx: 300, dy: -160, h: 1000 }, says: "roadside tea stall with awning, kettle and jars; the seller stands at stall.behind; label = its name" },
  hut: { w: 580, row: "back", tall: true, where: "outdoor", spots: { in: stand(290, 8, 1.1, "piece", true), outside: stand(560, 8, 1.1, "piece", true) }, mark: { dx: 290, dy: -240, h: 1100 }, can: ["open", "knock"], says: "village house with a tin roof and a door (hut.in, hut.outside work like a door)" },
  building: { w: 520, row: "back", tall: true, where: "outdoor", spots: { in: stand(260, 8, 1.1, "piece", true), outside: stand(520, 8, 1.1, "piece", true) }, mark: { dx: 260, dy: -340, h: 1200 }, can: ["open", "knock"], says: "town building front with a door and windows; label = name on it (school, office, bank)" },
  tree: { w: 380, row: "back", tall: true, where: "outdoor", mark: { dx: 190, dy: -300, h: 1100 }, says: "big shady tree" },
  lamp: { w: 110, row: "back", tall: true, where: "outdoor", mark: { dx: 55, dy: -380, h: 1100 }, says: "street lamp; lights a pool on the ground at night" },
  rickshaw: { w: 470, row: "back", mirror: true, where: "outdoor", spots: { seat: { dx: 150, dy: 60, scale: 1.1, kind: "sit", layer: "piece", face: 1 }, driver: { dx: 347, dy: -32, scale: 1.1, kind: "sit", layer: "piece", face: 1, ride: { kind: "pedal", hip: { x: 0, y: -28 }, bar: { x: 67, y: -59 }, crank: { x: -42, y: 147, r: 26 }, lean: 16 } } }, mark: { dx: 235, dy: -60, h: 900 }, says: "cycle rickshaw; a passenger sits at rickshaw.seat and the puller at rickshaw.driver" },
  plant: { w: 150, row: "back", where: "any", mark: { dx: 75, dy: -60, h: 700 }, says: "potted plant" },
  // a thing designed for this story (see `thing` on the piece)
  thing: { w: 300, row: "back", where: "any", mark: { dx: 150, dy: -120, h: 900 }, says: "anything else the story needs, designed in parts: give thing = the id of a designed thing" },
  // on the floor
  rug: { w: 700, row: "floor", where: "room", spots: { sitL: ground(170, 1), sitR: ground(530, -1) }, mark: { dx: 350, dy: 450, h: 800 }, says: "floor rug; two can sit on it cross-legged (rug.sitL, rug.sitR)" },
  mat: { w: 620, row: "floor", where: "any", spots: { sitL: ground(150, 1), sitR: ground(470, -1) }, mark: { dx: 310, dy: 430, h: 760 }, says: "a woven mat (pati) on the floor or the ground; people sit on it cross-legged (mat.sitL, mat.sitR): a meal, a prayer, an evening chat" },
};

export const BACKDROPS = ["village", "city", "field", "river", "market", "none"] as const;
export const LIGHTS = ["day", "evening", "night", "lit"] as const;
export type SetPlan = {
  place: "room" | "outdoor";
  /** day, evening (warm), night (dark: only lamps, screens, the moon and open doors light it), lit (night outside, lights on inside) */
  light: (typeof LIGHTS)[number];
  wall: string;
  floor: string;
  backdrop: (typeof BACKDROPS)[number];
  /** a piece something is kicked or thrown at in this place: the back row leaves it in clear view */
  aim?: string;
  /** pieces the story touches: none of them is ever left out, however full the place is */
  must?: string[];
  /** kind "built" = a piece designed for this script: `build` is the id of a Build (design.ts) on the timeline */
  pieces: { id: string; kind: string; x: number; color?: string; label?: string; thing?: string; height?: number; build?: string }[];
};

export type Placed = { id: string; kind: string; x: number; w: number; flip: boolean; def: PieceDef; color?: string; label?: string; thing?: string; build?: Build };
export type Spot = { x: number; y: number; scale: number; kind: SpotKind; layer: string; face?: 1 | -1; clip?: { x: number; y: number; w: number; h: number }; ground?: boolean;
  /** a driver's seat (SpotDef.ride), in stage px from the spot, facing the spot's way */
  ride?: RideGeo };
export type Layout = { plan: SetPlan; placed: Placed[]; spots: Record<string, Spot>; marks: Record<string, { x: number; y: number; h: number }> };

/** Door openings actors are clipped to, by piece kind: [dx, top (dy), width] */
export const OPENINGS: Record<string, [number, number, number]> = { door: [22, -770, 262], hut: [190, -560, 200], building: [160, -620, 200] };

// ───────────── made-to-order pieces (design.ts) ─────────────
/** Stage pixels per centimetre of a designed piece. The rig's body (hip to floor, seated shin) is what furniture
 *  has to fit, so the scale comes from it: a 45 cm seat is where a seated hip is, a 200 cm door clears a head. */
export const CM = 3.3;
export type BuildFrame = {
  /** the piece's real bounds in cm, taken from its parts (ox, oy, oz: what to subtract from a part's `at`) */
  w: number; h: number; d: number; ox: number; oy: number; oz: number;
  /** px per cm for this piece (CM, less when it had to be shrunk to fit the stage) */
  k: number;
  /** on the stage: width and height in px, and the y (from the floor line) its bottom stands on */
  wpx: number; hpx: number; base: number;
  /** px a part moves up the picture for each cm it stands further back (the flat stage looks slightly down) */
  ok: number;
  wall: boolean;
};
const frames = new WeakMap<object, BuildFrame>();
/** Where a designed piece really is: its parts decide, not the size it claims. It is centred, and stood on the floor. */
export function frameOf(b: Build): BuildFrame {
  const hit = frames.get(b);
  if (hit) return hit;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of b.parts) {
    x0 = Math.min(x0, s.at[0] - s.size[0] / 2); x1 = Math.max(x1, s.at[0] + s.size[0] / 2);
    y0 = Math.min(y0, s.at[1] - s.size[1] / 2); y1 = Math.max(y1, s.at[1] + s.size[1] / 2);
    z0 = Math.min(z0, s.at[2] - s.size[2] / 2); z1 = Math.max(z1, s.at[2] + s.size[2] / 2);
  }
  const w = Math.max(10, x1 - x0), h = Math.max(5, y1 - y0), d = Math.max(2, z1 - z0);
  // a piece whose legs reach the floor stands on it, even if it was marked as hanging (reels made before the rule)
  const lowest = Math.min(...b.parts.map((p) => p.at[1] - p.size[1] / 2));
  const wall = (b.use === "wall" || b.hangs !== undefined) && !(lowest <= 12 && b.size[1] > 60 && b.use !== "wall");
  // a house front goes on up out of the picture (lib/studio/forms.ts floors): it keeps its size, its storeys are people's storeys
  const goesOn = (b.use === "wall" || b.use === "decor") && lowest <= 12 && h > 400 && b.size[1] < h * 0.6;
  const k = CM * Math.min(1, 860 / (w * CM), goesOn ? 1 : 1100 / (h * CM));
  const hpx = h * k;
  // on the wall: its bottom edge at `hangs`; a doorway stands in the wall; everything else on the furniture line
  const hangs = wall ? b.hangs ?? (h > 200 ? 0 : 150) : 0;
  const base = wall ? -(goesOn ? 0 : Math.min(hangs * CM, FLOOR - 60 - hpx)) : b.use === "doorway" ? 4 : BASE;
  const ok = wall || b.use === "doorway" ? 0 : Math.min(0.22 * k, 120 / d);
  const f: BuildFrame = { w, h, d, ox: (x0 + x1) / 2, oy: y0, oz: z0, k, wpx: Math.max(60, w * k), hpx, base, ok, wall };
  frames.set(b, f);
  return f;
}
/** A part's centre in the piece's own cm (x from the middle, y from its bottom, z from its back). */
export const partAt = (s: Solid, f: BuildFrame): [number, number, number] => [s.at[0] - f.ox, s.at[1] - f.oy, s.at[2] - f.oz];
const SEAT_CM: Record<string, number> = { seat: 45, bed: 50, vehicle: 60 };
/** How high people sit or lie on it, in the piece's own cm. */
export const seatCm = (b: Build, f = frameOf(b)) => Math.max(8, Math.min(f.h, (b.seatHeight ?? SEAT_CM[b.use] ?? 45) - f.oy));
/** The x (cm from the middle) of each place on it. */
export function seatsCm(b: Build, f = frameOf(b)): number[] {
  const n = Math.max(1, Math.min(3, b.places || b.seatX?.length || (b.use === "vehicle" ? 2 : 1)));
  const lim = Math.max(0, f.w / 2 - 22);
  const even = n === 1 ? [0] : n === 2 ? [-f.w / 4, f.w / 4] : [-f.w / 3, 0, f.w / 3];
  return even.map((x, i) => Math.max(-lim, Math.min(lim, b.seatX?.[i] !== undefined ? b.seatX[i] - f.ox : x)));
}
/** Which parts stand nearer than the person using the piece, so they are drawn over that person (a counter's
 *  front, a bed's blanket and near rail, the near side of a vehicle). */
export function partOver(b: Build, s: Solid, f = frameOf(b)): boolean {
  const [x, y, z] = partAt(s, f);
  if (b.use === "counter") return z >= f.d * 0.4;
  // a vehicle's near side covers its riders' legs; a small thing up at the handlebar (a bell, a lamp) is behind the
  // driver's hands, never over a face
  if (b.use === "vehicle") return z > f.d * 0.55 && !(Math.max(s.size[0], s.size[1]) < 32 && y > seatCm(b, f) + 20);
  if (b.use === "bed") {
    if (z - s.size[2] / 2 > f.d * 0.5) return true;
    // what lies on the mattress from the chest down: a blanket, not the pillow
    const top = seatCm(b, f);
    return y - s.size[1] / 2 >= top - 4 && s.size[1] < 40 && s.size[0] > 40 && x > bedHip(b, f) - 25;
  }
  return false;
}
/** where the hip rests on a bed (head to the left): the body is longer above the hip than below it */
function bedHip(b: Build, f: BuildFrame): number {
  if (b.seatX?.[0] !== undefined) return b.seatX[0] - f.ox;
  // the mattress is the widest thing whose top is where people lie
  const top = seatCm(b, f);
  const m = b.parts.filter((s) => Math.abs(partAt(s, f)[1] + s.size[1] / 2 - top) < 12).sort((p, q) => q.size[0] - p.size[0])[0];
  return Math.min((m ? partAt(m, f)[0] : 0) + 40, f.w / 2 - 70);
}
/**
 * The driver's place on a designed vehicle: the build's own `drive` (saddle, handlebar, pedals) when it gives one, else
 * read from its parts: a small part right under the driver a little higher than the bench is the saddle, the most
 * forward part between the saddle and a metre above it is the handlebar. Feet rest forward, low, on the frame.
 */
function builtDriver(b: Build, f: BuildFrame, sp: SpotDef, x: number, top: number, py: (y: number, z: number) => number): SpotDef {
  const { k } = f, cx = f.wpx / 2, z = f.d * 0.5;
  const at = (xc: number, yc: number) => ({ x: cx + xc * k, y: py(yc, z) });
  let seat = { x, y: top }, bar: { x: number; y: number } | null = null, crank: { x: number; y: number } | null = null;
  if (b.drive) {
    seat = { x: b.drive.seat[0] - f.ox, y: b.drive.seat[1] - f.oy };
    bar = { x: b.drive.bar[0] - f.ox, y: b.drive.bar[1] - f.oy };
    if (b.drive.pedals) crank = { x: b.drive.pedals[0] - f.ox, y: b.drive.pedals[1] - f.oy };
  } else {
    const parts = b.parts.map((s) => { const [px, py0] = partAt(s, f); return { x: px, top: py0 + s.size[1] / 2, y: py0, w: s.size[0], h: s.size[1] }; });
    const saddle = parts.filter((q) => Math.abs(q.x - x) < 30 && q.w < 50 && q.top > top + 6 && q.top < top + 45).sort((p, q) => q.top - p.top)[0];
    if (saddle) seat = { x: saddle.x, y: saddle.top };
    const ahead = parts.filter((q) => q.x > seat.x + 8 && q.y > seat.y + 20 && q.y < seat.y + 100 && q.w < 40).sort((p, q) => q.x - p.x || q.y - p.y)[0];
    bar = ahead ? { x: ahead.x, y: ahead.y } : { x: seat.x + 32, y: seat.y + 52 };
  }
  const s0 = at(seat.x, seat.y), hip = { x: s0.x, y: s0.y };
  const spot = { x: hip.x, y: hip.y + 20 * sp.scale };
  const rel = (p: { x: number; y: number }) => ({ x: p.x - spot.x, y: p.y - spot.y });
  const b1 = at(bar.x, bar.y);
  const ride: RideGeo = crank
    ? { kind: "pedal", hip: rel(hip), bar: rel(b1), crank: { ...rel(at(crank.x, crank.y)), r: 15 * k }, lean: 16 }
    : { kind: "drive", hip: rel(hip), bar: rel(b1), rest: rel(at(seat.x + 26, Math.max(8, seat.y - 48))), lean: 12 };
  return { ...sp, dx: spot.x, dy: spot.y, ride };
}
const defs = new WeakMap<object, PieceDef>();
/** A designed piece as a piece of the kit: how wide it is, where it goes, and the spots people use on it. */
export function builtDef(b: Build): PieceDef {
  const hit = defs.get(b);
  if (hit) return hit;
  const f = frameOf(b), { k } = f, cx = f.wpx / 2;
  const py = (y: number, z: number) => f.base - y * k - (f.d - z) * f.ok;
  const top = seatCm(b, f), xs = seatsCm(b, f);
  const spots: Record<string, SpotDef> = {};
  if (b.use === "seat") xs.forEach((x, i) => { spots[i ? `sit${i + 1}` : "sit"] = { dx: cx + x * k, dy: py(top, f.d * 0.8), scale: 1.2, kind: "sit", layer: "floor" }; });
  else if (b.use === "bed") {
    spots.lie = { dx: cx + bedHip(b, f) * k, dy: py(top, f.d * 0.5), scale: 1.2, kind: "lie", layer: "piece", face: 1 };
    spots.sit = { dx: cx + (f.w / 2 - 28) * k, dy: py(top, f.d), scale: 1.2, kind: "sit", layer: "floor", face: 1 };
  } else if (b.use === "counter") spots.behind = stand(cx + (b.seatX?.[0] !== undefined ? b.seatX[0] - f.ox : 0) * k, f.base - 100, 1.15);
  else if (b.use === "doorway") { spots.in = stand(cx, 8, 1.1, "piece", true); spots.outside = stand(f.wpx + 124, 8, 1.1, "piece", true); }
  else if (b.use === "vehicle") {
    // it faces right: whoever drives sits furthest forward, on the saddle or driver's seat, hands on the bar
    const order = [...xs].sort((p, q) => q - p);
    order.forEach((x, i) => { spots[i === 0 ? "driver" : i === 1 ? "seat" : `seat${i}`] = { dx: cx + x * k, dy: py(top, f.d * 0.5), scale: 1.1, kind: "sit", layer: "piece", face: 1 }; });
    if (spots.driver) spots.driver = builtDriver(b, f, spots.driver, order[0] ?? 0, top, py);
  }
  const def: PieceDef = {
    w: f.wpx, row: f.wall ? "wall" : "back", tall: f.h > 150, where: "any",
    wallY: f.wall ? FLOOR + f.base - f.hpx / 2 : undefined,
    spots: Object.keys(spots).length ? spots : undefined,
    mark: { dx: cx, dy: f.base - f.hpx / 2 - (f.d * f.ok) / 2, h: Math.max(700, Math.min(1500, f.hpx * 2.2)) },
    says: b.what,
  };
  defs.set(b, def);
  return def;
}

const RICKSHAW_WORDS = /\brickshaw\b|রিকশা|রিক্সা/i;
const RIDEABLE = /^(?:rickshaw|cng|cycle|bicycle|car|boat|cart|van|bus|motorbike)/;
/** Places every piece: nothing overlaps, nothing hangs above a tall piece, everything stays on the stage. */
export function layoutSet(plan0: SetPlan, thingHeights: Record<string, number> = {}, builds: Record<string, Build> | Build[] = {}): Layout {
  const byId: Record<string, Build> = Array.isArray(builds) ? Object.fromEntries(builds.map((b) => [b.id, b])) : builds;
  // a cycle rickshaw somebody designed for the story is drawn as the kit's own rickshaw outdoors: its saddle, bar and
  // pedals are fitted to a rider and its size is right beside people (a designed one came out as a tall cart)
  const kitRide = (p: SetPlan["pieces"][number]) => {
    if (p.kind !== "built" || !p.build || plan0.place === "room") return false;
    const b = byId[p.build], txt = `${p.build} ${b?.what ?? ""}`;
    return RICKSHAW_WORDS.test(txt) && !/\b(?:auto|cng|e-?rickshaw|easy ?bike|toy|model|miniature)\b|অটো|সিএনজি|খেলনা/i.test(txt);
  };
  const plan: SetPlan = plan0.pieces.some(kitRide) ? { ...plan0, pieces: plan0.pieces.map((p) => (kitRide(p) ? { ...p, kind: "rickshaw", build: undefined } : p)) } : plan0;
  const buildOf = (p: SetPlan["pieces"][number]) => (p.kind === "built" && p.build ? byId[p.build] : undefined);
  // a designed piece brings its own definition; a kit piece has one in PIECES
  const defOf = (p: SetPlan["pieces"][number]): PieceDef | undefined => { if (p.kind === "built") { const b = buildOf(p); return b ? builtDef(b) : undefined; } return PIECES[p.kind]; };
  const ok = plan.pieces.filter((p) => { const d = defOf(p); return !!d && (d.where === "any" || d.where === plan.place); });
  const used = new Set<string>();
  const mk = (p: SetPlan["pieces"][number]): Placed => {
    const def = defOf(p)!;
    let id = (p.id || p.kind).toLowerCase().replace(/[^a-z0-9]/g, "") || p.kind;
    while (used.has(id)) id += "2";
    used.add(id);
    const w = p.kind === "thing" ? Math.max(120, Math.min(700, (thingHeights[p.thing ?? ""] ?? 1) * 560)) : def.w;
    const cx = (Math.max(0, Math.min(100, p.x)) / 100) * W;
    return { id, kind: p.kind, x: cx - w / 2, w, flip: !!def.mirror && cx > W / 2, def, color: p.color, label: p.label, thing: p.thing, build: buildOf(p) };
  };
  // the back row: keep what fits, left to right, then push apart
  let back = ok.filter((p) => defOf(p)!.row === "back").map(mk);
  // pieces never touch: what does not fit across the stage with a clear gap between each is left out
  // (designed pieces are real sizes and the stage is only about 3.2 m wide: they may stand closer before one is left out)
  const widths = () => back.reduce((s, p) => s + p.w, 0);
  const tight = back.some((p) => p.build);
  // what a scene's action is aimed at (plan.aim) is never the piece left out
  const aimId = (plan.aim ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const plain = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, ""), must = new Set((plan.must ?? []).map(plain)), over = () => widths() + (tight ? 36 : 70) * (back.length - 1) > W - 20;
  // what the story touches stays: the others go, then the wide things stand closer (a hoop's place is its post, not its height)
  if (must.size) { while (over() && back.some((p) => !must.has(p.id))) { let k = back.length - 1; while (must.has(back[k].id)) k--; back.splice(k, 1); } if (over()) for (const p of back) if (p.kind === "thing" && p.w > 240) { p.x += (p.w - 240) / 2; p.w = 240; } }
  while (!must.size && back.length > 1 && widths() + (tight ? 36 : 70) * (back.length - 1) > W - 20) {
    // what the story is about stays: a seat or a plant goes before a vehicle, or a thing of the story, does
    const dear = (p: Placed) => p.kind === "thing" || RIDEABLE.test(p.kind); let drop = back.length - 1;
    if (dear(back[drop])) for (let k = drop; k >= 0; k--) if (!dear(back[k]) && back[k].id !== aimId && /^(?:chair|bench|stool|plant|shelf|lamp|bin|pots?)/.test(back[k].kind)) { drop = k; break; }
    while (drop > 0 && aimId && back[drop].id === aimId) drop--;
    if (aimId && back[drop].id === aimId) break;
    back.splice(drop, 1);
  }
  const GAP = (tight || must.size) && back.length > 1 ? Math.max(must.size ? 14 : 36, Math.min(70, Math.floor((W - 20 - widths()) / (back.length - 1)))) : 70;
  back.sort((a, b) => a.x - b.x);
  // somebody lying on a bed is seen from head to foot: the bed stands far enough in for the head, as far as there is room
  const spare = Math.max(0, W - 20 - widths() - GAP * (back.length - 1)), headIn = (p: Placed | undefined, right: boolean) => { const lie = p?.def.spots?.lie; if (!p || !lie || (lie.face ?? 1) < 0) return 10; const flip = !!p.def.mirror && right; return flip === right ? Math.max(10, Math.min(10 + spare, 430 - lie.dx)) : 10; };
  for (let pass = 0; pass < 30; pass++) {
    for (let i = 0; i < back.length - 1; i++) {
      const a = back[i], b = back[i + 1], over = a.x + a.w + GAP - b.x;
      if (over > 0) { a.x -= over / 2; b.x += over / 2; }
    }
    const first = back[0], last = back[back.length - 1];
    const l0 = headIn(first, false), r0 = back.length > 1 || first?.def.mirror ? headIn(last, true) : 10;
    if (first && first.x < l0) first.x = l0;
    if (last && last.x + last.w > W - r0) last.x = Math.max(back.length > 1 ? -W : l0, W - r0 - last.w);
  }
  // whoever sits at a table reaches what stands on it: a seat the story uses stands close to the table it uses
  if (must.size) { const say = (p: Placed) => `${p.id} ${p.kind} ${p.build?.what ?? ""}`, isTable = (p: Placed) => /table|desk/.test(say(p)), isSeat = (p: Placed) => !isTable(p) && /chair|stool|sofa|couch|bench/.test(say(p)), ti = back.findIndex((p) => must.has(p.id) && isTable(p)); if (ti >= 0) { for (const d of [-1, 1] as const) { const q = back[ti + d], t = back[ti]; if (q && must.has(q.id) && isSeat(q)) { const to = d < 0 ? t.x - 24 - q.w : t.x + t.w + 24; if (d < 0 ? q.x < to : q.x > to) q.x = to; } } } }
  for (const p of back) p.flip = !!p.def.mirror && p.x + p.w / 2 > W / 2;
  // the wall: free of tall pieces and of each other
  const walls: Placed[] = [];
  // things hang on a wall, and only a room has one
  if (plan.place === "room") {
    for (const p of ok.filter((q) => defOf(q)!.row === "wall").map(mk)) {
      // a designed piece knows how high it reaches: something may hang above it if it clears its top
      const topOf = (b: Placed) => { const f = frameOf(b.build!); return FLOOR + f.base - f.hpx - f.d * f.ok; };
      const bottom = p.build ? FLOOR + frameOf(p.build).base : (p.def.wallY ?? 0) + 160;
      const blocked = (x: number) => x < 10 || x + p.w > W - 10
        || back.some((b) => (b.build ? topOf(b) < bottom + 20 : b.def.tall) && x < b.x + b.w + 16 && x + p.w > b.x - 16)
        || walls.some((o) => x < o.x + o.w + 24 && x + p.w > o.x - 24 && Math.abs((o.def.wallY ?? 0) - (p.def.wallY ?? 0)) < 330);
      let best: number | null = null;
      for (let d = 0; d <= W && best === null; d += 20) for (const x of [p.x - d, p.x + d]) if (!blocked(x)) { best = x; break; }
      if (best !== null) walls.push({ ...p, x: best });
    }
  }
  const floor = ok.filter((p) => defOf(p)!.row === "floor").map(mk);
  const placed = [...walls, ...back, ...floor];
  const spots: Layout["spots"] = {
    left: { x: 170, y: FLOOR + 370, scale: 1.25, kind: "stand", layer: "floor" },
    center: { x: 540, y: FLOOR + 400, scale: 1.25, kind: "stand", layer: "floor" },
    right: { x: 910, y: FLOOR + 370, scale: 1.25, kind: "stand", layer: "floor" },
    // the back row: onlookers stand here, a little smaller, shoulder to shoulder behind whoever the scene is about.
    // Five of them fit across, so a crowd of six is one in front and five watching.
    backLeft: { x: 305, y: FLOOR + 222, scale: 0.86, kind: "stand", layer: "floor" },
    backRight: { x: 675, y: FLOOR + 222, scale: 0.86, kind: "stand", layer: "floor" },
    backCenter: { x: 490, y: FLOOR + 222, scale: 0.86, kind: "stand", layer: "floor" },
    backFarLeft: { x: 120, y: FLOOR + 222, scale: 0.86, kind: "stand", layer: "floor" },
    backFarRight: { x: 860, y: FLOOR + 222, scale: 0.86, kind: "stand", layer: "floor" },
    offLeft: { x: -220, y: FLOOR + 370, scale: 1.25, kind: "stand", layer: "floor" },
    offRight: { x: W + 220, y: FLOOR + 370, scale: 1.25, kind: "stand", layer: "floor" },
  };
  // when something here is a target, the onlookers' row gathers on the open side of it
  const aimed = plan.aim ? placed.find((p) => p.id === plan.aim) : undefined;
  if (aimed) {
    const tx = aimed.x + aimed.w / 2, leftSide = tx > W / 2, x0 = leftSide ? 95 : Math.min(W - 95, tx + 200), x1 = leftSide ? Math.max(95, tx - 200) : W - 95;
    ["backFarLeft", "backLeft", "backCenter", "backRight", "backFarRight"].forEach((n, i) => { spots[n] = { ...spots[n], x: x0 + ((x1 - x0) * i) / 4, scale: 0.84 }; });
  }
  const marks: Layout["marks"] = { room: { x: W / 2, y: H / 2, h: H } };
  for (const p of placed) {
    const lx = (dx: number) => (p.flip ? p.x + p.w - dx : p.x + dx);
    // a designed thing can be any size: the camera frames the thing itself, with room around it
    const tall = p.kind === "thing" ? Math.min(900, (thingHeights[p.thing ?? ""] ?? 1) * 640) : 0;
    marks[p.id] = p.kind === "thing" ? { x: p.x + p.w / 2, y: FLOOR + BASE - 30 - tall / 2, h: Math.max(760, tall * 2.4) } : { x: lx(p.def.mark.dx), y: FLOOR + p.def.mark.dy, h: p.def.mark.h };
    // a designed doorway is its own opening
    const op: [number, number, number] | undefined = p.build ? [0, frameOf(p.build).base - frameOf(p.build).hpx, p.w] : OPENINGS[p.kind];
    for (const [name, s] of Object.entries(p.def.spots ?? {})) {
      spots[`${p.id}.${name}`] = {
        x: lx(s.dx), y: FLOOR + s.dy, scale: s.scale, kind: s.kind, layer: s.layer === "piece" ? p.id : "floor",
        face: s.face ? ((p.flip ? -s.face : s.face) as 1 | -1) : undefined,
        clip: s.clip && op ? { x: p.flip ? p.x + p.w - op[0] - op[2] : p.x + op[0], y: FLOOR + op[1], w: op[2], h: -op[1] + 40 } : undefined,
        ...(s.ride ? { ride: s.ride } : {}), ...(s.ground ? { ground: true } : {}),
      };
    }
    // in front of any back piece
    // in front of any back piece; a customer stands to one side so the keeper behind stays in view
    if (p.def.row === "back") {
      // beside a piece somebody sits, lies or serves at (towards the middle of the stage), so nobody stands in front of them
      // (and beside anything designed for this story, so it stays in view)
      const manned = !!p.build || (!!p.def.spots && Object.values(p.def.spots).some((q) => q.kind !== "stand" || q === p.def.spots!.behind));
      const mid = p.x + p.w / 2 > W / 2;
      // beside a vehicle (anything with a saddle or a driver's seat) somebody stands clear of its wheels and bars,
      // at the frame's edge when it fills the middle of the stage: never half inside the front wheel
      const vehicle = Object.values(p.def.spots ?? {}).some((q) => !!q.ride);
      if (vehicle) {
        // on the side passengers board (the seat's end, away from the driver), else the other side
        const seatDx = Object.values(p.def.spots ?? {}).find((q) => q.kind === "sit" && !q.ride)?.dx ?? p.w / 2;
        const driverDx = Object.values(p.def.spots ?? {}).find((q) => !!q.ride)?.dx ?? p.w / 2;
        const seatLeft = (seatDx < driverDx) !== !!p.flip;
        const L = Math.max(110, p.x - 170), R = Math.min(W - 110, p.x + p.w + 170);
        const okL = p.x - L >= 120, okR = R - (p.x + p.w) >= 120;
        const x = seatLeft ? (okL ? L : okR ? R : L) : okR ? R : okL ? L : R;
        spots[`${p.id}.front`] = { x, y: FLOOR + 360, scale: 1.25, kind: "stand", layer: "floor" };
        continue;
      }
      const side = manned ? (mid ? p.x - 110 : p.x + p.w + 110) : p.x + p.w / 2;
      const inward = manned ? (mid ? p.x + 30 : p.x + p.w - 30) : side;
      spots[`${p.id}.front`] = { x: Math.max(130, Math.min(W - 130, side < 130 || side > W - 130 ? inward : side)), y: FLOOR + 360, scale: 1.25, kind: "stand", layer: "floor" };
    }
  }
  // nobody on the open floor stands right in front of a low piece (a table, a chair, a bench): from the front that
  // reads as standing ON it. The floor spot moves to the nearer free side.
  for (const g of ["left", "center", "right"]) {
    const sp = spots[g];
    for (const p of placed) {
      if (p.def.row !== "back" || p.def.tall || p.w > 520) continue;
      const c = p.x + p.w / 2, reach = p.w / 2 + 90;
      if (Math.abs(sp.x - c) < reach) sp.x = Math.max(120, Math.min(W - 120, sp.x >= c ? c + reach : c - reach));
    }
  }
  // nobody on the open floor stands in front of the person behind a counter: they step to the side
  for (const [name, b] of Object.entries(spots)) {
    if (!name.endsWith(".behind")) continue;
    for (const g of ["left", "center", "right"]) {
      const sp = spots[g];
      if (Math.abs(sp.x - b.x) < 190) sp.x = b.x > W / 2 ? b.x - 250 : b.x + 250;
      if (sp.x < 130 || sp.x > W - 130) sp.x = b.x > W / 2 ? Math.max(130, b.x - 250) : Math.min(W - 130, b.x + 250);
    }
  }
  // the rules above can stack two floor spots on one place (the side free of a counter is the same for "center" and
  // "right"): the front row is spread back out, in its own order, at least a body and a half apart, so two people
  // sent to different spots never stand inside each other. A set with a vehicle keeps its own sides (below).
  if (!placed.some((p) => Object.values(p.def.spots ?? {}).some((q) => !!q.ride))) {
    const row = Object.entries(spots).filter(([n, q]) => q.kind === "stand" && q.layer === "floor" && !n.startsWith("off") && !n.startsWith("back") && (["left", "center", "right"].includes(n) || n.endsWith(".front"))).map(([n, q]) => ({ n, q })).sort((a, b) => a.q.x - b.q.x || a.n.localeCompare(b.n));
    if (row.length > 1) {
      // nobody is spread into the column in front of whoever stands behind a counter
      const keep = Object.entries(spots).filter(([n]) => n.endsWith(".behind")).map(([, b]) => [b.x - 130, b.x + 130] as const);
      const banned = (x: number) => keep.find(([a, b]) => x > a && x < b);
      const lo = 150, hi = W - 150;
      const xs0 = row.map((r) => r.q.x);
      const pack = (gap: number): number[] | null => {
        const out: number[] = [];
        for (const x of xs0) {
          let p = Math.max(x, out.length ? out[out.length - 1] + gap : lo);
          for (let k = 0, b = banned(p); b && k < 4; k++, b = banned(p)) p = b[1];
          out.push(p);
        }
        // too far right: pull back from the right end, stepping over a counter's column the other way
        for (let i = out.length - 1; i >= 0; i--) {
          let p = Math.min(out[i], i === out.length - 1 ? hi : out[i + 1] - gap);
          for (let k = 0, b = banned(p); b && k < 4; k++, b = banned(p)) p = b[0];
          out[i] = p;
        }
        return out[0] >= lo - 1 && out.every((x, i) => i === 0 || x - out[i - 1] >= gap - 1) ? out : null;
      };
      if (xs0.some((x, i) => i > 0 && x - xs0[i - 1] < 200)) {
        let xs: number[] | null = null;
        for (let gap = 230; gap >= 160 && !xs; gap -= 10) xs = pack(gap);
        if (xs) {
          row.forEach((r, i) => { r.q.x = Math.round(xs![i]); });
          // left, center and right keep their own order whatever the spread did
          const lcr = ["left", "center", "right"].map((n) => spots[n]).filter(Boolean), sorted = lcr.map((q) => q.x).sort((a, b) => a - b);
          lcr.forEach((q, i) => { q.x = sorted[i]; });
        }
      }
    }
  }
  // and nobody stands on the open floor in front of a vehicle (a rickshaw parked mid-stage): standing spots in front
  // of its wheels move clear to the nearer side with room, or stay where they are when there is none
  for (const p of placed) {
    if (!Object.values(p.def.spots ?? {}).some((q) => !!q.ride)) continue;
    const lo = p.x - 150, hi = p.x + p.w + 150;
    for (const [name, sp] of Object.entries(spots)) {
      if (sp.kind !== "stand" || sp.layer !== "floor" || name.startsWith("off") || name.startsWith(`${p.id}.`)) continue;
      if (sp.x <= lo || sp.x >= hi) continue;
      const toL = lo >= 110 ? lo : null, toR = hi <= W - 110 ? hi : null;
      // the side with fewer people standing there already, else the nearer one
      const back = name.startsWith("back");
      const floorX = Object.entries(spots).filter(([n, q]) => q !== sp && q.kind === "stand" && q.layer === "floor" && !n.startsWith("off") && n.startsWith("back") === back).map(([, q]) => q.x);
      const nL = floorX.filter((x) => x <= lo).length, nR = floorX.filter((x) => x >= hi).length;
      // a spot named for a side keeps to that side (a ripple "from the left" starts at the left): with no room there
      // it stays where it was
      if (/left/i.test(name) && toL === null || /right/i.test(name) && toR === null) continue;
      const to = toL === null ? toR : toR === null ? toL : /left/i.test(name) ? toL : /right/i.test(name) ? toR : nL !== nR ? (nL < nR ? toL : toR) : sp.x - lo <= hi - sp.x ? toL : toR;
      if (to !== null) sp.x = to;
    }
  }
  moreSpots(spots, placed);
  return { plan, placed, spots, marks };
}

/** where the top of a kit piece is (from its left edge, from the floor line), for whoever climbs onto it or what lies on it */
const TOPS: Record<string, [number, number]> = { table: [270, 14], desk: [335, 16], bench: [230, 86], chair: [92, 94], bed: [420, 88], sofa: [280, 94], counter: [260, -168], stall: [300, -158], fridge: [110, -430], almirah: [135, -520] };
/** where one can sit, stand or put something: the highest broad level of a piece, not the tip of the lamp post, the handle or the jar on it; undefined when its very top is that */
function flatCm(b: NonNullable<Placed["build"]>): number | undefined {
  const flat = b.parts.filter((q) => (q.shape === "box" || q.shape === "cyl" && !q.tilt) && q.size[0] >= b.size[0] * 0.5 && Math.abs(q.at[0]) < b.size[0] * 0.2).map((q) => q.at[1] + q.size[1] / 2); const top = flat.length ? Math.max(...flat) : 0;
  return top > 4 && top < b.size[1] * 0.75 && top < 110 ? top : undefined;
}
/** the top of any placed piece, stage px; null for what hangs on a wall or has no top to speak of */
export function topOf(p: Placed): { x: number; y: number } | null {
  if (p.kind === "thing" && p.thing === "stairs") { const u = Math.min(0.92, Math.max(0.5, (930 - p.x) / p.w)); /* (the highest step that is still well inside the picture) */ return { x: p.x + p.w * u, y: FLOOR + BASE - 30 - p.w * 0.12 * (Math.min(6, Math.floor(u / 0.143)) + 1) }; }
  if (p.kind === "thing" && p.thing === "stonesteps") return { x: p.x + p.w / 2, y: FLOOR + BASE - 30 - 200 };
  if (p.def.row !== "back" || p.kind === "thing") return null;
  if (p.build) { const f = frameOf(p.build), seat = p.build.use === "seat" || p.build.use === "bed" || /* (a desk with screens behind it: one sits on the desk) */ !!p.build.places && !!p.build.seatHeight && p.build.seatHeight < p.build.size[1] * 0.8; return p.build.use === "doorway" ? null : { x: p.x + p.w / 2, y: FLOOR + f.base - (seat ? seatCm(p.build, f) * f.k : (flatCm(p.build) ?? p.build.size[1]) / p.build.size[1] * f.hpx) - f.d * f.ok * 0.5 }; }
  const t = TOPS[p.kind];
  return t ? { x: p.flip ? p.x + p.w - t[0] : p.x + t[0], y: FLOOR + t[1] } : null;
}
/** a point of the open floor written as a spot name, smaller the further back it is; null for any other name */
export function floorSpot(n: string): Spot | null {
  const m = /^@(-?\d+),(-?\d+)(:g|:on\.[a-z]+\d*\.(?:drive|ride))?$/.exec(n);
  if (!m) return null;
  const x = Number(m[1]), y = Number(m[2]), scale = Math.max(0.8, Math.min(1.3, 0.86 + ((y - FLOOR - BASE) / 148) * 0.39));
  // a seat on a vehicle that stands or runs in this picture: where exactly is settled with the vehicle (figure/told.ts)
  if (m[3] && m[3] !== ":g") return { x, y, scale: 1, kind: "sit", layer: "floor" };
  return m[3] ? { x, y, scale: Math.min(1.2, scale), kind: "sit", layer: "floor", ground: true } : { x, y, scale, kind: "stand", layer: "floor" };
}
const FREE = new Proxy({}, { get: (_, k) => (typeof k === "string" && k[0] === "@" ? floorSpot(k) ?? undefined : undefined), has: (_, k) => typeof k === "string" && k[0] === "@" && !!floorSpot(k) });
/** the limb somebody sits on in the kit's tree (from the tree's left edge, from the floor line) */
export const BRANCH = { dx: 330, dy: -330 };
/**
 * Spots a script's actions need and no list offers (they do not enumerate, so what the director is shown and every
 * stored reel stay as they were): `table.top` to climb onto, `tree.branch`, `hut.roof`, `<piece>.hide` half behind it,
 * `table.under`; and any point of the open floor by its place: `@420,1610` standing there, `@420,1610:g` sitting on
 * the ground there (floorSpot).
 */
function moreSpots(spots: Record<string, Spot>, placed: Placed[]): void {
  const put = (n: string, s: Spot) => { if (!(n in spots)) Object.defineProperty(spots, n, { value: s, enumerable: false }); };
  for (const p of placed) {
    const top = topOf(p), mid = p.x + p.w / 2;
    if (top) put(`${p.id}.top`, { ...top, scale: 1.08, kind: "stand", layer: "floor" });
    // birds sit in a row on a wire, a railing, a wall
    if (top && p.w >= 260 && !p.def.spots?.top2) for (const [k, d] of [[2, -0.3], [3, 0.3]] as const) put(`${p.id}.top${k}`, { ...top, x: top.x + p.w * d, scale: 1, kind: "sit", layer: "floor" });
    // long enough to lie on: a sofa, a bench, a table, a wall
    if (top && p.w >= 380 && !p.def.spots?.lie && p.kind !== "thing") put(`${p.id}.lie2`, { ...top, scale: 1.1, kind: "lie", layer: "floor", face: 1 });
    // beside its trunk, on the side away from the middle of the stage: somebody far off, half behind it
    if (p.kind === "tree") put(`${p.id}.far`, { x: Math.max(100, Math.min(W - 100, mid > W / 2 ? p.x + p.w - 60 : p.x + 60)), y: FLOOR + 160, scale: 0.92, kind: "stand", layer: `behind:${p.id}` });
    // behind it, whatever the style: half seen past a trunk, head and shoulders over a low wall
    if (p.def.row === "back") put(`${p.id}.rear`, { x: p.kind === "tree" ? mid - 34 + 46 : mid, y: FLOOR + (p.kind === "tree" ? 50 : 150), scale: p.kind === "tree" ? 0.9 : 0.95, kind: "stand", layer: `behind:${p.id}` });
    if (p.kind === "tree") put(`${p.id}.branch`, { x: p.flip ? p.x + p.w - BRANCH.dx : p.x + BRANCH.dx, y: FLOOR + BRANCH.dy, scale: 0.98, kind: "sit", layer: "floor", face: p.flip ? -1 : 1 });
    // …with room for a second one nearer the trunk
    if (p.kind === "tree") put(`${p.id}.branch2`, { x: p.flip ? p.x + p.w - BRANCH.dx - 175 : p.x + BRANCH.dx + 175, y: FLOOR + BRANCH.dy - 6, scale: 0.98, kind: "sit", layer: "floor", face: p.flip ? -1 : 1 });
    if (p.kind === "hut") put(`${p.id}.roof`, { x: p.x + 290, y: FLOOR - 846, scale: 0.8, kind: "stand", layer: "floor" });
    if (p.def.row === "back" && (p.def.tall || p.kind === "thing" || p.def.w < 360)) put(`${p.id}.hide`, { x: Math.max(110, Math.min(W - 110, mid > W / 2 ? p.x + 14 : p.x + p.w - 14)), y: FLOOR + 170, scale: 1.05, kind: "stand", layer: `behind:${p.id}` });
    // half out of the mouth of a big tank: the tank's own front hides the rest
    if (p.kind === "thing" && p.thing === "watertank") put(`${p.id}.mouth`, { x: mid, y: FLOOR + BASE - 30 - p.w * 0.8 + 150, scale: 1, kind: "stand", layer: `behind:${p.id}`, face: mid > W / 2 ? -1 : 1 });
    if (top && /table|desk/.test(`${p.kind} ${p.id}`)) put(`${p.id}.under`, { x: top.x, y: FLOOR + BASE - 6, scale: 1, kind: "stand", layer: p.id });
  }
  Object.setPrototypeOf(spots, FREE);
}
