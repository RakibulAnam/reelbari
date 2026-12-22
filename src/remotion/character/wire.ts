import type { Mark } from "../stage/design";
import { hash32, rand } from "../stage/seed";
import { readFigure, type Acc, type DrapeKind, type Figure, type HairKind, type HeadWear, type LowerKind, type UpperKind } from "./body/types";
import { COSTUME_BY_ID } from "./look/costume";
import { faceKitMarks } from "./look/face";
import { HEADWEAR_INFO, headwearMarks } from "./look/hair";
import type { HairStyle, Headwear, LookRecord } from "./look/types";

/**
 * Phase 3 wiring (MASTER §6 items 22–26): the two halves of the character kit meet here.
 *
 * The look kit (character/look) decides WHO a person is for this script: archetype, era, culture, face kit, hair,
 * headwear, costume and colours, made distinct from the rest of the cast. The body (character/body) decides how a
 * person is BUILT and MOVES: proportions by age and build, skirt legs, a gait, hair and cloth that swing. A figure
 * is composed from the look record so the two never disagree: the costume's garments fill the body's slots, the
 * kit's face marks (a tip, kajal, a mole, a crown the slots cannot draw) ride along as `marks` for the style's face.
 *
 * Pure and deterministic; never throws (a broken record gives a plain figure).
 */

/** the kit's 27 hairstyles on the body's 16 (the nearest silhouette; colour comes from the record) */
const HAIR: Record<HairStyle, HairKind> = {
  crew: "crew", side_part: "sidepart", spiky: "spiky", slick_back: "sidepart", curly: "curly", bald: "bald", receding: "receding",
  wavy_long: "wavy", fade: "crew", puffed_70s: "wavy", mullet_80s: "wavy", gel_spiky: "spiky", long_braid: "braid", bun: "bun",
  loose_long: "long", ponytail: "ponytail", two_plaits: "plaits", bob: "bob", curly_loose: "curly", bowl: "bowl", pigtails: "plaits",
  messy: "spiky", white_thin: "thin", bald_sides: "receding", grey_bun: "bun", wild: "curly", topknot: "bun",
};
/** headwear the body's head slot draws itself; everything else is drawn from the kit's own marks */
const HEAD: Partial<Record<Headwear, HeadWear>> = {
  hijab: "hijab", burqa_hood: "hijab", anchal_head: "anchal", orna_head: "anchal", tupi: "topi", gamcha_head: "gamchha",
  cap: "cap", school_cap: "cap", police_cap: "cap", beanie: "cap", beret: "beret",
};
const LENGTH = { chest: "waist", waist: "waist", hip: "hip", knee: "knee", ankle: "ankle" } as const;

/** the body's age bands from the kit's six */
const AGE = { child: "child", teen: "teen", young: "adult", adult: "adult", middle: "adult", old: "old" } as const;

/**
 * A composed figure for a look record. `seed` only moves the small proportion jitter (the record already fixed every
 * visible choice), so the same record always gives the same body.
 */
