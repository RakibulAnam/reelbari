import { flatCartoon } from "./flatCartoon";
import { STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, PASTEL, p } from "./paints";

/**
 * What the writers and directors are told about Rubber Hose. Everything not written here is still flatCartoon's.
 * How it is drawn and introduced: src/remotion/looks/rubberHose.ts.
 */
export const rubberHose: StyleWriting = {
  ...flatCartoon,
  palettes: [
    p("old-film", "warm black, grey and cream: the house look", "paper", PASTEL, "#5a5148"),
    p("spooky-reel", "colder and darker: haunted houses, midnight", "paper", EARTH, "#8c8172"),
    p("song-and-dance", "brightest page: music, gags, animals", "paper", CLASSIC, "#efe6d2"),
  ],
  maxPieces: 3,
  guide: {
    ...flatCartoon.guide,
    staging: [
      "Everything moves to a beat: walks bounce, chairs and kettles dance, limbs stretch and snap back.",
      "Build every scene around one physical gag with a set-up and a hit; talk little.",
      "Animals and objects make the best stars; give each a simple original shape.",
      "Colour is gone: tell people apart by shape, size and one black area.",
    ],
  },
  contract: { ...flatCartoon.contract, spokenByCast: true, builtins: undefined },
  writer: `Rubber Hose: a 1930s black-and-white cartoon on old film, with noodle arms, pie-cut eyes and everything bouncing to the music. Lines are short; the gags are physical. ${STAGED} Headlines 2-5 words.`,
  people: "original 1930s-style cartoon figures with hose limbs, told apart by body shape, size and one black area; no colour, never a caricature of any people",
  art: "a black-and-white 1930s cartoon on old film; greys only",
  build: "It is a simple, bouncy cartoon object in black, white and grey: rounded parts that could dance.",
  creature: "A 1930s cartoon animal in black, white and grey: a round body, hose limbs, pie-cut eyes; an original design.",
};
