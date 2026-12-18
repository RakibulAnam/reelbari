import { Biquad, RATE, brownNoise, bufOf, clamp, fin, highpass, lowpass, mixInto, pinkNoise, reverb, seeded, wander, type Buf } from "./dsp";
import { BELL, bell, noise, tone } from "./voices";

/**
 * Continuous textures (07 §6.2): the raw layers ambience beds are mixed from, and the long effects (rain, wind,
 * a crowd) the SFX library hands out on their own. Each is `(seconds, seed, level) → samples`, unnormalised at a
 * modest level; the bed or effect that uses it sets the final loudness. Deterministic by seed.
 *
 * They imitate the sound, not a recording: a cricket is a 4.5 kHz tone pulsed three times, rain on tin is noise
 * plus ringing drops, a crowd is band-passed noise shaped like syllables. Cheap, licence-free and never the
 * same loop twice across seeds.
 */

export const TEXTURES = [
  "rain_tin", "rain_leaves", "rain_light", "storm", "crickets", "frogs", "birds", "crow", "murmur", "kids", "traffic", "horns",
  "rickshaw_bells", "sea", "river", "wind", "fan", "ac_hum", "typing", "room", "dogs", "owl", "insects", "thunder", "chalk",
] as const;
export type TextureId = (typeof TEXTURES)[number];

type Gen = (sec: number, rnd: () => number, level: number) => Buf;

/** a number of events spread over `sec` at an average rate, each placed by `rnd` */
const events = (sec: number, perSec: number, rnd: () => number): number[] => {
  const out: number[] = [];
  let t = rnd() / Math.max(0.01, perSec);
  while (t < sec) { out.push(t); t += (0.3 + rnd() * 1.4) / Math.max(0.01, perSec); }
  return out;
};

function rain(sec: number, rnd: () => number, level: number, kind: "tin" | "leaves" | "light"): Buf {
  const out = bufOf(sec);
  // the hiss of the whole sky raining
  const p = pinkNoise(rnd);
  const hp = new Biquad("highpass", kind === "light" ? 2500 : 900, 0.7), lp = new Biquad("lowpass", kind === "tin" ? 9000 : 6000, 0.7);
  const swell = wander(rnd, 3);
  const bed = kind === "light" ? 0.12 : 0.28;
  for (let i = 0; i < out.length; i++) out[i] = lp.run(hp.run(p())) * bed * (0.8 + 0.4 * swell());
  // single drops: on tin they ring (a high, short, resonant ping), on leaves they patter
  const rate = kind === "tin" ? 26 : kind === "leaves" ? 40 : 12;
  for (const t of events(sec, rate, rnd)) {
    if (kind === "tin") {
      const f = 1800 + rnd() * 3200;
      noise(out, t, { dur: 0.09, gain: 0.25 + rnd() * 0.25, decay: 0.02, filter: "bandpass", f, q: 12 }, rnd);
      if (rnd() < 0.3) tone(out, t, { freq: f * 0.5, dur: 0.12, gain: 0.04, decay: 0.03 });
    } else {
      noise(out, t, { dur: 0.03, gain: 0.08 + rnd() * 0.1, decay: 0.006, filter: "bandpass", f: 2500 + rnd() * 4000, q: 2 }, rnd);
    }
  }
  if (kind === "tin") {
    // the roof's low drum under heavy rain
    const b = brownNoise(rnd), l2 = new Biquad("lowpass", 180, 0.7);
    for (let i = 0; i < out.length; i++) out[i] += l2.run(b()) * 0.25;
  }
  return scaleL(out, level);
}

function crickets(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  const n = 3 + Math.floor(rnd() * 3);
  for (let c = 0; c < n; c++) {
    const f = 3900 + rnd() * 1400, period = 0.45 + rnd() * 0.5, pulses = 2 + Math.floor(rnd() * 3);
    const g = (0.05 + rnd() * 0.07) * (c === 0 ? 1.4 : 1);
    for (let t = rnd() * period; t < sec; t += period * (0.92 + rnd() * 0.16)) {
      // a chirp is a few 20 ms pulses of a pure tone
      for (let k = 0; k < pulses; k++) tone(out, t + k * 0.032, { freq: f, dur: 0.022, gain: g, attack: 0.003, decay: 0.008 });
    }
  }
  return scaleL(out, level);
}

