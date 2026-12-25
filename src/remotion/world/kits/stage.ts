import type { SceneTimeline } from "../../schema";
import { at as put, smooth, type P3 } from "../../recipe/math";
import { spotsCarried, type Carries } from "../../stage/carry";
import { FLOOR, W } from "../../stage/catalog";
import { standDepth } from "../../stage/lensframe";
import type { Phase2 } from "../../stage/phase2";
import type { ActorNow, Play } from "../../stage/play";
import { projectionOf } from "../../stage/styles/registry";
import { POSES } from "../../stage/rig";
import { fromMetres, METRE, roomAt, toStage } from "../../stage/room";
import { bodyOf, unitPx } from "../../stage/styles/figure/late";
import { GROWNUP } from "../../recipe/act";
import { recipeFor } from "../../stage/styles/figure/where";
import type { Travel, TravelNow } from "../../stage/travel";
import { machinesAt, riderOn, seatOf, type MachineNow } from "../assembly";
import { STANDS, worldAt, worldIn, type Carried, type WorldFull } from "../index";
import { rideMachines, rideSeats } from "./ride";

/**
 * MACHINES IN A SHOT, once a frame, after carry.ts has put everybody where the world has them and before any camera looks: which
 * machines are here, where, and who sits in them. A sitter becomes somebody the world carries, so every camera, every style and the
 * 3D stage turn and place them like a swimmer or a climber. A told ride (`shot.travel`) of a style with a lens becomes a machine on a road
 * that runs under it: then the shot has no `travel` left, only `road`.
 */
export type Aboard = { who: string; machine: string; seat: string; at: P3 };
export type Machined = Play & { world?: WorldFull; machines?: MachineNow[]; aboard?: Aboard[]; off?: [number, number]; road?: { tr: Travel; now: TravelNow } };
/** seconds it takes to get in or out: the further the way, the longer */
const IN = 0.7, OUT = 1.5, /** and until the stage has them where they stand */ STAYS = 2.6, F = 3000, wayTime = (a: P3, b: P3): number => Math.max(IN, Math.min(OUT, 0.55 + 0.32 * Math.hypot(a[0] - b[0], a[1] - b[1])));
const LENS = /^(?:halftoneComic|lightShadow)$/;
/** this ride is drawn through a lens (a planned camera, seen from outside) */
export const lensRide = (t: SceneTimeline, pl: Play, tr: Travel | null | undefined): tr is Travel => !!tr && LENS.test(t.template) && tr.carrier !== "feet" && tr.view !== "window" && pl.shot.cam.some((k) => k.lens);

