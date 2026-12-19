import { Biquad, RATE, bufOf, clamp, fadeEdges, fin, hashStr, highpass, mixInto, reverb, seeded, toLoudness, type Buf } from "./dsp";
import { MUSIC_LUFS, type MusicMood, type Section, type SongForm } from "./music";
import { texture } from "./textures";
import { bell, flute, fm, hat, membrane, noise, pad, pluck, snare, tone, GONG } from "./voices";

/**
 * Modern moods (MASTER §2.7 "Modern moods (v3, P1, procedural)", item 33): six more procedural tracks in the same
 * style as music.ts's six Bangla moods, for the formats short-form viewers know from their feeds: lo-fi (with a rain
 * bed), chill, hype (trap-ish: 808, triplet hats, a bar of silence before the drop), cinematic (ostinato, taiko,
 * brass swells), romantic (piano and flute) and upbeat pop (four on the floor).
 *
 * Every track is original and generated (rule 21): progressions are common-practice, melodies are seeded walks over
 * chord tones, nothing imitates a named song or artist. The song form is richer than music.ts's (intro, verse, pre,
 * chorus, drop, bridge, gap, outro) but each section also carries the old A/B kind, so `snapToMarker`, `sectionAt`
 * and anything else written against `SongForm` reads a modern form unchanged (`asSongForm`).
 *
 * This file is new and self-contained: the wiring agent adds the moods to the planner and the SoundLayer. Pure and
 * deterministic by (mood, seconds, seed); never throws; an unknown mood plays `chill`.
 */

export const MODERN_MOODS = ["lofi", "chill", "hype", "cinematic", "romantic", "upbeat_pop"] as const;
export type ModernMood = (typeof MODERN_MOODS)[number];
export const isModernMood = (v: unknown): v is ModernMood => typeof v === "string" && (MODERN_MOODS as readonly string[]).includes(v);
/** words a director or a script may use for a modern mood */
const ALIAS: Record<string, ModernMood> = {
  lofi: "lofi", "lo-fi": "lofi", lo_fi: "lofi", study: "lofi", rainy: "lofi", chill: "chill", calm: "chill", relaxed: "chill", vlog: "chill",
  hype: "hype", trap: "hype", hiphop: "hype", "hip-hop": "hype", hip_hop: "hype", rap: "hype", edm: "hype", drop: "hype", energetic: "hype",
  cinematic: "cinematic", epic: "cinematic", trailer: "cinematic", dramatic: "cinematic", romantic: "romantic", love: "romantic", romance: "romantic",
  upbeat_pop: "upbeat_pop", upbeat: "upbeat_pop", pop: "upbeat_pop", dance: "upbeat_pop", happy_pop: "upbeat_pop", "dance-pop": "upbeat_pop",
};
/** a modern mood from a loose word ("lo-fi", "trap", "epic"), or undefined */
export function modernMoodOf(v: unknown): ModernMood | undefined {
  if (typeof v !== "string") return undefined;
  const k = v.trim().toLowerCase().replace(/\s+/g, "_");
  return isModernMood(k) ? k : ALIAS[k];
}

export const PARTS = ["intro", "verse", "pre", "gap", "chorus", "drop", "bridge", "outro"] as const;
export type Part = (typeof PARTS)[number];
/** a section of a modern form: the old kind (A, B, intro, outro) plus what part of a song it is */
export type Section2 = Section & { part: Part };
export type SongForm2 = Omit<SongForm, "mood" | "sections"> & {
  mood: ModernMood; sections: Section2[];
  /** the downbeats where a chorus or drop lands (the edit's big cuts) */
  drops: number[];
  /** the start of each bar of silence before a drop */
  gaps: number[];
};

