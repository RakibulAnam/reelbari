import type { Character, Scene, SceneTimeline, Thing } from "../schema";
// from meta (not utils): utils imports remotion, which must not load on the server (the sound plan reads the contact bus)
import { computeTimelineMeta } from "../meta";
import { layoutSet, type Layout, type Placed, type SetPlan, type Spot } from "./catalog";
import { heightOf } from "./look";
import type { WorldSupport } from "../world/types";
import { GROUND_LEGS, MOODS, POSES, blendPose, figureOf, solve, walkPose, type Held, type Mood, type Pose, type PoseName } from "./rig";
import type { Figure, Gait } from "../character/body/types";
import { dimsOf, solveFig } from "../character/body/proportions";
import { gaitFor, gaitPhase, gaitPose } from "../character/body/gait";
import { playActions, type Lift } from "./action";
import type { Felt } from "../recipe/feel";
import type { ActorKey, CamKey, Register, Shot, Staging, Vec3 } from "./types";
import { curvesAt, curvesFor, valueAt } from "./curves";
import { rand, shotSeed, shotSeedKey } from "./seed";
import { setAt } from "./setmotion";
import { viewOf, viewStateAt } from "./views";
import { toneAt } from "./tone";
import { eraAt } from "./eras";
import { minorsOf } from "./contract";
import { glassAt, shadesAt } from "./shades";
import { shakeAt } from "./camera2";
import { busyArm, dimsFor, fitRide, rigFor } from "./ride";
import type { RideRig } from "./ride";
import { contactsFor, contactsNear } from "./contact";
import { hasMoves, movedThing, stateAt, type StateKey } from "../prop/moving";
import { JUMP_UP, climbPose, layPoint, partPoint, playSteps, type StepNow } from "./steps";
import { charWithout, wornAt, type WornNow } from "./worn";
import { laterOf } from "../late";
import { STRUCK, letGo, plainName, strike, strikeLen } from "./strike";

