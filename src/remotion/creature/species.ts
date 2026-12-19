/**
 * The CREATURE CATALOGUE (04 §1, §2, §5; MASTER §2.3): each species is a body plan plus numbers, Bangla daily life
 * first (the cow on the road, the black Bengal goat, the deshi dog, the crow on the wall, the doel, the hilsa), then
 * the wider world. A species never fixes a puppet: its `build` draws every proportion and colour from the reel's
 * seed inside the species' range, so the next reel's goat is another goat. Words in English and Bangla name each one.
 *
 * Every design is original: generic animals drawn from the face kit and body plans, robots composed from parts,
 * ghosts drawn from the folk TYPE's readable traits (04 §2.1) and no film's, show's, game's or channel's character.
 */
import { mix } from "../prop/geom";
import type { Vary } from "../prop/vary";
import type { BuildCtx, BWLook, CreatureLook, FSLook, GHLook, INLook, Q4Look, RBLook, SpeciesDef } from "./types";

const dk = (c: string, k = 0.25) => mix(c, "#000000", k);
const lt = (c: string, k = 0.3) => mix(c, "#ffffff", k);
/** scale a number by the seeded size and the young factor */
const sz = (v: Vary, ctx: BuildCtx) => v.n("size", 0.92, 1.08) * (ctx.young ? 0.6 : 1) * (Number.isFinite(ctx.size) && ctx.size > 0 ? ctx.size : 1);

// ───────────── four-legged ─────────────
type Q4Spec = Omit<Q4Look, "rig" | "main" | "dark" | "belly" | "mark" | "nose" | "hoof" | "horn" | "eyeCol" | "young" | "pattern"> & {
  coats: { main: string; belly?: string; mark?: string; pattern?: Q4Look["pattern"]; nose?: string }[];
  hoof?: string; horn?: string; eyeCols?: string[];
  /** seeded options: ear and tail kinds, horns, tusks, a collar */
  earsOf?: Q4Look["ears"][]; tailsOf?: Q4Look["tail"][]; hornsChance?: number; collarChance?: number; beardChance?: number; tuskChance?: number;
};
function q4(spec: Q4Spec): SpeciesDef["build"] {
  return (v, ctx) => {
    const k = sz(v, ctx), young = ctx.young;
    const coat = spec.coats[v.i("coat", 0, spec.coats.length - 1)];
    const main = v.main("main", [coat.main]);
    const L = spec.bodyL * k * v.n("long", 0.94, 1.06), H = spec.bodyH * k * v.n("deep", 0.92, 1.08);
    const horns = spec.hornsChance === undefined ? spec.horns : v.yes("horned", spec.hornsChance) ? spec.horns : "none";
    const look: Q4Look = {
      rig: "q4", ...spec,
      bodyL: young ? L * 0.85 : L, bodyH: H, legL: spec.legL * k * v.n("leggy", 0.94, 1.06) * (young ? 0.95 : 1), legW: spec.legW * k, neckL: spec.neckL * k * (young ? 0.7 : 1), neckW: spec.neckW * k,
      neckA: spec.neckA + v.n("neckTilt", -4, 4), headR: spec.headR * (spec.head === "trunk" ? 1 : 1.25) * k * (young ? 1.4 : 1) * v.n("headS", 0.95, 1.05),
      ears: spec.earsOf ? v.pick("ears", spec.earsOf) : spec.ears, earS: spec.earS * v.n("earS", 0.9, 1.1),
      horns: young && horns !== "antlers" ? (horns === "none" ? "none" : "nubs") : young ? "none" : horns, hornS: spec.hornS * v.n("hornS", 0.85, 1.15),
      tail: spec.tailsOf ? v.pick("tail", spec.tailsOf) : spec.tail, tailL: spec.tailL * k * v.n("tailL", 0.9, 1.1),
      pattern: coat.pattern ?? "plain",
      main, dark: dk(main, 0.3), belly: coat.belly ?? lt(main, 0.35), mark: coat.mark ?? dk(main, 0.45), nose: coat.nose ?? lt(mix(main, "#d89a8a", 0.5), 0.2),
      hoof: spec.hoof ?? "#3a2e2a", horn: spec.horn ?? "#e8dcc0", eye: young ? "big" : spec.eye, eyeCol: v.col("eyeCol", spec.eyeCols ?? ["#5a3a1a", "#3a2a1a"]),
      beard: spec.beardChance ? v.yes("beard", spec.beardChance) && !young : spec.beard, tusks: spec.tuskChance ? v.yes("tusks", spec.tuskChance) && !young : spec.tusks,
      young,
    };
    if (spec.collarChance && v.yes("collar", spec.collarChance)) { look.collar = v.col("collarCol", ["#d83a3a", "#2f6fb8", "#e8b040", "#3aa060"]); look.bell = spec.bell ?? false; }
    return look;
  };
}

// ───────────── birds ─────────────
type BWSpec = Omit<BWLook, "rig" | "young" | "main" | "dark" | "belly" | "head" | "wingCol" | "mark" | "neckBand"> & { coats: Partial<Pick<BWLook, "main" | "belly" | "head" | "wingCol" | "mark" | "neckBand">>[] };
function bw(spec: BWSpec): SpeciesDef["build"] {
  return (v, ctx) => {
    const k = sz(v, ctx), young = ctx.young;
    const coat = spec.coats[v.i("coat", 0, spec.coats.length - 1)];
    const main = v.main("main", [coat.main ?? "#8a8a8a"]);
    return {
      rig: "bw", ...spec,
      bodyR: spec.bodyR * k * v.n("plump", 0.94, 1.08), bodyRy: spec.bodyRy * k * v.n("round", 0.94, 1.08), legL: spec.legL * k, neckL: spec.neckL * k * (young ? 0.5 : 1), headR: spec.headR * k * (young ? 1.35 : 1),
      tilt: spec.tilt + v.n("tilt", -4, 4), beakL: spec.beakL * k * (young ? 0.7 : 1), tailL: spec.tailL * k * (young ? 0.4 : 1) * v.n("tailL", 0.9, 1.1), wingL: spec.wingL * k,
      main, dark: dk(main, 0.3), belly: coat.belly ?? main, head: coat.head ?? main, wingCol: coat.wingCol ?? dk(main, 0.12), mark: coat.mark ?? (coat.wingCol ?? dk(main, 0.12)), ...(coat.neckBand ? { neckBand: coat.neckBand } : {}),
      crest: young ? "none" : spec.crest, wattle: young ? false : spec.wattle, eye: young ? "big" : spec.eye, young,
    } as BWLook;
  };
}

