import { bufOf } from "../dsp";
import { membrane, noise, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * A dark room in which small things are heard: steps on a hard floor, a match, the catch of a lamp. Under them one low held note and a
 * few bells far apart, 70 to the minute; before the turn there is nothing at all.
 */
export const sound: StyleSound = {
  mood: { id: "lamplight", def: {
    bpm: 70, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], A: [0, 0, 5, 0], B: [3, 0, 4, 0], lead: "bell", leadB: "flute", kick: "x...............", snare: "................", hat: "................", tabla: "........o.......",
    bass: "drone", bassSteps: "x...............", comp: "x...............", compVoice: "pad", leadSteps: "x.....x.........", reverb: 0.42, swing: 0, says: "one low held note, a bell now and then, a slow heart under it: a story told by a lamp",
  } },
  sfx: [
    { id: "light_lamp", name: { en: "lamp catch" }, family: "household", tags: ["lamp", "transition"], says: "the catch of a lamp turned down, and its low hum going with it", render: (o, r) => { const b = bufOf(0.7); noise(b, 0, { dur: 0.018, gain: 0.7 * (0.6 + 0.4 * o.strength), attack: 0.001, decay: 0.008, filter: "bandpass", f: 2600, fTo: 1700, q: 2 }, r); membrane(b, 0.02, 210, 120, 0.05, 0.35, r, 0.1); tone(b, 0.04, { freq: 98, dur: 0.5, gain: 0.2, wave: "sine", attack: 0.03, decay: 0.2 }); return b; } },
    { id: "light_match", name: { en: "match" }, family: "household", tags: ["fire", "transition"], says: "a match is struck, spits and burns", render: (o, r) => { const b = bufOf(1.1); noise(b, 0, { dur: 0.13, gain: 0.45, attack: 0.02, decay: 0.05, filter: "bandpass", f: 3000, fTo: 5200, q: 1.1 }, r); noise(b, 0.13, { dur: 0.5, gain: 0.6 * (0.6 + 0.4 * o.strength), attack: 0.015, decay: 0.16, filter: "bandpass", f: 2400, fTo: 700, q: 0.7 }, r); for (let i = 0; i < 5; i++) noise(b, 0.34 + i * 0.12, { dur: 0.012, gain: 0.16, attack: 0.001, decay: 0.006, filter: "highpass", f: 2600, fTo: 2600, q: 0.8 }, r); return b; } },
    { id: "light_step", name: { en: "step in the dark" }, family: "body", tags: ["step", "contact"], says: "one hard heel on stone, in a room with walls", render: (o, r) => { const b = bufOf(0.55), g = 0.5 + 0.4 * o.strength; for (const [at, k] of [[0, 1], [0.11, 0.24], [0.23, 0.1]] as const) { membrane(b, at, 170, 88, 0.06, g * k, r, 0.15); noise(b, at + 0.004, { dur: 0.03, gain: 0.34 * g * k, attack: 0.001, decay: 0.014, filter: "bandpass", f: 1500, fTo: 900, q: 1.4 }, r); } return b; } },
  ],
  default: "lamplight",
  replace: { "music:tense": "lamplight", "step:stone": "light_step", "step:wood": "light_step", "step:tile": "light_step" },
};
