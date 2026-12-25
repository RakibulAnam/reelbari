import type { ActorNow } from "../stage/play";
import { ACTS, POSES, groundPoseFor, poseFor, type Act } from "../stage/rig";
import { pedalsAt } from "../stage/ride";
import { BASE, BASE_HIP } from "../character/body/proportions";
import type { Body } from "./body";
import { add, clamp, mix, rad, type P3 } from "./math";
import { faceMarks } from "./face";
import { hiddenFace } from "./repair";
import { graspersAre, solve, strideOf, STRETCH, TWIST, type Acting, type Frame, type Post } from "./solve";
import { freeOf } from "./build/marks";
import type { FreePose, Touch } from "./build/types";
import { boundsOf, covers, groupsOf, project, RIDE_YAW, type View } from "./view";

/**
 * From the stage to a body: what play.ts says about an actor, as an Acting. The stage thinks in one grown-up's rig
 * pixels; here a grown-up is 1, so a style multiplies by `unitPx`.
 */
/** a grown-up's height in the rig's pixels, head to toe */
export const GROWNUP = BASE_HIP + BASE.torso + BASE.neck + BASE.headR * 1.86;
/** stage pixels to one body unit for this actor now. The stage already made a designed person taller or shorter; the recipe carries its own height, so that is taken out again */
export const unitPx = (a: Pick<ActorNow, "scale" | "thingPx" | "tall">, b: Body): number => (a.thingPx ? a.thingPx / Math.max(0.05, b.H) : (GROWNUP * a.scale) / (a.tall && a.tall > 0 ? a.tall : 1));

export type Speech = { /** 0..1 */ talk?: number; blink?: boolean; /** seated: how far below the spot the floor is, in stage px */ floorPx?: number };
/**
 * What the world says about somebody it carries (world/index.ts `worldAt().supports[who]`), put on the actor as `carried` by whoever
 * places them: the middle of their hips (their soles, for `by: "feet"`) is then at the actor's spot, at `at` in metres. `h` is how
 * tall they are in metres, `heading` the turn the figure is drawn at (degrees, as in the picture); without it the plain side view.
 * `touches`: hands on named places, for an act whose pose does not say it.
 */
