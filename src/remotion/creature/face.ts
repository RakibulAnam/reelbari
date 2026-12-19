/**
 * The CREATURE FACE KIT (04 §4 "face kit"; MASTER item 34): eyes, brows, snouts and muzzles, a trunk, beaks, ears,
 * horns and antlers, and cartoon-safe teeth, each a small parameterised drawer. A head is assembled in its own frame
 * (x forward, y down, 1 = the head's radius) and turned and placed by the rig, so every four-legged head, from a mouse
 * to an elephant, comes from the same parts with different numbers.
 *
 * Mouths open by `talk` (0..1, from mouth.ts lip-sync or the stage's talk value); the jaw swings on its hinge and the
 * inside is dark with a tongue. Teeth are always blunt and white: small rounded fangs appear only on an eerie, angry
 * or predator face and never drip or show blood (MASTER §3.3, rule 16).
 */
import type { Prim } from "../prop/types";
import { add, blob, clamp, darker, ellD, ellRot, f, fill, fillLimb, INK, leaf, lighter, mix, polar, polyD, smoothD, stroke, turn, type Pt } from "./geom";
import type { CreatureMood, EyeKind, Q4Look } from "./types";

export type FaceState = { talk: number; shape: "A" | "E" | "O" | "M"; mood: CreatureMood; blink: number; spooky: number; frame: number };

/** how open the lids are for a mood (1 wide .. 0 shut) and the brow tilt (+ = inner end down, angry) */
const LID: Record<CreatureMood, number> = { neutral: 1, happy: 0.85, angry: 0.7, scared: 1, sad: 0.7, sleepy: 0.35, shock: 1 };
const BROW: Record<CreatureMood, number> = { neutral: 0, happy: -0.15, angry: 0.55, scared: -0.5, sad: -0.45, sleepy: 0, shock: -0.6 };
export const readMood = (m: unknown): CreatureMood => (typeof m === "string" && m in LID ? (m as CreatureMood) : "neutral");

/**
 * One eye at `c`, radius `r`, looking along `look` (−1..1 in x and y): a white with a pupil and a shine, a bead, a
 * cat's almond with a slit, a robot's LED, a ghost's hollow, a glow, an insect's compound eye.
 */
