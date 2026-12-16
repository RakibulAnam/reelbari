/**
 * Hand-written designed pieces (src/remotion/stage/design.ts), the way the AI set builder is asked to write
 * them: one of every use. scripts/check-stage.ts lays them out and scripts/build-demo.ts draws them.
 * Sizes are centimetres; `at` is each solid's centre (x from the middle, y up from the floor, z from the back).
 */
import { BuildSchema, type Build } from "../src/remotion/stage/design";

const WOOD = "#9a6a44", WOOD_D = "#6e4630", STEEL = "#c9d1d9", DARK = "#2b2d3a";

const raw = [
  {
    id: "chair", what: "wooden chair", use: "seat", size: [46, 92, 46], places: 1, seatHeight: 46, seatX: [0],
    parts: [
      { shape: "box", at: [0, 69, 3], size: [46, 46, 5], color: WOOD, finish: "wood", round: 0.2 },
      { shape: "box", at: [-20, 21, 4], size: [5, 42, 5], color: WOOD_D },
      { shape: "box", at: [20, 21, 4], size: [5, 42, 5], color: WOOD_D },
      { shape: "box", at: [-20, 21, 42], size: [5, 42, 5], color: WOOD_D },
      { shape: "box", at: [20, 21, 42], size: [5, 42, 5], color: WOOD_D },
      { shape: "box", at: [0, 43, 23], size: [46, 6, 46], color: "#c8553d", finish: "cloth", round: 0.3 },
    ],
  },
  {
    id: "hospitalbed", what: "hospital bed with a drip stand", use: "bed", size: [205, 185, 90], places: 1, seatHeight: 54,
    parts: [
      // drip stand at the head, behind
      { shape: "box", at: [-100, 2, 12], size: [20, 4, 20], color: DARK },
      { shape: "cyl", at: [-100, 92, 12], size: [3, 180, 3], color: STEEL, finish: "metal" },
      { shape: "box", at: [-100, 178, 12], size: [22, 3, 3], color: STEEL, finish: "metal" },
      { shape: "box", at: [-92, 160, 12], size: [12, 22, 5], color: "#bfe6f5", finish: "glass", round: 0.5 },
      // the bed
      { shape: "box", at: [-93, 55, 45], size: [5, 70, 90], color: "#8fb8d8", round: 0.3 },
      { shape: "box", at: [93, 45, 45], size: [5, 50, 90], color: "#8fb8d8", round: 0.3 },
      { shape: "cyl", at: [-88, 15, 8], size: [6, 30, 6], color: STEEL, finish: "metal" },
      { shape: "cyl", at: [88, 15, 8], size: [6, 30, 6], color: STEEL, finish: "metal" },
      { shape: "cyl", at: [-88, 15, 82], size: [6, 30, 6], color: STEEL, finish: "metal" },
      { shape: "cyl", at: [88, 15, 82], size: [6, 30, 6], color: STEEL, finish: "metal" },
      { shape: "box", at: [0, 34, 45], size: [184, 8, 88], color: STEEL, finish: "metal" },
      { shape: "box", at: [0, 46, 45], size: [180, 16, 86], color: "#fbf7ee", finish: "cloth", round: 0.4 },
      { shape: "box", at: [-66, 59, 45], size: [40, 10, 52], color: "#ffffff", finish: "cloth", round: 0.8 },
      { shape: "box", at: [38, 58, 45], size: [100, 9, 88], color: "#6fb3a2", finish: "cloth", round: 0.6 },
    ],
  },
  {
    id: "treadmill", what: "treadmill", use: "decor", size: [140, 135, 62], places: 0,
    parts: [
      { shape: "box", at: [-8, 9, 31], size: [124, 12, 58], color: DARK, round: 0.3 },
      { shape: "box", at: [-8, 16, 31], size: [112, 3, 46], color: "#55586a" },
      { shape: "box", at: [48, 70, 5], size: [6, 112, 6], color: STEEL, finish: "metal", tilt: 8 },
      { shape: "box", at: [48, 70, 57], size: [6, 112, 6], color: STEEL, finish: "metal", tilt: 8 },
      { shape: "box", at: [34, 104, 57], size: [44, 5, 5], color: DARK },
      { shape: "box", at: [56, 126, 31], size: [26, 18, 60], color: DARK, round: 0.3 },
      { shape: "panel", at: [56, 127, 62], size: [18, 11, 1], color: "#7dffb0", glow: true },
    ],
  },
  {
    id: "counter", what: "grocery shop counter with shelves of goods behind it", use: "counter", size: [150, 185, 140], places: 1,
    parts: [
      // shelves against the wall
      { shape: "box", at: [0, 92, 14], size: [150, 184, 28], color: WOOD_D, finish: "wood" },
      { shape: "box", at: [0, 174, 16], size: [138, 4, 28], color: WOOD },
      { shape: "box", at: [0, 134, 16], size: [138, 4, 28], color: WOOD },
      { shape: "box", at: [-48, 148, 20], size: [22, 24, 16], color: "#e05a47" },
      { shape: "cyl", at: [-18, 148, 20], size: [16, 24, 16], color: "#f2c94c" },
      { shape: "box", at: [12, 146, 20], size: [24, 20, 16], color: "#4f9bd9" },
      { shape: "cyl", at: [44, 148, 20], size: [18, 24, 18], color: "#7cc47a" },
      // the counter people are served over
      { shape: "box", at: [0, 44, 112], size: [142, 88, 50], color: WOOD, finish: "wood", label: "মুদি দোকান" },
      { shape: "box", at: [0, 91, 112], size: [150, 6, 56], color: "#c69a6c", finish: "wood" },
      { shape: "box", at: [44, 104, 112], size: [26, 20, 22], color: DARK, round: 0.2 },
      { shape: "cyl", at: [-44, 106, 112], size: [18, 24, 18], color: "#f6e6b8", finish: "glass" },
    ],
  },
  {
    id: "doorway", what: "open doorway with a wooden frame", use: "doorway", size: [100, 214, 16], places: 0,
    parts: [
      { shape: "box", at: [-45, 104, 8], size: [10, 208, 16], color: WOOD_D, finish: "wood" },
      { shape: "box", at: [45, 104, 8], size: [10, 208, 16], color: WOOD_D, finish: "wood" },
      { shape: "box", at: [0, 208, 8], size: [100, 12, 16], color: WOOD_D, finish: "wood" },
    ],
  },
  {
    id: "rickshaw", what: "cycle rickshaw with a hood", use: "vehicle", size: [215, 192, 96], places: 2, seatHeight: 62, seatX: [-52, 42],
    parts: [
      // wheels: flat balls are discs
      { shape: "ball", at: [-52, 34, 4], size: [68, 68, 5], color: DARK },
      { shape: "ball", at: [84, 34, 48], size: [68, 68, 5], color: DARK },
      // the frame, the footboard and the pedals
      { shape: "cyl", at: [22, 50, 48], size: [120, 5, 5], color: "#2f7d6b", finish: "metal", lie: true },
      { shape: "box", at: [-4, 34, 48], size: [44, 5, 70], color: "#2f7d6b" },
      { shape: "box", at: [84, 82, 48], size: [5, 62, 5], color: STEEL, finish: "metal", tilt: -14 },
      { shape: "box", at: [70, 112, 48], size: [8, 8, 46], color: DARK, round: 0.6 },
      { shape: "box", at: [42, 58, 48], size: [22, 8, 18], color: DARK, round: 0.6 },
      // the carriage: seat, back and hood
      { shape: "box", at: [-52, 55, 48], size: [78, 14, 80], color: "#d64545", finish: "cloth", round: 0.3 },
      { shape: "box", at: [-88, 92, 48], size: [9, 62, 80], color: "#d64545", finish: "cloth", round: 0.4, tilt: -8 },
      { shape: "box", at: [-94, 138, 6], size: [4, 96, 4], color: DARK },
      { shape: "box", at: [-94, 138, 90], size: [4, 96, 4], color: DARK },
      { shape: "box", at: [-56, 188, 48], size: [92, 8, 90], color: "#3f6fd0", finish: "cloth", round: 0.7 },
      // the near side
      { shape: "box", at: [-52, 50, 92], size: [80, 30, 4], color: "#f2c94c", round: 0.3 },
      { shape: "ball", at: [-52, 34, 94], size: [68, 68, 5], color: DARK },
    ],
  },
  {
    id: "wallclock", what: "round wall clock", use: "wall", size: [40, 40, 6], places: 0, hangs: 195,
    parts: [
      { shape: "ball", at: [0, 20, 2], size: [40, 40, 4], color: DARK },
      { shape: "ball", at: [0, 20, 3], size: [33, 33, 5], color: "#fff9ea" },
      { shape: "box", at: [0, 26, 6], size: [2, 13, 1], color: DARK },
      { shape: "box", at: [5, 20, 6], size: [10, 2, 1], color: DARK },
    ],
  },
  {
    id: "streetlamp", what: "street lamp", use: "light", size: [50, 290, 20], places: 0,
    parts: [
      { shape: "box", at: [0, 4, 10], size: [26, 8, 20], color: DARK },
      { shape: "cyl", at: [0, 145, 10], size: [6, 280, 6], color: "#4a4d5c", finish: "metal" },
      { shape: "box", at: [14, 282, 10], size: [34, 5, 5], color: "#4a4d5c" },
      { shape: "cone", at: [26, 272, 10], size: [26, 16, 20], color: DARK },
      { shape: "ball", at: [26, 262, 10], size: [14, 14, 14], color: "#ffe9a8", glow: true },
    ],
  },
];

export const DEMO_BUILDS: Build[] = raw.map((b) => BuildSchema.parse(b));
