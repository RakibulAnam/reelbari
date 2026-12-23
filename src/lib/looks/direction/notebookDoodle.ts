// STUB: a valid draft from the style's bible; the style's builder tunes it
import { own } from "./own/notebookDoodle";
import type { DirectorProfile } from "./types";

/** notebookDoodle: a ten-year-old narrator with a pen: he has a page and no camera, and draws the important thing again, bigger. A join nobody has drawn yet is a hard cut. */
export const profile: DirectorProfile = {
  id: "notebookDoodle",
  projection: "page",
  sizes: { est: 24, wide: 42, two: 14, full: 12, close: 4, insert: 4 },
  angles: { profile: 56, front: 24, top: 20 },
  idioms: { hook: [["wrong-drawing", 0.9], ["title-in-the-way", 0.6]], place: [["tipped-town", 0.8]], talk: [["two-on-a-rule", 0.7]], ride: [["ride-map", 0.8], ["rule-road", 0.7]], thing: [["drawn-bigger", 0.8]], result: [["red-verdict", 0.7]], scale: [["not-to-scale", 0.8]], crowd: [["top", 0.6]] },
  never: ["arc", "crane", "crash", "dissolve", "full-low", "glitch", "iris", "med-three", "mount", "ots", "push", "ride-low", "ride-mount", "two-low", "whip", "wide-low", "wide-through", "worm", "clay_pass", "clay_squash", "clay_turntable", "comic_impact", "comic_panels", "hose_iris", "hose_pass", "kantha_pullthread", "kantha_sewover", "kantha_turncloth", "kantha_unroll", "light_lampdown", "light_match", "retro_door", "retro_steps"],
  lens: { normal: 20, tender: 20, power: 20, warpMax: 1 },
  moves: { hold: 56, track: 16, pan: 18, pull: 10 },
  speed: { track: 0.14, pan: 0.3 },
  telling: { reveal: { hook: ["drawing", "note", "person"], place: ["drawing", "person"], turn: ["drawing", "note", "person"], thing: ["drawing", "thing"], result: ["note", "person"], listen: ["person", "note"] }, withWhom: "narrator", delay: { max: 1.2, share: 0.35 }, shows: ["person", "drawing", "thing", "note"], joke: "crossedOut", hold: "never" },
  tempers: {
    comic: { seconds: 2.4, min: 1.2, max: 4, light: "white paper, yellow marker on one word", change: 1.6 },
    tender: { seconds: 5, min: 3, max: 8, light: "bare page, pencil shade under one thing", change: 4 },
    tense: { seconds: 2.6, min: 1.4, max: 5, light: "scribbled dark growing from one edge", change: 2 },
    action: { seconds: 1.5, min: 0.7, max: 2.6, light: "white paper, thick strokes", change: 1 },
  },
  talk: 3.2,
  holdAfterJoke: 0.7,
  faces: { px: 120, share: 0.4, every: 5 },
  openings: ["wrong-drawing", "title-in-the-way", "tipped-town", "shoes-drawn-first"],
  endings: ["whole-page", "last-word", "pen-taken", "red-verdict"],
  cutOn: "stroke",
  joins: { hard: 60, doodle_turn: 20, doodle_rubout: 10, doodle_fold: 6, doodle_tear: 4 },
  blocking: { gap: [0.8, 1.6], depth: 0, turnOut: 0, row: "line", listener: "busy" },
  place: { face: [0.5, 0.45], headroom: 0.2, near: 0 },
  feel: { small: ["not-to-scale"], strong: ["drawn-bigger"], secret: ["red-verdict"], close: ["drawn-bigger"], lonely: ["whole-page"], fast: ["rule-road"] },
  signatures: [
    { id: "wrong-drawing", for: ["hook"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.3 }, max: 1 },
    { id: "title-in-the-way", for: ["hook"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.28 }, max: 1 },
    { id: "shoes-drawn-first", for: ["hook", "deed"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.3 }, max: 1 },
    { id: "two-on-a-rule", for: ["talk", "listen"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.27 }, max: 3, needs: ["two"] },
    { id: "red-verdict", for: ["result", "close-out", "thing"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.28 }, max: 2 },
    { id: "rule-road", for: ["ride", "deed"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.14, move: { kind: "pan", amount: 0.3 } }, max: 1 },
    { id: "tipped-town", for: ["hook", "place", "ride"], view: { yaw: 0, pitch: 75, fov: 20, share: 0.12 }, max: 1, needs: ["outdoor"] },
    { id: "drawn-bigger", for: ["thing", "contact"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.3 }, max: 2, needs: ["thing"] },
    { id: "not-to-scale", for: ["scale", "turn"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.1 }, max: 1 },
    { id: "whole-page", for: ["close-out"], view: { yaw: 0, pitch: 0, fov: 20, share: 0.1, move: { kind: "pull", amount: 0.6 } }, max: 1 },
    { id: "last-word", for: ["close-out"], view: { yaw: 62, pitch: 0, fov: 20, share: 0.2 }, max: 1 },
    { id: "pen-taken", for: ["close-out"], view: { yaw: 0, pitch: 0, fov: 20, share: 0.4 }, max: 1 },
  ],
  own,
};
