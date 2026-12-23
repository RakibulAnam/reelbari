import { TEMPLATE_IDS } from "../schema";
import { SOUND_TIERS } from "../stage/types";

/**
 * The catalogue record (MASTER §1.2 "Catalogue" spine, §1.5 contract 1, 08 §5.1): one record per thing in the kit,
 * so the director can ask "what is there for a 1971 village at night, in Notebook Doodle?" instead of reading a
 * hard-coded list. A record never draws anything. It says what the part is, which eras and cultures it belongs to,
 * where people can use it (spots and sockets), which states it can be in, which art styles can draw it, and
 * under which licence it may be used and shown.
 *
 * Records come from two places: the engine's own code-drawn kit (registry.ts builds those from catalog.ts, rig.tsx,
 * types.ts and the screen schema), and later from `meta.json` files written by the asset pipeline. Both go through
 * `readRecord`, which is lenient: a bad field is dropped or defaulted with a note, and it never throws.
 */

/** What a record is. The engine's kit today uses the first block; the rest are reserved for the asset pipeline. */
export const KIT_KINDS = [
  // the engine's own kit
  "piece", "act", "pose", "hold", "mood", "emote", "action", "vfx", "weather", "light", "backdrop", "screen", "screen_item",
  // reserved for assets the pipeline adds (08 §5.1)
  "place", "prop", "vehicle", "creature", "character_part", "decal", "sfx", "music", "font", "voice",
] as const;
export type KitKind = (typeof KIT_KINDS)[number];

/** The art styles a part may exist in: every one that renders, on offer or not (one source emits them all, MASTER §1.6). */
export const STYLE_IDS = TEMPLATE_IDS;
export type StyleId = (typeof STYLE_IDS)[number];

/** Licence families (MASTER §3.4). `own` is anything we drew, generated or recorded ourselves. */
export const LICENCES = ["own", "cc0", "public_domain", "cc_by", "mit", "isc", "apache", "ofl", "per_file", "unknown"] as const;
export type Licence = (typeof LICENCES)[number];
/** A licence that needs a credit line wherever the asset is used (CI fails one without a credit string). */
export const NEEDS_CREDIT: ReadonlySet<Licence> = new Set(["cc_by"]);

/** Culture pack review status (MASTER §1.2 "Culture packs"): only `none` and `reviewed` reach a reel by default. */
export const CULTURE_STATUS = ["none", "draft", "reviewed", "revoked"] as const;
export type CultureStatus = (typeof CULTURE_STATUS)[number];

/** Where an asset stands (08 §5.1). */
export const FOOTPRINTS = ["ground", "wall", "ceiling", "table", "hand", "water", "sky", "screen", "overlay", "body"] as const;
export type Footprint = (typeof FOOTPRINTS)[number];

/** How a spot is used: the stage's stand / sit / lie, plus the reserved interaction spots of 08 §5.1. */
export const SPOT_KINDS = ["stand", "sit", "lie", "hold", "open", "hide", "lean", "climb", "perch"] as const;
export type SpotKindK = (typeof SPOT_KINDS)[number];

/** Where a recorded sound was picked up (MASTER §1.7.10, §3.4 rule 4). */
export const MICS = ["close", "room", "field"] as const;
export type Mic = (typeof MICS)[number];
export type SoundTierK = (typeof SOUND_TIERS)[number];

export const PRIORITIES = ["P0", "P1", "P2"] as const;
export type Priority = (typeof PRIORITIES)[number];

/** The era every generic part has unless it says otherwise: it passes every era filter (MASTER §3.1). */
export const TIMELESS = "timeless";

