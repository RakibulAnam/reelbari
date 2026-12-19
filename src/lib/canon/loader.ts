import type { Look } from "../../remotion/stage/design";
import { cleanLook } from "../../remotion/stage/lookclean";
import { hash32 } from "../../remotion/stage/seed";
import { PRESETS } from "../../remotion/stage/tone";
import { TONE_PRESETS, type CastRecord, type Staging, type TonePreset } from "../../remotion/stage/types";
import { FOUNDING_FIGURES, HISTORICAL_PEOPLE, LIVING_PEOPLE } from "../safety/lists";
import { has, matcher } from "../safety/match";
import { composeLook, everydayBounds, lookDistance } from "./compose";
import { FOLK_TYPES, FRESHNESS_EXEMPT, MODERN_TECH, blockedCharacter, findFolkType, type FolkType } from "./folk";
import { CANON_KINDS, CANON_TIERS, JOKE_KINDS, LOCK_FIELDS, type CanonCharacter, type CanonKind, type CanonPlace, type CanonTier, type Episode, type LockField, type RunningJoke, type SeriesDoc, type Text2 } from "./types";

/**
 * The canon loader (A15, MASTER §6 item 26). It reads a series document the way a person or an AI may have written
 * it (lenient: wrong types, missing fields, unknown words are dropped with a note, never thrown), composes any
 * folk-type member that has no look yet (with a stored seed, so it stays itself), refuses protected characters and
 * real people, and applies the canon to a reel: locked looks and voices onto the cast, freshness exemptions, and
 * the canon rules (one catchphrase per reel, no modern technology in folk scenes, tone limits).
 */

const REAL_PEOPLE = matcher([...LIVING_PEOPLE, ...HISTORICAL_PEOPLE, ...FOUNDING_FIGURES]);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown, max: number): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const ident = (v: unknown, max = 32): string | undefined => { const s = str(v, 64)?.toLowerCase().replace(/[^a-z0-9_.-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, max); return s || undefined; };
const num = (v: unknown, lo: number, hi: number): number | undefined => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : undefined);
const list = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const oneOf = <T extends string>(xs: readonly T[], v: unknown): T | undefined => (typeof v === "string" && (xs as readonly string[]).includes(v) ? (v as T) : undefined);
function text2(v: unknown, max = 60): Text2 | undefined {
  if (typeof v === "string") { const s = str(v, max); return s ? (/[ঀ-৿]/.test(s) ? { bn: s } : { en: s }) : undefined; }
  const o = obj(v);
  if (!o) return undefined;
  const bn = str(o.bn, max), en = str(o.en, max);
  return bn || en ? { ...(bn ? { bn } : {}), ...(en ? { en } : {}) } : undefined;
}
const textsOf = (t?: Text2) => [t?.bn, t?.en].filter((x): x is string => !!x);
const locks = (v: unknown): LockField[] => [...new Set(list(v, 12).map((x) => oneOf(LOCK_FIELDS, x)).filter((x): x is LockField => !!x))];

/** why a character may not be canon (a protected character or a real person), or null */
export function refusalOf(texts: string[]): string | null {
  for (const t of texts) {
    const owner = blockedCharacter(t);
    if (owner) return `"${t}" is ${owner}; canon designs are our own (rule 36)`;
    if (has(REAL_PEOPLE, t)) return `"${t}" is a real person; canon never draws real people (rules 26–27)`;
  }
  return null;
}

/**
 * A member of a folk type, composed with a seed: the same type and seed always give the same character. `seed`
 * defaults to the type's own id, so "folk.court_wit" without a series is the same everywhere.
 */
