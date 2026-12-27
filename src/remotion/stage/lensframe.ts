import type { Scene, SceneTimeline } from "../schema";
import type { Cam, CamView, P3, Seen, Solved } from "./cam";
import { intoLens, movedCam, project, relYaw, SAFE, shareOf, solveCam, wideFront, mixCam, type Box3 } from "./camera3";
import { BASE, FLOOR, H, W, frameOf, type Placed } from "./catalog";
import { DIM } from "./dims";
import type { linksForPlay } from "./grapple";
import { perform } from "./perform";
import type { Phase2 } from "./phase2";
import { headOf, type ActorNow, type Play } from "./play";
import { fromMetres, METRE, onPage, roomAt, toStage } from "./room";
import type { FaceBox } from "./screenfit";
import { actingFor } from "./styles/figure/acting";
import { bodyOf, solve, unitPx, viewOf, type SeenActor } from "./styles/figure/late";
import { recipeFor, spotsOf } from "./styles/figure/where";
import { carrierAnchor, fleetOf } from "./travel";
import { projectionOf } from "./styles/registry";
import type { CamKey, Shot } from "./types";
import type { Ext } from "./frame2d";
import type { Placing } from "../recipe/act";
import { gamesOf } from "../sports/late";
import { worldOf, type Worldly } from "./carry";
import { worldAt } from "../world";
import { floodAt, isFlood } from "../world/force";
import { heightAt } from "../world/surface";
import type { WorldSurface } from "../world/types";
import { cornersOf, type Machined } from "../world/kits/stage";
import { boardBox } from "../visual/box";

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
type Cut = { view: CamView; cam: Cam; f0: number; f1: number; moves: Map<string, Move>; toward: Map<string, number>; out: Set<string>; start: P3 | null; /** the lens goes with the first of them, wherever the world takes them */ along?: true; /** how far under the floor of the set this one is, room units */ sinks?: number; /** under the water: not higher than this */ roof?: number; /** there is water to go down into */ wet?: true; /** ground that is not level: the lens stays above it */ land?: WorldSurface; /** whose shoulder is before the lens, when they are there */ near?: string };
const RAD = Math.PI / 180, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u, soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const F = 3000, row = (y: number) => toStage(roomAt(W / 2, Math.max(FLOOR + 4, y))).d;
/** where people on a flat page are seen from: they turn a little, the page does not */
const pageEye = (yaw: number): Cam => ({ kind: "lens", eye: [0, 0, 0], yaw: clamp(yaw * 0.6, -36, 36), pitch: 0, roll: 0, f: F, cx: 0, cy: 0 });
/** nobody a set-up is about comes nearer to the side of the picture than this, px */
const EDGE = 44;
/** air before a moving vehicle, a share of its length */
const AHEAD = 0.22;
/** a machine longer than nine metres is known by its first five */
const ROOMY = [4.8, 3] as const, SCENE = 0.2;
const LONG = 14, FRONT = 5;
/** the back wall of a room, where the 2D stage draws its foot */
export const WALL_D = row(FLOOR + 4);

/** how far off a piece of the set stands */
export const pieceDepth = (p: Placed): number => (p.def.row === "wall" ? WALL_D - 0.2 : p.def.row === "floor" ? 28 : row(footOf(p)) - 0.02);
/** the stage row a piece stands on: a door or a house at the wall, a chair on the furniture row, a designed piece where its parts put it */
export const footOf = (p: Placed): number => (p.build ? FLOOR + Math.max(4, frameOf(p.build).base) : FLOOR + (FOOT[p.kind] ?? BASE));
/** how far under the wall's foot the drawing of a piece ends, where that is not the furniture row (a lamp post would hang in the air) */
const FOOT: Record<string, number> = { door: 8, hut: 8, building: 8, lamp: 48, plant: 58, tree: 66, stall: 158 };
const spotDepth = (pl: Play, spot: string, y: number): number => {
  const [id, at] = spot.split("."), p = at ? pl.layout.placed.find((q) => q.id === id) : undefined; if (!p) return y < FLOOR ? 30.6 : row(y);
  const d = pieceDepth(p); if (at === "in") return d + 0.4; if (at === "outside") return d + 0.5; if (at === "behind" || at === "hide" || at === "rear") return Math.max(d + 1.6, row(y));
  if (/^(?:sit|lie|seat|driver|branch|top|roof)/.test(at) && p.def.row !== "floor") return d - 0.05;
  return row(y);
};
/** how far from the stage's eye somebody is: the floor row they stand on, or the piece they are on or behind */
export function standDepth(pl: Play, a: ActorNow): number {
  const c = carriedOf(a), on = (a as { stood?: number }).stood; if (c) return 30 - c.at[2] * METRE; if (on !== undefined) return on;
  // whoever is on a vehicle is where its wheels are, not on the row their seat's height would be
  const tr = pl.shot.travel; if (tr && !(tr.told && a.layer !== "ride")) { const id = (a.spot.startsWith("ride") || a.ride ? a.spot : a.from ?? a.spot).split(".")[0], v = fleetOf(tr).find((q) => (q.id ?? q.carrier) === id) ?? tr; return row(carrierAnchor(v).y) + (a.ride ? 0 : 0.1); }
  const y = a.y + (a.lift?.dy ?? 0), to = spotDepth(pl, a.spot, y); if (a.moveT >= 1 || !a.from) return to;
  const s = pl.layout.spots[a.from]?.y; return mix(spotDepth(pl, a.from, s ?? y), to, a.moveT);
}
/** whoever the world carries (carry.ts): the way they face and where they are is the world's */
const carriedOf = (a: ActorNow) => (a as ActorNow & Placing).carried;
/** a fall, a run down a slope, a wave: whoever the world takes further than a picture is wide is gone along with */
const taken = (pl: readonly Stood[], who: string): boolean => { const a = pl.map((s) => s.pl.actors.find((q) => q.who === who)).filter((q): q is ActorNow => !!q && !!carriedOf(q)); if (a.length < 2) return false; if (a.some((q) => carriedOf(q)!.s?.by === "none")) return true; const p = a.map((q) => carriedOf(q)!.at); return [0, 1].some((i) => Math.max(...p.map((q) => q[i])) - Math.min(...p.map((q) => q[i])) > 1.8); };
/** the height of the water line, where the shot has one with air above it */
const deepest = (w: NonNullable<ReturnType<typeof worldOf>>, dur: number): number | undefined => { const n = worldAt({ ...w, supports: undefined }, { sec: 0, dur }); return n.medium.kind === "water" ? undefined : n.border; };
const shown = (a: ActorNow) => !a.spot.startsWith("off") && a.variant !== "none" && a.variant !== "hidden" && (!!carriedOf(a) || /* (who made room for somebody who lies or crawls is no less there for it) */ !!a.madeRoom || (a.x > -120 && a.x < W + 120));
const placeOf = (a: ActorNow, d: number): P3 => roomAt(a.x, a.y, d);
/** how far a body is turned by itself for what it does, 0..90 */
function ownYaw(t: SceneTimeline, a: ActorNow, sec: number): number {
  const r = recipeFor(t, a.who); if (!r) return 45; try { const b = bodyOf(r); return viewOf(solve(b, actingFor({ recipe: r, a, sec }, b, unitPx(a, b)), sec)).yaw; } catch { return 45; }
}
function boxOf(a: ActorNow, d: number, heading: number): Box3 {
  if (carriedOf(a) && a.at) { const u = d / F, b = a.at.box, foot = roomAt(a.x, a.y + b.b, d), head = roomAt(a.x + a.at.head.x, a.y + a.at.head.y, d); return { who: a.who, at: foot, h: Math.max(0.6, (b.b - b.t) * u), half: Math.max(-b.l, b.r, a.at.r) * u, head, headR: a.at.r * u, heading, reach: [a.at.hand, a.at.handF].map((q) => roomAt(a.x + q.x, a.y + q.y, d)) }; }
  const u = d / F, at = placeOf(a, d), h = headOf(a), r = (a.at ? a.at.r : a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale) * u, head = roomAt(h.x, h.y, d), tall = Math.max(head[1] + r - at[1], a.thingPx ? a.thingPx * u : 0, 0.4);
  const reach = a.at ? [a.at.hand, a.at.handF].map((q) => roomAt(a.x + q.x, a.y + q.y, d)) : undefined;
  return { who: a.who, at, h: tall, half: (a.at ? Math.max(a.at.half, a.at.r, /* knees and elbows of whoever sits or kneels */ a.pose.hip < 130 && !a.ride ? (a.at.box.r - a.at.box.l) * 0.46 : 0, /* a tiger, a crocodile, somebody lying: longer than high */ a.at.box.r - a.at.box.l > (a.at.box.b - a.at.box.t) * 1.15 ? (a.at.box.r - a.at.box.l) * 0.5 : 0) : a.thingPx ? a.thingPx * 0.3 : 95 * a.scale) * u, head, headR: r, heading, ...(reach ? { reach } : {}) };
}
/** what stands on a piece of a solid set is as deep in the room as the piece (world3.tsx draws it there) */
const onPiece = (pl: Play, id: string): number | undefined => { const p = pl.layout.placed.find((q) => q.id === id || q.thing === id); return p ? pieceDepth(p) : undefined; };
/** where a loose thing of a solid world really is, as a place on the stage and a depth: on a piece of the set it stands on that piece's top, and what hangs from a pole over the shoulders swings at the pole's end, which turns with whoever carries it */
const HANGS = /^(?:shoulder|back)$/, POLES = /\b(?:stick|pole|yoke|rod|staff|bamboo|branch)\b/;
function solidSpot(t: SceneTimeline, pl: Play, l: Play["act"]["loose"][number]): { x: number; y: number; d: number } | null {
  if (!/^(?:clay|retro3d)$/.test(t.template)) return null; const y = l.y - l.lift;
  if (l.stands) { const d = onPiece(pl, l.stands.on); return d ? { x: l.x, y, d: d + (l.stands.back * d) / F } : null; }
  if (!l.on || !HANGS.test(l.on.part)) return null; const isPole = (q: typeof l) => POLES.test(`${q.id} ${t.things?.find((x) => x.id === q.id)?.what ?? ""}`), a = pl.actors.find((q) => q.who === l.on!.who); if (!a || isPole(l) || !pl.act.loose.some((q) => q.on?.who === a.who && HANGS.test(q.on.part) && isPole(q))) return null;
  const d = standDepth(pl, a), h = ((a.walking && a.moveT < 0.98 ? 78 : 45) * Math.PI) / 180, K = ((l.x - a.x) * 1.1 * d) / F, X = ((a.x - W / 2) * d) / F + K * Math.cos(h), d1 = Math.max(4, d + K * a.face * Math.sin(h)); return { x: W / 2 + (X * F) / d1, y: 400 + ((y - 400) * d) / d1, d: d1 };
}
/** what is made larger than life, so that it is seen (the `px` of its form in stage3d/solids3.ts) */
const BIG: [RegExp, number][] = [[/teddy|plush|stuffed|cuddly/i, 1.25], [/\bflowers\b|blossoms/i, 1.3], [/\b(?:pots?|pitcher|jug|vase|urn|jar|matka|kolshi|handi)\b/i, 1.45]];
/** a thing or a piece of the set as something to look at; `size` metres high */
function thingBox(t: SceneTimeline, pl: Play, id: string, turns = false): Box3 | null {
  const it = t.things?.find((q) => q.id === id), made = /^(?:clay|retro3d)$/.test(t.template) ? BIG.find(([re]) => re.test(it?.what ?? ""))?.[1] ?? 0 : 0, size = clamp(Math.max((it?.height ?? 0.3) * METRE, made), 0.5, 6), make = (p: P3): Box3 => ({ who: id, at: [p[0], p[1] - size / 2, p[2]], h: size, half: size * 0.5, head: p, headR: size * 0.3, heading: 0 });
  // a crowd is looked at from before its first row, as many of them as a wide picture holds
  const f = worldOf(pl.shot)?.formations?.find((q) => q.id === id); if (f) { const [x0, z0, x1, z1] = f.area, foot = fromMetres([(x0 + x1) / 2, 0, Math.max(z0, z1) - 0.4]), h = 1.7 * METRE; return { who: id, at: foot, h, half: Math.min(Math.abs(x1 - x0) / 2, 1.9) * METRE, head: [foot[0], foot[1] + h * 0.92, foot[2]], headR: 0.4, heading: 0 }; }
  const holder = pl.actors.find((a) => a.held === id); if (holder) { const d = standDepth(pl, holder), q = holder.at ? { x: holder.x + holder.at.hand.x, y: holder.y + holder.at.hand.y } : headOf(holder); /* a turned body holds it out towards the lens as much as to the side */ const p = roomAt(q.x, q.y, d), mid = placeOf(holder, d)[0], out = p[0] - mid; return make(turns ? [mid + out * 0.71, p[1], p[2] + Math.abs(out) * 0.71] : p); }
  const l = pl.act.loose.find((q) => q.id === id), own = l && !l.stands ? solidSpot(t, pl, l) : null; if (own) return make(roomAt(own.x, own.y, own.d)); if (l) { const p = roomAt(l.x, l.y - l.lift, /* (a solid world hangs it on its wall: world3.tsx) */ l.wall && /^(?:clay|retro3d)$/.test(t.template) ? WALL_D - 0.3 : l.back ? 30 : l.stands && /^(?:clay|retro3d)$/.test(t.template) ? onPiece(pl, l.stands.on) ?? row(l.y) : row(l.y)), d = l.stands && /^(?:clay|retro3d)$/.test(t.template) ? onPiece(pl, l.stands.on) : undefined; return make([p[0], p[1] + size / 2, p[2] - (d ? (l.stands!.back * d) / F : 0)]); }
  const p = pl.layout.placed.find((q) => q.id === id || q.thing === id), m = p && pl.layout.marks[p.id]; if (!p || !m) return null;
  const d = pieceDepth(p), foot = roomAt(p.x + p.w / 2, p.def.row === "wall" ? m.y + 160 : FLOOR + BASE, d), top = roomAt(m.x, m.y, d), h = Math.max(1, (top[1] - foot[1]) * 1.6), hw = Math.min(6, (p.w * d) / F / 2);
  return { who: id, at: foot, h, half: hw, head: [foot[0], foot[1] + h * 0.7, foot[2]], headR: 0.4, heading: 0 };
}

