import { flatCartoon } from "./flatCartoon";
import { STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, MARKER, p } from "./paints";

/**
 * What the writers and directors are told about Nakshi Kantha. Everything not written here is still flatCartoon's.
 * How it is drawn and introduced: src/remotion/looks/nakshiKantha.ts.
 */
export const nakshiKantha: StyleWriting = {
  ...flatCartoon,
  palettes: [
    p("red-thread", "the classic: red and indigo thread on cream; love, festivals", "paper", CLASSIC, "#b3262e"),
    p("field-green", "village life, harvest, rivers, nature", "paper", EARTH, "#4f8f5b"),
    p("wedding", "bright celebration: weddings, fairs, songs", "paper", MARKER, "#e8488a"),
  ],
  maxPieces: 3,
  guide: {
    ...flatCartoon.guide,
    staging: [
      "Think in motifs: a lotus, a boat, a tree of life, a fish, an elephant can stand for the place and the feeling.",
      "Keep people and things apart on the cloth, seen from the front or the side, with open ground around them.",
      "Movement is simple and rhythmic: walking, rowing, dancing, giving; the turn can be sewn in as a new motif.",
      "A folk-tale voice suits it: a narrator who begins as grandmothers do.",
    ],
  },
  contract: { ...flatCartoon.contract, spokenByCast: false, builtins: undefined },
  writer: `Nakshi Kantha: the whole picture is embroidery on quilted cloth, with stitched people, animals and folk motifs. It is gentle, rhythmic and a little solemn. ${STAGED} Headlines 2-5 words.`,
  people: "embroidered folk figures told apart by clothes colour, headwear and simple shape: large flat areas of thread",
  art: "hand embroidery on quilted cloth, coloured thread on cream",
  build: "It is embroidered flat on cloth: a simple folk motif of few, large shapes seen from the front.",
  creature: "An embroidered folk motif: a simple flat shape seen from the side, large areas for stitches, one repeated pattern.",
};
