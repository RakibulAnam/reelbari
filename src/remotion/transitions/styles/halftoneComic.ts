import type { JoinDef } from "./types";

/** halftoneComic's own joins; drawn by `join` of its ArtStyle (stage/styles/halftoneComic/joins.tsx). Both are over in a blink: this style cuts */
export const joins: readonly JoinDef[] = [
  // four blank panels slide shut over one place and open on the next
  { id: "comic_panels", frames: [7, 7], overlap: false, color: "#15101c", needs: "newPlace", sound: "comic_slide" },
  // one drawing that is only ink, then only yellow
  { id: "comic_impact", frames: [2, 3], overlap: false, color: "#15101c", sound: "comic_hit" },
];