export function eyeP(c: Pt, r: number, kind: EyeKind, o: { open?: number; look?: Pt; col?: string; mood?: CreatureMood; ang?: number; skin?: string } = {}): Prim[] {
  const mood = o.mood ?? "neutral";
  const open = clamp((o.open ?? 1) * LID[mood], 0, 1);
  const lk = o.look ?? [0.35, 0];
  const col = o.col ?? "#3a2a1a";
  const out: Prim[] = [];
  const shut = open < 0.18;
  if (kind === "led" || kind === "visor") {
    const w = kind === "visor" ? r * 2.6 : r * 1.4, h = Math.max(r * 0.2, r * 1.2 * Math.max(0.15, open));
    out.push({ d: `M${f(c[0] - w / 2)} ${f(c[1] - h / 2)}h${f(w)}v${f(h)}h${f(-w)}Z`, fill: col, role: "glow", glow: true, ink: 0.6, hint: { shape: "round", cx: c[0], cy: c[1], w, h, round: 0.6 } });
    out.push({ d: ellD(c[0] - w * 0.2, c[1] - h * 0.2, w * 0.12, h * 0.15), fill: "#ffffff", op: 0.7, role: "glow", ink: 0 });
    return out;
  }
  if (kind === "glow") {
    out.push({ d: ellD(c[0], c[1], r * 1.8, r * 1.8), fill: col, op: 0.22, role: "glow", glow: true, ink: 0 });
    out.push({ d: ellD(c[0], c[1], r * 0.8, r * 0.8 * Math.max(0.2, open)), fill: col, role: "glow", glow: true, ink: 0 });
    out.push({ d: ellD(c[0], c[1], r * 0.35, r * 0.35 * Math.max(0.2, open)), fill: "#ffffff", role: "glow", glow: true, ink: 0 });
    return out;
  }
  if (kind === "hollow") {
    out.push({ d: ellD(c[0], c[1] + r * 0.1, r * 0.85, r * 1.15 * Math.max(0.25, open)), fill: "#1a1620", role: "detail", ink: 0.4 });
    out.push({ d: ellD(c[0] + lk[0] * r * 0.25, c[1] + r * 0.15, r * 0.22, r * 0.22), fill: col, role: "glow", glow: true, ink: 0 });
    return out;
  }
  if (kind === "compound") {
    out.push(ellRot(c[0], c[1], r * 1.05, r * 1.2, o.ang ?? 0, col, "detail"));
    out.push({ d: ellD(c[0] + r * 0.35, c[1] - r * 0.4, r * 0.25, r * 0.25), fill: "#ffffff", op: 0.85, role: "detail", ink: 0 });
    out.push({ d: ellD(c[0] - r * 0.2, c[1] - r * 0.1, r * 0.12, r * 0.12), fill: "#ffffff", op: 0.6, role: "detail", ink: 0 });
    return out;
  }
  if (shut) {
    // a closed eye: a soft arc (a smile-shaped arc when happy)
    const up = mood === "happy" ? -1 : 1;
    out.push({ d: `M${f(c[0] - r)} ${f(c[1])}Q${f(c[0])} ${f(c[1] + up * r * 0.6)} ${f(c[0] + r)} ${f(c[1])}`, stroke: INK, sw: Math.max(1.6, r * 0.28), role: "detail" });
    return out;
  }
  if (kind === "dot") {
    const rr = r * 0.75;
    out.push({ d: ellD(c[0], c[1], rr, rr * Math.max(0.2, open)), fill: "#15131c", role: "detail", ink: 0 });
    out.push({ d: ellD(c[0] + rr * 0.35, c[1] - rr * 0.35 * open, rr * 0.32, rr * 0.32 * open), fill: "#ffffff", role: "detail", ink: 0 });
    return out;
  }
  const ry = r * 1.12 * open, rx = r;
  out.push({ d: ellD(c[0], c[1], rx, ry), fill: "#fbfaf4", role: "detail", ink: 0.75, hint: { shape: "ellipse", cx: c[0], cy: c[1], w: rx * 2, h: ry * 2 } });
  const px = c[0] + lk[0] * rx * 0.38, py = c[1] + lk[1] * ry * 0.3;
  const pr = (kind === "big" ? 0.66 : 0.56) * r * (mood === "scared" || mood === "shock" ? 0.6 : 1);
  if (kind === "almond") {
    out.push({ d: ellD(px, py, pr * 1.05, Math.min(ry * 0.95, pr * 1.15)), fill: col, role: "detail", ink: 0 });
    out.push({ d: ellD(px, py, pr * 0.28, Math.min(ry * 0.85, pr * 1.0)), fill: "#15131c", role: "detail", ink: 0 });
  } else {
    if (kind === "big" || r > 7) out.push({ d: ellD(px, py, pr, Math.min(ry * 0.92, pr)), fill: col, role: "detail", ink: 0 });
    out.push({ d: ellD(px, py, pr * 0.62, Math.min(ry * 0.8, pr * 0.62)), fill: "#15131c", role: "detail", ink: 0 });
  }
  out.push({ d: ellD(px + pr * 0.35, py - pr * 0.4, pr * 0.3, pr * 0.3), fill: "#ffffff", role: "detail", ink: 0 });
  // a lid drawn across the top when the eyes are heavy (sleepy, sad, angry)
  if (open < 0.92 && o.skin) out.push({ d: `M${f(c[0] - rx * 1.1)} ${f(c[1] - ry * 0.35)}Q${f(c[0])} ${f(c[1] - r * 1.6)} ${f(c[0] + rx * 1.1)} ${f(c[1] - ry * 0.35)}Q${f(c[0])} ${f(c[1] - ry * 0.85)} ${f(c[0] - rx * 1.1)} ${f(c[1] - ry * 0.35)}Z`, fill: o.skin, role: "detail", ink: 0.6 });
  return out;
}

