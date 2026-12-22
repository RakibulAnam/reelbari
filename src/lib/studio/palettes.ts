import type { TemplateId } from "../../remotion/schema";
import { mapWriting } from "../looks";
import { WALLS, type Palette, type WallFamily } from "../looks/paints";
export { WALLS, type Palette, type WallFamily };

/**
 * The Art Director's paint box. No model ever writes a colour: it picks a palette by name, and code turns
 * that into hexes. A palette is six clothes colours nobody can confuse, three quiet trouser colours, an
 * accent, and a family of wall and floor pairs. Each place gets ONE dominant hue (one wall family), chosen by
 * what kind of place it is (a gym is not painted like a bedroom).
 */
const WARM: WallFamily[] = ["cream", "sand", "rose"];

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

/** The first palette of a style is its house look (used when the Art Director cannot be reached). Each style's are in src/lib/looks/<id>.ts. */
export const PALETTES: Record<TemplateId, Palette[]> = mapWriting((w) => w.palettes);

/** How many pieces a set may hold, by art style. The owner finds full sets cramped: keep them sparse. */
export const MAX_PIECES: Record<TemplateId, number> = mapWriting((w) => w.maxPieces);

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
