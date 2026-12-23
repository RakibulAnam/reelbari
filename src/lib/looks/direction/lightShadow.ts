import { own } from "./own/lightShadow";
import type { DirectorProfile } from "./types";

/** lightShadow: cruelly calm: the light first, the shadow second, the person last; the camera is locked and the lamp travels. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "lightShadow",
  projection: "cards",
  sizes: { est: 16, wide: 42, two: 20, full: 10, medium: 6, close: 4, insert: 2 },
  angles: { profile: 54, low: 16, front: 10, high: 12, behind: 4, top: 4 },
  idioms: { hook: [["light-finds", 0.8], ["shadow-first", 0.7]], talk: [["two-shadows", 0.6], ["two-profile", 0.7]], turn: [["shadow-first", 0.7]], place: [["long-road", 0.6], ["wide-low", 0.5]], listen: [["lamp-circle", 0.6]], ride: [["ride-side", 0.8]], contact: [["two-profile", 0.7], ["wide-profile", 0.6]], thing: [["two-profile", 0.7], ["wide-profile", 0.5]], deed: [["wide-profile", 0.6]] },
  never: ["arc", "crash", "dissolve", "glitch", "insert-pov", "iris", "med-three", "mount", "ots", "page", "ride-mount", "whip", "worm", "clay_pass", "clay_squash", "clay_turntable", "comic_impact", "comic_panels", "doodle_fold", "doodle_rubout", "doodle_tear", "doodle_turn", "hose_iris", "hose_pass", "kantha_pullthread", "kantha_sewover", "kantha_turncloth", "kantha_unroll", "retro_door", "retro_steps"],
  lens: { normal: 24, tender: 22, power: 28, warpMax: 1 },
  moves: { hold: 78, track: 12, creep: 6, pull: 4 },
  speed: { track: 0.13, creep: 0.006 },
  telling: { reveal: { hook: ["light", "shadow", "person"], place: ["light", "emptyPlace", "person"], turn: ["shadow", "light", "person"], listen: ["shadow", "reaction"], contact: ["shadow", "person"], deed: ["shadow", "person"], "close-out": ["light"] }, withWhom: "watcher", delay: { max: 2, share: 0.5 }, shows: ["person", "shadow", "hands", "light"], joke: "bigShadowSmallOwner", hold: "never" },
  tempers: {
    comic: { seconds: 3.2, min: 2, max: 5, light: "a bright white cloth, one round friendly lamp", change: 2 },
    tender: { seconds: 6, min: 4, max: 9, light: "one small lamp, two people inside its circle", change: 2.5 },
    tense: { seconds: 5, min: 3, max: 9, light: "the lamp gutters, most of the cloth is dark", change: 2.5 },
    action: { seconds: 1.8, min: 0.8, max: 3, light: "lamps pass by and swing the shadows", change: 1, sizes: { wide: 52, est: 18 } },
  },
  talk: 4.5,
  holdAfterJoke: 0.8,
  faces: { px: 80, share: 0.4, every: 3 },
  openings: ["light-finds", "shadow-first", "door-slab", "long-road", "wide-low", "est-side"],
  endings: ["last-light", "long-road-end", "two-shadows", "wide-behind", "est-side", "wide-through"],
  cutOn: "light",
  joins: { hard: 78, light_match: 12, light_lampdown: 10 },
  blocking: { gap: [0.5, 1.2], depth: 0.9, turnOut: 10, row: "apart", listener: "shadow" },
  place: { face: [0.5, 0.44], headroom: 0.14, near: 0.3 },
  feel: { small: ["door-slab"], strong: ["shadow-first"], secret: ["wide-through"], close: ["lamp-circle"], lonely: ["long-road"], fast: ["track-side"] },
  signatures: [
    { id: "light-finds", for: ["hook", "thing"], view: { yaw: 0, pitch: 0, fov: 24, share: 0.26 }, max: 1 },
    { id: "shadow-first", for: ["hook", "turn", "deed"], view: { yaw: 40, pitch: 0, fov: 24, share: 0.36 }, max: 2 },
    { id: "two-shadows", for: ["talk", "contact", "close-out"], view: { yaw: 62, pitch: 0, fov: 24, share: 0.38 }, max: 2, needs: ["two"] },
    { id: "door-slab", for: ["hook", "place", "look"], view: { yaw: 0, pitch: 0, fov: 28, share: 0.17, near: { kind: "door", edge: "l" } }, max: 1, needs: ["door"] },
    { id: "long-road", for: ["place", "ride"], view: { yaw: 62, pitch: -6, fov: 24, share: 0.28, move: { kind: "track", amount: 0.13 } }, max: 2, needs: ["outdoor"] },
    { id: "lamp-circle", for: ["talk", "listen"], view: { yaw: 28, pitch: 6, fov: 24, share: 0.36 }, max: 2 },
    { id: "last-light", for: ["close-out"], view: { yaw: 62, pitch: 0, fov: 24, share: 0.2 }, max: 1 },
    { id: "long-road-end", for: ["close-out"], view: { yaw: 150, pitch: 0, fov: 24, share: 0.2 }, max: 1, needs: ["outdoor"] },
  ],
  own,
};
