import { ELBOW, KNEE, ik2, lensOf, near, toLocal, toWorld, type BindBody, type V2 } from "./bind";
import { BASE, FLOOR, frameOf, topOf, type Layout, type Placed } from "./catalog";
import { DIM } from "./dims";
import { POSES, blendPose, type Pose } from "./rig";
import type { ActorNow } from "./play";
import type { Loose } from "./action";
import type { LayKey, Step } from "./types";

/**
 * Plays the small steps of an acted beat (types.ts Step) on the bodies themselves: the hand is sent to the very point
 * it works on by the same two-bone IK the binds use, the body leans and crouches as far as it must, and every step has
 * a small pull back before it, its contact at the end of its time, and an easy way home. All of it is in the pose, so
 * every art style and the 3D stage show it with no drawing of their own.
 */
export type StepNow = Step & { f0: number; f1: number };
/** what a hand is doing this frame, for the checks and for a style that shapes its hands */
export type Touch = { at: V2; /** how far the near and the far hand are from the still point they work at, now: the stroke of a rub, the way of a blow (px of the stage) */ off?: V2; off2?: V2; gap: number; kind: Step["do"]; target?: string; part: NonNullable<Step["part"]>; /** 0..1 how far the limb has gone from its rest to the work */ k?: number };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const R2D = 180 / Math.PI;
/** frames a hand takes home after its last step, and the longest pause two steps bridge without going home */
export const HOME = 11, BRIDGE = 26;
const HANDS = new Set(["reach", "grip", "move", "turn", "press", "release", "hold", "wipe", "pull", "push", "tear", "open", "close", "strike", "tap", "tilt", "scoop", "shake", "wave", "join", "strum", "lift", "lower"]);
/** what the head and the whole body do by themselves: not a matter of the arms */
const STROKES = new Set(["strike", "tap", "tilt", "scoop", "shake", "wave", "join", "strum", "lift", "lower"]);
const OF_BODY = new Set(["head", "back", "seat"]);
const CROUCH: Pose = { lean: 26, head: -6, armN: [20, 50], armF: [14, 44], legN: [78, -38], legF: [62, -60], hip: 120 };
const KNEEL: Pose = { lean: 6, head: 2, armN: [14, 50], armF: [8, 44], legN: [84, 2], legF: [6, -86], hip: 122 };
const PEEK: Pose = { lean: 58, head: 10, armN: [40, 70], armF: [10, 40], legN: [40, -20], legF: [20, -40], hip: 178 };
export const JUMP_UP: Pose = { lean: -4, head: -8, armN: [150, 172], armF: [160, 184], legN: [34, -26], legF: [12, -40], hip: 226 };
const CLIMB_A: Pose = { lean: 16, head: -18, armN: [150, 172], armF: [96, 150], legN: [82, -10], legF: [6, -14], hip: 206 };
const CLIMB_B: Pose = { lean: 16, head: -18, armN: [96, 150], armF: [152, 174], legN: [6, -14], legF: [82, -10], hip: 206 };
/** hand over hand, foot over foot: a body on its way up (phase in steps) */
export const climbPose = (phase: number): Pose => blendPose(CLIMB_A, CLIMB_B, (1 - Math.cos(phase * Math.PI)) / 2);
/** down on the heels, both knees up in front of the chest, as people wait, wash and cook on the ground */
const SQUAT: Pose = /* (under 100 the engine takes a body for seated) */ { lean: 12, head: -6, armN: [54, 26], armF: [48, 20], legN: [96, -18], legF: [92, -22], hip: 102 };
Object.assign(POSES, { crouch: SQUAT, kneel: KNEEL, jumpUp: JUMP_UP });

