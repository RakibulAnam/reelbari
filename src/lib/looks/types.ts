import type { Contract, SceneField } from "../director/contract";
import type { StyleGuide } from "../director/styles";
import type { Palette } from "./paints";

/**
 * One art style as the writers and directors are told about it. Every style has ONE file of its own here; how it is
 * drawn and introduced is in src/remotion/looks/<id>.ts. The two are apart so prompts never reach the browser and a
 * changed word never rebuilds the video bundle.
 */
export type StyleWriting = {
  /** every line is acted by people (false: a page without people is an explainer page) */
  acted: boolean;
  /** the Art Director's choices; the first is the house look */
  palettes: Palette[];
  /** how many pieces a set may hold: keep sets sparse */
  maxPieces: number;
  /** the hook, beats, tone and staging that suit the style */
  guide: StyleGuide;
  /** the scene fields it reads, who its people are, how long a line may be */
  contract: Contract;
  /** what the writer is told the style looks like (it follows "Art style: <name>.") */
  writer: string;
  /** for the Casting Director: what tells people apart in it */
  people: string;
  /** for the Art Director, in a few words */
  art: string;
  /** for the prop builder */
  build: string;
  /** for the creature designer */
  creature: string;
};

// The stage engine stages every scene itself (the design team and the director decide actions, props and
// shots after the script is approved), so the writer only writes what a script is: the line, who says it,
// who is in the scene and where. Fewer fields is a cheaper script and one a small model follows better.
// `subtext` is the stage direction: what the viewer SEES happen in the scene (the studio turns it into action)
export const ACTING: SceneField[] = ["headline", "subtext", "voiceover", "emphasis", "speaker", "cast", "place"];

/** said to the writer in every style */
export const STAGED = "You write the script; the studio stages it afterwards from your `subtext` (what is seen), `cast` (who is on screen, each with a `mood` and `pose`) and `place` (kind, time of day; move place only when the story moves). The designed characters are told apart by silhouette and colour.";
