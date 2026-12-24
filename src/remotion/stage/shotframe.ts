import type { Scene, SceneTimeline } from "../schema";
import { FLOOR, H, W } from "./catalog";
import type { Cam, Solved } from "./cam";
import type { LensFrame } from "./lensframe";
import { lensKit } from "./styles/figure/late";
import { DIM } from "./dims";
import { headOf, playScene, castAt, type ActorNow, type Play } from "./play";
import { footed, phase2Of, rideCtxOf, seatRiders } from "./phase2";
import { mountRiders } from "./mount";
import { linksForPlay } from "./grapple";
import { applyBinds } from "./bind";
import { liftComposed, withMarks } from "../character/stagewire";
import { danceActors } from "./dance";
import { capped, carrierExt, focusBox, frameFor, keepWhole, keyedBox, view, type Ext } from "./frame2d";
import { readSubject, subjectWhere, trackAt, trackBox } from "./subject";
import { setPoint } from "./grade";
import type { CamKey, Shot } from "./types";
import type { FaceBox } from "./screenfit";
import { aboard, fitted, rideSize, seatInside } from "./styles/figure/ride";
import { perform } from "./perform";
import { isNew } from "./quality";
import { pillions, toldFleet, toldRow } from "./styles/figure/told";
import { asides, gripped, stepped, type Aside } from "./aside";
import { backOff, bow, embrace, fitRow, sideStep, spread, tooHigh, withSpots, recipeFor, spotsOf } from "./styles/figure/where";

/** Somebody who is going up with a piece (or flying) as they were before it: the camera does not follow a lift. */
export const unlift = (a: ActorNow): ActorNow => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a);

/**
 * One frame of a 2D stage shot as the viewer sees it, before anything is drawn: who is where (seated on a ride,
 * footed on a moving set, astride an animal, bound to each other, in a dance) and the camera's picture of it.
 * Stage.tsx draws from this and scripts/check-overlap.ts measures it, so the check sees exactly what is drawn.
 */
