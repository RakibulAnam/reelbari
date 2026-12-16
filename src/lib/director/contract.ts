import { CAST_IDS, type TemplateId } from "../../remotion/schema";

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

// The stage engine stages every scene itself (the design team and the director decide actions, props and
// shots after the script is approved), so the writer only writes what a script is: the line, who says it,
// who is in the scene and where. Fewer fields is a cheaper script and one a small model follows better.
// `subtext` is the stage direction: what the viewer SEES happen in the scene (the studio turns it into action)
const ACTING: SceneField[] = ["headline", "subtext", "voiceover", "emphasis", "speaker", "cast", "place"];

export const CONTRACT: Record<TemplateId, Contract> = {
  toonWorld: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "village", time: "day" }, maxWords: 22 },
  stickman: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "park", time: "day" }, maxWords: 18 },
  flatCartoon: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: true, defaultPlace: { kind: "village", time: "day" }, maxWords: 18, builtins: CAST_IDS },
  notebookDoodle: { people: "designed", characters: [0, 3], fields: ACTING, spokenByCast: false, defaultPlace: null, maxWords: 20 },
};
