import type { StyleLook } from "./types";

/**
 * How Retro 3D looks and is introduced.
 * Drawn in src/remotion/stage3d/retro/; its words for the writers and directors: src/lib/looks/retro3d.ts.
 */
export const retro3d: StyleLook = {
  id: "retro3d",
  threeD: true,
  hand: "flat",
  ownPaint: false,
  sampleOf: "retro3d",
  info: {
    name: "Retro 3D",
    nameBn: "রেট্রো থ্রিডি",
    description: "An early home-console game: chunky low-poly people with faces painted in big dots, tiny textures, fog, a bare warm bulb at night, and message boxes for speech.",
    bestFor: "Horror, internet humour, nostalgia",
  },
  shelf: { color: "#5b4bb7", tags: ["Low-poly", "Pixels", "90s game"] },
  suits: { story: 6 },
  starters: [
    { bn: "রাত ৩টার পরে যে গেমটা নিজে নিজে চালু হয়", en: "The game that turns itself on after 3 a.m." },
    { bn: "শেষ বাসের একমাত্র যাত্রী", en: "The only passenger on the last bus" },
    { bn: "গেমের দোকানদার যে জানত সে গেমের ভেতরে আছে", en: "The shopkeeper who knew he was in a game" },
  ],
  edit: { ink: "#0c0d1c", paper: "#c9d2ff", accent: "#ff5a3c", stroke: 0, radius: 0, wobble: 0, shade: "#07080f" },
  visual: { ink: "#0c0d1c", paper: "#d6dbf2", line: 6 },
  title: { fill: "#ffffff", stroke: "#0c0d1c", box: { background: "linear-gradient(180deg, #2c3a9c, #12174f)", border: "6px solid #c9d2ff", outline: "6px solid #0b0e2a", borderRadius: 0, padding: "14px 36px 20px" }, rotate: 0 },
  overlay: { card: "#d6dbf2", cardInk: "#0c0d1c", ink: "#0c0d1c", accent: "#ff5a3c", land: "#8f9a6a", water: "#5a78b8" },
  screen: { style: "toon", ink: "#0c0d1c", line: 10, paper: "#d6dbf2", light: "#eef1ff", dark: "#12174f" },
  comicPage: "#d6dbf2",
};
