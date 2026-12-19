import { BASE as BASE_DIMS, dimsOf, solveFig, type Dims } from "../character/body/proportions";
import type { Figure } from "../character/body/types";
import { ELBOW, KNEE, ik2, type V2 } from "./bind";
import { POSES, type Pose } from "./rig";

/**
 * RIDING (the seat a vehicle gives its driver): a body on a saddle or a driver's seat sits ON it, its hands on the
 * handlebar or the wheel and its feet on the pedals or the footboard. Every vehicle the stages draw says where those
 * are (a RideGeo, in the vehicle's own stage px), and a body that takes the seat is fitted to them with the binds'
 * two-bone IK on its own lengths (a composed child's short legs reach as far as they can, never further).
 *
 * The fit is the last thing done to a rider's pose, after the alive layers, talking hands and a role's idle, so a
 * puller's hands never leave the handlebar to wipe his brow and his hip never leaves the saddle to pedal standing.
 * A rider who is doing something with a hand (a wave, a point) keeps that near arm; the far hand keeps the bar.
 *
 * Pure numbers, never throws: scripts/check-poses.ts holds every vehicle and seat to hip-on-seat, hands-on-bar and
 * feet-on-pedals within a few pixels.
 */

/** a vehicle seat's ride, in the vehicle's own stage px (facing right, y down, from its base anchor) */
export type RideGeo = {
  kind: "pedal" | "drive" | "row";
  /** where the hip rests (the saddle or seat top, under the hip joint) */
  hip: V2;
  /** where the hands hold (a handlebar's grip, a steering wheel's rim, an oar's handle) */
  bar?: V2;
  /** the far hand, when it holds elsewhere (an oar held with both hands apart) */
  bar2?: V2;
  /** a crank the feet push round: its centre and arm length */
  crank?: { x: number; y: number; r: number };
  /** where the feet rest (a footboard, the pedals of a car), when there is no crank */
  rest?: V2;
  /** the torso's lean while riding (degrees forward) */
  lean: number;
  /** the hip stands on the deck (a boatman stands at the oar): legs straight down, not seated */
  stand?: boolean;
};

/** a seat's ride as one rider's body sees it: rig px from the actor's spot, facing right, at the actor's scale */
export type RideRig = {
  kind: RideGeo["kind"];
  hip: V2; bar?: V2; bar2?: V2; crank?: { x: number; y: number; r: number }; rest?: V2;
  lean: number; stand?: boolean;
  /** the crank's turn, 0..1 (follows the distance ridden) */
  phase: number;
  /** the near arm is busy with the act (a wave): only the far hand holds the bar */
  keepNear?: boolean;
};

/**
 * A seat's ride for a body standing at `spot` (stage px) at `scale`, facing `face`: the vehicle's points `geo`, given
 * from `origin` (stage px, the vehicle's anchor) and drawn mirrored when `dir` is -1.
 */
export function rigFor(geo: RideGeo, origin: V2, dir: 1 | -1, spot: V2, scale: number, face: 1 | -1, phase = 0, k = 1): RideRig {
  const s = scale > 0 ? scale : 1;
  // a point of the vehicle (k: the vehicle's own drawing scale) in the rider's own frame
  const loc = (p: V2): V2 => ({ x: ((origin.x + p.x * k * dir) - spot.x) / (face * s), y: ((origin.y + p.y * k) - spot.y) / s });
  const r: RideRig = { kind: geo.kind, hip: loc(geo.hip), lean: geo.lean, phase, ...(geo.stand ? { stand: true } : {}) };
  if (geo.bar) r.bar = loc(geo.bar);
  if (geo.bar2) r.bar2 = loc(geo.bar2);
  if (geo.rest) r.rest = loc(geo.rest);
  if (geo.crank) { const c = loc(geo.crank); r.crank = { x: c.x, y: c.y, r: (geo.crank.r * k) / s }; }
  return r;
}

const ADULT: Dims = dimsOf({ age: "adult", build: "average", height: "medium", jitter: 0 });
/** the lengths a body is drawn with: a composed figure's own, or the rig's */
export const dimsFor = (fig?: Figure | null): Dims => { if (!fig) return ADULT; try { return dimsOf(fig); } catch { return ADULT; } };

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** the crank's turn for a distance rolled (stage px): about one turn of the pedals per wheel turn of a rickshaw */
export const crankPhase = (dist: number) => (((fin(dist, 0) / 520) % 1) + 1) % 1;
/** where each pedal is at this turn of the crank (near foot, far foot), in the rider's frame */
export function pedalsAt(c: { x: number; y: number; r: number }, phase: number): [V2, V2] {
  const a = fin(phase, 0) * Math.PI * 2;
  return [{ x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r }, { x: c.x - Math.cos(a) * c.r, y: c.y - Math.sin(a) * c.r }];
}

