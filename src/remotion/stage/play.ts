import type { Character, Scene, SceneTimeline, Thing } from "../schema";
// from meta (not utils): utils imports remotion, which must not load on the server (the sound plan reads the contact bus)
import { computeTimelineMeta } from "../meta";
import { layoutSet, type Layout, type Placed, type SetPlan, type Spot } from "./catalog";
import { heightOf } from "./look";
import { MOODS, POSES, blendPose, figureOf, solve, walkPose, type Held, type Mood, type Pose, type PoseName } from "./rig";
import type { Figure, Gait } from "../character/body/types";
import { dimsOf, solveFig } from "../character/body/proportions";
import { gaitFor, gaitPhase, gaitPose } from "../character/body/gait";
import { playActions, type Lift } from "./action";
import type { ActorKey, CamKey, Register, Shot, Staging, Vec3 } from "./types";
import { curvesAt, curvesFor, valueAt } from "./curves";
import { rand, shotSeed, shotSeedKey } from "./seed";
import { setAt } from "./setmotion";
import { viewOf, viewStateAt } from "./views";
import { toneAt } from "./tone";
import { eraAt } from "./eras";
import { minorsOf } from "./contract";
import { camMoveAt } from "./camera2";
import { busyArm, dimsFor, fitRide, rigFor } from "./ride";
import type { RideRig } from "./ride";
import { contactsFor, contactsNear } from "./contact";

