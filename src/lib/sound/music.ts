import { Biquad, RATE, bufOf, clamp, fadeEdges, fin, hashStr, highpass, mixInto, reverb, seeded, toLoudness, type Buf } from "./dsp";
import { bell, flute, fm, hat, membrane, pad, pluck, snare, tone, GONG } from "./voices";

/**
 * Procedural music on a song form (MASTER §2.7 "Song form (v3)", 07 §6.3, item 11): six moods, each a small band
 * (bass, chords, a lead, drums) playing a chord progression in two sections, A and B, wrapped in an intro and an
 * outro. The track is fitted to the reel's length in whole bars, and its form (bpm, bars, sections, markers) comes
 * back with the samples so the edit can cut on a downbeat or a section change.
 *
 * Everything is original and generated (rule 21): no named song or artist is imitated. Section A sounds the same
 * every time it comes back (its melody is seeded by the section, not by the bar), which is what makes it a tune.
 */

export const MUSIC_MOODS = ["comic", "tense", "sad", "warm", "heroic", "spooky"] as const;
export type MusicMood = (typeof MUSIC_MOODS)[number];
export const isMood = (v: unknown): v is MusicMood => typeof v === "string" && (MUSIC_MOODS as readonly string[]).includes(v);
export const MUSIC_LUFS = -18;

export const SECTION_KINDS = ["intro", "A", "B", "outro"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];
export type Section = { kind: SectionKind; startBar: number; bars: number; startSec: number; endSec: number };
/** The song form: what the edit reads to cut on the music. */
export type SongForm = {
  /** one of MUSIC_MOODS, or the id of a style's own mood (./styles) */
  mood: string; bpm: number; beatsPerBar: number; barSec: number; bars: number;
  sections: Section[];
  /** every downbeat, in seconds */
  markers: number[];
  /** the music's own length (the last chord rings a little past the last bar) */
  seconds: number;
  /** true when the track was rendered to loop (no intro or outro) */
  loop: boolean;
};

type Lead = "pluck" | "flute" | "epiano" | "brass" | "bell" | "none";
export type MoodDef = {
  bpm: number; root: number; scale: readonly number[];
  /** chords as scale degrees (0-based), one per bar, cycled through a section */
  A: readonly number[]; B: readonly number[];
  lead: Lead; leadB?: Lead;
  /** sixteenth-note grids: x = hit, o = soft hit */
  kick: string; snare: string; hat: string; tabla?: string;
  bass: "pluck" | "sine" | "drone";
  /** steps (of 16) the bass plays on */
  bassSteps: string;
  /** steps the chord instrument strums or arpeggiates on */
  comp: string; compVoice: "pluck" | "epiano" | "brass" | "pad" | "ostinato";
  /** lead rhythm: steps a melody note starts on; the note lasts to the next one */
  leadSteps: string;
  reverb: number; swing: number; clap?: boolean;
  says: string;
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], PHRYGIAN = [0, 1, 3, 5, 7, 8, 10], MIXO = [0, 2, 4, 5, 7, 9, 10];