export function shotFrame(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number, headK: number) {
  // a planned set-up: a real camera, solved for the whole cut (lensframe.ts, which comes with the style)
  const own = (timeline.staging?.shots[index] as Shot | undefined)?.cam?.some((k) => k.lens) ? lensed(timeline, scene, index, frame, durationInFrames, from, headK) : null; if (own) return own;
  const one = framed(timeline, scene, index, frame, durationInFrames, from, headK), held = !one.carrier && !one.pl.act.focus ? steady(timeline, scene, index, durationInFrames, from, headK)?.[frame] : undefined;
  return old(faced(held && held.s !== one.v.s ? framed(timeline, scene, index, frame, durationInFrames, from, headK, held) : one, timeline, scene, index, frame, durationInFrames, from));
}
/** what both cameras give: an old reel's is a crop of the drawn stage */
type More = { cam: Cam; solved: Solved; /** degrees in the room, 0 to the audience */ headingOf: (a: ActorNow) => number; /** how far from the stage's eye, room units */ depthOf: (a: ActorNow) => number; /** the flat picture of a planned set-up (Stage.tsx draws and writes by it); null: the crop */ lens: LensFrame | null };
const old = <T extends { v: Eye }>(q: T): T & More => { const cam: Cam = { kind: "crop", s: q.v.s, tx: q.v.tx, ty: q.v.ty }; return { ...q, cam, solved: { cam }, headingOf: (a) => a.face * 45, depthOf: (a) => (3000 * ((FLOOR + 222 - 400) / 3000) * 30) / Math.max(531, a.y - 400), lens: null }; };
/** the frame before any camera, for the solver: it looks at several of them, and the last few are kept */
const stands = new WeakMap<SceneTimeline, Map<string, ReturnType<typeof stood>>>();
function lensed(t: SceneTimeline, scene: Scene, index: number, frame: number, dur: number, from: number, headK: number) {
  const raw = (f: number) => { let m = stands.get(t); if (!m) stands.set(t, (m = new Map())); const k = `${index}|${dur}|${from}|${f}`; let q = m.get(k); if (!q) { if (m.size > 24) m.delete(m.keys().next().value!); m.set(k, (q = stood(t, scene, index, f, dur, from))); } return q; };
  const kit = lensKit();
  // people, what they hold and where they stand are those of the frame their pose began on (manner/clock.ts); the camera, the cut, the mouth and the world go on
  const at = (f: number) => { const now = raw(f), h = kit.heldIn(t, index, f, dur); if (h === f) return now; const was = raw(h), sp = now.pl.speaker; return { ...now, links: was.links, pl: { ...now.pl, actors: was.pl.actors, touch: was.pl.touch, act: { ...was.pl.act, shake: now.pl.act.shake, bursts: now.pl.act.bursts }, speaker: sp && (was.pl.actors.find((a) => a.who === sp.who) ?? sp) } }; };
  const now = at(frame), i = kit.lensKey(now.pl, scene); if (i < 0) return null;
  const q = kit.lensFrame(t, scene, index, i, frame, dur, from, headK, at, (s) => (s.p2.travel && s.p2.travelNow ? carrierExt(s.p2.travel) : null));
  return { pl: q.pl, p2: q.p2, links: q.links, camActors: q.camActors, rideCam: (k: CamKey) => k, carrier: null as Ext | null, board: false, v: q.v as ReturnType<typeof view>, toScreen: q.toScreen as (p: { x: number; y: number }, owner?: string | number | ActorNow) => { x: number; y: number }, faceOf: q.faceOf, faces: q.faces, still: q.pic.still, crown: q.crown, cam: q.cam, solved: q.solved, headingOf: q.headingOf, depthOf: q.depthOf, /** whole bodies as they act in this frame, round their feet */ drawn: q.drawn, lens: q.cam.kind === "lens" ? q : null as LensFrame | null };
}
/** Faces where they are drawn: the performance (perform.ts) leans and sways a body after the camera is set, and a bubble, a tail and an emote go by the head that is seen. */
function faced<T extends ReturnType<typeof framed>>(q: T, t: SceneTimeline, scene: Scene, index: number, frame: number, dur: number, from: number): T & { /** without the sway: words over the picture are placed by these, or they would rock with the body */ still?: FaceBox[] } {
  const sec = (from + frame) / (t.fps || 30), off = new Map<string, { x: number; y: number }>();
  for (const a of q.pl.actors) {
    if (!a.at || a.ride || a.thingPx || q.pl.actors.length > 8) continue; const r = recipeFor(t, a.who); if (!r) continue;
    try { const p = perform(a, q.pl, { timeline: t, scene, index, dur, bound: q.links.bodies[a.who]?.w ?? 0 }); if (p.life === a.life && Math.abs(p.pose.lean - a.pose.lean) < 1.5) continue; const at = spotsOf({ ...a, pose: p.pose, life: p.life }, r, sec).head, b = spotsOf(a, r, sec).head; off.set(a.who, { x: (at.x - b.x) * q.v.s, y: (at.y - b.y) * q.v.s }); } catch { /* as the camera has it */ }
  }
  if (!off.size) return q; const put = (f: FaceBox): FaceBox => { const o = off.get(f.who); return o ? { ...f, x: f.x + o.x, y: f.y + o.y } : f; };
  return { ...q, faceOf: (a: ActorNow) => put(q.faceOf(a)), faces: q.faces.map(put), still: q.faces };
}
type Eye = { s: number; tx: number; ty: number };
const eyes = new WeakMap<SceneTimeline, Map<string, (Eye | undefined)[] | null>>();
/**
 * How close the camera stands is decided by who fits in, and somebody who leans or lifts an arm for a moment may tip that
 * decision: the picture would jump back and return a few frames later. Between two cuts there is one decision: when it
 * changes on the way, the widest one holds from cut to cut. Null: nothing jumps in this scene (nearly always).
 */
