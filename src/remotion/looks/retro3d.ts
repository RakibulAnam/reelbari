import { toonWorld } from "./toonWorld";
import type { StyleLook } from "./types";

/**
 * How Retro 3D looks and is introduced. Everything not written here is still toonWorld's.
 * Drawn in src/remotion/stage3d/retro/; its words for the writers and directors: src/lib/looks/retro3d.ts.
 */
export const retro3d: StyleLook = {
  ...toonWorld,
  id: "retro3d",
  info: {
    name: "Retro 3D",
    nameBn: "রেট্রো থ্রিডি",
    description: "An early home-console game: chunky low-poly people, tiny blurry textures that swim, short fog and a picture made of big pixels.",
    bestFor: "Horror, internet humour, nostalgia",
  },
  shelf: { color: "#5b4bb7", tags: ["Low-poly", "Pixels", "90s game"] },
  suits: { story: 6 },
  starters: [
    { bn: "রাত ৩টার পরে যে গেমটা নিজে নিজে চালু হয়", en: "The game that turns itself on after 3 a.m." },
    { bn: "শেষ বাসের একমাত্র যাত্রী", en: "The only passenger on the last bus" },
    { bn: "গেমের দোকানদার যে জানত সে গেমের ভেতরে আছে", en: "The shopkeeper who knew he was in a game" },
  ],
  edit: { ...toonWorld.edit, ink: "#0c0d1c", paper: "#c9d2ff", accent: "#ff5a3c", radius: 0, shade: "#07080f" },
  visual: { ink: "#0c0d1c", paper: "#d6dbf2", line: 6 },
  title: { fill: "#ffffff", stroke: "#0c0d1c", box: { background: "rgba(24,28,110,.88)", border: "6px solid #c9d2ff", borderRadius: 4, padding: "14px 36px 20px" }, rotate: 0 },
  overlay: { card: "#d6dbf2", cardInk: "#0c0d1c", ink: "#0c0d1c", accent: "#ff5a3c", land: "#8f9a6a", water: "#5a78b8" },
  comicPage: "#d6dbf2",
};
