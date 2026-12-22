import { flatCartoon } from "./flatCartoon";
import { STAGED, type StyleWriting } from "./types";
import { CANDY, CLASSIC, PASTEL, p } from "./paints";

/**
 * What the writers and directors are told about Halftone Comic. Everything not written here is still flatCartoon's.
 * How it is drawn and introduced: src/remotion/looks/halftoneComic.ts.
 */
export const halftoneComic: StyleWriting = {
  ...flatCartoon,
  palettes: [
    p("primary-print", "red, blue and yellow ink: action, heroes, facts", "vivid", CLASSIC, "#e4002b"),
    p("night-crime", "dark streets, thieves, tension", "vivid", PASTEL, "#0a6fd6"),
    p("neon-future", "sci-fi, games, the absurd", "vivid", CANDY, "#ff2fa0"),
  ],
  maxPieces: 3,
  guide: {
    ...flatCartoon.guide,
    staging: [
      "Every scene is a panel worth stopping on: one strong pose, one clear action, a diagonal.",
      "Actions land with a written sound word and a hold; put the impact at the end of the scene.",
      "Mix sizes hard: a wide of the place, then a face, then the hand or the object that matters.",
      "A fact video still acts it out: show the thing being told, at a dramatic size.",
    ],
  },
  contract: { ...flatCartoon.contract, spokenByCast: true, builtins: undefined },
  writer: `Halftone Comic: a printed comic come alive, with heavy ink, hard shadows, halftone dots, speed lines and sound words. Punchy lines, big moments. ${STAGED} Headlines 2-5 words.`,
  people: "inked comic-book people told apart by silhouette, hair shape, jacket and one loud colour",
  art: "printed comic: heavy black ink, hard shadows, two or three loud colours in halftone dots",
  build: "It is inked front-on like a comic prop: a bold outline, one hard shadow side, 6 to 10 parts.",
  creature: "Comic-book ink: a dramatic silhouette, heavy blacks, one or two loud flat colours, sharp details.",
};