export function folkMember(type: FolkType, id: string, seed?: number, tier: CanonTier = "folk"): CanonCharacter {
  const s = typeof seed === "number" && Number.isFinite(seed) ? seed >>> 0 : hash32(`folk.${type.id}`);
  const years = Math.round(type.years[0] + ((s % 1000) / 1000) * (type.years[1] - type.years[0]));
  const phrase = type.catchphrases?.length ? type.catchphrases[s % type.catchphrases.length] : undefined;
  return {
    id, name: type.names, tier, kind: type.kind, type: type.id, seed: s, years,
    ...(type.bounds ? { look: composeLook(type.bounds, s) } : {}),
    ...(type.creature ? { creature: type.creature } : {}),
    voice: { preset: type.voice.preset, ...(type.voice.effects ? { effects: [...type.voice.effects] } : {}) },
    ...(phrase ? { catchphrase: phrase } : {}),
    ...(type.signature ? { signature: type.signature } : {}),
    locked: [...type.locked],
    rules: { exemptFreshness: [...FRESHNESS_EXEMPT[tier]], ...(type.rules.noModernTech ? { noModernTech: true } : {}), ...(type.rules.toneMax ? { toneMax: type.rules.toneMax } : {}), ...(type.rules.gentle ? { gentle: true } : {}) },
  };
}

/** Reads one canon character; null (with a note) when it cannot be canon. */
export function readCanonCharacter(raw: unknown, seriesId: string, notes: string[] = []): CanonCharacter | null {
  const o = obj(raw);
  if (!o) return null;
  const id = ident(o.id, 24);
  if (!id) { notes.push("canon: a character with no id was left out"); return null; }
  const name = text2(o.name) ?? { en: id };
  const type = findFolkType(o.type ?? o.folk);
  const refused = refusalOf([id, ...textsOf(name), str(o.about, 200) ?? "", str(obj(o.look)?.says, 200) ?? ""].filter(Boolean));
  if (refused) { notes.push(`canon: ${id} left out: ${refused}`); return null; }
  const tier = oneOf(CANON_TIERS, o.tier) ?? (type ? "folk" : "series");
  const seed = num(o.seed, 0, 4294967295) ?? hash32(`${seriesId}.${id}`);
  const base = type ? folkMember(type, id, seed, tier) : null;
  const kind: CanonKind = oneOf(CANON_KINDS, o.kind) ?? base?.kind ?? "person";
  const years = num(o.years ?? o.age, 0, 120) ?? base?.years;
  const young = o.minor === true || (years !== undefined && years < 18);
  const minor = young && kind === "person";
  if (young && kind === "ghost") { notes.push(`canon: ${id} left out: a ghost is never a child (rule 22)`); return null; }
  // a look given is cleaned by the design system's own reader; a bad one falls back to the composed one
  const given = o.look !== undefined ? cleanLook(o.look) : undefined;
  // a person nobody designed is composed from everyday dress with the record's seed: never a default puppet
  const female = o.gender === "female" || (o.gender !== "male" && typeof obj(o.voice)?.preset === "string" && /woman|girl|mother|grandmother/.test(String(obj(o.voice)!.preset)));
  const look: Look | undefined = given ?? base?.look ?? (kind !== "creature" && !base ? composeLook(everydayBounds(female ? "female" : "male", years ?? 30), seed) : undefined);
  if (o.look !== undefined && !given) notes.push(`canon: ${id}'s look could not be read; ${look ? "a composed look was used" : "left without a look"}`);
  const v = obj(o.voice);
  const voice = v ? { preset: ident(v.preset, 24) ?? base?.voice?.preset ?? "adult_man", ...(list(v.effects, 4).filter((e): e is string => typeof e === "string").length ? { effects: list(v.effects, 4).filter((e): e is string => typeof e === "string").map((e) => e.slice(0, 24)) } : {}) } : typeof o.voice === "string" ? { preset: ident(o.voice, 24)! } : base?.voice;
  const outfits = list(o.outfits, 5).map(obj).filter((x): x is Record<string, unknown> => !!x).map((x) => cleanLook({ says: "outfit", skin: "#d9a77e", top: x.top, bottom: x.bottom })).filter((x): x is Look => !!x).map((l) => ({ top: l.top, ...(l.bottom ? { bottom: l.bottom } : {}) }));
  const r = obj(o.rules) ?? {};
  const exempt = locks(r.exemptFreshness);
  const relations = list(o.relations, 6).map(obj).filter((x): x is Record<string, unknown> => !!x).map((x) => ({ id: ident(x.id, 24) ?? "", as: str(x.as, 24) ?? "" })).filter((x) => x.id && x.as);
  const lockedGiven = locks(o.locked);
  const rec: CanonCharacter = {
    id, name, tier, kind, ...(type ? { type: type.id } : {}), seed, ...(years !== undefined ? { years } : {}), ...(minor ? { minor: true } : {}),
    ...(look ? { look } : {}), ...(base?.creature ? { creature: base.creature } : {}), ...(voice?.preset ? { voice } : {}),
    ...((text2(o.catchphrase, 80) ?? base?.catchphrase) ? { catchphrase: text2(o.catchphrase, 80) ?? base!.catchphrase! } : {}),
    ...(ident(o.dialect) ? { dialect: ident(o.dialect)! } : {}), ...(ident(o.walk) ? { walk: ident(o.walk)! } : {}),
    ...((str(o.signature, 80) ?? base?.signature) ? { signature: str(o.signature, 80) ?? base!.signature! } : {}),
    ...(outfits.length ? { outfits } : {}),
    ...(list(o.moods, 8).length ? { moods: list(o.moods, 8).map((x) => ident(x, 16)).filter((x): x is string => !!x) } : {}),
    ...(list(o.places, 8).length ? { places: list(o.places, 8).map((x) => ident(x, 24)).filter((x): x is string => !!x) } : {}),
    locked: lockedGiven.length ? lockedGiven : base?.locked ?? ["face", "costume", "voice", "build"],
    rules: {
      exemptFreshness: exempt.length ? exempt : base?.rules.exemptFreshness ?? [...FRESHNESS_EXEMPT[tier]],
      ...((r.noModernTech === true || (r.noModernTech !== false && base?.rules.noModernTech)) ? { noModernTech: true } : {}),
      ...((oneOf(TONE_PRESETS, r.toneMax) ?? base?.rules.toneMax) ? { toneMax: oneOf(TONE_PRESETS, r.toneMax) ?? base!.rules.toneMax! } : {}),
      ...(r.gentle === true || base?.rules.gentle ? { gentle: true } : {}),
    },
    ...(relations.length ? { relations } : {}),
  };
  return rec;
}

