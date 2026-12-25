import type { JoinDef } from "./types";

/** notebookDoodle's own joins; drawn by `join` of its ArtStyle (stage/styles/doodle/joins.tsx): the sheet itself is what goes, there is never a black between two pages */
export const joins: readonly JoinDef[] = [
  // the page is turned: its back comes over, the next one lies there
  { id: "doodle_turn", frames: [6, 6], overlap: false, color: "#fbf5e4", needs: "newPlace", sound: "doodle_page" },
  // an eraser goes to and fro over the drawing; the next is there where it was
  { id: "doodle_rubout", frames: [7, 7], overlap: false, color: "#fbf5e4", sound: "doodle_rub" },
  // two corners are laid in, and the sheet flies over the next page as a plane
  { id: "doodle_fold", frames: [8, 9], overlap: false, color: "#fbf5e4", needs: "newPlace", sound: "doodle_page" },
  // the page is torn off
  { id: "doodle_tear", frames: [5, 5], overlap: false, color: "#fbf5e4", sound: "doodle_rip" },
];
