// STUB: the whole stage, uncropped; `camera` writes the solver
import type { Projection } from "../../lib/looks/direction/types";
import type { P3 } from "../recipe/math";
import type { Cam, CamView, Seen } from "./cam";
import { toStage } from "./room";

/** a body as the solver sees it, room units:
 *  { who: "mina", at: [0, 0, -30], h: 5.2, half: 0.8, head: [0, 4.8, -30], headR: 0.35, heading: 20, reach: [[1.2, 3.4, -29.5]] } */
export type Box3 = { who: string; at: P3; h: number; half: number; head: P3; headR: number; heading: number; reach?: P3[] };
/** The camera of a planned set-up, worked out once per cut. projection comes from ArtStyle.projection. t: share of the shot */
export function solveCam(_v: CamView, _bodies: readonly Box3[], _o: { bubble: boolean; projection: Projection; walls?: readonly P3[][]; t: number }): Cam { return { kind: "crop", s: 1, tx: 0, ty: 0 }; }
export function project(c: Cam, p: P3): Seen {
  const q = toStage(p), s = c.kind === "crop" ? c.s : 1, tx = c.kind === "crop" ? c.tx : 0, ty = c.kind === "crop" ? c.ty : 0;
  return { x: q.x * s + tx, y: q.y * s + ty, k: (3000 / q.d) * s, z: -p[2] };
}
/** how a body with this heading is seen: yaw 0..180, over 90 we see the back */
export function relYaw(heading: number, c: Cam): { yaw: number; mirror: boolean } {
  const r = ((((heading - (c.kind === "lens" ? c.yaw : 0)) % 360) + 540) % 360) - 180;
  return { yaw: Math.abs(r), mirror: r < 0 };
}
