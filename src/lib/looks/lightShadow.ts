import { ACTING, STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, PASTEL, p } from "./paints";

/**
 * What the writers and directors are told about Light and Shadow.
 * How it is drawn and introduced: src/remotion/looks/lightShadow.ts.
 */
export const lightShadow: StyleWriting = {
  acted: true,
  palettes: [
    p("lamp-gold", "the oil lamp: folk tales, memory, warmth", "soft", EARTH, "#f0a13a"),
    p("moon-blue", "night, ghosts, longing, rivers", "soft", PASTEL, "#8fb7ff"),
    p("ember-red", "danger, war, passion, revenge", "soft", CLASSIC, "#e2452b"),
  ],
  maxPieces: 3,
  guide: {
    hook: "A thing that should not be: a knock at the wrong hour, a shadow that does not match, a rule about the dark.",
    structure: ["Hook: something is wrong in the light", "Somebody goes closer", "What they see, piece by piece", "The turn: the light changes and so does the truth", "One last image or line that stays"],
    tone: "A storyteller by a lamp: unhurried, close, a little eerie, with one sly smile.",
    ending: "The shadow shows what nobody said: a shape, a missing person, a hand that lets go.",
    scenes: [4, 6],
    staging: [
      "Tell it with outlines: people and things must be recognised by shape alone, so give each a clear silhouette and a big gesture.",
      "Name where the light comes from (a lamp, the moon, a fire, a doorway) and let it change at the turn.",
      "Things appear and vanish in the dark: a shadow that grows, an eye that opens, a door that throws light.",
      "Few people at once, side by side, never one in front of another.",
    ],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "village", time: "night" }, maxWords: 20 },
  writer: `Light and Shadow: a shadow theatre of dark cut-out figures and layered scenery in front of one glowing light. Faces are small, so feelings are shown with the whole body. ${STAGED} Headlines 2-5 words.`,
  people: "dark cut-out silhouettes told apart by outline only: hair, headwear, clothes that change the shape, posture, height",
  art: "a shadow play: dark cut-outs in front of one glowing light, two or three tones",
  build: "It is a cut-out silhouette seen from the side: the outline alone must say what it is, with a few holes for light.",
  creature: "A paper-cut silhouette seen from the side: one strong outline, a few cut-out holes for eyes and pattern.",
};
