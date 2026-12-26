import * as THREE from "three";
import { hasMoves } from "../prop/moving";
import type { Thing, ThingPart } from "../schema";
import { shade } from "../place/light";
import { colourIn } from "../stage/worn";
import { Bench } from "./cast3";
import type { Look3 } from "./look3";
import type { Mold } from "./parts3";

/**
 * THINGS WITH A SHAPE OF THEIR OWN. Most things are flat shapes given a body (things3.ts). A few make no sense that way,
 * because people get into them, climb them, put them on or eat from them: a water tank with a mouth, a flight of stairs,
 * a helmet, a plate of food, a folded garment. Each is modelled once here and is the same thing worn, held or laid down.
 * Units: foot at y 0, middle at x 0, facing +z, 1 is the whole canvas (scaled by its size on the stage).
 */
export type Solid3 = {
  make: (look: Look3) => THREE.Group;
  /** its longest side in stage px when somebody holds it */
  px: number;
  /** where a hand has it, and how it is tipped there so that it shows what it is */
  grip: [number, number, number]; tip: number;
  /** it is carried on both forearms, and is this many chests wide there */
  carry?: number;
  /** it is held along the cheek */
  ear?: boolean;
  /** it hangs in the air: `px` is how big it is there */
  air?: boolean;
  /** degrees it is turned when nobody wears it */
  turn: number;
  /** its outline as one flat part, for whoever measures things (canvas px) */
  parts: ThingPart[];
};
const boxed = (w: number, h: number): ThingPart[] => [{ shape: "rect", role: "body", x: 50, y: 100 - h / 2, w, h, rot: 0, color: "#888888", opacity: 1 }] as unknown as ThingPart[];

// ───────────── a helmet, in the head's own measures: 1 is half a head ─────────────
/** part of a ball round the head: `a` degrees left open in front, from `t0` to `t1` degrees down from the crown */
const shell = (r: number, a: number, t0: number, t1: number, seg = 14): THREE.BufferGeometry => { const o = (a * Math.PI) / 360, T = Math.PI / 180; return new THREE.SphereGeometry(r, seg, Math.max(2, Math.round((t1 - t0) / 18)), Math.PI / 2 + o, Math.PI * 2 - o * 2, t0 * T, (t1 - t0) * T); };
/** `on`: somebody is in it; off, its dark lining shows */
export function helmetOn(b: Bench, words: string, on: boolean): void {
  const m = b.on("gloss"), c = colourIn(words, "#c8382c"), dark = c === "#c8382c" ? shade(c, -0.3) : shade(c, 0.18), R = 1.36, crack = /crack|fissure|broken|ফাটল|ফাটা/i.test(words), stripe = /black|কালো/i.test(words) ? "#d2382d" : "#f4ead6";
  m.add(shell(R, 0, 0, 56), c, 0, 0.02, -0.06); m.add(shell(R, 112, 56, 126), c, 0, 0.02, -0.06); m.add(shell(R * 1.02, 0, 126, 152), c, 0, 0.02, -0.02);
  // the rim round the face, the chin bar and the visor pushed up
  for (const s of [-1, 1]) m.stick([s * 1.1, 0.7, 0.72], [s * 1.14, -0.72, 0.66], 0.09, dark);
  // the visor, pushed up over the brow
  m.add(new THREE.SphereGeometry(R * 1.07, 10, 2, Math.PI / 2 - 1.05, 2.1, 0.56, 0.42), "#8fb8d8", 0, 0.04, -0.02); for (const s of [-1, 1]) m.ball(0.17, dark, s * 1.34, 0.34, 0.1, { sx: 0.5 });
  for (let i = 0; i < 3; i++) { const a = 0.5 - i * 0.4; m.ball(0.17, stripe, 0, 0.02 + Math.cos(a) * R, -0.06 + Math.sin(a) * R, { sy: 0.45, rx: a }); }
  if (!on) { const q = b.on("matte"); q.ball(1.24, "#2a2430", 0, 0.02, -0.12); q.ball(0.5, "#6a5a68", 0, -0.86, -0.3, { sy: 0.4 }); }
  if (crack) {
    // on the back, a little to one side, so that it and the open face can both be seen from the front quarter
    const A = 0.5, turned = ([x, y, z]: [number, number, number]): [number, number, number] => [x * Math.cos(A) + z * Math.sin(A), y, -x * Math.sin(A) + z * Math.cos(A)];
    // a jagged split down the back: a pale edge with the dark gap in it, thick enough to see from across the room
    const w = b.on("glow"), k = b.on("matte"), P = [[-0.1, 14], [0.3, 32], [-0.12, 50], [0.34, 66], [0.02, 84], [0.42, 104], [0.14, 124]].map(([x, t]) => { const T = (t * Math.PI) / 180, r = R * 1.02, z = -Math.sqrt(Math.max(0, (r * Math.sin(T)) ** 2 - x * x)); return turned([x, 0.02 + Math.cos(T) * r, z - 0.06]) as [number, number, number]; });
    for (let i = 1; i < P.length; i++) { w.stick(P[i - 1], P[i], 0.1, "#ffe9b8"); const o = (p: [number, number, number]): [number, number, number] => [p[0] * 1.045, p[1], p[2] * 1.045]; k.stick(o(P[i - 1]), o(P[i]), 0.045, "#160f14"); }
    for (const [i, dx, dy] of [[2, -0.36, 0.1], [3, 0.36, -0.12], [4, -0.34, -0.16]] as const) { const p = P[i]; w.stick(p, [p[0] + dx * 0.8, p[1] + dy, p[2] + dx * 0.4], 0.055, "#ffe9b8"); }
  }
}
const helmet = (w: string): Solid3 => ({ px: 190, grip: [0, 0.3, 0], tip: 0, turn: 112, parts: boxed(96, 92), make: (look) => { const b = new Bench(look); helmetOn(b, w, false); const g = b.build({ size: 1.5, kind: "small", seed: 5 }), o = new THREE.Group(); g.scale.setScalar(0.34); g.position.y = 0.42; o.add(g); return o; } });

