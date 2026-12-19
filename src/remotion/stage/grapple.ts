import { isMountBind } from "./mount";
import { DIM, POSES, blendPose, solve, type Pose } from "./rig";
import { propSocketsOf } from "./propwire";
import { rand } from "./seed";
import type { ContactKind } from "./contact";
import type { Bind, Combat, Grapple, GrappleKind, Shot } from "./types";
import { minorsOf } from "./contract";
import {
  CARRY_KINDS, applyBinds, bindsAt, lensOf, buildsOf, carryFrame, clamp, emptyLinks, linkRefused, mix, reachArm, rotatePose, socketOf, spanOf, toLocal, toWorld,
  type BindBody, type BindCtx, type BoundBody, type CarriedPose, type CarryKind, type LinkNow, type V2,
} from "./bind";
import type { Play } from "./play";

/**
 * 2D GRAPPLES (MASTER item 24, §1.7.3, A8): a fight's `combat.beats` that put hands on a body, played by intensity.
 * A comic shove, a clinch and a wrestle, a lift, a throw, a slam, a tackle, a pin, an ankle hold, and the carries a
 * fight can hold (a rescue over the shoulder). Beats are laid end to end over the combat's span; each one has a
 * wind-up, a contact moment and a recovery, and a body that is thrown, slammed or tackled stays down until it acts
 * again. Strikes that do not hold a body (jab, kick, sword) are Phase 7 (item 37) and are left to the stage as before.
 *
 * Respect (§3.3, rule 9 §5.2): every beat is checked again with linkRefused (intensity, children, builds); a refused
 * beat becomes a THREAT (a raised hand, a flinch) with no contact. Never sexual: grips are only the contract's six
 * (waist, thigh, shoulder, ankle, back, under the arms), a pin is kneeling BESIDE the body with hands on its
 * shoulder, never lying on it. Never graphic: no blood, no limbs bent the wrong way (the IK keeps every elbow and
 * knee on its hinge), contacts are capped and a landing is a "fall" or a "slam", in the comic register with a sound
 * word. The landings go on the contact bus (linkContacts) on the very frames the picture shows them.
 */

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const seg = (u: number, a: number, b: number) => clamp((u - a) / Math.max(1e-6, b - a));

export const GMOVES = ["shove", "hold", "wrestle", "lift", "carry", "throw", "slam", "tackle", "pin", "ankle_hold", "threat"] as const;
export type GMove = (typeof GMOVES)[number];
/** a beat's move as a grapple (null: not a grapple; a strike is Phase 7) */
export function moveOf(beat: { move?: unknown; grapple?: Grapple }): { move: GMove; kind: GrappleKind } | null {
  const g = beat?.grapple, m = typeof beat?.move === "string" ? beat.move.toLowerCase() : "";
  const k = (g && typeof g.kind === "string" ? g.kind : m) as GrappleKind;
  if ((CARRY_KINDS as readonly string[]).includes(k) && k !== "lift") return { move: "carry", kind: k };
  switch (k) {
    case "lift": return { move: "lift", kind: "lift" };
    case "throw": return { move: "throw", kind: "throw" };
    case "slam": return { move: "slam", kind: "slam" };
    case "tackle": case "chain_tackle": return { move: "tackle", kind: k };
    case "pin": return { move: "pin", kind: "pin" };
    case "ankle_hold": return { move: "ankle_hold", kind: "ankle_hold" };
  }
  if (m === "shove" || m === "push") return { move: "shove", kind: "throw" };
  if (m === "grab" || m === "lockup" || m === "hold" || m === "clinch") return { move: "hold", kind: "pin" };
  if (m === "wrestle") return { move: "wrestle", kind: "pin" };
  return null;
}

/** a moment a beat lands: `u` within the beat, whose `point` it is at */
type BeatEvent = { u: number; kind: ContactKind; strength: number; who: string; point: "chest" | "hip" | "feet"; text?: string };
export type BeatPlan = {
  i: number; by: string; on: string; move: GMove; kind: GrappleKind; grapple?: Grapple; result?: string;
  /** shot frames */
  s: number; e: number;
  refused?: string;
  events: BeatEvent[];
};
/** a sound word for a landing in the comic register (Bangla first: dhopash is a thud) */
const THUD = "ধপাস!";

