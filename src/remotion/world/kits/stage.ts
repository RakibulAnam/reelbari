import type { SceneTimeline } from "../../schema";
import { at as put, mix3, smooth, type P3 } from "../../recipe/math";
import { spotsCarried, type Carries } from "../../stage/carry";
import { FLOOR, W } from "../../stage/catalog";
import { standDepth } from "../../stage/lensframe";
import type { Phase2 } from "../../stage/phase2";
import type { ActorNow, Play } from "../../stage/play";
import { isNew } from "../../stage/quality";
import { projectionOf } from "../../stage/styles/registry";
import { POSES } from "../../stage/rig";
import { fromMetres, METRE, roomAt, toStage } from "../../stage/room";
import { bodyOf, unitPx } from "../../stage/styles/figure/late";
import { GROWNUP } from "../../recipe/act";
import { recipeFor } from "../../stage/styles/figure/where";
import type { Travel, TravelNow } from "../../stage/travel";
import { machinesAt, riderOn, seatOf, type MachineNow } from "../assembly";
import { worldAt, worldIn, type WorldFull } from "../index";
import { rideMachines, rideSeats } from "./ride";

/**
 * MACHINES IN A SHOT, once a frame, after carry.ts has put everybody where the world has them and before any camera looks: which
 * machines are here, where, and who sits in them. A sitter becomes somebody the world carries, so every camera, every style and the
 * 3D stage turn and place them like a swimmer or a climber. A told ride (`shot.travel`) of a style with a lens becomes a machine on a road
 * that runs under it: then the shot has no `travel` left, only `road`.
 */
export type Aboard = { who: string; machine: string; seat: string; at: P3 };
export type Machined = Play & { world?: WorldFull; machines?: MachineNow[]; aboard?: Aboard[]; road?: { tr: Travel; now: TravelNow } };
/** seconds it takes to get in */
const IN = 0.7, F = 3000;
const LENS = /^(?:halftoneComic|lightShadow)$/;
/** this ride is drawn through a lens (new reels, a planned camera, seen from outside) */
export const lensRide = (t: SceneTimeline, pl: Play, tr: Travel | null | undefined): tr is Travel => !!tr && isNew(t) && LENS.test(t.template) && tr.carrier !== "feet" && tr.view !== "window" && pl.shot.cam.some((k) => k.lens);

/** Somebody of this shot in a seat now: the same body, placed and posed by the machine. */
function seated(t: SceneTimeline, pl: Play, a0: ActorNow, n: MachineNow, seat: string, clock: number, i: number, since = 9, off: readonly [number, number] = [0, 0]): { a: ActorNow; on: Aboard } | null {
  // (the drawn ride had scaled its riders to its own seats: here they are as tall as they are)
  const r = recipeFor(t, a0.who); if (!r || a0.thingPx) return null; const b = bodyOf(r), d0 = standDepth(pl, a0), ride = !!a0.ride || a0.layer === "ride", h = Math.max(0.6, Math.min(2.4, (b.H * (ride ? GROWNUP * 30 : unitPx(a0, b) * d0)) / F / METRE));
  const q = riderOn(n, seat, h, { seed: i, talking: pl.speaker?.who === a0.who && !!pl.talking }); if (!q) return null; const u = smooth(0, IN, since), g = roomAt(a0.x, a0.y, d0), from: P3 = [g[0] / METRE, g[1] / METRE + (q.by === "seat" ? 0.53 * h : 0), (g[2] + 30) / METRE], P: P3 = u < 1 ? [...mix3(from, q.at, u)] as P3 : q.at; if (u < 1) P[1] += 0.3 * Math.sin(Math.PI * u);
  // a body on the floor of the stage is so many px at its row; this one is as big as it is, at its own distance
  const to = toStage(fromMetres([P[0] - off[0], P[1] - off[1], P[2]])), scale = (a0.scale * ((h * METRE * F) / to.d)) / Math.max(1e-6, b.H * unitPx(a0, b)), side = Math.sin((q.yaw * Math.PI) / 180), face = (side > 0.12 ? 1 : side < -0.12 ? -1 : a0.face) as 1 | -1;
  const a = { ...a0, x: to.x, y: to.y, scale, face, layer: "floor", spot: "center", from: null, moveT: 1, walking: false, clip: undefined, lift: undefined, ride: undefined, pose: { ...a0.pose, lean: 0, hip: POSES.stand.hip }, carried: { at: P, free: q.free, s: { by: q.by }, h } } as unknown as Carries;
  try { a.at = spotsCarried(a, r, clock); } catch { /* as it stood */ } return { a, on: { who: a0.who, machine: n.m.id, seat, at: q.at } };
}

