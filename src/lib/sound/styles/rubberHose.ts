import { bufOf } from "../dsp";
import { hat, membrane, noise, snare, tone } from "../voices";
import type { StyleSound } from "./types";

/**
 * A small band in a pit, close to one microphone: a plucked bass that walks, a banjo on the off beat, a muted horn that asks and answers.
 * It plays at the tempo of the reel's own beat map (sound/plan.ts), so everybody bobs to it. What happens is played too: the iris is a slide
 * whistle, the wipe a roll on the snare, the strip that jumps a clack of the gate.
 */
export const sound: StyleSound = {
  mood: { id: "hosejazz", def: {
    bpm: 120, root: 53, scale: [0, 2, 4, 5, 7, 9, 10], A: [0, 5, 1, 4], B: [3, 3, 0, 5], lead: "brass", leadB: "pluck",
    kick: "x.......x.......", snare: "....o.......o..o", hat: "x...x..xx...x..x", bass: "pluck", bassSteps: "x...x...x...x...",
    comp: "....x.......x...", compVoice: "pluck", leadSteps: "x..x..x...x.x...", reverb: 0.06, swing: 0.3,
    says: "a small stage band of 1930: walking bass, banjo on the off beat, a muted horn that asks and answers",
  } },
  // no default: a sad or a tense story keeps its own music, the band plays where there is something to be glad about
  sfx: [
    { id: "hose_iris", name: { en: "slide whistle" }, family: "comic", tags: ["transition", "comic"], says: "a slide whistle runs down and ends on a small knock", render: (o, r) => { const b = bufOf(0.8), g = 0.22 + 0.14 * o.strength; for (let i = 0; i < 26; i++) { const u = i / 26; tone(b, i * 0.016, { freq: 1500 * Math.pow(0.36, u) * (1 + 0.012 * Math.sin(i * 1.7)), dur: 0.03, gain: g, wave: "sine", attack: 0.006, decay: 0.03 }); } membrane(b, 0.46, 420, 260, 0.07, 0.5, r, 0.5); return b; } },
    { id: "hose_pass", name: { en: "drum roll and cymbal" }, family: "comic", tags: ["transition", "comic"], says: "a short roll on the snare, a kick and a splash of the cymbal", render: (o, r) => { const b = bufOf(1), g = 0.5 + 0.4 * o.strength; for (let i = 0; i < 9; i++) snare(b, i * 0.034, g * (0.22 + i * 0.05), r); membrane(b, 0.32, 130, 52, 0.18, g * 0.9, r, 0.3); hat(b, 0.32, g * 0.8, r, 0.5); return b; } },
    { id: "hose_boing", name: { en: "hose stretch" }, family: "comic", tags: ["comic", "body"], says: "rubber pulled out and let go: a wobble that dies away", render: (o, r) => { const b = bufOf(0.7), g = 0.3 + 0.25 * o.strength; for (let i = 0; i < 34; i++) { const t = i * 0.016; tone(b, t, { freq: 190 * (1 + 0.42 * Math.sin(t * 46) * Math.exp(-t * 4)), dur: 0.03, gain: g * Math.exp(-t * 5), wave: "triangle", attack: 0.004, decay: 0.03 }); } noise(b, 0, { dur: 0.02, gain: 0.2, attack: 0.001, decay: 0.01, filter: "bandpass", f: 900, fTo: 500, q: 1 }, r); return b; } },
  ],
  replace: { "music:comic": "hosejazz", "music:warm": "hosejazz", "music:heroic": "hosejazz", "sting:boing": "hose_boing" },
};
