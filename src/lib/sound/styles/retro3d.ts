import { bufOf, reverb } from "../dsp";
import { membrane, noise, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * A small machine that does its best: broken chords on a thin square voice over a round low one, a ticking hat, much air between
 * the notes. Doors are heavy and have a latch, steps ring a little in an empty corridor, and a box of words opens with a tick.
 */
const step = (b: Float32Array, at: number, k: number, r: () => number) => { membrane(b, at, 118, 62, 0.09, 0.55 * k, r, 0.25); noise(b, at + 0.012, { dur: 0.05, gain: 0.24 * k, attack: 0.002, decay: 0.02, filter: "bandpass", f: 1500, fTo: 800, q: 1.1 }, r); };
export const sound: StyleSound = {
  mood: { id: "retro_machine", def: {
    bpm: 92, root: 57, scale: [0, 2, 3, 5, 7, 8, 10], A: [0, 5, 3, 4], B: [2, 5, 6, 4], lead: "bell", leadB: "flute", kick: "x.......o.......", snare: "................", hat: "..o...o...o...o.",
    bass: "sine", bassSteps: "x.....x.........", comp: "x.x.x.x.x.x.x.x.", compVoice: "ostinato", leadSteps: "x.....x.....x...", reverb: 0.32, swing: 0, says: "an old game's quiet room: broken chords that go round and round, a round bass, a bell, long echoes",
  } },
  sfx: [
    { id: "retro_door", name: { en: "heavy double door" }, family: "household", tags: ["retro", "transition", "door"], says: "a heavy door falls shut, a latch, and it creaks open on a big room", render: (o, r) => { const b = bufOf(1.1); membrane(b, 0.16, 92, 40, 0.34, 0.85, r, 0.3); noise(b, 0.16, { dur: 0.08, gain: 0.4, attack: 0.002, decay: 0.03, filter: "lowpass", f: 900, fTo: 260, q: 0.8 }, r); membrane(b, 0.33, 420, 300, 0.05, 0.4, r, 0.6); for (let i = 0; i < 9; i++) tone(b, 0.42 + i * 0.045, { freq: 190 + 60 * Math.sin(i * 1.3) + i * 14, dur: 0.05, gain: 0.05 + 0.03 * o.strength, wave: "saw", attack: 0.006, decay: 0.03 }); return reverb(b, { mix: 0.3, size: 0.7, tailSec: 0.7 }); } },
    { id: "retro_steps", name: { en: "steps in the dark" }, family: "body", tags: ["retro", "transition", "step"], says: "three steps in an empty corridor", render: (_o, r) => { const b = bufOf(1.05); [0, 0.27, 0.55].forEach((t, i) => step(b, t, 1 - i * 0.16, r)); return reverb(b, { mix: 0.34, size: 0.8, tailSec: 0.7 }); } },
    { id: "retro_step", name: { en: "one step, hard floor" }, family: "body", tags: ["retro", "step"], says: "one dry step on a hard floor with a little room round it", render: (o, r) => { const b = bufOf(0.3); step(b, 0, 0.55 + 0.4 * o.strength, r); return reverb(b, { mix: 0.16, size: 0.45, tailSec: 0.25 }); } },
    { id: "retro_blip", name: { en: "box opens" }, family: "ui", tags: ["retro", "words"], says: "two small square notes, a box of words opens", render: (_o, _r) => { const b = bufOf(0.16); tone(b, 0, { freq: 660, dur: 0.05, gain: 0.16, wave: "square", attack: 0.001, decay: 0.03 }); tone(b, 0.05, { freq: 990, dur: 0.07, gain: 0.15, wave: "square", attack: 0.001, decay: 0.04 }); return b; } },
  ],
  replace: { "music:spooky": "retro_machine", "music:tense": "retro_machine", "step:tile": "retro_step", "step:metal": "retro_step", "sting:boing": "retro_blip" },
};
