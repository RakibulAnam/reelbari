import * as THREE from "three";
import { hash32, rand } from "../stage/seed";
import { fromHsl, hsl, parse } from "../stage/restyle";

/**
 * CREATURES IN TOON WORLD (MASTER items 34 and 38; research 04 §1): a cheap, solid, low-poly animal COMPOSED from
 * parameters, in three body plans from 04's codes:
 *   Q4  a quadruped (cow, goat, cat, dog, tiger, deer, horse, jackal, rabbit, mouse, elephant, camel ...)
 *   BW  a bird (hen, rooster, duck, crow, pigeon, parrot, myna, doel, owl, heron, chick ...)
 *   FS  a fish (ilish, rui, koi, catfish, a shark or a dolphin shape ...)
 * Every animal is the same few low-poly parts (a body, a head, legs, ears, horns, a snout or a beak, a tail, wings
 * or fins) whose sizes, colours and pattern come from the parameters and a seed, so two goats in one reel are two
 * goats, not one puppet twice. Nothing is copied from any film's, show's or game's character: these are plain
 * cartoon animals built from primitives, drawn in the toon world's flat-shaded materials (the world's ink pass gives
 * them the same outline as everything else).
 *
 * The 2D creature builder (src/remotion/creature) is written at the same time; it was not there to read, so this
 * file defines `CreatureLike`, the minimal shape both can agree on (a body plan, a kind word, a size, colours, a
 * pattern, part words, a seed). Any object with those fields works; unknown words fall back to the plan's defaults.
 *
 * Space: like the toon cards, the creature faces +x, stands with its feet on the floor at the origin, and a size of
 * 1 means as tall as a grown-up (6.4 world units at the 3D stage's scale). Nothing here throws.
 */
export type BodyPlan = "Q4" | "BW" | "FS";
export type CreatureLike = {
  id?: string;
  /** Q4, BW, FS (or "quadruped", "bird", "fish"); absent: from `kind`, else Q4 */
  plan?: string;
  /** what it is, in a word or two, English or Bangla ("goat", "ছাগল", "street dog") */
  kind?: string;
  seed?: number;
  /** height against a grown-up (1 = 6.4 world units): a cow about 0.75, a cat 0.18 */
  size?: number;
  color?: string;
  color2?: string;
  belly?: string;
  pattern?: "plain" | "stripes" | "spots" | "patches";
  ears?: "pointy" | "floppy" | "round" | "long" | "none";
  horns?: "none" | "short" | "long" | "crescent" | "antlers";
  tail?: "long" | "short" | "curl" | "tuft" | "bushy" | "fan" | "forked" | "none";
  snout?: "short" | "long" | "trunk" | "beak" | "bill" | "hook" | "flat";
  /** leg length against the plan's own (1), neck length, bulk 0..1 */
  legs?: number;
  neck?: number;
  heavy?: number;
  mane?: boolean;
  hump?: boolean;
  /** a hen's comb, a peacock's crest */
  comb?: boolean;
  /** whiskers (a cat, a catfish) */
  whiskers?: boolean;
};

/** what drives a creature this frame */
export type CreatureNow = {
  /** 0 standing … 1 walking or swimming at full pace */
  walk?: number;
  /** 0..1 mouth open (talking, barking, a beak open) */
  talk?: number;
  /** a bird in the air: wings beat, legs fold */
  fly?: boolean;
  /** -1..1 where it looks, sideways */
  look?: number;
};