/** the corners of a machine where it is drawn: a page is moved along with whoever drives over it, and a long machine stands further back on it */
const corners3 = (pl: Play, n: Parameters<typeof cornersOf>[0], ahead: number): P3[] => { const off = (pl as Worldly).off; return cornersOf(n, ahead).map((p): P3 => (off ? [p[0] - off[0] * METRE, p[1] - off[1] * METRE, p[2]] : p)); };
/** everybody where the set-up puts them: the same size in the room, another place in it */
function placed2(pl: Play, moves: ReadonlyMap<string, Move>): { actors: ActorNow[]; depths: WeakMap<ActorNow, number> } {
  const depths = new WeakMap<ActorNow, number>(), actors = pl.actors.map((a) => {
    const d = standDepth(pl, a), q = moves.get(a.who); if (!q || (!q.dx && !q.dz)) { depths.set(a, d); return a; }
    const p = placeOf(a, d), to = toStage([p[0] + q.dx, p[1], p[2] + q.dz]), k = d / to.d, b: ActorNow = { ...a, x: to.x, y: to.y, scale: a.scale * k, ...(a.thingPx ? { thingPx: a.thingPx * k } : {}), ...(a.wayX !== undefined ? { wayX: a.wayX + to.x - a.x } : {}), ...(a.at ? { at: sized(a.at, k) } : {}) }; depths.set(b, to.d); return b;
  });
  return { actors, depths };
}
/** an explainer's board has the top of the picture: whoever is there, and what they are busy with, stands whole below it, the larger the less of it the board takes */
const besideBoard = (v: CamView, scene: Scene, shot: Shot): CamView => { const b = boardBox(scene.visual!, true), low = (b.y + b.h) / H, first = scene.speaker ?? v.frame[0] ?? Object.keys(shot.actors ?? {})[0]; return { ...v, frame: [...new Set([first, ...v.frame])].filter(Boolean).slice(0, 3), yaw: 0, pitch: 0, share: Math.round(clamp((0.86 - low) * 0.75, 0.28, 0.44) * 100) / 100, at: [0.5, clamp(low + 0.13, 0.42, 0.62)], near: undefined, stage: undefined, roll: undefined, move: undefined }; };
const cuts = new WeakMap<SceneTimeline, Map<string, Cut>>();
/** the set-up a key stands for, solved for everything that happens until the next one: one distance per cut, or the picture would jump when an arm goes up */
/** a planner that only compares pictures looks at fewer frames of a cut than the film is solved on; its timelines are its own, so no guess is ever drawn */
let rough = false;
export function roughly<T>(fn: () => T): T { const was = rough; rough = true; try { return fn(); } finally { rough = was; } }
function cutOf(t: SceneTimeline, scene: Scene, index: number, i: number, dur: number, from: number, standAt: (f: number) => Stood, ride: (s: Stood) => Ext | null): Cut {
  let m = cuts.get(t); if (!m) cuts.set(t, (m = new Map())); const id = `${index}|${dur}|${from}|${i}`, had = m.get(id); if (had) return had;
  const shot = t.staging!.shots[index] as Shot, key = shot.cam[i], asked = scene.visual ? besideBoard(key.lens!, scene, shot) : key.lens!, play3 = worldOf(shot), mended = (asked as { setup?: string }).setup === "subject" && asked.frame.length === 1 && asked.share >= 0.4, /* (at a game nobody is looked at so near that the game is gone) */ view0: CamView = play3?.arena ? { ...asked, share: Math.min(0.95, asked.share), /* (nor does it run along with one of them: the field is what holds the picture together) */ ...(!mended && /^(?:track|lead|mount)$/.test(asked.move?.kind ?? "") ? { move: undefined } : {}) } : asked, f0 = Math.max(0, Math.ceil(key.t * dur - 1e-6)), f1 = Math.max(f0 + 1, Math.round((shot.cam[i + 1]?.t ?? 1) * dur)), n = Math.min(rough ? 6 : 18, Math.max(2, Math.ceil((f1 - f0) / (rough ? 12 : 5))));
  const frames = [...new Set(Array.from({ length: n }, (_, k) => Math.min(dur - 1, Math.round(f0 + ((f1 - 1 - f0) * k) / (n - 1)))))], stood = frames.map(standAt), mid = stood[Math.floor(stood.length / 2)], fps = t.fps || 30, proj = (mid.pl as Machined).road ? ("lens" as const) : projectionOf(t.template);
  // (whoever drives off for good drives out of the last picture: the camera stays where it is and lets them go)
  const quits = !!t.story && i === shot.cam.length - 1 && !view0.move && view0.frame.some((w) => { const on = shot.world?.supports?.filter((q) => q.who === w && q.by === "seat").at(-1)?.on?.split(".")[0], far = on && shot.world!.supports!.filter((q) => q.who === on).at(-1)?.path?.at(-1); return !!far && Math.abs(far.at[0]) > 8; });
  // whoever sits in a machine that drives on is gone along with: a lens that stands still has them out of the picture before the sentence is over
  const riderAt = (s: Stood): P3 | null => { const a = (s.pl as Machined).aboard?.some((q) => q.who === view0.frame[0]) ? s.pl.actors.find((q) => q.who === view0.frame[0]) : undefined; return a ? placeOf(a, standDepth(s.pl, a)) : null; }, r0 = riderAt(stood[0]), r1 = riderAt(stood[stood.length - 1]), view: CamView = !quits && r0 && r1 && !view0.move && view0.share >= 0.3 && Math.abs(r1[0] - r0[0]) > 1.5 * METRE ? { ...view0, move: { kind: "track", amount: 0 } } : /* (nobody is there yet: then it is the place that is shown, from where a person stands, not its bare ground or its sky) */ !view0.frame.length && !stood.some((s) => s.pl.actors.length || (s.pl as Machined).machines?.length) ? { ...view0, pitch: clamp(view0.pitch, -3, 6) } : view0;
  const told = !!mid.p2.travel, flatRide = told && !/^(?:clay|retro3d)$/.test(t.template), projection = flatRide ? ("flat" as const) : proj, turns = projection === "lens", /* (who has neither the ball nor the goal may step aside for a near picture of the one who has) */ /* (the play is over: they stand about and talk, and are looked at like anybody else) */ done = !!play3?.arena && !!play3.play?.length && play3.play.every((e, k, l) => e.phase === "after" || e.t > (shot.cam[i + 1]?.t ?? 1) || (l[k + 1]?.t ?? 1) <= key.t + 1e-6), idle = (w: string) => !play3?.arena || done || view.share >= 0.4 && view.frame.length === 1 && !play3.arena.posts.some((p) => /^(?:striker|keeper|goalkeeper|server|bowler)/.test(p.role) && p.role.endsWith(`:${w}`)) && !play3.play?.some((e) => e.who === w && e.phase !== "move"), drop = new Set((view.stage?.drop ?? []).filter(idle).filter((w) => !(mid.pl as Machined).aboard?.some((a) => a.who === w)));
  // where everybody is over the cut; a camera that goes along with somebody counts them from where they began
  const along = quits ? "" : view.move && /^(?:track|lead|mount)$/.test(view.move.kind) ? view.frame[0] : [view.frame[0] ?? mid.pl.actors.find(shown)?.who ?? ""].find((w) => taken(stood, w)), boxes = new Map<string, Box3[]>(), first = stood[0].pl.actors.find((a) => a.who === along), start = first ? placeOf(first, standDepth(stood[0].pl, first)) : null;
  const drops = !!along && taken(stood, along);
  for (const s of quits ? stood.slice(0, 1) : stood) {
    const lead = along ? s.pl.actors.find((a) => a.who === along) : undefined, l = lead && start ? placeOf(lead, standDepth(s.pl, lead)) : null, back: P3 = l && start ? [l[0] - start[0], drops ? l[1] - start[1] : 0, l[2] - start[2]] : [0, 0, 0];
    const shift = (b: Box3): Box3 => (l ? { ...b, at: [b.at[0] - back[0], b.at[1] - back[1], b.at[2] - back[2]], head: [b.head[0] - back[0], b.head[1] - back[1], b.head[2] - back[2]], reach: b.reach?.map((q) => [q[0] - back[0], q[1] - back[1], q[2] - back[2]] as P3) } : b);
    for (const a of s.pl.actors) if (shown(a) && !drop.has(a.who)) (boxes.get(a.who) ?? boxes.set(a.who, []).get(a.who)!).push(shift(boxOf(a, standDepth(s.pl, a), 0)));
    for (const w of view.frame) if (!s.pl.actors.some((a) => a.who === w)) { const b = thingBox(t, s.pl, w, turns); if (b) (boxes.get(w) ?? boxes.set(w, []).get(w)!).push(shift(b)); }
  }
  const all = new Map([...boxes].map(([w, l]) => [w, unionOf(l)]));
  // (the machine it goes along with is counted from where it began, like everybody else)
  const goer = first && start ? mid.pl.actors.find((a) => a.who === along) : undefined, goerAt = goer ? placeOf(goer, standDepth(mid.pl, goer)) : null, gone: P3 = goerAt && start ? [goerAt[0] - start[0], drops ? goerAt[1] - start[1] : 0, goerAt[2] - start[2]] : [0, 0, 0], begun = (p: P3): P3 => [p[0] - gone[0], p[1] - gone[1], p[2] - gone[2]];
  // a machine that is asked for (a truck, a boat) is as large as it is, not nothing: whole, with a little air before it
  /* (what waits under the stage until it is needed is no part of any picture) */ const on3 = ((mid.pl as Machined).machines ?? []).filter((q) => Math.max(...cornersOf(q, 0).map((p) => p[1])) > -8 * METRE), named = view.frame.flatMap((w) => on3.filter((q) => q.m.id === w && !all.has(w)));
  // (somebody beside a long machine that was already seen whole: the part of it they are at, or they are a dot in every picture)
  const known3 = (id: string) => i > 0 || !!worldOf(t.staging!.shots[index - 1] as Shot)?.assemblies?.some((m) => m.id === id), by3 = all.get(view.frame.find((w) => all.has(w) && mid.pl.actors.some((a) => a.who === w && !a.thingPx)) ?? "");
  for (const q of named) { const l0 = corners3(mid.pl, q, q.v > 0.2 ? AHEAD : 0.05), /* (all of a train would be a thread on an upright picture) */ part = q.m.size[0] > LONG && /* (a page has put it so far back that it fits) */ /^(?:lens|cards)$/.test(proj) ? FRONT / q.m.size[0] : 1, l = l0.map((c, k): P3 => (k < 4 && part < 1 ? [0, 1, 2].map((j) => l0[k + 4][j] + (c[j] - l0[k + 4][j]) * part) as P3 : c)).map(begun).map((p): P3 => { if (!by3 || view.share < 0.45 || q.m.size[0] <= ROOMY[0] || !known3(q.m.id)) return p; const half = (0.5 * by3.h) / Math.min(0.5, view.share); return [clamp(p[0], by3.at[0] - half, by3.at[0] + half), clamp(p[1], by3.at[1] - by3.h, by3.at[1] + by3.h * 1.4), clamp(p[2], by3.at[2] - half, by3.at[2] + half)]; }), lo = (k: 0 | 1 | 2) => Math.min(...l.map((p) => p[k])), hi = (k: 0 | 1 | 2) => Math.max(...l.map((p) => p[k])), x = (lo(0) + hi(0)) / 2, z = (lo(2) + hi(2)) / 2, h = Math.max(0.5, hi(1) - lo(1)); all.set(q.m.id, { who: q.m.id, at: [x, lo(1), z], h, half: (hi(0) - lo(0)) / 2, head: [x, lo(1) + h * 0.7, z], headR: Math.min(1.2, h * 0.15), heading: 0, wide: l }); }
  const moves = restage(mid, view, all, turns, shot); for (const [w, q] of moves) { const b = all.get(w); if (b) all.set(w, moved(b, q)); }
  // a contest is in the picture as a whole: who acts, the ball and what it is meant for
  const ends3 = shot.cam[i + 1]?.t ?? 1, busy = !!play3?.play?.some((e, k, l) => (e.phase === "contact" || e.phase === "serve" ? e.t + 0.15 > key.t && e.t - 0.15 < ends3 : e.phase === "travel" && e.t < ends3 && (l[k + 1]?.t ?? 1) > key.t)), /* (nor is a stroke shown on the face of whoever makes it) */ /* (a face twenty metres off is not a close-up: whoever stands nearest would be before it) */ far3 = !!play3?.arena && view.frame.length > 0 && !play3.arena.posts.some((p) => p.role === `striker:${view.frame[0]}`), /* (who only watches is looked at like anybody else) */ plays = (w: string) => !!play3?.arena?.posts.some((p) => p.role.endsWith(`:${w}`)), about = !view.frame.length || view.frame.some((w) => plays(w) || !mid.pl.actors.some((a) => a.who === w)), /* (a face the mending asked for: it was looked at before it was kept, and no stroke is lost by it) */ face3 = mended && all.has(view.frame[0]), games = play3?.arena && about && !done && !face3 && (view.share < 0.5 || busy || far3) ? gamesOf(play3) : null, /* (somebody asked for alone and near is who it is about, whoever strikes) */ lone = view.frame.length === 1 && view.share >= 0.4 && all.has(view.frame[0]) ? view.frame[0] : undefined, /* (the field is seen from the side of whoever strikes: behind the bowler or the keeper stand the crowd and the hills) */ star = games ? lone ?? [...all.keys()].find((w) => play3!.arena!.posts.some((p) => p.role === `striker:${w}`)) ?? view.frame.find((w) => all.has(w)) ?? [...all.keys()][0] : undefined, starBox = star !== undefined ? all.get(star) : undefined;
  if (games && starBox) all.set(star!, { ...starBox, wide: [...(starBox.wide ?? []), ...frames.flatMap((f) => games.gameFrame(play3!, { sec: f / fps, dur: dur / fps }, star)).map((p): P3 => { const q: P3 = [p[0] * METRE, p[1] * METRE, p[2] * METRE - 30]; return /^(?:lens|cards)$/.test(proj) ? q : onPage(q); })] });
  // (seen along the field one of them is near and large, and the others are where the game has them: asked for both, the lens would go back until both are ants)
  const seen3 = games && star ? games.gameView(play3!, { sec: frames[frames.length >> 1] / fps, dur: dur / fps }, view, star) : null, need = seen3 ? [star!] : view.frame.filter((w) => all.has(w)), near = view.near?.kind === "shoulder" ? view.near.who : undefined;
  // a set-up that names nobody who is there looks at whoever is
  const who = need.length ? need : [...all.keys()].slice(0, 5), ext = told ? ride(mid) : null;
  let list = [...all.values()]; if (ext && flatRide && view.share < 0.5) { const u = 30 / F, foot = roomAt((ext.l + ext.r) / 2, ext.b, 30), h = (ext.b - ext.t) * u; list.push({ who: "@ride", at: foot, h, half: ((ext.r - ext.l) / 2) * u, head: [foot[0], foot[1] + h * 0.8, foot[2]], headR: h * 0.1, heading: 0 }); who.push("@ride"); }
  // a vehicle is whole in the picture with whoever is on it, and has air before it to drive into
  if (ext && !flatRide && view.share <= 0.66 && list.length) {
    const tr = mid.pl.shot.travel!, d = row(carrierAnchor(tr).y), long = ext.r - ext.l, l = ext.l - long * (tr.dir < 0 ? AHEAD : 0.03), r = ext.r + long * (tr.dir < 0 ? 0.03 : AHEAD), wide = [l, r].flatMap((x) => [ext.t, ext.b].map((y) => roomAt(x, y, d)));
    list = list.map((b) => (b.who === who[0] ? { ...b, wide } : b)); all.set(who[0], list.find((b) => b.who === who[0])!);
  }
  // a machine is whole in the picture with whoever is on it, and has air before it
  /* what leaves the ground is seen from below, against the sky */ const up = ((stood[stood.length - 1].pl as Machined).machines ?? []).some((q) => q.up > 2); let holds = named.length > 0; const /* what is much longer than high is seen from its front corner */ long3 = projection === "lens" && named.some((q) => { const b = all.get(q.m.id); return !!b && b.half > 2.6 * METRE; }); const mine = on3, ab = (mid.pl as Machined).aboard?.find((r) => who.includes(r.who)), on = ab?.machine;
  /* first the whole of it with air round it; the part somebody is at only once it was seen */ const nearer = (id: string) => /* (a deck one stands on is a floor, not something one drives) */ mine.some((q) => q.m.id === id && (q.m.size[0] > LONG || id === on && q.m.seats.some((x) => x.id === ab!.seat && x.support === "feet"))) || view.share >= 0.3 && (i > 0 || !!worldOf(t.staging!.shots[index - 1] as Shot)?.assemblies?.some((m) => m.id === id)); let far4 = false;
  if (mine.length && view.share <= 0.66 && list.length) { const n = mine.find((q) => q.m.id === on), me = all.get(who[0]), /* (one far down the road is no part of this picture) */ by = (q: (typeof mine)[number]) => !me || view.share < SCENE || Math.min(...corners3(mid.pl, q, 0).map((p) => Math.abs(begun(p)[0] - me.at[0]))) < 4.5 * METRE, over = (view.share < 0.4 ? mine.filter((q) => q === n || by(q)) : n ? [n] : []).filter((q) => !named.includes(q)); if (over.length) { far4 = projection === "lens" && over.some((q) => q === n && q.m.size[0] > 5.2 && !nearer(q.m.id)); const wide = over.flatMap((q) => { const l = corners3(mid.pl, q, q.v > 0.2 ? AHEAD : 0.05).map(begun); /* (a ship, a train, a bus is many times whoever is on it: held whole they are a dot, so it is the part of it they are at) */ if (!me || !nearer(q.m.id) || view.share < 0.6 && q.m.size[0] <= ROOMY[0] && q.m.size[1] <= ROOMY[1]) return l; const half = Math.min(1.9 * METRE, (0.28 * me.h) / view.share), lo: P3 = [me.at[0] - half, me.at[1] - half * 0.3, me.at[2] - half * 0.6], hi: P3 = [me.at[0] + half, me.at[1] + me.h + 0.15 * half, me.at[2] + half * 0.6]; return l.map((p) => p.map((v, i) => clamp(v, lo[i], hi[i])) as P3); }); list = list.map((b) => (b.who === who[0] ? { ...b, wide } : b)); all.set(who[0], list.find((b) => b.who === who[0])!); holds = true; } }
  const bubble = !!scene.voiceover?.trim() && stood.some((s) => s.pl.speaker);
  // a lens stays over the water of the shot, whatever height it was planned at
  const block = worldOf(shot), mean = list[0]?.at ?? [0, 0, -30]; let low = 0;
  if (block) for (const u of [0.2, 0.5, 0.8, 1]) { const now = worldAt(block, { sec: (u * dur) / fps, dur: dur / fps }); if (now.medium.kind === "water") continue; const spots: P3[] = [[mean[0] / METRE, 0, 0], [mean[0] / METRE, 0, 5]]; for (const f of now.forces) if (isFlood(f.f)) for (const p of spots) low = Math.max(low, floodAt(f.f, p, now.sec) * METRE + 0.7); if (now.border !== undefined) low = Math.max(low, now.border * METRE + 0.7); }
  let wade = 1; { const m = block && worldAt(block, { sec: (f0 + f1) / 2 / fps, dur: dur / fps }), line = m && m.medium.kind !== "water" && m.border !== undefined ? m.border * METRE - 0.5 : -99; if (line > 0.4) list = list.map((b) => (b.at[1] < line && b.head[1] - b.headR > line + 0.4 && b.h - (line - b.at[1]) > 1.2 && (wade = 1.4) ? { ...b, at: [b.at[0], line, b.at[2]], h: b.h - (line - b.at[1]), ...(b.reach ? { reach: b.reach.filter((p) => p[1] > line) } : {}) } : b)); }
  // whoever is under the water or down a slope is lower than the floor of a set: the camera is solved as if that depth were the floor, and goes down with them
  const lead3 = all.get(who[0]), wet = block && deepest(block, dur / fps), under = wet !== undefined && !!lead3 && carriedOf(mid.pl.actors.find((a) => a.who === who[0]) ?? ({} as ActorNow)) && lead3.at[1] + lead3.h * 0.5 < (wet - 0.3) * METRE, sinks = /* (a drawn page is not lowered after them: it is slid to where they are) */ /^(?:lens|cards)$/.test(projection) && lead3 && lead3.at[1] < -0.5 && (under || wet === undefined) ? -lead3.at[1] + (under ? 1.2 : 0) : 0; if (under) low = 0;
  // (from high up one would look at the top of the sea)
  // (whoever climbs is seen from the open side, never past the edge of the rock; a great wave is as good as a wall: from behind it, or from above over its back, nobody on it is seen)
  const wave = block?.surfaces?.find((s) => s.kind === "breaker"), wall = !!wave, climbs = mid.pl.actors.map((a) => (who.includes(a.who) && !/* (on hands and knees on the floor nobody climbs) */ block?.supports?.some((x) => x.who === a.who && x.move === "crawl") ? carriedOf(a) : undefined)).find((c) => c?.free && (c.s as { by?: string } | undefined)?.by === "hands+feet"), open = climbs ? (Math.sin(climbs.free!.yaw * RAD) > 0 ? -1 : 1) : wave?.dir === -1 ? -1 : 1, aside = Math.abs(view.yaw) > 60 ? 24 : Math.max(10, Math.abs(view.yaw)), level = under && view.pitch > 8 ? { pitch: 8 } : climbs ? (view.yaw * open < 10 ? { yaw: open * clamp(Math.abs(view.yaw), 10, 40) } : {}) : wall ? { ...(view.pitch > 6 ? { pitch: 6 } : {}), ...(view.yaw * open < 10 || Math.abs(view.yaw) > 60 ? { yaw: open * aside } : {}) } : {};
  const solved3: typeof solveCam = (v, l, o) => { if (!sinks) return solveCam(v, l, o); const up = (p: P3): P3 => [p[0], p[1] + sinks, p[2]], q = solveCam(v, l.map((b) => ({ ...b, at: up(b.at), head: up(b.head), reach: b.reach?.map(up), ...(b.wide ? { wide: b.wide.map(up) } : {}) })), o); return q.kind === "lens" ? { ...q, eye: [q.eye[0], under ? Math.min(q.eye[1] - sinks, (wet! - 0.4) * METRE) : q.eye[1] - sinks, q.eye[2]] } : q; };
  /* (from the floor a long thing never fits: its wheels are under the picture) */ let used: CamView = { ...view, ...(wade > 1 && view.share < 0.6 ? { share: Math.min(0.6, view.share * wade) } : {}), frame: who, ...level, ...(seen3 ?? {}), ...(holds && view.pitch < -5 ? { pitch: -5 } : {}), /* (a long lens would go back behind the end of the ground for it) */ ...((named.length || far4) && projection === "lens" && view.fov < 46 ? { fov: 46 } : {}), ...(long3 || far4 ? { yaw: (view.yaw < 0 ? -1 : 1) * Math.max(52, Math.min(64, Math.abs(view.yaw))) } : {}), ...(up ? { pitch: -5 } : {}), ...(low > 0.9 && view.pitch < 0 ? { pitch: 0 } : {}) }, cam = solved3(used, list, { bubble, projection, t: key.t, low });
  // a hand held out, an elbow, a stout side, the knees of whoever sits: measured on the bodies as they act and as they will be drawn, over the whole cut; whoever sticks out gets that point into the picture
  const facing = towards(t, mid, moves, used, fps), page = /^(?:drum|page)$/.test(projection), solid = (projection === "lens" && turns) || page, slides = !!used.move && /^(?:track|lead)$/.test(used.move.kind);
  // a close picture of a thing in a hand looks at the hand as it is really drawn: in a body that acts and is turned to this lens it is somewhere else than on the flat stage
  const small = used.frame.length === 1 && projection === "lens" && turns && !told && !all.get(used.frame[0])?.heading && stood[0].pl.actors.every((a) => a.who !== used.frame[0]) ? used.frame[0] : undefined;
  if (small) for (let go = 0; go < 2 && cam.kind === "lens"; go++) {
    const c = cam, spots: P3[] = stood.flatMap((s, n): P3[] => {
      const on = placed2(s.pl, moves), a = on.actors.find((q) => q.held === small), r = a && recipeFor(t, a.who); if (!a || !r) return []; const d = on.depths.get(a)!, p = placeOf(a, d), q = project(c, p), k = (q.k * d) / F; if (q.z < 1.2) return [];
      try { const sec = (from + frames[n]) / fps, now = perform(a, { ...s.pl, actors: on.actors }, { timeline: t, scene, index, dur, bound: s.links.bodies[a.who]?.w ?? 0 }), v = relYaw(a.face * (facing.get(`${a.who}|${a.face}`) ?? 45) + (moves.get(a.who)?.turn ?? 0), c);
        const h = spotsOf({ ...a, pose: now.pose, life: now.life, x: q.x, y: q.y, scale: a.scale * k, face: v.mirror ? -1 : 1, seen: { yaw: v.yaw, pitch: c.pitch, from: a, k, lens: intoLens(c, p), unit: d / F } } as SeenActor, r, sec).hand, e = h.x / q.k; return [[p[0] + Math.cos(c.yaw * RAD) * e, p[1] - h.y / q.k / Math.cos(c.pitch * RAD), p[2] - Math.sin(c.yaw * RAD) * e]]; } catch { return []; }
    });
    const b = all.get(small); if (!b || !spots.length) break; const mean = (i: 0 | 1 | 2) => (Math.min(...spots.map((p) => p[i])) + Math.max(...spots.map((p) => p[i]))) / 2, to: P3 = [mean(0), mean(1), mean(2)], seen: Box3 = { ...b, at: [to[0], to[1] - b.h / 2, to[2]], head: to };
    all.set(small, seen); list = list.map((q) => (q.who === small ? seen : q)); cam = solved3(used, list, { bubble, projection, t: key.t, low });
  }
  const actsAt = (s: Stood, f: number) => {
    const lead = s.pl.actors.find((a) => a.who === view.frame[0]), l = lead ? placeOf(lead, standDepth(s.pl, lead)) : null, l0 = stood[0].pl.actors.find((a) => a.who === view.frame[0]), b0 = l0 ? placeOf(l0, standDepth(stood[0].pl, l0)) : null, gone: P3 = slides && !drops && l && b0 ? [l[0] - b0[0], 0, l[2] - b0[2]] : [0, 0, 0];
    // (a lens that goes along with somebody in all directions: everybody as far from them as they are)
    const far = drops ? s.pl.actors.find((a) => a.who === along) : undefined, fp = far && start ? placeOf(far, standDepth(s.pl, far)) : null, went: P3 = fp && start ? [fp[0] - start[0], fp[1] - start[1], fp[2] - start[2]] : [0, 0, 0];
    const on = placed2(s.pl, moves), staged: Play = { ...s.pl, actors: on.actors.filter((a) => !drop.has(a.who)) };
    return staged.actors.flatMap((a) => {
      if (!a.at || a.ride || a.thingPx || !who.includes(a.who) || !shown(a)) return []; const r = recipeFor(t, a.who); if (!r) return [];
      const d = on.depths.get(a)!, p0 = placeOf(a, d), p: P3 = [p0[0] - went[0], p0[1] - went[1], p0[2] - went[2]];
      return [{ a, r, d, p, gone, turn: moves.get(a.who)?.turn ?? 0, u: (f - f0) / Math.max(1, f1 - 1 - f0), f, sec: (from + f) / fps, now: perform(a, staged, { timeline: t, scene, index, dur, bound: s.links.bodies[a.who]?.w ?? 0 }) }];
    });
  };
  const acts = used.share > 0.66 ? [] : stood.flatMap((s, n) => actsAt(s, frames[n]));
  const behind = !told && proj !== "lens" && Math.abs(((view.yaw % 360) + 540) % 360 - 180) > 100;
  const sticksOut = (c: Cam, seen?: { l: number; r: number }[], through?: (u: number) => Cam): Map<string, P3[]> => {
    const out = new Map<string, P3[]>(), right: P3 = c.kind === "lens" ? [Math.cos((c.yaw * Math.PI) / 180), 0, -Math.sin((c.yaw * Math.PI) / 180)] : [1, 0, 0];
    for (const { a, r, d, p, gone, turn, u, sec, now } of acts) {
      const cm = through ? through(u) : slides ? movedCam(c, used.move, u, p, gone) : c, q = project(cm, p), k = (q.k * d) / F; if (q.z < 1.2) continue;
      const back = behind && !/\.(?:sit|lie|seat)/.test(a.spot) ? { yaw: 180 - clamp(Math.abs((facing.get(`${a.who}|${a.face}`) ?? 45) * a.face + turn) * 0.8, 18, 50), mirror: a.face < 0 } : null;
      const v = back ?? (solid ? relYaw(a.face * (facing.get(`${a.who}|${a.face}`) ?? 45) + turn, page ? pageEye(view.yaw) : cm) : null); let b = { l: a.at!.box.l * k, r: a.at!.box.r * k };
      try { b = spotsOf({ ...a, pose: now.pose, life: now.life, x: q.x, y: q.y, scale: a.scale * k, ...(v ? { face: v.mirror ? -1 : 1, seen: { yaw: v.yaw, pitch: cm.kind === "lens" ? cm.pitch : 0, from: a, k, ...(cm.kind === "lens" && !page ? { lens: intoLens(cm, p), unit: d / F } : {}) } } : {}) } as SeenActor, r, sec).box; } catch { /* as it stands */ }
      seen?.push({ l: q.x + b.l, r: q.x + b.r });
      const base: P3 = [p[0] - gone[0], p[1], p[2] - gone[2]], q0 = project(c, base);
      // (the solver keeps SAFE.side free; a hand may come as near as EDGE)
      for (const x of [q.x + b.l < EDGE - 2 ? q.x + b.l + SAFE.side - EDGE : null, q.x + b.r > W - EDGE + 2 ? q.x + b.r - SAFE.side + EDGE : null]) if (x !== null && q0.z > 1.2) { const e = clamp((x - q0.x) / q0.k, -4, 4); (out.get(a.who) ?? out.set(a.who, []).get(a.who)!).push([base[0] + right[0] * e, base[1] + 2.4, base[2] + right[2] * e]); }
    }
    return out;
  };
  // (a hand flung out is there for four frames: round the moment that comes nearest to an edge it is looked at closer)
  if (acts.length && !rough) { const seen: { l: number; r: number }[] = []; sticksOut(cam, seen); if (seen.length === acts.length) { const l = seen.reduce((b, q, i) => (q.l < seen[b].l ? i : b), 0), r = seen.reduce((b, q, i) => (q.r > seen[b].r ? i : b), 0), more = new Set<number>(); for (const [i, close] of [[l, seen[l].l < SAFE.side + 30], [r, seen[r].r > W - SAFE.side - 30]] as const) if (close) for (const d of [-3, -1, 1, 3]) { const f = acts[i].f + d; if (f >= f0 && f < f1 && !frames.includes(f)) more.add(f); } for (const f of more) acts.push(...actsAt(standAt(f), f)); } }
  for (let i = 0; i < 4 && acts.length; i++) { const out = sticksOut(cam); if (!out.size) break; list = list.map((b) => { const o = out.get(b.who); if (!o) return b; const n = { ...b, wide: [...(b.wide ?? []), ...o] }; all.set(b.who, n); return n; }); cam = solved3(used, list, { bubble, projection, t: key.t, low }); }
  // a drawn stage that is already seen whole cannot be seen from further off: whoever still sticks out stands that much nearer the middle for this cut (never somebody on a seat, or with a hand on somebody or something)
  if (cam.kind === "crop" && (cam.s < 1.02 || (slides && cam.s < 1.25)) && acts.length) for (const w of who) {
    const mine = acts.filter((q) => q.a.who === w), c = cam; if (!mine.length || mine.some((q) => q.a.spot.includes(".") && !q.a.spot.startsWith("@")) || stood.some((s) => Object.entries(s.pl.touch ?? {}).some(([by, q]) => by === w || q.target?.split(".")[0] === w))) continue;
    const seen: { l: number; r: number }[] = []; sticksOut(c, seen); const own = acts.flatMap((q, n) => (q.a.who === w && seen[n] ? [seen[n]] : [])), l = Math.min(...own.map((q) => q.l)), r = Math.max(...own.map((q) => q.r)), px = l < 24 && r < W - 24 ? Math.min(24 - l, W - 24 - r) : r > W - 24 && l > 24 ? -Math.min(r - W + 24, l - 24) : 0; if (Math.abs(px) < 3) continue;
    const had = moves.get(w), m: Move = { dx: (had?.dx ?? 0) + (clamp(px, -70, 70) / c.s) * (mine[0].d / F), dz: had?.dz ?? 0, turn: had?.turn ?? 0 }, b = all.get(w); moves.set(w, m); if (b) all.set(w, moved(b, { dx: m.dx - (had?.dx ?? 0), dz: 0, turn: 0 }));
  }
  const sub = all.get(who[0]), bad = (c: Cam) => c.kind === "lens" && ![...c.eye, c.f].every(Number.isFinite) || (!!sub && !(shareOf(c, sub) > 0.03));
  if (bad(cam)) { used = wideFront(view, who); cam = solved3(used, list, { bubble, projection, t: key.t, low }); }
  // a move ends in a picture as whole as the one it began with: nobody it is about is pushed out of it, it only goes less far
  const mv = used.move, lookAt = sub ?? list[0]; if (mv && lookAt && !/^(?:hold|mount|track|lead|pan|whip)$/.test(mv.kind)) {
    const aim: P3 = [lookAt.at[0], lookAt.at[1] + (lookAt.head[1] - lookAt.at[1]) * 0.85, lookAt.at[2]], these = who.flatMap((w) => all.get(w) ?? []);
    const whole = (c: Cam, b: Box3) => { const q = spanOf(c, b); return q.l > 24 && q.r < W - 24; }, headIn = (c: Cam, b: Box3) => { const h = project(c, b.head), r = b.headR * h.k; return h.x - r > 60 && h.x + r < W - 60 && h.y - r > 150 && h.y + r < 1500; }, was = these.map((b) => [whole(cam, b), headIn(cam, b)]);
    /* (somebody seen from another side is another width: they are measured through the moving lens) */ const bodies = (go: boolean, n: number) => { const l: { l: number; r: number }[] = []; sticksOut(cam, l, go ? (u) => movedCam(cam, { ...mv, amount: n }, u, aim) : undefined); return l; }, before = bodies(false, 0).map((q) => q.l > 30 && q.r < W - 30);
    const good = (n: number) => [0.5, 1].every((u) => { const c = movedCam(cam, { ...mv, amount: n, from: 0, to: 1 }, u, aim); return these.every((b, i) => (!was[i][0] || whole(c, b)) && (!was[i][1] || headIn(c, b))); }) && bodies(true, n).every((q, i, l) => l.length !== before.length || !before[i] || (q.l > 26 && q.r < W - 26));
    let n = mv.amount; for (let i = 0; i < 9 && !good(n); i++) n *= 0.72; used = { ...used, move: { ...mv, amount: good(n) ? n : 0 } };
  }
  // a drawn page has no other place to look from: it slides a little, or steps back a little, until every face is in the picture or out of it, never half
  if (cam.kind === "crop" && !told) { const slid = facesWhole(cam, [stood[0], mid, stood[stood.length - 1]].flatMap((s) => /* (where this set-up puts them) */ placed2(s.pl, moves).actors.filter((a) => shown(a) && a.at && !drop.has(a.who)).map((a) => {
    // (turned to this page's eye somebody may look the other way than on the stage: the head is on the other side of the feet then)
    const back = !mid.p2.travel && !play3?.arena && Math.abs(((used.yaw % 360) + 540) % 360 - 180) > 100 && !a.ride && !/\.(?:sit|lie|seat)/.test(a.spot), flip = page && !a.ride && !back && (relYaw(a.face * (facing.get(`${a.who}|${a.face}`) ?? 45) + (moves.get(a.who)?.turn ?? 0), pageEye(used.yaw)).mirror ? -1 : 1) !== a.face, h = a.at!.head, b = a.at!.box;
    return { x: a.x + (flip ? -h.x : h.x), y: a.y + h.y, r: a.at!.r, l: a.x + (flip ? -b.r : b.l), e: a.x + (flip ? -b.l : b.r), named: who.includes(a.who) };
  })));
    /* (held-out hands and elbows too: measured as they act) */ if (slid !== cam && sticksOut(slid).size <= sticksOut(cam).size) cam = slid; }
  const cut: Cut = { view: used, cam, f0, f1, moves, toward: facing, out: new Set(drop), start, ...(drops ? { along: true } : {}), ...(sinks ? { sinks } : {}), ...(under ? { roof: (wet! - 0.4) * METRE } : {}), ...(wet !== undefined ? { wet: true as const } : {}), ...(block?.surfaces?.some((q) => /^(?:slope|dunes)$/.test(q.kind)) ? { land: block.surfaces.find((q) => /^(?:slope|dunes)$/.test(q.kind)) } : {}) };
  // whoever is not in the set-up is whole in the picture or not in it at all, and never before a face that is
  if (projection === "lens" && cam.kind === "lens") for (const [w, b] of all) {
    // (whoever holds the thing it is about stays, though the edge cuts them: without them it would hang nowhere)
    if (!idle(w) /* (who plays is there: their bat and ball would go on without them) */ || who.includes(w) || w === near || /* (a place at a table does not empty itself between two pictures) */ stood.some((s) => s.pl.actors.some((a) => a.who === w && (!!a.ride || /* (nor does a boat, a scooter or a car roof) */ !!t.story && carriedOf(a)?.s?.by === "seat" || (a.spot.includes(".") && !a.spot.startsWith("@"))))) || stood.some((s) => s.pl.actors.some((a) => a.who === w && !!a.held && who.includes(a.held))) || !stood.some((s) => s.pl.actors.some((a) => a.who === w)) || stood.some((s) => s.pl.speaker?.who === w)) continue;
    const q = spanOf(cam, b), inside = (Math.min(W, q.r) - Math.max(0, q.l)) / Math.max(1, q.r - q.l), h = project(cam, b.head), cut3 = h.z < 1 || (inside > 0.02 && inside < 0.8) || (inside > 0.02 && (h.y - b.headR * h.k < 40)), hides = who.some((x) => { const n = all.get(x); if (!n) return false; const g = project(cam, n.head), r = n.headR * g.k; return q.z < g.z && q.l < g.x + r && q.r > g.x - r && q.t < g.y + r; });
    // half a head behind somebody's shoulder tells nothing either
    const lost = who.some((x) => { const n = all.get(x); if (!n) return false; const g = spanOf(cam, n); return g.z < h.z && h.x > g.l && h.x < g.r && h.y > g.t && h.y < g.b; });
    // (in a told story a picture of a thing takes nobody away whose place is in it: they stood there a moment ago. No other picture brings them back, the lens itself left them out)
    const c = project(cam, [b.at[0], b.at[1] + b.h * 0.5, b.at[2]]), there = !!t.story && !who.some((x) => stood.some((s) => s.pl.actors.some((a) => a.who === x && !a.thingPx))) && !drop.has(w) && h.z >= 1 && c.x > 0 && c.x < W && c.y > 0 && c.y < H;
    if ((cut3 || hides || lost) && !there) cut.out.add(w);
  }
  if (near && all.has(near) && !who.includes(near)) { cut.out.add(near); cut.near = near; }
  if (m.size > 60) m.delete(m.keys().next().value!); m.set(id, cut); return cut;
}
type Face = { x: number; y: number; r: number; l: number; e: number; named: boolean };
/** the crop nearest to this one that cuts the fewest faces; whoever the picture is about is not cut more than before */
function facesWhole(c0: Extract<Cam, { kind: "crop" }>, faces: readonly Face[]): Cam {
  type Crop = typeof c0; const EDGE = 40, over = (at: number, r: number, size: number) => { const o = Math.max(EDGE - (at - r), at + r - (size - EDGE)) / (2 * r); return o; };
  const cost = (c: Crop): number => { let n = 0; for (const f of faces) { const x = f.x * c.s + c.tx, y = f.y * c.s + c.ty, r = f.r * c.s, ox = over(x, r, W), oy = (EDGE - (y - r)) / (2 * r), o = Math.max(ox, oy); if (o > 0.1 && o < 1.1) n += f.named ? 3 : 1; else if (o >= 1.1 && f.named) n += 5; if (f.named) n += (Math.max(0, EDGE - (f.l * c.s + c.tx)) + Math.max(0, f.e * c.s + c.tx - (W - EDGE))) / 200; } return n; };
  /** nobody it is about is further out at the side than before, not even an elbow */
  const out = (f: Face, c: Crop) => Math.max(0, 16 - (f.l * c.s + c.tx), f.e * c.s + c.tx - (W - 16)), worse = (c: Crop) => faces.some((f) => f.named && out(f, c) > out(f, c0) + 2);
  const was = cost(c0); if (was < 0.9) return c0; let best = c0, least = was;
  for (const k of [1, 0.94, 0.88, 0.82]) { const s = Math.max(1, c0.s * k); if (k < 1 && s >= c0.s) break; const tx0 = W / 2 - ((W / 2 - c0.tx) / c0.s) * s, ty0 = H / 2 - ((H / 2 - c0.ty) / c0.s) * s;
    for (let dx = -280; dx <= 280; dx += 40) for (const dy of [0, 70, -70, 140]) { const tx = clamp(tx0 + dx, Math.min(c0.tx, W - W * s - 120), Math.max(c0.tx, 120)), ty = clamp(ty0 + dy, H - H * s, 0), c: Crop = { ...c0, s, tx, ty }, past = Math.max(0, tx, W - W * s - tx), n = cost(c) + (Math.abs(tx - tx0) + Math.abs(ty - ty0)) / 1400 + (1 - k) * 1.5 + past / 400; if (n < least - 0.3 && !worse(c)) { least = n; best = c; } } }
  return best;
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
function restage(s: Stood, v: CamView, all: Map<string, Box3>, turns: boolean, shot: { steps?: { who: string; target?: string; part?: string }[]; binds?: unknown[] }): Map<string, Move> {
  const out = new Map<string, Move>(), limit = (b: Box3, q: Move): Move => ({ dx: clamp(q.dx, -0.35 * b.h, 0.35 * b.h), dz: clamp(q.dz, -0.8 * b.h, 0.8 * b.h), turn: clamp(q.turn, -35, 35) });
  for (const [w, q] of Object.entries(v.stage?.who ?? {})) { const b = all.get(w), who = s.pl.actors.find((a) => a.who === w); if (b && !(who && carriedOf(who)?.free) /* (whoever the world carries has their room from carry.ts) */) out.set(w, limit(b, { dx: q.dx ?? 0, dz: q.dz ?? 0, turn: q.turn ?? 0 })); }
  if (!turns || s.p2.travel || (s.pl as Machined).machines?.length || shot.binds?.length) return out;
  const free = (w: string) => { const a = s.pl.actors.find((q) => q.who === w); return !!a && !carriedOf(a) && a.layer === "floor" && !a.spot.includes(".") && !a.lift && !a.ride; };
  const hold = (a: string, b: string) => !!shot.steps?.some((q) => (q.who === a && q.target?.startsWith(`${b}.`)) || (q.who === b && q.target?.startsWith(`${a}.`)));
  // (arms round each other: they stand as close as their chests let them, where.ts has settled it)
  const hugged = (a: string, b: string) => !!shot.steps?.some((q) => q.part === "graspers" && ((q.who === a && q.target === `${b}.back`) || (q.who === b && q.target === `${a}.back`)));
  const r: P3 = [Math.cos(v.yaw * RAD), 0, -Math.sin(v.yaw * RAD)], people = v.frame.filter((w) => all.has(w) && s.pl.actors.some((a) => a.who === w)), side = Math.cos(v.yaw * RAD) < -0.05 ? -1 : 1;
  // seen from the side two people who are together stand across the picture: the line between them turns square to the lens, as far as they may move
  const round = Math.abs(v.yaw) % 180; if (people.length === 2 && round > 40 && round < 125 && people.every(free) && !hold(people[0], people[1]) && !Object.keys(v.stage?.who ?? {}).length) {
    const [A, B] = people.map((w) => all.get(w)!), mid = [(A.at[0] + B.at[0]) / 2, (A.at[2] + B.at[2]) / 2], long = Math.hypot(A.at[0] - B.at[0], A.at[2] - B.at[2]), order = (B.at[0] >= A.at[0] ? 1 : -1) * (Math.sign(r[0]) || 1), half = (order * clamp(long, (A.half + B.half) * 1.25, (A.half + B.half) * 1.9)) / 2;
    for (const [b, sign] of [[A, -1], [B, 1]] as const) out.set(b.who, limit(b, { dx: mid[0] + r[0] * half * sign - b.at[0], dz: mid[1] + r[2] * half * sign - b.at[2], turn: 0 }));
  }
  const now = (w: string) => { const b = all.get(w)!, q = out.get(w); return q ? moved(b, q) : b; };
  for (let k = 0; k < 3; k++) for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
    if (hugged(people[i], people[j])) continue;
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
  /* (one picture for each phrase: the lens has gone to where the face looks, so the face stays there) */ const w = v.yaw > 100 || v.yaw < -100 || v.setup?.startsWith("ph-") ? 0 : soft(8, 44, Math.abs(v.yaw));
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
/** which key holds in this frame */
export const lensKey = (pl: Play): number => Math.max(0, pl.shot.cam.findIndex((k) => k.t === pl.cam.t));

const ROUND_WRIST = /(?:^|-)(?:watch|wrist-?watch|bracelet|bangles?|band)$/;
export function lensFrame(t: SceneTimeline, scene: Scene, index: number, i: number, frame: number, dur: number, from: number, headK: number, standAt: (f: number) => Stood, ride: (s: Stood) => Ext | null) {
  const s = standAt(frame), { p2, links } = s, cams = s.pl.shot.cam, cut = cutOf(t, scene, index, i, dur, from, standAt, ride), fps = t.fps || 30, sec = (from + frame) / fps;
  const moves = cut.moves, { actors: stageActors, depths } = placed2(s.pl, moves);
  const depthOf = (a: ActorNow) => depths.get(a) ?? standDepth(s.pl, a), pl: Play = { ...s.pl, actors: stageActors.filter((a) => !cut.out.has(a.who)) }; if (pl.act.loose.some((l) => l.rope)) pl.act = { ...pl.act, loose: pl.act.loose.flatMap((l) => l.rope?.(pl.actors, depthOf, (pl as Machined).machines) ?? (l.d ? [] : [l])) };
  // (a hut or a ship that hides them from every side is carried out for this picture, as furniture is)
  const gone = cut.view.stage?.drop; if (gone?.length) { pl.act = { ...pl.act, loose: pl.act.loose.filter((l) => !gone.includes(l.id)) }; const m = pl as Machined; m.machines &&= m.machines.filter((n) => !gone.includes(n.m.id)); }
  if (pl.act.loose.some((l) => l.over)) pl.act = { ...pl.act, loose: pl.act.loose.map((l) => { const a = l.over && pl.actors.find((q) => q.who === l.over!.who); return a ? { ...l, x: a.x + l.over!.dx, y: a.y + l.over!.dy } : l; }) };
  // (what somebody wears round the wrist is where the hand is once they stand where the lens has them)
  if (pl.act.loose.some((l) => l.on?.part === "arm" && ROUND_WRIST.test(l.id))) pl.act = { ...pl.act, loose: pl.act.loose.map((l) => { const a = l.on?.part === "arm" && ROUND_WRIST.test(l.id) ? pl.actors.find((q) => q.who === l.on!.who) : undefined, h = a?.at?.hand; return a && h ? { ...l, x: a.x + h.x * 0.9, lift: l.y - a.y - h.y - 14 } : l; }) };
  // the camera now: solved for the cut, its move, and the glide from the set-up before when there is no cut between them
  const at = (c: Cut, f: number): Cam => {
    const u = clamp((f - c.f0) / Math.max(1, c.f1 - 1 - c.f0), 0, 1), q = s.pl.actors.find((a) => a.who === c.view.frame[0]), p = q ? placeOf(q, standDepth(s.pl, q)) : null, gone: P3 = p && c.start ? [p[0] - c.start[0], 0, p[2] - c.start[2]] : [0, 0, 0];
    const a = c.start ?? p ?? [0, 0, -30], tall = q ? (-(headOf(q).y - q.y) * depthOf(q)) / F : 2.6; const d = c.sinks ?? 0, up = (m: Cam, by: number): Cam => (by && m.kind === "lens" ? { ...m, eye: [m.eye[0], m.eye[1] + by, m.eye[2]] } : m), seen = up(movedCam(up(c.cam, d), c.view.move, u, [a[0], a[1] + tall * 0.85 + d, a[2]], c.along ? [0, 0, 0] : gone), -d);
    // whoever falls or slides goes through the whole picture: the lens goes with them
    const goes: Cam = p && c.start && c.along && seen.kind === "lens" ? { ...seen, eye: [seen.eye[0] + p[0] - c.start[0], d || c.wet ? seen.eye[1] + p[1] - c.start[1] : Math.max(0.6, seen.eye[1] + p[1] - c.start[1]), seen.eye[2] + p[2] - c.start[2]] } : seen;
    // (a drawn page moved close goes down with whoever falls through it, as far as there is page)
    if (goes.kind === "crop" && goes.s > 1.01 && q?.at && carriedOf(q)?.free) { const low = (q.y + q.at.box.b) * goes.s + goes.ty - (H - 130); return low > 0 ? { ...goes, ty: Math.max(Math.min(goes.ty, H - H * goes.s), goes.ty - low) } : goes; }
    // somebody who falls into the water takes the lens down with them, through the line: it does not stay up looking at foam
    if (goes.kind === "lens" && p) { const w = (s.pl as Worldly).world, on = q && carriedOf(q), dive = w?.border !== undefined && w.medium.kind !== "water" && on?.free && !w.supports[q!.who]?.s.on ? clamp((w.border - on.at[1] - 0.45) / 0.7, 0, 1) : 0; if (dive > 0) { const e = goes.eye, y = e[1] + (Math.min(e[1], Math.min(w!.border! - 0.5, on!.at[1] + 0.3) * METRE) - e[1]) * dive * dive * (3 - 2 * dive), far = Math.max(3, Math.hypot(p[0] - e[0], p[2] - e[2])); if (y < e[1] - 0.01) return { ...goes, eye: [e[0], y, e[2]], pitch: clamp(goes.pitch - Math.atan2(e[1] - y, far) / RAD, -60, 70) }; } }
    if (goes.kind !== "lens" || (c.roof === undefined && !c.land)) return goes; const e = goes.eye; let y = c.roof === undefined ? e[1] : Math.min(e[1], c.roof);
    if (c.land) { const l = c.land, a2 = l.from, b2 = l.to, x = e[0] / METRE; y = Math.max(y, (0.45 + (l.kind === "slope" && a2 && b2 ? a2[1] + ((x - a2[0]) * (b2[1] - a2[1])) / (b2[0] - a2[0] || 1) : heightAt(l, x, (e[2] + 30) / METRE, 0))) * METRE); }
    const by = y - e[1], q1 = p ? Math.max(3, Math.hypot(p[0] - e[0], p[2] - e[2])) : 0;
    // (a lens that had to go up looks down again at whom it is about)
    return { ...goes, eye: [e[0], y, e[2]], ...(by > 0 && q1 ? { pitch: clamp(goes.pitch + Math.atan2(by, q1) / RAD, -60, 70) } : {}) };
  };
  let cam = at(cut, frame); const key = cams[i], prev = i > 0 && !key.cut && cams[i - 1].lens ? i - 1 : -1;
  if (prev >= 0) { const gl = clamp((frame - cut.f0) / Math.max(8, Math.min(26, (cut.f1 - cut.f0) * 0.5)), 0, 1); if (gl < 1) { const c0 = cutOf(t, scene, index, prev, dur, from, standAt, ride); cam = mixCam(at(c0, c0.f1 - 1), cam, gl * gl * (3 - 2 * gl)); } }
  const solved: Solved = { cam, view: cut.view, restage: { who: Object.fromEntries(moves) } }, proj = (s.pl as Machined).road ? ("lens" as const) : projectionOf(t.template), turning = cam.kind === "lens" ? proj === "lens" : !p2.travel && /^(?:drum|page)$/.test(proj);
  // a drawn world has no other side, its people have: a set-up from behind shows their backs where they stand
  const fromBehind = !p2.travel && proj !== "lens" && !worldOf(t.staging!.shots[index] as Shot)?.arena && Math.abs(((cut.view.yaw % 360) + 540) % 360 - 180) > 100;
  /** degrees in the room: 0 to the audience, 90 to the right of the stage */
  const headingOf = (a: ActorNow): number => { const c = carriedOf(a); if (c?.free) return c.free.yaw; const h0 = cut.toward.get(`${a.who}|${a.face}`) ?? 45, T = pl.touch?.[a.who], to = T && /\.(?:front|hand)$/.test(T.target ?? "") && !T.target!.startsWith("self.") ? pl.actors.find((q) => T.target!.startsWith(`${q.who}.`)) : undefined, /* (from hand to hand they turn to each other, or an arm that goes out goes only towards us) */ h = to && (to.x - a.x) * a.face > 0 && !a.ride && h0 < 74 ? mix(h0, 74, soft(0, 1, T!.k ?? 1)) : h0, own = moves.get(a.who)?.turn ?? 0; return a.face * h + own; };
  const seenFrom: Cam = cam.kind === "lens" ? cam : pageEye(cut.view.yaw);
  const see = (a: ActorNow): { q: Seen; k: number; yaw: number; face: 1 | -1 } => {
    const d = depthOf(a), p = placeOf(a, d), q = project(cam, p), tall = ((a.at ? -a.at.top.y : a.thingPx ?? 500 * a.scale) * d) / F, m = project(cam, [p[0], p[1] + tall * 0.5, p[2]]);
    if (fromBehind && !a.ride && !a.thingPx && /* (a drawn sofa has no back: whoever sits on it stays as they are) */ !/\.(?:sit|lie|seat)/.test(a.spot)) return { q, k: cam.kind === "crop" ? 1 : (m.k * d) / F, yaw: 180 - clamp(Math.abs(headingOf(a)) * 0.8, 18, 50), face: a.face };
    if (!turning || a.ride) return { q, k: cam.kind === "crop" ? 1 : (m.k * d) / F, yaw: 0, face: a.face };
    const r = relYaw(headingOf(a), seenFrom); return { q, k: cam.kind === "crop" ? 1 : (m.k * d) / F, yaw: r.yaw, face: r.mirror ? -1 : 1 };
  };
  // a crop keeps the drawn stage: everybody stays in stage px and the whole picture is moved, as ever; they may only be turned
  const crop = cam.kind === "crop" ? cam : null, onPic = (p: Pt): Pt => (crop ? { x: p.x * crop.s + crop.tx, y: p.y * crop.s + crop.ty } : p);
  /** (as players do: nobody turns their face out of the picture to look at somebody, they stop at the profile) */
  const cheat = (yaw: number, gaze: number) => (yaw < 90 ? Math.min(gaze, Math.max(0, 76 - yaw)) : Math.max(gaze, -45));
  /** how big somebody is as this set-up begins: their drawing keeps that size and the camera's move only grows it */
  const startK = (a: ActorNow, d: number, p: P3): number => { if (cut.cam.kind === "crop") return 1; const tall = ((a.at ? -a.at.top.y : a.thingPx ?? 500 * a.scale) * d) / F; return (project(cut.cam, [p[0], p[1] + tall * 0.5, p[2]]).k * d) / F; };
  /** a head turns to whoever is speaking (the speaker: to the nearest one before them), where they stand in the room and not where they stand on the page */
  const gazeOf = (a: ActorNow): number => {
    if (!a.at || a.thingPx || a.walking || carriedOf(a) || !shown(a)) return 0; const from = placeOf(a, depthOf(a)), h = headingOf(a), said = pl.speaker && pl.speaker.who !== a.who ? pl.actors.filter((q) => q.who === pl.speaker!.who) : pl.actors.filter((q) => q.who !== a.who);
    let best = 0, near = 9; for (const q of said) { if (!q.at || !shown(q)) continue; const to = placeOf(q, depthOf(q)), dx = to[0] - from[0], dz = to[2] - from[2], l = Math.hypot(dx, dz), turn = (((Math.atan2(dx, dz) / RAD - h) % 360) + 540) % 360 - 180; if (l > 0.4 && Math.abs(turn) < 100 && l < near) { near = l; best = turn; } }
    return clamp(best, -45, 45);
  };
  const cast: ActorNow[] = [], stageOf = new Map<string, ActorNow>(), sees = new Map<string, ReturnType<typeof see>>();
  for (const a of pl.actors) {
    const e = see(a); if (e.q.z < 1.2) continue; const { k, face } = e, q = crop ? a : e.q, pitch = cam.kind === "lens" && turning ? cam.pitch : 0;
    const d = depthOf(a), spot = placeOf(a, d), k0 = startK(a, d, spot);
    const b: SeenActor = { ...a, x: q.x, y: q.y, scale: a.scale * k, face, look: face === a.face ? a.look : a.look, ...(a.thingPx ? { thingPx: a.thingPx * k } : {}), ...(a.clip ? { clip: { x: q.x + (a.clip.x - a.x) * k, y: q.y + (a.clip.y - a.y) * k, w: a.clip.w * k, h: a.clip.h * k } } : {}), ...(a.lift ? { lift: { ...a.lift, dx: a.lift.dx * k, dy: a.lift.dy * k } } : {}), ...((turning || fromBehind) && !a.ride ? { seen: { yaw: e.yaw, pitch, from: a, k, k0, gaze: fromBehind ? 0 : cheat(e.yaw, gazeOf(a) * (relYaw(headingOf(a), seenFrom).mirror ? -1 : 1)), ...(cam.kind === "lens" && turning ? { lens: intoLens(cam, spot), unit: d / F } : {}) } } : { seen: undefined }) };
    // (a body the world turns is drawn at the turn it has in the room, seen from this side)
    const c = carriedOf(a); if (c?.free) (b as Placing).carried = { ...c, ...(b.seen && !fromBehind ? { heading: c.free.yaw * face } : {}) };
    const r = recipeFor(t, a.who); if (r && a.at) { try { b.at = (turning || fromBehind) && !a.ride ? spotsOf(b, r, sec) : sized(a.at, k); } catch { b.at = sized(a.at, k); } }
    cast.push(b); stageOf.set(a.who, a); sees.set(a.who, e);
  }
  const owner = (o: string | number | ActorNow | undefined, p: Pt): number => { if (typeof o === "number") return o; if (o && typeof o === "object") return depthOf(o); if (o) { const a = pl.actors.find((q) => q.who === o); if (a) return depthOf(a); const c = pl.layout.placed.find((q) => q.id === o || q.thing === o); if (c) return pieceDepth(c); const l = pl.act.loose.find((q) => q.id === o); if (l) return l.wall && /^(?:clay|retro3d)$/.test(t.template) ? WALL_D - 0.3 : l.back ? 30 : row(l.y); } return p.y < FLOOR + 40 ? 30 : row(p.y); };
  /** a point of the stage on the picture, at the depth of whoever or whatever it belongs to (their name, the actor, or a distance) */
  const toScreen = (p: Pt, o?: string | number | ActorNow): Pt => { const s2 = project(cam, roomAt(p.x, p.y, owner(o, p))); return { x: s2.x, y: s2.y }; };
  const kAt = (p: Pt, o?: string | number | ActorNow) => { const d = owner(o, p); return (project(cam, roomAt(p.x, p.y, d)).k * d) / F; };
  const put = crop ? (p: Pt) => ({ x: p.x, y: p.y }) : toScreen, putK = crop ? () => 1 : kAt;
  /** a point beside a body (its hand, what it reaches for) turns with the body */
  const beside = (who: string, p: Pt): Pt => { const a = stageOf.get(who), b = cast.find((q) => q.who === who), e = sees.get(who); if (!a || !b || !e) return put(p); return { x: b.x + (p.x - a.x) * e.k * a.face * b.face, y: b.y + (p.y - a.y) * e.k }; };
  const marks = Object.fromEntries(Object.entries(pl.layout.marks).map(([id, m]) => { const q = put(m, id), k = putK(m, id), p = pl.layout.placed.find((c) => c.id === id); if (crop) return [id, m]; return [id, { ...m, ...q, h: m.h * k, px: k, ...(p?.kind === "thing" ? { tall: (FLOOR + BASE - 30 - m.y) * 2 * k } : {}) }]; }));
  const touch = Object.fromEntries(Object.entries(pl.touch ?? {}).map(([w, q]) => { const id = q.target?.split(".")[0], o = id && id !== "self" ? id : undefined, at2 = o && stageOf.has(o) ? beside(o, q.at) : o && pl.layout.marks[o] ? put(q.at, o) : beside(w, q.at); return [w, { ...q, at: at2 }]; })) as Play["touch"];
  const contacts = pl.contacts.map((c) => ({ ...c, ...(c.by && stageOf.has(c.by) ? put(c, c.by) : c.on ? put(c, c.on) : put(c)) }));
  /* (what is in the mouth or on the head of somebody the world carries, up a staircase for one, is where that head is) */ const borne = (l: Play["act"]["loose"][number]): Play["act"]["loose"][number] => { const b = l.on && /^(?:mouth|head|nose|neck)$/.test(l.on.part) ? (cast.find((q) => q.who === l.on!.who) as SeenActor | undefined) : undefined, m = b?.at && carriedOf(b) ? (l.on!.part === "head" ? { x: b.at.head.x, y: b.at.top.y + 6 } : l.on!.part === "neck" ? { x: b.at.chin.x, y: b.at.chin.y + 40 } : { x: b.at.mouth.x, y: b.at.mouth.y + 40 }) : undefined; return b && m ? { ...l, x: b.x + m.x, lift: l.y - b.y - m.y } : l; };
  const loose = (crop ? pl.act.loose : pl.act.loose.map((l) => { const own = solidSpot(t, pl, l), d = own?.d ?? l.d ?? (l.back ? 30 : row(l.y)), q = toScreen(l, d), up = toScreen(own ?? { x: l.x, y: l.y - l.lift }, d); return { ...l, x: up.x, y: q.y, lift: q.y - up.y }; })).map(borne);
  const seen: Play = { ...pl, actors: cast, touch, contacts, layout: { ...pl.layout, marks }, act: { ...pl.act, loose, focus: null, bursts: pl.act.bursts.map((b) => ({ ...b, ...put(b) })) }, speaker: pl.speaker ? cast.find((a) => a.who === pl.speaker!.who) ?? null : pl.speaker } as Play;
  const still = cast.map((a): FaceBox => { const h = onPic(headOf(a)); return { who: a.who, x: h.x, y: h.y, r: (a.at ? a.at.r : a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * headK) * (crop?.s ?? 1) }; });
  // where the performance (perform.ts) leans and sways a head to: bubbles and tails go by the head that is seen
  const drawn = new Map<string, { l: number; r: number; t: number; b: number }>(); /* (whole bodies as they act now, hands and all) */
  const faceNow = still.map((f, n) => { const b = cast[n] as SeenActor, a = stageOf.get(b.who)!, r = recipeFor(t, b.who); if (!b.at || b.ride || b.thingPx || cast.length > 8 || !r) return f; try { const p = perform(a, pl, { timeline: t, scene, index, dur, bound: links.bodies[a.who]?.w ?? 0 }); if (p.life === a.life && Math.abs(p.pose.lean - a.pose.lean) < 1.5) return f; const at = spotsOf({ ...b, pose: p.pose, life: p.life }, r, sec), q = at.head; drawn.set(b.who, at.box); return { ...f, ...onPic({ x: b.x + q.x, y: b.y + q.y }) }; } catch { return f; } });
  const inPic = (f: FaceBox) => f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H + f.r, plain = (who: string) => { const a = cast.find((q) => q.who === who); return !!a && !a.spot.endsWith(".outside") && a.variant !== "none" && a.variant !== "hidden"; };
  const faces = faceNow.filter((f) => plain(f.who) && inPic(f)), faceOf = (a: ActorNow): FaceBox => faceNow.find((f) => f.who === a.who) ?? { who: a.who, x: -999, y: -999, r: 1 };
  const tops = cast.filter((a) => a.at && !a.spot.startsWith("off") && faces.some((f) => f.who === a.who)).map((a) => onPic({ x: 0, y: a.y + a.at!.box.t }).y), crown = tops.length ? Math.min(...tops) : undefined;
  const midS = project(cam, roomAt(W / 2, FLOOR + 222, 30)), ks = (midS.k * 30) / F;
  const pic: Pic = { pl: seen, v: { s: 1, tx: 0, ty: 0 }, toScreen: (p) => p, faceOf, faces, still: still.filter((f) => plain(f.who) && inPic(f)), crown, camActors: cast };
  return { pl: crop ? seen : pl, p2, links, cam, solved, view: cut.view, cut, drawn, toScreen, kAt, headingOf, depthOf, near: cut.view.near, /** the plain crop that comes nearest, for what only knows one */ v: crop ? { s: crop.s, tx: crop.tx, ty: crop.ty } : { s: ks, tx: midS.x - (W / 2) * ks, ty: midS.y - (FLOOR + 222) * ks }, faceOf, faces, crown, pic, camActors: crop ? cast : pl.actors };
}
const sized = (s: NonNullable<ActorNow["at"]>, k: number): NonNullable<ActorNow["at"]> => { const p = (q: Pt) => ({ x: q.x * k, y: q.y * k }); return { ...s, head: p(s.head), mouth: p(s.mouth), hand: p(s.hand), handF: p(s.handF), chest: p(s.chest), belly: p(s.belly), chin: p(s.chin), back: p(s.back), hip: p(s.hip), foot: p(s.foot), top: p(s.top), r: s.r * k, half: s.half * k, box: { l: s.box.l * k, r: s.box.r * k, t: s.box.t * k, b: s.box.b * k } }; };
/** the planned key at a time, for whoever asks (checks) */
export const lensAt = (cam: readonly CamKey[], t: number): CamKey | undefined => cam.findLast((k) => k.t <= t + 1e-6);