/**
 * Reads a series document. Never throws: anything unreadable is dropped with a note; null only when nothing at all
 * is usable. Characters (≤ 12), places (≤ 12), jokes (≤ 12) and episodes (≤ 200) keep unique ids; two characters
 * that came out looking almost the same get a note (casting should push them apart, 03 §7.3).
 */
export function readSeries(raw: unknown, notes: string[] = []): SeriesDoc | null {
  const o = obj(typeof raw === "string" ? (() => { try { return JSON.parse(raw); } catch { return null; } })() : raw);
  if (!o) return null;
  const id = ident(o.id, 40) ?? `s${hash32(JSON.stringify(o.title ?? "") + JSON.stringify(o.characters ?? "")).toString(36)}`;
  const title = text2(o.title, 80) ?? { en: id };
  const seen = new Set<string>();
  const characters: CanonCharacter[] = [];
  for (const c of list(o.characters, 12)) {
    const rec = readCanonCharacter(c, id, notes);
    if (rec && !seen.has(rec.id)) { seen.add(rec.id); characters.push(rec); }
  }
  for (let i = 0; i < characters.length; i++) for (let j = i + 1; j < characters.length; j++) {
    const a = characters[i].look, b = characters[j].look;
    if (a && b && lookDistance(a, b) < 0.12) notes.push(`canon: ${characters[i].id} and ${characters[j].id} look almost the same; give one another outfit or seed`);
  }
  const ids = new Set<string>();
  const places: CanonPlace[] = list(o.places, 12).map(obj).filter((p): p is Record<string, unknown> => !!p).map((p): CanonPlace | null => {
    const pid = ident(p.id, 24);
    if (!pid || ids.has(pid)) return null;
    ids.add(pid);
    return { id: pid, name: text2(p.name) ?? { en: pid }, ...(ident(p.recipe, 32) ? { recipe: ident(p.recipe, 32)! } : {}), ...(ident(p.era, 24) ? { era: ident(p.era, 24)! } : {}), ...(str(p.notes, 200) ? { notes: str(p.notes, 200)! } : {}) };
  }).filter((p): p is CanonPlace => !!p);
  const jokes: RunningJoke[] = list(o.jokes, 12).map(obj).filter((j): j is Record<string, unknown> => !!j).map((j, i): RunningJoke | null => {
    const text = text2(j.text, 120);
    if (!text) return null;
    const who = ident(j.who, 24);
    return { id: ident(j.id, 24) ?? `joke${i + 1}`, kind: oneOf(JOKE_KINDS, j.kind) ?? "gag", text, ...(who && seen.has(who) ? { who } : {}) };
  }).filter((j): j is RunningJoke => !!j);
  const episodes: Episode[] = list(o.episodes, 200).map(obj).filter((e): e is Record<string, unknown> => !!e).map((e, i) => ({ n: Math.round(num(e.n, 1, 9999) ?? i + 1), ...(str(e.title, 80) ? { title: str(e.title, 80)! } : {}), ...(ident(e.reel, 40) ? { reel: ident(e.reel, 40)! } : {}), ...(str(e.summary, 400) ? { summary: str(e.summary, 400)! } : {}) }));
  const now = new Date().toISOString();
  return {
    v: 1, id, title, lang: o.lang === "en" ? "en" : "bn",
    ...(str(o.style, 24) ? { style: str(o.style, 24)! } : {}), ...(oneOf(TONE_PRESETS, o.tone) ? { tone: oneOf(TONE_PRESETS, o.tone)! } : {}),
    characters, places, jokes, episodes,
    createdAt: str(o.createdAt, 40) ?? now, updatedAt: str(o.updatedAt, 40) ?? now,
  };
}

