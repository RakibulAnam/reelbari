import type { Scene, SceneTimeline } from "../schema";
import type { LensFrame } from "./lensframe";
import { lensKit } from "./styles/figure/late";
import { playScene, type ActorNow, type Play } from "./play";
import { footed, phase2Of, rideCtxOf, seatRiders } from "./phase2";
import { mountRiders } from "./mount";
import { linksForPlay } from "./grapple";
import { applyBinds } from "./bind";
import { liftComposed, withMarks } from "../character/stagewire";
import { danceActors } from "./dance";
import { carrierExt } from "./frame2d";
import { withLenses } from "./plainlens";
import { aboard, fitted, rideSize, seatInside } from "./styles/figure/ride";
import { pillions, toldFleet, toldRow } from "./styles/figure/told";
import { asides, gripped, stepped, type Aside } from "./aside";
import { backOff, bow, embrace, fitRow, spread, tooHigh, withSpots, recipeFor, spotsOf } from "./styles/figure/where";

/** Somebody who is going up with a piece (or flying) as they were before it: the camera does not follow a lift. */
export const unlift = (a: ActorNow): ActorNow => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a);

/** the frame before any camera, for the solver: it looks at several of them, and the last few are kept */
const stands = new WeakMap<SceneTimeline, Map<string, ReturnType<typeof stood>>>();
/**
 * One frame of a 2D stage shot as the viewer sees it, before anything is drawn: who is where (seated on a ride,
 * footed on a moving set, astride an animal, bound to each other, in a dance) and the camera's picture of it.
 * Stage.tsx draws from this and scripts/check-overlap.ts measures it, so the check sees exactly what is drawn.
 */
