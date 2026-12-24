/**
 * Everything only a planned camera needs, in one download that comes with a reel's style (styles/lazy.ts) and never with the
 * first page. The stage reaches it through styles/figure/late.ts (lensKit); scripts may import it directly.
 */
export * from "./camera3";
export * from "./room";
export * from "./lensframe";
export * from "./carry";
export { boarded, cornersOf, type Machined } from "../world/kits/stage";
export { machineItems } from "../world/kits/view";
export { roadThrough } from "../world/kits/road";
export * from "./holds";
export * from "./lens2d";
export { MEDIUMS, worldAt, worldIn } from "../world";
export { matter, surround } from "./styles/matter";
export { backOf } from "./lensback";
export { heldIn, waysOf } from "./manner/ways";
