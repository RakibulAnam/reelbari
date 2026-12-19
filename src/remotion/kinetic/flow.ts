/**
 * Beat-locked speech, `line.flow` (MASTER §1.9.7, A-7): a chant or a rap line whose syllables land on the song's beat
 * grid. D1's default for songs we cannot sing is "chant on a beat grid"; K01's rap battle needs the same mechanism.
 *
 * What this file does: counts a line's syllables (Bangla and English), lays them on the song form's grid
 * (`syllablesPerBeat` slots per beat, from bar `bars[0]`, with swing on the off-slots and a downbeat or upbeat
 * anchor), and says for every word when it must start and end and how much the voice must be stretched to fit. The
 * voice itself is stretched server-side (Rubber Band, §2.8 chain limits); that step and the beat ducking are for the
 * mixer and are not done here.
 *
 * GATE: FLOW_ENABLED is false until the chant and rap stimuli pass the native-listener test (V13). With the gate shut
 * `flowFor` returns `{ ok: false, enabled: false }` and every caller keeps ordinary speech timing. `flowPlan` (the
 * maths) stays callable for previews, the check script and the contact sheet.
 *
 * Pure and lenient: nothing throws.
 */
import type { SongForm } from "../../lib/sound/music";
import type { LineFlow } from "../stage/types";
import { graphemes } from "../text/graphemes";
import type { WordTime } from "./timing";

/** The gate. Turn on only after the listener test passes (MASTER §1.9.7, V13). */
export const FLOW_ENABLED = false;

/** a natural speaking rate: about five syllables a second in Bangla conversation */
export const NATURAL_SYL_SEC = 0.19;
/** how far the voice may be squeezed or stretched before it smears (Rubber Band with formants kept: keep it mild) */
export const STRETCH_LIMITS = [0.7, 1.4] as const;

// ───────────── syllables ─────────────

const cp = (s: string) => s.codePointAt(0) ?? 0;
const isBnIndependentVowel = (c: number) => c >= 0x0985 && c <= 0x0994;
const isBnConsonant = (c: number) => (c >= 0x0995 && c <= 0x09b9) || c === 0x09ce || c === 0x09dc || c === 0x09dd || c === 0x09df;
const hasBnVowelSign = (g: string) => Array.from(g).some((ch) => { const c = cp(ch); return (c >= 0x09be && c <= 0x09cc) || c === 0x09d7; });
const endsWithHasanta = (g: string) => g.endsWith("্");
const isConjunct = (g: string) => g.includes("্") && !endsWithHasanta(g);

/**
 * Bangla syllables of one word, as grapheme-cluster groups (so a syllable is never half a conjunct). An approximate,
 * rule-based count, good enough to lay a chant on a grid:
 *  - an independent vowel, or a consonant cluster carrying a vowel sign, is a syllable nucleus;
 *  - a bare consonant (inherent vowel) inside the word is a nucleus;
 *  - a bare consonant at the end of a word usually loses its inherent vowel (কলম = ko-lom), so it closes the
 *    syllable before it; a final conjunct keeps it (স্বপ্ন = shop-no, রাষ্ট্র = rash-tro);
 *  - a bare consonant after a written vowel and before a consonant with a vowel sign closes the syllable before it
 *    (আম-রা), but keeps its vowel after another bare consonant (ক-লম);
 *  - a consonant with a visible hasanta closes the syllable before it.
 */
export function bnSyllables(word: string): string[] {
  const gs = graphemes(word).filter((g) => /[ঀ-৿]/u.test(g));
  const out: string[] = [];
  gs.forEach((g, k) => {
    const c = cp(g);
    const last = k === gs.length - 1;
    // a bare consonant between a written vowel and a consonant that carries one loses its inherent vowel too
    // (আম-রা, রাজ-ত্বে), while after another bare consonant it keeps it (ক-লম)
    const prevWritten = k > 0 && (isBnIndependentVowel(cp(gs[k - 1])) || hasBnVowelSign(gs[k - 1]));
    const medialCoda = !last && k > 0 && prevWritten && !isConjunct(g) && hasBnVowelSign(gs[k + 1]);
    const nucleus = isBnIndependentVowel(c) || hasBnVowelSign(g) || (isBnConsonant(c) && !endsWithHasanta(g) && !medialCoda && (!last || isConjunct(g) || gs.length === 1));
    if (nucleus || out.length === 0) out.push(g);
    else out[out.length - 1] += g;
  });
  return out;
}

