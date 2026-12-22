import type { Look, Mark } from "../../stage/design";
import { cleanLook } from "../../stage/lookclean";
import { hueOf, isHex, NEUTRAL } from "./colour";
import { COSTUME_BY_ID } from "./costume";
import { faceKitMarks, faceShapeMarks } from "./face";
import { HAIR_INFO, HEADWEAR_INFO, hairMarks, headwearMarks } from "./hair";
import { mainGarmentOf, signatureOf, describeLook } from "./cast";
import type { BackItem, LookRecord } from "./types";

/**
 * A LookRecord drawn by today's body slots: the engine's `look2` (stage/design.ts LookSchema), which every 2D art
 * style already draws (hair and face marks on the head, garments on the body, things on the back). The record
 * stays the source of truth; this is its picture.
 *
 * Budgets are the engine's: 8 hair marks, 8 face marks, extras only on the head and the back (lookclean.ts drops
 * loose shapes on the torso, which read as mistakes). So the face kit spends its 8 marks most-readable first:
 * headwear, facial hair, glasses, forehead mark, nose, brows, make-up, lids, age lines. The output always passes the
 * engine's own reader (cleanLook), so a record can never produce a look the renderer refuses.
 */
const M = (shape: Mark["shape"], at: [number, number], size: [number, number], color: string, extra: Partial<Mark> = {}): Mark => ({ shape, at, size, color, ...extra });

export function backMarks(item: BackItem, own: string): Mark[] {
  switch (item) {
    case "school_bag": return [M("blob", [-0.5, 0.6], [0.9, 1.2], own)];
    case "backpack": return [M("rect", [-0.55, 0.62], [0.82, 1.22], "#3b3f52"), M("line", [-0.55, 0.3], [0.7, 0.06], "#23212c")];
    case "delivery_box": return [M("rect", [-0.7, 0.45], [1.25, 1.25], own), M("line", [-0.7, 0.45], [1.1, 0.08], "#f7f5ef")];
    case "cape": return [M("blob", [0.1, 1.55], [1.7, 3.4], own)];
    case "wings": return [M("blob", [-0.75, 0.1], [1.15, 1.9], "#f7f5ef", { turn: -28 }), M("blob", [-0.35, -0.05], [1.0, 1.7], "#e3edf7", { turn: -10 })];
    case "ektara": return [M("line", [-0.45, 0.2], [2.4, 0.08], "#7a5230", { turn: 75 }), M("blob", [-0.18, 1.25], [0.6, 0.55], "#c9a45c")];
    case "net": return [M("blob", [-0.6, 0.8], [1.1, 1.4], "#c9b48f"), M("line", [-0.6, 0.8], [1.0, 0.05], "#7a6a4a", { turn: 30 })];
    case "quiver": return [M("rect", [-0.5, 0.4], [0.4, 1.5], "#7a5230", { turn: 18 })];
    case "sack": return [M("blob", [-0.65, 0.7], [1.1, 1.3], "#b7a57a")];
    default: return [];
  }
}

export type CompileOpts = { style?: string };
/** The record as the engine's look2. Stick figures skip face-shape outlines (their heads are plain circles). */
export function toLook2(l: LookRecord, o: CompileOpts = {}): Look {
  try { return compile(l, o); } catch { return cleanLook({ says: "", skin: "#c98f62", top: { color: "#3f6fb5", length: "hip" } }) as Look; }
}
function compile(l: LookRecord, o: CompileOpts): Look {
  const hw = HEADWEAR_INFO[l.headwear.id] ?? HEADWEAR_INFO.none;
  let hair = hairMarks(l.hair.style, l.hair.color);
  if (hw.hides === "all") hair = [];
  else if (hw.hides === "top") hair = hair.filter((m) => m.behind || m.at[1] > -0.2);
  const shape = o.style === "stickman" || hw.hides === "all" ? [] : faceShapeMarks(l.face, l.skin);
  const hairOut = [...shape, ...hair].slice(0, 8);
  const head = headwearMarks(l.headwear.id, l.headwear.color, l.headwear.color2);
  const kit = faceKitMarks(l.face, l.skin, l.hair.color);
  // a hijab or helmet covers the forehead: forehead marks and brow tufts would sit on the cloth
  const kitOk = hw.hides === "all" ? kit.filter((m) => m.at[1] > -0.3) : kit;
  const face = [...head, ...kitOk].slice(0, 8);
  const extras: Look["extras"] = [];
  const back = backMarks(l.costume.back, l.colour);
  if (back.length) extras.push({ on: "back", what: l.costume.back.replace(/_/g, " "), marks: back });
  const raw = {
    says: l.says,
    height: l.body.height,
    weight: l.body.weight,
    skin: l.skin,
    hair: hairOut,
    face,
    top: l.costume.top,
    ...(l.costume.bottom ? { bottom: l.costume.bottom } : {}),
    shoes: l.costume.shoeColor,
    extras,
  };
  return cleanLook(raw) ?? (cleanLook({ says: l.says, skin: l.skin, top: { color: l.colour, length: "hip" } }) as Look);
}

