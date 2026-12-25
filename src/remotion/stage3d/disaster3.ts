import * as THREE from "three";
import { debrisOf, isFlood, strengthAt, type Force, type WorldFull, type WorldSurface } from "../world";
import { Bench } from "./cast3";
import type { Look3 } from "./look3";
import { D0, METRE } from "./space3";

/**
 * What comes over a place, made of the look's own stuff: flames, smoke that hangs under a ceiling, things that float in brown water,
 * a dam or a hillside behind the place and how it gives way, dust that a quake brings down. The same numbers of the world block as
 * the drawn styles have (stage/styles/matter.tsx); every lump is solid: it shrinks away instead of fading.
 */
type Forms = { look: Look3; form: (key: string, make: () => THREE.Object3D) => THREE.Object3D; add: (o: THREE.Object3D) => unknown };
const r = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };
const M = METRE, wood = "#9a6a3c", low = "#6d4726", pale = "#c08d55", MUD = "#85683f";
/** one copy of a form at a place, metres; `s` its size */
function lay(e: Forms, key: string, make: () => THREE.Object3D, at: readonly number[], s: number | [number, number, number], rot: [number, number, number] = [0, 0, 0]): void {
  const o = e.form(key, make), w = new THREE.Group(); w.add(o); w.position.set(at[0] * M, at[1] * M, at[2] * M - D0); if (typeof s === "number") w.scale.setScalar(s * M); else w.scale.set(s[0] * M, s[1] * M, s[2] * M); w.rotation.set(...rot); e.add(w);
}
const lump = (look: Look3, col: string, seed: number, shadow = true) => () => { const b = new Bench(look); for (let k = 0; k < 4; k++) { const a = (seed + k) * 2.4; b.on().add(look.shapes.ball(0.62, 0.56, 0.62), col, Math.cos(a) * 0.42, Math.sin(a * 1.7) * 0.22, Math.sin(a) * 0.42); } return b.build({ kind: "small", size: 1, seed, shadow }); };

/** a box by its middle */
const cube = (m: ReturnType<Bench["on"]>, w: number, h: number, d: number, col: string, x: number, y: number, z: number, t: { rz?: number } = {}) => m.box(w, h, d, col, x, y - h / 2, z, t);
function flotsam(look: Look3, what: string): THREE.Object3D {
  const b = new Bench(look), m = b.on();
  if (/barrel|drum|keg/.test(what)) { m.cyl(0.36, 0.36, 1, "#b5532f", 0, -0.5, 0); for (const y of [-0.34, 0.24]) m.cyl(0.39, 0.39, 0.1, "#5b3a28", 0, y, 0); }
  else if (/chair|stool|table|furniture/.test(what)) { cube(m, 0.7, 0.1, 0.62, wood, 0, 0, 0); cube(m, 0.7, 0.66, 0.09, pale, 0, 0.36, -0.28); for (const x of [-0.3, 0.3]) for (const z of [-0.26, 0.26]) cube(m, 0.09, 0.56, 0.09, low, x, -0.3, z); }
  else if (/plank|board|door/.test(what)) cube(m, 1.9, 0.12, 0.5, wood, 0, 0, 0);
  else if (/log|trunk|tree/.test(what)) m.stick([-0.95, 0, 0], [0.95, 0.06, 0], 0.17, low);
  else if (/rock|stone|boulder/.test(what)) return lump(look, "#7d7468", 3)();
  else { cube(m, 0.84, 0.8, 0.8, wood, 0, 0, 0); for (const y of [-0.34, 0.34]) cube(m, 0.9, 0.12, 0.86, pale, 0, y, 0); }
  return b.build({ kind: "small", size: 1, seed: 5 });
}
const DRIFT = ["barrel", "crate", "plank", "chair", "log", "crate", "barrel", "plank"];