export type KitSpot = { kind: SpotKindK; pose?: string };
export type KitLicence = {
  /** where it came from: "engine:<file>", "own-blender", a library name */
  source: string;
  url?: string;
  licence: Licence;
  /** the credit line, required for CC BY */
  attribution?: string;
  /** may be used in a paid reel */
  commercial: boolean;
  /** may be sent to the browser for the live preview (the preview counts as redistribution, §3.4 rule 2) */
  browser_ok: boolean;
};
/** A paintable image: how it is drawn stroke by stroke (A5 `paints[]`). */
export type KitStrokes = { count: number; order?: "strokes" | "radial" | "scan" | "fill_regions" | "dots" };

export type KitRecord = {
  /** unique, dotted: "piece.door", "act.wave", "screen.phone" */
  id: string;
  kind: KitKind;
  /** what a staging writes to use it ("door", "wave", "phone"): the engine's own key */
  ref: string;
  name: { en: string; bn?: string };
  aliases: string[];
  family?: string;
  tags: string[];
  /** era keys it belongs to; ["timeless"] for a generic part. Empty when only `years` dates it. */
  eras: string[];
  /** the years it existed in (to: null = still around) */
  years?: { from?: number; to?: number | null };
  culture: { regions: string[]; pack?: string; status: CultureStatus };
  size?: { m?: [number, number, number]; px?: { w: number; h?: number } };
  footprint?: Footprint;
  /** named places a person uses on it */
  spots: Record<string, KitSpot>;
  /** attachment points other things plug into (grip, seat_driver, screen, perch, surface, carry) */
  sockets: string[];
  /** states it can be shown in */
  states: string[];
  /** keyable parameters (a door's `open`, a clock's `value`) */
  params: string[];
  /** art styles that can draw it */
  styles: StyleId[];
  licence: KitLicence;
  strokes?: KitStrokes;
  /** a soft object's step set (A19): the states its hands move it through */
  steps?: string[];
  /** a sound's tier and mic */
  sound?: { tier: SoundTierK; mic?: Mic };
  priority: Priority;
  /** one line for the director */
  says: string;
  /** what to use when it is missing or ruled out */
  substitutes?: string[];
};

// ───────────── lenient readers ─────────────
const ID = /^[a-z0-9][a-z0-9_.\-]{0,79}$/;
const KEY = /^[a-z0-9][a-z0-9_\-]{0,39}$/;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max = 200): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined);
/** a tag or key as the catalogue writes it: lower case, spaces and dashes become underscores */
export const keyOf = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.trim().toLowerCase().replace(/\s+/g, "_");
  return KEY.test(s) ? s : undefined;
};
const keys = (v: unknown, max = 40): string[] => {
  const raw = typeof v === "string" ? v.split(",") : Array.isArray(v) ? v : [];
  return [...new Set(raw.map(keyOf).filter((x): x is string => !!x))].slice(0, max);
};
const texts = (v: unknown, max = 20): string[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).map((x) => str(x, 60)).filter((x): x is string => !!x).slice(0, max);
const year = (v: unknown): number | undefined => { const n = num(v); return n !== undefined && n >= -100000 && n <= 99999 ? Math.round(n) : undefined; };

/** The licence an engine-drawn part carries: we drew it in code, so it is ours to use anywhere. */
export const ENGINE_LICENCE = (file: string): KitLicence => ({ source: `engine:${file}`, licence: "own", commercial: true, browser_ok: true });

/**
 * Reads one record the way a `meta.json` or the engine may write it. Unknown fields are ignored; a bad value falls
 * back to a safe default with a note. Returns undefined (with a note) only when there is no usable id or kind.
 * Safe defaults lean towards caution: an unknown licence is not commercial and stays on the server.
 */
