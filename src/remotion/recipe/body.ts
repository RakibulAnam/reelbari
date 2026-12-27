import type { Attach, BodyPlan, Garment, Recipe, RecipeSolid } from "./schema";
import { colourGap, dressed, isSari, isSariEnd } from "./dress";
import { anatomyOf } from "./build/anatomy";
import type { BodyMark, Limits, MarkName } from "./build/types";
import { lookIn, noseOf, sculptIn, skull, SKULL_AT } from "./build/faces";
import { by, HEAD_AT, headOf, noseLine } from "./build/sculpt";
import { hairOf, clayBeard, clayHair, clayMoustache } from "./build/hair";
import { BIRDS, BUGS, kinOf, shadeOf } from "./kin";
import { feetIn, folds, hangOf, lies, slits, spread } from "./build/clothes";
import { add, clamp, drawOf, hashOf, mix, smooth, type P3 } from "./math";

const blendHex = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`;

/**
 * A recipe BUILT, once: bones, limbs and parts, in numbers. Nothing here moves and nothing here is a style. A part is a
 * shape that rides on one bone (a solid) or runs over several (a loft: rings, one after another, skinned like a sleeve),
 * so a 3D style makes its geometry once and only moves bones, and a 2D style projects the same parts every frame.
 * solve.ts says where the bones are; view.ts and mesh.ts turn parts into outlines and triangles.
 */
const FOX = /\bfox|jackal|শিয়াল|শেয়াল/i, SOCK = "#3a2a2c";
export type Ring = {
  bone: string;
  /** how far along the bone, and the ring's half width (x) and half depth (z) around the bone's axis, in body units */
  y: number; rx: number; rz: number;
  /** the ring's centre off the axis */
  cx?: number; cz?: number;
  /** how square it is: 2 an ellipse (the default) .. 6 nearly a box */
  n?: number;
  /** only part of the way round, in degrees from the front, over the character's left (an open coat, a cape, hair at the back) */
  arc?: [number, number];
  /** the ring stands across this direction (of the bone's space) instead of across the bone: a horn, a beak, a thumb. Such a loft has round ends */
  dir?: P3;
};
export type Shape =
  | { kind: "loft"; rings: Ring[] }
  /** `size` is HALF the width, height and depth; ball box cone cylinder stand along y; a "ring" lies flat (its hole along y), size[1] its thickness; a "sheet" is thin in z */
  | { kind: "solid"; solid: RecipeSolid["shape"]; bone: string; at: P3; size: P3; rot: P3; round?: number };
export type Material = "skin" | "fur" | "feather" | "scale" | "cloth" | "leather" | "hair" | "horn" | "metal" | "plastic" | "ceramic" | "paint" | "glass" | "wood";
export type PartWhat = "body" | "neck" | "head" | "ear" | "nose" | "limb" | "hand" | "foot" | "hair" | "beard" | "garment" | "sleeve" | "leg-cloth" | "hat" | "worn" | "held" | "extra" | "form" | "glasses" | "mark";
export type Part = {
  /** the same from frame to frame, and for the same recipe for ever */
  id: string;
  what: PartWhat;
  /** parts of one group belong to one lump: melt, stitch or outline them together ("torso", "head", "arm0", "leg1", "skirt", "back", "tail") */
  group: string;
  mat: Material; color: string; color2?: string; pattern?: Garment["pattern"];
  shape: Shape;
  /** 0 the body, 1 what is worn on it, 2 worn over that, 3 small things on top */
  layer: 0 | 1 | 2 | 3;
  /** the garment, extra or carried thing (its index in the recipe) this belongs to */
  of?: { list: "garments" | "extras" | "carried"; i: number };
  /** this is the thing people know the character by: a style may push it, never drop it */
  signature?: boolean;
};
export type LimbKind = Recipe["arms"]["kind"] | Recipe["legs"]["kind"] | "trunk" | "tail" | "hair";
export type Limb = {
  id: string; use: "arm" | "leg" | "trunk" | "tail"; kind: LimbKind;
  side: -1 | 0 | 1;
  /** the bone it grows from and where */
  bone: string; at: P3;
  /** bone lengths, root to tip: two for an arm or a leg, several equal ones for a soft limb */
  seg: number[];
  r0: number; r1: number;
  /** the hand's or foot's radius (0 none) */
  end: number;
  /** which way a knee goes: 1 forward, -1 back (a bird, a hind leg) */
  knee: 1 | -1;
  /** where in the step it is, 0..1 */
  phase: number;
  /** where its foot stands at rest, in body space */
  stand: P3;
  color: string;
  /** how far its hand or foot goes on past the last joint */
  tip?: number;
};
export type EyeSpot = { at: P3; n: P3; r: number; side: -1 | 0 | 1; stalk?: P3 };
export type FaceRig = {
  /** in the head bone's own space, on the surface: `n` points out of it */
  eyes: EyeSpot[];
  mouth: { at: P3; n: P3; w: number };
  /** the inner and outer end of each brow */
  brows: { inner: P3; outer: P3; thick: number; side: -1 | 0 | 1 }[];
  nose: P3;
};
export type Body = {
  key: string; recipe: Recipe; H: number;
  form: "upright" | "level" | "bird" | "snake" | "fish";
  /** the spine's bones s0..s(n-1), each `seg` long, tipped forward `pitch` degrees at rest; `hip` is how high s0 starts */
  spine: { n: number; seg: number; pitch: number; hip: number };
  neck: { n: number; seg: number; r: number };
  /** the head's half sizes; `onBody`: the body is the head (an octopus, a teapot) */
  head: { h: number; rx: number; rz: number; onBody: boolean; rest: P3; top: number };
  limbs: Limb[];
  /** the hanging cloth's rest half widths at the hip and at the ground, and how long the legs under it are */
  skirt: { r0: number; z0: number; len: number };
  cape: number;
  /** four-legged below, upright above (a centaur): the body that lies behind the hips, on the bone "barrel" */
  barrel: number;
  face: FaceRig;
  parts: Part[];
  carried: { grasper: number; what: string }[];
  /** so round that the near arm, held out, hardly clears the belly: it points with the far one */
  stout: boolean;
  /** the torso's half width, half depth and forward shift at `u` (0 the hip .. 1 the chest) */
  girth: (u: number) => { rx: number; rz: number; cz: number; n: number };
  /** how far in front of the head bone's origin the face is at (x, y) */
  front: (x: number, y: number) => number;
  /** a limb's half widths and forward shift at `t` (0 the root .. 1 the wrist or ankle), without clothes */
  limbR: (l: Limb, t: number) => { rx: number; rz: number; cz: number };
  /** places on the skin a hand can be sent to, each with the way out of the body; none for a body that is no person */
  marks: Partial<Record<MarkName, BodyMark>>;
  /** how far the joints of a body made for a style go, in degrees */
  limits?: Limits;
};

// ───────────── words a designer may use, read where a shape needs them ─────────────
const has = (s: string, re: RegExp) => re.test(s.toLowerCase());
export const W = {
  trousers: /trouser|pant(?!her)|jean|shorts|\bshort\b|trunks|bermuda|capri|slacks|chino|jogger|culotte|knickers|প্যান্ট|পায়জামা|পাজামা|সালোয়ার|সালোয়ার|ট্রাউজার|জিন্স|শর্টস|pajama|pyjama|salwar|churidar|legging|overall|space ?suit|jumpsuit|dungaree|boiler|armou?r|suit|breeches|hose|coverall/,
  skirt: /skirt|lungi|sari|saree|dhoti|gown|dress|robe|frock|kilt|kameez|abaya|burqa|borka|cassock|kimono|petticoat|tunic|panjabi|kurta|thobe|sarong|cloak|lehenga|ghagra|mekhela|লুঙ্গি|শাড়ি|শাড়ি|ধুতি|কামিজ|পাঞ্জাবি|পাঞ্জাবী|কুর্তা|ফ্রক|গাউন|স্কার্ট|বোরকা/,
  /** a top cut long enough to hang round the legs, whatever number came with it; every other shirt ends at the hip */
  hangs: /\blong\b(?![- ]?sleeve)|(?:^|[^t])coat|night ?shirt|poncho|apron|sherwani|achkan|লম্বা|শেরওয়ানি/, /** ends at the hip however long it is said to be */ hip: /shirt(?! ?dress)|\btee\b|jersey|hoodie|sweater|sweat ?top|pullover|jumper|jacket|blazer|cardigan|waistcoat|vest|\bpolo\b|\btank\b|singlet|blouse|crop|genji|শার্ট|গেঞ্জি|জ্যাকেট|সোয়েটার|হুডি|ব্লাউজ/,
  noSleeve: /vest|sleeveless|tank|apron|waistcoat|gilet|bodice|corset|halter|strap|dungaree|overall|toga|sari|saree/,
  shortSleeve: /t-?shirt|tee\b|short|blouse|frock|polo|jersey|uniform/,
};
/**
 * How far down the legs a top goes. Only a garment that is made to hang does: a kameez, a panjabi, a frock, a long coat. A T-shirt,
 * a shirt, a jacket end at the hip on the trunk's own bones, however long they are said to be (or if nobody said it): on the bones
 * of a skirt they would open like one with every step and lie over the legs like a blanket when their wearer sits.
 */
export const fallsTo = (g: Garment): number => (g.slot === "full" || (has(g.what, W.skirt) && !has(g.what, /dress shirt/)) || has(g.what, W.hangs) ? g.length : has(g.what, W.hip) || g.length < 0.4 ? Math.min(g.length, 0.1) : g.length);
const PROFILE: Record<Recipe["torso"]["shape"], [number, number, number, number]> = {
  pear: [1.12, 1.04, 0.78, 0.56], barrel: [0.86, 1.06, 1.05, 0.8], triangle: [0.58, 0.68, 0.98, 1.12], stick: [0.86, 0.8, 0.82, 0.86],
  ball: [0.8, 1.08, 1.06, 0.72], cone: [1.2, 0.95, 0.66, 0.44], box: [1, 1, 1, 1], bean: [0.98, 0.9, 0.98, 0.84],
};
/** a ribbon or a hair band: the colour of something this one wears that is not the hair's */
const tieOf = (r: Recipe) => r.garments.map((g) => g.color2 ?? g.color).find((c) => colourGap(c, r.hair.color) > 60) ?? "#c8443c";
const curve = (p: readonly number[], t: number) => { const x = clamp(t) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(x)); return mix(p[i], p[i + 1], smooth(0, 1, x - i)); };
/** how wide a head is at `y` (-1 the chin .. 1 the crown), against its widest */
function headWidth(r: Recipe, y: number): number {
  const s = r.head.shape, box = s === "square" || s === "flat";
  const base = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), box ? 5 : 2.2)), box ? 0.2 : 1 / 2.2);
  const k = s === "egg" ? 1 + 0.14 * y : s === "heart" ? 1 + 0.26 * y : s === "pear" ? 1 - 0.24 * y : s === "cone" ? 0.92 - 0.42 * y : s === "long" ? 0.86 : s === "wide" || s === "flat" ? 1.16 : 1;
  const jaw = 1 + (r.head.jaw - 0.5) * 0.42 * Math.exp(-(((y + 0.55) / 0.34) ** 2)), chin = (r.head.chin - 0.3) * 0.16 * Math.exp(-(((y + 0.9) / 0.2) ** 2));
  return base * k * jaw + chin * (base > 0 ? 1 : 0);
}

export const LEVEL: ReadonlySet<BodyPlan> = new Set(["quadruped", "many-legged"]);
export const isLevel = (r: Recipe) => LEVEL.has(r.plan) || (r.plan === "winged" && r.legs.count >= 4) || (r.plan === "mix" && LEVEL.has(r.mix.lower) && LEVEL.has(r.mix.upper));
export const isCentaur = (r: Recipe) => r.plan === "mix" && LEVEL.has(r.mix.lower) && !LEVEL.has(r.mix.upper);
export const isMermaid = (r: Recipe) => r.plan === "mix" && r.mix.lower === "serpent" && !LEVEL.has(r.mix.upper) && r.mix.upper !== "serpent";
const isFish = (r: Recipe) => r.plan === "serpent" && (r.extras.some((e) => e.kind === "fins") || r.arms.kind === "flipper");
/** the body carries its own face: there is no separate head */
export const faceOnBody = (r: Recipe) => r.plan === "blob" || r.plan === "object";

/** a word for the same body: two recipes with one key are built once and drawn alike */
const keys = new WeakMap<Recipe, string>();
export function recipeKey(r: Recipe): string { let k = keys.get(r); if (!k) { const s = JSON.stringify(r); k = hashOf(s).toString(36) + hashOf(`${s.length}:${s}`).toString(36); keys.set(r, k); } return k; }
const built = new Map<string, Body>();
/** The body of a recipe, built once and kept by its key. Never throws on a recipe that was read by readRecipe. */
export function bodyOf(r: Recipe): Body {
  const key = recipeKey(r);
  let b = built.get(key);
  if (!b) { if (built.size > 200) built.delete(built.keys().next().value!); b = build(dressed(r), key); built.set(key, b); }
  return b;
}

function build(r: Recipe, key: string): Body {
  const H = r.height, kin = kinOf(r), dr = drawOf(r.seed || key);
  const form: Body["form"] = r.plan === "serpent" || (r.plan === "mix" && r.mix.lower === "serpent" && r.mix.upper === "serpent") ? (isFish(r) ? "fish" : "snake") : r.plan === "bird" ? "bird" : isLevel(r) ? "level" : "upright";
  const onBody = faceOnBody(r);
  // a body in a style's own proportions (build/index.ts): its measures and shapes come from there; without one, all is as it was
  const B = form === "upright" && !onBody ? r.build : undefined, V = B ? anatomyOf(B, H, r.heads) : null, K = lookIn(B), Z = sculptIn(B); // (Z: the measures of somebody made in clay, build/sculpt.ts; K: whose face it is, build/faces.ts; an animal in clothes has none)
  const RX = (r.torso.width * H) / 2, RZ = (r.torso.depth * H) / 2, prof = PROFILE[r.torso.shape], boxy = r.torso.shape === "box" ? 5 : 2.2;
  // ───── measures ─────
  let h = H / r.heads / 2;
  const skirted = (g: Garment) => has(g.what, W.skirt) && !has(g.what, W.trousers), feet = B ? feetIn(r.garments, B.stance.feet, B.hipX, skirted) : 0;
  const horse = isCentaur(r), merm = isMermaid(r), legs = merm ? 0 : horse ? 4 : r.legs.kind === "none" ? 0 : r.legs.count;
  const tentacleLegs = r.plan === "blob" ? Math.max(0, (r.arms.kind === "tentacle" ? r.arms.count - 2 : 0)) + (r.legs.kind === "tentacle" ? r.legs.count : 0) : 0;
  const legLen = legs ? Math.max(horse ? 0.26 : 0.03, r.legs.length) * H : merm ? 0.24 * H : tentacleLegs ? 0.1 * H : 0;
  let n = 3, seg: number, pitch = 0, hip: number, neckN = 1, neckLen = Math.max(0.01 * H, r.torso.neck * H), rest: P3;
  const bottom = 0.11; // the torso is rounded off this far (of its length) below the hip
  if (form === "upright") {
    const L = Math.max(0.12 * H, onBody ? (H - legLen) / (1 + bottom) : H - legLen - neckLen - h * 1.9);
    seg = L / 3; hip = legs || tentacleLegs || merm ? legLen : L * bottom;
    if (r.plan === "machine" && !legs) hip += 0.08 * H;
    if (V && B) {
      // both feet stand a little apart on legs that are nearly straight, so the hip is as high as that lets it be
      seg = V.L / 3; neckLen = V.neck; const leg = (B.thigh + B.shin) * H, out = Math.max(0, (feet / 2 - B.hipX) * H); hip = V.sole + Math.sqrt(Math.max(0, leg * leg - out * out)) * 0.997;
      rest = [0, hip + V.L + neckLen + h * 0.92, 0.03 * h];
    } else if (onBody) { h = L * 0.42; neckLen = 0; rest = [0, hip + L * 1.04 - h, 0]; } else rest = [0, hip + L + neckLen + h * 0.92, 0.03 * h];
  } else if (form === "level" || form === "bird") {
    const bird = form === "bird", L = (r.torso.length || (bird ? 0.62 : r.plan === "many-legged" ? 1.5 : Math.max(0.95, r.torso.width * 1.6))) * H * 0.82 * (kin?.long ?? 1);
    pitch = bird ? (BIRDS[r.kin] ?? BIRDS.bird).pitch : 90; seg = L / 3; hip = legLen + RZ * 0.82;
    const up = Math.cos((pitch * Math.PI) / 180) * L, fwd = Math.sin((pitch * Math.PI) / 180) * L, chest = hip + up;
    const hy = Math.max(chest + (bird ? h * 0.6 : -h * 0.2), H - h);
    neckN = 3; rest = [0, hy, -fwd / 2 + fwd + h * r.head.depth * (bird ? 0.35 : 0.75) + r.torso.neck * H * 0.5];
    neckLen = Math.hypot(hy - chest, rest[2] - fwd / 2) * 1.04;
  } else {
    n = form === "snake" ? 14 : 5; seg = ((r.torso.length || (form === "snake" ? 2.6 : 1.9)) * H) / n; hip = form === "snake" ? RZ * 0.9 : H * 0.62; pitch = 90;
    rest = form === "snake" ? [0, H - h, 0] : [0, hip, (n * seg) / 2 + h * 0.35];
  }
  const L = seg * n;
  const girth = (u: number) => {
    if (V) return V.girth(u);
    const c = clamp(u), belly = r.torso.belly * Math.exp(-(((c - 0.3) / 0.24) ** 2));
    if (form === "snake") { const k = smooth(0, 0.45, c) * (1 - 0.22 * smooth(0.6, 1, c)); return { rx: Math.max(0.12, k) * RX, rz: Math.max(0.12, k) * RZ, cz: 0, n: 2 }; }
    if (form === "fish") { const k = Math.sin(Math.PI * clamp(0.1 + c * 0.72)); return { rx: k * RX, rz: k * RZ, cz: 0, n: 2 }; }
    if (kin) { /* the line of the back and of the belly are the animal's own: deep at the chest, drawn up before the thighs */ const up = curve(kin.back, c), dn = curve(kin.belly, c) + belly * 0.35, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.495) / 0.605, 3.2)), 0.5); return { rx: RX * (0.5 + 0.25 * (up + dn)) * (1 + belly * 0.16) * e, rz: (RZ * (up + dn) * e) / 2, cz: (RZ * (dn - up)) / 2, n: 2.2 }; }
    if (BUGS[r.kin] && form === "level") { const k = curve(BUGS[r.kin], c), e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.495) / 0.605, 3.2)), 0.5); return { rx: RX * k * e, rz: RZ * k * e, cz: 0, n: 2 }; }
    if (form === "level") { const q = curve([0.94, 0.9, 1.02, 1], c), k = mix(curve(prof, c), 1, 0.45) * q, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u - 0.495) / 0.605, 3.2)), 0.5); return { rx: RX * k * (1 + belly * 0.16) * e, rz: RZ * k * (1 + belly * 0.4) * e, /* (a back that arches a little: a cat or a fox is not a table) */ cz: RZ * belly * 0.38 - (r.legs.kind === "paw" && !belly && r.torso.width < 0.36 ? 0.34 * RZ * Math.sin(Math.PI * c) : 0), n: 2.2 }; }
    const k = curve(prof, c), cap = onBody && !r.form.length && boxy < 3 && u > 0.78 ? Math.sqrt(Math.max(0, 1 - ((u - 0.78) / 0.32) ** 2)) : u < 0 ? Math.sqrt(Math.max(0, 1 - (u / bottom) ** 2)) : u > 1 ? Math.sqrt(Math.max(0, 1 - ((u - 1) / 0.1) ** 2)) : 1;
    const e = boxy > 3 ? Math.max(cap, u <= -bottom || u >= 1.1 ? 0 : 0.86) : cap;
    return { rx: RX * k * (1 + belly * 0.16) * e, rz: RZ * (0.35 + 0.65 * k) * (1 + belly * 0.4) * e, cz: RZ * belly * 0.38, n: boxy };
  };
  const parts: Part[] = [];
  const skinMat: Material = r.plan === "machine" ? "metal" : r.plan === "object" ? "ceramic" : r.plan === "bird" ? "feather" : r.plan === "serpent" ? "scale" : r.plan === "quadruped" ? "fur" : "skin";
  const skin = r.colors.skin, second = r.colors.second ?? skin;
  // stripes, patches and dots are shapes of their own (what: "mark", below), the same in every style; scales and the like are left to the material
  const marked = ["stripes", "patches", "dots"].includes(r.colors.pattern), coat = r.colors.pattern === "none" || marked ? {} : { pattern: r.colors.pattern, color2: r.colors.mark ?? second };
  let count = 0;
  const put = (p: Omit<Part, "id" | "layer"> & { layer?: Part["layer"] }, id?: string) => { parts.push({ layer: 0, ...(p.color === skin && ["body", "neck", "head", "limb", "form"].includes(p.what) ? coat : {}), ...p, id: id ?? `${p.what}${count++}` }); };
  const spot = (u: number): { bone: string; y: number } => { const i = Math.min(n - 1, Math.max(0, Math.floor(u * n))); return { bone: `s${i}`, y: (u - i / n) * L }; };
  /** the torso's surface between two heights, `pad` outside it */
  const around = (u0: number, u1: number, pad: (u: number) => number, o: { arc?: [number, number]; steps?: number } = {}): Ring[] => {
    const k = o.steps ?? Math.max(3, Math.ceil((u1 - u0) * (form === "snake" ? 26 : V ? 20 : 10)));
    const us = Array.from({ length: k + 1 }, (_, i) => mix(u0, u1, i / k));
    // (a bent back opens at its joints: the cloth has a ring close to each side of them, as the skin has)
    if (V && k > 5) for (let j = 1; j < n; j++) for (const q of [j / n - 0.006, j / n + 0.006]) if (q > u0 && q < u1) { const at = us.findIndex((u, i) => i > 0 && i < k && Math.abs(u - q) < 0.02); if (at > 0) us[at] = q; else us.push(q); }
    return us.sort((x, y) => x - y).map((u) => { const g = girth(u), p = pad(u); return { ...spot(u), rx: g.rx + p, rz: g.rz + p, cz: g.cz, n: g.n, ...(o.arc ? { arc: o.arc } : {}) }; });
  };
  const solid = (host: Host, s: RecipeSolid): Shape => ({ kind: "solid", solid: s.shape, bone: host.bone, at: add(host.at, [s.at[0] * host.half[0], s.at[1] * host.half[1], s.at[2] * host.half[2]]), size: [Math.abs(s.size[0]) * host.half[0], Math.abs(s.size[1]) * host.half[1], Math.abs(s.size[2]) * host.half[2]], rot: s.rot });

  // ───── torso ─────
  if (r.form.length && (r.plan === "object" || r.plan === "machine")) {
    const host: Host = { bone: "s1", at: [0, seg * 0.5 - (L * bottom) / 2, 0], half: [RX, (L * (1 + bottom)) / 2, RZ] };
    r.form.forEach((s, i) => put({ what: "form", group: "torso", mat: skinMat, color: s.color ?? skin, shape: solid(host, s) }, `form${i}`));
  } else {
    const u0 = V ? V.waist - 0.04 : form === "snake" || form === "fish" ? 0 : -bottom, u1 = V ? 1 : form === "snake" || form === "fish" ? 1 : 1.1;
    put({ what: "body", group: "torso", mat: skinMat, color: skin, shape: { kind: "loft", rings: around(u0, u1, () => 0, { steps: form === "snake" ? 28 : onBody ? 24 : 14 }) } }, "body");
    if (r.colors.second && form !== "snake" && !(r.plan === "many-legged" && r.colors.pattern === "stripes") && r.plan !== "biped" && r.plan !== "mix") put({ what: "body", group: "torso", mat: skinMat, color: second, layer: 1, shape: { kind: "loft", rings: around(0.02, 0.86, (u) => 0.012 * H * Math.sin(Math.PI * clamp(u)), { arc: [-52, 52], steps: 10 }) } }, "belly");
  }

  const barrel = horse ? Math.max(0.42 * H, RX * 2.4) : 0, barrelR = Math.max(RX * 0.95, 0.09 * H), lower = r.colors.second ?? skin;
  if (horse) put({ what: "body", group: "barrel", mat: "fur", color: lower, shape: { kind: "loft", rings: [[0.1, 0.55], [0, 0.86], [-0.25, 1], [-0.6, 0.94], [-0.88, 0.98], [-1, 0.7], [-1.06, 0.2]].map(([t, k]) => ({ bone: "barrel", y: -barrelR * 0.35, cz: t * barrel, rx: barrelR * k, rz: barrelR * k * 1.02, dir: [0, 0, -1] as P3 })) } }, "barrel");
  // ───── head ─────
  const rx = h * r.head.width, rz = h * r.head.depth;
  const formAt = (y: number) => { // an object built from solids: how far it reaches at this height, sideways and to the front
    let x = 0.02 * H, z = 0.02 * H;
    for (const p of parts) if (p.what === "form" && p.shape.kind === "solid") { const s = p.shape, dy = (y - s.at[1]) / Math.max(1e-6, s.size[1]); if (Math.abs(dy) > 1 || Math.abs(s.at[0]) > RX * 0.6) continue; const k = s.solid === "ball" ? Math.sqrt(1 - dy * dy) : s.solid === "cone" ? (1 - dy) / 2 : 1; x = Math.max(x, Math.abs(s.at[0]) + s.size[0] * k); z = Math.max(z, s.at[2] + s.size[2] * k); }
    return { x, z };
  };
  /** the head's outline at `y` of its own space */
  const headAt = (y: number): { rx: number; rz: number; cz: number; n: number } => {
    if (onBody) {
      const u = (rest[1] + y - hip) / L;
      if (r.form.length && r.plan === "object") { const f = formAt(rest[1] + y - hip - seg); return { rx: f.x, rz: f.z, cz: 0, n: 3 }; }
      return girth(u);
    }
    if (Z) { const q = headOf(Z, y / h); return { rx: rx * q.w, rz: (rz * (q.f + q.b)) / 2, cz: (rz * (q.f - q.b)) / 2, n: 2.25 + 0.35 * Math.max(0, Z.jaw) }; }
    if (K) {
      // a skull seen from the side is no ball: forehead, brow, lips and chin in front, a deep round back
      const t = clamp(y / h, -1, 1), q = skull(K, t), old = headWidth(r, t), f = mix(old, q.f, K.real), b = mix(old, q.b, K.real), wide = r.head.shape === "wide" || r.head.shape === "square" ? 1.05 : r.head.shape === "long" ? 0.95 : 1;
      return { rx: rx * mix(old, q.w * wide, K.real), rz: Math.max(0.001, (rz * (f + b)) / 2), cz: (rz * (f - b)) / 2, n: r.head.shape === "square" ? 2.7 : 2.25 };
    }
    const t = clamp(y / h, -1, 1), k = headWidth(r, t) * (B ? 1 - 0.2 * Math.min(1, B.anatomy) * smooth(-0.05, -0.95, t) : 1), low = smooth(-0.2, -1, t);
    return { rx: rx * k, rz: rz * k, cz: low * r.head.chin * 0.1 * h, n: r.head.shape === "square" || r.head.shape === "flat" ? 4.5 : 2.2 };
  };
  const front = (x: number, y: number) => { const g = headAt(y), k = clamp(Math.abs(x) / Math.max(1e-6, g.rx)); return g.cz + g.rz * Math.pow(Math.max(0.02, 1 - Math.pow(k, g.n)), 1 / g.n); };
  const headRings = (y0: number, y1: number, pad: number | ((t: number) => number), o: { arc?: [number, number]; steps?: number; dz?: number } = {}): Ring[] => Array.from({ length: (o.steps ?? 8) + 1 }, (_, i) => {
    const t = i / (o.steps ?? 8), y = mix(y0, y1, t), g = headAt(y), p = typeof pad === "number" ? pad : pad(t);
    return { bone: "head", y, rx: Math.max(0.001, g.rx + p), rz: Math.max(0.001, g.rz + p), cz: g.cz + (o.dz ?? 0), n: g.n, ...(o.arc ? { arc: o.arc } : {}) };
  });
  const patched = /patches round the eyes/.test(r.signature.what), DARK_COAT = "#26242a";
  // a fox is a fox by five things: a long thin muzzle, white cheeks, big ears, dark socks and a thick tail
  const foxy = form === "level" && FOX.test(`${r.says} ${r.signature.what}`);
  const muzzle = r.face.nose.kind === "snout" || (form === "level" && !["trunk", "beak"].includes(r.face.nose.kind) && r.plan !== "many-legged");
  if (!onBody) {
    put({ what: "head", group: "head", mat: skinMat, color: skin, shape: { kind: "loft", rings: K ? (Z ? HEAD_AT : SKULL_AT).map((t) => { const g = headAt(t * h); return { bone: "head", y: t * h, rx: Math.max(0.001, g.rx), rz: g.rz, cz: g.cz, n: g.n }; }).reverse() : headRings(-h * 0.999, h * 0.999, 0, { steps: 14 }) } }, "head");
    const nr = V ? V.girth(1).rx * 0.94 : form === "upright" ? Math.min(0.5 * rx, Math.max(0.24 * rx, r.torso.neck * H * 0.4, girth(1).rx * 0.3)) : 0;
    if (form === "upright") put({ what: "neck", group: "torso", mat: skinMat, color: skin, shape: { kind: "loft", rings: [{ bone: "n0", y: (V ? -0.018 : -0.06) * H, rx: nr * (V ? 1.12 : 1.25), rz: nr * (V ? 1.14 : 1.2) }, { bone: "n0", y: neckLen * 0.4, rx: nr, rz: nr, ...(K ? { cz: -0.05 * h * K.real } : {}) }, { bone: "n0", y: neckLen + h * 0.3, rx: nr, rz: nr, ...(K ? { cz: -0.14 * h * K.real } : {}) }] } }, "neck");
    else if (form !== "snake" && form !== "fish") {
      const g = girth(0.96), a = Math.min(g.rx, g.rz) * (form === "bird" ? 0.62 : 0.86), b = Math.min(rx, rz, h) * (form === "bird" ? 0.55 : 0.78), s = neckLen / 3;
      put({ what: "neck", group: "torso", mat: skinMat, color: skin, shape: { kind: "loft", rings: Array.from({ length: 7 }, (_, i) => { const t = i / 6, k = Math.min(2, Math.floor(t * 3)), q = mix(a, b, smooth(0, 0.8, t)); return { bone: `n${k}`, y: (t * 3 - k) * s, rx: q, rz: q }; }) } }, "neck");
    }
    // a hat that covers the crown leaves an animal its ears: they come out at its sides
    const hatOn = r.garments.some((g) => g.slot === "head" && g.shape !== "band" && !/crown|tiara|helmet|hijab|veil|hood|scarf/i.test(g.what)), ek = r.head.ears.kind, es = (hatOn && (ek === "pointed" || ek === "round") ? Math.max(0.95, r.head.ears.size) : r.head.ears.size) * h;
    const eyeY0 = r.face.eyes.y * h;
    if (ek !== "none" && !(sculptIn(r.build) && r.garments.some((g) => g.slot === "head" && /hijab|veil|scarf|hood|ghomta/i.test(g.what)))) for (const s of [-1, 1] as const) {
      const y = ek === "human" ? -0.02 * h : 0.45 * h, x = headAt(y).rx;
      const e: Shape = kin?.ear && !hatOn && (ek === "pointed" || ek === "floppy") ? (kin.ear === "leaf" ? { kind: "solid", solid: "ball", bone: "head", at: [s * (rx * 0.5 + Math.sin(((kin.lean ?? 0) * Math.PI) / 180) * es * 0.4), h * 0.72 + Math.cos(((kin.lean ?? 0) * Math.PI) / 180) * es * 0.42, -0.2 * rz], size: [0.17 * es, 0.56 * es, 0.12 * es], rot: [0, 0, s * -(kin.lean ?? 0)] }
          : kin.ear === "side" ? { kind: "solid", solid: "ball", bone: "head", at: [s * (rx * 0.86 + 0.42 * es), 0.36 * h, -0.2 * rz], size: [0.5 * es, 0.2 * es, 0.13 * es], rot: [0, s * 20, s * -14] }
          : { kind: "solid", solid: "ball", bone: "head", at: [s * (rx * 0.94 + 0.05 * es), 0.12 * h, -0.12 * rz], size: [0.12 * es, 0.62 * es, 0.32 * es], rot: [-8, 0, s * 7] })
        : ek === "big" ? { kind: "solid", solid: "ball", bone: "head", at: [s * (x * 0.9 + 0.2 * es), 0.1 * h, -0.45 * rz - 0.2 * es], size: [0.72 * es, 0.92 * es, 0.09 * es], rot: [0, s * 58, s * -6] }
        : hatOn && ek === "pointed" ? { kind: "solid", solid: "cone", bone: "head", at: [s * (headAt(0.3 * h).rx + 0.3 * es), 0.46 * h, 0.05 * rz], size: [0.28 * es, 0.42 * es, 0.14 * es], rot: [0, 0, s * -62] }
        : hatOn && ek === "round" ? { kind: "solid", solid: "ball", bone: "head", at: [s * (headAt(0.25 * h).rx + 0.2 * es), 0.3 * h, 0.05 * rz], size: [0.36 * es, 0.36 * es, 0.14 * es], rot: [0, 0, 0] }
        : /* (as long as the head: a rabbit's) */ ek === "pointed" && r.head.ears.size > 2.1 ? { kind: "solid", solid: "ball", bone: "head", at: [s * rx * 0.42, h * 0.8 + es * 0.4, -0.15 * rz], size: [0.17 * es, 0.95 * es, 0.13 * es], rot: [0, 0, s * -9] }
        : ek === "pointed" ? { kind: "solid", solid: "cone", bone: "head", at: [s * rx * 0.62, h * 0.86 + es * 0.18, -0.08 * rz], size: [0.3 * es, 0.4 * es, 0.14 * es], rot: [0, 0, s * -20] }
        : ek === "round" ? { kind: "solid", solid: "ball", bone: "head", at: [s * rx * 0.78, h * 0.8, -0.1 * rz], size: [0.36 * es, 0.36 * es, 0.14 * es], rot: [0, 0, 0] }
        : ek === "floppy" ? { kind: "solid", solid: "ball", bone: "head", at: [s * (rx * 0.96 + 0.08 * es), 0.02 * h, -0.05 * rz], size: [0.2 * es, 0.6 * es, 0.3 * es], rot: [0, 0, s * 14] }
        : Z ? { kind: "solid", solid: "ball", bone: "head", at: [s * (headAt(eyeY0 - 0.1 * h).rx + 0.05 * h * by(Z.earsout, 0.4, 2.2)), eyeY0 - 0.1 * h, headAt(0).cz - 0.06 * rz], size: [0.075 * h, 0.25 * h * r.head.ears.size, 0.17 * h * r.head.ears.size], rot: [-8, s * (18 + 34 * Math.max(-0.3, Z.earsout)), s * -7 * Math.max(0, Z.earsout)] }
        : K ? { kind: "solid", solid: "ball", bone: "head", at: [s * (headAt(-0.06 * h).rx + 0.015 * h), -0.06 * h, headAt(0).cz - 0.1 * rz], size: [0.06 * h * mix(1.5, 1, K.real), 0.215 * h * K.ear * mix(1.1, 1, K.real), 0.125 * h * K.ear], rot: [-8, s * 14, 0] }
        : { kind: "solid", solid: "ball", bone: "head", at: [s * (x + 0.04 * es), y, -0.04 * rz], size: [0.14 * es, 0.26 * es, 0.16 * es], rot: [0, 0, 0] };
      put({ what: "ear", group: "head", mat: skinMat, color: s < 0 && r.head.ears.odd ? r.head.ears.odd : ek === "big" ? second : patched ? DARK_COAT : kin?.ear === "hang" ? shadeOf(skin, -0.3) : skin, ...(kin?.ear === "hang" ? { layer: 1 as const } : {}), shape: e }, `ear${s}`);
      // the rim: a roll of clay laid round the front of the ear, from its top over the back to the lobe, and the hollow inside it
      if (Z && ek === "human" && e.kind === "solid") {
        const [ex, ey, ez] = e.at, ry = e.size[1], rzz = e.size[2], th = 0.034 * h * Math.sqrt(r.head.ears.size), yaw = (e.rot[1] * Math.PI) / 180, face = e.size[0] * 0.78, on = (u: number, v: number, o: number): P3 => [ex + s * Math.cos(yaw) * o + Math.sin(yaw) * v, ey + u, ez - s * Math.sin(yaw) * s * o * 0 + Math.cos(yaw) * v];
        const pts = Array.from({ length: 11 }, (_, i): P3 => { const q = 0.75 + (i / 10) * 4.3; return on(Math.cos(q - 0.35) * ry * 0.88, -Math.sin(q - 0.35) * -rzz * -0.86, face); });
        put({ what: "ear", group: "head", mat: skinMat, color: skin, layer: 1, shape: { kind: "loft", rings: pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(10, i + 1)], d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = Math.hypot(...d) || 1, w = th * (i === 0 || i === 10 ? 0.7 : 1); return { bone: "head", y: p[1], cx: p[0], cz: p[2], rx: w, rz: w, dir: [d[0] / m, d[1] / m, d[2] / m] as P3 }; }) } }, `earrim${s}`);
        put({ what: "ear", group: "head", mat: skinMat, color: shadeOf(skin, -0.22), layer: 1, shape: { kind: "solid", solid: "ball", bone: "head", at: on(0.05 * ry, 0.12 * rzz, face * 0.55), size: [e.size[0] * 0.62, ry * 0.5, rzz * 0.46], rot: e.rot } }, `earin${s}`);
      }
    }
  }
  // ───── the face: where everything on it is ─────
  const fc = r.face, eyeR = Math.min(fc.eyes.size * h * (fc.eyes.kind === "one" ? 1.35 : fc.eyes.kind === "dot" || fc.eyes.kind === "button" ? 0.7 : 1.3), h * 0.55), eyeY = fc.eyes.y * h;
  const normal = (x: number, y: number): P3 => { const e = 0.02 * h, z = front(x, y), dx = (front(x + e, y) - z) / e, dy = (front(x, y + e) - z) / e, l = Math.hypot(dx, dy, 1); return [-dx / l, -dy / l, 1 / l]; };
  const sideEyes = form === "bird" || (form === "level" && !onBody) || form === "fish" || form === "snake";
  const eyeX = fc.eyes.kind === "one" ? 0 : Math.max(eyeR * 0.92, (sideEyes ? Math.max(0.62, fc.eyes.gap) : fc.eyes.gap) * headAt(eyeY).rx);
  const eyes: EyeSpot[] = fc.eyes.kind === "none" ? [] : (fc.eyes.kind === "one" || fc.eyes.kind === "visor" ? [0] : fc.eyes.count === 3 ? [-1, 1, 0] : [-1, 1]).map((s) => {
    const third = s === 0 && fc.eyes.count === 3 && fc.eyes.kind !== "one" && fc.eyes.kind !== "visor", x = Math.min(eyeX, headAt(eyeY).rx * 0.86) * s, stalk = fc.eyes.kind === "stalk"; if (third) { const y = Math.min(0.72 * h, eyeY + eyeR * 1.75); return { at: [0, y, front(0, y)] as P3, n: normal(0, y), r: eyeR * 0.9, side: 0 as const }; }
    const top: P3 = [x, h + eyeR * 1.6, front(0, 0) * 0.35];
    return { at: stalk ? top : [x, eyeY, front(x, eyeY)], n: stalk ? [0, 0, 1] : normal(x, eyeY), r: eyeR, side: s as -1 | 0 | 1, ...(stalk ? { stalk: [x * 0.8, h * 0.7, front(0, 0) * 0.2] as P3 } : {}) };
  });
  /* (a panda: ears, patches round the eyes and legs in one dark colour) */ if (patched) for (const e of eyes) put({ what: "mark", group: "head", mat: skinMat, color: DARK_COAT, shape: { kind: "solid", solid: "ball", bone: "head", at: [e.at[0] * 1.04, e.at[1] - eyeR * 0.25, e.at[2] - eyeR * 0.5], size: [eyeR * 1.5, eyeR * 1.75, eyeR * 0.75], rot: [0, 0, e.side * 24] } });
  for (const e of eyes) if (e.stalk) put({ what: "head", group: "head", mat: skinMat, color: skin, shape: { kind: "loft", rings: bar("head", e.stalk, e.at, eyeR * 0.4, eyeR * 0.45) } });
  const ns = fc.nose.size, ny = fc.nose.y * h, nz = front(0, ny), nc = fc.nose.color ?? skin, nk = fc.nose.kind;
  let mouthAt: P3 = [0, fc.mouth.y * h, front(0, fc.mouth.y * h)], mouthN = normal(0, fc.mouth.y * h), noseTip: P3 = [0, ny, nz];
  const nose = (shape: Shape, color = nc, what: PartWhat = "nose") => put({ what, group: "head", mat: skinMat, color, layer: 1, shape });
  const ball = (p: P3, s: P3, rot: P3 = [0, 0, 0]): Shape => ({ kind: "solid", solid: "ball", bone: "head", at: p, size: s, rot });
  if (muzzle) {
    // a muzzle is part of the head: the mouth is on it, a small nose at its tip
    const k = kin ? kin.muzzle[2] * h / 0.75 : Math.max(0.35, ns || 0.35) * h, my = Math.min(ny, -0.12 * h), mz = front(0, my), long = kin ? kin.muzzle[0] * h : k * (foxy ? 1.75 : nk === "snout" ? 1.25 : 0.95), w = kin ? kin.muzzle[1] * h : rx * (foxy ? 0.5 : 0.62);
    // a grazing head hangs from its brow: what is on the muzzle turns with it, about where the muzzle leaves the head
    const dip = ((kin?.droop ?? 0) * Math.PI) / 180, root = mz * 0.72, on = (y: number, z: number): P3 => [0, my + y * Math.cos(dip) - (z - root) * Math.sin(dip), root + (z - root) * Math.cos(dip) + y * Math.sin(dip)], deep = Math.min(kin ? h : 0.5 * h, k * 0.75);
    if (foxy) put({ what: "head", group: "head", mat: skinMat, color: r.colors.second ?? "#fbeedd", layer: 1, shape: { kind: "loft", rings: headRings(-0.93 * h, -0.02 * h, (t) => 0.012 * H * Math.sin(Math.PI * clamp(t)), { arc: [-74, 74], steps: 8 }) } }, "cheeks");
    put({ what: "head", group: "head", mat: skinMat, color: r.colors.second ?? skin, layer: 1, shape: { kind: "loft", rings: [{ y: 0, a: 1 }, { y: 0.35, a: 0.96 }, { y: 0.8, a: 0.82 }, { y: 1.05, a: 0.52 }, { y: 1.12, a: 0.05 }].map(({ y, a }) => ({ bone: "muzzle", y: y * long, rx: w * a, rz: deep * a })) } }, "muzzle");
    noseTip = kin ? on(deep * 0.45, root + long * 0.98) : [0, my + 0.16 * h, mz + long * 1.02];
    if (kin?.nose === "disc") nose({ kind: "loft", rings: [[0.86, 0.9], [0.9, 1.12], [1.12, 1.12], [1.15, 0.9]].map(([y, a]) => ({ bone: "muzzle", y: y * long, rx: w * a, rz: deep * a })) }, fc.nose.color ?? shadeOf(skin, -0.16));
    if (kin && kin.nose !== "button") for (const q of [-1, 1]) { const p = on(deep * (kin.nose === "disc" ? 0.05 : 0.3), root + long * (kin.nose === "disc" ? 1.16 : 0.96)); nose(ball([q * w * 0.46, p[1], p[2]], [w * 0.15, w * 0.19, w * 0.12]), "#3a2824"); }
    else nose(ball(noseTip, [w * 0.34, w * 0.24, w * 0.24]), fc.nose.color ?? "#2a1c1a");
    mouthAt = kin ? on(-deep * 0.35, root + long * 0.9) : [0, my - deep * 0.3, mz + long * 0.86]; mouthN = [0, -0.35, 0.94];
  } else if (Z && ["button", "small", "wide", "long", "hook"].includes(nk)) {
    // one wedge of clay from between the eyes to its tip, smoothed into the forehead: how long, thick, humped, hanging or broken it is, is theirs alone
    const q = noseLine(Z, eyeY / h, -0.62), in1 = 0.22 * h;
    nose({ kind: "loft", rings: q.rings.map(([x, y, w, o]) => ({ bone: "head", y: y * h, rx: w * 1.2 * h, rz: Math.max(0.05 * h, o * h + in1), cx: x * h, cz: front(x * h, y * h) - in1, n: 2 })) }, nc);
    noseTip = [0, q.tip[1] * h, front(0, q.tip[1] * h) + q.tip[2] * h];
  } else if (K && ["button", "small", "wide", "long", "hook"].includes(nk)) {
    // the bridge is skin of the face, so that it only shows from the side; the tip with its two wings is the nose
    const q = noseOf(K, ny / h), at = (y: number, o: number): P3 => [0, y * h, front(0, y * h) + o * h], k = mix(0.72, 1, K.real), out = q.out * k, tip = at(q.tip, out - 0.07), root = at(q.root, -q.thick * 0.55), mid = at((q.root + q.tip) / 2, out * 0.56 + q.hump - 0.05), foot = at(q.foot, -0.03);
    const line3 = (l: { p: P3; r: number }[]): Shape => ({ kind: "loft", rings: l.map(({ p, r: w }, i) => { const a = l[Math.max(0, i - 1)].p, b = l[Math.min(l.length - 1, i + 1)].p, d: P3 = [0, b[1] - a[1], b[2] - a[2]], m = Math.hypot(...d) || 1; return { bone: "head", y: p[1], cz: p[2], rx: w * h, rz: w * h, dir: [0, d[1] / m, d[2] / m] as P3 }; }) });
    put({ what: "head", group: "head", mat: skinMat, color: nc, shape: line3([{ p: root, r: q.thick }, { p: mid, r: q.thick * 1.08 }, { p: tip, r: 0.066 * k }, { p: foot, r: 0.05 }]) }, "bridge");
    noseTip = [0, tip[1], tip[2] + 0.066 * h];
    nose(ball([0, tip[1] - 0.012 * h, mix(front(0, ny), tip[2], 0.55)], [q.wing * h * mix(1.15, 1, K.real), 0.082 * h * k * mix(0.8, 1.1, clamp(K.wing)), Math.max(0.05 * h, (tip[2] - front(0, ny)) * 0.62 + 0.05 * h)]));
  } else if (nk === "button" || nk === "small") nose(ball([0, ny, nz + ns * h * 0.3], [ns * h * 0.62, ns * h * 0.54, ns * h * 0.62]));
  else if (nk === "wide") { nose(ball([0, ny, nz + ns * h * 0.25], [ns * h * 1.05, ns * h * 0.52, ns * h * 0.62])); }
  else if (nk === "long") { noseTip = [0.02 * h, ny - ns * h * 0.35, nz + ns * h * 1.7]; nose({ kind: "loft", rings: bar("head", [0, ny + ns * h * 0.35, nz - 0.03 * h], noseTip, ns * h * 0.34, ns * h * 0.5) }); }
  else if (nk === "hook") { const m: P3 = [0, ny + ns * h * 0.1, nz + ns * h * 0.95]; noseTip = [0, ny - ns * h * 0.75, nz + ns * h * 0.9]; nose({ kind: "loft", rings: bar("head", [0, ny + ns * h * 0.6, nz - 0.02 * h], m, ns * h * 0.28, ns * h * 0.42) }); nose({ kind: "loft", rings: bar("head", m, noseTip, ns * h * 0.42, ns * h * 0.16) }); }
  else if (nk === "beak") {
    const k = Math.max(0.25, ns) * h * 1.6, by = Math.min(ny, 0), bz = front(0, by), base = Math.min(rx, h) * 0.42; noseTip = [0, by - k * 0.12, bz + k];
    nose({ kind: "loft", rings: bar("head", [0, by + base * 0.1, bz - base * 0.5], noseTip, base, base * 0.12) }, fc.nose.color ?? "#e8a33a");
    mouthAt = [0, by - base * 0.1, bz + k * 0.5]; mouthN = [0, -0.2, 0.98];
  }
  // a mouth never sits on the nose, nor under a beard's surface
  if (!muzzle && nk !== "beak") { const lo = Z && nk !== "none" ? (() => { const q = noseLine(Z, eyeY / h, -0.62); return q.tip[1] - q.r * 1.15 - 0.09; })() : nk === "none" || nk === "trunk" ? 1 : Math.min(fc.nose.y - (K && K.real > 0.8 ? 0.1 : ns * 0.6) - 0.12, K && eyes.length ? (eyeY - eyeR) / h - 0.1 : 1), y = clamp(Math.min(fc.mouth.y, lo), -0.86, 0.4) * h; mouthAt = [0, y, front(0, y) + (["short", "full", "long"].includes(fc.beard.kind) ? 0.09 * h : 0)]; mouthN = normal(0, y); }
  if (nk === "trunk") mouthAt = [0, -0.6 * h, front(0, -0.6 * h)];
  const mouthW = Math.min(fc.mouth.width * (muzzle ? rx * 0.62 : headAt(mouthAt[1]).rx), h * 0.95);
  const bk = fc.brows.kind, real = K ? K.real : 0, browY = Math.min(K && B && real > 0.8 ? Math.max(eyeY + eyeR * 1.15, (B.face.browY * 2 - 1) * h) : eyeY + eyeR * 1.32, h * 0.8), bt = (Z ? { thin: 0.1, thick: 0.13, bushy: 0.17, one: 0.13, none: 0 } : { thin: 0.045, thick: 0.085, bushy: 0.13, one: 0.1, none: 0 })[bk] * h * (Z ? by(Z.brows, 0.8, 1.35) : K ? mix(1, K.brow * 0.9, real) : 1);
  const brows: FaceRig["brows"] = bk === "none" || !eyes.length || fc.eyes.kind === "visor" ? [] : (fc.eyes.kind === "one" || bk === "one" ? [0] : [-1, 1]).map((s) => {
    const a = s ? s * Math.max(0.03 * h, eyeX - eyeR * 0.85) : -(eyeX + eyeR), b = s ? s * (eyeX + eyeR * 0.95) : eyeX + eyeR, z = (x: number) => front(x, browY) + 0.03 * h;
    return { inner: [a, browY, z(a)], outer: [b, browY, z(b)], thick: bt, side: s as -1 | 0 | 1 };
  });
  const face: FaceRig = { eyes, mouth: { at: mouthAt, n: mouthN, w: mouthW }, brows, nose: noseTip };
  if (/\beye[- ]?patch\b|\bpatch over (?:his|her|one|the|its) (?:\w+ )?eye\b/i.test(r.says) && eyes.length > 1) {
    const e = eyes[eyes.length - 1], y = e.at[1] + 0.1 * h, q = headAt(y); put({ what: "glasses", group: "head", mat: "leather", color: "#1f1b1c", layer: 3, shape: { kind: "solid", solid: "ball", bone: "head", at: add(e.at, [0, 0, e.r * 0.3]), size: [e.r * 1.4, e.r * 1.35, e.r * 1.02], rot: [0, 0, 0] } });
    put({ what: "glasses", group: "head", mat: "leather", color: "#1f1b1c", layer: 3, shape: { kind: "solid", solid: "ring", bone: "head", at: [0, y, q.cz ?? 0], size: [q.rx * 1.03, 0.05 * h, q.rz * 1.03], rot: [0, 0, e.at[0] > 0 ? -9 : 9] } });
  }
  if (fc.eyes.glasses) for (const e of eyes) put({ what: "glasses", group: "head", mat: "plastic", color: "#1d1715", layer: 3, shape: { kind: "solid", solid: "ring", bone: "head", at: add(e.at, [0, 0, e.r * 0.55]), size: [e.r * 1.42, e.r * 0.11, e.r * 1.42], rot: [90, 0, 0] } });

  // ───── hair and beard ─────
  const hair = r.hair, hc = hair.color, hs = hair.style, hatted = r.garments.some((g) => g.slot === "head");
  const eyeTop = (eyes.length ? eyeY + eyeR : 0) + 0.2 * h, /* (forehead between the eyes and the hair: a fringe down on the eyes is a mask) */ line = clamp(Math.max(eyeTop, B ? (B.face.hair * 2 - 1) * h : 0.5 * h), 0, 0.8 * h), vol = (0.03 + 0.09 * hair.volume) * h;
  const hairPart = (shape: Shape, layer: Part["layer"] = 1) => put({ what: "hair", group: "head", mat: "hair", color: hc, layer, shape });
  const grown = K && !onBody && hs !== "none" && hs !== "bald" ? (Z ? clayHair : hairOf)(hs, hair.volume, hair.length, { h, rx, rz, at: headAt, hatted, vol, L: K, curl: dr, clear: (eyeTop / h) + 0.02 }) : null;
  if (grown) for (const q of grown.pieces) put({ /* (a bun or a curl at the back is a thing of its own: view.ts leaves it out when the head hides it) */ what: q.skin ? "mark" : q.tie || q.back ? "worn" : "hair", group: "head", mat: q.skin ? skinMat : q.tie ? "cloth" : "hair", color: q.skin ? blendHex(skin, hc, 0.25) : q.tie ? tieOf(r) : hc, layer: q.layer, shape: q.shape }, q.id);
  else if (!onBody && hs !== "none" && hs !== "bald") {
    const puff = hs === "afro" ? (hatted ? 0.18 : 0.3 + 0.32 * hair.volume) * h : hs === "mop" || hs === "curly" ? vol * 1.5 : hs === "crop" ? 0.02 * h : vol;
    if (hs !== "fringe-bald") hairPart({ kind: "loft", rings: headRings(line, h * 0.985, (t) => puff * (0.72 + 0.28 * t), { steps: 7, dz: -0.05 * h }) });
    const down = hs === "bob" ? -0.75 : hs === "long" || hs === "locs" ? -(0.9 + 2.4 * Math.max(0.25, hair.length)) : hs === "afro" ? -0.35 : hs === "mop" ? -0.3 : hs === "fringe-bald" ? -0.4 : B ? -0.5 : -0.28;
    const rings: Ring[] = Array.from({ length: 9 }, (_, i) => { const t = i / 8, y = mix(hs === "fringe-bald" ? 0.32 * h : line + 0.04 * h, down * h, t), g = headAt(Math.max(-0.45 * h, y)), p = hs === "bob" ? puff + 0.1 * h * t : puff; return { bone: "head", y, rx: g.rx + p, rz: g.rz + p, cz: -0.05 * h - (y < -0.8 * h ? 0.12 * h : 0), n: 2, arc: hs === "bob" || hs === "long" || hs === "locs" ? [62, 298] : B && hs !== "fringe-bald" ? [mix(70, 118, smooth(0.1, 0.95, t)), mix(290, 242, smooth(0.1, 0.95, t))] : [78, 282] }; });
    hairPart({ kind: "loft", rings });
    const top = h + puff * 0.8;
    if (hs === "bun") { const k = clamp(0.4 + hair.volume, 1, 2); /* (a huge bun is huge) */ hairPart(ball([0, h * (hatted ? 0.1 : 1.02 + 0.2 * (k - 1)), -rz * (hatted ? 1.1 : 0.5)], [0.36 * h * k, 0.32 * h * k, 0.36 * h * k])); }
    if (hs === "mop" || hs === "curly") for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42, k = 0.24 + 0.1 * dr(`curl${i}`); hairPart(ball([Math.sin(a) * rx * 0.95, line + (hatted ? 0 : 0.16 * h) + Math.cos(a * 1.4) * 0.16 * h, Math.cos(a) * rz * 0.78], [k * h, k * h * 0.9, k * h * 0.8])); }
    // (the tufts stand front to back as well as side to side: the same head of spikes from the side)
    if (hs === "spiky" && !hatted) for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.44, z = [0.1, -0.5, 0.52, -0.2, -0.78, 0.3][i], k = (0.32 + 0.2 * hair.volume) * h * (0.8 + 0.4 * dr(`sp${i}`)); hairPart({ kind: "loft", rings: bar("head", [Math.sin(a) * rx * 0.75, Math.cos(a) * h * 0.86, z * rz], [Math.sin(a) * (rx * 0.9 + k * 0.7), Math.cos(a) * h * 0.9 + k * (1 - 0.25 * Math.abs(z)), z * rz * 1.35 - 0.05 * h], 0.2 * h, 0.02 * h) }); }
    if (hs === "side-part") hairPart(ball([rx * 0.32, line + 0.14 * h, rz * 0.62], [rx * 0.7, 0.2 * h, 0.4 * rz], [0, 0, -14]));
    if (hs === "locs") for (let i = 0; i < 6; i++) { const a = 1.25 + (i / 5) * 3.78, y1 = down * h; hairPart({ kind: "loft", rings: bar("head", [Math.sin(a) * rx * 1.05, 0.1 * h, Math.cos(a) * rz], [Math.sin(a) * rx * 1.12, y1, Math.cos(a) * rz * 1.05], 0.1 * h, 0.07 * h) }); }
    void top;
  }
  if (Z && !onBody) {
    const space = { h, rx, rz, at: headAt, hatted, vol, L: K!, curl: dr, clear: 0 }, hairs = (l: Shape[], layer: 1 | 2) => { for (const shape of l) put({ what: "beard", group: "head", mat: "hair", color: hc, layer, shape }); };
    hairs(clayBeard(fc.beard.kind, fc.beard.length, mouthAt[1], space), 1); hairs(clayMoustache(fc.moustache.kind, fc.moustache.width, mix(mouthAt[1], noseTip[1] - noseLine(Z, eyeY / h, -0.62).r * h, 0.62), space, front), 2);
  }
  if (fc.beard.kind !== "none" && !onBody && (!Z || fc.beard.kind === "stubble")) {
    const long = { stubble: 0, goatee: 0.35, short: 0.1, full: 0.5, long: 1.4, none: 0 }[fc.beard.kind] * h * (0.5 + fc.beard.length), my = mouthAt[1], pad = fc.beard.kind === "stubble" ? 0.012 * h : 0.075 * h;
    if (B && fc.beard.kind !== "goatee")
      // in front of each ear, along the jaw and over the chin; it closes under the mouth, and the lips stay clear
      for (const s of [-1, 1]) put({ what: "beard", group: "head", mat: "hair", color: hc, layer: 1, shape: { kind: "loft", rings: Array.from({ length: 11 }, (_, i) => { const t = i / 10, y = mix((K ? 0.12 : 0.02) * h, -0.97 * h, t), g = headAt(y), q = pad * (0.5 + 0.7 * smooth(0, 0.5, t)), close = K ? /* (the round styles draw the mouth a little lower than it is) */ smooth(my - (K.real < 0.4 ? 0.2 : 0.1) * h, my - (K.real < 0.4 ? 0.4 : 0.3) * h, y) : smooth((my - 0.02 * h - 0.02 * h) / (-0.99 * h), (my - 0.24 * h) / (-0.99 * h), t), inner = mix(mix(72, 46, smooth(0, 0.6, t)), -4, close); return { bone: "head", y, rx: g.rx + q, rz: g.rz + q, cz: g.cz, n: g.n, arc: ((o) => (s > 0 ? [inner, o] : [-o, -inner]))(K ? /* (it starts before the ear) */ Math.max(inner + 4, mix(72, 100, smooth(0.12, 0.45, t))) : 102) as [number, number] }; }) } });
    else if (fc.beard.kind !== "goatee")
      // down both cheeks from the ears and round the chin: the mouth and the skin about it stay open
      for (const [y, arc] of [[Math.min(-0.1 * h, my + 0.14 * h), [44, 98]], [Math.min(-0.1 * h, my + 0.14 * h), [-98, -44]], [my - 0.17 * h, [-62, 62]]] as [number, [number, number]][]) put({ what: "beard", group: "head", mat: "hair", color: hc, layer: 1, shape: { kind: "loft", rings: headRings(y, -h * 0.94, pad, { arc, steps: 7 }) } });
    if (long > 0) { const w = fc.beard.kind === "goatee" ? 0.2 * h : headAt(-0.75 * h).rx * 0.82; if (B) put({ what: "beard", group: "head", mat: "hair", color: hc, layer: 1, shape: { kind: "loft", rings: [[0, 0.8], [0.3, 0.95], [0.6, 0.78], [0.85, 0.46], [1, 0.12]].map(([t, k]) => ({ bone: "head", y: -0.74 * h - t * (long * 0.8 + 0.24 * h), rx: w * k, rz: (K ? 0.32 : 0.36) * h * k, cz: rz * mix(0.42, 0.55, t) })) } }); else put({ what: "beard", group: "head", mat: "hair", color: hc, layer: 1, shape: { kind: "loft", rings: [0, 0.35, 0.7, 1].map((t) => ({ bone: "head", y: -0.72 * h - t * (long + 0.2 * h), rx: w * (1 - t * 0.85), rz: 0.3 * h * (1 - t * 0.7), cz: rz * 0.5 })) } }); }
  }
  if (fc.moustache.kind !== "none" && !onBody && !Z) { const k = fc.moustache.kind, y = mix(mouthAt[1], Math.min(ny, mouthAt[1] + 0.4 * h), 0.55), w = Math.min(rx * 0.9, fc.moustache.width * rx), t = { thin: 0.045, thick: 0.1, handlebar: 0.075, walrus: 0.14, none: 0 }[k] * h * (K ? mix(1, 0.72, K.real) : 1); for (const s of [-1, 1]) put({ what: "beard", group: "head", mat: "hair", color: hc, layer: 2, shape: { kind: "loft", rings: bar("head", [s * 0.02 * h, y, front(0, y) + 0.06 * h], [s * w, y + (k === "handlebar" ? 0.16 : k === "walrus" ? -0.16 : -0.05) * h, front(w * 0.8, y) + 0.03 * h], t, t * 0.35) } }); }

  // ───── limbs ─────
  const limbs: Limb[] = [];
  const A = r.arms, G = r.legs, armR = Math.min(A.thick * H, RX * 1.2 + 0.02), legR = G.thick * H;
  const nArms = A.kind === "none" ? 0 : r.plan === "blob" && A.kind === "tentacle" ? Math.min(2, A.count) : A.count;
  const winged = form === "level" && A.kind === "wing";
  for (let i = 0; i < nArms; i++) {
    const s = (nArms === 1 ? -1 : i % 2 ? 1 : -1) as -1 | 1, u = form === "bird" ? 0.74 : winged ? 0.8 : form === "fish" ? 0.72 : onBody ? 0.42 - 0.12 * Math.floor(i / 2) : 0.9 - 0.17 * Math.floor(i / 2), p = spot(u), g = girth(u);
    const len = A.length * H, tent = A.kind === "tentacle", k = tent ? 7 : 2, hand = B ? B.hand.len * 0.4 * H : tent || A.kind === "wing" || A.kind === "flipper" ? armR * 0.7 : Math.min(armR * 1.35 * A.hand, h * 0.9 + 0.02);
    if (V && B) { const q = spot(V.shoulder), a = V.limb("arm", 0.12), w = V.limb("arm", 1); limbs.push({ id: `arm${i}`, use: "arm", kind: A.kind, side: s, bone: q.bone, at: [s * B.shoulderX * H, q.y, girth(V.shoulder).cz * 0.6], seg: [B.upper * H, B.fore * H], r0: (a.rx + a.rz) / 2, r1: w.rz, end: hand, knee: -1, phase: i % 2 ? 0.5 : 0, stand: [0, 0, 0], color: skin }); continue; }
    limbs.push({ id: `arm${i}`, use: "arm", kind: A.kind, side: s, bone: p.bone, at: [s * Math.max(0, g.rx - armR * (form === "upright" ? 0.35 : 0.2)), p.y, winged ? -g.rz * 0.5 : g.cz * 0.5], seg: Array.from({ length: k }, () => Math.max(0.02 * H, len - hand * 0.8) / k), r0: armR * (tent ? 1.2 : 1.08), r1: armR * (tent ? 0.45 : 0.86), end: hand, knee: -1, phase: i % 2 ? 0.5 : 0, stand: [0, 0, 0], color: skin });
  }
  const kd = G.kind, footR = V ? V.sole / 0.55 : kd === "wheel" ? Math.min(legR * 2.4 * G.foot, legLen * 0.8) : kd === "peg" || kd === "tentacle" ? legR * 0.6 : Math.min(legR * 1.25 * G.foot, legLen * 0.45);
  const pairs = Math.ceil(legs / 2), many = r.plan === "many-legged" || (form === "level" && legs > 4);
  for (let i = 0; i < legs; i++) {
    const s = (legs === 1 ? 0 : i % 2 ? 1 : -1) as -1 | 0 | 1, j = Math.floor(i / 2), level = form === "level", stem = kd === "wheel";
    const u = level ? mix(0.93, 0.08, pairs > 1 ? j / (pairs - 1) : 0.5) : form === "bird" ? 0.42 : form === "snake" || form === "fish" ? 0.5 : 0.02;
    const p = spot(u), g = girth(u), up = form === "upright";
    if (V && B) { const a = V.limb("leg", 0.12), w = V.limb("leg", 1), X = B.hipX * H; limbs.push({ id: `leg${i}`, use: "leg", kind: kd, side: s, bone: "s0", at: [s * X, 0, 0], seg: [B.thigh * H, B.shin * H], r0: a.rz, r1: w.rz, end: footR, knee: 1, phase: s > 0 ? 0.5 : 0, stand: [s * Math.max(X, (feet / 2) * H), V.sole, (s > 0 ? 0.024 : -0.012) * H * (0.4 + B.stance.hip)], color: skin }); continue; }
    if (horse) { const Z = j ? -barrel * 0.86 : -barrelR * 0.1, X2 = barrelR * 0.58, low2 = footR * 0.55, up2 = hip - barrelR * 0.55, reach2 = (up2 - low2) * 1.02 + 0.01 * H; limbs.push({ id: `leg${i}`, use: "leg", kind: kd === "leg" ? "hoof" : kd, side: s, bone: "barrel", at: [s * X2, -barrelR * 0.55, Z], seg: [reach2 / 2, reach2 / 2], r0: legR * 1.35, r1: legR * 0.85, end: footR, knee: j ? -1 : 1, phase: ((s > 0 ? 0.5 : 0) + (j ? 0.25 : 0)) % 1, stand: [s * X2, low2, Z], color: lower }); continue; }
    const spread = up && pairs > 1 ? (j / (pairs - 1) - 0.5) * -1.5 * g.rz : 0;
    const X = up ? Math.max(legR * 0.85, Math.min(g.rx * 0.55, g.rx - legR * 0.7)) : level ? g.rx * (many ? 0.8 : 0.6) : g.rx * 0.45;
    const rootY = up ? hip : form === "bird" ? hip + Math.cos((pitch * Math.PI) / 180) * L * u - g.rz * 0.3 : hip - g.rz * 0.3;
    const zz = up ? spread : form === "bird" ? 0 : (u - 0.5) * L;
    const out = many ? legLen * 0.75 : up ? G.bow * legLen * 0.2 : legR * 0.2, low = kd === "wheel" ? footR : kd === "peg" ? 0.01 * H : footR * 0.55;
    const reach = Math.max(0.03 * H, Math.hypot(rootY - low, out) * (many ? 1.35 : 1.012));
    limbs.push({ id: `leg${i}`, use: "leg", kind: kd, side: s, bone: p.bone, at: up ? [s * X, p.y, spread] : [s * X, p.y, g.rz * 0.3], seg: kd === "tentacle" ? Array.from({ length: 5 }, () => (reach * 1.15) / 5) : [reach / 2, reach / 2], r0: legR * (stem ? 0.8 : kin ? (j === pairs - 1 ? kin.leg[0] : kin.leg[1]) : up ? 1.08 : 1.25), r1: legR * (stem ? 0.8 : kin ? kin.leg[2] : 0.9), end: footR, knee: form === "bird" || (level && !many && j === pairs - 1) ? -1 : 1, phase: level ? (many ? ((j + (s > 0 ? 1 : 0)) % 2) * 0.5 : (s > 0 ? 0.5 : 0) + (j ? 0.25 : 0)) % 1 : s > 0 ? 0.5 : 0, stand: [s * (X + out), low, zz], color: patched ? DARK_COAT : kd === "bird" ? r.face.nose.color ?? "#d08a34" : kd === "wheel" ? "#33363d" : kd === "hoof" ? skin : skin });
  }
  for (let i = 0; i < tentacleLegs; i++) {
    // an octopus stands on its arms: they leave the body low down, all the way round
    const a = ((i + 0.5) / tentacleLegs) * Math.PI * 2, long = Math.max(0.35, A.kind === "tentacle" ? A.length : G.length) * H * 0.8, t = A.kind === "tentacle" ? armR : legR, g = girth(0.03);
    limbs.push({ id: `leg${legs + i}`, use: "leg", kind: "tentacle", side: Math.sin(a) < -0.2 ? -1 : Math.sin(a) > 0.2 ? 1 : 0, bone: "s0", at: [Math.sin(a) * g.rx * 0.6, 0.05 * L, Math.cos(a) * g.rz * 0.6], seg: Array.from({ length: 6 }, () => long / 6), r0: t * 1.35, r1: t * 0.4, end: 0, knee: 1, phase: (i * 0.382) % 1, stand: [Math.sin(a) * (g.rx * 0.6 + long * 0.72), t * 0.45, Math.cos(a) * (g.rz * 0.6 + long * 0.5)], color: skin });
  }
  if (merm) { const long = 0.66 * H; limbs.push({ id: "tail99", use: "tail", kind: "tail", side: 0, bone: "s0", at: [0, 0.1 * L, 0], seg: Array.from({ length: 8 }, () => long / 8), r0: girth(0.05).rx * 0.96, r1: 0.022 * H, end: 0, knee: 1, phase: 0, stand: [0, 0, 0], color: lower }); }
  const trunk = r.extras.find((e) => e.kind === "trunk");
  const pegLeg = /\b(?:wooden|peg)[- ]?leg(?:ged)?\b|\bleg of wood\b|কাঠের পা/i.test(r.says), hookHand = /\bhook(?:ed)?[- ]hand\b|\bhook (?:for|instead of|in place of) (?:a|his|her|the|one) (?:\w+ )?hand\b|\bhand is a hook\b/i.test(r.says);
  if (nk === "trunk" || trunk) { const long = (trunk ? Math.max(0.2, trunk.size) : 0.42) * H, tr = Math.min(rx, h) * 0.36; limbs.push({ id: "trunk", use: "trunk", kind: "trunk", side: 0, bone: "head", at: [0, ny - 0.05 * h, front(0, ny) - tr * 0.4], seg: Array.from({ length: 7 }, () => long / 7), r0: tr, r1: tr * 0.5, end: tr * 0.5, knee: 1, phase: 0, stand: [0, 0, 0], color: trunk?.color ?? skin }); }
  r.extras.forEach((e, i) => { if (e.kind !== "tail") return; const g = girth(0), long = Math.max(0.08, e.size) * H, t = Math.min(g.rz * 0.5, Math.max(0.014 * H, long * (kin ? kin.tail.thick : /thick|bushy|fluffy|fox/i.test(`${e.what} ${r.says} ${r.signature.what}`) ? 0.15 : 0.09))), level = form !== "upright"; limbs.push({ id: `tail${i}`, use: "tail", kind: "tail", side: 0, bone: horse ? "barrel" : "s0", at: horse ? [0, barrelR * 0.2, -barrel * 1.02] : level ? [0, -0.05 * L, kin ? g.cz - g.rz * 0.55 : -g.rz * 0.25] : [0, 0.06 * L, -g.rz * 0.8], seg: Array.from({ length: 6 }, () => long / 6), r0: t, r1: t * 0.55, end: 0, knee: 1, phase: 0, stand: [0, 0, 0], color: e.color ?? skin }); });
  if (!onBody && (hs === "ponytail" || hs === "braid") && grown?.way !== "two-plaits") { const long = (0.8 + 2.2 * hair.length) * h, py = K ? (hs === "braid" ? -0.38 : 0.42) * h : 0, pg = headAt(py); limbs.push({ id: "pony", use: "tail", kind: "hair", side: 0, bone: "head", at: K ? [0, py, pg.cz - pg.rz - (hs === "braid" ? 0.02 : 0.1) * h] : [0, hs === "braid" ? 0 : h * 0.5, -rz - vol * 0.4], seg: Array.from({ length: 5 }, () => long / 5), r0: (K ? (hs === "braid" ? 0.15 : 0.17) : 0.24) * h, r1: (K ? 0.075 : 0.1) * h, end: 0, knee: 1, phase: 0, stand: [0, 0, 0], color: hc }); }

  // the clothes that cover limbs change what a limb is painted
  const G0 = r.garments, idx = (slot: Garment["slot"]) => G0.findIndex((g) => g.slot === slot);
  const boots = idx("feet"), gloves = G0.findIndex((g) => g.slot === "hands" && !ONWRIST.test(g.what));
  for (const l of limbs) {
    const N = l.seg.length, group = l.use === "trunk" || l.id === "pony" ? "head" : l.id === "tail99" ? "leg99" : l.use === "tail" ? "tail" : l.id, mat: Material = l.kind === "hair" ? "hair" : l.kind === "rod" || l.kind === "wheel" ? "metal" : l.kind === "peg" && r.plan !== "machine" ? "wood" : skinMat, ln = l.seg[0];
    const hair2 = l.kind === "hair";
    // bird legs, rods and wheels' stems are thin all along; others are fuller at the root
    const lump = (t: number) => l.kind === "hair" && hs === "braid" ? 1 + 0.2 * Math.cos(t * Math.PI * 2 * 4) : l.kind === "leg" || l.kind === "arm" ? 1 + 0.08 * Math.sin(Math.PI * t) : 1;
    /** a fox's brush: thin where it starts, as thick as its neck in the middle, pointed */
    const brush = (t: number) => l.r0 * (0.55 + 1.35 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.86)));
    const per = N > 2 ? 2 : 4;
    const rings: Ring[] = [{ bone: `${l.id}.0`, y: -l.r0 * 0.7, rx: l.r0 * 0.6, rz: l.r0 * 0.6 }];
    for (let i = 0; i < N; i++) for (let k = i ? 1 : 0; k <= per; k++) { const t = (i + k / per) / N, q = l.use === "tail" && !hair2 && (foxy || kin?.tail.end === "brush") ? brush(t) : mix(l.r0, l.r1, t) * lump(t); /* (a bird has a fan of feathers, wider towards its end, no tail to wag) */ const fan = form === "bird" && l.use === "tail" && !hair2; rings.push({ bone: `${l.id}.${i}`, y: (k / per) * ln, rx: fan ? l.r0 * (1.1 + 0.9 * t) : q, rz: fan ? l.r0 * (0.8 + 0.5 * t) : q }); }
    /* (a leg of wood below the knee, a hook where the hand was: the words say so, on one side) */ const stump = l.side > 0 && N === 2 && (l.use === "leg" ? pegLeg : l.use === "arm" && hookHand);
    const real = V && (l.use === "arm" || l.use === "leg") ? V : null; if (real) rings.splice(0, rings.length, ...real.tube(l.id, l.use as "arm" | "leg", 0, stump && l.use === "leg" ? 0.52 : 1));
    const last = mix(l.r0, l.r1, 1); if (!real) rings.push({ bone: `${l.id}.${N - 1}`, y: ln + last * 0.75, rx: last * 0.55, rz: last * 0.55 });
    // waist, hip and thigh are one line: each leg brings its own side of the hips
    // (not when cloth goes round them anyway: two skins and two cloths in one place only fight)
    if (real && l.use === "leg" && !G0.some((g) => g.slot === "bottom" || g.slot === "full")) put({ what: "limb", group, mat, color: l.color, shape: { kind: "loft", rings: real.hipSide(l.side, 0.61, 0, spot) } }, `hip${l.id}`);
    put({ what: hair2 ? "hair" : "limb", group, mat, color: l.color, /* (a ponytail comes out through its tie, over the hair) */ ...(hair2 && K ? { layer: 3 } : {}), shape: { kind: "loft", rings }, ...(l.use === "tail" && !hair2 && l.id !== "tail99" ? { of: { list: "extras" as const, i: Number(l.id.slice(4)) } } : {}) }, l.id);
    const E = `${l.id}.e`, e = l.end;
    const end = (shape: Shape, color = l.color, m: Material = mat, what: PartWhat = l.use === "leg" ? "foot" : "hand") => put({ what, group, mat: m, color, shape });
    const eb = (p: P3, s: P3, rot: P3 = [0, 0, 0], solid: RecipeSolid["shape"] = "ball"): Shape => ({ kind: "solid", solid, bone: E, at: p, size: s, rot });
    if (stump) {
      const wood = "#8a5f38", steel = "#aab2b8";
      if (l.use === "leg") { const q = l.r1, s = V ? V.sole : e * 0.5, l1 = l.seg[1], b1 = `${l.id}.1`; end({ kind: "loft", rings: [[-0.02, 1.5], [0.06, 1.55], [0.14, 1.4]].map(([t, k]) => ({ bone: b1, y: t * l1, rx: q * k, rz: q * k })) }, "#4a3224", "leather"); end({ kind: "loft", rings: [[0.1, 1.05], [0.4, 0.8], [0.75, 0.62], [1, 0.6]].map(([t, k]) => ({ bone: b1, y: t * l1, rx: q * k, rz: q * k })) }, wood, "wood"); end(eb([0, -s * 0.5, 0], [q * 0.72, s * 0.52, q * 0.72], [0, 0, 0], "cylinder"), shadeOf(wood, -0.2), "wood"); }
      else { const q = Math.max(e, 0.03 * H), at: P3[] = [[0, 0.3 * q, 0], [0, 1.1 * q, 0], [-l.side * 0.42 * q, 1.75 * q, 0], [-l.side * 1.05 * q, 1.7 * q, 0], [-l.side * 1.3 * q, 1.1 * q, 0]]; end(eb([0, 0.1 * q, 0], [q * 0.62, q * 0.34, q * 0.62], [0, 0, 0], "cylinder"), "#4a3224", "leather"); for (let i = 1; i < at.length; i++) end({ kind: "loft", rings: bar(E, at[i - 1], at[i], q * 0.2, q * (i === at.length - 1 ? 0.07 : 0.2)) }, steel, "metal"); }
      continue;
    }
    if (l.use === "arm") {
      const c = gloves >= 0 ? G0[gloves].color : l.color, m: Material = gloves >= 0 ? "leather" : mat;
      if (gloves >= 0 && l.kind === "arm" && /box/i.test(G0[gloves].what)) { const q = Math.max(e, 0.034 * H) * 1.5; end(eb([0, q * 0.62, 0], [q * 0.92, q, q * 0.86]), c, m); end(eb([-l.side * q * 0.55, q * 0.5, q * 0.5], [q * 0.36, q * 0.58, q * 0.4]), c, m); continue; }
      if (l.kind === "arm" && V) for (const q of V.hand(E, -l.side)) end("rings" in q ? { kind: "loft", rings: q.rings } : eb(q.ball.at, q.ball.size), c, m);
      else if (l.kind === "arm") { end(eb([0, e * 0.75, 0], [e * 0.82, e, e * 0.62]), c, m); end({ kind: "loft", rings: bar(E, [-l.side * e * 0.3, e * 0.35, e * 0.35], [-l.side * e * 0.5, e * 1.0, e * 0.72], e * 0.26, e * 0.22) }, c, m); }
      else if (l.kind === "claw") for (const s of [-1, 1]) end({ kind: "loft", rings: bar(E, [s * e * 0.25, 0, 0], [s * e * 0.3, e * 1.7, 0], e * 0.55, e * 0.1) }, r.colors.second ?? l.color);
      else if (l.kind === "rod") end(eb([0, e * 0.9, 0], [e, e * 0.34, e], [90, 0, 0], "ring"), r.colors.second ?? "#58656d");
      else if (l.kind === "wing" || l.kind === "flipper") {
        // one broad blade from the shoulder to beyond the tip, thin front to back
        const w = l.kind === "wing" ? Math.max(armR * 2.2, A.length * H * 0.3) : armR * 2, t = armR * 0.5;
        put({ what: "limb", group, mat: skinMat, color: r.colors.second ?? skin, layer: 1, shape: { kind: "loft", rings: [[0, -0.1, 0.35], [0, 0.45, 0.85], [0, 1, 1], [1, 0.5, 0.92], [1, 1, 0.66], [1, 1.45, 0.14]].map(([i, y, k]) => ({ bone: `${l.id}.${i}`, y: y * ln, rx: t * (0.5 + k * 0.5), rz: w * k, cz: -w * 0.5 * k })) } });
      }
    } else if (l.use === "leg") {
      /* (one shoe on: the other foot is bare) */ const shod = boots >= 0 && !(l.side < 0 && /\bone shoe\b/.test(G0[boots].what)), c = shod ? G0[boots].color : l.color, m: Material = shod ? "leather" : mat;
      if (V) end({ kind: "loft", rings: V.foot(E, shod ? 0.0045 * H : 0) }, c, m);
      else if (l.kind === "leg") end(eb([0, 0, e * 0.55], [e * 0.72, e * 0.55, e * 1.25]), c, m);
      else if (l.kind === "hoof") end(eb([0, 0, 0], [l.r1 * 1.2, e * 0.55, l.r1 * 1.25], [0, 0, 0], "cylinder"), "#4a3b33", "horn");
      else if (l.kind === "paw" && foxy && boots < 0) { end(eb([0, 0, e * 0.25], [e * 0.85, e * 0.55, e]), SOCK); put({ what: "limb", group, mat, color: SOCK, layer: 1, shape: { kind: "loft", rings: [[0.38, 1.03], [0.55, 1.12], [1.04, 1.1]].map(([t, q]) => { const v = mix(l.r0, l.r1, (N - 1 + t) / N) * q; return { bone: `${l.id}.${N - 1}`, y: t * ln, rx: v, rz: v }; }) } }); }
      else if (l.kind === "paw") end(eb([0, 0, e * 0.25], [e * 0.85, e * 0.55, e]), c, m);
      else if (l.kind === "bird") for (const a of [-0.55, 0, 0.55, Math.PI]) end({ kind: "loft", rings: bar(E, [0, 0, 0], [Math.sin(a) * e * (a > 3 ? 1 : 2.2), -e * 0.2, Math.cos(a) * e * (a > 3 ? 1 : 2.2)], l.r1 * 0.9, l.r1 * 0.5) });
      else if (l.kind === "wheel") { end(eb([0, 0, 0], [e, l.r1 * 0.9, e], [0, 0, 90], "cylinder"), "#2c2e34", "plastic"); end(eb([0, 0, 0], [e * 0.5, l.r1 * 1.05, e * 0.5], [0, 0, 90], "cylinder"), r.colors.second ?? "#b9bfc6"); }
    } else if (l.id === "tail99") { if (r.mix.lower === "serpent" && !/naga|snake|serpent|নাগ/.test(`${r.says} ${r.signature.what}`.toLowerCase())) for (const s of [-1, 1]) end(eb([s * 0.055 * H, 0.03 * H, 0], [0.07 * H, 0.028 * H, 0.012 * H], [0, 0, s * 28]), r.colors.second ?? l.color, "scale", "extra"); }
    else if (l.use === "tail" && !hair2 && foxy) end({ kind: "loft", rings: [[-0.55, 1.0], [-0.1, 0.98], [0.5, 0.62], [0.95, 0.1]].map(([y, q]) => ({ bone: E, y: y * l.r0 * 2.2, rx: l.r0 * q * 1.06, rz: l.r0 * q * 1.06 })) }, r.colors.second ?? "#fbeedd", mat, "extra");
    else if (l.use === "tail" && !hair2 && kin) { const [a, b] = kin.tail.end === "tuft" ? [3, 4.6] : kin.tail.end === "brush" ? [1.3, 1.6] : [1, 1]; end(eb([0, l.r1 * b * 0.6, 0], [l.r1 * a, l.r1 * b, l.r1 * a]), kin.tail.end === "tuft" ? shadeOf(l.color, -0.45) : l.color, mat, "extra"); }
    else if (l.use === "tail" && !hair2) end(form === "bird" ? eb([0, 0, 0], [l.r0 * 1.9, l.r0 * 1.2, l.r0 * 1.2]) : eb([0, l.r1 * 0.6, 0], [l.r1 * 1.35, l.r1 * 2.2, l.r1 * 1.35]), second, mat, "extra");
  }

  // ───── the marks of a coat: thin shapes on the skin, under the clothes ─────
  if (marked) {
    const kind = r.colors.pattern, mc = r.colors.mark ?? (kind === "stripes" ? "#2b1c16" : second !== skin ? second : "#5a3a26"), out = 0.004 * H, turnOf = (a: number): number => ((a % 360) + 360) % 360;
    /** all the way round, but open: a flat style then shows only the half that faces the viewer */
    const ROUND: [number, number] = [0, 359.9];
    const mark = (group: string, rings: Ring[]) => put({ what: "mark", group, mat: skinMat, color: mc, shape: { kind: "loft", rings } });
    /** a spot round `mid` degrees and height `t`, `wide` degrees to either side and `tall` up and down, on a surface */
    const blot = (group: string, on: (t: number) => Ring, t: number, tall: number, mid: number, wide: number, shape: readonly number[]) => mark(group, shape.map((k, i) => { const q = on(t + (i / (shape.length - 1) - 0.5) * 2 * tall); return { ...q, rx: q.rx + out, rz: q.rz + out, arc: [mid - wide * k, mid + wide * k] as [number, number] }; }));
    const LENS = [0.45, 0.85, 1, 0.8, 0.4], DOT = [0.35, 0.9, 1, 0.9, 0.35], body = (u: number): Ring => { const q = girth(u); return { ...spot(u), rx: q.rx, rz: q.rz, cz: q.cz, n: q.n }; }, bug = r.plan === "many-legged";
    const skull = (y: number): Ring => { const q = headAt(y * h); return { bone: "head", y: y * h, rx: q.rx, rz: q.rz, cz: q.cz, n: q.n }; };
    if (kind === "stripes") {
      const k = form === "snake" ? 12 : 5;
      for (let i = 0; i < k; i++) { const u = mix(0.12, 0.92, i / (k - 1)); if (bug || form === "snake") mark("torso", [-1, 1].map((q) => { const y = body(u + q * 0.036); return { ...y, rx: y.rx + out, rz: y.rz + out, arc: ROUND }; })); else for (const s of [-1, 1]) blot("torso", body, u + s * 0.02, 0.05, 180 - s * 62, 54 - (i % 2) * 12, LENS); }
      if (!onBody && !bug && form !== "snake") {
        const lo = Math.max(eyeTop / h + 0.02, 0.45); if (lo < 0.8) for (const a of [-30, 0, 30]) blot("head", skull, (lo + 0.92) / 2, (0.92 - lo) / 2, a, 9, [0.4, 1, 1, 0.7]);
        for (const s of [-1, 1]) for (const y of [0.05, -0.3]) blot("head", skull, y, 0.075, s * 92, 26, LENS);
      }
    } else {
      const patches = kind === "patches", k = patches ? 5 : 14;
      for (let i = 0; i < k; i++) blot("torso", body, mix(0.14, 0.88, (i + 0.5) / k), patches ? 0.13 : 0.035, turnOf(180 + (i % 2 ? 1 : -1) * mix(18, 98, dr(`mark${i}`))), patches ? 30 + 14 * dr(`wide${i}`) : 8, DOT);
      if (!onBody && patches) blot("head", skull, eyeY / h, 0.42, 62, 30, DOT);
    }
    for (const l of limbs) if ((l.use === "arm" && l.kind === "arm") || l.kind === "paw" || l.kind === "leg" || (l.use === "tail" && l.kind === "tail" && l.id !== "tail99")) {
      if (kind !== "stripes") continue;
      const N = l.seg.length, tailed = l.use === "tail", at2 = (t: number): Ring => { const i = Math.min(N - 1, Math.floor(clamp(t) * N)), q = mix(l.r0, l.r1, t) * (tailed ? 1 : 1 + 0.08 * Math.sin(Math.PI * t)); return { bone: `${l.id}.${i}`, y: (t * N - i) * l.seg[0], rx: q, rz: q }; };
      for (const t of tailed ? [0.22, 0.42, 0.62, 0.82] : [0.2, 0.36, 0.64, 0.8]) { const w = tailed ? 0.035 : 0.03; mark(tailed ? "tail" : l.id, [-w, w].map((d) => { const q = at2(t + d); return { ...q, rx: q.rx + out, rz: q.rz + out, arc: ROUND }; })); }
    }
  }

  // ───── clothes ─────
  const legSpan = Math.max(0, legLen - footR * 0.6), g0 = girth(0.02), wrapUp = form === "upright";
  // (on a real body the cloth is cut wider than the hips at the hem, and the legs in it are thinner than their thighs)
  const skirt = V ? { r0: g0.rx, z0: g0.rz * 1.1, len: legSpan } : { r0: g0.rx, z0: g0.rz, len: legSpan };
  let cape = 0;
  const legsOf: SkirtLegs = limbs, wrapOf = isSari;
  /** cloth lies close to a real body: a shirt is a few millimetres of air, not a barrel round it */
  const airy = V && B ? /* (loose in lightShadow, close in retro3d: DESIGN 5.5) */ ({ lightShadow: 1.7, retro3d: 0.75 } as Record<string, number>)[B.style] ?? 1 : 1, ease = airy * (V && B ? 0.34 * Math.sqrt(Math.max(1, B.trunk[7][1] / 0.1)) : 1);
  /** how far cloth stands off a limb so that it falls straight: it never follows the leg in again below the knee */
  const falls = (use: "arm" | "leg", pad: number, k: number, flare: number) => (t: number) => { const mid = V!.limb(use, 0.5), q = V!.limb(use, t); return Math.max(pad, t > 0.5 ? Math.max(mid.rx * k - q.rx, mid.rz * k * 0.94 - q.rz) : 0) + flare * 0.05 * H * t; };
  const hatLine = Z ? clamp(eyeTop + 0.14 * h, 0.4 * h, 0.72 * h) : clamp(Math.max(eyeTop + 0.02 * h, 0.4 * h), 0, 0.72 * h);
  // what is worn over something else is put on after it, whichever the list names first: a long shirt over its lungi, the wrap of a sari over the blouse
  /* (in clay a shirt hangs as far as its design says, over the trousers) */ const falls0 = (g: Garment) => (Z && fallsTo(g) < g.length ? Math.min(g.length, 0.1) : fallsTo(g));
  const over = (g: Garment) => (isSari(g) ? 2 : (g.slot === "top" || g.slot === "full") && (V ? falls0(g) : g.length) > 0.12 ? 1 : 0), wrapsLow = G0.some((g) => g.slot === "bottom" && has(g.what, W.skirt) && !has(g.what, W.trousers));
  [...G0.keys()].sort((a, b) => over(G0[a]) - over(G0[b])).forEach((i) => {
    const g = G0[i], of = { list: "garments" as const, i }, what = g.what, loose = { fitted: 0.012, loose: 0.03, tube: 0.022, flared: 0.03, wrap: 0.034, cape: 0.04, brimmed: 0.03, cap: 0.02, cone: 0.03, band: 0.02, shell: 0.05 }[g.shape] * H * (0.5 + Math.min(1, RX / (0.14 * H)) * 0.5) * ease + (V && g.slot !== "bottom" ? 0.004 * H * ease : 0);
    const made = !!Z; const cloth = (shape: Shape, o: Partial<Part> = {}) => put({ what: "garment", group: "torso", mat: "cloth", color: g.color, color2: g.color2, pattern: g.pattern === "none" ? undefined : g.pattern, layer: 1, shape, of, ...o });
    const sleeves = (pad: number, layer: Part["layer"], def: number) => {
      const reach = g.sleeve ?? (has(what, W.noSleeve) ? 0 : has(what, W.shortSleeve) ? 0.38 : def);
      if (reach <= 0.02) return;
      for (const l of limbs) if (l.use === "arm" && ["arm", "rod", "claw"].includes(l.kind)) {
        if (V) { cloth({ kind: "loft", rings: V.tube(l.id, "arm", 0, Math.min(0.96, reach), falls("arm", pad + 0.002 * H, g.shape === "fitted" ? 0.8 : K ? 0.93 : 1.02, g.flare > 0.5 ? g.flare * 0.7 : 0)) }, { what: "sleeve", group: l.id, layer }); continue; }
        const ln = l.seg[0], rings: Ring[] = [{ bone: `${l.id}.0`, y: -l.r0 * 0.75, rx: l.r0 * 0.85 + pad, rz: l.r0 * 0.85 + pad }];
        for (let k = 0; k <= 8; k++) { const t = (k / 8) * Math.min(0.97, reach), b = t < 0.5 ? 0 : 1, q = mix(l.r0, l.r1, t) + pad * (1 + (g.flare > 0.5 ? t * g.flare * 1.6 : 0)); rings.push({ bone: `${l.id}.${b}`, y: (t * 2 - b) * ln, rx: q, rz: q }); }
        cloth({ kind: "loft", rings }, { what: "sleeve", group: l.id, layer });
      }
    };
    /** cloth hanging round the legs from the hip, down to `long` of them; `arc` leaves it open */
    const hang = (long: number, pad: number, o: Partial<Part> = {}, arc?: [number, number], from = 0.14, all?: (rings: Ring[]) => void) => {
      if (legSpan < 0.04 * H || !wrapUp) return;
      if (V && B) {
        // down from the waist over the hips in one piece, then straight to the hem, and never narrower than the legs in it
        const end = Math.min(0.97, long), soft = B.soft ? 0.012 * H : 0, way = hangOf(g, wrapOf(g)), seat = girth(0.03), rings: Ring[] = around(0, from, () => pad, arc ? { arc } : {}).reverse();
        // (the seat goes a little below the hip joint: under somebody who sits it is the cloth they sit on)
        if (K) { const q = rings[rings.length - 1]; rings.push({ ...q, y: q.y - 0.018 * H, rx: q.rx * 1.03, rz: q.rz + 0.026 * H, cz: (q.cz ?? 0) + 0.016 * H, n: 3.6 }); }
        // (one ring in the middle of each hanging bone: every bone opens by its own amount in a stride, and rings side by side on two of them would be a stair)
        for (const t of (B.soft || (K && K.real < 0.5) ? [0.19, 0.49, 0.56, 0.7] : [0.19, 0.49, 0.7]).filter((q) => q < end - 0.06).concat(end)) { const b = Math.min(3, Math.floor((t - 1e-6) * 4)), k = spread(way, g.flare, t); let x = 0, z = 0; for (const l of limbs) if (l.use === "leg") { const w = V.limb("leg", t); x = Math.max(x, Math.abs(mix(l.at[0], l.stand[0], t)) + w.rx); z = Math.max(z, Math.abs(mix(l.at[2], l.stand[2], t)) + w.rz + Math.abs(w.cz)); } rings.push({ bone: `k${b}`, y: (t * 4 - b) * (legSpan / 4), rx: Math.max((seat.rx + pad) * k, x + pad * 2 + soft), rz: Math.max((mix(seat.rz * 1.08, seat.rx * 0.88, t) + pad) * k, /* (what solve.ts measures a stride against) */ skirt.z0 * 0.96 + pad + Math.abs(seat.cz) * 0.5 * (1 - smooth(0, 0.5, t)) + (0.004 + 0.009 * smooth(0.3, 0.45, t) * (1 - smooth(0.6, 0.8, t))) * H, z + pad * 2 + soft), cz: seat.cz * (1 - smooth(0, 0.5, t)), n: mix(3.2, 3.8, smooth(0.1, 0.5, t)), /* (a bone that points down has its x the other way) */ ...(arc ? { arc: [-arc[0], -arc[1]] as [number, number] } : {}) }); }
        // the front of the cloth runs down in one line: what lies over and under the seat ring shares its depth, or it is a bump at the hip
        if (K) { const n = rings.findIndex((r) => /^k/.test(r.bone)), front = (r: Ring) => (r.cz ?? 0) + r.rz, F = n > 1 ? front(rings[n - 1]) : 0, push = (j: number, f: number) => { const r = rings[j], b = (r.cz ?? 0) - r.rz, z = Math.max(front(r), f); rings[j] = { ...r, rz: (z - b) / 2, cz: (z + b) / 2 }; }; if (n > 1) { const f0 = front(rings[0]); for (let j = 1; j < n - 1; j++) push(j, mix(f0, F, smooth(0, 0.75, j / (n - 1)))); push(n, F - 0.002 * H); } }
        // a tunic falls from the chest to the hips and does not go in with the waist; a woman's is cut a little closer
        if (K && all && way === "straight") { const up = rings.filter((r) => /^s/.test(r.bone)), top = up.slice(0, Math.ceil(up.length / 2)).reduce((m, r) => (r.rx > m.rx ? r : m), up[0]), n = up.indexOf(top), low = up[up.length - 1], close = K.sex === "f" ? 0.9 : 0.97; up.forEach((r, j) => { if (j <= n || r === low) return; const u = (j - n) / (up.length - 1 - n), at = rings.indexOf(r); rings[at] = { ...r, rx: Math.max(r.rx, mix(top.rx, low.rx, u) * mix(1, close, Math.sin(Math.PI * u))), rz: Math.max(r.rz, mix(top.rz, low.rz, u) * mix(1, close, Math.sin(Math.PI * u))) }; }); }
        if (all) all(rings); else cloth({ kind: "loft", rings }, { group: "skirt", ...o });
        if (K && !Z && !arc) {
          const lay = lies(B.style === "clay" || B.style === "retro3d", H);
          /* (a style of round simple outlines draws its own shape round the cloth: strips would hang beside it) */ if (K && K.real > 0.4) for (const q of [...folds(way, rings, lay), ...(way === "straight" && all && long > 0.2 ? slits(rings, lay) : [])]) put({ what: "mark", group: all ? "torso" : "skirt", mat: "cloth", color: blendHex(g.color, "#140e12", q.dark), layer: 2, of, shape: { kind: "loft", rings: q.rings } }, `${q.id}.${i}`);
          // the knot of a lungi, a little to one side of the middle
          if (K && K.real > 0.4 && way === "lungi" && !all && /lungi|লুঙ্গি/i.test(what)) { const w = rings.filter((r) => /^s/.test(r.bone)), t = w[Math.min(w.length - 1, 1)]; cloth({ kind: "solid", solid: "ball", bone: t.bone, at: [0.016 * H, t.y, (t.cz ?? 0) + t.rz - 0.002 * H], size: [0.022 * H, 0.016 * H, 0.008 * H], rot: [0, 0, 14] }, { what: "worn", group: "skirt", layer: 3, color: blendHex(g.color, "#140e12", 0.1), pattern: undefined }); }
        }
        return;
      }
      const k = Math.max(2, Math.ceil(long * 6)), flare = Math.min(g.flare, 1.2);
      const rings: Ring[] = [{ ...spot(0.05), rx: g0.rx + pad, rz: g0.rz + pad, cz: g0.cz, ...(arc ? { arc } : {}) }];
      for (let q = 1; q <= k; q++) { const t = (q / k) * Math.min(0.98, long), b = Math.min(3, Math.floor(t * 4)), wide = 1 + flare * 0.55 * t; /* (never narrower than the legs it hides) */ const own = legsAt(legsOf, t); rings.push({ bone: `k${b}`, y: (t * 4 - b) * (legSpan / 4), rx: Math.max((g0.rx * 0.96 + pad) * wide, own.x + pad * 0.7), rz: Math.max((Math.max(g0.rz, g0.rx * 0.5) * 0.96 + pad) * wide, own.z + pad * 0.7), ...(arc ? { arc } : {}) }); }
      cloth({ kind: "loft", rings }, { group: "skirt", ...o });
    };
    const legsIn = (long: number, pad: number) => {
      if (V) {
        // under a shirt that hangs over them trousers end lower, or their band would show through it
        const tucked = !G0.some((q) => (q.slot === "top" || q.slot === "full") && !(q.shape === "fitted" && (V ? falls0(q) : q.length) < 0.08) && !has(q.what, /blouse|crop/));
        for (const l of limbs) if (l.use === "leg") {
          cloth({ kind: "loft", rings: V.hipSide(l.side, tucked ? 0.6 : 0.56, pad, spot) }, { what: "leg-cloth", group: l.id });
          cloth({ kind: "loft", rings: V.tube(l.id, "leg", 0, Math.min(pegLeg && l.side > 0 ? 0.54 : 0.955, long), falls("leg", pad, g.shape === "fitted" ? 0.8 : 1, /* (shorts end on the thigh: cut wide there they stand off a leaning or a running leg like a skirt) */ long < 0.62 ? Math.min(g.flare, 0.2) : g.flare > 0.16 ? g.flare : 0)) }, { what: "leg-cloth", group: l.id });
        }
        return;
      }
      cloth({ kind: "loft", rings: around(-bottom, 0.14, () => pad * 0.8) });
      for (const l of limbs) if (l.use === "leg" && l.seg.length === 2 && kd !== "wheel") {
        const ln = l.seg[0], rings: Ring[] = [{ bone: `${l.id}.0`, y: -l.r0 * 0.8, rx: l.r0 * 0.7 + pad, rz: l.r0 * 0.7 + pad }];
        for (let k = 0; k <= 8; k++) { const t = (k / 8) * Math.min(0.96, long), b = t < 0.5 ? 0 : 1, q = mix(l.r0, l.r1, t) + pad * (1 + g.flare * t); rings.push({ bone: `${l.id}.${b}`, y: (t * 2 - b) * ln, rx: q, rz: q }); }
        cloth({ kind: "loft", rings }, { what: "leg-cloth", group: l.id });
      }
    };
    const asTrousers = has(what, W.trousers) && !has(what, /skirt|lungi|dress/) ? true : has(what, W.skirt) ? false : g.shape !== "wrap" && g.shape !== "cape";
    if (g.slot === "top" || g.slot === "full" || g.slot === "outer") {
      const outer = g.slot === "outer", /* (where the neck of it lies on a real body: under the throat, lower for a vest or a blouse) */ collar = outer ? 0.97 : !Z && (has(what, W.noSleeve) || has(what, /blouse|frock|kameez/)) ? 0.92 : 0.955, pad = loose * (outer ? 1.9 : 1) + (wrapsLow && over(g) === 1 ? 0.016 * H : 0), layer: Part["layer"] = outer ? 2 : 1;
      if (g.shape === "cape" || has(what, /\bcape\b|cloak/)) {
        // hangs from the shoulders down the back, on its own bones
        const long = clamp(g.length || 0.6, 0.2, 0.96) * (hip + L * 0.95); cape = Math.max(cape, long);
        const t0 = girth(V ? 0.86 : 0.95), w = Math.min(Math.max(t0.rx * 1.15 + pad, girth(0.3).rx * 1.05), RX * 1.5 + 0.03);
        cloth({ kind: "loft", rings: [{ ...spot(V ? 0.93 : 0.97), rx: t0.rx * 0.85 + pad, rz: t0.rz * 0.8 + pad, arc: [40, 320] as [number, number] }, ...Array.from({ length: 9 }, (_, q) => { const t = q / 8, b = Math.min(3, Math.floor(t * 4)); return { bone: `c${b}`, y: (t * 4 - b) * (long / 4), rx: w * (1 + 0.45 * t * (0.4 + g.flare)), rz: Math.max(t0.rz, RZ * 0.9) * 0.7 + pad, arc: [105, 255] as [number, number] }; })] }, { group: "back", layer: 2 });
      } else if (!wrapUp) cloth({ kind: "loft", rings: around(0.2, 0.86, () => pad, form === "bird" ? {} : {}) }, { layer });
      else if (outer && !onBody) {
        // an open coat: two panels with the front between them, then the tails
        for (const [a, b] of [[24, 182], [178, 336]] as [number, number][]) { if (V && falls0(g) > 0.1) { hang(g.length * 0.9, pad, {}, [a, b], collar, (rings) => cloth({ kind: "loft", rings }, { layer })); continue; } cloth({ kind: "loft", rings: around(V ? V.low : -0.02, V ? collar : 1.03, () => pad, { arc: [a, b] }) }, { layer }); if ((V ? falls0(g) : g.length) > 0.15) hang(g.length, pad, { layer }, [a, b]); }
        sleeves(pad * (V ? 0.45 : 0.7), layer, 0.96);
      } else {
        const long = (V ? falls0(g) : g.length), top = g.slot === "top" && has(what, /blouse|crop/) ? (V ? 0.12 : 0.2) : V ? (g.shape === "fitted" && long < 0.08 && g.slot === "top" ? V.waist - 0.1 : V.low) : -0.06;
        // (on a real body a long shirt or a frock is one piece of cloth from the shoulders to the hem, so no seam is seen at the hips)
        const whole = V && !wrapOf(g) && long > 0.12 && top < 0 && !(g.slot === "full" && asTrousers); if (whole) hang(g.slot === "full" ? Math.max(0.35, long) : long * 0.9, pad, {}, undefined, collar, (rings) => cloth({ kind: "loft", rings }, { layer }));
        else if (!(V && wrapOf(g))) cloth({ kind: "loft", rings: around(onBody ? 0 : top, onBody ? 0.3 : wrapOf(g) ? 0.44 : V ? collar : 1.05, () => pad) }, { layer });
        if (g.slot === "full" && asTrousers) legsIn(Math.max(0.9, long), pad * 0.7);
        else if (long > 0.12 && top < 0 && !whole) hang(g.slot === "full" ? Math.max(0.35, long) : long * 0.9, pad, { layer }, undefined, wrapOf(g) ? 0.36 : 0.14);
        if (!onBody && !wrapOf(g)) sleeves(pad * (V ? 0.45 : 0.7), layer, 0.94);
      }
    } else if (g.slot === "bottom") { if (wrapUp) { if (asTrousers) legsIn(clamp(g.length || 0.9, 0.2, 0.96), loose * 0.7); else if (V) hang(clamp(g.length || 0.85, 0.2, 0.94), loose, {}, undefined, wrapOf(g) ? 0.36 : V.waist); else { cloth({ kind: "loft", rings: around(-0.08, wrapOf(g) ? 0.44 : 0.2, () => loose * 0.9) }); hang(clamp(g.length || 0.85, 0.2, 0.94), loose); } } }
    else if (g.slot === "head") {
      const hat = (shape: Shape, o: Partial<Part> = {}) => cloth(shape, { what: "hat", group: "head", layer: 2, ...o }), pad = 0.07 * h + (hs !== "bald" && hs !== "none" ? vol * 0.8 : 0), at = headAt(hatLine), R = at.rx + pad, Z = at.rz + pad;
      const dome = (y0: number, y1: number, tall: number) => { const rs: Ring[] = Array.from({ length: 8 }, (_, q) => { const t = q / 7, y = mix(y0, y1 + tall, t), k = Math.pow(Math.max(0, 1 - Math.pow(t, 3.2)), 1 / 2.4); return { bone: "head", y, rx: Math.max(0.001, R * k), rz: Math.max(0.001, Z * k), cz: at.cz * 0.5 - 0.02 * h }; }); return rs; };
      const mid: P3 = [0, hatLine, 0], disc = (y: number, x: number, z: number, t: number, color?: string, cz = 0) => hat({ kind: "solid", solid: "cylinder", bone: "head", at: [0, y, cz], size: [x, t, z], rot: [0, 0, 0], round: 0.4 }, color ? { color } : {});
      if (has(what, /crown|tiara/)) { const y = Math.max(hatLine, 0.62 * h), q = headAt(y); hat({ kind: "loft", rings: [0, 1].map((t) => ({ bone: "head", y: y + t * 0.24 * h, rx: q.rx + pad * (1 + 0.5 * t), rz: q.rz + pad * (1 + 0.5 * t) })) }, { mat: "metal" }); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283 + 0.2, X = Math.sin(a) * (q.rx + pad), Q = Math.cos(a) * (q.rz + pad); hat({ kind: "loft", rings: bar("head", [X, y + 0.18 * h, Q], [X * 1.1, y + 0.72 * h, Q * 1.1], 0.15 * h, 0.03 * h) }, { mat: "metal" }); } }
      else if (made && has(what, /hijab|veil|headscarf|head scarf|hood|orna|ghomta/)) {
        // a thick cloth over the head: open round the face, its edge rolled, falling on the shoulders
        const cy = -0.08, ry = Math.max(0.8, eyeTop / h - cy + 0.16), low = -1.02, half = (y: number) => (Math.abs(y - cy) < ry ? 74 * Math.sqrt(1 - ((y - cy) / ry) ** 2) : 0), ring = (y: number): Ring => { const k = headAt(clamp(y, -0.55, 0.985) * h), up = smooth(0.4, 0.95, y), o = 0.17 * h, a = half(y); return { bone: "head", y: y * h + o * up, rx: k.rx + o * (1 - 0.15 * up), rz: k.rz + o * (1 - 0.1 * up), cz: k.cz, ...(a > 4 ? { arc: [a, 360 - a] as [number, number] } : {}) }; };
        const ys = [0.985, 0.95, 0.88, 0.8, 0.7, 0.58, 0.44, 0.28, 0.1, -0.1, -0.3, -0.48, -0.64, -0.78, -0.9, low], L = ys.map(ring); hat({ kind: "loft", rings: [{ ...L[0], y: h * 1.135, rx: 0.004 * h, rz: 0.004 * h, arc: undefined }, ...L, ...[[-1.16, 1.02], [-1.34, 1.16], [-1.44, 1.2]].map(([y, k]) => ({ ...L[L.length - 1], y: y * h, rx: L[8].rx * k, rz: L[8].rz * k * 0.92, arc: undefined }))] });
        const E = Array.from({ length: 29 }, (_, i): P3 => { const t = (i / 28) * Math.PI * 2, y = cy + Math.cos(t) * ry * 0.985, q = ring(clamp(y, low, 0.985)), a = (74 * Math.sin(t) * Math.PI) / 180; return [Math.sin(a) * q.rx, q.y, (q.cz ?? 0) + Math.cos(a) * q.rz]; });
        hat({ kind: "loft", rings: E.map((p, i) => { const a = E[(i + 27) % 28], b = E[(i + 1) % 28], d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = Math.hypot(...d) || 1; return { bone: "head", y: p[1], cx: p[0], cz: p[2], rx: 0.062 * h, rz: 0.062 * h, dir: [d[0] / m, d[1] / m, d[2] / m] as P3 }; }) }, { color: shadeOf(g.color, 0.08) });
      } else if (made && g.shape === "wrap" && has(what, /turban|pagri/)) {
        // one long cloth wound round and round: fat rolls that cross each other, a cap of it on top
        const lift = Math.max(hatLine - 0.02 * h, eyeTop + 0.04 * h), q = headAt(lift), X = q.rx + 0.1 * h, D = q.rz + 0.1 * h; hat({ kind: "solid", solid: "ball", bone: "head", at: [0, lift + 0.36 * h, -0.05 * h], size: [X * 1.06, 0.72 * h, D * 1.06], rot: [0, 0, 0] });
        for (const [y, k, z, x] of [[0.12, 1.05, 9, 3], [0.36, 1.13, -15, -5], [0.62, 1.0, 14, 2], [0.84, 0.7, -8, -3]] as const) hat({ kind: "solid", solid: "ring", bone: "head", at: [0, lift + y * h, -0.05 * h], size: [X * k, 0.25 * h, D * k], rot: [x, 0, z] });
        hat({ kind: "solid", solid: "ball", bone: "head", at: [0, lift + 0.98 * h, -0.08 * h], size: [X * 0.5, 0.24 * h, D * 0.5], rot: [0, 0, 0] });
      } else if (has(what, /hijab|veil|headscarf|head scarf|hood|orna|ghomta/)) hat({ kind: "loft", rings: [...Array.from({ length: 8 }, (_, q) => { const y = mix(-0.98 * h, hatLine, q / 7), k = headAt(y); return { bone: "head", y, rx: Math.max(k.rx, 0.55 * rx) + pad, rz: Math.max(k.rz, 0.55 * rz) + pad, arc: [52, 308] as [number, number] }; }), ...headRings(hatLine + 0.02 * h, h * 0.99, pad, { steps: 5 })] });
      else if (g.shape === "shell" || has(what, /helmet/)) { const big = Math.max(rx, rz, h) * 1.28; hat({ kind: "loft", rings: Array.from({ length: 13 }, (_, q) => { const a = (q / 12 - 0.5) * Math.PI * 0.98, y = Math.sin(a) * big, k = Math.cos(a) * big, open = y > -0.75 * h && y < Math.max(0.75 * h, eyeTop); return { bone: "head", y: y + 0.05 * h, rx: k, rz: k, ...(open ? { arc: [54, 306] as [number, number] } : {}) }; }) }, { mat: "plastic" }); }
      else if (has(what, /chef|toque/)) { hat({ kind: "loft", rings: [0, 0.6].map((t) => ({ bone: "head", y: hatLine + t * h * 0.8, rx: R * 0.86, rz: Z * 0.86 })) }); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; hat(ball([Math.sin(a) * R * 0.5, hatLine + 0.78 * h, Math.cos(a) * Z * 0.5], [R * 0.58, 0.32 * h, Z * 0.58])); } }
      else if (g.shape === "wrap" || has(what, /turban|pagri|gamcha|gamchha|bandana/)) { const low = has(what, /bandana|gamch/) ? 0.6 : 1; for (let k = 0; k < 3; k++) hat({ kind: "solid", solid: "ring", bone: "head", at: [0, hatLine + (0.1 + k * 0.2 * low) * h, 0], size: [R * (1.1 - k * 0.12), 0.18 * h * low, Z * (1.1 - k * 0.12)], rot: [k % 2 ? 8 : -6, 0, k % 2 ? -7 : 8] }); hat({ kind: "loft", rings: dome(hatLine, h, 0.14 * h) }); }
      else if (has(what, /pirate|tricorn|bicorn|captain'?s hat|admiral/)) {
        // a low crown, and the brim turned up before and behind: two great leaves, a pale edge, a badge
        hat({ kind: "loft", rings: dome(hatLine + 0.02 * h, h, 0.2 * h) }); const edge = g.color2 ?? "#d9b45a"; for (const [z, k] of [[0.98, 1], [-0.86, 0.94]] as const) { hat({ kind: "solid", solid: "ball", bone: "head", at: [0, hatLine + 0.36 * h, Z * z], size: [R * 1.62 * k, 0.5 * h * k, 0.13 * h], rot: [z > 0 ? -8 : 8, 0, 0] }); }
        hat({ kind: "loft", rings: Array.from({ length: 13 }, (_, q) => { const a = mix(-1.42, 1.42, q / 12); return { bone: "head", y: hatLine + (0.36 + 0.5 * Math.cos(a)) * h, cx: Math.sin(a) * R * 1.6, cz: Z * 0.98 + 0.02 * h, rx: 0.05 * h, rz: 0.05 * h, dir: [Math.cos(a), -Math.sin(a) * 0.5, 0] as P3 }; }) }, { color: edge });
        if (has(what, /pirate/)) { const p: P3 = [0, hatLine + 0.4 * h, Z * 0.98 + 0.14 * h]; hat(ball(p, [0.17 * h, 0.16 * h, 0.06 * h]), { color: "#efe8d8" }); hat(ball(add(p, [0, -0.14 * h, 0]), [0.1 * h, 0.08 * h, 0.05 * h]), { color: "#efe8d8" }); for (const s of [-1, 1]) hat(ball(add(p, [s * 0.065 * h, 0.01 * h, 0.05 * h]), [0.036 * h, 0.042 * h, 0.03 * h]), { color: "#1f1b1c" }); }
      } else if (has(what, /top hat|magician|conjurer/)) { hat({ kind: "loft", rings: [[0.02, 1], [0.5, 0.96], [1.12, 1.06], [1.16, 0.9], [1.17, 0.02]].map(([t, k]) => ({ bone: "head", y: hatLine + t * h, rx: R * k, rz: Z * k })) }); disc(hatLine + 0.03 * h, R * 1.5, Z * 1.5, 0.05 * h); hat({ kind: "loft", rings: [0.08, 0.26].map((t) => ({ bone: "head", y: hatLine + t * h, rx: R * 1.03, rz: Z * 1.03 })) }, { color: g.color2 ?? "#a5333a" }); }
      else if (has(what, /wizard|witch|sorcerer/)) { hat({ kind: "loft", rings: [[0.02, 1.02], [0.4, 0.74], [0.85, 0.46], [1.3, 0.24], [1.6, 0.07]].map(([t, k], q) => ({ bone: "head", y: hatLine + t * h, rx: R * k, rz: Z * k, cx: q * q * 0.018 * h, cz: -q * 0.05 * h })) }); disc(hatLine + 0.03 * h, R * 1.65, Z * 1.65, 0.05 * h); hat({ kind: "loft", rings: [0.08, 0.26].map((t) => ({ bone: "head", y: hatLine + t * h, rx: R * 1.02, rz: Z * 1.02 })) }, { color: g.color2 ?? "#d9b45a" }); }
      else if (has(what, /graduat|mortar/)) { hat({ kind: "loft", rings: dome(hatLine, h, 0.06 * h) }); hat({ kind: "solid", solid: "box", bone: "head", at: [0, h + 0.12 * h, 0], size: [R * 1.18, 0.05 * h, Z * 1.18], rot: [0, 42, 0] }); hat({ kind: "loft", rings: bar("head", [0, h * 1.18, 0], [R * 1.05, h * 1.16, Z * 0.35], 0.035 * h, 0.035 * h) }, { color: "#d9b45a" }); hat({ kind: "loft", rings: bar("head", [R * 1.05, h * 1.16, Z * 0.35], [R * 1.1, h * 0.72, Z * 0.38], 0.04 * h, 0.075 * h) }, { color: "#d9b45a" }); }
      else if (g.shape === "brimmed") { hat({ kind: "loft", rings: dome(hatLine + 0.02 * h, h, (0.15 + 0.6 * g.length) * h) }); disc(hatLine + 0.03 * h, R * (1.45 + 0.7 * g.flare), Z * (1.45 + 0.7 * g.flare), 0.05 * h); hat({ kind: "loft", rings: [0.08, 0.26].map((t) => ({ bone: "head", y: hatLine + t * h, rx: R * 1.02, rz: Z * 1.02 })) }, { color: g.color2 ?? "#1d1715" }); }
      else if (g.shape === "cone") hat({ kind: "loft", rings: bar("head", [0, hatLine, 0], [0.12 * h, h + (0.7 + 1.2 * g.length) * h, -0.1 * h], Math.max(R, Z), 0.03 * h) });
      else if (g.shape === "band") hat({ kind: "loft", rings: [0, 1].map((t) => ({ bone: "head", y: hatLine + t * 0.2 * h, rx: headAt(hatLine + t * 0.2 * h).rx + pad, rz: headAt(hatLine + t * 0.2 * h).rz + pad })) });
      else if (Z && has(what, /tupi|topi|skull ?cap|kufi|prayer|imam/)) { /* (a soft cap that lies round on the crown, its edge rolled) */ hat({ kind: "loft", rings: dome(hatLine + 0.04 * h, h, 0.075 * h) }); hat({ kind: "loft", rings: [0, 0.05, 0.12, 0.17].map((t, i) => ({ bone: "head", y: hatLine + t * h, rx: headAt(hatLine + t * h).rx + (i % 3 ? 0.11 : 0.07) * h, rz: headAt(hatLine + t * h).rz + (i % 3 ? 0.11 : 0.07) * h })) }, { color: shadeOf(g.color, 0.06) }); }
      else if (g.shape === "tube" || has(what, /tupi|topi|fez|skull ?cap|kufi/)) hat({ kind: "loft", rings: [[0.12, 1], [0.34, 1], [0.6, 0.94], [0.66, 0.6], [0.67, 0.02]].map(([t, k]) => ({ bone: "head", y: hatLine + t * h * 1.05, rx: (headAt(hatLine + 0.15 * h).rx + pad) * k, rz: (headAt(hatLine + 0.15 * h).rz + pad) * k })) });
      else { hat({ kind: "loft", rings: dome(hatLine, h, 0.1 * h) }); if (!has(what, /beanie|wool|winter|monkey|beret/)) hat({ kind: "solid", solid: "cylinder", bone: "head", at: [0, hatLine + 0.05 * h, Z * 0.98], size: [R * 0.72, 0.04 * h, Z * 0.6], rot: [8, 0, 0], round: 0.4 }); }
      if (!g.parts.length) void mid;
    } else if (g.slot === "face" && has(what, /glass|shades|spectacle|goggle|চশমা/)) {
      // dark glasses are two lenses with a bridge and an arm to each ear: with forehead between them and the hair, never a band across the face
      const two = eyes.filter((e) => Math.abs(e.at[0]) > 1e-4), R = Math.max(eyeR * 1.15, 0.17 * h), dark = colourGap(g.color, "#17171c") < 40 ? g.color : "#23222b", clear = !has(what, /sun|dark|black|shades|goggle|কালো|রোদ/);
      for (const e of eyes) put({ what: "glasses", group: "head", mat: "plastic", color: dark, layer: 3, of, shape: clear ? { kind: "solid", solid: "ring", bone: "head", at: add(e.at, [0, 0, e.r * 0.5]), size: [e.r * 1.4, e.r * 0.12, e.r * 1.4], rot: [90, 0, 0] } : { kind: "solid", solid: "ball", bone: "head", at: add(e.at, [0, -0.02 * h, e.r * 0.62]), size: [R, R * 0.8, R * 0.3], rot: [0, 0, 0] } });
      if (two.length > 1) put({ what: "extra", group: "head", mat: "plastic", color: dark, layer: 3, of, shape: { kind: "loft", rings: bar("head", add(two[0].at, [0, 0.03 * h, eyeR * 0.7]), add(two[1].at, [0, 0.03 * h, eyeR * 0.7]), 0.022 * h, 0.022 * h) } });
    } else if (g.slot === "face") { const y = Math.min(mouthAt[1] - 0.18 * h, -0.55 * h); cloth({ kind: "loft", rings: headRings(y, -0.9 * h, 0.05 * h, { arc: [-100, 100], steps: 3 }) }, { group: "head", layer: 2 }); }
    else if (g.slot === "neck") {
      const t = girth(1), nr = V ? t.rx * 1.02 : Math.max(0.3 * rx, t.rx * 0.42), at = spot(V ? 0.97 : 1);
      if ((form === "level" || form === "bird") && neckN === 3) { /* round an animal's own neck, on its fur, between the head and the back; it hangs before the chest */
        const g1 = girth(0.96), a = Math.min(g1.rx, g1.rz) * (form === "bird" ? 0.62 : 0.86), b = Math.min(rx, rz, h) * (form === "bird" ? 0.55 : 0.78), s = neckLen / 3, q = mix(a, b, 0.6) * 1.08, w = Math.max(0.55 * s, 0.022 * H);
        if (has(what, /garland|\bmala\b/)) for (let k = 0; k < 14; k++) { const u = (k / 14) * 6.283, f = (1 + Math.cos(u)) / 2, r1 = 0.026 * H + q * 0.12; cloth({ kind: "solid", solid: "ball", bone: "n1", at: [Math.sin(u) * q * 1.12, 0.6 * s - f * f * (0.9 * s + 0.5 * q), Math.cos(u) * q * 1.12 + f * r1 * 0.6], size: [r1, r1, r1], rot: [0, 0, 0] }, { what: "worn", layer: 3, mat: "cloth", ...(k % 2 ? { color: g.color2 ?? "#f7c948" } : {}) }); }
        else { const thin = g.shape === "band" || has(what, /\btie\b|collar|chain|necklace/), v = thin ? w * 0.4 : w; cloth({ kind: "loft", rings: [[-1, 0.96], [-0.6, 1.12], [0.6, 1.1], [1, 0.94]].map(([y, k]) => ({ bone: "n1", y: 0.5 * s + y * v, rx: q * k * (thin ? 1.02 : 1.1), rz: q * k * (thin ? 1.02 : 1.1) })) }, { what: "worn", layer: 3 }); if (!thin || has(what, /\btie\b/)) for (const x of thin ? [0] : [-1, 1]) cloth({ kind: "loft", rings: bar("n1", [x * q * 0.85, 0.5 * s, q * 0.75], [x * q * 0.95, 0.5 * s - 2.1 * q, q * 1.05], q * (thin ? 0.2 : 0.36), q * 0.14) }, { what: "worn", layer: 3 }); }
      } else if (has(what, /\btie\b|necktie/)) { const z = (u: number) => girth(u).cz + girth(u).rz + 0.03 * H; cloth({ kind: "loft", rings: [[0.96, 0.4], [0.9, 0.34], [0.55, 0.62], [0.36, 0.8], [0.3, 0.05]].map(([u, k]) => ({ ...spot(u), rx: k * 0.045 * H, rz: 0.008 * H, cz: z(u) })) }, { what: "worn", layer: 3 }); }
      else if (has(what, /garland|\bmala\b/)) { /* a string of flowers, thick, down onto the chest */ const n = 14, R = nr * 1.45, low = V ? 0.2 * H : Math.max(0.5 * h, nr * 1.1); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283, f = (1 + Math.cos(a)) / 2, y = at.y + 0.02 * H - low * f * f; cloth({ kind: "solid", solid: "ball", bone: at.bone, at: [Math.sin(a) * R, y, t.rz * 0.15 + Math.cos(a) * (R * 1.02) + f * 0.02 * H], size: [0.036 * H, 0.036 * H, 0.034 * H], rot: [0, 0, 0] }, { what: "worn", layer: 3, mat: "cloth", ...(k % 2 ? { color: g.color2 ?? "#f7c948" } : {}) }); } }
      else if (g.shape === "band" || has(what, /necklace|chain|beads|garland|mala|collar|pendant/)) cloth({ kind: "solid", solid: "ring", bone: at.bone, at: [0, at.y + 0.01 * H, t.rz * 0.15], size: [nr * 1.35, 0.012 * H, nr * 1.4], rot: [18, 0, 0] }, { what: "worn", layer: 3, mat: has(what, /garland|mala|flower/) ? "cloth" : "metal" });
      else { const k = Math.min(0.05 * H, h * 0.24); cloth({ kind: "solid", solid: "ring", bone: at.bone, at: [0, at.y + 0.02 * H, 0.02 * H], size: [nr + k, k, nr + k], rot: [8, 0, 0] }, { what: "worn", layer: 3 }); const u1 = clamp(0.8 - g.length * 0.9, 0.05, 0.75), side = 0.35 * t.rx; cloth({ kind: "loft", rings: [0, 0.35, 0.7, 1].map((q) => { const u = mix(0.98, u1, q), y = girth(u); return { ...spot(u), rx: k * 0.95, rz: k * 0.45, cx: side, cz: y.cz + y.rz + k * 0.7 }; }) }, { what: "worn", layer: 3 }); }
    } else if (g.slot === "waist") {
      if (has(what, /apron/)) { cloth({ kind: "loft", rings: around(-0.04, 0.72, () => loose * 1.7, { arc: [-62, 62] }) }, { layer: 2 }); hang(0.55, loose * 1.9, { layer: 2 }, [-58, 58]); }
      else { const u = V ? V.waist - 0.03 : wrapUp ? 0.13 : 0.5, q = V ? 0.034 + 0.02 * g.flare : 0.05 + 0.03 * g.flare; cloth({ kind: "loft", rings: around(u - q, u + q, () => loose * 1.5) }, { what: "worn", layer: 2, mat: has(what, /belt|holster/) ? "leather" : "cloth" }); if (has(what, /belt/)) cloth({ kind: "solid", solid: "box", ...(() => { const s = spot(u), y = girth(u); return { bone: s.bone, at: [0, s.y, y.cz + y.rz + loose * 1.6] as P3 }; })(), size: [0.026 * H, 0.02 * H, 0.008 * H], rot: [0, 0, 0] }, { what: "worn", layer: 3, mat: "metal", color: g.color2 ?? "#d9b13b" }); }
    } else if (g.slot === "feet") { if (g.length > 0.15 && (!V || has(what, /boot|wellington|gumboot|legging|stocking|গামবুট|বুট/))) for (const l of limbs) if (l.use === "leg" && l.kind === "leg") cloth({ kind: "loft", rings: V ? V.tube(l.id, "leg", 1 - Math.min(0.9, g.length) / 2, 1, () => (/\bpad\b/.test(what) ? 0.026 : 0.006) * H, false) : [0, 1].map((t) => ({ bone: `${l.id}.1`, y: l.seg[1] * (1 - Math.min(0.9, g.length) * t), rx: l.r1 * 1.3, rz: l.r1 * 1.35 })) }, { what: "worn", group: l.id, mat: "leather" }); }
    else if (g.slot === "hands" && ONWRIST.test(what)) {
      // a wristwatch, a bangle: a thin band round the wrist, and the hand stays a hand
      const watch = has(what, /watch|ঘড়ি|ঘড়ি/); if (!has(what, /\bring\b|আংটি/)) for (const l of limbs) if (l.use === "arm" && l.kind === "arm" && (!watch || l.side < 0 || !limbs.some((q) => q.use === "arm" && q.side < 0))) {
        const y = l.seg[1] * 1.0, R = l.r1 * 1.16, t = watch ? 0.011 * H : 0.007 * H; for (const k of watch ? [0] : [0, 1, 2]) cloth({ kind: "loft", rings: [-1, 1].map((s) => ({ bone: `${l.id}.1`, y: y - k * t * 3 + s * t, rx: R, rz: R })) }, { what: "worn", group: l.id, mat: "metal", pattern: undefined });
        if (watch) cloth({ kind: "loft", rings: [-1, 1].map((s) => ({ bone: `${l.id}.1`, y: y + s * t * 2, rx: R * 1.1, rz: R * 1.1, arc: [l.side * 90 - 42, l.side * 90 + 42] as [number, number] })) }, { what: "worn", group: l.id, mat: "metal", layer: 2, color: g.color2 ?? "#f4efe2", color2: undefined, pattern: undefined });
      }
    }
    else if (g.slot === "hands") { for (const l of limbs) if (l.use === "arm" && l.kind === "arm") cloth({ kind: "loft", rings: [0.8, 1].map((t) => ({ bone: `${l.id}.1`, y: l.seg[1] * t, rx: l.r1 * 1.45, rz: l.r1 * 1.45 })) }, { what: "worn", group: l.id, mat: "leather" }); }
    else if (g.slot === "drape") {
      if (has(what, /shawl|poncho|stole|wrap/) || g.shape === "cape") cloth({ kind: "loft", rings: around(0.55 - 0.3 * g.length, 1.04, () => loose * 1.7) }, { layer: 2 });
      else if (V) {
        // it lies on the body: from the left shoulder across the chest to the right hip, and from the same shoulder down the back
        const wide = (isSariEnd(g) ? 46 : 24), up = 0.88, n = 18, on = (u: number, mid: number, w: number, p = loose * 1.25): Ring => { const y = girth(u); return { ...spot(u), rx: y.rx + p, rz: y.rz + p, cz: y.cz, n: y.n, arc: [mid - w, mid + w] }; };
        cloth({ kind: "loft", rings: Array.from({ length: n + 1 }, (_, q) => { const t = q / n, u = mix(up, 0.12, t); return on(u, mix(66, -72, smooth(0, 1, t) * 0.55 + t * 0.45), wide * (0.55 + 0.45 * smooth(0, 0.35, t))); }) }, { what: "worn", layer: 2 });
        cloth({ kind: "loft", rings: Array.from({ length: n + 1 }, (_, q) => { const t = q / n, u = mix(up, isSariEnd(g) ? -0.12 : 0.05, t); return on(u, mix(114, 148, smooth(0, 0.5, t)), wide * (0.55 + 0.4 * smooth(0, 0.4, t)), loose * (1.25 + t)); }) }, { what: "worn", layer: 2, group: "back" });
      }
      else { // a sash, an orna, a sari's end: over one shoulder, across to the other hip, and a tail behind
        const k = (0.05 * H + 0.06 * RX) * (isSariEnd(g) ? 1.5 : 1), pts = 7;
        for (const back of [1, -1]) cloth({ kind: "loft", rings: Array.from({ length: pts + 1 }, (_, q) => { const t = q / pts, u = mix(V ? 0.94 : 1.0, 0.1, t), y = girth(u), x = mix(0.72, -0.66, t) * y.rx, z = y.cz * (back > 0 ? 1 : 0) + back * (y.rz * Math.sqrt(Math.max(0.08, 1 - (x / Math.max(1e-6, y.rx)) ** 2)) + loose * 1.1); return { ...spot(u), rx: k, rz: 0.012 * H, cx: x, cz: z }; }) }, { what: "worn", layer: 2, group: back > 0 ? "torso" : "back" });
      }
    }
    if (g.parts.length) { const host = hostOf(g.slot === "head" ? "top" : g.slot === "face" ? "face" : g.slot === "neck" ? "neck" : g.slot === "waist" || g.slot === "bottom" ? "waist" : "chest"); g.parts.forEach((s) => cloth(solid(host, s), { color: s.color ?? g.color, what: "worn", layer: 3, group: host.bone === "head" ? "head" : "torso" })); }
  });

  // ───── extras and carried things ─────
  type Host = { bone: string; at: P3; half: P3 };
  /** where something is attached, and the box its own shapes are measured in */
  function hostOf(a: Attach): Host {
    const torso = (u: number, z: number, k = 1): Host => { const p = spot(u), g = girth(u); return { bone: p.bone, at: [0, p.y, g.cz + z * g.rz], half: [g.rx * k, (L / 4) * k, Math.max(g.rz, 0.05 * H) * k] }; };
    switch (a) {
      case "top": return { bone: "head", at: [0, h * 0.96, 0], half: [headAt(0.3 * h).rx, h, headAt(0.3 * h).rz] };
      case "face": return { bone: "head", at: [0, 0, front(0, 0)], half: [headAt(0).rx, h, headAt(0).rz * 0.5] };
      case "head": return { bone: "head", at: [0, 0, 0], half: [headAt(0).rx, h, headAt(0).rz] };
      case "neck": return torso(0.98, 0.4, 0.7);
      case "chest": return torso(0.72, 1);
      case "belly": return torso(0.35, 1);
      case "waist": return torso(0.1, 1);
      case "back": return torso(0.62, -1);
      case "seat": return torso(0.05, -1);
      case "mouth": return { bone: "h.mouth", at: [0, 0, 0], half: [h * 0.5, h * 0.5, h * 0.5] };
      case "feet": return { bone: "s0", at: [0, -hip, 0], half: [RX, 0.1 * H, RZ] };
      case "grasper": case "grasper2": return { bone: a === "grasper" ? "h.0" : "h.1", at: [0, 0, 0], half: [0.1 * H, 0.1 * H, 0.1 * H] };
    }
  }
  const sig = (what: string, a: Attach) => { const w = r.signature.what.toLowerCase(); return !!w && (what.toLowerCase().split(/\W+/).some((x) => x.length > 3 && w.includes(x)) || (r.signature.at === a && a !== "head")); };
  r.extras.forEach((e, i) => {
    const k = e.size * H, col = e.color ?? second, level = form !== "upright", of = { list: "extras" as const, i }, hd = headAt(0.55 * h);
    const ex = (shape: Shape, o: Partial<Part> = {}) => put({ what: "extra", group: "head", mat: "horn", color: col, layer: 1, shape, of, signature: sig(`${e.kind} ${e.what}`, e.at), ...o });
    const line2 = (a: P3, b: P3, r0: number, r1: number, o?: Partial<Part>) => ex({ kind: "loft", rings: bar("head", a, b, r0, r1) }, o);
    const spine = (u: number, up: number, half: number, thick: number, o: Partial<Part> = {}) => { const p = spot(u), g = girth(u); ex({ kind: "loft", rings: bar(p.bone, [0, p.y, -g.rz * 0.85], [0, p.y - half * 0.35, -g.rz - up], half, thick) }, { group: "torso", ...o }); };
    if (e.parts.length) { const host = hostOf(e.at); e.parts.forEach((s) => ex(solid(host, s), { color: s.color ?? col, mat: "paint", group: host.bone === "head" || host.bone === "h.mouth" ? "head" : "torso" })); return; }
    switch (e.kind) {
      case "horns": { const q = Math.min(k, 1.2 * h); for (const s of [-1, 1]) { const m: P3 = [s * (hd.rx * 0.85 + q * 0.35), h * 0.72 + q * 0.4, 0]; line2([s * hd.rx * 0.62, h * 0.68, 0], m, 0.17 * h, 0.12 * h, { color: e.color ?? "#ead9b0" }); line2(m, [s * (hd.rx * 0.85 + q * 0.22), h * 0.72 + q, 0.05 * h], 0.12 * h, 0.02 * h, { color: e.color ?? "#ead9b0" }); } break; }
      case "tusks": for (const s of [-1, 1]) line2([s * rx * 0.5, -0.42 * h, front(0, -0.4 * h) * 0.7], [s * rx * 0.66, -0.4 * h - Math.min(k, h) * 0.5, front(0, -0.4 * h) + Math.min(k, h) * 0.6], 0.11 * h, 0.02 * h, { color: e.color ?? "#fff4dc" }); break;
      case "antenna": { const c = Math.min(4, e.count); for (let q = 0; q < c; q++) { const x = c === 1 ? 0 : (q / (c - 1) - 0.5) * rx, tip: P3 = [x * 1.5 + 0.06 * h, h + Math.min(k, 1.6 * h), 0]; line2([x, h * 0.9, 0], tip, 0.05 * h, 0.04 * h, { mat: "metal", ...(r.plan === "many-legged" ? { color: e.color ?? shadeOf(skin, -0.4) } : {}) }); if (r.plan === "many-legged" && r.kin !== "") { line2(tip, [tip[0] * 1.3, tip[1] - 0.12 * h, 0.5 * h], 0.04 * h, 0.03 * h, { mat: "horn", color: e.color ?? shadeOf(skin, -0.4) }); continue; } ex(ball(tip, [0.15 * h, 0.15 * h, 0.15 * h]), { layer: 2, mat: "plastic", color: e.color ?? "#e2402f" }); } break; }
      case "crest": for (let q = 0; q < Math.max(3, Math.min(6, e.count)); q++) { const t = q / 3; line2([0, h * (0.92 - 0.12 * t), rz * (0.35 - 0.4 * t)], [0, h * (0.95 - 0.1 * t) + Math.min(k, h) * (0.9 - 0.12 * t), rz * (0.2 - 0.55 * t) - Math.min(k, h) * 0.45], 0.075 * h, 0.02 * h, { mat: "feather" }); } break;
      case "mane": for (let q = 0; q < 14; q++) { const a = (q / 14) * 6.283; /* (a lion's goes back over its shoulders) */ if (kin) ex(ball([Math.sin(a) * rx * 1.02, Math.cos(a) * h * 0.98 - 0.12 * h, -0.95 * rz], [0.5 * h, 0.52 * h, 0.5 * h]), { mat: "hair", layer: 0, color: (e.color ?? hc) === skin ? skin : shadeOf(e.color ?? hc, -0.18) }); ex(ball([Math.sin(a) * rx * 1.12, Math.cos(a) * h * 1.02, -0.32 * rz], [0.36 * h, 0.36 * h, 0.3 * h]), { mat: "hair", layer: 0, color: e.color ?? hc }); } break;
      case "halo": ex({ kind: "solid", solid: "ring", bone: "head", at: [0, h + 0.55 * h, 0], size: [rx * 0.8, 0.05 * h, rz * 0.8], rot: [8, 0, 0] }, { mat: "metal", color: e.color ?? "#ffd84a" }); break;
      case "wings": { const p = spot(level ? 0.7 : 0.8), g = girth(0.7), w = Math.max(k, 0.3 * H); for (const s of [-1, 1]) ex({ kind: "loft", rings: [[0, 0.1], [0.3, 0.26], [0.62, 0.3], [0.88, 0.17], [1, 0.02]].map(([t, q]) => ({ bone: `w${s < 0 ? 0 : 1}`, y: t * w, rx: q * w, rz: 0.012 * H })) }, { group: `wing${s < 0 ? 0 : 1}`, mat: "feather", of }); void p; void g; break; }
      case "fins": if (form === "fish" && /fluke/.test(e.what)) { /* (a whale and a dolphin breathe: their tail lies flat and lifts, their fin leans back) */ for (const s of [-1, 1]) ex({ kind: "solid", solid: "ball", bone: "s0", at: [s * 0.5 * RZ, -0.75 * seg, -0.55 * RZ], size: [0.62 * RZ, 0.62 * seg, 0.15 * RZ], rot: [38, 0, s * 24] }, { group: "torso", mat: skinMat }); const p = spot(0.5), g = girth(0.5); ex({ kind: "loft", rings: bar(p.bone, [0, p.y, -g.rz * 0.8], [0, p.y - seg * 0.75, -g.rz - RZ * 0.5], seg * 0.36, seg * 0.06) }, { group: "torso", mat: skinMat }); } else if (form === "fish") { ex({ kind: "loft", rings: [[0.1, 0.5], [-0.5, 0.75], [-1.1, 1.05], [-1.2, 0.1]].map(([y, q]) => ({ bone: "s0", y: y * seg, rx: 0.012 * H, rz: q * RZ })) }, { group: "torso", mat: "scale" }); if (/knife/.test(r.signature.what)) { const p = spot(0.55), g = girth(0.55); ex({ kind: "loft", rings: bar(p.bone, [0, p.y, -g.rz * 0.8], [0, p.y - seg * 0.7, -g.rz - RZ * 0.85], seg * 0.5, seg * 0.05) }, { group: "torso", mat: skinMat }); } else spine(0.62, RZ * 0.7, seg * 0.8, 0.01 * H, { mat: "scale" }); } else spine(0.6, k, L * 0.14, 0.02 * H, { mat: "scale" }); break;
      case "spikes": for (let q = 0; q < Math.max(3, e.count); q++) { const t = (q + 0.5) / Math.max(3, e.count); spine(mix(0.06, 0.96, t), Math.min(k, RZ * 1.6), Math.min(L * 0.05, RZ * 0.4), 0.004 * H); } break;
      case "shell": { const p = spot(0.5), g = girth(0.5); ex({ kind: "solid", solid: "ball", bone: p.bone, at: [0, p.y, -g.rz * (level ? 0.42 : 0.72)], size: [g.rx * 1.22, L * (level ? 0.52 : 0.62), g.rz * 1.05], rot: [0, 0, 0] }, { group: level ? "torso" : "back", layer: 1 }); break; }
      case "spout": { const y = -0.05 * L, a = girth(0.45), p = spot(0.45); const m: P3 = [a.rx + k * 0.45, p.y + k * 0.35, 0]; for (const [q, w, t0, t1] of [[[a.rx * 0.85, p.y + y, 0], m, 0.2, 0.13], [m, [a.rx + k * 0.7, p.y + k * 1.0, 0], 0.13, 0.1]] as [P3, P3, number, number][]) ex({ kind: "loft", rings: bar(p.bone, q, w, t0 * RX, t1 * RX) }, { group: "torso", mat: skinMat, color: e.color ?? skin }); break; }
      case "handle": { const p = spot(0.5), g = girth(0.5), q = Math.min(Math.max(k, 0.3 * RX), 0.55 * L); ex({ kind: "solid", solid: "ring", bone: p.bone, at: [-g.rx - q * 0.35, p.y, 0], size: [q * 0.62, q * 0.15, q * 0.75], rot: [90, 0, 0] }, { group: "torso", mat: skinMat, layer: 0 }); break; }
      case "lid": { const y = headAt(h * 0.86); ex({ kind: "solid", solid: "ball", bone: "head", at: [0, h * 0.98, 0], size: [Math.max(y.rx, RX * 0.5) * 1.12, 0.13 * h, Math.max(y.rz, RZ * 0.5) * 1.12], rot: [0, 0, 0] }, { mat: skinMat, layer: 2 }); ex(ball([0, h * 1.2, 0], [0.15 * h, 0.15 * h, 0.15 * h]), { mat: skinMat, layer: 2 }); break; }
      case "wheel": ex({ kind: "solid", solid: "cylinder", bone: "s0", at: [0, 0, -RZ], size: [k / 2, 0.03 * H, k / 2], rot: [90, 0, 0] }, { group: "torso", mat: "metal" }); break;
      case "trunk": case "tail": break;
      default: { const host = hostOf(e.at); ex({ kind: "solid", solid: "ball", bone: host.bone, at: add(host.at, [0, 0, 0]), size: [k * 0.3, k * 0.3, k * 0.3], rot: [0, 0, 0] }, { mat: "paint", layer: 3, group: host.bone === "head" ? "head" : "torso" }); }
    }
  });
  /** what the story has done to this body (Recipe.state): water, mud, a bandage ..., as thin shapes on what is there, so every style shows it in its own material */
  function weathered() {
    const st = new Map((r.state ?? []).map((q) => { const [k, ...v] = q.split(":"); return [k, v.join(":")] as const; })), out = 0.006 * H, own = [...parts];
    /** a splash on a loft: round `mid` degrees (0 the front), at share `t` of its rings, `tall` body units up and down, lifted `up` off it */
    const splash = (p: Part, t: number, tall: number, mid: number, wide: number, color: string, id: string, up = out, mat: Material = p.mat) => {
      if (p.shape.kind !== "loft" || p.shape.rings.length < 2) return; const R = p.shape.rings; let i = Math.min(R.length - 2, Math.max(0, Math.floor(t * (R.length - 1)))); while (i > 0 && R[i].bone !== R[i + 1].bone) i--; const a = R[i], b = R[i + 1]; if (a.bone !== b.bone || a.dir || b.dir) return;
      const span = Math.abs(b.y - a.y) || 0.01 * H, k0 = clamp(t * (R.length - 1) - i), dk = tall / span, shape = [0.3, 0.8, 1, 0.85, 0.35];
      put({ what: "mark", group: p.group, mat, color, layer: Math.min(3, p.layer + 1) as Part["layer"], shape: { kind: "loft", rings: shape.map((w, j) => { const k = k0 + (j / 4 - 0.5) * 2 * dk, q = clamp(k, -0.5, 1.5), f = wide * w * (0.86 + 0.28 * dr(`${id}${j}`)); return { bone: a.bone, y: mix(a.y, b.y, k), rx: mix(a.rx, b.rx, q) + up, rz: mix(a.rz, b.rz, q) + up, cx: mix(a.cx ?? 0, b.cx ?? 0, q), cz: mix(a.cz ?? 0, b.cz ?? 0, q), n: a.n, arc: [mid - f, mid + f] as [number, number] }; }) } }, id);
    };
    const cloth = own.filter((p) => p.what === "garment" || p.what === "sleeve" || p.what === "leg-cloth"), low = cloth.filter((p) => p.group === "skirt" || p.what === "leg-cloth"), tops = cloth.filter((p) => p.group === "torso" && p.shape.kind === "loft" && p.shape.rings.length > 4), trunk = tops[tops.length - 1] ?? own.find((p) => p.id === "body"), skull = own.find((p) => p.id === "head");
    const shin = own.filter((p) => p.what === "limb" && /^leg/.test(p.group)), feet = own.filter((p) => p.what === "foot"), hands = own.filter((p) => p.what === "hand");
    if (st.has("wet")) {
      // soaked cloth and hair are darker, and drops stand on everything
      for (const p of own) if (["cloth", "hair", "fur", "feather"].includes(p.mat)) { p.color = blendHex(p.color, "#16202c", p.mat === "hair" ? 0.4 : 0.24); if (p.color2) p.color2 = blendHex(p.color2, "#16202c", 0.24); }
      const drop = "#cdeeff", k0 = 0.0085 * H; const bead = (bone: string, group: string, at: P3, q = 1, k = k0) => put({ what: "mark", group, mat: "glass", color: drop, layer: 3, shape: { kind: "solid", solid: "ball", bone, at, size: [k * q, k * 1.9 * q, k * 0.8 * q], rot: [0, 0, 0] } }, `drop${group}${at.map((v) => v.toFixed(2)).join()}`);
      if (!onBody) for (const [x, y, q] of [[-0.5, 0.5, 0.8], [0.42, 0.62, 1], [0.7, -0.3, 1.15], [-0.74, -0.36, 1], [0.2, -0.96, 1.1]] as const) { const k = Math.min(k0, 0.05 * h), X = x * headAt(y * h).rx * 0.96; bead("head", "head", [X, y * h - (y < -0.9 ? k : 0), front(X, y * h) + k * 0.4], q, k); }
      if (form === "upright") for (const [a, u, q] of [[-38, 0.84, 1.1], [24, 0.7, 1.3], [-14, 0.5, 1], [46, 0.4, 1.2], [-50, 0.32, 1], [8, 0.24, 1.3]] as const) { const g = trunk && trunk.id !== "body" ? 0.024 * H : 0, t = girth(u), z = (a * Math.PI) / 180, s = spot(u); bead(s.bone, "torso", [Math.sin(z) * (t.rx + g), s.y, t.cz + Math.cos(z) * (t.rz + g) + k0 * 0.5], q); }
      for (const p of low) for (const [t, a] of [[0.4, -30], [0.62, 34], [0.9, 6], [0.86, -52]] as const) splash(p, t, 0.02 * H, a, 5, drop, `wet${p.id}${t}`, out * 1.6, "glass");
      for (const l of limbs) if (l.use === "arm" && l.end) bead(`${l.id}.e`, l.id, [0, l.end * 2.1, l.end * 0.3], 1);
    }
    if (st.has("muddy")) {
      const mud = "#5d3d22", deep = Number(st.get("muddy")) > 0.7;
      for (const p of feet) p.color = blendHex(p.color, mud, 0.8);
      for (const p of [...low, ...(low.length ? [] : shin)]) for (const [i, t, a, w, tl] of [[0, 0.95, 0, 74, 0.03], [1, 0.8, -44, 24, 0.03], [2, 0.72, 30, 20, 0.024], [3, 0.55, -8, 13, 0.018], [4, 0.9, 150, 60, 0.03]] as const) splash(p, t, tl * H, a, p.group === "skirt" ? w * 0.8 : w * 1.3, mud, `mud${p.id}${i}`);
      if (trunk) for (const [i, t, a, w, tl] of [[0, 0.3, 30, 17, 0.035], [1, 0.46, -34, 13, 0.026], [2, 0.66, 12, 8, 0.016], ...(deep ? [[3, 0.72, -26, 18, 0.03]] as const : [])] as const) splash(trunk, t, tl * H, a, w, mud, `mudt${i}`);
      if (skull) { splash(skull, 0.34, 0.1 * h, 52, 15, mud, "mudh0"); splash(skull, 0.72, 0.07 * h, -34, 12, mud, "mudh1"); }
      for (const p of hands) p.color = blendHex(p.color, mud, 0.62);
    }
    if (st.has("holud")) { const y = "#f0b81e"; if (skull) for (const s of [-1, 1]) splash(skull, 0.36, 0.13 * h, s * 48, 17, y, `hol${s}`); if (skull) splash(skull, 0.72, 0.06 * h, 0, 14, y, "hol0"); for (const p of own) if (p.what === "limb" && /^arm/.test(p.group)) splash(p, 0.72, 0.03 * H, 20, 60, y, `hol${p.id}`); }
    if (st.has("stained")) for (const p of hands) p.color = blendHex(p.color, "#7a3b1f", 0.6);
    if (st.has("torn")) for (const p of cloth) if (st.get("torn") === "leg" ? low.includes(p) : p.what === "sleeve" && /0$/.test(p.group) || (p === trunk && !cloth.some((q) => q.what === "sleeve"))) splash(p, 0.7, 0.03 * H, st.get("torn") === "leg" ? 10 : 30, 40, skin, `torn${p.id}`, out * 0.8, skinMat);
    if (st.has("black_eye") && eyes.length) { const e = eyes[eyes.length - 1]; put({ what: "mark", group: "head", mat: skinMat, color: blendHex(skin, "#5a3a72", 0.72), layer: 1, shape: { kind: "loft", rings: [-1.5, -0.8, 0, 0.8, 1.35].map((v, i) => { const y = e.at[1] + v * eyeR, g = headAt(y), a = (Math.asin(clamp(e.at[0] / Math.max(1e-6, g.rx), -0.9, 0.9)) * 180) / Math.PI, w = [0.5, 1.2, 1.5, 1.2, 0.5][i] * Math.min(26, (eyeR / g.rx) * 57); return { bone: "head", y, rx: g.rx + 0.008 * h, rz: g.rz + 0.008 * h, cz: g.cz, n: g.n, arc: [a - w, a + w] as [number, number] }; }) } }, "blackeye"); }
    if (st.has("bandaged")) {
      const gauze = "#f6f1e4", fold = "#d9cfba", at = st.get("bandaged") || "head";
      const wrap = (bone: string, group: string, rings: Ring[]) => { put({ what: "worn", group, mat: "cloth", color: gauze, layer: 3, shape: { kind: "loft", rings } }, `gauze${bone}`); };
      if (at === "head" && !onBody) {
        // over the hair, clear of the eyes, slanting a little, tied over one ear
        const y0 = Math.min(eyeTop + 0.08 * h, 0.5 * h), y1 = y0 + 0.3 * h, pad = hs === "bald" || hs === "none" ? 0.05 * h : vol + 0.05 * h; wrap("head", "head", headRings(y0, y1, pad, { steps: 4 }));
        put({ what: "mark", group: "head", mat: "cloth", color: fold, layer: 3, shape: { kind: "loft", rings: headRings((y0 + y1) / 2 - 0.012 * h, (y0 + y1) / 2 + 0.018 * h, pad + 0.012 * h, { steps: 2, arc: [-100, 100] }) } }, "fold");
        for (const [i, q] of [[0, -0.34], [1, 0.02]] as const) put({ what: "worn", group: "head", mat: "cloth", color: gauze, layer: 3, shape: { kind: "loft", rings: bar("head", [-headAt(y0).rx - pad * 0.9, (y0 + y1) / 2, 0.1 * h], [-headAt(y0).rx - pad - 0.26 * h, (y0 + y1) / 2 + q * h, -0.05 * h], 0.07 * h, 0.05 * h) } }, `tie${i}`);
      } else for (const l of limbs) if (at === "leg" ? l.id === "leg0" : l.id === "arm0") {
        const N = l.seg.length, bone = `${l.id}.${N - 1}`, s = l.seg[N - 1], pad = 0.012 * H + (low.some((p) => p.group === l.id) || cloth.some((p) => p.group === l.id) ? 0.022 * H : 0);
        if (at === "hand") { const e = l.end; for (const p of own) if (p.group === l.id && p.what === "hand") p.color = gauze; wrap(bone, l.id, [0.8, 0.9, 1].map((t) => ({ bone, y: s * t, rx: l.r1 * 1.25 + 0.006 * H, rz: l.r1 * 1.25 + 0.006 * H }))); void e; }
        else { wrap(bone, l.id, [0.22, 0.4, 0.58, 0.76].map((t) => ({ bone, y: s * t, rx: mix(l.r0, l.r1, 0.7) + pad, rz: mix(l.r0, l.r1, 0.7) + pad }))); for (const t of [0.36, 0.56]) put({ what: "mark", group: l.id, mat: "cloth", color: fold, layer: 3, shape: { kind: "loft", rings: [0, 0.05].map((d) => ({ bone, y: s * (t + d), rx: mix(l.r0, l.r1, 0.7) + pad * 1.15, rz: mix(l.r0, l.r1, 0.7) + pad * 1.15, arc: [-170, 170] as [number, number] })) } }, `fold${t}`); }
      }
    }
  }
  let hand = 0;
  const carried: Body["carried"] = [];
  r.carried.forEach((c, i) => {
    const k = c.size * H, of = { list: "carried" as const, i }, inHand = c.at === "grasper" || c.at === "grasper2" || c.at === "mouth";
    const host = hostOf(c.at), wh = c.what.toLowerCase(), group = host.bone.startsWith("h.") ? "held" : c.at === "back" ? "back" : host.bone === "head" ? "head" : "torso";
    if (inHand) { carried.push({ grasper: c.at === "grasper2" ? 1 : c.at === "mouth" ? -1 : 0, what: c.what }); hand++; }
    const cp = (shape: Shape, color = c.color, mat: Material = "paint") => put({ what: "held", group, mat, color, shape, of, layer: 3, signature: sig(c.what, c.at) });
    const s = (sd: RecipeSolid["shape"], p: P3, size: P3, rot: P3 = [0, 0, 0]): Shape => ({ kind: "solid", solid: sd, bone: host.bone, at: add(host.at, p), size, rot });
    if (c.parts.length) { const box: Host = { bone: host.bone, at: inHand ? [0, 0, 0] : add(host.at, [0, 0, c.at === "back" ? -k * 0.3 : 0]), half: [k / 2, k / 2, k / 2] }; const reach = Math.max(...c.parts.map((q) => Math.max(...[0, 1, 2].map((a) => Math.abs(q.at[a]) + Math.abs(q.size[a]))))); for (let a = 0; a < 3; a++) box.half[a] /= Math.max(1, reach); c.parts.forEach((q) => cp(solid(box, q), q.color ?? c.color)); }
    else if (/umbrella|ছাতা/.test(wh)) { cp({ kind: "loft", rings: bar(host.bone, [0, -k * 0.1, 0], [0, k * 0.8, 0], 0.01 * H, 0.01 * H) }, "#5a3a26", "wood"); cp(s("cone", [0, k * 0.78, 0], [k * 0.52, k * 0.16, k * 0.52])); }
    else if (/stick|cane|staff|sword|wand|spoon|ladle|broom|rod|pole|flute|spear|hammer|axe|torch|lathi|oar|brush|pen|spanner|wrench|knife|bat\b|key/.test(wh)) { const tall = /cane|staff|stick|broom|pole|spear|lathi|oar/.test(wh); cp({ kind: "loft", rings: bar(host.bone, [0, tall ? -k * 0.62 : -k * 0.15, 0], [0, tall ? k * 0.38 : k * 0.85, 0], Math.max(0.011 * H, k * 0.03), Math.max(0.011 * H, k * 0.03)) }, c.color, "wood"); if (/hammer|axe|spoon|ladle|broom|brush|torch|wrench/.test(wh)) cp(s(/hammer|axe/.test(wh) ? "box" : "ball", [0, tall ? -k * 0.6 : k * 0.85, 0], [k * 0.16, k * 0.1, k * 0.07])); }
    else if (/bag|basket|case|trunk|bucket|lantern|satchel|pack|sack|box|parcel/.test(wh)) { const back = c.at === "back"; if (back) { const q = Math.min(k, 0.3 * H); cp(s("ball", [0, -q * 0.1, -q * 0.3], [q * 0.4, q * 0.5, q * 0.3])); } else { cp(s("ring", [0, -k * 0.16, 0], [k * 0.2, k * 0.035, k * 0.2], [90, 0, 0])); cp(s(/basket|bucket|lantern/.test(wh) ? "cylinder" : "box", [0, -k * 0.6, 0], [k * 0.4, k * 0.32, k * 0.2])); } }
    else if (/book|letter|paper|phone|tablet|envelope|card|map|photo|clipboard|newspaper/.test(wh)) cp(s("box", [0, k * 0.3, 0.01 * H], [k * 0.36, k * 0.5, k * 0.05]), c.color, "plastic");
    else if (/cup|glass|mug|bottle|jar|tin|can\b|pot\b|kettle|drum|flask|jug|tiffin/.test(wh)) { cp(s("cylinder", [0, k * 0.22, 0], [k * 0.3, k * 0.42, k * 0.3])); if (/cup|mug|kettle|jug/.test(wh)) cp(s("ring", [k * 0.34, k * 0.22, 0], [k * 0.16, k * 0.05, k * 0.2], [90, 0, 0])); }
    else if (/ball|fruit|apple|mango|orange|egg|balloon|melon|pumpkin|coconut|stone|bun|plate|bowl|dish|flower|fish/.test(wh)) cp(s("ball", [0, k * 0.2, 0], [k * 0.4, /plate|dish/.test(wh) ? k * 0.08 : k * 0.4, k * 0.4]));
    else { cp(s("box", [0, k * 0.2, 0], [k * 0.42, k * 0.32, k * 0.26])); if (/television|\btv\b|radio|monitor|screen/.test(wh)) cp(s("box", [0, k * 0.2, k * 0.25], [k * 0.32, k * 0.23, k * 0.03]), "#cfe3ea", "plastic"); }
  });
  void hand;
  if (r.state?.length) weathered();
  // a foot stands ON the ground with its own sole, whatever it is made of
  for (const l of limbs) {
    if (l.use === "tail" || l.use === "trunk" || l.kind === "wheel") continue;
    let far = l.use === "leg" ? l.r1 * 0.35 : l.r1;
    for (const p of parts) { if (p.group !== l.id) continue; const s = p.shape, sgn = l.use === "leg" ? -1 : 1; if (s.kind === "solid") { if (s.bone === `${l.id}.e`) far = Math.max(far, sgn * s.at[1] + (Math.abs(s.rot[0]) > 45 ? s.size[2] : s.size[1])); } else for (const q of s.rings) if (q.bone === `${l.id}.e`) far = Math.max(far, sgn * q.y + (q.dir ? q.rx : 0)); }
    if (V && l.use === "leg") far = V.sole; // (its foot was made to stand on its sole)
    l.tip = far; if (l.use === "leg" && l.kind !== "tentacle") l.stand[1] = Math.max(l.stand[1], far);
  }
  for (const p of parts) if (p.of?.list === "garments") p.signature = sig(G0[p.of.i].what, r.signature.at === "head" && p.what === "hat" ? "top" : "waist") || undefined;
  const limbR: Body["limbR"] = (l, t) => { if (V && (l.use === "arm" || l.use === "leg")) return V.limb(l.use, t); const q = mix(l.r0, l.r1, clamp(t)); return { rx: q, rz: q, cz: 0 }; };
  const marks: Body["marks"] = {};
  if (form === "upright" && !onBody) {
    // (left and right are the character's own: its right side is at x below 0)
    const mark = (name: MarkName, bone: string, at: P3, n: P3, q: number) => { const l = Math.hypot(...n) || 1; marks[name] = { bone, at, n: [n[0] / l, n[1] / l, n[2] / l], r: q }; };
    const face1 = (name: MarkName, x: number, y: number, q: number) => mark(name, "head", [x * rx, y * h, front(x * rx, y * h)], normal(x * rx, y * h), q * h);
    const trunk1 = (name: MarkName, u: number, deg: number, q: number) => { const s = spot(u), g = girth(u), a = (deg * Math.PI) / 180; mark(name, s.bone, [Math.sin(a) * g.rx, s.y, g.cz + Math.cos(a) * g.rz], [Math.sin(a) / Math.max(1e-6, g.rx), 0, Math.cos(a) / Math.max(1e-6, g.rz)], q * H); };
    marks.mouth = { bone: "head", at: mouthAt, n: mouthN, r: mouthW / 2 }; face1("chin", 0, -0.9, 0.14); face1("brow", 0, clamp((eyeY + eyeR * 1.5) / h, 0.2, 0.8), 0.2); mark("crown", "head", [0, h, -0.05 * h], [0, 1, 0], 0.4 * h); mark("nape", "head", [0, -0.75 * h, -rz * 0.62], [0, -0.2, -1], 0.25 * h);
    const chest = V ? 0.66 : 0.72; trunk1("heart", chest + 0.04, 26, 0.03); trunk1("chest", chest, 0, 0.05); trunk1("belly", 0.3, 0, 0.05); trunk1("back", chest, 180, 0.06);
    for (const [q, s] of [["R", -1], ["L", 1]] as const) {
      mark(`ear${q}`, "head", [s * headAt(-0.02 * h).rx * 1.05, -0.02 * h, -0.04 * rz], [s, 0, 0.1], 0.2 * h); face1(`cheek${q}`, s * 0.58, -0.28, 0.2); trunk1(`hip${q}`, V ? 0.16 : 0.1, s * 84, 0.04);
      const a = limbs.find((l) => l.use === "arm" && l.side === s), g = limbs.find((l) => l.use === "leg" && l.side === s && l.seg.length === 2);
      if (a) { mark(`shoulder${q}`, a.bone, [a.at[0], a.at[1] + a.r0, a.at[2]], [s * 0.35, 1, 0], a.r0); mark(`palm${q}`, `${a.id}.e`, [s * (B ? 0.012 * (B.hand.len / 0.108) * H : a.end * 0.5), a.end * 0.85, 0], [s, 0, 0], a.end * 0.5); }
      if (g) { const k = limbR(g, 0.5), w = limbR(g, 0.3); mark(`lap${q}`, `${g.id}.0`, [0, g.seg[0] * 0.6, w.cz + w.rz], [0, 0, 1], w.rx); mark(`knee${q}`, `${g.id}.1`, [0, 0, k.cz + k.rz], [0, 0, 1], k.rx); mark(`sole${q}`, `${g.id}.e`, [0, -(g.tip ?? g.end * 0.55), g.end * 0.4], [0, -1, 0], g.end * 0.5); }
    }
  }
  return { limbR, marks, ...(B ? { limits: B.limits } : {}), key, recipe: r, H, form, spine: { n, seg, pitch, hip }, neck: { n: neckN, seg: neckLen / neckN, r: 0 }, head: { h, rx: onBody ? headAt(0).rx : rx, rz: onBody ? headAt(0).rz : rz, onBody, rest, top: h }, limbs, skirt, cape, barrel, face, parts, carried, stout: form === "upright" && !onBody && limbs.some((l) => l.id === "arm1") && Math.max(girth(0.35).rz, girth(0.6).rz) + girth(0.35).cz + RX * 0.55 > (limbs[0].seg.reduce((x, y) => x + y, 0) + limbs[0].end) * 0.72, girth, front };
}
/** what the slot for hands holds that is no glove */
const ONWRIST = /watch|bracelet|bangle|churi|chudi|\bring\b|wrist|ঘড়ি|ঘড়ি|চুড়ি|চুড়ি|বালা|আংটি/i;
type SkirtLegs = readonly Pick<Limb, "use" | "seg" | "at" | "stand" | "r0">[];
/** how far out (x) and to the front or back (z) of the middle the legs under a skirt stand, at share `t` of their length: what cloth round them has to hold */
export function legsAt(limbs: SkirtLegs, t: number): { x: number; z: number } {
  let x = 0, z = 0; for (const l of limbs) if (l.use === "leg" && l.seg.length === 2) { const r = l.r0 * 1.14; x = Math.max(x, Math.abs(mix(l.at[0], l.stand[0], t)) + r); z = Math.max(z, Math.abs(mix(l.at[2], l.stand[2], t)) + r); } return { x, z };
}
/** a straight round bar between two points of one bone, as rings that carry their own centres */
export function bar(bone: string, a: P3, b: P3, r0: number, r1: number): Ring[] {
  // rings stand across y, so a bar that lies flat is given the depth it needs along its own way
  const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
  return [{ bone, y: a[1], rx: r0, rz: r0, cx: a[0], cz: a[2], tilt: d, l }, { bone, y: b[1], rx: r1, rz: r1, cx: b[0], cz: b[2], tilt: d, l }].map(({ tilt, l: ln, ...q }) => ({ ...q, dir: [tilt[0] / ln, tilt[1] / ln, tilt[2] / ln] as P3 }));
}