export type CarriedNow = { at: P3; free: (FreePose & { head?: number }) | null; s?: { by?: string }; h?: number; heading?: number };
export type Placing = { carried?: CarriedNow; touches?: Touch[] };
/** What an actor of the stage is doing, for its body. Thrown together from numbers only; never throws. */
export function actingOf(a: ActorNow, b: Body, s: Speech = {}): Acting {
  const p = a.pose, u = unitPx(a, b), settle = clamp((BASE_HIP - p.hip) / (BASE_HIP - 20));
  // one shin back along the floor, the other foot planted: down on one knee, which the legs do standing (solve.ts)
  const kneels = p.hip > BASE_HIP * 0.36 && p.legN[0] > 50 && p.legF[1] < -55;
  /* (down on the heels, both feet under the body: somebody on their feet, not on a seat) */ const squats = p.hip > 60 && p.legN[0] > 30 && [p.legN[1], p.legF[1]].every((v) => v < -4 && v > -45);
  const post: Post = a.ride ? (a.ride.stand ? "stand" : "ride") : Math.abs(p.lean) > 55 && !kneels ? "lie" : p.hip < BASE_HIP * 0.62 && !kneels && !squats ? (p.legN[1] < -40 ? "ground" : "sit") : "stand";
  const out: Acting = { post, settle: post === "lie" ? smoothLie(p.lean) : post === "ride" ? 1 : post === "stand" ? 0 : settle, pose: p, mood: a.mood, ...(a.feel ? { feel: a.feel } : {}), look: a.look, talk: s.talk ?? 0, blink: s.blink };
  if (s.floorPx !== undefined) out.seat = Math.max(0, s.floorPx / u);
  if (a.walking) out.walk = { dist: (a.x * a.face + (a.gone ?? 0)) / u, k: clamp(Math.min(a.moveT * 10, (1 - a.moveT) * 10)), run: a.stride?.gait === "run" };
  // two feet: a whole number of steps from where it begins to where it ends, so it leaves and arrives with both feet under it and no foot slides on the way
  if (out.walk && a.way && b.form === "upright") { const s = strideOf(b) * (out.walk.run ? 1.5 : 0.9) * ((a.life as Acting["life"])?.gait?.step ?? 1), far = Math.abs(a.way) / u, n = Math.max(1, Math.round((2 * far * (a.grown ?? 1)) / s)); const off = (((a.x - (a.wayX ?? a.x)) * a.face) / u) * (n / (2 * far)); out.walk.cyc = (Math.sign(a.way) * a.moveT * n) / 2 + off; if (Math.abs(off) > 0.01) out.walk.gather = mix(1, clamp((1 - a.moveT) * 9), clamp(Math.abs(off) * 6)); out.walk.stride = (2 * far) / n; }
  if (typeof a.held === "string" && a.held) out.hold = [{ what: a.held }];
  if (a.life) out.life = a.life.faces ? { ...a.life, faces: a.life.faces.map((q) => ({ x: q.x / u, y: q.y / u, r: q.r / u })) } : a.life;
  if (a.grip && !a.ride) out.grip = a.grip;
  if (a.aside && !a.walking && post === "stand" && b.form === "upright") out.aside = { d: a.aside.d / u, u: a.aside.u };
  if (a.lift?.dy) out.lift = 0; // the stage has already lifted the spot
  // (a deck is as high as the vehicle is big, not as somebody's legs are long: they stand on it, never in the air above)
  if (a.ride?.stand && p.hip > BASE_HIP) out.pose = { ...p, hip: BASE_HIP };
  const more = a as ActorNow & Placing, up = b.form === "upright";
  if (more.touches?.length && b.recipe.build) out.touches = more.touches;
  // in water, in the air, on a rope or a wall: nothing of standing is left, the world's own pose is taken
  if (more.carried?.free && up && b.recipe.build && !a.ride) { const c = more.carried, { walk: _w, aside: _a, reach: _r, lift: _l, ...rest } = out; void _w; void _a; void _r; void _l; return { ...rest, post: "free", settle: 1, free: { ...freeOf({ at: c.at, free: c.free!, s: c.s }, b.H, c.h ?? b.H * 1.72, a.face), ...(c.heading === undefined ? {} : { heading: c.heading }) } }; }
  if (a.ride) {
    // the vehicle is drawn, so its bar and pedals are points of the picture: found again on the body as it is turned there.
    // Somebody standing at an oar stands on the deck; a seat may be a little higher than the spot
    const r = a.ride, k = a.tall && a.tall > 0 ? a.tall / GROWNUP : 1 / GROWNUP, up0 = r.stand ? 0 : Math.max(0, (-r.hip.y - 20) * k), v: View = { yaw: r.stand ? 62 : RIDE_YAW };
    const P = (q: { x: number; y: number }, x: number): P3 => fromPicture(q.x * k, -q.y * k, v, x), arm = b.limbs.find((l) => l.use === "arm"), wide = Math.min(0.09, Math.max(0.03, Math.abs(arm?.at[0] ?? 0) * 0.5));
    // legs too short for the pedals: the rider slides forward off the saddle and down, towards the crank, until the lower
    // pedal is within a leg (measured to the crank's lowest point, so nobody bobs as it turns), but never so far that the bar comes up before the face
    const leg = b.limbs.find((l) => l.use === "leg" && l.seg.length === 2); let up = up0, slide = 0;
    if (r.crank && leg && !r.stand) { const c = P({ x: r.crank.x, y: r.crank.y + r.crank.r }, leg.at[0]), y = up0 + b.spine.n * b.spine.seg * 0.09, long = (leg.seg[0] + leg.seg[1]) * STRETCH, dy = y - c[1], dz = c[2], d = Math.hypot(dy, dz), over = Math.min(d - long, 0.42 * b.H, r.bar ? (Math.max(0, up0 + b.spine.n * b.spine.seg * 0.62 - P(r.bar, 0)[1]) * d) / Math.max(0.05, dy) : 9); if (over > 0) { up = up0 - (over * dy) / d; slide = (over * dz) / d; } }
    const rests = r.crank ? pedalsAt(r.crank, r.phase) : r.rest ? [r.rest, { x: r.rest.x - 14, y: r.rest.y }] : null, on = (q: { x: number; y: number }, x: number): P3 => { const p = P(q, x); return [p[0], p[1] - up + (leg?.end ?? 0) * 0.55, p[2]]; }; // (the sole is on it, not the ankle)
    out.lift = up; if (!r.stand) out.seat = Math.max(0.05, rests ? -Math.min(on(rests[0], 0)[1], on(rests[1], 0)[1]) : 0.2);
    out.ride = rests ? { rests: [on(rests[0], -0.04), on(rests[1], 0.04)], ...(slide ? { back: -slide } : {}) } : {};
    if (r.bar) {
      // an oar is long: somebody small holds it lower, in front of the chest and not of the face
      const low = (q: P3): P3 => (r.stand ? [q[0], Math.min(q[1], b.spine.hip + b.spine.n * b.spine.seg * 0.6), q[2]] : q), near = low(P(r.bar, -wide)), far = low(P(r.bar2 ?? r.bar, wide)), G = b.girth(0.35);
      out.reach = [...(r.keepNear ? [] : [{ by: 0 as const, to: near }]), { by: 1 as const, to: far }];
      // the trunk leans until the arms are a little bent on the bar, and no further
      if (b.form === "upright" && !r.stand && arm) { const S = b.spine.n * b.spine.seg, root = b.girth(0).rx * 0.5, A = arm.seg.reduce((s, v) => s + v, 0), sits = clamp(G.rz + G.cz + arm.end * 0.5 - Math.min(near[2], far[2]), 0, 0.24 * b.H), far1 = (d: number) => Math.hypot(near[2] + sits - Math.sin(rad(d)) * S, near[1] - up0 - root - Math.cos(rad(d)) * S * 0.96); let lo = r.kind === "drive" ? 4 : 10, hi = r.kind === "drive" ? 24 : 34; if (far1(lo) > 0.93 * A) { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (far1(m) > 0.93 * A) lo = m; else hi = m; } lo = hi; } out.pose = { ...p, ...out.pose, lean: lo, head: Math.max(-14, -lo * 0.5) }; }
      // a big belly sits further back, so its hands still find the bar in front of it
      out.ride.back = b.form === "upright" && !r.stand ? clamp(G.rz + G.cz + (arm?.end ?? 0) * 0.5 - Math.min(near[2], far[2]), 0, 0.24 * b.H) - slide : 0;
    }
  }
  return out;
}
const smoothLie = (lean: number) => clamp((Math.abs(lean) - 20) / 60);

