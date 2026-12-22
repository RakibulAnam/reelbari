import type { StyleLook } from "./types";

/** How Toon World looks and is introduced. Its words for the writers and directors: src/lib/looks/toonWorld.ts. */
export const toonWorld: StyleLook = {
  id: "toonWorld",
  threeD: true,
  hand: "flat",
  ownPaint: false,
  sampleOf: "toonWorld",
  info: {
    name: "Toon World",
    nameBn: "টুন ওয়ার্ল্ড",
    description: "Flat 2D cut-out people (cream heads, thick outline, thin line limbs) acting in a detailed, soft-lit 3D world: real rooms with wallpaper and wooden furniture, streets with buildings, and a low, moving camera.",
    bestFor: "Stories, kids, moral tales",
  },
  shelf: { color: "#1fa37a", tags: ["2D people", "3D world", "Any story"] },
  suits: { story: 1, explainer: 3, timeline: 3 },
  starters: [
    { bn: "রাখাল ছেলে আর বাঘের গল্প, শেষে একটা শিক্ষা", en: "The shepherd boy who cried wolf, with a lesson at the end" },
    { bn: "গ্রামের পুরোনো বটগাছের নিচে লুকানো রহস্য", en: "A secret hidden under the old banyan tree in the village" },
    { bn: "শহরে প্রথম দিন এক গ্রামের ছেলের মজার বিপদ", en: "A village boy's funny troubles on his first day in Dhaka" },
  ],
  edit: { ink: "#14202e", paper: "#ffffff", accent: "#ff4f5e", stroke: 0, radius: 26, wobble: 0, shade: "#121a24" },
  visual: { ink: "#1a1033", paper: "#fffaf0", line: 6 },
  title: { fill: "#ffd84d", stroke: "#2a1f3d", shadow: "0 10px 0 rgba(42,31,61,.55)", box: { background: "rgba(42,31,61,.5)", borderRadius: 34, padding: "14px 34px 22px" }, rotate: -3 },
  overlay: { card: "#fff6e6", land: "#f1d9a6", water: "#9fd3ea" },
  screen: { style: "toon", ink: "#1d1b2e", line: 10, paper: "#fffaf0", light: "#ffffff", dark: "#1d1b2e" },
  comicPage: "#f4f1ea",
};
