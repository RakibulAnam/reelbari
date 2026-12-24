/**
 * The sound mix as data (MASTER §1.7.10, item 11): what the server planned and rendered (src/lib/sound/plan.ts,
 * bank.ts) and what the SoundLayer plays. Pure, no React, no Node: both sides import it, so a sound's file key is
 * computed the same way where it is rendered and where it is looked up.
 *
 * Levels (07 §6.6, for phone speakers): speech is the reference; music sits about -6 dB under it and ducks a further
 * -12 dB while anyone speaks; beds sit well under (files at -23 LUFS, played at -8 dB) and dip -4 dB under speech;
 * contact effects play at their own strength. `foley_first` (ASMR, cooking) drops the music, lifts the contacts and
 * caps every transient so nothing jumps out (12 §3.4).
 */

export type SfxRef = { kind: "sfx"; id: string; strength?: number; variant?: string; seconds?: number; seed?: number };
export type BedRef = { kind: "bed"; id: string; seconds?: number; seed?: number };
export type MusicRef = { kind: "music"; mood: string; seconds?: number; seed?: number; loop?: boolean; /** beats a minute, when the picture sets them (stage/beatmap.ts) and not the mood */ bpm?: number };
export type SoundRef = SfxRef | BedRef | MusicRef;

/** a span of the reel, in frames: [from, to) */
export type Span = { from: number; to: number };

/** the song form as the layer and the edit need it (src/lib/sound/music.ts SongForm, minus the mood details) */
export type MixForm = { bpm: number; barSec: number; bars: number; sections: { kind: string; startSec: number; endSec: number }[]; markers: number[] };

export type MixBed = Span & { ref: BedRef; key: string; url?: string; gainDb: number };
export type MixMusic = { from: number; ref: MusicRef; key: string; url?: string; gainDb: number; form: MixForm };
export type MixHit = { frame: number; ref: SfxRef; key: string; url?: string; gainDb: number; why?: string };

export type SoundMix = {
  version: 1;
  /** false: the reel asked for no sound layer (an old reel with no `sound` field); the layer renders nothing */
  enabled: boolean;
  mix: "normal" | "foley_first";
  fps: number;
  totalFrames: number;
  beds: MixBed[];
  music?: MixMusic;
  /** planned one-shots that are not contacts (stings, cues) */
  hits: MixHit[];
  /** where someone speaks: music and beds duck under these */
  speech: Span[];
  /** file key → URL for every rendered sound, including the contact palette the layer looks up at render time */
  bank: Record<string, string>;
  /** the floor surface of each shot, for footsteps */
  surfaces: string[];
  /** each shot's register (tone.ts), so a comic hit can be a dhishum and a grave one a dull thud */
  registers: string[];
  /** sounds that fell back from the recorded tier, or were left out (the studio may show them) */
  flags: string[];
};

export const EMPTY_MIX: SoundMix = { version: 1, enabled: false, mix: "normal", fps: 30, totalFrames: 1, beds: [], hits: [], speech: [], bank: {}, surfaces: [], registers: [], flags: [] };

export const LEVELS = {
  bedDb: -8, bedDuckDb: -4, musicDb: -6, musicDuckDb: -12, hitDb: -2,
  /** foley-first: contacts up, beds down a little, no music */
  foleyHitDb: 1, foleyBedDb: -11,
  /** a crossfade between two beds, and the music's fade-in */
  bedFadeSec: 0.6, musicFadeInSec: 0.8,
  /** the duck starts this long before a line (we know the future) and lets go this long after */
  duckLeadSec: 0.12, duckReleaseSec: 0.35,
} as const;

const fin = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, fin(v, a)));
export const dbToGain = (db: number) => Math.pow(10, fin(db) / 20);

