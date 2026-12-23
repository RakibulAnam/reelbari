import { FLOOR, W, type Layout } from "../stage/catalog";
import { readShotV2, type ShotCtx } from "../stage/contract";
import { alongTrack, navTrack } from "../stage/nav";
import { hash32, rand, rng } from "../stage/seed";
import { autoSurface, depthScale, findSurface, placeDecl, readSurfaces, slotsOn, surfacesOf, unitAt, type Pt, type Support, type Surface, type SurfaceDecl } from "../stage/surfaces";
import type { Crowd, CrowdKey } from "../stage/types";
import { fromHsl, hsl, parse } from "../stage/restyle";
import { EDGE_POSES, FRAMES, VEHICLE_LEN, type Pose, type Vehicle } from "./cards";
import { BODY_TYPES, POOLS, poolPick, type BodyType, type Outfit, type Pool } from "./pools";

/**
 * The CROWD PLANNER (A1, §1.7.6, MASTER §6 item 17): a crowd is one group actor with many bodies. Planning is
 * done once per crowd (cached): seeded places in depth bands with spacing that keeps every head visible, rows that
 * snap to mats, chairs, benches and steps (A1 × A9), crowds riding a carrier's surface, and a body, outfit and
 * colours for everyone. Playing is closed form per frame (`crowdAt`): each member's state follows the crowd's keys,
 * delayed by a ripple from a source and a little seeded jitter, and reacts to contacts on the bus (a hit nearby makes
 * people flinch and step back). No steering simulation, so hundreds of people cost microseconds per frame.
 *
 * Seeds: every draw hashes (shot seed, crowd id, member index, what), so a replay of a linked shot is identical.
 * Rules kept here: no faces below the hero ring (the cards are faceless); worship crowds are seen from behind and
 * never cheer (rule 39); children never ride roofs of carriers or sit on roofs and walls (rule 22).
 */
export type MemberRest = "stand" | "sit_ground" | "sit_edge" | "squat" | "kneel";
export type Member = {
  i: number; body: BodyType; outfit: Outfit;
  /** CSS colours for the card (top, bot, skin, hair, acc; doodle markers htop/hbot/hacc; stick line ln/lnd; far haze sil/sild) */
  vars: Record<string, string>;
  x0: number; y0: number; z0: number;
  rest: MemberRest; back: boolean; ghost: boolean;
  phase: number; jit: number; dir: 1 | -1; face: 1 | -1; speed: number;
  /** where a gathering member ends, relative to the gathering point (stage px) */
  gx: number; gz: number;
  /** along a nav track (0..1) */
  u0: number;
  vehicle?: Vehicle;
  surface?: string;
  /** what the surface under them is (a chair-sitter who stands up stands on the floor) */
  support?: Support;
  /** draw order for someone on a whole carrier or roof: they sort with the vehicle, not with the floor behind it */
  fixedZ?: number;
};
export type SupportItem = { key: string; support: Support; surface: Surface; z: number; sub: -1 | 1; part: "back" | "front" | "all"; row: number; x?: number; y?: number; unit?: number };
export type CrowdPlan = {
  id: string; crowd: Crowd; kind: Crowd["kind"]; pool: Pool; posture: string; formation: string;
  members: Member[]; supports: SupportItem[]; notes: string[];
  /** a nav path the crowd walks (ascend, descend, queues) */
  track?: Pt[];
  /** the point a ripple, a flight or a gathering is about */
  source?: Pt;
  carrier: boolean; solemn: boolean;
};
export type CrowdCtx = {
  layout: Layout; seed: number; fps: number;
  /** the shot's length in frames */
  dur: number;
  /** declared surfaces (raw, read leniently) or placed ones */
  surfaces?: unknown;
  /** boxes the crowd must not stand in front of (the named actors): x centre, y feet, w, h, all stage px */
  avoid?: readonly { x: number; y: number; w: number; h: number }[];
  /** where an id is on the stage (an actor, a piece); the planner falls back to spots and marks */
  pointOf?: (id: string) => Pt | null;
  backdrop?: string;
};
export const MAX_MEMBERS = 400;

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/**
 * The contract reader for `shot.crowds`: the very same lenient reading the director's contract does (contract.ts),
 * so a hand-written timeline that bypassed the director is held to the same limits (≤ 2 crowds, ≤ 200 people,
 * ≤ 60 on a carrier). Never throws; junk reads as no crowds.
 */
export function readCrowds(shot: unknown, notes: string[] = []): Crowd[] {
  try {
    const raw = shot && typeof shot === "object" ? (shot as Record<string, unknown>).crowds : undefined;
    if (raw === undefined || raw === null) return [];
    const ctx: ShotCtx = { index: 0, shotCount: 1, shotIds: [undefined], who: new Set(), pieces: new Set(), minors: new Set(), peopleIntensity: 1, set: 0, prevSet: null, notes };
    return readShotV2({ crowds: raw }, ctx).crowds ?? [];
  } catch {
    return [];
  }
}

/** The surfaces a shot can use: from a raw `surfaces` list (read leniently), placed surfaces, or none. */
export function readShotSurfaces(raw: unknown, notes: string[] = []): SurfaceDecl[] {
  if (Array.isArray(raw) && raw.every((s) => s && typeof s === "object" && "a" in (s as object) && "b" in (s as object))) return [];
  return readSurfaces(raw, notes);
}

