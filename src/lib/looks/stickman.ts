import { ACTING, STAGED, type StyleWriting } from "./types";
import { CLASSIC, MARKER, PASTEL, p } from "./paints";

/** What the writers and directors are told about this style. How it is drawn: src/remotion/looks/stickman.ts. */
export const stickman: StyleWriting = {
  acted: true,
  palettes: [
    p("marker", "bold marker colours on a grey diagram: skits and life lessons", "paper", MARKER, "#e8488a"),
    p("primary", "plain primary colours: explainers, sport, the office", "paper", CLASSIC, "#2f7fbf"),
    p("pastel-bold", "softer colours: family, feelings, bedtime", "paper", PASTEL, "#f7c948"),
  ],
  maxPieces: 3,
  guide: {
    hook: "A one-line situation or question that makes the viewer need the next line (\"Rafi spent his coin on chips again.\").",
    structure: ["Hook: the situation", "The choice or problem", "What happens over time", "The turn", "Payoff or lesson"],
    tone: "A friendly storyteller: simple words, light humour, a warm point.",
    ending: "A payoff that flips the opening, or a one-line lesson shown through what the characters do.",
    staging: [
      "Every scene has someone on screen doing something: enter, walk-to, jump, fall, react, point, cheer, sit.",
      "Show what the line names as props (a coin, a bottle, a phone, a bicycle) and move place when the story moves.",
      "Use a number card for amounts and time jumps, an icon at the turn, a heart or check at the payoff.",
    ],
    scenes: [4, 7],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "park", time: "day" }, maxWords: 18 },
  writer: `Stickman: hand-drawn stick figures with round heads acting on line-drawn sets. ${STAGED} Headlines 2-5 words.`,
  people: "stick figures told apart by hair, headwear and one colour: 2 to 4 strong marks",
  art: "stick figures on a grey diagram; colour is only an accent",
  build: "It is drawn front-on as a simple diagram: few, bold parts (5 to 8).",
  creature: "Stickman world: ink line art on a pale page with pale washes of your colours. Few, bold shapes; let patterns and dark details carry it.",
};