function frogs(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (let c = 0; c < 3; c++) {
    const f = 180 + rnd() * 220;
    for (const t of events(sec, 0.5 + rnd() * 0.6, rnd)) {
      const tmp = bufOf(0.35);
      // a croak: a buzzy pulse train through a vocal-ish band
      for (let k = 0; k < 6; k++) tone(tmp, k * 0.04, { freq: f, to: f * 0.9, dur: 0.035, wave: "saw", gain: 0.12, decay: 0.012 });
      new Biquad("bandpass", f * 3, 2).apply(tmp);
      mixInto(out, tmp, t, 0.8 + rnd() * 0.4);
    }
  }
  return scaleL(lowpass(out, 2500), level);
}

function birds(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 1.2, rnd)) {
    // a phrase of 2-6 quick chirps, each a fast glide
    const base = 2200 + rnd() * 2600, notes = 2 + Math.floor(rnd() * 5), up = rnd() < 0.5;
    for (let k = 0; k < notes; k++) {
      const f = base * (1 + (rnd() - 0.5) * 0.3);
      tone(out, t + k * (0.07 + rnd() * 0.05), { freq: f, to: up ? f * 1.4 : f * 0.7, dur: 0.05 + rnd() * 0.05, gain: 0.05 + rnd() * 0.05, attack: 0.005, decay: 0.03, vib: 30, vibDepth: 0.03 });
    }
  }
  return scaleL(reverb(out, { mix: 0.2, size: 0.6, tailSec: 0.5 }).subarray(0, Math.round(sec * RATE)) as Buf, level);
}

function crow(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.12, rnd)) {
    const caws = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < caws; k++) {
      const tmp = bufOf(0.4);
      tone(tmp, 0, { freq: 520, to: 430, dur: 0.3, wave: "saw", gain: 0.2, attack: 0.02, decay: 0.12 });
      noise(tmp, 0, { dur: 0.3, gain: 0.08, decay: 0.12, filter: "bandpass", f: 1500, q: 2 }, rnd);
      new Biquad("bandpass", 1300, 1.2).apply(tmp);
      mixInto(out, tmp, t + k * 0.42, 0.6);
    }
  }
  return scaleL(out, level);
}

/** a babble of `voices` people talking: band-passed noise opened and closed at syllable rate */
function babble(sec: number, rnd: () => number, level: number, voices: number, formant: number, rate: number): Buf {
  const out = bufOf(sec);
  for (let v = 0; v < voices; v++) {
    const p = pinkNoise(rnd);
    const f1 = new Biquad("bandpass", formant * (0.7 + rnd() * 0.6), 3), f2 = new Biquad("bandpass", formant * (2.2 + rnd() * 0.8), 4);
    const talk = wander(rnd, 2 + rnd() * 3);
    const syl = rate * (0.8 + rnd() * 0.4), ph = rnd();
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE;
      // turns: each voice talks for a while, then pauses
      const on = talk() > 0.45 ? 1 : 0.15;
      const s = Math.max(0, Math.sin(2 * Math.PI * (syl * t + ph)));
      const x = p();
      out[i] += (f1.run(x) + 0.5 * f2.run(x)) * s * s * on * 0.5;
    }
  }
  return scaleL(lowpass(highpass(out, 150), 3500), level / Math.sqrt(voices));
}

function traffic(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  // the city's low roar and a passing engine now and then
  const b = brownNoise(rnd), lp = new Biquad("lowpass", 260, 0.7), sw = wander(rnd, 4);
  for (let i = 0; i < out.length; i++) out[i] = lp.run(b()) * 0.5 * (0.6 + 0.6 * sw());
  for (const t of events(sec, 0.25, rnd)) noise(out, t, { dur: 3, gain: 0.25, attack: 1.2, decay: 0.7, filter: "bandpass", f: 300, fTo: 180, q: 1.2, pink: true }, rnd);
  for (const t of events(sec, 0.15, rnd)) {
    // a CNG auto's two-stroke putter going past
    const f = 28 + rnd() * 10;
    tone(out, t, { freq: f, dur: 2.5, wave: "square", gain: 0.06, attack: 0.8, decay: 0.8, hold: true, cutoff: 400 });
  }
  return scaleL(out, level);
}

function horns(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.35, rnd)) {
    const f = 330 + rnd() * 250, d = 0.15 + rnd() * 0.5, toots = rnd() < 0.4 ? 2 : 1;
    for (let k = 0; k < toots; k++) {
      tone(out, t + k * (d + 0.08), { freq: f, dur: d, wave: "square", gain: 0.06, attack: 0.01, decay: 0.05, hold: true, cutoff: 2200 });
      tone(out, t + k * (d + 0.08), { freq: f * 1.26, dur: d, wave: "saw", gain: 0.04, attack: 0.01, decay: 0.05, hold: true, cutoff: 2200 });
    }
  }
  // horns are in the distance: a little room and no low end
  return scaleL(highpass(reverb(out, { mix: 0.3, size: 0.7, tailSec: 0 }), 250), level);
}

