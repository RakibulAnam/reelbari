import { own } from "./own/retro3d";
import type { DirectorProfile } from "./types";

/** retro3d: the watcher in the corner: the camera was there before the people, looks for a long time, and moves only once it has decided to. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "retro3d",
  projection: "lens",
  sizes: { est: 15, wide: 38, two: 8, full: 12, medium: 14, close: 5, insert: 8 },
  angles: { high: 36, front: 14, three: 20, low: 26, top: 4 },
  idioms: { hook: [["empty-corner", 0.9]], place: [["corner-watcher", 0.8], ["long-lane", 0.6]], talk: [["depth-shoulder", 0.7], ["corner-watcher", 0.5], ["two-high", 0.6]], listen: [["depth-shoulder", 0.6]], deed: [["kerb-eye", 0.7]], turn: [["fog-door", 0.7], ["kerb-eye", 0.9]], thing: [["big-small-thing", 0.8], ["two-high", 0.7]], contact: [["two-high", 0.8]], ride: [["ride-mount", 0.7]], look: [["wide-through", 0.6]] },
  never: ["crash", "dissolve", "glitch", "iris", "page", "two-low", "whip", "clay_pass", "clay_squash", "clay_turntable", "comic_impact", "comic_panels", "doodle_fold", "doodle_rubout", "doodle_tear", "doodle_turn", "hose_iris", "hose_pass", "kantha_pullthread", "kantha_sewover", "kantha_turncloth", "kantha_unroll", "light_lampdown", "light_match"],
  lens: { normal: 44, tender: 34, power: 56, warpMax: 1.4 },
  moves: { hold: 66, track: 14, pull: 6, arc: 4, crane: 4, mount: 6 },
  speed: { track: 1.4, arc: 9, crane: 1.5, pull: 1 },
  telling: { reveal: { hook: ["emptyPlace", "sound", "person"], place: ["emptyPlace", "person"], turn: ["sound", "person"], listen: ["reaction", "person"], thing: ["thing", "hands"], deed: ["person"], "close-out": ["emptyPlace"] }, withWhom: "watcher", delay: { max: 1.8, share: 0.4 }, shows: ["person", "hands", "thing", "reaction", "sound", "emptyPlace"], joke: "saidFlatFromAfar", hold: "on" },
  tempers: {
    comic: { seconds: 2.8, min: 1.6, max: 5, light: "flat noon light", change: 2.5 },
    tender: { seconds: 4.6, min: 3, max: 7, light: "low sun through a window, thin fog", change: 3.5 },
    tense: { seconds: 4, min: 2, max: 7, light: "fog close to the eye, one bulb", change: 3.5, sizes: { wide: 46, est: 18 } },
    action: { seconds: 1.3, min: 0.6, max: 2.5, light: "hard side light", change: 1 },
  },
  talk: 2.8,
  holdAfterJoke: 1.2,
  faces: { px: 110, share: 0.4, every: 3 },
  openings: ["empty-corner", "long-lane", "fog-door", "big-small-thing", "wide-behind", "est-high"],
  endings: ["leave-them", "empty-again", "wide-behind", "corner-watcher", "est-side"],
  cutOn: "movement",
  joins: { hard: 90, retro_door: 5, retro_steps: 5 },
  blocking: { gap: [0.5, 1.2], depth: 1.2, turnOut: 20, row: "stack", listener: "still" },
  place: { face: [0.5, 0.4], headroom: 0.12, near: 0.35 },
  feel: { small: ["corner-watcher"], strong: ["kerb-eye"], secret: ["wide-through"], close: ["close-three"], lonely: ["long-lane"], fast: ["ride-mount"] },
  signatures: [
    { id: "empty-corner", for: ["hook", "place"], view: { yaw: 20, pitch: 30, fov: 46, share: 0.24, spot: "corner" }, max: 1 },
    { id: "corner-watcher", for: ["place", "talk", "close-out"], view: { yaw: 20, pitch: 28, fov: 46, share: 0.26, spot: "corner" }, max: 4 },
    { id: "kerb-eye", for: ["deed", "turn"], view: { yaw: 8, pitch: -14, fov: 50, share: 0.4 }, max: 2 },
    { id: "long-lane", for: ["hook", "place", "contact"], view: { yaw: 0, pitch: 0, fov: 34, share: 0.18 }, max: 1 },
    { id: "depth-shoulder", for: ["talk", "listen"], view: { yaw: 40, pitch: 2, fov: 40, share: 0.55, near: { kind: "shoulder", edge: "l" } }, max: 4, needs: ["two"] },
    { id: "fog-door", for: ["hook", "turn"], view: { yaw: 0, pitch: 2, fov: 40, share: 0.3 }, max: 1 },
    { id: "big-small-thing", for: ["hook", "thing"], view: { yaw: 4, pitch: -8, fov: 56, share: 0.3 }, max: 1, needs: ["thing"] },
    { id: "leave-them", for: ["close-out"], view: { yaw: 150, pitch: 20, fov: 42, share: 0.18, move: { kind: "crane", amount: 1.5 } }, max: 1 },
    { id: "empty-again", for: ["close-out", "result"], view: { yaw: 20, pitch: 30, fov: 46, share: 0.24, spot: "corner" }, max: 1 },
  ],
  own,
};
