import * as THREE from "three";
import { shade } from "../place/light";
import { BASE, FLOOR, frameOf, partAt, type Placed } from "../stage/catalog";
import type { Build } from "../stage/design";
import { Bench, Px, label } from "./cast3";
import type { Look3 } from "./look3";
import { depthAt, WALL } from "./space3";

/**
 * THE SET'S OWN PIECES in the round: bed, stall, door, tree, rickshaw ... Each is made in the very pixels the 2D stage
 * draws it in (stage/pieces.tsx), so its seats, its door and its branch are where the staging puts people, and gets a
 * real thickness. `foot` is the row (from the floor line) it stands on: that decides its depth.
 */
export type State = { open: number; on: number; blanket: number; knock: number; turn: number };
export type Now = { night: boolean; dark: boolean; room: boolean; st: Record<string, number>; frame: number };
type Def = { foot: number; wall?: boolean; make: (p: Px, q: Placed, s: Now) => void };
const WOOD = "#a8683c", WOOD_D = "#7d4a2b", WOOD_L = "#cf9258", GOLD = "#edb53c", INK = "#2c2530";

const chair = (p: Px, x: number, z = -46, flip = 1) => {
  for (const [dx, dz, h] of [[-46, 0, 330], [-46, -78, 330], [46, 0, 126], [46, -78, 126]] as const) p.cyl(x + dx * flip, BASE, h, 9, 8, WOOD_L, { z: z + dz + 39 });
  p.box(x - 58, 88, 116, 22, WOOD, { t: 100, z }); p.box(x - 46 * flip - 11, -112, 22, 66, WOOD, { t: 92, z }); p.box(x - 46 * flip - 9, -20, 18, 34, WOOD_D, { t: 88, z });
};
const door = (p: Px, x0: number, top: number, w0: number, s: Now, col: string, room = "#ffdf9c") => {
  const open = s.st.open ?? 0, w = w0 * (1 - open * 0.8), h = -top, x = x0 + w0 - w + (s.st.knock ? Math.sin(s.frame * 2.6) * 5 * s.st.knock : 0);
  // behind it: a lit room when it stands open, else the dark
  p.box(x0 - 90, top - 60, w0 + 180, h + 60, open > 0.03 ? room : "#33241f", { t: 8, z: -230, on: open > 0.03 ? "glow" : "matte" });
  p.box(x, top + 4, w, h - 4, open > 0.3 ? WOOD_D : col, { t: 22, z: -14 + open * 14 });
  if (w > 90) for (const [y, k] of [[46, 0.36], [46 + h * 0.44, 0.4]] as const) p.box(x + w * 0.15, top + y, w * 0.7, h * k, shade(col, -0.18), { t: 14, z: -3 + open * 14 });
  p.ball(x + 22, top + h * 0.52, 12, 12, GOLD, { z: 6 + open * 14, on: "metal" });
};
/** what a wall is cut open for, px: x, top (from the floor line), width, height */
export const HOLES: Record<string, [number, number, number, number]> = { door: [18, -774, 270, 780], window: [14, -944, 364, 446] };
const jar = (p: Px, x: number, y: number, col: string, k = 1, z = 0) => { p.cyl(x, y, 62 * k, 20 * k, 21 * k, col, { z }); p.cyl(x, y - 60 * k, 12 * k, 17 * k, 19 * k, "#c94034", { z }); };
const books = ["#d2382d", "#3f7fbf", GOLD, "#2e8b8b", "#e8825a", "#8a6fc9", "#f4efe0"];