/**
 * The fight's grapple beats in shot frames, with the refusals and the contact moments. Beats that are not grapples
 * keep their slot (time passes) but play nothing here.
 */
export function planCombat(combat: Combat | undefined, len: number, ctx: BindCtx): BeatPlan[] {
  const out: BeatPlan[] = [];
  if (!combat || typeof combat !== "object" || !Array.isArray(combat.beats) || !Array.isArray(combat.fighters)) return out;
  const fighters = combat.fighters.filter((f) => typeof f === "string");
  if (fighters.length < 2) return out;
  const { f0, f1 } = spanOf(combat.t, combat.d, Math.max(1, fin(len, 90)));
  const beats = combat.beats.slice(0, 8), slot = (f1 - f0) / Math.max(1, beats.length);
  const i0 = clamp(ctx.peopleIntensity ?? 0, 0, 3), comic = ctx.register === "comic";
  const k = 0.7 + 0.1 * i0;
  beats.forEach((b, i) => {
    if (!b || typeof b.by !== "string" || !fighters.includes(b.by)) return;
    const m = moveOf(b);
    if (!m) return;
    const on = fighters.find((f) => f !== b.by)!;
    const s = f0 + i * slot, e = s + slot;
    const why = linkRefused(m.kind, b.by, on, ctx);
    const plan: BeatPlan = { i, by: b.by, on, move: why ? "threat" : m.move, kind: m.kind, s, e, events: [], ...(b.grapple ? { grapple: b.grapple } : {}), ...(b.result ? { result: b.result } : {}), ...(why ? { refused: why } : {}) };
    const text = comic ? { text: THUD } : {};
    // the contact moments, at the same `u` the picture uses (see beatFrame)
    switch (plan.move) {
      case "shove": plan.events.push({ u: SHOVE_HIT, kind: "hit", strength: Math.min(0.75, 0.35 * k + 0.1), who: on, point: "chest" }); break;
      case "throw": plan.events.push({ u: THROW_LAND, kind: "fall", strength: Math.min(0.85, 0.6 * k), who: on, point: "hip", ...text }); break;
      case "slam": plan.events.push({ u: SLAM_LAND, kind: "slam", strength: Math.min(0.9, 0.75 * k), who: on, point: "hip", ...text }); break;
      case "tackle": plan.events.push({ u: TACKLE_HIT, kind: "hit", strength: Math.min(0.8, 0.5 * k), who: on, point: "chest" }, { u: TACKLE_LAND, kind: "fall", strength: Math.min(0.8, 0.55 * k), who: on, point: "hip", ...text }); break;
      case "ankle_hold": if (/down|fall|knock/.test(plan.result ?? "")) plan.events.push({ u: ANKLE_FALL, kind: "fall", strength: Math.min(0.7, 0.45 * k), who: on, point: "hip", ...text }); break;
      default: break;
    }
    out.push(plan);
  });
  return out;
}
const SHOVE_HIT = 0.38, THROW_RELEASE = 0.45, THROW_LAND = 0.7, SLAM_TOP = 0.48, SLAM_LAND = 0.6, TACKLE_HIT = 0.35, TACKLE_LAND = 0.58, ANKLE_FALL = 0.72;
/** does this beat leave somebody on the floor afterwards? */
const downAfter = (p: BeatPlan): string[] => {
  if (p.move === "throw" || p.move === "slam") return [p.on];
  if (p.move === "tackle") return [p.on, p.by];
  if (p.move === "pin") return [p.on];
  if (p.move === "ankle_hold" && /down|fall|knock/.test(p.result ?? "")) return [p.on];
  return [];
};

/** kneeling on one knee: near knee on the floor, far foot planted */
const KNEEL: Pose = { lean: 66, head: 8, armN: [40, 80], armF: [30, 70], legN: [0, -88], legF: [72, 2], hip: DIM.thigh };
const LIE: Pose = POSES.lie ?? { lean: -90, head: 10, armN: [-80, -86], armF: [-84, -88], legN: [90, 90], legF: [90, 90], hip: 24 };
const FALLEN: Pose = POSES.fallen ?? LIE;

