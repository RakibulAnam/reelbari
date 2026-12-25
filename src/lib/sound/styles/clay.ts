import { bufOf, reverb } from "../dsp";
import { membrane, noise, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * A small dry room with a table in it: wet pats of clay, wood under them, and a band of four that has all the time in the world
 * (a plucked string, a wooden flute, a soft drum). Nothing booms and nothing glitters.
 */
export const sound: StyleSound = {
  mood: { id: "clay_band", def: {
    bpm: 96, root: 55, scale: [0, 2, 4, 5, 7, 9, 10], A: [0, 3, 0, 4], B: [5, 3, 1, 4], lead: "pluck", leadB: "flute", kick: "x.........x.....", snare: "................", hat: "....o.......o...", tabla: "x...o.....x.o...",
    bass: "pluck", bassSteps: "x.......x.......", comp: "....x.......x..x", compVoice: "pluck", leadSteps: "x..x..x.....x...", reverb: 0.1, swing: 0.2, says: "a small patient band on a tabletop: plucked strings, a wooden flute, a soft drum, room for a pause",
  } },
  sfx: [
    { id: "clay_pat", name: { en: "clay pat" }, family: "body", tags: ["clay", "step", "contact"], says: "a soft wet pat of clay on wood", render: (o, r) => { const b = bufOf(0.22); membrane(b, 0, 150, 78, 0.12, 0.5 + 0.4 * o.strength, r, 0.12); noise(b, 0, { dur: 0.07, gain: 0.35, attack: 0.004, decay: 0.03, filter: "bandpass", f: 900, fTo: 420, q: 1.2 }, r); return b; } },
    { id: "clay_thump", name: { en: "lump of clay" }, family: "impact", tags: ["clay", "transition", "contact"], says: "a lump of clay thumped on a table and pressed flat", render: (o, r) => { const b = bufOf(0.75); membrane(b, 0.1, 120, 46, 0.3, 0.9, r, 0.2); noise(b, 0.1, { dur: 0.1, gain: 0.5, attack: 0.003, decay: 0.04, filter: "lowpass", f: 1200, fTo: 300, q: 0.8 }, r); noise(b, 0.2, { dur: 0.36, gain: 0.28 + 0.1 * o.strength, attack: 0.12, decay: 0.14, hold: true, filter: "bandpass", f: 700, fTo: 1500, q: 3 }, r); return b; } },
    { id: "clay_turn", name: { en: "table turns" }, family: "household", tags: ["clay", "transition", "wood"], says: "a wooden turntable goes round and stops with a knock", render: (_o, r) => { const b = bufOf(0.8); noise(b, 0, { dur: 0.5, gain: 0.4, attack: 0.12, decay: 0.15, hold: true, filter: "bandpass", f: 260, fTo: 340, q: 2.5 }, r); for (let i = 0; i < 6; i++) tone(b, 0.05 + i * 0.075, { freq: 190 + (i % 2) * 24, dur: 0.05, gain: 0.12, wave: "triangle", attack: 0.003, decay: 0.02 }); membrane(b, 0.55, 210, 130, 0.1, 0.6, r, 0.35); return reverb(b, { mix: 0.1, size: 0.25, tailSec: 0.2 }); } },
  ],
  replace: { "music:comic": "clay_band", "sting:boing": "clay_pat" },
};