export const PIECES: Record<string, Def> = {
  window: { foot: 0, wall: true, make: (p, q, s) => {
    const c = q.color ?? "#d2744a", x = 16, y = -940, w = 360, h = 440;
    p.box(x + 8, y + 8, w - 16, h - 16, s.night ? "#33479a" : "#a9dcf6", { t: 6, z: -16, on: "glow" });
    if (s.night) { p.ball(x + 262, y + 110, 44, 44, "#fff2c4", { z: -8, rz: 6, on: "glow" }); for (let i = 0; i < 7; i++) p.ball(x + 50 + ((i * 97) % 270), y + 50 + ((i * 61) % 300), 5, 5, "#ffffff", { z: -10, rz: 3, on: "glow" }); }
    else { for (const [a, b, r] of [[90, 120, 34], [130, 108, 44], [176, 122, 32]]) p.ball(x + a, y + b, r, r * 0.7, "#ffffff", { z: -9, rz: 8 }); p.ball(x + 90, y + h - 50, 100, 60, "#77b557", { z: -9, rz: 8 }); p.ball(x + 270, y + h - 40, 120, 76, "#5fa24c", { z: -8, rz: 8 }); }
    for (const [a, b, u, v] of [[x - 12, y - 12, w + 24, 30], [x - 12, y + h - 18, w + 24, 30], [x - 12, y, 30, h], [x + w - 18, y, 30, h]]) p.box(a, b, u, v, "#f3e6cc", { t: 44, z: 4 });
    p.box(x + w / 2 - 8, y, 16, h, "#f3e6cc", { t: 24, z: 0 }); p.box(x, y + h * 0.48, w, 14, "#f3e6cc", { t: 22, z: 0 }); p.box(x - 34, y + h + 8, w + 68, 30, WOOD_L, { t: 84, z: 24 });
    p.roll([[x - 60, y - 34, 40], [x + w + 60, y - 34, 40]], 9, WOOD_D); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) p.box(e < 0 ? x - 50 + i * 26 : x + w - 54 + i * 26, y - 30, 30, h + 54, i % 2 ? shade(c, -0.12) : c, { t: 28, z: 34 + (i % 2) * 8, rot: e * -0.8 });
  } },
  clock: { foot: 0, wall: true, make: (p, _q, s) => {
    const cx = 80, cy = -850, t = 600 + s.frame / 30; p.ball(cx, cy, 72, 72, "#c8382c", { rz: 22 }); p.ball(cx, cy, 58, 58, "#fff7e2", { z: 14, rz: 14 });
    for (let i = 0; i < 12; i++) p.ball(cx + Math.sin(i * 0.5236) * 46, cy - Math.cos(i * 0.5236) * 46, i % 3 ? 3 : 5.5, i % 3 ? 3 : 5.5, INK, { z: 24, rz: 4 });
    const hand = (a: number, l: number, r: number, c: string) => p.roll([[cx, cy, 32], [cx + Math.sin(a) * l, cy - Math.cos(a) * l, 32]], r, c); hand((t / 60 / 12) * 6.283, 28, 5, INK); hand((t / 60) * 6.283, 42, 4, INK); p.ball(cx, cy, 7, 7, "#d2382d", { z: 34 });
  } },
  calendar: { foot: 0, wall: true, make: (p) => { p.box(10, -705, 110, 150, "#fff8ea", { t: 10 }); p.box(10, -705, 110, 44, "#d2382d", { t: 18, z: 2 }); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) p.box(22 + c * 18, -646 + r * 20, 11, 11, r === 1 && c === 3 ? "#d2382d" : "#b9b2a2", { t: 6, z: 6 }); p.ball(65, -712, 8, 8, INK, { z: 10 }); } },
  picture: { foot: 0, wall: true, make: (p, q) => { p.box(10, -860, 180, 230, WOOD, { t: 30 }); p.box(26, -844, 148, 198, "#bfe3f5", { t: 10, z: 14 }); p.ball(70, -680, 52, 40, q.color ?? "#6dae6a", { z: 18, rz: 8 }); p.ball(130, -684, 48, 52, shade(q.color ?? "#6dae6a", -0.12), { z: 18, rz: 9 }); p.ball(134, -796, 20, 20, "#ffd76a", { z: 20, rz: 7 }); } },
  blackboard: { foot: 0, wall: true, make: (p, q) => { p.box(0, -830, 560, 380, WOOD, { t: 28 }); p.box(18, -812, 524, 344, "#2c6152", { t: 12, z: 12 }); if (q.label) p.text(q.label, 280, -640, 470, 120, "#f4f1e4", 22); else for (const [x, y, w] of [[70, -710, 260], [70, -640, 340], [70, -570, 200]]) p.roll([[x, y, 20], [x + w, y, 20]], 4, "#f4f1e4"); p.box(20, -452, 520, 16, WOOD_L, { t: 40, z: 26 }); p.box(380, -466, 70, 14, "#f4f1e4", { t: 16, z: 34 }); } },
  sign: { foot: 0, wall: true, make: (p, q) => { const c = q.color ?? "#d2382d"; p.box(0, -990, 460, 130, c, { t: 34 }); for (const [x, y, w, h] of [[10, -982, 440, 9], [10, -876, 440, 9], [10, -982, 9, 114], [441, -982, 9, 114]]) p.box(x, y, w, h, GOLD, { t: 16, z: 16 }); p.text(q.label || "দোকান", 230, -925, 400, 90, "#fff8e0", 24); } },
  tv: { foot: 0, wall: true, make: (p, _q, s) => {
    const on = (s.st.on ?? 0) > 0.5; p.box(0, -710, 360, 220, "#2a2c3a", { t: 60, z: 10 }); p.box(16, -694, 328, 188, on ? ["#6fd0ff", "#ff9fbc", "#ffd76a"][Math.floor(s.frame / 20) % 3] : "#3a3e54", { t: 10, z: 38, on: on ? "glow" : "gloss" });
    if (on) { p.ball(110, -560, 60, 44, "#ffffff", { z: 42, rz: 6, on: "glow" }); p.ball(230, -550, 76, 34, "#f4f0ff", { z: 42, rz: 6, on: "glow" }); } p.ball(336, -500, 5, 5, on ? "#5bff8a" : "#d2382d", { z: 44, on: "glow" });
  } },
  door: { foot: 0, wall: true, make: (p, _q, s) => { door(p, 22, -770, 262, s, WOOD); for (const [x, y, w, h] of [[-6, -800, 30, 800], [282, -800, 30, 800], [-14, -808, 334, 34]]) p.box(x, y, w, h, "#7d4433", { t: 54, z: 0 }); } },

  bed: { foot: BASE, make: (p, q, s) => {
    const T = 90, x = 10, w = 640, c = q.color ?? "#3f7fbf", b = s.st.blanket ?? 0, z = -120;
    p.box(x - 16, T - 190, 44, BASE - T + 190, "#7d4a2b", { t: 270, z }); p.box(x + w - 24, T - 40, 38, BASE - T + 40, "#7d4a2b", { t: 270, z }); p.box(x + 8, T + 44, w - 20, 76, WOOD, { t: 250, z });
    p.box(x + 10, T, w - 26, 56, "#fbeed2", { t: 246, z }); for (let i = 0; i < 9; i++) p.ball(x + 60 + i * 64, T + 30, 9, 9, i % 2 ? GOLD : "#e8825a", { z: z + 124, rz: 5 });
    p.box(x + 28, T - 40, 130, 46, "#ffffff", { t: 190, z, rot: -4 });
    if (s.st.used) { /* somebody lies under it: it is laid over them (moments3.ts) */ } else if (b < 0.03) { p.box(x + w - 180, T - 22, 146, 26, c, { t: 220, z }); p.box(x + w - 172, T - 42, 130, 24, shade(c, 0.14), { t: 212, z }); }
    else { const right = x + w - 30, left = right - 10 - b * 370, n = 7; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, up = 34 + Math.sin(Math.min(1, u * 1.3) * Math.PI) * 58 * b; p.ball(left + (right - left) * u, T + 6, ((right - left) / n) * 0.95, up, i % 2 ? c : shade(c, 0.06), { z, rz: 128 }); } p.box(left - 8, T - 26, 30, 70, GOLD, { t: 244, z }); }
  } },
  sofa: { foot: BASE, make: (p, q) => { const c = q.color ?? "#d0663f"; p.box(30, -92, 500, 250, c, { t: 74, z: -170 }); for (const x of [44, 284]) { p.box(x, -78, 232, 170, shade(c, 0.1), { t: 60, z: -128 }); p.box(x, 94, 232, 62, shade(c, 0.2), { t: 180, z: -70 }); } p.box(34, 150, 492, 56, shade(c, -0.14), { t: 180, z: -84 }); for (const x of [-4, 486]) p.box(x, 14, 78, 196, shade(c, -0.05), { t: 200, z: -86 }); for (const x of [60, 500]) p.cyl(x, BASE, 20, 12, 9, INK, { z: -10 }); p.box(96, 30, 84, 78, GOLD, { t: 34, z: -84, rot: 12 }); } },
  chair: { foot: BASE, make: (p) => chair(p, 92) },
  desk: { foot: BASE, make: (p, _q, s) => {
    chair(p, 120, -92); for (const x of [222, 448]) for (const z of [-14, -122]) p.cyl(x, BASE, 196, 13, 10, WOOD_L, { z }); p.box(196, 14, 280, 28, WOOD, { t: 150, z: -66 }); p.box(246, 42, 178, 68, WOOD_D, { t: 120, z: -62 }); p.ball(335, 78, 9, 9, GOLD, { z: 2 });
    [["#d2382d", 96, 0], ["#3f7fbf", 82, 5], [GOLD, 70, 2]].forEach(([c, w, dx], i) => p.box(226 + (dx as number) + 5, -8 - i * 21, w as number, 21, c as string, { t: 70, z: -60 }));
    p.cyl(420, 14, 12, 24, 28, "#5d6072", { z: -60 }); p.roll([[420, 8, -60], [420, -70, -60], [384, -106, -52]], 5, "#5d6072"); p.cyl(374, -78, 46, 14, 38, s.night ? "#ffd873" : "#e8825a", { z: -48, rot: 24, on: s.night ? "glow" : "matte" });
  } },
  table: { foot: BASE, make: (p, q) => { chair(p, 86, -92); chair(p, 454, -92, -1); for (const x of [166, 374]) for (const z of [-10, -116]) p.cyl(x, BASE, 180, 14, 10, WOOD_L, { z }); p.box(128, 12, 284, 28, WOOD, { t: 158, z: -62 }); const c = q.color ?? "#f4e7cb"; p.box(144, 10, 252, 14, c, { t: 164, z: -60 }); for (let i = 0; i < 6; i++) p.box(146 + i * 42, 22, 38, 52 + (i % 2) * 10, i % 2 ? c : shade(c, -0.08), { t: 12, z: 22 }); p.cyl(270, 11, 10, 56, 42, "#ffffff", { z: -50 }); p.ball(270, -4, 38, 20, "#f0a63f", { z: -50, rz: 34 }); for (const x of [200, 340]) p.cyl(x, 11, 42, 14, 11, "#79c3e6", { z: -40 }); } },
  bench: { foot: BASE, make: (p) => { for (const x of [46, 414]) for (const z of [-14, -80]) p.cyl(x, BASE, 124, 14, 11, WOOD_L, { z }); p.box(8, 86, 444, 28, WOOD, { t: 108, z: -46 }); p.roll([[48, BASE - 46, -46], [412, BASE - 46, -46]], 8, WOOD_D); } },
  almirah: { foot: 40, make: (p, q) => { const c = q.color ?? "#5f93b4"; p.box(10, -520, 250, 548, c, { t: 130, z: -66 }); for (const x of [22, 140]) p.box(x, -500, 108, 500, shade(c, 0.1), { t: 16, z: 4 }); p.box(154, -486, 80, 220, "#cfe9f5", { t: 10, z: 14, on: "gloss" }); for (const x of [120, 146]) p.box(x, -250, 10, 52, GOLD, { t: 20, z: 18, on: "metal" }); for (const x of [28, 242]) p.cyl(x, 40, 16, 13, 10, INK, { z: -20 }); } },
  shelf: { foot: 40, make: (p) => { p.box(10, -500, 240, 540, WOOD_D, { t: 26, z: -106 }); for (const x of [6, 232]) p.box(x, -504, 24, 544, WOOD, { t: 110, z: -56 }); for (let r = 0; r < 5; r++) p.box(10, -506 + r * 130, 240, 20, WOOD, { t: 112, z: -56 }); for (let r = 0; r < 4; r++) for (let i = 0; i < 7; i++) { const h = 68 + ((i * 37 + r * 19) % 34); p.box(31 + i * 28, -376 + r * 130 - h, 25, h, books[(i + r * 3) % 7], { t: 66, z: -46 + ((i * 13) % 9), rot: (i * 7 + r) % 5 === 0 ? 4 : 0 }); } } },
  fridge: { foot: 40, make: (p, q, s) => { const c = q.color ?? "#dfeaf0", open = s.st.open ?? 0; p.box(10, -430, 200, 470, open > 0.3 ? "#fff0b8" : c, { t: 130, z: -70, on: open > 0.3 ? "glow" : "matte" }); if (open > 0.3) { for (const y of [-290, -160]) p.box(22, y, 176, 8, "#c9c6bb", { t: 40, z: 6 }); jar(p, 64, -292, "#6dae6a", 0.8, 8); p.ball(140, -184, 26, 24, "#e8825a", { z: 10 }); p.box(200, -430, 36, 470, c, { t: 150, z: 60 }); } else { p.box(14, -426, 192, 142, c, { t: 20, z: 4 }); p.box(14, -278, 192, 312, c, { t: 20, z: 4 }); for (const [y, h] of [[-380, 60], [-250, 90]]) p.box(28, y, 12, h, "#8d99a5", { t: 22, z: 22, on: "metal" }); p.ball(150, -360, 14, 14, "#d2382d", { z: 18, rz: 7 }); } } },
  counter: { foot: BASE, make: (p, q) => { const c = q.color ?? WOOD; p.box(24, -138, 472, BASE + 138, c, { t: 130, z: -66 }); for (let i = 0; i < 4; i++) p.box(42 + i * 112, -104, 98, BASE + 66, shade(c, 0.1), { t: 18, z: 2 }); p.box(8, -170, 504, 36, WOOD_L, { t: 166, z: -60 }); if (q.label) p.text(q.label, 260, 44, 400, 90, "#fff4d6", 13); p.box(380, -226, 92, 58, "#3b3f58", { t: 60, z: -50 }); p.box(390, -218, 72, 34, "#9be0c8", { t: 10, z: -18 }); jar(p, 74, -168, "#e8a23c", 0.9, -46); jar(p, 124, -168, "#79c3e6", 0.75, -46); } },
  stall: { foot: BASE, make: (p, q, s) => {
    const c = q.color ?? "#d63a2c"; for (const x of [28, 572]) { p.cyl(x, BASE, BASE + 560, 14, 16, WOOD_L, { z: -20 }); p.cyl(x, 150, 710, 13, 14, WOOD_L, { z: -240 }); }
    p.box(38, -470, 524, 620, "#6a4a36", { t: 22, z: -262 }); for (const y of [-330, -210]) p.box(52, y, 496, 16, WOOD_L, { t: 60, z: -226 }); ["#e8825a", GOLD, "#c94b3a", "#f4efe0", "#7cb958", "#3f8fc4"].forEach((k, i) => { jar(p, 96 + i * 80, -330, k, 1, -224); if (i % 2) jar(p, 96 + i * 80, -210, k, 0.8, -224); });
    // the awning: stripes of rolled clay, sloping to the front, with a scalloped hem
    for (let i = 0; i < 9; i++) { const k = i % 2 ? "#fff3da" : c; p.box(-32 + i * 74, -600, 76, 30, k, { t: 330, z: -96, rx: 0.42 }); p.ball(5 + i * 74, -512, 38, 34, k, { z: 56, rz: 15 }); }
    [GOLD, "#d2382d", "#6dae6a", "#3f7fbf", "#e8825a"].forEach((k, i) => { p.roll([[130 + i * 86, -520, 0], [130 + i * 86, -470 + (i % 2) * 20, 0]], 3, INK); p.box(110 + i * 86, -472 + (i % 2) * 20, 40, 52, k, { t: 14, z: 0 }); });
    p.box(16, -164, 568, 30, WOOD_L, { t: 170, z: -60 }); p.box(32, -134, 536, BASE + 134, WOOD, { t: 120, z: -66 }); for (let i = 0; i < 7; i++) p.box(36 + i * 76, -122, 70, BASE + 108, i % 2 ? shade(WOOD, 0.1) : shade(WOOD, -0.06), { t: 16, z: -2 });
    if (q.label) { p.box(84, -60, 432, 120, "#2f6b56", { t: 16, z: 12 }); p.text(q.label, 300, 0, 400, 96, "#fff4d6", 22); }
    p.box(414, -186, 112, 24, "#454860", { t: 80, z: -40 }); p.ball(468, -220, 42, 40, "#b9c0cc", { z: -40, on: "metal" }); p.cyl(468, -252, 12, 12, 20, "#b9c0cc", { z: -40, on: "metal" }); p.roll([[500, -226, -40], [530, -240, -40], [540, -262, -40]], 7, "#b9c0cc", "metal"); p.roll([[440, -250, -40], [450, -280, -40], [486, -280, -40], [496, -250, -40]], 5, INK);
    for (let i = 0; i < 3; i++) p.cyl(80 + i * 52, -162, 38, 18, 13, "#fff4dc", { z: -20 }); jar(p, 254, -162, "#d98a3a", 0.95, -40); jar(p, 306, -162, "#e8c24a", 0.85, -44);
    if (s.dark) p.ball(300, -462, 20, 24, "#ffe08a", { z: -60, on: "glow" });
  } },
  hut: { foot: 0, make: (p, q, s) => {
    const c = q.color ?? "#d9a566"; p.box(40, -600, 158, 600, c, { t: 60, z: -30 }); p.box(384, -600, 156, 600, c, { t: 60, z: -30 }); p.box(190, -600, 204, 48, c, { t: 60, z: -30 }); p.box(46, -590, 488, 590, shade(c, -0.25), { t: 20, z: -260 }); p.box(28, -64, 166, 74, "#a86f44", { t: 40, z: 10 }); p.box(388, -64, 164, 74, "#a86f44", { t: 40, z: 10 });
    door(p, 190, -560, 200, s, WOOD); p.b.on().gable(6.8, 5, 2.9, "#8797a5", p.X(290), p.Y(-580), -1); for (let i = 0; i < 11; i++) p.roll([[-36 + i * 65, -578, 152], [-36 + i * 65, -864, -96]], 9, i % 2 ? "#a9b6c2" : "#94a3b0");
    p.box(424, -436, 96, 120, "#3a2a22", { t: 14, z: 0 }); for (const x of [440, 472, 504]) p.roll([[x, -434, 8], [x, -318, 8]], 5, WOOD_L); if (s.night) p.box(430, -430, 84, 108, "#ffc65a", { t: 8, z: 2, on: "glow" });
  } },
  building: { foot: 0, make: (p, q, s) => {
    const c = q.color ?? "#e6b877"; p.box(10, -1000, 156, 1000, c, { t: 60, z: -30 }); p.box(354, -1000, 156, 1000, c, { t: 60, z: -30 }); p.box(150, -1000, 220, 384, c, { t: 60, z: -30 }); p.box(16, -990, 488, 990, shade(c, -0.2), { t: 20, z: -260 }); p.box(-8, -1040, 536, 48, "#b8693f", { t: 280, z: -110 });
    for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { const x = 50 + i * 150, y = -940 + r * 150, lit = s.night && (r + i) % 2 > 0; p.box(x - 7, y - 7, 126, 120, "#fff0d2", { t: 22, z: 4 }); p.box(x + 4, y + 4, 104, 98, s.night ? (lit ? "#ffd46a" : "#33407a") : "#8fd0ee", { t: 10, z: 14, on: lit ? "glow" : "gloss" }); p.box(x + 51, y, 9, 104, "#fff0d2", { t: 12, z: 18 }); }
    if (q.label) { p.box(58, -716, 404, 88, "#2f6b56", { t: 30, z: 14 }); p.text(q.label, 260, -672, 370, 72, "#fff4d6", 31); } door(p, 160, -620, 200, s, "#4f7d96"); p.box(106, -16, 308, 24, "#a79a86", { t: 90, z: 30 });
  } },
  tree: { foot: 60, make: (p, _q, s) => tree(p, !!s.st.sat) },
  lamp: { foot: 40, make: (p, _q, s) => { p.cyl(55, 50, 30, 26, 34, "#454860"); p.cyl(55, 30, 740, 9, 13, "#5c6178"); p.roll([[55, -700, 0], [62, -744, 0], [120, -762, 0]], 9, "#5c6178"); p.cyl(124, -728, 40, 34, 52, "#3b3f58"); p.ball(124, -724, 34, 22, s.dark ? "#ffe39a" : "#f0e6c8", { on: s.dark ? "glow" : "matte", rz: 30 }); } },
  rickshaw: { foot: 222, make: (p, q, s) => rickshaw(p, q.color ?? "#d8342a", s.st.turn ?? 0) },
  plant: { foot: 60, make: (p) => { p.cyl(75, 60, 84, 52, 36, "#cf6a40"); p.cyl(75, -14, 24, 58, 56, "#b9552f"); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, k = i % 3; p.b.on().blade(0.5, 1.7 + k * 0.4, i % 2 ? "#5fae52" : "#3f8f4a", p.X(75), p.Y(-30), 0, { ry: a, rx: -0.9 - k * 0.22 }); } } },
  rug: { foot: 542, make: (p, q) => { const c = q.color ?? "#2e8b8b"; for (const [k, h, col] of [[350, 7, c], [300, 9, GOLD], [270, 11, shade(c, 0.16)], [120, 13, "#d9573a"]] as const) p.b.on().add(p.b.look.shapes.cyl(k / 100, k / 100, h / 100, 1, 0.36), col, p.X(350), 0, -0.95); } },
  mat: { foot: 470, make: (p, q) => { const c = q.color ?? "#dfb765"; p.box(4, 462, 612, 8, c, { t: 190, z: -92 }); for (let i = 0; i < 5; i++) p.box(6, 459, 608, 8, i % 2 ? "#2e8b57" : "#c0392b", { t: 11, z: -20 - i * 38 }); for (let i = 0; i < 16; i++) p.box(14 + i * 39, 460, 5, 8, shade(c, -0.16), { t: 184, z: -92 }); } },
};

