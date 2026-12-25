import { ACTING, STAGED, type StyleWriting } from "./types";
import { CANDY, EARTH, PASTEL, p } from "./paints";

/**
 * What the writers and directors are told about Retro 3D.
 * How it is drawn and introduced: src/remotion/looks/retro3d.ts.
 */
export const retro3d: StyleWriting = {
  acted: true,
  palettes: [
    p("foggy-town", "grey-green fog, quiet dread, empty streets", "soft", EARTH, "#8f9a6a"),
    p("save-room", "dim warm rooms, safety, sadness", "soft", PASTEL, "#d4a12a"),
    p("arcade", "bright silly game colours: internet humour", "vivid", CANDY, "#19b5d8"),
  ],
  maxPieces: 3,
  guide: {
    hook: "One ordinary thing that is wrong, said flatly (\"The game switched itself on at three in the morning\"), or a rule that sounds like a game's rule.",
    structure: ["Hook: the wrong thing", "Somebody tries the normal answer", "It gets stranger", "The rule behind it", "A last look or line that changes what we saw"],
    tone: "Deadpan: strange things are said as if they were instructions.",
    ending: "A quiet turn: the one who watched is being watched, or the joke is played completely straight.",
    scenes: [4, 6],
    staging: [
      "Use what old games did: a figure standing still too long, a door that opens slowly, a message box, a camera watching from a corner.",
      "A doorway, a corner or a long shadow hides things: let them come out of it.",
      "Movements are few and clear: one action a scene, then a hold.",
      "One place full of small things somebody lives with; one object that matters; lit windows and one warm lamp at night.",
    ],
  },
  contract: { people: "designed", characters: [1, 6], fields: ACTING, spokenByCast: false, defaultPlace: { kind: "home", time: "night" }, maxWords: 22 },
  writer: `Retro 3D: an early 3D adventure game: slender people of few planes, small hand-painted textures, long shadows, cameras fixed in corners, and boxes of words with a name on them. Dry, odd and quiet; it can be scary or very funny. ${STAGED} Headlines 2-5 words.`,
  people: "low-poly game characters told apart by body block, hair block and one flat clothes colour; faces are painted on",
  art: "an early 3D video game: low-poly shapes, small hand-painted textures, long shadows",
  build: "It is a low-poly game object with true depth: 4 to 8 simple blocks, a painted texture for detail.",
  creature: "A low-poly game creature: a few sharp blocks, a small texture with hard dots, one unsettling or silly feature.",
};
