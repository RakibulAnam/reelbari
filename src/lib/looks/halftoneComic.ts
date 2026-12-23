import { ACTING, STAGED, type StyleWriting } from "./types";
import { CANDY, CLASSIC, PASTEL, p } from "./paints";

/** What the writers and directors are told about Halftone Comic. How it is drawn and introduced: src/remotion/looks/halftoneComic.ts. */
export const halftoneComic: StyleWriting = {
  acted: true,
  palettes: [
    p("primary-print", "red, blue and yellow ink: action, heroes, facts", "vivid", CLASSIC, "#e4002b"),
    p("night-crime", "dark streets, thieves, tension", "vivid", PASTEL, "#0a6fd6"),
    p("neon-future", "sci-fi, games, the absurd", "vivid", CANDY, "#ff2fa0"),
  ],
  maxPieces: 3,
  guide: {
    hook: "Open in the middle of the trouble: someone is caught, chased or about to be hit, and says one sharp line.",
    structure: ["Trouble already happening", "Who wants what, shown by what they do", "It gets worse, with one big hit", "The twist, and a last line that lands"],
    tone: "Fast, bold and a little over the top: short lines, big reactions.",
    ending: "One last panel: a twist, or a line people will quote.",
    staging: [
      "A character's line is shown in their speech bubble, so write it as that character talking, in first person. A narrator's line (`narrated` true) goes in a caption box instead.",
      "Every scene is a panel worth stopping on: one strong pose and one clear action.",
      "A hit, a throw or a fall gets a written sound word and shakes the panel: at most one in a scene, near its end.",
      "Show the whole place and the whole person first; go close only for a face that changes or an object that matters.",
      "Night, evening and rain suit it well: use them when the story allows.",
      "A fact video still acts it out: show the thing being told, at a dramatic size.",
    ],
    scenes: [4, 6],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: true, defaultPlace: { kind: "street", time: "day" }, maxWords: 18 },
  writer: `Halftone Comic: a printed comic come alive, with heavy ink, hard shadows, halftone dots, speed lines and sound words. A character's spoken line appears in their speech bubble (the speaker must be in \`cast\`); a narrator's line is in a caption box. Punchy lines, big moments. ${STAGED} Headlines 2-5 words.`,
  people: "inked comic-book people told apart by silhouette, hair shape, jacket and one loud colour",
  art: "printed comic: heavy black ink, hard shadows, two or three loud colours in halftone dots",
  build: "It is inked front-on like a comic prop: a bold outline, one hard shadow side, 6 to 10 parts.",
  creature: "Comic-book ink: a dramatic silhouette, heavy blacks, one or two loud flat colours, sharp details.",
};
