/**
 * Crowd POOLS (A1, §1.7.6): who a crowd is made of. A pool gives each of the eight body types what it wears and a
 * palette to dress it from, so a village haat, a Dhaka street, a school yard, a market and a prayer gathering look
 * like different people, and no two members in a row share a whole outfit (colours are drawn per member, seeded).
 *
 * Pools are original, generic and faceless: no channel's or game's characters, no logos, no religious symbols on
 * the neutral pool (rule 39: a worship crowd is shown from behind or wide, in plain pale clothes).
 */
export const BODY_TYPES = ["slim", "broad", "tall", "short", "woman", "woman2", "child", "elder"] as const;
export type BodyType = (typeof BODY_TYPES)[number];
/** height in card units (a grown-up is ~100), width factor, head share, stoop */
export const BODY: Record<BodyType, { h: number; w: number; head: number; stoop: number }> = {
  slim: { h: 100, w: 0.95, head: 0.085, stoop: 0 },
  broad: { h: 97, w: 1.3, head: 0.085, stoop: 0 },
  tall: { h: 108, w: 1, head: 0.08, stoop: 0 },
  short: { h: 90, w: 1.08, head: 0.09, stoop: 0 },
  woman: { h: 93, w: 0.95, head: 0.088, stoop: 0 },
  woman2: { h: 91, w: 1.12, head: 0.09, stoop: 0 },
  child: { h: 64, w: 0.9, head: 0.115, stoop: 0 },
  elder: { h: 92, w: 0.95, head: 0.088, stoop: 0.12 },
};

export type Top = "shirt" | "tee" | "vest" | "panjabi" | "kameez" | "sari" | "frock" | "robe";
export type Bottom = "trousers" | "lungi" | "shorts" | "pyjama" | "skirt";
export type Head = "short" | "long" | "bun" | "cover" | "bald" | "plait";
export type Extra = "gamchha" | "stick" | "bag" | "basket" | "orna" | "none";
export type Outfit = { top: Top; bottom: Bottom; head: Head; extra: Extra };
export type Palette = { top: string[]; bottom: string[]; acc: string[]; skin: string[]; hair: string[] };

export const POOL_IDS = ["village", "city", "school", "market", "worship", "ghost"] as const;
export type PoolId = (typeof POOL_IDS)[number];
export type Pool = {
  id: PoolId;
  /** what each body type wears here (a pair: the member draws one of the two) */
  wear: Record<BodyType, [Outfit, Outfit]>;
  /** how often each body type turns up (same order as BODY_TYPES) */
  mix: number[];
  palette: Palette;
  /** always seen from behind (rule 39) */
  back?: boolean;
  /** no cheering, laughing or comic stings: a cheer is shown as a still crowd */
  solemn?: boolean;
  /** see-through and floating, no feet */
  ghost?: boolean;
};

const o = (top: Top, bottom: Bottom, head: Head, extra: Extra = "none"): Outfit => ({ top, bottom, head, extra });
const SKIN = ["#8d5a3b", "#a8714a", "#c68a5e", "#e0ac80", "#6f4630", "#b97c55", "#9a6544"];
const HAIR = ["#1d1414", "#2a1f1a", "#3b2a20", "#151214", "#2c2224"];