const bodyOf = (a: ActorNow): BindBody => ({ who: a.who, x: a.x, y: a.y, scale: a.scale, face: a.face, pose: a.pose, fig: a.fig });
/** a point on somebody, by the word a step uses for it (stage px) */
export function partPoint(a: ActorNow, part: string | undefined): V2 {
  if (a.thingPx) { const h = a.thingPx; return { x: a.x + a.face * h * (part === "back" ? -0.2 : part === "hand" ? 0.28 : 0.1), y: a.y - h * (/head|face|ear|mouth|cheek|hair|forehead|crown|over/.test(part ?? "") ? 0.72 : part === "foot" ? 0.04 : 0.42) }; }
  const b = bodyOf(a), j = lensOf(a).solve(a.pose), R = DIM.headR, up = j.headRot / R2D;
  const onHead = (fx: number, uy: number): V2 => ({ x: j.head.x + fx * R * Math.cos(up) + uy * R * Math.sin(up), y: j.head.y + fx * R * Math.sin(up) - uy * R * Math.cos(up) });
  const L: Record<string, V2> = {
    head: onHead(0.1, 0.75), hair: onHead(0, 0.95), call: onHead(1.7, -0.7), /* the hair over the forehead, where glasses are pushed up to; and what is held up over the head */ crown: onHead(0.08, 1), crownN: onHead(0.62, 0.86), crownB: onHead(-0.62, 0.86), over: onHead(0.1, 1.9), face: onHead(0.8, 0), eyes: onHead(0.95, 0.15), mouth: onHead(0.95, -0.45), cheek: onHead(0.85, -0.2), forehead: onHead(0.78, 0.45), ear: onHead(-0.1, -0.05), headN: onHead(0.98, 0.42), headB: onHead(-0.98, 0.36), earN: onHead(0.86, 0), earB: onHead(-0.95, 0), nose: onHead(0.88, -0.3),
    hand: j.haN, handF: j.haF, shoulder: { x: j.shN.x + 8, y: j.shN.y + 6 }, back: { x: j.chest.x - 30, y: (j.chest.y + j.hip.y) / 2 }, chest: { x: j.chest.x + 34, y: j.chest.y + 46 }, pocket: { x: j.hip.x + 26, y: j.hip.y - 26 }, hip: j.hip, wave: { x: j.shN.x + 72, y: j.shN.y - 122 }, lap: { x: j.hip.x + 60, y: j.hip.y - 20 }, foot: j.ftN, belly: { x: mix(j.chest.x, j.hip.x, 0.62) + 40, y: mix(j.chest.y, j.hip.y, 0.62) }, knee: { x: j.knN.x + 10, y: j.knN.y - 4 }, sleeve: j.elN, sleeveF: j.elF, nape: onHead(-0.85, -0.1), neck: { x: j.neck.x + 26, y: j.neck.y + 16 }, front: { x: j.chest.x + 104, y: j.chest.y + 92 },
  };
  // (the points of the trunk turn with it once it lies down)
  if (Math.abs(a.pose.lean) > 45 && /^(?:chest|front|back|pocket|lap|neck)$/.test(part ?? "chest")) { const o = part === "pocket" || part === "lap" ? j.hip : j.chest, p = L[part ?? "chest"], r = a.pose.lean / R2D, dx = p.x - o.x, dy = p.y - o.y; return toWorld(b, { x: o.x + dx * Math.cos(r) - dy * Math.sin(r), y: o.y + dx * Math.sin(r) + dy * Math.cos(r) }); }
  return toWorld(b, L[part ?? "chest"] ?? L.chest);
}
/** where a hand meets a set piece: its handle side, its top, or its middle at hand height */
export function piecePoint(p: Placed, layout: Layout, part?: string, thingTall?: (id: string) => number, by?: { x: number; face: number; scale: number }): V2 {
  const m = layout.marks[p.id], cx = p.x + p.w / 2, ground = FLOOR + BASE - 30;
  if (p.kind === "thing") { const h = Math.min(900, (thingTall?.(p.thing ?? "") ?? 0.4) * 640); return { x: cx, y: part === "top" ? ground - h * 0.95 : Math.max(ground - h * 0.55, ground - 250) }; }
  const top = topOf(p);
  if (part === "under") return { x: underX(p, by), y: FLOOR + BASE - 40 };
  if (top && part !== "middle" && !p.def.tall) return { x: by && p.w > 260 ? clamp(by.x + (Math.abs(cx - by.x) > 70 ? Math.sign(cx - by.x) : by.face) * 150 * by.scale, p.x + 40, p.x + p.w - 40) : top.x, y: top.y - 6 };
  if (p.def.row === "wall") return { x: cx, y: m?.y ?? FLOOR - 500 };
  if (p.kind === "tree") return { x: cx, y: FLOOR - 120 };
  if (p.def.row === "floor") return { x: cx, y: FLOOR + 430 };
  return { x: p.build?.use === "doorway" || /door|hut|building/.test(p.kind) ? (p.kind === "door" ? p.x + (p.flip ? p.w - 60 : 60) + 40 : cx) : cx, y: FLOOR - 250 };
}
/** under a piece, at the edge nearest to whoever reaches: nobody crawls to the middle of it */
export const underX = (p: Placed, by?: { x: number; face?: number }): number => { const cx = p.x + p.w / 2; return by && p.w > 180 ? clamp(by.x + (Math.sign(cx - by.x) || by.face || 1) * 250, p.x + 60, p.x + p.w - 60) : cx; };
/** where a laid thing rests: on a piece's top, on the floor by a spot, or on the wall over it */
export function layPoint(k: LayKey, layout: Layout): Loose | null { const l = laidAt(k, layout); return l && k.turn ? { ...l, rot: l.rot + k.turn } : l; }
/** the same place in the round: `up` as drawn from a little above goes to the middle of the top, half as deep as the piece is */
const standsOn = (p: Placed, up: number) => { const f = p.build ? frameOf(p.build) : undefined; return { on: p.id, up: Math.max(0, up - (f ? f.d * f.ok * 0.5 : 0)), back: f ? f.d * f.k * 0.5 : 0 }; };
function laidAt(k: LayKey, layout: Layout): Loose | null {
  if (!k.at) return null;
  const p = layout.placed.find((q) => q.id === k.at), ground = FLOOR + BASE + 40, more = { rest: true as const, ...(k.ring ? { ring: true as const } : {}), ...(k.below ? { below: true as const } : {}), ...(k.hung ? { hung: true as const } : {}) }, tilt = k.below ? -13 * (Math.sign(k.dx ?? 1) || 1) : 0;
  if (p && k.under) return { id: k.thing, x: p.x + p.w / 2 + (k.dx ?? 0), /* (between its feet, not out in front of them) */ y: FLOOR + BASE - 6, lift: 0, rot: 0, back: true, under: true, ...more };
  if (k.wall) { const s = layout.spots[k.at], x = (p ? p.x + p.w / 2 : s?.x ?? 540) + (k.dx ?? 0); return { id: k.thing, x, y: ground, lift: k.lift !== undefined ? /* (on a sill, so high over the floor) */ ground - FLOOR + k.lift : ground - (FLOOR - 190), rot: 0, back: true, wall: true, ...more }; }
  if (p && k.lift !== undefined) return { id: k.thing, ...(p.def.row === "back" ? { stands: standsOn(p, k.lift) } : {}), x: p.x + p.w / 2 + (k.dx ?? 0), y: ground, lift: k.lift + 40, rot: 0, back: true, ...more }; // (in an open compartment of it)
  if (p) { const t = topOf(p); if (t) return { id: k.thing, ...(p.build && p.def.row === "back" ? { stands: standsOn(p, FLOOR + BASE - t.y) } : {}), x: t.x + (k.dx ?? 0), y: ground, lift: ground - t.y - 2, rot: tilt, back: true, ...more }; return { id: k.thing, x: p.x + p.w / 2 + (k.dx ?? 0), y: ground, lift: 0, rot: 0, ...more }; }
  const s = layout.spots[k.at];
  return s ? { id: k.thing, x: clamp(s.x + (k.dx ?? 0), 60, 1020), y: Math.max(ground, s.y), lift: k.lift ?? 0, rot: tilt, ...(k.hung ? { back: true as const } : {}), ...more } : null;
}