// ───────────── food on a plate ─────────────
const FOOD: [RegExp, (m: Mold) => void][] = [
  [/paratha|porota|parota|\bruti\b|\broti\b|bread|পরোটা|রুটি/i, (m) => { for (let i = 0; i < 3; i++) { m.cyl(0.27, 0.28, 0.035, i % 2 ? "#e0a850" : "#eebc68", -0.08 + (i % 2) * 0.03, 0.06 + i * 0.035, 0.02); } for (const [x, z, r] of [[-0.18, 0.08, 0.05], [-0.02, -0.06, 0.06], [0.02, 0.12, 0.045], [-0.13, -0.12, 0.04]] as const) m.ball(r, "#a8662a", x, 0.17, z, { sy: 0.2 }); }],
  [/rice|bhat|biryani|khichuri|polao|ভাত|বিরিয়ানি|খিচুড়ি/i, (m) => { m.dome(0.26, "#fbf5e4", -0.06, 0.05, 0, { sy: 0.7 }); m.ball(0.1, "#c8642c", 0.22, 0.09, 0.08, { sy: 0.6 }); m.ball(0.07, "#5f9a44", 0.18, 0.09, -0.14, { sy: 0.6 }); }],
  [/fish|মাছ/i, (m) => { m.ball(0.12, "#9ab0b8", -0.04, 0.12, 0, { sx: 2.4, sy: 0.7 }); m.cone(0.12, 0.16, "#8098a4", 0.34, 0.1, 0, { rz: Math.PI / 2 }); }],
  [/sweet|mishti|roshogolla|rasgulla|মিষ্টি|রসগোল্লা/i, (m) => { for (const [x, z] of [[-0.18, 0.04], [0.06, 0.1], [0.02, -0.14], [0.24, -0.04]]) m.ball(0.12, "#fff6e4", x, 0.13, z); }],
];
const plate = (w: string): Solid3 => ({ carry: 1.02, px: 210, grip: [0, 0.03, 0.12], tip: 24, turn: 0, parts: boxed(98, 36), make: (look) => {
  const b = new Bench(look), t = b.on(/clay|earthen|মাটির/i.test(w) ? "matte" : "metal"), c = /clay|earthen|মাটির/i.test(w) ? "#c07a4a" : /tin|steel|টিন/i.test(w) ? "#c4ccd6" : "#f2ead8"; t.cyl(0.46, 0.34, 0.05, c, 0, 0, 0); t.ring(0.46, shade(c, 0.14), 0, 0.055, 0, { rx: Math.PI / 2 });
  (FOOD.find(([re]) => re.test(w)) ?? FOOD[1])[1](b.on("matte"));
  if (/glass|milk|দুধ|গ্লাস/i.test(w)) { const m = b.on("matte"); m.cyl(0.1, 0.08, 0.34, /milk|দুধ/i.test(w) ? "#fdf8ee" : "#a9d4e4", 0.27, 0.05, -0.04); m.ring(0.1, "#b9d8e8", 0.27, 0.39, -0.04, { rx: Math.PI / 2 }); m.ring(0.09, "#b9d8e8", 0.27, 0.08, -0.04, { rx: Math.PI / 2 }); }
  return b.build({ size: 0.5, kind: "small", seed: 9 });
} });

