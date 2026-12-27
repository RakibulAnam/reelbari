import { shapeOfFeeling, type Felt } from "./feel";
import { BASE, BASE_HIP, dimsOf, solveFig } from "../character/body/proportions";
import type { Mood, Pose } from "../stage/rig";
import { bodyOf, legsAt, type Body, type Limb } from "./body";
import { ID, add, along, at, bend, clamp, cross, dist, dot, into, len, links, mix, mix3, moved, mul, rad, scaled, smooth, sub, turned, unit, way, wordsOf, type P3, type Xf } from "./math";
import { BIRDS, kinOf } from "./kin";
import type { Recipe } from "./schema";
import { strike as strikeOf } from "../stage/strike";
import { FREE_YAW, NONE, bendTo, boneWay, giveMore, handXf, heldIn, markAt, partOf, roundOf, signsOf, turning, within, type Aim, type Free, type Give, type HandSize, type Sign } from "./build/marks";
import type { MarkName, Touch } from "./build/types";
import { boundsOf, groupsOf } from "./view";

/**
 * THE solver: where every bone of any body is, for what it is doing now. The stage's own poses go in (limb angles made
 * for one grown-up's body) and are re-told on this body: a hand that touched the face touches THIS face, seated legs
 * bend to reach the floor and dangle when they cannot, feet are planted while they carry weight, an elephant waves its
 * trunk where a person waves a hand. Pure numbers, the same at any frame, never throws.
 *
 * The space (contract): 1 is a grown-up's height, the origin is the spot the actor stands or sits on, x to the
 * character's left, y up, z to its front.
 */
export type Joint = { at: P3; /** which way it points out of the body */ dir: P3; /** how big it is there */ r: number };
export type Grasper = Joint & {
  /** what it is on this body: no hands means the mouth, a beak, a tentacle, a spout */
  by: "hand" | "mouth" | "beak" | "trunk" | "tentacle" | "claw" | "wing" | "foot" | "spout";
  side: "left" | "right" | "middle";
  /** where its arm starts, and how far it reaches from there */
  root: P3; reach: number;
};
export type Foot = Joint & { side: "left" | "right" | "middle"; root: P3 };
export type Joints = {
  head: Joint; mouth: Joint;
  /** in order of use: the first is the one that waves and takes (never empty). The first is the character's RIGHT hand: the near one when it faces the right of the picture */
  graspers: Grasper[];
  feet: Foot[]; seat: Joint; back: Joint;
  contacts: { chin: Joint; belly: Joint; hip: Joint };
};
export const POSTS = ["stand", "sit", "ground", "lie", "ride", "free"] as const;
export type Post = (typeof POSTS)[number];
export type Hold = {
  /** what it is (the stage's word or a thing's id) */
  what: string;
  /** which grasper: 0 the first, 1 the second */
  by?: 0 | 1;
  /** its longest side, in grown-ups, so it can be kept off the face */
  size?: number;
};
/** What one character is doing at one moment: act.ts makes it from the stage, or write one by hand. Everything is optional. */
export type Acting = {
  post?: Post;
  /** 0..1 how far the body has settled from standing into `post` */
  settle?: number;
  /** seated or riding: how far the floor is under the spot (0.2 a chair) */
  seat?: number;
  /** the stage's pose, its upper body and head (rig.tsx): degrees, near = the character's right */
  pose?: Pose;
  /** a thing that has just come (it is in `hold` too) or just gone: how much the arm carries of it, 0..1 */
  grip?: { what: string; k: number };
  /** a step to the side, to make room: how far in all (grown-ups, the way it faces) and how much of it is done */
  aside?: { d: number; u: number };
  /** walking: how far it has come, in grown-ups, along its way (feet stay planted on it), and 0..1 how much of a walk it is */
  walk?: { dist: number; k?: number; run?: boolean; /** steps so far (2 to one), and how far two of them go, when the whole way is known */ cyc?: number; stride?: number; /** 1..0 the feet come together at the end of a way that was not a whole number of steps */ gather?: number };
  mood?: Mood; /** finer than the mood */ feel?: Felt; /** 0..1 */ talk?: number; look?: [number, number]; blink?: boolean;
  hold?: Hold[];
  /** a grasper sent to a point of the body's space, `k` 0..1 of the way (hand-overs, steps: grasper 0 or 1) */
  reach?: { by: 0 | 1; to: P3; k?: number; /** the arm may get this many times its length for it (default STRETCH) */ long?: number; /** a call: the hand goes to this body's own ear, on its own side, however big the head is ("mid": what is held is gripped in its middle, so the hand is beside the ear and not under it) */ ear?: boolean | "mid"; /** round somebody who stands at their chest already: the arms do it, the body does not dive after them ("hand": from hand to hand, the chest may turn to it and lean a little, nobody steps into the other) */ hug?: boolean | "hand" }[];
  /** what the head turns to */
  lookAt?: P3;
  /** riding: feet on pedals or a footboard, in the body's space (the hands on the bar are `reach`), and how far back on the seat a big belly sits */
  ride?: { rests?: [P3, P3]; back?: number };
  /** what the body does under the pose (stage/perform.ts), in body heights and degrees: the hips over the planted feet, the trunk to its left, the head to its left, how far it is turned to face us */
  life?: { /** 0..1 how much of its stretch an arm may use now: it grows and shrinks over a few frames */ grow?: number; /** faces of the people beside them, in the picture (x the way this body faces, y up, from its spot): its hands keep out of them */ faces?: { x: number; y: number; r: number }[]; x: number; z: number; dip: number; roll: number; turn: number; front: number; side?: number; /** hands held clear of the body: out, up and forward from the shoulder in arm lengths */ hands?: { by: 0 | 1; to: P3; k: number }[]; /** on the way from one pose to the next */ strike?: { from: Pose; to: Pose; k: number; /** how much of `to` the pose already has, when it is not told by k */ e?: number }; /** which hand an act is done with is settled by the act, on the way down from it too */ hand?: { by: Pose; k: number }; /** the arms in the frames around this one, the middle one now */ near?: { armN: [number, number]; armF: [number, number] }[]; /** a style's own walk, as shares of this body's: how long a step, how much up and down, how much swing of the arms */ gait?: { step?: number; bob?: number; arms?: number }; /** 0..1 no breath and no sway: a drawing that is held */ still?: number };
  /** off the ground by this much */
  lift?: number;
  /** only where the body is, for whoever measures: the hanging cloth is not worked out */
  bare?: true;
  /** hands on named places of a body, this one's own (another's: that point as a P3, from marks.ts markAt): they win over the pose's angles. Only for a body made for a style */
  touches?: Touch[];
  /** post "free": a body carried by water, air, a rope or its hands (marks.ts freeOf makes it from the world's numbers) */
  free?: Free;
};
export type FaceState = {
  mood: Mood;
  /** 0 open .. 1 shut, each eye the same */
  lid: number;
  /** where the pupils are, -1..1 to the character's left and up */
  look: [number, number];
  /** 1 normal; a startled eye is bigger */
  wide: number;
  /** the mouth: 0..1 open, -1..1 frown to smile, and how wide against its rest width */
  open: number; smile: number; stretch: number;
  /** -1 worried .. 1 cross, and how far the brows are raised (-1..1) */
  brow: number; raise: number;
  /** what is felt, finer than the mood (feel.ts); the eyes shut in two arches, water from them, teeth set on each other, one corner higher (0..1 each) */
  feel: string; arch: number; tears: number; grit: number; skew: number;
};
export type LimbNow = { limb: Limb; /** root, middle joints, tip */ points: P3[] };
export type Frame = {
  body: Body;
  /** every bone, in body space */
  bones: Record<string, Xf>;
  joints: Joints;
  limbs: LimbNow[];
  face: FaceState;
  /** what the hands hold for the stage: put its grip at `at.p`, its up along `at.y`, its front along `at.z` */
  held: { what: string; grasper: number; at: Xf }[];
  /** the recipe's own carried things that are put away because that hand is busy */
  hidden: Set<string>;
  /** standing 0 .. 1 settled in its seat, for a style that wants to know */
  post: Post; settle: number;
  /** 0..1 how much of what it does goes forward (a step, a pointing or giving arm): a flat style turns it further for that */
  forward: number;
  /** how far out the legs stand (x) and step (z) at each of the four bones of a hem, for a style that cuts skirts narrower than the recipe does */
  hem?: { x: number; z: number }[];
  /** down on one knee: the leg whose foot is planted in front of the body */
  kneels?: string;
  /** down on the heels, both knees up */
  squats?: true;
  /** 0..1 turned to face us, half way round (view.ts) */
  front?: number;
  /** what the hands of a body made for a style touch now, and how far each is from it (body units): more than .02 of its height means it cannot get there */
  touched?: { hand: 0 | 1; name: string; at: P3; miss: number }[];
  /** the hand that lacks most, for another round of giving way */
  short?: { by: 0 | 1; d: number; flat: P3; /** 1 straight above the shoulder: no bow brings it nearer */ rise: number };
};

const ADULT = dimsOf({ age: "adult", build: "average", height: "medium", jitter: 0 });
export const STAND: Pose = { lean: 0, head: 0, armN: [6, 12], armF: [-6, 2], legN: [3, 0], legF: [-4, 0], hip: BASE_HIP };
type Gait = { step: number; lift: number; duty: number; sway: number; bob: number; lean: number; arms: number };
const GAIT: Record<Recipe["movement"]["walk"], Gait> = {
  steady: { step: 1, lift: 0.16, duty: 0.6, sway: 2, bob: 0.02, lean: 3, arms: 1 }, bouncy: { step: 1.05, lift: 0.3, duty: 0.54, sway: 3, bob: 0.1, lean: 2, arms: 1.3 },
  shuffle: { step: 0.55, lift: 0.05, duty: 0.72, sway: 3, bob: 0.01, lean: 8, arms: 0.4 }, strut: { step: 1.15, lift: 0.22, duty: 0.58, sway: 5, bob: 0.05, lean: -5, arms: 1.4 },
  waddle: { step: 0.7, lift: 0.16, duty: 0.64, sway: 11, bob: 0.03, lean: 0, arms: 0.7 }, limp: { step: 0.75, lift: 0.12, duty: 0.62, sway: 6, bob: 0.07, lean: 6, arms: 0.6 },
  tiptoe: { step: 0.7, lift: 0.34, duty: 0.6, sway: 2, bob: 0.03, lean: 9, arms: 0.3 }, stomp: { step: 0.9, lift: 0.36, duty: 0.66, sway: 7, bob: 0.06, lean: 5, arms: 1.1 },
  hop: { step: 1.2, lift: 0.4, duty: 0.4, sway: 0, bob: 0.25, lean: 4, arms: 0.8 }, glide: { step: 0.9, lift: 0.04, duty: 0.75, sway: 0, bob: 0, lean: 3, arms: 0.2 },
  slither: { step: 0.9, lift: 0.05, duty: 0.75, sway: 4, bob: 0, lean: 2, arms: 0.4 }, roll: { step: 1, lift: 0.1, duty: 0.7, sway: 0, bob: 0, lean: 3, arms: 0.5 }, scuttle: { step: 0.6, lift: 0.22, duty: 0.56, sway: 2, bob: 0.02, lean: 4, arms: 0.5 },
};
/** a run: how long a foot is on the ground in its round (both are off it between two steps) */
const RUN = 0.3;
/** how far one whole step cycle takes this body, in grown-ups */
const wraps = new WeakMap<Body, number>();
/** (a sari or a lungi goes round both legs: whoever wears one takes shorter steps, and the hem is no bell) */
const wrapStep = (b: Body): number => { if (!b.recipe.build) return 1; let k = wraps.get(b); if (k === undefined) { k = b.recipe.garments.some((g) => /sari|saree|lungi|sarong|wrap|dhoti|thami/i.test(`${g.what} ${g.shape}`) && g.length > 0.6 && ["bottom", "full"].includes(g.slot)) ? 0.72 : 1; wraps.set(b, k); } return k; };
export function strideOf(b: Body): number {
  const leg = b.limbs.find((l) => l.use === "leg"), L = leg ? leg.seg.reduce((a, c) => a + c, 0) : 0.35 * b.H;
  return Math.max(0.12, (leg?.kind === "tentacle" ? 0.8 : b.form === "level" && b.limbs.filter((l) => l.use === "leg").length > 4 ? 0.9 : 1.7) * L * GAIT[b.recipe.movement.walk].step) * wrapStep(b);
}
/** how far somebody walking is turned to the side (view.ts at `forward` 1): a step is seen this much shorter */
const WALK_YAW = 62;
const root0 = (y: number): P3 => [0, y, 0];
/** how much longer an arm gets when it reaches for something: a drawn arm gives a little, and nobody has to bow for it */
export const STRETCH = 1.22;
/** and how far its shoulder comes forward, as a share of how far it is from the middle */
export const TWIST = 0.55;
const HANGS = /bag|basket|case|bucket|lantern/;
/** things that stand on the ground beside whoever holds them */
const TALL = /cane|staff|walking stick|stick|broom|pole|spear|lathi|oar/;
const wrap = (v: number) => ((v % 1) + 1) % 1;
const sideWord = (s: number) => (s < 0 ? "right" : s > 0 ? "left" : "middle") as "left" | "right" | "middle";