/** Somebody of this shot in a seat now: the same body, placed and posed by the machine. */
function seated(t: SceneTimeline, pl: Play, a0: ActorNow, n: MachineNow, seat: string, clock: number, i: number, since = 9, off: readonly [number, number] = [0, 0], was: End2 | null = null, upright = false, lies = false): { a: ActorNow; on: Aboard } | null {
  // (the drawn ride had scaled its riders to its own seats: here they are as tall as they are)
  if (a0.thingPx) return beside(pl, a0, n, seat, off); const r = recipeFor(t, a0.who); if (!r) return null; const b = bodyOf(r), d0 = standDepth(pl, a0), ride = !!a0.ride || a0.layer === "ride", h = (a0 as ActorNow & Placed).carried?.h ?? Math.max(0.6, Math.min(2.4, (b.H * (ride ? GROWNUP * 30 : unitPx(a0, b) * d0)) / F / METRE));
  const q = riderOn(n, seat, h, { seed: i, talking: pl.speaker?.who === a0.who && !!pl.talking, lies, upright: upright && /^top/.test(seat) }); if (!q) return null; /* (whoever stands up in a boat stands on its floor, a shin and a thigh higher than they sit) */ if (upright && q.by === "seat" && !lies) { q.at = [q.at[0], q.at[1] + 0.3 * h, q.at[2]]; q.free = { ...STANDS, pitch: 0, roll: 0, head: 0, yaw: q.yaw } as Carried; } const way = since < OUT ? was ?? { hips: hipsOf(pl, a0, b, h, off), free: null } : null, on = { who: a0.who, machine: n.m.id, seat, at: q.at };
  const now = way && since < wayTime(way.hips, q.at) && q.by === "seat" ? between(way, { hips: q.at, free: q.free }, since / wayTime(way.hips, q.at), h, n.m.goes?.on === "water" ? "in" : null) : null;
  return { a: set(a0, r, b, now?.hips ?? q.at, now?.free ?? q.free, now ? "change" : lies ? "back" : upright ? "feet" : q.by, q.yaw, h, off, clock, `${n.m.id}.${seat}`), on };
}
/** an animal in a seat or on a roof: its feet are there, and it is as big as it is at that distance */
function beside(pl: Play, a0: ActorNow, n: MachineNow, seat: string, off: readonly [number, number]): { a: ActorNow; on: Aboard } | null {
  const q = riderOn(n, seat, 1); if (!q) return null; const at: P3 = [q.at[0], q.at[1] - 0.1, q.at[2]], to = toStage(fromMetres([at[0] - off[0], at[1] - off[1], at[2]])), k = standDepth(pl, a0) / to.d;
  return { a: { ...a0, x: to.x, y: to.y, scale: a0.scale * k, thingPx: a0.thingPx! * k, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, carried: { at, free: null, s: { by: "seat", on: `${n.m.id}.${seat}` } } } as unknown as ActorNow, on: { who: a0.who, machine: n.m.id, seat, at } };
}
type End2 = { hips: P3; free: Carried | null };
/** the middle of somebody's hips in metres as this picture shows them, carried or on the floor of the stage */
const hipsOf = (pl: Play, a: ActorNow, b: ReturnType<typeof bodyOf>, h: number, off: readonly [number, number]): P3 => { const c = (a as ActorNow & Placed).carried, g = roomAt(a.x, a.y, c ? 30 - c.at[2] * METRE : standDepth(pl, a)); return [g[0] / METRE + off[0], g[1] / METRE + off[1] + (c && c.s.by !== "feet" ? 0 : (b.spine.hip / b.H) * h), (g[2] + 30) / METRE]; };
type Placed = { carried?: { at: P3; free: Carried; s: { by?: string }; h: number } };
/** a leg over the side */
const OVER: Pick<Carried, "armN" | "armF" | "legN" | "legF"> = { armN: [46, 70], armF: [30, 52], legN: [84, 168], legF: [10, 48] };
/**
 * On the way into a seat or out of it. The side of a boat is as high as his hips: the way goes level or up over it first and down on the
 * seat then, never through the hull; out of it the same way back. Other machines are got on with a small swing.
 */
