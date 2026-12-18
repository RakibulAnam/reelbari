import { Biquad, RATE, bufOf, clamp, fin, mixInto, pinkNoise, seeded, type Buf } from "./dsp";

/**
 * Sound-making "voices": the handful of synthesis models every effect, bed and music track is assembled from
 * (07 §6.6, after Farnell's Designing Sound). Each writes into a target buffer at a time in seconds, so a
 * recipe is a list of calls. All are deterministic given their `rnd` stream.
 */

export type Wave = "sine" | "triangle" | "square" | "saw";
const TAU = Math.PI * 2;

function osc(wave: Wave, p: number): number {
  const u = p - Math.floor(p);
  switch (wave) {
    case "triangle": return 1 - 4 * Math.abs(u - 0.5);
    case "square": return u < 0.5 ? 0.6 : -0.6;
    case "saw": return 2 * u - 1;
    default: return Math.sin(TAU * u);
  }
}

/** attack then exponential fall: the envelope of nearly every struck or plucked thing */
export const envAD = (t: number, attack: number, decay: number) => (t < 0 ? 0 : t < attack ? t / Math.max(1e-4, attack) : Math.exp(-(t - attack) / Math.max(1e-3, decay)));
/** attack, hold, release (a held note or a swell) */
export const envAHR = (t: number, a: number, h: number, r: number) => (t < 0 ? 0 : t < a ? t / Math.max(1e-4, a) : t < a + h ? 1 : t < a + h + r ? 1 - (t - a - h) / Math.max(1e-4, r) : 0);

export type ToneOpts = {
  freq: number; to?: number; dur: number; wave?: Wave; gain?: number;
  attack?: number; decay?: number; hold?: boolean;
  /** vibrato rate (Hz) and depth (fraction of pitch) */
  vib?: number; vibDepth?: number;
  /** a low-pass on the result (Hz) */
  cutoff?: number;
};
/** A pitched tone with an optional glide (exponential, as the ear hears it), vibrato and envelope. */
export function tone(out: Buf, at: number, o: ToneOpts, rate = RATE): void {
  const dur = clamp(o.dur, 0.005, 30);
  const n = Math.round(dur * rate), s0 = Math.round(fin(at) * rate);
  const f0 = clamp(o.freq, 10, rate * 0.45), f1 = clamp(o.to ?? o.freq, 10, rate * 0.45);
  const lp = o.cutoff ? new Biquad("lowpass", o.cutoff, 0.7, 0, rate) : null;
  const g = fin(o.gain, 0.5), a = fin(o.attack, 0.005), d = fin(o.decay, dur / 3);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / rate, u = t / dur;
    let f = f0 * Math.pow(f1 / f0, u);
    if (o.vib) f *= 1 + fin(o.vibDepth, 0.01) * Math.sin(TAU * o.vib * t);
    ph += f / rate;
    let v = osc(o.wave ?? "sine", ph);
    if (lp) v = lp.run(v);
    const e = o.hold ? envAHR(t, a, Math.max(0, dur - a - d), d) : envAD(t, a, d);
    if (s0 + i >= 0) out[s0 + i] += v * e * g;
  }
}

export type NoiseOpts = {
  dur: number; gain?: number; attack?: number; decay?: number; hold?: boolean;
  /** filter and its centre/cutoff, gliding from `f` to `fTo` (a whoosh is a swept band-pass) */
  filter?: "lowpass" | "highpass" | "bandpass"; f?: number; fTo?: number; q?: number;
  pink?: boolean;
};
/** A burst of filtered noise: hits, whooshes, footsteps, rain drops, breath. */
export function noise(out: Buf, at: number, o: NoiseOpts, rnd: () => number, rate = RATE): void {
  const dur = clamp(o.dur, 0.002, 60);
  const n = Math.round(dur * rate), s0 = Math.round(fin(at) * rate);
  const src = o.pink ? pinkNoise(rnd) : () => rnd() * 2 - 1;
  const f0 = fin(o.f, 1000), f1 = fin(o.fTo, f0);
  const bq = o.filter ? new Biquad(o.filter, f0, fin(o.q, 0.8), 0, rate) : null;
  const g = fin(o.gain, 0.5), a = fin(o.attack, 0.002), d = fin(o.decay, dur / 3);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / rate;
    // the filter is re-tuned every 32 samples: smooth enough for a sweep, cheap enough for long beds
    if (bq && f1 !== f0 && (i & 31) === 0) bq.set(f0 * Math.pow(f1 / f0, t / dur), fin(o.q, 0.8));
    let v = src();
    if (bq) v = bq.run(v);
    const e = o.hold ? envAHR(t, a, Math.max(0, dur - a - d), d) : envAD(t, a, d);
    if (s0 + i >= 0) out[s0 + i] += v * e * g;
  }
}

