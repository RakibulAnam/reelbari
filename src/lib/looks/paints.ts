/** The colour sets a style's palettes are made of (see studio/palettes.ts, the Art Director's paint box). */
export type WallFamily = "cream" | "mint" | "sky" | "rose" | "sand" | "grey" | "lilac";

/** [wall, floor] as they look in daylight (the engine does the night) */
export const WALLS: Record<"soft" | "vivid" | "paper", Record<WallFamily, [string, string]>> = {
  soft: { cream: ["#f3e6c8", "#b9744c"], mint: ["#bfe0d2", "#b9644c"], sky: ["#c5dcee", "#9a7458"], rose: ["#f0cfc6", "#a86a4e"], sand: ["#e8d2a6", "#a8683e"], grey: ["#d5d9de", "#8a94a1"], lilac: ["#d9d0ee", "#9a7a66"] },
  vivid: { cream: ["#ffe9a8", "#d9773f"], mint: ["#9fe3c4", "#c9603f"], sky: ["#9fd4f5", "#b0703c"], rose: ["#ffc2b8", "#b5644f"], sand: ["#f5cf85", "#b5622e"], grey: ["#cfd8e3", "#7f8fa5"], lilac: ["#d3c2ff", "#9a7396"] },
  paper: { cream: ["#f6efd9", "#c9b48f"], mint: ["#d6ecdf", "#b9c9a8"], sky: ["#d6e6f5", "#a9b8c9"], rose: ["#f6dcd6", "#c9a79d"], sand: ["#efe0bd", "#c2a878"], grey: ["#e3e5e8", "#aab0b8"], lilac: ["#e4def3", "#b3a8c9"] },
};

export type Palette = { id: string; note: string; walls: keyof typeof WALLS; clothes: string[]; bottoms: string[]; accent: string };
const BOTTOMS = ["#3b3f52", "#5a4a3f", "#e9e2d0"];
export const CLASSIC = ["#d64545", "#2f7fbf", "#f2c81e", "#2e9e6b", "#8455c7", "#ef7d22"];
export const CANDY = ["#ff5fa2", "#19b5d8", "#8fd128", "#ffc928", "#9b5cff", "#ff5a36"];
export const MARKER = ["#e8488a", "#f28c28", "#e6b800", "#3aa655", "#2d7dd2", "#8e44ad"];
export const EARTH = ["#b5483a", "#3b6ea5", "#d4a12a", "#4f8f5b", "#7a5aa6", "#c2577f"];
export const PASTEL = ["#ef6f6c", "#5b8def", "#f7c948", "#56c596", "#b07cf0", "#f06fb0"];
export const p = (id: string, note: string, walls: Palette["walls"], clothes: string[], accent: string): Palette => ({ id, note, walls, clothes, bottoms: BOTTOMS, accent });