// ───────────── recipes: what a word makes ─────────────
type Recipe = Omit<Partial<CreatureLike>, "plan"> & { plan: BodyPlan; words: RegExp; colors: string[]; patterns?: CreatureLike["pattern"][] };
const R = (plan: BodyPlan, words: RegExp, colors: string[], p: Omit<Partial<CreatureLike>, "plan"> = {}, patterns?: CreatureLike["pattern"][]): Recipe => ({ ...p, plan, words, colors, patterns });
/** Bangladesh first (04 §1.1–1.2), then a few world animals; every row is a plain description, not a design */
export const CREATURE_RECIPES: Record<string, Recipe> = {
  // (a cow: a long face and horns that show; a short snout on a round head reads as a bear)
  cow: R("Q4", /\b(cows?|calf|bull|cattle)\b|গরু|গাভী|বাছুর/i, ["#f4f1ea", "#a8653a", "#7a4a2a", "#d9c7a6"], { size: 0.72, heavy: 0.6, horns: "short", ears: "round", tail: "tuft", snout: "long", legs: 1.05 }, ["plain", "patches", "plain"]),
  ox: R("Q4", /\b(ox|oxen|bullock)\b|ষাঁড়|বলদ/i, ["#e8e1d4", "#9a8a78", "#6a5a4a"], { size: 0.8, heavy: 0.85, horns: "long", hump: true, ears: "round", tail: "tuft", snout: "short" }),
  buffalo: R("Q4", /\bbuffalo(es)?\b|মহিষ/i, ["#3a3a40", "#4a4a52"], { size: 0.75, heavy: 0.9, horns: "crescent", ears: "round", tail: "tuft", snout: "short", legs: 0.85 }),
  goat: R("Q4", /\b(goats?|kid goat)\b|ছাগল|পাঁঠা/i, ["#1f1d22", "#f4f1ea", "#a8653a", "#6a4a32"], { size: 0.42, heavy: 0.2, horns: "short", ears: "floppy", tail: "short", snout: "short", legs: 1.05 }, ["plain", "patches"]),
  sheep: R("Q4", /\bsheep|lamb\b|ভেড়া/i, ["#f2efe6", "#e4dccb"], { size: 0.42, heavy: 0.8, ears: "floppy", tail: "short", snout: "short", legs: 0.75 }),
  cat: R("Q4", /\b(cats?|kitten|kitty)\b|বিড়াল|বেড়াল|মেকুর/i, ["#e08a3c", "#2a2a30", "#f4f1ea", "#9a9aa2", "#c9a27a"], { size: 0.2, heavy: 0.1, ears: "pointy", tail: "long", snout: "flat", whiskers: true, legs: 0.9 }, ["plain", "stripes", "patches"]),
  dog: R("Q4", /\b(dogs?|puppy|pup)\b|কুকুর|কুত্তা/i, ["#c99a5e", "#8a5a32", "#2a2a30", "#f4f1ea"], { size: 0.32, heavy: 0.3, ears: "pointy", tail: "curl", snout: "long", legs: 1 }, ["plain", "patches"]),
  horse: R("Q4", /\b(horses?|pony|mare|stallion)\b|ঘোড়া/i, ["#7a4a2a", "#2a2228", "#c9a27a", "#f4f1ea"], { size: 0.95, heavy: 0.35, ears: "pointy", tail: "long", snout: "long", mane: true, legs: 1.35, neck: 1.5 }),
  donkey: R("Q4", /\b(donkeys?|mule)\b|গাধা|খচ্চর/i, ["#8f8a86", "#6a6560"], { size: 0.62, heavy: 0.3, ears: "long", tail: "tuft", snout: "long", legs: 1.05, neck: 1.2 }),
  rabbit: R("Q4", /\b(rabbits?|bunny|hare)\b|খরগোশ/i, ["#f4f1ea", "#b49a7a", "#7a6a5a"], { size: 0.16, heavy: 0.4, ears: "long", tail: "short", snout: "flat", legs: 0.6 }),
  mouse: R("Q4", /\b(mouse|mice|rats?)\b|ইঁদুর|ছুঁচো/i, ["#8f8a90", "#6a6268", "#c9c2bc"], { size: 0.08, heavy: 0.3, ears: "round", tail: "long", snout: "long", whiskers: true, legs: 0.55 }),
  tiger: R("Q4", /\b(tigers?|tigress)\b|বাঘ|বাঘিনী/i, ["#e07a2a", "#e88a34"], { size: 0.6, heavy: 0.55, ears: "round", tail: "long", snout: "flat", whiskers: true, legs: 0.95, color2: "#1f1d22", belly: "#f4f1ea", pattern: "stripes" }),
  lion: R("Q4", /\b(lions?|lioness)\b|সিংহ/i, ["#d9a25a", "#c98f4a"], { size: 0.62, heavy: 0.55, ears: "round", tail: "tuft", snout: "flat", whiskers: true, mane: true, legs: 0.95 }),
  deer: R("Q4", /\b(deer|stag|fawn)\b|হরিণ/i, ["#c98a4a", "#b07a3e"], { size: 0.6, heavy: 0.1, ears: "pointy", tail: "short", snout: "long", legs: 1.35, neck: 1.3, horns: "antlers", color2: "#f4f1ea", pattern: "spots" }),
  jackal: R("Q4", /\b(jackals?|fox|foxes|wolf|wolves)\b|শিয়াল|শেয়াল|নেকড়ে/i, ["#b8864e", "#9a6a3a", "#8a8580"], { size: 0.32, heavy: 0.15, ears: "pointy", tail: "bushy", snout: "long", legs: 1.05 }),
  elephant: R("Q4", /\belephants?\b|হাতি/i, ["#8f8c90", "#7e7a80"], { size: 1.45, heavy: 1, ears: "floppy", tail: "tuft", snout: "trunk", horns: "none", legs: 1 }),
  camel: R("Q4", /\bcamels?\b|উট/i, ["#c9a26a", "#b8915a"], { size: 1.1, heavy: 0.4, ears: "round", tail: "tuft", snout: "long", hump: true, legs: 1.45, neck: 1.6 }),
  hen: R("BW", /\b(hens?|chickens?|rooster|cock|murgi)\b|মুরগি|মোরগ/i, ["#c96a3a", "#f4f1ea", "#8a4a2a", "#2a2228"], { size: 0.2, heavy: 0.6, snout: "beak", tail: "fan", comb: true }),
  chick: R("BW", /\bchicks?\b|ছানা/i, ["#f6d24a"], { size: 0.08, heavy: 1, snout: "beak", tail: "short" }),
  duck: R("BW", /\b(ducks?|geese|goose)\b|হাঁস/i, ["#f4f1ea", "#8a6a4a"], { size: 0.2, heavy: 0.6, snout: "bill", tail: "short", legs: 0.6 }),
  crow: R("BW", /\b(crows?|raven)\b|কাক(?![ুাি])/i, ["#1f1d22"], { size: 0.13, heavy: 0.3, snout: "beak", tail: "fan", color2: "#6a6a72" }),
  pigeon: R("BW", /\b(pigeons?|doves?)\b|কবুতর|পায়রা/i, ["#8f93a8", "#a8acbf"], { size: 0.12, heavy: 0.55, snout: "beak", tail: "fan" }),
  parrot: R("BW", /\b(parrots?|parakeet)\b|টিয়া|তোতা/i, ["#3aa64a", "#2f9a4a"], { size: 0.12, heavy: 0.3, snout: "hook", tail: "long", color2: "#d8342e" }),
  myna: R("BW", /\b(mynas?|mynah|starling)\b|ময়না|শালিক/i, ["#3a2a26", "#2a2228"], { size: 0.1, heavy: 0.4, snout: "beak", tail: "fan", color2: "#f2c230" }),
  doel: R("BW", /\b(magpie|robin|doel|sparrows?|bulbul)\b|দোয়েল|চড়ুই|বুলবুলি/i, ["#1f1d22", "#7a5a3a"], { size: 0.08, heavy: 0.3, snout: "beak", tail: "long", belly: "#f4f1ea" }),
  owl: R("BW", /\bowls?\b|পেঁচা|প্যাঁচা/i, ["#a8865a", "#8a6a4a"], { size: 0.15, heavy: 0.85, snout: "hook", tail: "short", ears: "pointy", belly: "#e8dcc2" }),
  heron: R("BW", /\b(herons?|egrets?|storks?|cranes?)\b|বক|সারস/i, ["#f4f1ea", "#e6e6ea"], { size: 0.35, heavy: 0.1, snout: "long", tail: "short", legs: 2.4, neck: 2.2 }),
  ilish: R("FS", /\b(hilsa|ilish)\b|ইলিশ/i, ["#c9d2dc", "#b9c4d0"], { size: 0.1, heavy: 0.4, tail: "forked", color2: "#7a8aa0" }),
  rui: R("FS", /\b(rui|rohu|carp|katla|fish|fishes)\b|মাছ|রুই|কাতলা/i, ["#9aa0a8", "#a88a6a", "#7a8a7a"], { size: 0.11, heavy: 0.55, tail: "forked" }),
  koi: R("FS", /\b(koi|goldfish)\b/i, ["#f08a2c", "#f4f1ea"], { size: 0.09, heavy: 0.45, tail: "fan", color2: "#e2453c", pattern: "patches" }),
  catfish: R("FS", /\b(catfish|magur|shing)\b|মাগুর|শিং/i, ["#4a4440", "#5a524a"], { size: 0.1, heavy: 0.35, tail: "fan", whiskers: true }),
  shark: R("FS", /\bsharks?\b|হাঙর/i, ["#7a8a9a"], { size: 0.5, heavy: 0.4, tail: "forked", snout: "long", belly: "#f4f1ea" }),
  dolphin: R("FS", /\b(dolphins?|porpoise|shushuk)\b|শুশুক|ডলফিন/i, ["#8a96a8", "#9aa4b4"], { size: 0.35, heavy: 0.5, tail: "forked", snout: "long", belly: "#dfe4ea" }),
};

