import { clamp, mix, smooth, type P3 } from "../math";
import type { Ring, Shape } from "../body";
import type { Recipe } from "../schema";
import type { Look } from "./faces";

/**
 * HAIR AS IT GROWS. One shell over the skull that ends in a true hairline: high over the forehead, back at the temples,
 * round the ears and down to the nape, so there is no cap with an edge, and the back of a head is as much somebody's as
 * the front. On it lies what makes each way of wearing it: locks, a knot, plaits, a parting. Sixteen outlines from the
 * recipe's words; which of two or three ways somebody has is their own (`way`). Lengths in half heads. Pure numbers.
 */
export type HairPiece = { shape: Shape; layer: 1 | 2; id?: string; /** the parting: skin, not hair */ skin?: boolean; /** a ribbon or a band */ tie?: boolean; /** a bun or a curl on the far side of the face */ back?: boolean };
export type HairSpace = { h: number; rx: number; rz: number; at: (y: number) => { rx: number; rz: number; cz: number; n: number }; hatted: boolean; vol: number; L: Look; curl: (id: string) => number; /** the lowest the hair may come over the eyes */ clear: number };
/** where the bare face and neck end, by the angle from the front (0) to the back (180) */
type Edge = readonly (readonly [deg: number, y: number])[];
const edgeAt = (e: Edge, y: number) => { if (y >= e[0][1]) return 0; for (let i = 1; i < e.length; i++) if (y >= e[i][1]) return mix(e[i - 1][0], e[i][0], (e[i - 1][1] - y) / Math.max(1e-6, e[i - 1][1] - e[i][1])); return 180; };
export type Worn = { edge: Edge; /** thickness at the top, the sides and behind, half heads */ top: number; side: number; back: number; way: string };

/** which way this person wears the style the story gave them */
export function worn(st: Recipe["hair"]["style"], volume: number, L: Look, clear: number): Worn {
  const f = L.sex === "f", small = L.age === "child" || L.age === "toddler", old = L.age === "old", way = L.way, v = 0.5 + volume, /* (on a big round head only the outline tells one head of hair from another) */ bold = L.real < 0.6 ? 1 : 0;
  const front = Math.max(clear, (small ? 0.66 : 0.63) + L.line), t = L.temple * 0.1;
  // over the forehead, round the temple, in front of the ear, over it, behind it, down to the nape
  // (a big round head has no nape of its own: the hair goes down to where the neck comes out of it)
  const low = 0.34 * (1 - Math.min(1, L.real / 0.9));
  const line = (y0: number, temple: number, nape: number, burn = 0.2): Edge => { nape -= low; return [[0, y0], [34, y0 - 0.03], [52, Math.min(y0 - 0.06, temple + 0.06)], [62, Math.min(y0 - 0.14, temple - 0.1)], [78, burn], [98, burn - 0.07], [109, -0.12], [120, Math.min(-0.2, nape + 0.2)], [142, nape + 0.05], [180, nape]]; };
  const temple = 0.48 + t, swept = line(front, 0.45 + t * 0.5, -0.5);
  switch (st) {
    case "fringe-bald": return { edge: [[86, 0.24], [94, 0.17], [102, 0.08], [109, -0.12], [122, -0.34 - low * 0.6], [180, -0.5 - low]], top: 0, side: 0.05 * v, back: 0.06 * v, way: "ring" };
    case "crop": if (f && !small) return { edge: line(front - 0.1, 0.36, -0.56, 0.06), top: 0.1 * v, side: 0.07, back: 0.09, way: "pixie" };
      if (small) return { edge: line(front, 0.5, -0.4, 0.2), top: 0.07, side: 0.045, back: 0.05, way: "short" };
      return old || way > 0.66 ? { edge: line(front + 0.1 + t * 0.4, temple + 0.16, -0.46), top: 0.045, side: 0.035, back: 0.045, way: "receding" } : way > 0.36 ? { edge: line(front, temple, -0.4), top: 0.035, side: 0.022, back: 0.026, way: "buzz" } : { edge: line(front, temple, -0.44), top: 0.13 * v + 0.16 * bold, side: 0.03, back: 0.045, way: "topped" };
    case "side-part": return { edge: line(front + t * 0.3, temple, -0.48, 0.1), top: 0.13 * v - 0.05 * bold, side: 0.055, back: 0.08, way: "swept" };
    case "spiky": return { edge: line(front, temple, -0.42), top: 0.09, side: 0.04, back: 0.06, way: "tufts" };
    case "mop": return { edge: line(front - 0.04, 0.4, -0.6, -0.02), top: 0.15 * v, side: 0.12 * v, back: 0.13 * v, way: "fringe" };
    case "curly": return { edge: line(front, 0.46, -0.52, 0.06), top: 0.16 * v, side: 0.08 * v, back: 0.12 * v, way: "curls" };
    case "afro": return { edge: line(front + 0.03, 0.46, -0.5, -0.02), top: (0.18 + 0.32 * volume + 0.16 * bold) * (small ? 0.8 : 1), side: 0.08 + 0.26 * volume + 0.12 * bold, back: 0.1 + 0.26 * volume + 0.12 * bold, way: "round" };
    case "bob": return { edge: [[0, front], [30, front - 0.04], [50, 0.42], [60, 0.2], [64, -0.3], [62, -0.72]], top: 0.1 * v, side: 0.12, back: 0.13, way: way > 0.5 ? "bob-fringe" : "bob" };
    case "long": case "locs": return { edge: [[0, front], [30, front - 0.04], [52, 0.42], [68, 0.2], [82, 0], [90, -0.4], [94, -0.8]], top: 0.09 * v, side: 0.09, back: 0.1, way: st === "locs" ? "locs" : way > 0.5 ? "long-side" : "long" };
    case "bun": return { edge: swept, top: 0.06 * v, side: 0.05, back: 0.06, way: !old && !small && way > 0.7 ? "topknot" : "knot" };
    case "braid": return { edge: swept, top: 0.055 * v, side: 0.05, back: 0.06, way: small ? "two-plaits" : "plait" };
    case "ponytail": return { edge: line(front, 0.5, -0.44), top: 0.05 * v, side: 0.04, back: 0.05, way: "tail" };
    default: return { edge: swept, top: 0.05, side: 0.04, back: 0.05, way: "plain" };
  }
}

