import * as THREE from "three";
import type { Layout } from "../stage/catalog";
import type { ActorNow, Play } from "../stage/play";
import { rideCtxOf, seatRiders } from "../stage/phase2";
import { POSES, type Pose } from "../stage/rig";
import { fitRide, type RideRig } from "../stage/ride";
import { travelAt, type Travel } from "../stage/travel";
import { SEAT, ROAD, x3 } from "./world";
import { isMountBind, STRADDLE } from "../stage/mount";
import { parseOn, spanOf } from "../stage/bind";
import type { Shot } from "../stage/types";

/**
 * Riding in Toon World. The people are flat cards drawn from the same rig as the 2D stage, so a rider is fitted the
 * same way (ride.ts fitRide): the card is put with its hip on the 3D rickshaw's saddle, and its feet and hands go to
 * the model's pedals and handlebar, measured on the model (world.ts PIECE3.rickshaw). A ride (shot.travel) on a
 * rickshaw seats its people on a rickshaw standing in the road (World3D.carrier), passengers on the bench, the puller
 * on the saddle, by the very same choice of seats as the 2D stage (phase2.ts seatRiders).
 */

/** card units: one rig pixel is this many world units (toon/card.ts K × UNIT) */
const PX = 0.012;
/** the rickshaw model, facing right, from its own origin (world.ts PIECE3.rickshaw): saddle top, grip, crank */
const R3 = { saddle: { x: 0.5, y: 2.49 }, bar: { x: 1.42, y: 3.0 }, crank: { x: 0.55, y: 1.15, r: 0.4 }, phase: 0.117, bench: { x: -1.05, x2: -1.5 } };
/** the card's spot under a seated hip (sit: hip 20 rig px) */
const HIP = 20 * PX;

/** the rig for the puller on the model's saddle: hip on the saddle, hands on the grips, feet on the pedals */
export const RICKSHAW3_RIG: RideRig = {
  kind: "pedal", hip: { x: 0, y: -20 },
  bar: { x: (R3.bar.x - R3.saddle.x) / PX, y: -(R3.bar.y - (R3.saddle.y - HIP)) / PX },
  crank: { x: (R3.crank.x - R3.saddle.x) / PX, y: -(R3.crank.y - (R3.saddle.y - HIP)) / PX, r: R3.crank.r / PX },
  lean: 16, phase: R3.phase,
};

export type Ride3 = { pos: THREE.Vector3; pose: Pose; face: 1 | -1 };
const sitPose = (p: Pose): Pose => ({ ...p, lean: p.lean * 0.6 + 2, legN: POSES.sit.legN, legF: POSES.sit.legF, hip: POSES.sit.hip });

/** is this shot a ride on a carrier the 3D world can build (today the rickshaw)? A view out of a window shows no carrier. */
export function carrierShot(pl: Play): boolean {
  const tr = (pl.shot as { travel?: { carrier?: string; view?: string } }).travel;
  return !!tr && tr.view !== "window" && tr.carrier === "rickshaw";
}

/** where the riders of this frame are in the world, and their poses (empty when nobody rides) */
export function riders3(pl: Play, layout: Layout, carrierOn: boolean, dur: number, fps: number): Map<string, Ride3> {
  const out = new Map<string, Ride3>();
  try {
    // a puller on a rickshaw piece's saddle
    for (const a of pl.actors) {
      if (!a.spot.endsWith(".driver") || a.moveT < 1 || a.walking) continue;
      const id = a.spot.split(".")[0], p = layout.placed.find((q) => q.id === id);
      if (!p || p.kind !== "rickshaw") continue;
      const m = p.flip ? -1 : 1, gx = x3(p.x + p.w / 2, layout);
      out.set(a.who, { pos: new THREE.Vector3(gx + R3.saddle.x * m, R3.saddle.y - HIP, 1.5 + ROAD + 0.12), pose: fitRide(a.pose, { ...RICKSHAW3_RIG, keepNear: a.ride?.keepNear }), face: m as 1 | -1 });
    }
    // a ride on the road
    const tr = (pl.shot as { travel?: Travel }).travel;
    if (carrierOn && tr && tr.carrier === "rickshaw") {
      const now = travelAt(tr, pl.shotT, Math.max(0.05, dur / (fps || 30)), pl.seed);
      const seated = seatRiders(pl.actors, tr, now, rideCtxOf(pl));
      const d = tr.dir;
      let k = 0;
      // the bench: in the order the 2D stage seats them (front of the bench first)
      const pass = seated.filter((s, i) => s !== pl.actors[i] && !s.ride && s.pose.hip < 60).sort((p, q) => q.y - p.y);
      for (const [i, s] of seated.entries()) {
        const a: ActorNow = pl.actors[i];
        if (s === a) continue;
        if (s.ride) out.set(a.who, { pos: new THREE.Vector3(R3.saddle.x * d, R3.saddle.y - HIP, 1.5 + ROAD + 0.12), pose: fitRide(s.pose, { ...RICKSHAW3_RIG, keepNear: s.ride.keepNear }), face: d });
      }
      for (const s of pass) {
        const i = seated.indexOf(s), a = pl.actors[i];
        out.set(a.who, { pos: new THREE.Vector3((k === 0 ? R3.bench.x : R3.bench.x2) * d, SEAT, 1.5 + ROAD + (k === 0 ? 0.1 : -0.25)), pose: sitPose(a.pose), face: d });
        k++;
      }
    }
  } catch { /* everybody where the blocking put them */ }
  return out;
}

/**
 * Who rides an animal this frame (a `ride` bind on a creature): the rider's straddle pose, and the animal they are
 * on. Stage3D puts the card on the creature's back once the creature has been placed (Creature3.back).
 */
export function mounts3(pl: Play, len: number): Map<string, { on: string; pose: Pose }> {
  const out = new Map<string, { on: string; pose: Pose }>();
  try {
    for (const b of (pl.shot as Shot).binds ?? []) {
      if (!isMountBind(b, pl.actors)) continue;
      const on = parseOn(b.on)!, { f0, f1 } = spanOf(b.t, b.d, Math.max(1, len));
      const fr = pl.shotT * len;
      if (fr < f0 || fr > f1) continue;
      const who = (Array.isArray(b.who) ? b.who : []).find((w) => typeof w === "string" && w !== on.id);
      const rider = who ? pl.actors.find((a) => a.who === who && !a.thingPx) : undefined;
      if (rider) out.set(rider.who, { on: on.id, pose: fitRide({ ...POSES.sit }, { ...STRADDLE, phase: 0 }) });
    }
  } catch { /* nobody mounted */ }
  return out;
}
/** the card's spot for a rider on a creature's back (world.root space), a little towards the camera */
export function mountSpot(back: THREE.Vector3): THREE.Vector3 { return new THREE.Vector3(back.x, back.y - HIP, back.z + 0.95); }