// ───────────── colours ─────────────
const marker = (c: string): string => {
  const rgb = parse(c);
  if (!rgb) return "none";
  const [h, s, l] = hsl(rgb);
  if (l > 0.84) return "none";
  if (l < 0.16 || (l < 0.3 && s < 0.45)) return "#b9c0d6";
  if (s < 0.16) return l < 0.5 ? "#b9c0d6" : "#dfe2ec";
  return h < 25 || h >= 335 ? "#ff8fa3" : h < 45 ? "#ffb86b" : h < 70 ? "#ffe45c" : h < 170 ? "#9fe6a0" : h < 260 ? "#8fc8ff" : "#c9a6ff";
};
/** the stickman's one line colour per person: the most colourful thing they wear; pale clothes get a seeded hue, softly */
const ownLine = (cs: string[], dark: boolean, hue: number) => {
  const best = cs.map((c) => parse(c)).filter((x): x is [number, number, number] => !!x).map((rgb) => hsl(rgb)).sort((a, b) => b[1] - a[1])[0] ?? [hue, 0, 0.5];
  const pale = best[1] < 0.18;
  return fromHsl(pale ? hue : best[0], pale ? 0.32 : Math.max(0.5, Math.min(0.85, best[1] + 0.2)), dark ? 0.7 : 0.38);
};
const haze = (c: string, k: number, to: [number, number, number]) => {
  const rgb = parse(c) ?? [150, 150, 150];
  return `rgb(${rgb.map((v, i) => Math.round(v + (to[i] - v) * k)).join(",")})`;
};
function colours(pool: Pool, seed: number, salt: string): Record<string, string> {
  const pk = (list: string[], w: string) => list[Math.floor(rand(seed, `${salt}.${w}`) * list.length) % list.length];
  const top = pk(pool.palette.top, "top"), bot = pk(pool.palette.bottom, "bot"), acc = pk(pool.palette.acc, "acc");
  const skin = pk(pool.palette.skin, "skin"), hair = pk(pool.palette.hair, "hair"), hue = Math.floor(rand(seed, `${salt}.hue`) * 360);
  return {
    "--top": top, "--bot": bot, "--acc": acc, "--skin": skin, "--hair": hair,
    "--htop": marker(top), "--hbot": marker(bot), "--hacc": marker(acc), "--hhair": "#b9c0d6",
    "--ln": ownLine([top, acc, bot], false, hue), "--lnd": ownLine([top, acc, bot], true, hue),
    "--sil": haze(top, 0.62, [120, 134, 168]), "--sild": haze(top, 0.7, [40, 46, 70]),
  };
}

// ───────────── where ─────────────
type Area = { x0: number; x1: number; z0: number; z1: number; centre?: Pt; line?: [Pt, Pt]; ring?: Pt; back?: boolean };
function areaOf(region: string | undefined, ctx: CrowdCtx): Area {
  const r = (region ?? "fill").trim().toLowerCase();
  const pt = (id: string): Pt | null => {
    const k = id.trim().toLowerCase();
    const p = ctx.pointOf?.(k);
    if (p) return p;
    const s = ctx.layout.spots?.[k];
    if (s) return { x: s.x, y: s.y };
    const m = ctx.layout.marks?.[k];
    return m ? { x: m.x, y: FLOOR + 230 } : null;
  };
  const m = /^(ring|line)\((.*)\)$/.exec(r);
  if (m && m[1] === "ring") { const c = pt(m[2]) ?? { x: W / 2, y: FLOOR + 300 }; return { x0: 20, x1: W - 20, z0: FLOOR + 20, z1: FLOOR + 600, ring: { x: c.x, y: clamp(c.y, FLOOR + 80, FLOOR + 520) } }; }
  if (m && m[1] === "line") {
    const [a, b] = m[2].split(",").map((s) => pt(s) ?? null);
    const A = a ?? { x: -80, y: FLOOR + 260 }, B = b ?? { x: W + 80, y: FLOOR + 260 };
    return { x0: Math.min(A.x, B.x), x1: Math.max(A.x, B.x), z0: FLOOR + 20, z1: FLOOR + 600, line: [{ x: A.x, y: clamp(A.y, FLOOR + 20, FLOOR + 600) }, { x: B.x, y: clamp(B.y, FLOOR + 20, FLOOR + 600) }] };
  }
  switch (r) {
    case "back": return { x0: 30, x1: W - 30, z0: FLOOR + 12, z1: FLOOR + 205 };
    case "left": return { x0: 20, x1: W * 0.42, z0: FLOOR + 15, z1: FLOOR + 300 };
    case "right": return { x0: W * 0.58, x1: W - 20, z0: FLOOR + 15, z1: FLOOR + 300 };
    case "front": return { x0: -40, x1: W + 40, z0: FLOOR + 470, z1: FLOOR + 560, back: true };
    case "far": case "horizon": return { x0: -20, x1: W + 20, z0: FLOOR + 2, z1: FLOOR + 50 };
    case "near": return { x0: 30, x1: W - 30, z0: FLOOR + 200, z1: FLOOR + 460 };
    case "fill": case "": return { x0: 30, x1: W - 30, z0: FLOOR + 12, z1: FLOOR + 290 };
    default: {
      const p = pt(r);
      if (p) return { x0: p.x - 220, x1: p.x + 220, z0: Math.max(FLOOR + 10, p.y - 160), z1: Math.min(FLOOR + 600, p.y + 60), centre: p };
      return { x0: 30, x1: W - 30, z0: FLOOR + 12, z1: FLOOR + 290 };
    }
  }
}