function rickshawBells(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.3, rnd)) {
    // tring-tring: a quick trill of a small bell
    const f = 2300 + rnd() * 900, n = 3 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) bell(out, t + k * 0.055, f, 0.35, 0.05 * (k === 0 ? 1 : 0.7), BELL);
  }
  return scaleL(out, level);
}

function sea(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  const p = pinkNoise(rnd), lp = new Biquad("lowpass", 900, 0.6);
  let t = 0;
  const swells: { at: number; len: number }[] = [];
  while (t < sec + 8) { const len = 5 + rnd() * 4; swells.push({ at: t, len }); t += len * (0.7 + rnd() * 0.3); }
  for (let i = 0; i < out.length; i++) {
    const s = i / RATE;
    let e = 0.12;
    for (const w of swells) { const u = (s - w.at) / w.len; if (u > 0 && u < 1) e += Math.pow(Math.sin(Math.PI * u), 3) * (u > 0.4 ? 1.1 : 0.7); }
    lp.set(500 + 1800 * Math.min(1, e), 0.6);
    out[i] = lp.run(p()) * e * 0.8;
  }
  return scaleL(out, level);
}

function river(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  const p = pinkNoise(rnd), bp = new Biquad("bandpass", 700, 0.6), sw = wander(rnd, 2);
  for (let i = 0; i < out.length; i++) out[i] = bp.run(p()) * 0.3 * (0.6 + 0.5 * sw());
  // lapping: small bubbly blips
  for (const t of events(sec, 6, rnd)) tone(out, t, { freq: 400 + rnd() * 600, to: 900 + rnd() * 900, dur: 0.04, gain: 0.03, decay: 0.015 });
  return scaleL(out, level);
}

function wind(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  const p = pinkNoise(rnd), bp = new Biquad("bandpass", 500, 0.9), gust = wander(rnd, 2.5), pitch = wander(rnd, 3.5);
  for (let i = 0; i < out.length; i++) {
    if ((i & 63) === 0) bp.set(250 + 700 * pitch(), 1.2);
    const g = gust();
    out[i] = bp.run(p()) * (0.25 + 0.9 * g * g);
  }
  return scaleL(out, level);
}

function fan(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  // a ceiling fan: mains hum, the motor's harmonics and air beaten at blade rate
  tone(out, 0, { freq: 100, dur: sec, gain: 0.05, attack: 0.5, decay: 0.5, hold: true });
  tone(out, 0, { freq: 150, dur: sec, gain: 0.02, attack: 0.5, decay: 0.5, hold: true });
  const p = pinkNoise(rnd), lp = new Biquad("lowpass", 700, 0.7);
  const blade = 4.5 + rnd();
  for (let i = 0; i < out.length; i++) out[i] += lp.run(p()) * 0.25 * (0.75 + 0.25 * Math.sin((2 * Math.PI * blade * i) / RATE));
  return scaleL(out, level);
}

function acHum(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  const b = brownNoise(rnd), lp = new Biquad("lowpass", 500, 0.7), p = pinkNoise(rnd), hp = new Biquad("highpass", 2000, 0.7);
  for (let i = 0; i < out.length; i++) out[i] = lp.run(b()) * 0.35 + hp.run(p()) * 0.03;
  tone(out, 0, { freq: 120, dur: sec, gain: 0.015, attack: 0.5, decay: 0.5, hold: true });
  return scaleL(out, level);
}

function typing(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  let t = rnd() * 2;
  while (t < sec) {
    // a burst of keys, then a pause to think
    const keys = 4 + Math.floor(rnd() * 18);
    for (let k = 0; k < keys && t < sec; k++) { noise(out, t, { dur: 0.02, gain: 0.1 + rnd() * 0.08, decay: 0.004, filter: "bandpass", f: 2500 + rnd() * 2000, q: 2 }, rnd); t += 0.08 + rnd() * 0.12; }
    t += 0.8 + rnd() * 3;
  }
  return scaleL(out, level);
}

function room(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  const p = pinkNoise(rnd), lp = new Biquad("lowpass", 1200, 0.7), hp = new Biquad("highpass", 80, 0.7);
  for (let i = 0; i < out.length; i++) out[i] = hp.run(lp.run(p())) * 0.08;
  return scaleL(out, level);
}

