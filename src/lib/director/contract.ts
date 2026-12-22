import type { TemplateId } from "../../remotion/schema";
import { mapWriting } from "../looks";

/**
 * What each art style needs from a script: which scene fields it reads, who its people are and where a scene is
 * when the script does not say. How MANY scenes and words a script has is not a matter of style: it follows from
 * the reel's length (lengthBudget in plan.ts: 15 s → 3 scenes, 30 s → 6, 60 s → 8). The model is only shown the fields its
 * style reads (a smaller schema is followed far better by smaller models), and the repair pass fills or fixes
 * anything the style needs that the script left out.
 */
export type SceneField =
  | "headline" | "subtext" | "voiceover" | "emphasis" | "speaker" | "cast" | "place" | "shots" | "actions" | "props" | "cards"
  | "setting" | "doodle" | "chat" | "duel" | "kpi" | "data" | "rank" | "locations" | "year" | "compare";

export type Contract = {
  /** designed: characters are designed per script in `characters`; builtin: picked from the built-in cast; none: no people */
  people: "designed" | "builtin" | "none";
  /** how many designed characters the style shows well */
  characters: [number, number];
  /** the scene fields this style reads (everything else is left out of its schema) */
  fields: SceneField[];
  /** a spoken line's speaker must be on screen (narrated scenes, `narrated` true, are the narrator's in every style) */
  spokenByCast: boolean;
  /** where a scene happens when the script does not say */
  defaultPlace: { kind: string; time: string } | null;
  /** longest comfortable line, in words, before a scene is split in two */
  maxWords: number;
  /** built-in character ids that stay valid without a design (older projects) */
  builtins?: readonly string[];
};

/** Each style's is written in src/lib/looks/<id>.ts. */
export const CONTRACT: Record<TemplateId, Contract> = mapWriting((w) => w.contract);