export function figureFromLook(rec: LookRecord | null | undefined, seed = 0): (Figure & { marks?: Mark[] }) | null {
  try {
    if (!rec || typeof rec !== "object" || !rec.costume) return null;
    const row = COSTUME_BY_ID[rec.costume.id];
    const id = rec.costume.id ?? "";
    const top = rec.costume.top, bottom = rec.costume.bottom;
    const old = rec.costume.old ?? row?.old, oldTop = old?.top ?? "shirt", oldBottom = old?.bottom ?? "pants";
    const female = rec.gender === "female";
    const age = AGE[rec.age] ?? "adult";
    // the body: build and a height band (a child's and a teen's height come from their age, not the band)
    const build = rec.body?.build === "slim" ? "thin" : rec.body?.build === "stout" ? "heavy" : "average";
    const h = Number(rec.body?.height) || 1;
    const height = age === "child" || age === "teen" ? "medium" : h < 0.96 ? "short" : h > 1.04 ? "tall" : "medium";
    // the garments into the body's slots, by what the costume is
    let upper: UpperKind = "shirt", lower: LowerKind = "pants", drape: DrapeKind = "none";
    let uColor = top?.color ?? rec.colour, lColor = bottom?.color ?? "#3b3f52";
    let uColor2 = top?.color2, lColor2 = bottom?.color2;
    let uPattern = top?.pattern ?? "plain", lPattern = bottom?.pattern ?? "plain";
    let tucked = false;
    if (oldTop === "saree" || rec.costume.silhouette === "saree") {
      // the costume's "top" is the saree itself: it wraps the legs and its anchal goes over the shoulder
      upper = "blouse"; lower = "saree"; drape = "anchal";
      const cloth = bottom?.cut === "draped" ? bottom : top, blouse = cloth === bottom ? top : bottom;
      lColor = cloth?.color ?? rec.colour; lColor2 = cloth?.color2 ?? blouse?.color2; lPattern = cloth?.pattern === "plain" ? "border" : cloth?.pattern ?? "border";
      uColor = blouse?.color && blouse.color !== lColor ? blouse.color : shadeHex(lColor, -0.25); uColor2 = undefined; uPattern = "plain";
    } else if (id === "burqa") {
      upper = "burqa"; lower = "none";
    } else if (oldTop === "dress") {
      if (rec.costume.silhouette === "robe") { upper = female ? "kameez" : "panjabi"; lower = female ? "salwar" : "pajama"; }
      else { upper = "tshirt"; lower = "skirt"; lColor = bottom?.color ?? top?.color ?? rec.colour; }
    } else if (oldTop === "kameez") { upper = "kameez"; lower = oldBottom === "jeans" ? "jeans" : "salwar"; }
    else if (oldTop === "panjabi" || oldTop === "kurta") { upper = "panjabi"; lower = oldBottom === "lungi" ? "lungi" : oldBottom === "pants" ? "pants" : "pajama"; }
    else if (oldTop === "uniform") { upper = female && oldBottom === "salwar" ? "kameez" : "uniform"; lower = oldBottom === "skirt" ? "skirt" : oldBottom === "salwar" ? "salwar" : "pants"; }
    else if (oldTop === "hoodie") { upper = "hoodie"; lower = "jeans"; }
    else if (oldTop === "tshirt") { upper = /vest|farmer|fisher|kaachha|rickshaw/.test(id) || top?.sleeves === "none" ? "vest" : "tshirt"; }
    else { upper = "shirt"; }
    if (upper !== "blouse" && upper !== "burqa" && lower === "pants") lower = oldBottom === "lungi" ? "lungi" : oldBottom === "jeans" ? "jeans" : oldBottom === "shorts" ? "shorts" : oldBottom === "skirt" ? "skirt" : "pants";
    if (lower === "lungi") tucked = bottom?.length === "knee" || /kaachha|farmer|fisher|rickshaw/.test(id);
    // a woman's salwar kameez goes with an orna unless her head is covered
    const hw = rec.headwear?.id ?? "none";
    const head: HeadWear = HEAD[hw] ?? "none";
    if (upper === "kameez" && female && age !== "child" && head === "none" && lower === "salwar") drape = "orna";
    if (head === "anchal" && lower === "saree") drape = "anchal";
    const length = LENGTH[top?.length ?? "hip"] ?? "hip";
    const sleeves = top?.sleeves === "none" ? "none" : top?.sleeves === "short" ? "short" : top?.sleeves === "long" ? "long" : undefined;
    // feet, and the small things the body draws itself
    const shoes = rec.costume.shoes;
    const feet = shoes === "barefoot" ? "barefoot" : shoes === "sandal" ? "sandal" : shoes === "boots" ? "boots" : "shoes";
    const acc: Acc[] = [];
    if (rec.face?.glasses && rec.face.glasses !== "none") acc.push("glasses");
    if (rec.costume.back === "school_bag" || rec.costume.back === "backpack") acc.push("schoolbag");
    if (upper === "uniform" || /office|police|army|guard/.test(id)) acc.push("belt");
    if (female && (lower === "saree" || upper === "kameez") && age !== "child" && rand(hash32(rec.id), "bangles") < 0.5) acc.push("bangles");
    if (/cane|stick|lathi/.test(rec.prop ?? "") && age === "old") acc.push("cane");
    // what the script lists them wearing besides
    const more = rec.wear?.extras ?? [];
    if (more.includes("watch")) acc.push("watch");
    if (more.includes("bag") && !acc.includes("schoolbag")) acc.push("schoolbag");
    if (more.includes("scarf") && drape === "none") drape = female ? "scarf" : "gamchha";
    const fh = rec.face?.facialHair ?? "clean";
    const facial = fh === "stubble" ? "stubble" : fh === "beard_long" ? "longBeard" : fh === "beard_short" || fh === "goatee" ? "beard" : fh === "clean" ? "none" : "moustache";
    const fig = readFigure({
      v: 1, age, build, height, skin: rec.skin, hair: HAIR[rec.hair?.style] ?? "short", hairColor: rec.hair?.color, facial,
      head, headColor: rec.headwear?.color ?? uColor,
      upper: { kind: upper, color: uColor, ...(uColor2 ? { color2: uColor2 } : {}), pattern: uPattern, ...(upper === "blouse" || upper === "burqa" ? {} : { length }), ...(sleeves ? { sleeves } : {}) },
      lower: { kind: lower, color: lColor, ...(lColor2 ? { color2: lColor2 } : {}), pattern: lPattern, ...(tucked ? { tucked: true } : {}) },
      drape, drapeColor: drape === "anchal" ? lColor : drape === "orna" ? (rec.headwear?.color2 ?? uColor2 ?? shadeHex(uColor, 0.35)) : uColor,
      feet, footColor: rec.costume.shoeColor, acc, gait: "auto", tail: null,
      jitter: rand((Number.isFinite(seed) ? seed : 0) ^ hash32(rec.id || "x"), "jitter") * 2 - 1,
    });
    if (!fig) return null;
    // what the body's slots cannot draw comes along as the kit's own face marks: forehead marks, make-up, the nose,
    // lines and a mole (facial hair and glasses are the body's), and headwear the head slot does not know (a crown)
    const kit = faceKitMarks({ ...rec.face, facialHair: "clean", glasses: "none" }, rec.skin, rec.hair?.color ?? "#1f1612");
    const extraHead = head === "none" && hw !== "none" && HEADWEAR_INFO[hw] ? headwearMarks(hw, rec.headwear.color, rec.headwear.color2) : [];
    const marks = [...extraHead, ...kit].slice(0, 8);
    return marks.length ? { ...fig, marks } : fig;
  } catch { return null; }
}

/** a hex colour lightened (k > 0) or darkened (k < 0) */
function shadeHex(hex: string, k: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex ?? "");
  if (!m) return "#7a5a8a";
  const n = parseInt(m[1], 16), f = (v: number) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
