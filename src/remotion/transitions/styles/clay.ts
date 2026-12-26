import type { JoinDef } from "./types";

/** clay's own joins; drawn by `join` of its ArtStyle (stage3d/clay/joins.tsx). All of them are hands' work on the table: none dissolves or folds */
export const joins: readonly JoinDef[] = [
  // a lump of clay is thumped down before the lens and pressed flat in the middle of it; it is peeled off another place
  { id: "clay_squash", frames: [8, 8], overlap: false, color: "#b9553a", needs: "newPlace", sound: "clay_thump" },
  // the edge of the set comes past, its layers seen from the side, with the dusk of the workshop behind it
  { id: "clay_turntable", frames: [6, 6], overlap: false, color: "#2c1c22", needs: "newPlace", sound: "clay_turn" },
  // something soft and near goes past the lens
  { id: "clay_pass", frames: [5, 5], overlap: false, color: "#4a2d22" },
];
