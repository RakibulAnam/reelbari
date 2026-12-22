import { castLook, COSTUME_BY_ID, mainGarmentOf, signatureOf, type CastOpts, type LookRecord } from "../character/look";
import { isHex, mix, NEUTRAL } from "../character/look/colour";
import type { GarmentRow, Role } from "../character/look/costume";
import type { Garment, Headwear, Wear } from "../character/look/types";
import { hash32, rand } from "../stage/seed";
import { packOf } from "./registry";
import type { Pack, PackCostume } from "./types";

/**
 * People in a pack (MASTER §3.1 column "costume"): `packLook(text, packId, opts)` composes a person with the look
 * kit's own picker (castLook: archetype, body, face, hair, colours, the distinctness rule against `used`), then
 * dresses them from the pack's costume rows:
 *   - a row whose ROLE words the description names ("the postman", "উকিল") is always worn;
 *   - otherwise an ordinary person wears one of the pack's EVERYDAY rows most of the time (seeded), and always when
 *     the look kit found nothing of the pack's time (a medieval villager is never left in jeans);
 *   - colour roles resolve from the person's own colour, so two operators on one floor wear two different kameez.
 * Rows of a pack whose review is pending are worn with a note ("reviewer sign-off pending"), never silently.
 * Children keep the look kit's protections (rows list the ages they suit; rule 22). Pure; never throws.
 */
const pickOf = <T,>(list: readonly T[], u: number): T => list[Math.min(list.length - 1, Math.floor(u * list.length))];
const ORDINARY = new Set(["everyman", "everywoman", "hero", "heroine", "sidekick", "uncle", "aunt", "father", "mother", "sibling_brother", "sibling_sister", "college_student", "teen", "clerk", "villager", "grandfather", "grandmother", "child"]);

/** the year a pack's people stand in when the reel names none */
export function packYear(pack: Pack): number {
  const fromRecipe = pack.places.find((r) => typeof r.defaults?.year === "number")?.defaults?.year;
  if (typeof fromRecipe === "number") return fromRecipe;
  const { from, to } = pack.years;
  if (to >= 2100 && from <= 2026) return 2024;
  if (from > 2026) return from + 60;
  return Math.round((from + to) / 2);
}

function roleHit(row: PackCostume, text: string): boolean {
  if (!row.roles) return false;
  try { if (row.roles.en && new RegExp(`\\b(${row.roles.en})\\b`, "i").test(text)) return true; } catch { /* a bad pattern simply does not match */ }
  return (row.roles.bn ?? []).some((w) => w && text.includes(w));
}

type Paint = { own: string; second: string; faded: string };
function hex(role: Role, p: Paint): string {
  switch (role) {
    case "own": case "uniform": return p.own; case "second": return p.second; case "light": return NEUTRAL.white; case "cream": return NEUTRAL.cream;
    case "dark": return NEUTRAL.charcoal; case "trouser": return NEUTRAL.charcoal; case "denim": return NEUTRAL.denim; case "khaki": return NEUTRAL.khaki;
    case "gold": return NEUTRAL.gold; case "steel": return NEUTRAL.steel; case "faded": return p.faded;
    default: return isHex(role) ? role : p.own;
  }
}
function garment(g: GarmentRow, p: Paint): Garment {
  const color = hex(g.color, p);
  let color2 = g.color2 ? hex(g.color2, p) : undefined;
  if (color2 && color2.toLowerCase() === color.toLowerCase()) color2 = mix(color, "#ffffff", 0.45);
  return { color, ...(color2 ? { color2 } : {}), pattern: g.pattern, length: g.length, ...(g.sleeves ? { sleeves: g.sleeves } : {}), cut: g.cut };
}
function headwearColour(id: Headwear, p: Paint, u: number): { color: string; color2?: string } {
  switch (id) {
    case "crown": case "tiara": return { color: NEUTRAL.gold, color2: "#c9302c" };
    case "turban": return { color: pickOf([NEUTRAL.cream, NEUTRAL.white, "#d4a12a", "#b5483a"], u), color2: NEUTRAL.gold };
    case "gamcha_head": return { color: pickOf(["#c9302c", "#2f6f9f", "#2e8b57", "#d97a1c"], u), color2: NEUTRAL.white };
    case "mathal": case "cone_hat": return { color: "#c9a45c" };
    case "top_hat": case "fedora": case "cowboy_hat": return { color: pickOf(["#2b2b33", "#5a3b2a", "#3b3f52"], u) };
    case "space_helmet": return { color: "#e3edf7" };
    case "knight_helm": return { color: NEUTRAL.steel };
    case "orna_head": case "anchal_head": case "hijab": return { color: p.second };
    case "mob_cap": return { color: NEUTRAL.cream };
    default: return { color: p.own };
  }
}

export type PackLookOpts = CastOpts & {
  /** a costume row id to wear outright (one of the pack's) */
  costume?: string;
  /** 0..1: how often an ordinary person wears the pack's everyday clothes when no role is named (default 0.75) */
  everyday?: number;
};