type Fighter = BindBody & { down?: "back" | "front"; dx: number };
/** state carried from beats that are over: who was moved how far, who is down */
function settle(plans: BeatPlan[], fr: number, base: Map<string, BindBody>, ctx: BindCtx, comic: boolean): Map<string, Fighter> {
  const st = new Map<string, Fighter>([...base].map(([k, b]) => [k, { ...b, dx: 0 }]));
  for (const p of plans) {
    if (fr < p.e) break;
    const A = st.get(p.by), B = st.get(p.on);
    if (!A || !B) continue;
    // whoever acts gets up first
    A.down = undefined;
    const dir: 1 | -1 = B.x + B.dx >= A.x + A.dx ? 1 : -1;
    if (p.move === "shove") B.dx += dir * shoveDist(ctx, comic, B.scale);
    if (p.move === "throw") { B.dx = A.x + A.dx + dir * throwDist(comic, A.scale) - B.x; B.down = "back"; B.face = (-dir) as 1 | -1; }
    if (p.move === "slam") { B.dx = A.x + A.dx + dir * 120 * (A.scale || 1) - B.x; B.down = "back"; B.face = (-dir) as 1 | -1; }
    if (p.move === "tackle") { B.dx += dir * 60 * (B.scale || 1); B.down = "back"; A.dx = B.x + B.dx - dir * 150 * (A.scale || 1) - A.x; A.down = "front"; }
    if (p.move === "pin") B.down = B.down ?? "back";
    if (p.move === "ankle_hold" && downAfter(p).length) B.down = "front";
    for (const d of downAfter(p)) { const f = st.get(d); if (f && !f.down) f.down = "back"; }
  }
  return st;
}
const shoveDist = (ctx: BindCtx, comic: boolean, sc: number) => (70 + 25 * clamp(ctx.peopleIntensity ?? 0, 0, 3)) * (comic ? 1.4 : 1) * (sc || 1);
const throwDist = (comic: boolean, sc: number) => (comic ? 300 : 230) * (sc || 1);

/** a fighter as it stands now (offset applied), in the pose it is in (down or up) */
const standing = (f: Fighter): BindBody => ({ ...f, x: f.x + f.dx, pose: f.down === "back" ? { ...LIE } : f.down === "front" ? { ...FALLEN } : f.pose });

/**
 * The fight's grapples at one frame: every fighter's place and pose. A fighter not in a grapple beat right now still
 * carries what earlier beats did to it (moved back, lying down) until the shot ends.
 */
export function grapplesAt(combat: Combat | undefined, bodies: readonly BindBody[], frame: number, len: number, fps: number, ctx: BindCtx): LinkNow {
  const now = emptyLinks();
  try {
    const plans = planCombat(combat, len, ctx);
    if (!plans.length) return now;
    const F = fin(fps, 30) || 30, fr = fin(frame, 0);
    if (fr < plans[0].s - 1) return now;
    const base = new Map((Array.isArray(bodies) ? bodies : []).filter((b) => b && typeof b.who === "string").map((b) => [b.who, b]));
    const comic = ctx.register === "comic";
    const st = settle(plans, fr, base, ctx, comic);
    for (const p of plans) if (p.refused && !now.notes.includes(p.refused)) now.notes.push(p.refused);
    // what is left from earlier beats
    for (const [who, f] of st) if (f.dx || f.down) now.bodies[who] = { x: f.x + f.dx, y: f.y, face: f.face, pose: standing(f).pose, w: 1, by: "after" };
    const live = plans.find((p) => fr >= p.s && fr < p.e);
    if (!live) return now;
    const A = st.get(live.by), B = st.get(live.on);
    if (!A || !B) return now;
    const u = (fr - live.s) / Math.max(1, live.e - live.s);
    beatFrame(live, u, fr, F, standing(A), standing(B), !!A.down, B.down, ctx, comic, now);
  } catch { /* a broken fight plays nothing */ }
  return now;
}

