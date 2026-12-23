// STUB: standing upright; `physics` writes the free poses (swim, float, fall, climb, hang, surf, crawl)
import type { FreePose } from "../recipe/build/types";
import type { P3 } from "../recipe/math";
import type { Medium, WorldSupport } from "./types";

/** arms and legs: [upper, lower] in degrees, as in stage/rig.ts; t in SECONDS */
export function freePose(_s: WorldSupport, _m: Medium, _w: { t: number; seed: number; talking: boolean; normal?: P3 }): FreePose {
  return { pitch: 0, roll: 0, yaw: 0, armN: [6, 12], armF: [-6, 2], legN: [3, 0], legF: [-4, 0], plant: true };
}
