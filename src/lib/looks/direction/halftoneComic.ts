import { own } from "./own/halftoneComic";
import type { DirectorProfile } from "./types";

/** halftoneComic: a page designer: small, small, small, HUGE; a strong lens inside the drawing, from the kerb, from the roof, a fist at the glass. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "halftoneComic",
  projection: "lens",
  sizes: { est: 6, wide: 28, two: 14, full: 24, medium: 14, close: 8, insert: 6 },
  angles: { three: 18, front: 10, low: 34, high: 22, top: 6, behind: 10 },
  idioms: { hook: [["splash", 0.9], ["fist-at-the-glass", 0.7]], talk: [["two-low", 0.7], ["med-three", 0.6]], listen: [["close-three", 0.6]], deed: [["full-low", 0.8]], turn: [["worm", 0.8]], contact: [["fist-at-the-glass", 0.7], ["two-low", 0.6], ["wide-low", 0.6]], result: [["full-high", 0.7]], thing: [["insert-hand", 0.7], ["two-low", 0.7], ["wide-low", 0.6]], ride: [["ride-mount", 0.7], ["ride-low", 0.6], ["ride-behind", 0.5]], place: [["roof-view", 0.6], ["est-high", 0.4]], scale: [["worm", 0.6], ["scale", 0.7]] },
  never: ["ots", "arc", "dissolve", "glitch", "iris", "page", "clay_pass", "clay_squash", "clay_turntable", "doodle_fold", "doodle_rubout", "doodle_tear", "doodle_turn", "hose_iris", "hose_pass", "kantha_pullthread", "kantha_sewover", "kantha_turncloth", "kantha_unroll", "light_lampdown", "light_match", "retro_door", "retro_steps"],
  lens: { normal: 34, tender: 28, power: 50, warpMax: 2.2 },
  moves: { hold: 30, creep: 26, pan: 14, push: 14, crane: 8, pull: 6, crash: 2 },
  speed: { creep: 0.03, push: 0.18, pan: 0.2, crash: 0.5 },
  telling: { reveal: { hook: ["panel", "person"], place: ["panel", "person"], turn: ["reaction", "person"], contact: ["hands", "person"], deed: ["feet", "hands", "person"], thing: ["hands", "thing"], "close-out": ["panel"] }, withWhom: "victim", delay: { max: 0.8, share: 0.25 }, shows: ["person", "hands", "feet", "panel", "thing", "reaction"], joke: "oneWrongPanel", hold: "on" },
  tempers: {
    comic: { seconds: 2.2, min: 1, max: 4, light: "three clear values, plain yellow behind", change: 1.8 },
    tender: { seconds: 3.6, min: 2, max: 6, light: "wide mid tone, few blacks", change: 3 },
    tense: { seconds: 2.6, min: 1.2, max: 5, light: "heavy blacks, one lit side", change: 2 },
    action: { seconds: 1.2, min: 0.5, max: 2.2, light: "black and white, one hot colour", change: 0.8, sizes: { full: 34, wide: 30, insert: 10 } },
  },
  talk: 2.4,
  holdAfterJoke: 0.8,
  faces: { px: 110, share: 0.4, every: 3 },
  openings: ["splash", "fist-at-the-glass", "eye-strip", "worm"],
  endings: ["white-below", "held-object", "wide-behind", "full-high", "est-high"],
  cutOn: "hit",
  joins: { hard: 86, comic_panels: 12, comic_impact: 2 },
  blocking: { gap: [0.4, 1.4], depth: 1, turnOut: 30, row: "stack", listener: "still" },
  place: { face: [0.5, 0.36], headroom: 0.12, near: 0.15 },
  feel: { small: ["roof-view"], strong: ["worm"], secret: ["wide-through"], close: ["close-three"], lonely: ["est-high"], fast: ["fist-at-the-glass"] },
  signatures: [
    { id: "splash", for: ["hook", "scale", "turn"], view: { yaw: 18, pitch: -20, fov: 46, share: 0.28, move: { kind: "creep", amount: 0.05 } }, max: 1 },
    { id: "fist-at-the-glass", for: ["hook", "contact", "deed"], view: { yaw: 16, pitch: -4, fov: 50, share: 0.6 }, max: 2 },
    { id: "eye-strip", for: ["hook", "listen", "turn"], view: { yaw: 0, pitch: 0, fov: 24, share: 1.6 }, max: 1 },
    { id: "roof-view", for: ["place", "result", "crowd"], view: { yaw: 24, pitch: 40, fov: 40, share: 0.2 }, max: 2, needs: ["outdoor"] },
    { id: "white-below", for: ["close-out"], view: { yaw: 20, pitch: 10, fov: 34, share: 0.3 }, max: 1 },
    { id: "held-object", for: ["close-out", "thing"], view: { yaw: 20, pitch: 20, fov: 28, share: 0.25 }, max: 1, needs: ["thing"] },
  ],
  own,
};