// ───────────── fish and serpents ─────────────
type FSSpec = Omit<FSLook, "rig" | "young" | "main" | "back" | "belly" | "fin" | "mark"> & { coats: Partial<Pick<FSLook, "main" | "back" | "belly" | "fin" | "mark" | "pattern">>[] };
function fs(spec: FSSpec): SpeciesDef["build"] {
  return (v, ctx) => {
    const k = sz(v, ctx), young = ctx.young;
    const coat = spec.coats[v.i("coat", 0, spec.coats.length - 1)];
    const main = v.main("main", [coat.main ?? "#8a9aa8"]);
    const hood = spec.hood || /cobra|গোখরা|কেউটে|ফণা|hood/i.test(ctx.words);
    const thick = /python|অজগর/i.test(ctx.words) ? 1.8 : 1;
    return {
      rig: "fs", ...spec,
      len: spec.len * k * v.n("len", 0.92, 1.08) * (thick > 1 ? 1.3 : 1), depth: spec.depth * k * v.n("depth", 0.9, 1.1) * thick,
      main, back: coat.back ?? dk(main, 0.2), belly: coat.belly ?? lt(main, 0.4), fin: coat.fin ?? dk(main, 0.1), mark: coat.mark ?? dk(main, 0.4),
      pattern: coat.pattern ?? spec.pattern, hood, young, eye: young ? "big" : spec.eye,
    } as FSLook;
  };
}

// ───────────── insects, robots, ghosts ─────────────
function ins(spec: Omit<INLook, "rig" | "young" | "main" | "stripes" | "spots" | "wingShape" | "wingCol2"> & { mains: string[]; wing2s?: string[] }): SpeciesDef["build"] {
  return (v, ctx) => ({ rig: "in", ...spec, len: spec.len * sz(v, ctx), main: v.main("main", spec.mains), wingCol2: v.col("wing2", spec.wing2s ?? [spec.wingCol]), stripes: v.i("stripes", 3, 4), spots: v.i("spots", 2, 4), wingShape: v.n("wingShape", 0.85, 1.15), young: ctx.young, ...(spec.form === "butterfly" ? { wingCol: v.col("wing", ["#f08a2a", "#f2c230", "#2f8ad0", "#e05a9a", "#7ac83a", "#f4f1ea"]) } : {}) } as INLook);
}
const ROBOT_PAINT = ["#d8dce4", "#e8b040", "#3a8ad0", "#e05a4a", "#5ab07a", "#f4f1ea", "#8a6ac8", "#f08a2a"];
const robot: SpeciesDef["build"] = (v, ctx) => {
  const k = sz(v, ctx);
  const main = v.main("main", ROBOT_PAINT);
  const look: RBLook = {
    rig: "rb", chassis: v.pick("chassis", ["box", "round", "capsule", "can"] as const), head: v.pick("head", ["dome", "box", "screen", "none", "box"] as const),
    eyes: v.pick("eyes", ["led2", "visor", "lens", "led2"] as const), antenna: v.i("antenna", 0, 2), arms: v.pick("arms", ["claw", "noodle", "none", "claw"] as const),
    move: v.pick("move", ["wheels", "tread", "legs", "hover"] as const), w: 150 * k * v.n("wide", 0.85, 1.2), h: 160 * k * v.n("tall", 0.8, 1.3), headS: v.n("headS", 0.75, 1.05),
    main, trim: v.col("trim", ["#8a8e98", "#5a5e68", "#c8ccd4", "#3a3d48"]), dark: "#3a3d48", light: v.col("light", ["#5ae0ff", "#7aff8a", "#ffd84a", "#ff7a9a"]), screen: "#1a2a3a",
    rivets: v.yes("rivets", 0.5), chest: v.pick("chest", ["light", "dial", "grill", "none"] as const), eye: "led", eyeCol: "#7ae8ff", young: ctx.young,
  };
  look.eyeCol = look.light;
  if (look.eyes === "screen" || look.head === "screen") look.eyes = "screen";
  if (look.head === "none" && look.eyes === "screen") look.eyes = "led2";
  return look;
};
function ghost(spec: Omit<GHLook, "rig" | "young" | "main" | "shade" | "glow" | "count" | "eye" | "eyeCol"> & { mains: string[]; glows: string[] }): SpeciesDef["build"] {
  return (v, ctx) => {
    const k = sz(v, ctx);
    const main = v.main("main", spec.mains);
    return { rig: "gh", ...spec, h: spec.h * k, w: spec.w * k, neckL: spec.neckL * k * v.n("neck", 0.9, 1.2), main, shade: dk(main, 0.15), glow: v.col("glow", spec.glows), count: v.i("count", 3, 5), eye: "round", eyeCol: "#1d1b2e", ragged: spec.ragged + ctx.spooky * 0.6, young: ctx.young } as GHLook;
  };
}

const Q4G = ["idle", "walk", "trot", "run", "sit", "lie"] as const;
const Q4S = ["back", "neck", "mouth", "head", "hold", "lap", "tail", "feet"] as const;
const RIDE = ["ride", "ride2"] as const;
const BWG = ["idle", "walk", "hop", "peck", "perch", "flap", "glide"] as const;
const BWS = ["feet", "back", "head", "mouth", "hold", "tail", "lap"] as const;

const COW_COATS: Q4Spec["coats"] = [
  { main: "#f1ece0", mark: "#8a8a8a", pattern: "plain", nose: "#d8a8a0" }, { main: "#9a5a2e" }, { main: "#a2502a", belly: "#c8885a" },
  { main: "#f1ece0", mark: "#3a3232", pattern: "patches", nose: "#d8a8a0" }, { main: "#c8b8a0", mark: "#7a5a3a", pattern: "patches" }, { main: "#5a3a2a" },
];