/**
 * Plays a staging: for one frame of one scene, where everybody is, what pose they are in, what every set
 * piece is doing, which camera framing is live and who is talking. Pure numbers, no drawing: the 2D stage and
 * the 3D stage both draw from this, so a direction plays the same in every art style.
 */
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeBack = (t: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
/** lands on its own bottom when it is thrown or dropped */
const FLAT_THING = /basket|tray|plate|\bbooks?\b|notebook|\bpapers?\b|খাতা|বই|\bbowl|crate|\bbox\b|ঝুড়ি|ঝুড়ি|ট্রে|থালা|বাটি/i;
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
const OVER: Pose = { lean: 14, head: -6, armN: [84, 112], armF: [-62, -34], legN: [72, 34], legF: [-46, -74], hip: POSES.stand.hip };
export type ActorNow = { who: string; x: number; y: number; scale: number; layer: string; clip?: Spot["clip"]; thingPx?: number; face: 1 | -1; pose: Pose; mood: Mood; /** finer than the mood */ feel?: Felt; held: Held | string; emote: string | null; emoteAge: number; look: [number, number]; spot: string; from: string | null; moveT: number; walking: boolean;
  /** going up with a piece that takes off, or flying up by themselves: already added to x and y */
  /** moved over for somebody who lies or crawls (carry.ts): perhaps past the edge of the flat stage, where a lens still sees them */
  madeRoom?: true;
  lift?: Lift & { piece?: string; /** a jump on the spot: they still have their place on the floor */ hop?: true };
  /** contract v2, views: drawn as this variant in the main view (a shadow, a double); moved by somebody else */
  variant?: string; controlledBy?: string;
  /** contract v2, curves and keys: numbers a renderer may use (scale, dx and dy are already applied to x, y and scale) */
  tune?: { alpha?: number; rot?: number; age?: number; depth?: number; swim?: boolean; float?: boolean; on?: string };
  /** Phase 3: the composed body this actor is drawn as (character/body), present only when the character carries one */
  fig?: Figure;
  /** Phase 3: while a composed body walks, its gait, the stage px it covers per frame and where it is in the cycle */
  /** ground that went by under them while the picture went along, px */ gone?: number;
  stride?: { gait: Gait; vx: number; phase: number };
  /** worn things drawn on their own by now (worn.ts): a wig back on, somebody else's helmet, a ring put on */
  worn?: WornNow[];
  /** what the story has done to their body by now (a recipe's `state`): "wet", "muddy:1", "bandaged:head", "possessed:#9ff7c8" */
  marks?: string[];
  /** what of their own drawing they are without now ("stick": the cane stayed at home) */
  off?: string[];
  /** degrees the held thing is turned by the hand (a key in a lock, a mirror swung round) */
  heldRot?: number;
  /** 0..1 the whole body or the head is at a deed (a bow, a sway): nothing else is gestured meanwhile */
  bodily?: number;
  /** riding: the seat's handlebar, pedals and saddle in this body's own frame (ride.ts); the pose is fitted to it last */
  ride?: RideRig;
  /** where the head and the hands are on a body drawn from its recipe (styles/figure/where.ts), from this spot; absent, the rig's */
  at?: import("./styles/figure/where").BodySpots;
  /** the pose they were last given, the frame it is struck, and the next frame that gives them another or sends them off (perform.ts) */
  act?: { name: PoseName; at: number; /** the one before it, and since when */ was?: PoseName; wasAt?: number; next?: number };
  /** the frames their last walk began and ended, and how far it goes on the stage (less than 0: backwards), and where the walk itself has them now (they are drawn a little aside of it when they make room) */
  /** they make room with a step to the side: the whole way (px, the way they face), and how much of it is done (aside.ts) */
  aside?: { d: number; u: number };
  /** something has just come into their hand or left it (no `held` then): how much the arm still or already carries, 0..1 */
  grip?: { what: string; k: number };
  set?: number; went?: number; way?: number; wayX?: number; /** their size now to the middle of the walk: the count of the steps is one for the whole way, however near they come */ grown?: number;
  /** what the body does under the pose: the weight, a turn of the head (perform.ts) */
  life?: import("./perform").Life;
  /** a designed character's own height (1 an average grown-up), already in `scale`: a seat that sets the scale keeps it */
  tall?: number;
  /** a 3D style: where the 3D stage has seated them on a ride (world units), for the camera; absent on the 2D stage */
  pos3?: { x: number; y: number; z: number } };

/** the newest value of a v2 field on an actor's keys up to global frame g */
function latest<K extends "scale" | "age" | "depth" | "swim" | "float" | "on">(keys: readonly (ActorKey & { f: number })[], g: number, k: K): ActorKey[K] | undefined {
  let v: ActorKey[K] | undefined;
  for (const key of keys) { if (key.f > g) break; if (key[k] !== undefined) v = key[k]; }
  return v;
}
/** other words for a mood, as scripts have them */
const MOOD_WORD: Record<string, Mood> = { scared: "nervous", worried: "nervous", afraid: "nervous", laugh: "happy", laughing: "happy", excited: "happy", proud: "happy", surprised: "shock", shocked: "shock", crying: "sad", tired: "sleepy", bored: "deadpan", smug: "deadpan", sly: "deadpan", furious: "angry" };
/** how far a walk of n frames has come at t: it takes a few frames to get going and a few to stop, at one pace in between */
export function paced(t: number, n: number): number {
  if (t <= 0 || t >= 1) return clamp(t);
  const a = Math.min(0.34, 7 / Math.max(1, n)), b = Math.min(0.34, 8 / Math.max(1, n)), v = 1 / (1 - a / 2 - b / 2);
  return t < a ? (v * t * t) / (2 * a) : t <= 1 - b ? v * (t - a / 2) : 1 - (v * (1 - t) * (1 - t)) / (2 * b);
}
const LONG = /\b(?:stick|staff|cane|rod|pole|spear|sword|broom|oar|bat|umbrella)\b/i;
/** the hour a set's light stands for, when a shot gives no time of day */
const HOUR_OF: Record<string, number> = { day: 12, evening: 18, night: 23, lit: 21 };

/** a pose somebody has had for n frames as it stands by then: an act (a point, a cheer) has been let go of (perform.ts) */
function restOf(name: PoseName, n: number): Pose {
  const p = POSES[name] ?? POSES.stand, k = letGo(name, n) * (1 - (STRUCK[plainName(name)]?.[1] ?? 1)); if (k <= 0) return p;
  const q = blendPose(p, POSES[p.hip < 100 ? (p.legN[1] < -40 ? "ground:idle" : "sit") : "stand"], k); return { ...q, legN: p.legN, legF: p.legF, hip: p.hip };
}
/** Where an actor is and what they are doing at a global frame, from every key up to it. */
export function actorAt(who: string, keys: (ActorKey & { f: number })[], g: number, spots: Layout["spots"], fig?: Figure | null): ActorNow | null {
  let spot: string | null = null, fromSpot: string | null = null, poseName: PoseName = "stand", prevPose: PoseName = "stand", mood: Mood = "neutral", feel: (Omit<Felt, "e"> & { at: number }) | undefined, face: 1 | -1 = 1, held: Held | string = null, emote: string | null = null, emoteAt = 0, look: [number, number] = [0, 0];
  let move: { from: { x: number; y: number; scale: number }; to: { x: number; y: number; scale: number }; f0: number; f1: number; walk: boolean; by?: ActorKey["by"]; /** the pose they set off from (not one they had long before: an arm would fly up for a moment) */ was?: PoseName } | null = null;
  let poseAt = -999, wasAt = -999, next: number | undefined;
  const where = (f: number) => {
    if (!move) return null;
    const t0 = move.f1 > move.f0 ? clamp((f - move.f0) / (move.f1 - move.f0)) : 1, t = move.walk ? paced(t0, move.f1 - move.f0) : t0;
    // a leap goes over in an arc after a small crouch; a climb (or a pull up) goes up first and over at the end
    if (move.by === "leap") { const u = clamp((t - 0.2) / 0.7), hi = Math.max(120, 60 + (move.from.y - move.to.y) * 0.25, /* (the wider, the higher) */ Math.min(230, Math.abs(move.to.x - move.from.x) * 0.48)); return { x: mix(move.from.x, move.to.x, u), y: mix(move.from.y, move.to.y, u) - 4 * u * (1 - u) * hi, scale: mix(move.from.scale, move.to.scale, u), t }; }
    // off a ride or up onto it: down beside the seat first (up: along the ground to it), never over whoever is at the bars
    if (move.by === "climb" && /:on\./.test(`${spot}${fromSpot ?? ""}`)) { const down = move.to.y > move.from.y, v = down ? t : 1 - t, y = easeInOut(clamp(v / 0.5)), x = easeInOut(clamp((v - 0.42) / 0.58)), k = down ? y : 1 - y, kx = down ? x : 1 - x; return { x: mix(move.from.x, move.to.x, kx), y: mix(move.from.y, move.to.y, k), scale: mix(move.from.scale, move.to.scale, k), t }; }
    if (move.by === "climb" || move.by === "pulled") { const down = move.to.y > move.from.y, v = down ? 1 - t : t, a = move.by === "pulled" ? easeInOut(v) : clamp(v + Math.sin(v * Math.PI * 6) * 0.03), up = easeInOut(clamp(a / 0.85)), over = easeInOut(clamp((a - 0.35) / 0.65)); const k = down ? 1 - up : up, kx = down ? 1 - over : over; return { x: mix(move.from.x, move.to.x, kx), y: mix(move.from.y, move.to.y, k), scale: mix(move.from.scale, move.to.scale, k), t }; }
    const e = move.walk ? t : easeInOut(t);
    // a walk up onto something high (a rickshaw's saddle or bench, a stage) goes along the ground first and climbs at
    // the end, instead of rising through the air in a straight line over whatever is in between
    const up = move.walk && move.to.y < move.from.y - 150;
    const ey = up ? (t < 0.75 ? (t / 0.75) * 0.35 : 0.35 + ((t - 0.75) / 0.25) * 0.65) : e;
    return { x: mix(move.from.x, move.to.x, e), y: mix(move.from.y, move.to.y, ey), scale: mix(move.from.scale, move.to.scale, ey), t };
  };
  for (const k0 of keys) {
    // sent to one place and at once on to another: they go straight to the second, nobody turns on their heel in the middle of a step
    const on: (ActorKey & { f: number }) | undefined = k0.walk && k0.at !== undefined && spot ? keys.find((q) => q.f > k0.f && q.f < k0.f + 15 && q.at !== undefined && q.at !== k0.at && q.by !== "cut" && !!spots[q.at]) : undefined, k: (typeof keys)[number] = on && on.at !== spot ? { ...k0, at: on.at } : k0;
    // (whoever has just walked up and is about to turn turns once: not back to an old side for a frame or two in between)
    if (k.f > g) { if (fig && k.face && move?.walk && g >= move.f1 && k.f - move.f1 < 9 && Math.abs(move.to.x - move.from.x) > 20) face = ((move.to.x > move.from.x ? 1 : -1) * (move.by === "back" ? -1 : 1)) as 1 | -1; next = keys.find((q) => q.f > g && (q.walk || (q.pose && q.pose !== poseName)))?.f; break; }
    if (k.mood) mood = (MOODS as readonly string[]).includes(k.mood) ? k.mood : Object.hasOwn(MOOD_WORD, k.mood) ? MOOD_WORD[k.mood] : mood;
    if (k.mood && (k.feel ?? mood) !== feel?.as) feel = k.feel || feel ? { as: k.feel ?? mood, k: k.felt ?? 1, was: feel?.as, at: k.t < 1e-3 ? k.f - 30 : k.f } : undefined; else if (k.mood && feel && (k.felt ?? 1) !== feel.k) feel = { ...feel, k: k.felt ?? 1 };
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
      // (off a saddle or up on it nobody walks through the air: they get down first and then go, whatever word the staging has for it)
      const by = spot && k.by !== "cut" && k.by !== "leap" && k.by !== "pulled" && /:on\./.test(spot) !== /:on\./.test(k.at) ? "climb" : k.by;
      const special = by === "climb" || by === "leap" || by === "pulled";
      const dur = !spot || by === "cut" ? 0 : by === "leap" ? 20 : special ? Math.max(24, Math.min(54, dist / 9)) : k.walk ? Math.max(/^stairs\.top/.test(k.at) ? 48 : 10, dist / (k.by === "run" ? 21 : k.by === "back" ? 8 : 11)) : 11;
      move = { from, to, f0: k.f, f1: k.f + dur, was: poseName, walk: !!k.walk && !!spot && !special, ...(by && spot ? { by } : {}) };
      if (move.walk || special && spot) { arrive = move.f1; if (Math.abs(to.x - from.x) > 20 && g < move.f1) face = ((to.x > from.x ? 1 : -1) * (k.by === "back" ? -1 : 1)) as 1 | -1; }
      fromSpot = spot;
      spot = k.at;
    }
    // a cut to where they already are ends whatever they were still doing to get there
    else if (k.by === "cut" && move && k.at !== undefined) { if (move.f1 > k.f) move = { from: move.to, to: move.to, f0: k.f, f1: k.f, walk: false }; poseAt = Math.min(poseAt, k.f - 30); }
    // (what they are to do comes when the feet have stopped: on the way the arms walk)
    else if (move?.walk && k.by !== "cut" && k.f < move.f1) arrive = move.f1;
    const asked = k.pose === "akimbo" ? "handsHips" : k.pose;
    if (asked && asked !== poseName && Object.hasOwn(POSES, asked)) { prevPose = poseName; wasAt = poseAt; poseName = asked; poseAt = k.by === "cut" || (k === keys[0] && !k.walk && POSES[asked as PoseName].hip < 120) /* (whoever sits or lies when we first see them does not sit down just then) */ ? k.f - 30 : arrive; }
  }
  if (!spot || !move) return null;
  const p = where(g)!;
  const dest = spots[spot], src = fromSpot ? spots[fromSpot] : undefined;
  const arrived = p.t >= 1;
  // a seat or a bed faces one way
  if (arrived && dest.face) face = dest.face;
  // from lying on a bed to sitting on its edge: the same way round all the time
  else if (!arrived && !move.walk && dest.face && src?.face) face = src.face;
  let pose: Pose;
  let stride: ActorNow["stride"];
  if (move.walk && !arrived && fig) {
    // a composed body walks its own gait (a child bounces, an old man shuffles, a saree shortens the step); the
    // time the walk takes is the same as anybody's, so footfalls and contacts keep their frames
    const dist = Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y);
    const gait = move.by === "run" ? "run" as Gait : gaitFor(fig, mood), phase = gaitPhase(gait, p.t * dist, dimsOf(fig), fig);
    pose = blendPose(POSES[move.was ?? prevPose] ?? POSES.stand, gaitPose(gait, phase, fig), clamp((g - move.f0) / 5));
    stride = { gait, vx: dist / Math.max(1, move.f1 - move.f0), phase };
  } else if (move.walk && !arrived) {
    const dist = Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y);
    pose = blendPose(POSES[move.was ?? prevPose] ?? POSES.stand, walkPose(p.t * (dist / (move.by === "run" ? 230 : 150))), clamp((g - move.f0) / 5));
    if (move.by === "run") pose = { ...pose, lean: pose.lean + 12, armN: [pose.armN[0] * 1.4, pose.armN[1] * 1.2 + 62], armF: [pose.armF[0] * 1.4, pose.armF[1] * 1.2 + 62], legN: [pose.legN[0] * 1.45, pose.legN[1] * 1.5], legF: [pose.legF[0] * 1.45, pose.legF[1] * 1.5] };
    // the arms swing themselves out over the last steps: the first frame of standing goes on from there
    const out = clamp((g - move.f1 + 8) / 8), home = blendPose(pose, walkPose(0), out * out * (3 - 2 * out)); if (out > 0) pose = { ...pose, armN: home.armN, armF: home.armF };
  } else if (!arrived && (move.by === "climb" || move.by === "leap" || move.by === "pulled")) {
    const base = POSES[prevPose] ?? POSES.stand, end = POSES[poseName] ?? POSES.stand;
    const offRide = move.by === "climb" && /:on\./.test(`${spot}${fromSpot ?? ""}`), body = offRide ? (() => { const v = move.to.y > move.from.y ? p.t : 1 - p.t, s = Math.sin(clamp((v - 0.42) / 0.58) * Math.PI * 4) * clamp((1 - v) * 6) * clamp((v - 0.42) * 8), S0 = POSES.stand, /* (the legs straighten as the feet go down, told.ts, and no sooner: nobody stands up on the saddle) */ up = easeInOut(clamp(v / 0.5)) ** 2; return { ...blendPose(POSES.sit, S0, up), armN: [mix(30, S0.armN[0], clamp((v - 0.4) * 3)) - 14 * s, mix(60, S0.armN[1], clamp((v - 0.4) * 3)) - 14 * s] as [number, number], legN: [mix(88, 22 * s, up), Math.max(-30, -22 * Math.max(0, -s))] as [number, number], legF: [mix(84, -22 * s, up), -22 * Math.max(0, s)] as [number, number] }; })() : move.by === "climb" ? climbPose((g - move.f0) / 8) : move.by === "pulled" ? { ...climbPose((g - move.f0) / 10), armN: [18, 30] as [number, number], armF: [128, 134] as [number, number] } : p.t < 0.2 ? blendPose(base, POSES.crouch, p.t / 0.2) : /* over a gap: one leg far before, the other far behind */ Math.abs(move.to.x - move.from.x) > 260 ? blendPose(POSES.crouch, OVER, clamp((p.t - 0.2) / 0.12)) : JUMP_UP;
    pose = blendPose(blendPose(base, body, clamp((g - move.f0) / 5)), end, clamp((p.t - 0.84) / 0.16));
    // hands reach for the next hold on the way: the hip rides a little higher than a standing one on a seat
  } else {
    const from = move.walk && poseAt === move.f1 ? walkPose(0) : restOf(prevPose, poseAt - wasAt);
    const t = clamp((g - poseAt) / strikeLen(from, POSES[poseName]));
    pose = t >= 1 ? POSES[poseName] : blendPose(from, POSES[poseName], strike(t));
    // the last step of a walk eases into the stand: a run does not freeze upright between two frames
    if (fig && move.walk && move.f1 > move.f0 && g < move.f1 + 9) { const dist = Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y), gait = move.by === "run" ? "run" as Gait : gaitFor(fig, mood); pose = blendPose(gaitPose(gait, gaitPhase(gait, dist, dimsOf(fig), fig), fig), POSES[poseName], easeInOut(clamp((g - move.f1) / 9))); }
  }
  // on the bare ground or a mat nobody sits as on a chair: the legs are crossed under them, whatever the arms do
  if (dest.ground && pose.legN[0] > 40 && pose.hip < 90 && pose.lean > -45) { const k = arrived ? 1 : clamp((p.t - 0.7) / 0.3); pose = { ...pose, legN: [mix(pose.legN[0], GROUND_LEGS.legN[0], k), mix(pose.legN[1], GROUND_LEGS.legN[1], k)], legF: [mix(pose.legF[0], GROUND_LEGS.legF[0], k), mix(pose.legF[1], GROUND_LEGS.legF[1], k)] }; }
  // a living body: breath, and a little weight shift
  const br = Math.sin(g / 13 + who.length);
  pose = { ...pose, lean: pose.lean + br * 0.7, head: pose.head + Math.sin(g / 21 + who.length * 2) * 1.4, armN: [pose.armN[0] + br * 1.2, pose.armN[1] + br * 1.6], armF: [pose.armF[0] - br * 1.2, pose.armF[1] - br * 1.4] };
  // on the way between a piece and the open floor an actor is on the floor; inside one piece they stay in it
  const same = !src || src.layer === dest.layer;
  const layer = arrived || same ? dest.layer : "floor";
  const clip = arrived ? dest.clip : same && src?.clip && dest.clip ? dest.clip : !same ? undefined : dest.clip;
  // whoever gets up from a chair stands on the floor in front of it, not on the seat, and walks off along the ground;
  // whoever comes to sit walks up to it the same way (a climb or a leap onto it is meant)
  const chair = (n: string | null) => { const q = n ? spots[n] : undefined; return q && /\.sit\d*$/.test(n!) && !q.ground && q.y > 1180 && q.y < 1500 ? Math.min(150 * p.scale, 1580 - q.y) : 0; };
  const onto = move.by === "climb" || move.by === "leap" || move.by === "pulled", up = clamp((pose.hip - 60) / 130), off = onto || pose.lean < -45 || pose.lean > 60 ? 0 : up * mix(arrived ? chair(spot) : chair(fromSpot), chair(spot), arrived ? 1 : p.t);
  const out: ActorNow = { who, x: p.x, y: p.y + off, scale: p.scale, layer, clip, face, pose, mood, ...(feel ? { feel: { as: feel.as, k: feel.k, was: feel.was, e: easeInOut(clamp((g - feel.at + 1) / 7)) } } : {}), held, emote: emote && g - emoteAt < 48 ? emote : null, emoteAge: g - emoteAt, look, spot, from: fromSpot, moveT: p.t, walking: move.walk && !arrived, act: { name: poseName, at: poseAt, was: prevPose, wasAt, ...(next !== undefined ? { next } : {}) }, ...(move.walk ? { set: move.f0, went: move.f1, way: Math.hypot(move.to.x - move.from.x, move.to.y - move.from.y) * ((move.to.x - move.from.x) * face < 0 ? -1 : 1), wayX: p.x, grown: (2 * p.scale) / Math.max(0.01, move.from.scale + move.to.scale) } : {}) };
  if (fig) { out.fig = fig; if (stride) out.stride = stride; }
  return out;
}


