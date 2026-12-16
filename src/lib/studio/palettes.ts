import type { TemplateId } from "../../remotion/schema";

/**
 * The Art Director's paint box. No model ever writes a colour: it picks a palette by name, and code turns
 * that into hexes. A palette is six clothes colours nobody can confuse, three quiet trouser colours, an
 * accent, and a family of wall and floor pairs. Each place gets ONE dominant hue (one wall family), chosen by
 * what kind of place it is (a gym is not painted like a bedroom).
 */
export type WallFamily = "cream" | "mint" | "sky" | "rose" | "sand" | "grey" | "lilac";
const WARM: WallFamily[] = ["cream", "sand", "rose"];

/** [wall, floor] as they look in daylight (the engine does the night) */
export const WALLS: Record<"soft" | "vivid" | "paper", Record<WallFamily, [string, string]>> = {
  soft: { cream: ["#f3e6c8", "#b9744c"], mint: ["#bfe0d2", "#b9644c"], sky: ["#c5dcee", "#9a7458"], rose: ["#f0cfc6", "#a86a4e"], sand: ["#e8d2a6", "#a8683e"], grey: ["#d5d9de", "#8a94a1"], lilac: ["#d9d0ee", "#9a7a66"] },
  vivid: { cream: ["#ffe9a8", "#d9773f"], mint: ["#9fe3c4", "#c9603f"], sky: ["#9fd4f5", "#b0703c"], rose: ["#ffc2b8", "#b5644f"], sand: ["#f5cf85", "#b5622e"], grey: ["#cfd8e3", "#7f8fa5"], lilac: ["#d3c2ff", "#9a7396"] },
  paper: { cream: ["#f6efd9", "#c9b48f"], mint: ["#d6ecdf", "#b9c9a8"], sky: ["#d6e6f5", "#a9b8c9"], rose: ["#f6dcd6", "#c9a79d"], sand: ["#efe0bd", "#c2a878"], grey: ["#e3e5e8", "#aab0b8"], lilac: ["#e4def3", "#b3a8c9"] },
};

