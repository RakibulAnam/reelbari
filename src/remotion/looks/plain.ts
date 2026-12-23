import type { DrawLook } from "./types";

/**
 * The neutral pen: clean solid colours and an even dark outline. Not an art style anybody can choose. It draws what no
 * style draws itself: props on their own, an inner picture (a TV, a phone) inside a 3D reel, a style nobody knows.
 * Drawn in src/remotion/stage/styles/plain.tsx.
 */
export const plain: DrawLook = {
  id: "plain",
  threeD: false,
  hand: "flat",
  ownPaint: false,
  edit: { ink: "#1f1b2e", paper: "#ffd84d", accent: "#e8433a", stroke: 0, radius: 22, wobble: 0, shade: "#231c2b" },
  visual: { ink: "#2a1d14", paper: "#f4ead8", line: 4 },
  title: { fill: "#ffffff", stroke: "#1c1020", box: { background: "#ff4f6d", border: "8px solid #1c1020", borderRadius: 30, boxShadow: "0 12px 0 rgba(28,16,32,.45)", padding: "18px 40px 24px" }, rotate: -2 },
  overlay: {},
  screen: { style: "flat", ink: "#2a1d14", line: 8, paper: "#f4ead8", light: "#ffffff", dark: "#1f1a2e" },
  comicPage: "#fff4dc",
};