/**
 * The canon record a cast entry names: "folk.<type>" or a folk alias ("gopal", "টুনটুনি"), "series.<sid>.<cid>",
 * or a plain character id of the given series. A folk type the series already has a member of resolves to that
 * member; otherwise to the type's standard member.
 */
export function resolveCanon(ref: unknown, series?: SeriesDoc | null): CanonCharacter | null {
  if (typeof ref !== "string" || !ref.trim()) return null;
  const r = ref.trim().toLowerCase();
  const chars = series?.characters ?? [];
  const m = /^series\.([a-z0-9_.-]+?)\.([a-z0-9_-]+)$/.exec(r);
  if (m) return series && series.id === m[1] ? chars.find((c) => c.id === m[2]) ?? null : null;
  const own = chars.find((c) => c.id === r);
  if (own) return own;
  const type = findFolkType(r);
  if (!type) return null;
  return chars.find((c) => c.type === type.id) ?? folkMember(type, type.id);
}

/** a canon record as the timeline's character (schema CharacterSchema fields) */
export function characterOf(rec: CanonCharacter, id = rec.id, lang: "bn" | "en" = "bn"): Record<string, unknown> {
  const y = rec.years ?? 30;
  const female = rec.voice ? /woman|girl|mother|grandmother|_f$/.test(rec.voice.preset) : false;
  return {
    id, name: (lang === "bn" ? rec.name.bn ?? rec.name.en : rec.name.en ?? rec.name.bn) ?? id,
    gender: female ? "female" : "male", age: y < 13 ? "child" : y < 30 ? "young" : y < 55 ? "adult" : "old",
    ...(rec.look ? { look2: rec.look, look: rec.look.says } : rec.creature ? { look: rec.creature.says } : {}),
    voice: rec.look?.says ?? rec.creature?.says ?? "",
  };
}

export type ApplyResult = {
  characters: Record<string, unknown>[];
  cast: CastRecord[];
  /** freshness exemptions: id → fields the freshness engine must not count as repeats */
  exempt: Record<string, LockField[]>;
  notes: string[];
};

/**
 * Applies canon to a reel's characters and cast. A character whose cast record names a canon (`canon`), or whose
 * id is a series character, takes the locked look and voice; a variable outfit is chosen by `episodeSeed` when the
 * costume is not locked. Characters with no canon pass through unchanged (the same objects).
 */