export const POOLS: Record<PoolId, Pool> = {
  village: {
    id: "village",
    wear: {
      slim: [o("vest", "lungi", "short", "gamchha"), o("shirt", "lungi", "short")],
      broad: [o("shirt", "lungi", "short", "gamchha"), o("panjabi", "pyjama", "short")],
      tall: [o("panjabi", "lungi", "short"), o("shirt", "trousers", "short")],
      short: [o("vest", "lungi", "bald", "gamchha"), o("tee", "lungi", "short")],
      woman: [o("sari", "skirt", "cover"), o("sari", "skirt", "bun")],
      woman2: [o("sari", "skirt", "bun"), o("kameez", "pyjama", "cover", "orna")],
      child: [o("tee", "shorts", "short"), o("frock", "shorts", "plait")],
      elder: [o("panjabi", "lungi", "bald", "stick"), o("sari", "skirt", "cover")],
    },
    mix: [1.2, 1, 0.8, 0.8, 1.2, 1, 1, 0.8],
    palette: { top: ["#d24a3a", "#e9b44c", "#3f7fbf", "#4c9a6a", "#f1ead8", "#8e5aa8", "#e57a2f", "#c8323a", "#2e8b57", "#d94f8c"], bottom: ["#2f4f8f", "#4f6d8a", "#6b3e2e", "#3f6f4a", "#5a4a7a", "#8a3b3b"], acc: ["#d6463a", "#f0c419", "#2c7a5a", "#f4f1e6"], skin: SKIN, hair: HAIR },
  },
  city: {
    id: "city",
    wear: {
      slim: [o("shirt", "trousers", "short"), o("tee", "trousers", "short", "bag")],
      broad: [o("shirt", "trousers", "short"), o("tee", "trousers", "bald")],
      tall: [o("shirt", "trousers", "short", "bag"), o("panjabi", "pyjama", "short")],
      short: [o("tee", "trousers", "short"), o("shirt", "lungi", "short")],
      woman: [o("kameez", "pyjama", "long", "orna"), o("sari", "skirt", "bun")],
      woman2: [o("kameez", "pyjama", "cover", "orna"), o("shirt", "trousers", "long", "bag")],
      child: [o("tee", "shorts", "short", "bag"), o("frock", "shorts", "plait")],
      elder: [o("panjabi", "pyjama", "bald", "stick"), o("sari", "skirt", "cover")],
    },
    mix: [1.2, 1, 1, 0.8, 1.2, 1, 0.6, 0.6],
    palette: { top: ["#ffffff", "#9cc3e6", "#f2d16b", "#3a3a46", "#c7453b", "#5a8f5c", "#e98aa8", "#7d6bb5", "#f39a4b", "#4aa3a8"], bottom: ["#2b2f45", "#6a6f7d", "#b59a72", "#22304f", "#3d3d3d", "#7a5c48"], acc: ["#e94f6a", "#f5c542", "#3aa0d8", "#ffffff"], skin: SKIN, hair: HAIR },
  },
  school: {
    id: "school",
    wear: {
      slim: [o("shirt", "trousers", "short", "bag"), o("shirt", "trousers", "short")],
      broad: [o("shirt", "trousers", "short", "bag"), o("shirt", "trousers", "short")],
      tall: [o("shirt", "trousers", "short"), o("shirt", "trousers", "short", "bag")],
      short: [o("shirt", "shorts", "short", "bag"), o("shirt", "trousers", "short")],
      woman: [o("kameez", "pyjama", "plait", "orna"), o("kameez", "pyjama", "cover", "orna")],
      woman2: [o("kameez", "pyjama", "plait", "bag"), o("frock", "pyjama", "plait", "bag")],
      child: [o("shirt", "shorts", "short", "bag"), o("frock", "shorts", "plait", "bag")],
      elder: [o("shirt", "trousers", "bald"), o("sari", "skirt", "bun")],
    },
    mix: [1, 0.8, 0.8, 1, 1, 1, 1.4, 0.15],
    // one uniform, small differences: white shirts, navy and a sky-blue sash; the bags carry the colour
    palette: { top: ["#fbfbf5", "#f4f6fb", "#eef3f7"], bottom: ["#24345c", "#2c3d6b", "#1f2c4f"], acc: ["#2d5aa8", "#c8323a", "#2e8b57", "#e9b44c"], skin: SKIN, hair: HAIR },
  },
  market: {
    id: "market",
    wear: {
      slim: [o("vest", "lungi", "short", "basket"), o("shirt", "lungi", "short", "gamchha")],
      broad: [o("vest", "lungi", "bald", "gamchha"), o("shirt", "lungi", "short", "basket")],
      tall: [o("panjabi", "lungi", "short"), o("shirt", "trousers", "short", "bag")],
      short: [o("tee", "lungi", "short", "basket"), o("vest", "shorts", "short", "gamchha")],
      woman: [o("sari", "skirt", "cover", "basket"), o("sari", "skirt", "bun", "bag")],
      woman2: [o("kameez", "pyjama", "cover", "orna"), o("sari", "skirt", "cover")],
      child: [o("tee", "shorts", "short"), o("frock", "shorts", "plait")],
      elder: [o("panjabi", "lungi", "bald", "stick"), o("vest", "lungi", "bald", "gamchha")],
    },
    mix: [1.3, 1.1, 0.8, 1, 1, 0.9, 0.6, 0.7],
    palette: { top: ["#e57a2f", "#f1ead8", "#d24a3a", "#3f7fbf", "#9b6a3a", "#4c9a6a", "#f0c419", "#7e4b8f"], bottom: ["#2f4f8f", "#6b3e2e", "#3f6f4a", "#4f6d8a", "#8a3b3b"], acc: ["#d6463a", "#b98a4a", "#f4f1e6", "#2c7a5a"], skin: SKIN, hair: HAIR },
  },
  worship: {
    id: "worship",
    back: true, solemn: true,
    wear: {
      slim: [o("panjabi", "pyjama", "short"), o("panjabi", "lungi", "short")],
      broad: [o("panjabi", "pyjama", "short"), o("shirt", "lungi", "bald")],
      tall: [o("panjabi", "pyjama", "short"), o("panjabi", "pyjama", "short")],
      short: [o("panjabi", "lungi", "short"), o("shirt", "pyjama", "short")],
      woman: [o("sari", "skirt", "cover"), o("kameez", "pyjama", "cover", "orna")],
      woman2: [o("kameez", "pyjama", "cover", "orna"), o("sari", "skirt", "cover")],
      child: [o("panjabi", "pyjama", "short"), o("frock", "pyjama", "cover")],
      elder: [o("panjabi", "pyjama", "bald"), o("sari", "skirt", "cover")],
    },
    mix: [1, 1, 1, 0.8, 0.9, 0.9, 0.4, 0.8],
    palette: { top: ["#f4f1e6", "#e8e2d0", "#dfe6ea", "#e9e4d6", "#dbe6d6", "#f1e9dc"], bottom: ["#f4f1e6", "#d9d3c2", "#c9cfd6", "#b9b2a0"], acc: ["#e9e4d6", "#cfd8dc", "#e6dccb"], skin: SKIN, hair: HAIR },
  },
  ghost: {
    id: "ghost",
    ghost: true,
    wear: {
      slim: [o("robe", "skirt", "long"), o("robe", "skirt", "short")],
      broad: [o("robe", "skirt", "short"), o("robe", "skirt", "bald")],
      tall: [o("robe", "skirt", "long"), o("robe", "skirt", "short")],
      short: [o("robe", "skirt", "short"), o("robe", "skirt", "long")],
      woman: [o("sari", "skirt", "cover"), o("sari", "skirt", "long")],
      woman2: [o("sari", "skirt", "long"), o("sari", "skirt", "cover")],
      child: [o("robe", "skirt", "plait"), o("robe", "skirt", "short")],
      elder: [o("robe", "skirt", "bald"), o("sari", "skirt", "cover")],
    },
    mix: [1, 0.6, 0.8, 0.6, 1.4, 1, 0.3, 0.8],
    palette: { top: ["#e9f1ff", "#d8e6f5", "#eef0f4", "#dfe9f0"], bottom: ["#e9f1ff", "#cfdcec"], acc: ["#c6d6ea", "#eaf2fb"], skin: ["#e6ecf5", "#dde6f0"], hair: ["#3c4656", "#2b3340", "#56607a"] },
  },
};

