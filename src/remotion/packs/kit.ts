import type { AgeBand, Gender, Headwear, Silhouette, Shoes, BackItem } from "../character/look/types";
import type { GarmentRow, Role } from "../character/look/costume";
import type { Recipe, Slot } from "../place/recipes";
import type { LayerName } from "../place/types";
import type { PackCostume, PackProp } from "./types";

/**
 * Small writing helpers for pack data: the same slot shorthands the place recipes use (recipes.ts keeps its own
 * private), and short constructors for costume rows and pack props, so a pack file reads as a table.
 * Coordinates are the stage's: 1080 x 1920 with the floor line (horizon, or foot of the back wall) at y 1240.
 */
export const F = 1240;
export const S = (from: string | string[], more: Omit<Slot, "from"> = {}): Slot => ({ from: Array.isArray(from) ? from : [from], ...more });
/** the sky of every outdoor place, as recipes.ts draws it */
export const SKY = (more: Slot[] = []): Slot[] => [
  S("sky_dome", { x: [0.5, 0.5], y: F + 80, w: 1800, o: { h: 1500 } }),
  S("stars", { x: [0.5, 0.5], y: F - 380, w: 1500, o: { h: 860 } }),
  S("sun", { x: [0.6, 0.85], y: [240, 330] }),
  S("moon", { x: [0.62, 0.86], y: [210, 300] }),
  S("cloud_cumulus", { n: [1, 3], x: [0, 1], y: [130, 560], s: [0.6, 1.1], when: { weather: ["clear", "cloudy", "heat"] } }),
  S("cloud_monsoon", { n: [2, 3], x: [0, 1], y: [160, 520], s: [0.9, 1.3], when: { weather: ["overcast", "drizzle", "rain", "storm"] } }),
  S("cloud_anvil", { x: [0.3, 0.7], y: [520, 640], s: [1, 1.2], when: { weather: ["nor_wester", "storm"] } }),
  S("birds", { p: 0.5, x: [0.2, 0.8], y: [260, 520], when: { weather: ["clear", "cloudy"] } }),
  ...more,
];
export const FOG: Slot = S("fog_bank", { x: [0.5, 0.5], y: F + 20, w: 1800, when: { weather: ["fog"] } });
export const far = (from: string[], more: Omit<Slot, "from"> = {}): Slot => S(from, { x: [0.5, 0.5], y: F, w: 1800, ...more });
export const ground = (from: string[], o?: Slot["o"]): Slot => S(from, { x: [0.5, 0.5], y: F, w: 1800, o: { h: 760, ...(o ?? {}) } });
export const near = (from: string[], more: Omit<Slot, "from"> = {}): Slot => S(from, { edges: true, x: [0.02, 0.98], y: [F + 170, F + 300], s: [0.75, 1], gap: true, ...more });
/** an interior's back wall, ceiling and floor */
export const SHELL = (walls: string[], floors: string[], ceilings: string[] = ["ceiling_concrete"], more: Slot[] = []): Partial<Record<LayerName, Slot[]>> => ({
  far: [S(walls, { x: [0.5, 0.5], y: F, w: 1800 }), S(ceilings, { x: [0.5, 0.5], y: F, w: 1800 }), S("overlay_peel", { x: [0.5, 0.5], y: F, w: 1080, when: { condition: ["worn", "abandoned", "ruined", "burnt"] } }), ...more],
  ground: [ground(floors)],
});
export const IN_DEPTH = { sky: 0.9, far: 0.92, mid: 0.95, ground: 1, near: 1, framers: 1.2 };
export const wallBits = (from: string[], n: [number, number] = [1, 3]): Slot => S(from, { n, x: [0.06, 0.94], y: [F - 900, F - 640], s: [0.9, 1.1], gap: true });
/** a recipe, typed (keeps pack files short) */
export const recipe = (r: Recipe): Recipe => r;

// ───────────── costume rows ─────────────
export const ADULTS: AgeBand[] = ["young", "adult", "middle", "old"];
export const GROWN: AgeBand[] = ["teen", "young", "adult", "middle", "old"];
export const ALL: AgeBand[] = ["child", "teen", "young", "adult", "middle", "old"];
export const G = (length: GarmentRow["length"], cut: GarmentRow["cut"], color: Role, pattern: GarmentRow["pattern"] = "plain", sleeves?: GarmentRow["sleeves"], color2?: Role): GarmentRow => ({ length, cut, color, pattern, ...(sleeves ? { sleeves } : {}), ...(color2 ? { color2 } : {}) });

/**
 * A pack costume row. `culture` is always `pack:<packId>` so the general picker (castLook) never wanders into a
 * pack's clothes by accident: they are worn only through packLook (costume.ts), or when the reel names that culture.
 */
export function row(pack: string, r: {
  id: string; label: string; bn: string; silhouette: Silhouette; who: Gender | "any"; ages: readonly AgeBand[]; years: [number, number];
  top: GarmentRow; bottom?: GarmentRow; headwear?: readonly Headwear[]; back?: BackItem; shoes: Shoes; old: { top: string; bottom: string };
  uniform?: PackCostume["uniform"]; draft?: boolean; religious?: boolean; roles?: PackCostume["roles"]; everyday?: boolean;
}): PackCostume {
  const { draft, ...rest } = r;
  return { ...rest, culture: `pack:${pack}`, ...(draft ? { status: "draft" as const } : {}) };
}

/** A pack prop from a catalogue prop: `aka` is a "|" list like the catalogue's. */
export const prop = (id: string, en: string, bn: string, aka: string, base: string, extra: Partial<Omit<PackProp, "id" | "name" | "aka" | "base">> = {}): PackProp => ({
  id, name: { en, bn }, aka: aka.split("|").map((s) => s.trim()).filter(Boolean), base, says: extra.says ?? `${en} (${bn})`, ...extra,
});
