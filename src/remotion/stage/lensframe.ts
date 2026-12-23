import type { Scene, SceneTimeline } from "../schema";
import type { Cam, CamView, P3, Seen, Solved } from "./cam";
import { movedCam, project, relYaw, shareOf, solveCam, wideFront, mixCam, type Box3 } from "./camera3";
import { BASE, FLOOR, H, W, frameOf, type Placed } from "./catalog";
import { DIM } from "./dims";
import type { linksForPlay } from "./grapple";
import { perform } from "./perform";
import type { Phase2 } from "./phase2";
import { headOf, type ActorNow, type Play } from "./play";
import { METRE, roomAt, toStage } from "./room";
import type { FaceBox } from "./screenfit";
import { actingFor } from "./styles/figure/acting";
import { bodyOf, solve, unitPx, viewOf, type SeenActor } from "./styles/figure/late";
import { recipeFor, spotsOf } from "./styles/figure/where";
import { projectionOf } from "./styles/registry";
import type { CamKey, Shot } from "./types";
import type { Ext } from "./frame2d";
import { worldAt, worldIn } from "../world";
import { floodAt, isFlood } from "../world/force";

/**
 * ONE FRAME OF A PLANNED SET-UP (a camera key with `lens`): the same staging as ever, looked at by a real camera. In the order
 * DESIGN 3.2 gives: the row as laid out, restaged for this set-up, the camera solved once for the whole cut, then its move.
 *
 * Two pictures of the same moment come out of it:
 *   pl    everybody in STAGE px, restaged. three.js stands its models by it (and by `cam`)
 *   pic   everybody in PICTURE px as the camera sees them, for whatever is drawn or written flat: bodies, bubbles, marks, faces
 * Each point is seen at the depth of its OWNER: a hand at the depth of whoever's hand it is, a mark at the depth of the chair it is on.
 */
export type Stood = { pl: Play; p2: Phase2; links: ReturnType<typeof linksForPlay> };
type Pt = { x: number; y: number };
type Move = { dx: number; dz: number; turn: number };
type Cut = { view: CamView; cam: Cam; f0: number; f1: number; moves: Map<string, Move>; toward: Map<string, number>; out: Set<string>; start: P3 | null; /** whose shoulder is before the lens, when they are there */ near?: string };
const RAD = Math.PI / 180, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u, soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const F = 3000, row = (y: number) => toStage(roomAt(W / 2, Math.max(FLOOR + 4, y))).d;
/** the back wall of a room, where the 2D stage draws its foot */
export const WALL_D = row(FLOOR + 4);

