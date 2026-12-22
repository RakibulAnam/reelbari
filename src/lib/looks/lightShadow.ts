import { flatCartoon } from "./flatCartoon";
import { STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, PASTEL, p } from "./paints";

/**
 * What the writers and directors are told about Light and Shadow. Everything not written here is still flatCartoon's.
 * How it is drawn and introduced: src/remotion/looks/lightShadow.ts.
 */
export const lightShadow: StyleWriting = {
  ...flatCartoon,
  palettes: [
    p("lamp-gold", "the oil lamp: folk tales, memory, warmth", "soft", EARTH, "#f0a13a"),
    p("moon-blue", "night, ghosts, longing, rivers", "soft", PASTEL, "#8fb7ff"),
    p("ember-red", "danger, war, passion, revenge", "soft", CLASSIC, "#e2452b"),
  ],
  maxPieces: 3,
  guide: {
    ...flatCartoon.guide,
    staging: [
      "Tell it with outlines: people and things must be recognised by shape alone, so give each a clear silhouette and a big gesture.",
      "Name where the light comes from (a lamp, the moon, a fire, a doorway) and let it change at the turn.",
      "Things appear and vanish in the dark: a shadow that grows, an eye that opens, a door that throws light.",
      "Few people at once, side by side, never one in front of another.",
    ],
  },
  contract: { ...flatCartoon.contract, spokenByCast: false, builtins: undefined },
  writer: `Light and Shadow: a shadow theatre of dark cut-out figures and layered scenery in front of one glowing light. Faces are small, so feelings are shown with the whole body. ${STAGED} Headlines 2-5 words.`,
  people: "dark cut-out silhouettes told apart by outline only: hair, headwear, clothes that change the shape, posture, height",
  art: "a shadow play: dark cut-outs in front of one glowing light, two or three tones",
  build: "It is a cut-out silhouette seen from the side: the outline alone must say what it is, with a few holes for light.",
  creature: "A paper-cut silhouette seen from the side: one strong outline, a few cut-out holes for eyes and pattern.",
};