/** what works with its far end, not with the fist that holds it */
const TOOL = /(?:^|-)(?:knife|knives|blade|razor|spoon|ladle|spatula|fork|whisk|pestle|brush|paint-?brush|tooth-?brush|comb|pens?|pencil|chalk|marker|crayon|needle|hammer|mallet|chisel|saw|axe|hatchet|machete|sickle|scythe|screw-?driver|wrench|spanner|pliers|tongs|scissors|keys?|broom|mop|rake|hoe|shovel|spade|trowel|stick|rod|pole|cane|bat|racket|sword|spear|torch|match|matchstick|candle|wand|file|drill|lighter)$/;
const VESSEL = /(?:^|-)(?:pots?|pan|bowls?|cups?|mugs?|glass|jars?|buckets?|jugs?|inkpot|tins?|cans?|bottles?|vase|basket)$/;
/** how a tool is turned in the fist for this target (degrees forward from upright), and where its end is from the grip, px */
function toolOf(a: ActorNow, s: StepNow, tall: (id: string) => number, at: V2): { rot: number; x: number; y: number } | null {
  const [id, part] = (s.target ?? "").split("."); if (!a.held || !TOOL.test(a.held) || s.with !== a.held || s.part === "foot" || s.part === "grasper2" || !id || /^(?:ahead|up|down|floor|behind|away)$/.test(id) || /^(?:hand|front|pocket|wave|call|over|back|hip)$/.test(part ?? "")) return null;
  const own = id === "self", face = /^(?:head|hair|crown|forehead|eyes|face|cheek|mouth|nose|ear|neck|nape)$/.test(part ?? ""), long = clamp(tall(a.held) * 520, 90, 270) * 0.58, sh = partPoint(a, "shoulder"), /* (the fist stays where a fist works, before the chest, and the tool lies on the way from there to the point; into a pot it goes from above) */ from = { x: sh.x + a.face * 64 * a.scale, y: sh.y + (VESSEL.test(id) ? Math.min(70 * a.scale, at.y - sh.y - long) : 96 * a.scale) }, ahead = Math.max(24, (at.x - from.x) * a.face),
    rot = own ? (face ? -38 : 150) : clamp(Math.atan2(ahead, from.y - at.y) * R2D, 24, 165), r = rot / R2D; return { rot, x: a.face * Math.sin(r) * long, y: -Math.cos(r) * long };
}
export type StepCtx = { layout: Layout; loose: readonly Loose[]; /** where a thing now in a hand was last lying: a grip still comes from there */ lain?: ReadonlyMap<string, V2>; thingTall: (id: string) => number };
/** The bodies at global frame g with every step played on them, and what their hands touch. */
export function playSteps(actors: ActorNow[], steps: readonly StepNow[], g: number, ctx: StepCtx): { actors: ActorNow[]; touch: Record<string, Touch> } {
  const live = steps.filter((s) => g >= s.f0 - 1 && g < s.f1 + BRIDGE + HOME);
  if (!live.length) return { actors, touch: {} };
  const touch: Record<string, Touch> = {};
  const now = new Map(actors.map((a) => [a.who, a]));
  const find = (me: ActorNow, target: string | undefined): V2 => {
    const [id, part] = (target ?? "ahead").split("."), other = id === "self" ? me : now.get(id);
    // somebody else's hand is the one that is nearer, unless it is holding something
    if (other && other !== me && part === "hand" && !other.held && !other.thingPx) { const a = partPoint(other, "hand"), b = partPoint(other, "handF"), sh = partPoint(me, "shoulder"); return Math.abs(a.y - b.y) > 160 ? (Math.hypot(a.x - sh.x, a.y - sh.y) <= Math.hypot(b.x - sh.x, b.y - sh.y) ? a : b) : Math.abs(a.x - me.x) <= Math.abs(b.x - me.x) + 12 ? a : b; }
    if (other && other !== me && part === "sleeve") { const a = partPoint(other, "sleeve"), b = partPoint(other, "sleeveF"); return Math.abs(a.x - me.x) <= Math.abs(b.x - me.x) ? a : b; }
    // a thing is held to the side of the head that is turned to whoever holds it
    if (other && other !== me && part === "ear") return partPoint(other, (me.x - other.x) * other.face > 0 ? "cheek" : "nape");
    if (other && other !== me && /^(?:forehead|cheek|face|eyes|mouth|hair|crown)$/.test(part ?? "") && Math.abs(other.pose.lean) < 45 && (me.x - other.x) * other.face < 0) return partPoint(other, "headB");
    if (other) return partPoint(other, part);
    const w = (x: number, y: number) => toWorld(bodyOf(me), { x, y });
    // the rim of a tank somebody looks out of: the edge of its lid on the side of whoever reaches
    const lid = part === "mouth" ? ctx.layout.spots[target!] : undefined; if (lid) return { x: lid.x + (Math.sign(me.x - lid.x) || 1) * 135, y: lid.y - 200 };
    if (id === "up") return w(260, -500);
    if (id === "down" || id === "floor") return { x: me.x + me.face * (part === "far" ? 190 : 110) * me.scale, y: me.y - 6 };
    if (id === "behind") return w(-420, -430);
    if (id === "away") return w(620, -430);
    const l = ctx.loose.find((q) => q.id === id);
    // (a tool goes into the mouth of a pot, not into its side)
    if (l && me.held && me.held !== id && TOOL.test(me.held) && VESSEL.test(id)) return { x: l.x, y: l.y - l.lift - Math.max(36, Math.min(l.back ? 420 : 260, ctx.thingTall(id) * (l.stands ? 420 : 540)) * 0.62) }; // (the tip is inside, not at the rim: the hand stays before the chest)
    if (l) return { x: l.x, y: l.lift > 300 && ctx.thingTall(l.id) > 0.5 && !me.thingPx ? Math.max(l.y - l.lift - 36, partPoint(me, "shoulder").y - 60 * me.scale) : l.y - l.lift - 36 };
    const holder = [...now.values()].find((a) => a.held === id), lain = holder?.who === me.who ? ctx.lain?.get(id) : undefined;
    if (lain) return lain;
    if (holder) return partPoint(holder, "hand");
    const p = ctx.layout.placed.find((q) => q.id === id) ?? ctx.layout.placed.find((q) => q.thing === id);
    if (p) { const q = piecePoint(p, ctx.layout, part, ctx.thingTall, actors.find((x) => x.who === me.who)); /* standing in front of a counter as high as one's chin, the hand goes to its front */ return me.thingPx || me.pose.hip < 60 ? q : { x: q.x, y: Math.max(q.y, partPoint(me, "shoulder").y - 10 * me.scale) }; }
    const s = ctx.layout.spots[id];
    if (s) return { x: s.x, y: s.y - 420 * s.scale };
    return w(120, -330);
  };
  // whoever is worked on is posed first, so a hand meets the other's hand where it is drawn
  const onWhom = (s: StepNow) => { const id = s.target?.split(".")[0]; return id && !now.has(id) ? actors.find((x) => x.held === id)?.who : id; };
  // (two who reach for each other: the one after the other's very hand comes last, and the order never hangs on which step has just ended, or both would jump there)
  const on = (a: string, b: string) => live.some((s) => s.who === a && onWhom(s) === b), hand = (a: string, b: string) => Number(live.some((s) => s.who === a && s.target === `${b}.hand`));
  const order = actors.map((a) => a.who).filter((w) => live.some((s) => s.who === w)).sort((a, b) => Number(on(a, b)) - Number(on(b, a)) || (on(a, b) ? hand(a, b) - hand(b, a) : 0));
  for (const who of order) {
    let a = now.get(who);
    if (!a) continue;
    const me0 = a;
    const mine = steps.filter((s) => s.who === who).sort((x, y) => x.f0 - y.f0);
    const env = (s: StepNow, next?: StepNow) => { if (g < s.f0) return 0; const till = next && next.f0 - s.f1 < BRIDGE ? next.f0 : s.f1; /* (a hand that goes to somebody takes its time) */ const rise = s.do === "reach" && /^(?!self\.).+\.(?:front|hand|back|hip)$/.test(s.target ?? "") ? Math.max(6, Math.min(12, (s.f1 - s.f0) * 0.75)) : 6; return smooth((g - s.f0) / rise) * (g <= till ? 1 : 1 - smooth((g - till) / HOME)); };
    let kneeling = false;
    // ── the whole body: a jump, a kneel, a lean, a climb, a look ──
    for (const s of mine) {
      if (g < s.f0 || HANDS.has(s.do) && !OF_BODY.has(s.part ?? "") || !a) continue;
      const next = mine.find((x) => x.f0 >= s.f1 && x.do === s.do), k = env(s, next), u = clamp((g - s.f0) / Math.max(1, s.f1 - s.f0)), amt = s.amount ?? 1;
      if (OF_BODY.has(s.part ?? "") && s.do !== "lean" && s.do !== "look" && s.do !== "jump" && s.do !== "kneel" && s.do !== "climb") {
        // the head shakes, nods, tilts, turns; the body sways, shakes, turns round, stretches
        const n = Math.max(1, s.n ?? 2), w = Math.sin(u * n * Math.PI * 2) * k, big0 = amt, P: Pose = a.pose, look = (x: number, y: number): [number, number] => [mix(a!.look[0], x, k), mix(a!.look[1], y, k)];
        if (s.part === "head") a = s.do === "shake" || s.do === "wave" || s.do === "turn" && (s.n ?? 1) > 1 ? { ...a, look: look(w * a.face * 1, 0), pose: { ...P, head: P.head + Math.abs(w) * 3 * big0 } } : s.do === "turn" ? { ...a, look: look(-a.face, 0) } : s.do === "tilt" || s.do === "lower" || s.do === "press" ? { ...a, look: look(a.look[0], 0.8), pose: { ...P, head: P.head + 20 * big0 * k } } : s.do === "lift" ? { ...a, look: look(a.look[0], -0.9), pose: { ...P, head: P.head - 20 * big0 * k } } : { ...a, look: look(a.look[0], 0.5 * Math.abs(w)), pose: { ...P, lean: P.lean + 5 * Math.max(0, w) * big0, head: P.head + 24 * Math.max(0, w) * big0 } };
        else a = s.do === "tilt" ? { ...a, look: look(a.look[0], 0.7), pose: { ...P, lean: P.lean + (P.hip < 100 ? 24 : 44) * big0 * k, head: P.head + 14 * big0 * k } } : s.do === "turn" ? { ...a, face: ((s.n ?? 1) > 1 ? (Math.floor(u * n * 2) % 2 ? -a.face : a.face) : u < 0.4 ? a.face : -a.face) as 1 | -1 } : s.do === "lift" ? { ...a, pose: { ...P, lean: P.lean - 10 * big0 * k, head: P.head - 12 * big0 * k } } : s.do === "lower" || s.do === "press" ? { ...a, pose: P.hip < 100 ? { ...P, lean: P.lean + 26 * big0 * k } : { ...blendPose(P, CROUCH, 0.75 * big0 * k), armN: P.armN, armF: P.armF } } : s.do === "shake" ? { ...a, x: a.x + Math.sin(g * 1.9) * 5 * big0 * k * a.scale, pose: { ...P, lean: P.lean + Math.sin(g * 1.7) * 3 * big0 * k, head: P.head + Math.sin(g * 1.9 + 1) * 4 * big0 * k } } : { ...a, pose: { ...P, lean: P.lean + w * 19 * big0, head: P.head - w * 9 * big0 } };
        a = { ...a, bodily: Math.max(a.bodily ?? 0, k) };
      } else if (s.do === "jump") {
        if (g > s.f1 + 6 || a.thingPx && u >= 1) continue;
        const n = Math.max(1, Math.round(s.amount ?? 1)), v = u >= 1 ? 1 : (u * n) % 1, air = clamp((v - 0.24) / 0.58), h: number = 4 * air * (1 - air) * 215 * a.scale;
        const down = v < 0.24 ? Math.sin((v / 0.24) * Math.PI * 0.9) : v > 0.82 ? Math.sin(((v - 0.82) / 0.18) * Math.PI) : 0;
        const pose: Pose = air > 0 && air < 1 ? blendPose(a.pose, JUMP_UP, smooth(Math.min(air, 1 - air) * 5)) : a.pose;
        a = { ...a, pose: blendPose(pose, CROUCH, 0.6 * clamp(down)), lift: { ...(a.lift ? {} : { hop: true as const }), dx: a.lift?.dx ?? 0, dy: (a.lift?.dy ?? 0) + h, rot: 0 }, y: a.y - h };
      } else if (s.do === "kneel") { if (k > 0.2) kneeling = true; a = { ...a, pose: { ...blendPose(a.pose, KNEEL, k), armN: a.pose.armN, armF: a.pose.armF } }; }
      else if (s.do === "climb") a = { ...a, pose: blendPose(a.pose, climbPose((g - s.f0) / 7), k) };
      else if (s.do === "lean") a = { ...a, pose: a.pose.hip < 60 || amt < 0 /* (away from it: only the back) */ ? { ...a.pose, lean: a.pose.lean + 30 * amt * k } : blendPose(a.pose, { ...PEEK, armN: a.pose.armN }, clamp(amt) * k) };
      else if (s.do === "look") {
        const at = find(a, s.target), hd = partPoint(a, "eyes"), selfish = s.target?.startsWith("self") || s.target === "down";
        const face = (!selfish && k > 0.35 && Math.abs(at.x - a.x) > 40 && a.pose.lean > -45 && a.spot.indexOf(".sit") < 0 ? (at.x > a.x ? 1 : -1) : a.face) as 1 | -1;
        const ang = clamp(Math.atan2(at.y - hd.y, Math.max(60, Math.abs(at.x - hd.x))) * R2D, -34, 36);
        a = { ...a, face, look: [mix(a.look[0], 0.9, k), mix(a.look[1], clamp(ang / 30, -1, 1), k)], pose: { ...a.pose, head: a.pose.head + ang * 0.62 * k } };
      }
    }
    // arms round the knees: on the ground the knees come up to be held
    { const h = mine.find((s) => s.target === "self.knee" && g >= s.f0 && g < s.f1 + HOME); if (h && a.pose.hip < 90) { const k = env(h); a = { ...a, pose: { ...a.pose, lean: mix(a.pose.lean, 14, k), legN: [mix(a.pose.legN[0], 138, k), mix(a.pose.legN[1], 26, k)], legF: [mix(a.pose.legF[0], 130, k), mix(a.pose.legF[1], 20, k)] } }; } }
    // ── the limbs: each hand (and the foot) goes through its own steps ──
    const limbs = new Map<string, StepNow[]>();
    for (const s of mine) { if (!HANDS.has(s.do) || OF_BODY.has(s.part ?? "")) continue; const part = s.part ?? "grasper"; for (const l of part === "graspers" || s.do === "tear" || s.do === "join" ? ["grasper", "grasper2"] : [part === "grasper2" || part === "foot" ? part : "grasper"]) limbs.set(l, [...(limbs.get(l) ?? []), s]); }
    for (const [limb, list] of limbs) {
      let i = -1;
      list.forEach((s, n) => { if (s.f0 <= g) i = n; });
      if (i < 0) continue;
      const s = list[i], prev = list[i - 1], next = list[i + 1];
      const till = next && next.f0 - s.f1 < BRIDGE ? next.f0 : s.f1, w = g <= till ? 1 : 1 - smooth((g - till) / HOME);
      if (w <= 0) continue;
      const chained = !!prev && s.f0 - prev.f1 < BRIDGE;
      const u = clamp((g - s.f0) / Math.max(1, s.f1 - s.f0));
      const other = limb === "grasper2", foot = limb === "foot";
      if (a.thingPx) { // a creature has no rig here: it leans its whole drawing at what it does
        // what it does with its mouth (it grazes, drinks, pecks, sniffs, digs) it goes down or up to with its head, `n` times, and stays where it stands
        if (s.part === "mouth") { const low: boolean = !s.target || /^(?:floor|down|ahead)$/.test(s.target), at: V2 = low ? { x: a.x + a.face * a.thingPx * 0.62, y: a.y } : find(a, s.target), f: 1 | -1 = low || Math.abs(at.x - a.x) < 30 ? a.face : at.x > a.x ? 1 : -1, dip = 1 - 0.3 * (0.5 - 0.5 * Math.cos(u * Math.max(1, s.n ?? 1) * Math.PI * 2)); a = { ...a, face: f }; touch[who] = { at, gap: 0, kind: s.do, target: s.target, part: "mouth", k: w * (chained ? 1 : smooth((g - s.f0) / 9)) * dip }; continue; }
        const at = find(a, s.target), dir: 1 | -1 = at.x >= a.x ? 1 : -1; a = { ...a, face: dir as 1 | -1, x: a.x + dir * 34 * Math.sin(Math.PI * u) };
        // (one drawn from a recipe with arms of its own does put its hand there: figure/stage.tsx)
        if (!foot && (!touch[who] || limb === "grasper")) touch[who] = { at, gap: 0, kind: s.do, target: s.target, part: (s.part ?? "grasper"), k: w * (chained ? 1 : smooth(u * 2)) };
        continue;
      }
      // turn to what the hand is sent to (somebody seated keeps their seat's side)
      const at0 = find(a, s.target), own = !s.target || s.target.startsWith("self") || /^(?:up|down|ahead|behind|away|floor)$/.test(s.target);
      // (towards somebody: to where they stand, not to the point on them, which may cross over for a few frames when both lean in)
      const them = actors.find((x) => x.who !== who && x.who === (s.target ?? "").split(".")[0]), tx: number = them && Math.abs(them.x - me0.x) > 30 ? them.x - me0.x : at0.x - a.x;
      if (!own && a.pose.hip > 60 && Math.abs(tx) > 30) a = { ...a, face: tx > 0 ? 1 : -1 };
      const tool: ReturnType<typeof toolOf> = other || foot ? null : toolOf(a, s, ctx.thingTall, find(a, s.target));
      const goalOf = (q: StepNow, v: number): V2 => { const p = strokeOf(q, v), e = other || foot ? null : toolOf(a!, q, ctx.thingTall, find(a!, q.target)); return e ? { x: p.x - e.x, y: p.y - e.y } : p; };
      const strokeOf = (q: StepNow, v: number): V2 => {
        const t = find(a!, q.target), sh = partPoint(a!, "shoulder"), dx = sh.x - t.x, dy = sh.y - t.y, l = Math.hypot(dx, dy) || 1, back = { x: dx / l, y: dy / l };
        const side = (q.part === "graspers" || q.do === "tear" || q.do === "join") ? (other ? 1 : -1) : 0, base = side && /\.(?:head|ear|crown)$/.test(q.target ?? "") && q.target!.startsWith("self") ? partPoint(a!, `${q.target!.split(".")[1]}${other ? "B" : "N"}`) : { x: t.x + a!.face * side * 20, y: t.y + side * 8 };
        if (q.do === "press") { const n = Math.max(1, Math.round(q.amount ?? 1)), p = Math.max(0, Math.sin(v * n * Math.PI * 2 - Math.PI / 2)) ; const off = n > 1 || v < 0.5 ? (1 - p) * 46 : 0; return { x: base.x + back.x * off, y: base.y + back.y * off }; }
        // ── the strokes of a deed put together from parts: `n` times, each with its own way to the point and off it ──
        const n0 = Math.max(1, q.n ?? 1), c = (v * n0) % 1, big = q.amount ?? 1, f = a!.face;
        // a blow: slowly back and up, all at once onto it, a little off it again
        if (q.do === "strike") { const z = c < 0.5 ? -smooth(c / 0.5) : c < 0.62 ? -1 + smooth((c - 0.5) / 0.12) : -0.22 * Math.sin(((c - 0.62) / 0.38) * Math.PI), w = foot ? 170 : q.with && q.with === a!.held && TOOL.test(a!.held) ? 74 : 130; return { x: base.x + (foot ? -f * w : back.x * w * 0.8 - f * 30) * -z * big, y: base.y + (foot ? 40 : back.y * w * 0.5 - 95) * -z * big }; }
        if (q.do === "tap") { const z = (0.5 + 0.5 * Math.cos((other ? c + 0.5 : c) * Math.PI * 2)) ** 1.5; return { x: base.x + (foot ? 0 : back.x * 26) * z, y: base.y - (foot ? 60 : 62) * z * big }; }
        if (q.do === "scoop") { const z = c * Math.PI * 2; return { x: base.x + f * (50 * Math.sin(z) - 20) * big, y: base.y + (c < 0.5 ? 40 * Math.sin(z) : 190 * Math.sin(z)) * big }; }
        if (q.do === "shake") return { x: base.x + Math.sin(v * n0 * Math.PI * 4 + (other ? 1 : 0)) * 20 * big, y: base.y + Math.cos(v * n0 * Math.PI * 4) * 26 * big };
        if (q.do === "wave") return { x: base.x + Math.sin(v * n0 * Math.PI * 2) * 84 * big, y: base.y - Math.abs(Math.cos(v * n0 * Math.PI * 2)) * 22 };
        if (q.do === "join") { const z = Math.abs(Math.cos(v * n0 * Math.PI)); return { x: base.x + f * (56 + (other ? 1 : -1) * (3 + 26 * z * big)), y: base.y - 56 + (other ? -1 : 1) * 50 * z * big }; } // (seen from the side the hands part up and down, never behind the own back)
        if (q.do === "tilt" && q.target === "self.head") return { x: base.x + f * 34 * a!.scale, y: base.y - 96 * a!.scale }; // (over the own head)
        if (q.do === "tilt" && q.target?.startsWith("self")) return { x: base.x + f * 130 * a!.scale, y: base.y - 40 * a!.scale };
        // what is poured into something is poured from over it, from this side of it
        if (q.do === "tilt" && q.with && q.with === a!.held && !foot) return { x: (base.x - a!.x) * f > 70 ? a!.x + f * Math.max(70, (base.x - a!.x) * f - 55) : base.x, y: Math.max(base.y - 185, sh.y + 24 * a!.scale) };
        if (q.do === "strum") { const z = Math.sin(v * n0 * Math.PI * 2); return { x: base.x + f * 14 * z, y: base.y + 48 * z * big }; }
        if (q.do === "lift" || q.do === "lower") { const e = smooth(clamp((v - 0.2) / 0.6)) * (q.do === "lift" ? 1 : -1); return { x: base.x, y: base.y - 210 * e * big }; }
        if (q.do === "wipe") return { x: base.x + Math.sin(v * Math.PI * 6) * 46 * clamp(q.amount ?? 1, 0.2, 2) * Math.sin(Math.PI * clamp(v * 1.2)), y: base.y };
        if (q.do === "turn") return { x: base.x + Math.cos(v * Math.PI * 2 * (q.amount ?? 1)) * 34, y: base.y + Math.sin(v * Math.PI * 2 * (q.amount ?? 1)) * 24 };
        if (q.do === "pull") { const to = toWorld(bodyOf(a!), { x: 58, y: -300 }), e = smooth(clamp((v - 0.25) / 0.75)); return { x: mix(base.x, to.x, e), y: mix(base.y, to.y, e) }; }
        if (q.do === "push") { const e = smooth(clamp((v - 0.3) / 0.7)); return { x: base.x + a!.face * 74 * e, y: base.y }; }
        if (q.do === "tear") { const e = smooth(clamp((v - 0.3) / 0.5)), c = toWorld(bodyOf(a!), { x: 112, y: -330 }); return { x: c.x + a!.face * (other ? 1 : -1) * (10 + 50 * e), y: c.y - (other ? 40 : -26) * e }; }
        if (q.path?.length) { const pts = [[0, 0] as [number, number], ...q.path], z = v * (pts.length - 1), n = Math.min(pts.length - 2, Math.floor(z)), e = smooth(z - n); return { x: base.x + mix(pts[n][0], pts[n + 1][0], e), y: base.y + mix(pts[n][1], pts[n + 1][1], e) }; }
        return base;
      };
      const travels = s.do === "reach" || s.do === "grip" || s.do === "move" || s.do === "press" || s.do === "hold" || s.do === "push" || s.do === "pull" || s.do === "wipe" || s.do === "open" || s.do === "close" || STROKES.has(s.do);
      const goal = goalOf(s, s.do === "reach" || s.do === "grip" ? 1 : u);
      const rest = (b: ActorNow) => { const j = lensOf(b).solve(b.pose); return toWorld(bodyOf(b), foot ? j.ftN : other ? j.haF : j.haN); };
      const from = chained ? goalOf(prev!, 1) : rest(a);
      // the first part of a step gets the hand there; a small pull back first when it starts from rest
      const share = s.do === "reach" || s.do === "grip" || s.do === "move" ? 1 : 0.35, e = smooth(clamp(u / share)), wind = chained || foot ? 0 : Math.sin(clamp(u / (share * 0.3)) * Math.PI) * 26;
      const aim: V2 = travels || !chained ? { x: mix(from.x, goal.x, e) - a.face * wind, y: mix(from.y, goal.y, e) + wind * 0.3 } : goal;
      // the body goes as far as the arm needs: it bends to something low, leans to something far
      let pose: Pose = a.pose;
      // (to somebody's face only the arm goes: a body that leaned in after it would put its own head over theirs)
      const kk0 = w * (chained ? 1 : smooth(u / Math.max(0.01, share)));
      const theirs: ActorNow | undefined = now.get((s.target ?? "").split(".")[0]), atFace = !!theirs && theirs.who !== who && !theirs.thingPx && Math.abs(theirs.pose.lean) < 45 && /\.(?:forehead|cheek|face|eyes|mouth|hair|crown|ear|head)$/.test(s.target ?? "");
      if (atFace && !foot && pose.hip > 60) pose = { ...pose, lean: mix(pose.lean, -6, kk0) };
      const lens = lensOf(a), reachLen = foot ? (DIM.thigh + DIM.shin) * lens.legK : lens.l1 + lens.l2;
      const target = { x: mix(aim.x, goal.x, 0.5), y: mix(aim.y, goal.y, 0.5) }, kk = w * (chained ? 1 : smooth(u / Math.max(0.01, share)));
      // (amount 0: the arm alone, for a finger that points at something across the stage)
      if (!foot && pose.lean > -45 && !(own && s.do === "tilt") && !((s.do === "reach" || s.do === "hold") && s.amount === 0)) {
        const gapNow = (p: Pose) => { const j = lens.solve(p), t = toLocal(bodyOf({ ...a!, pose: p }), target), sh = other ? j.shF : j.shN; return Math.hypot(t.x - sh.x, t.y - sh.y) - reachLen * 0.985; };
        const tl = toLocal(bodyOf(a), target);
        if (pose.hip > 60 && !kneeling && gapNow(pose) > 0 && tl.y > -230) {
          const most = now.has((s.target ?? "").split(".")[0]) ? 0.42 : 1; // (never folded over somebody else)
          let best = most; for (let c = 0.1; c <= most; c += 0.08) if (gapNow({ ...blendPose(pose, CROUCH, c), armN: pose.armN, armF: pose.armF }) <= 0) { best = c; break; }
          pose = { ...blendPose(pose, CROUCH, best * kk), armN: pose.armN, armF: pose.armF };
        }
        if (gapNow(pose) > 0) { const lean0 = pose.lean; const far = atFace ? 8 : kneeling && tl.y > -60 ? 72 : target.y < partPoint(a, "shoulder").y - 60 ? (now.has((s.target ?? "").split(".")[0]) ? 15 : 12) : /\.branch2?$/.test(a.spot) ? mix(18, 66, clamp((target.y - partPoint(a, "shoulder").y) / 220)) /* (down to somebody below; less and less as they come up level) */ : now.has((s.target ?? "").split(".")[0]) ? 18 : 34; let best = tl.x >= 0 ? far : -14, least = Infinity; /* (just out of reach: as far as it helps, never thrown all the way forward for the frame or two in which the last inch is missing) */ for (let d = 4; d <= far; d += 4) { const p = { ...pose, lean: lean0 + (tl.x >= 0 ? d : -d * 0.4) }, q = gapNow(p); if (tl.x >= 0 && q < least - 1) { least = q; best = d; } if (q <= 0) { best = tl.x >= 0 ? d : -d * 0.4; break; } } pose = { ...pose, lean: lean0 + best * kk, head: pose.head - best * 0.5 * kk }; }
      }
      // still short: one step in towards it, with the front foot (somebody seated or up on something stays where they are)
      if (!foot && !own && !kneeling && pose.hip > 60 && pose.lean > -45 && s.amount !== 0 && !/\.(?:top|branch2?|sit|lie|roof|under|hide|rear|mouth)$/.test(a.spot)) {
        const tl2 = toLocal(bodyOf({ ...a, pose }), target), j2 = lens.solve(pose), sh = other ? j2.shF : j2.shN, dy = tl2.y - sh.y, can = Math.sqrt(Math.max(0, (reachLen * 0.97) ** 2 - dy * dy)), more: number = clamp(Math.abs(tl2.x - sh.x) - can, 0, atFace && theirs ? Math.max(0, Math.min(175, Math.abs(theirs.x - a.x) - 225)) : /* (nobody walks into the furniture their work stands on) */ ctx.loose.some((q) => q.id === s.target && q.stands) ? 24 : 175) * kk;
        if (more > 1) { const st: number = clamp(more / 120); a = { ...a, x: a.x + Math.sign(target.x - a.x) * more * a.scale }; pose = { ...pose, legN: [pose.legN[0] + 20 * st, pose.legN[1] + 4 * st], legF: [pose.legF[0] - 16 * st, pose.legF[1] - 20 * st] }; }
      }
      const b = { ...bodyOf(a), pose }, j = lens.solve(pose), root = foot ? j.hpN : other ? j.shF : j.shN, tl = toLocal(b, aim);
      const l1 = foot ? DIM.thigh * lens.legK : lens.l1, l2 = foot ? DIM.shin * lens.legK : lens.l2;
      let r = ik2(root, tl, l1, l2, foot ? KNEE : ELBOW);
      // a hand near the head: the elbow goes to the side that keeps the arm off the face
      if (!foot && tl.y < root.y - 20 && Math.abs(tl.x - j.head.x) < DIM.headR * 1.6) { const q = ik2(root, tl, l1, l2, (ELBOW * -1) as 1 | -1), off = (m: V2) => Math.min(...[0.3, 0.6, 1].map((v) => Math.hypot(mix(tl.x, m.x, v) - j.head.x, mix(tl.y, m.y, v) - j.head.y))) + Math.hypot(m.x - j.head.x, m.y - j.head.y); if (off(q.mid) > off(r.mid) + 6) r = q; }
      const cur = foot ? pose.legN : other ? pose.armF : pose.armN;
      const k = w * (chained ? 1 : smooth(clamp((g - s.f0) / 5))), arm: [number, number] = [mix(cur[0], near(r.a1, cur[0]), k), mix(cur[1], near(r.a2, cur[1]), k)];
      pose = foot ? { ...pose, legN: arm } : other ? { ...pose, armF: arm } : { ...pose, armN: arm };
      // eyes follow the hand
      if (!foot && !other) { const hd = partPoint(a, "eyes"), ang = clamp(Math.atan2(goal.y - hd.y, Math.max(60, Math.abs(goal.x - hd.x))) * R2D, -26, 34); if (!s.target?.startsWith("self")) { pose = { ...pose, head: pose.head + ang * 0.35 * kk }; a = { ...a, look: [mix(a.look[0], 0.8, kk), mix(a.look[1], clamp(ang / 30, -1, 1), kk)] }; } }
      a = { ...a, pose, ...(tool ? { heldRot: (tool.rot + /* (these are drawn with their working end down) */ (/(?:^|-)(?:broom|mop|rake|hoe|shovel|spade)$/.test(a.held!) ? 180 : 0) + (s.do === "strike" ? (goal.y + tool.y < find(a, s.target).y - 30 ? -46 : 0) : s.do === "tap" ? Math.sin(g * 0.6) * 6 : 0)) * kk } : s.do === "turn" ? { heldRot: Math.sin(u * Math.PI * 2) * 38 * w } : s.do === "tilt" && !other ? { heldRot: (/* (what hangs from a handle on top is tipped, not turned over) */ /(?:^|-)(?:kettle|teapot|bucket|pail|basket|watering-can)$/.test(a.held ?? "") && !own ? 50 : 105) * (s.amount ?? 1) * smooth(u / 0.3) * w + Math.sin(g / 3) * 3 } : s.do === "shake" && !other ? { heldRot: Math.sin(g * 1.1) * 14 * w } : s.do === "strike" && !other && !foot ? { heldRot: (goal.y < find(a, s.target).y - 30 ? -34 : 42) * w } : {}) };
      const end = rest(a);
      // (where the hand is on its stroke, seen from the still point: a drawn body has its own cheek and its own belly, and adds the stroke to them)
      const still = find(a, s.target), ks = s.do === "reach" || s.do === "grip" ? 0 : smooth(clamp(u / (chained ? 0.07 : share))), onBody = s.target?.startsWith("self.") || !!them, tx0 = onBody ? tool?.x ?? 0 : 0, ty0 = onBody ? tool?.y ?? 0 : 0, inPlay = onBody ? { x: 0, y: 0 } : { x: tool?.x ?? 0, y: tool?.y ?? 0 }, stroke = s.do === "tilt" && !onBody ? /* (it is there already: `end`) */ { x: 0, y: 0 } : { x: (goal.x + tx0 + inPlay.x - still.x) * ks - tx0, y: (goal.y + ty0 + inPlay.y - still.y) * ks - ty0 };
      if (other && touch[who]) touch[who].off2 = stroke; if (!touch[who] || limb === "grasper") touch[who] = { off: stroke, at: end, gap: Math.hypot(end.x - goal.x, end.y - goal.y), kind: s.do, target: s.target, part: (s.part ?? "grasper"), k };
    }
    now.set(who, a);
  }
  return { actors: actors.map((a) => now.get(a.who) ?? a), touch };
}