/** An acting from a named act of the stage ("wave", "phone"), standing, seated, on the floor or lying: for sheets, tests and stand-alone pictures. */
export function acting(act: Act | "sleep" = "idle", post: Post = "stand", more: Partial<Acting> = {}): Acting {
  const name = post === "ground" ? groundPoseFor(act) : poseFor(act, post === "lie" ? "lie" : post === "sit" || post === "ride" ? "sit" : "stand");
  return { post, settle: post === "stand" ? 0 : 1, pose: POSES[name] ?? POSES.stand, ...more };
}
export { ACTS };

/** somebody on the stage, for a meeting: where they stand (body units), which way they face, and how the style turns them */
export type Placed = { body: Body; acting: Acting; x: number; y?: number; face: 1 | -1; view: View; /** its own size, when a style draws it bigger */ k?: number };
/** a point of the picture (body units from the character's spot, x the way it faces, y up) as a point of its body, at `x` to its left */
export const fromPicture = (px: number, py: number, v: View, x = 0): P3 => { const s = Math.sin(rad(v.yaw)), c = Math.cos(rad(v.yaw)); return Math.abs(s) < 0.12 ? [px / c, py, x] : [x, py, (px - x * c) / s]; };
/** the points of a face that must be seen (its pupils and its mouth, when they face the viewer), in the picture's units */
export function faceSpots(f: Frame, v: View): { what: string; x: number; y: number }[] {
  return faceMarks(f).filter((m) => m.what === "pupil" || m.what === "visor" || m.what === "mouth").flatMap((m) => { const c = project(m.c, v), n = project(add(m.c, m.n), v); return n.z - c.z > 0.12 ? [{ what: m.what === "mouth" ? "mouth" : "eyes", x: c.x, y: c.y }] : []; });
}
/** What covers a face when these two stand and move like this: their own arms, or any part of the other one. Empty when both faces are clear, whoever is painted in front. */
export const facesCovered = (a: Placed, b: Placed, time = 0): string[] => lookAt2(a, b, time).out;
/** the same, with how much of either head is lost behind the other one (0..10 points) and how deep the two bow (0 upright .. about 1) */
function lookAt2(a: Placed, b: Placed, time = 0): { out: string[]; heads: number; bow: number } {
  const see = (p: Placed) => { const f = solve(p.body, p.acting, time); return { p, k: p.k ?? 1, v: p.view, f, g: groupsOf(f, p.view), spots: faceSpots(f, p.view) }; }, A = see(a), B = see(b), out: string[] = []; let heads = 0, bow = 0;
  for (const [q, o] of [[A, B], [B, A]] as const) {
    const who = q === A ? "a" : "b"; for (const h of hiddenFace(q.f, q.v)) out.push(`${who}: ${h.what} behind its own ${h.by}`);
    const by = (s: { x: number; y: number }) => { const x = (q.p.x + q.p.face * s.x * q.k - o.p.x) * o.p.face / o.k, y = (s.y * q.k - (q.p.y ?? 0) + (o.p.y ?? 0)) / o.k; return o.g.find((w) => w.pieces.some((c) => covers(c, x, y))); };
    const H = q.p.body.head, at0 = project(q.f.bones.head.p, q.v); for (const [x, y] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) if (by({ x: at0.x + x * H.rx, y: at0.y + y * H.h })) heads++;
    if (q.p.body.form === "upright") bow += Math.max(0, 0.97 - q.f.bones[`s${q.p.body.spine.n - 1}`].y[1] - q.p.body.recipe.torso.hunch * 0.5);
    for (const s of q.spots) { const g = by(s); if (g) out.push(`${who}: ${s.what} behind the other's ${g.name}`); }
  }
  return { out, heads, bow };
}
/** how two bodies pass something, looked at once for each pair: how far apart they stand, and how far from the plain middle their hands meet so that both faces stay clear */
const plans = new Map<string, { d: number; up: number }>();
function planOf(a: Placed, b: Placed): { d: number; up: number } {
  const sig = (p: Placed) => { const post = p.acting.post ?? "stand"; return [p.body.key, post, post === "stand" ? "" : (p.acting.seat ?? 0.2).toFixed(1), Math.round(p.view.yaw / 5), p.view.pitch ?? 0, (p.k ?? 1).toFixed(2), p.face].join(","); };
  const key = `${sig(a)}|${sig(b)}|${((a.y ?? 0) - (b.y ?? 0)).toFixed(1)}`, had = plans.get(key); if (had) return had;
  const still = (p: Placed, x: number): Placed => { const post = p.acting.post ?? "stand"; return { ...p, x, acting: acting("give", post, post === "stand" ? {} : { seat: p.acting.seat ?? 0.2 }) }; }, A = still(a, 0), B = still(b, 0), d0 = near(A, B), S = Math.min(a.body.H * (a.k ?? 1), b.body.H * (b.k ?? 1)), dir = a.face;
  // two hands touch before their middles do
  const palm = (p: Placed) => { const g = solve(p.body, p.acting).joints.graspers[0]; return g.by === "hand" ? g.r * (p.k ?? 1) * 0.6 : 0.02; }, palms = palm(A) + palm(B);
  // a spout does not bend: what it pours may go a little way through the air
  const soft = [A, B].some((p) => graspersAre(p.body) === "spout") ? 5 : 12;
  let best = { d: d0, up: 0 }, least = Infinity;
  // the plain way first; then a little further apart, a little lower or higher, until nobody's face is behind anything
  for (let i = 0; i < 12; i++) for (const u of [0, -0.08, 0.08, -0.16, 0.16, -0.26, 0.26]) {
    const d = d0 + i * 0.05 * S, up = u * S, cost = i * 0.03 + (u > 0 ? u * 0.6 : u * -0.12); if (cost >= least) continue;
    const Bd = { ...B, x: d * dir }, m = meetAt(A, Bd, 0, up), slack = Math.max(0, m.gap - 0.06 - palms) * soft; if (cost + slack >= least) continue;
    const look = lookAt2({ ...A, acting: { ...A.acting, reach: [m.a] } }, { ...Bd, acting: { ...Bd.acting, reach: [m.b] } }), c = cost + slack + look.out.length * 0.9 + look.heads * 0.12 + look.bow * 0.4;
    if (c < least) { least = c; best = { d, up }; }
  }
  if (plans.size > 300) plans.clear(); plans.set(key, best); return best;
}
/** How far apart two bodies stand, spot to spot, to pass something: arms bent, nobody inside anybody, both faces clear. Worked out once a pair, then remembered. */
export const apart = (a: Placed, b: Placed): number => planOf(a, b).d;
function near(a: Placed, b: Placed): number {
  const see = (p: Placed) => { const f = solve(p.body, p.acting), g = f.joints.graspers[0], k = p.k ?? 1, c = Math.cos(rad(p.view.yaw)), s = Math.sin(rad(p.view.yaw)), B = p.body, bx = boundsOf(groupsOf(f, p.view).filter((q) => ["torso", "head", "barrel"].includes(q.name))); const o = g.by === "spout" ? g.at : g.root; return { x: (o[0] * c + o[2] * s) * k, y: o[1] * k, r: g.by === "spout" ? 0.02 : g.reach * k, half: (Math.max(0.05, bx.x1) * (B.form === "upright" ? 0.94 : 1) + 0.02) * k }; };
  const A = see(a), B = see(b), y = Math.min(A.y, B.y) - 0.1 * Math.min(A.r, B.r), out = (q: typeof A) => Math.max(q.r * 0.45, Math.sqrt(Math.max(0, (q.r * 0.82 * STRETCH) ** 2 - (q.y - y) ** 2)));
  const least = A.half + B.half + 0.14 * Math.min(a.body.H, b.body.H); let d = Math.max(least, A.x + out(A) + B.x + out(B));
  // a neck or a trunk bends less than an arm: closer, until the two touch
  for (let i = 0; i < 2 && d > least; i++) { const g = meetAt({ ...a, x: 0, face: 1 }, { ...b, x: d, face: -1 }, 0, 0).gap; if (g < 0.08) break; d = Math.max(least, d - g); }
  return d;
}
/**
 * Where two bodies' graspers meet to pass something from one to the other: a point of the picture between them that both
 * can reach, and the `reach` each of them needs to be there. Whoever cannot get there (too far apart) reaches as far as
 * it can, and `gap` says how far the hands are still apart, so the stage can bring them closer.
 */