function between(a: End2, b: End2, u: number, h: number, over: "in" | "out" | null): { hips: P3; free: Carried } {
  const S = (x0: number, x1: number) => smooth(x0, x1, u), seat = over === "out" ? a.hips : b.hips, top = Math.max(a.hips[1], b.hips[1], seat[1] + 0.5 * h), k = over === "in" ? S(0.12, 0.72) : over ? S(0.28, 0.9) : S(0, 1);
  const y = over ? (over === "in" ? (u < 0.5 ? a.hips[1] + (top - a.hips[1]) * S(0, 0.34) : top + (b.hips[1] - top) * S(0.5, 1)) : u < 0.6 ? a.hips[1] + (top - a.hips[1]) * S(0, 0.5) : top + (b.hips[1] - top) * S(0.7, 1)) : a.hips[1] + (b.hips[1] - a.hips[1]) * k + 0.3 * Math.sin(Math.PI * k);
  const stands = (o: Carried): Carried => ({ ...STANDS, pitch: 0, roll: 0, yaw: o.yaw, head: 0 }), A = a.free ?? stands(b.free!), B = b.free ?? stands(a.free!), m = Math.sin(Math.PI * u) * (over ? 0.9 : 0.45), near = (x: number, z: number) => x + ((((z - x) % 360) + 540) % 360) - 180;
  const one = (x: number, z: number, o?: number) => { const v = x + (near(x, z) - x) * S(0.1, 0.95); return o === undefined ? v : v + (near(v, o) - v) * m; }, two = (l: "armN" | "armF" | "legN" | "legF"): [number, number] => [one(A[l][0], B[l][0], OVER[l][0]), one(A[l][1], B[l][1], OVER[l][1])];
  // (what a hand or a foot holds in the seat is held once it is there)
  const { reach, ...rest } = u > 0.8 ? B : A; return { hips: [a.hips[0] + (b.hips[0] - a.hips[0]) * k, y, a.hips[2] + (b.hips[2] - a.hips[2]) * k], free: { ...rest, pitch: one(A.pitch, B.pitch) + (over ? 14 * m : 0), roll: one(A.roll, B.roll), yaw: one(A.yaw, B.yaw), head: one(A.head, B.head), armN: two("armN"), armF: two("armF"), legN: two("legN"), legF: two("legF"), ...(reach && u > 0.8 ? { reach } : {}) } };
}
/** the same body carried by the world at P, metres */
function set(a0: ActorNow, r: NonNullable<ReturnType<typeof recipeFor>>, b: ReturnType<typeof bodyOf>, P: P3, free: Carried, by: string, yaw: number, h: number, off: readonly [number, number], clock: number, on?: string): ActorNow {
  // a body on the floor of the stage is so many px at its row; this one is as big as it is, at its own distance
  const to = toStage(fromMetres([P[0] - off[0], P[1] - off[1], P[2]])), scale = (a0.scale * ((h * METRE * F) / to.d)) / Math.max(1e-6, b.H * unitPx(a0, b)), side = Math.sin((yaw * Math.PI) / 180), face = (side > 0.12 ? 1 : side < -0.12 ? -1 : a0.face) as 1 | -1;
  const a = { ...a0, x: to.x, y: to.y, scale, face, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, lift: undefined, ride: undefined, pose: { ...a0.pose, lean: 0, hip: POSES.stand.hip }, carried: { at: P, free, s: { by, ...(on ? { on } : {}) }, h } } as unknown as Carries;
  try { a.at = spotsCarried(a, r, clock); } catch { /* as it stood */ } return a;
}