/** Every bone and joint of a body for one moment. `time` is in seconds and drives what never stops: breath, tails, tentacles. */
export function solve(b: Body, a: Acting = {}, time = 0): Frame {
  const post = a.post ?? "stand"; if ((post !== "ground" && post !== "lie") || a.ride) return giving(b, a, time);
  const up = sinkOf(b, post) * clamp(a.settle ?? 1); return giving(b, up ? { ...a, lift: (a.lift ?? 0) + up } : a, time);
}
/** a hand that is too far away: the chest turns to it, then the back leans, then a step is taken. An older body does it its own way, in frame() */
function giving(b: Body, a: Acting, time: number): Frame {
  let f = frame(b, a, time); if (!b.recipe.build || a.post === "free" || (!a.reach?.length && !a.touches?.length)) return f;
  const o = { L: b.spine.n * b.spine.seg, X: Math.abs(b.limbs.find((l) => l.use === "arm")?.at[0] ?? 0), H: b.H, turns: a.post !== "lie", leans: a.post === "lie" ? 0 : 15, steps: (a.post ?? "stand") === "stand" && !a.walk && !a.ride, stride: b.recipe.build?.style === "clay" ? 2 : 1 };
  if (a.reach?.some((q) => q.hug)) { const hand = a.reach.some((q) => q.hug === "hand"); o.steps = false; o.turns = o.turns && hand; o.leans = Math.min(o.leans, hand ? 20 : 4); }
  let g = NONE; for (let i = 0; i < 4 && f.short; i++) { g = giveMore(g, f.short.d, f.short.flat, f.short.by, { ...o, leans: o.leans * (1 - smooth(0.25, 0.75, f.short.rise)) }); f = frame(b, a, time, g); } return f;
}
/** how far a body has to come up so that its belly, its skirt or its shell rests ON the floor: measured once per body */
const sinks = new Map<string, number>();
function sinkOf(b: Body, post: "ground" | "lie"): number {
  const k = `${b.key}|${post}`, had = sinks.get(k); if (had !== undefined) return had;
  let up = 0; for (let i = 0; i < 2; i++) { const f = frame(b, { post, settle: 1, lift: up }, 0); up += Math.max(0, boundsOf(groupsOf(f)).y1 - 0.012 * b.H); }
  up = Math.min(up, 0.25 * b.H); if (sinks.size > 400) sinks.clear(); sinks.set(k, up); return up;
}
function frame(b: Body, a: Acting, time: number, give: Give = NONE): Frame {
  const r = b.recipe, H = b.H, bones: Record<string, Xf> = {}, limbsNow: LimbNow[] = [], h = b.head.h;
  const asked = a.post ?? "stand", K = asked === "stand" ? 0 : clamp(a.settle ?? 1), fr = a.post === "free" && b.form === "upright" ? a.free : undefined, posed = fr ? STAND : a.pose ?? STAND, up = b.form === "upright", level = b.form === "level";
  // a body made for a style (recipe/build): it stands as that style stands, its joints have limits and its hands know this body's places
  const B = up && !b.head.onBody ? r.build : undefined, LM = B ? b.limits : undefined, bow = (root: P3, to: P3, p: number, q: number, pole: P3) => (LM ? bendTo(root, to, p, q, pole, LM.knee[1]) : bend(root, to, p, q, pole));
  // a body that is all head has no back to lie on: it settles where it is and shuts its eyes
  const roll = asked === "lie" && (b.head.onBody || b.barrel > 0 || b.limbs.some((l) => l.kind === "wheel")), post: Post = roll ? "ground" : asked;
  const seated = post === "sit" || post === "ride" ? K : 0, onGround = post === "ground" ? K : 0, lying = post === "lie" ? K : 0, down = Math.max(seated, onGround, lying);
  // a hand that carries its own thing keeps it: the free one does the waving
  const armBusy = (q: readonly number[]) => Math.max(smooth(24, 44, Math.abs(q[0])), smooth(46, 76, Math.abs(q[1]))), restsOf = (q: Pose) => 1 - smooth(12, 38, Math.max(Math.abs(q.armF[0]), Math.abs(q.armF[1]) - 24)), free = !a.hold?.length && !a.reach?.length;
  // ... and so does somebody too round for the near hand to come out in front of the belly: it points with the far one
  const otherOf = (posed: Pose) => { const rests = restsOf(posed); return rests * (free && b.carried.some((c) => c.grasper === 0) && !b.carried.some((c) => c.grasper === 1) ? smooth(12, 46, Math.max(Math.abs(posed.armN[0]), Math.abs(posed.armN[1]) - 30)) : free && up && !b.carried.length && b.stout ? smooth(12, 46, posed.armN[0]) * (1 - smooth(112, 135, Math.max(...posed.armN))) : 0); };
  // (which hand it is goes with the act, not with where the arm is on its way: it never changes over in the middle)
  const st = a.life?.strike, other = st ? mix(otherOf(st.from), otherOf(st.to), smooth(0, 1, st.k)) : a.life?.hand ? mix(otherOf(posed), otherOf(a.life.hand.by), a.life.hand.k) : otherOf(posed);
  const two2 = (p: readonly number[], q: readonly number[], k: number): [number, number] => [mix(p[0], q[0], k), mix(p[1], q[1], k)];
  const keepsLow = (i: 0 | 1) => b.carried.some((c) => c.grasper === i) && !a.hold?.some((q) => (q.by ?? 0) === i), hang = (p: Pose): Pose => ({ ...p, armN: keepsLow(0) ? two2(p.armN, STAND.armN, armBusy(p.armN)) : p.armN, armF: keepsLow(1) ? two2(p.armF, STAND.armF, armBusy(p.armF)) : p.armF });
  const ready = (p: Pose): Pose => hang(other ? { ...p, armN: two2(p.armN, STAND.armN, other), armF: two2(p.armF, p.armN, other) } : p), pose = ready(posed);
  // on the way between two poses a hand goes from its place in the one to its place in the other. (Angles half way between folded arms
  // and a shrug say something else altogether, and the hand would leap there and back.) What was laid over the pose goes along
  const ways = st && up && free ? (() => { const e = st.e ?? strikeOf(st.k), mid = (k: "armN" | "armF"): [number, number] => two2(st.from[k], st.to[k], e), over = (q: Pose): Pose => { const m = (k: "armN" | "armF"): [number, number] => { const c = mid(k); return [q[k][0] + posed[k][0] - c[0], q[k][1] + posed[k][1] - c[1]]; }; return ready({ ...posed, finger: q.finger, armN: m("armN"), armF: m("armF") }); }; return { a: over(st.from), b: over(st.to), k: smooth(0, 1, st.k) }; })() : null;
  const pace = a.life?.gait, alive = 1 - clamp(a.life?.still ?? 0), g0w = GAIT[r.movement.walk], g = pace ? { ...g0w, bob: g0w.bob * (pace.bob ?? 1), arms: g0w.arms * (pace.arms ?? 1) } : g0w, stride = strideOf(b) * (pace?.step ?? 1), wk = a.walk ? clamp(a.walk.k ?? 1) * (1 - down) : 0, run = a.walk?.run ? 1 : 0;
  const planned = a.walk?.cyc !== undefined && !!a.walk.stride, cyc = planned ? a.walk!.cyc! + (run ? RUN : g.duty) / 2 : a.walk ? a.walk.dist / (stride * (1 + 0.5 * run)) : 0, turn = Math.sin(cyc * Math.PI * 2);
  const seed = (r.seed % 97) / 9, tt = time * r.movement.speed;
  const idle = r.movement.idle, breath = Math.sin(tt * 2.1 + seed) * (idle === "still" ? 0.3 : 1) * alive;
  const swayI = (idle === "sway" ? 3 : idle === "fidget" || idle === "twitch" ? 1.5 : 0.6) * Math.sin(tt * 1.3 + seed * 2) * (1 - lying) * alive;
  const legs = b.limbs.filter((l) => l.use === "leg"), merm = b.limbs.some((l) => l.id === "tail99"), feetFlat = !legs.length;
  const seat = a.seat ?? 0.2, L = b.spine.n * b.spine.seg, g0 = b.girth(0);
  const lean = roll ? 7 * K : pose.lean, lieBack = lying && up && r.plan !== "blob" ? lying : 0;
  // ───── what the pose does to legs (a kick, a hop, a deep knee bend): only a body with two of them takes it literally
  const two = up && legs.length === 2 && legs.every((l) => l.seg.length === 2);
  const crouch = two && post === "stand" ? clamp((BASE_HIP - pose.hip) / BASE_HIP, 0, 0.7) * (1 - down) : 0, jump = clamp((pose.hip - BASE_HIP) / BASE_HIP, 0, 0.5) * (1 - down) * Math.max(b.spine.hip, 0.15 * H);
  // ───── the root: where the spine starts ─────
  const bottomR = up ? L * 0.1 : g0.rz * 0.8, legR = legs[0]?.r0 ?? 0;
  // somebody dressed, on two legs, skips from foot to foot; a frog or a rabbit as it is leaps with both
  const skip = two && r.movement.walk === "hop" && r.garments.some((q) => ["top", "bottom", "full", "outer"].includes(q.slot));
  const hop = skip ? (0.5 - 0.5 * Math.cos((cyc - g.duty / 2) * Math.PI * 4)) * wk : (r.movement.walk === "hop" || feetFlat && !merm && b.form === "upright" && !["glide", "slither", "roll"].includes(r.movement.walk)) && wk ? Math.abs(Math.sin(cyc * Math.PI * (legs.length ? 1 : 2))) * wk : 0;
  const glide = feetFlat && up && !["blob"].includes(r.plan) && wk && !hop ? 0.03 * H * wk : 0;
  const bob = run && two && !skip ? /* (off the ground between two steps) */ (Math.max(0, -Math.cos((cyc - RUN / 2) * Math.PI * 4)) * 0.075 * H - 0.01 * H) * wk : legs.length && !skip ? Math.cos(cyc * Math.PI * 4) * -0.5 * g.bob * b.spine.hip * wk : 0;
  /** down on one knee, 0..1: said by a pose whose one shin lies back along the floor under a bent hip */
  const kneel = two && post === "stand" && !a.walk ? smooth(20, 80, Math.max(-pose.legF[1], -pose.legN[1])) * smooth(0.12, 0.42, crouch) : 0;
  let standY = b.spine.hip * (1 - crouch * mix(Math.min(pose.legN[0], pose.legF[0]) > 60 ? mix(0.9, 0.99, smooth(60, 85, Math.min(pose.legN[0], pose.legF[0]))) : 0.9, 1 / Math.max(0.2, crouch) * 0.42, kneel)) + jump + bob + hop * (skip ? 0.035 : legs.length ? 0.12 : 0.1) * Math.min(H, 0.9) + glide;
  if (b.form === "fish" || (r.plan === "machine" && feetFlat)) standY += Math.sin(tt * 2 + seed) * 0.02 * H;
  if (two && wk) standY -= 0.012 * H * wk;
  const many = level && legs.length > 4, sitY = many ? b.spine.hip * 0.6 : b.barrel ? b.spine.hip * 0.62 : up ? Math.max(bottomR * 0.92, legR * 0.8) : level ? g0.rz * 0.72 : b.form === "bird" ? g0.rz * 0.55 : b.spine.hip;
  const lieY = up ? (r.plan === "blob" ? sitY : Math.max(b.girth(0.5).rz * 0.95, 0.04 * H)) : level ? b.girth(0.5).rz * 0.92 : b.form === "fish" ? b.girth(0.5).rz : g0.rz * 0.8;
  let rootY = mix(mix(standY, sitY, Math.max(seated, onGround)), lieY, lying) + (a.lift ?? 0);
  // the weight: the hips go over one foot, both feet stay down
  const life = fr ? undefined : a.life, onFeet = life ? (1 - down) * (1 - wk) : 0; if (life) rootY -= life.dip * H * (B ? 1 - down : onFeet);
  // ... and somebody who simply stands has it on one leg: that hip is the higher one, the chest leans back over it, the other knee is loose
  const S0 = B?.stance, eased = S0 && !fr ? (1 - down) * (1 - wk) * (1 - kneel) * (1 - smooth(0, 0.15, crouch)) * (a.aside ? 0 : 1) : 0, over = r.seed % 2 ? 1 : -1, relax = (S0?.hip ?? 0) * eased, stepped = len(give.step), legAll = two ? legs[0].seg[0] + legs[0].seg[1] : 0;
  // (the hips are as high as a nearly straight leg under them lets them be)
  if (eased) { const X = (life ? life.x * H * onFeet : 0) + over * 0.024 * H * relax, Z = life ? life.z * H * onFeet : 0; let top = Infinity; for (const l of legs) { const s = l.side || 1, up1 = s * over * Math.abs(l.at[0]) * Math.sin(rad(5.5 * relax)); top = Math.min(top, l.stand[1] + Math.sqrt(Math.max(0, (legAll * 0.9985) ** 2 - (l.stand[0] - X - l.at[0]) ** 2 - (l.stand[2] - Z + (s === over ? 0 : 0.05 * H * relax)) ** 2)) - up1); } if (Number.isFinite(top) && two) rootY = mix(rootY, top - (life?.dip ?? 0) * H * 0.7, eased); }
  if (B) rootY -= (stepped ? legAll - Math.sqrt(Math.max(0.2 * legAll * legAll, legAll * legAll - (0.78 * stepped) ** 2)) : 0);
  if (b.barrel) bones.barrel = turned(root0(rootY), 0);
  // ───── the spine ─────
  const hunch = r.torso.hunch * (1 - lieBack), gl = (g.lean + run * 13) * wk;
  const leanK = up ? 1 : level ? 0.12 : b.form === "bird" ? 0.35 : 0.2, sway = (turn * g.sway * wk + (life ? swayI * 0.5 + life.roll : swayI)) * (up ? 1 : 0.4), stiff = r.plan === "object" || (r.plan === "machine" && r.torso.shape === "box");
  const rest = b.spine.pitch, sitPitch = many ? rest - 6 : level ? 34 : b.form === "bird" ? 44 : rest, up0 = mix(rest, up ? (hunch > 0 ? 0 : hunch * 10) : sitPitch, level || b.form === "bird" ? Math.max(seated, onGround) : up ? 1 : 0);
  // what is out of an arm's reach is leaned to
  // ... first with the shoulder brought forward, then with the back; deep only for something low
  let stoop = give.lean, twist = 0; const far = up && !b.head.onBody && !lying && a.reach?.length ? b.limbs.find((l) => l.use === "arm") : undefined;
  if (far) for (const q of a.reach!) { if (q.long) continue; const k = clamp(q.k ?? 1), sh: P3 = [0, rootY + L * 0.86, stiff ? 0 : Math.abs(far.at[0]) * TWIST * k], arm = far.seg.reduce((x, y) => x + y, 0), d = Math.hypot(q.to[1] - sh[1], q.to[2] - sh[2]) - arm * STRETCH * 0.97; if (B) { /* (this body gives way by rounds, see giving(): only what lies low is bowed to at once) */ const low = smooth(0.3 * H, 0.62 * H, sh[1] - q.to[1]); if (d > 0) stoop = Math.max(stoop, clamp(d / (L * 0.8)) * 60 * low * k); continue; } if (d > 0) stoop = Math.max(stoop, Math.min(clamp(d / (L * 0.8)) * 55, mix(16, 40, smooth(0.05 * H, 0.4 * H, sh[1] - q.to[1]))) * k); twist += (q.by ? -1 : 1) * k; }
  const back = up ? mix(lean * (onGround ? 0.8 : 1), -84, lieBack) + gl + stoop : lean * leanK * (1 - down * 0.6);
  let root: P3 = [0, rootY, -(a.ride?.back ?? 0)];
  if (level || b.form === "bird") { const c = Math.sin(rad(rest)) * L * 0.5; root = [0, rootY, mix(-c, level ? -c * 0.55 : -c, Math.max(seated, onGround))]; }
  if (life) root = [root[0] + life.x * H * onFeet, root[1], root[2] + life.z * H * onFeet];
  if (B) root = [root[0] + over * 0.024 * H * relax + give.step[0], root[1], root[2] + give.step[2]];
  let p = root;
  if (b.form === "snake" || b.form === "fish") p = snakeSpine(b, bones, a, { cyc: a.walk?.dist ?? 0, wk, down, lying, tt, seed, rootY, H });
  else for (let i = 0; i < b.spine.n; i++) {
    const t = (i + 0.5) / b.spine.n, bendK = stiff ? mix(0.45, 1, lieBack) : up ? mix(0.55, 1.2, t) : 1;
    const own = S0 && !fr ? (S0.spine * mix(0.5, 1.2, t) * (i ? 1 : 1 - 0.85 * down) + (-S0.chest * (i === b.spine.n - 1 ? 1 : 0.2)) * (1 - down * 0.5)) * (1 - lieBack) : 0;
    const f = fr ? turned(p, breath * 0.35 * t - (i === 0 && fr.reach?.foot ? 12 : 0)) : turned(p, up0 + back * bendK + (up ? hunch * (B ? 26 : 60) * t * t * 1.3 : hunch * -14 * t) + breath * 0.35 * t + own, stiff ? 0 : turn * -5 * wk * (t - 0.3) + clamp(twist, -1, 1) * Math.asin(TWIST) * 57.3 * smooth(0, 0.8, t) + (B ? give.turn * smooth(0, 0.8, t) : 0), sway * (stiff ? 1 : 0.4 + t * 0.6) + (relax ? over * relax * [5.5, 0.5, -4.5][Math.min(2, i)] : 0));
    const puff = 1 + breath * 0.012 * t;
    bones[`s${i}`] = scaled(f, puff, 1, puff); p = add(p, mul(f.y, b.spine.seg));
  }
  const spineEnd = p, last = bones[`s${b.spine.n - 1}`];
  // ───── neck and head: the head keeps itself nearly upright whatever the back does ─────
  const tilt = pose.head + (S0?.head ?? 0) - (fr?.head ?? 0) + breath * 0.8 + (idle === "look-around" ? Math.sin(tt * 0.7 + seed) * 2 : 0), lk = a.look ?? [0, 0], lookYaw = (life?.turn ?? 0) + (idle === "look-around" ? Math.sin(tt * 0.55 + seed) * 14 : 0) + (idle === "twitch" ? Math.max(0, Math.sin(tt * 5 + seed) - 0.86) * 60 : 0);
  const nod = (a.talk ?? 0) * 2.2 * Math.sin(tt * 9);
  let headX: Xf;
  const gazeAt = (o: P3): { yaw: number; pitch: number } | null => { if (!a.lookAt) return null; const d = sub(a.lookAt, o), yaw = clamp((Math.atan2(d[0], Math.max(0.02, d[2])) * 180) / Math.PI, -55, 55), pitch = clamp((-Math.atan2(d[1], Math.hypot(d[0], d[2])) * 180) / Math.PI, -35, 35); return { yaw, pitch }; };
  if (b.head.onBody) {
    // the body is the head: it has no neck to turn, only itself
    const lp: P3 = [0, b.head.rest[1] - b.spine.hip, 0], i = clamp(Math.floor(lp[1] / b.spine.seg), 0, b.spine.n - 1), s = bones[`s${i}`];
    headX = moved(s, at(s, [0, lp[1] - i * b.spine.seg, 0]));
  } else if (up) {
    const dirN = turned([0, 0, 0], mix((up0 + back * 1.2 + hunch * 55) * 0.8, -84, lieBack), 0, sway), gz = gazeAt(add(spineEnd, [0, h, 0]));
    const f = dirN; bones.n0 = moved(f, spineEnd);
    const o = add(add(spineEnd, mul(f.y, b.neck.seg + h * 0.92 - 0.02 * h)), mul(f.z, 0.06 * h));
    const pitch = lieBack ? mix(tilt, -84 + tilt * 0.6, lieBack) : (lean + gl) * 0.35 + tilt * 0.9 + hunch * 14 + nod + (gz?.pitch ?? 0);
    const hf = turned(o, pitch, lookYaw + (gz?.yaw ?? 0), sway * 0.5 + swayI * 0.6);
    // tipped, it turns about the top of the neck
    const piv = add(spineEnd, mul(f.y, b.neck.seg)), lift = h * 0.9;
    headX = moved(hf, add(piv, add(mul(hf.y, lift), mul(hf.z, 0.04 * h))));
  } else {
    // a long neck: a soft chain from the chest to where the head wants to be
    const chest = b.form === "snake" || b.form === "fish" ? spineEnd : add(spineEnd, mul(last.y, 0)), sitK = Math.max(seated, onGround);
    const home: P3 = b.form === "snake" || b.form === "fish" ? add(chest, [0, b.form === "snake" ? h * 0.5 : 0, h * 0.35]) : [0, b.head.rest[1] + (rootY - b.spine.hip) + (level ? sitK * L * 0.62 : sitK * L * 0.12) - lying * b.neck.n * b.neck.seg * 0.45, mix(b.head.rest[2], b.head.rest[2] * (level ? 0.62 : 0.95), sitK)];
    const bobZ = b.form === "bird" && wk ? (wrap(cyc * 2) < 0.6 ? 0.03 * H * (0.5 - wrap(cyc * 2) / 0.6) : 0.03 * H * ((wrap(cyc * 2) - 0.6) / 0.4 - 0.5)) : 0;
    let goal: P3 = add(home, [Math.sin(tt * 0.9 + seed) * 0.006 * H, (breath * 0.006 - (tilt / 60) * 0.12) * H + Math.cos(cyc * Math.PI * 4) * 0.012 * H * wk, bobZ + clamp(lean / 40, -0.4, 0.5) * 0.18 * H]);
    // with no hand to do it, the mouth goes to what is reached for
    const want = a.reach?.find((q) => graspersAre(b) === "mouth" && q.by === 0);
    if (want && b.neck.n > 1) { const nose = b.face.mouth.at, k = clamp(want.k ?? 1); goal = mix3(goal, add(want.to, [0, -nose[1], -nose[2] - 0.01]), k); }
    const gz = gazeAt(goal), facing = turned([0, 0, 0], tilt * 0.6 + nod + (gz?.pitch ?? 0) * 0.7, lookYaw + (gz?.yaw ?? 0), swayI);
    if (b.neck.n > 1) {
      const pts = links(chest, goal, b.neck.n, b.neck.seg, add(last.y, [0, 0.4, 0]), [0, 1, 0]);
      for (let i = 0; i < b.neck.n; i++) bones[`n${i}`] = along(pts[i], sub(pts[i + 1], pts[i]));
      headX = moved(facing, pts[b.neck.n]);
    } else headX = moved(facing, goal);
  }
  bones.head = headX;
  const muzzleAt = b.parts.find((q) => q.id === "muzzle");
  if (muzzleAt) { const my = Math.min(r.face.nose.y * h, -0.12 * h); const dip = rad(kinOf(r)?.droop ?? 0), c = Math.cos(dip), s = Math.sin(dip); bones.muzzle = { p: at(headX, [0, my, b.front(0, my) * 0.72]), x: headX.x, y: add(mul(headX.z, c), mul(headX.y, -s)), z: add(mul(headX.y, -c), mul(headX.z, -s)) }; }

  // ───── legs ─────
  const spineOf = (l: Limb) => at(bones[l.bone] ?? bones.s0, l.at), touched: NonNullable<Frame["touched"]> = [];
  // carried: the whole body is turned at the end, about the middle of its hips or its soles; what its hands and feet hold on to in the world is brought back into it here
  const head0 = fr?.heading ?? FREE_YAW, seenBack = turned([0, 0, 0], 0, -head0), fromSeen = (q: P3): P3 => way(seenBack, q), mid0: P3 = fr?.from === "feet" ? [0, 0, 0] : root, T0 = fr ? turning(fr, fr.yaw - head0, mid0, [0, 0, 0]) : null;
  /** from the wrist to the middle of the palm, from the ankle to the sole */
  const past = (l: Limb) => (l.use === "leg" ? l.stand[1] : b.marks[l.side < 0 ? "palmR" : "palmL"]?.at[1] ?? l.end * 0.85);
  // (hands over the head go up beside it, and those on a wall lie flat against it with the fingers up; toes go into it)
  const into0 = fr?.reach?.into ? unit(fromSeen(fr.reach.into)) : null, up0w: P3 = into0 ? unit(sub([0, 1, 0], mul(into0, into0[1]))) : [0, 1, 0], holdFor = (l: Limb, q: P3): P3 => {
    let p = fromSeen(q); if (l.use === "arm" && fr!.reach!.clear && T0 && !b.head.onBody) { const X = unit((({ x }) => [x[0], 0, x[2]] as P3)(headXAt())), c = dot(sub(p, headXAt().p), X), L1 = l.seg[0] + (l.seg[1] ?? 0), up1 = Math.max(0, dot(sub(headXAt().p, T0.at(spineOf(l))), headXAt().y)) + b.head.h * 0.55, /* (short arms under a big head: as far out as still leaves the hands above its middle) */ least = Math.min(b.head.rx * 1.04 + l.end * 0.7, Math.abs(l.at[0]) + Math.sqrt(Math.max(0.12 * L1 * L1, L1 * L1 - up1 * up1))), s = l.side < 0 ? -1 : 1; if (c * s < least) p = add(p, mul(X, least * s - c)); }
    if (!into0) return p; const palm = b.marks[l.side < 0 ? "palmR" : "palmL"]?.at, thick = Math.abs(palm?.[0] ?? l.end * 0.4);
    return l.use === "arm" ? sub(sub(p, mul(up0w, past(l))), mul(into0, thick)) : add(sub(p, mul(into0, l.end * 1.45)), mul(up0w, past(l) * 0.15)); };
  const headXAt = () => { const X = bones.head, o = T0!.at(X.p), w = T0!.at(add(X.p, X.x)), h1 = T0!.at(add(X.p, X.y)); return { p: o, x: sub(w, o), y: sub(h1, o) }; };
  // (the world holds people of ordinary build: shorter arms hang nearer to the rope, so the whole body goes there)
  let shift: P3 = [0, 0, 0]; if (fr?.reach && T0) { const pulls = b.limbs.flatMap((l) => { const q = l.seg.length === 2 ? (l.use === "arm" ? fr.reach!.hand : l.use === "leg" ? fr.reach!.foot : undefined)?.[l.side < 0 ? 0 : 1] : null; return q ? [{ to: holdFor(l, q), root: T0.at(spineOf(l)), most: (l.seg[0] + l.seg[1]) * 0.985 + (into0 ? 0 : past(l) * 0.96), arm: l.use === "arm" }] : []; }).sort((p1, p2) => Number(p1.arm) - Number(p2.arm)); for (let n = 0; n < 12; n++) for (const q of pulls) { const d = sub(q.to, add(q.root, shift)), over1 = len(d) - q.most; if (over1 > 0) shift = add(shift, mul(unit(d), over1)); } }
  const T = fr ? turning(fr, fr.yaw - head0, mid0, shift) : null;
  const backWay = (v: P3): P3 => (T ? sub(T.back(v), T.back([0, 0, 0])) : v);
  const freeLimb = (l: Limb, from: P3, A: readonly number[], to: P3 | null | undefined, round: number, most: number): P3[] => {
    const [p1, q1] = l.seg, s = l.side || 1, d0 = boneWay(A[0], s, round, 0.06), mid = add(from, mul(d0, p1)), end = add(mid, mul(boneWay(A[1], s, round, 0.03), q1)), hold = to && T ? T.back(holdFor(l, to)) : null, over2 = into0 ? 0 : past(l), pole = sub(mid, mix3(from, end, 0.5)); let goal = hold;
    // (on hands and knees: what is nearly on the ground is on it)
    if (!goal && T && fr!.ground !== undefined) { const w = T.at(end), y = -fr!.ground + l.end * 0.55; const up = (w[1] - y) / H; /* (it lets go of the floor little by little: no jump of the hand) */ if (up < 0.42) goal = T.back([w[0], y + Math.max(0, (up - 0.14) * 1.5) * H, w[2]]); }
    if (!goal) return [from, mid, end];
    // (legs too short for that ledge find one higher up on the same wall)
    if (hold && l.use === "leg") { const w = add(T!.way(sub(hold, from)), [0, 0, 0]), r1 = (p1 + q1) * 0.985 + over2 * 0.96, flat = Math.hypot(w[0], w[2]); if (Math.hypot(...w) > r1 && flat < r1) { const y = Math.sign(w[1]) * Math.sqrt(r1 * r1 - flat * flat); for (let k = 0; k < 3; k++) hold[k] += [T!.way([1, 0, 0])[1], T!.way([0, 1, 0])[1], T!.way([0, 0, 1])[1]][k] * (y - w[1]); } }
    let q = bendTo(from, goal!, p1, q1, pole, most); if (hold) { for (let n = 0; n < 4; n++) q = bendTo(from, sub(hold, mul(unit(sub(q.end, q.mid)), over2)), p1, q1, pole, most); touched.push({ hand: l.side < 0 ? 0 : 1, name: l.use === "leg" ? "foothold" : "hold", at: hold, miss: dist(hold, add(q.end, mul(unit(sub(q.end, q.mid)), over2))) }); }
    return [from, q.mid, q.end];
  };
  // a body lets itself down until its planted feet are within its legs' reach
  for (const l of legs) {
    const root = spineOf(l), N = l.seg.length, total = l.seg.reduce((x, y) => x + y, 0);
    let to: P3 = [l.stand[0], l.stand[1], l.stand[2]], pole: P3 = level || b.form === "bird" ? [l.side * 0.15, 0, l.knee] : [l.side * (0.12 + r.legs.bow * 1.6), 0, l.knee], toe = 0;
    if (level && legs.length > 4) pole = [l.side * 0.5, 1, 0];
    if (l.kind === "wheel") to = [l.stand[0], l.stand[1] + (standY - b.spine.hip), l.stand[2]];
    else if (l.kind !== "tentacle") {
      if (two && !wk) {
        // the pose's own legs: where its feet are from the hip, on these legs
        const A = l.side < 0 ? pose.legN : pose.legF, S = l.seg[0] / ADULT.thigh, fz = (Math.sin(rad(A[0])) * ADULT.thigh + Math.sin(rad(A[1])) * ADULT.shin) * S, fy = (Math.cos(rad(A[0])) * ADULT.thigh + Math.cos(rad(A[1])) * ADULT.shin) * S;
        to = [l.stand[0], Math.max(l.stand[1] + jump, standY - fy + (total - (ADULT.thigh + ADULT.shin) * S)), l.stand[2] + fz * 0.8];
        /* (down on the heels: both soles stay on the ground, whatever these legs are long) */ if (crouch > 0.34) to = [to[0] + l.side * 0.02 * H * smooth(0.34, 0.44, crouch), mix(to[1], l.stand[1], smooth(0.34, 0.44, crouch)), to[2]];
        if (A[1] < -20) pole = [l.side * 0.2, 0.2, 1];
        if (relax && l.side !== over) to = add(to, [0, 0, 0.05 * H * relax]);
        if (stepped) to = add(to, mul(give.step, l.side > 0 === (give.turn < 0) ? 1.35 : 0.25));
        // one knee: the front foot is planted ahead of the belly with the knee bent over it, the other knee is on the ground and its foot behind
        if (a.aside && !kneel) {
          // a step to the side: the foot on that side goes first and the other one after it; each is set down and stays there while the body comes over it
          const n = Math.max(1, Math.round(Math.abs(a.aside.d) / (0.42 * H))), w = a.aside.u * n, i = Math.min(n - 1, Math.floor(w)), on = clamp((w - i) * 2 - (l.side * a.aside.d > 0 ? 0 : 1)), off = ((i + smooth(0.14, 0.86, on)) / n - a.aside.u) * a.aside.d;
          to = add(to, [off * Math.cos(rad(30)), Math.sin(Math.PI * on) * 0.05 * H, off * Math.sin(rad(30))]);
        }
        if (kneel > 0.01) { const G = b.girth(0.2), front = pose.legF[1] < pose.legN[1] ? l.side < 0 : l.side > 0, s: P3 = front ? [l.side * Math.max(Math.abs(l.at[0]) * 1.25, l.r0), l.stand[1], Math.max(G.rz + G.cz + l.end * 0.9, total * 0.52)] : [l.stand[0], l.end * 0.7, -total * 0.5]; to = mix3(to, s, kneel); pole = mix3(pole, front ? [l.side * 0.35, 1, 0.7] : [l.side * 0.1, -1, 0.9], kneel); }
      }
      if (wk) {
        const ph = wrap(cyc + l.phase), limp = r.movement.walk === "limp" && l.side > 0 ? 0.55 : 1, duty = run ? RUN : g.duty, half = ((planned ? duty * a.walk!.stride! : duty * stride * (1 + 0.5 * run)) / (many ? 1 : Math.sin(rad(WALK_YAW)))) / 2, both = r.movement.walk === "hop" && !skip;
        const q = both ? wrap(cyc) : ph, sw = q < duty ? 0 : (q - duty) / (1 - duty);
        const back = run && two ? 0.13 * total : 0, /* (a runner comes down nearly under the hips and pushes off far behind them; the heel comes up to the seat, the knee goes through in front) */ z = (q < duty ? half - (q / duty) * half * 2 : -half + smooth(0, 1, sw) * half * 2) - back + (back ? Math.sin(Math.PI * Math.max(0, sw * 1.5 - 0.5)) * 0.14 * total : 0), y = q < duty ? 0 : back ? Math.sin(Math.PI * Math.pow(sw, 0.72)) * 0.56 * total * limp : Math.sin(Math.PI * sw) * g.lift * (1 + run) * Math.max(b.spine.hip * 0.7, 0.1 * H) * limp;
        // (how the feet stood is let go of as the walk begins, and taken up again as it ends: nothing leaps on the first frame or the last)
        const A1 = l.side < 0 ? STAND.legN : STAND.legF, fz1 = B && up && two ? (Math.sin(rad(A1[0])) * ADULT.thigh + Math.sin(rad(A1[1])) * ADULT.shin) * (l.seg[0] / ADULT.thigh) * 0.8 + (l.side !== over ? 0.05 * H * (S0?.hip ?? 0) : 0) : 0;
        const was: P3 = [0, 0, clamp(fz1, -0.1 * H, 0.1 * H)], keeps = planned && fz1 ? (1 - smooth(0, 0.8, wk)) * (1 - down) : 0;
        const wt: P3 = [l.stand[0] * (b.form === "bird" ? 0.6 : 1), l.stand[1] + y + (both ? hop * 0.12 * Math.min(H, 0.9) : 0), l.stand[2] + z];
        // (the feet of a planned walk are under it at both ends: they are planted from the first frame, only the lift grows; as the body turns into the way and out of it the back foot is picked up and set down, not dragged round)
        to = planned ? mix3(to, [wt[0], l.stand[1] + (wt[1] - l.stand[1]) * (keeps ? Math.sqrt(wk) : wk) + (q < duty ? Math.sin(Math.PI * (keeps ? Math.sqrt(wk) : wk)) * 0.035 * H * Math.max(smooth(0.35 * duty, 0.7 * duty, q), keeps ? 0.9 : 0) : 0), wt[2]], (1 - down) * (a.walk!.gather ?? 1)) : mix3(to, wt, wk); if (keeps > 0) to = add(to, mul(was, keeps * (a.walk!.gather ?? 1))); toe = q < duty ? (q > duty * 0.75 ? ((q / duty - 0.75) / 0.25) * 28 : 0) : mix(34, -16, sw); toe *= wk;
      }
    }
    if (l.kind === "tentacle" && N > 2) {
      const ph = wrap(cyc + l.phase), ripple = Math.sin(tt * 1.7 + l.phase * 6.28) * 0.02 * H;
      to = add(l.stand, [0, Math.max(0, Math.sin(ph * 6.283)) * 0.08 * H * wk, Math.cos(ph * 6.283) * stride * 0.25 * wk + ripple]);
      if (seated) to = mix3(to, [to[0] * 0.85, to[2] > 0 ? -Math.min(seat - l.r1, total * 0.55) : l.r1, to[2] > 0 ? to[2] * 0.75 : to[2] * 0.9], seated);
    }
    const w = Math.abs(l.at[0]);
    if (many && !lying) { /* it lowers itself between its legs */ }
    else if (seated && l.kind !== "tentacle") {
      let s: P3;
      if (b.barrel) { s = [l.stand[0] * 1.15, l.stand[1] - (l.stand[2] > -0.1 * H ? Math.min(seat, total * 0.3) * 0 : 0), l.at[2] + total * 0.42]; pole = [l.side * 0.3, 1, 0]; }
      else if (level) s = l.stand[2] > 0 ? [l.stand[0] * 0.8, l.stand[1], root[2] + total * 0.12] : [l.stand[0] * 1.25, l.stand[1], root[2] + Math.min(total * 0.8, L * 0.4)];
      else if (b.form === "bird") s = [l.stand[0], l.stand[1] * 0.7, root[2] + total * 0.12];
      else { const A = l.side < 0 ? 0.015 : -0.015, foot = l.end * 0.55, thigh = l.seg[0], fy = Math.max(-seat + foot, rootY - l.seg[1] * 0.98); s = [l.side * (w + legR * 0.25), fy, thigh * (rootY + seat - foot < l.seg[1] * 0.98 ? 1.0 : 0.97) + (g0.rz * 0.1) + A * H]; pole = [l.side * (0.1 + r.legs.bow), 1, 0.25]; }
      to = mix3(to, s, seated); toe *= 1 - seated;
      if (l.kind === "wheel") to = [to[0], Math.max(to[1], -seat + l.end), to[2]];
    }
    if (a.ride?.rests && seated && up) { const q = a.ride.rests[l.side > 0 ? 1 : 0]; to = mix3(to, [l.side * Math.max(w, 0.035), q[1], q[2]], seated); }
    if (many && onGround) { /* the same */ }
    else if (onGround && b.barrel) { to = mix3(to, [l.stand[0] * 1.15, l.stand[1], l.at[2] + total * 0.42], onGround); pole = [l.side * 0.3, 1, 0]; }
    // cross-legged: the shins cross in front of the belly, however far forward that is
    else if (onGround) { const lap = b.girth(0.12), out = lap.cz + lap.rz + l.end * 0.7, s: P3 = up ? [l.side * -Math.max(w * 0.35, (out - total * 0.42) * 0.3), l.end * 0.6 + (l.side > 0 ? l.r1 * 1.3 : 0), Math.max(out, Math.min(total * 0.42, g0.rz + total * 0.3))] : level ? (l.stand[2] > 0 ? [l.stand[0] * 0.8, l.stand[1], root[2] + total * 0.12] : [l.stand[0] * 1.25, l.stand[1], root[2] + Math.min(total * 0.8, L * 0.4)]) : [l.stand[0], l.stand[1] * 0.6, root[2] + total * 0.12]; to = mix3(to, s, onGround); if (up) pole = [l.side * 1, 0.25, 0.35]; }
    if (lying) { const s: P3 = up ? [l.side * w * 1.05, Math.max(l.end * 0.9, rootY * 0.7), total * 0.985] : [l.stand[0] * 1.15, l.end * 0.5, root[2] + (l.stand[2] > 0 ? 1 : -0.3) * total * 0.8]; if (B && two) { // (the pose's own legs, 90 along the floor and more than that up from it: every style falls its own way)
      const A = l.side < 0 ? pose.legN : pose.legF, e = A.map((v) => clamp(Math.abs(v) - 90, -60, 80)), w = smooth(3, 14, Math.max(Math.abs(e[0]), Math.abs(e[1]))) * (Math.abs(A[0]) > 40 ? 1 : 0); if (w) { const y = root[1] + Math.sin(rad(e[0])) * l.seg[0] + Math.sin(rad(e[1])) * l.seg[1], q: P3 = [l.side * Math.abs(l.at[0]) * 1.3, Math.max(l.end * 0.9, y), root[2] + Math.cos(rad(e[0])) * l.seg[0] + Math.cos(rad(e[1])) * l.seg[1]]; s[0] = mix(s[0], q[0], w); s[1] = mix(s[1], q[1], w); s[2] = mix(s[2], q[2], w); pole = [l.side * 0.2, 1, 0.2]; } } to = mix3(to, s, lying); if (!up) pole = [l.side, 0.6, 0]; }
    if (a.lift) to = [to[0], to[1] + a.lift, to[2] - (a.ride ? 0 : 0.05 * H)];
    // short legs stretch a little to reach a pedal, as short arms do to reach a hand
    const long = B ? (N === 2 && a.ride?.rests && seated ? clamp(dist(root, to) / (total * 0.985), 1, B.stretch) : 1) : N === 2 && up && (onGround || (a.ride?.rests && seated)) ? clamp(dist(root, to) / (total * (onGround ? 0.8 : 0.98)), 1, onGround ? 1.9 : STRETCH) : 1;
    let pts: P3[];
    if (N > 2) pts = links(root, to, N, l.seg[0], [l.at[0], 0.25 * H, l.at[2]], [Math.sign(to[0] - root[0]) * 0.5, seated && l.at[2] > 0 ? -1 : 0.1, 0.1]);
    else if (fr && N === 2) pts = freeLimb(l, root, l.side < 0 ? fr.legN : fr.legF, fr.reach?.foot?.[l.side < 0 ? 0 : 1], 0, LM?.knee[1] ?? 150);
    else { const q = bow(root, to, l.seg[0] * long, l.seg[1] * long, pole); pts = [root, q.mid, q.end]; }
    for (let i = 0; i < N; i++) { const f = along(pts[i], sub(pts[i + 1], pts[i]), [0, 0, 1]); bones[`${l.id}.${i}`] = long > 1 ? scaled(f, 1, long, 1) : f; }
    if (toe > 0 && N === 2 && !fr) { const q = bow(root, add(to, [0, Math.sin(rad(toe)) * l.end * 1.35, 0]), l.seg[0], l.seg[1], pole); pts = [root, q.mid, q.end]; bones[`${l.id}.0`] = along(pts[0], sub(pts[1], pts[0]), [0, 0, 1]); bones[`${l.id}.1`] = along(pts[1], sub(pts[2], pts[1]), [0, 0, 1]); }
    const tip = pts[N], air = !seated && !lying && tip[1] > l.stand[1] + 0.02 * H && !wk;
    bones[`${l.id}.e`] = l.kind === "wheel" ? turned(tip, ((a.walk?.dist ?? 0) / Math.max(0.01, l.end)) * 57.3) : turned(tip, lying && up ? mix(0, -78, lying) : toe + (air ? 25 : 0) + (seated && up && tip[1] > -seat + l.end ? 14 * seated : 0), up || b.form === "bird" ? l.side * mix(9, 4, wk) : l.side * 4);
    // (carried: the foot goes on along the shin, its toes pointed unless it stands on something)
    if (fr && l.kind !== "wheel") { const d = sub(pts[N], pts[N - 1]); bones[`${l.id}.e`] = turned(tip, (-Math.atan2(d[2], -d[1]) * 180) / Math.PI + (fr.plant || fr.reach?.foot?.[l.side < 0 ? 0 : 1] ? 0 : 48), l.side * 5); if (into0 && fr.reach?.foot?.[l.side < 0 ? 0 : 1]) { const z = unit(add(backWay(into0), mul(backWay(up0w), 0.18))), y = unit(sub(backWay(up0w), mul(z, dot(backWay(up0w), z)))); bones[`${l.id}.e`] = { p: tip, x: cross(y, z), y, z }; } }
    limbsNow.push({ limb: l, points: pts });
  }

  // ───── what must not be walked through: the trunk and the head ─────
  // (`hand`: one crossing before the trunk goes over it as it goes across, not round it in one frame as it passes the middle)
  const outOf = (q: P3, pad: number, side: number, hand = false): P3 => {
    let v = q;
    if (b.form === "snake" || b.form === "fish") return v;
    for (let i = 0; i < b.spine.n; i++) {
      const f = bones[`s${i}`], c = into(f, v); if (c[1] < (i ? 0 : -0.1 * L) || c[1] > b.spine.seg * (i === b.spine.n - 1 ? 1.1 : 1)) continue;
      const gg = b.girth((i + c[1] / b.spine.seg) / b.spine.n), rx = gg.rx + pad, rz = gg.rz + pad, X = c[0], Z = c[2] - gg.cz, k = Math.hypot(X / rx, Z / rz);
      if (k < 1) { const u = Math.min(1, Math.abs(X) / rx), round = hand ? smooth(-0.1, 0.3, Z / rz) : 0, r0 = Math.atan2(Z / rz, k < 0.05 ? 1 : Math.abs(X) / rx), r1 = mix(r0, Math.max(r0, Math.acos(u)), round), e = [Math.cos(r1) * rx * (Math.abs(X) < 1e-6 ? side : Math.sign(X)), Math.sin(r1) * rz]; v = at(f, [e[0], c[1], e[1] + gg.cz]); }
    }
    if (!b.head.onBody) { const c = into(headX, v), k = Math.hypot(c[0] / (b.head.rx + pad * 0.7), c[1] / (h + pad * 0.7), c[2] / (b.head.rz + pad * 0.7)); if (k < 1) v = at(headX, k < 0.05 ? [side * b.head.rx, 0, 0] : [c[0] / k, c[1] / k, c[2] / k]); }
    return v;
  };

  // ───── arms ─────
  const nears = !ways && up && a.life?.near ? a.life.near.map((q) => ready({ ...posed, ...q })) : null;
  const canOf = (p: Pose) => solveFig({ ...p, hip: BASE_HIP }, ADULT), can0 = canOf(pose), wayA = ways && canOf(ways.a), wayB = ways && canOf(ways.b), canN = nears?.map(canOf), arms = b.limbs.filter((l) => l.use === "arm");
  const holds0 = a.hold ?? [], holds = holds0.map((q, i) => ({ ...q, by: (q.by ?? (i === 0 ? 0 : 1)) as 0 | 1 }));
  const HR = BASE.headR;
  // a head turned to look at something: "beside it" and "behind it" are still said by the way the body stands, or a raised hand would land on the face
  const beside: Xf = a.lookAt ? { ...headX, x: last.x, z: last.z } : headX;
  /** the stage's hand, re-told on this body */
  const handFor = (l: Limb, root: P3, pose1: Pose = pose, can = can0): { to: P3; pole: P3; busy: number } => {
    const near = l.side <= 0, sh = near ? can.shN : can.shF, ha = near ? can.haN : can.haF, A = near ? pose1.armN : pose1.armF, arm = l.seg.reduce((x, y) => x + y, 0), s = near ? -1 : 1;
    const full = ADULT.upper + ADULT.fore, fz = (ha.x - sh.x) / full, fy = -(ha.y - sh.y) / full, raised = clamp((fy + 0.7) / 1.4), busy = Math.max(smooth(24, 60, Math.abs(A[0])), smooth(40, 80, Math.abs(A[1])));
    const g1 = b.girth(0.5), /* (over a skirt that stands out the hands hang outside it) */ over2 = B?.style === "clay" && r.garments.some((q) => (q.slot === "full" || q.slot === "bottom") && /frock|dress|skirt|gown|kameez|ghagra|lehenga|ফ্রক|জামা/i.test(q.what)) ? 0.26 : 0, hang = Math.max(0.1, (g1.rx - Math.abs(root[0]) + l.r1) / arm) + over2;
    // (an arm held straight out goes forward from its shoulder, not to the side)
    const high = smooth(0.35, 0.8, fy), wide = mix(hang, (0.2 + 0.42 * raised + 0.16 * high) * (1 - 0.85 * smooth(0.65, 0.92, fz)), busy);
    // a raised hand is beside the head, not in front of the face
    let v: P3 = [s * wide, fy, fz * (1 - 0.8 * high)];
    const l0 = Math.hypot(fy, fz), k = l0 > 1e-6 ? Math.min(1, Math.sqrt(Math.max(0, Math.max(l0, 0.3) ** 2 - wide * wide * 0.8)) / l0) : 1; v = [v[0], v[1] * k, v[2] * k];
    let to = add(root, mul(v, arm)), pole: P3 = [s * mix(0.45, 1, raised), mix(-0.3, -0.5, busy), mix(-1, -0.45, busy)];
    // a hand at the stage's face goes to this face (a facepalm, a phone, a cup, a chin in thought)
    const dx = (ha.x - can.head.x) / HR, dy = -(ha.y - can.head.y) / HR, near0 = (1 - smooth(1.15, 1.9, Math.hypot(dx, dy))) * (1 - smooth(0.45, 0.8, dy));
    if (near0 > 0 && !b.head.onBody) to = mix3(to, at(headX, [s * b.head.rx * mix(B ? 1.02 : 0.42, 1.2, smooth(0, 0.5, dy)), dy * h * 0.9, Math.max(0.35, dx) * b.head.rz * 1.1 + l.end * 0.5]), near0), pole = mix3(pole, [s * 0.5, -1, 0], near0); // the elbow hangs under it, out of a neighbour's face
    // the other hand is at the chin and this forearm lies across: it props that elbow, close to the chest, and pokes nobody
    const ho = near ? can.haF : can.haN, prop = up && near0 < 0.05 ? (1 - smooth(1.15, 1.9, Math.hypot(ho.x - can.head.x, ho.y - can.head.y) / HR)) * smooth(75, 95, A[1]) * (1 - smooth(115, 135, A[1])) * (1 - smooth(60, 80, A[0])) : 0;
    if (prop > 0) { const u = 0.55, G = b.girth(u), f = bones[`s${Math.min(b.spine.n - 1, Math.floor(u * b.spine.n))}`]; to = mix3(to, at(f, [-s * G.rx * 0.4, 0, G.cz + G.rz + l.end]), prop); pole = mix3(pole, [s, -0.8, 0.1], prop); }
    // hands on hips, arms folded: said by the forearms going the other way from the upper arms
    // (by degrees: an arm on its way there or back never jumps)
    const cross0 = Math.sign(Math.sin(rad(A[0]))) !== Math.sign(Math.sin(rad(A[1]))) ? smooth(8, 30, Math.abs(A[0])) * smooth(8, 30, Math.abs(A[1])) * (1 - smooth(90, 108, Math.abs(A[1]))) : 0;
    const folded = Math.sign(pose1.armN[1]) !== Math.sign(pose1.armF[1]) ? smooth(12, 56, Math.abs(pose1.armN[1])) * smooth(12, 56, Math.abs(pose1.armF[1])) : 0;
    if (cross0 && up) { const G = b.girth(0.12), f = bones.s0; to = mix3(to, at(f, [s * (G.rx + l.end * 0.4), 0.12 * L, G.cz * 0.5]), cross0 * (1 - folded)); pole = mix3(pole, [s, 0, -0.35], cross0 * (1 - folded)); }
    if (folded && up) { const u = 0.62, G = b.girth(u), f = bones[`s${Math.min(b.spine.n - 1, Math.floor(u * b.spine.n))}`]; to = mix3(to, at(f, [-s * G.rx * 0.45, (u * b.spine.n % 1) * b.spine.seg + (near ? 0.03 : -0.01) * H, G.cz + G.rz + l.end]), folded); pole = mix3(pole, [s, -0.6, 0.1], folded); }
    // hands that meet, meet: a clap, a book held in both
    const both = (1 - smooth(20, 62, Math.hypot(can.haN.x - can.haF.x, can.haN.y - can.haF.y))) * smooth(0.15, 1, busy) * (1 - near0); if (both > 0) to = [mix(to[0], s * (l.end * 1.15), 0.92 * both * (1 - folded)), to[1], to[2]];
    return { to, pole, busy };
  };
  // an arm thrown up goes up BESIDE the head, never across the face (a hand on the face is folded back much further)
  const flingOf = (l: Limb, root: P3, to: P3, pole: P3, pose1: Pose = pose): { to: P3; pole: P3 } => {
    const flung = (l.side < 0 ? pose1.armN : pose1.armF), total = l.seg.reduce((x, y) => x + y, 0); { const w = smooth(78, 140, flung[0]) * (1 - smooth(222, 240, flung[1])) * (1 - smooth(3.4, 5.4, dist(to, headX.p) / h)); const fin = l.side < 0 ? clamp(pose1.finger ?? 0) * smooth(70, 95, flung[0]) : 0; if (w > 0 || fin > 0) { // (an open V: out past the head and the hair, as high as the arm goes; a bent old back raises them less)
        const vx = Math.max(b.head.rx * 1.35 + l.end * 1.8, Math.abs(root[0]) + total * 0.52), vy = Math.sqrt(Math.max(0.09 * total * total, (total * 0.95) ** 2 - (vx - Math.abs(root[0])) ** 2)) * (hunch > 0.12 ? 0.55 : 1); let side = at(beside, [l.side * vx, clamp(root[1] + vy - headX.p[1], -h * 1.2, h * 1.7), -b.head.rz * 0.1 + l.side * total * 0.5]); // (one a little behind, one before: turned to the side the V is still open, with no hand over the face)
        // one finger for all to see: as far out as clears the head, and from there as high as the arm goes
        if (fin > 0) { const x = headX.p[0] + l.side * (b.head.rx * 1.3 + l.end * 1.2), z = root[2] - b.head.rz * 0.35, far = Math.min(total * 1.12, Math.hypot(x - root[0], z - root[2]) + total * 0.8), up2 = Math.sqrt(Math.max(0.1 * total * total, far * far - (x - root[0]) ** 2 - (z - root[2]) ** 2)); side = mix3(side, [x, root[1] + up2, z], fin); } to = mix3(to, side, Math.max(w, fin)); pole = mix3(pole, [l.side, -0.5, -0.4], Math.max(w, fin)); } }
    return { to, pole };
  };
  const swing = (l: Limb): P3 => [0, 0, Math.sin((cyc + (l.side < 0 ? 0.5 : 0)) * Math.PI * 2) * 0.42 * g.arms * (1 + 0.6 * run)];
  const ahead = up && graspersAre(b) === "limb" && !fr ? clamp(Math.max(wk, ...(a.reach ?? []).map((q) => q.k ?? 1), life?.side ?? smooth(0.55, 0.9, Math.sin(rad(clamp(pose.armN[0], 0, 180)))) * smooth(0.5, 0.9, Math.sin(rad(clamp(pose.armN[1], 0, 180))))) * (1 - down)) : 0;
  // (how this body is turned in the picture, as view.ts turns it)
  const turnedBy = rad(mix(b.barrel ? 56 : mix(30, 62, ahead), 42, seated)), across = [Math.cos(turnedBy), Math.sin(turnedBy)];
  // nor does a hand go into the face of whoever stands beside them: it stays on its own body's side of it, or goes over or under
  const shy = (q: P3, l: Limb, w = 1): P3 => {
    if (!life?.faces || !up || w <= 0) return q; let to = q;
    for (let n = 0; n < 2; n++) { for (const c of life.faces) {
      const s = c.x < 0 ? -1 : 1, far = (c.r + l.end) * 1.5, X = to[0] * across[0] + to[2] * across[1] - c.x - s * c.r * 0.6, Y = to[1] - c.y - c.r * 0.35, d = Math.max(1e-4, Math.hypot(X, Y)); if (d >= far) continue;
      const m = (far - d) / d, mx = X * m; to = [to[0] + mx * across[0], to[1] + Y * m, to[2] + mx * across[1]];
    } to = outOf(to, l.end * 0.8, l.side || -1, true); }
    return w < 1 ? mix3(q, to, w) : to;
  };
  // ───── the hands of a body made for a style: they go to places on it, and the joints have limits ─────
  const hands: Partial<Record<0 | 1, { up: P3; front: P3; k: number }>> = {}; let short: Frame["short"];
  const M = (n: MarkName) => markAt({ bones, body: b }, n), own = (n: string, s: number) => M(`${n}${s < 0 ? "R" : "L"}` as MarkName);
  const fwd = unit(last.z), upB = unit(last.y), left = unit(last.x), hf = unit(headX.z), hu = unit(headX.y), hx = unit(headX.x), sum3 = (...q: [P3, number][]): P3 => q.reduce((t, [v, k]) => add(t, mul(v, k)), [0, 0, 0] as P3);
  /** a sign of a pose, as a place, a way to lie there and a side for the elbow; s -1 the right hand */
  const aimOf = (sign: Sign, s: number, hs: HandSize, size: number, i: 0 | 1): Aim | null => {
    const inn = mul(left, -s), out = mul(left, s), hin = mul(hx, -s), thin = hs.thick * 0.15, mk = (q: ReturnType<typeof M>, o: Omit<Aim, "at" | "n" | "gap" | "name"> & { gap?: number; at?: P3 }): Aim | null => (q ? { n: q.n, gap: thin, name: sign, ...o, at: o.at ?? q.at } : null);
    switch (sign) {
      // the tips under the chin, the hand coming up from below in front of the chest: nothing of it over the mouth
      case "chin": return mk(M("chin"), { part: "tips", dir: sum3([hu, 0.9], [hin, 0.25], [hf, -0.22]), palm: sum3([hf, -1], [hin, 0.5]), pole: sum3([out, 0.35], [upB, -1], [fwd, 0.25]) });
      case "hush": return mk(M("mouth"), { part: "tips", dir: sum3([hu, 1], [hin, 0.2], [hf, -0.1]), palm: sum3([hin, 1], [hf, -0.6]), pole: sum3([out, 0.5], [upB, -1]) });
      // (short arms under a big head lay the palm lower, over the cheek)
      case "brow": return mk(M("brow"), { at: (() => { const q = M("brow"), c = own("cheek", s); if (!q || !c) return undefined; const l = arms[i], o = spineOf(l), r1 = ((l.seg[0] + l.seg[1]) * 0.985 + hs.mid * 0.45) * B!.stretch; let lo = 0, hi = 1; const far1 = (v: P3) => dist(o, v) > r1 || dot(unit(sub(sub(v, mul(hu, hs.mid * 0.6)), o)), upB) > -Math.cos(rad(LM!.shoulderF[1] - 14)); if (!far1(q.at)) return q.at; for (let n = 0; n < 9; n++) { const u = (lo + hi) / 2; if (far1(mix3(q.at, c.at, u))) lo = u; else hi = u; } return mix3(q.at, c.at, hi); })(), part: "palm", dir: sum3([hu, 0.9], [hin, 0.6]), palm: mul(hf, -1), pole: sum3([out, 0.7], [upB, -1], [fwd, 0.3]) });
      case "weep": return mk(own("cheek", s), { part: "palm", dir: sum3([hu, 1], [hin, 0.12], [hf, -0.15]), palm: sum3([hin, 0.7], [hf, -0.75]), pole: sum3([out, 0.45], [upB, -1], [fwd, 0.3]) });
      case "salute": { const q = M("brow"), e = own("ear", s); return q && e ? mk(q, { at: mix3(q.at, e.at, 0.45), part: "tips", dir: sum3([hin, 0.8], [hu, 0.6]), palm: sum3([hf, 0.6], [upB, -0.8]), pole: sum3([out, 1], [upB, -0.35], [fwd, 0.2]) }) : null; }
      case "heart": return mk(M("heart"), { part: "palm", dir: sum3([inn, 1], [upB, 0.35]), palm: mul(fwd, -1), pole: sum3([out, 0.9], [upB, -0.9], [fwd, -0.1]) });
      case "join": { const q = M("chest"); return mk(q, { at: q ? add(q.at, sum3([fwd, hs.mid * 0.9], [upB, 0.02 * H], [out, hs.thick * 0.2])) : undefined, n: out, part: "palm", dir: sum3([upB, 1], [fwd, 0.35]), palm: inn, pole: sum3([out, 1], [upB, -0.7]) } as Parameters<typeof mk>[1]); }
      case "hipR": case "hipL": return mk(own("hip", s), { part: "palm", dir: sum3([fwd, 0.75], [upB, -0.55], [inn, 0.25]), palm: inn, pole: sum3([out, 1], [fwd, -0.55]) });
      case "fold": { const u = i ? 0.6 : 0.68, G = b.girth(u), f = bones[`s${Math.min(b.spine.n - 1, Math.floor(u * b.spine.n))}`], y = u * b.spine.n % 1 * b.spine.seg, x = -s * G.rx * 0.52, z = G.cz + G.rz * Math.sqrt(1 - 0.27); return { at: at(f, [x, y, z]), n: fwd, gap: 0.012 * H + l1 * (i ? 0.3 : 1.7), name: sign, part: "palm", dir: sum3([inn, 1], [upB, i ? 0.05 : 0.18], [fwd, -0.25]), palm: mul(fwd, -1), pole: sum3([out, 0.9], [upB, -0.8], [fwd, 0.25]) }; }
      case "prop": { const e = limbsNow.find((q) => q.limb === arms[1 - i])?.points; if (!e) return null;
        // (a big chest keeps that elbow out of this hand's reach: then it holds the forearm a little further on)
        const l = arms[i], o = spineOf(l), most = (l.seg[0] + l.seg[1]) * 0.97 + hs.mid * 0.8, under = (t: number): P3 => add(mix3(e[1], e[2], t), mul(upB, -l1 * 1.15)); let t = 0; while (t < 0.35 && dist(o, under(t)) > most) t += 0.05;
        return { at: under(t), n: mul(upB, -1), gap: thin, name: sign, part: "palm", dir: sum3([inn, 1], [fwd, 0.15]), palm: upB, pole: sum3([out, 0.9], [upB, -1]) }; }
      case "small": { const q = M("back"); return q ? { at: add(add(q.at, mul(upB, -0.36 * L)), mul(out, 0.02 * H)), n: q.n, gap: thin, name: sign, part: "back", dir: sum3([inn, 1], [upB, 0.1]), palm: mul(fwd, -1), pole: sum3([out, 1], [fwd, -0.8]) } : null; }
      case "belly": { const q = M("belly"); return mk(q, { at: q ? add(q.at, mul(out, b.girth(0.3).rx * 0.22)) : undefined, part: "palm", dir: sum3([inn, 1], [upB, -0.1]), palm: mul(fwd, -1), pole: sum3([out, 1], [upB, -0.6]) }); }
      // (what can one do: both hands out to the sides, open and up)
      case "shrug": { const l = arms[i], o = spineOf(l), T1 = l.seg[0] + l.seg[1]; return { at: add(o, sum3([out, T1 * 0.5], [upB, -T1 * 0.34], [fwd, T1 * 0.42])), n: upB, gap: 0, name: sign, part: "palm", dir: sum3([out, 0.75], [fwd, 0.6], [upB, 0.12]), palm: upB, pole: sum3([out, 0.25], [upB, -1], [fwd, -0.3]) }; }
      case "drink": { const q = M("mouth"); if (!q) return null; const U = unit(sum3([hu, 0.82], [hf, -0.42])), c = size * 0.62; hands[i] = { up: U, front: hf, k: 1 }; return { at: add(add(q.at, mul(U, -c)), mul(hf, size * 0.26)), n: hf, gap: 0, name: sign, part: "grip", dir: sum3([hin, 0.75], [hf, 0.15], [hu, 0.45]), palm: sum3([hin, 0.6], [hf, -0.7]), pole: sum3([out, 0.7], [upB, -1], [fwd, 0.2]) }; }
      default: { const q = M(sign as MarkName); return q ? mk(q, { part: "palm", dir: sum3([inn, 0.7], [upB, 0.4]), palm: mul(q.n, -1), pole: sum3([out, 0.8], [upB, -0.8]) }) : null; }
    }
  };
  const l1 = arms[0]?.r1 ?? 0.02 * H;
  const armOn = (l: Limb, i: 0 | 1, root: P3, base: P3, pole0: P3, busy: number, want: NonNullable<Acting["reach"]>[number] | undefined, hold: Hold | undefined): void => {
    const s = l.side < 0 ? -1 : 1, palm0 = b.marks[s < 0 ? "palmR" : "palmL"], total = l.seg[0] + l.seg[1], hs: HandSize = { long: l.tip ?? l.end * 1.9, mid: palm0?.at[1] ?? l.end * 0.85, thick: Math.abs(palm0?.at[0] ?? l.end * 0.4) }, most = LM!.elbow[1], carries = !!hold || b.carried.some((c) => c.grasper === i);
    if (fr) { const A = s < 0 ? fr.armN : fr.armF, pts = freeLimb(l, root, A, fr.reach?.hand?.[s < 0 ? 0 : 1], roundOf(A[0]), most), E1 = into0 && fr.reach?.hand?.[s < 0 ? 0 : 1] ? handXf(pts[2], unit(add(backWay(up0w), mul(backWay(into0), 0.12))), backWay(into0), s) : null; lay(l, pts, 1, E1); return; }
    // (what is reached for is met by the palm, not by the wrist with the hand gone past it)
    if (want && !want.ear && !want.hug && !hold && !a.ride && !b.carried.some((c) => c.grasper === i)) { const to = base; for (let n = 0; n < 3; n++) { const e = bendTo(root, base, l.seg[0], l.seg[1], pole0, most); base = sub(to, mul(unit(sub(e.end, e.mid)), hs.mid * clamp(want.k ?? 1))); } }
    const size = hold?.size ?? 0.09, aims: { q: Aim; k: number }[] = [], wantK = want ? clamp(want.k ?? 1) : 0, said = (a.touches ?? []).filter((q) => q.hand === i), saidK = Math.max(0, ...said.map((q) => clamp(q.k ?? 1)));
    let room = 1; const push = (q: Aim | null, k: number) => { const w = Math.min(room, k); if (q && w > 0.001) { aims.push({ q, k: w }); room -= w; } };
    // what was asked for by name comes first, then a call, then what the pose says, then the lap
    for (const t of said) { const m = typeof t.to === "string" ? M(t.to) : Array.isArray(t.to) ? { at: t.to, n: unit(sub(root, t.to)), r: 0 } : null; if (m && t.by) m.at = add(m.at, sum3([hx, t.by[0] * h], [hu, t.by[1] * h])); if (m) push({ at: m.at, n: m.n, gap: t.gap ?? hs.thick * 0.15, name: typeof t.to === "string" ? t.to : "point", part: t.part ?? "palm", dir: t.part === "tips" || t.part === "fist" ? mul(m.n, -1) : unit(sum3([unit(sub(m.at, root)), 1], [upB, 0.3])), palm: mul(m.n, -1), pole: sum3([left, s * 0.8], [upB, -0.9]) }, clamp(t.k ?? 1)); }
    if (want?.ear) { const e = own("ear", s), c = own("cheek", s); if (e && c) { const U = unit(sum3([hu, 0.9], [hf, -0.38])), n = unit(sum3([hx, s], [hf, 0.12])); if (hold) hands[i] = { up: U, front: mul(n, -1), k: wantK }; push({ at: add(add(e.at, mul(U, -size * 0.42)), mul(n, (hold ? 0.012 * H : 0) + hs.thick * 0.4)), n, gap: hs.thick * 0.7, name: "ear", part: "grip", dir: sum3([U, 1], [hf, -0.15]), palm: mul(n, -1), pole: sum3([left, s * 0.55], [upB, -1], [fwd, 0.25]) }, wantK); } }
    const gest = !want && !b.carried.some((c) => c.grasper === i) ? Math.min(1, Math.abs(life?.hands?.find((q) => q.by === i)?.k ?? 0)) : 0, sk = lying ? 0 : (1 - (want?.ear ? 0 : wantK)) * (1 - gest);
    if (sk > 0) for (const [p, w] of (ways ? [[ways.a, 1 - ways.k], [ways.b, ways.k]] : [[pose, 1]]) as [Pose, number][]) for (const q of signsOf(p.armN, p.armF, [carries && i === 0, carries && i === 1])) if (q.hand === i && !(q.sign === "drink" && !hold && !carries)) { const keep = hands[i]; push(aimOf(q.sign, s, hs, size, i), q.k * w * sk); if (q.sign === "drink") hands[i] = { ...hands[i]!, k: Math.max(keep?.k ?? 0, q.k * w * sk) }; }
    if ((seated || onGround) && !carries && !want && !holds.length) { const fore = s < 0 ? pose.armN[1] : pose.armF[1], m = own("lap", s), g = legs.find((q) => q.side === s), th = g ? bones[`${g.id}.0`] : undefined; if (m && th) { // (short arms rest higher up the thigh, they do not grow)
      const room1 = total * 0.965 + hs.mid * 0.55; let lo = 0, hi = 0.6; const spot1 = (u: number): P3 => sub(m.at, mul(unit(th.y), u * g!.seg[0])); if (dist(root, spot1(0)) > room1) { for (let n = 0; n < 9; n++) { const u = (lo + hi) / 2; if (dist(root, spot1(u)) > room1) lo = u; else hi = u; } } else hi = 0;
      push({ at: spot1(hi), n: m.n, gap: hs.thick * 0.1, name: "lap", part: "palm", dir: sum3([unit(bones[`${legs.find((q) => q.side === s)?.id ?? "leg0"}.0`]?.y ?? fwd), 1], [mul(left, -s), 0.3]), palm: [0, -1, 0], pole: sum3([left, s], [upB, -0.6], [fwd, -0.5]) }, Math.max(seated, onGround) * (1 - smooth(0.55, 0.95, Math.max(0, (fore - 62) / 40))) * (1 - gest)); } }
    // the wrist of each of them; between two it goes round the body, on one it is exactly there
    const W = aims.reduce((t, q) => t + q.k, 0), top = Math.max(0, ...aims.map((q) => q.k)), /* (a hand at rest in the lap never pulls its arm long) */ longest = aims.length && aims.every(({ q }) => q.name === "lap") ? Math.min(1.03, B!.stretch) : 1 + (B!.stretch - 1) * (life?.grow ?? 1);
    let dirs = aims.map(({ q }) => unit(q.dir ?? sub(q.at, root))), wrist: P3 = base, pole = pole0, mid: P3 = root, end: P3 = base, long = 1, lean1 = 0;
    const least = Math.sqrt(Math.max(0, l.seg[0] ** 2 + l.seg[1] ** 2 + 2 * l.seg[0] * l.seg[1] * Math.cos(rad(most)))) * 1.01;
    for (let n = 0; n < (aims.length ? 9 : 1); n++) {
      if (aims.length) {
        let sumTo = mul(base, 1 - W); pole = mul(unit(pole0), 1 - W);
        aims.forEach(({ q, k }, j) => { const X = handXf([0, 0, 0], dirs[j], q.palm ?? mul(q.n, -1), s); sumTo = add(sumTo, mul(sub(add(q.at, mul(q.n, q.gap)), at(X, partOf(q.part, hs, s))), k)); pole = add(pole, mul(unit(q.pole), k)); });
        wrist = top > 0.999 ? sumTo : mix3(outOf(sumTo, l.end * 0.8, s, true), sumTo, smooth(0.75, 1, top));
      }
      const far = dist(root, wrist); long = want || said.length || aims.length ? clamp(far / (total * 0.985), 1, longest) : 1;
      const S1 = l.seg[0] * long, S2 = l.seg[1] * long; let q = bendTo(root, wrist, S1, S2, pole, most);
      const m2 = outOf(q.mid, l.r1 * 0.8, s); if (dist(m2, q.mid) > 1e-4) { const q2 = bendTo(root, wrist, S1, S2, sub(m2, mix3(root, wrist, 0.5)), most), ok1 = (v: P3) => { const d = unit(sub(v, root)); return dist(d, heldIn(d, last, LM!.shoulderF[1], LM!.shoulderB[1])) < 1e-4; }; /* (never pushed to where the shoulder cannot go) */ if (ok1(q2.mid) || !ok1(q.mid)) q = q2; }
      // the shoulder goes only so far up and back; then the forearm makes the best of it
      const d = unit(sub(q.mid, root)), d2 = heldIn(d, last, LM!.shoulderF[1], LM!.shoulderB[1]); mid = q.mid; end = q.end;
      if (dist(d, d2) > 1e-4) { mid = add(root, mul(d2, S1)); const r2 = sub(wrist, mid); end = add(mid, mul(within(unit(r2), d2, most), S2)); }
      const F = unit(sub(end, mid)); if (!aims.length) break; // (a wrist too near its own shoulder for this elbow, or too far from it, is brought there by turning the hand about what it touches)
      const off1 = dist(root, wrist), wants1 = off1 < least ? (off1 - least) * 1.15 : Math.max(0, off1 - total * longest * 0.985), away = unit(sub(wrist, root)); lean1 += wants1 / Math.max(1e-6, hs.mid);
      const nd = aims.map(({ q: v }) => within(unit(add(unit(v.dir ?? F), mul(away, clamp(lean1, -1.6, 1.6)))), F, 80)); if (nd.every((v, j) => dist(v, dirs[j]) < 1e-3)) break; dirs = nd;
    }
    const F = unit(sub(end, mid)), upTo = smooth(0.1, 0.7, F[1]), ahead1 = smooth(0.5, 0.9, F[2]) * smooth(12, 40, Math.abs((s < 0 ? pose.armN : pose.armF)[1] - (s < 0 ? pose.armN : pose.armF)[0]));
    // a free hand: its palm to the thigh when it hangs, to whoever is waved at when it is up, upwards when it gives or asks
    const free1: P3 = carries ? [-s, 0, 0.1] : [-s * (1 - upTo) * (1 - 0.6 * ahead1), 0.9 * ahead1 * (1 - upTo), upTo + 0.05];
    let dir = mul(F, Math.max(0, 1 - W)), palm = mul(unit(free1), Math.max(0, 1 - W)); aims.forEach(({ q, k }, j) => { dir = add(dir, mul(dirs[j], k)); palm = add(palm, mul(unit(q.palm ?? mul(q.n, -1)), k)); });
    const E = handXf(end, unit(dir, F), palm, s); lay(l, [root, mid, end], long, E);
    aims.forEach(({ q, k }) => { if (k > 0.97) touched.push({ hand: i, name: q.name, at: q.at, miss: dist(at(E, partOf(q.part, hs, s)), add(q.at, mul(q.n, q.gap))) }); });
    // still too far: said to giving(), with the way along the ground
    if ((want && !want.ear) || said.length) { const k = Math.max(wantK, saidK), d = (dist(root, wrist) - total * longest * 0.985) * k; if (d > 0.002 * H && d > (short?.d ?? 0)) short = { by: i, d, flat: [wrist[0] - root[0], 0, wrist[2] - root[2]], rise: unit(sub(wrist, root))[1] }; if (want && !want.ear && wantK > 0.97) touched.push({ hand: i, name: "reach", at: want.to, miss: Math.max(0, dist(end, wrist)) }); }
  };
  /** an arm laid down as bones: the forearm shares the turn of the hand */
  const lay = (l: Limb, pts: P3[], long: number, E: Xf | null) => {
    const f0 = along(pts[0], sub(pts[1], pts[0]), [0, 0, 1]), f1 = along(pts[1], sub(pts[2], pts[1]), [0, 0, 1]), e = E ?? along(pts[2], sub(pts[2], pts[1]), [0, 0, 1]), half = add(f1.z, e.z), g1 = E && len(half) > 0.5 ? along(pts[1], sub(pts[2], pts[1]), half) : f1;
    bones[`${l.id}.0`] = long > 1 ? scaled(f0, 1, long, 1) : f0; bones[`${l.id}.1`] = long > 1 ? scaled(g1, 1, long, 1) : g1; bones[`${l.id}.e`] = e; limbsNow.push({ limb: l, points: pts });
  };
  arms.forEach((l, i) => {
    const N = l.seg.length, root = spineOf(l), total = l.seg.reduce((x, y) => x + y, 0);
    let to: P3, pole: P3 = [l.side, -0.4, -0.7], busy = 0;
    const want = i < 2 ? a.reach?.find((q) => q.by === i) : undefined, hold = i < 2 ? holds.find((q) => q.by === i) : undefined;
    if (l.kind === "wing" || (l.kind === "flipper" && !up)) {
      // folded along the back; opened by a raised arm, a run or a flight (the stage has lifted the spot already: `lift` is there, and 0)
      const aloft = up ? !!a.lift : a.lift !== undefined;
      const q = handFor(l, root), open = clamp(Math.max(q.busy * clamp((Math.max(l.side < 0 ? pose.armN[0] : pose.armF[0], 0) - 40) / 80), aloft ? 1 : 0, up ? 0.12 : 0)), beat = Math.sin(tt * 14) * 0.35 * (aloft ? 1 : 0) + Math.sin(tt * 5) * 0.06 * open;
      const s = bones[l.bone], fold = up ? add(root, [l.side * total * 0.22, -total * 0.92, -0.05 * H]) : b.form === "fish" ? add(root, [l.side * total * 0.75, -total * 0.35, -total * (0.4 + 0.2 * Math.sin(tt * 4))]) : add(add(root, mul(unit(s.y), -total * 0.95)), [l.side * total * 0.16, 0.02 * H, 0]);
      const spread = add(root, [l.side * total * 0.85, total * (0.45 + beat), total * 0.05]);
      to = mix3(fold, spread, open); pole = up ? [l.side, 0.3, -0.3] : [l.side * 0.6, 1, 0];
      if (want) to = mix3(to, want.to, clamp(want.k ?? 1));
      busy = open;
    } else {
      let q = handFor(l, root);
// (each of them clear of the body: what lies between the front of a belly and its side goes round it)
      const endOf = (p: Pose, c: typeof can0, w = 1) => { const h = handFor(l, root, p, c), e = b.head.onBody || want || lying || holds.length ? h : { ...h, ...flingOf(l, root, h.to, h.pole, p) }; return { ...e, to: shy(outOf(e.to, l.end * 0.8, l.side || -1, true), l, w) }; };
      if (ways && wayA && wayB && i < 2) { const A = endOf(ways.a, wayA, 1 - smooth(0, 0.4, ways.k)), B = endOf(ways.b, wayB, smooth(0.6, 1, ways.k)); q = { to: mix3(A.to, B.to, ways.k), pole: mix3(A.pole, B.pole, ways.k), busy: mix(A.busy, B.busy, ways.k) }; }
      else if (nears && canN && i < 2) { const m = (nears.length - 1) / 2; let sum = 0; q = { to: [0, 0, 0], pole: [0, 0, 0], busy: 0 }; /* (a hand on its way somewhere goes straight past: only one that stays gives way) */ const calm = life?.faces ? 1 - smooth(0.3, 0.75, dist(endOf(nears[0], canN[0], 0).to, endOf(nears[nears.length - 1], canN[nears.length - 1], 0).to) / total) : 0; nears.forEach((p, n) => { const w = m + 1 - Math.abs(n - m), e = endOf(p, canN[n], calm); sum += w; q.to = add(q.to, mul(e.to, w)); q.pole = add(q.pole, mul(e.pole, w)); q.busy += e.busy * w; }); q = { to: mul(q.to, 1 / sum), pole: mul(q.pole, 1 / sum), busy: q.busy / sum }; }
      to = (ways || nears) && i < 2 ? q.to : want || lying || i > 1 ? q.to : shy(q.to, l, st ? Math.max(1 - smooth(0, 0.4, st.k), smooth(0.6, 1, st.k)) : 1); pole = q.pole; busy = q.busy;
      if (i >= 2) { to = add(root, [l.side * total * 0.55, -total * 0.62, total * 0.35 + Math.sin(tt * 2 + i) * 0.03 * H]); busy = 0; }
      if (wk) to = add(to, mul(swing(l), total * wk * (1 - busy)));
      if (a.talk && busy < 0.3 && !wk && !life) { const big = { small: 0.1, big: 0.34, stiff: 0.03, nervous: 0.16, proud: 0.2, shy: 0.05, sly: 0.14, warm: 0.2 }[r.movement.talk]; const k = (0.5 + 0.5 * Math.sin(tt * 3.1 + i * 1.9 + seed)) * big; to = add(to, [l.side * k * total * 0.4, k * total * 1.5, k * total * 1.5]); }
      if ((seated || onGround) && busy < 0.75 && up) { const lap: P3 = [l.side * Math.max(Math.abs(l.at[0]) * 0.55, l.end), rootY + Math.max(legR, 0.02 * H) + l.end * 0.7, Math.min(g0.rz + total * 0.45, total * 0.8)]; to = mix3(to, lap, Math.max(seated, onGround) * (1 - smooth(0.55, 0.95, Math.max(0, ((l.side < 0 ? pose.armN[1] : pose.armF[1]) - 62) / 40)))); }
      if (lying && up) to = mix3(to, [l.side * (b.girth(0.5).rx + l.end), rootY, -L * 0.25], lying * (busy > 0.95 ? 0 : 1));
      const gone = a.grip && !holds.length && i === 0 && !b.carried.some((c) => c.grasper === 0) ? { what: a.grip.what, size: undefined } : undefined;
      if ((hold || gone || b.carried.some((c) => c.grasper === i)) && busy < 0.65 && !want && !lying) {
        const to0 = to;
        // something in a hanging hand is held up in front, clear of the leg; a bag hangs
        if (!hold && !gone && TALL.test(b.carried.find((c) => c.grasper === i)!.what)) { const k = b.recipe.carried.find((c) => c.at === (i ? "grasper2" : "grasper"))!.size * H; to = [l.side * (b.girth(0.2).rx + l.end * 1.6), (seated ? -seat : 0) + clamp(k * 0.62, 0.1 * H, root[1] + 0.04 * H), total * 0.42]; }
        else { const word = hold?.what ?? gone?.what ?? b.carried.find((c) => c.grasper === i)!.what, hangs = HANGS.test(word), size = hold?.size ?? 0.15;
        if (!hangs) to = add(root, [l.side * Math.min(0.3 * total + 0.02, size * 0.3 + b.girth(0.6).rx * 0.25), -total * (seated ? 0.35 : 0.42), total * (up ? 0.62 : 0.7) + size * 0.15]); }
        to = mix3(to0, to, (1 - smooth(0.4, 0.65, busy)) * (hold || gone ? a.grip?.k ?? 1 : 1));
      }
      // what is held up to be looked at (a phone, a letter) stays under the chin and out in front; only a cup or a call goes to the face
      if (holds.length && up && !b.head.onBody && !want && !lying && i < 2) { const q2 = l.side < 0 ? pose.armN : pose.armF, w = smooth(40, 90, q2[1]) * (1 - smooth(132, 150, q2[1])) * (1 - smooth(60, 100, q2[0])); if (w > 0) { const size = hold?.size ?? holds[0].size ?? 0.15, chin = headX.p[1] - h, y = Math.max(chin - size * 1.05 - l.end * 0.5, rootY + Math.max(legR, 0.02 * H) + l.end), G = b.girth(0.4); to = mix3(to, [l.side * Math.min(Math.abs(l.at[0]) * 0.7, total * 0.35), Math.min(to[1], y), Math.max(to[2], G.cz + G.rz + l.end * 1.4, headX.p[2] + b.head.rz * 0.35)], w); pole = mix3(pole, [l.side * 0.5, -1, -0.5], w); } }
      if (up && !b.head.onBody && !want && !lying && i < 2 && !((ways || nears) && !holds.length)) { const q = flingOf(l, root, to, pole); to = q.to; pole = q.pole; }
      // a gesture in the air beside the body (stage/perform.ts); a hand that carries its own thing leaves it to the other
      const airy = life?.hands, mine = i < 2 && !want && !lying && !b.carried.some((c) => c.grasper === i) ? airy?.find((q) => q.by === i) ?? (b.carried.some((c) => c.grasper === 1 - i) ? airy?.find((q) => q.by !== i) : undefined) : undefined;
      if (mine) { const R0 = total * 0.96; to = mix3(to, shy([root[0] + l.side * Math.max(mine.to[0] * R0, l.end), root[1] + mine.to[1] * R0, root[2] + mine.to[2] * R0], l), mine.k); pole = mix3(pole, [l.side * 0.7, -0.9, -0.25], clamp(mine.k)); }
      // a face that is on the body stays free: its arms work at its sides
      if (b.head.onBody && up && i < 2) { const G = b.girth(0.4), x = G.rx + l.end * 1.2; to = [Math.abs(to[0]) < x ? l.side * x : to[0], to[1], Math.min(to[2], G.rz * 0.55)]; }
      if (want?.ear && !b.head.onBody) { to = mix3(to, at(headX, want.ear === "mid" ? [l.side * (b.head.rx * 1.02 + l.end * 0.4), -h * 0.32, b.head.rz * 0.2] : holds.length ? /* (a call lies on the cheek, from the jaw up to the ear: never behind the head) */ [l.side * (b.head.rx * 0.86 + l.end * 0.4), -h * 0.62 - l.end * 0.75, b.head.rz * 0.02] : [l.side * (b.head.rx * 1.02 + l.end * 0.5), -h * 0.12 - Math.max(0, l.end - h * 0.3) * 1.5, -b.head.rz * 0.12]), clamp(want.k ?? 1)); pole = [l.side, -1, 0.15]; }
      else if (want) { to = mix3(to, want.to, clamp(want.k ?? 1)); pole = [l.side, -0.9, -0.3]; }
      if (l.kind === "tentacle") to = add(to, [Math.sin(tt * 1.6 + i * 2) * 0.012 * H, Math.cos(tt * 1.3 + i) * 0.012 * H, 0]);
      to = outOf(to, l.end * 0.8, l.side || -1, true);
    }
    // never into the floor
    const floor = (seated ? -seat : 0) + (l.tip ?? l.end); if (to[1] < floor) to = [to[0], floor, to[2]];
    // (somebody who runs has their elbows bent and their hands swinging past the ribs, not one at the brow)
    if (B && i < 2 && run && wk && !want && !hold) { const w = wk * (1 - smooth(105, 135, Math.max(pose.armN[0], pose.armF[0]))), /* (elbows bent and pumping, unless the arms are up) */ sw = Math.sin((cyc + (l.side < 0 ? 0.5 : 0)) * Math.PI * 2) * Math.min(1.4, g.arms); to = mix3(to, add(root, sum3([left, l.side * total * 0.16], [upB, total * (-0.52 + 0.24 * sw)], [fwd, total * (0.22 + 0.4 * sw)])), w); pole = mix3(pole, sum3([left, l.side * 0.3], [upB, -0.5], [fwd, -1]), w); }
    if (B && i < 2 && N === 2) { armOn(l, i as 0 | 1, root, to, pole, busy, want, hold); return; }
    let pts: P3[]; const long = (want || (pose.finger ?? 0) > 0.5 && l.side < 0) && N === 2 && up ? clamp(dist(root, to) / (total * 0.97), 1, want?.long ?? STRETCH) : 1;
    if (N > 2) pts = links(root, to, N, l.seg[0], [l.side, want && b.head.onBody ? -0.9 : busy > 0.4 ? 0.4 : -0.2, 0.3], [l.side * 0.4, 1, 0.2]);
    else { const S = l.seg.map((q) => q * long); let q = bend(root, to, S[0], S[1], pole); const mid = outOf(q.mid, l.r1 * 0.6, l.side || -1); if (dist(mid, q.mid) > 1e-4) q = bend(root, to, S[0], S[1], sub(mid, mix3(root, to, 0.5))); pts = [root, q.mid, q.end]; }
    for (let k = 0; k < N; k++) { const f = along(pts[k], sub(pts[k + 1], pts[k]), l.kind === "wing" || l.kind === "flipper" ? (up ? [0, 0, 1] : [0, 1, 0]) : [0, 0, 1]); bones[`${l.id}.${k}`] = N === 2 && long > 1 ? scaled(f, 1, long, 1) : f; }
    bones[`${l.id}.e`] = along(pts[N], sub(pts[N], pts[N - 1]), [0, 0, 1]);
    limbsNow.push({ limb: l, points: pts });
  });

  // ───── trunk, tail, hair, wings, cloth ─────
  for (const l of b.limbs) {
    if (l.use !== "trunk" && l.use !== "tail") continue;
    const N = l.seg.length, root = l.use === "tail" && l.id !== "pony" ? spineOf(l) : at(headX, l.at), total = N * l.seg[0]; let pts: P3[];
    if (l.use === "trunk") {
      const q = pose.armN, act2 = Math.max(smooth(24, 70, Math.abs(q[0])), smooth(50, 90, Math.abs(q[1]))), f = turned(root, 0), v = Math.max(q[0], q[1]);
      let to = add(root, way(headX, [Math.sin(tt * 1.1 + seed) * 0.1 * total, -total * 0.82, total * 0.34 + Math.sin(cyc * 6.28) * 0.08 * total * wk])); void f;
      const lifted = add(root, way(headX, [Math.sin(tt * 3) * 0.08 * total, -Math.cos(rad(clamp(v, 0, 170))) * total * 0.72, Math.sin(rad(clamp(v, 25, 150))) * total * 0.62 + 0.18 * total])); to = mix3(to, lifted, act2);
      if (holds.some((q2) => q2.by === 0) || b.carried.some((c) => c.grasper === 0)) to = mix3(to, add(root, way(headX, [0, -total * 0.32, total * 0.68])), 1 - act2);
      const want = a.reach?.find((q2) => q2.by === 0); if (want) to = mix3(to, want.to, clamp(want.k ?? 1));
      const floor = (seated ? -seat : 0) + l.r1; if (to[1] < floor) to = [to[0], floor, to[2]];
      pts = links(root, to, N, l.seg[0], way(headX, [0, -0.7, 0.8]), [0, act2 > 0.5 ? -0.3 : -0.4, 0.9]);
    } else if (l.id === "pony") {
      const lag = wk * 0.5 + run * 0.4; pts = links(root, add(root, [Math.sin(tt * 1.4 + turn) * 0.08 * total, -total * (0.9 - lag * 0.3), -total * (0.25 + lag * 0.5)]), N, l.seg[0], way(headX, [0, 0.1, -1]), [0, -1, 0]);
    } else {
      if (l.id === "tail99") { // a fish's tail for legs: down from the hips, along the floor behind, its fluke up; over the seat's edge when it sits
        const w = Math.sin(tt * 1.6 + seed) * 0.05 * total + turn * 0.12 * total * wk, low = l.r1 + 0.01 * H, s0 = way(bones.s0, [0, 1, 0]), dn = mul(s0, -1);
        const stand0: P3 = [w, low + 0.02 * H, root[2] - total * 0.5], sit0: P3 = [w * 0.6, Math.max(-seat + low, rootY - total * 0.55), root[2] + total * 0.62], floor0: P3 = [w, low + 0.02 * H, root[2] + total * 0.82], lie0: P3 = [w, rootY * 0.8, root[2] + total * 0.97];
        let to = mix3(mix3(mix3(stand0, sit0, seated), floor0, onGround), lie0, lying); if (a.lift) to = add(to, [0, a.lift, 0]);
        pts = links(root, to, N, l.seg[0], lying > 0.5 ? dn : [0, -0.6, down ? 0.8 : 0.1], down ? [0, 0.5, 1] : [0, -1, 0.35]); const fl = seated > 0.5 ? -seat : 0; pts = pts.map((q, i) => [q[0], Math.max(q[1], fl + mix(l.r0, l.r1, i / N)), q[2]] as P3);
        for (let k = 0; k < N; k++) bones[`${l.id}.${k}`] = along(pts[k], sub(pts[k + 1], pts[k]), [1, 0, 0]);
        bones[`${l.id}.e`] = along(pts[N], add(sub(pts[N], pts[N - 1]), [0, down ? 0 : total * 0.12, 0]), [0, 1, 0.2]); limbsNow.push({ limb: l, points: pts }); continue;
      }
      const wag = Math.sin(tt * (a.mood === "happy" ? 9 : 2.4) + seed) * (a.mood === "happy" ? 0.4 : 0.16), high = clamp(b.recipe.extras[Number(l.id.slice(4))]?.at === "back" ? 0.7 : up ? 0.25 : 0.1);
      const s = bones.s0, out: P3 = up ? [0, -0.35, -1] : unit(add(mul(s.y, -1), [0, 0.15, 0]));
      let to = add(root, add(mul(out, total * 0.72), [wag * total, (high - 0.32) * total, 0]));
      // behind a broad back it swings out to the side, where it is seen
      if (up && !down) to = add(root, [-(g0.rx * 1.15 + total * 0.2) * clamp(total / Math.max(1e-6, g0.rx * 1.6)) + wag * total * 0.5, total * (0.16 + 0.05 * Math.sin(tt * 1.7 + seed)), -total * 0.36]);
      const kin = kinOf(b.recipe), cock = b.form === "bird" ? BIRDS[b.recipe.kin]?.tail : undefined, sting = b.recipe.kin === "scorpion"; if (sting) to = add(root, [wag * total * 0.4, total * 0.62, total * 0.12]); if (cock) to = add(root, [wag * total, cock * total * 0.8, -total * 0.45]); if (kin) to = add(root, [(wag + 0.06) * total, kin.tail.up * total * 0.86, -kin.tail.out * total * 0.86]);
      const floor = l.r0; if (to[1] < floor) to = [to[0], floor, to[2]];
      if (down) to = [root[0] + total * 0.45 + wag * total * 0.3, floor, root[2] - total * 0.4];
      // on two legs it drops from the seat, sweeps out and turns up at the end
      pts = links(root, to, N, l.seg[0], up && !down ? [0, -1, -0.4] : out, up && !down ? [-0.35, -1, -0.3] : sting ? [0, 0.2, -1] : cock ? [0, 0.7, -0.9] : kin ? [wag, kin.tail.up < 0 ? 0.35 : -0.5, -0.9] : [wag, 0.6, -0.2]); pts = pts.map((q) => [q[0], Math.max(q[1], l.r1), q[2]] as P3);
    }
    for (let k = 0; k < N; k++) bones[`${l.id}.${k}`] = along(pts[k], sub(pts[k + 1], pts[k]));
    bones[`${l.id}.e`] = along(pts[N], sub(pts[N], pts[N - 1])); limbsNow.push({ limb: l, points: pts });
  }
  if (b.parts.some((q) => q.group === "wing0")) { const u = level ? 0.7 : 0.8, i = Math.min(b.spine.n - 1, Math.floor(u * b.spine.n)), s = bones[`s${i}`], G = b.girth(u), flap = Math.sin(tt * (a.lift !== undefined ? 12 : 2)) * (a.lift !== undefined ? 34 : 4); for (const k of [-1, 1]) { const o = at(s, [k * G.rx * 0.35, (u * b.spine.n - i) * b.spine.seg, G.cz * 0 - G.rz * 0.9]), dir = unit([k * Math.cos(rad(38 + flap)), Math.sin(rad(38 + flap)), -0.35]); bones[`w${k < 0 ? 0 : 1}`] = { ...along(o, dir, [0, 0, 1]) }; const w = bones[`w${k < 0 ? 0 : 1}`]; w.x = unit(cross(w.y, w.z)); } }
  const hem = a.bare ? undefined : skirtBones(b, bones, legs.map((l) => limbsNow.find((q) => q.limb === l)!).filter((q) => q.limb.seg.length === 2), { rootY, wk, turn, down: fr && B ? smooth(20, 65, (fr.legN[0] + fr.legF[0]) / 2) : down });
  if (b.cape) {
    const top = at(last, [0, b.spine.seg * 0.92, 0]), G = b.girth(0.9), seg = b.cape / 4, blow = wk * 0.35 + run * 0.35; let q = add(top, mul(last.z, -G.rz * 0.15));
    for (let i = 0; i < 4; i++) { let d: P3 = [Math.sin(tt * 1.5 + i * 0.8) * 0.05, -1, -(0.06 + blow * (0.3 + i * 0.25)) - (down ? 0.12 : 0) + Math.sin(tt * 4 - i) * 0.05 * blow]; if (lying && up) d = [0, -0.05, 1]; const floor = 0.012 * H; if (q[1] + unit(d)[1] * seg < floor) d = [0, (floor - q[1]) / seg, -1]; bones[`c${i}`] = along(q, unit(d)); q = add(q, mul(unit(d), seg)); }
  }

  // ───── carried: the whole body turned at once. Its spot, and with it its shadow, is not ─────
  if (T) { for (const k of Object.keys(bones)) bones[k] = T.bone(bones[k]); for (const q of limbsNow) q.points = q.points.map(T.at); headX = bones.head; }

  // ───── roles ─────
  const way2 = (f: Xf, v: P3): P3 => unit(way(f, v)), J = (atP: P3, dir: P3, rr: number): Joint => ({ at: atP, dir, r: rr });
  const mouth = J(at(headX, b.face.mouth.at), way2(headX, b.face.mouth.n), b.face.mouth.w * 0.5), head = J(headX.p, way2(headX, [0, 0, 1]), h);
  const gr: Grasper[] = [];
  const tip = (q: LimbNow, by: Grasper["by"]): Grasper => { const e = bones[`${q.limb.id}.e`], N = q.points.length; return { at: at(e, [0, q.limb.end * 0.8, 0]), dir: unit(sub(q.points[N - 1], q.points[N - 2])), r: Math.max(q.limb.end, q.limb.r1), by, side: sideWord(q.limb.side), root: q.points[0], reach: q.limb.seg.reduce((x, y) => x + y, 0) + q.limb.end * 0.8 }; };
  const trunk = limbsNow.find((q) => q.limb.use === "trunk"), armNow = limbsNow.filter((q) => q.limb.use === "arm"), kind = graspersAre(b);
  if (trunk) gr.push({ ...tip(trunk, "trunk"), side: "middle" });
  if (kind === "mouth") { const beak = r.face.nose.kind === "beak" || r.face.mouth.kind === "beak", o = b.neck.n > 1 ? bones.n0.p : headX.p; gr.push({ ...mouth, at: beak ? at(headX, b.face.nose) : mouth.at, by: beak ? "beak" : "mouth", side: "middle", root: o, reach: (b.neck.n > 1 ? b.neck.n * b.neck.seg : h * 0.3) + b.head.rz }); }
  if (kind === "spout") { const s = b.parts.filter((q) => q.of?.list === "extras" && r.extras[q.of.i]?.kind === "spout").pop()!, ring = s.shape.kind === "loft" ? s.shape.rings[s.shape.rings.length - 1] : null, f = bones[ring?.bone ?? "s1"], q = at(f, [ring?.cx ?? 0, ring?.y ?? 0, ring?.cz ?? 0]); gr.push({ at: q, dir: way2(f, [0.6, 0.8, 0]), r: ring?.rx ?? 0.03, by: "spout", side: "left", root: f.p, reach: dist(f.p, q) }); }
  for (const q of armNow) gr.push(tip(q, q.limb.kind === "arm" || q.limb.kind === "rod" ? "hand" : q.limb.kind === "flipper" ? "wing" : (q.limb.kind as "wing" | "tentacle" | "claw")));
  if (level && gr.length < 2) { const f = limbsNow.find((q) => q.limb.id === "leg0"); if (f) gr.push(tip(f, "foot")); }
  if (!gr.length) gr.push({ ...mouth, by: "mouth", side: "middle", root: headX.p, reach: h });
  const feet: Foot[] = limbsNow.filter((q) => q.limb.use === "leg").map((q) => { const e = bones[`${q.limb.id}.e`]; return { at: q.points[q.points.length - 1], dir: way2(e, [0, 0, 1]), r: Math.max(q.limb.end, q.limb.r1), side: sideWord(q.limb.side), root: q.points[0] }; });
  const torsoAt = (u: number, x: number, z: number, d: P3): Joint => { const i = Math.min(b.spine.n - 1, Math.floor(u * b.spine.n)), f = bones[`s${i}`], G = b.girth(u); return J(at(f, [x * G.rx, (u * b.spine.n - i) * b.spine.seg, G.cz * Math.max(0, z) + z * G.rz]), way2(f, d), G.rx); };
  const joints: Joints = {
    head, mouth, graspers: gr, feet,
    seat: T ? J(at(bones.s0, [0, -bottomR, -g0.rz * 0.2]), way2(bones.s0, [0, -1, 0]), g0.rx) : up ? J([0, rootY - bottomR, -g0.rz * 0.2], [0, -1, 0], g0.rx) : level ? { ...torsoAt(0.5, 0, -1, [0, 0, -1]) } : torsoAt(0.45, 0, -1, [0, 0, -1]),
    back: up ? torsoAt(0.6, 0, -1, [0, 0, -1]) : torsoAt(0.55, 0, -1, [0, 0, -1]),
    contacts: { chin: J(at(headX, [0, -h * 0.95, b.front(0, -h * 0.8) * 0.8]), way2(headX, [0, -1, 0]), h * 0.3), belly: up ? torsoAt(0.35, 0, 1, [0, 0, 1]) : torsoAt(0.5, 0, 1, [0, 0, 1]), hip: torsoAt(0.08, 1, 0, [1, 0, 0]) },
  };
  // ───── what is held ─────
  const held: Frame["held"] = [], hidden = new Set<string>();
  /** a grip: the thing stands up out of the fist, leaning away from the face */
  const grip = (i: number, what: string, size = 0): Xf => {
    const q = gr[Math.min(i, gr.length - 1)], hangs = HANGS.test(what), mouthy = q.by === "mouth" || q.by === "beak";
    // (a cup at the lips tips towards them, a telephone lies along the cheek)
    const at1 = hands[i as 0 | 1]; if (at1 && at1.k > 0.001 && !hangs) { const u0: P3 = [q.side === "right" ? -0.22 : 0.22, 1, 0.3]; return along(q.at, mix3(unit(u0), at1.up, at1.k), mix3([0, 0, 1], at1.front, at1.k)); }
    const high = q.at[1] > headX.p[1] - h * 0.4, away: P3 = [q.side === "right" ? -0.22 : q.side === "left" ? 0.22 : 0, 1, high ? 0.05 : 0.3];
    if (hangs) return { ...ID, p: q.at };
    if (TALL.test(what) && !lying && !high) return { ...ID, p: q.at };
    if (mouthy) return along(q.at, [0.2, -1, 0.35], [0, 0, 1]); // it hangs from the teeth or the beak, clear of the eyes
    // no room for it under the chin: it lies over the hand, pointing away from the face
    const flat = size && up && !high && !lying ? smooth(0, size * 0.6, size * 1.15 - (headX.p[1] - h - q.at[1])) : 0;
    return along(q.at, flat ? mix3(away, [away[0], 0.12, 1], flat) : away, flat > 0.5 ? [0, 1, 0] : [0, 0, 1]);
  };
  for (const q of holds) held.push({ what: q.what, grasper: Math.min(q.by, gr.length - 1), at: grip(q.by, q.what, q.size ?? 0.15) });
  bones["h.mouth"] = { ...headX, p: mouth.at };
  for (const i of [0, 1]) { const c = b.carried.find((x) => x.grasper === i); const f = grip(i, c?.what ?? ""), k = c && HANGS.test(c.what) ? r.carried.find((q) => q.what === c.what)!.size * H * 0.94 : 0, low = (seated ? -seat : 0) + k; const tall = c && TALL.test(c.what) ? (seated ? -seat : 0) + r.carried.find((q) => q.what === c.what)!.size * H * 0.63 : 0, up2 = k ? low : tall; bones[`h.${i}`] = up2 && f.p[1] < up2 && !lying ? { ...f, p: [f.p[0], up2, f.p[2]] } : f; }
  const inHand = new Set(holds.map((q) => wordsOf(q.what).pop()));
  r.carried.forEach((c, i) => { if (inHand.has(wordsOf(c.what).pop() ?? "")) hidden.add(`carried${i}`); if ((c.at === "back" && lying > 0.4) || (c.at === "waist" && HANGS.test(c.what) && (lying > 0.4 || onGround > 0.5)) || (down > 0.5 && c.at.startsWith("grasper") && (lying > 0.4 || (onGround && (TALL.test(c.what) || HANGS.test(c.what)))))) hidden.add(`carried${i}`); const by = c.at === "grasper" ? 0 : c.at === "grasper2" ? 1 : -1; if (by >= 0 && (holds.some((q) => q.by === by) || a.reach?.some((q) => q.by === by && (q.k ?? 1) > 0.3))) hidden.add(`carried${i}`); });

  const m = shapeOfFeeling(a.mood ?? "neutral", a.feel), plain = (a.feel?.as ?? a.mood ?? "neutral") === "neutral", talk = clamp(a.talk ?? 0), gone = Math.max(Math.abs(lk[0]), Math.abs(lk[1])) > 0.45 ? 0.35 : 1;
  const face: FaceState = { ...(({ gape: _g, down: _d, aside: _a, ...q }) => q)(m), mood: a.mood ?? "neutral", feel: a.feel?.as ?? a.mood ?? "neutral", look: [clamp(lk[0] + m.aside * 0.7 * gone, -1, 1), clamp(-lk[1] + m.down * 0.8 * gone, -1, 1)], lid: a.blink && m.arch < 0.5 ? 1 : clamp(Math.max(m.lid, r.face.eyes.lid * (m.wide > 1.05 || plain ? 0.3 : 0.8))), /* (a laugh and a sob go on between two words) */ open: talk > 0.05 ? Math.max(talk, m.gape * 0.6) : m.gape, grit: talk > 0.3 ? 0 : m.grit, /* (a face at rest shows a little of the brows it was given; as strong as in a feeling they are one: a frown, a worry) */ brow: clamp(m.brow + r.face.brows.tilt * (plain ? 0.15 : 0.6), -1.6, 1.6) };
  return { body: b, bones, joints, ...(touched.length ? { touched } : {}), ...(short ? { short } : {}), limbs: limbsNow, face, held, hidden, hem, ...(life?.front ? { front: life.front } : {}), post: K > 0.5 ? asked : "stand", settle: K, ...(crouch > 0.34 && kneel < 0.5 && Math.min(pose.legN[0], pose.legF[0]) > 60 ? { squats: true as const } : {}), ...(kneel > 0.5 ? { kneels: legs.find((l) => (pose.legF[1] < pose.legN[1]) === (l.side < 0))?.id } : {}), forward: Math.max(ahead, ...(a.reach ?? []).map((q) => (q.hug === "hand" ? 1.15 * smooth(0, 1, q.k ?? 1) : 0))) };
}