// ───────────── a garment folded in a shop: soft layers, the collar and the buttons on top ─────────────
const folded = (w: string): Solid3 => ({ carry: 1.05, px: 250, grip: [0, 0.02, 0.1], tip: 38, turn: 0, parts: boxed(92, 26), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, /white|সাদা/i.test(w) ? "#f1ece0" : "#5a8fc8"), d = shade(c, -0.2), l = shade(c, 0.1), sari = /sar[ei]e?|শাড়ি|শাড়ি/i.test(w), trim = sari ? "#d8a52c" : shade(c, -0.34);
  // three soft layers, each a little askew, with round folded edges in front
  for (let i = 0; i < 3; i++) { const y = i * 0.075, k = 1 - i * 0.03; m.box(0.84 * k, 0.07, 0.6 * k, i % 2 ? l : c, (i - 1) * 0.012, y, 0, { ry: (i - 1) * 0.03 }); m.stick([-0.4 * k, y + 0.035, 0.3 * k], [0.4 * k, y + 0.035, 0.3 * k], 0.036, i % 2 ? c : d); }
  if (sari) { for (const x of [-0.34, 0.34]) m.box(0.07, 0.012, 0.6, trim, x, 0.222, 0); for (let i = 0; i < 4; i++) m.ball(0.035, trim, -0.18 + i * 0.12, 0.226, 0.02, { sy: 0.3 }); }
  else {
    // the sleeves folded in at the sides, a stand collar at the back and the strip of buttons down from it
    for (const s of [-1, 1]) { m.box(0.17, 0.03, 0.46, l, s * 0.29, 0.222, 0.02, { ry: s * 0.12 }); m.stick([s * 0.13, 0.25, -0.24], [s * 0.02, 0.262, -0.06], 0.036, trim); }
    m.stick([-0.13, 0.25, -0.24], [0.13, 0.25, -0.24], 0.04, l); m.box(0.075, 0.02, 0.4, shade(c, -0.1), 0, 0.222, 0.1); for (let i = 0; i < 3; i++) m.ball(0.026, trim, 0, 0.25, 0.0 + i * 0.12, { sy: 0.5 });
  }
  // a new one still has the shop's ribbon round it, tied on top
  if (!sari && /\bnew\b|নতুন|gift|উপহার|white|সাদা/i.test(w)) { const r = "#d2382d"; for (const [x, z, a, b2] of [[0, 0.02, 0.9, 0.07]] as const) { m.box(a, 0.03, b2, r, x, 0.236, z + 0.14); m.box(0.03, 0.26, b2, r, -a / 2, 0, z + 0.14); m.box(0.03, 0.26, b2, r, a / 2, 0, z + 0.14); m.box(a, 0.24, 0.02, r, x, 0, 0.335, { sz: 1, sx: 0.08 }); } for (const s of [-1, 1]) { m.ball(0.075, r, 0.27 + s * 0.08, 0.3, 0.17, { sy: 0.6, sz: 0.7, rz: s * 0.5 }); m.stick([0.27, 0.28, 0.18], [0.27 + s * 0.09, 0.262, 0.29], 0.022, r); } m.ball(0.036, shade(r, -0.2), 0.27, 0.3, 0.18); }
  return b.build({ size: 0.5, kind: "small", seed: 11 });
} });

