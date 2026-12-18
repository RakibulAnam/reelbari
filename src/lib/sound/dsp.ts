/**
 * The sound kit's building blocks (MASTER §1.7.10, 07 §6.6): seeded noise, filters, envelopes, a small reverb,
 * loudness measurement and a WAV encoder. Everything here is pure and deterministic: the same inputs give the
 * same samples on every machine, so a sound's file name can be a hash of its recipe and is rendered once.
 *
 * No Node or browser APIs are used (the WAV encoder writes a Uint8Array), so the library runs in a server route,
 * a script, or a worker alike. Nothing here throws on odd numbers: lengths are clamped, NaN becomes silence.
 */

/** One sample rate for the whole kit: plenty for phone speakers, and a minute of mono is under 4 MB. */
export const RATE = 32000;

export type Buf = Float32Array;

/** A finite number, or the fallback (NaN and Infinity never reach a sample buffer). */
export const fin = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, fin(v, lo)));
export const dbToGain = (db: number) => Math.pow(10, fin(db) / 20);
export const gainToDb = (g: number) => (g > 1e-9 ? 20 * Math.log10(g) : -180);

/** A fresh buffer `sec` long (at most 5 minutes, so a bad length cannot exhaust memory). */
export const bufOf = (sec: number, rate = RATE): Buf => new Float32Array(Math.max(1, Math.round(clamp(sec, 0, 300) * rate)));

/** FNV-1a over a string: stable 32-bit seeds and file keys. */
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32: a seeded random stream in [0, 1). */
export function seeded(seed: number): () => number {
  let a = (fin(seed) >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────── filters ─────────────
/** An RBJ biquad. Coefficients can be changed while it runs (filter sweeps), the state is kept. */
export class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  constructor(public readonly kind: "lowpass" | "highpass" | "bandpass" | "peak" | "highshelf" | "lowshelf", f: number, q = 0.707, gainDb = 0, private rate = RATE) {
    this.set(f, q, gainDb);
  }
  set(f: number, q = 0.707, gainDb = 0): this {
    const w = (2 * Math.PI * clamp(f, 10, this.rate * 0.45)) / this.rate;
    const cw = Math.cos(w), sw = Math.sin(w);
    const Q = clamp(q, 0.05, 40);
    const alpha = sw / (2 * Q);
    const A = Math.pow(10, fin(gainDb) / 40);
    let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
    switch (this.kind) {
      case "lowpass": b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case "highpass": b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case "bandpass": b0 = alpha; b1 = 0; b2 = -alpha; a0 = 1 + alpha; a1 = -2 * cw; a2 = 1 - alpha; break;
      case "peak": b0 = 1 + alpha * A; b1 = -2 * cw; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cw; a2 = 1 - alpha / A; break;
      case "highshelf": case "lowshelf": {
        const s = this.kind === "highshelf" ? 1 : -1;
        const r = 2 * Math.sqrt(A) * alpha;
        b0 = A * (A + 1 + s * (A - 1) * cw + r); b1 = -2 * s * A * (A - 1 + s * (A + 1) * cw); b2 = A * (A + 1 + s * (A - 1) * cw - r);
        a0 = A + 1 - s * (A - 1) * cw + r; a1 = 2 * s * (A - 1 - s * (A + 1) * cw); a2 = A + 1 - s * (A - 1) * cw - r;
        break;
      }
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
    return this;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1;
    // denormals and blow-ups end as silence rather than NaN poisoning the mix
    this.y1 = Number.isFinite(y) && Math.abs(y) > 1e-20 ? y : 0;
    return this.y1;
  }
  /** filters a whole buffer in place */
  apply(buf: Buf): Buf { for (let i = 0; i < buf.length; i++) buf[i] = this.run(buf[i]); return buf; }
}

/** Pink-ish noise (Paul Kellet's economy filter): softer than white, the base of wind, sea and murmur. */
export function pinkNoise(rnd: () => number): () => number {
  let b0 = 0, b1 = 0, b2 = 0;
  return () => {
    const w = rnd() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
    return (b0 + b1 + b2 + w * 0.1848) * 0.2;
  };
}
/** Brown noise: a random walk, for rumble (traffic, distant surf, a sub boom's tail). */
export function brownNoise(rnd: () => number): () => number {
  let last = 0;
  return () => { last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02; return last * 3.5; };
}

/** A slow random wander in [0, 1] (wind gusts, crowd swell): smoothed steps every `period` seconds. */
export function wander(rnd: () => number, periodSec: number, rate = RATE): () => number {
  const step = Math.max(1, Math.round(clamp(periodSec, 0.01, 60) * rate));
  let a = rnd(), b = rnd(), i = 0;
  return () => {
    if (i >= step) { i = 0; a = b; b = rnd(); }
    const u = i++ / step;
    const s = u * u * (3 - 2 * u);
    return a + (b - a) * s;
  };
}

// ───────────── mixing ─────────────
/** Adds `src` into `dst` starting at second `at`, scaled by `gain`. Parts past the end are dropped. */
export function mixInto(dst: Buf, src: Buf, at: number, gain = 1, rate = RATE): void {
  const o = Math.round(fin(at) * rate);
  const g = fin(gain);
  for (let i = Math.max(0, -o); i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * g;
}
export const scale = (buf: Buf, g: number): Buf => { const k = fin(g); for (let i = 0; i < buf.length; i++) buf[i] *= k; return buf; };

/** Linear fades at both ends, so no sound starts or stops with a click. */
export function fadeEdges(buf: Buf, inSec = 0.005, outSec = 0.005, rate = RATE): Buf {
  const fi = Math.min(buf.length, Math.round(clamp(inSec, 0, 60) * rate));
  const fo = Math.min(buf.length, Math.round(clamp(outSec, 0, 60) * rate));
  for (let i = 0; i < fi; i++) buf[i] *= i / fi;
  for (let i = 0; i < fo; i++) buf[buf.length - 1 - i] *= i / fo;
  return buf;
}

/**
 * Makes a buffer loop without a seam: its last `xfadeSec` is crossfaded (equal power) into its first, and the
 * result is that much shorter. Played end to start, the join is the same sound continuing.
 */
export function loopify(buf: Buf, xfadeSec = 1.5, rate = RATE): Buf {
  const n = Math.min(Math.round(clamp(xfadeSec, 0, 30) * rate), Math.floor(buf.length / 3));
  if (n < 2) return buf;
  const out = buf.slice(0, buf.length - n);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    out[i] = buf[i] * Math.sin((u * Math.PI) / 2) + buf[buf.length - n + i] * Math.cos((u * Math.PI) / 2);
  }
  return out;
}

export function peakOf(buf: Buf): number { let p = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > p) p = a; } return p; }
export function rmsOf(buf: Buf): number { let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; return buf.length ? Math.sqrt(s / buf.length) : 0; }