/**
 * Named pools a director may write, mapped to a base pool and the posture, formation and facing they imply.
 * Seated pools (§1.7.6 P0): jatra audience, waz, iftar rows, classroom, cinema.
 */
export type PoolPick = { pool: PoolId; posture?: "sit_ground" | "sit_chair" | "sit_bench" | "kneel_rows" | "mixed_seated"; formation?: "rows"; back?: boolean; seated?: boolean };
const ALIAS: Record<string, PoolPick> = {
  village: { pool: "village" }, village_generic: { pool: "village" }, villagers: { pool: "village" }, haat: { pool: "market" },
  city: { pool: "city" }, dhaka: { pool: "city" }, dhaka_neighbours: { pool: "city" }, neighbours: { pool: "city" }, street: { pool: "city" }, office: { pool: "city" }, commuters: { pool: "city" }, fans: { pool: "city" },
  school: { pool: "school" }, students: { pool: "school" }, pupils: { pool: "school" },
  market: { pool: "market" }, bazar: { pool: "market" }, bazaar: { pool: "market" }, vendors: { pool: "market" }, mela: { pool: "market" },
  worship: { pool: "worship" }, worship_neutral: { pool: "worship" }, prayer: { pool: "worship", posture: "kneel_rows", formation: "rows", seated: true }, jamaat: { pool: "worship", posture: "kneel_rows", formation: "rows", seated: true },
  mourners: { pool: "worship" }, funeral: { pool: "worship" }, puja: { pool: "worship" },
  ghost: { pool: "ghost" }, ghosts: { pool: "ghost" }, bhoot: { pool: "ghost" }, spirits: { pool: "ghost" },
  jatra_audience: { pool: "village", posture: "mixed_seated", formation: "rows", seated: true, back: true },
  waz: { pool: "worship", posture: "sit_ground", formation: "rows", seated: true, back: true },
  iftar_rows: { pool: "village", posture: "sit_ground", formation: "rows", seated: true },
  iftar: { pool: "village", posture: "sit_ground", formation: "rows", seated: true },
  classroom: { pool: "school", posture: "sit_bench", formation: "rows", seated: true },
  cinema: { pool: "city", posture: "sit_chair", formation: "rows", seated: true, back: true },
  audience: { pool: "city", posture: "sit_chair", formation: "rows", seated: true, back: true },
};
export const SEATED_POOLS = ["jatra_audience", "waz", "iftar_rows", "classroom", "cinema"] as const;

/** Which pool a crowd's `pool` name means; "people", "auto" or an unknown name reads the place (backdrop). */
export function poolPick(name: string | undefined, backdrop?: string): PoolPick {
  const k = (name ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
  if (ALIAS[k]) return ALIAS[k];
  for (const [a, p] of Object.entries(ALIAS)) if (k && (k.startsWith(`${a}_`) || k.endsWith(`_${a}`))) return p;
  return { pool: backdrop === "city" ? "city" : backdrop === "market" ? "market" : "village" };
}