type Voice = "epiano" | "pluck" | "pad" | "brass" | "piano" | "bell" | "flute" | "saw" | "none";
type Def = {
  bpm: number; root: number; scale: readonly number[];
  /** chords as scale degrees, one per bar */
  verse: readonly number[]; chorus: readonly number[];
  /** add the seventh to every chord (lo-fi and chill colour) */
  sevenths: boolean;
  /** one cycle of the body; a "gap" part is the bar of silence before a drop */
  cycle: readonly [Part, number][];
  introBars: number; outroBars: number;
  kick: string; snare: string; hat: string; openHat?: string;
  /** hats roll (32nds and triplets) at the end of every other bar */
  rolls?: boolean;
  bass: "808" | "sub" | "pluck" | "sine";
  bassSteps: string;
  comp: Voice; compSteps: string;
  lead: Voice; leadChorus?: Voice; leadSteps: string;
  /** a low ostinato under everything (cinematic) */
  ostinato?: boolean;
  /** big drum hits on the downbeat of every chorus or drop bar (cinematic) */
  taiko?: boolean;
  swing: number; reverb: number;
  /** master low-pass (lo-fi's dust) */
  tape?: number;
  rain?: boolean;
  clap?: boolean;
  says: string;
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10], HARM = [0, 2, 3, 5, 7, 8, 11];

export const MOODS2: Record<ModernMood, Def> = {
  lofi: {
    bpm: 78, root: 57, scale: DORIAN, verse: [1, 4, 0, 5], chorus: [3, 2, 1, 4], sevenths: true,
    cycle: [["verse", 4], ["chorus", 4]], introBars: 2, outroBars: 2,
    kick: "x......x..x.....", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.",
    bass: "sine", bassSteps: "x......x..x.....", comp: "epiano", compSteps: "x.......x.....x.",
    lead: "none", leadChorus: "bell", leadSteps: "x.....x...x.....", swing: 0.2, reverb: 0.25, tape: 3600, rain: true,
    says: "dusty electric piano sevenths, lazy swung drums, vinyl crackle and soft rain: lo-fi study beat",
  },
  chill: {
    bpm: 96, root: 60, scale: MAJOR, verse: [0, 5, 3, 4], chorus: [3, 4, 2, 5], sevenths: true,
    cycle: [["verse", 4], ["chorus", 4]], introBars: 2, outroBars: 2,
    kick: "x.......x.......", snare: "....x.......x...", hat: "..x...x...x...x.", openHat: "..............x.",
    bass: "pluck", bassSteps: "x.....x.x.......", comp: "pluck", compSteps: "x.x...x.x.x...x.",
    lead: "pluck", leadChorus: "flute", leadSteps: "x...x.x...x.....", swing: 0.1, reverb: 0.3, clap: true,
    says: "warm plucked arpeggios over a soft pad, light claps: an easy vlog groove",
  },
  hype: {
    bpm: 140, root: 53, scale: HARM, verse: [0, 0, 5, 4], chorus: [0, 5, 3, 4], sevenths: false,
    cycle: [["verse", 4], ["pre", 2], ["gap", 1], ["drop", 4]], introBars: 1, outroBars: 1,
    kick: "x.........x.....", snare: "........x.......", hat: "x.x.x.x.x.x.x.x.", rolls: true, clap: true,
    bass: "808", bassSteps: "x.........x..x..", comp: "pad", compSteps: "x...............",
    lead: "bell", leadChorus: "saw", leadSteps: "x..x..x...x.x...", swing: 0, reverb: 0.18,
    says: "half-time trap drums, rolling triplet hats, a gliding 808, a dark bell hook; a bar of silence, then the drop",
  },
  cinematic: {
    bpm: 84, root: 50, scale: MINOR, verse: [0, 5, 2, 6], chorus: [5, 3, 0, 4], sevenths: false,
    cycle: [["verse", 4], ["pre", 4], ["gap", 1], ["chorus", 4]], introBars: 2, outroBars: 2,
    kick: "x.......x.......", snare: "................", hat: "................",
    bass: "sub", bassSteps: "x.......x.......", comp: "brass", compSteps: "x...............",
    lead: "none", leadChorus: "brass", leadSteps: "x.......x...x...", ostinato: true, taiko: true, swing: 0, reverb: 0.4,
    says: "driving low string ostinato, taiko hits, brass swells, a held breath before the climax: a trailer",
  },
  romantic: {
    bpm: 72, root: 62, scale: MAJOR, verse: [0, 4, 5, 3], chorus: [3, 0, 4, 5], sevenths: false,
    cycle: [["verse", 4], ["chorus", 4]], introBars: 2, outroBars: 2,
    kick: "................", snare: "................", hat: "....x.......x...",
    bass: "sine", bassSteps: "x.......x.......", comp: "piano", compSteps: "x.x.x.x.x.x.x.x.",
    lead: "flute", leadSteps: "x.......x...x...", swing: 0, reverb: 0.38,
    says: "rolling piano arpeggios, a tender bashi-like flute, a soft shaker: romance",
  },
  upbeat_pop: {
    bpm: 118, root: 62, scale: MAJOR, verse: [0, 4, 5, 3], chorus: [3, 4, 0, 5], sevenths: false,
    cycle: [["verse", 4], ["pre", 2], ["chorus", 4]], introBars: 1, outroBars: 2,
    kick: "x...x...x...x...", snare: "....x.......x...", hat: "..x...x...x...x.", openHat: "..x...x...x...x.", clap: true,
    bass: "pluck", bassSteps: "x.x...x.x.x...x.", comp: "pluck", compSteps: "..x...x...x...x.",
    lead: "pluck", leadChorus: "bell", leadSteps: "x.x.x...x.x.x...", swing: 0, reverb: 0.2,
    says: "four on the floor, offbeat hats, bright plucked chords and a hook: upbeat dance-pop",
  },
};