export function boarded(t: SceneTimeline, pl0: Play, p20: Phase2, sec: number, dur: number, clock: number): { pl: Play; p2: Phase2 } {
  if (!isNew(t)) return { pl: pl0, p2: p20 }; const pl = pl0 as Machined, block = worldIn(pl.shot), tr = p20.travel;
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
  if (goes) { const half = PAGE_W * (30 - goes.f.p[2] * METRE) / 60, k = Math.max(0, Math.min(1.2, half - goes.m.size[0] * 0.62)), way = goes.f.x[0] < 0 ? -1 : 1; off = [goes.f.p[0] - (goes.v > 0.1 ? way * k * (1.4 * pl.shotT - 0.9) : 0), /^(?:underwater|space)$/.test(goes.m.goes?.on ?? "") ? goes.f.p[1] + goes.m.size[1] * 0.5 - roomAt(0, 900, 30 - goes.f.p[2] * METRE)[1] / METRE : Math.max(0, goes.f.p[1] - (goes.low ?? 0) - 2.6)]; }
  // a board under somebody who glides on a wave is where their feet are (assembly.ts): they are on it, too
  const board = ms.find((n) => n.m.seats[0]?.support === "feet" && n.m.size[2] < 1 && !(block.supports ?? []).some((q) => q.who === n.m.id)); if (board) { const who = Object.keys(world.supports).find((w) => world.supports[w].s.by === "feet" && world.supports[w].s.move === "glide"); if (who) aboard.push({ who, machine: board.m.id, seat: board.m.seats[0].id, at: world.supports[who].at }); }
  const actors = pl.actors.map((a) => {
    const s = world.supports[a.who]?.s, own = s && (block.supports ?? []).filter((q) => q.who === a.who && q.t * dur <= sec + 1e-6).sort((p, q) => q.t - p.t)[0], n = s && (s.by === "seat" || s.by === "feet") ? seatOf(ms, s, taken) : null; if (!n || a.spot.startsWith("off")) return a;
    const q = seated(t, pl, a, n.n, n.seat, clock, i++, own && own.t > 0.01 ? sec - own.t * dur : 9, off); if (!q) return a; taken.push(`${q.on.machine}.${q.on.seat}`); aboard.push(q.on); return q.a;
  });
  return { pl: again({ ...pl, actors, machines: ms, aboard, off } as Machined), p2: p20 };
}
/** metres a page shows across at the play line */
const PAGE_W = (W / F) * (30 / METRE);
/** on a page nothing but distance makes a long or a tall machine whole: it stands as far back as it needs, everything on it with it. A drawn meadow ends at its hedge, so on land it comes down to the row before that; the sea goes on to the horizon */
function standsBack(n: MachineNow, sea: boolean): MachineNow {
  const [L, H] = n.m.size, on = n.m.goes?.on, land = !/^(?:water|underwater|space)$/.test(on ?? "") || (on === "water" && !sea) || n.m.goes?.by === "rocket", d = Math.min(150, 30 * Math.max(1, L / (PAGE_W * 0.66), land ? H / 3 : H / (PAGE_W * 1.02))), dz = Math.min(0, (30 - d) / METRE - n.f.p[2]), D = 30 - (n.f.p[2] + dz) * METRE, dy = land ? Math.min(0, roomAt(0, FLOOR + 50, D)[1] / METRE) : 0; if (dz > -0.02 && dy > -0.02) return n;
  const by = (f: MachineNow["f"]) => ({ ...f, p: [f.p[0], f.p[1] + dy, f.p[2] + dz] as P3 }), f = by(n.f); return { ...n, f, low: dy, r: { ...n.r, f }, parts: new Map([...n.parts].map(([id, q]) => [id, by(q)])) };
}
const again = (pl: Machined): Play => { const sp = pl.speaker; return sp ? { ...pl, speaker: pl.actors.find((a) => a.who === sp.who) ?? sp } : pl; };

/** the corners of a machine in room units, with air before it to drive into: what a set-up must hold when it shows somebody on it whole */
export function cornersOf(n: MachineNow, ahead = 0): P3[] { const [L, H, W] = n.m.size, f = n.f; return [-L * 0.58, L / 2 + ahead * L].flatMap((x) => [0.1 * H, H].flatMap((y) => [-W / 2, W / 2].map((z) => fromMetres(put(f, [x, y, z]))))); }
