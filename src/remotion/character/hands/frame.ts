import type { HP } from "./shapes";

/** The rig's units: angles from straight down, 90 forward (the way the actor faces), as in rig.tsx. */
export type HandFrame = { wrist: HP; u: HP; v: HP; scale: number };
const rad = (d: number) => (d * Math.PI) / 180;
const fin = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? n : d);

/**
 * The hand's frame at the end of a forearm. `at` is the forearm's end as the rig solves it (Solved.haN / haF),
 * `foreAngle` the forearm's angle (pose.armN[1] / armF[1]). The wrist sits a little back up the forearm.
 */
export function handFrame(at: HP, foreAngle: number, scale = 1, turn = 0): HandFrame {
  const a = fin(foreAngle, 0) + fin(turn, 0), s = fin(scale, 1);
  const u = { x: Math.sin(rad(a)), y: Math.cos(rad(a)) };
  // the thumb side: the forearm direction turned a quarter towards the way the actor faces (forward when it hangs)
  const v = { x: u.y, y: -u.x };
  return { wrist: { x: fin(at?.x, 0) - u.x * 8 * s, y: fin(at?.y, 0) - u.y * 8 * s }, u, v, scale: s };
}
/** a point of the hand's frame in the actor's space */
export function handToWorld(fr: HandFrame, p: HP): HP {
  return { x: fr.wrist.x + (fr.u.x * p.x + fr.v.x * p.y) * fr.scale, y: fr.wrist.y + (fr.u.y * p.x + fr.v.y * p.y) * fr.scale };
}
