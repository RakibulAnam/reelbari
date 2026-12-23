import type { StyleLook } from "./types";

/** How Light and Shadow looks and is introduced. Drawn in src/remotion/stage/styles/lightShadow.tsx; its words for the writers and directors: src/lib/looks/lightShadow.ts. */
export const lightShadow: StyleLook = {
  id: "lightShadow",
  threeD: false,
  hand: "flat",
  ownPaint: true,
  sampleOf: "lightShadow",
  info: {
    name: "Light and Shadow",
    nameBn: "আলো-ছায়া",
    description: "A shadow-puppet theatre: jointed dark figures with gold cut-work and coloured cloth, layered paper scenery, and one lamp glowing behind the screen.",
    bestFor: "Folk tales, horror, romance",
  },
  shelf: { color: "#f0a13a", tags: ["Shadow puppets", "Paper theatre", "Lamp glow"] },
  suits: { story: 2, myth: 1 },
  starters: [
    { bn: "বটগাছের পেত্নী যে মানুষকে ভয় পেত", en: "The banyan tree ghost who was afraid of people" },
    { bn: "নদীর ঘাটে শেষ চিঠি", en: "The last letter at the river landing" },
    { bn: "রাজকন্যা আর যে প্রদীপ নিভত না", en: "The princess and the lamp that never went out" },
  ],
  edit: { ink: "#1a0f12", paper: "#ffd08a", accent: "#f0a13a", stroke: 0, radius: 22, wobble: 0, shade: "#120a0d" },
  visual: { ink: "#1a0f12", paper: "#ffdfa8", line: 4 },
  title: { fill: "#ffd998", stroke: "#1a0f12", shadow: "0 8px 0 rgba(18,10,13,.7)", rotate: 0 },
  overlay: { ink: "#1a0f12", card: "#ffdfa8", cardInk: "#1a0f12", accent: "#c4452a", land: "#d9964a", water: "#7a6a86" },
  screen: { style: "flat", ink: "#1a0f12", line: 7, paper: "#ffdfa8", light: "#fff1cf", dark: "#2a1013" },
  comicPage: "#ffdfa8",
  fp: { ink: "#1a0f12", ow: 5, paper: "#ffdfa8", ground: "#8a4a20", wall: "#e8953a", own: true },
};
