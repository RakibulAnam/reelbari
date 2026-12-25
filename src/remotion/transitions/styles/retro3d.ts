import type { JoinDef } from "./types";

/** retro3d's own joins; drawn by `join` of its ArtStyle (stage3d/retro/over.tsx). Everything else is a hard cut */
export const joins: readonly JoinDef[] = [
  // two heavy door leaves fall shut before the lens; they open again on another place
  { id: "retro_door", frames: [7, 13], overlap: false, color: "#05040a", needs: "newPlace", sound: "retro_door" },
  // nothing is to be seen, and somebody walks on in the dark
  { id: "retro_steps", frames: [4, 8], overlap: false, color: "#000000", sound: "retro_steps" },
];
