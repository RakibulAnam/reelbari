import { Biquad, RATE, bufOf, clamp, fadeEdges, fin, highpass, reverb, seeded, toPeak, type Buf } from "./dsp";
import { styleSfx } from "./styles";
import { texture, type TextureId } from "./textures";
import { BELL, GONG, bell, fm, membrane, noise, tone } from "./voices";

/**
 * The procedural SFX library (MASTER §2.7 SFX P0, 07 §6.1 and §6.4, item 11): every effect is a recipe of the
 * voices in voices.ts, so there is no licence to track and no file to download. A recipe takes a seed (variation:
 * no two footsteps are the same), a `strength` 0..1 (a tap and a slam are one recipe) and, for some, a `variant`
 * (the surface under a footstep, the register of a sting). Long effects (rain, a crowd) take `seconds`.
 *
 * One-shots come back peak-normalised: impacts from -14 dBFS (strength 0) to -1 dBFS (strength 1), everything
 * else at -3 dBFS, so the mixer's gains mean the same thing for every sound.
 */

export type SfxOpts = { seed?: number; strength?: number; variant?: string; seconds?: number };
export type SfxDef = {
  id: string;
  name: { en: string; bn?: string };
  /** what kind of sound it is (the catalogue's family) */
  family: "impact" | "body" | "household" | "tech" | "vehicle" | "nature" | "weather" | "comic" | "sting" | "ui" | "horror" | "crowd";
  tags: string[];
  says: string;
  /** variants it understands, the first is the default */
  variants?: readonly string[];
  /** a long effect: `seconds` sets its length */
  long?: boolean;
  render: (o: Required<Pick<SfxOpts, "seed" | "strength">> & SfxOpts, rnd: () => number) => Buf;
};

export const SURFACES = ["dirt", "tile", "wood", "wet", "grass", "chappal", "heels", "metal"] as const;
export type Surface = (typeof SURFACES)[number];
export const STING_KINDS = ["chime", "boing", "riser", "brass_hit", "low_bell", "dun_dun"] as const;

// ───────────── the recipes ─────────────
function impact(s: number, rnd: () => number): Buf {
  const out = bufOf(0.3 + s * 1.2);
  // the body of a hit: a falling membrane, deeper and longer as it gets harder
  membrane(out, 0, 140 - s * 60, 40 + (1 - s) * 30, 0.15 + s * 0.5, 0.9, rnd, 0.2 + s * 0.4);
  // the crack on top
  noise(out, 0, { dur: 0.08 + s * 0.1, gain: 0.4 + s * 0.4, decay: 0.012 + s * 0.02, filter: "bandpass", f: 1800 - s * 900, q: 0.9 }, rnd);
  if (s > 0.6) {
    // a heavy hit: a sub drop and a little debris
    tone(out, 0, { freq: 70, to: 32, dur: 0.9, gain: 0.6 * s, attack: 0.004, decay: 0.3 });
    for (let k = 0; k < 6; k++) noise(out, 0.05 + rnd() * 0.4, { dur: 0.03, gain: 0.08, decay: 0.008, filter: "bandpass", f: 2000 + rnd() * 3000, q: 3 }, rnd);
  }
  return out;
}