// ───────────── what people get into or walk up ─────────────
/** `userData.rim`: the height of its mouth, `userData.r` how wide it is */
const tank = (w: string): Solid3 => ({ px: 512, grip: [0, 0, 0], tip: 0, turn: 0, parts: boxed(86, 80), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, "#3a4658"), l = shade(c, 0.16), g = new THREE.Group(), R = 0.41, H = 0.72, seg = 14;
  // a drum with ribs round it and no lid: its wall seen from inside, dark, and a rolled rim
  const wall = (r: number, y0: number, y1: number, inn: boolean) => { const q = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 3, true).translate(0, (y0 + y1) / 2, 0); if (inn) { q.scale(-1, 1, 1); q.computeVertexNormals(); } return q; };
  m.add(wall(R, 0.03, H, false), c, 0, 0, 0); m.add(wall(R * 0.95, 0.3, H, true), "#1c2230", 0, 0, 0); m.cyl(R * 0.95, R * 0.95, 0.02, "#11151f", 0, 0.32, 0);
  for (const y of [0.1, 0.27, 0.44, 0.6]) m.add(wall(R + 0.018, y - 0.014, y + 0.014, false), l, 0, 0, 0);
  m.add(new THREE.TorusGeometry(R * 0.985, 0.026, 5, seg).rotateX(Math.PI / 2), shade(c, 0.3), 0, H, 0); m.cyl(R + 0.05, R + 0.06, 0.05, "#9a8f86", 0, 0, 0);
  // the pipe and its tap, and the lid leaning against the side
  m.stick([0.2, 0.14, 0.36], [0.2, 0.14, 0.47], 0.024, "#8b93a0"); m.stick([0.2, 0.15, 0.46], [0.2, 0.07, 0.47], 0.02, "#d2382d"); m.cyl(0.26, 0.26, 0.04, l, -0.5, 0.23, 0.2, { rx: 0.2, rz: 1.22 });
  const o = b.build({ size: 1 / 5.12, seed: 3 }); g.add(o); g.userData = { rim: H + 0.02, r: R }; return g;
} });
/** seven steps up to the right, a cheek wall behind them and a landing on top; `userData.steps`: how far up it goes at x (both 0..1 of its width and size) */
export const STEPS = 7;
const stairs = (w: string): Solid3 => ({ px: 512, grip: [0, 0, 0], tip: 0, turn: 0, parts: boxed(100, 86), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, "#cb9d88"), dark = shade(c, -0.2), g = new THREE.Group();
  for (let i = 0; i < STEPS; i++) { const x = -0.5 + (i + 0.5) / STEPS, h = ((i + 1) * 0.84) / STEPS, r = 0.84 / STEPS, x0 = -0.5 + i / STEPS; m.box(0.5 - x0 + 0.01, r + 0.004, 0.42, shade(c, i % 2 ? -0.06 : -0.13), (x0 + 0.5) / 2, h - r, 0); m.box(1 / STEPS + 0.03, 0.026, 0.46, shade(c, 0.14), x - 0.008, h - 0.022, 0.006); }
  // past the last step the landing goes on, so whoever is up there has somewhere to go
  m.box(0.9, 0.82, 0.42, dark, 0.95, 0, 0); m.box(0.92, 0.024, 0.45, shade(c, 0.12), 0.95, 0.818, 0);
  m.stick([-0.45, 0.42, -0.22], [0.5, 1.22, -0.22], 0.014, "#8b5a3a"); m.stick([0.5, 1.22, -0.22], [1.4, 1.22, -0.22], 0.014, "#8b5a3a"); for (let i = 0; i < 6; i++) { const x = -0.42 + i * 0.18; m.stick([x, ((x + 0.5) * 0.84), -0.22], [x, 0.44 + (x + 0.45) * 0.842, -0.22], 0.011, "#8b5a3a"); }
  g.add(b.build({ size: 1 / 5.12, seed: 6 })); g.userData = { steps: true }; return g;
} });