/** an arm held as the act holds it, or doing something: far enough from resting at the side or in the lap */
export function busyArm(p: Pose): boolean {
  const rest = [POSES.stand.armN, POSES.sit.armN];
  return !rest.some((r) => Math.abs(p.armN[0] - r[0]) < 35 && Math.abs(p.armN[1] - r[1]) < 60);
}

/**
 * A pose fitted to a ride: the hip on the seat, the torso leaning into it, the feet on the pedals (or the footboard)
 * and the hands on the bar. `D` is the body's own lengths (dimsFor). Joints are solved exactly as the stages draw them
 * (solveFig), so what is checked is what is seen.
 */
export function fitRide(pose: Pose, r: RideRig | undefined, D: Dims = ADULT): Pose {
  if (!r || !pose) return pose;
  try {
    const legK = D.legK > 0 ? D.legK : 1;
    const lean = fin(r.lean, 0);
    // the hip joint exactly over the seat point: the actor's spot is placed under it
    const p: Pose = { ...pose, armN: [...pose.armN], armF: [...pose.armF], legN: [...pose.legN], legF: [...pose.legF], lean, head: Math.max(-20, Math.min(10, -lean * 0.55 + (pose.head - (pose.lean ?? 0)) * 0.3)), hip: -fin(r.hip.y, -20) / legK };
    // an old body standing at an oar stoops (proportions.ts stooped lowers its hip): it is lifted back onto the deck
    if (D.stoop > 0 && p.hip >= 180) p.hip += D.stoop * 0.4;
    let s = solveFig(p, D);
    // a short body leans further forward to reach the bar (up to 16 degrees more), as a short rider does
    if (r.bar) {
      const reach = D.upper + D.fore - 1;
      for (let k = 0; k < 8 && Math.hypot(s.shN.x - r.bar.x, s.shN.y - r.bar.y) > reach; k++) { p.lean += 2; p.head -= 1; s = solveFig(p, D); }
    }
    const L1 = D.thigh, L2 = D.shin;
    if (r.crank) {
      const [n, f] = pedalsAt(r.crank, r.phase);
      const kn = ik2(s.hpN, n, L1, L2, KNEE), kf = ik2(s.hpF, f, L1, L2, KNEE);
      p.legN = [kn.a1, kn.a2]; p.legF = [kf.a1, kf.a2];
    } else if (r.rest) {
      const kn = ik2(s.hpN, r.rest, L1, L2, KNEE), kf = ik2(s.hpF, { x: r.rest.x - 14, y: r.rest.y }, L1, L2, KNEE);
      p.legN = [kn.a1, kn.a2]; p.legF = [kf.a1, kf.a2];
    } else if (r.stand) {
      p.legN = [6, 0]; p.legF = [-8, 0];
    }
    if (r.bar) {
      const far = r.bar2 ?? { x: r.bar.x + 4, y: r.bar.y + 2 };
      const af = ik2(s.shF, far, D.upper, D.fore, ELBOW);
      p.armF = [af.a1, af.a2];
      if (!r.keepNear) { const an = ik2(s.shN, r.bar, D.upper, D.fore, ELBOW); p.armN = [an.a1, an.a2]; }
    }
    return p;
  } catch { return pose; }
}

/** how far each contact of a fitted pose is from where it should be (rig px), for the pose check */
export function rideMiss(pose: Pose, r: RideRig, D: Dims = ADULT): { hip: number; handN: number; handF: number; footN: number; footF: number } {
  const s = solveFig(pose, D);
  const d = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.y - b.y);
  const out = { hip: d(s.hip, r.hip), handN: 0, handF: 0, footN: 0, footF: 0 };
  if (r.bar) { out.handF = d(s.haF, r.bar2 ?? { x: r.bar.x + 4, y: r.bar.y + 2 }); if (!r.keepNear) out.handN = d(s.haN, r.bar); }
  // a pedal at the bottom of the stroke that a short leg cannot quite reach is pushed with the toes (the foot's length)
  const toe = (a: V2, b: V2, hp: V2) => { const x = d(a, b); return Math.hypot(b.x - hp.x, b.y - hp.y) > D.thigh + D.shin - 0.5 ? Math.max(0, x - D.foot) : x; };
  if (r.crank) { const [n, f] = pedalsAt(r.crank, r.phase); out.footN = toe(s.ftN, n, s.hpN); out.footF = toe(s.ftF, f, s.hpF); }
  else if (r.rest) { out.footN = d(s.ftN, r.rest); out.footF = d(s.ftF, { x: r.rest.x - 14, y: r.rest.y }); }
  return out;
}

export { BASE_DIMS };
