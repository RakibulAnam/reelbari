import { ACTING, STAGED, type StyleWriting } from "./types";
import { CLASSIC, EARTH, PASTEL, p } from "./paints";

/** What the script's writer is told about Toon. How it is introduced: src/remotion/looks/toon.ts; its director: src/lib/toon. */
export const toon: StyleWriting = {
  acted: true,
  palettes: [p("bright-day", "clear strong colours: the house look", "paper", CLASSIC, "#f2913a"), p("village", "earth, green and warm light", "paper", EARTH, "#d9722b"), p("soft", "gentle colours for tender stories", "paper", PASTEL, "#e58fb0")],
  maxPieces: 4,
  guide: {
    hook: "Show at once what is odd about this person: the first line makes somebody stop scrolling.",
    structure: ["Who it is and what is wrong with them", "They want something", "It goes wrong, and worse", "The surprise", "A last line that is funny or warm"],
    tone: "A good storyteller at a tea stall: short sentences, one thing happens in each.",
    ending: "A punch line somebody would tell a friend, or a small warm surprise.",
    staging: ["In every sentence somebody DOES something that can be seen.", "Few people, each easy to tell apart.", "Real quotes, short and quick."],
    scenes: [5, 10],
  },
  contract: { people: "designed", characters: [1, 4], fields: ACTING, spokenByCast: true, defaultPlace: { kind: "village", time: "day" }, maxWords: 22 },
  writer: `Toon: a bright 2D cartoon with big eyes and funny faces, one picture for every sentence. Sentences are short, each with one action that can be seen. ${STAGED} Headlines 2-5 words.`,
  people: "original cartoon people told apart by height, build, hair and one strong colour each",
  art: "a bright 2D cartoon with dark outlines and clear colours",
  build: "It is a simple cartoon object with a dark outline and clear colours.",
  creature: "A simple cartoon animal with big eyes and a dark outline; an original design.",
};
