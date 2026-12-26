/**
 * A way of its own that a style has into the next shot. Pure numbers: the plan, the sound and the checks read them
 * without any drawing code. The drawing is `ArtStyle.join` of the same style, which gets the id, the half and k.
 *
 * Example: { id: "clay_squash", frames: [6, 8], overlap: false, color: "#3b2430", needs: "newPlace", sound: "clay_squish" }
 */
export type JoinDef = {
  /** lower case letters, digits, - and _ (camel case is fine); no other style may use the same id, and "hard" is taken */
  id: string;
  /** at 30 fps: frames at the end of the shot that leaves, and at the start of the one that comes. They are taken from
   *  the two shots, never added, and each half is held to 40 % of its shot */
  frames: readonly [leaving: number, coming: number];
  /** the last frame of the shot that leaves is held and handed to `join` as `held` during the coming half */
  overlap: boolean;
  color?: string;
  /** it closes round a face and stays open there, or is a small picture of its own with somebody in it: only such a one may cover most of the picture. Every other leaves half of it to be seen, or there would be a blank page between two shots (npm run check:shown) */
  round?: true;
  /** only between two shots in one place, or only into another place; elsewhere the join is a hard cut */
  needs?: "samePlace" | "newPlace";
  /** an effect that starts with the join: a common one or the style's own (src/lib/sound/styles/<id>.ts) */
  sound?: string;
};
