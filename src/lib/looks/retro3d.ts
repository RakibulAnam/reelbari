import { toonWorld } from "./toonWorld";
import { STAGED, type StyleWriting } from "./types";
import { CANDY, EARTH, PASTEL, p } from "./paints";

/**
 * What the writers and directors are told about Retro 3D. Everything not written here is still toonWorld's.
 * How it is drawn and introduced: src/remotion/looks/retro3d.ts.
 */
export const retro3d: StyleWriting = {
  ...toonWorld,
  palettes: [
    p("foggy-town", "grey-green fog, quiet dread, empty streets", "soft", EARTH, "#8f9a6a"),
    p("save-room", "dim warm rooms, safety, sadness", "soft", PASTEL, "#d4a12a"),
    p("arcade", "bright silly game colours: internet humour", "vivid", CANDY, "#19b5d8"),
  ],
  maxPieces: 3,
  guide: {
    ...toonWorld.guide,
    staging: [
      "Use what old games did: a figure standing still too long, a door that opens slowly, a message box, a fixed camera watching from a corner.",
      "Short fog hides things: let them come out of it.",
      "Movements are few and stiff, and that is the joke or the fear.",
      "One place, nearly empty; one object that matters.",
    ],
  },
  contract: { ...toonWorld.contract },
  writer: `Retro 3D: an early home-console video game with low-poly people, blurry textures, fog and big pixels. Dry, odd and quiet; it can be scary or very funny. ${STAGED} Headlines 2-5 words.`,
  people: "low-poly game characters told apart by body block, hair block and one flat clothes colour; faces are painted on",
  art: "an early 3D video game: low-poly shapes, tiny textures, fog",
  build: "It is a low-poly game object with true depth: 4 to 8 simple blocks, a painted texture for detail.",
  creature: "A low-poly game creature: a few sharp blocks, a small blurry texture, one unsettling or silly feature.",
};
