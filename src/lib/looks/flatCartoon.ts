import { CAST_IDS } from "../../remotion/schema";
import { ACTING, STAGED, type StyleWriting } from "./types";
import { CANDY, CLASSIC, EARTH, p } from "./paints";

/** What the writers and directors are told about this style. How it is drawn: src/remotion/looks/flatCartoon.ts. */
export const flatCartoon: StyleWriting = {
  acted: true,
  palettes: [
    p("tv-classic", "a 90s TV cartoon: cheerful, clear, everyday skits", "soft", CLASSIC, "#ef7d22"),
    p("earthy-village", "village life, tradition, moral tales, drama", "soft", EARTH, "#d4a12a"),
    p("candy-pop", "loud modern comedy, kids, parties, the absurd", "vivid", CANDY, "#ff5fa2"),
  ],
  maxPieces: 4,
  guide: {
    hook: "A 'why' or 'what if' question the viewer has wondered about, asked by a character.",
    structure: ["Hook question", "One main character runs into the problem", "The surprising answer, explained through what the characters do", "Payoff line"],
    tone: "Friendly, quick and a little funny, like two friends explaining something at a tea stall.",
    ending: "A surprising payoff line or a practical tip the viewer can use today.",
    staging: [
      "A character's line is shown in their speech bubble, so write it as that character talking, in first person (\"আমার ফোনে কল এলো\", not \"রো-এর ফোনে কল এলো\"). A narrator's line (`narrated` true) has no bubble.",
      "Pick the `place` that matches what the line is about (shop for a tea-stall chat, office for work, home at night for secrets, market, street, village for everyday life) and move when the story moves.",
      "Keep the same one to three characters through the whole reel; show the objects the line names as props.",
      "Change the speaker's `mood` and `pose` on every line: worried or shock at the problem, think while working it out, happy or excited at the answer.",
      "When two characters talk, alternate the `speaker`.",
    ],
    scenes: [4, 6],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: true, defaultPlace: { kind: "village", time: "day" }, maxWords: 18, builtins: CAST_IDS },
  writer: `Flat Cartoon: warm, friendly puppets with big round heads and brown outlines on painted backdrops, like a 90s South-Asian TV cartoon. A character's spoken line appears in their speech bubble (the speaker must be in \`cast\`); a narrator's line has no bubble. ${STAGED} Headlines 2-4 words.`,
  people: "a flat TV cartoon with dark outlines: bold, simple marks read best",
  art: "a flat 90s TV cartoon with dark outlines",
  build: "It is drawn front-on as a flat cartoon: a clear silhouette matters most.",
  creature: "Flat TV cartoon: solid colours, a dark outline, a soft shade. Bright, saturated, real colours.",
};
