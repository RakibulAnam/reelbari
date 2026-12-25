import { bufOf } from "../dsp";
import { membrane, noise, pluck, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * An evening in a courtyard while a quilt is sewn: a two-stringed lute that walks, a bamboo flute that answers, a small hand drum.
 * Every deed has the sound of cloth and needle: a pop as it goes through, the thread drawn after it, the flap of a heavy cloth.
 */
export const sound: StyleSound = {
  mood: { id: "courtyard", def: {
    bpm: 92, root: 57, scale: [0, 2, 4, 5, 7, 9, 10], A: [0, 0, 3, 4], B: [5, 3, 4, 0], lead: "pluck", leadB: "flute", kick: "................", snare: "................", hat: "................", tabla: "x..o..x...o.x...",
    bass: "drone", bassSteps: "x...............", comp: "x.....x.....x...", compVoice: "pluck", leadSteps: "x...x.x...x.x...", reverb: 0.16, swing: 0.1, says: "a two-stringed lute walking, a bamboo flute that answers, a small hand drum: a story told over a quilt",
  } },
  sfx: [
    { id: "kantha_stitch", name: { en: "needle and thread" }, family: "household", tags: ["cloth", "transition"], says: "a needle pops through tight cloth, three quick times, the thread drawn after it", render: (o, r) => { const b = bufOf(0.6), g = 0.5 + 0.4 * o.strength; for (const at of [0, 0.12, 0.23]) { membrane(b, at, 420, 230, 0.035, 0.5 * g, r, 0.5); noise(b, at + 0.02, { dur: 0.085, gain: 0.32 * g, attack: 0.02, decay: 0.05, filter: "bandpass", f: 1700, fTo: 3300, q: 2.4 }, r); } return b; } },
    { id: "kantha_pull", name: { en: "thread pulled tight" }, family: "household", tags: ["cloth", "transition"], says: "one long thread is drawn through cloth and goes taut with a small twang", render: (o, r) => { const b = bufOf(0.95), g = 0.5 + 0.4 * o.strength; noise(b, 0, { dur: 0.42, gain: 0.5 * g, attack: 0.1, decay: 0.18, filter: "bandpass", f: 1100, fTo: 3900, q: 3 }, r); pluck(b, 0.4, 392, 0.4, 0.34 * g, r, 0.7); tone(b, 0.4, { freq: 196, dur: 0.2, gain: 0.12 * g, wave: "sine", attack: 0.004, decay: 0.1 }); return b; } },
    { id: "kantha_flap", name: { en: "quilt shaken out" }, family: "household", tags: ["cloth", "transition"], says: "a heavy quilt is shaken out: one soft deep flap and the air going from under it", render: (o, r) => { const b = bufOf(0.8), g = 0.55 + 0.4 * o.strength; noise(b, 0, { dur: 0.22, gain: 0.6 * g, attack: 0.05, decay: 0.1, filter: "lowpass", f: 500, fTo: 1500, q: 0.8 }, r); membrane(b, 0.13, 130, 62, 0.14, 0.8 * g, r, 0.12); noise(b, 0.16, { dur: 0.42, gain: 0.34 * g, attack: 0.02, decay: 0.2, filter: "bandpass", f: 900, fTo: 260, q: 0.7 }, r); return b; } },
  ],
  default: "courtyard",
  replace: { "music:comic": "courtyard", "music:tender": "courtyard", "sting:boing": "kantha_stitch" },
};
