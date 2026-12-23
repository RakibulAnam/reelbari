import { creatureGaitNow, creaturePlanOfThing, creatureScaleFor, creatureSocket } from "../creature";
import { parseOn, spanOf } from "./bind";
import type { ActorNow, Play } from "./play";
import { POSES } from "./rig";
import { dimsFor, fitRide, type RideRig } from "./ride";
import type { Bind, Shot } from "./types";

/**
 * RIDING AN ANIMAL (a `ride` bind ON a creature or a designed thing): the rider sits astride its back, the hip on the
 * creature's own `ride` socket for this frame (it rises and falls with the walk), the near leg down the flank, the
 * hands forward on the reins or the neck. It is not a person's shoulder ride: the binds leave these out (grapple.ts
 * linksForPlay), and the rider is drawn just in front of the animal so the near leg is over its side.
 * Pure numbers, never throws; a bind it cannot place leaves the rider where the blocking put them.
 */
export const isMountBind = (b: Bind | undefined | null, actors: readonly ActorNow[]) => {
  if (!b || b.kind !== "ride") return false;
  const on = parseOn(b.on);
  return !!on && actors.some((a) => a.who === on.id && !!a.thingPx);
};

/** the straddle, in the rider's own frame from the spot (hip 20 above it): leg down the flank, hands on the reins */
export const STRADDLE: Omit<RideRig, "phase"> = { kind: "drive", hip: { x: 0, y: -20 }, rest: { x: 30, y: 128 }, bar: { x: 82, y: -84 }, lean: 10 };

/** the actors with every rider of an animal put on its back this frame (the same array when nobody rides one) */
export function mountRiders(pl: Pick<Play, "shot" | "actors" | "things">, frame: number, len: number, fps: number, template: string, g = frame): ActorNow[] {
  try {
    const binds = ((pl.shot as Shot).binds ?? []).filter((b) => isMountBind(b, pl.actors));
    if (!binds.length) return pl.actors;
    let out = pl.actors;
    for (const b of binds) {
      const on = parseOn(b.on)!;
      const beast = out.find((a) => a.who === on.id);
      const who = (Array.isArray(b.who) ? b.who : []).find((w) => typeof w === "string" && w !== on.id);
      const rider = who ? out.find((a) => a.who === who && !a.thingPx) : undefined;
      if (!beast || !rider || !beast.thingPx) continue;
      const { f0, f1 } = spanOf(b.t, b.d, Math.max(1, len));
      if (frame < f0 || frame > f1) continue;
      const th = pl.things?.get(beast.who);
      const plan = th?.creature ? creaturePlanOfThing(th, template) : null;
      let seat: { x: number; y: number } | null = beast.at ? { x: beast.x + beast.at.back.x, y: beast.y + beast.at.back.y } : null;
      if (plan && !seat) {
        const sock = creatureSocket(plan, on.socket === "ride2" ? "ride2" : "ride", { frame: g, fps, gait: creatureGaitNow(plan, { walking: beast.walking, lifted: !!beast.lift, asked: th?.creature?.gait }), x: beast.x, y: beast.y, scale: creatureScaleFor(plan, beast.thingPx), flip: beast.face < 0 });
        if (sock) seat = { x: sock.x, y: sock.y };
      }
      // a designed thing with no rig: on top of its middle
      if (!seat) seat = { x: beast.x, y: beast.y - beast.thingPx * 0.62 };
      const scale = rider.scale;
      const ride: RideRig = { ...STRADDLE, phase: 0 };
      const pose = fitRide({ ...POSES.sit }, ride, dimsFor(rider.fig));
      // its foot spot half a pixel in front of the animal's, so it is drawn after it; the hip is lifted to the back
      const y = Math.max(beast.y + 0.5, seat.y + 20 * scale);
      const lift = y - (seat.y + 20 * scale);
      const r2: RideRig = lift > 0 ? { ...ride, hip: { x: 0, y: -20 - lift / scale }, rest: { x: ride.rest!.x, y: ride.rest!.y - lift / scale }, bar: { x: ride.bar!.x, y: ride.bar!.y - lift / scale } } : ride;
      const placed: ActorNow = { ...rider, x: seat.x, y, face: beast.face, layer: beast.layer, clip: undefined, walking: false, ride: r2, pose: lift > 0 ? fitRide(pose, r2, dimsFor(rider.fig)) : pose };
      out = out.map((a) => (a === rider ? placed : a));
    }
    return out;
  } catch { return pl.actors; }
}
