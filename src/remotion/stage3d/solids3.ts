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
/** a vessel turned on a wheel: its belly, neck and lip after what it is called, a crack where the words have one, and water that falls from it */
const rod = (w: string): Solid3 => ({ px: 420, grip: [0, 0.05, 0], tip: 0, turn: 0, parts: boxed(100, 8), make: (look) => { const b = new Bench(look), c = colourIn(w.replace(/\bwith\b.*$/i, ""), "#8a5f38"); b.on().stick([-0.5, 0.03, 0], [0.5, 0.03, 0], 0.028, c); for (const x of [-0.42, 0.42]) b.on().ball(0.036, shade(c, -0.2), x, 0.03, 0); return b.build({ size: 0.6, kind: "small", seed: 3 }); } });
const vessel = (w0: string): Solid3 => {
  const w = w0.replace(/\b(?:no|not|without(?: a| any)?|never|un)[ -]?(?:\w+ )?(?:cracks?|cracked|broken|leaks?|leaking|holes?|chips?|chipped)\b/gi, "");
  const tall = /pitcher|jug|vase|urn|bottle/i.test(w), jar = /\bjar\b/i.test(w), broken = /crack|leak|\bchip|\bholes?\b|\bbroken|ফাটা|ফুটো/i.test(w), leaks = /leak|drip|trickl|ফুটো/i.test(w), wide = tall ? 0.36 : jar ? 0.38 : 0.47, high = tall ? 0.98 : jar ? 0.84 : 0.76, neck = wide * (tall ? 0.42 : jar ? 0.72 : 0.56), c = /* (red-brown is the brown of fired clay, not red) */ /\b(?:red(?:dish)?[- ]brown|brown(?:ish)?[- ]red|terracotta|earthen)\b/i.test(w) ? "#b5623c" : colourIn(w.replace(/red clay/i, "clay"), /silver|steel|metal|brass/i.test(w) ? "#c9b070" : "#c0683c");
  const R = (y: number): number => { const t = y / high; return t < 0.74 ? wide * (0.5 + 0.5 * Math.sin(Math.PI * (0.06 + t * 0.94) * 0.86) ** 0.8) * (t < 0.06 ? 0.8 + t * 3.4 : 1) : neck + Math.max(0, wide * 0.9 - neck) * (1 - (t - 0.74) / 0.14) ** 2 * (t < 0.88 ? 1 : 0); };
  return { px: tall ? 150 : 140, grip: [0, high * 0.9, 0], tip: 0, turn: 0, parts: boxed(wide * 200, high * 100), make: (look) => {
    const b = new Bench(look), m = b.on(), P: THREE.Vector2[] = [new THREE.Vector2(0.001, 0)]; for (let i = 0; i <= 26; i++) P.push(new THREE.Vector2(R((i / 26) * high * 0.95), (i / 26) * high * 0.95));
    P.push(new THREE.Vector2(neck * 1.2, high * 0.955), new THREE.Vector2(neck * 1.27, high * 0.98), new THREE.Vector2(neck * 1.18, high), new THREE.Vector2(neck * 0.94, high * 0.985), new THREE.Vector2(neck * 0.86, high * 0.9), new THREE.Vector2(neck * 0.95, high * 0.8));
    m.add(new THREE.LatheGeometry(P, look.lite ? 20 : 40), c, 0, 0, 0); m.ball(neck * 0.95, broken ? shade(c, -0.55) : "#6fb4cf", 0, high * 0.82, 0, { sy: 0.08 });
    m.add(new THREE.TorusGeometry(R(high * 0.62) + 0.004, 0.012, 8, 40).rotateX(Math.PI / 2), shade(c, -0.16), 0, high * 0.62, 0);
    if (broken) { const at = (a: number, y: number): [number, number, number] => [Math.sin(a) * (R(y) + 0.004), y, Math.cos(a) * (R(y) + 0.004)], L: [number, number][] = [[0.1, 0.62], [0.2, 0.53], [0.06, 0.45], [0.22, 0.37], [0.12, 0.3]]; for (let i = 1; i < L.length; i++) m.stick(at(L[i - 1][0], L[i - 1][1] * high), at(L[i][0], L[i][1] * high), 0.013, "#3a1c12"); m.stick(at(0.2, 0.53 * high), at(0.38, 0.47 * high), 0.009, "#3a1c12"); m.ball(0.03, "#2c140c", ...at(0.12, 0.29 * high), { sz: 0.5 }); }
    const g = b.build({ size: 0.4, kind: "small", seed: 11 });
    if (leaks) { const run = (y: number): [number, number, number] => [Math.sin(0.12) * (R(y) + 0.012), y, Math.cos(0.12) * (R(y) + 0.012)], q = new Bench(look), k = q.on("water"); for (let i = 1; i <= 5; i++) k.stick(run(high * (0.29 - (i - 1) * 0.05)), run(high * (0.29 - i * 0.05)), 0.016, "#8fd0e8"); g.add(q.build({ size: 0.4, kind: "small", seed: 12 }));
      for (let i = 0; i < 4; i++) { const d = new Bench(look); d.on("water").ball(0.034, "#8fd0e8", 0, 0, 0, { sy: 1.5 }); const o = d.build({ size: 0.3, kind: "small", seed: 13 }); o.userData.drop = i / 4; o.position.set(Math.sin(0.12) * wide * 0.72, 0, Math.cos(0.12) * wide * 0.72); g.add(o); } }
    return g;
  } };
};
/** water falls from what leaks: drop after drop, faster and faster, into the ground */
export function dripping(o: THREE.Object3D, sec: number): void { o.traverse((q) => { const k = q.userData.drop as number | undefined; if (k === undefined) return; const u = (sec / 1.15 + k) % 1; q.position.y = 0.06 - 3.2 * u * u; }); }
/** flowers that grow: a patch of them, or a strip that goes on into the distance where the words say row, field, side or path */
const blooms = (w: string): Solid3 => ({ px: 130, grip: [0, 0.4, 0], tip: 0, turn: 0, parts: boxed(96, 100), make: (look) => {
  const far = /\b(?:rows?|fields?|lines?|sides?|path|along|all the way|carpet|many|everywhere)\b|সারি/i.test(w), one = /red|yellow|white|blue|purple|pink|orange/i.test(w) ? colourIn(w, "#e0503a") : null, C = one ? [one, shade(one, 0.14), shade(one, -0.1)] : ["#e2583e", "#f0b93a", "#f4ead6", "#d9748c", "#8f6bb8"], b = new Bench(look), m = b.on(), n = far ? (look.lite ? 34 : 64) : 11, r = (i: number, k: number) => ((Math.sin(i * 91.7 + k * 47.3) * 43758.5) % 1 + 1) % 1;
  for (let i = 0; i < n; i++) { const t = i / n, x = far ? (r(i, 1) - 0.5) * 2.6 : (r(i, 1) - 0.5) * 1.7, z = far ? 0.9 - t * 15 : (r(i, 2) - 0.5) * 1.1, h = 0.5 + r(i, 3) * 0.42, c = C[i % C.length], tilt = (r(i, 4) - 0.5) * 0.16; m.stick([x, -0.02, z], [x + tilt, h, z], 0.026, "#5f8a3c"); for (const s of [-1, 1]) m.ball(0.11, s > 0 ? "#6f9c46" : "#5f8a3c", x + s * 0.09, h * 0.36, z, { sy: 0.32, sz: 0.5, rz: s * 0.6 });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + i; m.ball(0.078, c, x + tilt + Math.cos(a) * 0.105, h + Math.sin(a) * 0.105, z + 0.02, { sz: 0.45 }); } m.ball(0.07, c === "#f0b93a" ? "#a8602c" : "#f0b93a", x + tilt, h, z + 0.05, { sz: 0.6 }); }
  return b.build({ size: 0.5, kind: "small", seed: 21 });
} });
/** one flower on its stem: a rose with its petals laid round each other, a tulip's cup, or petals round an eye */
const bloom = (w: string): Solid3 => ({ px: 120, grip: [0, 0.3, 0], tip: 0, turn: 0, parts: boxed(44, 100), make: (look) => {
  const b = new Bench(look), m = b.on(), rose = /rose|গোলাপ/i.test(w), c = colourIn(w.replace(/\bgreen (?:stem|leaf|leaves)\b/gi, ""), "#d8322e"), d = shade(c, -0.16), l = shade(c, 0.12), g = "#5f8a3c", y = 0.8;
  m.stick([0, 0, 0], [0.02, 0.4, 0], 0.026, g); m.stick([0.02, 0.4, 0], [0, y, 0], 0.024, g); for (const s of [-1, 1]) m.ball(0.12, s > 0 ? "#6f9c46" : g, s * 0.12, 0.3 + (s > 0 ? 0.1 : 0), 0.02, { sy: 0.34, sz: 0.55, rz: s * 0.55 });
  if (rose || /tulip/i.test(w)) { m.ball(0.1, d, 0, y + 0.09, 0, { sy: 1.15 }); const rings: [number, number, number, number][] = rose ? [[5, 0.115, 0.07, 1.25], [3, 0.06, 0.12, 1.2]] : [[4, 0.07, 0.09, 1.8]]; for (const [k, [n, r, h, tall]] of rings.entries()) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + k * 0.5; m.ball(rose ? 0.1 : 0.085, i % 2 ? c : l, Math.sin(a) * r, y + h, Math.cos(a) * r, { sy: tall, sz: 0.42, ry: a, rx: k ? 0 : 0.35 }); } }
  else { for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; m.ball(0.095, i % 2 ? c : l, Math.cos(a) * 0.135, y + 0.05 + Math.sin(a) * 0.135, 0.02, { sz: 0.4 }); } m.ball(0.085, c === "#f0b93a" ? "#a8602c" : "#f0b93a", 0, y + 0.05, 0.055, { sz: 0.6 }); }
  return b.build({ size: 0.4, kind: "small", seed: 23 });
} });
/** a few seeds: a small heap of them */
const seeds = (w: string): Solid3 => ({ px: 60, grip: [0, 0.1, 0], tip: 0, turn: 0, parts: boxed(90, 40), make: (look) => { const b = new Bench(look), m = b.on(), c = colourIn(w, "#5a3a22"); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.09 * Math.sqrt(i); m.ball(0.085, i % 3 ? c : shade(c, 0.14), Math.cos(a) * r, 0.07 + Math.max(0, 0.16 - r * 0.4), Math.sin(a) * r, { sy: 0.62, sz: 1.35, ry: a }); } return b.build({ size: 0.3, kind: "small", seed: 31 }); } });
/** a stuffed toy of any animal, sitting: a round belly, a big head, four stumps, a patch and two button eyes; its ears and snout are that animal's */
const plush = (w: string): Solid3 => ({ px: 125, grip: [0, 0.42, 0.06], tip: 0, turn: 14, parts: boxed(76, 100), make: (look) => {
  const b = new Bench(look), m = b.on(), c = colourIn(w, /rabbit|bunny/i.test(w) ? "#e6d3c4" : /elephant|mouse/i.test(w) ? "#9aa3ad" : "#a86b3c"), l = shade(c, 0.3), dark = "#2a1c18", long = /rabbit|bunny|donkey/i.test(w), point = /cat|fox|wolf|tiger/i.test(w), loose = /\bone ear\b|torn ear|loose ear/i.test(w);
  m.ball(0.27, c, 0, 0.29, 0, { sy: 1.02, sz: 0.88 }); m.ball(0.19, l, 0, 0.29, 0.1, { sy: 1.05, sz: 0.82 }); m.ball(0.235, c, 0, 0.7, 0.02, { sy: 0.94, sz: 0.92 }); m.ball(0.105, l, 0, 0.64, 0.2, { sy: 0.8, sz: 0.8 }); m.ball(0.038, dark, 0, 0.675, 0.285, { sx: 1.25 });
  for (const s of [-1, 1]) { const dy = loose && s > 0 ? -0.09 : 0, rz = loose && s > 0 ? -0.9 : -s * 0.2; if (long) m.ball(0.075, c, s * 0.11, 1 + dy, 0, { sy: 2.6, sz: 0.6, rz }); else if (point) m.ball(0.09, c, s * 0.15, 0.93 + dy, 0, { sy: 1.4, sz: 0.6, rz }); else { m.ball(0.09, c, s * 0.18, 0.88 + dy, 0, { sz: 0.6 }); m.ball(0.055, l, s * 0.18, 0.88 + dy, 0.04, { sz: 0.5 }); }
    m.ball(0.034, dark, s * 0.09, 0.745, 0.215, {}); m.ball(0.1, c, s * 0.27, 0.4, 0.1, { sy: 1.5, rz: s * 0.7 }); m.ball(0.12, c, s * 0.19, 0.1, 0.2, { sz: 1.35 }); m.ball(0.075, l, s * 0.2, 0.1, 0.345, { sz: 0.4 }); }
  if (/mended|old|patch/i.test(w)) { m.box(0.13, 0.13, 0.03, "#c9584a", -0.1, 0.3, 0.235); } m.stick([-0.05, 0.6, 0.275], [0, 0.585, 0.285], 0.009, dark); m.stick([0, 0.585, 0.285], [0.05, 0.6, 0.275], 0.009, dark); return b.build({ size: 0.45, kind: "small", seed: 31 });
} });
/** a heap of toys: a car on its side, a ball, building blocks, a ring and a doll's arm; broken ones lie with a wheel off */
const toyHeap = (w: string): Solid3 => ({ px: 130, grip: [0, 0.3, 0], tip: 0, turn: 0, parts: boxed(110, 62), make: (look) => {
  const b = new Bench(look), m = b.on(), broken = /broken|bent|chipped|old|rusty|damaged/i.test(w), wheel = "#2d2a2e";
  m.box(0.4, 0.13, 0.22, "#c8452f", -0.24, 0.15, 0.14, { rz: 0.16 }); m.box(0.2, 0.12, 0.2, "#e07a4a", -0.27, 0.27, 0.14, { rz: 0.16 }); for (const [x, y] of [[-0.38, 0.07], [-0.11, 0.1]]) m.ball(0.065, wheel, x, y, 0.27, { sz: 0.4 }); if (broken) m.ball(0.065, wheel, 0.03, 0.03, 0.36, { sy: 0.4 });
  m.ball(0.16, "#3f79b8", 0.2, 0.16, 0.12); m.ball(0.162, "#f0c13e", 0.2, 0.16, 0.12, { sx: 0.32 });
  m.box(0.17, 0.17, 0.17, "#5f9a4a", 0.42, 0.085, 0.02, { ry: 0.5 }); m.box(0.16, 0.16, 0.16, "#f0b93a", -0.04, 0.09, -0.12, { ry: 0.3 }); m.box(0.15, 0.15, 0.15, "#7a5aa8", -0.02, 0.24, -0.1, { ry: 0.8, rz: broken ? 0.3 : 0 });
  m.ball(0.12, "#e2b08a", 0.17, 0.42, -0.06, { rz: 0.4 }); m.ball(0.11, "#6a3a24", 0.17, 0.46, -0.09, { sy: 0.8 }); for (const s of [-1, 1]) m.ball(0.017, "#241a16", 0.17 + s * 0.045, 0.43, 0.05); m.ball(0.11, "#d45a7a", 0.16, 0.29, -0.08, { sy: 1.1 });
  return b.build({ size: 0.45, kind: "small", seed: 37 });
} });
/** a lamp that is carried: a tin foot with its oil, a belly of glass with a flame in it, a cap with a chimney, two side wires and a handle */
const lantern = (w: string): Solid3 => ({ px: 150, grip: [0, 1.0, 0], tip: 0, turn: 0, parts: boxed(56, 100), make: (look) => {
  const b = new Bench(look), m = b.on(), lit = !/\bunlit\b|\b(?:gone|went|is|now) out\b|\bcold\b|\bdead\b/i.test(w), c = colourIn(w.replace(/\b(?:yellow|orange|golden|warm|white|dark)\b(?=[^,.]*\b(?:light|glow|flame|night)\b)|\b(?:in|against) the dark\b/gi, ""), /brass|gold/i.test(w) ? "#b98a3c" : "#5f6f78"), d = shade(c, -0.22), n = look.lite ? 18 : 30;
  const turned = (pts: [number, number][], col: string, on: "matte" | "glass" | "glow" = "matte") => b.on(on).add(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), n), col, 0, 0, 0);
  turned([[0, 0], [0.25, 0], [0.27, 0.03], [0.26, 0.09], [0.22, 0.13], [0.15, 0.15], [0.14, 0.19], [0.17, 0.21], [0.16, 0.24], [0, 0.24]], c); m.ball(0.035, d, 0.27, 0.075, 0.03, { sx: 1.3 });
  turned([[0.12, 0.24], [0.18, 0.32], [0.2, 0.41], [0.17, 0.52], [0.11, 0.6]], lit ? "#ffe2a0" : "#cfdde0", "glass");
  if (lit) { b.on("glow").ball(0.066, "#ff9a14", 0, 0.385, 0, { sy: 1.75 }); b.on("glow").ball(0.036, "#ffe07a", 0, 0.36, 0.035, { sy: 1.6 }); } m.stick([0, 0.24, 0], [0, 0.3, 0], 0.03, d);
  turned([[0.13, 0.6], [0.19, 0.61], [0.18, 0.65], [0.11, 0.71], [0.1, 0.77], [0.13, 0.79], [0.08, 0.84], [0, 0.85]], c);
  for (const s of [-1, 1]) { const P: [number, number, number][] = [[s * 0.2, 0.12, 0], [s * 0.27, 0.24, 0], [s * 0.275, 0.48, 0], [s * 0.2, 0.66, 0], [s * 0.11, 0.73, 0]]; for (let i = 1; i < P.length; i++) m.stick(P[i - 1], P[i], 0.02, d); }
  const H = Array.from({ length: 9 }, (_, i): [number, number, number] => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.18, 0.72 + Math.sin(a) * 0.31, 0]; }); for (let i = 1; i < H.length; i++) m.stick(H[i - 1], H[i], 0.015, d);
  return b.build({ size: 0.4, kind: "small", seed: 41 });
} });
const FORMS: [RegExp, (words: string) => Solid3][] = [
  [/^(?!.*(?:paper lantern|sky lantern|chinese|street ?lamp|lamp ?post|table lamp|desk lamp|floor lamp|\d lamps|string of|house lamps)).*(?:\blanterns?\b|\bhurricane\b|\bharri?ken\b|\b(?:oil|kerosene|paraffin) lamp\b|হারিকেন|লণ্ঠন|লন্ঠন)/i, lantern],
  /* (a carrying pole "with two pots": the pots are things of their own, and hang from it) */ [/\b(?:pole|yoke|stick)\b(?=.*\b(?:pots?|baskets?|buckets?|jars?|pitchers?)\b)/i, rod],
  [/^(?!.*(?:teddy|plush|box|shop|shelf|chest)).*(?:\btoys\b|খেলনাগুলো)/i, toyHeap],
  [/\bteddy\b|\bplush\b|\bstuffed (?:toy|animal|\w+)\b|\b(?:cuddly|soft) toy\b|টেডি|পুতুল ভালুক/i, plush],
  [/^(?!.*(?:packet|bag|sack|plant|sprout|tree)).*(?:\bseeds\b|বীজ)/i, seeds],
  [/^(?!.*(?:garland|bouquet|bunch|vase|pot|basket|crown|in (?:his|her|the) hand|wreath|one flower|a (?:single|red|white|small) flower)).*(?:\bflowers\b|\bblossoms\b|\bwildflowers\b|ফুলগুলো|ফুলের সারি)/i, blooms],
  [/^(?!.*(?:flowers|garland|bouquet|bunch|vase|pot\b|basket|crown|wreath|patch|bush|plant|field|rosewood|sunflower|print|pattern|cauliflower|flour)).*(?:\bflower\b|\brose\b|\btulip\b|\bdaisy\b|\bblossom\b|গোলাপ|একটা ফুল)/i, bloom],
  [/^(?!.*(?:flower ?pot|tea ?pot|coffee ?pot|plant|jar of|honey|pickle|jam|cook(?:ing)? pot|ঝুড়ি)).*(?:\b(?:pots?|pitcher|jug|vase|urn|jar|matka|kolshi|handi)\b|কলস|কলসি|হাঁড়ি|মটকা)/i, vessel],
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
  if (!th || th.picture) return null; let s = known.get(th); if (s !== undefined) return s;
  const w = `${th.what ?? ""}`, hit = FORMS.find(([re]) => re.test(w)); s = hit && (!hasMoves(th) || hit[1] === vessel || hit[1] === blooms || hit[1] === lantern || hit[1] === bloom || hit[1] === toyHeap) ? hit[1](w) : null; known.set(th, s); return s;
}