/** the joints of an actor's pose, on their own body's lengths (a composed child's head is lower than a grown-up's) */
const jointsOf = (a: ActorNow) => (a.fig ? solveFig(a.pose, dimsOf(a.fig)) : solve(a.pose));
/**
 * Somebody who falls goes down and gets up again as a body does it: the shot says so in the words of the world (feet, back, feet:
 * world/support.ts knows the way between them), so nobody flips from standing to lying in one frame. `falls` in frames of the shot.
 */
const tumbled = new WeakMap<Shot, Map<string, Shot>>();
function tumbling(shot: Shot, falls: readonly { who: string; f: number }[], dur: number, fps: number): Shot {
  const key = `${dur}|${falls.map((q) => `${q.who}@${q.f}`).join()}`; let m = tumbled.get(shot); if (!m) tumbled.set(shot, (m = new Map())); const had = m.get(key); if (had) return had;
  const feet = { by: "feet" as const, turn: { pitch: 0 }, move: "still" as const }, back = { by: "back" as const, turn: { pitch: -84 }, move: "still" as const }, supports: WorldSupport[] = [];
  for (const { who, f } of falls) { const t = (n: number) => clamp((f + n * fps) / dur), down = -0.31, lies = 0.31, up = 1.45; if (f / fps + down > 0) supports.push({ who, t: 0, ...feet }); supports.push({ who, t: t(down), ...back }); /* (it takes no longer than this to be down) */ if (t(lies) > t(down)) supports.push({ who, t: t(lies), ...back }); if (f + up * fps < dur - 0.4 * fps) supports.push({ who, t: t(up), ...feet }); }
  const out = { ...shot, world: { supports } }; m.set(key, out); return out;
}
export const headOf = (a: ActorNow) => { if (a.at) return { x: a.x + a.at.head.x, y: a.y + a.at.head.y }; if (a.thingPx) return { x: a.x, y: a.y - a.thingPx * 0.72 }; const s = jointsOf(a); return { x: a.x + s.head.x * a.face * a.scale, y: a.y + s.head.y * a.scale }; };
export const pointOf = (a: ActorNow, key: "haN" | "hip" | "chest") => { if (a.at) { const q = key === "haN" ? a.at.hand : key === "hip" ? a.at.hip : a.at.belly; return { x: a.x + q.x, y: a.y + q.y }; } if (a.thingPx) return { x: a.x, y: a.y - a.thingPx * 0.36 }; const s = jointsOf(a); return { x: a.x + s[key].x * a.face * a.scale, y: a.y + s[key].y * a.scale }; };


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
      if (w <= 0 || Math.abs(p.y - q.y) > 420 || /* two on about one line are set apart by their real widths later (figure/where.ts spread); done here as well, one of them jumped to the other's far side as a touch or a swing began */ (Math.abs(p.y - q.y) <= 200 && p.layer === "floor" && q.layer === "floor")) continue;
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
        // (two straight behind each other: the side is told by where their feet are, not by two heads that sway as they cough, or
        // somebody changes sides in the middle of a line, 300 px in three frames)
        const line = Math.abs(hm.x - ho.x) < rr * 0.5 && !m.walking && !o.walking && m.x !== o.x, feet = (sd: number) => { const x = o.x + dx.get(o.who)! + sd * rr; return people.reduce((n, a) => (a === m || a === o || Math.abs(a.y - m.y) > 420 ? n : n + Math.max(0, rr - Math.abs(a.x + dx.get(a.who)! - x))), (x < 90 ? 90 - x : x > 990 ? x - 990 : 0) * 2); }, to = Math.sign(m.x - o.x), way = line ? (feet(-to) < feet(to) ? -to : to) : 0;
        // to whichever side of the other is clear (away from them first)
        const opts = (way ? [way] : [away, -away]).map((sd) => clamp(ho.x + sd * rr - (hm.x - dx.get(m.who)!), -cap, cap));
        const pick = opts.map((d) => ({ d, c: clash(m, headOf(m).x + d) })).sort((x, y) => x.c - y.c || Math.abs(x.d) - Math.abs(y.d))[0];
        // a crowded row with no room anywhere: stay (stepping into the next head is no better)
        return (way !== 0 || pick.c <= clash(m, hm.x) * 0.6) && Math.abs(pick.d * w - dx.get(m.who)!) >= 0.5 ? { m, d: pick.d } : null;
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
 * named later, goes behind. Whoever is on the way to a place well in front of the other one passes before them instead:
 * going round behind they would have to come out through them. (`start`: the frame the shot begins; a walk that begins
 * with the shot is in front from the cut on.)
 */