type Spot = { x: number; y: number; z: number; row: number; u?: number; surface?: Surface };

/** seeded, spaced points: a bucket grid keeps the spacing test cheap for hundreds of people */
function scatter(n: number, area: Area, next: () => number, cluster: boolean, taken: Spot[] = []): Spot[] {
  const out: Spot[] = [...taken];
  const grid = new Map<string, Spot[]>();
  const cell = 70, key = (x: number, z: number) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  for (const s of out) { const k = key(s.x, s.z); (grid.get(k) ?? grid.set(k, []).get(k)!).push(s); }
  const fits = (x: number, z: number) => {
    const u = unitAt(z), cx = Math.floor(x / cell), cz = Math.floor(z / cell), reach = Math.ceil((26 * Math.max(u, 1)) / cell) + 1;
    for (let i = -reach; i <= reach; i++) for (let j = -2; j <= 2; j++) for (const q of grid.get(`${cx + i},${cz + j}`) ?? []) {
      const uu = (u + unitAt(q.z)) / 2, dz = Math.abs(q.z - z), dx = Math.abs(q.x - x);
      // in the same row people stand shoulder to shoulder; a row behind stands between the two in front
      if (dz < 6 * uu ? dx < 17 * uu : dz < 22 * uu && dx < 6 * uu) return false;
    }
    return true;
  };
  const cx = area.centre?.x ?? (area.x0 + area.x1) / 2, cz = area.centre?.y ?? (area.z0 + area.z1) / 2;
  const want = taken.length + n;
  for (let tries = 0; out.length < want && tries < n * 40 + 200; tries++) {
    let x: number, z: number;
    if (cluster) {
      // a blob, denser in the middle (two uniforms make a soft triangle)
      x = cx + ((next() + next()) - 1) * (area.x1 - area.x0) * 0.55;
      z = cz + ((next() + next()) - 1) * (area.z1 - area.z0) * 0.55;
    } else { x = area.x0 + next() * (area.x1 - area.x0); z = area.z0 + next() * (area.z1 - area.z0); }
    if (x < area.x0 || x > area.x1 || z < area.z0 || z > area.z1 || !fits(x, z)) continue;
    const s: Spot = { x, y: z, z, row: 0 };
    out.push(s);
    const k = key(x, z); (grid.get(k) ?? grid.set(k, []).get(k)!).push(s);
  }
  return out.slice(taken.length);
}

function rowsIn(n: number, area: Area, next: () => number, lanes?: number): Spot[] {
  const zm = (area.z0 + area.z1) / 2, um = unitAt(zm);
  const per = Math.max(1, Math.floor((area.x1 - area.x0) / (26 * um)));
  const rows = Math.max(1, lanes ?? Math.ceil(n / per));
  const out: Spot[] = [];
  for (let r = 0; r < rows && out.length < n; r++) {
    const z = rows === 1 ? zm : area.z1 - ((area.z1 - area.z0) * r) / (rows - 1);
    const here = lanes ? Math.ceil(n / rows) : Math.min(per, n - out.length);
    const span = area.x1 - area.x0;
    for (let i = 0; i < here && out.length < n; i++) {
      const u = (i + 0.5 + (r % 2 ? 0.5 : 0) * (lanes ? 0 : 1) + (next() - 0.5) * (lanes ? 0.7 : 0.18)) / here;
      out.push({ x: area.x0 + ((u % 1) + 1) % 1 * span, y: z, z, row: r });
    }
  }
  return out;
}

function ringOf(n: number, c: Pt, next: () => number): Spot[] {
  const u = unitAt(c.y), rx = Math.max(180, Math.min(470, n * 9 * u)), rz = Math.min(170, rx * 0.3);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + (next() - 0.5) * 0.15;
    const z = c.y + Math.sin(a) * rz;
    return { x: c.x + Math.cos(a) * rx, y: z, z, row: 0 };
  });
}

function lineOf(n: number, a: Pt, b: Pt, next: () => number): Spot[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1) + (next() - 0.5) * (0.3 / n);
    const z = a.y + (b.y - a.y) * t;
    return { x: a.x + (b.x - a.x) * t, y: z, z, row: 0, u: t };
  });
}

// ───────────── plan ─────────────
const cache = new WeakMap<object, { k: string; plan: CrowdPlan }>();
/** supports drawn as one piece (the people on them sort with it) */
const WHOLE = new Set<Support>(["deck", "bus_roof", "train_roof", "boat", "roof", "wall", "bridge"]);
const SEATED_STATES = new Set(["seated", "seated_cheer", "seated_sway", "sit_down"]);
const supportForPosture: Record<string, Support> = { sit_ground: "mat", kneel_rows: "mat", mixed_seated: "mat", sit_chair: "chairs", sit_bench: "benches" };
const POOL_VEHICLES: Record<string, Vehicle[]> = {
  traffic: ["rickshaw", "rickshaw", "cng", "car", "rickshaw", "bus", "cng"], dhaka_traffic: ["rickshaw", "rickshaw", "cng", "car", "rickshaw", "bus", "cng"],
  highway: ["bus", "truck", "car", "car", "truck"], convoy: ["truck"], flotilla: ["boat"], boats: ["boat"], rickshaws: ["rickshaw"],
};