/** a lock of hair from a to b, bent through m, thick at the root and pointed at its end */
const lock = (a: P3, m: P3, b: P3, r0: number, r1: number): Shape => { const d = (p: P3, q: P3): P3 => { const v: P3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, at = (p: P3, r: number, dir: P3): Ring => ({ bone: "head", y: p[1], cx: p[0], cz: p[2], rx: r, rz: r, dir }); return { kind: "loft", rings: [at(a, r0, d(a, m)), at(m, mix(r0, r1, 0.4), d(a, b)), at(b, r1, d(m, b))] }; };

export function hairOf(st: Recipe["hair"]["style"], volume: number, length: number, s: HairSpace): { pieces: HairPiece[]; way: string; nape: number } {
  const { h, at, L, hatted, curl } = s, W = worn(st, volume, L, s.clear), out: HairPiece[] = [], k = hatted ? 0.55 : 1, edge = W.edge, bottom = edge[edge.length - 1][1], y0 = edge[0][1];
  const put = (shape: Shape, layer: 1 | 2 = 1, o: Partial<HairPiece> = {}) => out.push({ shape, layer, ...o });
  const ball = (p: P3, size: P3, rot: P3 = [0, 0, 0]): Shape => ({ kind: "solid", solid: "ball", bone: "head", at: p, size, rot });
  /** a place on the skull: degrees from the front over the character's left, height, how far off it */
  const on = (deg: number, y: number, off = 0): P3 => { const g = at(y * h), a = (deg * Math.PI) / 180, x = Math.sin(a), z = Math.cos(a), n = g.n, q = Math.pow(Math.abs(x) ** n + Math.abs(z) ** n, -1 / n); return [x * q * (g.rx + off * h), y * h, g.cz + z * q * (g.rz + off * h)]; };
  const pad = (y: number) => { const t = smooth(0.35, 0.95, y); return { x: mix(W.side, W.top, t) * h * k, z: mix((W.side + W.back) / 2, W.top, t) * h * k, up: W.top * h * k * smooth(0.55, 1, y), back: (W.back - W.side) * 0.5 * h * k * (1 - t) }; };

  // ───── the shell ─────
  const ys = [0.99, 0.94, 0.85, 0.72, y0 + 0.02, y0 - 0.03, 0.46, 0.36, 0.24, 0.13, 0.02, -0.12, -0.24, -0.36, -0.48, -0.6, -0.72].filter((y, i, l) => y > bottom + 0.02 && (i === 0 || y < l[i - 1] - 0.015) && (st !== "fringe-bald" || y < y0)).concat(bottom), round = st === "afro";
  const shell: Ring[] = ys.map((y) => {
    const g = at((st === "bob" || st === "long" || st === "locs" ? Math.max(y, -0.12) : y) * h), p = pad(y), a = st === "bob" && y < 0 ? 62 : edgeAt(edge, y), thin = a > 0 && !(round && L.real < 0.6) ? 0.45 + 0.55 * smooth(0, 0.16, y0 - y) : 1, end = round ? 0.55 + 0.45 * smooth(bottom, bottom + 0.3, y) : st === "bob" ? 1.1 : 0.45 + 0.55 * smooth(bottom, bottom + 0.22, y);
    // (an afro is a ball of its own, not the skull's shape grown)
    const own = round ? Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(y - 0.25) / 1.12) ** 2.6)) : 1;
    const q = thin * end * own; return { bone: "head", y: y * h + p.up, rx: Math.max(0.001, g.rx + p.x * q), rz: Math.max(0.001, g.rz + p.z * q), cz: g.cz - p.back, n: g.n, ...(a > 0 ? { arc: [Math.min(a, 176), 360 - Math.min(a, 176)] as [number, number] } : {}) };
  });
  // the crown of thick hair is round, not a plug on the skull
  if (st !== "fringe-bald") { shell[0] = { ...shell[0], rx: Math.max(shell[0].rx, 0.16 * h), rz: Math.max(shell[0].rz, 0.18 * h) }; shell.unshift({ ...shell[0], y: shell[0].y + 0.018 * h, rx: 0.004 * h, rz: 0.004 * h }); }
  put({ kind: "loft", rings: shell }, 1, { id: "hair" });

  // ───── what lies on it ─────
  const top = Math.max(W.top * k, 0.03);
  /** the line where the hair is combed apart: from the forehead to the crown */
  const parting = (x: number) => { if (hatted) return; put({ kind: "loft", rings: [0.94, 0.84, 0.72, y0 + 0.02].map((y, i) => { const p = on(x, y, top * smooth(1, 0.7, y) + 0.006); return { bone: "head", y: p[1] + W.top * h * k * smooth(0.55, 1, y), cx: p[0], cz: p[2], rx: (i ? 0.018 : 0.008) * h, rz: 0.012 * h }; }) }, 2, { id: "parting", skin: true }); };
  const dressedBack = W.way === "knot" || W.way === "plait" || W.way === "two-plaits" || W.way === "long" || W.way === "bob";
  if (dressedBack && L.real > 0.4) parting(W.way === "bob" || L.way > 0.55 ? (L.way > 0.3 ? 13 : -13) : 0);
  if (!hatted) {
    if (W.way === "topped") for (const i of [0, 1, 2]) put(lock(on(-26 + i * 26, y0 + 0.06, 0.04), on(-16 + i * 22, 0.86, W.top * 0.9), on(4 + i * 16, 0.95, W.top * 0.8), 0.13 * h, 0.06 * h));
    // combed over from a parting on one side: the front edge rises and falls to the other temple
    if (W.way === "swept" || W.way === "long-side") { const d = L.way > 0.5 ? 1 : -1; put(lock(on(-24 * d, y0 + 0.1, 0.02), on(6 * d, y0 + 0.14, W.top * 0.75), on(44 * d, y0 - 0.06, 0.05), 0.09 * h, 0.05 * h)); put(lock(on(-20 * d, 0.84, 0.05), on(12 * d, 0.88, W.top), on(58 * d, 0.56, W.side), 0.12 * h, 0.05 * h)); }
    // a wave that stands up over the parting and falls to the other side
    if (W.way === "swept" && L.real < 0.6) { const d = L.way > 0.5 ? 1 : -1; put(ball([0.3 * d * s.rx, (1.02 + W.top) * h, 0.3 * s.rz], [0.52 * h, 0.25 * h, 0.5 * h], [0, 0, 16 * d])); put(lock(on(20 * d, 0.86, 0.16), on(44 * d, 0.74, 0.2), on(64 * d, 0.5, 0.1), 0.2 * h, 0.06 * h)); }
    if (W.way === "receding") put(lock(on(-10, y0 + 0.03, 0.0), on(0, y0 + 0.08, 0.02), on(12, y0 + 0.04, 0.0), 0.05 * h, 0.04 * h));
    if (W.way === "tufts") for (let i = 0; i < 9; i++) { const deg = [-50, -26, -4, 20, 46, -100, 100, 180, 150][i], y = [0.66, 0.8, 0.84, 0.82, 0.68, 0.82, 0.8, 0.72, 0.9][i], g = (0.18 + 0.16 * volume) * (0.8 + 0.4 * curl(`sp${i}`)), a = on(deg, y, 0.02), b = on(deg + 8, y, g * 0.75); b[1] += g * h * 0.8; put(lock(a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.03 * h, (a[2] + b[2]) / 2], b, 0.13 * h, 0.012 * h)); }
    if (W.way === "curls") for (let i = 0; i < 17; i++) { /* (none on the middle of the back: a flat style draws them there as rings) */ if (i >= 7 && Math.abs(((i - 7) % 5) * 48 - 96) < 85) continue; const deg = i < 7 ? -63 + i * 21 : 84 + ((i - 7) % 5) * 48, y = i < 7 ? y0 + 0.13 + 0.05 * curl(`a${i}`) - 0.12 * smooth(30, 63, Math.abs(deg)) : i < 12 ? 0.56 : Math.abs(deg - 180) > 70 ? 0.3 : -0.08, r = (0.15 + 0.05 * curl(`c${i}`)) * (0.75 + 0.3 * volume) * h; put(ball(on(deg, y, W.side * 0.7), [r, r * 0.92, r]), Math.abs(deg - 180) < 85 ? 2 : 1, { back: Math.abs(deg - 180) < 85 }); }
    if (W.way === "curls") for (let i = 0; i < 5; i++) { const r = (0.17 + 0.05 * curl(`t${i}`)) * h; put(ball([(i - 2) * 0.24 * s.rx, (0.93 - 0.05 * Math.abs(i - 2)) * h + W.top * 0.8 * h, (i % 2 ? 0.3 : -0.2) * s.rz], [r, r * 0.85, r])); }
  }
  // a fringe is locks with skin between their points, never the edge of a cap
  if ((W.way === "fringe" || W.way === "bob-fringe" || W.way === "pixie") && !hatted) { const n = 5, low = Math.max(s.clear - 0.02, W.way === "pixie" ? 0.42 : 0.34), lean = L.way > 0.5 ? 6 : -6; for (let i = 0; i < n; i++) { const deg = -46 + (92 / (n - 1)) * i, dip = 0.09 * curl(`f${i}`), side = Math.abs(i - 2) === 2 ? -0.08 : 0; put(lock(on(deg * 0.72, y0 + 0.12, W.top * 0.5), on(deg * 0.9 + lean * 0.5, y0 - 0.02, 0.07), on(deg + lean, low + dip + side, 0.025), 0.12 * h, 0.022 * h)); } }
  if (W.way === "knot") { const r = clamp(0.24 + 0.22 * volume, 0.26, 0.6) * (L.age === "old" ? 0.82 : 1) * h, y = (L.way > 0.35 ? -0.22 : 0.02) * h, g = at(y); /* (a layer of its own: from the front it is behind the head, from behind it lies on the hair) */ put(ball([0, y, g.cz - g.rz - r * 0.55], [r * 1.12, r, r * 0.8]), 2, { back: true }); }
  if (W.way === "topknot" && !hatted) { const r = clamp(0.2 + 0.2 * volume, 0.22, 0.6) * h; put(ball([0, (1.02 + W.top) * h + r * 0.55, -0.34 * s.rz], [r, r * 0.92, r])); put({ kind: "loft", rings: [0, 1].map((t) => ({ bone: "head", y: (0.98 + W.top + t * 0.07) * h, rx: r * 0.66, rz: r * 0.66, cz: -0.33 * s.rz })) }, 2, { tie: true }); }
  /* (two thick plaits that come from behind the ears and hang before the shoulders, where they are seen) */ if (W.way === "two-plaits") for (const d of [-1, 1]) { const a = on(d * 100, -0.3, 0.05), n = 5, len = (0.6 + 0.5 * length) * h, cx = (t: number) => a[0] + d * h * (0.1 * Math.sin(t * 2.4)), cz = (t: number) => a[2] + h * 0.42 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5); put({ kind: "loft", rings: Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / (n * 2), r = (i % 2 ? 0.17 : 0.125) * (1 - 0.28 * t) * h; return { bone: "head", y: a[1] - t * len, cx: cx(t), cz: cz(t), rx: r, rz: r }; }) }); put(ball([cx(1), a[1] - len, cz(1)], [0.17 * h, 0.09 * h, 0.13 * h]), 2, { tie: true }); }
  if (W.way === "tail") { const g = at(0.42 * h); put({ kind: "loft", rings: [0, 1].map((t) => ({ bone: "head", y: 0.42 * h, cz: g.cz - g.rz - (0.02 + 0.09 * t) * h, rx: 0.13 * h, rz: 0.13 * h, dir: [0, 0, -1] as P3 })) }, 2, { tie: true }); }
  if (W.way === "long" || W.way === "long-side") {
    // down the back in one fall, a little narrower at its end, and behind the shoulders
    const down = 0.9 + 2.2 * Math.max(0.2, length), g = at(-0.3 * h); put({ kind: "loft", rings: Array.from({ length: 9 }, (_, i) => { const t = i / 8, y = mix(0.1, -down, t), w = mix(1.02, 0.7, smooth(0.35, 1, t)); return { bone: "head", y: y * h, rx: (g.rx + 0.1 * h) * w, rz: mix(at(Math.max(y, -0.45) * h).rz + 0.1 * h, 0.4 * h, smooth(0.15, 0.6, t)), cz: mix(at(Math.max(y, -0.45) * h).cz, -0.42 * h, smooth(0.1, 0.6, t)), n: 2.4, arc: [mix(92, 100, t), mix(268, 260, t)] as [number, number] }; }) });
  }
  if (W.way === "locs") { const down = 0.55 + 1.7 * Math.max(0.25, length); for (let i = 0; i < 10; i++) { const deg = 82 + i * 21.8, a = on(deg, 0.3, 0.05), m = on(deg, -0.4, 0.13), b = on(deg, -0.45, 0.16); b[1] = -(down * (0.88 + 0.2 * curl(`l${i}`))) * h; b[2] -= 0.1 * h; put(lock(a, m, b, 0.1 * h, 0.065 * h), 1, { back: Math.abs(deg - 180) < 85 }); } for (let i = 0; i < 5; i++) put(lock(on(-60 + i * 30, 0.9, 0.05), on(-78 + i * 39, 0.62, 0.09), on(-92 + i * 46, 0.4, 0.09), 0.085 * h, 0.07 * h)); }
  return { pieces: out, way: W.way, nape: bottom * h };
}

