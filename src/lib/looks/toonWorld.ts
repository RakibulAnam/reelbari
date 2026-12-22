import { ACTING, STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, PASTEL, p } from "./paints";

/** What the writers and directors are told about this style. How it is drawn: src/remotion/looks/toonWorld.ts. */
export const toonWorld: StyleWriting = {
  acted: true,
  palettes: [
    p("sunny-home", "warm everyday family comedy, daylight, friendly", "soft", CLASSIC, "#f2c81e"),
    p("earthy-village", "village life, tradition, old tales, drama, nostalgia", "soft", EARTH, "#d4a12a"),
    p("cool-night", "night, mystery, ghosts, quiet or sad moments, the city", "soft", PASTEL, "#5b8def"),
  ],
  maxPieces: 4,
  guide: {
    hook: "A dramatic first line in the present tense that drops us into the moment, or a rule of the world (\"In this village, nobody ever …\").",
    structure: ["Hook: the situation or the rule", "A first moment that breaks it", "A bigger second moment", "The biggest third moment", "Twist that calls back to the first line"],
    tone: "A storyteller by the fire: present tense, simple words, rising tension.",
    ending: "A twist or a one-line moral that calls back to the opening line.",
    staging: [
      "Open on a wide establishing scene of the place.",
      "Change the `setting` only when the story moves; keep the cast the same.",
      "Each of the three moments is bigger than the last: show it with stronger moods (worried, then scared, then shock).",
      "The headline is the one word or short phrase that carries the beat.",
    ],
    scenes: [4, 6],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "village", time: "day" }, maxWords: 22 },
  writer: `3D Toon World: flat cartoon characters acting in a lit 3D place. ${STAGED} Give \`place\` a \`detail\` (a sign, what makes it specific) and a palette that fits the mood. Headlines 2-5 words.`,
  people: "flat cut-out people in a 3D world, told apart by hair shape, headwear and clothes",
  art: "flat cut-out people in a lit 3D world",
  build: "It is built as real 3D: give every part a true depth.",
  creature: "A flat 2D cut-out standing in a 3D world: bold silhouette, flat colours, a thick warm outline.",
};