function flames(e: Forms, f: Force, i: number, sec: number): void {
  const at = f.from as readonly number[], on = strengthAt(f, sec), age = sec - f.t; if (on < 0.02) return;
  const make = (c: string, k: number) => () => { const b = new Bench(e.look); b.on("glow").add(new THREE.ConeGeometry(0.5 * k, 1, 14, 4).translate(0, 0.5, 0), c, 0, 0, 0); return b.build({ kind: "small", size: 1, shadow: false }); };
  for (let j = 0; j < 5; j++) { const mid = 1 - Math.abs(j - 2) / 3.2, tall = f.size * 1.5 * on * mid * (0.8 + 0.2 * Math.sin(sec * (7 + j) + j * 2.1 + i) + 0.1 * Math.sin(sec * 13 + j)), x = at[0] + (j - 2) * f.size * 0.24, z = at[2] + (j % 2 ? 0.1 : -0.05), sway = 0.13 * Math.sin(sec * 4 + j * 1.3 + i), wide = f.size * 0.62 * (0.55 + 0.45 * on);
    lay(e, "flame|a", make("#e8542a", 1), [x, at[1], z], [wide, tall, wide], [0, 0, sway]); lay(e, "flame|b", make("#f7a531", 0.72), [x, at[1], z + wide * 0.3], [wide, tall * 0.7, wide], [0, 0, sway]); lay(e, "flame|c", make("#fff0b8", 0.42), [x, at[1], z + wide * 0.52], [wide, tall * 0.42, wide], [0, 0, sway]); }
  for (let j = 0; j < 8; j++) { const u = (((sec * 0.24 + j / 8) % 1) + 1) % 1; if (age - u / 0.24 < -0.3) continue; const q = f.size * (0.2 + 0.4 * u) * Math.min(1, (1 - u) / 0.2) * on; if (q > 0.02) lay(e, `soot|${j % 4}`, lump(e.look, "#55525a", j % 4, false), [at[0] + f.size * (0.2 * Math.sin(j * 2.1) + 0.7 * u * u), at[1] + f.size * (1.1 + 2.3 * u), at[2] - 0.15], q, [0, j, 0]); }
}