/** steps cut into a bank, seen from below, with a lamp at the top */
const bankSteps = (w: string): Solid3 => ({ px: 500, grip: [0, 0, 0], tip: 0, turn: 0, parts: boxed(100, 42), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, "#b3a997"), N = 5; for (let i = 0; i < N; i++) { const z0 = 0.26 - i * 0.1, d = z0 + 0.3, h = 0.076; m.box(0.86, h + 0.004, d, shade(c, i % 2 ? -0.08 : -0.16), 0, i * h, z0 - d / 2); m.box(0.89, 0.022, 0.12, shade(c, 0.12), 0, (i + 1) * h - 0.016, z0 - 0.05); }
  for (const s of [-1, 1]) { m.box(0.075, 0.2, 0.56, shade(c, -0.05), s * 0.46, 0, -0.02); m.box(0.075, 0.24, 0.3, shade(c, -0.05), s * 0.46, 0.18, -0.15); m.box(0.1, 0.03, 0.33, shade(c, 0.14), s * 0.46, 0.415, -0.15); }
  m.stick([0.46, 0.42, -0.22], [0.46, 0.98, -0.22], 0.016, "#4a4d60"); m.stick([0.46, 0.98, -0.22], [0.36, 1.03, -0.2], 0.013, "#4a4d60"); m.ball(0.05, "#4a4d60", 0.35, 1.02, -0.2, { sy: 0.5 }); b.on("glow").ball(0.036, "#ffe39a", 0.35, 0.985, -0.2);
  // (a flight is wide for its height, and the square it is measured by goes by the height)
  const o = b.build({ size: 1 / 5.12, seed: 21 }), g = new THREE.Group(); o.scale.set(2.1, 1.9, 1.9); g.add(o); return g;
} });
/** a loaf or a bun, baked round, scored on top */
const bread = (w: string): Solid3 => { const round = /\b(?:bun|roll)\b|বান/i.test(w); return { px: round ? 78 : 112, grip: [0, 0.16, 0.1], tip: 0, turn: 0, parts: boxed(100, 50), make: (look) => {
  const b = new Bench(look), m = b.on(), c = "#c9873f"; m.ball(0.48, c, 0, 0.24, 0, { sy: round ? 0.62 : 0.54, sz: round ? 1 : 0.56 }); m.ball(0.42, "#e0a75a", 0, 0.32, 0.02, { sy: 0.5, sz: round ? 1 : 0.55 }); for (const x of round ? [0] : [-0.2, 0, 0.2]) m.stick([x - 0.06, 0.5, -0.1], [x + 0.06, 0.46, 0.16], 0.028, "#f3d9a4"); return b.build({ size: 0.4, kind: "small", seed: 14 });
} }; };

/** a full sack: it bulges, sags at the bottom and is tied off at its neck */
const sack = (w: string): Solid3 => ({ px: 210, grip: [0, 0.6, 0.1], tip: 0, turn: 0, parts: boxed(72, 100), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, "#cdb07a"); m.ball(0.36, c, 0, 0.3, 0, { sy: 0.84, sz: 0.78 }); m.ball(0.33, c, 0.01, 0.52, 0, { sy: 0.9, sz: 0.76 }); m.ball(0.12, shade(c, -0.08), -0.24, 0.08, 0, { sz: 1.3 }); m.ball(0.12, shade(c, -0.08), 0.24, 0.08, 0, { sz: 1.3 });
  m.cyl(0.1, 0.2, 0.14, c, 0, 0.76, 0); m.ring(0.105, "#7a5a30", 0, 0.88, 0, { rx: Math.PI / 2 }); m.cyl(0.19, 0.09, 0.11, shade(c, 0.12), 0, 0.89, 0); for (const x of [-0.18, 0.02, 0.2]) m.stick([x, 0.3, 0.27], [x * 0.5, 0.68, 0.2], 0.008, shade(c, -0.3)); return b.build({ size: 0.5, kind: "small", seed: 15 });
} });