export function readRecord(raw: unknown, notes: string[] = []): KitRecord | undefined {
  if (!isObj(raw)) { notes.push("kit: a record that is not an object was left out"); return undefined; }
  const id = typeof raw.id === "string" ? raw.id.trim().toLowerCase() : "";
  if (!ID.test(id)) { notes.push(`kit: a record with no usable id "${String(raw.id)}" was left out`); return undefined; }
  const kind = oneOf(KIT_KINDS, raw.kind);
  if (!kind) { notes.push(`kit: ${id} has an unknown kind "${String(raw.kind)}" and was left out`); return undefined; }
  // the engine key: given, else the id without its kind prefix ("piece.door" → "door")
  const ref = str(raw.ref, 60) ?? (id.split(".").slice(1).join(".") || id);

  // name: a string, or {en, bn}
  const nm = isObj(raw.name) ? raw.name : { en: raw.name };
  const name = { en: str(nm.en, 80) ?? ref, ...(str(nm.bn, 80) ? { bn: str(nm.bn, 80) } : {}) };

  // years: {from, to} or [from, to]; to: null means still around
  let years: KitRecord["years"];
  const y = Array.isArray(raw.years) ? { from: raw.years[0], to: raw.years[1] } : isObj(raw.years) ? raw.years : isObj(raw.era) && !Array.isArray(raw.era) ? raw.era : undefined;
  if (y) {
    const from = year(y.from), to = y.to === null ? null : year(y.to);
    if (from !== undefined && typeof to === "number" && to < from) notes.push(`kit: ${id} ends (${to}) before it starts (${from}); its end was dropped`);
    const end = from !== undefined && typeof to === "number" && to < from ? undefined : to;
    if (from !== undefined || end !== undefined) years = { ...(from !== undefined ? { from } : {}), ...(end !== undefined ? { to: end } : {}) };
  }
  // eras: a list of keys. With no eras and no years the part is generic: timeless (MASTER §3.1).
  const eraRaw = raw.eras ?? (typeof raw.era === "string" || Array.isArray(raw.era) ? raw.era : undefined);
  let eras = keys(eraRaw, 12);
  if (!eras.length && !years) eras = [TIMELESS];

  const cu = isObj(raw.culture) ? raw.culture : { regions: raw.culture };
  const regions = keys(cu.regions, 12);
  const status = oneOf(CULTURE_STATUS, cu.status) ?? "none";
  const culture = { regions: regions.length ? regions : ["global"], ...(keyOf(cu.pack) ? { pack: keyOf(cu.pack) } : {}), status };

  let size: KitRecord["size"];
  if (isObj(raw.size)) {
    const m = Array.isArray(raw.size.m) && raw.size.m.length === 3 && raw.size.m.every((v) => (num(v) ?? -1) > 0) ? (raw.size.m.map((v) => num(v)!) as [number, number, number]) : undefined;
    const px = isObj(raw.size.px) && (num(raw.size.px.w) ?? 0) > 0 ? { w: num(raw.size.px.w)!, ...((num(raw.size.px.h) ?? 0) > 0 ? { h: num(raw.size.px.h)! } : {}) } : undefined;
    if (m || px) size = { ...(m ? { m } : {}), ...(px ? { px } : {}) };
  }

  const spots: Record<string, KitSpot> = {};
  if (isObj(raw.spots)) for (const [k, v] of Object.entries(raw.spots).slice(0, 16)) {
    const sk = keyOf(k);
    const kindS = oneOf(SPOT_KINDS, isObj(v) ? v.kind : v);
    if (!sk || !kindS) { notes.push(`kit: ${id} spot "${k}" was left out`); continue; }
    spots[sk] = { kind: kindS, ...(isObj(v) && str(v.pose, 40) ? { pose: str(v.pose, 40) } : {}) };
  }

  const styles = [...new Set((Array.isArray(raw.styles) ? raw.styles : isObj(raw.styles) ? Object.keys(raw.styles) : []).map((s) => oneOf(STYLE_IDS, s)).filter((s): s is StyleId => !!s))];

  // licence: unknown and not shown in the browser until somebody checks it
  const li = isObj(raw.licence) ? raw.licence : isObj(raw.source) ? raw.source : {};
  const licenceK = oneOf(LICENCES, typeof li.licence === "string" ? li.licence.toLowerCase().replace(/[\s-]+/g, "_") : undefined) ?? "unknown";
  if (licenceK === "unknown") notes.push(`kit: ${id} has no known licence; it is kept off paid reels and off the browser`);
  const known = licenceK !== "unknown";
  const licence: KitLicence = {
    source: str(li.source ?? li.origin, 120) ?? "unknown",
    ...(str(li.url, 300) ? { url: str(li.url, 300) } : {}),
    licence: licenceK,
    ...(str(li.attribution ?? li.credit, 200) ? { attribution: str(li.attribution ?? li.credit, 200) } : {}),
    commercial: known && li.commercial !== false,
    browser_ok: known && li.browser_ok !== false,
  };

  let strokes: KitStrokes | undefined;
  if (isObj(raw.strokes) && (num(raw.strokes.count) ?? 0) >= 1) {
    const order = oneOf(["strokes", "radial", "scan", "fill_regions", "dots"] as const, raw.strokes.order);
    strokes = { count: Math.min(500, Math.round(num(raw.strokes.count)!)), ...(order ? { order } : {}) };
  }
  let sound: KitRecord["sound"];
  if (isObj(raw.sound)) {
    const tier = oneOf(SOUND_TIERS, raw.sound.tier);
    const mic = oneOf(MICS, raw.sound.mic);
    if (tier) sound = { tier, ...(mic ? { mic } : {}) };
    else notes.push(`kit: ${id} sound tier "${String(raw.sound.tier)}" is unknown and was dropped`);
  }
  const steps = keys(raw.steps, 12);
  const subs = (Array.isArray(raw.substitutes) ? raw.substitutes : []).map((s) => (typeof s === "string" ? s.trim().toLowerCase() : "")).filter((s) => ID.test(s)).slice(0, 8);
  const footprint = oneOf(FOOTPRINTS, raw.footprint);
  const family = keyOf(raw.family);

  return {
    id, kind, ref, name,
    aliases: texts(raw.aliases),
    ...(family ? { family } : {}),
    tags: keys(raw.tags),
    eras,
    ...(years ? { years } : {}),
    culture,
    ...(size ? { size } : {}),
    ...(footprint ? { footprint } : {}),
    spots,
    sockets: keys(raw.sockets, 24),
    states: keys(raw.states, 24),
    params: keys(raw.params, 16),
    styles,
    licence,
    ...(strokes ? { strokes } : {}),
    ...(steps.length ? { steps } : {}),
    ...(sound ? { sound } : {}),
    priority: oneOf(PRIORITIES, raw.priority) ?? "P1",
    says: str(raw.says ?? raw.description, 240) ?? name.en,
    ...(subs.length ? { substitutes: subs } : {}),
  };
}

/**
 * The catalogue's CI rules for one record (08 §5.4, MASTER §3.4 rule 1): problems a build must fix, as plain lines.
 * Empty when the record is fine.
 */
export function recordProblems(r: KitRecord): string[] {
  const out: string[] = [];
  if (NEEDS_CREDIT.has(r.licence.licence) && !r.licence.attribution) out.push(`${r.id}: CC BY without a credit string`);
  if (r.licence.licence === "unknown") out.push(`${r.id}: licence not filled in`);
  if (r.priority === "P0" && STYLE_IDS.some((s) => !r.styles.includes(s))) out.push(`${r.id}: a P0 part missing styles ${STYLE_IDS.filter((s) => !r.styles.includes(s)).join(", ")}`);
  if (!r.eras.length && !r.years) out.push(`${r.id}: no era and no years`);
  if (r.kind === "sfx" && !r.sound) out.push(`${r.id}: a sound with no tier`);
  if (r.sound?.tier === "recorded" && !r.sound.mic) out.push(`${r.id}: a recorded sound with no mic`);
  if (r.culture.pack && r.culture.status === "none") out.push(`${r.id}: in culture pack ${r.culture.pack} with no review status`);
  return out;
}