/** Plan a crowd once: who stands or sits where, wearing what, on which surface. */
export function planCrowd(crowd: Crowd, ctx: CrowdCtx): CrowdPlan {
  const k = `${ctx.seed}|${ctx.backdrop ?? ""}|${JSON.stringify(ctx.avoid ?? [])}|${JSON.stringify(ctx.surfaces ?? null)}`;
  const hit = cache.get(crowd);
  if (hit && hit.k === k && hit.plan.crowd === crowd) return hit.plan;
  let plan: CrowdPlan;
  try { plan = plan0(crowd, ctx); } catch { plan = { id: String(crowd?.id ?? "crowd"), crowd, kind: "people", pool: POOLS.village, posture: "stand", formation: "cluster", members: [], supports: [], notes: ["the crowd could not be planned"], carrier: false, solemn: false }; }
  if (crowd && typeof crowd === "object") cache.set(crowd, { k, plan });
  return plan;
}

function plan0(crowd: Crowd, ctx: CrowdCtx): CrowdPlan {
  const notes: string[] = [];
  const id = String(crowd.id ?? "crowd");
  const seed = (hash32(`${ctx.seed >>> 0}|crowd|${id}`) ^ 0x9e3779b9) >>> 0;
  const next = rng(seed);
  const pick = poolPick(crowd.pool, ctx.backdrop ?? ctx.layout?.plan?.backdrop);
  const pool = POOLS[pick.pool];
  const keys: CrowdKey[] = Array.isArray(crowd.keys) && crowd.keys.length ? crowd.keys : [{ t: 0, state: "idle" }];
  const count = Math.round(clamp(fin(crowd.count, 12), 1, MAX_MEMBERS));
  const kind = crowd.kind ?? "people";
  const surfaces = surfacesOf(ctx.layout, readShotSurfaces(ctx.surfaces, notes));
  const base: Omit<CrowdPlan, "members" | "supports" | "posture" | "formation"> = { id, crowd, kind, pool, notes, carrier: false, solemn: !!pool.solemn };

  if (kind === "animals") {
    notes.push(`crowd ${id}: animal crowds come with the creature cards (Phase 6); left out for now`);
    return { ...base, posture: "stand", formation: "cluster", members: [], supports: [] };
  }
  const areaRaw = areaOf(crowd.region && !/^on\(/.test(crowd.region) ? crowd.region : undefined, ctx);

  // ── vehicles: lanes of traffic, each lane one way ──
  if (kind === "vehicles") {
    const list = POOL_VEHICLES[(crowd.pool ?? "traffic").toLowerCase()] ?? POOL_VEHICLES.traffic;
    const lanes = Math.max(1, Math.min(6, crowd.lanes ?? 3));
    const area = crowd.region ? areaRaw : { ...areaRaw, z0: FLOOR + 40, z1: FLOOR + 330 };
    const members: Member[] = [];
    const n = Math.min(count, 60);
    for (let l = 0; l < lanes; l++) {
      const z = lanes === 1 ? (area.z0 + area.z1) / 2 : area.z0 + ((area.z1 - area.z0) * l) / (lanes - 1), u = unitAt(z);
      const here = Math.ceil(n / lanes), dir: 1 | -1 = l % 2 ? -1 : 1;
      let x = -60 + next() * 120;
      for (let i = 0; i < here && members.length < n; i++) {
        const v = list[Math.floor(next() * list.length) % list.length];
        const len = VEHICLE_LEN[v] * u;
        x += len / 2;
        members.push({ i: members.length, body: "slim", outfit: POOLS.city.wear.slim[0], vars: colours(POOLS.city, seed, `v${members.length}`), x0: x, y0: z, z0: z, rest: "stand", back: false, ghost: false, phase: next(), jit: next(), dir, face: dir, speed: 0.8 + next() * 0.4, gx: 0, gz: 0, u0: 0, vehicle: v });
        x += len / 2 + (20 + next() * 90) * u;
      }
    }
    members.sort((a, b) => a.z0 - b.z0);
    return { ...base, posture: "stand", formation: "lanes", members, supports: [] };
  }

  // ── people ──
  let posture: string = crowd.posture ?? pick.posture ?? (SEATED_STATES.has(keys[0].state) ? "sit_ground" : "stand");
  const formation = crowd.formation ?? pick.formation ?? (crowd.nav ? "line" : "cluster");
  const supports: SupportItem[] = [];
  let spots: Spot[] = [];
  let carrier = false;
  const onM = crowd.region ? /^on\((.+)\)$/.exec(crowd.region.trim()) : null;
  let surface: Surface | undefined;
  if (onM) {
    surface = findSurface(surfaces, onM[1]);
    if (!surface) notes.push(`crowd ${id}: no surface "${onM[1]}" here; the crowd stands at the back instead`);
  }
  if (!surface && posture !== "stand" && posture !== "squat") {
    // a seated crowd that names no surface sits on mats, chairs or benches made for it, in rows across its area
    const a = onM ? areaOf("back", ctx) : areaRaw;
    const facing: 1 | -1 | 0 = pool.back || pick.back || a.back ? -1 : 1;
    surface = autoSurface(supportForPosture[posture] ?? "mat", `${id}.rows`, a.x0 + 20, a.x1 - 20, a.z1, a.z0, count, facing);
  }
  if (surface) {
    carrier = surface.carrier;
    if (!crowd.posture && !pick.posture) posture = surface.rest === "sit_ground" ? "sit_ground" : surface.rest === "sit_edge" ? "sit_bench" : "stand";
    spots = slotsOn(surface, count, (k) => rand(seed, `slot${k}`)).map((s) => ({ x: s.x, y: s.y, z: s.z, row: s.row, u: s.u, surface }));
    if (spots.length < count) notes.push(`crowd ${id}: ${surface.id} holds ${surface.capacity}; ${count - spots.length} left out`);
    if (surface.drawn) supports.push(...supportsOf(surface, spots));
  } else if (crowd.nav) {
    const track = navTrack(surfaces, crowd.nav);
    if (track) spots = Array.from({ length: Math.min(count, 60) }, (_, i) => { const u = (i + next() * 0.4) / Math.min(count, 60); const p = alongTrack(track, u); return { x: p.x, y: p.y, z: p.y, row: 0, u }; });
    else notes.push(`crowd ${id}: no path "${crowd.nav}"; the crowd stands instead`);
  }
  if (!spots.length) {
    const n = count;
    if (formation === "ring" || areaRaw.ring) spots = ringOf(n, areaRaw.ring ?? areaRaw.centre ?? { x: W / 2, y: (areaRaw.z0 + areaRaw.z1) / 2 }, next);
    else if (formation === "line" || areaRaw.line) spots = lineOf(n, areaRaw.line?.[0] ?? { x: areaRaw.x0, y: (areaRaw.z0 + areaRaw.z1) / 2 }, areaRaw.line?.[1] ?? { x: areaRaw.x1, y: (areaRaw.z0 + areaRaw.z1) / 2 }, next);
    else if (formation === "rows") spots = rowsIn(n, areaRaw, next);
    else if (formation === "lanes") spots = rowsIn(n, { ...areaRaw, x0: -60, x1: W + 60 }, next, Math.max(1, Math.min(8, crowd.lanes ?? 3)));
    else spots = scatter(n, areaRaw, next, formation === "cluster");
    // whoever did not fit stands further off, small and cheap (the far ring)
    if (spots.length < n && formation !== "ring" && formation !== "line") {
      const far = scatter(n - spots.length, { x0: -20, x1: W + 20, z0: FLOOR + 2, z1: FLOOR + 90 }, next, false, spots);
      spots = [...spots, ...far];
      if (spots.length < n) notes.push(`crowd ${id}: only ${spots.length} of ${n} fit the place`);
    }
  }
  const track = crowd.nav ? navTrack(surfaces, crowd.nav) ?? undefined : undefined;

  // keep the named actors clear: nobody stands in front of them (a seated row may, it is low)
  const avoid = ctx.avoid ?? [];
  if (avoid.length && !surface) {
    const kept: Spot[] = [];
    for (const s of spots) {
      let x = s.x, clash = false;
      for (const b of avoid) {
        // the gap is the actor's half width plus a crowd member's own (arms and all)
        const u = unitAt(s.z), half = b.w / 2 + 60 * u;
        const inFront = s.z > b.y - 40 && s.z < b.y + 700 && Math.abs(x - b.x) < half;
        // nor straight behind them: a background head poking out over a lead's shoulder reads as two bodies on top of
        // each other, so the column behind each named actor stays clear (a smaller gap, the one behind is smaller)
        const behind = !inFront && s.z <= b.y - 40 && s.z > b.y - 700 && Math.abs(x - b.x) < half * 0.85;
        if (!inFront && !behind) continue;
        const to = x < b.x ? b.x - (inFront ? half : half * 0.85) : b.x + (inFront ? half : half * 0.85);
        // traffic moves aside; a person steps aside only to a free place, else stays out of this shot (a pile of
        // people pushed to one edge is worse than a thinner crowd)
        if (formation === "lanes") { x = to; continue; }
        const u2 = unitAt(s.z);
        if (kept.some((k) => Math.abs(k.x - to) < 70 * u2 && Math.abs(k.z - s.z) < 60)) { clash = true; break; }
        x = to;
      }
      if (clash) continue;
      if (formation !== "lanes" && (x < -40 || x > W + 40)) continue;
      if (formation !== "lanes" && avoid.some((b) => { const u = unitAt(s.z), half = b.w / 2 + 60 * u; return Math.abs(x - b.x) < half * 0.8 && s.z > b.y - 700 && s.z < b.y + 700; })) continue;
      kept.push({ ...s, x });
    }
    spots = kept;
  }

  // nor small and far away in front of a stall or a house that stands nearer than they do: they would hang on its wall
  if (!surface && formation !== "lanes") { const walls = ctx.layout.placed.filter((p) => /^(?:stall|hut|building)$/.test(p.kind)); if (walls.length) spots = spots.filter((s) => s.z > FLOOR + 130 || !walls.some((p) => s.x > p.x - 30 && s.x < p.x + p.w + 30));
    // what is left beside it is a few people an arm's length apart, the nearest first, not a pile of heads behind each other
    if (walls.length) { const kept: Spot[] = []; for (const s of [...spots].sort((a, b) => b.z - a.z)) if (!kept.some((k) => Math.abs(k.x - s.x) < 44 * unitAt(Math.max(k.z, s.z)))) kept.push(s); spots = kept; } }

  // ── who: body, outfit, colours ──
  const mixTotal = pool.mix.reduce((a, b) => a + b, 0);
  const backAll = !!(pool.back || pick.back || areaRaw.back || (surface && surface.facing === -1));
  const members: Member[] = spots.slice(0, MAX_MEMBERS).map((s, i) => {
    let r = rand(seed, `body${i}`) * mixTotal, bi = 0;
    while (bi < BODY_TYPES.length - 1 && r > pool.mix[bi]) { r -= pool.mix[bi]; bi++; }
    let body: BodyType = BODY_TYPES[bi];
    // rule 22: no children on roofs, walls or the tops of carriers
    if (body === "child" && s.surface?.noKids) body = "slim";
    const outfit = pool.wear[body][rand(seed, `wear${i}`) < 0.5 ? 0 : 1];
    let rest: MemberRest = posture === "sit_ground" ? "sit_ground" : posture === "sit_chair" || posture === "sit_bench" ? "sit_edge" : posture === "squat" ? "squat" : posture === "kneel_rows" ? "kneel" : "stand";
    if (posture === "mixed_seated") {
      const lastRow = s.surface ? s.row === Math.max(0, Math.min(s.surface.rows, Math.ceil(spots.length / Math.max(1, s.surface.capacity / Math.max(1, s.surface.rows)))) - 1) : false;
      const q = rand(seed, `mix${i}`);
      rest = lastRow && q < 0.6 ? "stand" : q < 0.75 ? "sit_ground" : "squat";
    }
    if (s.surface && s.surface.rest === "sit_edge" && rest === "sit_ground" && s.surface.support !== "mat") rest = "sit_edge";
    if (s.surface && s.surface.rest === "sit_ground" && rest === "sit_edge") rest = "sit_ground";
    const g = rand(seed, `ga${i}`) * Math.PI * 2, gr = 60 + rand(seed, `gr${i}`) * 220;
    const dir: 1 | -1 = rand(seed, `dir${i}`) < 0.72 ? 1 : -1;
    return {
      i, body, outfit, vars: colours(pool, seed, `m${i}`), x0: s.x, y0: s.y, z0: s.z, rest, back: backAll, ghost: !!pool.ghost,
      phase: rand(seed, `ph${i}`), jit: rand(seed, `jit${i}`), dir: formation === "lanes" ? (s.row % 2 ? -1 : 1) : dir, face: rand(seed, `face${i}`) < 0.5 ? -1 : 1,
      speed: 0.8 + rand(seed, `sp${i}`) * 0.45, gx: Math.cos(g) * gr, gz: Math.sin(g) * gr * 0.28, u0: s.u ?? rand(seed, `u${i}`), surface: s.surface?.id, support: s.surface?.support,
      ...(s.surface && WHOLE.has(s.surface.support) ? { fixedZ: s.surface.z - s.row * 0.01 } : {}),
    };
  });
  members.sort((a, b) => a.z0 - b.z0 || a.y0 - b.y0);
  const ripple = keys.find((q) => q.ripple)?.ripple?.from;
  const src = ripple ? (ctx.pointOf?.(ripple) ?? (ctx.layout.spots?.[ripple] ? { x: ctx.layout.spots[ripple].x, y: ctx.layout.spots[ripple].y } : ctx.layout.marks?.[ripple] ? { x: ctx.layout.marks[ripple].x, y: FLOOR + 230 } : null)) : null;
  return { ...base, posture, formation, members, supports, track, source: src ?? areaRaw.centre ?? areaRaw.ring ?? undefined, carrier, solemn: !!pool.solemn };
}

/** The support a declared surface needs drawn: per seat (chairs), per row (benches, mats, steps), or whole (a deck, a bus, a boat). */
function supportsOf(s: Surface, spots: Spot[]): SupportItem[] {
  const out: SupportItem[] = [];
  const away = s.facing === -1;
  if (s.support === "chairs") {
    for (const [n, p] of spots.entries()) out.push({ key: `${s.id}.c${n}`, support: "chairs", surface: s, z: p.z, sub: away ? 1 : -1, part: "all", row: p.row, x: p.x, y: p.y, unit: unitAt(p.z) });
    return out;
  }
  if (["benches", "mat", "steps", "stands"].includes(s.support)) {
    // every row the surface has (an empty step is still a step)
    const rows = s.support === "steps" || s.support === "stands" ? s.rows : Math.max(1, ...spots.map((p) => p.row + 1));
    for (let r = 0; r < rows; r++) out.push({ key: `${s.id}.r${r}`, support: s.support, surface: s, z: s.z - r * s.depth, sub: -1, part: "all", row: r });
    return out;
  }
  // a whole carrier or roof sorts by where it stands: what is under them first, what is in front of them (a railing, a hull) after
  out.push({ key: `${s.id}.b`, support: s.support, surface: s, z: s.z - 0.5, sub: -1, part: "back", row: 0 });
  if (s.support === "deck" || s.support === "boat") out.push({ key: `${s.id}.f`, support: s.support, surface: s, z: s.z + 0.5, sub: 1, part: "front", row: 0 });
  return out;
}

// ───────────── play ─────────────
export type ContactLike = { at: number; x: number; y: number; strength: number; kind?: string };
export type MemberNow = {
  m: Member; x: number; y: number; z: number; unit: number; pose: Pose; frame: number; face: 1 | -1;
  alpha: number; rot: number; state: string; honk: boolean;
  /** the depth it is drawn at (its floor line, or its carrier's) */
  sortZ: number;
};

const MOVES = new Set(["walk", "flee", "ascend", "descend", "stream", "creep", "gather"]);
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const wrap = (x: number, a: number, b: number) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));

