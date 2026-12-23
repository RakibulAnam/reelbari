// STUB: plain air, nothing round the people; `physics` resolves the block
import { MEDIUMS } from "./medium";
import type { WorldBlock, WorldNow } from "./types";

export type * from "./types";
export * from "./medium";
export * from "./surface";
export * from "./support";
export * from "./force";
export * from "./scale";
export { worldIn } from "./read";

/** Everything resolved for one moment: sec = seconds into the shot, dur = its length. Hand it worldIn(shot), never shot.world. */
export function worldAt(_w: WorldBlock, c: { sec: number; dur: number }): WorldNow {
  return { medium: MEDIUMS.air, surfaces: [], supports: {}, forces: [], shadow: true, sec: c.sec };
}
