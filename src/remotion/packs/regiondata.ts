import type { RegionOverlay } from "./types";

/**
 * The region overlays as data, and matching words to them: no drawing code, so the studio (a server process) can
 * read them. regions.ts applies them to place plans and re-exports everything here.
 */
export const F = 1240;
const NONE = { status: "none" as const, note: "landscape overlay; no named cultural reviewer required" };
export const GENERIC_FAR = new Set(["treeline_village", "field_horizon", "river_far_bank", "skyline_old", "skyline_modern"]);

export const REGIONS: RegionOverlay[] = [
  {
    id: "sylhet_hills", name: { en: "Sylhet hills and tea country", bn: "সিলেটের টিলা" }, words: ["sylhet", "srimangal", "moulvibazar", "sunamganj", "সিলেট", "শ্রীমঙ্গল", "মৌলভীবাজার", "টিলা"],
    far: ["hills_tea"],
    add: [
      { layer: "sky", from: ["fog_bank"], p: 0.5, x: [0.5, 0.5], y: F - 40, w: 1800 },
      { layer: "mid", from: ["shade_tree"], n: [1, 2], edges: true, x: [0, 1], y: [F + 10, F + 50], s: [0.45, 0.6], flip: true },
    ],
    tint: { leaf: "#2f8a44", path: "#b8643a", ground: "#b8704a" }, tintK: 0.35,
    people: ["villager", "tea garden babu", "Londoni uncle visiting home"], dialect: "sylheti",
    respect: ["Sylheti speech is a voice, never the joke (rule 9)", "tea-garden workers are a community pack (rule 49): the overlay draws land, not the community"],
    review: NONE, says: "rolling tea hills, mist, shade trees and red earth; Sylheti voices by default",
  },
  {
    id: "chattogram_hills", name: { en: "Chattogram hills (landscape)", bn: "চট্টগ্রামের পাহাড়" }, words: ["chattogram hills", "chittagong hills", "hill tracts", "rangamati", "bandarban", "kaptai", "পাহাড়", "রাঙামাটি", "বান্দরবান", "কাপ্তাই"],
    far: ["hills_low"],
    add: [
      { layer: "far", from: ["hills_low"], x: [0.5, 0.5], y: F - 120, w: 1800 },
      { layer: "mid", from: ["bamboo", "banana", "tree_generic"], n: [1, 2], edges: true, x: [0, 1], y: [F + 10, F + 40], s: [0.5, 0.65], flip: true },
    ],
    tint: { farA: "#5a7a6a", farB: "#3a5a4a", leaf: "#3a8a4a" }, tintK: 0.4,
    people: ["villager", "boatman", "forest worker"], dialect: "chatgaiya",
    respect: ["LANDSCAPE ONLY: Hill Tracts peoples, their dress, language and festivals come only from reviewed community packs, else a centred reel is refused (rules 10, 48, 49)", "jum fields never framed as 'backward' (rule 48)"],
    review: { status: "pending", note: "reviewer sign-off pending for any use beyond landscape: CHT community packs (rule 49) need named community reviewers" },
    says: "steep green hills ranked into the distance, bamboo and banana on the slopes, Kaptai-like water when the place has water",
  },
  {
    id: "coastal", name: { en: "southern coast", bn: "উপকূল" }, words: ["coast", "coastal", "barisal", "bhola", "patuakhali", "cox", "noakhali", "satkhira", "উপকূল", "উপকূলীয়", "ভোলা", "পটুয়াখালী", "বরিশাল", "নোয়াখালী"],
    add: [
      { layer: "mid", from: ["palm_coconut", "jhau"], n: [2, 3], edges: true, x: [0, 1], y: [F + 20, F + 60], s: [0.55, 0.75], flip: true },
      { layer: "mid", from: ["signal_pole"], p: 0.5, edges: true, x: [0.04, 0.96], y: F + 80, s: [0.75, 0.85] },
    ],
    tint: { ground: "#c8b48a", water: "#5a8aa0", farA: "#8aa0a8" }, tintK: 0.3,
    people: ["fisherman", "villager", "cyclone volunteer"], dialect: "barishali / noakhailla by place",
    respect: ["cyclone and surge only at `grave` with rule 38 caps", "coastal dialects are voices, never the joke (rule 9)"],
    review: NONE, says: "salt wind: coconut and jhau trees, a storm-signal mast now and then, a greyer, wider sky",
  },
  {
    id: "northern_char", name: { en: "northern char lands", bn: "উত্তরের চরাঞ্চল" }, words: ["northern char", "kurigram", "gaibandha", "jamuna char", "brahmaputra char", "কুড়িগ্রাম", "গাইবান্ধা", "চরাঞ্চল", "উত্তরবঙ্গের চর"],
    far: ["river_far_bank", "field_horizon"],
    add: [
      { layer: "near", from: ["kash"], n: [2, 3], edges: true, x: [0, 1], y: [F + 380, F + 520], s: [0.9, 1.1] },
      { layer: "mid", from: ["house_char"], p: 0.5, edges: true, x: [0.04, 0.96], y: [F + 30, F + 60], s: [0.45, 0.55] },
    ],
    tint: { ground: "#e2cc98", ground2: "#cdb98a", path: "#d8c08a" }, tintK: 0.45,
    people: ["char farmer", "boatman", "woman carrying water"], dialect: "rangpuri",
    respect: ["erosion and monga (lean season) only as sourced facts, never comic (rules 28, 38)", "Rangpuri speech is a voice, never the joke (rule 9)"],
    review: NONE, says: "sand-pale ground, kash in drifts, houses on raised plinths, a wide braided river beyond",
  },
  {
    id: "rajshahi_mango", name: { en: "Rajshahi mango orchards", bn: "রাজশাহীর আমবাগান" }, words: ["rajshahi", "chapainawabganj", "mango orchard", "mango garden", "রাজশাহী", "চাঁপাইনবাবগঞ্জ", "আমবাগান", "আমের বাগান"],
    add: [
      { layer: "mid", from: ["mango"], n: [2, 4], x: [0, 1], y: [F + 0, F + 50], s: [0.5, 0.7], flip: true },
      { layer: "near", from: ["sacks"], p: 0.4, edges: true, x: [0, 1], y: [F + 240, F + 300], s: [0.8, 0.9] },
    ],
    tint: { leaf: "#3a8a3a", ground: "#d8b07a", farA: "#7a9a5a" }, tintK: 0.3,
    people: ["mango farmer", "trader", "silk weaver"], dialect: "varendri",
    respect: ["regional speech is a voice, never the joke (rule 9)", "Santal and other Barind communities only through reviewed community packs (rule 49)"],
    review: NONE, says: "rows of dark mango trees (blossom in spring, fruit in summer), dusty heat, baskets and sacks of mangoes",
  },
];
export const REGION_IDS = REGIONS.map((r) => r.id);
export const regionOf = (id: unknown): RegionOverlay | undefined => (typeof id === "string" ? REGIONS.find((r) => r.id === id.trim().toLowerCase().replace(/[\s-]+/g, "_")) : undefined);

const isAscii = (s: string) => /^[\x00-\x7f]+$/.test(s);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (t: string, w: string) => (isAscii(w) ? new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`, "i").test(t) : t.includes(w));
/** The region a few words name ("a rainy evening in Srimangal"), or undefined. Longer words win. */
export function matchRegion(text: unknown): RegionOverlay | undefined {
  const t = typeof text === "string" ? text.toLowerCase() : "";
  if (!t.trim()) return undefined;
  let best: RegionOverlay | undefined, score = 0;
  for (const r of REGIONS) { let s = 0; for (const w of r.words) if (has(t, w.toLowerCase())) s += w.length; if (s > score) { score = s; best = r; } }
  return best;
}