export const SPECIES: SpeciesDef[] = [
  // ── four-legged (Q4)
  { id: "cow", name: { en: "cow", bn: "গরু" }, aka: ["cows", "cattle", "bull", "ox", "calf", "গাভী", "গাই", "ষাঁড়", "বলদ", "বাছুর"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "large", sockets: [...RIDE, ...Q4S], says: "a Bangla village cow with a hump and short horns", tags: ["farm", "bangla", "eid"],
    build: q4({ bodyL: 330, bodyH: 150, legL: 150, legW: 30, neckL: 55, neckW: 72, neckA: 22, headR: 52, head: "muzzle", snoutL: 0.25, ears: "side", earS: 1, horns: "short", hornS: 1, tail: "tuft", tailL: 150, feet: "hoof", hump: 0.28, dewlap: true, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: COW_COATS, hornsChance: 0.85, collarChance: 0.35, bell: true }) },
  { id: "buffalo", name: { en: "water buffalo", bn: "মহিষ" }, aka: ["buffalo", "buffaloes", "মোষ"], plan: "Q4", gaits: [...Q4G, "swim"], gait: "idle", speech: "jaw", voice: "large", sockets: [...RIDE, ...Q4S], says: "a heavy dark water buffalo with wide crescent horns", tags: ["farm", "bangla", "water"],
    build: q4({ bodyL: 360, bodyH: 175, legL: 135, legW: 36, neckL: 35, neckW: 88, neckA: 10, headR: 55, head: "muzzle", snoutL: 0.3, ears: "side", earS: 0.9, horns: "crescent", hornS: 1.1, tail: "tuft", tailL: 140, feet: "hoof", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: [{ main: "#3a3a42", nose: "#5a5a62" }, { main: "#4a4448", nose: "#6a6268" }, { main: "#2e2c34", nose: "#4a4a52" }], horn: "#5a5248" }) },
  { id: "goat", name: { en: "goat", bn: "ছাগল" }, aka: ["goats", "billy goat", "nanny goat", "black bengal goat", "পাঁঠা", "খাসি", "ছাগী", "ছাগলছানা"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "small", sockets: [...Q4S, "ride"], says: "a goat, often a black Bengal goat", tags: ["farm", "bangla", "eid"],
    build: q4({ bodyL: 200, bodyH: 92, legL: 112, legW: 17, neckL: 55, neckW: 40, neckA: 45, headR: 34, head: "muzzle", snoutL: 0.45, ears: "floppy", earS: 1, horns: "goat", hornS: 0.9, tail: "short", tailL: 40, feet: "hoof", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: [{ main: "#2a2628", nose: "#3a3436", belly: "#3a3436" }, { main: "#2a2628", nose: "#3a3436", belly: "#3a3436" }, { main: "#8a5a32" }, { main: "#f0ebe0", nose: "#d8b0a8" }, { main: "#f0ebe0", mark: "#6a4a30", pattern: "patches", nose: "#d8b0a8" }], earsOf: ["floppy", "floppy", "side"], hornsChance: 0.7, beardChance: 0.4, collarChance: 0.25, eyeCols: ["#c8a040", "#a8803a"] }) },
  { id: "dog", name: { en: "dog", bn: "কুকুর" }, aka: ["dogs", "puppy", "pup", "street dog", "deshi dog", "কুত্তা", "কুকুরছানা"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "small", sockets: [...Q4S], says: "a deshi street dog, tan, black or patched", tags: ["pet", "bangla", "street"],
    build: q4({ bodyL: 210, bodyH: 88, legL: 118, legW: 18, neckL: 40, neckW: 42, neckA: 38, headR: 38, head: "snout", snoutL: 0.5, ears: "pointed", earS: 0.85, horns: "none", hornS: 1, tail: "curl", tailL: 80, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: [{ main: "#c8904a", nose: "#2a2224" }, { main: "#d8a868", belly: "#f0e0c0", nose: "#2a2224" }, { main: "#2e2a2c", belly: "#5a5456", nose: "#1a1618" }, { main: "#f0ebe0", mark: "#8a5a32", pattern: "patches", nose: "#2a2224" }, { main: "#8a5a32", mark: "#f0e8d8", pattern: "socks", nose: "#2a2224" }], earsOf: ["pointed", "pointed", "floppy"], tailsOf: ["curl", "curl", "bushy"], collarChance: 0.3 }) },
  { id: "cat", name: { en: "cat", bn: "বিড়াল" }, aka: ["cats", "kitten", "kitty", "pussy cat", "বেড়াল", "মেকুর", "পুষি", "বিড়ালছানা"], plan: "Q4", gaits: [...Q4G], gait: "sit", speech: "jaw", voice: "small", sockets: [...Q4S], says: "a house cat: tabby, grey, black, white or calico", tags: ["pet", "bangla"],
    build: q4({ bodyL: 170, bodyH: 68, legL: 82, legW: 14, neckL: 16, neckW: 36, neckA: 40, headR: 36, head: "flat", snoutL: 0, ears: "pointed", earS: 0.9, horns: "none", hornS: 1, tail: "thin", tailL: 150, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: true, beard: false, wings: "none", eye: "almond", coats: [{ main: "#e8963a", mark: "#b8602a", pattern: "stripes", belly: "#f6dcb0", nose: "#e88a8a" }, { main: "#8a8e98", mark: "#5a5e68", pattern: "stripes", belly: "#d8dce0", nose: "#e88a8a" }, { main: "#2a2628", belly: "#3a3638", nose: "#4a3a3a" }, { main: "#f4f0e8", nose: "#f0a0a8" }, { main: "#f4f0e8", mark: "#e8963a", pattern: "patches", nose: "#f0a0a8" }], eyeCols: ["#8ac83a", "#e8c030", "#5ab0d8"], collarChance: 0.2 }) },
  { id: "tiger", name: { en: "Bengal tiger", bn: "বাঘ" }, aka: ["tiger", "tigers", "royal bengal tiger", "tiger cub", "রয়েল বেঙ্গল", "বাঘের বাচ্চা", "বাঘিনী"], plan: "Q4", gaits: [...Q4G, "swim"], gait: "walk", speech: "jaw", voice: "large", sockets: [...Q4S], says: "a Royal Bengal tiger of the Sundarbans", tags: ["wild", "bangla", "sundarbans", "predator"],
    build: q4({ bodyL: 360, bodyH: 138, legL: 148, legW: 34, neckL: 28, neckW: 78, neckA: 22, headR: 62, head: "flat", snoutL: 0, ears: "round", earS: 0.85, horns: "none", hornS: 1, tail: "thin", tailL: 220, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: true, beard: false, wings: "none", eye: "almond", coats: [{ main: "#e8862a", mark: "#2a1e1a", pattern: "stripes", belly: "#f6ecd8", nose: "#d8807a" }, { main: "#f0942e", mark: "#2a1e1a", pattern: "stripes", belly: "#fbf2e0", nose: "#d8807a" }], eyeCols: ["#e8b030", "#d89a2a"] }) },
  { id: "elephant", name: { en: "elephant", bn: "হাতি" }, aka: ["elephants", "baby elephant", "হস্তী", "হাতির বাচ্চা"], plan: "Q4", gaits: ["idle", "walk", "trot", "sit", "lie", "swim"], gait: "idle", speech: "jaw", voice: "large", sockets: [...RIDE, ...Q4S], says: "a grey Asian elephant with big ears and a curling trunk", tags: ["wild", "bangla", "ride"],
    build: q4({ bodyL: 420, bodyH: 250, legL: 165, legW: 62, neckL: 5, neckW: 130, neckA: 10, headR: 95, head: "trunk", snoutL: 0, ears: "big", earS: 1, horns: "none", hornS: 1, tail: "rope", tailL: 130, feet: "pad", hump: 0.08, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: [{ main: "#8e8e96" }, { main: "#9a9298" }, { main: "#848a92" }], tuskChance: 0.5 }) },
  { id: "horse", name: { en: "horse", bn: "ঘোড়া" }, aka: ["horses", "pony", "foal", "mare", "stallion", "ঘোটক", "টাট্টু"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "large", sockets: [...RIDE, ...Q4S], says: "a horse with a mane and a long tail", tags: ["farm", "ride", "history"],
    build: q4({ bodyL: 320, bodyH: 122, legL: 205, legW: 26, neckL: 115, neckW: 60, neckA: 55, headR: 42, head: "long", snoutL: 0.5, ears: "long", earS: 0.65, horns: "none", hornS: 1, tail: "horse", tailL: 190, feet: "hoof", hump: 0, dewlap: false, mane: true, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: [{ main: "#7a4a2a", nose: "#6a3a22" }, { main: "#a2582a", nose: "#8a4a22" }, { main: "#e8e4dc", nose: "#c8b8b0" }, { main: "#2e2a2c", nose: "#3a3436" }, { main: "#b8a890", nose: "#a89880" }] }) },
  { id: "deer", name: { en: "spotted deer", bn: "হরিণ" }, aka: ["deer", "chital", "fawn", "doe", "stag", "চিত্রা হরিণ", "হরিণছানা", "মায়া হরিণ"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "small", sockets: [...Q4S], says: "a spotted deer of the Sundarbans", tags: ["wild", "bangla", "sundarbans"],
    build: q4({ bodyL: 240, bodyH: 92, legL: 168, legW: 15, neckL: 80, neckW: 38, neckA: 55, headR: 34, head: "long", snoutL: 0.3, ears: "long", earS: 0.9, horns: "antlers", hornS: 0.9, tail: "short", tailL: 30, feet: "hoof", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "round", coats: [{ main: "#c07a3a", mark: "#f6ecd8", pattern: "spots", belly: "#f4e6cc", nose: "#3a2a24" }, { main: "#b46e34", mark: "#f6ecd8", pattern: "spots", belly: "#f4e6cc", nose: "#3a2a24" }], hornsChance: 0.5 }) },
  { id: "fox", name: { en: "fox", bn: "খেঁকশিয়াল" }, aka: ["foxes", "vixen", "red fox", "খ্যাঁকশিয়াল"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "small", sockets: [...Q4S], says: "a clever orange fox with a bushy tail", tags: ["wild", "fable"],
    build: q4({ bodyL: 195, bodyH: 72, legL: 96, legW: 15, neckL: 32, neckW: 34, neckA: 35, headR: 34, head: "snout", snoutL: 0.75, ears: "pointed", earS: 1.15, horns: "none", hornS: 1, tail: "bushy", tailL: 160, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: true, beard: false, wings: "none", eye: "almond", coats: [{ main: "#d8702a", belly: "#f6ecd8", mark: "#2a2224", pattern: "socks", nose: "#2a2224" }, { main: "#c8602a", belly: "#f6ecd8", mark: "#3a2a24", pattern: "socks", nose: "#2a2224" }], eyeCols: ["#d8a030"] }) },
  { id: "jackal", name: { en: "jackal", bn: "শিয়াল" }, aka: ["jackals", "শেয়াল", "পণ্ডিত শিয়াল"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "small", sockets: [...Q4S], says: "a golden jackal, the clever one of Bangla fables", tags: ["wild", "fable", "bangla"],
    build: q4({ bodyL: 205, bodyH: 76, legL: 108, legW: 15, neckL: 34, neckW: 36, neckA: 35, headR: 34, head: "snout", snoutL: 0.65, ears: "pointed", earS: 1.05, horns: "none", hornS: 1, tail: "bushy", tailL: 120, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: true, beard: false, wings: "none", eye: "almond", coats: [{ main: "#b8945a", belly: "#ecdcc0", nose: "#2a2224" }, { main: "#a88a5a", belly: "#e8d8b8", mark: "#4a3a2a", pattern: "plain", nose: "#2a2224" }], eyeCols: ["#c89a30"] }) },
  { id: "mouse", name: { en: "mouse", bn: "ইঁদুর" }, aka: ["mice", "rat", "rats", "ইদুর", "নেংটি ইঁদুর", "মুষিক"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "tiny", sockets: [...Q4S], says: "a small mouse with round ears", tags: ["house", "fable"],
    build: q4({ bodyL: 72, bodyH: 42, legL: 18, legW: 8, neckL: 4, neckW: 26, neckA: 20, headR: 22, head: "pointy", snoutL: 0.45, ears: "round", earS: 1.45, horns: "none", hornS: 1, tail: "mouse", tailL: 90, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: true, beard: false, wings: "none", eye: "big", coats: [{ main: "#9a9aa2", belly: "#d8d8dc" }, { main: "#9a7a5a", belly: "#e0d0b8" }, { main: "#ecebe6", belly: "#f8f6f0" }], eyeCols: ["#1d1b2e"] }) },
  { id: "robot_dog", name: { en: "robot dog", bn: "রোবট কুকুর" }, aka: ["robodog", "robot puppy", "mechanical dog"], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "robot", sockets: [...Q4S], says: "an original metal robot dog with a glowing eye", tags: ["robot", "future"],
    build: (v, ctx) => ({ ...q4({ bodyL: 200, bodyH: 82, legL: 112, legW: 18, neckL: 30, neckW: 40, neckA: 35, headR: 38, head: "snout", snoutL: 0.4, ears: "pointed", earS: 0.85, horns: "none", hornS: 1, tail: "thin", tailL: 70, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "none", eye: "led", coats: [{ main: "#c8ccd4", mark: "#5ae0ff", pattern: "panel", nose: "#3a3d48" }, { main: "#e8b040", mark: "#7aff8a", pattern: "panel", nose: "#3a3d48" }, { main: "#3a8ad0", mark: "#ffd84a", pattern: "panel", nose: "#3a3d48" }], eyeCols: ["#5ae0ff", "#7aff8a"] })(v, ctx), metal: true } as Q4Look) },
  // ── birds and winged (BW)
  { id: "crow", name: { en: "house crow", bn: "কাক" }, aka: ["crow", "crows", "পাতিকাক", "দাঁড়কাক", "raven"], plan: "BW", gaits: [...BWG], gait: "idle", speech: "beak", voice: "small", sockets: [...BWS], says: "a house crow with a grey collar", tags: ["bird", "bangla", "city"],
    build: bw({ bodyR: 42, bodyRy: 30, legL: 30, neckL: 0, headR: 22, tilt: -22, beak: "cone", beakL: 27, tail: "long", tailL: 50, wing: "feather", wingL: 70, crest: "none", wattle: false, front: false, beakCol: "#2a2a30", legCol: "#2a2a30", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#2a2a30", neckBand: "#8a8a92", head: "#2a2a30" }, { main: "#26262c", neckBand: "#7a7a84" }] }) },
  { id: "myna", name: { en: "common myna", bn: "শালিক" }, aka: ["myna", "mynah", "ময়না", "শালিক পাখি"], plan: "BW", gaits: [...BWG], gait: "walk", speech: "beak", voice: "tiny", sockets: [...BWS], says: "a brown myna with a black head and a yellow eye patch", tags: ["bird", "bangla"],
    build: bw({ bodyR: 36, bodyRy: 27, legL: 28, neckL: 0, headR: 19, tilt: -18, beak: "cone", beakL: 18, tail: "short", tailL: 30, wing: "feather", wingL: 56, crest: "none", wattle: false, front: false, beakCol: "#f2c230", legCol: "#e8b030", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#7a4a30", head: "#22222a", mark: "#f2c230", wingCol: "#5a3424" }, { main: "#6a4230", head: "#22222a", mark: "#f2c230", wingCol: "#4a2e22" }] }) },
  { id: "doel", name: { en: "magpie robin", bn: "দোয়েল" }, aka: ["doel", "oriental magpie robin", "magpie-robin", "দোয়েল পাখি"], plan: "BW", gaits: [...BWG], gait: "perch", speech: "beak", voice: "tiny", sockets: [...BWS], says: "the doel, Bangladesh's national bird: black and white with a cocked tail", tags: ["bird", "bangla", "national"],
    build: bw({ bodyR: 32, bodyRy: 22, legL: 26, neckL: 0, headR: 17, tilt: -14, beak: "thin", beakL: 16, tail: "cocked", tailL: 52, wing: "feather", wingL: 48, crest: "none", wattle: false, front: false, beakCol: "#1d1b22", legCol: "#3a3a44", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#22232a", belly: "#f4f2ea", head: "#22232a", wingCol: "#22232a", mark: "#f4f2ea" }] }) },
  { id: "owl", name: { en: "owl", bn: "পেঁচা" }, aka: ["owls", "owlet", "প্যাঁচা", "পেচা", "লক্ষ্মীপেঁচা", "হুতোম পেঁচা"], plan: "BW", gaits: [...BWG], gait: "perch", speech: "beak", voice: "small", sockets: [...BWS], says: "an owl with a face disc and big forward eyes", tags: ["bird", "night"],
    build: bw({ bodyR: 46, bodyRy: 50, legL: 14, neckL: 0, headR: 36, tilt: -72, beak: "hook", beakL: 14, tail: "short", tailL: 24, wing: "feather", wingL: 70, crest: "none", wattle: false, front: true, beakCol: "#d8b070", legCol: "#c8a060", eye: "big", eyeCol: "#f2b830", swims: false, bat: false, coats: [{ main: "#8a6a4a", belly: "#e8dcc0", head: "#8a6a4a", wingCol: "#6a4e34" }, { main: "#d8c8a8", belly: "#fbf6ea", head: "#e8d8b8", wingCol: "#b89a70" }, { main: "#7a7266", belly: "#d8d0c0", head: "#7a7266", wingCol: "#5a5448" }] }) },
  { id: "kingfisher", name: { en: "kingfisher", bn: "মাছরাঙা" }, aka: ["kingfishers", "white-throated kingfisher", "মাছরাঙা পাখি"], plan: "BW", gaits: [...BWG], gait: "perch", speech: "beak", voice: "tiny", sockets: [...BWS], says: "a kingfisher: blue wings, a brown head and a big red beak", tags: ["bird", "bangla", "water"],
    build: bw({ bodyR: 32, bodyRy: 24, legL: 12, neckL: 0, headR: 22, tilt: -26, beak: "dagger", beakL: 40, tail: "short", tailL: 26, wing: "feather", wingL: 50, crest: "none", wattle: false, front: false, beakCol: "#d8402a", legCol: "#d8402a", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#7a3a22", belly: "#7a3a22", head: "#7a3a22", wingCol: "#2a8ad0", mark: "#4ab8f0", neckBand: "#f4f2ea" }] }) },
  { id: "hen", name: { en: "hen", bn: "মুরগি" }, aka: ["hens", "chicken", "chickens", "chick", "rooster", "মোরগ", "মুরগির ছানা", "মুরগী"], plan: "BW", gaits: [...BWG], gait: "peck", speech: "beak", voice: "small", sockets: [...BWS], says: "a village hen with a red comb", tags: ["farm", "bangla", "bird"],
    build: bw({ bodyR: 62, bodyRy: 48, legL: 40, neckL: 10, headR: 24, tilt: -16, beak: "short", beakL: 15, tail: "hen", tailL: 62, wing: "feather", wingL: 70, crest: "comb", wattle: true, front: false, beakCol: "#e8b040", legCol: "#e8b040", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#a2582a", mark: "#2a3a2a", head: "#b8682e" }, { main: "#f4f0e6", mark: "#d8d0c0", head: "#f4f0e6" }, { main: "#2a2628", mark: "#3a5a3a", head: "#3a3234" }, { main: "#c8884a", mark: "#6a3a1a", head: "#d0904a" }] }) },
  { id: "duck", name: { en: "duck", bn: "হাঁস" }, aka: ["ducks", "duckling", "drake", "পাতিহাঁস", "হাঁসের ছানা", "রাজহাঁস"], plan: "BW", gaits: [...BWG, "swim"], gait: "walk", speech: "beak", voice: "small", sockets: [...BWS], says: "a village duck with an orange bill", tags: ["farm", "bangla", "bird", "water"],
    build: bw({ bodyR: 58, bodyRy: 34, legL: 22, neckL: 24, headR: 24, tilt: -6, beak: "flat", beakL: 30, tail: "short", tailL: 26, wing: "feather", wingL: 66, crest: "none", wattle: false, front: false, beakCol: "#f08a2a", legCol: "#f08a2a", eye: "dot", eyeCol: "#1d1b2e", swims: true, bat: false, coats: [{ main: "#f4f2ea", head: "#f4f2ea", wingCol: "#e4e0d4" }, { main: "#8a6a4a", head: "#3a6a4a", neckBand: "#f4f2ea", wingCol: "#6a5038", mark: "#3a5ab0" }, { main: "#a8885a", head: "#8a6a4a", wingCol: "#7a5a3a" }] }) },
  { id: "pigeon", name: { en: "pigeon", bn: "কবুতর" }, aka: ["pigeons", "dove", "doves", "পায়রা", "ঘুঘু", "পারাবত"], plan: "BW", gaits: [...BWG], gait: "walk", speech: "beak", voice: "tiny", sockets: [...BWS], says: "a grey pigeon with a shiny neck", tags: ["bird", "city"],
    build: bw({ bodyR: 44, bodyRy: 32, legL: 22, neckL: 0, headR: 20, tilt: -16, beak: "short", beakL: 12, tail: "fan", tailL: 40, wing: "feather", wingL: 62, crest: "none", wattle: false, front: false, beakCol: "#5a5a62", legCol: "#d8606a", eye: "dot", eyeCol: "#d86a2a", swims: false, bat: false, coats: [{ main: "#9aa0ae", neckBand: "#5a8a7a", wingCol: "#8a90a0", mark: "#3a3d48" }, { main: "#f4f2ea", wingCol: "#e4e0d8" }, { main: "#8a6a5a", neckBand: "#7a5a8a", wingCol: "#7a5a4a" }] }) },
  { id: "parrot", name: { en: "parrot", bn: "টিয়া" }, aka: ["parrots", "parakeet", "তোতা", "টিয়াপাখি", "ময়না টিয়া"], plan: "BW", gaits: [...BWG], gait: "perch", speech: "beak", voice: "tiny", sockets: [...BWS], says: "a green parakeet with a red hooked beak", tags: ["bird", "pet", "bangla"],
    build: bw({ bodyR: 34, bodyRy: 26, legL: 18, neckL: 0, headR: 21, tilt: -40, beak: "hook", beakL: 20, tail: "long", tailL: 70, wing: "feather", wingL: 54, crest: "none", wattle: false, front: false, beakCol: "#d8302a", legCol: "#9a8a7a", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#3ab04a", wingCol: "#2a9038", head: "#4ac05a", neckBand: "#e05a7a" }, { main: "#4ab858", wingCol: "#2f9a40" }] }) },
  { id: "tailorbird", name: { en: "tailorbird", bn: "টুনটুনি" }, aka: ["tuntuni", "tiny bird", "little bird", "sparrow", "চড়ুই", "ছোট পাখি", "পাখি", "bird", "birds"], plan: "BW", gaits: [...BWG], gait: "hop", speech: "beak", voice: "tiny", sockets: [...BWS], says: "a tiny olive tailorbird with a rusty cap and a cocked tail", tags: ["bird", "bangla", "fable"],
    build: bw({ bodyR: 24, bodyRy: 18, legL: 18, neckL: 0, headR: 15, tilt: -20, beak: "thin", beakL: 14, tail: "cocked", tailL: 34, wing: "feather", wingL: 36, crest: "none", wattle: false, front: false, beakCol: "#3a3434", legCol: "#d8a88a", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: false, coats: [{ main: "#8aa040", belly: "#f0ead0", head: "#c8682a", wingCol: "#6a8030" }, { main: "#9a8a6a", belly: "#efe6d4", head: "#8a6a4a", wingCol: "#7a6a4a" }] }) },
  { id: "bat", name: { en: "bat", bn: "বাদুড়" }, aka: ["bats", "fruit bat", "flying fox", "চামচিকা", "বাদুর"], plan: "BW", gaits: ["idle", "flap", "glide", "perch"], gait: "flap", speech: "jaw", voice: "tiny", sockets: ["feet", "head", "mouth", "hold"], says: "a fruit bat that hangs upside down to rest", tags: ["night", "wild"], care: "cricket",
    build: bw({ bodyR: 26, bodyRy: 22, legL: 10, neckL: 0, headR: 18, tilt: -30, beak: "none", beakL: 0, tail: "none", tailL: 0, wing: "membrane", wingL: 72, crest: "ears", wattle: false, front: false, beakCol: "#4a3a3a", legCol: "#3a2e2e", eye: "dot", eyeCol: "#1d1b2e", swims: false, bat: true, coats: [{ main: "#5a4238", head: "#6a4e40", wingCol: "#3a2e2e" }, { main: "#4a3a3a", head: "#5a4646", wingCol: "#2e2626" }] }) },
  { id: "dragon", name: { en: "little dragon", bn: "ড্রাগন" }, aka: ["dragon", "dragons", "baby dragon", "wyvern", "ছোট ড্রাগন"], plan: "BW", gaits: ["idle", "walk", "run", "sit", "lie", "flap", "glide"], gait: "idle", speech: "jaw", voice: "medium", sockets: [...RIDE, ...Q4S], says: "a friendly little dragon with bat wings (an original design)", tags: ["fantasy", "kids"],
    build: q4({ bodyL: 250, bodyH: 105, legL: 90, legW: 24, neckL: 80, neckW: 44, neckA: 45, headR: 46, head: "snout", snoutL: 0.45, ears: "pointed", earS: 0.55, horns: "dragon", hornS: 1, tail: "spade", tailL: 230, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: false, beard: false, wings: "membrane", eye: "big", coats: [{ main: "#4ab07a", belly: "#f2d880", mark: "#e86a5a" }, { main: "#5a8ad8", belly: "#f4e6a0", mark: "#f2b830" }, { main: "#9a6ac8", belly: "#f6e4b8", mark: "#4ac8b8" }, { main: "#e8863a", belly: "#f8e8b0", mark: "#5a6ad8" }], horn: "#f4ecd0", eyeCols: ["#e8b030", "#7ac8f0"] }) },
  // ── fish and serpents (FS)
  { id: "rui", name: { en: "rui fish", bn: "রুই মাছ" }, aka: ["rui", "rohu", "carp", "fish", "fishes", "রুই", "মাছ", "কাতলা", "মৃগেল"], plan: "FS", gaits: ["idle", "swim"], gait: "swim", speech: "jaw", voice: "small", sockets: ["mouth", "head", "back", "hold", "tail", "feet"], says: "a rui (rohu) fish with big scales and reddish fins", tags: ["fish", "bangla", "food"],
    build: fs({ form: "fish", len: 230, depth: 78, segs: 12, tailFin: "fork", dorsal: "soft", hood: false, legs: false, eye: "round", eyeCol: "#c8a040", pattern: "scales", coats: [{ main: "#a8b0b8", back: "#6a7480", belly: "#ecece4", fin: "#c86a5a" }, { main: "#b0aca0", back: "#7a7468", belly: "#eeeadc", fin: "#c8785a" }] }) },
  { id: "ilish", name: { en: "hilsa", bn: "ইলিশ" }, aka: ["ilish", "hilsa fish", "ইলিশ মাছ", "জাটকা"], plan: "FS", gaits: ["idle", "swim"], gait: "swim", speech: "jaw", voice: "small", sockets: ["mouth", "head", "back", "hold", "tail", "feet"], says: "a silver hilsa, the national fish", tags: ["fish", "bangla", "food", "national"],
    build: fs({ form: "fish", len: 220, depth: 84, segs: 12, tailFin: "fork", dorsal: "soft", hood: false, legs: false, eye: "round", eyeCol: "#e0c060", pattern: "sheen", coats: [{ main: "#d4dae2", back: "#8a96a8", belly: "#f6f8fa", fin: "#c4cad4" }, { main: "#d8dce6", back: "#9a92b0", belly: "#f8f8fc", fin: "#c8ccd8" }] }) },
  { id: "dolphin", name: { en: "river dolphin", bn: "শুশুক" }, aka: ["dolphin", "dolphins", "porpoise", "ডলফিন"], plan: "FS", gaits: ["idle", "swim", "leap"], gait: "swim", speech: "jaw", voice: "medium", sockets: ["mouth", "head", "back", "hold", "tail", "feet"], says: "a smiling grey dolphin", tags: ["water", "wild", "bangla"],
    build: fs({ form: "dolphin", len: 320, depth: 92, segs: 12, tailFin: "fluke", dorsal: "fin", hood: false, legs: false, eye: "round", eyeCol: "#3a2a1a", pattern: "plain", coats: [{ main: "#8a9aaa", back: "#6a7a8a", belly: "#dfe6ec", fin: "#7a8a9a" }, { main: "#9aa0b0", back: "#7a8090", belly: "#e8e4ec", fin: "#8a8e9e" }] }) },
  { id: "crocodile", name: { en: "crocodile", bn: "কুমির" }, aka: ["crocodiles", "croc", "alligator", "gharial", "কুমীর", "ঘড়িয়াল"], plan: "FS", gaits: ["idle", "crawl", "swim"], gait: "crawl", speech: "jaw", voice: "large", sockets: ["mouth", "head", "back", "hold", "tail", "feet", "ride"], says: "a cartoon crocodile with a long snout and blunt teeth", tags: ["water", "wild", "fable", "predator"],
    build: fs({ form: "croc", len: 560, depth: 70, segs: 16, tailFin: "taper", dorsal: "ridge", hood: false, legs: true, eye: "round", eyeCol: "#d8c040", pattern: "plain", coats: [{ main: "#5a7a3a", belly: "#c8c890" }, { main: "#4a6a3e", belly: "#c0c48a" }, { main: "#6a7a4a", belly: "#d0cc9a" }] }) },
  { id: "snake", name: { en: "snake", bn: "সাপ" }, aka: ["snakes", "serpent", "cobra", "python", "গোখরা", "কেউটে", "অজগর", "ঢোঁড়া সাপ", "সর্প"], plan: "FS", gaits: ["idle", "slither", "swim"], gait: "slither", speech: "jaw", voice: "small", sockets: ["mouth", "head", "back", "hold", "tail", "feet"], says: "a snake (a cobra raises its hood)", tags: ["wild", "bangla", "fable"],
    build: fs({ form: "snake", len: 520, depth: 34, segs: 20, tailFin: "taper", dorsal: "none", hood: false, legs: false, eye: "round", eyeCol: "#e8c030", pattern: "bands", coats: [{ main: "#5a8a3a", mark: "#3a5a2a", belly: "#d8d8a0", pattern: "diamonds" }, { main: "#8a6a3a", mark: "#4a3420", belly: "#e0d0a8", pattern: "bands" }, { main: "#3a3a3e", mark: "#e8e4d8", belly: "#5a5a60", pattern: "rings" }, { main: "#c8a040", mark: "#5a3a1a", belly: "#f0e0a8", pattern: "diamonds" }] }) },
  { id: "worm", name: { en: "earthworm", bn: "কেঁচো" }, aka: ["worm", "worms", "earthworms", "caterpillar", "শুঁয়োপোকা", "কেচো"], plan: "FS", gaits: ["idle", "crawl"], gait: "crawl", speech: "jaw", voice: "tiny", sockets: ["mouth", "head", "back", "hold", "tail", "feet"], says: "a friendly pink earthworm", tags: ["garden", "kids"],
    build: fs({ form: "worm", len: 150, depth: 17, segs: 12, tailFin: "none", dorsal: "none", hood: false, legs: false, eye: "big", eyeCol: "#1d1b2e", pattern: "rings", coats: [{ main: "#e8909a", mark: "#c86a78", belly: "#f0b0b8" }, { main: "#d8907a", mark: "#b86a5a", belly: "#ecb0a0" }] }) },
  // ── insects (IN)
  { id: "bee", name: { en: "honeybee", bn: "মৌমাছি" }, aka: ["bee", "bees", "bumblebee", "honey bee", "মৌমাছির", "ভ্রমর", "ভোমরা"], plan: "IN", gaits: ["buzz", "hover", "idle"], gait: "buzz", speech: "jaw", voice: "tiny", sockets: ["feet", "hold", "mouth", "head", "tail"], says: "a striped honeybee", tags: ["insect", "garden", "swarm"],
    build: ins({ form: "bee", len: 80, dark: "#2a2226", wingCol: "#dff2ff", glow: "#ffe45c", eye: "round", eyeCol: "#3a2a1a", mains: ["#f2c230", "#f0b428", "#f4c838"] }) },
  { id: "butterfly", name: { en: "butterfly", bn: "প্রজাপতি" }, aka: ["butterflies", "moth", "প্রজাপতির"], plan: "IN", gaits: ["flap", "hover", "idle"], gait: "flap", speech: "jaw", voice: "tiny", sockets: ["feet", "hold", "mouth", "head", "tail"], says: "a bright butterfly", tags: ["insect", "garden"],
    build: ins({ form: "butterfly", len: 90, dark: "#2a2226", wingCol: "#f08a2a", glow: "#ffe45c", eye: "dot", eyeCol: "#1d1b2e", mains: ["#2a2226"], wing2s: ["#f2c230", "#e05a9a", "#7a5ac8", "#2a2226", "#f4f1ea"] }) },
  { id: "mosquito", name: { en: "mosquito", bn: "মশা" }, aka: ["mosquitoes", "mosquitos", "gnat", "মশার"], plan: "IN", gaits: ["buzz", "hover", "idle"], gait: "buzz", speech: "jaw", voice: "tiny", sockets: ["feet", "hold", "mouth", "head", "tail"], says: "a thin striped mosquito (cartoon, never gross)", tags: ["insect", "health", "swarm"],
    build: ins({ form: "mosquito", len: 70, dark: "#2a2a32", wingCol: "#e8f0f8", glow: "#ffe45c", eye: "dot", eyeCol: "#1d1b2e", mains: ["#5a5a64", "#4a4a54"] }) },
  { id: "ant", name: { en: "ant", bn: "পিঁপড়া" }, aka: ["ants", "পিঁপড়ে", "পিপড়া", "পিপঁড়া", "লাল পিঁপড়া"], plan: "IN", gaits: ["idle", "crawl"], gait: "crawl", speech: "jaw", voice: "tiny", sockets: ["feet", "hold", "mouth", "head", "back", "tail"], says: "a busy ant", tags: ["insect", "fable", "column"],
    build: ins({ form: "ant", len: 60, dark: "#2a1e1a", wingCol: "#e8f0f8", glow: "#ffe45c", eye: "dot", eyeCol: "#1d1b2e", mains: ["#8a2a1a", "#2a2226", "#a2402a"] }) },
  { id: "firefly", name: { en: "firefly", bn: "জোনাকি" }, aka: ["fireflies", "glow worm", "lightning bug", "জোনাকি পোকা", "জোনাকির"], plan: "IN", gaits: ["hover", "buzz", "idle"], gait: "hover", speech: "jaw", voice: "tiny", sockets: ["feet", "hold", "mouth", "head", "tail"], says: "a firefly with a glowing tail", tags: ["insect", "night", "swarm"],
    build: ins({ form: "firefly", len: 60, dark: "#2a2226", wingCol: "#e8f0f8", glow: "#d8ff5a", eye: "dot", eyeCol: "#1d1b2e", mains: ["#4a3a2a", "#3a3228"], wing2s: ["#e8863a", "#d8602a"] }) },
  // ── robots (RB)
  { id: "robot", name: { en: "robot", bn: "রোবট" }, aka: ["robots", "bot", "droid", "machine man", "রোবো", "যন্ত্রমানব"], plan: "RB", gaits: ["idle", "roll", "walk", "hover"], gait: "idle", speech: "screen", voice: "robot", sockets: ["feet", "head", "mouth", "hold", "back", "lap"], says: "an original robot composed from parts", tags: ["robot", "future", "kids"],
    build: robot },
  // ── ghosts (GH)
  { id: "sheet_ghost", name: { en: "ghost", bn: "ভূত" }, aka: ["ghost", "ghosts", "bhoot", "bhut", "spirit", "spook", "sheet ghost", "ভূতের", "ভুত", "মামদো ভূত"], plan: "GH", gaits: ["float", "drift", "idle"], gait: "float", speech: "hole", voice: "ghost", sockets: ["feet", "head", "mouth", "hold"], says: "a sheet ghost (comic first)", tags: ["ghost", "bangla", "horror_comic"],
    build: ghost({ form: "sheet", h: 380, w: 250, neckL: 0, arms: 2, hair: "#1d1b22", mains: ["#f4f2ec", "#eef0f6", "#f6f0e6"], glows: ["#7ae8ff", "#b8ff7a"], ragged: 0.1 }) },
  { id: "tree_ghost", name: { en: "long-necked tree ghost", bn: "গেছো ভূত" }, aka: ["petni", "pretni", "petnee", "tree ghost", "long neck ghost", "long-necked ghost", "long neck", "long necked", "bendy neck", "stretchy neck", "পেত্নী", "পেত্নি", "শাকচুন্নি", "শাঁকচুন্নি", "গেছো পেত্নী", "লম্বা গলার ভূত"], plan: "GH", gaits: ["float", "drift", "stretch", "idle"], gait: "float", speech: "hole", voice: "ghost", sockets: ["feet", "head", "mouth", "hold"], says: "a tall wispy tree ghost with a stretching neck and long hair (an original design of the folk type)", tags: ["ghost", "bangla", "folk", "horror_comic"],
    build: ghost({ form: "tree", h: 560, w: 230, neckL: 110, arms: 2, hair: "#1d1b22", mains: ["#e8eaee", "#e4ece8", "#ecebe4"], glows: ["#ff7a5a", "#ffd84a"], ragged: 0.2 }) },
  { id: "fish_ghost", name: { en: "fish-loving ghost", bn: "মেছো ভূত" }, aka: ["mechho bhoot", "mecho bhoot", "fish ghost", "মেছো ভুত", "মেছোভূত"], plan: "GH", gaits: ["float", "drift", "idle"], gait: "float", speech: "hole", voice: "ghost", sockets: ["feet", "head", "mouth", "hold"], says: "a skinny ghost who loves fish, grinning with a fish in hand (an original design of the folk type)", tags: ["ghost", "bangla", "folk", "horror_comic"],
    build: ghost({ form: "fish", h: 420, w: 190, neckL: 0, arms: 2, hair: "#2a2a24", mains: ["#c8dcc8", "#d0e0d0", "#c4d8cc"], glows: ["#b8ff7a", "#7ae8ff"], ragged: 0.15 }) },
  { id: "wisp", name: { en: "will-o'-the-wisp", bn: "আলেয়া" }, aka: ["will o the wisp", "will-o-the-wisp", "wisps", "aleya", "marsh light", "marsh lights", "ghost lights", "আলেয়ার আলো"], plan: "GH", gaits: ["drift", "float"], gait: "drift", speech: "none", voice: "ghost", sockets: ["head", "hold"], says: "aleya: marsh lights drifting over a beel at night", tags: ["ghost", "bangla", "folk", "night"],
    build: ghost({ form: "wisp", h: 260, w: 260, neckL: 0, arms: 0, hair: "#000000", mains: ["#9affd8", "#d8ff7a", "#7ae8ff"], glows: ["#ffe45c", "#b8ffea"], ragged: 0 }) },
];

/** A friendly small critter: what an unknown creature word draws (the AI designer may do better; this never fails). */
export const CRITTER: SpeciesDef = {
  id: "critter", name: { en: "little critter", bn: "ছোট প্রাণী" }, aka: [], plan: "Q4", gaits: [...Q4G], gait: "idle", speech: "jaw", voice: "small", sockets: [...Q4S], says: "a small friendly critter (stand-in)", tags: ["fallback"],
  build: q4({ bodyL: 120, bodyH: 70, legL: 40, legW: 14, neckL: 6, neckW: 40, neckA: 20, headR: 36, head: "snout", snoutL: 0.25, ears: "round", earS: 1.1, horns: "none", hornS: 1, tail: "bushy", tailL: 70, feet: "paw", hump: 0, dewlap: false, mane: false, tusks: false, whiskers: true, beard: false, wings: "none", eye: "big", coats: [{ main: "#c89a5a" }, { main: "#9aa8b8" }, { main: "#d88a6a" }, { main: "#8ab07a" }] }),
};

export const SPECIES_IDS = SPECIES.map((s) => s.id);
const BY_ID = new Map(SPECIES.map((s) => [s.id, s] as const));
export const speciesDef = (id: unknown): SpeciesDef | undefined => (typeof id === "string" ? BY_ID.get(id) : undefined);
export type { CreatureLook };