export function shotFrame(t0: SceneTimeline, scene: Scene, index: number, frame: number, dur: number, from: number, headK: number) {
  const t = withLenses(t0), kit = lensKit();
  const raw = (f: number) => { let m = stands.get(t); if (!m) stands.set(t, (m = new Map())); const k = `${index}|${dur}|${from}|${f}`; let q = m.get(k); if (!q) { if (m.size > 24) m.delete(m.keys().next().value!); m.set(k, (q = stood(t, scene, index, f, dur, from))); } return q; };
  // people, what they hold and where they stand are those of the frame their pose began on (manner/clock.ts); the camera, the cut, the mouth and the world go on
  const at = (f: number) => { const now = raw(f), h = kit.heldIn(t, index, f, dur); if (h === f) return now; const was = raw(h), sp = now.pl.speaker; return { ...now, links: was.links, pl: { ...now.pl, actors: was.pl.actors, touch: was.pl.touch, act: { ...was.pl.act, shake: now.pl.act.shake, bursts: now.pl.act.bursts }, speaker: sp && (was.pl.actors.find((a) => a.who === sp.who) ?? sp) } }; };
  const now = at(frame), i = kit.lensKey(now.pl);
  const q = kit.lensFrame(t, scene, index, i, frame, dur, from, headK, at, (s) => (s.p2.travel && s.p2.travelNow ? carrierExt(s.p2.travel) : null));
  return { pl: q.pl, p2: q.p2, links: q.links, camActors: q.camActors, /** an explainer's board fills the top half: the people play below it, and the line is captioned */ board: !!scene.visual, v: q.v, toScreen: q.toScreen, faceOf: q.faceOf, faces: q.faces, still: q.pic.still, crown: q.crown, cam: q.cam, solved: q.solved, headingOf: q.headingOf, depthOf: q.depthOf, /** whole bodies as they act in this frame, round their feet */ drawn: q.drawn, lens: q.cam.kind === "lens" ? q : null as LensFrame | null };
}
/** everybody in this frame as the row has them, before anything is eased; a whole scene is looked at once, so the last few are kept */
type Rowed = ReturnType<typeof rowOf>;
const rows = new WeakMap<SceneTimeline, Map<string, { l: Rowed[]; m: Map<string, (Aside | undefined)[]> | null }>>();
function rowed(t: SceneTimeline, scene: Scene, index: number, frame: number, dur: number, from: number): { row: Rowed; placed: ActorNow[] } {
  let m = rows.get(t); if (!m) rows.set(t, (m = new Map())); const key = `${index}|${dur}|${from}`; let s = m.get(key);
  if (!s) { if (m.size > 2) m.delete(m.keys().next().value!); m.set(key, (s = { l: [], m: null })); }
  const at = (f: number) => (s.l[f] ??= rowOf(t, scene, index, f, dur, from));
  // (a dance, a bind and a ride have their own places)
  if (!s.m) { const own = t.staging?.shots[index]; s.m = !own || own.binds?.length || own.routine || own.combat ? new Map() : asides(Array.from({ length: dur }, (_, f) => { const q = at(f); return { raw: q.seen, put: q.placed }; })); }
  const row = at(frame); return { row, placed: frame >= 0 && frame < dur ? gripped((f) => { const q = at(f); return { raw: q.seen, put: q.placed }; }, stepped({ raw: row.seen, put: row.placed }, s.m, frame), frame) : row.placed };
}
function rowOf(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number) {
  const play = playScene(timeline, scene, index, frame, durationInFrames, from), marked = withMarks(timeline, play.actors, { shot: index, t: play.shotT, sec: durationInFrames / (timeline.fps || 30), tone: play.staging?.tone ? play.tone : null }), pl0: Play = marked === play.actors ? play : { ...play, actors: marked };
  // ───── Phase 2 (place, water, ride, moving set): only what the staging asks for ─────
  const p20 = phase2Of(pl0, timeline.template, timeline.fps, durationInFrames, pl0.dark);
  // a bicycle is cut to its rider (figure/ride.ts)
  const bike = p20.travel?.told ? toldFleet(timeline, pl0.actors, p20.travel) : p20.travel ? fitted(timeline, aboard(timeline, pl0.actors, p20.travel, pl0.shot.actors, rideCtxOf(pl0).roles, rideCtxOf(pl0).minors), p20.travel) : p20.travel, p2 = bike === p20.travel ? p20 : { ...p20, travel: bike };
  // on a ride everybody takes a seat on the carrier; on a moving set they lean against the roll
  const seated = p2.travel?.told && p2.travelNow ? toldRow(timeline, pl0.actors, p2.travel, p2.travelNow, rideCtxOf(pl0), (from + frame) / (timeline.fps || 30), pl0.shotT) : p2.travel && p2.travelNow ? seatInside(timeline, seatRiders(aboard(timeline, pl0.actors, p2.travel, pl0.shot.actors, rideCtxOf(pl0).roles, rideCtxOf(pl0).minors), p2.travel, p2.travelNow, { ...rideCtxOf(pl0), size: rideSize(timeline, p2.travel) }), p2.travel, (from + frame) / (timeline.fps || 30)) : pl0.actors;
  const footing0 = footed(seated, pl0, p2.sec);
  // somebody riding a horse, an elephant or a buffalo sits astride its back (mount.ts)
  const footing = mountRiders({ ...pl0, actors: pl0.shot.binds?.length ? withSpots(timeline, footing0, (from + frame) / (timeline.fps || 30)) : footing0 }, frame, durationInFrames, timeline.fps || 30, timeline.template, from + frame);
  const pl1: Play = footing === pl0.actors ? pl0 : pillions({ ...pl0, actors: footing }, p2.travel);
  // Phase 3: bodies acting on each other (holding hands, a carry, a shove, a fight's grapples); a shot with no
  // binds and no combat hands the very same actors back
  const links = linksForPlay(pl1, frame, durationInFrames, timeline.fps);
  const bound0 = liftComposed(applyBinds(pl1.actors, links), links);
  // Phase 5 (A18): a dance routine puts its performers in their formation slot, in their move, on the beat
  const bound = pl1.shot.routine ? danceActors(bound0, pl1.shot.routine, frame / (timeline.fps || 30)) : bound0;
  // a thing handed over passes through the air between two whole bodies: they stand an arm apart
  const gives = (a: string, b: string) => !!pl1.shot.actions?.some((x) => x.kind === "give" && ((x.who === a && x.to === b) || (x.who === b && x.to === a)));
  // a hand on another one's hand or wrist takes an arm's length between them; only a hand on a face, a shoulder or in a hug brings the bodies together
  const reaches = (a: string, b: string) => { const l = pl1.shot.steps?.filter((s) => (s.who === a && s.target?.startsWith(`${b}.`)) || (s.who === b && s.target?.startsWith(`${a}.`))); return !!l?.length && l.every((s) => /\.(?:hand|handF|sleeve|front|hip)$/.test(s.target!)); };
  // something held to another one's face (a cup, a phone) needs its own room between the two
  /** a tall thing on the floor (a standing mirror) that somebody on a bed would sit or stand behind: they are clear of it, further along */
  const blocks = pl1.act.loose.filter((l) => !l.back && !l.from && l.rest && (timeline.things?.find((q) => q.id === l.id)?.height ?? 0) > 0.7);
  const clear = (l: ActorNow[]): ActorNow[] => { if (!blocks.length) return l; const taken: number[] = [], put = new Map<ActorNow, ActorNow>(); for (const a of [...l].sort((p, q) => Number(p.spot.endsWith(".top")) - Number(q.spot.endsWith(".top")))) { const q = behindIt(a, taken); if (/^bed\./.test(a.spot) || q !== a) taken.push(q.x); put.set(a, q); } return l.map((a) => put.get(a)!); };
  const behindIt = (a: ActorNow, taken: readonly number[]): ActorNow => { const bed = /\.(?:sit|top)$/.test(a.spot) && !a.walking && a.at ? pl1.layout.placed.find((p) => p.kind === "bed" && a.spot.startsWith(`${p.id}.`)) : undefined, m = bed && blocks.find((q) => q.y > a.y && Math.abs(q.x - a.x) < 190 + a.at!.half); if (!bed || !m) return a; const need = 190 + a.at!.half, l0 = bed.x + 40, r0 = Math.min(1040, bed.x + bed.w - 20), to = [m.x + need, m.x - need].map((x) => Math.max(l0, Math.min(r0, x))).sort((p, q) => Math.min(...taken.map((x) => Math.abs(x - q)), 260) - Math.min(...taken.map((x) => Math.abs(x - p)), 260) || Math.abs(q - m.x) - Math.abs(p - m.x))[0]; return { ...a, x: to }; };
  const atEyes = (a: string, b: string) => !!pl1.shot.steps?.some((s) => (s.who === a && s.target === `${b}.eyes`) || (s.who === b && s.target === `${a}.eyes`));
  const serves = (a: string, b: string) => !!pl1.shot.steps?.some((s) => ((s.who === a && s.target?.startsWith(`${b}.`)) || (s.who === b && s.target?.startsWith(`${a}.`))) && /\.(?:mouth|ear|face|cheek|eyes|nose)$/.test(s.target!) && !!pl1.actors.find((q) => q.who === s.who)?.held);
  const seen0 = withSpots(timeline, bound, (from + frame) / (timeline.fps || 30), pl1.layout.placed), seen1 = clear(seen0), seen = Object.keys(links.bodies).length || pl1.shot.routine ? seen1 : fitRow(timeline, seen1, pl1.shot.actors, pl1.layout.spots), placed = spread(timeline, seen, { start: from, spots: { ...pl1.layout.marks, ...pl1.layout.spots }, fixed: (a) => links.bodies[a.who]?.w ?? 0, apart: (a, b) => (gives(a, b) ? 124 : reaches(a, b) ? 34 : serves(a, b) ? (atEyes(a, b) ? 110 : 60) : undefined), touching: (a, b) => !gives(a, b) && !reaches(a, b) && !serves(a, b) && !!pl1.shot.steps?.some((s) => ((s.who === a && s.target?.startsWith(`${b}.`)) || (s.who === b && s.target?.startsWith(`${a}.`))) && !tooHigh(seen, s.who, s.target!)) });
  return { pl1, p2, links, seen: pl0.actors, placed };
}
/** who is where, bowed, bound and seated, before any camera looks at it */
export function stood(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number) {
  const { row: { pl1, p2, links }, placed } = rowed(timeline, scene, index, frame, durationInFrames, from);
  // who weeps with something in their hand weeps into the other one: what they hold stays before them, to be seen
  const weeps = (a: ActorNow) => !!a.held && !a.thingPx && !!a.at && (a.act?.name === "cry" || a.act?.was === "cry"), inHand = !placed.some(weeps) ? placed : placed.map((a) => { const [u, l] = a.pose.armN, k = weeps(a) ? Math.max(0, Math.min(1, (l - 80) / 60)) : 0, r = k ? recipeFor(timeline, a.who) : undefined; if (!r) return a; const b = { ...a, pose: { ...a.pose, armN: [u + (16 - u) * k, l + (72 - l) * k] as [number, number] } }; return { ...b, at: spotsOf(b, r, (from + frame) / (timeline.fps || 30)) }; });
  const bowed = embrace(timeline, backOff(timeline, inHand, bow(timeline, inHand, pl1.touch, (from + frame) / (timeline.fps || 30)), pl1.touch), pl1.touch, (from + frame) / (timeline.fps || 30));
  const pl2: Play = bowed === pl1.actors ? pl1 : { ...pl1, actors: bowed };
  // what slips out of a hand falls from that hand as it is drawn, not from where a narrower body would have had it
  const pl0c: Play = !pl2.act.loose.some((l) => l.from) ? pl2 : { ...pl2, act: { ...pl2.act, loose: pl2.act.loose.map((l) => { const a = l.from ? pl2.actors.find((q) => q.who === l.from) : undefined; if (!a?.at) return l; const u = l.fell ?? 1; return { ...l, x: l.x + (a.x + a.at.hand.x - l.x) * (1 - u), lift: l.lift + (l.y - (a.y + a.at.hand.y) - 24 - (l.y - a.y + 300 * a.scale)) * (1 - u) * (1 + u) }; }) } };
  // whoever the world carries (water, a wall, a wave, nothing at all) is where the world has them: carry.ts
  const fps = timeline.fps || 30, world = (pl0c.shot as { world?: unknown }).world ? lensKit().carry(timeline, pl0c, frame / fps, durationInFrames / fps, (from + frame) / fps) : pl0c;
  // who sits in a machine is where its seat is, and a told ride of a style with a lens is a machine on a road (world/kits/stage.ts)
  if ((world.shot.travel || (world.shot as { world?: { assemblies?: unknown[] } }).world?.assemblies?.length)) return { ...lensKit().boarded(timeline, world, p2, frame / fps, durationInFrames / fps, (from + frame) / fps), links };
  return { pl: world, p2, links };
}
export type ShotFrame = ReturnType<typeof shotFrame>;
