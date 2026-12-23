import { ACTING, STAGED, type StyleWriting } from "./types";
import { CANDY, CLASSIC, EARTH, p } from "./paints";

/**
 * What the writers and directors are told about Clay.
 * How it is drawn and introduced: src/remotion/looks/clay.ts.
 */
export const clay: StyleWriting = {
  acted: true,
  palettes: [
    p("kitchen-table", "warm, funny, homely: family, food, animals", "soft", CLASSIC, "#e8743b"),
    p("earthy-village", "village life, old tales, quiet drama", "soft", EARTH, "#d4a12a"),
    p("play-dough", "loud and silly, kids, parties", "vivid", CANDY, "#ff5fa2"),
  ],
  maxPieces: 3,
  guide: {
    hook: "A small everyday thing already going wrong in the first line, or a rule nobody dares to break (\"Nobody touches grandma's pot after nine\").",
    structure: ["Hook: the little trouble", "Somebody makes it worse", "It gets out of hand", "The one who was behind it all", "A last look or line that turns it round"],
    tone: "Dry and warm: they take their silly trouble completely seriously.",
    ending: "A small, visible surprise: the culprit steps out, the thing falls after all, the animal has the last word.",
    scenes: [4, 6],
    staging: [
      "Give people things to handle: clay reads best when hands press, lift, pour, drop and pass.",
      "Animals, food and everyday objects can be characters: they are as easy to make as people.",
      "Let a physical joke play out (a wobble, a squash, a thing that falls slowly) before the next line.",
      "One clear place per scene with a few big props; open wide so the little set is seen.",
    ],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "home", time: "day" }, maxWords: 22 },
  writer: `Clay: hand-made modelling-clay people, animals and objects in small lit sets, filmed like stop-motion. ${STAGED} Headlines 2-5 words.`,
  people: "modelling-clay figures told apart by body shape, one big feature and chunky clothes",
  art: "hand-made clay models on a small lit set",
  build: "It is modelled in clay as real 3D: few, thick, rounded parts with a true depth; nothing thin.",
  creature: "Modelling clay: chunky rounded lumps pressed together, matte colours, one big clear feature.",
};
