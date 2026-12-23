// STUB: the staging as it is, no gaps; `truth` reads the world from the words
import type { SceneTimeline } from "../../remotion/schema";
import type { Staging } from "../../remotion/stage/types";
import type { Arena, Force, Formation, MediumKind, PlaceSpec, WorldSupport, WorldSurface } from "../../remotion/world/types";
import type { Ledger } from "./ledger";

/** What the AI may say about the world of a scene: closed lists only, each may be missing, and the script's own words win.
 *  { scene: 3, shell: "open", ground: "water", horizon: "sea", medium: "water", support: [{ who: "rafi", by: "medium", move: "stroke" }], surface: "waves", size: 40 } */
export type WorldAnswer = {
  scene: number; shell?: PlaceSpec["shell"]; ground?: PlaceSpec["ground"]; horizon?: PlaceSpec["horizon"]["kind"]; medium?: MediumKind; surface?: WorldSurface["kind"];
  support?: { who: string; by: WorldSupport["by"]; on?: string; move?: WorldSupport["move"] }[]; force?: Force["kind"]; from?: string; /** metres the picture shows */ size?: number; goal?: Arena["goal"]; crowd?: Formation["shape"];
}[];
/** Writes shot.world, removes the old field it replaces, and says in plain words what the engine cannot show (gaps). */
export function applyWorld(staging: Staging, _ledger: Ledger, _t: SceneTimeline, _ai?: WorldAnswer): { staging: Staging; gaps: string[] } { return { staging, gaps: [] }; }