/**
 * Plays a staging: for one frame of one scene, where everybody is, what pose they are in, what every set
 * piece is doing, which camera framing is live and who is talking. Pure numbers, no drawing: the 2D stage and
 * the 3D stage both draw from this, so a direction plays the same in every art style.
 */
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const SCREENS = ["#8fe3ff", "#ff9ec4", "#ffe08a", "#a5f0b0", "#c9b3ff"];
export const DEFAULT_CHAR = (id: string): Character => ({ id, name: id, gender: "male", age: "adult", skin: "#d9a77e", hair: "short", hairColor: "#1f1612", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#3b3f52", outer: null, extras: [], build: "average", voice: "" }) as unknown as Character;

const thingCache = new WeakMap<object, Map<string, Thing>>();
function thingsOf(t: SceneTimeline): Map<string, Thing> {
  const key = t.things ?? t;
  let m = thingCache.get(key);
  if (!m) { m = new Map((t.things ?? []).map((x) => [x.id, x])); thingCache.set(key, m); }
  return m;
}
const layoutCache = new WeakMap<object, Layout>();
function layoutOf(plan: SetPlan, things: Map<string, Thing>, builds: SceneTimeline["builds"]): Layout {
  let l = layoutCache.get(plan);
  if (!l) { l = layoutSet(plan, Object.fromEntries([...things].map(([id, t]) => [id, t.height ?? 1])), builds ?? []); layoutCache.set(plan, l); }
  return l;
}

// ───────────── actors ─────────────
export type ActorNow = { who: string; x: number; y: number; scale: number; layer: string; clip?: Spot["clip"]; thingPx?: number; face: 1 | -1; pose: Pose; mood: Mood; held: Held | string; emote: string | null; emoteAge: number; look: [number, number]; spot: string; from: string | null; moveT: number; walking: boolean;
  /** going up with a piece that takes off, or flying up by themselves: already added to x and y */
  lift?: Lift & { piece?: string };
  /** contract v2, views: drawn as this variant in the main view (a shadow, a double); moved by somebody else */
  variant?: string; controlledBy?: string;
  /** contract v2, curves and keys: numbers a renderer may use (scale, dx and dy are already applied to x, y and scale) */
  tune?: { alpha?: number; rot?: number; age?: number; depth?: number; swim?: boolean; float?: boolean; on?: string };
  /** Phase 3: the composed body this actor is drawn as (character/body), present only when the character carries one */
  fig?: Figure;
  /** Phase 3: while a composed body walks, its gait, the stage px it covers per frame and where it is in the cycle */
  stride?: { gait: Gait; vx: number; phase: number };
  /** riding: the seat's handlebar, pedals and saddle in this body's own frame (ride.ts); the pose is fitted to it last */
  ride?: RideRig;
  /** a designed character's own height (1 an average grown-up), already in `scale`: a seat that sets the scale keeps it */
  tall?: number;
  /** Toon World: where the 3D stage has seated them on a ride (world units), for the camera; absent on the 2D stage */
  pos3?: { x: number; y: number; z: number } };

/** the newest value of a v2 field on an actor's keys up to global frame g */
function latest<K extends "scale" | "age" | "depth" | "swim" | "float" | "on">(keys: readonly (ActorKey & { f: number })[], g: number, k: K): ActorKey[K] | undefined {
  let v: ActorKey[K] | undefined;
  for (const key of keys) { if (key.f > g) break; if (key[k] !== undefined) v = key[k]; }
  return v;
}
/** the hour a set's light stands for, when a shot gives no time of day */
const HOUR_OF: Record<string, number> = { day: 12, evening: 18, night: 23, lit: 21 };

/** Where an actor is and what they are doing at a global frame, from every key up to it. */
export function actorAt(who: string, keys: (ActorKey & { f: number })[], g: number, spots: Layout["spots"], fig?: Figure | null): ActorNow | null {
  let spot: string | null = null, fromSpot: string | null = null, poseName: PoseName = "stand", prevPose: PoseName = "stand", mood: Mood = "neutral", face: 1 | -1 = 1, held: Held | string = null, emote: string | null = null, emoteAt = 0, look: [number, number] = [0, 0];
  let move: { from: { x: number; y: number; scale: number }; to: { x: number; y: number; scale: number }; f0: number; f1: number; walk: boolean } | null = null;
  let poseAt = -999;
  const where = (f: number) => {
    if (!move) return null;
    const t = move.f1 > move.f0 ? clamp((f - move.f0) / (move.f1 - move.f0)) : 1;
    const e = move.walk ? t : easeInOut(t);
    // a walk up onto something high (a rickshaw's saddle or bench, a stage) goes along the ground first and climbs at
    // the end, instead of rising through the air in a straight line over whatever is in between
    const up = move.walk && move.to.y < move.from.y - 150;
    const ey = up ? (t < 0.75 ? (t / 0.75) * 0.35 : 0.35 + ((t - 0.75) / 0.25) * 0.65) : e;
    return { x: mix(move.from.x, move.to.x, e), y: mix(move.from.y, move.to.y, ey), scale: mix(move.from.scale, move.to.scale, ey), t };
  };
  for (const k of keys) {
    if (k.f > g) break;
    if (k.mood && (MOODS as readonly string[]).includes(k.mood)) mood = k.mood;
    if (k.face) face = k.face;
    if (k.hold !== undefined) held = k.hold;
    if (k.emote !== undefined) { emote = k.emote; emoteAt = k.f; }
    if (k.look) look = k.look;
    let arrive = k.f;
    if (k.at !== undefined && k.at !== spot) {
      if (k.at === "off") { spot = null; move = null; continue; }
      const s = spots[k.at];
      if (!s) continue;
      const to = { x: s.x, y: s.y, scale: s.scale };
      const from = spot ? where(k.f) ?? to : to;
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      const dur = !spot ? 0 : k.walk ? Math.max(10, dist / 11) : 11;
      move = { from, to, f0: k.f, f1: k.f + dur, walk: !!k.walk && !!spot };
      if (move.walk) { arrive = move.f1; if (Math.abs(to.x - from.x) > 20 && g < move.f1) face = to.x > from.x ? 1 : -1; }
      fromSpot = spot;
      spot = k.at;
    }
    if (k.pose && k.pose !== poseName && Object.hasOwn(POSES, k.pose)) { prevPose = poseName; poseName = k.pose; poseAt = arrive; }
  }
  if (!spot || !move) return null;
  const p = where(g)!;
  const dest = spots[spot], src = fromSpot ? spots[fromSpot] : undefined;
  const arrived = p.t >= 1;
  // a seat or a bed faces one way
  if (arrived && dest.face) face = dest.face;
  let pose: Pose;
  let stride: ActorNow["stride"];
  if (move.walk && !arrived && fig) {
    // a composed body walks its own gait (a child bounces, an old man shuffles, a saree shortens the step); the
    // time the walk takes is the same as anybody's, so footfalls and contacts keep their frames
    const dist = Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y);
    const gait = gaitFor(fig, mood), phase = gaitPhase(gait, p.t * dist, dimsOf(fig), fig);
    pose = blendPose(POSES[prevPose] ?? POSES.stand, gaitPose(gait, phase, fig), clamp((g - move.f0) / 5));
    stride = { gait, vx: dist / Math.max(1, move.f1 - move.f0), phase };
  } else if (move.walk && !arrived) {
    const dist = Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y);
    pose = blendPose(POSES[prevPose] ?? POSES.stand, walkPose(p.t * (dist / 150)), clamp((g - move.f0) / 5));
  } else {
    const t = clamp((g - poseAt) / 11);
    const from = move.walk && poseAt === move.f1 ? walkPose(0) : POSES[prevPose] ?? POSES.stand;
    pose = t >= 1 ? POSES[poseName] : blendPose(from, POSES[poseName], easeBack(t));
  }
  // a living body: breath, and a little weight shift
  const br = Math.sin(g / 13 + who.length);
  pose = { ...pose, lean: pose.lean + br * 0.7, head: pose.head + Math.sin(g / 21 + who.length * 2) * 1.4, armN: [pose.armN[0] + br * 1.2, pose.armN[1] + br * 1.6], armF: [pose.armF[0] - br * 1.2, pose.armF[1] - br * 1.4] };
  // on the way between a piece and the open floor an actor is on the floor; inside one piece they stay in it
  const same = !src || src.layer === dest.layer;
  const layer = arrived || same ? dest.layer : "floor";
  const clip = arrived ? dest.clip : same && src?.clip && dest.clip ? dest.clip : !same ? undefined : dest.clip;
  const out: ActorNow = { who, x: p.x, y: p.y, scale: p.scale, layer, clip, face, pose, mood, held, emote: emote && g - emoteAt < 48 ? emote : null, emoteAge: g - emoteAt, look, spot, from: fromSpot, moveT: p.t, walking: move.walk && !arrived };
  if (fig) { out.fig = fig; if (stride) out.stride = stride; }
  return out;
}