type Pos = { x: number; y: number; z: number; u: number; gone: boolean };
function advance(plan: CrowdPlan, m: Member, state: string, p: Pos, tau: number, speed: number): Pos {
  if (tau <= 0) return p;
  const ds = depthScale(p.z), lift = p.z - p.y;
  const vehLen = m.vehicle ? VEHICLE_LEN[m.vehicle] * unitAt(p.z) : 80;
  switch (state) {
    case "walk": case "stream": case "creep": {
      if (plan.track && !m.vehicle) { const u = wrap(p.u + (m.dir * 0.06 * speed * m.speed * tau), 0, 1); const q = alongTrack(plan.track, u); return { x: q.x, y: q.y, z: q.y, u, gone: false }; }
      const v = (m.vehicle ? (state === "creep" ? 14 : 230) : state === "creep" ? 30 : 105) * ds * speed * m.speed;
      return { ...p, x: wrap(p.x + m.dir * v * tau, -vehLen, W + vehLen) };
    }
    case "ascend": case "descend": {
      if (!plan.track) return p;
      const u = wrap(p.u + (state === "ascend" ? 1 : -1) * 0.07 * speed * m.speed * tau, 0, 1);
      const q = alongTrack(plan.track, u);
      return { x: q.x, y: q.y, z: q.y, u, gone: false };
    }
    case "flee": {
      if (m.surface && plan.carrier) return p;
      const src = plan.source ?? { x: W / 2, y: p.z };
      const dir = Math.sign(p.x - src.x) || m.dir;
      const x = p.x + dir * 340 * ds * speed * m.speed * tau;
      return { ...p, x, gone: x < -120 || x > W + 120 };
    }
    case "gather": {
      if (m.surface) return p;
      const c = plan.source ?? { x: W / 2, y: FLOOR + 260 };
      const k = ease(Math.min(1, tau / 1.8));
      const tx = c.x + m.gx, tz = clamp(c.y + m.gz, FLOOR + 10, FLOOR + 640);
      const z = p.z + (tz - p.z) * k;
      return { ...p, x: p.x + (tx - p.x) * k, z, y: z - lift };
    }
    default: return p;
  }
}

