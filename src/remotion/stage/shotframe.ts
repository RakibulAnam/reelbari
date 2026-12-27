import type { Scene, SceneTimeline } from "../schema";
import type { LensFrame } from "./lensframe";
import { lensKit } from "./styles/figure/late";
import { cameraNow, playScene, type ActorNow, type Play } from "./play";
import { type Phase2, footed, phase2Of, rideCtxOf, seatRiders } from "./phase2";
import { mountRiders } from "./mount";
import { linksForPlay } from "./grapple";
import type { Shot, Staging } from "./types";
import { applyBinds } from "./bind";
import { liftComposed, withMarks } from "../character/stagewire";
import { danceActors } from "./dance";
import { carrierExt } from "./frame2d";
import { withLenses } from "./plainlens";
import { aboard, fitted, rideSize, seatInside } from "./styles/figure/ride";
import { pillions, toldFleet, toldRow } from "./styles/figure/told";
import { asides, gripped, stepped, type Aside } from "./aside";
import { onShoulders } from "../sports/shoulders";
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
let rows = new Map<string, { l: Rowed[]; m: Map<string, (Aside | undefined)[]> | null }>();
/** What the row of a reel hangs on: all of it but the camera, which looks at the row and never changes it (only whether a cut is wide to wide, for who walks in, and an eye that is not the stage's own). The planner tries many cameras on one reel */
const names = new WeakMap<SceneTimeline, string>();
function rowName(t: SceneTimeline): string {
  let k = names.get(t); if (k !== undefined) return k; const st = t.staging as Staging | undefined;
  // (play.ts walkIns: somebody stands on the open floor at a cut where they did not stand before)
  const last = new Map<string, string>(); let set = -1; const comes = (st?.shots ?? []).map((sh) => { if ((sh.set ?? 0) !== set) last.clear(); set = sh.set ?? 0; let any = false; for (const [who, l] of Object.entries(sh.actors ?? {})) { const ks = l.filter((q) => q.at !== undefined).sort((p, q) => p.t - q.t), k = ks[0]; if (k && k.t < 0.05 && !k.walk && k.at!.startsWith("@") && last.get(who) !== k.at) any = true; if (k) last.set(who, ks.at(-1)!.at!); } return any; });
  const s = JSON.stringify([{ ...t, brief: 0, story: 0, gaps: 0, production: 0, staging: 0 }, st && { ...st, shots: st.shots.map((sh, n) => { const { cam, join: _j, told: _t, own: _o, cues: _c, ...rest } = sh; void _j; void _t; void _o; void _c; return [rest, comes[n] && cam?.[0]?.size === "wide", comes[n + 1] && cam?.at(-1)?.size === "wide", cam?.some((c) => c.mount || c.pov || c.view && c.view !== "main") ? cam : 0]; }) }]);
  let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; } names.set(t, (k = `${s.length}.${a}.${b}`)); return k;
}
/** a row that was worked out for another camera, with this reel's own */
function refilmed(r: Rowed, t: SceneTimeline, index: number, frame: number, dur: number): Rowed {
  const st = t.staging as Staging | undefined, own = st?.shots[index]; if (!own || !st || r.pl1.shot.cam === own.cam) return r;
  const { join: _j, told: _t, own: _o, cues: _c, ...rest } = r.pl1.shot; void _j; void _t; void _o; void _c; const shot = { ...rest, cam: own.cam, ...(own.join ? { join: own.join } : {}), ...(own.told ? { told: own.told } : {}), ...(own.own ? { own: own.own } : {}), ...(own.cues ? { cues: own.cues } : {}) } as Shot, { cam, shake } = cameraNow(shot, r.pl1.act.shake, frame, dur, t.fps || 30);
  return { ...r, pl1: { ...r.pl1, staging: st, shot, cam, shake } };
}
const COARSE = 3;
const between = (p: readonly ActorNow[], q: readonly ActorNow[], u: number): ActorNow[] => p.map((a) => { const b = q.find((x) => x.who === a.who); return !b || b.spot !== a.spot || b.x === a.x && b.y === a.y ? a : { ...a, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; });
let room = 3;
/** a whole reel is looked at again and again (the studio): the rows of so many scenes are kept while `fn` runs. A player keeps three */
export function keepingRows<T>(n: number, fn: () => T): T { const was = room; room = Math.max(was, n); try { return fn(); } finally { room = was; if (was <= 3) rows.clear(); } }
/** The same for work that is done piece by piece while other reels may be looked at in between: every run of it finds its own rows again, and nobody else sees them */
export function rowKeeper(n: number): <T>(fn: () => T) => T { const own: typeof rows = new Map(); return (fn) => { const was = rows, r = room; rows = own; room = Math.max(r, n); try { return fn(); } finally { rows = was; room = r; } }; }
function rowed(t: SceneTimeline, scene: Scene, index: number, frame: number, dur: number, from: number): { row: Rowed; placed: ActorNow[] } {
  const key = `${rowName(t)}|${index}|${dur}|${from}`; let s = rows.get(key);
  if (!s) { while (rows.size >= room) rows.delete(rows.keys().next().value!); rows.set(key, (s = { l: [], m: null })); }
  const at = (f: number) => (s.l[f] ??= rowOf(t, scene, index, f, dur, from)), put = (q: Rowed) => ({ raw: q.seen, put: q.placed });
  // while a whole reel is judged, every third frame is worked out and who is where between them is drawn as a line: the player works out each
  const near = (f: number): { raw: readonly ActorNow[]; put: readonly ActorNow[] } => { if (room <= 3 || s.l[f] || f <= 0 || f >= dur - 1 || f % COARSE === 0) return put(at(f)); const f0 = f - (f % COARSE), f1 = Math.min(dur - 1, f0 + COARSE), p = put(at(f0)), q = put(at(f1)), u = (f - f0) / (f1 - f0); return { raw: between(p.raw, q.raw, u), put: between(p.put, q.put, u) }; };
  // (a dance, a bind and a ride have their own places)
  if (!s.m) { const own = t.staging?.shots[index]; s.m = !own || own.binds?.length || own.routine || own.combat ? new Map() : asides(Array.from({ length: dur }, (_, f) => near(f))); }
  const row = at(frame); return { row: refilmed(row, t, index, frame, dur), placed: frame >= 0 && frame < dur ? gripped((f) => (f === frame || f < 0 ? put(at(f)) : near(f)), stepped(put(row), s.m, frame), frame) : row.placed };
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
  const bound0 = onShoulders(timeline, liftComposed(applyBinds(pl1.actors, links), links, (who) => !!recipeFor(timeline, who)), pl1.shot.binds, (from + frame) / (timeline.fps || 30));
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
  const seen0 = withSpots(timeline, bound, (from + frame) / (timeline.fps || 30), pl1.layout.placed), seen1 = clear(seen0), seen = Object.keys(links.bodies).length || pl1.shot.routine ? seen1 : fitRow(timeline, seen1, pl1.shot.actors, pl1.layout.spots), placed = spread(timeline, seen, { start: from, spots: { ...pl1.layout.marks, ...pl1.layout.spots }, fixed: (a) => links.bodies[a.who]?.w ?? 0, apart: (a, b) => (gives(a, b) ? (timeline.template === "clay" ? 24 : 124) : reaches(a, b) ? 34 : serves(a, b) ? (atEyes(a, b) ? 110 : 60) : undefined), touching: (a, b) => /* (short clay arms: whoever passes a thing stands as near as in a talk) */ timeline.template === "clay" && gives(a, b) || !gives(a, b) && !reaches(a, b) && !serves(a, b) && !!pl1.shot.steps?.some((s) => ((s.who === a && s.target?.startsWith(`${b}.`)) || (s.who === b && s.target?.startsWith(`${a}.`))) && !tooHigh(seen, s.who, s.target!)) });
  return { pl1, p2, links, seen: pl0.actors, placed };
}
/**
 * Whoever gets on or off a machine asks where they were a moment before and where they will stand a moment after (world/kits/stage.ts),
 * and at those moments others ask the same: two of them would ask each other for ever. It ends at the second question, and the answers are kept.
 */
let deep = 0;
const answers = new WeakMap<SceneTimeline, Map<string, Play>>();
function asked(t: SceneTimeline, scene: Scene, index: number, f: number, dur: number, from: number): Play {
  let m = answers.get(t); if (!m) answers.set(t, (m = new Map())); const k = `${index}|${dur}|${from}|${f}|${deep}`; let q = m.get(k); if (q) return q;
  deep++; try { q = stood(t, scene, index, f, dur, from).pl; } finally { deep--; } if (m.size > 40) m.delete(m.keys().next().value!); m.set(k, q); return q;
}
/** who is where, bowed, bound and seated, before any camera looks at it */
export function stood(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number): { pl: Play; p2: Phase2; links: ReturnType<typeof linksForPlay> } {
  const { row: { pl1, p2, links }, placed } = rowed(timeline, scene, index, frame, durationInFrames, from);
  // who weeps with something in their hand weeps into the other one: what they hold stays before them, to be seen
  const weeps = (a: ActorNow) => !!a.held && !a.thingPx && !!a.at && (a.act?.name === "cry" || a.act?.was === "cry"), inHand = !placed.some(weeps) ? placed : placed.map((a) => { const [u, l] = a.pose.armN, k = weeps(a) ? Math.max(0, Math.min(1, (l - 80) / 60)) : 0, r = k ? recipeFor(timeline, a.who) : undefined; if (!r) return a; const b = { ...a, pose: { ...a.pose, armN: [u + (16 - u) * k, l + (72 - l) * k] as [number, number] } }; return { ...b, at: spotsOf(b, r, (from + frame) / (timeline.fps || 30)) }; });
  const bowed = embrace(timeline, backOff(timeline, inHand, bow(timeline, inHand, pl1.touch, (from + frame) / (timeline.fps || 30)), pl1.touch), pl1.touch, (from + frame) / (timeline.fps || 30));
  const pl2: Play = bowed === pl1.actors ? pl1 : { ...pl1, actors: bowed };
  // what slips out of a hand falls from that hand as it is drawn, not from where a narrower body would have had it
  let pl0c: Play = !pl2.act.loose.some((l) => l.from) ? pl2 : { ...pl2, act: { ...pl2.act, loose: pl2.act.loose.map((l) => { const a = l.from ? pl2.actors.find((q) => q.who === l.from) : undefined; if (!a?.at) return l; const u = l.fell ?? 1; return { ...l, x: l.x + (a.x + a.at.hand.x - l.x) * (1 - u), lift: l.lift + (l.y - (a.y + a.at.hand.y) - 24 - (l.y - a.y + 300 * a.scale)) * (1 - u) * (1 + u) }; }) } };
  // what sits on somebody sits on the body as it is drawn
  const seated = (q0: Play): Play => (!q0.act.loose.some((l) => l.on) ? q0 : { ...q0, act: { ...q0.act, loose: q0.act.loose.map((l) => { const a = l.on ? q0.actors.find((q) => q.who === l.on!.who) : undefined, s = a?.at; if (!a || !s) return l; const p = l.on!.part === "head" ? { x: s.head.x, y: s.top.y + 6 } : l.on!.part === "arm" ? { x: (s.hand.x + s.chest.x) / 2, y: (s.hand.y + s.chest.y) / 2 } : l.on!.part === "hand" ? { x: s.hand.x, y: s.hand.y + 30 } : l.on!.part === "nose" ? { x: s.mouth.x, y: (s.mouth.y + s.head.y) / 2 + 30 } : l.on!.part === "mouth" ? { x: s.mouth.x, y: s.mouth.y + 40 } : l.on!.part === "neck" ? { x: s.chin.x, y: s.chin.y + 40 } : /^(?:chest|belly)$/.test(l.on!.part) ? { x: s.chest.x + a.face * s.half * 0.6, y: s.belly.y + 20 } : /^(?:lap|knee)$/.test(l.on!.part) ? { x: (s.hip.x * 2 + s.foot.x) / 3 + a.face * 20, y: s.hip.y - 10 } : l.on!.part === "foot" ? { x: s.foot.x, y: s.foot.y + 6 } : /* (what is big hangs down behind the shoulder, not beside the face) */ ((big) => ({ x: s.head.x - a.face * (Math.max(s.half * 0.62, s.r * 1.45) + big * 0.2), y: s.chin.y + (s.chest.y - s.chin.y) * 0.35 + big * 0.62 }))(Math.max(0, (timeline.things?.find((q) => q.id === l.id)?.height ?? 0) - 0.25) * 520 + (((timeline.things?.find((q) => q.id === l.id)?.height ?? 0) > 0.25) ? 60 : 0)); return { ...l, x: a.x + p.x, y: a.y + 4, lift: 4 - p.y + (l.on!.up ?? 0) }; }) } });
  pl0c = seated(pl0c);
  // whoever the world carries (water, a wall, a wave, nothing at all) is where the world has them: carry.ts
  const fps = timeline.fps || 30, world = (pl0c.shot as { world?: unknown }).world ? /* (and what they have in the mouth or on them goes up the stairs with them) */ seated(lensKit().carry(timeline, pl0c, frame / fps, durationInFrames / fps, (from + frame) / fps)) : pl0c;
  // who sits in a machine is where its seat is, and a told ride of a style with a lens is a machine on a road (world/kits/stage.ts)
  if ((world.shot.travel || (world.shot as { world?: { assemblies?: unknown[] } }).world?.assemblies?.length)) return { ...lensKit().boarded(timeline, world, p2, frame / fps, durationInFrames / fps, (from + frame) / fps, deep >= 2 ? undefined : (sec) => asked(timeline, scene, index, Math.round(sec * fps), durationInFrames, from)), links };
  return { pl: world, p2, links };
}
export type ShotFrame = ReturnType<typeof shotFrame>;
