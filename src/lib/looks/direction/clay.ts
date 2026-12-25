import { own } from "./own/clay";
import type { DirectorProfile } from "./types";

/** clay: a patient animator at puppet height: three-quarter, mostly still, and he waits a little longer than is comfortable after a joke. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "clay",
  projection: "lens",
  sizes: { est: 10, wide: 34, two: 24, full: 12, medium: 11, close: 4, insert: 5 },
  angles: { three: 46, front: 18, low: 16, high: 10, profile: 6, top: 4 },
  idioms: { hook: [["small-wrong-thing", 0.8], ["boots-in-the-door", 0.6]], talk: [["eye-to-eye", 0.7], ["two-three", 0.5]], listen: [["med-three", 0.6], ["over-the-teapot", 0.6]], result: [["deadpan", 0.7], ["full-high", 0.5]], place: [["little-world", 0.7], ["wide-three", 0.6]], thing: [["insert-hand", 0.7], ["two-three", 0.5]], turn: [["tiny-giant", 0.7], ["close-three", 0.5]], contact: [["two-three", 0.7], ["wide-three", 0.5]] },
  never: ["crash", "dissolve", "glitch", "insert-pov", /* (at table height it looks through the furniture, and the deed is behind it) */ "wide-profile", "iris", "page", "whip", "comic_impact", "comic_panels", "doodle_fold", "doodle_rubout", "doodle_tear", "doodle_turn", "hose_iris", "hose_pass", "kantha_pullthread", "kantha_sewover", "kantha_turncloth", "kantha_unroll", "light_lampdown", "light_match", "retro_door", "retro_steps"],
  lens: { normal: 32, tender: 25, power: 46, warpMax: 1.3 },
  moves: { hold: 55, creep: 20, track: 8, pull: 5, crane: 4, arc: 4, mount: 4 },
  speed: { creep: 0.012, track: 0.6, crane: 0.33, arc: 5 },
  telling: { reveal: { hook: ["thing", "person"], place: ["thing", "emptyPlace", "person"], turn: ["person", "reaction"], listen: ["reaction", "hands"], thing: ["hands", "thing"], result: ["reaction", "thing"], "close-out": ["reaction"] }, withWhom: "doer", delay: { max: 1.2, share: 0.3 }, shows: ["person", "hands", "feet", "thing", "reaction"], joke: "lateSmallThing", hold: "after" },
  tempers: {
    comic: { seconds: 3, min: 1.5, max: 5, light: "warm lamp, set evenly lit", change: 2.5 },
    tender: { seconds: 5, min: 3, max: 8, light: "one pool of lamplight, the rest a third as bright", change: 4, sizes: { two: 34, medium: 20, close: 8 } },
    tense: { seconds: 4.2, min: 2, max: 7, light: "lamp low and to one side, dark third behind", change: 3 },
    action: { seconds: 1.5, min: 0.8, max: 2.5, light: "full lamp, long shadows on the table", change: 1.2, sizes: { wide: 46, full: 20 } },
  },
  talk: 3,
  holdAfterJoke: 1.3,
  faces: { px: 110, share: 0.5, every: 4 },
  openings: ["small-wrong-thing", "little-world", "boots-in-the-door", "wide-three", "wide-low", "full-high"],
  endings: ["one-lamp-left", "deadpan", "wide-behind", "full-high", "est-high"],
  cutOn: "pose",
  joins: { hard: 86, clay_pass: 6, clay_turntable: 4, clay_squash: 4 },
  blocking: { gap: [0.35, 0.6], depth: 0.5, turnOut: 35, row: "triangle", listener: "busy" },
  place: { face: [0.5, 0.38], headroom: 0.1, near: 0.35 },
  feel: { small: ["little-world"], strong: ["tiny-giant"], secret: ["over-the-teapot"], close: ["med-three"], lonely: ["one-lamp-left"], fast: ["track-side"] },
  signatures: [
    { id: "small-wrong-thing", for: ["hook", "thing"], view: { yaw: 14, pitch: 16, fov: 28, share: 0.2 }, max: 1, needs: ["thing"] },
    { id: "little-world", for: ["hook", "place"], view: { yaw: 18, pitch: 22, fov: 36, share: 0.2, move: { kind: "creep", amount: 0.04 } }, max: 2 },
    { id: "eye-to-eye", for: ["talk", "listen"], view: { yaw: 20, pitch: 0, fov: 32, share: 0.38 }, max: 4, needs: ["two"] },
    { id: "deadpan", for: ["listen", "result"], view: { yaw: 0, pitch: 0, fov: 28, share: 0.34 }, max: 3 },
    { id: "over-the-teapot", for: ["listen", "talk", "thing"], view: { yaw: -24, pitch: -4, fov: 30, share: 0.36, near: { kind: "thing", edge: "b" } }, max: 2, needs: ["indoor"] },
    { id: "boots-in-the-door", for: ["hook", "deed"], view: { yaw: 10, pitch: -10, fov: 44, share: 0.46 }, max: 1, needs: ["door"] },
    { id: "tiny-giant", for: ["turn", "look"], view: { yaw: 12, pitch: -14, fov: 46, share: 0.5, move: { kind: "crane", amount: 0.4 } }, max: 1 },
    { id: "one-lamp-left", for: ["close-out"], view: { yaw: 18, pitch: 20, fov: 36, share: 0.18, move: { kind: "pull", amount: 0.15 } }, max: 1 },
  ],
  own,
};