function beatFrame(p: BeatPlan, u: number, fr: number, fps: number, A0: BindBody, B0: BindBody, aWasDown: boolean, bDown: Fighter["down"], ctx: BindCtx, comic: boolean, now: LinkNow) {
  const dir: 1 | -1 = B0.x >= A0.x ? 1 : -1;
  const sa = A0.scale || 1, sb = B0.scale || 1;
  const seed = fin(ctx.seed, 0), ph = rand(seed, `grapple:${p.i}`) * 6.28;
  // a fighter who was down gets up over the first part of the beat
  const upK = aWasDown ? smooth(u / 0.18) : 1;
  const stand = (b: BindBody): Pose => (aWasDown && b.who === A0.who ? blendPose(b.pose, POSES.stand ?? b.pose, upK) : b.pose);
  const A: BindBody = { ...A0, face: dir, pose: stand(A0) };
  const B: BindBody = { ...B0, face: bDown ? B0.face : ((-dir) as 1 | -1) };
  const set = (b: BindBody, pose: Pose, tag: string, extra: Partial<BoundBody> = {}) => { now.bodies[b.who] = { x: b.x, y: b.y, face: b.face, pose, w: 1, by: tag, ...extra }; };
  const reach2 = (b: BindBody, pose: Pose, tN: V2, tF: V2, k = 1) => blendPose(pose, reachArm(reachArm(pose, "N", toLocal(b, tN), lensOf(b)).pose, "F", toLocal(b, tF), lensOf(b)).pose, k);
  const toward = (b: BindBody, x: number, k: number): BindBody => ({ ...b, x: mix(b.x, x, k) });
  const carryKind = (): CarryKind => (p.move === "carry" ? (p.kind as CarryKind) : "lift");
  const mood = (): CarriedPose => (p.grapple?.pose ?? (comic ? "flail_comic" : "struggle"));

  switch (p.move) {
    case "threat": {
      // refused: a raised hand and a flinch, nobody touched
      const k = Math.sin(clamp(u / 0.6) * Math.PI);
      set(A, blendPose(A.pose, { ...(POSES.stop ?? A.pose), legN: A.pose.legN, legF: A.pose.legF, hip: A.pose.hip }, k), "threat");
      set(B, blendPose(B.pose, { ...(POSES.startled ?? B.pose), legN: B.pose.legN, legF: B.pose.legF, hip: B.pose.hip }, k * 0.8), "flinch");
      return;
    }
    case "shove": {
      const reach = Math.max(1, (DIM.upper + DIM.fore) * sa * 0.85);
      const close = Math.abs(B.x - A.x) > reach ? smooth(u / SHOVE_HIT) : 0;
      const Ax = toward(A, B.x - dir * reach, close);
      const back = smooth(seg(u, SHOVE_HIT, SHOVE_HIT + 0.2)) * shoveDist(ctx, comic, sb);
      const Bx = { ...B, x: B.x + dir * back };
      const wind = seg(u, 0, 0.3), hit = seg(u, 0.3, SHOVE_HIT), rec = seg(u, 0.6, 1);
      let pa: Pose = { ...Ax.pose, lean: Ax.pose.lean - 8 * wind * (1 - hit) + 20 * hit * (1 - rec), armN: [mix(Ax.pose.armN[0], -40, wind), mix(Ax.pose.armN[1], -10, wind)], armF: [mix(Ax.pose.armF[0], -46, wind), mix(Ax.pose.armF[1], -16, wind)] };
      const chest = socketOf(Bx, "chest");
      pa = reach2(Ax, pa, chest, { x: chest.x, y: chest.y + 26 * sb }, hit * (1 - rec));
      set(Ax, pa, "shove");
      const reel = seg(u, SHOVE_HIT, SHOVE_HIT + 0.08) * (1 - seg(u, 0.75, 1));
      const flail = comic ? Math.sin((fr / fps) * 6.28 * 3 + ph) * 40 : 0;
      set(Bx, { ...Bx.pose, lean: Bx.pose.lean - 18 * reel, head: Bx.pose.head - 10 * reel, armN: [Bx.pose.armN[0] + (90 + flail) * reel, Bx.pose.armN[1] + (100 - flail) * reel], armF: [Bx.pose.armF[0] + (110 - flail) * reel, Bx.pose.armF[1] + (110 + flail) * reel] }, "shoved");
      return;
    }
    case "hold": case "wrestle": {
      // the clinch: they meet in the middle, hands on each other's shoulders, and sway
      const mid = (A.x + B.x) / 2, k = smooth(u / 0.2) * (1 - smooth(seg(u, 0.9, 1)));
      const amp = (p.move === "wrestle" ? 22 : 8) * Math.min(sa, sb), sway = Math.sin((fr / fps) * 6.28 * (p.move === "wrestle" ? 1.4 : 0.9) + ph) * amp * k;
      const Ah = toward(A, mid - dir * 92 * sa + sway, k), Bh = toward(B, mid + dir * 92 * sb + sway, k);
      const lean = p.move === "wrestle" ? 24 + Math.sin((fr / fps) * 6.28 * 0.7 + ph) * 8 : 16;
      const pa = reach2(Ah, { ...Ah.pose, lean: Ah.pose.lean + lean * k }, socketOf(Bh, "shoulder"), socketOf(Bh, "under_arms"), k);
      const pb = reach2(Bh, { ...Bh.pose, lean: Bh.pose.lean + (lean - (p.move === "wrestle" ? sway / Math.max(1, amp) * 10 : 0)) * k }, socketOf(Ah, "shoulder"), socketOf(Ah, "under_arms"), k);
      set(Ah, pa, p.move); set(Bh, pb, p.move);
      return;
    }
    case "lift": case "carry": {
      const reach = seg(u, 0, 0.25), up = p.move === "carry" ? smooth(seg(u, 0.25, 0.45)) * (1 - smooth(seg(u, 0.82, 1))) : smooth(seg(u, 0.25, 0.5)) * (1 - smooth(seg(u, 0.8, 1)));
      const Bn = toward(B, A.x + dir * 70 * sa, smooth(reach));
      const got = carryFrame({ kind: carryKind(), carriers: [A], rider: Bn, up, grip: smooth(reach) * (1 - smooth(seg(u, 0.92, 1))), fr, fps, seed, mood: mood(), raise: p.move === "lift" ? clamp(fin(p.grapple?.lift, 0.3)) * 160 : 0 });
      Object.assign(now.bodies, got);
      return;
    }
    case "throw": case "slam": {
      const reach = seg(u, 0, 0.2), upEnd = p.move === "throw" ? 0.4 : SLAM_TOP;
      const up = smooth(seg(u, 0.2, upEnd));
      const Bn = toward(B, A.x + dir * 70 * sa, smooth(reach));
      const raise = p.move === "slam" ? 60 + clamp(fin(p.grapple?.lift, 0.35)) * 260 : 30 + clamp(fin(p.grapple?.lift, 0.3)) * 120;
      const rel = p.move === "throw" ? THROW_RELEASE : SLAM_TOP + 0.02, land = p.move === "throw" ? THROW_LAND : SLAM_LAND;
      if (u < rel) {
        const got = carryFrame({ kind: "lift", carriers: [A], rider: Bn, up, grip: smooth(reach), fr, fps, seed, mood: mood(), raise });
        Object.assign(now.bodies, got);
        return;
      }
      // released: the body flies on a closed-form arc (throw) or is driven down in front (slam), turning over
      const top = carryFrame({ kind: "lift", carriers: [A], rider: Bn, up: 1, grip: 1, fr, fps, seed, mood: mood(), raise })[B.who];
      const hip0 = { x: top.x, y: top.y - top.pose.hip * sb };
      const dist = p.move === "throw" ? throwDist(comic, sa) : 120 * sa;
      const endHip = { x: A.x + dir * dist, y: A.y - LIE.hip * sb };
      const k = seg(u, rel, land), e = p.move === "throw" ? k : k * k;
      const arc = p.move === "throw" ? (140 + clamp(fin(p.grapple?.lift, 0.3)) * 200) * (comic ? 1.3 : 1) * sa * Math.sin(Math.PI * k) : 0;
      const hip = { x: mix(hip0.x, endHip.x, e), y: mix(hip0.y, endHip.y, e) - arc };
      const after = seg(u, land, land + 0.06);
      // turning over: the lifted body faces the thrower, so tipping it backward (negative) lays it on its back
      const spin = p.move === "throw" ? (comic ? -300 : -90) : -90;
      let pose = rotatePose(top.pose, spin * smooth(k));
      if (u >= land) pose = blendPose(pose, LIE, after);
      const y = A.y + 0.5;
      now.bodies[B.who] = { x: hip.x, y, face: top.face, pose: { ...pose, hip: u >= land ? mix((y - hip.y) / sb, LIE.hip, after) : (y - hip.y) / sb }, w: 1, by: p.move };
      // the thrower follows through; the slammer drops with it
      const fol = seg(u, rel - 0.05, rel + 0.1) * (1 - seg(u, 0.85, 1));
      const pa = p.move === "throw" ? blendPose(A.pose, { ...(POSES.throw ?? A.pose), legN: A.pose.legN, legF: A.pose.legF, hip: A.pose.hip }, fol)
        : { ...A.pose, lean: A.pose.lean + 40 * fol, hip: A.pose.hip - 40 * fol, legN: [A.pose.legN[0] + 30 * fol, A.pose.legN[1] - 30 * fol], legF: [A.pose.legF[0] + 30 * fol, A.pose.legF[1] - 30 * fol] } as Pose;
      now.bodies[A.who] = { x: A.x, y: A.y, face: dir, pose: pa, w: 1, by: p.move };
      return;
    }
    case "tackle": {
      const run = smooth(u / TACKLE_HIT), fall = smooth(seg(u, TACKLE_HIT, TACKLE_LAND));
      const ax = mix(A.x, B.x - dir * 80 * sa, run);
      const Bm = { ...B, x: B.x + dir * 60 * sb * fall };
      // the tackler drives in low, arms round the waist, then goes down BESIDE (never on top of) the one tackled
      const Ad = { ...A, x: mix(ax, Bm.x - dir * 150 * sa, fall) };
      let pa: Pose = { ...A.pose, lean: A.pose.lean + 44 * run, hip: A.pose.hip - 20 * run };
      pa = reach2(Ad, pa, socketOf(Bm, "waist"), socketOf(Bm, "back"), run * (1 - fall));
      pa = blendPose(pa, FALLEN, fall);
      now.bodies[A.who] = { x: Ad.x, y: A.y - 0.5, face: dir, pose: pa, w: 1, by: "tackle" };
      const pb = blendPose({ ...B.pose, lean: B.pose.lean - 20 * run }, LIE, fall);
      now.bodies[B.who] = { x: Bm.x, y: B.y, face: B.face, pose: pb, w: 1, by: "tackled" };
      return;
    }
    case "pin": {
      // the one held goes down (if not down already); the pinner kneels beside the chest, hands on the shoulder
      const fall = bDown ? 1 : smooth(u / 0.2);
      const Bp = { ...B, pose: blendPose(B.pose, LIE, fall) };
      const chest = socketOf(Bp, "under_arms"), shoulder = socketOf(Bp, "shoulder");
      const k = smooth(seg(u, 0.1, 0.3)) * (1 - smooth(seg(u, 0.92, 1)));
      // kneel past the head end (in a side view, kneeling "beside" a lying body would sit on top of it)
      const jb = solve(Bp.pose), headW = toWorld(Bp, jb.head), hipW = toWorld(Bp, jb.hip);
      const side: 1 | -1 = headW.x >= hipW.x ? 1 : -1;
      const Ak = { ...A, x: mix(A.x, shoulder.x + side * 128 * sa, k), face: (-side) as 1 | -1 };
      let pa = blendPose(A.pose, KNEEL, k);
      pa = reach2(Ak, pa, shoulder, chest, k);
      now.bodies[A.who] = { x: Ak.x, y: B.y - 0.5, face: Ak.face, pose: pa, w: 1, by: "pin" };
      now.bodies[B.who] = { x: Bp.x, y: B.y, face: Bp.face, pose: Bp.pose, w: 1, by: "pinned" };
      return;
    }
    case "ankle_hold": {
      // low on the floor, both hands on the near ankle; the held one hops on the other foot, then may go down
      const k = smooth(u / 0.25), downs = downAfter(p).length > 0, fall = downs ? smooth(seg(u, ANKLE_FALL - 0.1, ANKLE_FALL)) : 0;
      const hop = Math.abs(Math.sin((fr / fps) * 6.28 * 1.8 + ph)) * 18 * k * (1 - fall);
      let pb: Pose = { ...B.pose, lean: B.pose.lean + 24 * k, legN: [mix(B.pose.legN[0], -50, k), mix(B.pose.legN[1], -84, k)], armN: [mix(B.pose.armN[0], 130, k), mix(B.pose.armN[1], 170, k)], armF: [mix(B.pose.armF[0], 120, k), mix(B.pose.armF[1], 150, k)], hip: B.pose.hip + hop / sb };
      pb = blendPose(pb, FALLEN, fall);
      now.bodies[B.who] = { x: B.x, y: B.y, face: B.face, pose: pb, w: 1, by: "ankle_held" };
      const ankle = toWorld({ ...B, pose: pb }, solve(pb).ftN);
      const Ak = { ...A, x: mix(A.x, ankle.x - dir * 120 * sa, k) };
      let pa = blendPose(A.pose, { ...KNEEL, lean: 62 }, k);
      pa = reach2(Ak, pa, ankle, { x: ankle.x, y: ankle.y - 16 * sb }, k * (1 - fall));
      now.bodies[A.who] = { x: Ak.x, y: A.y, face: dir, pose: pa, w: 1, by: "ankle_hold" };
      return;
    }
  }
}