export function applyCanon(characters: readonly Record<string, unknown>[], cast: readonly CastRecord[] | undefined, series: SeriesDoc | null | undefined, episodeSeed = 0): ApplyResult {
  const notes: string[] = [];
  const exempt: Record<string, LockField[]> = {};
  const castOut: CastRecord[] = (Array.isArray(cast) ? cast : []).map((c) => ({ ...c }));
  const out = (Array.isArray(characters) ? characters : []).map((ch) => {
    const id = typeof ch?.id === "string" ? ch.id.toLowerCase() : "";
    if (!id) return ch;
    const rec = castOut.find((c) => c.id === id);
    const canon = resolveCanon(rec?.canon ?? (series?.characters.some((c) => c.id === id) ? id : undefined), series);
    if (!canon) return ch;
    exempt[id] = [...canon.rules.exemptFreshness];
    let look = canon.look;
    if (look && canon.outfits?.length && !canon.locked.includes("costume")) {
      const o = canon.outfits[hash32(`${episodeSeed}|${id}`) % canon.outfits.length];
      look = { ...look, top: o.top, ...(o.bottom ? { bottom: o.bottom } : {}) };
    }
    const ref = canon.tier === "folk" && canon.type && !series?.characters.some((c) => c.id === canon.id) ? `folk.${canon.type}` : series ? `series.${series.id}.${canon.id}` : canon.id;
    const cr = rec ?? (castOut[castOut.push({ id }) - 1]);
    cr.canon = ref;
    if (canon.voice?.preset && (!cr.voice || canon.locked.includes("voice"))) cr.voice = canon.voice.preset;
    if (canon.dialect) cr.dialect = canon.dialect;
    if (canon.minor) cr.minor = true;
    const base = characterOf({ ...canon, ...(look ? { look } : {}) }, id, series?.lang ?? "bn");
    // the reel may rename a canon character's display name only when the name is not part of its identity
    return { ...ch, ...base, ...(typeof ch.name === "string" && ch.name && !canon.locked.includes("face") ? { name: ch.name } : {}) };
  });
  return { characters: out, cast: castOut, exempt, notes };
}

const TONE_N = (p: TonePreset) => PRESETS[p]?.intensity ?? 1;
/**
 * The canon rules on a staged reel, as notes for the director's repair step: at most one canon catchphrase per
 * reel (A15); a folk figure with `noModernTech` holds no phone, laptop or the like; the reel's tone stays within a
 * record's `toneMax`; a ghost type below spooky comedy is flagged (it would read as only scary or as nothing).
 */
export function checkCanonUse(staging: Pick<Staging, "shots" | "tone" | "cast"> | null | undefined, series: SeriesDoc | null | undefined, lines: readonly string[] = []): string[] {
  const notes: string[] = [];
  if (!staging) return notes;
  const used = new Map<string, CanonCharacter>();
  for (const c of staging.cast ?? []) { const r = c?.canon ? resolveCanon(c.canon, series) : null; if (r) used.set(c.id, r); }
  if (!used.size) return notes;
  const phrases = [...used.values()].flatMap((r) => textsOf(r.catchphrase));
  const hits = phrases.reduce((n, p) => n + lines.filter((l) => typeof l === "string" && l.includes(p)).length, 0);
  if (hits > 1) notes.push(`canon: ${hits} catchphrases in one reel; keep one (A15)`);
  const preset = staging.tone?.preset;
  for (const [who, r] of used) {
    if (r.rules.noModernTech) for (const [i, sh] of (staging.shots ?? []).entries()) for (const k of sh?.actors?.[who] ?? []) {
      const held = typeof k?.hold === "string" ? k.hold.toLowerCase() : "";
      if (held && MODERN_TECH.some((m) => held.includes(m))) notes.push(`canon: scene ${i + 1}: ${who} is a folk figure and holds no "${held}" (no modern technology)`);
    }
    if (preset && r.rules.toneMax && TONE_N(preset) > TONE_N(r.rules.toneMax)) notes.push(`canon: ${who} stays at ${r.rules.toneMax} or gentler; the reel is ${preset}`);
    const t = r.type ? FOLK_TYPES[r.type] : undefined;
    if (t?.rules.toneMin && (!preset || TONE_N(preset) < TONE_N(t.rules.toneMin))) notes.push(`canon: ${who} is a ghost type; it needs spooky comedy or more (the reel is ${preset ?? "comic"})`);
  }
  return notes;
}

/** A fresh, empty series document. */
export function newSeries(title: Text2 | string, lang: "bn" | "en" = "bn", id?: string): SeriesDoc {
  return readSeries({ id, title, lang, characters: [], places: [], jokes: [], episodes: [] })!;
}