function footsteps(surface: Surface, steps: number, s: number, rnd: () => number): Buf {
  const gap = surface === "heels" ? 0.34 : surface === "chappal" ? 0.42 : 0.46;
  const out = bufOf(steps * gap + 0.4);
  for (let k = 0; k < steps; k++) {
    const t = k * gap * (0.95 + rnd() * 0.1), g = (0.6 + 0.4 * s) * (0.85 + rnd() * 0.3);
    switch (surface) {
      case "tile": noise(out, t, { dur: 0.06, gain: g, decay: 0.012, filter: "bandpass", f: 2200, q: 1.4 }, rnd); membrane(out, t, 180, 120, 0.06, g * 0.4, rnd, 0.1); break;
      case "wood": membrane(out, t, 220, 150, 0.12, g * 0.8, rnd, 0.3); noise(out, t, { dur: 0.08, gain: g * 0.3, decay: 0.02, filter: "bandpass", f: 900, q: 2 }, rnd); break;
      case "wet": noise(out, t, { dur: 0.16, gain: g * 0.6, decay: 0.05, filter: "bandpass", f: 1400, fTo: 2600, q: 1.2 }, rnd); tone(out, t + 0.02, { freq: 600, to: 1400, dur: 0.05, gain: g * 0.08, decay: 0.02 }); break;
      case "grass": noise(out, t, { dur: 0.18, gain: g * 0.5, attack: 0.02, decay: 0.06, filter: "highpass", f: 2500 }, rnd); break;
      case "chappal":
        // the sandal slaps the heel after the foot lands: two snaps
        noise(out, t, { dur: 0.05, gain: g * 0.5, decay: 0.012, filter: "bandpass", f: 1200, q: 1 }, rnd);
        noise(out, t + 0.09, { dur: 0.04, gain: g, decay: 0.006, filter: "bandpass", f: 2400, q: 1.6 }, rnd); break;
      case "heels": noise(out, t, { dur: 0.05, gain: g, decay: 0.008, filter: "bandpass", f: 3200, q: 3 }, rnd); tone(out, t, { freq: 2400, dur: 0.05, gain: g * 0.1, decay: 0.015 }); break;
      case "metal": bell(out, t, 900 + rnd() * 200, 0.4, g * 0.25, BELL); membrane(out, t, 160, 100, 0.08, g * 0.5, rnd, 0.3); break;
      default: noise(out, t, { dur: 0.12, gain: g * 0.8, decay: 0.03, filter: "lowpass", f: 900, pink: true }, rnd); noise(out, t, { dur: 0.08, gain: g * 0.2, decay: 0.02, filter: "highpass", f: 3000 }, rnd);
    }
  }
  return out;
}

function creak(dur: number, rnd: () => number): Buf {
  const out = bufOf(dur + 0.1);
  // a friction squeal: a stick-slip pulse train whose rate wanders, through a wooden resonance
  let t = 0;
  const f0 = 90 + rnd() * 60;
  while (t < dur) {
    const u = t / dur;
    const f = f0 * (1 + 0.6 * Math.sin(Math.PI * u * (1.5 + rnd() * 0.2)));
    noise(out, t, { dur: 0.004, gain: 0.8, decay: 0.002 }, rnd);
    t += 1 / f;
  }
  const a = new Biquad("bandpass", 700, 6), b = new Biquad("bandpass", 1500, 8);
  const res = new Float32Array(out.length);
  for (let i = 0; i < out.length; i++) res[i] = a.run(out[i]) + 0.6 * b.run(out[i]);
  return fadeEdges(res, 0.05, 0.1);
}

function phoneRing(rnd: () => number): Buf {
  // a generic two-tone trill (never a trademarked tune, 07 §6.1)
  const out = bufOf(2.2);
  for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) fm(out, r * 1.1 + k * 0.05, { freq: k % 2 ? 1320 : 1100, ratio: 2, index: 1.2, dur: 0.05, gain: 0.4, attack: 0.002, decay: 0.03, hold: true });
  void rnd;
  return out;
}

function slideWhistle(up: boolean): Buf {
  const out = bufOf(0.9);
  tone(out, 0, { freq: up ? 500 : 1800, to: up ? 1800 : 450, dur: 0.8, gain: 0.6, attack: 0.03, decay: 0.15, hold: true, vib: 6, vibDepth: 0.012 });
  tone(out, 0, { freq: up ? 1000 : 3600, to: up ? 3600 : 900, dur: 0.8, gain: 0.08, attack: 0.03, decay: 0.15, hold: true });
  return out;
}

function riser(sec: number, rnd: () => number): Buf {
  const out = bufOf(sec + 0.1);
  noise(out, 0, { dur: sec, gain: 0.6, attack: sec * 0.95, decay: 0.05, hold: true, filter: "bandpass", f: 300, fTo: 6000, q: 1.4 }, rnd);
  tone(out, 0, { freq: 110, to: 440, dur: sec, wave: "saw", gain: 0.15, attack: sec * 0.9, decay: 0.05, hold: true, cutoff: 3000 });
  return out;
}