function steady(t: SceneTimeline, scene: Scene, index: number, dur: number, from: number, headK: number): (Eye | undefined)[] | null {
  let m = eyes.get(t); if (!m) eyes.set(t, (m = new Map())); const key = `${index}|${dur}|${from}|${headK}`, had = m.get(key); if (had !== undefined) return had;
  const v: Eye[] = [], cam: CamKey[] = []; for (let f = 0; f < dur; f++) { const q = framed(t, scene, index, f, dur, from, headK); v.push(q.v); cam.push(q.pl.cam); }
  const same = (a: CamKey, b: CamKey) => a.t === b.t && a.size === b.size && a.on === b.on, out: (Eye | undefined)[] = []; let any = false;
  for (let a = 0; a < dur; ) {
    let b = a + 1; while (b < dur && same(cam[a], cam[b])) b++;
    const runs: [number, number][] = [[a, a + 1]]; for (let f = a + 1; f < b; f++) { if (Math.abs(v[f].s / v[f - 1].s - 1) > 0.04) runs.push([f, f + 1]); else runs[runs.length - 1][1] = f + 1; }
    if (runs.length > 1) {
      any = true; const low = Math.min(...runs.map(([x]) => v[x].s)), wide = runs.filter(([x]) => v[x].s < low * 1.04);
      for (let f = a; f < b; f++) { if (wide.some(([x, y]) => f >= x && f < y)) continue; const near = wide.flatMap(([x, y]) => [x, y - 1]).sort((p, q) => Math.abs(p - f) - Math.abs(q - f))[0]; out[f] = v[near]; }
    }
    a = b;
  }
  const r = any ? out : null; m.set(key, r); return r;
}
function aloneIn(pl: Play, template?: string): boolean {
  const { cam, shot } = pl, on = cam.on; if (cam.size !== "close" || !on || shot.binds?.length || shot.routine || (shot.say && shot.say !== on) || !pl.actors.some((a) => a.at && !a.thingPx && a.who === on)) return false;
  const i = shot.cam.findIndex((k) => k.t === cam.t && k.size === cam.size && k.on === on), next = shot.cam[i + 1]; if (i < 0 || (i > 0 && !shot.cam[i].cut) || (next && !next.cut)) return false;
  const t0 = cam.t, t1 = next?.t ?? 1, meets = (t: number, d: number) => t < t1 && t + d > t0 - 0.05, cast = new Set(pl.actors.map((a) => a.who));
  return !shot.steps?.some((s) => meets(s.t, s.d) && s.target && cast.has(s.target.split(".")[0])) && !shot.actions?.some((x) => meets(x.t, 0.15)) && !shot.actors?.[on]?.some((k) => k.at && k.t > 0 && meets(k.t, 0.2));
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
  // ───── Phase 2 (place, water, ride, moving set): only what the staging asks for; an old reel gets none of it ─────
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
function stood(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number) {
  const { row: { pl1, p2, links }, placed } = rowed(timeline, scene, index, frame, durationInFrames, from);
  // who weeps with something in their hand weeps into the other one: what they hold stays before them, to be seen
  const weeps = (a: ActorNow) => !!a.held && !a.thingPx && !!a.at && (a.act?.name === "cry" || a.act?.was === "cry"), inHand = !placed.some(weeps) ? placed : placed.map((a) => { const [u, l] = a.pose.armN, k = weeps(a) ? Math.max(0, Math.min(1, (l - 80) / 60)) : 0, r = k ? recipeFor(timeline, a.who) : undefined; if (!r) return a; const b = { ...a, pose: { ...a.pose, armN: [u + (16 - u) * k, l + (72 - l) * k] as [number, number] } }; return { ...b, at: spotsOf(b, r, (from + frame) / (timeline.fps || 30)) }; });
  const bowed = embrace(timeline, backOff(timeline, inHand, bow(timeline, inHand, pl1.touch, (from + frame) / (timeline.fps || 30)), pl1.touch), pl1.touch, (from + frame) / (timeline.fps || 30));
  const pl2: Play = bowed === pl1.actors ? pl1 : { ...pl1, actors: bowed };
  // what slips out of a hand falls from that hand as it is drawn, not from where a narrower body would have had it
  const pl0c: Play = !pl2.act.loose.some((l) => l.from) ? pl2 : { ...pl2, act: { ...pl2.act, loose: pl2.act.loose.map((l) => { const a = l.from ? pl2.actors.find((q) => q.who === l.from) : undefined; if (!a?.at) return l; const u = l.fell ?? 1; return { ...l, x: l.x + (a.x + a.at.hand.x - l.x) * (1 - u), lift: l.lift + (l.y - (a.y + a.at.hand.y) - 24 - (l.y - a.y + 300 * a.scale)) * (1 - u) * (1 + u) }; }) } };
  // whoever the world carries (water, a wall, a wave, nothing at all) is where the world has them: carry.ts
  const fps = timeline.fps || 30, world = isNew(timeline) && (pl0c.shot as { world?: unknown }).world ? lensKit().carry(timeline, pl0c, frame / fps, durationInFrames / fps, (from + frame) / fps) : pl0c;
  // who sits in a machine is where its seat is, and a told ride of a style with a lens is a machine on a road (world/kits/stage.ts)
  if (isNew(timeline) && (world.shot.travel || (world.shot as { world?: { assemblies?: unknown[] } }).world?.assemblies?.length)) return { ...lensKit().boarded(timeline, world, p2, frame / fps, durationInFrames / fps, (from + frame) / fps), links };
  return { pl: world, p2, links };
}
function framed(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number, headK: number, held?: Eye) {
  const { pl: pl0c, p2, links } = stood(timeline, scene, index, frame, durationInFrames, from);
  // a close look at one face, cut to: somebody beside them who would be cut down the middle is left out of that one picture
  // (as a film puts them out of the frame), unless they speak, touch or are touched
  // (settled by what the shot has written down for that framing, never by this frame's pose: nobody comes and goes while it stands)
  const solo = aloneIn(pl0c, timeline.template) && !p2.travel ? pl0c.cam.on! : null;
  const pl: Play = solo ? { ...pl0c, actors: pl0c.actors.filter((a) => a.who === solo || a.layer !== "floor" || a.y < 1450) } : pl0c;
  const { shot, layout, actors, speaker } = pl;

  // camera: cut to this scene's first framing, then move or cut between its keys
  // a lift carries people up and out of the picture: the camera stays where it was
  const camActors = actors.some((a) => a.lift) ? actors.map(unlift) : actors;
  // on a ride the set's pieces are not drawn: an insert on one looks at the whole ride instead
  const rideCam = (k: CamKey): CamKey => (p2.travel && k.size === "insert" ? { ...k, size: "wide" } : k);
  // the framing grammar (frame2d.ts): whole bodies, room around them, the vehicle whole on a ride
  const carrier = p2.travel && p2.travelNow ? carrierExt(p2.travel) : null;
  // a close look at somebody else while a line is said: the one who says it is in the picture too, not half of them at its edge
  const heard = (k: CamKey): CamKey => {
    // something handed over: both of them are in the picture, not a hand with an umbrella coming in at its edge
    if ((k.size === "close" || k.size === "medium") && !carrier && k.on && shot.actions?.some((x) => x.kind === "give" && x.to && (x.who === k.on || x.to === k.on) && [x.who, x.to].every((w) => camActors.some((a) => a.who === w && a.at && !a.spot.startsWith("off"))))) return { ...k, size: "two" };
    if (k.size !== "close" || carrier || !k.on || !camActors.some((a) => a.at && a.who === k.on)) return k;
    if (shot.say && k.on !== shot.say && camActors.some((a) => a.who === shot.say && !a.spot.startsWith("off"))) return { ...k, size: "two" };
    // (nor somebody beside a close one cut down the middle, with no room left over the head for the words: a step back)
    const b = frameFor(k, camActors, layout.marks, headK), hw = (b.h * W) / H / 2; return camActors.some((a) => a.at && a.who !== k.on && a.layer === "floor" && a.x + a.at.box.r * 0.8 > b.cx - hw && a.x + a.at.box.l * 0.8 < b.cx + hw) ? { ...k, size: "medium" } : k;
  };
  let box = keyedBox(pl, camActors, headK, carrier, (k) => heard(rideCam(k)));
  // Phase 4 (A16e): a tracked subject: the camera follows it with lag and lead room, and keeps it in the frame
  const subject = shot.subject ? readSubject(shot.subject) : null;
  if (subject && !scene.visual) {
    try { box = trackBox(box, trackAt(subject, subjectWhere(timeline, index, subject.id, castAt), frame, timeline.fps || 30), subject); } catch { /* the shot's own framing */ }
  }
  // something is happening: the picture holds whoever does it and what it is done to, whatever the shot was
  if (!subject) box = focusBox(box, pl.act.focus);
  // an explainer scene shows a board in the top half: the people play below it, and the line is captioned
  const board = !!scene.visual;
  if (board) { const who = speaker ?? actors[0]; box = who ? frameFor({ t: 0, size: "medium", on: who.who }, camActors, layout.marks, headK) : box; box = { ...box, h: Math.min(1920, box.h * 1.45) }; }
  // no push, focus or camera move tightens a framing past its size
  const v0 = board ? view(box, 0.8) : view(keepWhole(capped(box, heard(rideCam(pl.cam)).size, pl.camFrom ? heard(rideCam(pl.camFrom)).size : null, pl.glide), heard(rideCam(pl.cam)).size, camActors, headK, carrier));
  const v = held ? { ...v0, ...held } : board || carrier || subject ? v0 : { ...v0, tx: v0.tx + sideStep(v0, camActors, rideCam(pl.cam).on) };
  // a point on the set is carried by the set transform first (identity when the set holds still)
  const toScreen = (p0: { x: number; y: number }, _owner?: string | number | ActorNow) => { const p = setPoint(pl.set, p0); return { x: p.x * v.s + v.tx, y: p.y * v.s + v.ty }; };
  /** an actor's head on screen and its radius */
  const faceOf = (a: ActorNow): FaceBox => { const c = toScreen(headOf(a)); return { who: a.who, x: c.x, y: c.y, r: (a.at ? a.at.r : a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * headK) * v.s }; };
  /** every face in the picture (somebody standing outside a window is not) */
  const faces = actors.filter((a) => !a.spot.endsWith(".outside") && a.variant !== "none" && a.variant !== "hidden").map(faceOf).filter((f) => f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H + f.r);
  /** the top of the tallest body in the picture, for a style whose bodies come from recipes */
  const tops = actors.filter((a) => a.at && !a.spot.startsWith("off") && faces.some((f) => f.who === a.who)).map((a) => toScreen({ x: a.x, y: a.y + a.at!.box.t }).y), crown = tops.length ? Math.min(...tops) : undefined;
  return { pl, p2, links, camActors, rideCam, carrier, board, v, toScreen, faceOf, faces, crown };
}
export type ShotFrame = ReturnType<typeof shotFrame>;