/** the joints of an actor's pose, on their own body's lengths (a composed child's head is lower than a grown-up's) */
const jointsOf = (a: ActorNow) => (a.fig ? solveFig(a.pose, dimsOf(a.fig)) : solve(a.pose));
export const headOf = (a: ActorNow) => { if (a.thingPx) return { x: a.x, y: a.y - a.thingPx * 0.72 }; const s = jointsOf(a); return { x: a.x + s.head.x * a.face * a.scale, y: a.y + s.head.y * a.scale }; };
export const pointOf = (a: ActorNow, key: "haN" | "hip" | "chest") => { if (a.thingPx) return { x: a.x, y: a.y - a.thingPx * 0.36 }; const s = jointsOf(a); return { x: a.x + s[key].x * a.face * a.scale, y: a.y + s[key].y * a.scale }; };


/**
 * Somebody who has arrived on a driver's seat (a rickshaw's saddle): their pose is fitted to it, the hip on the saddle,
 * feet on the pedals and hands on the handlebar (ride.ts). A seated act keeps its near arm (a wave); anybody walking
 * there or lying down is left as they are.
 */
function onRide(a: ActorNow, sp: Spot | undefined, fig: Figure | null): ActorNow {
  if (!sp?.ride || a.walking || a.moveT < 1 || a.lift || a.pose.lean < -45) return a;
  try {
    const face = (sp.face ?? a.face) as 1 | -1;
    const ride = { ...rigFor(sp.ride, { x: sp.x, y: sp.y }, face, { x: a.x, y: a.y }, a.scale, a.face, 0), keepNear: busyArm(a.pose) };
    return { ...a, ride, pose: fitRide(a.pose, ride, dimsFor(fig)) };
  } catch { return a; }
}

/**
 * Nobody's head hides behind somebody else's: a person standing in the back row straight behind somebody in front
 * (an onlooker put behind the lead, somebody in front of the puller on a parked rickshaw, two put on one spot) steps
 * aside, away from the other, just far enough that both faces show. Whoever stands on the open floor further back
 * moves; somebody seated on a piece never does (the one standing in front of them moves instead). The step fades
 * out while either of them is in the middle of a walk, so nobody jumps.
 */