/**
 * Integrated loudness in LUFS, after ITU BS.1770 (K-weighting, 400 ms blocks, absolute and relative gates).
 * Mono, so it reads the same number a meter would for a centred mono track. Silence returns -70.
 */
export function lufs(buf: Buf, rate = RATE): number {
  const shelf = new Biquad("highshelf", 1681.97, 0.7072, 3.99984, rate);
  const hp = new Biquad("highpass", 38.1355, 0.5003, 0, rate);
  const block = Math.round(0.4 * rate), hop = Math.round(0.1 * rate);
  if (buf.length < block) {
    let s = 0; for (let i = 0; i < buf.length; i++) { const k = hp.run(shelf.run(buf[i])); s += k * k; }
    const ms = buf.length ? s / buf.length : 0;
    return ms > 0 ? Math.max(-70, -0.691 + 10 * Math.log10(ms)) : -70;
  }
  const k = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) k[i] = hp.run(shelf.run(buf[i]));
  const blocks: number[] = [];
  for (let s = 0; s + block <= k.length; s += hop) {
    let e = 0; for (let i = s; i < s + block; i++) e += k[i] * k[i];
    blocks.push(e / block);
  }
  const L = (ms: number) => -0.691 + 10 * Math.log10(ms);
  const abs = blocks.filter((ms) => ms > 0 && L(ms) > -70);
  if (!abs.length) return -70;
  const rel = L(abs.reduce((a, b) => a + b, 0) / abs.length) - 10;
  const gated = abs.filter((ms) => L(ms) > rel);
  return gated.length ? L(gated.reduce((a, b) => a + b, 0) / gated.length) : -70;
}

/**
 * A gentle limiter: anything above `ceiling` is bent smoothly under it (tanh knee) instead of clipping. Used after
 * a loudness gain so a hot transient cannot pass the ceiling (07 §6.6: -1 dBTP).
 */
export function softLimit(buf: Buf, ceiling = dbToGain(-1)): Buf {
  const c = clamp(ceiling, 0.01, 1);
  const knee = c * 0.8;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    const a = Math.abs(x);
    if (!Number.isFinite(x)) { buf[i] = 0; continue; }
    if (a > knee) buf[i] = Math.sign(x) * (knee + (c - knee) * Math.tanh((a - knee) / (c - knee)));
  }
  return buf;
}

/** Scales a buffer to a loudness (LUFS), then limits its peaks to the ceiling (dBFS). Silence stays silent. */
export function toLoudness(buf: Buf, targetLufs: number, ceilingDb = -1, rate = RATE): Buf {
  const now = lufs(buf, rate);
  if (now <= -69) return buf;
  scale(buf, dbToGain(clamp(targetLufs, -60, 0) - now));
  return softLimit(buf, dbToGain(ceilingDb));
}
/** Scales a buffer so its peak sits at `peakDb` dBFS (short one-shots, where loudness gating says little). */
export function toPeak(buf: Buf, peakDb = -1): Buf {
  const p = peakOf(buf);
  return p > 1e-6 ? scale(buf, dbToGain(peakDb) / p) : buf;
}