/** a brow over an eye, tilted by mood (`front` +1 when the face looks right) */
export function browP(c: Pt, r: number, mood: CreatureMood, color = INK, front: 1 | -1 = 1): Prim | null {
  const t = BROW[mood];
  if (!t) return null;
  const inner: Pt = [c[0] + front * r * 0.9, c[1] - r * 1.35 + t * r * 0.7], outer: Pt = [c[0] - front * r * 0.9, c[1] - r * 1.35 - t * r * 0.5];
  return { d: `M${f(outer[0])} ${f(outer[1])}L${f(inner[0])} ${f(inner[1])}`, stroke: color, sw: Math.max(2, r * 0.32), role: "detail" };
}

/** how far a jaw opens for a talk value and a mouth shape (radians) */
export const jawAngle = (talk: number, shape: FaceState["shape"], max = 0.55) => clamp(talk, 0, 1) * max * (shape === "E" ? 0.55 : shape === "O" ? 0.8 : shape === "M" ? 0.1 : 1);

/**
 * Teeth along a jaw edge from `a` to `b` (blunt white bumps), or two small rounded fangs at the front. Cartoon-safe:
 * never sharp spikes, never red.
 */
export function teethP(a: Pt, b: Pt, n: number, size: number, down: 1 | -1, fangs = false): Prim | null {
  if (n <= 0 || size <= 0) return null;
  let d = "";
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, nx = -uy * down, ny = ux * down;
  const k = fangs ? Math.min(2, n) : n;
  for (let i = 0; i < k; i++) {
    const t = fangs ? (i === 0 ? 0.82 : 0.35) : (i + 0.5) / n;
    const m: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const w = fangs ? size * 0.75 : Math.min(size, (len / n) * 0.45), h = fangs ? size * 1.3 : size * 0.8;
    const p0: Pt = [m[0] - ux * w, m[1] - uy * w], p1: Pt = [m[0] + ux * w, m[1] + uy * w], tip: Pt = [m[0] + nx * h, m[1] + ny * h];
    d += `M${f(p0[0])} ${f(p0[1])}Q${f(tip[0] - ux * w * 0.4)} ${f(tip[1] - uy * w * 0.4)} ${f(tip[0])} ${f(tip[1])}Q${f(tip[0] + ux * w * 0.4)} ${f(tip[1] + uy * w * 0.4)} ${f(p1[0])} ${f(p1[1])}Z`;
  }
  return { d, fill: "#fbf7ea", role: "detail", ink: 0.5 };
}

/**
 * A beak from its base `b` pointing along `ang` (radians), `len` long: a cone (crow, myna), a hook (owl, kite), a
 * flat bill (duck), a dagger (kingfisher, heron), a short one (hen, pigeon), a thin one (a sunbird). `open` 0..1
 * parts the mandibles.
 */