export const MOODS: Record<MusicMood, MoodDef> = {
  comic: {
    bpm: 124, root: 60, scale: MAJOR, A: [0, 5, 3, 4], B: [3, 4, 2, 5], lead: "pluck", leadB: "bell",
    kick: "x.......x.......", snare: "....x.......x...", hat: "..x...x...x...x.", tabla: "x..o..x.x..o....",
    bass: "pluck", bassSteps: "x.......x.......", comp: "....x.......x...", compVoice: "pluck",
    leadSteps: "x.x...x.x.x.....", reverb: 0.12, swing: 0.12,
    says: "bouncy pizzicato and bells, oom-pah bass, light dhol: a quirky comedy",
  },
  tense: {
    bpm: 96, root: 50, scale: MINOR, A: [0, 0, 5, 4], B: [3, 3, 5, 4], lead: "bell", leadB: "none",
    kick: "x.....x...x.....", snare: "................", hat: "x.x.x.x.x.x.x.x.",
    bass: "sine", bassSteps: "x.x.x.x.x.x.x.x.", comp: "x.x.x.x.x.x.x.x.", compVoice: "ostinato",
    leadSteps: "x...............", reverb: 0.25, swing: 0,
    says: "pulsing low strings, a ticking clock, sparse high notes: suspense",
  },
  sad: {
    bpm: 68, root: 57, scale: MINOR, A: [0, 5, 2, 6], B: [3, 0, 4, 0], lead: "flute",
    kick: "................", snare: "................", hat: "................",
    bass: "sine", bassSteps: "x.......x.......", comp: "x...x...x...x...", compVoice: "epiano",
    leadSteps: "x.......x...x...", reverb: 0.35, swing: 0,
    says: "soft piano, a bashi-like flute over a pad: sad and tender",
  },
  warm: {
    bpm: 90, root: 55, scale: MAJOR, A: [0, 4, 5, 3], B: [3, 0, 3, 4], lead: "flute", leadB: "pluck",
    kick: "x.......x.......", snare: "....x.......x...", hat: "..x...x...x...x.", tabla: "x.o.x.oox.o.x.o.",
    bass: "pluck", bassSteps: "x.....x.x.......", comp: "x.x.x.x.x.x.x.x.", compVoice: "pluck",
    leadSteps: "x...x.x.x.......", reverb: 0.22, swing: 0.08, clap: true,
    says: "acoustic plucks, claps and tabla, a flute tune: happy and warm",
  },
  heroic: {
    bpm: 108, root: 50, scale: MIXO, A: [0, 6, 3, 0], B: [5, 3, 6, 4], lead: "brass",
    kick: "x..x..x.x..x..x.", snare: "....x.......x...", hat: "x.x.x.x.x.x.x.x.", tabla: "x..x..x.x.x.x.x.",
    bass: "sine", bassSteps: "x..x..x.x..x..x.", comp: "x.......x...x...", compVoice: "brass",
    leadSteps: "x.....x.x.......", reverb: 0.3, swing: 0,
    says: "brass chords, big drums, a driving ostinato: heroic and triumphant",
  },
  spooky: {
    bpm: 62, root: 52, scale: PHRYGIAN, A: [0, 1, 0, 6], B: [5, 1, 4, 0], lead: "bell",
    kick: "x...............", snare: "................", hat: "................",
    bass: "drone", bassSteps: "x...............", comp: "................", compVoice: "pad",
    leadSteps: "x.....x.....x...", reverb: 0.45, swing: 0,
    says: "a low drone, a detuned music-box tune, heartbeat thumps: spooky",
  },
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
/** the notes of a triad on a scale degree (root, third, fifth), as MIDI */
function triad(d: MoodDef, degree: number, octave = 0): number[] {
  const at = (k: number) => { const i = degree + k; return d.root + d.scale[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7) + 12 * octave; };
  return [at(0), at(2), at(4)];
}

/** a mood at another tempo: the same song, its beat set by the picture; undefined tempo: the mood as it is */
export function atTempo(mood: string, bpm: number | undefined, own?: { id: string; def: MoodDef }): { id: string; def: MoodDef } | undefined {
  if (!bpm || !Number.isFinite(bpm) || bpm < 40 || bpm > 240) return own;
  const is = own ?? (isMood(mood) ? { id: mood, def: MOODS[mood] } : undefined); return is && { id: is.id, def: { ...is.def, bpm } };
}

/** the song form for a length: whole bars, intro and outro of 2 bars, 4-bar A and B sections between; `own`: a style's mood, played instead of `mood` */
export function songForm(mood: string, seconds: number, loop = false, own?: { id: string; def: MoodDef }): SongForm {
  const m: MusicMood = isMood(mood) ? mood : "warm";
  const d = own?.def ?? MOODS[m];
  const beatsPerBar = 4, barSec = (60 / d.bpm) * beatsPerBar;
  const want = clamp(fin(seconds, 30), 4, 300);
  const sections: Section[] = [];
  const push = (kind: SectionKind, bars: number) => {
    const startBar = sections.reduce((a, s) => a + s.bars, 0);
    sections.push({ kind, startBar, bars, startSec: startBar * barSec, endSec: (startBar + bars) * barSec });
  };
  if (loop) {
    // a loop is A then B, as many 8-bar pairs as fit (at least one)
    const pairs = Math.max(1, Math.round(want / (8 * barSec)));
    for (let i = 0; i < pairs; i++) { push("A", 4); push("B", 4); }
  } else {
    const total = Math.max(6, Math.round(want / barSec));
    const intro = total >= 10 ? 2 : 1, outro = total >= 10 ? 2 : 1;
    let body = total - intro - outro;
    push("intro", intro);
    let k = 0;
    while (body > 0) {
      const n = body >= 6 ? 4 : body; // the last section takes what is left, so the outro lands on the reel's end
      push(k % 2 === 0 ? "A" : "B", n);
      body -= n; k++;
    }
    push("outro", outro);
  }
  const bars = sections.reduce((a, s) => a + s.bars, 0);
  return { mood: own?.id ?? m, bpm: d.bpm, beatsPerBar, barSec, bars, sections, markers: Array.from({ length: bars }, (_, i) => +(i * barSec).toFixed(4)), seconds: bars * barSec + (loop ? 0 : 1.5), loop };
}

/**
 * The best cut point near `sec`: the nearest section start (or downbeat with `to: "bar"`) within `within` seconds,
 * else `sec` unchanged. The edit uses it to land a cut, a title or a reveal on the music.
 */
export function snapToMarker(form: SongForm | undefined | null, sec: number, to: "bar" | "section" = "section", within = 0.6): number {
  const s = fin(sec);
  if (!form) return s;
  const pts = to === "bar" ? form.markers : form.sections.map((x) => x.startSec);
  let best = s, gap = Math.max(0, fin(within, 0.6));
  for (const p of pts) { const g = Math.abs(p - s); if (g <= gap) { gap = g; best = p; } }
  return best;
}
/** the section playing at `sec` */
export const sectionAt = (form: SongForm | undefined | null, sec: number): Section | undefined => form?.sections.find((x) => sec >= x.startSec && sec < x.endSec);

const hits = (grid: string) => [...grid.padEnd(16, ".").slice(0, 16)].map((c) => (c === "x" ? 1 : c === "o" ? 0.5 : 0));

/**
 * Renders a mood fitted to `seconds` (whole bars; the form says exactly how long). With `loop`, the track is A and
 * B only and loops seamlessly. Deterministic by (mood, seconds, seed). An unknown mood plays `warm`;
 * `own` is a style's mood, played instead.
 */
export function renderMusic(mood: string, opts: { seconds?: number; seed?: number; loop?: boolean; own?: { id: string; def: MoodDef } } = {}): { samples: Buf; rate: number; form: SongForm } {
  const form = songForm(mood, fin(opts.seconds, 30), !!opts.loop, opts.own);
  const d = opts.own?.def ?? MOODS[form.mood as MusicMood];
  const seed = (fin(opts.seed, 1) >>> 0) || 1;
  const step = form.barSec / 16;
  const tail = opts.loop ? 2 : 1.5;
  const out = bufOf(form.bars * form.barSec + tail);
  const drums = bufOf(out.length / RATE);
  const sw = (i: number) => (i % 2 === 1 ? d.swing * step : 0);
  const r = seeded((seed ^ hashStr(form.mood)) >>> 0);
  const K = hits(d.kick), S = hits(d.snare), H = hits(d.hat), T = d.tabla ? hits(d.tabla) : null, BS = hits(d.bassSteps), C = hits(d.comp), LS = hits(d.leadSteps);

  for (const sec of form.sections) {
    const prog = sec.kind === "B" ? d.B : d.A;
    // the melody is seeded by the section, so A sounds like A every time it comes back
    const mel = seeded((seed ^ hashStr(`${form.mood}:${sec.kind === "B" ? "B" : "A"}`)) >>> 0);
    let lastNote = 4;
    for (let b = 0; b < sec.bars; b++) {
      const bar = sec.startBar + b, t0 = bar * form.barSec;
      const lastBar = !form.loop && sec.kind === "outro" && b === sec.bars - 1;
      const degree = lastBar ? 0 : prog[b % prog.length];
      const chord = triad(d, degree, 0);
      const sparse = sec.kind === "intro" || sec.kind === "outro";
      if (lastBar) {
        // the ending: one held chord and a soft cymbal, nothing on the next beat
        for (const n of chord) d.compVoice === "brass" ? fm(out, t0, { freq: mtof(n), ratio: 1, index: 2.5, indexDecay: 0.4, dur: form.barSec, gain: 0.12, attack: 0.02, decay: 0.8, hold: true }) : d.compVoice === "pluck" ? pluck(out, t0, mtof(n), form.barSec, 0.3, r, 0.6) : fm(out, t0, { freq: mtof(n), ratio: 3.5, index: 1.2, indexDecay: 0.3, dur: form.barSec + 1, gain: 0.14, decay: 0.9 });
        tone(out, t0, { freq: mtof(chord[0] - 24), dur: form.barSec, gain: 0.3, decay: 0.8 });
        if (d.kick.includes("x")) hat(drums, t0, 0.15, r, 1);
        continue;
      }
      // pad and drone underneath
      if (d.compVoice === "pad" || d.bass === "drone" || form.mood === "sad" || form.mood === "tense") pad(out, t0, chord.map((n) => mtof(n)), form.barSec + 0.2, form.mood === "spooky" ? 0.18 : 0.12, form.mood === "spooky" ? 700 : 1400);
      for (let s = 0; s < 16; s++) {
        const t = t0 + s * step + sw(s);
        // drums (the intro keeps only hats and tabla, so the band "comes in" at A)
        if (K[s] && !(sparse && form.mood !== "spooky")) membrane(drums, t, form.mood === "heroic" ? 110 : 90, 45, 0.35, 0.7 * K[s], r, 0.25);
        if (S[s] && !sparse) snare(drums, t, 0.35 * S[s], r, !!d.clap);
        if (H[s]) hat(drums, t, (form.mood === "tense" ? 0.12 : 0.08) * H[s] * (s % 4 === 0 ? 1 : 0.7), r, 0);
        if (T && T[s]) membrane(drums, t, T[s] === 1 ? 330 : 520, T[s] === 1 ? 250 : 420, 0.18, 0.22 * (sparse ? 0.6 : 1), r, 0.4);
        // bass
        if (BS[s]) {
          const root = chord[0] - 24 + (s >= 8 && d.bass === "pluck" ? 7 : 0);
          if (d.bass === "pluck") pluck(out, t, mtof(root), step * 6, 0.45, r, 0.3);
          else if (d.bass === "sine") tone(out, t, { freq: mtof(root), dur: step * (form.mood === "tense" ? 1.8 : 7), gain: 0.35, attack: 0.01, decay: step * 3, hold: true });
          else tone(out, t, { freq: mtof(chord[0] - 24), dur: form.barSec, wave: "saw", gain: 0.12, attack: 0.5, decay: 0.5, hold: true, cutoff: 260, vib: 0.3, vibDepth: 0.01 });
        }
        // chords / accompaniment
        if (C[s] && !(sparse && s % 8 !== 0)) {
          const n = chord[(s / 2) % 3 | 0];
          switch (d.compVoice) {
            case "pluck": for (const [k, x] of chord.entries()) pluck(out, t + k * 0.012, mtof(x + 12), step * 4, 0.16, r, 0.7); break;
            case "epiano": fm(out, t, { freq: mtof(n + 12), ratio: 1, index: 1.4, indexDecay: 0.2, dur: step * 5, gain: 0.16, attack: 0.004, decay: step * 2.5 }); break;
            case "brass": for (const x of chord) fm(out, t, { freq: mtof(x + 12), ratio: 1, index: 2.8, indexDecay: 0.25, dur: step * 4, gain: 0.09, attack: 0.025, decay: step * 1.5, hold: true }); break;
            case "ostinato": tone(out, t, { freq: mtof(chord[s % 4 === 0 ? 0 : s % 4 === 2 ? 2 : 1]), dur: step * 0.9, wave: "saw", gain: 0.09, attack: 0.01, decay: step * 0.4, hold: true, cutoff: 900 }); break;
            default: break;
          }
        }
        // lead melody: a seeded walk over the scale that leans on chord tones, quiet in the intro
        if (LS[s] && sec.kind !== "outro") {
          const voice: Lead = sec.kind === "B" && d.leadB ? d.leadB : d.lead;
          if (voice === "none" || (sec.kind === "intro" && s !== 0)) continue;
          // chord tones in two octaves; the nearest one to the last note keeps the line smooth
          const cands = [0, 2, 4].flatMap((k) => [degree + k, degree + k + 7]);
          lastNote = mel() < 0.55 ? cands.reduce((a, c) => (Math.abs(c - lastNote) < Math.abs(a - lastNote) ? c : a)) : clamp(lastNote + Math.round((mel() - 0.5) * 4), 2, 12);
          const midi = d.root + d.scale[((lastNote % 7) + 7) % 7] + 12 * Math.floor(lastNote / 7) + 12;
          let next = s + 1; while (next < 16 && !LS[next]) next++;
          const len = (next - s) * step;
          const g = sec.kind === "intro" ? 0.6 : 1;
          if (voice === "pluck") pluck(out, t, mtof(midi), len + step, 0.32 * g, r, 0.8);
          else if (voice === "flute") flute(out, t, mtof(midi), len * 0.95, 0.18 * g, r);
          else if (voice === "epiano") fm(out, t, { freq: mtof(midi), ratio: 1, index: 1.5, indexDecay: 0.3, dur: len + step, gain: 0.2 * g, decay: len });
          else if (voice === "brass") fm(out, t, { freq: mtof(midi), ratio: 1, index: 3.2, indexDecay: 0.5, dur: len * 0.95, gain: 0.2 * g, attack: 0.03, decay: 0.12, hold: true });
          else if (voice === "bell") {
            // spooky detunes its music box a little; tense keeps it glassy and high
            const f = mtof(midi + (form.mood === "tense" ? 12 : 0)) * (form.mood === "spooky" ? 1 + (mel() - 0.5) * 0.03 : 1);
            bell(out, t, f, Math.min(3, len * 2 + 0.5), 0.16 * g, form.mood === "comic" ? [[1, 1, 0.3], [3, 0.3, 0.15], [4.2, 0.15, 0.1]] : [[1, 1, 0.5], [2, 0.3, 0.3], [3.01, 0.2, 0.2]]);
          }
        }
      }
      // spooky: a heartbeat thump and a far gong at the start of each A
      if (form.mood === "spooky" && b === 0 && sec.kind === "A") bell(out, t0, 98, 4, 0.12, GONG);
    }
  }
  // drums sit slightly dry, the band gets the room
  const lp = new Biquad("lowpass", form.mood === "sad" || form.mood === "spooky" ? 5000 : 9000, 0.7);
  lp.apply(drums);
  mixInto(out, drums, 0, 1);
  let mixed = reverb(out, { mix: d.reverb, size: 0.6 + d.reverb, damp: 0.45, tailSec: 0 });
  highpass(mixed, 45);
  if (opts.loop) {
    // fold the ringing tail back over the start, then cut to the loop's exact length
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