// ───────────── binds and grapples together ─────────────
export type LinksIn = {
  shot: Partial<Pick<Shot, "binds" | "combat">> | undefined;
  bodies: readonly BindBody[];
  frame: number; len: number; fps: number;
  ctx: BindCtx;
  props?: Record<string, V2>;
};
/** binds, then the fight's grapples (a grapple wins over a bind for the same body at the same frame) */
export function linksAt(inp: LinksIn): LinkNow {
  const shot = inp?.shot;
  if (!shot || (!Array.isArray(shot.binds) && !shot.combat)) return emptyLinks();
  const a = bindsAt({ binds: shot.binds as Bind[] | undefined, bodies: inp.bodies, frame: inp.frame, len: inp.len, fps: inp.fps, ctx: inp.ctx, props: inp.props });
  if (!shot.combat) return a;
  const g = grapplesAt(shot.combat, inp.bodies, inp.frame, inp.len, inp.fps, inp.ctx);
  return { bodies: { ...a.bodies, ...g.bodies }, props: a.props, notes: [...a.notes, ...g.notes.filter((n) => !a.notes.includes(n))] };
}

/** the who-may-do-what of a play's shot: its children, the tone's cap on people, its register, the cast's builds */
export function ctxOfPlay(pl: Pick<Play, "chars" | "staging" | "tone" | "seed">): BindCtx {
  return { minors: minorsOf(pl.chars, pl.staging?.cast), peopleIntensity: (pl.tone?.cap?.people ?? 0) as BindCtx["peopleIntensity"], register: pl.tone?.register, builds: buildsOf(pl.chars), seed: pl.seed };
}
/** where props and pieces can be held: each piece's mark, each loose thing where it lies */
export function propsOfPlay(pl: Pick<Play, "layout" | "act"> & { things?: Play["things"] }): Record<string, V2> {
  const out: Record<string, V2> = {};
  for (const [id, m] of Object.entries(pl.layout?.marks ?? {})) if (m && Number.isFinite(m.x) && Number.isFinite(m.y)) out[id] = { x: m.x, y: m.y };
  // Phase 4: a library prop offers its sockets: hands on the kettle go to its handle (propwire.ts); none for older things
  if (pl.things?.size) Object.assign(out, propSocketsOf(pl.layout, pl.things));
  for (const l of pl.act?.loose ?? []) out[l.id] = { x: l.x, y: l.y - l.lift };
  return out;
}
/**
 * THE ONE CALL a stage makes each frame: the links of the play's shot at shot frame `frame`. A shot with no binds and
 * no combat gives an empty answer at once, and applyBinds hands the actors back untouched.
 *   const links = linksForPlay(pl, frame, durationInFrames, fps); const actors = applyBinds(pl.actors, links);
 */