function dogs(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.06, rnd)) {
    const barks = 1 + Math.floor(rnd() * 4), f = 380 + rnd() * 250;
    for (let k = 0; k < barks; k++) {
      const tmp = bufOf(0.3);
      tone(tmp, 0, { freq: f, to: f * 0.7, dur: 0.16, wave: "saw", gain: 0.25, attack: 0.008, decay: 0.05 });
      noise(tmp, 0, { dur: 0.16, gain: 0.15, decay: 0.05, filter: "bandpass", f: 1100, q: 1.5 }, rnd);
      new Biquad("bandpass", 900, 1).apply(tmp);
      mixInto(out, tmp, t + k * (0.25 + rnd() * 0.15), 0.6);
    }
  }
  // far away: dull and roomy
  return scaleL(lowpass(reverb(out, { mix: 0.45, size: 0.8, tailSec: 0 }), 1800), level);
}

function owl(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.08, rnd)) {
    const f = 360 + rnd() * 60;
    tone(out, t, { freq: f, to: f * 0.92, dur: 0.35, gain: 0.12, attack: 0.05, decay: 0.12, hold: true });
    tone(out, t + 0.6, { freq: f * 1.02, to: f * 0.88, dur: 0.7, gain: 0.12, attack: 0.08, decay: 0.3, hold: true, vib: 7, vibDepth: 0.01 });
  }
  return scaleL(reverb(out, { mix: 0.35, size: 0.8, tailSec: 0 }), level);
}

function insects(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  // cicadas and the jungle's insect wall: high noise buzzing at 30-60 Hz, swelling in and out
  for (let v = 0; v < 3; v++) {
    const p = pinkNoise(rnd), bp = new Biquad("bandpass", 4500 + rnd() * 3000, 4), sw = wander(rnd, 3 + rnd() * 4);
    const buzz = 30 + rnd() * 30;
    for (let i = 0; i < out.length; i++) out[i] += bp.run(p()) * (0.5 + 0.5 * Math.sin((2 * Math.PI * buzz * i) / RATE)) * sw() * 0.5;
  }
  return scaleL(out, level);
}

function thunder(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.07, rnd)) {
    noise(out, t, { dur: 4, gain: 0.7, attack: 0.05, decay: 1.2, filter: "lowpass", f: 900, fTo: 120, pink: true }, rnd);
    for (let k = 0; k < 5; k++) noise(out, t + rnd() * 1.5, { dur: 0.6, gain: 0.3, decay: 0.2, filter: "lowpass", f: 400, pink: true }, rnd);
  }
  return scaleL(out, level);
}

function chalk(sec: number, rnd: () => number, level: number): Buf {
  const out = bufOf(sec);
  for (const t of events(sec, 0.2, rnd)) {
    const strokes = 2 + Math.floor(rnd() * 5);
    for (let k = 0; k < strokes; k++) noise(out, t + k * 0.25, { dur: 0.18, gain: 0.08, attack: 0.01, decay: 0.08, hold: true, filter: "bandpass", f: 3500, q: 3 }, rnd);
  }
  return scaleL(out, level);
}

function storm(sec: number, rnd: () => number, level: number): Buf {
  const a = rain(sec, rnd, 1, "leaves"), w = wind(sec, rnd, 0.8), th = thunder(sec, rnd, 0.9);
  for (let i = 0; i < a.length; i++) a[i] += w[i] + th[i];
  return scaleL(a, level);
}

const scaleL = (b: Buf, level: number): Buf => { const k = clamp(fin(level, 1), 0, 4); if (k !== 1) for (let i = 0; i < b.length; i++) b[i] *= k; return b; };

const GENS: Record<TextureId, Gen> = {
  rain_tin: (s, r, l) => rain(s, r, l, "tin"), rain_leaves: (s, r, l) => rain(s, r, l, "leaves"), rain_light: (s, r, l) => rain(s, r, l, "light"), storm,
  crickets, frogs, birds, crow,
  murmur: (s, r, l) => babble(s, r, l, 10, 500, 4.5), kids: (s, r, l) => babble(s, r, l, 12, 800, 5.5),
  traffic, horns, rickshaw_bells: rickshawBells, sea, river, wind, fan, ac_hum: acHum, typing, room, dogs, owl, insects, thunder, chalk,
};

export const isTexture = (v: unknown): v is TextureId => typeof v === "string" && (TEXTURES as readonly string[]).includes(v);

/** One texture, `sec` long. An unknown id gives room tone rather than throwing (a bed is never silent by mistake). */
export function texture(id: string, sec: number, seed: number, level = 1): Buf {
  const gen = isTexture(id) ? GENS[id] : GENS.room;
  const len = clamp(fin(sec, 10), 0.1, 300);
  const out = gen(len, seeded(seed), level);
  // reverb tails can lengthen a buffer: every texture comes back exactly `sec` long
  const n = Math.round(len * RATE);
  if (out.length === n) return out;
  const fixed = new Float32Array(n);
  fixed.set(out.subarray(0, n));
  return fixed;
}