const PLAN_OF: Record<string, BodyPlan> = { q4: "Q4", quadruped: "Q4", animal: "Q4", bw: "BW", bird: "BW", fs: "FS", fish: "FS", swimmer: "FS" };
const HEX = /^#[0-9a-f]{6}$/i;
const fin = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const pickOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d);
/** a colour moved a little in lightness (seeded variation inside a recipe) */
const nudge = (c: string, dl: number) => { const rgb = parse(c); if (!rgb) return c; const [h, s, l] = hsl(rgb); return fromHsl(h, s, Math.max(0.05, Math.min(0.95, l + dl))); };

/** the recipe a word names (null: none) */
export function recipeFor(words: unknown): (Recipe & { id: string }) | null {
  if (typeof words !== "string" || !words.trim()) return null;
  for (const [id, r] of Object.entries(CREATURE_RECIPES)) if (r.words.test(words)) return { ...r, id };
  return null;
}

/** A complete creature from anything: a word ("ছাগল"), a partial object, or nothing. Seeded; never throws. */
export function readCreature(raw: unknown, seed0?: number): Required<Pick<CreatureLike, "size" | "color" | "color2" | "belly" | "pattern" | "ears" | "horns" | "tail" | "snout" | "legs" | "neck" | "heavy">> & CreatureLike & { plan: BodyPlan; seed: number; kind: string } {
  const o: CreatureLike = typeof raw === "string" ? { kind: raw } : raw && typeof raw === "object" ? (raw as CreatureLike) : {};
  const rec = recipeFor(o.kind ?? o.id ?? "");
  const seed = Number.isFinite(o.seed) ? (o.seed as number) : Number.isFinite(seed0) ? (seed0 as number) : hash32(String(o.id ?? o.kind ?? "creature"));
  const r = (s: string) => rand(seed, `creature.${s}`);
  const plan: BodyPlan = PLAN_OF[String(o.plan ?? "").toLowerCase()] ?? (String(o.plan) === "Q4" || String(o.plan) === "BW" || String(o.plan) === "FS" ? (o.plan as BodyPlan) : rec?.plan ?? "Q4");
  const base = rec?.colors?.length ? rec.colors[Math.floor(r("col") * rec.colors.length) % rec.colors.length] : "#b08a62";
  const color = typeof o.color === "string" && HEX.test(o.color) ? o.color : nudge(base, (r("l") - 0.5) * 0.1);
  const pattern = o.pattern ?? rec?.pattern ?? (rec?.patterns?.length ? rec.patterns[Math.floor(r("pat") * rec.patterns.length) % rec.patterns.length] : "plain");
  const second = typeof o.color2 === "string" && HEX.test(o.color2) ? o.color2 : rec?.color2 ?? (pattern === "patches" ? (parse(color) && hsl(parse(color)!)[2] > 0.6 ? "#3a2a22" : "#f4f1ea") : nudge(color, -0.18));
  const belly = typeof o.belly === "string" && HEX.test(o.belly) ? o.belly : rec?.belly ?? nudge(color, 0.12);
  const jit = (k: string, a: number) => 1 + (r(k) - 0.5) * 2 * a;
  return {
    ...o, plan, seed, kind: rec?.id ?? String(o.kind ?? "creature"),
    size: fin(o.size, (rec?.size ?? (plan === "Q4" ? 0.35 : plan === "BW" ? 0.14 : 0.1)) * jit("size", 0.08), 0.02, 3),
    color, color2: second, belly, pattern: pickOf(pattern, ["plain", "stripes", "spots", "patches"] as const, "plain"),
    ears: pickOf(o.ears ?? rec?.ears, ["pointy", "floppy", "round", "long", "none"] as const, plan === "Q4" ? "pointy" : "none"),
    horns: pickOf(o.horns ?? rec?.horns, ["none", "short", "long", "crescent", "antlers"] as const, "none"),
    tail: pickOf(o.tail ?? rec?.tail, ["long", "short", "curl", "tuft", "bushy", "fan", "forked", "none"] as const, plan === "FS" ? "forked" : plan === "BW" ? "fan" : "long"),
    snout: pickOf(o.snout ?? rec?.snout, ["short", "long", "trunk", "beak", "bill", "hook", "flat"] as const, plan === "BW" ? "beak" : "short"),
    legs: fin(o.legs, (rec?.legs ?? 1) * jit("legs", 0.06), 0.3, 3), neck: fin(o.neck, (rec?.neck ?? 1) * jit("neck", 0.06), 0.3, 3),
    heavy: fin(o.heavy, Math.max(0, Math.min(1, (rec?.heavy ?? 0.4) + (r("heavy") - 0.5) * 0.16)), 0, 1),
    mane: o.mane ?? rec?.mane ?? false, hump: o.hump ?? rec?.hump ?? false, comb: o.comb ?? rec?.comb ?? false, whiskers: o.whiskers ?? rec?.whiskers ?? false,
  };
}