/** music.ts moods for code that only knows those (the plan's fallback, the old picker) */
export const NEAREST_OLD: Record<ModernMood, MusicMood> = { lofi: "sad", chill: "warm", hype: "heroic", cinematic: "heroic", romantic: "warm", upbeat_pop: "comic" };

const OLD_KIND: Record<Part, Section["kind"]> = { intro: "intro", verse: "A", pre: "A", gap: "B", chorus: "B", drop: "B", bridge: "A", outro: "outro" };

/**
 * The modern song form for a length: whole bars, the mood's intro and outro, and its body cycle (verse, pre, a bar
 * of silence, chorus or drop) repeated to fit. A short reel still gets a chorus; a gap is never the last part.
 * `loop` drops the intro and outro (and the gap) so the track loops.
 */
export function songForm2(mood: unknown, seconds: unknown, loop = false): SongForm2 {
  const m: ModernMood = modernMoodOf(mood) ?? "chill";
  const d = MOODS2[m];
  const beatsPerBar = 4, barSec = (60 / d.bpm) * beatsPerBar;
  const want = clamp(fin(seconds, 30), 4, 300);
  const parts: [Part, number][] = [];
  if (loop) {
    const pairs = Math.max(1, Math.round(want / (8 * barSec)));
    for (let i = 0; i < pairs; i++) parts.push(["verse", 4], [d.cycle.some(([p]) => p === "drop") ? "drop" : "chorus", 4]);
  } else {
    // a short reel keeps one bar of intro and outro, so the track still ends on the reel's end
    const total = Math.max(4, Math.round(want / barSec));
    const intro = total >= 10 ? d.introBars : 1, outro = total >= 10 ? d.outroBars : 1;
    let body = total - intro - outro;
    parts.push(["intro", intro]);
    const bodyParts: [Part, number][] = [];
    const hook: Part = d.cycle.some(([p]) => p === "drop") ? "drop" : "chorus";
    // a body shorter than one cycle is a verse then the hook, half and half (a 15-second reel still has a shape)
    const cycleBars = d.cycle.reduce((a, [, n]) => a + n, 0);
    if (body < cycleBars && body >= 4) {
      // the moods with a held breath keep it: verse, one bar of silence, the hook
      const gap = d.cycle.some(([p]) => p === "gap") && body >= 6 ? 1 : 0;
      const v = Math.floor((body - gap) / 2);
      bodyParts.push(["verse", v], ...(gap ? [["gap", 1] as [Part, number]] : []), [hook, body - gap - v]);
      body = 0;
    }
    for (let k = 0; body > 0 && k < 200; k++) {
      const [p, n] = d.cycle[k % d.cycle.length];
      if (n <= body) { bodyParts.push([p, n]); body -= n; continue; }
      // what is left joins the last part (or becomes a short one of this kind)
      if (bodyParts.length && bodyParts[bodyParts.length - 1][0] !== "gap") bodyParts[bodyParts.length - 1][1] += body;
      else bodyParts.push([p === "gap" ? "chorus" : p, body]);
      body = 0;
    }
    // a gap is only ever a breath before a drop: never last, never without what follows
    while (bodyParts.length && bodyParts[bodyParts.length - 1][0] === "gap") {
      bodyParts.pop();
      if (bodyParts.length) bodyParts[bodyParts.length - 1][1] += 1; else bodyParts.push(["chorus", 1]);
    }
    // a short reel still lands a chorus (or a drop) before the outro
    if (!bodyParts.some(([p]) => p === "chorus" || p === "drop") && bodyParts.length) bodyParts[bodyParts.length - 1][0] = hook;
    parts.push(...bodyParts, ["outro", outro]);
  }
  const sections: Section2[] = [];
  let bar = 0;
  for (const [part, bars] of parts) {
    sections.push({ kind: OLD_KIND[part], part, startBar: bar, bars, startSec: bar * barSec, endSec: (bar + bars) * barSec });
    bar += bars;
  }
  const r4 = (v: number) => +v.toFixed(4);
  return {
    mood: m, bpm: d.bpm, beatsPerBar, barSec, bars: bar, sections,
    markers: Array.from({ length: bar }, (_, i) => r4(i * barSec)),
    seconds: bar * barSec + (loop ? 0 : 1.5), loop,
    drops: sections.filter((s) => s.part === "chorus" || s.part === "drop").map((s) => r4(s.startSec)),
    gaps: sections.filter((s) => s.part === "gap").map((s) => r4(s.startSec)),
  };
}

