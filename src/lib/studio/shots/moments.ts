// STUB: no moments; `shots` reads them from the staging and the ledger
import type { SceneTimeline } from "../../../remotion/schema";
import type { Staging } from "../../../remotion/stage/types";
import type { Moment } from "../../looks/direction/types";
import type { Ledger } from "../ledger";

/** What the story asks to be seen, the same for every style. hints: what fights, rides and shadow acts need seen (they no longer write the camera). */
export function momentsOf(_t: SceneTimeline, _staging: Staging, _ledger: Ledger, _hints?: readonly Moment[]): Moment[] { return []; }