/** how far off a piece of the set stands */
export const pieceDepth = (p: Placed): number => (p.def.row === "wall" ? WALL_D - 0.2 : p.def.row === "floor" ? 28 : row(footOf(p)) - 0.02);
/** the stage row a piece stands on: a door or a house at the wall, a chair on the furniture row, a designed piece where its parts put it */
export const footOf = (p: Placed): number => (p.build ? FLOOR + Math.max(4, frameOf(p.build).base) : /^(?:door|hut|building)$/.test(p.kind) ? FLOOR + 8 : FLOOR + BASE);
const spotDepth = (pl: Play, spot: string, y: number): number => {
  const [id, at] = spot.split("."), p = at ? pl.layout.placed.find((q) => q.id === id) : undefined; if (!p) return y < FLOOR ? 30.6 : row(y);
  const d = pieceDepth(p); if (at === "in") return d + 0.4; if (at === "outside") return d + 0.5; if (at === "behind" || at === "hide") return Math.max(d + 1.6, row(y));
  if (/^(?:sit|lie|seat|driver|branch|top|roof)/.test(at) && p.def.row !== "floor") return d - 0.05;
  return row(y);
};
/** how far from the stage's eye somebody is: the floor row they stand on, or the piece they are on or behind */
export function standDepth(pl: Play, a: ActorNow): number {
  const y = a.y + (a.lift?.dy ?? 0), to = spotDepth(pl, a.spot, y); if (a.moveT >= 1 || !a.from) return to;
  const s = pl.layout.spots[a.from]?.y; return mix(spotDepth(pl, a.from, s ?? y), to, a.moveT);
}
const shown = (a: ActorNow) => !a.spot.startsWith("off") && a.variant !== "none" && a.variant !== "hidden" && a.x > -120 && a.x < W + 120;
const placeOf = (a: ActorNow, d: number): P3 => roomAt(a.x, a.y, d);
/** how far a body is turned by itself for what it does, 0..90 */
function ownYaw(t: SceneTimeline, a: ActorNow, sec: number): number {
  const r = recipeFor(t, a.who); if (!r) return 45; try { const b = bodyOf(r); return viewOf(solve(b, actingFor({ recipe: r, a, sec }, b, unitPx(a, b)), sec)).yaw; } catch { return 45; }
}
function boxOf(a: ActorNow, d: number, heading: number): Box3 {
  const u = d / F, at = placeOf(a, d), h = headOf(a), r = (a.at ? a.at.r : a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale) * u, head = roomAt(h.x, h.y, d), tall = Math.max(head[1] + r - at[1], a.thingPx ? a.thingPx * u : 0, 0.4);
  const reach = a.at ? [a.at.hand, a.at.handF].map((q) => roomAt(a.x + q.x, a.y + q.y, d)) : undefined;
  return { who: a.who, at, h: tall, half: (a.at ? Math.max(a.at.half, a.at.r) : a.thingPx ? a.thingPx * 0.3 : 95 * a.scale) * u, head, headR: r, heading, ...(reach ? { reach } : {}) };
}
/** a thing or a piece of the set as something to look at; `size` metres high */
function thingBox(t: SceneTimeline, pl: Play, id: string): Box3 | null {
  const size = clamp((t.things?.find((q) => q.id === id)?.height ?? 0.3) * METRE, 0.5, 6), make = (p: P3): Box3 => ({ who: id, at: [p[0], p[1] - size / 2, p[2]], h: size, half: size * 0.5, head: p, headR: size * 0.3, heading: 0 });
  const holder = pl.actors.find((a) => a.held === id); if (holder) { const d = standDepth(pl, holder), q = holder.at ? { x: holder.x + holder.at.hand.x, y: holder.y + holder.at.hand.y } : headOf(holder); return make(roomAt(q.x, q.y, d)); }
  const l = pl.act.loose.find((q) => q.id === id); if (l) { const p = roomAt(l.x, l.y - l.lift, l.back ? 30 : row(l.y)); return make([p[0], p[1] + size / 2, p[2]]); }
  const p = pl.layout.placed.find((q) => q.id === id || q.thing === id), m = p && pl.layout.marks[p.id]; if (!p || !m) return null;
  const d = pieceDepth(p), foot = roomAt(p.x + p.w / 2, p.def.row === "wall" ? m.y + 160 : FLOOR + BASE, d), top = roomAt(m.x, m.y, d), h = Math.max(1, (top[1] - foot[1]) * 1.6), hw = Math.min(6, (p.w * d) / F / 2);
  return { who: id, at: foot, h, half: hw, head: [foot[0], foot[1] + h * 0.7, foot[2]], headR: 0.4, heading: 0 };
}