/** a rickshaw from the side, hubs where the 2D one has them (a puller's saddle, bar and pedals are fitted to them) */
export function rickshaw(p: Px, c: string, turn = 0) {
  for (const z of [-92, 8]) p.wheel(120, 130, 90, "#2b2b36", { z, spokes: 10, turn }); p.wheel(412, 150, 70, "#2b2b36", { z: -42, spokes: 8, turn: turn * 1.28 }); p.roll([[120, 130, -100], [120, 130, 16]], 7, "#8b93a0");
  p.box(28, 60, 226, 50, c, { t: 120, z: -42 }); for (let i = 0; i < 4; i++) p.ball(60 + i * 54, 86, 15, 15, i % 2 ? GOLD : "#f4efe0", { z: 20, rz: 5 }); p.box(48, 34, 168, 34, "#2f74c4", { t: 112, z: -42 }); p.box(34, -92, 34, 140, "#2f74c4", { t: 112, z: -42 }); p.box(200, 106, 80, 14, WOOD_L, { t: 110, z: -42 });
  // the hood: hoops of rolled clay with cloth between, open to the front
  for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.36, r = 150, x = 108 - Math.cos(a) * 104, y = 40 - Math.sin(a) * r * 1.5; p.box(x - 34, y - 14, 68, 24, i % 2 ? GOLD : c, { t: 132, z: -42, rot: (a * 180) / Math.PI - 90 }); }
  const F = "#23232d"; p.roll([[120, 130, -42], [305, 115, -42], [338, -34, -42]], 7, F); p.roll([[305, 115, -42], [426, -34, -42]], 7, F); p.roll([[338, -30, -42], [426, -40, -42], [412, 150, -42]], 7, F); p.roll([[426, -40, -42], [432, -96, -42]], 7, F); p.roll([[410, -92, -84], [432, -96, -42], [410, -92, 0]], 6, "#b9c0cc", "metal"); for (const z of [-88, 4]) p.ball(408, -91, 11, 9, INK, { z });
  p.box(316, -62, 62, 20, "#6d3a24", { t: 44, z: -42 }); p.ball(432, -72, 14, 14, "#ffe08a", { z: -30 });
}
/** `sat`: somebody sits in it, so the crown hangs behind them and a little higher */
function tree(p: Px, sat = false) {
  const B = "#8a5430"; p.cyl(190, 64, 400, 44, 62, B); for (const [x, z, r] of [[128, 20, 26], [250, 24, 24], [190, 54, 24]] as const) p.roll([[x, 62, z], [190, -20, 0]], r, B);
  p.roll([[190, -300, 0], [92, -420, 0]], 24, B); p.roll([[190, -300, 0], [290, -430, 0]], 24, B); p.roll([[190, -300, 0], [190, -500, 0]], 28, B);
  const L = ["#4c9a4a", "#5fb052", "#3f8a45", "#74bd55"]; [[70, -430, 128, 0], [310, -440, 134, 0], [190, -560, 150, -20], [190, -440, 120, 60], [110, -540, 96, 50], [276, -548, 100, 40], [190, -470, 130, -80], [20, -390, 70, 30], [366, -388, 72, 30]].forEach(([x, y, r, z], i) => p.ball(x, y - (sat ? 46 : 0), r, r * 0.86, L[i % 4], { z: sat ? Math.min(z, 0) - 120 : z, rz: r * 0.8 }));
}
/** the limb somebody sits on: along x from the trunk, its top where the staging seats them (px from the piece's left edge) */
export function limbForm(look: Look3, x0: number, x1: number, seat: number): THREE.Group {
  const p = new Px(look, 60), d = Math.sign(x1 - x0) || 1, end = x1 + d * 290, y = seat + 18;
  p.roll([[x0, y + 90, 0], [x0 + d * 70, y + 34, 10], [x1, y + 10, 14], [x1 + d * 160, y + 4, 14], [end, y - 14, 10]], 26, "#8a5430"); p.roll([[x1 + d * 200, y, 12], [x1 + d * 250, y - 60, 6]], 11, "#8a5430");
  for (const [dx, dy, r] of [[0, -14, 44], [34, -36, 38], [-24, -44, 34], [-60, -84, 34]]) p.ball(end + dx * d, y + dy, r, r * 0.8, dy < -40 ? "#74bd55" : "#4c9a4a", { z: 10, rz: r * 0.8 });
  return p.build(5);
}

