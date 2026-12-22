import { flatCartoon } from "./flatCartoon";
import type { StyleLook } from "./types";

/**
 * How Light and Shadow looks and is introduced. Everything not written here is still flatCartoon's.
 * Drawn in src/remotion/stage/styles/lightShadow.tsx; its words for the writers and directors: src/lib/looks/lightShadow.ts.
 */
export const lightShadow: StyleLook = {
  ...flatCartoon,
  id: "lightShadow",
  info: {
    name: "Light and Shadow",
    nameBn: "আলো-ছায়া",
    description: "A shadow play: cut-out figures and layered scenery in front of one glowing light, the way a story is told with a lamp and a sheet.",
    bestFor: "Folk tales, horror, romance",
  },
  shelf: { color: "#f0a13a", tags: ["Silhouettes", "Paper theatre", "Glow"] },
  suits: { story: 2, myth: 1 },
  starters: [
    { bn: "বটগাছের পেত্নী যে মানুষকে ভয় পেত", en: "The banyan tree ghost who was afraid of people" },
    { bn: "নদীর ঘাটে শেষ চিঠি", en: "The last letter at the river landing" },
    { bn: "রাজকন্যা আর যে প্রদীপ নিভত না", en: "The princess and the lamp that never went out" },
  ],
  edit: { ...flatCartoon.edit, ink: "#1a0f12", paper: "#ffd08a", accent: "#f0a13a", shade: "#120a0d" },
  visual: { ink: "#1a0f12", paper: "#ffdfa8", line: 4 },
  title: { fill: "#ffd998", stroke: "#1a0f12", shadow: "0 8px 0 rgba(18,10,13,.7)", rotate: 0 },
  overlay: { ink: "#1a0f12", card: "#ffdfa8", cardInk: "#1a0f12", accent: "#c4452a", land: "#d9964a", water: "#7a6a86" },
  comicPage: "#ffdfa8",
};
