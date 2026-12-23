// STUB: every shot keeps the camera it has; `shots` writes the planner
import type { SceneTimeline } from "../../../remotion/schema";
import type { CamKey, Shot, Staging } from "../../../remotion/stage/types";
import type { DirectorProfile, Moment, Wish } from "../../looks/direction/types";
import type { Ledger } from "../ledger";
import type { Fingerprint } from "./cost";

/** The camera of the whole reel, one entry a shot. After it nothing writes `sh.cam`. fallbacks: shots that ended as plain `wide-front` */
export function shoot(_t: SceneTimeline, staging: Staging, _o: { profile: DirectorProfile; ledger: Ledger; wishes?: Wish[]; seed: number; hints?: readonly Moment[]; recent?: Fingerprint[] }): { shots: { cam: CamKey[]; join?: Shot["join"] }[]; notes: string[]; fallbacks: number } {
  return { shots: staging.shots.map((s) => ({ cam: s.cam, ...(s.join ? { join: s.join } : {}) })), notes: [], fallbacks: 0 };
}