// ───────────── pieces designed for the script (design.ts), in centimetres ─────────────
/** the build in stage units, middle at x 0, foot at y 0, its front face at z 0 */
export function buildForm(b: Build, look: Look3, night: boolean): THREE.Group {
  const f = frameOf(b), k = f.k / 100, bench = new Bench(look);
  b.parts.forEach((s) => {
    const [x, y, z] = partAt(s, f), w = s.size[0] * k, h = s.size[1] * k, d = s.size[2] * k, glow = !!s.glow && (night || b.use === "screen" || b.use === "light"), on = glow ? "glow" : s.finish === "glass" ? "glass" : s.finish === "metal" ? "metal" : "matte", m = bench.on(on), rz = ((s.tilt ?? 0) * -Math.PI) / 180, Z = (z - f.d) * k, col = s.color;
    const put = (g: THREE.BufferGeometry, up = 0) => m.add(g, col, x * k + Math.sin(rz) * up, y * k - Math.cos(rz) * up, Z, { rz });
    if (s.shape === "ball") put(look.shapes.ball(w / 2, h / 2, d / 2));
    else if (s.shape === "cone") put(look.shapes.cone(w / 2, h, d / 2, false), h / 2);
    /* (as high as it is wide and thin: a wheel seen from its flat side, no can) */ else if (s.shape === "cyl" && !s.lie && Math.abs(w - h) < w * 0.25 && d < w * 0.45) m.add(look.shapes.cyl(w / 2, w / 2, d, 1, 1), col, x * k, y * k, Z - d / 2, { rx: Math.PI / 2 });
    else if (s.shape === "cyl") { if (s.lie) m.add(look.shapes.cyl(h / 2, h / 2, w, 1, d / Math.max(1e-3, h)), col, x * k + w / 2, y * k, Z, { rz: Math.PI / 2 + rz }); else put(look.shapes.cyl(w / 2, w / 2, h, 1, d / Math.max(1e-3, w)), h / 2); }
    else put(look.shapes.box(w, h, Math.max(d, 0.05)), h / 2);
    if (s.label) { const l = label(s.label, w * 0.9, h * 0.8, lum(col) > 0.55 ? "#2a2230" : "#fff6df"); l.position.set(x * k, y * k, Z + d / 2 + 0.03); l.rotation.z = rz; bench.put(l); }
  });
  return bench.build({ seed: b.id.length * 7 + b.parts.length });
}
const lum = (c: string) => { const v = parseInt(c.slice(1), 16); return (0.3 * (v >> 16) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255)) / 255; };

/** the row a piece's foot stands on, from the floor line, and the depth its front is at */
export function footOf(p: Placed): { row: number; depth: number } {
  if (p.build) { const f = frameOf(p.build); return f.wall ? { row: 0, depth: WALL - 0.1 } : { row: f.base, depth: depthAt(FLOOR + Math.max(0, f.base)) }; }
  if (p.kind === "thing") return { row: BASE - 30, depth: depthAt(FLOOR + BASE - 30) };
  const d = PIECES[p.kind]; if (!d) return { row: BASE, depth: depthAt(FLOOR + BASE) };
  return { row: d.foot, depth: d.wall ? WALL - 0.12 : depthAt(FLOOR + d.foot) };
}
