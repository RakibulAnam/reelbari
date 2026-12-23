// STUB: a valid draft from the style's bible; the style's builder tunes it
import { own } from "./own/nakshiKantha";
import type { DirectorProfile } from "./types";

/** nakshiKantha: a storyteller who points at one picture on the cloth, then at the next; nothing has depth and the border acts along. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "nakshiKantha",
  projection: "flat",
  sizes: { est: 14, wide: 46, two: 22, full: 10, close: 2, insert: 6 },
  angles: { profile: 64, top: 20, front: 16 },
  idioms: { hook: [["first-stitch", 0.9]], place: [["wide-front", 0.5], ["from-above", 0.6]], talk: [["tree-between", 0.8], ["two-profile", 0.6]], listen: [["upstairs-memory", 0.6]], ride: [["folding-road", 0.8]], thing: [["hand-patch", 0.9]], scale: [["small-under-big", 0.8], ["column", 0.7]], crowd: [["from-above", 0.7]] },
  never: ["arc", "close-three", "crane", "crash", "dissolve", "full-low", "glitch", "insert-pov", "iris", "med-three", "mount", "ots", "page", "push", "ride-behind", "ride-low", "ride-mount", "two-low", "whip", "wide-low", "wide-through", "worm", "clay_pass", "clay_squash", "clay_turntable", "comic_impact", "comic_panels", "doodle_fold", "doodle_rubout", "doodle_tear", "doodle_turn", "hose_iris", "hose_pass", "light_lampdown", "light_match", "retro_door", "retro_steps"],
  lens: { normal: 20, tender: 20, power: 20, warpMax: 1 },
  moves: { hold: 62, pan: 16, track: 14, pull: 8 },
  speed: { pan: 0.2, track: 0.2 },
  telling: { reveal: { hook: ["drawing", "thing", "person"], place: ["border", "drawing", "person"], turn: ["border", "person"], listen: ["person", "border"], thing: ["drawing", "hands"] }, withWhom: "narrator", delay: { max: 1.5, share: 0.4 }, shows: ["person", "drawing", "hands", "thing", "border"], joke: "borderContradicts", hold: "never" },
  tempers: {
    comic: { seconds: 3.2, min: 1.8, max: 5, light: "bright threads on bare cloth", change: 2 },
    tender: { seconds: 4.6, min: 3, max: 7, light: "few colours, wide bare cloth", change: 3.5 },
    tense: { seconds: 2.8, min: 1.5, max: 5, light: "dark patches, the cloth puckers at the edge", change: 2 },
    action: { seconds: 2, min: 1, max: 3.2, light: "red and gold thread, crowded rows", change: 1.2 },
  },
  talk: 3.8,
  holdAfterJoke: 0.7,
  faces: { px: 90, share: 0.4, every: 4 },
  openings: ["first-stitch", "border-gate", "from-above", "wide-front"],
  endings: ["whole-quilt", "last-knot", "empty-place", "column"],
  cutOn: "stroke",
  joins: { hard: 60, kantha_unroll: 16, kantha_sewover: 12, kantha_turncloth: 4, kantha_pullthread: 8 },
  blocking: { gap: [1, 3], depth: 0, turnOut: 0, row: "line", listener: "still" },
  place: { face: [0.5, 0.42], headroom: 0.16, near: 0 },
  feel: { small: ["small-under-big"], strong: ["full-three"], secret: ["upstairs-memory"], close: ["hand-patch"], lonely: ["empty-place"], fast: ["folding-road"] },
  signatures: [
    { id: "first-stitch", for: ["hook"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.21 }, max: 1 },
    { id: "border-gate", for: ["hook", "place"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.24 }, max: 1 },
    { id: "tree-between", for: ["talk", "contact"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.3 }, max: 2, needs: ["two"] },
    { id: "upstairs-memory", for: ["listen", "look", "talk"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.26 }, max: 2 },
    { id: "folding-road", for: ["ride", "deed"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.1, move: { kind: "pan", amount: 0.24 } }, max: 1, needs: ["vehicle"] },
    { id: "hand-patch", for: ["thing", "contact"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.3 }, max: 2, needs: ["thing"] },
    { id: "from-above", for: ["crowd", "place", "result"], view: { yaw: 0, pitch: 75, fov: 20, share: 0.12 }, max: 1 },
    { id: "column", for: ["scale", "look", "close-out"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.12, move: { kind: "pan", amount: 0.6 } }, max: 1 },
    { id: "small-under-big", for: ["scale", "turn"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.1 }, max: 1 },
    { id: "empty-place", for: ["result", "close-out"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.3 }, max: 1 },
    { id: "whole-quilt", for: ["close-out"], view: { yaw: 0, pitch: 0, fov: 20, share: 0.08, move: { kind: "pull", amount: 0.6 } }, max: 1 },
    { id: "last-knot", for: ["close-out"], view: { yaw: 0, pitch: 0, fov: 20, share: 0.1 }, max: 1 },
  ],
  own,
};