// ───────────── building ─────────────
const PERSON_H = 6.4;
const matCache = new Map<string, THREE.Material>();
const mat = (c: string, flat = true): THREE.Material => {
  const k = `${c}|${flat}`;
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.88, metalness: 0, flatShading: flat }); if (matCache.size > 300) matCache.clear(); matCache.set(k, m); }
  return m;
};
const texCache = new Map<string, THREE.Texture>();
/** a body coat with stripes, spots or patches, painted once per colour pair and seed */
function coat(base: string, second: string, pattern: string, seed: number): THREE.Material {
  if (pattern === "plain" || typeof document === "undefined") return mat(base);
  const key = `${base}|${second}|${pattern}|${seed % 7}`;
  let t = texCache.get(key);
  if (!t) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = base; g.fillRect(0, 0, 256, 128);
    g.fillStyle = second;
    const r = (k: string) => rand(seed, `coat.${k}`);
    if (pattern === "stripes") for (let i = 0; i < 14; i++) { const x = (i + 0.5) * (256 / 14) + (r(`s${i}`) - 0.5) * 6; g.beginPath(); g.moveTo(x - 4, 0); g.quadraticCurveTo(x + 6, 40, x - 2, 70); g.lineTo(x + 3, 70); g.quadraticCurveTo(x + 11, 40, x + 4, 0); g.fill(); }
    else if (pattern === "spots") for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r(`x${i}`) * 256, 8 + r(`y${i}`) * 60, 4 + r(`r${i}`) * 3, 0, Math.PI * 2); g.fill(); }
    else for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(r(`x${i}`) * 256, 10 + r(`y${i}`) * 100, 18 + r(`a${i}`) * 26, 12 + r(`b${i}`) * 18, r(`t${i}`) * 3, 0, Math.PI * 2); g.fill(); }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    if (texCache.size > 120) texCache.clear();
    texCache.set(key, t);
  }
  return new THREE.MeshStandardMaterial({ color: "#ffffff", map: t, roughness: 0.88, flatShading: true });
}
const G = {
  egg: new THREE.SphereGeometry(0.5, 10, 7),
  ball: new THREE.SphereGeometry(0.5, 8, 6),
  eye: new THREE.SphereGeometry(0.5, 10, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 6),
  limb: (() => { const g = new THREE.CylinderGeometry(0.5, 0.4, 1, 6); g.translate(0, -0.5, 0); return g; })(),
  seg: (() => { const g = new THREE.CylinderGeometry(0.5, 0.42, 1, 6); g.translate(0, 0.5, 0); return g; })(),
  fin: (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-1, 0.55); s.lineTo(-0.8, 0); s.lineTo(-1, -0.55); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }); g.translate(0, 0, -0.04); return g; })(),
  tri: (() => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(-0.5, 1); s.lineTo(-1, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }); g.translate(0.5, 0, -0.03); return g; })(),
};
const M = (g: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
const pivot = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

/** a big cartoon eye that reads from any side: a white ball and a dark pupil looking forward and out */
function eyeOf(r: number, x: number, y: number, z: number, side: number): THREE.Group {
  const g = pivot(x, y, z);
  g.add(M(G.eye, mat("#fbfaf6", false), r * 2, r * 2, r * 2));
  const p = M(G.eye, mat("#1d1b22", false), r * 1.05, r * 1.15, r * 1.05, r * 0.55, 0, side * r * 0.45);
  p.name = "pupil";
  g.add(p);
  return g;
}

export class Creature3 {
  root = new THREE.Group();
  readonly c: ReturnType<typeof readCreature>;
  /** where a rider sits or a thing is carried, in the creature's own space (Q4: the middle of the back) */
  back = new THREE.Vector3();
  /** the mouth, in the creature's own space (for a speech bubble's tail) */
  mouth = new THREE.Vector3();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private jaw: THREE.Object3D | null = null;
  private legs: { g: THREE.Object3D; phase: number; base: number }[] = [];
  private tail: THREE.Object3D[] = [];
  private wings: THREE.Object3D[] = [];
  private fins: THREE.Object3D[] = [];
  private pupils: THREE.Object3D[] = [];
  private ears: THREE.Object3D[] = [];
  private k = 1;

  constructor(raw: CreatureLike | string | null | undefined, seed?: number) {
    this.c = readCreature(raw, seed);
    this.root.name = `creature3:${this.c.kind}`;
    try {
      if (this.c.plan === "BW") this.buildBird();
      else if (this.c.plan === "FS") this.buildFish();
      else this.buildQuad();
    } catch { /* a creature that failed to build is an empty group */ }
    this.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name === "pupil") this.pupils.push(o); });
  }

  /** a four-legged body: built in units of its body length, then scaled to its size */
  private buildQuad() {
    const c = this.c, h = c.heavy;
    const L = 1, bh = 0.5 + h * 0.16, bw = 0.42 + h * 0.18, leg = 0.36 * c.legs, elephant = c.snout === "trunk";
    const top = leg + bh;
    this.k = (c.size * PERSON_H) / (top + 0.12 * c.neck + 0.2);
    this.root.add(this.body);
    this.body.scale.setScalar(this.k);
    const skin = coat(c.color, c.color2, c.pattern, c.seed);
    const torso = pivot(0, leg + bh * 0.5, 0);
    torso.add(M(G.egg, skin, L, bh, bw));
    if (c.belly !== c.color && c.pattern !== "patches") torso.add(M(G.egg, mat(c.belly), L * 0.8, bh * 0.55, bw * 0.92, 0, -bh * 0.2, 0));
    if (c.hump) torso.add(M(G.ball, mat(c.color), L * 0.36, bh * 0.6, bw * 0.6, -L * 0.02, bh * 0.42, 0));
    this.body.add(torso);
    // legs: front pair and back pair, near and far, swinging in diagonal pairs
    const lr = (0.045 + h * 0.04) * (elephant ? 1.9 : 1);
    for (const [x, z, ph] of [[0.33, bw * 0.3, 0], [0.33, -bw * 0.3, Math.PI], [-0.33, bw * 0.3, Math.PI], [-0.33, -bw * 0.3, 0]] as const) {
      const g = pivot(x * L, leg + bh * 0.15, z);
      g.add(M(G.limb, mat(z > 0 ? c.color : nudge(c.color, -0.06)), lr * 2, leg + bh * 0.15, lr * 2));
      g.add(M(G.ball, mat(nudge(c.color, -0.25)), lr * 2.2, lr * 1.2, lr * 2.4, 0.02, -(leg + bh * 0.15), 0));
      this.body.add(g);
      this.legs.push({ g, phase: ph, base: 0 });
    }
    // neck and head, forward and up
    const neckLen = 0.16 * c.neck;
    const hs = (0.38 + h * 0.06) * (elephant ? 1.25 : 1) * (c.size < 0.25 ? 1.2 : 1);
    this.head.position.set(L * 0.46 + neckLen * 0.5, leg + bh * 0.62 + neckLen * 0.8, 0);
    this.body.add(this.head);
    if (neckLen > 0.18) { const nk = M(G.seg, mat(c.color), bw * 0.5, neckLen * 1.25, bw * 0.45, L * 0.38, leg + bh * 0.4, 0); nk.rotation.z = -0.55; this.body.add(nk); }
    if (c.mane) { const mn = M(G.egg, mat(nudge(c.color, -0.22)), hs * 1.2, hs * 1.4, hs * 1.3, -hs * 0.15, 0, 0); this.head.add(mn); }
    this.head.add(M(G.egg, mat(c.color), hs, hs * 0.9, hs * 0.85));
    // the snout (and the jaw that opens to talk)
    const sn = c.snout;
    const sl = sn === "long" ? 0.3 : sn === "flat" ? 0.1 : sn === "trunk" ? 0.1 : 0.18;
    const muzzle = M(G.egg, mat(c.snout === "flat" ? nudge(c.color, 0.1) : nudge(c.color, 0.06)), sl * 1.2 + hs * 0.2, hs * 0.5, hs * 0.55, hs * 0.38 + sl * 0.35, -hs * 0.14, 0);
    this.head.add(muzzle);
    this.head.add(M(G.ball, mat("#2a1f22"), hs * 0.14, hs * 0.1, hs * 0.22, hs * 0.38 + sl * 0.95 + hs * 0.08, -hs * 0.08, 0));
    const jaw = pivot(hs * 0.2, -hs * 0.3, 0);
    jaw.add(M(G.egg, mat(nudge(c.color, -0.04)), sl + hs * 0.3, hs * 0.18, hs * 0.4, (sl + hs * 0.3) * 0.5, 0, 0));
    this.head.add(jaw); this.jaw = jaw;
    this.mouth.set(hs * 0.4 + sl, -hs * 0.3, 0);
    if (sn === "trunk") {
      // an elephant's trunk: a chain of segments curling down and in
      let at: THREE.Object3D = this.head;
      const first = pivot(hs * 0.45, -hs * 0.05, 0); at.add(first); at = first;
      for (let i = 0; i < 5; i++) { const s = pivot(0, 0, 0); s.rotation.z = -0.45 - i * 0.08; const seg = M(G.seg, mat(c.color), 0.12 - i * 0.012, 0.16, 0.12 - i * 0.012); seg.rotation.z = -Math.PI / 2; s.add(seg); const next = pivot(0.16, 0, 0); s.add(next); at.add(s); at = next; }
    }
    if (c.whiskers) for (const s of [-1, 1]) for (const dy of [-0.02, 0.03]) { const w = M(G.limb, mat("#2a2228", false), 0.008, hs * 0.55, 0.008, hs * 0.5 + sl * 0.4, -hs * 0.1 + dy, s * hs * 0.22); w.rotation.set(s * 0.25, 0, Math.PI / 2 + dy * 6); this.head.add(w); }
    // eyes on the camera side and the far side
    for (const s of [1, -1]) this.head.add(eyeOf(hs * 0.13, hs * 0.22, hs * 0.14, s * hs * 0.3, s));
    // ears
    for (const s of [1, -1]) {
      const e = pivot(-hs * 0.08, hs * 0.32, s * hs * 0.28);
      const ec = mat(nudge(c.color, -0.05));
      if (c.ears === "pointy") e.add(M(G.cone, ec, hs * 0.22, hs * 0.34, hs * 0.12, 0, hs * 0.15, 0));
      else if (c.ears === "long") { e.add(M(G.egg, ec, hs * 0.18, hs * 0.8, hs * 0.1, 0, hs * 0.38, 0)); e.rotation.z = 0.15; }
      else if (c.ears === "floppy") { e.add(M(G.egg, ec, hs * (elephant ? 0.9 : 0.2), hs * (elephant ? 1.0 : 0.42), hs * 0.08, 0, -hs * 0.18, 0)); e.rotation.x = s * 0.5; e.position.y = hs * 0.1; }
      // (a horned animal's ears stick out sideways under the horns: round ears on top of a round head read as a bear)
      else if (c.ears === "round" && c.horns !== "none") { e.add(M(G.egg, ec, hs * 0.34, hs * 0.16, hs * 0.1, 0, 0, s * hs * 0.12)); e.position.set(-hs * 0.1, hs * 0.12, s * hs * 0.42); e.rotation.x = s * 1.25; }
      else if (c.ears === "round") e.add(M(G.ball, ec, hs * 0.24, hs * 0.22, hs * 0.08, 0, hs * 0.08, 0));
      if (c.ears !== "none") { this.head.add(e); this.ears.push(e); }
    }
    // horns
    if (c.horns !== "none") for (const s of [1, -1]) {
      const hcol = mat(c.horns === "antlers" ? "#8a6a4a" : "#e8dcc2");
      const hp = pivot(hs * 0.02, hs * 0.4, s * hs * 0.16);
      if (c.horns === "antlers") { for (let i = 0; i < 3; i++) { const b = M(G.limb, hcol, 0.025, hs * (0.5 - i * 0.1), 0.025, -i * hs * 0.08, hs * (0.12 + i * 0.16), 0); b.rotation.z = Math.PI + 0.5 - i * 0.35; hp.add(b); } }
      else { const len = c.horns === "long" ? 0.55 : c.horns === "crescent" ? 0.45 : 0.4; const hn = M(G.cone, hcol, hs * 0.13, hs * len, hs * 0.13, 0, hs * len * 0.5, 0); hp.rotation.set(s * (c.horns === "crescent" ? 0.9 : 0.6), 0, c.horns === "crescent" ? 0.7 : 0.15); hp.add(hn); }
      this.head.add(hp);
    }
    // the tail: three segments from the rump
    if (c.tail !== "none") {
      const n = c.tail === "short" ? 1 : 3, tl = c.tail === "long" || c.tail === "bushy" ? 0.2 : c.tail === "tuft" ? 0.18 : 0.12;
      let at: THREE.Object3D = this.body;
      const base = pivot(-L * 0.5, leg + bh * 0.75, 0); at.add(base); at = base;
      for (let i = 0; i < n; i++) {
        const s = pivot(0, 0, 0);
        s.rotation.z = i === 0 ? (c.tail === "curl" ? 1.9 : c.tail === "tuft" || c.tail === "long" ? 2.6 : 2.2) : c.tail === "curl" ? -0.7 : 0.2;
        const r = (c.tail === "bushy" ? 0.08 : 0.035) * (1 - i * 0.15);
        s.add(M(G.seg, mat(c.tail === "bushy" && i === n - 1 ? nudge(c.color, 0.15) : c.color), r * 2, tl, r * 2));
        const next = pivot(0, tl, 0); s.add(next);
        at.add(s); at = next; this.tail.push(s);
      }
      if (c.tail === "tuft") at.add(M(G.egg, mat(nudge(c.color, -0.3)), 0.07, 0.11, 0.07, 0, 0.04, 0));
    }
    this.back.set(0, (leg + bh) * this.k, 0);
  }

  /** a bird: an egg body on two thin legs, a round head with a beak, folded wings that open to fly */
  private buildBird() {
    const c = this.c, h = c.heavy, leg = 0.22 * c.legs, bh = 0.5 + h * 0.12, bl = 0.62;
    const neck = 0.12 * c.neck, hs = 0.3 + h * 0.06 - (c.neck > 1.5 ? 0.05 : 0);
    this.k = (c.size * PERSON_H) / (leg + bh + neck + hs * 0.9);
    this.root.add(this.body); this.body.scale.setScalar(this.k);
    const torso = pivot(0, leg + bh * 0.5, 0); torso.rotation.z = 0.25;
    torso.add(M(G.egg, coat(c.color, c.color2, c.pattern, c.seed), bl, bh, bh * 0.78));
    if (c.belly !== c.color) torso.add(M(G.egg, mat(c.belly), bl * 0.7, bh * 0.6, bh * 0.7, bl * 0.06, -bh * 0.16, 0));
    this.body.add(torso);
    for (const [z, ph] of [[0.08, 0], [-0.08, Math.PI]] as const) {
      const g = pivot(0, leg + 0.04, z);
      g.add(M(G.limb, mat("#e0a03a"), 0.035, leg + 0.04, 0.035));
      g.add(M(G.egg, mat("#e0a03a"), 0.14, 0.03, 0.1, 0.05, -(leg + 0.04), 0));
      this.body.add(g); this.legs.push({ g, phase: ph, base: 0 });
    }
    for (const s of [1, -1]) {
      const w = pivot(0, leg + bh * 0.68, s * bh * 0.36);
      const wing = M(G.egg, mat(c.color2 !== c.color ? nudge(c.color, -0.08) : nudge(c.color, -0.12)), bl * 0.75, bh * 0.16, bh * 0.4, -bl * 0.12, 0, s * bh * 0.12);
      wing.rotation.z = 0.35; w.add(wing); this.body.add(w); this.wings.push(w);
    }
    this.head.position.set(bl * 0.32, leg + bh * 0.82 + neck, 0);
    if (neck > 0.15) this.body.add(M(G.seg, mat(c.color), 0.12, neck + 0.1, 0.12, bl * 0.25, leg + bh * 0.7, 0));
    this.body.add(this.head);
    this.head.add(M(G.egg, mat(c.color), hs, hs * 0.95, hs * 0.9));
    if (c.ears === "pointy") for (const s of [1, -1]) this.head.add(M(G.cone, mat(nudge(c.color, -0.1)), hs * 0.16, hs * 0.28, hs * 0.1, -hs * 0.05, hs * 0.5, s * hs * 0.24));
    const bc = mat(c.snout === "bill" ? "#f0a03a" : c.kind === "crow" ? "#2a2228" : "#e8b84a");
    const beak = pivot(hs * 0.42, -hs * 0.02, 0);
    const bLen = c.snout === "long" ? hs * 1.2 : c.snout === "bill" ? hs * 0.5 : hs * 0.38;
    const up = c.snout === "bill" ? M(G.egg, bc, bLen, hs * 0.12, hs * 0.32, bLen * 0.45, 0.01, 0) : M(G.cone, bc, hs * 0.22, bLen, hs * 0.2, bLen * 0.5, 0.01, 0);
    if (c.snout !== "bill") up.rotation.z = -Math.PI / 2 - (c.snout === "hook" ? 0.35 : 0);
    beak.add(up);
    const lo = pivot(0, -0.02, 0);
    const lower = c.snout === "bill" ? M(G.egg, bc, bLen * 0.9, hs * 0.08, hs * 0.28, bLen * 0.4, -0.01, 0) : M(G.cone, bc, hs * 0.16, bLen * 0.8, hs * 0.14, bLen * 0.4, -0.02, 0);
    if (c.snout !== "bill") lower.rotation.z = -Math.PI / 2;
    lo.add(lower); beak.add(lo); this.jaw = lo;
    this.head.add(beak);
    this.mouth.set(hs * 0.42 + bLen, -hs * 0.02, 0);
    if (c.comb) for (let i = 0; i < 3; i++) this.head.add(M(G.ball, mat("#d8342e"), hs * 0.18, hs * 0.22, hs * 0.08, hs * (0.12 - i * 0.12), hs * (0.5 + (i === 1 ? 0.06 : 0)), 0));
    for (const s of [1, -1]) this.head.add(eyeOf(hs * (c.kind === "owl" ? 0.2 : 0.13), hs * 0.18, hs * 0.12, s * hs * 0.3, s));
    if (c.tail !== "none") {
      const t = pivot(-bl * 0.45, leg + bh * 0.62, 0);
      const len = c.tail === "long" ? 0.42 : c.tail === "fan" ? 0.3 : 0.16;
      const tm = M(G.tri, mat(c.tail === "fan" && c.comb ? "#2a5a3a" : nudge(c.color, -0.12)), len, len * (c.tail === "fan" ? 1.4 : 0.7), 1.2, 0, 0, 0);
      tm.rotation.z = Math.PI / 2 + 0.3; t.add(tm); this.body.add(t); this.tail.push(t);
    }
    this.back.set(0, (leg + bh) * this.k, 0);
  }

  /** a fish: a fusiform body, a tail fin, a dorsal fin and two side fins; it swims by bending */
  private buildFish() {
    const c = this.c, h = c.heavy, bl = 1, bh = 0.32 + h * 0.18;
    this.k = (c.size * PERSON_H) / (bh * 1.6);
    this.root.add(this.body); this.body.scale.setScalar(this.k);
    const y0 = bh * 0.9;
    const front = pivot(0, y0, 0), back = pivot(0, y0, 0);
    const skin = coat(c.color, c.color2, c.pattern, c.seed);
    front.add(M(G.egg, skin, bl * 0.62, bh, bh * 0.45, bl * 0.12, 0, 0));
    back.add(M(G.egg, skin, bl * 0.6, bh * 0.82, bh * 0.38, -bl * 0.18, 0, 0));
    if (c.belly !== c.color) front.add(M(G.egg, mat(c.belly), bl * 0.5, bh * 0.45, bh * 0.4, bl * 0.12, -bh * 0.25, 0));
    this.body.add(front, back);
    this.head = front;
    const tail = pivot(-bl * 0.45, 0, 0);
    const tf = M(G.fin, mat(c.color2), bh * (c.tail === "fan" ? 1.3 : 1.1), bh * (c.tail === "fan" ? 1.4 : 1.2), 1, 0, 0, 0);
    tail.add(tf); back.add(tail); this.tail.push(back, tail);
    const dorsal = M(G.tri, mat(c.color2), bl * 0.3, bh * 0.4, 1, -bl * 0.02, bh * 0.42, 0);
    front.add(dorsal);
    for (const s of [1, -1]) { const f = pivot(bl * 0.18, -bh * 0.12, s * bh * 0.2); const fm = M(G.fin, mat(nudge(c.color2, 0.06)), bh * 0.45, bh * 0.35, 1); fm.rotation.y = s * 0.5; f.add(fm); front.add(f); this.fins.push(f); }
    for (const s of [1, -1]) front.add(eyeOf(bh * 0.1, bl * 0.34, bh * 0.12, s * bh * 0.16, s));
    const jaw = pivot(bl * 0.42, -bh * 0.08, 0);
    jaw.add(M(G.egg, mat(nudge(c.color, -0.1)), bl * 0.08, bh * 0.08, bh * 0.2, bl * 0.02, 0, 0));
    front.add(jaw); this.jaw = jaw;
    if (c.whiskers) for (const s of [1, -1]) { const w = M(G.limb, mat("#2a2228", false), 0.012, bh * 0.6, 0.012, bl * 0.42, -bh * 0.05, s * bh * 0.12); w.rotation.z = 2.2; front.add(w); }
    this.mouth.set(bl * 0.45 * this.k, y0 * this.k, 0);
    this.back.set(0, (y0 + bh * 0.5) * this.k, 0);
  }

  /**
   * The creature at a frame: legs walk in diagonal pairs, a bird hops and pecks or beats its wings, a fish bends and
   * beats its tail; the tail swishes, the ears twitch now and then, the jaw opens with `talk`. Pure in the frame (the
   * same frame always gives the same pose), so frames can render in any order.
   */
  update(frame: number, now: CreatureNow = {}) {
    try {
      const f = Number.isFinite(frame) ? frame : 0, c = this.c, seed = c.seed;
      const walk = fin(now.walk, 0, 0, 1), talk = fin(now.talk, 0, 0, 1), look = fin(now.look, 0, -1, 1);
      const ph = (seed % 17) * 0.37;
      if (this.jaw) this.jaw.rotation.z = -talk * (c.plan === "FS" ? 0.5 : 0.45) * (0.6 + 0.4 * Math.abs(Math.sin(f * 0.9)));
      for (const p of this.pupils) { const z0 = (p.userData.z0 ??= p.position.z) as number; p.position.z = z0 + look * Math.abs(z0) * 0.6; }
      if (c.plan === "Q4") {
        const cyc = f * (0.22 + 0.06 * (1 - c.legs / 2)) + ph;
        for (const l of this.legs) l.g.rotation.z = Math.sin(cyc + l.phase) * 0.45 * walk;
        this.body.position.y = Math.abs(Math.sin(cyc)) * 0.02 * walk * this.k;
        this.body.scale.y = this.k * (1 + 0.012 * Math.sin(f * 0.12 + ph));
        this.head.rotation.z = talk * 0.12 * Math.sin(f * 0.5) + (1 - walk) * 0.04 * Math.sin(f * 0.05 + ph);
        const wag = c.kind === "dog" ? 0.5 * Math.sin(f * 0.7) : 0.18 * Math.sin(f * 0.13 + ph);
        this.tail.forEach((t, i) => { t.rotation.x = wag * (i + 1) * 0.5; });
        // an ear flick every few seconds, seeded
        const flick = (Math.floor(f / 50) + seed) % 3 === 0 ? Math.max(0, Math.sin(((f % 50) / 50) * Math.PI * 6)) * 0.3 : 0;
        this.ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * flick + (c.ears === "long" ? 0.15 : 0); });
      } else if (c.plan === "BW") {
        const fly = !!now.fly;
        const beat = fly ? Math.sin(f * 0.9 + ph) : 0;
        this.wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * (fly ? 0.2 + beat * 0.9 : 0.05 * Math.sin(f * 0.08)); });
        const hop = walk > 0 && !fly ? Math.max(0, Math.sin(f * 0.45 + ph)) : 0;
        this.body.position.y = (hop * 0.07 + (fly ? 0.9 + Math.sin(f * 0.2) * 0.05 : 0)) * this.k;
        for (const l of this.legs) l.g.rotation.z = fly ? 1.1 : Math.sin(f * 0.45 + l.phase) * 0.35 * walk;
        // pecks now and then when standing
        const peck = !fly && walk < 0.2 ? Math.max(0, Math.sin(((f + seed * 13) % 90) / 90 * Math.PI * 2 - 4.8)) : 0;
        this.head.rotation.z = -peck * 0.9 + talk * 0.1 * Math.sin(f * 0.6);
        this.tail.forEach((t) => { t.rotation.z = 0.08 * Math.sin(f * 0.15 + ph); });
      } else {
        const sw = f * (0.18 + 0.2 * walk) + ph;
        const amp = 0.12 + 0.22 * walk;
        this.head.rotation.y = Math.sin(sw) * amp * 0.4;
        if (this.tail[0]) this.tail[0].rotation.y = -Math.sin(sw - 0.6) * amp;
        if (this.tail[1]) this.tail[1].rotation.y = -Math.sin(sw - 1.2) * amp * 1.4;
        this.fins.forEach((fn, i) => { fn.rotation.z = Math.sin(f * 0.3 + i) * 0.3; });
        this.body.position.y = Math.sin(f * 0.07 + ph) * 0.04 * this.k;
      }
    } catch { /* a frame that cannot pose leaves the creature as it was */ }
  }
}