/** a modern form as the old SongForm shape (its sections keep their A/B kinds), for snapToMarker and friends */
export function asSongForm(f: SongForm2): SongForm {
  return { ...f, mood: NEAREST_OLD[f.mood], sections: f.sections.map(({ part: _p, ...s }) => s) };
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const hits = (grid: string | undefined) => [...(grid ?? "").padEnd(16, ".").slice(0, 16)].map((c) => (c === "x" ? 1 : c === "o" ? 0.5 : 0));
function chordOf(d: Def, degree: number): number[] {
  const at = (k: number) => { const i = degree + k; return d.root + d.scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7); };
  return d.sevenths ? [at(0), at(2), at(4), at(6)] : [at(0), at(2), at(4)];
}
/** soft saturation, for the 808 and the tape */
function saturate(b: Buf, drive: number): Buf {
  const k = Math.max(0.1, drive), norm = Math.tanh(k);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / norm;
  return b;
}

/** how full the band is in each part: 0 nothing, 1 everything */
const ENERGY: Record<Part, number> = { intro: 0.35, verse: 0.7, pre: 0.8, gap: 0, chorus: 1, drop: 1, bridge: 0.5, outro: 0.4 };

/**
 * Renders a modern mood fitted to `seconds` (whole bars; the form says exactly how long). With `loop`, the track is
 * verse and chorus only and loops seamlessly. Deterministic by (mood, seconds, seed). An unknown mood plays chill.
 * Loudness is the same target as music.ts (MUSIC_LUFS), peak under -1 dBFS.
 */
