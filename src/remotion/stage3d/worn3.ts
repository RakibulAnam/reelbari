import type * as THREE from "three";
import { shade } from "../place/light";
import { colourIn, SPACE } from "../stage/worn";
import { Bench } from "./cast3";
import type { Look3 } from "./look3";
import { helmetOn } from "./solids3";

/**
 * What is put on and taken off (stage/worn.ts), in the round and in the head's own measures: 1 is half the head's width,
 * height and depth, 0 its middle, +z the face. World3 stretches it over whoever wears it, so a wig fits a giant too.
 */
export function wornForm(kind: string, words: string, look: Look3): THREE.Object3D {
  const b = new Bench(look), m = b.on(), c = colourIn(words, { wig: "#2b1d18", helmet: "#c8382c", ring: "#e0ab2c", medal: "#e0ab2c", bag: "#8a5a34" }[kind] ?? "#3b3f52"), d = shade(c, -0.22), l = shade(c, 0.22);
  // no air outside: the shell stands behind and over the head, open wide in front; ring, lamp and pack-hose below. The face is never behind a colour
  if (kind === "helmet" && SPACE.test(words)) { m.ball(1.5, "#f4f5f7", 0, 0.1, -0.62, { sz: 0.72 }); m.ring(1.42, "#d5dae0", 0, 0.1, 0.34, { sz: 1.5 }); m.ring(1.16, "#e8703a", 0, -1.2, 0, { rx: Math.PI / 2, sz: 1.8 }); for (const s of [-1, 1]) m.ball(0.24, "#8a929c", s * 1.46, 0.1, 0.1, { sx: 0.6 }); b.on("glow").ball(0.13, "#fff0b8", 1.12, 1.02, 0.44); return b.build({ size: 1.5, kind: "small", seed: 7 }); }
  // a mask: a rim round the eyes, the strap, the tube at the side; no pane, as the eyes must be read
  if (kind === "mask") { const q = colourIn(words, "#2f6fb8"); for (const y of [-0.24, 0.46]) m.stick([-0.8, y, 1.02], [0.8, y, 1.02], 0.09, q); for (const s of [-1, 1]) { m.stick([s * 0.84, -0.24, 0.98], [s * 0.84, 0.46, 0.98], 0.09, q); m.stick([s * 0.86, 0.12, 0.94], [s * 1.14, 0.12, -0.1], 0.07, "#2a2a34"); } m.stick([1.2, -0.5, 0.5], [1.24, 1.5, 0.1], 0.1, "#f0a030"); return b.build({ size: 1.5, kind: "small", seed: 9 }); }
  if (kind === "facemask") { const q = colourIn(words, "#cfe4ea"); m.ball(0.62, q, 0, -0.42, 0.62, { sy: 0.72, sz: 0.86 }); for (const s of [-1, 1]) m.stick([s * 0.5, -0.3, 0.95], [s * 1.08, 0.02, 0.1], 0.05, shade(q, -0.2)); m.stick([-0.42, -0.42, 1.12], [0.42, -0.42, 1.12], 0.03, shade(q, -0.16)); return b.build({ size: 1.5, kind: "small", seed: 16 }); }
  if (kind === "smear") { const q = /#\w{6}/.exec(words)?.[0] ?? "#fffaf0"; for (const [x, y, r] of [[-0.46, -0.34, 0.2], [0.48, -0.4, 0.19], [0, -0.8, 0.24], [-0.24, -0.7, 0.15], [0.3, -0.72, 0.16], [0.1, 0, 0.12]]) m.ball(r, q, x, y, 0.98 - Math.abs(x) * 0.3 - Math.max(0, -y - 0.5) * 0.3, { sz: 0.5 }); return b.build({ size: 1.5, kind: "small", seed: 18 }); }
  if (kind === "tank") { const q = colourIn(words, "#f0bd38"); m.cyl(0.5, 0.5, 2.2, q, 0, -4.1, -1.7); m.ball(0.5, q, 0, -1.9, -1.7); m.ball(0.5, q, 0, -4.1, -1.7); m.cyl(0.14, 0.14, 0.4, "#5f6875", 0, -1.5, -1.7); m.stick([0, -1.3, -1.7], [0.9, -1.3, -0.4], 0.07, "#2a2a34"); return b.build({ size: 1.5, kind: "small", seed: 12 }); }
  if (kind === "harness") { const q = colourIn(words, "#e8703a"); for (const z of [1, -1]) { for (const s of [-1, 1]) { m.stick([s * 0.7, -1.3, 0.72 * z], [s * 0.42, -3.3, 1.02 * z], 0.1, q); m.stick([s * 0.42, -3.3, z], [s * 0.72, -4.4, 0.7 * z], 0.1, q); } m.stick([-0.6, -2.2, z], [0.6, -2.2, z], 0.09, q); m.stick([-0.95, -3.3, 0.4 * z], [-0.6, -3.3, 0.86 * z], 0.13, shade(q, -0.2)); m.stick([-0.6, -3.3, 0.86 * z], [0.6, -3.3, 0.86 * z], 0.13, shade(q, -0.2)); m.stick([0.6, -3.3, 0.86 * z], [0.95, -3.3, 0.4 * z], 0.13, shade(q, -0.2)); } for (const s of [-1, 1]) { m.stick([s * 0.7, -1.3, 0.72], [s * 0.7, -1.3, -0.72], 0.1, q); m.stick([s * 0.97, -3.3, 0.42], [s * 0.97, -3.3, -0.42], 0.13, shade(q, -0.2)); } m.ring(0.17, "#d5dae0", 0, -2.8, 1.1); return b.build({ size: 1.5, kind: "small", seed: 13 }); }
  // a motorbike helmet is the same thing on a head, in a hand and on the floor; a policeman's or a builder's is a hard hat
  if (kind === "helmet" && !/police|army|soldier|hard hat|construction|builder|cricket|পুলিশ/i.test(words)) { helmetOn(b, words, true); return b.build({ size: 1.5, kind: "small", seed: 5 }); }
  if (kind === "wig") {
    // a cap of hair, sausages of it down the sides and back, a parted fringe
    m.dome(1.2, c, 0, 0.16, -0.12, { sy: 0.86, sz: 1.0 }); const wavy = /wav|curl|long|ঢেউ|কোঁকড়া/i.test(words);
    for (let i = 0; i < 11; i++) { const a = -Math.PI * 0.62 + (i / 10) * Math.PI * 1.24, x = Math.sin(a) * 1.1, z = -Math.cos(a) * 1.08 - 0.06; for (let j = 0; j < (wavy ? 4 : 2); j++) m.ball(0.31 - j * 0.02, (i + j) % 2 ? c : l, x * (1 + (j % 2) * 0.08), 0.2 - j * 0.36, z, { sy: 0.9 }); }
    for (let i = 0; i < 6; i++) m.ball(0.3, i % 2 ? c : l, -0.78 + i * 0.32, 0.66 + Math.sin((i / 5) * Math.PI) * 0.12, 0.72 + Math.sin((i / 5) * Math.PI) * 0.2, { sy: 0.7, sz: 0.7, rz: (i - 2.5) * -0.2 });
  } else if (kind === "helmet") { m.dome(1.32, c, 0, 0.02, -0.06, { sy: 0.98 }); m.box(2.62, 0.2, 2.5, d, 0, -0.04, -0.06); m.box(1.8, 0.14, 0.7, d, 0, 0.12, 1.18, { rx: 0.2 }); m.stick([0, 1.28, -0.5], [0, 1.24, 0.5], 0.12, l); for (const s of [-1, 1]) m.stick([s * 1.1, 0, 0.1], [s * 0.5, -1.05, 0.5], 0.07, "#2b2b36"); }
  else if (kind === "glasses") { for (const s of [-1, 1]) { m.ring(0.36, "#23222b", s * 0.42, 0.08, 1.12, { sz: 1.8 }); m.stick([s * 0.78, 0.1, 1.08], [s * 1.08, 0.12, 0.1], 0.06, "#23222b"); } m.stick([-0.08, 0.1, 1.16], [0.08, 0.1, 1.16], 0.06, "#23222b"); }
  else if (kind === "hat") { m.dome(1.16, c, 0, 0.42, -0.04, { sy: 0.86 }); m.cyl(1.2, 1.2, 0.16, d, 0, 0.36, -0.04); m.box(1.5, 0.12, 0.8, d, 0, 0.36, 1.1, { rx: 0.16 }); }
  else if (kind === "ring") { m.ring(0.7, c, 0, 0, 0); m.ball(0.3, "#f4fbff", 0, 0.75, 0); }
  else if (kind === "medal") { m.stick([-0.7, 0.5, 0.3], [0, -1.0, 0.8], 0.1, "#c8382c"); m.stick([0.7, 0.5, 0.3], [0, -1.0, 0.8], 0.1, "#c8382c"); b.on("metal").ball(0.42, c, 0, -1.3, 0.85, { sz: 0.3 }); }
  else if (kind === "bag") { m.stick([-0.9, 0.3, 0.1], [1.1, -3.0, 0.3], 0.1, d); m.box(1.5, 1.4, 0.6, c, 1.3, -4.2, 0.2); m.box(1.54, 0.6, 0.66, d, 1.3, -3.3, 0.2); }
  else { m.ring(0.95, c, 0, -0.1, 0, { rx: Math.PI / 2, sz: 3.6 }); m.box(0.5, 1.7, 0.24, c, 0.35, -1.9, 0.85, { rz: 0.1 }); m.box(0.5, 0.2, 0.28, l, 0.43, -1.85, 0.86, { rz: 0.1 }); }
  return b.build({ size: 1.5, kind: "small", seed: kind.length * 11 });
}