export function makeRoom(actors: ActorNow[]): ActorNow[] {
  const people = actors.filter((a) => !a.lift && !a.thingPx && !a.spot.startsWith("off") && !a.spot.endsWith(".outside"));
  if (people.length < 2) return actors;
  const movable = (a: ActorNow) => a.layer === "floor" && (!a.spot.includes(".") || /\.(front|behind)$/.test(a.spot));
  const settled = (a: ActorNow) => (a.walking ? clamp((Math.abs(a.moveT - 0.5) - 0.35) / 0.15) : 1);
  const dx = new Map<string, number>(people.map((a) => [a.who, 0]));
  const headNow = (a: ActorNow) => { const h = headOf(a); return { x: h.x + dx.get(a.who)!, y: h.y }; };
  /** how much a head at x (for person m) would overlap everybody else's */
  const clash = (m: ActorNow, x: number) => {
    const hy = headOf(m).y;
    let n = 0;
    for (const o of people) { if (o === m || Math.abs(o.y - m.y) > 420) continue; const ho = headNow(o), rr = DIM_HEAD * (m.scale + o.scale) * 1.05; if (Math.abs(ho.y - hy) < rr) n += Math.max(0, rr - Math.abs(ho.x - x)) * settled(o); }
    return n + (x < 90 ? 90 - x : x > 990 ? x - 990 : 0) * 2;
  };
  // a few passes, each settling one clash at a time against where everybody already is, so two people moving out of
  // one clash never walk into each other
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      const p = people[i], q = people[j];
      const w = Math.min(settled(p), settled(q));
      if (w <= 0 || Math.abs(p.y - q.y) > 420) continue;
      const hp = headNow(p), hq = headNow(q), rr = DIM_HEAD * (p.scale + q.scale) * 1.05;
      if (Math.abs(hp.y - hq.y) > rr) continue;
      const gap = Math.abs(hp.x - hq.x);
      if (gap >= rr - 1) continue;
      // the one further back moves when they stand on the floor, else the one in front (either, when that one has
      // no room); a step aside, never a walk across the stage: at most about a body's width
      const first = Math.abs(p.y - q.y) <= 40 ? (movable(q) ? q : p) : p.y < q.y ? (movable(p) ? p : q) : movable(q) ? q : p;
      const tryStep = (m: ActorNow) => {
        if (!movable(m)) return null;
        const o = m === p ? q : p, hm = headNow(m), ho = headNow(o);
        const away = hm.x !== ho.x ? Math.sign(hm.x - ho.x) : m.x < 540 ? -1 : 1, cap = 190 * m.scale;
        // to whichever side of the other is clear (away from them first)
        const opts = [away, -away].map((sd) => clamp(ho.x + sd * rr - (hm.x - dx.get(m.who)!), -cap, cap));
        const pick = opts.map((d) => ({ d, c: clash(m, headOf(m).x + d) })).sort((x, y) => x.c - y.c || Math.abs(x.d) - Math.abs(y.d))[0];
        // a crowded row with no room anywhere: stay (stepping into the next head is no better)
        return pick.c <= clash(m, hm.x) * 0.6 && Math.abs(pick.d * w - dx.get(m.who)!) >= 0.5 ? { m, d: pick.d } : null;
      };
      const step = tryStep(first) ?? tryStep(first === p ? q : p);
      if (!step) continue;
      // the full step, scaled by how settled both are (so the step grows and fades with their walks)
      dx.set(step.m.who, step.d * w);
      moved = true;
    }
    if (!moved) break;
  }
  if (![...dx.values()].some((d) => Math.abs(d) > 0.5)) return actors;
  return actors.map((a) => (dx.get(a.who) ? { ...a, x: clamp(a.x + dx.get(a.who)!, 70, 1010) } : a));
}
const DIM_HEAD = 74;

/** how far upstage (stage px at scale 1) a walker steps to pass behind somebody, and how much smaller they get there */
export const PASS_UP = 170, PASS_SHRINK = 0.1;
/**
 * Nobody walks through anybody. A walk across the floor that passes somebody standing (or walking slower, or going
 * the other way) on about the same line bends upstage around them: the walker steps back and a little smaller
 * as they near the other, passes behind (the stage draws the nearer one in front), and comes back down to the
 * line after. The bend grows and dies with the distance between the two and is nothing at either end of the
 * walk, so the walk starts and ends on its spots. Two walkers crossing: the one further upstage, else the one
 * named later, goes behind.
 */