function damForm(look: Look3, broken: boolean, h: number): THREE.Object3D {
  const b = new Bench(look), m = b.on(), wall = "#a9a79f", R = 3.3; if (!broken) cube(m, 32, h, 1.4, wall, 0, h / 2, 0); else { cube(m, 14, h, 1.4, wall, -7 - R * 0.95, h / 2, 0); cube(m, 14, h, 1.4, wall, 7 + R * 0.95, h / 2, 0); cube(m, R * 2.2, h * 0.16, 1.4, wall, 0, h * 0.08, 0); for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, y = h * (0.16 + 0.8 * r(i, 1)); cube(m, 0.5 + 0.6 * r(i, 2), 0.5 + 0.5 * r(i, 3), 1.3, "#96938b", s * (R * 0.98 - 0.35 * r(i, 4)), y, 0, { rz: r(i, 5) * 3 }); } }
  for (let i = -5; i <= 5; i++) if (!broken || Math.abs(i) > 1) cube(m, 0.42, h - 0.7, 0.5, "#8f8c85", i * 2.7, (h - 0.7) / 2, 0.85);
  for (const s of broken ? [-1, 1] : [0]) cube(m, broken ? 14 : 32, 0.42, 1.9, "#c9c6bc", s * (7 + R * 0.95), h, 0);
  if (!broken) for (let j = 0; j < 4; j++) { let x = (j - 1.5) * 0.8, y = h * 0.6; for (let q = 0; q < 5; q++) { const x2 = x + (r(j, q) - 0.5) * 1.1, y2 = clamp(y + (j % 2 ? 0.5 : -0.5) * (0.6 + r(q, j)), 0.2, h - 0.8); m.stick([x, y, 0.72], [x2, y2, 0.72], 0.045, "#3c3a3a"); x = x2; y = y2; } }
  return b.build({ seed: 4, size: 1 });
}
function hillForm(look: Look3, scar: boolean, h: number): THREE.Object3D {
  const b = new Bench(look), m = b.on(), green = "#7f9a52"; for (let i = -4; i <= 4; i++) { const y = h * (0.5 + 0.5 * Math.exp(-((i * 3.4) ** 2) / 45)); m.add(look.shapes.ball(3.1, y, 2.6), i % 2 ? green : "#8aa65a", i * 3.4, -0.3, -2.2); }
  if (scar) for (let i = 0; i < 64; i++) { const v = (i + 0.5) / 64, q = 0.45 + 0.5 * r(i, 41); m.add(look.shapes.ball(q * 1.2, q, q), ["#85683f", "#75592f", "#917247", "#8d8478"][i % 7 === 6 ? 3 : i % 3], (r(i, 42) * 2 - 1) * (0.5 + 2 * v), h * 0.96 * (1 - v), -2.2 + 2.6 * Math.sqrt(1 - (1 - v) ** 2)); }
  for (let j = 0; j < 20; j++) { const x = (r(j, 21) - 0.5) * 26, y = h * (0.5 + 0.5 * Math.exp(-(x * x) / 45)) * (0.3 + 0.55 * r(j, 22)); if (scar && Math.abs(x) < 3) continue; const z = -2.2 + 2.6 * Math.sqrt(Math.max(0, 1 - (y / h) ** 2)); m.stick([x, y - 0.2, z], [x, y + 0.6, z], 0.09, "#5d4327"); m.add(look.shapes.ball(0.62, 0.72, 0.62), "#4a7a3e", x, y + 1, z); }
  return b.build({ seed: 6, size: 1 });
}
function bulk(e: Forms, s: WorldSurface, sec: number): void {
  const /* (the houses of a town made by hand are tall: the dam stands well over them) */ h = (s.to?.[1] ?? 6) * (s.mat === "dam" ? 1.55 : 1.2), b = s.breaks, old = b?.x === 0.001, u = b ? (old ? 99 : sec - b.t) : -1, gone = u >= 0, at = [0, 0, -9];
  lay(e, `${s.mat}|${gone}`, () => (s.mat === "dam" ? damForm(e.look, gone, h) : hillForm(e.look, u > 1.1, h)), at, 1); if (!gone) return;
  if (s.mat === "dam") {
    // a sheet of tall soft columns, and drops that run down before it
    const down = old ? 1 : soft(0, 0.7, u); for (let j = 0; j < 9; j++) { const x = (j - 4) * 0.76, tall = h * 0.88 * down * (0.94 + 0.06 * Math.sin(sec * 5 + j * 2)); lay(e, `sheet|${j % 3}`, () => { const b2 = new Bench(e.look); cube(b2.on(), 1, 1, 1, ["#85683f", "#957748", "#7a5e38"][j % 3], 0, 0.5, 0); return b2.build({ kind: "small", size: 1 }); }, [x * 1.05, h * (0.88 - 0.88 * down), -8.7 + 0.18 * Math.sin(j * 3 + sec * 3)], [0.95, tall, 0.9]); }
    for (let j = 0; j < 40; j++) { const v = (((sec * (0.7 + 0.3 * r(j, 7)) + r(j, 8)) % 1) + 1) % 1; if (!old && u < v) continue; const q = 0.06 + 0.07 * r(j, 9); lay(e, `gush|${j % 4}`, lump(e.look, j % 2 ? "#cbb896" : "#b0935f", j % 4), [(r(j, 6) * 2 - 1) * (3 + 0.7 * v * v), h * 0.92 * (1 - v ** 1.7), -8.1 + 0.9 * v], [q, q * 2.6, q]); }
    for (let j = 0; j < 14; j++) lay(e, `froth|${j % 3}`, lump(e.look, "#d8c8a6", j % 3), [(r(j, 26) - 0.5) * 9, 0.1 + 0.35 * Math.abs(Math.sin(sec * 4 + j * 1.7)), -7.4 + 0.8 * r(j, 27)], (0.25 + 0.3 * r(j, 28)) * down + 0.01, [0, j, 0]);
  }
  else if (u < 4) for (let j = 0; j < 14; j++) { const v = clamp(u * (0.5 + 0.3 * r(j, 7)) - 0.25 * r(j, 8)); if (v <= 0 || v >= 1) continue; lay(e, `boulder|${j % 3}`, lump(e.look, j % 2 ? "#8d8478" : MUD, j % 3), [(r(j, 6) * 2 - 1) * (0.6 + 2 * v), h * 0.95 * (1 - v) + 0.4 * Math.abs(Math.sin(v * 14)), -9 + 3.6 * v], 0.3 + 0.45 * r(j, 9), [u * 3 + j, j, 0]); }
  if (!old && u < 2 && s.mat === "dam") for (let j = 0; j < 9; j++) { const y = h * 0.6 + (1 + 3 * r(j, 14)) * u - 4.9 * u * u; if (y > 0) lay(e, "chunk", () => { const b2 = new Bench(e.look); cube(b2.on(), 0.9, 0.7, 0.8, "#a9a79f", 0, 0, 0); return b2.build({ kind: "small", size: 1 }); }, [(r(j, 15) - 0.5) * 3 * (1 + u), y, -8 + (2 + 2 * r(j, 16)) * u], 0.5 + 0.6 * r(j, 17), [u * 4 + j, j, u * 3]); }
}