/** A creature for a word or a description, seeded (the 3D stage's entry point). */
export const creature3 = (what: CreatureLike | string | null | undefined, seed?: number) => new Creature3(what, seed);

/**
 * The 2D creature builder's plan (src/remotion/creature CreaturePlan: `plan`, `look` with the rig's colours and parts,
 * `h` in rig units, `seed`, `id`) as a CreatureLike, so a creature the studio planned once looks the same species,
 * colours and parts in a 3D reel. Read structurally and leniently (that builder was written alongside this one);
 * insects, robots and ghosts (IN, RB, GH) have no 3D body here yet and give null: the stage keeps their flat card.
 */
export function creatureLikeFromPlan(raw: unknown): CreatureLike | null {
  try {
    if (!raw || typeof raw !== "object") return null;
    const p = raw as { id?: unknown; plan?: unknown; seed?: unknown; h?: unknown; look?: Record<string, unknown> };
    const L = p.look && typeof p.look === "object" ? p.look : {};
    const s = (k: string) => (typeof L[k] === "string" ? (L[k] as string) : undefined);
    const hex = (k: string) => { const v = s(k); return v && HEX.test(v) ? v : undefined; };
    const plan = p.plan === "Q4" || p.plan === "BW" || p.plan === "FS" ? p.plan : null;
    if (!plan) return null;
    const h = typeof p.h === "number" && Number.isFinite(p.h) ? p.h : NaN;
    const out: CreatureLike = {
      id: typeof p.id === "string" ? p.id : undefined, kind: typeof p.id === "string" ? p.id : undefined, plan,
      seed: typeof p.seed === "number" && Number.isFinite(p.seed) ? p.seed : undefined,
      // the 2D plan's standing height in rig units against a grown-up's (about 540)
      ...(Number.isFinite(h) && h > 0 ? { size: Math.max(0.03, Math.min(3, h / 540)) } : {}),
      color: hex("main"), belly: hex("belly"),
    };
    const young = L.young === true;
    if (plan === "Q4") {
      const ears = s("ears"), horns = s("horns"), tail = s("tail"), head = s("head"), pat = s("pattern");
      Object.assign(out, {
        color2: hex("mark") ?? hex("dark"),
        pattern: pat === "stripes" || pat === "spots" || pat === "patches" ? pat : pat === "socks" || pat === "panel" ? "patches" : "plain",
        ears: ears === "pointed" ? "pointy" : ears === "big" ? "floppy" : ears === "side" ? "round" : ears === "floppy" || ears === "round" || ears === "long" ? ears : undefined,
        horns: horns === "goat" || horns === "nubs" ? "short" : horns === "dragon" ? "long" : horns === "short" || horns === "crescent" || horns === "antlers" || horns === "none" ? horns : undefined,
        tail: tail === "bushy" || tail === "curl" || tail === "short" || tail === "tuft" ? tail : tail ? "long" : undefined,
        snout: head === "trunk" ? "trunk" : head === "long" || head === "pointy" ? "long" : head === "flat" ? "flat" : "short",
        mane: L.mane === true, hump: typeof L.hump === "number" && L.hump > 0.2, whiskers: L.whiskers === true, legs: young ? 0.85 : undefined,
      });
    } else if (plan === "BW") {
      const beak = s("beak"), tail = s("tail"), crest = s("crest");
      Object.assign(out, {
        color2: hex("wingCol") ?? hex("dark"),
        snout: beak === "hook" ? "hook" : beak === "flat" ? "bill" : beak === "dagger" ? "long" : "beak",
        tail: tail === "fan" || tail === "hen" || tail === "cocked" ? "fan" : tail === "long" || tail === "short" ? tail : tail === "none" ? "none" : undefined,
        comb: crest === "comb", ears: crest === "ears" ? "pointy" : "none",
      });
    } else {
      const fin = s("tailFin");
      Object.assign(out, { color2: hex("fin") ?? hex("back"), tail: fin === "round" ? "fan" : fin === "none" || fin === "taper" ? "short" : "forked", pattern: s("pattern") === "spots" ? "spots" : s("pattern") === "bands" ? "stripes" : "plain" });
    }
    for (const k of Object.keys(out) as (keyof CreatureLike)[]) if (out[k] === undefined) delete out[k];
    return out;
  } catch { return null; }
}