export const meet = (a: Placed, b: Placed, time = 0): Meeting => meetAt(a, b, time, planOf(a, b).up);
type Meeting = { x: number; y: number; a: NonNullable<Acting["reach"]>[number]; b: NonNullable<Acting["reach"]>[number]; gap: number };
function meetAt(a: Placed, b: Placed, time: number, up: number): Meeting {
  const see = (p: Placed) => { const f = solve(p.body, { ...p.acting, reach: undefined }, time), v = p.view, k = p.k ?? 1, c = Math.cos(rad(v.yaw)), s = Math.sin(rad(v.yaw)), pic = (q: P3) => [p.x + p.face * (q[0] * c + q[2] * s) * k, (p.y ?? 0) + q[1] * k] as const; const g = f.joints.graspers[0]; return { f, g, k, root: pic(g.by === "spout" ? g.at : g.root), reach: g.by === "spout" ? 0.02 : g.reach * k * 0.96 * (p.body.form === "upright" ? STRETCH : 1) + (p.body.form === "upright" && !p.body.head.onBody ? p.body.spine.n * p.body.spine.seg * 0.2 * k + Math.abs(g.root[0]) * TWIST * k : 0), front: g.root[0] * 0.5, chest: pic(f.joints.contacts.belly.at)[1], under: pic(f.joints.mouth.at)[1] - p.body.head.h * (p.body.head.onBody ? 0.2 : 0.55) * k }; };
  const A = see(a), B = see(b), t = clamp(A.reach / (A.reach + B.reach), 0.03, 0.97);
  let x = mix(A.root[0], B.root[0], t), y = clamp(mix(A.root[1], B.root[1], t) - 0.12 * Math.min(A.reach, B.reach), Math.min(A.chest, B.chest), Math.max(A.root[1], B.root[1]));
  // below both faces, so nobody is handed something through the eyes
  y = Math.min(y, A.under, B.under) + up;
  // both must get there: slide along until each is within reach
  for (let i = 0; i < 24; i++) for (const q of [A, B]) { const dx = x - q.root[0], dy = y - q.root[1], l = Math.hypot(dx, dy); if (l > q.reach) { x = q.root[0] + (dx / l) * q.reach; y = q.root[1] + (dy / l) * q.reach; } }
  const to = (p: Placed, q: typeof A) => ({ by: 0 as const, to: fromPicture(((x - p.x) * p.face) / q.k, (y - (p.y ?? 0)) / q.k, p.view, q.front), k: 1 });
  const ra = to(a, A), rb = to(b, B), end = (p: Placed, r: typeof ra) => { const f = solve(p.body, { ...p.acting, reach: [r] }, time), g = f.joints.graspers[0].at, k = p.k ?? 1; return [p.x + p.face * (g[0] * Math.cos(rad(p.view.yaw)) + g[2] * Math.sin(rad(p.view.yaw))) * k, (p.y ?? 0) + g[1] * k]; };
  const ea = end(a, ra), eb = end(b, rb);
  return { x, y, a: ra, b: rb, gap: Math.hypot(ea[0] - eb[0], ea[1] - eb[1]) };
}