export function linksForPlay(pl: Play, frame: number, durationInFrames: number, fps: number): LinkNow {
  try {
    const shot = pl?.shot as Shot | undefined;
    if (!shot || (!shot.binds?.length && !shot.combat)) return emptyLinks();
    // riding an animal is not a person's shoulder ride: mount.ts puts the rider on its back
    const own = shot.binds?.some((b) => isMountBind(b, pl.actors)) ? { ...shot, binds: shot.binds!.filter((b) => !isMountBind(b, pl.actors)) } : shot;
    return linksAt({ shot: own, bodies: pl.actors, frame, len: durationInFrames, fps, ctx: ctxOfPlay(pl), props: propsOfPlay(pl) });
  } catch { return emptyLinks(); }
}
/** the play's actors with this frame's links applied (the same actors when the shot has none) */
export function linkedActors(pl: Play, frame: number, durationInFrames: number, fps: number) {
  return applyBinds(pl.actors, linksForPlay(pl, frame, durationInFrames, fps));
}

// ───────────── the contact bus ─────────────
export type LinkContact = { at: number; kind: ContactKind; x: number; y: number; strength: number; by?: string; on?: string; text?: string };
/**
 * The moments binds and grapples land, in shot frames, at the place the picture shows them: the fight's plan gives
 * the frame, and the very same solver (linksAt with the bodies at that frame) gives the place. A bind's push lands
 * where the hands meet the chest; a tug's loser stumbles.
 */
