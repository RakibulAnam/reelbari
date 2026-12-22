import { ACTING, STAGED, type StyleWriting } from "./types";
import { EARTH, MARKER, PASTEL, p } from "./paints";

/** What the writers and directors are told about this style. How it is drawn: src/remotion/looks/notebookDoodle.ts. */
export const notebookDoodle: StyleWriting = {
  acted: false,
  palettes: [
    p("highlighter", "classic notebook: pink, orange, yellow, green highlighters; explainers and school", "paper", MARKER, "#e6b800"),
    p("warm-notes", "a warm diary page: family stories, memories, money and life lessons", "paper", EARTH, "#d4a12a"),
    p("ballpoint-cool", "cool blue ballpoint: science, tech, night, facts", "paper", PASTEL, "#5b8def"),
  ],
  maxPieces: 3,
  guide: {
    hook: "A question or a moment the viewer recognises, written at the top of the first page (\"One month left. Who studies now?\").",
    structure: ["Hook page", "The situation or idea", "What happens / the steps", "The turn or the surprising part", "The lesson or takeaway page"],
    tone: "A friend's notebook: warm, clear, a little funny. A good teacher, not a lecturer.",
    ending: "A page that lands the point: a lesson doodle, a number, or a punchline.",
    staging: [
      "Story pages: people on the page (cast, mood, actions, the objects the line names, a card at the key moment).",
      "Explainer pages: no cast; one `doodle` that pictures the line literally (clock for time, money for cost, bulb for an idea) and a short `subtext` note.",
      "Headlines are handwritten notes: at most 6 words, key word in `emphasis` (it gets the highlighter).",
    ],
    scenes: [3, 7],
  },
  contract: { people: "designed", characters: [0, 3], fields: ACTING, spokenByCast: false, defaultPlace: null, maxWords: 20 },
  writer: `Notebook Doodle: everything is drawn in ballpoint and highlighter on a lined notebook page; each scene is a page with its headline handwritten at the top (max 6 words, the key word in \`emphasis\`). A story page has people in \`cast\`; an explainer page has no cast and pictures the idea. ${STAGED}`,
  people: "a ballpoint doodle with highlighter: few marks, strong shapes",
  art: "ballpoint and highlighter on a notebook page",
  build: "It is drawn front-on as a ballpoint outline: few, bold parts (6 to 9).",
  creature: "Ballpoint doodle on ruled paper: your shapes become pen outlines with a swipe of highlighter, so few, bold shapes read best.",
};