/** Karplus-Strong plucked string: pizzicato, ukulele, ektara, a dotara-ish twang. `bright` 0..1. */
export function pluck(out: Buf, at: number, freq: number, dur: number, gain: number, rnd: () => number, bright = 0.5, rate = RATE): void {
  const f = clamp(freq, 30, 4000);
  const len = Math.max(2, Math.round(rate / f));
  const line = new Float32Array(len);
  for (let i = 0; i < len; i++) line[i] = rnd() * 2 - 1;
  const n = Math.round(clamp(dur, 0.02, 10) * rate), s0 = Math.round(fin(at) * rate);
  const k = 0.5 * (0.985 + 0.0145 * clamp(bright, 0, 1));
  let idx = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const cur = line[idx];
    // averaging neighbours is the string losing its high partials first; k < 0.5 is the overall decay
    line[idx] = (cur + line[(idx + 1) % len]) * k;
    idx = (idx + 1) % len;
    // a short fade at the end so a cut-off note does not click
    const tail = Math.min(1, (n - i) / (0.01 * rate));
    if (s0 + i >= 0) out[s0 + i] += cur * gain * tail;
  }
}

/** Inharmonic partials with their own decays: bells (rickshaw, temple, school), gongs, a ding. */
export function bell(out: Buf, at: number, freq: number, dur: number, gain: number, partials: readonly [ratio: number, amp: number, decayMul: number][] = BELL, rate = RATE): void {
  const n = Math.round(clamp(dur, 0.05, 20) * rate), s0 = Math.round(fin(at) * rate);
  const ps = partials.map(([r, a, dm]) => ({ w: (TAU * freq * r) / rate, a, d: Math.max(0.01, dur * dm) }));
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / rate;
    let v = 0;
    for (const p of ps) v += Math.sin(p.w * i) * p.a * Math.exp(-t / p.d);
    const att = Math.min(1, t / 0.002);
    if (s0 + i >= 0) out[s0 + i] += v * gain * att;
  }
}
/** a small bright bell (bicycle, rickshaw, school bell) */
export const BELL: readonly [number, number, number][] = [[1, 1, 0.5], [2.76, 0.5, 0.3], [5.4, 0.25, 0.15], [8.93, 0.12, 0.08]];
/** a heavy temple bell or gong: a hum below the strike, a long shimmer */
export const GONG: readonly [number, number, number][] = [[0.5, 0.6, 0.9], [1, 1, 0.7], [1.48, 0.5, 0.5], [2.03, 0.4, 0.35], [2.74, 0.3, 0.25], [3.76, 0.2, 0.18], [4.07, 0.15, 0.15]];

/** Two-operator FM: electric piano, brass stab, a phone's tone, a cartoon honk. */
export function fm(out: Buf, at: number, o: { freq: number; ratio: number; index: number; dur: number; gain: number; attack?: number; decay?: number; hold?: boolean; indexDecay?: number }, rate = RATE): void {
  const n = Math.round(clamp(o.dur, 0.01, 20) * rate), s0 = Math.round(fin(at) * rate);
  const wc = (TAU * o.freq) / rate, wm = (TAU * o.freq * o.ratio) / rate;
  const a = fin(o.attack, 0.005), d = fin(o.decay, o.dur / 3);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / rate;
    const idx = o.index * (o.indexDecay ? Math.exp(-t / o.indexDecay) : 1);
    const v = Math.sin(wc * i + idx * Math.sin(wm * i));
    const e = o.hold ? envAHR(t, a, Math.max(0, o.dur - a - d), d) : envAD(t, a, d);
    if (s0 + i >= 0) out[s0 + i] += v * e * o.gain;
  }
}