export function renderMusic2(mood: unknown, opts: { seconds?: number; seed?: number; loop?: boolean; rain?: boolean } = {}): { samples: Buf; rate: number; form: SongForm2 } {
  const form = songForm2(mood, fin(opts.seconds, 30), !!opts.loop);
  const d = MOODS2[form.mood];
  const seed = (fin(opts.seed, 1) >>> 0) || 1;
  const step = form.barSec / 16;
  const tail = opts.loop ? 2 : 1.5;
  const total = form.bars * form.barSec + tail;
  const out = bufOf(total), drums = bufOf(total), low = bufOf(total);
  const r = seeded((seed ^ hashStr(`m2:${form.mood}`)) >>> 0);
  const sw = (i: number) => (i % 2 === 1 ? d.swing * step : 0);
  const K = hits(d.kick), S = hits(d.snare), H = hits(d.hat), OH = hits(d.openHat), BS = hits(d.bassSteps), C = hits(d.compSteps), LS = hits(d.leadSteps);

  for (const sec of form.sections) {
    const e = ENERGY[sec.part];
    if (e <= 0) {
      // the bar of silence before the drop: only a reversed-feeling swell rising into the downbeat
      noise(out, sec.startSec + form.barSec * 0.5, { dur: form.barSec * 0.5, gain: 0.12, attack: form.barSec * 0.48, decay: 0.01, hold: true, filter: "bandpass", f: 900, fTo: 5000, q: 0.8 }, r);
      continue;
    }
    const chorusish = sec.part === "chorus" || sec.part === "drop";
    const prog = chorusish ? d.chorus : d.verse;
    const leadVoice: Voice = chorusish && d.leadChorus ? d.leadChorus : d.lead;
    // the hook is seeded by the part, so every chorus sings the same tune
    const mel = seeded((seed ^ hashStr(`${form.mood}:${chorusish ? "hook" : "verse"}`)) >>> 0);
    let last = 4;
    for (let b = 0; b < sec.bars; b++) {
      const bar = sec.startBar + b, t0 = bar * form.barSec;
      const lastBar = !form.loop && sec.part === "outro" && b === sec.bars - 1;
      const degree = lastBar ? 0 : prog[b % prog.length];
      const chord = chordOf(d, degree);
      if (lastBar) {
        // the ending: one held chord and the root underneath, nothing after
        pad(out, t0, chord.map(mtof), form.barSec + 1, 0.16, 1500);
        tone(low, t0, { freq: mtof(chord[0] - 24), dur: form.barSec, gain: 0.3, decay: 0.9 });
        continue;
      }
      const sparse = sec.part === "intro" || sec.part === "outro" || sec.part === "bridge";
      // a pad bed for the airy moods, and for every chorus of the big ones
      if (d.comp === "pad" || d.sevenths || form.mood === "cinematic" || (chorusish && form.mood !== "upbeat_pop")) pad(out, t0, chord.map(mtof), form.barSec + 0.2, 0.08 + 0.05 * e, d.tape ? 1100 : 1800);
      // the pre builds: a riser over its last bar and a snare roll into the next part
      const preLast = sec.part === "pre" && b === sec.bars - 1;
      if (preLast) {
        noise(out, t0, { dur: form.barSec, gain: 0.14, attack: form.barSec * 0.95, decay: 0.02, hold: true, filter: "bandpass", f: 600, fTo: 6000, q: 0.9 }, r);
        for (let k = 0; k < 16; k++) snare(drums, t0 + k * step, 0.08 + 0.2 * (k / 16), r, false);
      }
      // a big hit on the first downbeat of a chorus or drop
      if (chorusish && b === 0) {
        membrane(drums, t0, 70, 38, 0.9, 0.8, r, 0.4);
        noise(out, t0, { dur: 1.6, gain: 0.1, decay: 0.5, filter: "highpass", f: 5000 }, r);
        if (form.mood === "cinematic") bell(out, t0, 73.4, 4, 0.1, GONG);
      }
      for (let s = 0; s < 16; s++) {
        const t = t0 + s * step + sw(s);
        // ── drums (the intro and outro keep only hats; the bridge loses the kick) ──
        if (K[s] && !sparse && !preLast) {
          if (form.mood === "hype" || form.mood === "upbeat_pop") membrane(drums, t, 120, 48, 0.35, 0.75, r, 0.35);
          else membrane(drums, t, d.tape ? 80 : 95, 45, 0.3, 0.6 * (form.mood === "romantic" ? 0.5 : 1), r, d.tape ? 0.1 : 0.25);
        }
        if (S[s] && !sparse && !preLast) snare(drums, t, 0.32 * (d.tape ? 0.7 : 1), r, !!d.clap);
        if (H[s] && sec.part !== "outro") hat(drums, t, 0.07 * (s % 4 === 0 ? 1 : 0.7) * (sparse ? 0.6 : 1), r, form.mood === "romantic" ? 0.4 : 0);
        if (OH[s] && chorusish) hat(drums, t, 0.06, r, 0.6);
        // trap rolls: 32nds then a triplet on the last beat of every other bar
        if (d.rolls && !sparse && s === 12 && b % 2 === 1) {
          for (let k = 0; k < 4; k++) hat(drums, t + k * step / 2, 0.06, r, 0);
          for (let k = 0; k < 3; k++) hat(drums, t + 2 * step + k * (4 * step / 3) / 2, 0.065, r, 0);
        }
        // cinematic taiko on 1 and the "and" of 2 through the pre and every chorus
        if (d.taiko && (chorusish || sec.part === "pre") && (s === 0 || s === 6 || (chorusish && s === 10))) membrane(drums, t, 140, 60, 0.7, 0.55, r, 0.5);
        // ── bass ──
        if (BS[s] && !(sparse && sec.part !== "bridge") && !preLast) {
          const root = chord[0] - 24;
          if (d.bass === "808") tone(low, t, { freq: mtof(root + 12) * 1.12, to: mtof(root + 12), dur: step * 5, gain: 0.5, attack: 0.004, decay: step * 4, hold: true });
          else if (d.bass === "sub") tone(low, t, { freq: mtof(root), dur: step * 8, gain: 0.35, attack: 0.03, decay: step * 4, hold: true });
          else if (d.bass === "pluck") pluck(low, t, mtof(root + 12), step * 3, 0.42, r, 0.3);
          else tone(low, t, { freq: mtof(root + 12), dur: step * 5, gain: 0.32, attack: 0.01, decay: step * 3, hold: true });
        }
        // ── the cinematic ostinato: eighths on the root and fifth, low and filtered ──
        if (d.ostinato && s % 2 === 0 && sec.part !== "outro") tone(out, t, { freq: mtof(chord[s % 8 === 4 ? 2 : 0] - 12), dur: step * 1.6, wave: "saw", gain: 0.07 * (sparse ? 0.6 : 1), attack: 0.008, decay: step * 0.8, hold: true, cutoff: 700 + 500 * e });
        // ── chords ──
        if (C[s] && !(sparse && s % 8 !== 0)) {
          switch (d.comp) {
            case "epiano": for (const [k, n] of chord.entries()) fm(out, t + k * 0.018, { freq: mtof(n), ratio: 1, index: 1.3, indexDecay: 0.25, dur: step * 7, gain: 0.08, attack: 0.006, decay: step * 4 }); break;
            case "pluck": for (const [k, n] of chord.entries()) pluck(out, t + k * 0.01, mtof(n + 12), step * 3, 0.13, r, 0.75); break;
            case "brass": for (const n of chord) fm(out, t, { freq: mtof(n), ratio: 1, index: 2.6, indexDecay: 0.2, dur: form.barSec * 0.95, gain: 0.06 + 0.04 * e, attack: 0.25, decay: 0.4, hold: true }); break;
            case "piano": { const n = chord[(s / 2) % chord.length | 0] + (s >= 8 ? 12 : 0); fm(out, t, { freq: mtof(n), ratio: 1, index: 1.1, indexDecay: 0.35, dur: step * 6, gain: 0.12, attack: 0.003, decay: step * 3 }); break; }
            default: break;
          }
        }
        // ── lead: a seeded walk over chord tones; the hook repeats each chorus ──
        if (LS[s] && leadVoice !== "none" && !sparse && !preLast) {
          const cands = [0, 2, 4].flatMap((k) => [degree + k, degree + k + 7]);
          last = mel() < 0.6 ? cands.reduce((a, c) => (Math.abs(c - last) < Math.abs(a - last) ? c : a)) : clamp(last + Math.round((mel() - 0.5) * 4), 2, 12);
          const midi = d.root + d.scale[((last % 7) + 7) % 7] + 12 * Math.floor(last / 7) + 12;
          let next = s + 1; while (next < 16 && !LS[next]) next++;
          const len = (next - s) * step;
          if (leadVoice === "pluck") pluck(out, t, mtof(midi), len + step, 0.28, r, 0.85);
          else if (leadVoice === "flute") flute(out, t, mtof(midi), len * 0.95, 0.17, r);
          else if (leadVoice === "bell") bell(out, t, mtof(midi), Math.min(2.5, len * 2 + 0.4), 0.13, [[1, 1, 0.5], [2, 0.35, 0.3], [3.01, 0.2, 0.2]]);
          else if (leadVoice === "brass") fm(out, t, { freq: mtof(midi - 12), ratio: 1, index: 3, indexDecay: 0.4, dur: len * 0.95, gain: 0.17, attack: 0.05, decay: 0.15, hold: true });
          else if (leadVoice === "saw") tone(out, t, { freq: mtof(midi), dur: len * 0.9, wave: "saw", gain: 0.07, attack: 0.01, decay: 0.08, hold: true, cutoff: 2400, vib: 5, vibDepth: 0.004 });
          else if (leadVoice === "epiano") fm(out, t, { freq: mtof(midi), ratio: 1, index: 1.5, indexDecay: 0.3, dur: len + step, gain: 0.16, decay: len });
          else if (leadVoice === "piano") fm(out, t, { freq: mtof(midi), ratio: 1, index: 1.2, indexDecay: 0.35, dur: len + step, gain: 0.16, decay: len * 0.8 });
        }
      }
    }
  }
  // the 808 and sub get warm saturation; the drums sit a little dry
  saturate(low, form.mood === "hype" ? 2.2 : 1.2);
  new Biquad("lowpass", d.tape ? 4200 : 9500, 0.7).apply(drums);
  mixInto(out, drums, 0, 1);
  // lo-fi dust: sparse vinyl crackle and a little hiss
  if (d.tape) {
    const cr = seeded((seed ^ 0x51ed) >>> 0);
    for (let tt = 0; tt < total; tt += 0.03 + cr() * 0.25) noise(out, tt, { dur: 0.004, gain: 0.03 + cr() * 0.05, decay: 0.001, filter: "highpass", f: 2500 }, cr);
    noise(out, 0, { dur: total, gain: 0.006, hold: true, attack: 0.5, decay: 0.5, filter: "bandpass", f: 4000, q: 0.5, pink: true }, cr);
  }
  let mixed = reverb(out, { mix: d.reverb, size: 0.6 + d.reverb, damp: 0.45, tailSec: 0 });
  mixInto(mixed, reverb(low, { mix: 0.08, size: 0.4, damp: 0.6, tailSec: 0 }), 0, 1);
  if (d.tape) new Biquad("lowpass", d.tape, 0.7).apply(mixed);
  // the rain bed under lo-fi (MASTER: "lo-fi with a rain bed"); off with rain: false
  if (d.rain && opts.rain !== false) mixInto(mixed, texture("rain_light", total, seed, 0.5), 0, 0.35);
  highpass(mixed, 38);
  if (opts.loop) {
    const n = Math.round(form.bars * form.barSec * RATE);
    const folded = mixed.slice(0, n);
    for (let i = n; i < mixed.length; i++) folded[i - n] += mixed[i];
    mixed = folded;
  } else {
    mixed = mixed.slice(0, Math.round(form.seconds * RATE));
    fadeEdges(mixed, 0.01, 1.2);
  }
  toLoudness(mixed, MUSIC_LUFS, -1);
  return { samples: mixed, rate: RATE, form };
}