export function passBehind(actors: ActorNow[], spots: Layout["spots"]): ActorNow[] {
  const walkers = actors.filter((a) => a.walking && a.layer === "floor" && !a.lift);
  if (!walkers.length || actors.length < 2) return actors;
  const bent = new Map<string, number>();
  for (const a of walkers) {
    const src = a.from ? spots[a.from] : undefined, dest = spots[a.spot];
    if (!src || !dest) continue;
    const lo = Math.min(src.x, dest.x), hi = Math.max(src.x, dest.x);
    if (hi - lo < 120) continue;
    let up = 0;
    for (const o of actors) {
      if (o === a || o.layer !== "floor" || o.lift || o.thingPx && o.thingPx < 260) continue;
      // two walkers: one of them goes behind
      if (o.walking && walkers.includes(o)) {
        const oy = o.y, ay = a.y;
        if (Math.abs(oy - ay) < 1 ? o.who > a.who : oy < ay) continue;
      }
      if (Math.abs(o.y - a.y) > 90 * Math.max(a.scale, o.scale)) continue;
      // only somebody the walk goes past, not somebody standing at either end of it
      if (o.x <= lo + 60 || o.x >= hi - 60) continue;
      const reach = (o.thingPx ? o.thingPx * 0.45 : 150 * o.scale) + 150 * a.scale;
      const near = clamp(1 - Math.abs(a.x - o.x) / reach);
      up = Math.max(up, near * near * (3 - 2 * near));
    }
    // nothing at either end of the walk
    const ends = clamp(Math.min(a.moveT, 1 - a.moveT) / 0.12);
    if (up * ends > 0.001) bent.set(a.who, up * ends);
  }
  if (!bent.size) return actors;
  return actors.map((a) => {
    const k = bent.get(a.who);
    return k ? { ...a, y: a.y - PASS_UP * a.scale * k, scale: a.scale * (1 - PASS_SHRINK * k) } : a;
  });
}

export type Play = ReturnType<typeof playScene>;
/**
 * Who is where at global frame g in shot `index`, before any action pulls them about: the set, its layout, the
 * scene timing, the run of shots in this place and every actor's keys. playScene draws from it, and the contact
 * bus (contact.ts) asks it where the people stand at the frame an action happens.
 */
export function castAt(timeline: SceneTimeline, index: number, g: number) {
  const staging = timeline.staging as Staging;
  const shot: Shot = staging.shots[index] ?? { cam: [{ t: 0, size: "wide" }] };
  const setIdx = shot.set ?? 0;
  const plan = staging.sets[setIdx] ?? staging.sets[0];
  const things = thingsOf(timeline);
  const layout = layoutOf(plan, things, timeline.builds);
  const meta = computeTimelineMeta(timeline, null);
  const starts: number[] = [];
  meta.sceneFrames.reduce((acc, n, i) => { starts[i] = acc; return acc + n; }, 0);
  // the run of scenes that play in this place without leaving it
  let first = index;
  while (first > 0 && (staging.shots[first - 1]?.set ?? 0) === setIdx) first--;
  const run = staging.shots.map((sh, i) => ({ sh, i })).filter(({ i }) => i >= first && (staging.shots.slice(first, i + 1).every((s) => (s.set ?? 0) === setIdx)));


  // actors
  const ids = [...new Set(run.flatMap(({ sh }) => Object.keys(sh.actors ?? {})))];
  const keysOf = new Map(ids.map((who) => [who, run.flatMap(({ sh, i }) => (sh.actors?.[who] ?? []).map((k) => ({ ...k, f: Math.round(starts[i] + k.t * meta.sceneFrames[i]) }))).sort((a, b) => a.f - b.f)]));
  const actors0 = ids.map((who) => {
    const keys = keysOf.get(who)!;
    const char = (timeline.characters ?? []).find((c) => c.id === who);
    const th = things.get(who);
    // Phase 3: a character with a composed body walks its own gait; its proportions already carry its height
    const fig = !th && char ? figureOf({ char }) : null;
    const a = actorAt(who, keys, g, layout.spots, fig);
    // a designed thing (a ghost, a goat) can act too: it takes spots, moves and speaks, drawn from its parts
    if (a && th) return { ...a, thingPx: Math.min(780, (th.height ?? 1) * 600) };
    // a designed character has its own height: a child is small wherever it stands, sits or lies
    const tall = a && !fig ? heightOf(char) : 1;
    const b = a && tall !== 1 ? { ...a, scale: a.scale * tall, tall } : a;
    return b ? onRide(b, layout.spots[b.spot], fig) : b;
  }).filter((a): a is ActorNow => !!a);
  return { staging, shot, setIdx, plan, things, layout, meta, starts, run, keysOf, actors0: passBehind(actors0, layout.spots) };
}