/** which way a body takes things when it has no hands */
export function graspersAre(b: Body): "limb" | "mouth" | "trunk" | "spout" {
  if (b.limbs.some((l) => l.use === "trunk")) return "trunk";
  if (b.limbs.some((l) => l.use === "arm" && (l.kind !== "wing" && l.kind !== "flipper" || b.form === "upright"))) return "limb";
  if (b.recipe.extras.some((e) => e.kind === "spout" && !e.parts.length)) return "spout";
  return "mouth";
}

/** A body without legs along the ground: a wave that stays on the path it travels, its front raised; coiled when it sits. A fish hangs in the air and beats. */
function snakeSpine(b: Body, bones: Record<string, Xf>, a: Acting, o: { cyc: number; wk: number; down: number; /** asleep: the head is down on the coils too */ lying: number; tt: number; seed: number; rootY: number; H: number }): P3 {
  const n = b.spine.n, seg = b.spine.seg, L = n * seg, pts: P3[] = [], fish = b.form === "fish", rise = fish ? 0 : Math.max(0.2, b.head.rest[1] - b.spine.hip) * (1 - 0.8 * o.lying);
  for (let i = 0; i <= n; i++) {
    const s = i * seg, fromHead = L - s;
    if (fish) { const t = i / n, w = Math.sin(o.tt * 7 + t * -4) * 0.13 * b.H * (1 - t) ; pts.push([w, o.rootY, s - L * 0.5]); continue; }
    // the raised front: the last stretch of the body leaves the ground in an S
    const k = clamp(1 - fromHead / Math.max(1e-6, rise * 1.25)), y = o.rootY + rise * smooth(0, 1, k), lie = Math.max(0, fromHead - rise * 1.25);
    const wave = Math.sin((lie - o.cyc * 1) * (6.283 / (L * 0.42)) + (o.wk ? 0 : Math.sin(o.tt * 0.8) * 0.2)) * L * 0.075 * smooth(0, L * 0.15, lie);
    const line: P3 = [wave, y, 0.12 * L - lie * 0.82 - Math.sin(k * 3.1416) * 0.07 * L];
    const R = Math.max(b.girth(0.4).rx * 1.6, L * 0.085) * (1 + lie * 0.35 / L), ang = (lie / R) * 0.95, coil: P3 = [Math.sin(ang) * R, o.rootY + Math.min(1, lie / L) * 0 + (lie < 1e-3 ? rise * smooth(0, 1, k) : 0), Math.cos(ang) * R - R + 0.05 * L];
    pts.push(o.down ? mix3(line, coil, o.down) : line);
  }
  const p: P3[] = [pts[n]]; for (let i = n - 1; i >= 0; i--) p.unshift(add(p[0], mul(unit(sub(pts[i], pts[i + 1])), seg)));
  if (!fish) for (const q of p) q[1] = Math.max(q[1], o.rootY);
  for (let i = 0; i < n; i++) bones[`s${i}`] = along(p[i], sub(p[i + 1], p[i]), [0, -1, 0]);
  void a; return p[n];
}

