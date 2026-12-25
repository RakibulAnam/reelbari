import { bufOf } from "../dsp";
import { noise, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * A quiet classroom in the last lesson: a plucked string and a few hums over a pencil that taps the desk. What happens on the page
 * is heard as paper: a sheet turned, an eraser, a page torn off.
 */
export const sound: StyleSound = {
  mood: { id: "lastlesson", def: {
    bpm: 108, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], A: [0, 5, 3, 4], B: [3, 4, 0, 0], lead: "pluck", leadB: "flute", kick: "................", snare: "................", hat: "x...x.x...x.x...", tabla: "................",
    bass: "drone", bassSteps: "x.......x.......", comp: "..x...x...x...x.", compVoice: "pluck", leadSteps: "x..x..x...x..x..", reverb: 0.08, swing: 0.16, says: "a plucked string, a hum, a pencil tapping on a desk: somebody draws instead of listening",
  } },
  sfx: [
    { id: "doodle_page", name: { en: "notebook page turned" }, family: "household", tags: ["paper", "transition"], says: "one sheet of thin paper is lifted, bends and falls flat", render: (o, r) => { const b = bufOf(0.6), g = 0.5 + 0.4 * o.strength; noise(b, 0, { dur: 0.24, gain: 0.42 * g, attack: 0.09, decay: 0.1, filter: "bandpass", f: 1800, fTo: 4600, q: 1.1 }, r); noise(b, 0.26, { dur: 0.12, gain: 0.5 * g, attack: 0.005, decay: 0.07, filter: "bandpass", f: 2400, fTo: 900, q: 0.9 }, r); return b; } },
    { id: "doodle_rub", name: { en: "eraser" }, family: "household", tags: ["paper", "transition"], says: "an eraser goes to and fro over paper, four short rubs", render: (o, r) => { const b = bufOf(0.6), g = 0.5 + 0.4 * o.strength; for (let i = 0; i < 4; i++) noise(b, i * 0.115, { dur: 0.1, gain: 0.36 * g, attack: 0.03, decay: 0.05, filter: "bandpass", f: i % 2 ? 900 : 1250, fTo: i % 2 ? 1250 : 900, q: 1.8 }, r); return b; } },
    { id: "doodle_rip", name: { en: "page torn off" }, family: "household", tags: ["paper", "transition"], says: "a page is ripped off its wire, quickly", render: (o, r) => { const b = bufOf(0.5), g = 0.5 + 0.45 * o.strength; for (let i = 0; i < 9; i++) noise(b, i * 0.03, { dur: 0.034, gain: (0.3 + i * 0.03) * g, attack: 0.002, decay: 0.02, filter: "bandpass", f: 2200 + i * 260, fTo: 3000 + i * 260, q: 1.2 }, r); tone(b, 0.28, { freq: 150, dur: 0.06, gain: 0.08 * g, wave: "sine", attack: 0.003, decay: 0.04 }); return b; } },
  ],
  default: "lastlesson",
  replace: { "music:comic": "lastlesson" },
};