function sting(kind: string, rnd: () => number): Buf {
  switch (kind) {
    case "boing": return boing();
    case "riser": return riser(1.6, rnd);
    case "brass_hit": {
      const out = bufOf(1.4);
      for (const f of [196, 247, 294, 392]) fm(out, 0, { freq: f, ratio: 1, index: 3.5, indexDecay: 0.25, dur: 1.2, gain: 0.2, attack: 0.02, decay: 0.35, hold: true });
      membrane(out, 0, 120, 50, 0.5, 0.6, rnd, 0.3);
      return reverb(out, { mix: 0.25, size: 0.7, tailSec: 0.6 });
    }
    case "low_bell": { const out = bufOf(3); bell(out, 0, 220, 3, 0.5, GONG); return out; }
    case "dun_dun": {
      // the serial's "dun dun dunnn": three low brass-and-timpani hits, the last held
      const out = bufOf(3.2);
      [[0, 0.25, 147], [0.35, 0.25, 139], [0.75, 2, 131]].forEach(([t, d, f]) => {
        for (const m of [1, 1.5, 2]) fm(out, t, { freq: f * m, ratio: 1, index: 2.5, indexDecay: 0.3, dur: d + 0.1, gain: 0.18 / m, attack: 0.01, decay: d * 0.5, hold: true });
        membrane(out, t, 90, 55, d + 0.2, 0.6, rnd, 0.2);
      });
      return reverb(out, { mix: 0.3, size: 0.8, tailSec: 0.8 });
    }
    default: {
      // chime: a warm little arpeggio of bells
      const out = bufOf(1.8);
      [784, 988, 1175, 1568].forEach((f, k) => bell(out, k * 0.07, f, 1.4, 0.25, BELL));
      return reverb(out, { mix: 0.3, size: 0.6, tailSec: 0.5 });
    }
  }
}

function boing(): Buf {
  const out = bufOf(0.8);
  // a spring: a twangy tone whose pitch wobbles fast and settles
  tone(out, 0, { freq: 140, to: 260, dur: 0.7, wave: "triangle", gain: 0.7, attack: 0.003, decay: 0.3, vib: 18, vibDepth: 0.25 });
  return out;
}

function pour(sec: number, rnd: () => number): Buf {
  const out = bufOf(sec + 0.2);
  // a stream of liquid: bubbly blips rising in pitch as the cup fills, over a band of noise
  noise(out, 0, { dur: sec, gain: 0.25, attack: 0.1, decay: 0.2, hold: true, filter: "bandpass", f: 900, fTo: 1600, q: 1.5 }, rnd);
  for (let t = 0.05; t < sec; t += 0.012 + rnd() * 0.03) {
    const f = 500 + 900 * (t / sec) + rnd() * 400;
    tone(out, t, { freq: f, to: f * 1.5, dur: 0.025, gain: 0.05 + rnd() * 0.05, decay: 0.008 });
  }
  return out;
}

function heartbeat(beats: number, rnd: () => number): Buf {
  const out = bufOf(beats * 0.85 + 0.4);
  for (let k = 0; k < beats; k++) { membrane(out, k * 0.85, 60, 40, 0.18, 0.9, rnd, 0.05); membrane(out, k * 0.85 + 0.22, 55, 38, 0.15, 0.6, rnd, 0.05); }
  return out;
}

function recordScratch(rnd: () => number): Buf {
  const out = bufOf(0.6);
  noise(out, 0, { dur: 0.18, gain: 0.8, decay: 0.08, filter: "bandpass", f: 2500, fTo: 600, q: 3 }, rnd);
  noise(out, 0.2, { dur: 0.22, gain: 0.7, decay: 0.1, filter: "bandpass", f: 700, fTo: 3000, q: 3 }, rnd);
  return out;
}

function glassBreak(s: number, rnd: () => number): Buf {
  const out = bufOf(1.5);
  noise(out, 0, { dur: 0.1, gain: 0.8, decay: 0.02, filter: "highpass", f: 2000 }, rnd);
  for (let k = 0; k < 30; k++) bell(out, rnd() * 0.9 * (0.5 + s), 2500 + rnd() * 5000, 0.3, 0.05 + rnd() * 0.05, BELL);
  return out;
}

function sizzle(sec: number, rnd: () => number): Buf {
  const out = bufOf(sec);
  noise(out, 0, { dur: sec, gain: 0.3, attack: 0.05, decay: 0.3, hold: true, filter: "highpass", f: 3500 }, rnd);
  for (let t = 0; t < sec; t += 0.005 + rnd() * 0.02) noise(out, t, { dur: 0.01, gain: 0.2 + rnd() * 0.3, decay: 0.002, filter: "highpass", f: 4000 }, rnd);
  return out;
}