/** where the rings of the hanging cloth lie on the legs (0 the hip .. 1 the ground) and how it was cut there, by bone; `long` how far down any of it goes */
type HemCut = { long: number; at: { t: number; y: number; rx: number; rz: number; cz: number; n: number }[] };
const cuts = new WeakMap<Body, HemCut>();
function cutOf(b: Body): HemCut {
  const had = cuts.get(b); if (had) return had; const seg = b.skirt.len / 4; let long = 0;
  const at = [0, 1, 2, 3].map((i) => { const R = b.parts.flatMap((q) => (q.what === "garment" && q.shape.kind === "loft" ? q.shape.rings.filter((r) => r.bone === `k${i}`) : [])); if (!R.length) return { t: (i + 0.6) / 4, y: seg * 0.6, rx: b.skirt.r0, rz: b.skirt.z0, cz: 0, n: 2 }; const y = R.reduce((x, r) => x + r.y, 0) / R.length; long = Math.max(long, ...R.map((r) => (i + r.y / seg) / 4)); return { t: (i + y / seg) / 4, y, rx: Math.min(...R.map((r) => r.rx)), rz: Math.min(...R.map((r) => r.rz)), cz: R.reduce((x, r) => x + (r.cz ?? 0), 0) / R.length, n: Math.min(...R.map((r) => r.n ?? 2)) }; });
  const c = { long, at }; cuts.set(b, c); return c;
}
/**
 * Cloth on a body made for a style that stands, walks or kneels. Its front and its back are found apart: each falls straight from
 * the waist over whatever sticks out most, a thigh, a knee or a heel, and no further. So a shirt follows the thighs and swings
 * with the step, a hem has no stairs, and over a raised knee the cloth is tipped with it.
 */