export function passBehind(actors: ActorNow[], spots: Layout["spots"], start = -1): ActorNow[] {
  const walkers = actors.filter((a) => a.walking && a.layer === "floor" && !a.lift);
  if (!walkers.length || actors.length < 2) return actors;
  const bent = new Map<string, number>(), front = new Map<string, number>();
  for (const a of walkers) {
    const src = a.from ? spots[a.from] : undefined, dest = spots[a.spot];
    if (!src || !dest) continue;
    const lo = Math.min(src.x, dest.x), hi = Math.max(src.x, dest.x);
    if (hi - lo < 120) continue;
    const ends = clamp(Math.min(a.moveT, 1 - a.moveT) / 0.12); let up = 0, down = 0;
    for (const o of actors) {
      if (o === a || o.layer !== "floor" || o.lift || o.thingPx && o.thingPx < 260) continue;
      // two walkers: one of them goes behind
      if (o.walking && walkers.includes(o)) {
        const oy = o.y, ay = a.y;
        if (Math.abs(oy - ay) < 1 ? o.who > a.who : oy < ay) continue;
      }
      if (!o.walking && dest.y !== undefined && dest.y - o.y > 60) {
        const k = clamp(1.5 - Math.abs(a.x - o.x) / (230 * a.scale)); down = Math.max(down, k * k * (3 - 2 * k) * Math.max(0, Math.min(o.y + 90 * a.scale, dest.y) - a.y) * (a.set !== undefined && a.set <= start + 3 && a.moveT < 0.5 ? 1 : ends)); continue;
      }
      // (a slope, not a switch: somebody who comes down to their place does not drop there)
      const by = clamp((150 * Math.max(a.scale, o.scale) - Math.abs(o.y - a.y)) / (60 * Math.max(a.scale, o.scale))); if (!by) continue;
      // only somebody the walk goes past, not somebody standing at either end of it
      if (o.x <= lo + 60 || o.x >= hi - 60) continue;
      const reach = (o.thingPx ? o.thingPx * 0.45 : 150 * o.scale) + 150 * a.scale;
      const near = clamp(1 - Math.abs(a.x - o.x) / reach);
      // (somebody already further back, coming from a chair, has that much less to step back)
      up = Math.max(up, by * near * near * (3 - 2 * near) * clamp(1 - Math.max(0, o.y - a.y) / (PASS_UP * a.scale)));
    }
    if (down > 0.5) front.set(a.who, down);
    // nothing at either end of the walk
    else if (up * ends > 0.001) bent.set(a.who, up * ends);
  }
  if (!bent.size && !front.size) return actors;
  return actors.map((a) => {
    const k = bent.get(a.who), f = front.get(a.who); if (f) return { ...a, y: a.y + f };
    return k ? { ...a, y: a.y - PASS_UP * a.scale * k, scale: a.scale * (1 - PASS_SHRINK * k) } : a;
  });
}