function pressureCooker(rnd: () => number): Buf {
  const out = bufOf(2.4);
  // the whistle: steam through a reed, a pitched shriek over hiss
  noise(out, 0, { dur: 2.2, gain: 0.35, attack: 0.25, decay: 0.4, hold: true, filter: "bandpass", f: 2600, q: 18 }, rnd);
  tone(out, 0, { freq: 2600, to: 2500, dur: 2.2, gain: 0.25, attack: 0.3, decay: 0.4, hold: true, vib: 9, vibDepth: 0.01 });
  noise(out, 0, { dur: 2.2, gain: 0.15, attack: 0.2, decay: 0.4, hold: true, filter: "highpass", f: 5000 }, rnd);
  return out;
}

function sadTrombone(): Buf {
  const out = bufOf(2.6);
  [[0, 0.4, 233], [0.45, 0.4, 220], [0.9, 0.4, 208], [1.35, 1.1, 196]].forEach(([t, d, f], k) =>
    fm(out, t, { freq: f, ratio: 1, index: 2, dur: d, gain: 0.35, attack: 0.03, decay: 0.12, hold: true, ...(k === 3 ? {} : {}) }));
  // the last note wobbles down
  tone(out, 1.35, { freq: 196, to: 185, dur: 1.1, wave: "saw", gain: 0.06, attack: 0.03, decay: 0.3, hold: true, vib: 6, vibDepth: 0.03, cutoff: 1500 });
  return out;
}

function shimmer(rnd: () => number): Buf {
  const out = bufOf(1.6);
  for (let k = 0; k < 14; k++) bell(out, k * 0.06 + rnd() * 0.03, 1800 + rnd() * 3200, 0.6, 0.06, BELL);
  return reverb(out, { mix: 0.4, size: 0.7, tailSec: 0.6 });
}

const L = (id: TextureId, sec = 8) => (o: SfxOpts) => texture(id, fin(o.seconds, sec), fin(o.seed, 1), 1);