function poseOf(plan: CrowdPlan, m: Member, state: string, prev: string | undefined, age: number): { pose: Pose; rate: number } {
  const seat: Pose = m.rest === "sit_ground" ? "sit_ground" : m.rest === "sit_edge" ? "sit_edge" : m.rest === "squat" ? "squat" : m.rest === "kneel" ? "kneel" : "idle";
  const seated = m.rest !== "stand";
  const cheer: Pose = plan.solemn ? seat : !seated ? "cheer" : m.rest === "sit_edge" ? "site_cheer" : m.rest === "sit_ground" ? "sitg_cheer" : seat;
  const getUp = seated && !(m.surface && plan.carrier);
  switch (state) {
    case "cheer": case "seated_cheer": return { pose: cheer, rate: 5 };
    case "walk": case "ascend": case "descend": case "stream": case "creep": case "gather":
      if (state === "gather" && age > 1.8) return { pose: seated ? seat : "idle", rate: 1.2 };
      if (getUp && age < 0.35 && state !== "gather") return { pose: "half", rate: 0 };
      return seated && (m.surface || state === "gather") ? { pose: seat, rate: 0.8 } : { pose: "walk", rate: 7 };
    case "flee": return getUp && age < 0.25 ? { pose: "half", rate: 0 } : m.surface && plan.carrier ? { pose: cheer === seat ? seat : (m.rest === "sit_edge" ? "site_cheer" : "sitg_cheer"), rate: 6 } : { pose: "panic", rate: 9 };
    case "rise": return age < 0.4 && seated ? { pose: "half", rate: 0 } : { pose: "idle", rate: 1.2 };
    case "sit_down": return age < 0.4 ? { pose: "half", rate: 0 } : { pose: seated ? seat : "sit_ground", rate: 0.8 };
    case "row": return { pose: "row", rate: 1.4 };
    case "seated": case "seated_sway": return { pose: seated ? seat : "sit_ground", rate: 0.8 };
    default:
      // a member who rose stays up until told to sit
      if (prev === "rise") return { pose: "idle", rate: 1.2 };
      return { pose: seated ? seat : "idle", rate: seated ? 0.8 : 1.2 };
  }
}