/** frames before an action's strike in which its thing is already in the doer's hand */
const WIND = 26;
/** an action's pose on somebody who is sitting: the arms, the back and the head act, the legs stay on the seat */
const seatedIn = (now: Pose, act: Pose): Pose => (now.legN[0] > 60 && now.hip < 150 && act.hip > 150 && act.lean < 60 ? { ...act, legN: now.legN, legF: now.legF, hip: now.hip } : act);
/** the frame of the newest key up to g that says what this person holds (-1: none) */
const lastHold = (keys: readonly (ActorKey & { f: number })[], g: number) => { let f = -1; for (const k of keys) { if (k.f > g) break; if (k.hold !== undefined) f = k.f; } return f; };

/** Nobody glides: a new place on the open floor with no word of how they get there is walked to, or is a cut when it opens the scene. */
function onFeet(keysOf: Map<string, (ActorKey & { f: number })[]>, starts: number[], len: number[], spots: Layout["spots"]) {
  const floor = (at: string | undefined) => { const s = at ? spots[at] : undefined; return s && s.layer === "floor" && !s.face && !s.ground && !/\.(?:sit|lie)/.test(at!) ? s : undefined; };
  for (const keys of keysOf.values()) {
    let at: string | undefined;
    keys.forEach((k, n) => {
      const a = floor(at), b = floor(k.at); if (k.at !== undefined) at = k.at; if (!a || !b || k.walk || k.by || Math.hypot(a.x - b.x, a.y - b.y) < 40) return;
      const i = starts.findIndex((s, j) => k.f >= s && k.f < s + len[j]); if (i < 0) return;
      keys[n] = k.f < starts[i] + 3 ? { ...k, by: "cut" } : { ...k, walk: true };
    });
  }
}
/**
 * Entrances are walked. In a place the story has not left, seen in the same wide picture as the scene before, a cut that
 * puts somebody new on the open floor (or moves somebody across it) would pop them there: they walk instead, when
 * nothing they do in that scene has begun by the time they arrive.
 */
function walkIns(staging: Staging, run: { sh: Shot; i: number }[], keysOf: Map<string, (ActorKey & { f: number })[]>, starts: number[], len: number[], spots: Layout["spots"]) {
  for (let r = 1; r < run.length; r++) {
    const { sh, i } = run[r], was = run[r - 1].sh, cam = sh.cam?.[0]?.size ?? "wide", cam0 = was.cam?.[was.cam.length - 1]?.size ?? "wide", s0 = starts[i];
    if (cam !== "wide" || cam0 !== "wide" || sh.travel || was.travel || sh.binds?.length || sh.routine || sh.combat || sh.time || staging.shots[i - 1] !== was) continue;
    for (const [who, keys] of keysOf) {
      const n = keys.findIndex((k) => k.f >= s0 && k.f < s0 + 2 && k.at !== undefined), k = keys[n]; if (!k || k.walk || (k.by && k.by !== "cut") || !k.at!.startsWith("@") || /:/.test(k.at!) || /^(?:sit|lie|ground|hide)/.test(k.pose ?? "")) continue;
      const to = spots[k.at!], old = keys.slice(0, n).filter((q) => q.at !== undefined).pop(), from = old && !old.at!.startsWith("off") ? spots[old.at!] : undefined; if (!to) continue;
      if (old && !from && !old.at!.startsWith("off")) continue; if (from && (!old!.at!.startsWith("@") || /:/.test(old!.at!) || Math.abs(from.x - to.x) < 24)) continue;
      const side = to.x > 540 ? "offRight" : "offLeft", far = Math.abs((from ?? spots[side]).x - to.x), t1 = far / 11 + 4;
      const busy = [...(sh.steps ?? []).filter((q) => q.who === who || q.target?.startsWith(`${who}.`)), ...(sh.actions ?? []).filter((q) => q.who === who || q.to === who)].some((q) => q.t * len[i] < t1 + 10) || keys.some((q, j) => j !== n && q.f >= s0 && q.f < s0 + t1 && q.at !== undefined);
      if (busy || t1 > len[i] * 0.6) continue;
      const { by: _by, ...rest } = k; void _by;
      if (from) keys[n] = { ...rest, walk: true }; else keys.splice(n, 1, { t: k.t, f: s0, at: side, pose: "stand", by: "cut", ...(k.hold !== undefined ? { hold: k.hold } : {}) }, { ...rest, f: s0, walk: true });
    }
  }
}

/** every thing of the reel as it is at frame g: its moving parts where they are by now (prop/moving.ts). The same map when nothing moves. */
function movedNow(things: Map<string, Thing>, layout: Layout, run: readonly { sh: Shot; i: number }[], starts: readonly number[], frames: readonly number[], g: number, fps: number): Map<string, Thing> {
  let out = things; const says = run.some(({ sh }) => sh.setKeys?.some((k) => k.after));
  for (const [id, th0] of things) {
    let th = th0; if (says) { const k = run.flatMap(({ sh, i }) => (sh.setKeys ?? []).filter((q) => q.after && q.piece === id).map((q) => ({ after: q.after!, f: starts[i] + q.t * frames[i] }))).filter((q) => q.f <= g).pop(); if (k && k.after !== "closed") { th = laterOf()?.afterThing(th0, k.after) ?? th0; if (th !== th0) { if (out === things) out = new Map(things); out.set(id, th); continue; } } }
    const prop = !!th.prop; if (!prop && !hasMoves(th)) continue;
    const names = new Set([id, ...layout.placed.filter((p) => p.thing === id).map((p) => p.id)]), keys: StateKey[] = run.flatMap(({ sh, i }) => (sh.setKeys ?? []).filter((k) => names.has(k.piece)).map((k) => ({ ...k, f: starts[i] + k.t * frames[i] })));
    // (a library prop has its own drawing of itself open; one standing in the set is opened by the stage already)
    if (prop) { if (names.size > 1) continue; const k = keys.filter((q) => q.open !== undefined && q.f <= g).sort((a, b) => a.f - b.f).pop(); if (k) { if (out === things) out = new Map(things); out.set(id, openedProp(th, k.open! > 0.5)); } continue; }
    if (out === things) out = new Map(things);
    out.set(id, movedThing(th, stateAt(keys, g, fps)));
  }
  return out;
}
const openProps = new WeakMap<Thing, [Thing, Thing]>();
const openedProp = (th: Thing, open: boolean): Thing => { let q = openProps.get(th); if (!q) { const as = (w: string) => ({ ...th, prop: { ...th.prop!, state: w } }) as Thing; q = [as("closed"), as("open")]; openProps.set(th, q); } return q[open ? 1 : 0]; };

export type Play = ReturnType<typeof playScene>;
/**
 * Who is where at global frame g in shot `index`, before any action pulls them about: the set, its layout, the
 * scene timing, the run of shots in this place and every actor's keys. playScene draws from it, and the contact
 * bus (contact.ts) asks it where the people stand at the frame an action happens.
 */