export function beakP(b: Pt, len: number, kind: string, ang: number, open: number, col: string): Prim[] {
  const w = kind === "flat" ? len * 0.42 : kind === "dagger" ? len * 0.26 : kind === "thin" ? len * 0.16 : kind === "hook" ? len * 0.55 : len * 0.36;
  const gap = clamp(open, 0, 1) * 0.5;
  const P = (x: number, y: number): Pt => add(b, turn([x, y], ang));
  const out: Prim[] = [];
  // inside of the mouth
  if (gap > 0.04) out.push({ d: polyD([P(0, -w * 0.1), P(len * 0.85, -w * 0.05), P(len * 0.8, w * 0.1 + len * gap * 0.6), P(0, w * 0.2)]), fill: "#5a1e24", role: "detail", ink: 0 });
  // lower mandible (rotated down by the gap)
  const lowA = ang + gap * 0.9;
  const L = (x: number, y: number): Pt => add(b, turn([x, y], lowA));
  if (kind === "flat") out.push({ d: smoothD([L(0, 0), L(len * 0.5, w * 0.35), L(len * 0.95, w * 0.2), L(len, 0)]) + `L${f(L(0, 0)[0])} ${f(L(0, 0)[1])}Z`, fill: darker(col, 0.12), role: "detail" });
  else out.push({ d: polyD([L(0, -w * 0.05), L(len * (kind === "hook" ? 0.55 : 0.9), 0), L(0, w * 0.5)]), fill: darker(col, 0.15), role: "detail" });
  // upper mandible
  if (kind === "hook") out.push({ d: `M${f(P(0, -w * 0.5)[0])} ${f(P(0, -w * 0.5)[1])}Q${f(P(len * 0.8, -w * 0.6)[0])} ${f(P(len * 0.8, -w * 0.6)[1])} ${f(P(len * 0.85, w * 0.55)[0])} ${f(P(len * 0.85, w * 0.55)[1])}Q${f(P(len * 0.5, w * 0.05)[0])} ${f(P(len * 0.5, w * 0.05)[1])} ${f(P(0, w * 0.15)[0])} ${f(P(0, w * 0.15)[1])}Z`, fill: col, role: "detail" });
  else if (kind === "flat") out.push({ d: smoothD([P(0, -w * 0.45), P(len * 0.55, -w * 0.4), P(len * 1.02, -w * 0.15), P(len, w * 0.05)]) + `L${f(P(0, w * 0.1)[0])} ${f(P(0, w * 0.1)[1])}Z`, fill: col, role: "detail" });
  else out.push({ d: polyD([P(0, -w * 0.5), P(len, 0), P(0, w * 0.12)]), fill: col, role: "detail" });
  return out;
}

// ───────────── four-legged heads ─────────────
/**
 * A four-legged head (cow, goat, buffalo, horse, deer, dog, fox, cat, tiger, mouse, elephant, dragon), centred at `H`
 * with radius `r`, turned by `a` radians (0 = level, looking right). Returns marks behind the head (far ear, far horn),
 * the head itself, and where its mouth and top are (sockets).
 */
