import type { JoinDef } from "./types";

/** lightShadow's own joins; drawn by `join` of its ArtStyle (stage/styles/lightShadow/joins.tsx). Both are the lamp's: it goes down on one place and up on another, or a match is struck in the dark */
export const joins: readonly JoinDef[] = [
  // the light draws together round whoever mattered last, and opens on the next one; it never goes quite out, so that no word is lost
  { id: "light_lampdown", frames: [8, 6], overlap: false, color: "#0a0608", sound: "light_lamp" },
  // black for a blink; a match; its circle finds the next picture, before a word of the next line is lost
  { id: "light_match", frames: [4, 10], overlap: false, color: "#0a0608", needs: "newPlace", sound: "light_match" },
];