/** FNV-1a, base 36 */
function hash(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
/** strength in four steps: enough for the ear, few enough files */
export const quantStrength = (s: unknown) => Math.round(clamp(fin(s, 0.6), 0, 1) * 3) / 3;

/**
 * The file key of a sound: readable, and a hash of exactly the fields that change the samples. The same ref always
 * gives the same key, so a sound is rendered and stored once and found again by the layer.
 */
export function soundKey(ref: SoundRef): string {
  const safe = (s: string) => s.toLowerCase().replace(/[^a-z0-9_]+/g, "_").slice(0, 24) || "x";
  if (ref.kind === "bed") return `bed-${safe(ref.id)}-${hash(JSON.stringify([ref.id, Math.round(fin(ref.seconds, 30)), fin(ref.seed, 1)]))}`;
  if (ref.kind === "music") return `music-${safe(ref.mood)}-${hash(JSON.stringify([ref.mood, Math.round(fin(ref.seconds, 30) * 10) / 10, fin(ref.seed, 1), !!ref.loop, ...(ref.bpm ? [ref.bpm] : [])]))}`;
  return `sfx-${safe(ref.id)}-${hash(JSON.stringify([ref.id, quantStrength(ref.strength), ref.variant ?? "", ref.seconds === undefined ? null : Math.round(fin(ref.seconds) * 10) / 10, fin(ref.seed, 1)]))}`;
}

// ───────────── contacts → sounds ─────────────
/** a contact as the layer needs it (src/remotion/stage/contact.ts `Contact` fits this shape) */
export type SoundContact = { f: number; shot?: number; kind: string; strength: number; text?: string; thing?: string; on?: string; source?: string };

/** a written sound word to the effect it names (Bangla and English onomatopoeia) */
const WORDS: [RegExp, string][] = [
  [/ঠক|টক|knock|tok|thok/i, "door_knock"],
  [/ধপাস|ধপ|thud|dhopash|flop/i, "thud"],
  [/ঢিশুম|ঢিসুম|dhishum|dishum|punch|pow|wham/i, "punch"],
  [/বোয়িং|boing|boink/i, "boing"],
  [/ক্রিং|ট্রিং|kring|tring|ring/i, "bell"],
  [/ঝনঝন|ঝন|crash|smash/i, "glass_break"],
  [/সাঁই|শাঁই|whoosh|swoosh|zoom/i, "whoosh"],
  [/ধুম|দুম|boom|bang|dhum|dum/i, "impact"],
  [/প্যাঁক|honk|pyak/i, "honk"],
  [/চিঁ|squeak/i, "squeak"],
  [/টুং|ding|tung/i, "ding"],
];
const FRAGILE = /glass|cup|plate|bottle|jar|mirror|vase|kap|কাপ|গ্লাস/i;

/**
 * The effect a contact makes. Steps take the shot's floor; a hit in a comic shot is a cartoon dhishum, in a grave
 * one a dull impact; a written word names its own effect. `seed` alternates two takes so repeats do not machine-gun.
 */
export function contactRef(c: SoundContact, surface = "dirt", register = "comic", take = 0): SfxRef {
  const s = quantStrength(c.strength);
  const seed = 1 + (Math.abs(Math.round(fin(take))) % 2);
  if (typeof c.text === "string" && c.text.trim()) {
    const w = WORDS.find(([re]) => re.test(c.text!));
    if (w) return { kind: "sfx", id: w[1], strength: s, seed };
  }
  const fragile = FRAGILE.test(`${c.thing ?? ""} ${c.on ?? ""}`);
  switch (c.kind) {
    case "step": case "stomp": return { kind: "sfx", id: "step", variant: surface, strength: c.kind === "stomp" ? Math.max(s, 2 / 3) : s, seed };
    case "slam": return { kind: "sfx", id: "door_slam", strength: s, seed };
    case "knock": return { kind: "sfx", id: "door_knock", strength: s, seed: 1 };
    case "fall": return { kind: "sfx", id: "thud", strength: s, seed };
    case "drop": return fragile ? { kind: "sfx", id: s >= 2 / 3 ? "glass_break" : "cup_clink", strength: s, seed } : { kind: "sfx", id: "impact", strength: Math.min(s, 2 / 3), seed };
    case "hit": case "strike": return register === "comic" && s >= 1 / 3 ? { kind: "sfx", id: "punch", strength: s, seed } : { kind: "sfx", id: "impact", strength: s, seed };
    case "catch": case "land": return { kind: "sfx", id: "impact", strength: Math.min(s, 1 / 3), seed };
    default: return { kind: "sfx", id: "impact", strength: s, seed };
  }
}

/**
 * Finds a file for a ref in the bank: the exact take, the other take, the same effect at a nearby strength, then
 * a plain impact of that strength. Undefined when the bank has nothing near (the contact is then silent).
 */
export function bankUrl(bank: Record<string, string> | undefined, ref: SfxRef): string | undefined {
  if (!bank) return undefined;
  const tries: SfxRef[] = [ref, { ...ref, seed: ref.seed === 2 ? 1 : 2 }];
  for (const s of [1 / 3, 2 / 3, 1, 0]) tries.push({ ...ref, strength: s, seed: 1 });
  tries.push({ kind: "sfx", id: "impact", strength: quantStrength(ref.strength), seed: 1 }, { kind: "sfx", id: "impact", strength: 2 / 3, seed: 1 });
  for (const t of tries) { const u = bank[soundKey(t)]; if (u) return u; }
  return undefined;
}

// ───────────── ducking ─────────────
/**
 * How far a line is pulling the music down at `frame`: 0 (nobody speaks) to 1 (fully ducked). Ramps in over
 * `lead` frames before a line starts and out over `release` frames after it ends, so the music never pumps.
 */
export function duckAmount(frame: number, speech: readonly Span[] | undefined, lead: number, release: number): number {
  if (!speech?.length) return 0;
  let a = 0;
  for (const s of speech) {
    if (frame >= s.from && frame < s.to) return 1;
    if (frame < s.from && s.from - frame <= lead) a = Math.max(a, 1 - (s.from - frame) / Math.max(1, lead));
    else if (frame >= s.to && frame - s.to < release) a = Math.max(a, 1 - (frame - s.to) / Math.max(1, release));
  }
  return a;
}
/** the gain (linear) of a track ducked by `depthDb` at `frame` */
export const duckGain = (frame: number, speech: readonly Span[] | undefined, depthDb: number, fps = 30) =>
  dbToGain(depthDb * duckAmount(frame, speech, Math.round(LEVELS.duckLeadSec * fps), Math.round(LEVELS.duckReleaseSec * fps)));

/** Merges overlapping or nearly touching spans (gaps under `gap` frames), so short pauses do not unduck. */
export function mergeSpans(spans: readonly Span[], gap = 8): Span[] {
  const s = spans.filter((x) => Number.isFinite(x.from) && Number.isFinite(x.to) && x.to > x.from).map((x) => ({ from: Math.round(x.from), to: Math.round(x.to) })).sort((a, b) => a.from - b.from);
  const out: Span[] = [];
  for (const x of s) {
    const last = out[out.length - 1];
    if (last && x.from - last.to <= gap) last.to = Math.max(last.to, x.to);
    else out.push({ ...x });
  }
  return out;
}

/** Reads a mix from anywhere (stored JSON, props): never throws; a broken one is the empty, disabled mix. */
export function readMix(raw: unknown): SoundMix {
  if (!raw || typeof raw !== "object") return EMPTY_MIX;
  const r = raw as Partial<SoundMix>;
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const fps = clamp(fin(r.fps, 30), 1, 120);
  return {
    version: 1,
    enabled: r.enabled === true,
    mix: r.mix === "foley_first" ? "foley_first" : "normal",
    fps,
    totalFrames: Math.max(1, Math.round(fin(r.totalFrames, 1))),
    beds: arr<MixBed>(r.beds).filter((b) => b && typeof b === "object" && b.ref && Number.isFinite(b.from) && Number.isFinite(b.to) && b.to > b.from),
    ...(r.music && typeof r.music === "object" && r.music.ref ? { music: r.music } : {}),
    hits: arr<MixHit>(r.hits).filter((h) => h && typeof h === "object" && h.ref && Number.isFinite(h.frame)),
    speech: mergeSpans(arr<Span>(r.speech), 0),
    bank: r.bank && typeof r.bank === "object" ? Object.fromEntries(Object.entries(r.bank).filter(([, v]) => typeof v === "string" && v.length > 0)) : {},
    surfaces: arr<string>(r.surfaces).map(String),
    registers: arr<string>(r.registers).map(String),
    flags: arr<string>(r.flags).map(String).slice(0, 50),
  };
}