/** the effects every style shares */
const COMMON: Record<string, SfxDef> = Object.fromEntries(([
  // impacts and the body
  { id: "impact", name: { en: "impact", bn: "আঘাত" }, family: "impact", tags: ["hit", "contact", "thud"], says: "a hit; strength 0 is a tap, 1 a heavy slam", render: (o, r) => impact(o.strength, r) },
  { id: "punch", name: { en: "punch", bn: "ঢিশুম" }, family: "impact", tags: ["dhishum", "fight", "contact"], says: "a cartoon punch (dhishum)", render: (o, r) => { const b = impact(0.5 + o.strength * 0.4, r); noise(b, 0, { dur: 0.15, gain: 0.5, decay: 0.04, filter: "bandpass", f: 500, fTo: 2500, q: 1 }, r); return b; } },
  { id: "slap", name: { en: "slap", bn: "চড়" }, family: "body", tags: ["contact"], says: "a flat slap", render: (o, r) => { const b = bufOf(0.3); noise(b, 0, { dur: 0.2, gain: 1, decay: 0.03, filter: "bandpass", f: 2200, q: 0.7 }, r); return b; } },
  { id: "thud", name: { en: "body fall", bn: "ধপাস" }, family: "body", tags: ["fall", "contact"], says: "someone falls to the ground", render: (o, r) => { const b = impact(0.4 + o.strength * 0.5, r); noise(b, 0.05, { dur: 0.3, gain: 0.3, decay: 0.08, filter: "lowpass", f: 600, pink: true }, r); return b; } },
  { id: "bonk", name: { en: "bonk" }, family: "comic", tags: ["head", "contact", "comic"], says: "a comic knock on the head", render: (o, r) => { const b = bufOf(0.5); membrane(b, 0, 600, 380, 0.3, 0.8, r, 0.6); tone(b, 0, { freq: 1200, dur: 0.15, gain: 0.15, decay: 0.05 }); return b; } },
  { id: "whoosh", name: { en: "whoosh", bn: "সাঁই" }, family: "ui", tags: ["swing", "transition", "fast"], says: "something fast passes; a transition", render: (o, r) => { const d = 0.35 + (1 - o.strength) * 0.35; const b = bufOf(d + 0.1); noise(b, 0, { dur: d, gain: 0.9, attack: d * 0.55, decay: d * 0.25, hold: true, filter: "bandpass", f: 400, fTo: 2400, q: 1.6 }, r); return b; } },
  { id: "swish", name: { en: "swish" }, family: "ui", tags: ["swing", "cloth", "fast"], says: "a short swish (a stick, a sari end)", render: (o, r) => { const b = bufOf(0.25); noise(b, 0, { dur: 0.2, gain: 0.9, attack: 0.08, decay: 0.05, hold: true, filter: "bandpass", f: 2500, fTo: 6000, q: 2 }, r); return b; } },
  { id: "footsteps", name: { en: "footsteps", bn: "পায়ের শব্দ" }, family: "body", tags: ["walk", "step", "contact"], says: "a few footsteps; variant is the surface", variants: SURFACES, render: (o, r) => footsteps((SURFACES as readonly string[]).includes(o.variant ?? "") ? (o.variant as Surface) : "dirt", Math.round(clamp(fin(o.seconds, 2) / 0.45, 1, 16)), o.strength, r) },
  { id: "step", name: { en: "one footstep" }, family: "body", tags: ["step", "contact"], says: "a single footstep; variant is the surface", variants: SURFACES, render: (o, r) => footsteps((SURFACES as readonly string[]).includes(o.variant ?? "") ? (o.variant as Surface) : "dirt", 1, o.strength, r) },
  // household
  { id: "door_creak", name: { en: "door creak", bn: "দরজার ক্যাঁচ" }, family: "household", tags: ["door", "horror"], says: "a door creaking open", render: (o, r) => creak(1.2 + (1 - o.strength) * 0.8, r) },
  { id: "door_slam", name: { en: "door slam" }, family: "household", tags: ["door", "contact", "slam"], says: "a door slammed shut", render: (o, r) => { const b = impact(0.7 + o.strength * 0.3, r); return reverb(b, { mix: 0.25, size: 0.5, tailSec: 0.4 }); } },
  { id: "door_knock", name: { en: "knock", bn: "ঠক ঠক" }, family: "household", tags: ["door", "knock"], says: "knocks on a wooden door", render: (o, r) => { const b = bufOf(1.2); for (let k = 0; k < 3; k++) membrane(b, k * 0.22, 260, 180, 0.12, 0.8, r, 0.5); return b; } },
  { id: "glass_break", name: { en: "glass breaks" }, family: "household", tags: ["break", "contact"], says: "glass shattering", render: (o, r) => glassBreak(o.strength, r) },
  { id: "tea_pour", name: { en: "tea pour", bn: "চা ঢালা" }, family: "household", tags: ["tea", "liquid", "kitchen"], says: "tea poured into a cup", render: (o, r) => pour(fin(o.seconds, 1.6), r) },
  { id: "cup_clink", name: { en: "cup clink" }, family: "household", tags: ["tea", "cup"], says: "a cup set on a saucer", render: (o, r) => { const b = bufOf(0.6); bell(b, 0, 2100 + r() * 300, 0.5, 0.4, BELL); bell(b, 0.09, 2400, 0.3, 0.15, BELL); return b; } },
  { id: "sizzle", name: { en: "frying sizzle", bn: "ছ্যাঁৎ" }, family: "household", tags: ["kitchen", "frying"], says: "oil sizzling in a karahi", long: true, render: (o, r) => sizzle(fin(o.seconds, 2), r) },
  { id: "pressure_cooker", name: { en: "pressure cooker whistle", bn: "প্রেশার কুকারের সিটি" }, family: "household", tags: ["kitchen", "whistle", "comic"], says: "the cooker's whistle (two or three is a joke beat)", render: (_o, r) => pressureCooker(r) },
  { id: "fan", name: { en: "ceiling fan", bn: "ফ্যান" }, family: "household", tags: ["room", "loop"], says: "a ceiling fan turning", long: true, render: L("fan") },
  // tech
  { id: "phone_buzz", name: { en: "phone buzz" }, family: "tech", tags: ["phone", "vibrate"], says: "a phone vibrating on a table", render: (o, r) => { const b = bufOf(1.4); for (let k = 0; k < 2; k++) { tone(b, k * 0.7, { freq: 155, dur: 0.45, wave: "square", gain: 0.5, attack: 0.01, decay: 0.05, hold: true, cutoff: 900 }); noise(b, k * 0.7, { dur: 0.45, gain: 0.1, attack: 0.01, decay: 0.05, hold: true, filter: "bandpass", f: 300, q: 2 }, r); } return b; } },
  { id: "phone_ring", name: { en: "phone ring", bn: "ফোন বাজছে" }, family: "tech", tags: ["phone", "call"], says: "a generic phone ringtone", render: (_o, r) => phoneRing(r) },
  { id: "message_ping", name: { en: "message ping" }, family: "tech", tags: ["phone", "notification", "chat"], says: "a message arrives", render: () => { const b = bufOf(0.5); bell(b, 0, 1568, 0.35, 0.5, BELL); bell(b, 0.09, 2093, 0.4, 0.5, BELL); return b; } },
  { id: "camera_shutter", name: { en: "camera shutter" }, family: "tech", tags: ["photo", "phone"], says: "a camera takes a photo", render: (_o, r) => { const b = bufOf(0.3); noise(b, 0, { dur: 0.03, gain: 0.8, decay: 0.006, filter: "bandpass", f: 3000, q: 1 }, r); noise(b, 0.08, { dur: 0.04, gain: 0.6, decay: 0.008, filter: "bandpass", f: 2200, q: 1 }, r); return b; } },
  // bells and gongs
  { id: "bell", name: { en: "rickshaw bell", bn: "রিকশার বেল" }, family: "vehicle", tags: ["rickshaw", "bell", "street"], says: "a rickshaw's tring-tring", render: (_o, r) => { const b = bufOf(1); const f = 2400 + r() * 400; for (let k = 0; k < 6; k++) bell(b, k * 0.06, f, 0.5, 0.25, BELL); return b; } },
  { id: "school_bell", name: { en: "school bell", bn: "স্কুলের ঘণ্টা" }, family: "household", tags: ["school", "bell"], says: "the school's hand bell or gong rung", render: () => { const b = bufOf(2.6); for (let k = 0; k < 6; k++) bell(b, k * 0.32, 880, 1.2, 0.3, GONG); return b; } },
  { id: "temple_bell", name: { en: "temple bell", bn: "মন্দিরের ঘণ্টা" }, family: "household", tags: ["bell", "puja"], says: "a temple bell (respectful use only)", render: () => { const b = bufOf(3.5); bell(b, 0, 620, 3.2, 0.5, GONG); return reverb(b, { mix: 0.25, size: 0.7, tailSec: 0.8 }); } },
  { id: "gong", name: { en: "gong" }, family: "sting", tags: ["gong", "reveal", "drama"], says: "a big gong for a reveal", render: (o) => { const b = bufOf(5); bell(b, 0, 110 + (1 - o.strength) * 40, 5, 0.6, GONG); return reverb(b, { mix: 0.3, size: 0.9, tailSec: 1.2 }); } },
  // comic and UI
  { id: "boing", name: { en: "boing" }, family: "comic", tags: ["spring", "jump", "comic"], says: "a spring boing", render: () => boing() },
  { id: "pop", name: { en: "pop" }, family: "comic", tags: ["pop", "text", "appear"], says: "a pop (a word or icon appears)", render: (_o, r) => { const b = bufOf(0.2); tone(b, 0, { freq: 900, to: 300, dur: 0.07, gain: 0.7, decay: 0.02 }); noise(b, 0, { dur: 0.02, gain: 0.3, decay: 0.004 }, r); return b; } },
  { id: "honk", name: { en: "clown honk" }, family: "comic", tags: ["comic", "horn"], says: "a bicycle-horn honk", render: () => { const b = bufOf(0.5); fm(b, 0, { freq: 330, ratio: 1.5, index: 4, dur: 0.35, gain: 0.6, attack: 0.01, decay: 0.08, hold: true }); return b; } },
  { id: "squeak", name: { en: "squeak" }, family: "comic", tags: ["comic", "toy", "mouse"], says: "a squeaky toy or a mouse", render: () => { const b = bufOf(0.3); tone(b, 0, { freq: 1800, to: 2600, dur: 0.18, gain: 0.5, decay: 0.08, vib: 25, vibDepth: 0.04 }); return b; } },
  { id: "slide_whistle_up", name: { en: "slide whistle up" }, family: "comic", tags: ["jump", "rise", "comic"], says: "rising slide whistle (a jump)", render: () => slideWhistle(true) },
  { id: "slide_whistle_down", name: { en: "slide whistle down" }, family: "comic", tags: ["fall", "comic"], says: "falling slide whistle (a fall)", render: () => slideWhistle(false) },
  { id: "ding", name: { en: "ding (correct)" }, family: "ui", tags: ["correct", "idea", "quiz"], says: "a bright ding: correct, an idea", render: () => { const b = bufOf(1.2); bell(b, 0, 1318, 1, 0.6, BELL); return b; } },
  { id: "buzzer", name: { en: "buzzer (wrong)" }, family: "ui", tags: ["wrong", "quiz", "fail"], says: "a wrong-answer buzzer", render: () => { const b = bufOf(0.7); tone(b, 0, { freq: 110, dur: 0.6, wave: "square", gain: 0.5, attack: 0.005, decay: 0.05, hold: true, cutoff: 1800 }); tone(b, 0, { freq: 116, dur: 0.6, wave: "saw", gain: 0.3, attack: 0.005, decay: 0.05, hold: true, cutoff: 1800 }); return b; } },
  { id: "record_scratch", name: { en: "record scratch" }, family: "comic", tags: ["freeze", "stop", "comic"], says: "a record scratch (freeze-frame joke)", render: (_o, r) => recordScratch(r) },
  { id: "sad_trombone", name: { en: "sad trombone" }, family: "comic", tags: ["fail", "comic"], says: "wah-wah-wah-waaah (a failure)", render: () => sadTrombone() },
  { id: "zoom_triple", name: { en: "serial triple zoom" }, family: "sting", tags: ["zoom", "drama", "parody"], says: "the TV-serial triple zoom whoosh on a face", render: (_o, r) => { const b = bufOf(1.4); for (let k = 0; k < 3; k++) noise(b, k * 0.38, { dur: 0.3, gain: 0.7 + k * 0.15, attack: 0.18, decay: 0.06, hold: true, filter: "bandpass", f: 300 + k * 200, fTo: 3000, q: 1.5 }, r); return b; } },
  // stings and risers
  { id: "riser", name: { en: "riser" }, family: "sting", tags: ["build", "reveal"], says: "a rising build to a reveal (seconds = length)", render: (o, r) => riser(clamp(fin(o.seconds, 2), 0.5, 6), r) },
  { id: "sub_drop", name: { en: "boom (sub drop)" }, family: "sting", tags: ["reveal", "title", "impact"], says: "a deep boom for a reveal or a title card", render: (o, r) => { const b = bufOf(2); tone(b, 0, { freq: 90, to: 28, dur: 1.8, gain: 0.9, attack: 0.003, decay: 0.6 }); noise(b, 0, { dur: 0.5, gain: 0.3 * o.strength, decay: 0.12, filter: "lowpass", f: 300, pink: true }, r); return b; } },
  { id: "sting", name: { en: "sting" }, family: "sting", tags: ["accent", "reveal"], says: "a short musical accent; variant chime, boing, riser, brass_hit, low_bell or dun_dun", variants: STING_KINDS, render: (o, r) => sting(o.variant ?? "chime", r) },
  { id: "shimmer", name: { en: "magic shimmer" }, family: "sting", tags: ["magic", "sparkle"], says: "a sparkle of magic", render: (_o, r) => shimmer(r) },
  { id: "heartbeat", name: { en: "heartbeat", bn: "হৃৎস্পন্দন" }, family: "horror", tags: ["tension", "fear"], says: "a heartbeat (tension)", render: (o, r) => heartbeat(Math.round(clamp(fin(o.seconds, 3) / 0.85, 1, 12)), r) },
  { id: "cricket_chirp", name: { en: "awkward crickets" }, family: "comic", tags: ["silence", "awkward", "comic"], says: "crickets in an awkward silence", long: true, render: L("crickets", 3) },
  // long effects (the beds' layers, on their own)
  { id: "rain", name: { en: "rain", bn: "বৃষ্টি" }, family: "weather", tags: ["rain", "monsoon"], says: "rain; variant tin, leaves or light", variants: ["leaves", "tin", "light"], long: true, render: (o) => texture(o.variant === "tin" ? "rain_tin" : o.variant === "light" ? "rain_light" : "rain_leaves", fin(o.seconds, 8), o.seed, 1) },
  { id: "thunder", name: { en: "thunder", bn: "বজ্রপাত" }, family: "weather", tags: ["storm"], says: "a thunderclap rolling away", render: (o, r) => { const b = bufOf(5); noise(b, 0, { dur: 0.25, gain: 0.8 * (0.5 + o.strength / 2), decay: 0.06, filter: "lowpass", f: 3000, pink: true }, r); noise(b, 0.08, { dur: 4.5, gain: 0.8, attack: 0.08, decay: 1.3, filter: "lowpass", f: 900, fTo: 110, pink: true }, r); return b; } },
  { id: "wind", name: { en: "wind", bn: "বাতাস" }, family: "weather", tags: ["wind", "storm"], says: "wind gusting", long: true, render: L("wind") },
  { id: "crickets", name: { en: "crickets", bn: "ঝিঁঝিঁ" }, family: "nature", tags: ["night", "village"], says: "crickets at night", long: true, render: L("crickets") },
  { id: "birds", name: { en: "birds", bn: "পাখির ডাক" }, family: "nature", tags: ["morning", "village", "park"], says: "birdsong", long: true, render: L("birds") },
  { id: "crowd_murmur", name: { en: "crowd murmur", bn: "ভিড়ের গুঞ্জন" }, family: "crowd", tags: ["walla", "crowd", "market"], says: "a crowd talking (walla)", long: true, render: L("murmur") },
  { id: "traffic", name: { en: "traffic", bn: "যানজট" }, family: "vehicle", tags: ["street", "city", "dhaka"], says: "city traffic with horns", long: true, render: (o) => { const a = texture("traffic", fin(o.seconds, 8), o.seed, 1); const h = texture("horns", fin(o.seconds, 8), o.seed + 1, 0.8); for (let i = 0; i < a.length; i++) a[i] += h[i]; return a; } },
  { id: "sea", name: { en: "sea waves", bn: "সমুদ্রের ঢেউ" }, family: "nature", tags: ["beach", "water"], says: "waves on a beach", long: true, render: L("sea", 12) },
  { id: "river", name: { en: "river", bn: "নদী" }, family: "nature", tags: ["ghat", "water"], says: "a river lapping at the ghat", long: true, render: L("river") },
] as SfxDef[]).map((d) => [d.id, d]));

