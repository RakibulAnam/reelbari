import type { StyleLook } from "./types";

/**
 * How Clay looks and is introduced.
 * Drawn in src/remotion/stage3d/clay/; its words for the writers and directors: src/lib/looks/clay.ts.
 */
export const clay: StyleLook = {
  id: "clay",
  threeD: true,
  hand: "flat",
  ownPaint: false,
  sampleOf: "clay",
  info: {
    name: "Clay",
    nameBn: "ক্লে",
    description: "Little people, animals and places pressed out of modelling clay: thumb marks, soft studio light, and the slightly stepped movement of a stop-motion film.",
    bestFor: "Comedy, family, food, animals",
  },
  shelf: { color: "#e8743b", tags: ["Clay", "Stop-motion", "3D"] },
  suits: { story: 1, explainer: 3, process: 3 },
  starters: [
    { bn: "দাদির রান্নাঘরে রাতে ভাত চুরি করে কে?", en: "Who steals the rice from grandma's kitchen at night?" },
    { bn: "ছাগলটা একদিন ঠিক করল সে অফিসে যাবে", en: "The day the goat decided to go to the office" },
    { bn: "এক কেটলি আর এক কাপের ঝগড়া", en: "A kettle and a cup that cannot stand each other" },
  ],
  edit: { ink: "#4a2a1c", paper: "#fbeedd", accent: "#e2553a", stroke: 0, radius: 30, wobble: 0, shade: "#2a1a14" },
  visual: { ink: "#4a2a1c", paper: "#fbeedd", line: 6 },
  title: { fill: "#fff3e0", stroke: "#4a2a1c", box: { background: "#d9582f", borderRadius: 40, padding: "16px 40px 22px" }, rotate: -2 },
  overlay: { card: "#fbeedd", cardInk: "#4a2a1c", ink: "#4a2a1c", land: "#e6c08a", water: "#8fc3cf" },
  screen: { style: "toon", ink: "#4a2a1c", line: 10, paper: "#fbeedd", light: "#fff6e4", dark: "#4a2a1c" },
  comicPage: "#fbeedd",
};