const cuts = new WeakMap<SceneTimeline, Map<string, Cut>>();
/** the set-up a key stands for, solved for everything that happens until the next one: one distance per cut, or the picture would jump when an arm goes up */
function cutOf(t: SceneTimeline, scene: Scene, index: number, i: number, dur: number, from: number, standAt: (f: number) => Stood, ride: (s: Stood) => Ext | null): Cut {
  let m = cuts.get(t); if (!m) cuts.set(t, (m = new Map())); const id = `${index}|${dur}|${from}|${i}`, had = m.get(id); if (had) return had;
  const shot = t.staging!.shots[index] as Shot, key = shot.cam[i], view = key.lens!, f0 = Math.max(0, Math.ceil(key.t * dur - 1e-6)), f1 = Math.max(f0 + 1, Math.round((shot.cam[i + 1]?.t ?? 1) * dur)), n = Math.min(9, Math.max(2, Math.ceil((f1 - f0) / 8)));
  const frames = [...new Set(Array.from({ length: n }, (_, k) => Math.min(dur - 1, Math.round(f0 + ((f1 - 1 - f0) * k) / (n - 1)))))], stood = frames.map(standAt), mid = stood[Math.floor(stood.length / 2)], fps = t.fps || 30, proj = projectionOf(t.template);
  const told = !!mid.p2.travel, flatRide = told && !/^(?:clay|retro3d)$/.test(t.template), projection = flatRide ? ("flat" as const) : proj, turns = projection === "lens", drop = new Set(view.stage?.drop ?? []);
  // where everybody is over the cut; a camera that goes along with somebody counts them from where they began
  const along = view.move && /^(?:track|lead|mount)$/.test(view.move.kind) ? view.frame[0] : undefined, boxes = new Map<string, Box3[]>(), first = stood[0].pl.actors.find((a) => a.who === along), start = first ? placeOf(first, standDepth(stood[0].pl, first)) : null;
  for (const s of stood) {
    const lead = along ? s.pl.actors.find((a) => a.who === along) : undefined, l = lead && start ? placeOf(lead, standDepth(s.pl, lead)) : null, back: P3 = l && start ? [l[0] - start[0], 0, l[2] - start[2]] : [0, 0, 0];
    const shift = (b: Box3): Box3 => (l ? { ...b, at: [b.at[0] - back[0], b.at[1], b.at[2] - back[2]], head: [b.head[0] - back[0], b.head[1], b.head[2] - back[2]], reach: b.reach?.map((q) => [q[0] - back[0], q[1], q[2] - back[2]] as P3) } : b);
    for (const a of s.pl.actors) if (shown(a) && !drop.has(a.who)) (boxes.get(a.who) ?? boxes.set(a.who, []).get(a.who)!).push(shift(boxOf(a, standDepth(s.pl, a), 0)));
    for (const w of view.frame) if (!s.pl.actors.some((a) => a.who === w)) { const b = thingBox(t, s.pl, w); if (b) (boxes.get(w) ?? boxes.set(w, []).get(w)!).push(shift(b)); }
  }
  const all = new Map([...boxes].map(([w, l]) => [w, unionOf(l)]));
  const moves = restage(mid, view, all, turns, shot); for (const [w, q] of moves) { const b = all.get(w); if (b) all.set(w, moved(b, q)); }
  const need = view.frame.filter((w) => all.has(w)), near = view.near?.kind === "shoulder" ? view.near.who : undefined;
  // a set-up that names nobody who is there looks at whoever is
  const who = need.length ? need : [...all.keys()].slice(0, 5), list = [...all.values()], ext = flatRide ? ride(mid) : null;
  if (ext && view.share < 0.5) { const u = 30 / F, foot = roomAt((ext.l + ext.r) / 2, ext.b, 30), h = (ext.b - ext.t) * u; list.push({ who: "@ride", at: foot, h, half: ((ext.r - ext.l) / 2) * u, head: [foot[0], foot[1] + h * 0.8, foot[2]], headR: h * 0.1, heading: 0 }); who.push("@ride"); }
  const bubble = !!scene.voiceover?.trim() && stood.some((s) => s.pl.speaker);
  // a lens stays over the water of the shot, whatever height it was planned at
  const block = worldIn(shot as never), mean = list[0]?.at ?? [0, 0, -30]; let low = 0;
  if (block) for (const u of [0.2, 0.5, 0.8, 1]) { const now = worldAt(block, { sec: (u * dur) / fps, dur: dur / fps }); if (now.medium.kind === "water") continue; const spots: P3[] = [[mean[0] / METRE, 0, 0], [mean[0] / METRE, 0, 5]]; for (const f of now.forces) if (isFlood(f.f)) for (const p of spots) low = Math.max(low, floodAt(f.f, p, now.sec) * METRE + 0.7); if (now.border !== undefined) low = Math.max(low, now.border * METRE + 0.7); }
  let used: CamView = { ...view, frame: who, ...(low > 0.9 && view.pitch < 0 ? { pitch: 0 } : {}) }, cam = solveCam(used, list, { bubble, projection, t: key.t, low });
  const sub = all.get(who[0]), bad = (c: Cam) => c.kind === "lens" && ![...c.eye, c.f].every(Number.isFinite) || (!!sub && !(shareOf(c, sub) > 0.03));
  if (bad(cam)) { used = wideFront(view, who); cam = solveCam(used, list, { bubble, projection, t: key.t, low }); }
  // a move ends in a picture as whole as the one it began with: nobody it is about is pushed out of it, it only goes less far
  const mv = used.move, lookAt = sub ?? list[0]; if (mv && lookAt && !/^(?:hold|mount|track|lead|pan|whip)$/.test(mv.kind)) {
    const aim: P3 = [lookAt.at[0], lookAt.at[1] + (lookAt.head[1] - lookAt.at[1]) * 0.85, lookAt.at[2]], these = who.flatMap((w) => all.get(w) ?? []);
    const whole = (c: Cam, b: Box3) => { const q = spanOf(c, b); return q.l > 24 && q.r < W - 24; }, headIn = (c: Cam, b: Box3) => { const h = project(c, b.head), r = b.headR * h.k; return h.x - r > 60 && h.x + r < W - 60 && h.y - r > 150 && h.y + r < 1500; }, was = these.map((b) => [whole(cam, b), headIn(cam, b)]);
    const good = (n: number) => [0.5, 1].every((u) => { const c = movedCam(cam, { ...mv, amount: n, from: 0, to: 1 }, u, aim); return these.every((b, i) => (!was[i][0] || whole(c, b)) && (!was[i][1] || headIn(c, b))); });
    let n = mv.amount; for (let i = 0; i < 9 && !good(n); i++) n *= 0.72; used = { ...used, move: { ...mv, amount: good(n) ? n : 0 } };
  }
  const cut: Cut = { view: used, cam, f0, f1, moves, toward: towards(t, mid, moves, used, fps), out: new Set(drop), start };
  // whoever is not in the set-up is whole in the picture or not in it at all, and never before a face that is
  if (projection === "lens" && cam.kind === "lens") for (const [w, b] of all) {
    if (who.includes(w) || w === near || !stood.some((s) => s.pl.actors.some((a) => a.who === w)) || stood.some((s) => s.pl.speaker?.who === w)) continue;
    const q = spanOf(cam, b), inside = (Math.min(W, q.r) - Math.max(0, q.l)) / Math.max(1, q.r - q.l), h = project(cam, b.head), cut3 = h.z < 1 || (inside > 0.02 && inside < 0.8) || (inside > 0.02 && (h.y - b.headR * h.k < 40)), hides = who.some((x) => { const n = all.get(x); if (!n) return false; const g = project(cam, n.head), r = n.headR * g.k; return q.z < g.z && q.l < g.x + r && q.r > g.x - r && q.t < g.y + r; });
    // half a head behind somebody's shoulder tells nothing either
    const lost = who.some((x) => { const n = all.get(x); if (!n) return false; const g = spanOf(cam, n); return g.z < h.z && h.x > g.l && h.x < g.r && h.y > g.t && h.y < g.b; });
    if (cut3 || hides || lost) cut.out.add(w);
  }
  if (near && all.has(near) && !who.includes(near)) { cut.out.add(near); cut.near = near; }
  if (m.size > 60) m.delete(m.keys().next().value!); m.set(id, cut); return cut;
}
function unionOf(l: Box3[]): Box3 {
  const lo = (f: (b: Box3) => number) => Math.min(...l.map(f)), hi = (f: (b: Box3) => number) => Math.max(...l.map(f)), top = l.reduce((a, b) => (b.head[1] > a.head[1] ? b : a)), x0 = lo((b) => b.at[0]), x1 = hi((b) => b.at[0]), z0 = lo((b) => b.at[2]), z1 = hi((b) => b.at[2]), y = lo((b) => b.at[1]);
  return { ...top, at: [(x0 + x1) / 2, y, (z0 + z1) / 2], h: hi((b) => b.at[1] + b.h) - y, half: hi((b) => b.half) + (x1 - x0) / 2, head: [(x0 + x1) / 2, top.head[1], (z0 + z1) / 2], headR: hi((b) => b.headR), reach: l.flatMap((b) => b.reach ?? []) };
}
const moved = (b: Box3, q: Move): Box3 => { const s = (p: P3): P3 => [p[0] + q.dx, p[1], p[2] + q.dz]; return { ...b, at: s(b.at), head: s(b.head), reach: b.reach?.map(s) }; };
/** a body's outline on the picture, and how near its nearest side is */
export function spanOf(c: Cam, b: Box3): { l: number; r: number; t: number; b: number; z: number } {
  const p = [-1, 1].flatMap((i) => [0, b.h].flatMap((y) => [[i, 0], [0, i]].map(([x, z]) => project(c, [b.at[0] + x * b.half * 0.85, b.at[1] + y, b.at[2] + z * b.half * 0.6])))); return { l: Math.min(...p.map((q) => q.x)), r: Math.max(...p.map((q) => q.x)), t: Math.min(...p.map((q) => q.y)), b: Math.max(...p.map((q) => q.y)), z: project(c, b.at).z };
}
/**
 * Small changes of place for this set-up alone. The plan's own first; then, seen from the side, two who stand in one line with
 * the lens step apart in depth, as any film has them do, so nobody's face is behind another's. They keep their left and right.
 */