/** Removes rumble below `hz` (07 §6.6: high-pass everything at ~100 Hz except impacts). */
export const highpass = (buf: Buf, hz: number, rate = RATE): Buf => new Biquad("highpass", hz, 0.707, 0, rate).apply(buf);
export const lowpass = (buf: Buf, hz: number, rate = RATE): Buf => new Biquad("lowpass", hz, 0.707, 0, rate).apply(buf);

/**
 * A small Schroeder reverb (four combs, two all-passes): room for a bell, a hall for a gong, a canopy for a
 * jungle. `size` 0..1 scales the delay lengths; `mix` is the wet share. Returns a new, longer buffer (the tail).
 */
export function reverb(buf: Buf, { mix = 0.25, size = 0.5, damp = 0.4, tailSec = 1.2 }: { mix?: number; size?: number; damp?: number; tailSec?: number } = {}, rate = RATE): Buf {
  const out = new Float32Array(buf.length + Math.round(clamp(tailSec, 0, 8) * rate));
  out.set(buf);
  const k = 0.5 + clamp(size, 0, 1);
  const combs = [1116, 1188, 1277, 1356].map((d) => ({ line: new Float32Array(Math.max(8, Math.round(d * k * rate / 44100))), i: 0, lp: 0 }));
  const aps = [556, 341].map((d) => ({ line: new Float32Array(Math.max(8, Math.round(d * rate / 44100))), i: 0 }));
  const fb = 0.7 + 0.25 * clamp(size, 0, 1), dmp = clamp(damp, 0, 0.95), wet = clamp(mix, 0, 1);
  for (let n = 0; n < out.length; n++) {
    const x = out[n] * 0.25;
    let y = 0;
    for (const c of combs) {
      const d = c.line[c.i];
      c.lp = d * (1 - dmp) + c.lp * dmp;
      c.line[c.i] = x + c.lp * fb;
      c.i = (c.i + 1) % c.line.length;
      y += d;
    }
    for (const a of aps) {
      const d = a.line[a.i];
      const v = -y * 0.5 + d;
      a.line[a.i] = y + d * 0.5;
      a.i = (a.i + 1) % a.line.length;
      y = v;
    }
    out[n] = out[n] * (1 - wet) + y * wet;
  }
  return out;
}

/** A stable fingerprint of the samples as 16-bit PCM (what the file would hold): proves determinism in checks. */
export function fingerprint(buf: Buf): string {
  let h = 2166136261;
  for (let i = 0; i < buf.length; i++) {
    const v = Math.round(clamp(buf[i], -1, 1) * 32767) & 0xffff;
    h = Math.imul(h ^ (v & 0xff), 16777619);
    h = Math.imul(h ^ (v >> 8), 16777619);
  }
  return (h >>> 0).toString(36) + ":" + buf.length;
}

/** 16-bit PCM mono WAV bytes. Works anywhere (no Node Buffer). */
export function toWav(buf: Buf, rate = RATE): Uint8Array {
  const out = new Uint8Array(44 + buf.length * 2);
  const v = new DataView(out.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  w(0, "RIFF"); v.setUint32(4, 36 + buf.length * 2, true); w(8, "WAVE");
  w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, buf.length * 2, true);
  for (let i = 0; i < buf.length; i++) v.setInt16(44 + i * 2, Math.round(clamp(buf[i], -1, 1) * 32767), true);
  return out;
}

/** Reads a 16-bit PCM mono/stereo WAV back to samples (stereo is folded to mono). Undefined when it is not one. */
export function fromWav(bytes: Uint8Array): { samples: Buf; rate: number } | undefined {
  try {
    if (bytes.length < 44) return undefined;
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const tag = (o: number) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    if (tag(0) !== "RIFF" || tag(8) !== "WAVE") return undefined;
    let o = 12, rate = 0, ch = 1, bits = 16;
    while (o + 8 <= bytes.length) {
      const id = tag(o), size = v.getUint32(o + 4, true);
      if (id === "fmt ") { ch = v.getUint16(o + 10, true); rate = v.getUint32(o + 12, true); bits = v.getUint16(o + 22, true); }
      if (id === "data") {
        if (bits !== 16 || !rate || ch < 1) return undefined;
        const n = Math.floor(Math.min(size, bytes.length - o - 8) / (2 * ch));
        const s = new Float32Array(n);
        for (let i = 0; i < n; i++) { let a = 0; for (let c = 0; c < ch; c++) a += v.getInt16(o + 8 + (i * ch + c) * 2, true); s[i] = a / ch / 32768; }
        return { samples: s, rate };
      }
      o += 8 + size + (size & 1);
    }
    return undefined;
  } catch { return undefined; }
}