export function linkContacts(shot: LinksIn["shot"], bodiesAt: (frame: number) => readonly BindBody[], len: number, fps: number, ctx: BindCtx, props?: Record<string, V2>): LinkContact[] {
  const out: LinkContact[] = [];
  try {
    if (!shot) return out;
    const L = Math.max(1, fin(len, 90)), F = fin(fps, 30) || 30;
    const at = (frame: number, who: string, point: "chest" | "hip" | "feet") => {
      const bodies = bodiesAt(frame) ?? [];
      const now = linksAt({ shot, bodies, frame, len: L, fps: F, ctx, props });
      const b = applyBinds(bodies, now).find((x) => x.who === who);
      if (!b) return null;
      if (point === "feet") return { x: b.x, y: b.y - 6 };
      const j = solve(b.pose);
      return toWorld(b, point === "hip" ? { x: j.hip.x, y: Math.min(j.hip.y, -20) } : { x: (j.chest.x + j.hip.x) / 2 + 30, y: (j.chest.y + j.hip.y) / 2 - 30 });
    };
    for (const p of planCombat(shot.combat, L, ctx)) {
      for (const ev of p.events) {
        const f = Math.round(p.s + ev.u * (p.e - p.s));
        const pt = at(f, ev.who, ev.point);
        if (pt && Number.isFinite(pt.x) && Number.isFinite(pt.y)) out.push({ at: f, kind: ev.kind, x: pt.x, y: pt.y, strength: clamp(ev.strength), by: p.by, on: p.on, ...(ev.text ? { text: ev.text } : {}) });
      }
    }
    for (const bd of Array.isArray(shot.binds) ? shot.binds : []) {
      if (!bd || typeof bd !== "object" || !Array.isArray(bd.who)) continue;
      const { f0, f1 } = spanOf(bd.t, bd.d, L);
      const on = typeof bd.on === "string" ? bd.on.split(".")[0] : "";
      if (bd.kind === "push" && bd.who[0]) {
        const bodies = bodiesAt(0) ?? [];
        if (!bodies.some((b) => b.who === on)) continue;
        const f = Math.round(f0 + Math.min(0.3 * F, (f1 - f0) * 0.35));
        const pt = at(f, on, "chest");
        if (pt) out.push({ at: f, kind: "hit", x: pt.x, y: pt.y, strength: 0.35, by: bd.who[0], on });
      }
      if (bd.kind === "tug" && bd.win && bd.who.length >= 2) {
        const loser = bd.who.find((w) => w !== bd.win);
        const f = Math.round(f0 + (f1 - f0) * 0.75 + 8);
        const pt = loser ? at(f, loser, "feet") : null;
        if (pt && loser) out.push({ at: f, kind: ctx.register === "comic" ? "fall" : "step", x: pt.x, y: pt.y, strength: ctx.register === "comic" ? 0.45 : 0.3, by: bd.win, on: loser });
      }
    }
  } catch { /* contacts are a bonus: a failure here leaves the bus as it was */ }
  return out.sort((a, b) => a.at - b.at);
}