function restage(s: Stood, v: CamView, all: Map<string, Box3>, turns: boolean, shot: { steps?: { who: string; target?: string }[]; binds?: unknown[] }): Map<string, Move> {
  const out = new Map<string, Move>(), limit = (b: Box3, q: Move): Move => ({ dx: clamp(q.dx, -0.35 * b.h, 0.35 * b.h), dz: clamp(q.dz, -0.8 * b.h, 0.8 * b.h), turn: clamp(q.turn, -35, 35) });
  for (const [w, q] of Object.entries(v.stage?.who ?? {})) { const b = all.get(w); if (b) out.set(w, limit(b, { dx: q.dx ?? 0, dz: q.dz ?? 0, turn: q.turn ?? 0 })); }
  if (!turns || s.p2.travel || shot.binds?.length) return out;
  const free = (w: string) => { const a = s.pl.actors.find((q) => q.who === w); return !!a && a.layer === "floor" && !a.spot.includes(".") && !a.lift && !a.ride; };
  const hold = (a: string, b: string) => !!shot.steps?.some((q) => (q.who === a && q.target?.startsWith(`${b}.`)) || (q.who === b && q.target?.startsWith(`${a}.`)));
  const r: P3 = [Math.cos(v.yaw * RAD), 0, -Math.sin(v.yaw * RAD)], people = v.frame.filter((w) => all.has(w) && s.pl.actors.some((a) => a.who === w)), side = Math.cos(v.yaw * RAD) < -0.05 ? -1 : 1;
  // seen from the side two people who are together stand across the picture: the line between them turns square to the lens, as far as they may move
  const round = Math.abs(v.yaw) % 180; if (people.length === 2 && round > 40 && round < 125 && people.every(free) && !hold(people[0], people[1]) && !Object.keys(v.stage?.who ?? {}).length) {
    const [A, B] = people.map((w) => all.get(w)!), mid = [(A.at[0] + B.at[0]) / 2, (A.at[2] + B.at[2]) / 2], long = Math.hypot(A.at[0] - B.at[0], A.at[2] - B.at[2]), order = (B.at[0] >= A.at[0] ? 1 : -1) * (Math.sign(r[0]) || 1), half = (order * clamp(long, (A.half + B.half) * 1.25, (A.half + B.half) * 1.9)) / 2;
    for (const [b, sign] of [[A, -1], [B, 1]] as const) out.set(b.who, limit(b, { dx: mid[0] + r[0] * half * sign - b.at[0], dz: mid[1] + r[2] * half * sign - b.at[2], turn: 0 }));
  }
  const now = (w: string) => { const b = all.get(w)!, q = out.get(w); return q ? moved(b, q) : b; };
  for (let k = 0; k < 3; k++) for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
    const A = now(people[i]), B = now(people[j]), touch = hold(A.who, B.who), order = (all.get(B.who)!.at[0] >= all.get(A.who)!.at[0] ? 1 : -1) * side, have = ((B.at[0] - A.at[0]) * r[0] + (B.at[2] - A.at[2]) * r[2]) * order, need = (A.half + B.half) * (touch ? 0.92 : 1.12); if (have >= need) continue;
    const fa = free(A.who), fb = free(B.who); if (!fa && !fb) continue; const gap = (need - have) * order, share = fa && fb ? 0.5 : 1;
    for (const [b, sign, ok] of [[A, -1, fa], [B, 1, fb]] as const) { if (!ok) continue; const q = out.get(b.who) ?? { dx: 0, dz: 0, turn: 0 }; out.set(b.who, limit(b, { dx: q.dx + r[0] * gap * share * sign, dz: q.dz + r[2] * gap * share * sign, turn: q.turn })); }
  }
  return out;
}
/** Which way everybody faces in the room, by who and by the side they are turned to: to whoever they are with, or along their way */
function towards(t: SceneTimeline, s: Stood, moves: Map<string, Move>, v: CamView, fps: number): Map<string, number> {
  const out = new Map<string, number>(), at = (a: ActorNow): P3 => { const p = placeOf(a, standDepth(s.pl, a)), q = moves.get(a.who); return q ? [p[0] + q.dx, p[1], p[2] + q.dz] : p; };
  // from the front people stand open to us, as on a stage; the more the camera goes round, the more they really face each other
  const w = v.yaw > 100 || v.yaw < -100 ? 0 : soft(8, 44, Math.abs(v.yaw));
  for (const a of s.pl.actors) for (const face of [1, -1] as const) {
    const p = at(a), other = s.pl.actors.filter((b) => b.who !== a.who && shown(b) && (b.x - a.x) * face > 20 && Math.abs(b.x - a.x) < 900).sort((b, c) => Math.abs(b.x - a.x) - Math.abs(c.x - a.x))[0];
    let to = 90; if (other) { const q = at(other); to = clamp(Math.atan2((q[0] - p[0]) * face, q[2] - p[2]) / RAD, 40, 150); }
    out.set(`${a.who}|${face}`, mix(ownYaw(t, { ...a, face }, (s.pl.g ?? 0) / fps), to, w * (a.thingPx ? 0.6 : 0.92)));
  }
  return out;
}

