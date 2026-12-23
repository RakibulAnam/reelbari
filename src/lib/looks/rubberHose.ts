import { ACTING, STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, PASTEL, p } from "./paints";

/** What the writers and directors are told about Rubber Hose. How it is drawn and introduced: src/remotion/looks/rubberHose.ts. */
export const rubberHose: StyleWriting = {
  acted: true,
  palettes: [
    p("matinee", "oxblood, mustard and faded teal on cream: the house look", "paper", EARTH, "#e3ad3b"),
    p("spooky-reel", "darker and colder: haunted houses, midnight", "paper", PASTEL, "#80627f"),
    p("song-and-dance", "the brightest page: music, gags, animals", "paper", CLASSIC, "#c4432f"),
  ],
  maxPieces: 3,
  guide: {
    hook: "Something that should not move, moves: a chair dances, a goat stands in the queue.",
    structure: ["The odd thing, at once", "Somebody tries to stop it", "It gets worse, to the beat", "The biggest gag", "A small last look at the viewer"],
    tone: "Cheerful trouble. Few words, quick answers, straight faces.",
    ending: "One last physical gag, or the odd thing winning.",
    staging: [
      "Everything moves to a beat: walks bounce, chairs and kettles dance, limbs stretch and snap back.",
      "Build every scene around one physical gag with a set-up and a hit; talk little.",
      "Animals and objects make the best stars; give each a simple original shape.",
      "Tell people apart by shape and size first: round, tiny, long as a broom.",
    ],
    scenes: [4, 8],
  },
  contract: { people: "designed", characters: [1, 4], fields: ACTING, spokenByCast: true, defaultPlace: { kind: "park", time: "day" }, maxWords: 18 },
  writer: `Rubber Hose: a bouncing 1930s cartoon in warm faded colours, with hose arms, big pie-cut eyes and everything moving to the music. Lines are short; the gags are physical. ${STAGED} Headlines 2-5 words.`,
  people: "original 1930s-style cartoon figures with hose limbs, told apart by body shape and size, each with one strong colour and natural skin; never a caricature of any people",
  art: "a 1930s cartoon: bold ink figures before painted watercolour backdrops, in oxblood, mustard, faded teal and cream",
  build: "It is a simple, bouncy cartoon object in warm faded colours: a few rounded parts that could dance.",
  creature: "A 1930s cartoon animal: a round body, hose limbs, big pie-cut eyes, two or three warm faded colours; an original design.",
};