/**
 * The same person in another dominant colour (the studio paints each person in their own palette slot). Every
 * piece that wore the old colour takes the new one, so a matching suit stays matching.
 */
export function withColour(l: LookRecord, hex: string): LookRecord {
  if (!isHex(hex) || hex.toLowerCase() === l.colour.toLowerCase()) return l;
  const swap = (c: string) => (c.toLowerCase() === l.colour.toLowerCase() ? hex : c);
  const g = <T extends { color: string; color2?: string }>(x: T): T => ({ ...x, color: swap(x.color), ...(x.color2 ? { color2: swap(x.color2) } : {}) });
  const top = g(l.costume.top), bottom = l.costume.bottom ? g(l.costume.bottom) : undefined;
  // the main garment always carries the colour, even if it had been a neutral that matched nothing
  const main = mainGarmentOf(top, bottom);
  if (main === "bottom" && bottom) bottom.color = hex; else top.color = hex;
  const out: LookRecord = { ...l, costume: { ...l.costume, top, ...(bottom ? { bottom } : {}) }, headwear: { ...l.headwear, color: swap(l.headwear.color) }, colour: hex };
  out.signature = signatureOf(out);
  return out;
}

/** The reel's older fields for the same person (renderers and the 3D toon that read hair/top/bottom/extras). */
export function oldFields(l: LookRecord): { hair: string; top: string; bottom: string; extras: string[]; build: "slim" | "average" | "stout"; skin: string; hairColor: string; topColor: string; bottomColor: string } {
  const row = { old: l.costume.old ?? COSTUME_BY_ID[l.costume.id]?.old };
  const hw = l.headwear.id;
  const hair = hw === "hijab" || hw === "burqa_hood" || hw === "ghutra" ? "hijab" : hw === "turban" ? "turban" : hw === "cap" || hw === "school_cap" || hw === "police_cap" || hw === "beret" ? "cap" : l.age === "old" && HAIR_INFO[l.hair.style]?.old !== "bald" ? "grey" : HAIR_INFO[l.hair.style]?.old ?? "short";
  const extras: string[] = [];
  if (l.face.glasses !== "none") extras.push("glasses");
  if (l.face.facialHair.startsWith("moustache") || l.face.facialHair === "handlebar") extras.push("moustache");
  if (l.face.facialHair.startsWith("beard") || l.face.facialHair === "goatee") extras.push("beard");
  if (l.costume.back === "school_bag" || l.costume.back === "backpack") extras.push("bag");
  if (l.costume.id === "office_tie") extras.push("tie");
  const bottom = l.costume.bottom?.color ?? NEUTRAL.charcoal;
  return { hair, top: row.old?.top ?? "shirt", bottom: row.old?.bottom ?? "pants", extras: extras.slice(0, 4), build: l.body.build, skin: l.skin, hairColor: l.hair.color, topColor: l.colour, bottomColor: bottom === l.colour ? NEUTRAL.charcoal : bottom };
}

/** A few English words a designer can start from (the studio puts them in the casting prompt). */
export function lookBrief(l: LookRecord): string {
  const f = l.face;
  const parts = [describeLook(l), `height ${l.body.height}, weight ${l.body.weight}`, `main colour ${hueOf(l.colour)}`];
  if (f.shape !== "oval" && f.shape !== "round") parts.push(`${f.shape} face`);
  if (f.nose !== "straight") parts.push(`${f.nose} nose`);
  if (f.brows === "bushy_white" || f.brows === "thick" || f.brows === "unibrow") parts.push(`${f.brows.replace("_", " ")} brows`);
  if (l.prop) parts.push(`known by: ${l.prop}`);
  return parts.join("; ").slice(0, 300);
}