export function castAt(timeline: SceneTimeline, index: number, g: number) {
  const c = castOf(timeline, index), { things, layout, starts, keysOf, ids } = c;
  const actors0 = ids.map((who) => {
    const keys = keysOf.get(who)!;
    const char = (timeline.characters ?? []).find((c) => c.id === who);
    const th = things.get(who);
    // Phase 3: a character with a composed body walks its own gait; its proportions already carry its height
    const fig = !th && char ? figureOf(char) : null;
    const a = actorAt(who, keys, g, layout.spots, fig);
    // a designed thing (a ghost, a goat) can act too: it takes spots, moves and speaks, drawn from its parts
    if (a && th) return { ...a, thingPx: Math.min(1500 /* (nothing but a bus or a crane is bigger than 1.5: studio/beasts.ts) */, (th.height ?? 1) * 600) };
    // a designed character has its own height: a child is small wherever it stands, sits or lies
    const tall = a && !fig ? heightOf(char) : 1;
    const b = a && tall !== 1 ? { ...a, scale: a.scale * tall, tall } : a;
    return b ? onRide(b, layout.spots[b.spot], fig) : b;
  }).filter((a): a is ActorNow => !!a);
  return { ...c, cast: c, actors0: passBehind(actors0, layout.spots, Math.max(...starts.filter((f) => f <= g), 0)) };
}
/** what castAt has to know and no frame changes: worked out once for a timeline and a shot (a timeline is never written into once it is looked at) */
type Cast = { staging: Staging; shot: Shot; setIdx: number; plan: SetPlan; things: Map<string, Thing>; layout: Layout; meta: ReturnType<typeof computeTimelineMeta>; starts: number[]; run: { sh: Shot; i: number }[]; ids: string[]; keysOf: Map<string, (ActorKey & { f: number })[]>; /** the side and the mood the direction gives somebody at a frame */ ways: Map<string, Map<number, { face?: 1 | -1; mood?: Mood }>> };
const casts = new WeakMap<SceneTimeline, { staging: unknown; m: Map<number, Cast> }>();
function wayAt(c: Cast, who: string, f: number): { face?: 1 | -1; mood?: Mood } {
  let m = c.ways.get(who); if (!m) c.ways.set(who, (m = new Map())); let q = m.get(f);
  if (!q) { const a = actorAt(who, c.keysOf.get(who)!, f, c.layout.spots); m.set(f, (q = a ? { face: a.face, mood: a.mood } : {})); } return q;
}
function castOf(timeline: SceneTimeline, index: number): Cast {
  let had = casts.get(timeline); if (!had || had.staging !== timeline.staging) casts.set(timeline, (had = { staging: timeline.staging, m: new Map() })); const old = had.m.get(index); if (old) return old;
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
  onFeet(keysOf, starts, meta.sceneFrames, layout.spots); walkIns(staging, run, keysOf, starts, meta.sceneFrames, layout.spots);
  const made: Cast = { staging, shot, setIdx, plan, things, layout, meta, starts, run, ids, keysOf, ways: new Map() }; had.m.set(index, made); return made;
}
/** the camera key that is live at this frame (its set-up is a lens: lensframe.ts), and how the picture shakes: an impact flips sign every frame and dies away over 7 frames */
export function cameraNow(shot: Shot, hit: number, frame: number, dur: number, fps: number): { cams: CamKey[]; ci: number; cam: CamKey; shake: number } {
  const cams: CamKey[] = shot.cam.length ? shot.cam : [{ t: 0, size: "wide" }]; let ci = 0, shake = hit; cams.forEach((c, i) => { if (frame >= c.t * dur) ci = i; });
  for (const t of [...(shot.shakes ?? []), ...(shot.fx ?? []).map((x) => x.t)]) { const d = frame - Math.round(t * dur); if (d >= 0 && d < 7) shake = (d % 2 ? -1 : 1) * (1 - d / 7); }
  if (!shake) shake = shakeAt(cams, ci, frame, dur, fps); return { cams, ci, cam: cams[ci], shake };
}