export function playScene(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number) {
  const g = from + frame;
  const { staging, shot, setIdx, plan, things, layout, meta, starts, run, keysOf, actors0 } = castAt(timeline, index, g);

  const dark = plan.light === "night";
  const night = dark || plan.light === "lit";

  // contract v2: the shot's seed (keyed only on its seedKey) and its curves at this moment of the shot
  const shotT = durationInFrames > 0 ? clamp(frame / durationInFrames) : 0;
  const seedKey = shotSeedKey(staging, index), seed = shotSeed(staging, index);
  const curves = curvesAt(shot.curves, shotT);

  // what happens: actions from every scene played in this place so far (a can knocked down stays down)
  const acts = run.flatMap(({ sh, i }) => (sh.actions ?? []).map((ac) => ({ ...ac, f: Math.round(starts[i] + ac.t * meta.sceneFrames[i]), end: starts[i] + meta.sceneFrames[i] })));
  /** pieces something is aimed at: they must stay in view, in front of the people watching */
  const targets = new Set(acts.filter((a) => a.kind !== "lift").map((a) => a.to).filter((x): x is string => !!x && layout.placed.some((p) => p.id === x)));
  const act = playActions(acts, g, actors0.map((a) => ({ who: a.who, x: a.x, y: a.y, scale: a.scale, face: a.face })), layout, (id) => things.get(id)?.height ?? 0.3, (id) => things.get(id)?.motion === "float");
  // an action pulls its people into the wind-up, the strike, the stagger, and moves things between hands
  const acted: ActorNow[] = actors0.map((a) => {
    const pz = act.pose[a.who], held = a.who in act.held ? act.held[a.who] : acts.length && typeof a.held === "string" && act.loose.some((l) => l.id === a.held) ? null : a.held;
    const pose = pz && Object.hasOwn(POSES, pz.name) && pz.w > 0.01 ? blendPose(a.pose, POSES[pz.name], Math.min(1, pz.w)) : a.pose;
    const out = { ...a, pose, held, face: pz?.face && pz.w > 0.3 ? pz.face : a.face, x: a.x + (act.stagger[a.who] ?? 0) };
    // whoever sits or stands on a piece that takes off goes up with it; a person can fly up by themselves
    const piece = a.spot.includes(".") ? a.spot.split(".")[0] : undefined;
    const l = piece && act.lifted[piece] && a.moveT >= 1 ? { ...act.lifted[piece], piece } : act.flying[a.who];
    return l ? { ...out, x: out.x + l.dx, y: out.y - l.dy, clip: undefined, lift: l } : out;
  });
  // somebody in the back row whose head the one in front (or their lean) would hide steps aside
  const actors = makeRoom(acted);

  // what each piece is doing: every value eases to its newest key
  const stateOf = (p: Placed): Record<string, number> => {
    const st: Record<string, number> = { open: 0, knock: 0, on: 0, value: p.kind === "clock" ? (night ? 130 : 615) : 0 };
    for (const n of ["open", "knock", "on", "value"] as const) {
      run.forEach(({ sh, i }) => (sh.setKeys ?? []).forEach((k) => {
        if (k.piece !== p.id || k[n] === undefined) return;
        const f0 = starts[i] + k.t * meta.sceneFrames[i];
        if (g < f0) return;
        const over = Math.max(1, (k.over ?? 0.3) * timeline.fps);
        st[n] = mix(st[n], k[n]!, n === "value" ? clamp((g - f0) / over) : easeInOut(clamp((g - f0) / over)));
      }));
    }
    // a bed's blanket covers whoever lies in it and is thrown back when they get up
    st.blanket = Math.max(0, ...actors.map((a) => (a.spot === `${p.id}.lie` ? a.moveT : a.from === `${p.id}.lie` ? 1 - a.moveT : 0)));
    return st;
  };
  // a curve on a piece sets that parameter outright (open, value, fill, burn ...)
  const pieces = layout.placed.map((p) => { const st = stateOf(p); const cv = shot.curves ? curvesFor(curves, p.id) : null; return { p, st: cv && Object.keys(cv).length ? { ...st, ...cv } : st }; });

  // camera: this scene's live framing, and the one it came from when it glides
  const cams: CamKey[] = shot.cam.length ? shot.cam : [{ t: 0, size: "wide" }];
  let ci = 0;
  cams.forEach((c, i) => { if (frame >= c.t * durationInFrames) ci = i; });
  const glide = ci > 0 && !cams[ci].cut ? easeInOut(clamp((frame - cams[ci].t * durationInFrames) / 16)) : 1;
  // a push curve on the shot replaces the camera's slow push-in; with none written a wide holds still and the
  // others lean in only a little (the frame is tall and narrow: an always-on push crowded every shot)
  const PUSH_DEFAULT = cams[ci].size === "wide" ? 0 : cams[ci].size === "two" ? 0.02 : 0.03;
  const push = curves["shot.push"] !== undefined ? 1 + curves["shot.push"] : 1 + (cams[ci].push ?? PUSH_DEFAULT) * (frame / durationInFrames);

  // contract v2, camera moves (camera2.ts): a move resolves into the push, the framing glide and the shake both
  // stages already draw; what they have no channel for (offset, roll, blur) is `camMove.post`, applied by MainVideo.
  // A shot with no move gives null here and every number above stands exactly as it was.
  const camMove = camMoveAt(cams, ci, frame, durationInFrames, seed, timeline.fps || 30, actors.map((a) => a.who));
  let cam = cams[ci], camFrom: CamKey | null = ci > 0 ? cams[ci - 1] : null, glideNow = glide, pushNow = push;
  if (camMove) {
    pushNow = push * camMove.zoom;
    if (camMove.arriveFrom && glide < 1) camFrom = camMove.arriveFrom;
    else if (camMove.framing && glide >= 1) { camFrom = camMove.framing.from; cam = camMove.framing.to; glideNow = camMove.framing.glide; }
  }

  // speech
  const speaker = shot.say ? actors.find((a) => a.who === shot.say) : undefined;
  const audio = (scene.audioDurationSec ?? durationInFrames / timeline.fps) * timeline.fps;
  const talking = frame > 3 && frame < audio;
  const talk = talking && Math.sin(frame * 0.33) > -0.7 ? 0.3 + 0.7 * Math.abs(Math.sin(frame * 0.8)) : 0;
  const screen = SCREENS[Math.floor(g / 22) % SCREENS.length];
  // an impact shakes the picture: it flips sign every frame and dies away over 7 frames
  let shake = act.shake;
  for (const t of [...(shot.shakes ?? []), ...(shot.fx ?? []).map((x) => x.t)]) { const d = frame - Math.round(t * durationInFrames); if (d >= 0 && d < 7) shake = (d % 2 ? -1 : 1) * (1 - d / 7); }
  if (camMove?.shake && !shake) shake = camMove.shake;
  // a new place dips in from black; the hook ends on a short white flash
  const prevSet = index > 0 ? staging.shots[index - 1]?.set ?? 0 : setIdx;
  const dip = prevSet !== setIdx && frame < 7 ? 1 - frame / 7 : 0;
  const flash = index === 1 && frame < 4 ? [0.85, 0.6, 0.35, 0.15][frame] : 0;

  // ───── contract v2 ─────
  // per-actor numbers (keys and curves) and who the main camera sees: an actor not visible in this view is
  // moved to `hidden` (still physically there: actions and blankets count them), so renderers simply skip it
  const view = viewOf(cams[ci]);
  const shown: ActorNow[] = [], hidden: ActorNow[] = [];
  for (const a of actors) {
    const keys = keysOf.get(a.who) ?? [];
    const cv = shot.curves ? curvesFor(curves, a.who) : {};
    const k = latest(keys, g, "scale");
    const scale = (typeof k === "number" ? k : 1) * (cv.scale ?? 1);
    const age = cv.age ?? latest(keys, g, "age"), depth = cv.depth ?? latest(keys, g, "depth"), swim = latest(keys, g, "swim"), float = latest(keys, g, "float"), on = latest(keys, g, "on");
    const tune = { ...(cv.alpha !== undefined ? { alpha: cv.alpha } : {}), ...(cv.rot !== undefined ? { rot: cv.rot } : {}), ...(age !== undefined ? { age } : {}), ...(depth !== undefined ? { depth } : {}), ...(swim !== undefined ? { swim } : {}), ...(float !== undefined ? { float } : {}), ...(on !== undefined ? { on } : {}) };
    const vs = viewStateAt(keys, g, view);
    let b = a;
    if (scale !== 1 || cv.dx || cv.dy) b = { ...b, scale: b.scale * scale, x: b.x + (cv.dx ?? 0), y: b.y + (cv.dy ?? 0) };
    if (Object.keys(tune).length) b = { ...b, tune };
    if (vs.variant || vs.controlledBy) b = { ...b, ...(vs.variant ? { variant: vs.variant } : {}), ...(vs.controlledBy ? { controlledBy: vs.controlledBy } : {}) };
    (vs.visible ? shown : hidden).push(b);
  }
  // the set is the root of the scene: its transform this frame (identity with no setMotion)
  const sec = durationInFrames / (timeline.fps || 30);
  const set = setAt(shot.setMotion, shotT, sec, seed, shot.curves ? curvesFor(curves, "set") : {});
  // numbers that may be curves: time of day, weather, water
  const timeOfDay = curves["shot.timeOfDay"] ?? valueAt(shot.timeOfDay, shotT, HOUR_OF[plan.light] ?? 12);
  const weatherIntensity = clamp(curves["shot.weatherIntensity"] ?? valueAt(shot.weatherIntensity, shotT, shot.weather ? 1 : 0));
  const waterLevel = curves["shot.waterLevel"] ?? (shot.water ? clamp(valueAt(shot.water.level, shotT, 0)) : null);
  // the era and the tone of this shot (locks from the era and from any child on screen)
  const era = eraAt(staging.eras, index, shotT);
  const minors = minorsOf(timeline.characters, staging.cast);
  const prevRegisters: Register[] = Array.isArray(staging.tone?.tags) && staging.tone!.tags.includes("tragedy") ? staging.shots.slice(0, index).map((_, j) => toneAt(staging.tone, j, eraAt(staging.eras, j).era).register) : [];
  const tone = toneAt(staging.tone, index, era.era, actors.some((a) => minors.has(a.who)), prevRegisters);
  // gravity: its direction now (each key holds until the next); "set_down" is the set's own floor
  const isVec = (v: unknown): v is Vec3 => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  const gr = shot.gravity && typeof shot.gravity === "object" ? shot.gravity : undefined;
  const gk = (Array.isArray(gr?.keys) ? gr!.keys : []).filter((k) => k && k.t <= shotT && isVec(k.dir)).pop();
  const gravity: Vec3 | "set_down" = gk?.dir ?? (gr?.dir === "set_down" || isVec(gr?.dir) ? gr!.dir : [0, -1, 0]);
  return { act, targets, shake, dip, flash, g, staging, shot, plan, layout, things, actors: shown, pieces, dark, night, cam, camFrom, glide: glideNow, push: pushNow, speaker, talking, talk, screen, chars: timeline.characters ?? [],
    /** contract v2 (see types.ts): the shot's seed and a seeded draw, its time, its curves and what they resolve to */
    seedKey, seed, rand: (salt: string | number) => rand(seed, salt), shotT, curves, timeOfDay, weatherIntensity, waterLevel,
    set, view, hidden, era, tone, gravity,
    /** the live camera move (null: none); its `post` is the picture transform MainVideo applies */
    camMove,
    /** the contact bus (contact.ts): this shot's contacts, `age` frames since each landed (draw a symbol while 0 ≤ age < ~9) */
    contacts: contactsNear(contactsFor(staging, timeline), index, g) };
}