function hangNow(b: Body, bones: Record<string, Xf>, legs: LimbNow[], down: number): Frame["hem"] {
  const cut = cutOf(b); if (!cut.long) return undefined;
  const pt = (q: LimbNow, t: number): P3 => { const x = clamp(t, 0, 0.999) * 2, i = Math.floor(x); return mix3(q.points[i], q.points[i + 1], x - i); }, still = (l: Limb, t: number) => mix(l.at[2], l.stand[2], t);
  const w0 = bones.s0, g = b.girth(0.02), top: P3 = at(w0, [0, 0, g.cz]), N = 14, us = Array.from({ length: N + 1 }, (_, i) => (i / N) * Math.min(0.97, cut.long));
  // how far the legs reach to the four sides at every height, and the cloth drawn tight over it
  const out = (k: 0 | 2, s: 1 | -1) => us.map((u, i) => (i ? Math.max(...legs.map((q) => { const w = b.limbR(q.limb, u); return s * pt(q, u)[k] + (k ? w.rz + s * w.cz : w.rx) * (k && s > 0 ? 1.18 : 1.1) + (k ? (s > 0 ? 0.019 : 0.01) : 0.003) * b.H; })) : s * top[k] + (k ? b.skirt.z0 * 0.94 : b.skirt.r0 * 0.96)));
  const hull = (v: number[]) => { const h = [0]; for (let i = 1; i <= N; i++) { while (h.length > 1) { const a = h[h.length - 2], c = h[h.length - 1]; if ((v[c] - v[a]) * (us[i] - us[a]) <= (v[i] - v[a]) * (us[c] - us[a])) h.pop(); else break; } h.push(i); } return (u: number) => { const t = Math.min(u, us[N]); let i = 1; while (i < h.length - 1 && us[h[i]] < t) i++; const a = h[i - 1], c = h[i]; return mix(v[a], v[c], (t - us[a]) / Math.max(1e-6, us[c] - us[a])); }; };
  const F = hull(out(2, 1)), K = hull(out(2, -1)), X1 = hull(out(0, 1)), X0 = hull(out(0, -1)), H = b.H, need: { x: number; z: number }[] = [], made: Xf[] = [];
  // (a hem is round: a thigh that is forward AND to one side stands at its corner, where a ring that only reaches as far ahead and as far aside would let it out)
  // The ring is moved towards the side that needs room before it is made larger.
  const corner = (u: number, c: HemCut["at"][number]) => {
    const f0 = F(u), k0 = K(u), cx = (X1(u) - X0(u)) / 2, X = Math.max(c.rx, (X1(u) + X0(u)) / 2), O: [number, number][] = [];
    for (const q of legs) { const p = pt(q, u), w = b.limbR(q.limb, u); for (let a = 0; a < 12; a++) { const v = (a / 12) * Math.PI * 2; O.push([Math.abs(p[0] - cx + Math.sin(v) * w.rx * 1.06), p[2] + w.cz + Math.cos(v) * w.rz * 1.06]); } }
    const wide = Math.max(X, ...O.map((o) => o[0] * 1.14)); let f = f0, k = k0;
    for (let n = 0; n < 6; n++) { const cz = (f - k) / 2, Z = Math.max(c.rz, (f + k) / 2); let df = 0, dk = 0; for (const [x, z] of O) { const over = Math.abs(z - cz) - Z * (1 - (x / wide) ** c.n) ** (1 / c.n); if (over > 0) { if (z > cz) df = Math.max(df, over); else dk = Math.max(dk, over); } } if (df + dk < 1e-4 * b.H) break; f += df * 1.15; k += dk * 1.15; }
    return { x: wide / X, f: Math.min(f - f0, 0.05 * b.H), k: Math.min(k - k0, 0.05 * b.H) };
  };
  cut.at.forEach((c, i) => {
    const t = Math.min(c.t, 0.97), E = [t - 0.07, t, t + 0.07].map((u) => corner(clamp(u, 0.03, us[N]), c)), ex = Math.max(...E.map((e) => e.x)), Ft = F(t) + Math.max(...E.map((e) => e.f)), Kt = K(t) + Math.max(...E.map((e) => e.k)), P = legs.map((q) => pt(q, t)), [hi, lo] = P[0][2] > P[1][2] ? [P[0], P[1]] : [P[1], P[0]], dz = hi[2] - lo[2], tilt = clamp(Math.atan2(hi[1] - lo[1], Math.max(0.03 * H, dz)), -0.35, 0.95) * smooth(0.05 * H, 0.2 * H, dz) * (t > 0.85 ? 0.5 : 1), r = b.limbR(legs[0].limb, t).rz;
    const mid = mul(add(P[0], P[1]), 0.5), hz = (Ft + Kt) / 2, hx = Math.max(c.rx, (X1(t) + X0(t)) / 2) * ex, rest = legs.reduce((x, q) => x + still(q.limb, t), 0) / 2;
    // its middle is the middle of what is in it; the seat it was cut for stays where it was cut
    const center: P3 = [(X1(t) - X0(t)) / 2, mid[1] + r * Math.abs(Math.sin(tilt)), (Ft - Kt) / 2 - rest], z: P3 = [0, Math.sin(tilt), Math.cos(tilt)], y: P3 = [0, -Math.cos(tilt), Math.sin(tilt)], f: Xf = { p: center, x: cross(y, z), y, z };
    const kx = Math.max(1, hx / c.rx), kz = Math.max(1, hz / Math.cos(tilt) / c.rz); need.push({ x: hx, z: hz / Math.cos(tilt) }); made.push({ ...scaled(f, kx, 1, kz), p: sub(center, add(mul(y, c.y), mul(z, c.cz * (kz - 1)))) });
  });
  if (down > 0) { const was: Record<string, Xf> = { ...bones }; skirtBones({ ...b, recipe: b.recipe }, was, legs, { rootY: 0, wk: 0, turn: 0, down: 1 }); made.forEach((m, i) => { const q = was[`k${i}`]; if (q) made[i] = { p: mix3(m.p, q.p, down), x: mix3(m.x, q.x, down), y: mix3(m.y, q.y, down), z: mix3(m.z, q.z, down) }; }); }
  made.forEach((m, i) => { bones[`k${i}`] = m; }); return need;
}
/** Hanging cloth follows the legs under it: it stays outside both of them, bends over the lap, and never goes through the floor. */
function skirtBones(b: Body, bones: Record<string, Xf>, legs: LimbNow[], o: { rootY: number; wk: number; turn: number; down: number }): Frame["hem"] {
  if (b.form !== "upright" || !b.skirt.len) return undefined; const B = b.recipe.build; if (B && legs.length === 2 && o.down < 1) { const hung = hangNow(b, bones, legs, o.down); if (hung) return hung; } const need: { x: number; z: number }[] = [];
  const pt = (q: LimbNow, t: number): P3 => { const x = t * 2, i = Math.min(1, Math.floor(x)); return mix3(q.points[i], q.points[i + 1], x - i); };
  let from: P3 = legs.length ? mul(legs.reduce((s, q) => add(s, q.points[0]), [0, 0, 0] as P3), 1 / legs.length) : [0, o.rootY, 0];
  for (let i = 0; i < 4; i++) {
    const t = (i + 1) / 4, to: P3 = legs.length ? mul(legs.reduce((s, q) => add(s, pt(q, Math.min(0.97, t))), [0, 0, 0] as P3), 1 / legs.length) : add(from, [0, -b.skirt.len / 4, 0]);
    const f = along(from, sub(to, from), [0, 0, 1]), l = len(sub(to, from)) / (b.skirt.len / 4);
    if (!o.down) { const q = along(from, mix3(f.y, [0, -1, 0], 0.6), [0, 0, 1]); f.x = q.x; f.y = q.y; f.z = q.z; }
    let sx = 0, sz = 0; for (const q of legs) for (const s of B ? [t - 0.25, t - 0.12, t] : [t - 0.25, t]) { const c = into(f, pt(q, clamp(s, 0, 0.97))); const w = B ? b.limbR(q.limb, clamp(s, 0, 0.97)) : null; sx = Math.max(sx, Math.abs(c[0]) + (w ? w.rx * 1.2 : q.limb.r0 * 1.1)); sz = Math.max(sz, Math.abs(c[2]) + (w ? (w.rz + Math.abs(w.cz)) * 1.2 : q.limb.r0 * 1.1)); }
    // (between the waist and the first ring below it the cloth runs straight: a thigh coming forward there pushes that ring out)
    if (B && !i) for (const q of legs) { const u = 0.11, k = u / 0.19, c = into(f, pt(q, u)), w = b.limbR(q.limb, u); sx = Math.max(sx, (Math.abs(c[0]) + w.rx - (1 - k) * b.skirt.r0) / k); sz = Math.max(sz, (Math.abs(c[2]) + w.rz + Math.abs(w.cz) - (1 - k) * b.skirt.z0 * 0.7) / k + Math.abs(b.girth(0.03).cz)); }
    // (measured against how wide every skirt is cut in body.ts: its trunk, or its legs at rest. A 3D style that cuts it narrower opens it again: stage3d/fit.ts)
    const cut = (u: number) => { if (!B) return legsAt(b.limbs, u); let x = 0, z = 0; for (const q of b.limbs) if (q.use === "leg" && q.seg.length === 2) { const w = b.limbR(q, u); x = Math.max(x, Math.abs(mix(q.at[0], q.stand[0], u)) + w.rx); z = Math.max(z, Math.abs(mix(q.at[2], q.stand[2], u)) + w.rz + Math.abs(w.cz)); } return { x, z }; };
    const A0 = cut(t - 0.25), B0 = cut(t), ref = { x: Math.max(1e-6, Math.min(A0.x, B0.x)), z: Math.max(1e-6, Math.min(A0.z, B0.z)) };
    const lap = legs.length ? (legs[0].limb.r0 * (B ? 2 : 1.7)) / Math.max(1e-6, b.skirt.z0) : 1, kx = Math.max(1, sx / Math.max(b.skirt.r0 * 0.96, ref.x)), kz = Math.max(o.down ? 0.55 : 1, sz / Math.max(b.skirt.z0 * 0.96, b.skirt.r0 * 0.48, ref.z));
    bones[`k${i}`] = scaled(f, kx, l, o.down ? mix(kz, Math.min(kz, lap), o.down) : kz); need.push({ x: sx, z: sz }); from = to;
  }
  return need;
}

/** the frame of a recipe directly, when the body itself is not needed */
export const frameOf = (r: Recipe, a: Acting = {}, time = 0): Frame => solve(bodyOf(r), a, time);