export type LensFrame = ReturnType<typeof lensFrame>;
/** what is drawn and written flat goes by these: the same moment, everybody in picture px (1080 x 1920) */
export type Pic = { pl: Play; v: { s: number; tx: number; ty: number }; toScreen: (p: Pt) => Pt; faceOf: (a: ActorNow) => FaceBox; faces: FaceBox[]; still?: FaceBox[]; crown?: number; camActors: ActorNow[] };
/** the planned key that holds in this frame, -1: none (an old reel, a board, a key the plan left alone) */
export const lensKey = (pl: Play, scene: Scene): number => (scene.visual || !pl.cam.lens ? -1 : pl.shot.cam.findIndex((k) => !!k.lens && k.t === pl.cam.t));

export function lensFrame(t: SceneTimeline, scene: Scene, index: number, i: number, frame: number, dur: number, from: number, headK: number, standAt: (f: number) => Stood, ride: (s: Stood) => Ext | null) {
  const s = standAt(frame), { p2, links } = s, cams = s.pl.shot.cam, cut = cutOf(t, scene, index, i, dur, from, standAt, ride), fps = t.fps || 30, sec = (from + frame) / fps;
  const moves = cut.moves, depths = new WeakMap<ActorNow, number>(), stageActors: ActorNow[] = [];
  for (const a of s.pl.actors) {
    const d = standDepth(s.pl, a), q = moves.get(a.who); if (!q || (!q.dx && !q.dz)) { depths.set(a, d); stageActors.push(a); continue; }
    // the same size in the room, another place in it
    const p = placeOf(a, d), to = toStage([p[0] + q.dx, p[1], p[2] + q.dz]), k = d / to.d, b: ActorNow = { ...a, x: to.x, y: to.y, scale: a.scale * k, ...(a.thingPx ? { thingPx: a.thingPx * k } : {}), ...(a.wayX !== undefined ? { wayX: a.wayX + to.x - a.x } : {}), ...(a.at ? { at: sized(a.at, k) } : {}) }; depths.set(b, to.d); stageActors.push(b);
  }
  const depthOf = (a: ActorNow) => depths.get(a) ?? standDepth(s.pl, a), pl: Play = { ...s.pl, actors: stageActors.filter((a) => !cut.out.has(a.who)) };
  // the camera now: solved for the cut, its move, and the glide from the set-up before when there is no cut between them
  const at = (c: Cut, f: number): Cam => {
    const u = clamp((f - c.f0) / Math.max(1, c.f1 - 1 - c.f0), 0, 1), q = s.pl.actors.find((a) => a.who === c.view.frame[0]), p = q ? placeOf(q, standDepth(s.pl, q)) : null, gone: P3 = p && c.start ? [p[0] - c.start[0], 0, p[2] - c.start[2]] : [0, 0, 0];
    const a = c.start ?? p ?? [0, 0, -30], tall = q ? (-(headOf(q).y - q.y) * depthOf(q)) / F : 2.6; return movedCam(c.cam, c.view.move, u, [a[0], a[1] + tall * 0.85, a[2]], gone);
  };
  let cam = at(cut, frame); const key = cams[i], prev = i > 0 && !key.cut && cams[i - 1].lens ? i - 1 : -1;
  if (prev >= 0) { const gl = clamp((frame - cut.f0) / Math.max(8, Math.min(26, (cut.f1 - cut.f0) * 0.5)), 0, 1); if (gl < 1) { const c0 = cutOf(t, scene, index, prev, dur, from, standAt, ride); cam = mixCam(at(c0, c0.f1 - 1), cam, gl * gl * (3 - 2 * gl)); } }
  const solved: Solved = { cam, view: cut.view, restage: { who: Object.fromEntries(moves) } }, proj = projectionOf(t.template), turning = cam.kind === "lens" ? proj === "lens" : !p2.travel && /^(?:drum|page)$/.test(proj);
  /** degrees in the room: 0 to the audience, 90 to the right of the stage */
  const headingOf = (a: ActorNow): number => { const h = cut.toward.get(`${a.who}|${a.face}`) ?? 45, own = moves.get(a.who)?.turn ?? 0; return a.face * h + own; };
  const seenFrom: Cam = cam.kind === "lens" ? cam : { kind: "lens", eye: [0, 0, 0], yaw: clamp(cut.view.yaw * 0.6, -36, 36), pitch: 0, roll: 0, f: F, cx: 0, cy: 0 };
  const see = (a: ActorNow): { q: Seen; k: number; yaw: number; face: 1 | -1 } => {
    const d = depthOf(a), p = placeOf(a, d), q = project(cam, p), tall = ((a.at ? -a.at.top.y : a.thingPx ?? 500 * a.scale) * d) / F, m = project(cam, [p[0], p[1] + tall * 0.5, p[2]]);
    if (!turning || a.ride) return { q, k: cam.kind === "crop" ? 1 : (m.k * d) / F, yaw: 0, face: a.face };
    const r = relYaw(headingOf(a), seenFrom); return { q, k: cam.kind === "crop" ? 1 : (m.k * d) / F, yaw: r.yaw, face: r.mirror ? -1 : 1 };
  };
  // a crop keeps the drawn stage: everybody stays in stage px and the whole picture is moved, as ever; they may only be turned
  const crop = cam.kind === "crop" ? cam : null, onPic = (p: Pt): Pt => (crop ? { x: p.x * crop.s + crop.tx, y: p.y * crop.s + crop.ty } : p);
  const cast: ActorNow[] = [], stageOf = new Map<string, ActorNow>(), sees = new Map<string, ReturnType<typeof see>>();
  for (const a of pl.actors) {
    const e = see(a); if (e.q.z < 1.2) continue; const { k, face } = e, q = crop ? a : e.q, pitch = cam.kind === "lens" && turning ? cam.pitch : 0;
    const b: SeenActor = { ...a, x: q.x, y: q.y, scale: a.scale * k, face, look: face === a.face ? a.look : a.look, ...(a.thingPx ? { thingPx: a.thingPx * k } : {}), ...(a.clip ? { clip: { x: q.x + (a.clip.x - a.x) * k, y: q.y + (a.clip.y - a.y) * k, w: a.clip.w * k, h: a.clip.h * k } } : {}), ...(a.lift ? { lift: { ...a.lift, dx: a.lift.dx * k, dy: a.lift.dy * k } } : {}), ...(turning && !a.ride ? { seen: { yaw: e.yaw, pitch, from: a, k } } : { seen: undefined }) };
    const r = recipeFor(t, a.who); if (r && a.at) { try { b.at = turning && !a.ride ? spotsOf(b, r, sec) : sized(a.at, k); } catch { b.at = sized(a.at, k); } }
    cast.push(b); stageOf.set(a.who, a); sees.set(a.who, e);
  }
  const owner = (o: string | number | ActorNow | undefined, p: Pt): number => { if (typeof o === "number") return o; if (o && typeof o === "object") return depthOf(o); if (o) { const a = pl.actors.find((q) => q.who === o); if (a) return depthOf(a); const c = pl.layout.placed.find((q) => q.id === o || q.thing === o); if (c) return pieceDepth(c); const l = pl.act.loose.find((q) => q.id === o); if (l) return l.back ? 30 : row(l.y); } return p.y < FLOOR + 40 ? 30 : row(p.y); };
  /** a point of the stage on the picture, at the depth of whoever or whatever it belongs to (their name, the actor, or a distance) */
  const toScreen = (p: Pt, o?: string | number | ActorNow): Pt => { const s2 = project(cam, roomAt(p.x, p.y, owner(o, p))); return { x: s2.x, y: s2.y }; };
  const kAt = (p: Pt, o?: string | number | ActorNow) => { const d = owner(o, p); return (project(cam, roomAt(p.x, p.y, d)).k * d) / F; };
  const put = crop ? (p: Pt) => ({ x: p.x, y: p.y }) : toScreen, putK = crop ? () => 1 : kAt;
  /** a point beside a body (its hand, what it reaches for) turns with the body */
  const beside = (who: string, p: Pt): Pt => { const a = stageOf.get(who), b = cast.find((q) => q.who === who), e = sees.get(who); if (!a || !b || !e) return put(p); return { x: b.x + (p.x - a.x) * e.k * a.face * b.face, y: b.y + (p.y - a.y) * e.k }; };
  const marks = Object.fromEntries(Object.entries(pl.layout.marks).map(([id, m]) => { const q = put(m, id), k = putK(m, id), p = pl.layout.placed.find((c) => c.id === id); if (crop) return [id, m]; return [id, { ...m, ...q, h: m.h * k, px: k, ...(p?.kind === "thing" ? { tall: (FLOOR + BASE - 30 - m.y) * 2 * k } : {}) }]; }));
  const touch = Object.fromEntries(Object.entries(pl.touch ?? {}).map(([w, q]) => { const id = q.target?.split(".")[0], o = id && id !== "self" ? id : undefined, at2 = o && stageOf.has(o) ? beside(o, q.at) : o && pl.layout.marks[o] ? put(q.at, o) : beside(w, q.at); return [w, { ...q, at: at2 }]; })) as Play["touch"];
  const contacts = pl.contacts.map((c) => ({ ...c, ...(c.by && stageOf.has(c.by) ? put(c, c.by) : c.on ? put(c, c.on) : put(c)) }));
  const loose = crop ? pl.act.loose : pl.act.loose.map((l) => { const d = l.back ? 30 : row(l.y), q = toScreen(l, d), up = toScreen({ x: l.x, y: l.y - l.lift }, d); return { ...l, x: up.x, y: q.y, lift: q.y - up.y }; });
  const seen: Play = { ...pl, actors: cast, touch, contacts, layout: { ...pl.layout, marks }, act: { ...pl.act, loose, focus: null, bursts: pl.act.bursts.map((b) => ({ ...b, ...put(b) })) }, speaker: pl.speaker ? cast.find((a) => a.who === pl.speaker!.who) ?? null : pl.speaker } as Play;
  const still = cast.map((a): FaceBox => { const h = onPic(headOf(a)); return { who: a.who, x: h.x, y: h.y, r: (a.at ? a.at.r : a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * headK) * (crop?.s ?? 1) }; });
  // where the performance (perform.ts) leans and sways a head to: bubbles and tails go by the head that is seen
  const faceNow = still.map((f, n) => { const b = cast[n] as SeenActor, a = stageOf.get(b.who)!, r = recipeFor(t, b.who); if (!b.at || b.ride || b.thingPx || cast.length > 8 || !r) return f; try { const p = perform(a, pl, { timeline: t, scene, index, dur, bound: links.bodies[a.who]?.w ?? 0 }); if (p.life === a.life && Math.abs(p.pose.lean - a.pose.lean) < 1.5) return f; const q = spotsOf({ ...b, pose: p.pose, life: p.life }, r, sec).head; return { ...f, ...onPic({ x: b.x + q.x, y: b.y + q.y }) }; } catch { return f; } });
  const inPic = (f: FaceBox) => f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H + f.r, plain = (who: string) => { const a = cast.find((q) => q.who === who); return !!a && !a.spot.endsWith(".outside") && a.variant !== "none" && a.variant !== "hidden"; };
  const faces = faceNow.filter((f) => plain(f.who) && inPic(f)), faceOf = (a: ActorNow): FaceBox => faceNow.find((f) => f.who === a.who) ?? { who: a.who, x: -999, y: -999, r: 1 };
  const tops = cast.filter((a) => a.at && !a.spot.startsWith("off") && faces.some((f) => f.who === a.who)).map((a) => onPic({ x: 0, y: a.y + a.at!.box.t }).y), crown = tops.length ? Math.min(...tops) : undefined;
  const midS = project(cam, roomAt(W / 2, FLOOR + 222, 30)), ks = (midS.k * 30) / F;
  const pic: Pic = { pl: seen, v: { s: 1, tx: 0, ty: 0 }, toScreen: (p) => p, faceOf, faces, still: still.filter((f) => plain(f.who) && inPic(f)), crown, camActors: cast };
  return { pl: crop ? seen : pl, p2, links, cam, solved, view: cut.view, cut, toScreen, kAt, headingOf, depthOf, near: cut.view.near, /** the plain crop that comes nearest, for what only knows one */ v: crop ? { s: crop.s, tx: crop.tx, ty: crop.ty } : { s: ks, tx: midS.x - (W / 2) * ks, ty: midS.y - (FLOOR + 222) * ks }, faceOf, faces, crown, pic, camActors: crop ? cast : pl.actors };
}
const sized = (s: NonNullable<ActorNow["at"]>, k: number): NonNullable<ActorNow["at"]> => { const p = (q: Pt) => ({ x: q.x * k, y: q.y * k }); return { ...s, head: p(s.head), mouth: p(s.mouth), hand: p(s.hand), handF: p(s.handF), chest: p(s.chest), belly: p(s.belly), chin: p(s.chin), back: p(s.back), hip: p(s.hip), foot: p(s.foot), top: p(s.top), r: s.r * k, half: s.half * k, box: { l: s.box.l * k, r: s.box.r * k, t: s.box.t * k, b: s.box.b * k } }; };
/** the planned key at a time, for whoever asks (checks) */
export const lensAt = (cam: readonly CamKey[], t: number): CamKey | undefined => cam.findLast((k) => k.t <= t + 1e-6);
