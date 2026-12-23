// STUB: a valid draft from the style's bible; the style's builder tunes it
import { own } from "./own/rubberHose";
import type { DirectorProfile } from "./types";

/** rubberHose: a bandleader in the stalls: whole bodies on a turning drum, every cut and step on the beat, the gag inside the picture. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "rubberHose",
  projection: "drum",
  sizes: { est: 8, wide: 50, two: 22, full: 14, close: 4, insert: 2 },
  angles: { front: 57, profile: 33, low: 5, high: 3, top: 2 },
  idioms: { hook: [["curtain-stage", 0.7], ["prop-bow", 0.7]], talk: [["seesaw", 0.8], ["two-front", 0.6]], deed: [["turntable", 0.7], ["full-front", 0.6]], contact: [["long-arm", 0.7]], turn: [["balloon-face", 0.7]], thing: [["prop-bow", 0.8]], ride: [["ride-side", 0.8]] },
  never: ["arc", "creep", "dissolve", "full-behind", "glitch", "insert-pov", "med-three", "mount", "ots", "page", "ride-mount", "wide-behind", "wide-through", "clay_pass", "clay_squash", "clay_turntable", "comic_impact", "comic_panels", "doodle_fold", "doodle_rubout", "doodle_tear", "doodle_turn", "kantha_pullthread", "kantha_sewover", "kantha_turncloth", "kantha_unroll", "light_lampdown", "light_match", "retro_door", "retro_steps"],
  lens: { normal: 22, tender: 22, power: 26, warpMax: 1 },
  moves: { hold: 68, track: 18, push: 8, crash: 3, crane: 3 },
  speed: { track: 0.22, push: 0.12, crash: 0.5 },
  telling: { reveal: { hook: ["sound", "thing", "person"], place: ["thing", "person"], deed: ["feet", "person"], turn: ["person", "reaction"], thing: ["thing", "hands"] }, withWhom: "crowd", delay: { max: 1.5, share: 0.4 }, shows: ["person", "thing", "feet", "hands"], joke: "thirdTimeTwist", hold: "before" },
  tempers: {
    comic: { seconds: 4, min: 1.5, max: 8, light: "full stage light", change: 2 },
    tender: { seconds: 6, min: 4, max: 8, light: "half the lights, one soft spot", change: 4 },
    tense: { seconds: 3, min: 1.5, max: 6, light: "eyes in the black, one spot", change: 2 },
    action: { seconds: 2, min: 1, max: 3, light: "full light, the drum spins", change: 1 },
  },
  talk: 4,
  holdAfterJoke: 1,
  faces: { px: 130, share: 0.5, every: 5 },
  openings: ["curtain-stage", "prop-bow", "shoes-first", "hole-in-the-dark"],
  endings: ["iris-on-the-tail", "everybody-band", "full-front", "curtain-stage"],
  cutOn: "beat",
  joins: { hard: 72, hose_pass: 16, hose_iris: 12 },
  blocking: { gap: [0.5, 1], depth: 0.15, turnOut: 60, row: "line", listener: "busy" },
  place: { face: [0.5, 0.46], headroom: 0.22, near: 0 },
  feel: { small: ["curtain-stage"], strong: ["full-front"], secret: ["hole-in-the-dark"], close: ["balloon-face"], lonely: ["hole-in-the-dark"], fast: ["turntable"] },
  signatures: [
    { id: "curtain-stage", for: ["hook", "place", "crowd", "close-out"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.3 }, max: 2 },
    { id: "turntable", for: ["deed", "ride"], view: { yaw: 62, pitch: 0, fov: 22, share: 0.32, move: { kind: "track", amount: 0.22 } }, max: 2 },
    { id: "seesaw", for: ["talk", "listen"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.42 }, max: 2, needs: ["two"] },
    { id: "long-arm", for: ["contact", "thing"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.38 }, max: 1, needs: ["two"] },
    { id: "balloon-face", for: ["turn"], view: { yaw: 0, pitch: 0, fov: 22, share: 1.3 }, max: 1 },
    { id: "prop-bow", for: ["hook", "thing"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.25 }, max: 1, needs: ["thing"] },
    { id: "shoes-first", for: ["hook", "deed"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.4 }, max: 1 },
    { id: "hole-in-the-dark", for: ["hook", "look", "turn"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.34 }, max: 1 },
    { id: "everybody-band", for: ["crowd", "close-out"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.38 }, max: 1 },
    { id: "iris-on-the-tail", for: ["close-out"], view: { yaw: 0, pitch: 0, fov: 22, share: 0.3 }, max: 1 },
  ],
  own,
};