/**
 * Everybody in the crowd at frame `frame` of the shot: where, in which card and frame, facing which way.
 * `contacts` are the contact bus's contacts of this shot (frames in the shot's own count, stage px).
 */
export function crowdAt(plan: CrowdPlan, frame: number, ctx: { fps: number; dur: number; contacts?: readonly ContactLike[] }): MemberNow[] {
  const out: MemberNow[] = [];
  try {
    const fps = fin(ctx.fps, 30) || 30, dur = Math.max(1, fin(ctx.dur, fps * 4)), t = Math.max(0, fin(frame, 0)) / fps;
    const keys: CrowdKey[] = Array.isArray(plan.crowd.keys) && plan.crowd.keys.length ? [...plan.crowd.keys].sort((a, b) => a.t - b.t) : [{ t: 0, state: "idle" }];
    const src = plan.source ?? { x: W / 2, y: FLOOR + 260 };
    const contacts = (ctx.contacts ?? []).filter((c) => Number.isFinite(c.at) && c.at <= frame && Number.isFinite(c.x) && Number.isFinite(c.y));
    for (const m of plan.members) {
      let p: Pos = { x: m.x0, y: m.y0, z: m.z0, u: m.u0, gone: false };
      let state: string = keys[0].state, prev: string | undefined, segStart = 0, speed = fin(keys[0].speed, 1);
      for (let k = 1; k < keys.length; k++) {
        const key = keys[k];
        // a ripple spreads out from its source; every change is a little out of step, never in unison
        const d = key.ripple ? Math.hypot(m.x0 - src.x, (m.z0 - src.y) * 2.2) / 100 * (key.ripple.ms / 1000) : 0;
        const start = (key.t * dur) / fps + d + m.jit * (key.ripple ? 0.3 : 0.22);
        if (start > t) break;
        p = advance(plan, m, state, p, start - segStart, speed);
        prev = state; state = key.state; segStart = start; speed = fin(key.speed, 1);
      }
      p = advance(plan, m, state, p, t - segStart, speed);
      if (p.gone) continue;
      const age = t - segStart;
      let unit = unitAt(p.z), alpha = 1, rot = 0, face: 1 | -1 = m.face;
      let x = p.x, y = p.y;
      let { pose, rate } = poseOf(plan, m, state, prev, age);
      if (MOVES.has(state) && pose === "walk") face = state === "flee" ? ((Math.sign(m.x0 - src.x) || m.dir) as 1 | -1) : m.dir;
      if (state === "flee" && pose === "panic") face = (Math.sign(m.x0 - src.x) || m.dir) as 1 | -1;
      if (m.vehicle) { face = m.dir; pose = "idle"; rate = state === "jam" || state === "honk" ? 0 : state === "creep" ? 1 : 6; }
      // a cheer jumps; a sway rocks; a ghost floats
      if (pose === "cheer") y -= Math.abs(Math.sin((t * 2.4 + m.phase) * Math.PI)) * 6 * unit;
      if (state === "seated_sway") rot = Math.sin(t * 2.2 + m.phase * 6.28) * 6;
      if (m.ghost) { y -= (7 + 3 * Math.sin(t * 1.7 + m.phase * 6.28)) * unit; alpha = 0.55 + 0.1 * Math.sin(t * 2.3 + m.phase * 9); }
      if (m.vehicle && (state === "jam" || state === "honk")) x += Math.sin(t * 30 + m.phase * 10) * 0.4;
      // reacting to contacts: people near a hit flinch (a little hop, arms up), the strongest step back from it
      for (const c of contacts) {
        if (m.vehicle) break;
        const dist = Math.hypot(x - c.x, (p.z - Math.max(c.y, FLOOR)) * 1.6), R = 220 + 520 * clamp(c.strength);
        if (dist > R) continue;
        const local = (frame - c.at) / fps - (dist / 100) * 0.05 - m.jit * 0.15;
        if (local < 0) continue;
        if (local < 0.9 && !plan.solemn) {
          y -= Math.sin(Math.min(1, local / 0.45) * Math.PI) * 5 * unit * clamp(c.strength + 0.3);
          if (local < 0.45) pose = m.rest === "stand" ? "panic" : m.rest === "sit_edge" ? "site_cheer" : m.rest === "sit_ground" ? "sitg_cheer" : pose;
        }
        if (local < 1.2) face = (Math.sign(c.x - x) || face) as 1 | -1;
        if (c.strength >= 0.6 && dist < R * 0.55 && m.rest === "stand" && !m.surface) x += Math.sign(x - c.x || 1) * 34 * unit * 0.4 * ease(local / 0.35);
      }
      const n = FRAMES[pose] ?? 1;
      const f = rate > 0 ? Math.floor(t * rate * (MOVES.has(state) ? speed * m.speed : 1) + m.phase * n) % n : 0;
      // an edge sitter's card is anchored at the hips; a chair or bench is under them at the seat line
      // an edge sitter who stands up off a chair, a bench or a bed stands on the floor in front of it
      if (m.rest === "sit_edge" && !EDGE_POSES.has(pose) && (m.support === "chairs" || m.support === "benches" || m.support === "seat" || m.support === "bed" || !m.surface)) y = p.z;
      unit = Math.max(0.05, unit);
      out.push({ m, x, y, z: p.z, sortZ: m.fixedZ ?? p.z, unit, pose, frame: f, face, alpha, rot, state, honk: !!m.vehicle && state === "honk" && Math.floor(t * 1.5 + m.phase * 3) % 3 === 0 });
    }
  } catch { /* a crowd that cannot play draws nobody */ }
  return out;
}

/** a crowd's total budget for a shot, for the validator and the sheet */
export function crowdCost(plans: readonly CrowdPlan[]): { members: number; supports: number } {
  return { members: plans.reduce((s, p) => s + p.members.length, 0), supports: plans.reduce((s, p) => s + p.supports.length, 0) };
}
export { placeDecl, surfacesOf };