/** A person composed in a pack. Without a known pack it is plain castLook with a note. */
export function packLook(text: unknown, packId: unknown, opts: PackLookOpts = {}): LookRecord & { pack?: string; review?: string } {
  const o = opts && typeof opts === "object" ? opts : {};
  const pack = packOf(packId);
  if (!pack) {
    const rec = castLook(text, o);
    return { ...rec, notes: [...rec.notes, `pack: "${String(packId).slice(0, 30)}" is not a known pack; dressed by the look kit alone`] };
  }
  const year = typeof o.year === "number" && Number.isFinite(o.year) ? o.year : packYear(pack);
  const rec = castLook(text, { ...o, era: o.era ?? pack.era, year, culture: o.culture ?? pack.lookCulture });
  try {
    const words = typeof text === "string" ? text : "";
    const seed = hash32(`${typeof o.seed === "number" ? o.seed >>> 0 : String(o.seed ?? "")}|${o.id ?? words}|pack|${pack.id}`);
    const fits = (r: PackCostume) => (r.who === "any" || r.who === rec.gender) && r.ages.includes(rec.age) && year >= r.years[0] && year <= r.years[1];
    const rows = pack.costumes.filter(fits);
    const asked = o.costume ? rows.find((r) => r.id === o.costume) : undefined;
    const byRole = rows.filter((r) => roleHit(r, words));
    const everyday = rows.filter((r) => r.everyday);
    const own = COSTUME_BY_ID[rec.costume.id];
    const outOfTime = !own || year < own.years[0] || year > own.years[1];
    let pick: PackCostume | undefined = asked ?? (byRole.length ? pickOf(byRole, rand(seed, "role")) : undefined);
    const ordinary = ORDINARY.has(rec.archetype) || outOfTime;
    if (!pick && everyday.length && (outOfTime || (ordinary && rand(seed, "everyday") < (typeof o.everyday === "number" ? Math.max(0, Math.min(1, o.everyday)) : 0.75)))) pick = pickOf(everyday, rand(seed, "everyday_id"));
    // clothes the script names are worn as named, unless they are from another age than the pack
    if (o.wear?.top && !outOfTime && !asked) pick = undefined;
    const notes = [...rec.notes];
    const tag = { pack: pack.id, ...(pack.review.status === "pending" ? { review: "reviewer sign-off pending" } : {}) };
    if (!pick) {
      notes.push(`pack ${pack.id}: kept the look kit's ${rec.costume.label}${outOfTime ? " (no pack row fits this person)" : ""}`);
      return { ...rec, notes, ...tag };
    }
    const second = rec.costume.bottom && rec.costume.bottom.color.toLowerCase() !== rec.colour.toLowerCase() ? rec.costume.bottom.color : mix(rec.colour, NEUTRAL.cream, 0.5);
    const paint: Paint = { own: rec.colour, second, faded: mix(rec.colour, "#b8a890", 0.55) };
    const top = garment(pick.top, paint), bottom = pick.bottom ? garment(pick.bottom, paint) : undefined;
    // headwear: the row's own (seeded among its list), or bare-headed when the row has none (a leftover cap from the look
    // kit would be out of place); a religious headwear the description asked for is always kept (rule 8 is the look kit's)
    let headwear = rec.headwear;
    const keepAsked = ["hijab", "tupi", "burqa_hood"].includes(rec.headwear.id);
    if (pick.headwear?.length && !keepAsked) {
      const id = pickOf(pick.headwear, rand(seed, "hw"));
      headwear = { id, ...headwearColour(id, paint, rand(seed, "hwc")) };
    } else if (!pick.headwear?.length && !keepAsked) headwear = { id: "none", color: paint.own };
    const main = mainGarmentOf(top, bottom);
    const colour = main === "bottom" && bottom ? bottom.color : top.color;
    const costume: LookRecord["costume"] = { id: pick.id, label: pick.label, silhouette: pick.silhouette, top, ...(bottom ? { bottom } : {}), back: pick.back ?? "none", shoes: pick.shoes, shoeColor: pick.shoes === "barefoot" ? rec.skin : rec.costume.shoeColor };
    notes.push(`pack ${pack.id}: wears ${pick.label}${byRole.includes(pick) ? " (named role)" : ""}${pick.status === "draft" || pack.review.status === "pending" ? " — reviewer sign-off pending" : ""}`);
    const out: LookRecord = { ...rec, costume, headwear, colour: isHex(colour) ? colour : rec.colour, era: pack.era, year, notes, says: `${rec.says} (${pack.name.en})` };
    out.signature = signatureOf(out);
    return { ...out, ...tag };
  } catch (e) {
    return { ...rec, notes: [...rec.notes, `pack ${pack.id}: could not dress (${(e as Error).message}); kept the look kit's choice`] };
  }
}

/** Several people in one pack, each kept distinct from those before (the look kit's `used` rule). */
export function packLooks(people: readonly { text: string; id?: string; gender?: string; age?: string; role?: string; wear?: Wear }[], packId: unknown, opts: Omit<PackLookOpts, "id" | "gender" | "age" | "role" | "used"> = {}): LookRecord[] {
  const out: LookRecord[] = [];
  for (const p of Array.isArray(people) ? people.slice(0, 24) : []) {
    if (!p || typeof p !== "object") continue;
    out.push(packLook(p.text, packId, { ...opts, id: p.id, gender: p.gender, age: p.age, role: p.role, wear: p.wear, used: out }));
  }
  return out;
}