/** the effects every style shares (an old reel plays only these) */
export const isCommonSfx = (v: unknown): v is string => typeof v === "string" && Object.prototype.hasOwnProperty.call(COMMON, v);
/** Every effect in the library, by id: the common ones and the styles' own (./styles). */
export const SFX: Record<string, SfxDef> = { ...COMMON, ...styleSfx(isCommonSfx) };
export const SFX_IDS = Object.keys(SFX);
export const isSfx = (v: unknown): v is string => typeof v === "string" && Object.prototype.hasOwnProperty.call(SFX, v);

/** The peak an effect is normalised to: impacts follow their strength, everything else sits at -3 dBFS. */
export const sfxPeakDb = (def: SfxDef | undefined, strength: number): number => (def?.family === "impact" || def?.id === "thud" || def?.id === "door_slam" ? -14 + 13 * clamp(strength, 0, 1) : -3);

/**
 * Renders one effect. An unknown id is a short silence (with `known: false`), never a throw and never some other
 * sound; a seed of the same number always gives the same samples. Long effects get `seconds` (default 8, at most 120).
 */
export function renderSfx(id: string, opts: SfxOpts = {}): { samples: Buf; rate: number; known: boolean } {
  const d = isSfx(id) ? SFX[id] : undefined;
  if (!d) return { samples: bufOf(0.1), rate: RATE, known: false };
  const seed = (fin(opts.seed, 1) >>> 0) || 1;
  const strength = clamp(fin(opts.strength, 0.6), 0, 1);
  const variant = d.variants && opts.variant && d.variants.includes(opts.variant) ? opts.variant : d.variants?.[0];
  const seconds = clamp(fin(opts.seconds, d.long ? 8 : 2), 0.2, 120);
  let samples: Buf;
  try {
    samples = d.render({ ...opts, seed, strength, variant, seconds }, seeded(seed));
  } catch {
    samples = bufOf(0.2);
  }
  // effects that are not impacts lose their sub-bass (phone speakers cannot play it, and it muddies speech)
  if (d.family !== "impact" && d.id !== "sub_drop" && d.id !== "gong" && d.id !== "thud" && d.id !== "door_slam" && d.id !== "heartbeat") highpass(samples, 90);
  toPeak(samples, sfxPeakDb(d, strength));
  fadeEdges(samples, d.long ? 0.05 : 0.002, d.long ? 0.2 : 0.01);
  return { samples, rate: RATE, known: true };
}