export const PLACE_KINDS = ["bedroom", "living", "kitchen", "classroom", "office", "shop", "hospital", "gym", "restaurant", "street", "market", "village", "field", "river", "rooftop", "park", "other"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

/** which wall families suit a kind of room, best first */
const ROOM_FAMILY: Partial<Record<PlaceKind, WallFamily[]>> = {
  bedroom: ["sky", "lilac", "cream"], living: ["mint", "cream", "rose"], kitchen: ["cream", "sand", "mint"], classroom: ["cream", "mint", "sky"],
  office: ["grey", "sky", "cream"], shop: ["sand", "cream", "rose"], hospital: ["mint", "sky", "grey"], gym: ["grey", "sky", "sand"],
  restaurant: ["rose", "sand", "cream"], other: ["cream", "mint", "sky"],
};
/** a floor that belongs to the kind of room, whatever the wall (tiles, rubber mats, bare boards) */
const ROOM_FLOOR: Partial<Record<PlaceKind, string>> = { hospital: "#cfd6d8", gym: "#7c8590", classroom: "#b08a5e", kitchen: "#d9c7a8", office: "#9aa3ad" };
/** the ground outdoors */
const GROUND: Partial<Record<PlaceKind, string>> = { street: "#a9a39a", market: "#c9a36a", village: "#cfa871", field: "#8fbf6a", river: "#d9c48f", rooftop: "#b8b2a8", park: "#93c47d", other: "#c9a36a" };

export type Palette = { id: string; note: string; walls: keyof typeof WALLS; clothes: string[]; bottoms: string[]; accent: string };
const BOTTOMS = ["#3b3f52", "#5a4a3f", "#e9e2d0"];
const CLASSIC = ["#d64545", "#2f7fbf", "#f2c81e", "#2e9e6b", "#8455c7", "#ef7d22"];
const CANDY = ["#ff5fa2", "#19b5d8", "#8fd128", "#ffc928", "#9b5cff", "#ff5a36"];
const MARKER = ["#e8488a", "#f28c28", "#e6b800", "#3aa655", "#2d7dd2", "#8e44ad"];
const EARTH = ["#b5483a", "#3b6ea5", "#d4a12a", "#4f8f5b", "#7a5aa6", "#c2577f"];
const PASTEL = ["#ef6f6c", "#5b8def", "#f7c948", "#56c596", "#b07cf0", "#f06fb0"];
const p = (id: string, note: string, walls: Palette["walls"], clothes: string[], accent: string): Palette => ({ id, note, walls, clothes, bottoms: BOTTOMS, accent });

/** The first palette of a style is its house look (used when the Art Director cannot be reached). */
export const PALETTES: Record<TemplateId, Palette[]> = {
  toonWorld: [
    p("sunny-home", "warm everyday family comedy, daylight, friendly", "soft", CLASSIC, "#f2c81e"),
    p("earthy-village", "village life, tradition, old tales, drama, nostalgia", "soft", EARTH, "#d4a12a"),
    p("cool-night", "night, mystery, ghosts, quiet or sad moments, the city", "soft", PASTEL, "#5b8def"),
  ],
  flatCartoon: [
    p("tv-classic", "a 90s TV cartoon: cheerful, clear, everyday skits", "soft", CLASSIC, "#ef7d22"),
    p("earthy-village", "village life, tradition, moral tales, drama", "soft", EARTH, "#d4a12a"),
    p("candy-pop", "loud modern comedy, kids, parties, the absurd", "vivid", CANDY, "#ff5fa2"),
  ],
  notebookDoodle: [
    p("highlighter", "classic notebook: pink, orange, yellow, green highlighters; explainers and school", "paper", MARKER, "#e6b800"),
    p("warm-notes", "a warm diary page: family stories, memories, money and life lessons", "paper", EARTH, "#d4a12a"),
    p("ballpoint-cool", "cool blue ballpoint: science, tech, night, facts", "paper", PASTEL, "#5b8def"),
  ],
  stickman: [
    p("marker", "bold marker colours on a grey diagram: skits and life lessons", "paper", MARKER, "#e8488a"),
    p("primary", "plain primary colours: explainers, sport, the office", "paper", CLASSIC, "#2f7fbf"),
    p("pastel-bold", "softer colours: family, feelings, bedtime", "paper", PASTEL, "#f7c948"),
  ],
};

/** How many pieces a set may hold, by art style. The owner finds full sets cramped: keep them sparse. */
export const MAX_PIECES: Record<TemplateId, number> = { stickman: 3, notebookDoodle: 3, flatCartoon: 4,toonWorld: 4 };

export const palettesFor = (style: TemplateId): Palette[] => PALETTES[style] ?? PALETTES.flatCartoon;

/**
 * The wall and floor of every place: one hue family each, suited to the kind of place, and never the same
 * family for two places of one reel (so a cut between places is seen).
 */
export function surfacesFor(palette: Palette, places: { kind: PlaceKind; indoor: boolean }[], warmth: "warm" | "neutral" | "cool" = "neutral"): { wall: string; floor: string; family: WallFamily }[] {
  const used = new Set<WallFamily>();
  const set = WALLS[palette.walls];
  return places.map((pl) => {
    const list = [...(ROOM_FAMILY[pl.kind] ?? ROOM_FAMILY.other!)];
    // the story's warmth settles it between the two best fits
    const warmFirst = WARM.includes(list[0]);
    if ((warmth === "warm" && !warmFirst && WARM.includes(list[1])) || (warmth === "cool" && warmFirst && !WARM.includes(list[1]))) [list[0], list[1]] = [list[1], list[0]];
    const family = list.find((f) => !used.has(f)) ?? (Object.keys(set) as WallFamily[]).find((f) => !used.has(f)) ?? list[0];
    used.add(family);
    const [wall, floor] = set[family];
    return pl.indoor ? { wall, floor: ROOM_FLOOR[pl.kind] ?? floor, family } : { wall, floor: GROUND[pl.kind] ?? GROUND.other!, family };
  });
}

/** A plain word for a colour, so a model can choose a clothes slot without ever seeing a hex. */
export function colourName(hex: string): string {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (d < 0.12) return mx > 0.8 ? "white" : mx < 0.3 ? "black" : "grey";
  const h = (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  if (h < 14 || h >= 345) return "red";
  if (h < 40) return mx < 0.75 ? "brick" : "orange";
  if (h < 66) return "yellow";
  if (h < 100) return "lime";
  if (h < 160) return "green";
  if (h < 185) return "teal";
  if (h < 200) return "cyan";
  if (h < 250) return "blue";
  if (h < 290) return "purple";
  return "pink";
}