/** a cup that is won: a bowl on a stem, two big handles, a dark foot */
const trophy = (w: string): Solid3 => ({ px: 150, grip: [0, 0.3, 0.05], tip: 0, turn: 0, parts: boxed(90, 100), make: (look) => {
  const b = new Bench(look), m = b.on("gloss"), c = colourIn(w, "#f0b52a"); b.on().box(0.46, 0.14, 0.4, "#5a3424", 0, 0, 0); m.cyl(0.07, 0.14, 0.2, c, 0, 0.13, 0); m.cyl(0.33, 0.13, 0.52, c, 0, 0.31, 0); m.ring(0.325, shade(c, 0.2), 0, 0.83, 0, { rx: Math.PI / 2 }); m.cyl(0.28, 0.28, 0.02, shade(c, -0.45), 0, 0.815, 0);
  for (const s of [-1, 1]) for (const [p, q] of [[[0.29, 0.74], [0.44, 0.72]], [[0.44, 0.72], [0.46, 0.55]], [[0.46, 0.55], [0.2, 0.42]]]) m.stick([s * p[0], p[1], 0], [s * q[0], q[1], 0], 0.036, shade(c, 0.12)); m.ball(0.09, "#d2382d", 0, 0.6, 0.27, { sz: 0.4 });
  return b.build({ size: 0.4, kind: "small", seed: 5 });
} });
/** a telephone's receiver, held upright along a cheek: two round cups on a bent handle, and its curly wire */
const receiver = (w: string): Solid3 => ({ px: 118, grip: [0, 0.5, 0], tip: 0, turn: 24, ear: true, parts: boxed(44, 100), make: (look) => {
  const b = new Bench(look), m = b.on("gloss"), c = colourIn(w, "#2c2b38"), l = shade(c, 0.22); m.stick([0.09, 0.16, 0], [0.16, 0.5, 0], 0.085, c); m.stick([0.16, 0.5, 0], [0.09, 0.84, 0], 0.085, c);
  for (const y of [0.13, 0.87]) { m.ball(0.17, c, 0.04, y, 0, { sx: 0.8 }); m.ball(0.13, l, -0.07, y, 0, { sx: 0.5 }); }
  // the wire winds down from the mouthpiece
  let q: [number, number, number] = [0.06, 0.02, 0]; for (let i = 1; i <= 16; i++) { const n: [number, number, number] = [0.08 + Math.sin(i * 1.5) * 0.075 + i * 0.006, 0.02 - i * 0.05, Math.cos(i * 1.5) * 0.06]; m.stick(q, n, 0.022, i % 2 ? l : c); q = n; }
  return b.build({ size: 0.4, kind: "small", seed: 8 });
} });
/** an old web hung over something: a fan of threads from one corner with sagging rounds between them, all holes, so what is under it is seen */
const web = (): Solid3 => ({ px: 330, grip: [0, 0, 0], tip: 0, turn: 0, air: true, parts: boxed(100, 100), make: (look) => {
  const b = new Bench(look), m = b.on(), P = (i: number, r: number): [number, number, number] => { const a = -0.12 - i * 0.33; return [-0.5 + Math.cos(a) * r, 1 + Math.sin(a) * r, 0.05 * Math.sin(i * 2)]; };
  for (let i = 0; i < 5; i++) m.stick([-0.5, 1, 0], P(i, 1.02 - (i % 2) * 0.1), 0.0065, "#e4e2f0"); for (const r of [0.3, 0.54, 0.78]) for (let i = 0; i < 4; i++) { const p = P(i, r), q = P(i + 1, r), c: [number, number, number] = [(p[0] + q[0]) / 2 - 0.02, (p[1] + q[1]) / 2 + 0.03, 0]; m.stick(p, c, 0.0055, "#cfccdf"); m.stick(c, q, 0.0055, "#cfccdf"); }
  return b.build({ size: 0.4, kind: "small", seed: 2 });
} });
/** a spoon big enough to be seen fall */
const spoon = (w: string): Solid3 => ({ px: 128, grip: [0, 0.2, 0], tip: 0, turn: 0, parts: boxed(30, 100), make: (look) => {
  const b = new Bench(look), m = b.on("metal"), c = colourIn(w, "#dfe5ee"); m.stick([0, 0.04, 0], [0, 0.66, 0], 0.036, c); m.ball(0.05, c, 0, 0.04, 0); m.ball(0.16, c, 0, 0.82, 0, { sy: 1.25, sz: 0.36 }); m.ball(0.115, shade(c, -0.3), 0, 0.83, 0.035, { sy: 1.25, sz: 0.3 }); return b.build({ size: 0.4, kind: "small", seed: 3 });
} });
/** an open umbrella: eight pointed cloths on their ribs, a stick, a hooked handle; put down it leans on its rim, so that its round is seen */
const umbrella = (w: string): Solid3 => ({ px: 300, grip: [0, 0.12, 0], tip: 0, turn: 0, parts: boxed(96, 100), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, "#d2382d"), N = 8, R = 0.48, P = (i: number, u: number): [number, number, number] => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * R * u, 0.98 - 0.27 * u ** 1.9, Math.sin(a) * R * u]; };
  for (let i = 0; i < N; i++) { const pos: number[] = [], K = 5, v = (j: number, k: number) => { const u = k / K, s = j / 4, p = P(i, u), q = P(i + 1, u), dip = Math.sin(s * Math.PI) * 0.035 * u * u; return [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s + dip, p[2] + (q[2] - p[2]) * s]; }; for (let k = 0; k < K; k++) for (let j = 0; j < 4; j++) { const A = v(j, k), B = v(j + 1, k), C = v(j, k + 1), D = v(j + 1, k + 1); for (const t of [A, B, C, B, D, C, A, C, B, B, C, D]) pos.push(...t); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); m.add(g, i % 2 ? c : shade(c, 0.22), 0, 0, 0); for (let k = 0; k < K; k++) m.stick(P(i, k / K), P(i, (k + 1) / K), 0.008, "#3a3a46"); }
  m.stick([0, 0.06, 0], [0, 1.03, 0], 0.014, "#3a3a46"); for (const [p, q] of [[[0, 0.1], [0, 0.03]], [[0, 0.03], [0.05, 0]], [[0.05, 0], [0.09, 0.04]]]) m.stick([p[0], p[1], 0], [q[0], q[1], 0], 0.024, "#8a5a2b"); return b.build({ size: 0.4, kind: "small", seed: 9 });
} });
const FORMS: [RegExp, (words: string) => Solid3][] = [
  [/^(?!.*(?:closed|folded|furled|shut|stand)).*(?:\bumbrella\b|\bparasol\b|ছাতা)/i, umbrella],
  [/\btrophy\b|ট্রফি/i, trophy],
  [/^(?!.*\b(?:race|torn|empty|sacks)\b).*(?:\bsack\b|\bgunny\b|বস্তা)/i, sack],
  [/^(?!.*(?:plate|bowl|cup|pot)).*(?:\bspoon\b|\bladle\b|চামচ)/i, spoon],
  [/\breceiver\b|\bhandset\b|রিসিভার/i, receiver],
  [/\bcob ?web\b|\bspider.?s? ?web\b|মাকড়সার জাল|মাকড়সার জাল/i, web],
  [/\bhelmet\b|হেলমেট/i, helmet],
  [/\b(?:water ?tank|cistern)\b|পানির ট্যাং?ক|ট্যাংকি/i, tank],
  [/\b(?:stone|brick|concrete|park|ghat)\s?steps\b|ঘাটের সিঁড়ি/i, bankSteps],
  [/^(?!.*(?:basket|tied|plate|bag|box)).*(?:\bloaf\b|\bbread\b|\bbuns?\b|পাউরুটি)/i, bread],
  [/\bflight of stairs\b|\bstair(?:s|case|way)\b/i, stairs],
  [/\b(?:plate|dish|thali|platter)\b.*(?:paratha|porota|parota|ruti|roti|bread|rice|bhat|biryani|khichuri|polao|fish|sweet|mishti|food|meal|egg)|(?:থালা|প্লেট).*(?:ভাত|পরোটা|রুটি|মাছ|মিষ্টি|খাবার)/i, plate],
  [/\bfold(?:ed)?\b.*\b(?:panjabi|punjabi|kurta|shirt|sar[ei]e?|lungi|dress|kameez|cloth(?:es|ing)?|garment|frock)\b|\b(?:new|brand-new)\b.*\b(?:panjabi|punjabi|kurta|sar[ei]e?)\b|ভাঁজ করা.*(?:পাঞ্জাবি|শাড়ি|শাড়ি|জামা|শার্ট)/i, folded],
];
const known = new WeakMap<Thing, Solid3 | null>();
export function solidOf(th: Thing | undefined): Solid3 | null {
  if (!th || th.picture || hasMoves(th)) return null; let s = known.get(th); if (s !== undefined) return s;
  const w = `${th.what ?? ""}`, hit = FORMS.find(([re]) => re.test(w)); s = hit ? hit[1](w) : null; known.set(th, s); return s;
}
