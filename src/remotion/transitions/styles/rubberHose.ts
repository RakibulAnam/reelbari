import type { JoinDef } from "./types";

/** rubberHose's own joins; drawn by `join` of its ArtStyle (stage/styles/rubberHose/joins.tsx). One is the camera's own iris, the other something of the place that rolls past on the beat */
export const joins: readonly JoinDef[] = [
  // the round hole closes on whoever mattered last, waits a breath with one face in it, and opens on the next
  { id: "hose_iris", frames: [14, 10], overlap: false, color: "#120c0a", round: true, sound: "hose_iris" },
  // a wheel as high as the house rolls by with the next place behind it
  { id: "hose_pass", frames: [7, 7], overlap: false, color: "#211712", needs: "newPlace", sound: "hose_pass" },
];
