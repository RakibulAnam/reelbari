import { ENGINE_LICENCE, MICS, STYLE_IDS, readRecord, type KitRecord, type Mic } from "../../remotion/kit/record";
import type { SoundPlan, SoundTier } from "../../remotion/stage/types";
import { BEDS, BED_IDS } from "./beds";
import { MUSIC_MOODS, MOODS } from "./music";
import { MODERN_MOODS, MOODS2 } from "./moods2";
import { SFX, SFX_IDS, isSfx } from "./sfx";

/**
 * The recorded tier (MASTER §1.7.10, §3.4 rules 3-4, 12 §3): the plumbing for real recordings (curated Freesound
 * CC0 files, Kenney packs, our own kitchen session) to stand in for a procedural sound when the plan asks for it.
 * No file is downloaded here. A manifest lists each recording with its licence RECEIPT (where, which licence,
 * when, which sound id) and its mic; `resolveSound` picks a recording only when its receipt is complete and its
 * licence is green, else falls back to the procedural sound (flagged when the plan says so), or to silence.
 *
 * The manifest file, when there is one, lives at public/sound/recorded/manifest.json (the asset pipeline writes it);
 * `readManifest` takes its parsed JSON and is lenient: a bad entry is dropped with a note, never thrown.
 */

/** Licences a recording may carry in a reel (12 §3.3 green; amber sources need a human check first). */
export const GREEN_LICENCES = ["cc0", "own", "public_domain"] as const;
export const AMBER_SOURCES = ["pixabay", "99sounds", "zapsplat"] as const;
/** Sources never used, whatever a file says about itself (12 §3.3 red). */
export const RED_SOURCES = ["bbc", "youtube", "remarc"] as const;

export type LicenceReceipt = {
  /** the library ("freesound", "kenney", "sonniss", "own-kitchen-2026") */
  source: string;
  /** the page the file was taken from */
  url: string;
  licence: string;
  /** the library's own id for the sound (Freesound's numeric id) */
  soundId?: string;
  author?: string;
  /** when the licence was read and the file fetched (ISO date) */
  date: string;
  attribution?: string;
};

export type RecordedSound = {
  /** our id ("rec.door_creak.01") */
  id: string;
  /** the procedural sound (or bed / mood) it can replace: "door_creak", "bed:rain_tin", "music:sad" */
  replaces: string;
  /** a path under public/ ("sound/recorded/door_creak_01.wav") or an absolute https URL */
  file: string;
  receipt: LicenceReceipt;
  mic: Mic;
  /** measured loudness, so the mixer can match it to the procedural level */
  lufs?: number;
  seconds?: number;
  /** moments in the file things line up with (the door's latch, the drop's landing), seconds */
  sync?: number[];
  tags: string[];
  /** set by `readManifest`: may go in a paid reel */
  ok: boolean;
  /** why not, when not */
  why?: string;
};

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, max = 300) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);
const ID = /^[a-z0-9][a-z0-9_.:\-]{0,79}$/;

/** Is this id something the procedural kit can render? ("door_creak", "bed:rain_tin", "music:sad") */
export function proceduralExists(ref: string): boolean {
  if (ref.startsWith("bed:")) return (BED_IDS as string[]).includes(ref.slice(4));
  if (ref.startsWith("music:")) return (MUSIC_MOODS as readonly string[]).includes(ref.slice(6)) || (MODERN_MOODS as readonly string[]).includes(ref.slice(6));
  return isSfx(ref);
}