// ───────────── hair and beards of clay ─────────────
/** a roll of clay laid along points, thinner towards its end; `flat` presses it onto what it lies on */
const rolled = (pts: P3[], r0: number, r1: number): Shape => ({ kind: "loft", rings: pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, t = i / (pts.length - 1), r = mix(r0, r1, t * t) * (i ? 1 : 0.5); return { bone: "head", y: p[1], cx: p[0], cz: p[2], rx: r, rz: r, dir: [d[0] / l, d[1] / l, d[2] / l] as P3 }; }) });
/**
 * The hair of somebody made in clay: a cap of it on the skull and thick rolls laid over the cap one beside the other, the
 * way they are combed: from a parting to one side, forward over the brow, straight up, back into a knot, down over the
 * shoulders. How many, how thick, how long and how wild comes from the person's own words and seed.
 */
export function clayHair(st: Recipe["hair"]["style"], volume: number, length: number, s: HairSpace): { pieces: HairPiece[]; way: string; nape: number } {
  const plain = hairOf(st, volume, length, s), { h, at, L, hatted, curl } = s, W = worn(st, volume, L, s.clear), edge = W.edge, out: HairPiece[] = [];
  const on = (deg: number, y: number, off = 0): P3 => { const g = at(clamp(y, -0.999, 0.985) * h), a = (deg * Math.PI) / 180, x = Math.sin(a), z = Math.cos(a), n = g.n, q = Math.pow(Math.abs(x) ** n + Math.abs(z) ** n, -1 / n); const up = smooth(0.4, 0.95, y); return [x * q * (g.rx + off * h * (1 - 0.6 * up)), (y + off * up) * h, g.cz + z * q * (g.rz + off * h * (1 - 0.6 * up))]; };
  /** how far down the hair grows at an angle */
  const low = (deg: number) => { const a = Math.abs(((deg + 540) % 360) - 180); for (let i = 1; i < edge.length; i++) if (a <= edge[i][0]) { const p = edge[i - 1], q = edge[i]; return a <= p[0] ? p[1] : mix(p[1], q[1], (a - p[0]) / Math.max(1e-6, q[0] - p[0])); } return edge[edge.length - 1][1]; };
  // the cap lies close: the rolls are what gives the hair its body
const cap = plain.pieces.find((q) => q.id === "hair"), close = st !== "afro";
  if (cap) out.push(!close || cap.shape.kind !== "loft" || W.way === "ring" ? cap : { ...cap, shape: { ...cap.shape, rings: ((): Ring[] => {
    // a round dome a finger thick over the skull, thinning out to nothing at its edge
    const low0 = edge[edge.length - 1][1], ys = [0.985, 0.96, 0.92, 0.86, 0.78, 0.68, 0.57, 0.46, 0.35, 0.24, 0.13, 0.02, -0.1, -0.22, -0.34, -0.46, -0.58].filter((y) => y > low0 + 0.03).concat(low0), pad = 0.055, ring = (y: number): Ring => { const g = at(y * h), up = smooth(0.4, 0.95, y), a = edgeAt(edge, y), thin = smooth(low0 - 0.02, low0 + 0.2, y), o = pad * h * (0.25 + 0.75 * thin); return { bone: "head", y: y * h + o * up, rx: g.rx + o * (1 - 0.35 * up), rz: g.rz + o * (1 - 0.35 * up), cz: g.cz - 0.01 * h, n: g.n, ...(a > 0 ? { arc: [Math.min(a, 176), 360 - Math.min(a, 176)] as [number, number] } : {}) }; };
    const l = ys.map(ring); return [{ ...l[0], y: h * (1 + pad) + 0.004 * h, rx: 0.004 * h, rz: 0.004 * h, arc: undefined }, ...l]; })() } });
  for (const q of plain.pieces) if (q.back || q.tie || W.way === "two-plaits" && q !== cap && !q.skin) out.push(q);
  const wild = st === "spiky" || st === "mop" || volume > 1 ? 1 : 0.35, thick = 0.125 * (0.82 + 0.28 * Math.min(1.6, volume)), lie = 0.0, put = (pts: P3[], r0 = thick, r1 = thick * 0.45) => out.push({ shape: rolled(pts, r0 * h, r1 * h), layer: 1 });
  const j = (i: number, k: number) => (curl(`${k}s${i}`) - 0.5) * 2;
  if (st === "afro") {
    // a cloud of small balls round the skull, open where the face is
    const rad = 1.12 + 0.2 * Math.min(1.6, volume), cy = 0.32, n = 78; out.length = 0; out.push({ id: "hair", layer: 1, shape: { kind: "solid", solid: "ball", bone: "head", at: [0, (cy + 0.12) * h, -0.3 * s.rz], size: [Math.max(s.rx * 1.04, rad * h * 0.86), rad * h * 0.86, s.rz * 0.98], rot: [0, 0, 0] } });
    for (let i = 0; i < n; i++) { const v = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, w = Math.sqrt(1 - v * v), y = cy + v * rad, z = Math.cos(a) * w, k = (0.24 + 0.05 * j(i, 1)) * h; if (y < -0.55 || (z > 0.1 && y < Math.max(s.clear + 0.24, 0.62) && Math.abs(Math.sin(a) * w) < 0.86) || (hatted && y > 0.35)) continue; out.push({ layer: 1, shape: { kind: "solid", solid: "ball", bone: "head", at: [Math.sin(a) * w * Math.max(rad * h * 0.95, s.rx * 1.08), y * h, z * Math.max(rad * h * 0.9, s.rz) - 0.08 * h], size: [k, k, k], rot: [0, 0, 0] } }); }
    return { ...plain, pieces: out };
  }
  if (W.way === "buzz") return { ...plain, pieces: out };
  if (W.way === "curls") { for (let i = 0; i < 40; i++) { const deg = i * 137.5, y = mix(0.97, Math.max(low(deg), -0.5) + 0.06, Math.pow((i + 0.5) / 40, 0.62)), a = on(deg, y, 0.03), r = (0.1 + 0.03 * Math.abs(j(i, 1))) * (0.85 + 0.3 * volume); if (hatted && y > 0.3) continue; const t = i * 2.1; put(Array.from({ length: 6 }, (_, k): P3 => { const q = t + k * 1.25; return [a[0] + Math.cos(q) * r * 0.72 * h, a[1] + Math.sin(q) * r * 0.72 * h, a[2] + (k / 5) * 0.07 * h * Math.sign(a[2] || 1)]; }), 0.062, 0.05); } return { ...plain, pieces: out }; }
  if (W.way === "ring") { for (let i = 0; i < 13; i++) { const deg = 92 + (i / 12) * 176, top = 0.2 + 0.05 * j(i, 1), end = low(deg) + 0.02 * j(i, 2); put([on(deg, top, lie), on(deg + 5 * j(i, 3), mix(top, end, 0.5), lie + 0.05 * (0.6 + volume)), on(deg + 9 * j(i, 4), end, lie + 0.02)], thick * 0.95, thick * 0.5); } return { ...plain, pieces: out }; }
  const gathered = ["knot", "plait", "two-plaits", "tail", "topknot"].includes(W.way);
  if (gathered) {
    // from the brow and the temples back to where it is tied
    const knot = W.way === "topknot" ? [180, 0.98] : W.way === "tail" ? [180, 0.42] : [180, L.way > 0.35 ? -0.2 : 0.02], N = 13;
    for (let i = 0; i < N; i++) { const f = (i / (N - 1)) * 2 - 1, deg = f * 104, d = W.way === "two-plaits" ? Math.sign(f || 1) : 0, end = d ? [d * 122, -0.3] : knot, y1 = low(deg) + 0.1, up = Math.max(y1, mix(0.99, 0.35, Math.abs(f) ** 1.3)); if (hatted && y1 > 0.35) continue; put([on(deg, y1, lie * 0.6), on(mix(deg, Math.sign(f || 1) * (d ? 100 : 150), 0.3), mix(y1, up, 0.75), lie + 0.03), on(mix(deg, Math.sign(f || 1) * (d ? 112 : 170), 0.62), mix(up, end[1], 0.45), lie + 0.035), on(Math.sign(f || 1) * (d ? 120 : 176), end[1], lie + 0.01)], thick * 0.85, thick * 0.7); }
    return { ...plain, pieces: out };
  }
  // loose hair: it falls from the crown (or from a parting) to its own edge, and over it when it is long or a mop
  const side = L.way > 0.5 ? 1 : -1, part = W.way === "swept" || W.way === "long-side" ? 26 * side : 0, long = st === "long" || st === "locs" || st === "bob", N = long ? 21 : 19, over = W.way === "fringe" || W.way === "bob-fringe" || W.way === "pixie" ? 0.12 : 0.0;
  for (let i = 0; i < N; i++) {
    const deg = -180 + (i + 0.5) * (360 / N), a = Math.abs(deg), front = a < 62; if (hatted && front) continue; const g0 = low(deg), down = long && !front ? (st === "bob" ? -0.82 : -(0.9 + 1.7 * Math.max(0.2, length))) : front ? Math.max(g0 - over - 0.05 * Math.abs(j(i, 5)), s.clear - 0.04) : g0 - 0.03, sweep = front && part ? side * 48 : 9 * j(i, 1), root = on(deg * 0.35 + part * 0.6 * (front ? -1 : 0.2), 0.975, 0.05);
    if (st === "spiky") { const lift = 0.15 + 0.17 * (0.5 + volume) * (0.7 + 0.3 * Math.abs(j(i, 2))), y = front ? Math.max(g0, 0.55) : mix(g0, 0.75, 0.35), p = on(deg, y, 0.02), q = on(deg + 6 * j(i, 3), y + 0.12, lift * 0.75); put([p, on(deg, y + 0.09, lift * 0.45), [q[0], q[1] + lift * 0.75 * h, q[2]]], thick * 1.25, thick * 0.22); continue; }
    const m1 = on(deg * 0.8 + sweep * 0.3, mix(0.96, g0, 0.3), 0.06 + 0.04 * volume), m2 = on(deg + sweep * 0.7, mix(0.96, g0, 0.68), lie + 0.05 + 0.03 * wild * Math.abs(j(i, 6)));
    if (long && !front) { const e = on(deg, -0.3, 0.07), z = Math.min(e[2], 0.1 * h); put([root, m1, on(deg, 0.1, 0.07), e, [e[0] * 1.02, mix(-0.3, down, 0.55) * h, z - 0.05 * h], [e[0] * 0.92, (down + 0.08 * j(i, 7)) * h, z - 0.1 * h]], thick, thick * 0.55); continue; }
    put([root, m1, m2, on(deg + sweep, down + 0.05 * j(i, 4) * wild, lie + 0.02 + 0.05 * wild * Math.max(0, j(i, 8)))], thick, thick * 0.42);
  }
  // two rows of spikes stand on the crown as well
  if (st === "spiky" && !hatted) for (let i = 0; i < 6; i++) { const deg = i * 60 + 20, p = on(deg, 0.9, 0), k = 0.24 + 0.14 * volume; put([p, [p[0] * 1.1, p[1] + 0.12 * h, p[2] * 1.1], [p[0] * 1.35, p[1] + k * h, p[2] * 1.25 - 0.04 * h]], thick * 1.2, thick * 0.2); }
  return { ...plain, pieces: out };
}
/** a beard as one mass with rolls laid down it, from in front of the ears round the chin; the mouth stays free */
export function clayBeard(kind: Recipe["face"]["beard"]["kind"], length: number, mouthY: number, s: HairSpace): Shape[] {
  if (kind === "none" || kind === "stubble") return []; const { h, at, curl } = s, out: Shape[] = [], goat = kind === "goatee", hang = ({ goatee: 0.24, short: 0.12, full: 0.26, long: 0.72 } as Record<string, number>)[kind] * (0.6 + 0.9 * length), pad = goat ? 0.05 : 0.09, my = mouthY / h;
  const on = (deg: number, y: number, off = 0): P3 => { const g = at(clamp(y, -0.97, 0.9) * h), a = (deg * Math.PI) / 180, x = Math.sin(a), z = Math.cos(a), n = g.n, q = Math.pow(Math.abs(x) ** n + Math.abs(z) ** n, -1 / n); return [x * q * (g.rx + off * h), y * h, g.cz + z * q * (g.rz + off * h)]; };
  const top = (deg: number) => { const a = Math.abs(deg); return goat ? my - 0.15 : a < 24 ? my - 0.15 : mix(my - 0.15, 0.1, Math.min(1, (a - 24) / 52) ** 0.8); }, wide = goat ? 24 : 92, N = goat ? 5 : 27;
  // the mass under the rolls: from under the lip over the chin and down
  const w = at(-0.72 * h).rx * (goat ? 0.32 : 0.86), z0 = at(-0.7 * h).cz, z1 = at(-0.7 * h).rz; out.push({ kind: "loft", rings: [[my - 0.2, 0.8, 1], [-0.75, 1, 1.05], [-0.98, 0.94, 0.98], [-1 - hang * 0.45, 0.72, 0.72], [-1 - hang * 0.8, 0.44, 0.46], [-1 - hang, 0.16, 0.2]].map(([y, kx, kz]) => ({ bone: "head", y: y * h, rx: w * kx, rz: z1 * (goat ? 0.3 : 0.52) * kz, cz: z0 + z1 * (goat ? 0.74 : 0.5) })) });
  for (let i = 0; i < N; i++) { const deg = -wide + (2 * wide * i) / (N - 1), t = top(deg), j = curl(`b${i}`) - 0.5, side = Math.abs(deg) / wide, end = -1 - hang * (1 - 0.75 * side ** 1.5) * (0.94 + 0.12 * (j + 0.5)), c = on(deg * 0.96, -0.86, pad), e: P3 = [c[0] * mix(0.42, 0.72, side) + j * 0.03 * h, end * h, mix(c[2], z0 + z1 * 0.5, 0.5)]; out.push(rolled([on(deg, t, 0.01), on(deg, mix(t, -0.8, 0.5), pad * 0.62), c, e], (goat ? 0.1 : 0.098) * h, 0.06 * h)); }
  return out;
}
/** a moustache: rolls from under the nose out to both sides */
export function clayMoustache(kind: Recipe["face"]["moustache"]["kind"], width: number, y: number, s: HairSpace, front: (x: number, y: number) => number): Shape[] {
  if (kind === "none") return []; const { h, rx, curl } = s, W = clamp(width, 0.3, 1.2) * rx * 0.86, r = ({ thin: 0.042, thick: 0.105, handlebar: 0.08, walrus: 0.12 } as Record<string, number>)[kind] * h, end = kind === "handlebar" ? 0.16 : kind === "walrus" ? -0.24 : kind === "thin" ? -0.03 : -0.13, n = kind === "thin" ? 1 : kind === "walrus" ? 4 : 2, out: Shape[] = [];
  for (const d of [-1, 1]) for (let i = 0; i < n; i++) { const dy = (i / Math.max(1, n)) * r * 1.5, k = 1 - 0.2 * i, p = (x: number, v: number): P3 => [d * x, y + v * h - dy, front(d * x, y + v * h) + r * 0.75]; out.push(rolled([p(0.012 * h, 0.01), p(W * 0.36 * k, 0.015), p(W * 0.72 * k, end * 0.45), p(W * k * (0.95 + 0.1 * curl(`m${i}${d}`)), end)], r, r * 0.35)); }
  return out;
}
