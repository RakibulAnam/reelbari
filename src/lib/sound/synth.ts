import type { SoundCue, SoundLayer } from "../../remotion/schema";

/**
 * A tiny synthesiser for the sound effects the analysis designs. A sound is 1-4 layers; each layer is a
 * source (noise or a tone), a pitch sweep, a filter, a volume envelope, an optional wobble and repeats.
 * Thunder, wind, rain, a door creak, footsteps, a heartbeat, a whoosh, a bell, a phone buzz, a magic
 * shimmer: all come out of the same few knobs, so no sound library is needed and nothing is hard-coded.
 * Pure and deterministic (the same recipe gives the same file).
 */
export const RATE = 24000;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) / 4294967296) * 2 - 1;
  };
}

/** RBJ biquad coefficients. */
function biquad(kind: SoundLayer["filter"], cutoff: number) {
  if (kind === "none") return null;
  const w = (2 * Math.PI * Math.min(cutoff, RATE * 0.45)) / RATE;
  const q = kind === "bandpass" ? 2.2 : 0.8;
  const a = Math.sin(w) / (2 * q), c = Math.cos(w);
  let b0, b1, b2;
  if (kind === "lowpass") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; }
  else if (kind === "highpass") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
  else { b0 = a; b1 = 0; b2 = -a; }
  const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

const layerLength = (l: SoundLayer) => l.delay + (l.repeat - 1) * l.gap + l.attack + l.decay;

function renderLayer(l: SoundLayer, out: Float32Array, seed: number) {
  const noise = rng(seed);
  const f = biquad(l.filter, l.cutoff);
  const one = l.attack + l.decay;
  for (let r = 0; r < Math.round(l.repeat); r++) {
    const start = Math.round((l.delay + r * l.gap) * RATE);
    const n = Math.round(one * RATE);
    let phase = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / RATE;
      const u = Math.min(1, t / Math.max(0.001, one));
      // pitch glides from `from` to `to` (exponentially, as ears hear it); a wobble bends it (vibrato)
      let freq = l.from * Math.pow(l.to / l.from, u);
      if (l.source !== "noise" && l.wobble) freq *= 1 + l.depth * 0.08 * Math.sin(2 * Math.PI * l.wobble * t);
      phase += freq / RATE;
      const p = phase % 1;
      let v: number;
      switch (l.source) {
        case "sine": v = Math.sin(2 * Math.PI * p); break;
        case "square": v = p < 0.5 ? 0.7 : -0.7; break;
        case "saw": v = 2 * p - 1; break;
        case "triangle": v = 1 - 4 * Math.abs(p - 0.5); break;
        default: v = noise();
      }
      if (f) {
        const y = f.b0 * v + f.b1 * x1 + f.b2 * x2 - f.a1 * y1 - f.a2 * y2;
        x2 = x1; x1 = v; y2 = y1; y1 = y; v = y;
      }
      // envelope: rise over `attack`, then fall away over `decay`; noise wobble is a tremolo
      let env = t < l.attack ? t / Math.max(0.001, l.attack) : Math.exp((-5 * (t - l.attack)) / Math.max(0.02, l.decay));
      if (l.source === "noise" && l.wobble) env *= 1 - l.depth * (0.5 + 0.5 * Math.sin(2 * Math.PI * l.wobble * t));
      out[start + i] += v * env * l.volume;
    }
  }
}

/** The cue's samples at RATE, mono, peak-normalised to stay below clipping. */
export function synthCue(cue: Pick<SoundCue, "layers" | "volume" | "name">): Float32Array {
  const seconds = Math.min(8, Math.max(0.1, ...cue.layers.map(layerLength)) + 0.05);
  const out = new Float32Array(Math.round(seconds * RATE));
  cue.layers.forEach((l, i) => renderLayer(l, out, 1000 + i * 7919 + cue.name.length));
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const k = peak > 0 ? (0.9 / peak) * Math.min(1, Math.max(0.05, cue.volume)) : 0;
  for (let i = 0; i < out.length; i++) out[i] *= k;
  // a 5 ms fade at both ends so nothing clicks
  const fade = Math.round(RATE * 0.005);
  for (let i = 0; i < fade && i < out.length; i++) { out[i] *= i / fade; out[out.length - 1 - i] *= i / fade; }
  return out;
}

/** 16-bit PCM WAV. */
export function toWav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** A stable name for a cue's file: the same recipe is synthesised and stored once. */
export function cueKey(cue: Pick<SoundCue, "layers" | "volume" | "name">): string {
  const s = JSON.stringify([cue.layers, cue.volume]);
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}