export function q4Head(lk: Q4Look, H: Pt, r: number, a: number, s: FaceState): { back: Prim[]; front: Prim[]; mouth: Pt; top: Pt } {
  const P = (x: number, y: number): Pt => add(H, turn([x * r, y * r], a));
  const back: Prim[] = [], front: Prim[] = [];
  const skin = lk.main, dk = lk.dark, eerie = s.spooky > 0.55;
  const ji = jawAngle(s.talk, s.shape, lk.head === "flat" ? 0.4 : 0.5);
  const earSway = Math.sin(s.frame * 0.09 + r) * 0.08;

  // ── ears and horns behind the head (the far ones), then the near ones after the skull
  const ear = (near: boolean): Prim[] => {
    const off = near ? 0 : -0.18, col = near ? skin : dk, inner = mix(lk.belly, "#e89a9a", 0.45);
    const k = lk.earS;
    switch (lk.ears) {
      case "floppy": { const root = P(-0.25 + off, -0.6), tip = P(-0.55 + off, 0.55 + earSway * 2); return [leaf(root, tip, r * 0.32 * k, near ? darker(skin, 0.12) : dk, "body", { bulge: 0.55 })]; }
      case "pointed": { const b0 = P(-0.55 + off, -0.55), b1 = P(0.05 + off, -0.85), tip = P(-0.35 + off + earSway, -1.65 * k); return [fill(polyD([b0, tip, b1]), col), ...(near ? [fill(polyD([P(-0.42, -0.75), P(-0.34 + earSway, -1.4 * k), P(-0.08, -0.86)]), inner, "detail", { ink: 0 })] : [])]; }
      case "round": { const c = P(-0.35 + off, -0.85); return [{ d: ellD(c[0], c[1], r * 0.42 * k, r * 0.4 * k), fill: col, role: "body" }, ...(near ? [{ d: ellD(c[0] + r * 0.04, c[1] + r * 0.03, r * 0.24 * k, r * 0.22 * k), fill: inner, role: "detail" as const, ink: 0 }] : [])]; }
      case "side": { const root = P(-0.3 + off, -0.55), tip = P(-1.15 + off, -0.6 + earSway * 3); return [leaf(root, tip, r * 0.25 * k, col, "body"), ...(near ? [leaf(P(-0.4, -0.56), P(-0.95, -0.6 + earSway * 3), r * 0.11 * k, inner, "detail", { ink: 0 })] : [])]; }
      case "long": { const root = P(-0.3 + off, -0.7), tip = P(-0.55 + off + earSway, -1.75 * k); return [leaf(root, tip, r * 0.26 * k, col, "body", { bulge: 0.45 })]; }
      case "big": { // an elephant's ear: a big flap behind the head that fans
        const fan = Math.sin(s.frame * 0.07) * 0.08;
        const c = P(-0.55 + off, 0.1);
        return [{ d: blob([P(-0.2 + off, -0.9), P(-1.35 + off - fan, -0.75), P(-1.55 + off - fan, 0.25), P(-1.0 + off, 1.05), P(-0.35 + off, 0.75)], col).d, fill: near ? darker(skin, 0.05) : dk, role: "body", hint: { shape: "ellipse", cx: c[0], cy: c[1], w: r * 1.3, h: r * 1.9 } }];
      }
    }
    return [];
  };
  const horn = (near: boolean): Prim[] => {
    const off = near ? 0 : -0.2, col = near ? lk.horn : darker(lk.horn, 0.2), k = lk.hornS;
    switch (lk.horns) {
      case "short": return [fillLimb([P(-0.1 + off, -0.75), P(-0.05 + off, -1.15 * k), P(0.15 + off, -1.4 * k)], [r * 0.22, r * 0.16, r * 0.07], col, "body")];
      case "nubs": return [{ d: ellD(...P(0.0 + off, -0.92), r * 0.13, r * 0.16), fill: col, role: "body" }];
      case "crescent": return [fillLimb([P(-0.1 + off, -0.7), P(-0.9 + off, -1.0 * k), P(-1.55 + off, -0.75 * k), P(-1.5 + off, -0.25)], [r * 0.3, r * 0.26, r * 0.16, r * 0.06], col, "body")];
      case "goat": return [fillLimb([P(-0.05 + off, -0.8), P(-0.45 + off, -1.4 * k), P(-0.95 + off, -1.35 * k), P(-1.1 + off, -1.0)], [r * 0.2, r * 0.16, r * 0.1, r * 0.04], col, "body")];
      case "dragon": return [fillLimb([P(-0.2 + off, -0.75), P(-0.7 + off, -1.2 * k), P(-1.15 + off, -1.25 * k)], [r * 0.2, r * 0.12, r * 0.04], col, "body")];
      case "antlers": {
        const base = P(-0.1 + off, -0.85), main = P(-0.5 + off, -1.9 * k), t1 = P(-1.1 + off, -2.3 * k), t2 = P(0.0 + off, -2.35 * k), t3 = P(-0.95 + off, -1.55 * k);
        const sw = r * 0.14;
        return [stroke(`M${f(base[0])} ${f(base[1])}Q${f(P(-0.2 + off, -1.4)[0])} ${f(P(-0.2 + off, -1.4)[1])} ${f(main[0])} ${f(main[1])}L${f(t1[0])} ${f(t1[1])}M${f(main[0])} ${f(main[1])}L${f(t2[0])} ${f(t2[1])}M${f(P(-0.35 + off, -1.35)[0])} ${f(P(-0.35 + off, -1.35)[1])}L${f(t3[0])} ${f(t3[1])}`, col, sw, "detail")];
      }
    }
    return [];
  };
  back.push(...ear(false), ...horn(false));

  // ── the jaw (behind the skull): the dark inside of the mouth and the lower jaw, swung open by talk
  const hinge = P(0.25, 0.45);
  const jawTurn = a + ji;
  const J = (x: number, y: number): Pt => add(hinge, turn([x * r, y * r], jawTurn));
  let mouthTip: Pt;
  const snoutLen = lk.snoutL;
  const teethOn = lk.head !== "trunk" && (eerie || s.mood === "angry");
  if (lk.head === "snout" || lk.head === "pointy") {
    const tipX = 1.05 + snoutLen;
    if (ji > 0.03) {
      back.push({ d: polyD([hinge, P(tipX, 0.32), J(tipX - 0.3, 0.12)]), fill: "#5a1e24", role: "detail", ink: 0 });
      back.push({ d: ellD(...lerp2(hinge, J(tipX - 0.4, 0.05), 0.6), r * 0.22, r * 0.1), fill: "#e07a86", role: "detail", ink: 0 });
    }
    front.push(fill(smoothD([J(-0.1, -0.05), J(tipX * 0.55, 0.12), J(tipX - 0.3, 0.02)]) + `L${f(J(-0.1, -0.05)[0])} ${f(J(-0.1, -0.05)[1])}Z`, darker(lk.belly, 0.05), "body"));
    mouthTip = P(tipX, 0.3);
  } else if (lk.head === "flat") {
    mouthTip = P(0.88, 0.45);
  } else if (lk.head === "trunk") {
    mouthTip = P(0.65, 0.75);
    if (ji > 0.03) back.push({ d: ellD(...P(0.55, 0.72), r * 0.22, r * 0.12 + r * 0.3 * ji), fill: "#5a1e24", role: "detail", ink: 0.5 });
  } else {
    // muzzle and long heads: a lower lip under the muzzle
    const mx = lk.head === "long" ? 1.35 + snoutLen * 0.5 : 0.95 + snoutLen * 0.4, my = lk.head === "long" ? 0.75 : 0.62;
    if (ji > 0.03) back.push({ d: polyD([P(0.3, my - 0.05), P(mx + 0.25, my - 0.05), J(mx - 0.15, my - 0.25)]), fill: "#5a1e24", role: "detail", ink: 0 });
    front.push({ d: ellD(...J(mx - 0.45, my - 0.32), r * 0.42, r * 0.17), fill: darker(lk.belly, 0.06), role: "body" });
    mouthTip = P(mx + 0.2, my);
  }

  // ── the skull
  const headCol = skin;
  front.push(ellRot(H[0], H[1], r, r * (lk.head === "trunk" ? 1.0 : 0.9), a, headCol, "body"));
  if (lk.pattern === "stripes") {
    // a tiger's forehead stripes
    const s1 = P(-0.15, -0.85), s2 = P(-0.05, -0.5), s3 = P(0.2, -0.82), s4 = P(0.2, -0.55);
    front.push(stroke(`M${f(s1[0])} ${f(s1[1])}L${f(s2[0])} ${f(s2[1])}M${f(s3[0])} ${f(s3[1])}L${f(s4[0])} ${f(s4[1])}M${f(P(-0.7, -0.2)[0])} ${f(P(-0.7, -0.2)[1])}L${f(P(-0.35, -0.05)[0])} ${f(P(-0.35, -0.05)[1])}`, lk.mark, r * 0.12, "detail"));
  }
  if (lk.pattern === "patches") front.push({ d: ellD(...P(-0.25, -0.15), r * 0.45, r * 0.38), fill: lk.mark, role: "detail", ink: 0, clip: ellD(H[0], H[1], r, r * 0.9) });
  if (lk.metal) front.push(stroke(`M${f(P(-0.7, 0.1)[0])} ${f(P(-0.7, 0.1)[1])}L${f(P(0.4, 0.1)[0])} ${f(P(0.4, 0.1)[1])}`, darker(skin, 0.3), r * 0.05, "detail"));

  // ── snout or muzzle over the skull
  if (lk.head === "muzzle" || lk.head === "long") {
    const long = lk.head === "long";
    const mc = long ? P(1.05 + snoutLen * 0.3, 0.35) : P(0.78 + snoutLen * 0.25, 0.28);
    const mrx = r * (long ? 0.62 + snoutLen * 0.25 : 0.58 + snoutLen * 0.1), mry = r * (long ? 0.42 : 0.5);
    if (long) front.push(fillLimb([P(0.2, -0.1), mc], [r * 1.4, mry * 2], headCol, "body"));
    front.push(ellRot(mc[0], mc[1], mrx, mry, a + (long ? 0.35 : 0.15), lk.nose, "body"));
    const nos = add(mc, turn([mrx * 0.55, -mry * 0.15], a));
    front.push({ d: ellD(nos[0], nos[1], r * 0.09, r * 0.13), fill: darker(lk.nose, 0.55), role: "detail", ink: 0 });
    front.push(stroke(`M${f(add(mc, turn([mrx * 0.1, mry * 0.55], a))[0])} ${f(add(mc, turn([mrx * 0.1, mry * 0.55], a))[1])}Q${f(add(mc, turn([mrx * 0.6, mry * 0.6], a))[0])} ${f(add(mc, turn([mrx * 0.6, mry * 0.6], a))[1])} ${f(add(mc, turn([mrx * 0.85, mry * 0.3], a))[0])} ${f(add(mc, turn([mrx * 0.85, mry * 0.3], a))[1])}`, darker(lk.nose, 0.5), Math.max(1.5, r * 0.06), "detail"));
    if (lk.beard) front.push(fill(polyD([P(0.45, 0.6), P(0.85, 0.65), P(0.55, 1.35)]), lk.dark, "body"));
  } else if (lk.head === "snout" || lk.head === "pointy") {
    const tipX = 1.05 + snoutLen;
    front.push(fill(smoothD([P(0.1, -0.55), P(tipX * 0.6, -0.12), P(tipX, 0.12), P(tipX * 0.98, 0.32), P(tipX * 0.5, 0.42), P(0.1, 0.55)]) + "Z", headCol, "body"));
    front.push({ d: ellD(...P(0.45 + tipX * 0.3, 0.3), r * 0.38, r * 0.16), fill: lk.belly, role: "detail", ink: 0, op: 0.9 });
    front.push({ d: ellD(...P(tipX - 0.02, 0.1), r * (lk.head === "pointy" ? 0.12 : 0.17), r * (lk.head === "pointy" ? 0.11 : 0.14)), fill: lk.head === "pointy" ? "#e88a9a" : lk.nose, role: "detail" });
    if (lk.whiskers) front.push(stroke(`M${f(P(tipX - 0.25, 0.22)[0])} ${f(P(tipX - 0.25, 0.22)[1])}l${f(r * 0.7)} ${f(-r * 0.15)}M${f(P(tipX - 0.25, 0.27)[0])} ${f(P(tipX - 0.25, 0.27)[1])}l${f(r * 0.7)} ${f(r * 0.12)}`, INK, Math.max(1, r * 0.035), "detail"));
  } else if (lk.head === "flat") {
    const m1 = P(0.72, 0.35), m2 = P(0.92, 0.38);
    front.push({ d: ellD(m1[0], m1[1], r * 0.22, r * 0.18), fill: lk.belly, role: "detail", ink: 0.4 });
    front.push({ d: ellD(m2[0], m2[1], r * 0.2, r * 0.17), fill: lk.belly, role: "detail", ink: 0.4 });
    const nose = P(0.92, 0.17);
    front.push(fill(polyD([add(nose, turn([-r * 0.12, -r * 0.06], a)), add(nose, turn([r * 0.1, -r * 0.08], a)), add(nose, turn([0, r * 0.1], a))]), lk.nose, "detail", { ink: 0.5 }));
    if (ji > 0.03) front.push({ d: ellD(...P(0.82, 0.58 + ji * 0.4), r * 0.16, r * (0.06 + ji * 0.45)), fill: "#5a1e24", role: "detail", ink: 0.5 });
    if (lk.whiskers) {
      const w0 = P(0.95, 0.33);
      front.push(stroke(`M${f(w0[0])} ${f(w0[1])}l${f(r * 0.75)} ${f(-r * 0.2)}M${f(w0[0])} ${f(w0[1] + r * 0.06)}l${f(r * 0.8)} ${f(r * 0.02)}M${f(w0[0])} ${f(w0[1] + r * 0.12)}l${f(r * 0.7)} ${f(r * 0.22)}`, darker(lk.belly, 0.6), Math.max(1, r * 0.035), "detail"));
    }
  } else if (lk.head === "trunk") {
    // the trunk: a chain that hangs, sways and lifts when it talks or is happy
    const lift = (s.mood === "happy" ? 0.8 : 0) + ji * 1.2, sw = Math.sin(s.frame * 0.06) * 0.15;
    const t0 = P(0.7, 0.05), t1 = P(1.15 + sw * 0.3, 0.75 - lift * 0.4), t2 = P(1.2 + sw, 1.55 - lift * 1.1), t3 = P(1.05 + sw * 1.5 + lift * 0.3, 2.15 - lift * 1.9);
    front.push(fillLimb([t0, t1, t2, t3], [r * 0.62, r * 0.42, r * 0.3, r * 0.26], headCol, "body"));
    front.push(stroke(`M${f(lerp2(t1, t2, 0.2)[0])} ${f(lerp2(t1, t2, 0.2)[1])}l${f(r * 0.18)} 0M${f(lerp2(t1, t2, 0.6)[0])} ${f(lerp2(t1, t2, 0.6)[1])}l${f(r * 0.16)} 0M${f(lerp2(t2, t3, 0.3)[0])} ${f(lerp2(t2, t3, 0.3)[1])}l${f(r * 0.13)} 0`, darker(skin, 0.3), Math.max(1.2, r * 0.04), "detail"));
    if (lk.tusks) front.push(fillLimb([P(0.55, 0.62), P(0.85, 1.0), P(1.15, 1.05)], [r * 0.16, r * 0.12, r * 0.05], "#f6efdc", "detail"));
    mouthTip = t3;
  }

  // ── near ear and horn
  front.push(...horn(true));
  front.push(...ear(true));

  // ── the eye (and a brow)
  const ec = P(lk.head === "trunk" ? 0.25 : lk.head === "flat" ? 0.42 : 0.3, lk.head === "trunk" ? -0.15 : -0.2);
  const er = r * (lk.young ? 0.3 : 0.24) * (lk.eye === "almond" ? 1.05 : 1);
  const eyeKind: EyeKind = eerie && !lk.metal ? "glow" : lk.eye;
  front.push(...eyeP(ec, er, eyeKind, { open: s.blink, look: [0.4, 0], col: eerie ? "#ffd84a" : lk.eyeCol, mood: s.mood, skin: headCol, ang: a }));
  const br = browP(ec, er, s.mood, darker(skin, 0.55));
  if (br) front.push(br);

  // teeth: blunt bumps when the mouth is open and the face is angry or eerie (small rounded fangs for predators)
  if (teethOn && ji > 0.05 && (lk.head === "snout" || lk.head === "flat" || lk.head === "pointy")) {
    const fangs = lk.head === "flat" || (lk.head === "snout" && eerie);
    const t = lk.head === "flat" ? teethP(P(0.65, 0.5), P(1.0, 0.5), 2, r * 0.12, 1, fangs) : teethP(P(0.4, 0.33), P(1.0 + snoutLen, 0.3), 4, r * 0.12, 1, fangs);
    if (t) front.push(t);
  }
  return { back, front, mouth: mouthTip, top: P(0, -1) };
}
const lerp2 = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** a glowing dot (eyes in the dark, a firefly, a wisp) */
export const glowDot = (c: Pt, r: number, col: string, k = 1): Prim[] => [
  { d: ellD(c[0], c[1], r * 2.4, r * 2.4), fill: col, op: 0.16 * k, role: "glow", glow: true, ink: 0 },
  { d: ellD(c[0], c[1], r * 1.4, r * 1.4), fill: col, op: 0.3 * k, role: "glow", glow: true, ink: 0 },
  { d: ellD(c[0], c[1], r, r), fill: lighter(col, 0.45), role: "glow", glow: true, ink: 0 },
];
export { polar };