export function playScene(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number) {
  const g = from + frame;
  const { staging, shot: told, setIdx, plan, things: still, layout, meta, starts, run, keysOf, cast, actors0 } = castAt(timeline, index, g);
  // things with parts of their own that move (a fan's blade, a lid, a wrapping) are, from here on, as they are at this frame
  const things = movedNow(still, layout, run, starts, meta.sceneFrames, g, timeline.fps || 30);

  const dark = plan.light === "night";
  const night = dark || plan.light === "lit";

  // the shot's seed (keyed only on its seedKey) and its curves at this moment of the shot
  const shotT = durationInFrames > 0 ? clamp(frame / durationInFrames) : 0;
  const seedKey = shotSeedKey(staging, index), seed = shotSeed(staging, index);
  const curves = curvesAt(told.curves, shotT);

  // what happens: actions from every scene played in this place so far (a can knocked down stays down)
  const acts = run.flatMap(({ sh, i }) => (sh.actions ?? []).map((ac) => ({ ...ac, f: Math.round(starts[i] + ac.t * meta.sceneFrames[i]), end: starts[i] + meta.sceneFrames[i] })));
  const falls = told.world || told.binds?.length || told.combat || told.routine || told.travel ? [] : acts.flatMap((ac) => { const who = ac.kind === "fall" && !layout.placed.some((p) => p.id === ac.to) ? (ac.to && actors0.some((a) => a.who === ac.to) ? ac.to : ac.who) : undefined, a = actors0.find((q) => q.who === who), f = ac.f - from; return who && a && !a.thingPx && !a.ride && (a.spot.startsWith("@") || !a.spot.includes(".")) && (timeline.characters ?? []).some((c) => c.id === who && c.recipe) && f < durationInFrames && f / (timeline.fps || 30) > -1.45 ? [{ who, f }] : []; });
  const shot = falls.length ? tumbling(told, falls, durationInFrames, timeline.fps || 30) : told;
  const at = <T extends { t: number }>(list: (sh: Shot) => readonly T[] | undefined) => run.flatMap(({ sh, i }) => (list(sh) ?? []).map((k) => ({ ...k, f: Math.round(starts[i] + k.t * meta.sceneFrames[i]) })));
  /** pieces something is aimed at: they must stay in view, in front of the people watching */
  const targets = new Set(acts.filter((a) => a.kind !== "lift").map((a) => a.to).filter((x): x is string => !!x && layout.placed.some((p) => p.id === x)));
  const bodyOfActor = (a: ActorNow) => ({ who: a.who, x: a.x, y: a.y, scale: a.scale, face: a.face, ...(a.fig ? { shod: true } : {}) });
  const act = playActions(acts, g, actors0.map(bodyOfActor), layout, (id) => things.get(id)?.height ?? 0.3, (id) => things.get(id)?.motion === "float",
    (f) => [...keysOf].flatMap(([who, keys]) => { const c = (timeline.characters ?? []).find((x) => x.id === who), th = things.get(who), fig = !th && c ? figureOf(c) : null, a = actorAt(who, keys, f, layout.spots, fig); return a ? [bodyOfActor(th || fig ? a : { ...a, scale: a.scale * heightOf(c) })] : []; }), (id) => FLAT_THING.test(`${id} ${things.get(id)?.what ?? ""}`));
  // a gale leans on every tree that stands in the set: it bends away and swings, as long as the wind blows
  { const gale = ((told.world as { forces?: { kind: string; t: number; d: number; power?: number; from?: unknown }[] } | undefined)?.forces ?? []).find((f) => f.kind === "wind" && shotT >= f.t && shotT <= f.t + f.d); if (gale) { const k = Math.min(1, ((shotT - gale.t) * durationInFrames) / 24 + (gale.t <= 0 ? 1 : 0)), a = k * (4 + 3 * (gale.power ?? 1)) * (1 + 0.35 * Math.sin(g / 9) + 0.2 * Math.sin(g / 3.7)); for (const p of layout.placed) if (/^(?:tree|plant|banana|palm|bamboo|bush)/.test(p.kind) || p.build && /\b(?:tree|palm|bamboo|bush|plant)\b/i.test(p.build.what)) act.topple[p.id] ??= { angle: a, slide: 0 }; } }
  // furniture that a quake or a word brought down, in this shot or in an earlier one of the place: it lies there from then on
  for (const k of at((sh) => sh.down)) if (g >= k.f && !act.topple[k.piece]) { const u = clamp((g - k.f) / 13), v = u < 0.72 ? (u / 0.72) ** 2 : 1 - 0.1 * Math.sin(((u - 0.72) / 0.28) * Math.PI); act.topple[k.piece] = { angle: k.to * 86 * v, slide: k.to * 40 * u }; if (g - k.f >= 9 && g - k.f < 16) act.shake = (g % 2 ? -1 : 1) * (1 - (g - k.f - 9) / 7); }
  // an action pulls its people into the wind-up, the strike, the stagger, and moves things between hands
  for (const { who } of falls) { const q = act.pose[who]; if (q?.name === "fallen") { if (q.under) act.pose[who] = q.under; else delete act.pose[who]; } }
  const acted: ActorNow[] = actors0.map((a) => {
    // a hold written after the last hand-over wins over it (what was given is put away, something else is picked up)
    const later = a.who in act.held && lastHold(keysOf.get(a.who) ?? [], g) > Math.max(-1, ...acts.filter((x) => x.f <= g && (x.who === a.who || x.to === a.who) && x.thing).map((x) => x.f));
    const pz = act.pose[a.who], held = a.who in act.held && !later ? act.held[a.who] : later ? a.held : acts.length && typeof a.held === "string" && act.loose.some((l) => l.id === a.held) ? null : a.held;
    const under = pz?.under && Object.hasOwn(POSES, pz.under.name) && pz.under.w > 0.01 ? blendPose(a.pose, seatedIn(a.pose, POSES[pz.under.name]), Math.min(1, pz.under.w)) : a.pose;
    const pose = !pz ? a.pose : Object.hasOwn(POSES, pz.name) && pz.w > 0.01 ? blendPose(under, seatedIn(a.pose, POSES[pz.name]), Math.min(1, pz.w)) : under;
    const out = { ...a, pose, held, face: pz?.face && pz.w > 0.3 ? pz.face : a.face, x: a.x + (act.stagger[a.who] ?? 0) };
    // whoever sits or stands on a piece that takes off goes up with it; a person can fly up by themselves
    const piece = a.spot.includes(".") ? a.spot.split(".")[0] : undefined;
    const l = piece && act.lifted[piece] && a.moveT >= 1 ? { ...act.lifted[piece], piece } : act.flying[a.who];
    return l ? { ...out, x: out.x + l.dx, y: out.y - l.dy, clip: undefined, lift: l } : out;
  });
  // what lies about: a thing put down stays where it was put until somebody has it again (the newest word on it wins)
  const lays = at((sh) => sh.lays), heldNow = new Set(acted.map((a) => a.held).filter(Boolean)), lain = new Map<string, { x: number; y: number }>();
  if (lays.length) {
    const last = new Map<string, (typeof lays)[number]>();
    for (const k of lays) if (k.f <= g) last.set(k.thing, k);
    for (const k of last.values()) {
      const sits = /^([\w-]+)\.(head|shoulder|arm|back|neck|nose|mouth|chest|belly|lap|knee|foot)$/.exec(k.at ?? ""), host = sits ? acted.find((a) => a.who === sits[1]) : undefined;
      if (host && sits) { if (!host.spot.startsWith("off")) { /* (a load on the shoulder lies along it behind the head: the face is free) */ const big = sits[2] === "shoulder" && !things.get(k.thing)?.creature ? Math.max(0, (things.get(k.thing)?.height ?? 0) - 0.3) : 0; if (big) { const s = partPoint(host, "shoulder"), h = (big + 0.3) * 330; act.loose = [...act.loose.filter((l) => l.id !== k.thing), { id: k.thing, x: s.x - host.face * h * 0.5, y: host.y + 4, lift: Math.max(0, host.y - s.y) - h * 0.1, rot: -host.face * 78, rest: true, on: { who: host.who, part: "shoulder" } }]; continue; } const p = partPoint(host, sits[2] === "head" ? "over" : sits[2] === "arm" ? "hand" : /^(?:shoulder|back)$/.test(sits[2]) ? "shoulder" : sits[2]); act.loose = [...act.loose.filter((l) => l.id !== k.thing), { id: k.thing, x: p.x, y: host.y + (sits[2] === "arm" ? 40 : 4), lift: Math.max(0, host.y - p.y) + (sits[2] === "arm" ? 36 : 0), rot: (k as { turn?: number }).turn ?? 0, rest: true, on: { who: host.who, part: sits[2] } }]; } continue; }
      if (k.line) { act.loose = [...act.loose.filter((l) => l.id !== k.thing), ...(laterOf()?.ropeNow(k as typeof k & { at: string }, g, run[run.length - 1], (g - starts[run[run.length - 1].i]) / meta.sceneFrames[run[run.length - 1].i], acted, layout) ?? [])]; continue; }
      const at0 = layPoint(k, layout);
      if (at0) lain.set(k.thing, { x: at0.x, y: at0.y - at0.lift - 36 });
      if (at0 && k.fly) { const u = (g - k.f) / 30, drop = clamp((u - 2.6) / 0.7); at0.lift = mix(690 + Math.sin(u * 5.2) * 46, 0, drop * drop); at0.x += Math.sin(u * 3.1) * 130 * (1 - drop); at0.rot = Math.sin(u * 4.3) * 38 * (1 - drop); }
      const moved = Math.max(-1, ...acts.filter((x) => x.thing === k.thing && x.f <= g + WIND).map((x) => x.f - WIND));
      if (moved > k.f) continue;
      act.loose = act.loose.filter((l) => l.id !== k.thing);
      const p = at0;
      if (p && !p.rot && !k.wall && !k.hung && !k.fly && LONG.test(`${k.thing} ${things.get(k.thing)?.what ?? ""}`)) p.rot = 88;
      if (p && k.over) { const a = acted.find((q) => q.who === k.over); if (a) p.over = { who: a.who, dx: p.x - a.x, dy: p.y - a.y }; }
      if (p) act.loose.push(p);
    }
  }
  /* (a stick with things hung from it lies across the shoulders: they hang at its ends, and there the camera finds them) */
  for (const a of acted) { const mine = act.loose.filter((l) => l.on?.who === a.who && /^(?:shoulder|back)$/.test(l.on.part)), pole = mine.find((l) => /\b(?:stick|pole|yoke|rod|staff|bamboo|branch)\b/.test(`${l.id} ${things.get(l.id)?.what ?? ""}`)), hung = mine.filter((l) => l !== pole); if (!pole || !hung.length) continue; const sh = partPoint(a, "shoulder"), H = (a.y - partPoint(a, "forehead").y) * 1.12; hung.forEach((l, n) => { const k = hung.length === 1 ? 1 : 1 - (2 * n) / (hung.length - 1); l.x = a.x + k * a.face * H * 0.38; l.lift = Math.max(0, a.y - sh.y - H * 0.38); l.rot = 0; }); pole.x = a.x; pole.rot = 0; pole.lift = Math.max(0, a.y - sh.y); }
  // (what is in, on or under another thing is where that is, and goes where it goes: rice in the pot, a letter in the envelope)
  { const last = new Map<string, (typeof lays)[number]>(); for (const k of lays) if (k.f <= g) last.set(k.thing, k); for (let r = 0; r < 3; r++) for (const k of last.values()) { const m = /^([\w-]+)\.(in|on|under)$/.exec(k.at ?? ""); if (!m || heldNow.has(k.thing)) continue; const b = act.loose.find((l) => l.id === m[1]), who = b ? undefined : acted.find((a) => a.held === m[1] && !a.spot.startsWith("off")), h = who ? partPoint(who, "hand") : undefined; if (!b && !h) continue; /* (a net hangs down from the hand, and what is in it is seen near its foot) */ const up = !b && m[2] === "in" && /(?:^|-)net$/.test(m[1]) ? 60 - (k.lift ?? 0) * 2.3 : k.lift ?? 0;
    act.loose = act.loose.filter((l) => l.id !== k.thing); act.loose.push({ ...(b ?? { y: who!.y + 4, lift: Math.max(0, who!.y + 4 - h!.y - 60), rot: 0, rest: true as const }), id: k.thing, x: (b?.x ?? h!.x) + (k.dx ?? 0), lift: (b?.lift ?? Math.max(0, who!.y + 4 - h!.y - 60)) + up, rot: 0, ...(m[2] === "on" ? {} : { below: true as const }), ...(b?.on ? { on: { ...b.on, up: (b.on.up ?? 0) + (k.lift ?? 0) } } : who ? { on: { who: who.who, part: "hand", up } } : {}) }); } }
  // (what sticks out from under something is drawn before it)
  if (act.loose.some((l) => l.below)) act.loose = [...act.loose.filter((l) => l.below), ...act.loose.filter((l) => !l.below)];
  if (heldNow.size && act.loose.length) act.loose = act.loose.filter((l) => !heldNow.has(l.id));
  // somebody in the back row whose head the one in front (or their lean) would hide steps aside
  const roomy = makeRoom(acted);
  // the small steps of what they do (steps.ts): hands sent to what they work on, bodies bent to reach it
  const stepList: StepNow[] = run.some(({ sh }) => sh.steps?.length) ? run.flatMap(({ sh, i }) => (sh.steps ?? []).map((k) => ({ ...k, /* (how a picture finds somebody, on their knees or with their hands on their head, is there at the cut: nobody is seen getting into it) */ f0: Math.round(starts[i] + k.t * meta.sceneFrames[i]) - (k.t === 0 && g >= starts[i] && (k.do === "kneel" || k.do === "hold" && k.target?.startsWith("self.")) ? 24 : 0), f1: Math.round(starts[i] + Math.min(1, k.t + k.d) * meta.sceneFrames[i]) }))) : [];
  const stepped = stepList.length ? playSteps(roomy, stepList, g, { layout, loose: act.loose, lain, thingTall: (id) => things.get(id)?.height ?? 0.4 }) : { actors: roomy, touch: {} };
  // what they wear by now, over the whole reel (a wig that came off stays off in the next place)
  const wearKeys = staging.shots.some((sh) => sh.wears?.length) ? staging.shots.flatMap((sh, i) => (sh.wears ?? []).map((k) => ({ ...k, f: Math.round(starts[i] + k.t * meta.sceneFrames[i]) }))).sort((a, b) => a.f - b.f) : [];
  const dressed = new Map<string, ReturnType<typeof wornAt>>();
  if (wearKeys.length) /* (an animal too) */ for (const who of new Set(wearKeys.map((k) => k.who))) { const w = wornAt(who, wearKeys, g); for (const o of w.on) if (o.thing) o.what = things.get(o.thing)?.what; if (w.off.length) dressed.set(who, w); }
  const actors = dressed.size ? stepped.actors.map((a) => { const w = dressed.get(a.who); return w ? { ...a, off: w.off, ...(w.on.length ? { worn: w.on } : {}) } : a; }) : stepped.actors;
  // the lights of the place: out or on again, a few frames of change
  let blackout = 0;
  const unlit = new Set<string>(), pocketLit = new Map<string, number>();
  for (const k of at((sh) => sh.lights)) if (g >= k.f) { if (k.who) { if (k.on) pocketLit.set(k.who, g - k.f); else pocketLit.delete(k.who); } else if (k.source) { if (k.on) unlit.delete(k.source); else unlit.add(k.source); } else if (k.on || plan?.place !== "outdoor" || plan.light !== "day") { blackout = mix(blackout, k.on ? 0 : k.k ?? (plan.place === "outdoor" ? 0.25 : 1), clamp((g - k.f + 1) / (k.on ? 5 : 3))); /* eyes get used to the dark: after a moment the faces can be read again */ if (!k.on && blackout > 0.62) blackout = mix(blackout, 0.62, clamp((g - k.f - 30) / 40)); } }

  const shades = shadesAt(at((sh) => sh.shades), g), glass = glassAt(at((sh) => sh.glass), g);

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

  const { ci, cam, cams, shake } = cameraNow(shot, act.shake, frame, durationInFrames, timeline.fps || 30);

  // speech
  const speaker = shot.say ? actors.find((a) => a.who === shot.say) : undefined;
  const audio = (scene.audioDurationSec ?? durationInFrames / timeline.fps) * timeline.fps;
  const talking = frame > 3 && frame < audio;
  const talk = talking && Math.sin(frame * 0.33) > -0.7 ? 0.3 + 0.7 * Math.abs(Math.sin(frame * 0.8)) : 0;
  const screen = SCREENS[Math.floor(g / 22) % SCREENS.length];
  // a new place dips in from black
  const prevSet = index > 0 ? staging.shots[index - 1]?.set ?? 0 : setIdx;
  const dip = prevSet !== setIdx && frame < 7 && !/* (one picture for each phrase: hard cuts only) */ staging.shots[index]?.cam?.[0]?.lens?.setup?.startsWith("ph-") ? 1 - frame / 7 : 0;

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
  /** how far somebody is turned to face us in the middle of turning round (0 not at all): nobody flips over between two frames */
  const turnedAt = (who: string, face: number): number => {
    if (!keysOf.has(who)) return 0; const at = (f: number) => wayAt(cast, who, f).face; if (at(g) !== face) return 0;
    for (let d = 1; d <= 4; d++) { const was = at(g - d), next = at(g + d); if (was !== undefined && was !== face) return 1 - (d - 0.5) / 5; if (next !== undefined && next !== face) return 1 - (d - 0.5) / 5; } return 0;
  };
  /** the mood the direction gives somebody at a frame of this shot */
  const moodAt = (who: string, f: number): Mood | undefined => { return keysOf.has(who) ? wayAt(cast, who, from + f).mood : undefined; };
  return { act, from, turnedAt, moodAt, targets, shake, dip, g, staging, shot, plan, layout, things, actors: shown, pieces, dark, night, cam, speaker, talking, /** the seconds of the scene in which somebody speaks */ speech: [3 / timeline.fps, audio / timeline.fps] as const, talk, screen, chars: dressed.size ? (timeline.characters ?? []).map((c) => { const w = dressed.get(c.id); return w ? charWithout(c, w.off) : c; }) : timeline.characters ?? [],
    /** what hands touch this frame (steps.ts), and 0..1 how far the lights of the place are out (blackout.tsx draws it) */
    touch: stepped.touch, blackout, unlit, /** a phone alight in somebody's pocket, and for how many frames */ pocketLit,
    /** the shadows and the glasses of the story (shades.ts); shades null: it says nothing about them */
    shades, glass,
    /** contract v2 (see types.ts): the shot's seed and a seeded draw, its time, its curves and what they resolve to */
    seedKey, seed, rand: (salt: string | number) => rand(seed, salt), shotT, curves, timeOfDay, weatherIntensity, waterLevel,
    set, view, hidden, era, tone, gravity,
    /** the live camera move (null: none); its `post` is the picture transform MainVideo applies */
    /** the contact bus (contact.ts): this shot's contacts, `age` frames since each landed (draw a symbol while 0 ≤ age < ~9) */
    contacts: contactsNear(contactsFor(staging, timeline), index, g) };
}