export function boarded(t: SceneTimeline, pl0: Play, p20: Phase2, sec: number, dur: number, clock: number, before?: (sec: number) => Play): { pl: Play; p2: Phase2 } {
  const pl = pl0 as Machined, block = worldIn(pl.shot), tr = p20.travel;
  if (lensRide(t, pl, tr) && p20.travelNow) {
    const ms = rideMachines(tr, p20.travelNow, sec, pl.shotT), seats = rideSeats(tr, ms, pl.actors), aboard: Aboard[] = []; let i = 0;
    const actors = pl.actors.map((a) => { const s = seats.get(a.who), q = s && seated(t, pl, a, s.n, s.seat, clock, i++); if (!q) return a; aboard.push(q.on); return q.a; });
    return { pl: again({ ...pl, actors, machines: ms, aboard, road: { tr, now: p20.travelNow } }), p2: { ...p20, travel: null, travelNow: null } as unknown as Phase2 };
  }
  if (!block?.assemblies?.length || tr) return { pl: pl0, p2: p20 };
  const world = pl.world ?? worldAt(block, { sec, dur, seed: pl.seed }), own0 = machinesAt(block, world, pl.shotT, dur), page = !/^(?:lens|cards)$/.test(projectionOf(t.template)), sea = world.border !== undefined || block.place?.ground === "water" || world.surfaces.some((q) => /^(?:waves|breaker)$/.test(q.kind)), ms = page ? own0.map((n) => standsBack(n, sea)) : own0, aboard: Aboard[] = [], taken: string[] = []; let i = 0;
  // a page cannot go along with whoever drives off: the world is moved so that they cross it once, with air before them
  let off: [number, number] = (pl as { off?: [number, number] }).off ?? [0, 0];
  // (carry.ts goes along with whatever moves: a rocket nobody rides leaves the page instead)
  const mine = new Set(ms.map((n) => n.m.id)); if (page && !Object.entries(world.supports).some(([w, s]) => s.free && !mine.has(w))) off = [0, 0]; const goes = page ? ms.find((n) => (block.supports ?? []).some((s) => s.on?.split(".")[0] === n.m.id)) : undefined;
  if (goes && !leftBehind(pl, block)) { const half = PAGE_W * (30 - goes.f.p[2] * METRE) / 60, k = Math.max(0, Math.min(1.2, half - goes.m.size[0] * 0.62)), way = goes.f.x[0] < 0 ? -1 : 1; off = [goes.f.p[0] - (goes.v > 0.1 ? way * k * (1.4 * pl.shotT - 0.9) : 0), /^(?:underwater|space)$/.test(goes.m.goes?.on ?? "") ? goes.f.p[1] + goes.m.size[1] * 0.5 - roomAt(0, 900, 30 - goes.f.p[2] * METRE)[1] / METRE : Math.max(0, goes.f.p[1] - (goes.low ?? 0) - 2.6)]; }
  // a board under somebody who glides on a wave is where their feet are (assembly.ts): they are on it, too
  const board = ms.find((n) => n.m.seats[0]?.support === "feet" && n.m.size[2] < 1 && !(block.supports ?? []).some((q) => q.who === n.m.id)); if (board) { const who = Object.keys(world.supports).find((w) => world.supports[w].s.by === "feet" && world.supports[w].s.move === "glide"); if (who) aboard.push({ who, machine: board.m.id, seat: board.m.seats[0].id, at: world.supports[who].at }); }
  const actors = pl.actors.map((a) => {
    const s = world.supports[a.who]?.s, l = s ? (block.supports ?? []).filter((q) => q.who === a.who && q.t * dur <= sec + 1e-6).sort((p, q) => p.t - q.t) : [], own = l[l.length - 1], n = s && /^(?:seat|feet|back)$/.test(s.by) ? seatOf(ms, s, taken) : null; if (a.spot.startsWith("off")) return a;
    // where the last support had them, one moment before this one took over
    const since = own && own.t > 0.01 ? sec - own.t * dur : 9, prev = () => { const w = since < STAYS && before ? (before(Math.max(0, own.t * dur - 0.05)) as Machined) : null, o = w?.actors.find((q) => q.who === a.who); if (!w || !o) return null; const c = (o as ActorNow & Placed).carried, r = recipeFor(t, a.who); return r ? { a: o, aboard: w.aboard?.find((q) => q.who === a.who), end: { hips: hipsOf(w, o, bodyOf(r), c?.h ?? (bodyOf(r).H * unitPx(o, bodyOf(r)) * standDepth(w, o)) / F / METRE, off), free: c?.free ?? null } } : null; };
    if (!n) {
      // out of a seat onto firm ground, where they stand once they have arrived (the stage would have them walk round whoever stays in it)
      const firm = s?.by === "feet" && !(a as ActorNow & Placed).carried && !a.thingPx && since < STAYS, p = firm ? prev() : null, r = p?.aboard && p.end.free && recipeFor(t, a.who); if (!p || !r) return a;
      const next = (pl.shot.actors?.[a.who] ?? []).find((k) => k.at !== undefined && k.t * dur > own.t * dur + 0.1)?.t ?? 1, then = Math.min(own.t * dur + STAYS, next * dur - 0.04, dur - 0.04); if (sec >= then - 0.034) return a; /* (that is the moment itself) */ const there = before!(then), g = there.actors.find((q) => q.who === a.who); if (!g || (g as ActorNow & Placed).carried) return a;
      const b = bodyOf(r), h0 = (p.a as ActorNow & Placed).carried!.h, h1 = (b.H * unitPx(g, b) * standDepth(there, g)) / F / METRE, to = hipsOf(there, g, b, h1, off), long = wayTime(p.end.hips, to), h = h0 + (h1 - h0) * smooth(0.1, 1, since / long); /* (as tall at the end as they stand there) */ if (Math.hypot(to[0] - p.end.hips[0], to[1] - p.end.hips[1]) < 0.25) return a; if (since >= long) return { ...g, pose: a.pose, face: a.face, life: a.life, at: a.at, act: a.act, held: a.held, mood: a.mood };
      const from = ms.find((q) => q.m.id === p.aboard!.machine), now = between(p.end, { hips: to, free: { ...STANDS, pitch: 0, roll: 0, head: 0, yaw: g.face * 45 } as Carried }, since / long, h, from?.m.goes?.on === "water" ? "out" : null); return set(a, r, b, now.hips, now.free, "change", now.free.yaw, h, off, clock);
    }
    const q = seated(t, pl, a, n.n, n.seat, clock, i++, since, off, since < OUT ? prev()?.end ?? null : null, s!.by === "feet" && (n.n.m.goes?.on === "water" || /^top/.test(n.seat)), s!.by === "back"); if (!q) return a; taken.push(`${q.on.machine}.${q.on.seat}`); aboard.push(q.on); return q.a;
  });
  return { pl: again({ ...pl, actors, machines: ms, aboard, off } as Machined), p2: p20 };
}
/** somebody is on foot in this shot: before they get on, after they got off, or all the time */
const leftBehind = (pl: Play, block: NonNullable<ReturnType<typeof worldIn>>): boolean => Object.entries(pl.shot.actors ?? {}).some(([who, keys]) => (keys ?? []).some((k) => k.at !== undefined && !/^off/.test(k.at)) && ((l) => !l.length || l.some((s) => s.by !== "seat"))((block.supports ?? []).filter((s) => s.who === who)));
/** metres a page shows across at the play line */
const PAGE_W = (W / F) * (30 / METRE);
/** on a page nothing but distance makes a long or a tall machine whole: it stands as far back as it needs, everything on it with it. A drawn meadow ends at its hedge, so on land it comes down to the row before that; the sea goes on to the horizon */
function standsBack(n: MachineNow, sea: boolean): MachineNow {
  // (what goes past a train's roof stands on the drawn land, which ends at its hedge and not at the eye's own horizon)
  if (n.m.under) { const far = n.m.far ?? {}, low = n.m.low ?? 0; return { ...n, parts: new Map([...n.parts].map(([id, q]) => { const z = far[id]; if (z === undefined) return [id, q]; const dy = Math.min(0, roomAt(0, FLOOR + 14 - z * 0.6, 30 - z * METRE)[1] / METRE + low); return [id, { ...q, p: [q.p[0], q.p[1] + dy, q.p[2]] as P3 }]; })) }; }
  const [L, H] = n.m.size, on = n.m.goes?.on, land = !/^(?:water|underwater|space)$/.test(on ?? "") || (on === "water" && !sea) || n.m.goes?.by === "rocket", d = Math.min(150, 30 * Math.max(1, L / (PAGE_W * 0.66), land ? H / 3 : H / (PAGE_W * 1.02))), dz = Math.min(0, (30 - d) / METRE - n.f.p[2]), D = 30 - (n.f.p[2] + dz) * METRE, dy = land ? Math.min(0, roomAt(0, FLOOR + 50, D)[1] / METRE) : 0; if (dz > -0.02 && dy > -0.02) return n;
  const by = (f: MachineNow["f"]) => ({ ...f, p: [f.p[0], f.p[1] + dy, f.p[2] + dz] as P3 }), f = by(n.f); return { ...n, f, low: dy, r: { ...n.r, f }, parts: new Map([...n.parts].map(([id, q]) => [id, by(q)])) };
}
const again = (pl: Machined): Play => { const sp = pl.speaker; return sp ? { ...pl, speaker: pl.actors.find((a) => a.who === sp.who) ?? sp } : pl; };

/** the corners of a machine in room units, with air before it to drive into: what a set-up must hold when it shows somebody on it whole */
export function cornersOf(n: MachineNow, ahead = 0): P3[] { const [L, H, W] = n.m.size, f = n.f; return [-L * 0.58, L / 2 + ahead * L].flatMap((x) => [0.1 * H, H].flatMap((y) => [-W / 2, W / 2].map((z) => fromMetres(put(f, [x, y, z]))))); }
