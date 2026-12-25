import type { JoinDef } from "./types";

/** nakshiKantha's own joins; drawn by `join` of its ArtStyle (stage/styles/nakshiKantha/joins.tsx): the cloth itself goes on, there is no screen to wipe */
export const joins: readonly JoinDef[] = [
  // the next length of the quilt is rolled on, its border first
  { id: "kantha_unroll", frames: [9, 9], overlap: false, color: "#f1e5cb", needs: "newPlace", sound: "kantha_flap" },
  // rows of thread run over the picture, and are drawn out again from the next
  { id: "kantha_sewover", frames: [7, 7], overlap: false, color: "#f1e5cb", sound: "kantha_stitch" },
  // a corner is taken and folded over: the pale back, with its loose ends
  { id: "kantha_turncloth", frames: [8, 8], overlap: false, color: "#e4d6b8", needs: "newPlace", sound: "kantha_flap" },
  // one thread is pulled and the cloth gathers up on it
  { id: "kantha_pullthread", frames: [8, 8], overlap: false, color: "#f1e5cb", sound: "kantha_pull" },
];
