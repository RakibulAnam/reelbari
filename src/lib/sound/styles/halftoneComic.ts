import { bufOf } from "../dsp";
import { membrane, noise, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * A page that is read fast: a dry kit, a plucked bass that walks on, short brass between the panels. The effects are the page's own: a sheet
 * of stiff paper slid into place, and a blow of three layers (a crack, a low body, paper that rings on).
 */
export const sound: StyleSound = {
  mood: { id: "comicbeat", def: {
    bpm: 122, root: 52, scale: [0, 2, 3, 5, 7, 9, 10], A: [0, 0, 3, 4], B: [5, 3, 0, 4], lead: "pluck", leadB: "brass", kick: "x.....x.x.......", snare: "....x.......x..x", hat: "x.xxx.x.x.xxx.x.", tabla: "................",
    bass: "pluck", bassSteps: "x..x..x.x.x...x.", comp: "......x.......x.", compVoice: "brass", leadSteps: "x..x....x.x.....", reverb: 0.1, swing: 0.08, says: "a dry kit and a plucked bass that walks on, short brass between two panels: a page read fast",
  } },
  sfx: [
    { id: "comic_slide", name: { en: "panel slide" }, family: "comic", tags: ["paper", "transition"], says: "a stiff sheet slides in and claps against its neighbour", render: (o, r) => { const b = bufOf(0.5), g = 0.6 + 0.4 * o.strength; noise(b, 0, { dur: 0.17, gain: 0.4 * g, attack: 0.05, decay: 0.09, filter: "bandpass", f: 1100, fTo: 3600, q: 0.9 }, r); noise(b, 0.17, { dur: 0.03, gain: 0.7 * g, attack: 0.001, decay: 0.012, filter: "bandpass", f: 1900, fTo: 900, q: 1 }, r); membrane(b, 0.17, 190, 105, 0.05, 0.4 * g, r, 0.2); return b; } },
    { id: "comic_hit", name: { en: "ink hit" }, family: "comic", tags: ["hit", "impact"], says: "a crack, a low body and a sheet of paper that rings on", render: (o, r) => { const b = bufOf(0.8), g = 0.65 + 0.35 * o.strength; noise(b, 0, { dur: 0.03, gain: 0.8 * g, attack: 0.001, decay: 0.012, filter: "highpass", f: 1800, fTo: 1200, q: 0.8 }, r); membrane(b, 0.004, 165, 46, 0.24, 0.9 * g, r, 0.4); noise(b, 0.03, { dur: 0.4, gain: 0.22 * g, attack: 0.01, decay: 0.16, filter: "bandpass", f: 900, fTo: 420, q: 0.8 }, r); tone(b, 0.01, { freq: 73, dur: 0.4, gain: 0.3 * g, wave: "sine", attack: 0.004, decay: 0.2 }); return b; } },
  ],
  default: "comicbeat",
  replace: { "music:comic": "comicbeat", "music:heroic": "comicbeat" },
};