/** English syllables of one word: vowel groups, a silent final e dropped; at least one. */
export function enSyllables(word: string): string[] {
  const w = word.toLowerCase().replace(/[^a-z']/g, "");
  if (!w) return [];
  // split before the last consonant ahead of a vowel: rap-per, ne-ver, e-ve-ryo-ne
  const parts = w.split(/(?<=[aeiouy][^aeiouy]*)(?=[^aeiouy][aeiouy])/).filter(Boolean);
  if (parts.length > 1 && /^[^aeiouy]*e$/.test(parts[parts.length - 1]) && !/le$/.test(w)) {
    const e = parts.pop()!;
    parts[parts.length - 1] += e;
  }
  return parts.length ? parts : [w];
}

/** syllables of a word in either script (digits and signs count as one) */
export function syllablesOf(word: unknown): string[] {
  if (typeof word !== "string" || !word.trim()) return [];
  if (/[ঀ-৿]/u.test(word)) return bnSyllables(word);
  if (/[a-z]/i.test(word)) return enSyllables(word);
  return [word];
}

// ───────────── the grid ─────────────

export type FlowSyllable = {
  text: string;
  word: number;
  /** seconds from the song's start, and how long the syllable has */
  t: number;
  d: number;
  bar: number;
  beat: number;
  /** slot inside the beat (0 is on the beat) */
  slot: number;
  /** a stressed syllable: on a beat, or a word's first (Bangla stresses the first syllable) */
  stress: boolean;
};

export type FlowPlan = {
  /** true when the line fits its bars */
  ok: boolean;
  /** the gate (FLOW_ENABLED, or the caller's override for previews) */
  enabled: boolean;
  reason?: string;
  syllables: FlowSyllable[];
  words: (WordTime & { stretch: number })[];
  /** the bars used [first, last] */
  bars: [number, number];
  beatSec: number;
  slotSec: number;
  /** slots used / slots available in the bars */
  density: number;
  /** where the mixer should duck the beat under the voice */
  duck: { t: number; d: number }[];
};

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/**
 * The flow of a line on a song form (the maths; ignores the gate). `text` is the line; `flow` the contract's
 * LineFlow. With no `bars`, the line starts on the first A section's first bar and takes the bars it needs.
 */
export function flowPlan(text: unknown, flow: Partial<LineFlow> | undefined, form: SongForm | undefined | null): FlowPlan {
  const words = (typeof text === "string" ? text : "").split(/\s+/u).filter(Boolean).slice(0, 64);
  const spb = Math.max(1, Math.min(4, Math.round(fin(flow?.syllablesPerBeat, 2))));
  const swing = Math.max(0, Math.min(0.5, fin(flow?.swing, 0)));
  const empty = (reason: string): FlowPlan => ({ ok: false, enabled: true, reason, syllables: [], words: [], bars: [0, 0], beatSec: 0, slotSec: 0, density: 0, duck: [] });
  if (!form || !Array.isArray(form.markers) || !form.markers.length) return empty("no song form to lock to");
  if (!words.length) return empty("an empty line");
  const bpb = Math.max(1, form.beatsPerBar || 4);
  const beatSec = form.barSec / bpb;
  const slotSec = beatSec / spb;
  const sylls = words.flatMap((w, wi) => syllablesOf(w).map((s, si) => ({ text: s, word: wi, first: si === 0 })));
  const need = sylls.length;
  const firstA = form.sections.find((s) => s.kind === "A")?.startBar ?? 0;
  const b0 = Math.max(0, Math.min(form.bars - 1, Math.round(fin(flow?.bars?.[0], firstA))));
  const wantBars = Math.ceil(need / (spb * bpb));
  const b1 = Math.max(b0, Math.min(form.bars - 1, Math.round(fin(flow?.bars?.[1], b0 + wantBars - 1))));
  const slots = (b1 - b0 + 1) * bpb * spb;
  // upbeat: the line's first syllable is a pickup, one slot before the downbeat
  const pickup = flow?.anchor === "upbeat" ? 1 : 0;
  const barStart = (b: number) => form.markers[b] ?? b * form.barSec;
  const out: FlowSyllable[] = [];
  sylls.forEach((s, k) => {
    const idx = k - pickup;
    const beatIdx = Math.floor(idx / spb);
    const slot = ((idx % spb) + spb) % spb;
    const bar = b0 + Math.floor(beatIdx / bpb);
    const beat = ((beatIdx % bpb) + bpb) % bpb;
    // swing delays the off-slots (the "and"s) by a share of a slot
    const t = Math.max(0, barStart(b0) + idx * slotSec + (slot % 2 === 1 ? swing * slotSec : 0));
    const d = slotSec * (slot % 2 === 1 ? 1 - swing : 1 + (spb > 1 ? swing : 0)) * 0.92;
    out.push({ text: s.text, word: s.word, t, d, bar, beat, slot, stress: slot === 0 || s.first });
  });
  const wordTimesOut = words.map((w, wi) => {
    const ss = out.filter((s) => s.word === wi);
    if (!ss.length) return { text: w, start: 0, end: 0, stretch: 1 };
    const start = ss[0].t, end = ss[ss.length - 1].t + ss[ss.length - 1].d;
    const natural = ss.length * NATURAL_SYL_SEC;
    return { text: w, start, end, stretch: Math.round(((end - start) / natural) * 100) / 100 };
  });
  const density = need / Math.max(1, slots);
  const tooDense = need > slots;
  const badStretch = wordTimesOut.find((w) => w.stretch < STRETCH_LIMITS[0] || w.stretch > STRETCH_LIMITS[1]);
  const reason = tooDense ? `${need} syllables do not fit ${slots} slots in bars ${b0}–${b1}: fewer syllables per beat or more bars` : badStretch ? `"${badStretch.text}" would be stretched ×${badStretch.stretch}, outside ${STRETCH_LIMITS.join("–")}` : undefined;
  return {
    ok: !tooDense && !badStretch,
    enabled: true,
    ...(reason ? { reason } : {}),
    syllables: out,
    words: wordTimesOut,
    bars: [b0, b1],
    beatSec,
    slotSec,
    density: Math.round(density * 100) / 100,
    duck: out.filter((s) => s.stress).map((s) => ({ t: s.t, d: Math.min(s.d, beatSec * 0.5) })),
  };
}

/**
 * The flow of a line, behind the gate. With the gate shut (the default) the answer is "not enabled" and the caller
 * keeps ordinary speech timing; `enabled: true` overrides it for previews and checks only, never for a paid reel.
 */
export function flowFor(text: unknown, flow: Partial<LineFlow> | undefined, form: SongForm | undefined | null, opts: { enabled?: boolean } = {}): FlowPlan {
  const on = opts.enabled ?? FLOW_ENABLED;
  if (!on) return { ok: false, enabled: false, reason: "line.flow is off until the chant and rap stimuli pass the listener test (V13)", syllables: [], words: [], bars: [0, 0], beatSec: 0, slotSec: 0, density: 0, duck: [] };
  return flowPlan(text, flow, form);
}

/** A flow's word times for kinetic type (each word on its syllables); an unusable flow gives none. */
export const flowWordTimes = (plan: FlowPlan): WordTime[] => (plan.enabled && plan.syllables.length ? plan.words.map(({ text, start, end }) => ({ text, start, end })) : []);