/** A struck membrane: kick, tom, dhol, the tabla's "dha"; pitch falls from f0 to f1, a click of noise on top. */
export function membrane(out: Buf, at: number, f0: number, f1: number, dur: number, gain: number, rnd: () => number, click = 0.3, rate = RATE): void {
  const n = Math.round(clamp(dur, 0.02, 4) * rate), s0 = Math.round(fin(at) * rate);
  const bq = new Biquad("bandpass", Math.max(200, f0 * 4), 1.2, 0, rate);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / rate;
    const f = f1 + (f0 - f1) * Math.exp(-t / 0.035);
    ph += f / rate;
    const body = Math.sin(TAU * ph) * Math.exp(-t / (dur * 0.35));
    const ck = bq.run(rnd() * 2 - 1) * Math.exp(-t / 0.008) * click * 3;
    if (s0 + i >= 0) out[s0 + i] += (body + ck) * gain;
  }
}

/** A snare or clap: a tonal body plus a band of noise. */
export function snare(out: Buf, at: number, gain: number, rnd: () => number, clap = false, rate = RATE): void {
  if (clap) {
    // a clap is three quick bursts and a tail
    for (const [k, dt] of [[0.6, 0], [0.5, 0.011], [0.7, 0.023]] as const) noise(out, at + dt, { dur: 0.03, gain: gain * k, decay: 0.006, filter: "bandpass", f: 1400, q: 1.1 }, rnd, rate);
    noise(out, at + 0.03, { dur: 0.25, gain: gain * 0.5, decay: 0.06, filter: "bandpass", f: 1200, q: 0.9 }, rnd, rate);
    return;
  }
  tone(out, at, { freq: 210, to: 160, dur: 0.12, gain: gain * 0.5, decay: 0.04 }, rate);
  noise(out, at, { dur: 0.25, gain: gain * 0.6, decay: 0.07, filter: "highpass", f: 1800 }, rnd, rate);
}
/** A hi-hat (or a shaker when `open` is a soft value): high-passed noise. */
export function hat(out: Buf, at: number, gain: number, rnd: () => number, open = 0, rate = RATE): void {
  noise(out, at, { dur: 0.05 + open * 0.3, gain, decay: 0.015 + open * 0.08, filter: "highpass", f: 7000 }, rnd, rate);
}

/** A breathy flute (the bashi): a sine with vibrato that grows, plus band-passed breath. */
export function flute(out: Buf, at: number, freq: number, dur: number, gain: number, rnd: () => number, rate = RATE): void {
  const n = Math.round(clamp(dur, 0.05, 10) * rate), s0 = Math.round(fin(at) * rate);
  const bp = new Biquad("bandpass", freq * 2, 2, 0, rate);
  let ph = 0;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / rate;
    const vib = 1 + 0.012 * Math.min(1, t / 0.4) * Math.sin(TAU * 5.2 * t);
    ph += (freq * vib) / rate;
    const e = envAHR(t, 0.08, Math.max(0, dur - 0.08 - 0.15), 0.15);
    const v = Math.sin(TAU * ph) + 0.18 * Math.sin(TAU * ph * 2) + bp.run(rnd() * 2 - 1) * 0.35;
    if (s0 + i >= 0) out[s0 + i] += v * e * gain;
  }
}

/** A soft pad chord: detuned saws through a low-pass, slow swell. `notes` in Hz. */
export function pad(out: Buf, at: number, notes: readonly number[], dur: number, gain: number, cutoff = 1200, rate = RATE): void {
  const tmp = bufOf(dur, rate);
  for (const f of notes) for (const det of [-0.006, 0.006]) tone(tmp, 0, { freq: f * (1 + det), dur, wave: "saw", gain: gain / (notes.length * 2), attack: Math.min(0.4, dur / 3), decay: Math.min(0.5, dur / 3), hold: true }, rate);
  new Biquad("lowpass", cutoff, 0.6, 0, rate).apply(tmp);
  mixInto(out, tmp, at, 1, rate);
}

/** A seeded stream helper so recipes can split their randomness per layer without sharing one stream. */
export const streams = (seed: number) => (salt: number) => seeded((seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