export function disasters3(e: Forms, now: WorldFull, eye?: readonly number[]): void {
  const { sec } = now, { look } = e;
  for (const s of now.surfaces) {
    if (s.mat === "dam" || s.mat === "hill") bulk(e, s, sec);
    const y = s.from?.[1] ?? 0; if (s.kind === "waves" && s.mat === "mud" && y > 0.06) for (let i = 0; i < 8; i++) { const near = i % 4 === 3, wide = 11, x = ((((r(i, 51) * wide + i * 2.9 + sec * (0.2 + 0.16 * r(i, 52))) % wide) + wide) % wide) - wide / 2, what = DRIFT[i]; lay(e, `float|${what}`, () => flotsam(look, what), [x, y + 0.02 + 0.04 * Math.sin(sec * 1.7 + i * 2), near ? 0.9 + 0.4 * r(i, 53) : -0.9 - 3.6 * r(i, 53)], 0.42 + 0.16 * r(i, 54), [0.12 * Math.sin(sec * 1.1 + i), r(i, 56) * 3, (r(i, 55) - 0.5) * 0.5 + 0.1 * Math.sin(sec * 1.3 + i)]); }
  }
  now.forces.forEach(({ f }, i) => {
    if (isFlood(f) && f.carries?.debris?.length) debrisOf(f, 12, sec).forEach((b) => lay(e, `float|${b.what}`, () => flotsam(look, b.what), b.at, b.size * 0.6, [0, b.i, (b.turn * Math.PI) / 180]));
    else if (f.kind === "heat" && typeof f.from !== "string") { if (!look.own?.has("heat")) flames(e, f, i, sec); }
    else if (f.kind === "burst" && typeof f.from !== "string") { const u = sec - f.t, at = f.from; if (u < 0 || u > 3) return; const R = f.size * (1 - Math.exp(-u * 7)); for (let j = 0; j < 14; j++) { const hot = u < 0.45 && j % 3 !== 0, k = (hot ? 1 - u : 1 - soft(1.2, 3, u)) * R * (0.3 + 0.25 * r(j, 2)); if (k > 0.03) lay(e, `blast|${hot}|${j % 4}`, lump(look, hot ? (j % 2 ? "#f7a531" : "#e8542a") : "#6a6468", j % 4, false), [at[0] + Math.cos(j * 2.4) * R * 0.75 * r(j, 3), at[1] + Math.sin(j * 2.4) * R * 0.55 * r(j, 4) + u * 0.5, at[2] + (r(j, 5) - 0.5) * R], k, [0, j, 0]); } debrisOf(f, 14, sec).forEach((b) => lay(e, "chip", lump(look, "#7a6048", 2), b.at, b.size * 0.3, [b.turn / 50, b.i, 0])); }
    else if (f.kind === "shake") { const u = sec - f.t, on = soft(0.1, 0.6, u) * (1 - soft(f.d, f.d + 0.4, u)) * (f.power / 2); if (on > 0.05) for (let j = 0; j < 26; j++) { const v = (((sec * (0.6 + 0.3 * r(j, 1)) + r(j, 2)) % 1) + 1) % 1; lay(e, `crumb|${j % 2}`, lump(look, j % 2 ? "#d8cbb4" : "#b8a88e", j % 2), [(r(j, 3) - 0.5) * 5, 3.9 * (1 - v * v), -2 + 2.6 * r(j, 4)], on * (0.025 + 0.055 * r(j, 5)), [v * 9, j, 0]); } }
  });
  // smoke hangs from above, over the heads and behind the people: nobody's face is ever hidden by it
  const l = look.own?.has("smoke") ? undefined : now.layers.find((q) => q.kind === "smoke" && q.y0 < 3.5); const over = !!l && !!eye && eye[1] / METRE > l.y0; if (l) for (let j = 0; j < 44; j++) { /* (a lens in the smoke looks through it: only what hangs at the wall is left) */ if (over && j % 3 === 2) continue; const row = j % 3, x = ((((j * 0.31 + sec * (0.12 + 0.05 * row)) % 6.4) + 6.4) % 6.4) - 3.2, z = over ? -2.35 : -2.05 + 0.25 * r(j, 2) + (row === 2 ? 0.9 : 0), y = l.y0 + 0.35 + row * 0.62 + 0.06 * Math.sin(sec + j); if (over && Math.hypot(x - eye![0] / METRE, z - (eye![2] + D0) / METRE) < Math.hypot(eye![0] / METRE, (eye![2] + D0) / METRE)) continue; if (y < 4) lay(e, `haze|${j % 4}`, lump(look, ["#6f6c72", "#7d7a80", "#5f5c64"][row], j % 4, false), [x, y, z], 0.36 + 0.18 * r(j, 3), [0, j, 0]); }
}
