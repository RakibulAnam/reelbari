import type { StyleLook } from "./types";

/** How Stickman looks and is introduced. Its words for the writers and directors: src/lib/looks/stickman.ts. */
export const stickman: StyleLook = {
  id: "stickman",
  threeD: false,
  hand: "stick",
  ownPaint: true,
  sampleOf: "stickman",
  info: {
    name: "Stickman",
    nameBn: "স্টিকম্যান",
    description: "Almost nothing, on purpose: a circle and five lines per person, each in their own colour, on an empty page with a horizon and thin grey furniture. Night turns the page black and the lines to chalk.",
    bestFor: "Explainers, life lessons, stories",
  },
  shelf: { color: "#1d1b1a", tags: ["Stick figures", "Minimal", "Stories"] },
  suits: { story: 3, explainer: 2, process: 2, data: 2, fact: 2, ranking: 2, comparison: 2, timeline: 2, map: 2, myth: 2 },
  starters: [
    { bn: "রোজ এক টাকা জমিয়ে এক বছরে কী হয়, দুই বন্ধুর গল্পে", en: "What saving one taka a day does in a year, told by two friends" },
    { bn: "অলস লোকটা যেদিন অ্যালার্ম ছাড়াই উঠল", en: "The day the lazy man woke up without an alarm" },
    { bn: "রাতে একা বাড়ি ফেরার পথে অদ্ভুত আওয়াজ", en: "Strange sounds on the walk home alone at night" },
  ],
  edit: { ink: "#111111", paper: "#ffffff", accent: "#111111", stroke: 5, radius: 4, wobble: 0, shade: "#151515" },
  visual: { ink: "#1d1b1a", paper: "#f7f2e6", line: 5 },
  title: { fill: "#15161c", box: { background: "#ffffff", border: "9px solid #15161c", borderRadius: 6, boxShadow: "12px 12px 0 #15161c", padding: "16px 38px 22px" }, rotate: 1.5 },
  overlay: { ink: "#141414", card: "#ffffff", cardInk: "#141414", accent: "#e8432e", accent2: "#5a5a5a", up: "#3a3a3a", down: "#e8432e", muted: "#a8a8a8", land: "#ececec", water: "#d6d6d6", line: 5 },
  screen: { style: "stick", ink: "#1d1b1a", line: 5, paper: "#f7f2e6", light: "#fafaf7", dark: "#1d1b1a" },
  comicPage: "#ffffff",
};