/** The licence verdict for one receipt: why it may not be used, or undefined when it may. */
export function receiptProblem(r: Partial<LicenceReceipt> | undefined): string | undefined {
  if (!r) return "no licence receipt";
  const source = (r.source ?? "").toLowerCase();
  if (RED_SOURCES.some((x) => source.includes(x))) return `source ${r.source} is on the red list`;
  const lic = (r.licence ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (!lic) return "no licence";
  if (/nc|non_?commercial/.test(lic)) return `licence ${r.licence} forbids commercial use`;
  if (!(GREEN_LICENCES as readonly string[]).includes(lic === "cc_0" ? "cc0" : lic)) {
    return AMBER_SOURCES.some((x) => source.includes(x)) ? `${r.source} is amber: needs a human check before use` : `licence ${r.licence} is not on the green list`;
  }
  // a CC0 file still needs to say where it came from, and when (the receipt that settles a claim, 12 §3.2)
  if (lic !== "own" && !r.url) return "the receipt has no URL";
  if (!r.date || Number.isNaN(Date.parse(r.date))) return "the receipt has no date";
  return undefined;
}

/** Reads one manifest entry. Undefined (with a note) when it has no id, no file or replaces nothing we know. */
export function readRecorded(raw: unknown, notes: string[] = []): RecordedSound | undefined {
  if (!isObj(raw)) { notes.push("sound: a manifest entry that is not an object was left out"); return undefined; }
  const id = str(raw.id, 80)?.toLowerCase();
  if (!id || !ID.test(id)) { notes.push(`sound: an entry with no usable id "${String(raw.id)}" was left out`); return undefined; }
  const file = str(raw.file, 400);
  if (!file || (/^[a-z]+:/i.test(file) && !/^https:\/\//i.test(file)) || file.includes("..")) { notes.push(`sound: ${id} has no usable file`); return undefined; }
  const replaces = str(raw.replaces, 60)?.toLowerCase();
  if (!replaces || !proceduralExists(replaces)) { notes.push(`sound: ${id} replaces "${String(raw.replaces)}", which the kit does not have`); return undefined; }
  const rc = isObj(raw.receipt) ? raw.receipt : {};
  const receipt: LicenceReceipt = {
    source: str(rc.source, 80) ?? "unknown", url: str(rc.url, 400) ?? "", licence: str(rc.licence, 40) ?? "",
    date: str(rc.date, 40) ?? "",
    ...(str(rc.soundId ?? rc.sound_id, 40) ? { soundId: str(rc.soundId ?? rc.sound_id, 40) } : {}),
    ...(str(rc.author, 80) ? { author: str(rc.author, 80) } : {}),
    ...(str(rc.attribution, 200) ? { attribution: str(rc.attribution, 200) } : {}),
  };
  const mic: Mic = (MICS as readonly string[]).includes(String(raw.mic)) ? (raw.mic as Mic) : "room";
  if (!(MICS as readonly string[]).includes(String(raw.mic))) notes.push(`sound: ${id} has no mic; "room" assumed`);
  const why = receiptProblem(receipt);
  const lufs = num(raw.lufs), seconds = num(raw.seconds);
  const sync = Array.isArray(raw.sync) ? raw.sync.map(num).filter((x): x is number => x !== undefined && x >= 0).slice(0, 16) : [];
  const tags = Array.isArray(raw.tags) ? raw.tags.map((t) => str(t, 30)?.toLowerCase()).filter((t): t is string => !!t).slice(0, 16) : [];
  if (why) notes.push(`sound: ${id} is kept out of reels: ${why}`);
  return {
    id, replaces, file, receipt, mic,
    ...(lufs !== undefined && lufs < 0 && lufs > -70 ? { lufs } : {}),
    ...(seconds !== undefined && seconds > 0 ? { seconds } : {}),
    ...(sync.length ? { sync } : {}),
    tags, ok: !why, ...(why ? { why } : {}),
  };
}

/** Reads a whole manifest ({sounds: [...]} or a bare list). Duplicate ids keep the first. */
export function readManifest(raw: unknown, notes: string[] = []): RecordedSound[] {
  const list = Array.isArray(raw) ? raw : isObj(raw) && Array.isArray(raw.sounds) ? raw.sounds : [];
  if (!Array.isArray(raw) && !(isObj(raw) && Array.isArray(raw.sounds)) && raw !== undefined) notes.push("sound: the manifest is neither a list nor {sounds: [...]}");
  const out: RecordedSound[] = [];
  for (const e of list.slice(0, 2000)) {
    const r = readRecorded(e, notes);
    if (r && !out.some((x) => x.id === r.id)) out.push(r);
  }
  return out;
}

/** What a sound request resolved to. */
export type Resolved =
  | { tier: "recorded"; ref: string; entry: RecordedSound }
  | { tier: "procedural"; ref: string; flagged: boolean; why?: string }
  | { tier: "silent"; ref: string; why: string };

/**
 * Chooses how one sound is made. `ref` is an SFX id, "bed:<id>" or "music:<mood>". `want` is the tier the plan asks
 * for (the staging's `sound.tier.contact` / `.beds`); procedural is the default and needs nothing. A recorded ask
 * uses the first usable recording (seeded choice among several), else falls back as `fallback` says:
 * "procedural" quietly, "procedural_flagged" with a flag the studio can show, "silent" not at all.
 */
export function resolveSound(ref: string, want: SoundTier | undefined, manifest: readonly RecordedSound[] = [], fallback: NonNullable<NonNullable<SoundPlan["tier"]>["fallback"]> = "procedural_flagged", seed = 0): Resolved {
  if (want !== "recorded") return { tier: "procedural", ref, flagged: false };
  const usable = manifest.filter((m) => m.replaces === ref && m.ok);
  if (usable.length) return { tier: "recorded", ref, entry: usable[Math.abs(Math.round(seed)) % usable.length] };
  const why = manifest.some((m) => m.replaces === ref) ? "its recordings have licence problems" : "no recording in the manifest yet";
  if (fallback === "silent") return { tier: "silent", ref, why };
  if (!proceduralExists(ref)) return { tier: "silent", ref, why: `${why}, and no procedural sound either` };
  return { tier: "procedural", ref, flagged: fallback === "procedural_flagged", why };
}

/**
 * Catalogue records for the whole procedural sound kit (kind sfx and music, tier procedural, our own licence), so
 * the director can ask the kit registry for sounds the way it asks for props. Recorded entries add their own records
 * (kind sfx, tier recorded, with the mic and the receipt's licence).
 */
export function soundRecords(manifest: readonly RecordedSound[] = []): KitRecord[] {
  const notes: string[] = [];
  const raws: unknown[] = [
    ...SFX_IDS.map((id) => { const d = SFX[id]; return { id: `sfx.${id}`, kind: "sfx", ref: id, name: d.name, family: d.family, tags: d.tags, licence: ENGINE_LICENCE("lib/sound/sfx.ts"), sound: { tier: "procedural" }, priority: "P0", says: d.says }; }),
    ...BED_IDS.map((id) => ({ id: `sfx.bed.${id}`, kind: "sfx", ref: `bed:${id}`, name: BEDS[id].name, family: "bed", tags: ["bed", "ambience", "loop"], licence: ENGINE_LICENCE("lib/sound/beds.ts"), sound: { tier: "procedural" }, priority: "P0", says: BEDS[id].says })),
    ...MODERN_MOODS.map((m) => ({ id: `music.${m}`, kind: "music", ref: `music:${m}`, name: { en: `${m.replace("_", " ")} music` }, family: "mood", tags: ["music", "modern", m], licence: ENGINE_LICENCE("lib/sound/moods2.ts"), sound: { tier: "procedural" }, priority: "P0", says: MOODS2[m].says })),
    ...MUSIC_MOODS.map((m) => ({ id: `music.${m}`, kind: "music", ref: `music:${m}`, name: { en: `${m} music` }, family: "mood", tags: ["music", m], licence: ENGINE_LICENCE("lib/sound/music.ts"), sound: { tier: "procedural" }, priority: "P0", says: MOODS[m].says })),
    ...manifest.map((e) => ({ id: e.id, kind: "sfx", ref: e.replaces, name: { en: `${e.replaces} (recorded)` }, family: "recorded", tags: e.tags, licence: { source: e.receipt.source, url: e.receipt.url, licence: e.receipt.licence.toLowerCase() === "cc0" ? "cc0" : e.receipt.licence.toLowerCase() === "own" ? "own" : "per_file", attribution: e.receipt.attribution, commercial: e.ok, browser_ok: e.ok }, sound: { tier: "recorded", mic: e.mic }, priority: "P1", says: `a recording of ${e.replaces}` })),
  ];
  // a sound plays the same in every art style
  return raws.map((r) => readRecord({ ...(r as object), styles: STYLE_IDS }, notes)).filter((r): r is KitRecord => !!r);
}
