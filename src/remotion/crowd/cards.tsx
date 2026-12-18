import React from "react";
import { BODY, type BodyType, type Outfit } from "./pools";

/**
 * Crowd CARDS (A1 mid ring): faceless bodies drawn once per (style, body, outfit, pose, frame) into <defs> and
 * placed hundreds of times with <use>. Colours are not baked in: every shape fills from CSS variables (--top,
 * --bot, --skin, --hair, --acc, and the style's own --ln / --htop …) set on each <use>, so one card dresses a whole
 * crowd differently at the cost of one element per person.
 *
 * A card is 100 units tall for a grown-up, feet at (0, 0) and up is negative y. A card that sits on an edge (a chair,
 * a bench, a roof) has its hips at (0, 0) and its legs hang below. No faces, ever, below the hero ring (no clone
 * faces): a crowd reads by silhouette, colour and motion.
 *
 * Each 2D art style draws the same skeleton in its own hand: Flat Cartoon in flat colour with an even dark outline;
 * Notebook Doodle in ballpoint on paper with highlighter laid a little off; Stickman as lines in each person's own
 * colour, with only dresses and robes drawn as outlines.
 */
export type StyleKey = "flat" | "doodle" | "stick";
export const POSES = ["idle", "cheer", "walk", "panic", "sit_ground", "sit_edge", "squat", "kneel", "sitg_cheer", "site_cheer", "row", "half"] as const;
export type Pose = (typeof POSES)[number];
/** frames in each pose's loop (a crowd member is 2–4 drawings, at its own phase) */
export const FRAMES: Record<Pose, number> = { idle: 2, cheer: 3, walk: 4, panic: 4, sit_ground: 2, sit_edge: 2, squat: 1, kneel: 1, sitg_cheer: 2, site_cheer: 2, row: 2, half: 1 };
/** is the card anchored at the hips (sitting on an edge) */
export const EDGE_POSES = new Set<Pose>(["sit_edge", "site_cheer"]);

type P = { x: number; y: number };
type Arm = [number, number];
type Skel = { head: P; r: number; sy: number; sw: number; hip: number; hw: number; kL: P; kR: P; fL: P; fR: P; eL: P; eR: P; aL: P; aR: P; hemY: number; lap: boolean };

const rad = (d: number) => (d * Math.PI) / 180;

/** The skeleton of one body in one pose frame (front view; the back view is the same bones). */
export function skeleton(body: BodyType, pose: Pose, f: number): Skel {
  const B = BODY[body] ?? BODY.slim, H = B.h, w = B.w, r = H * B.head;
  const ph = (f / Math.max(1, FRAMES[pose] ?? 1)) * Math.PI * 2;
  const standHip = -0.48 * H;
  let hip = standHip, hx = 0;
  let kL: P = { x: -0.06 * H * w, y: -0.25 * H }, kR: P = { x: 0.06 * H * w, y: -0.25 * H };
  let fL: P = { x: -0.065 * H * w, y: 0 }, fR: P = { x: 0.065 * H * w, y: 0 };
  let arms: [Arm, Arm] = [[12, 4], [12, 4]];
  let lap = false;
  const sitG = () => { hip = -0.1 * H; kL = { x: -0.2 * H * w, y: -0.07 * H }; kR = { x: 0.2 * H * w, y: -0.07 * H }; fL = { x: 0.06 * H, y: -0.035 * H }; fR = { x: -0.06 * H, y: -0.035 * H }; lap = true; };
  const sitE = () => { hip = 0; kL = { x: -0.075 * H * w, y: 0.035 * H }; kR = { x: 0.075 * H * w, y: 0.035 * H }; fL = { x: -0.085 * H * w, y: 0.27 * H }; fR = { x: 0.085 * H * w, y: 0.27 * H }; };
  switch (pose) {
    case "idle": arms = f % 2 ? [[10, 2], [15, 10]] : [[12, 4], [12, 4]]; hx = f % 2 ? 0.012 * H : 0; break;
    case "cheer": arms = f === 0 ? [[150, 10], [150, 10]] : f === 1 ? [[168, -12], [132, 30]] : [[172, 0], [172, 0]]; break;
    case "walk": {
      const s = Math.sin(ph), c = Math.cos(ph);
      fL = { x: -0.05 * H * w + s * 0.06 * H, y: Math.min(0, c) * 0.05 * H }; fR = { x: 0.05 * H * w - s * 0.06 * H, y: Math.min(0, -c) * 0.05 * H };
      kL = { x: (fL.x - 0.06 * H * w) / 2 + s * 0.02 * H, y: -0.26 * H + Math.min(0, c) * 0.03 * H }; kR = { x: (fR.x + 0.06 * H * w) / 2 - s * 0.02 * H, y: -0.26 * H + Math.min(0, -c) * 0.03 * H };
      arms = [[12 + s * 24, 14], [12 - s * 24, 14]];
      hip = standHip + Math.abs(c) * 0.012 * H;
      break;
    }
    case "panic": {
      const s = Math.sin(ph);
      fL = { x: -0.09 * H * w + s * 0.08 * H, y: s > 0 ? -0.06 * H : 0 }; fR = { x: 0.09 * H * w + s * 0.08 * H, y: s < 0 ? -0.06 * H : 0 };
      kL = { x: fL.x - 0.03 * H, y: -0.24 * H }; kR = { x: fR.x + 0.03 * H, y: -0.24 * H };
      arms = [[125 + s * 25, 40], [115 - s * 25, 50]];
      hip = standHip + 0.02 * H;
      break;
    }
    case "sit_ground": sitG(); arms = [[22, 38], [22, 38 + (f % 2) * 6]]; break;
    case "sitg_cheer": sitG(); arms = f % 2 ? [[165, -10], [140, 25]] : [[150, 10], [150, 10]]; break;
    case "row": sitG(); arms = f % 2 ? [[70, 30], [70, 30]] : [[35, 70], [35, 70]]; break;
    case "sit_edge": sitE(); arms = [[10, 22], [10, 22 + (f % 2) * 6]]; break;
    case "site_cheer": sitE(); arms = f % 2 ? [[165, -10], [140, 25]] : [[150, 10], [150, 10]]; break;
    case "squat": hip = -0.22 * H; kL = { x: -0.15 * H * w, y: -0.27 * H }; kR = { x: 0.15 * H * w, y: -0.27 * H }; fL = { x: -0.09 * H * w, y: 0 }; fR = { x: 0.09 * H * w, y: 0 }; arms = [[34, 12], [34, 12]]; break;
    case "kneel": hip = -0.27 * H; kL = { x: -0.07 * H * w, y: -0.045 * H }; kR = { x: 0.07 * H * w, y: -0.045 * H }; fL = { x: -0.06 * H * w, y: -0.01 * H }; fR = { x: 0.06 * H * w, y: -0.01 * H }; arms = [[8, 2], [8, 2]]; break;
    case "half": hip = -0.32 * H; kL = { x: -0.1 * H * w, y: -0.2 * H }; kR = { x: 0.1 * H * w, y: -0.2 * H }; fL = { x: -0.07 * H * w, y: 0 }; fR = { x: 0.07 * H * w, y: 0 }; arms = [[30, 25], [30, 25]]; break;
  }
  // the upper body rides on the hips: a sitter's shoulders and head come down with them
  const dy = hip - standHip, stoop = B.stoop * H;
  const sy = -H + 2 * r + 0.035 * H + dy + stoop * 0.6;
  const head: P = { x: hx + stoop * 0.25, y: -H + r + dy + stoop };
  const sw = 0.115 * H * w, hw = 0.085 * H * w;
  const u1 = 0.17 * H, u2 = 0.16 * H;
  const limb = (side: -1 | 1, a: Arm): [P, P] => {
    const s0: P = { x: hx + side * sw, y: sy + 0.02 * H };
    const e: P = { x: s0.x + side * Math.sin(rad(a[0])) * u1, y: s0.y + Math.cos(rad(a[0])) * u1 };
    const h: P = { x: e.x + side * Math.sin(rad(a[0] + a[1])) * u2, y: e.y + Math.cos(rad(a[0] + a[1])) * u2 };
    return [e, h];
  };
  const [eL, aL] = limb(-1, arms[0]), [eR, aR] = limb(1, arms[1]);
  return { head, r, sy, sw, hip: hip + 0, hw, kL: { x: kL.x + hx * 0.5, y: kL.y }, kR: { x: kR.x + hx * 0.5, y: kR.y }, fL, fR, eL, eR, aL, aR, hemY: Math.max(fL.y, fR.y) - 0.03 * H, lap };
}

// ───────────── primitives: what to draw, before the style says how ─────────────
type Role = "top" | "bot" | "skin" | "hair" | "acc" | "basket";
type Prim = { k: "shape"; d: string; role: Role; outline?: boolean } | { k: "limb"; pts: P[]; w: number; role: Role } | { k: "dot"; c: P; r: number; role: Role };
const f1 = (n: number) => n.toFixed(1);
const poly = (pts: P[]) => `M${pts.map((p) => `${f1(p.x)} ${f1(p.y)}`).join(" L")} Z`;
const circ = (c: P, r: number) => `M${f1(c.x - r)} ${f1(c.y)} a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0 a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0 Z`;

function prims(body: BodyType, o: Outfit, pose: Pose, f: number, back: boolean, ghost: boolean): Prim[] {
  const s = skeleton(body, pose, f), B = BODY[body] ?? BODY.slim, H = B.h, out: Prim[] = [];
  const limbW = 0.07 * H * B.w, armW = 0.05 * H * Math.min(1.15, B.w);
  const neckY = s.sy, hipY = s.hip, cx = s.head.x;
  const tube = o.bottom === "lungi" || o.bottom === "skirt" || o.top === "sari" || o.top === "robe";
  const tunicTo = o.top === "panjabi" || o.top === "kameez" ? -0.22 * H : o.top === "frock" ? -0.27 * H : o.top === "robe" ? 0 : null;
  // long hair hangs behind the shoulders
  if (o.head === "long" && !ghost) out.push({ k: "shape", d: poly([{ x: cx - s.r * 1.05, y: s.head.y }, { x: cx + s.r * 1.05, y: s.head.y }, { x: cx + s.sw * 0.9, y: neckY + 0.12 * H }, { x: cx - s.sw * 0.9, y: neckY + 0.12 * H }]), role: "hair" });
  // legs
  if (ghost) {
    // no feet: the robe ends in a wavy hem above the ground
    const y0 = -0.1 * H, wd = s.hw * 1.6;
    out.push({ k: "shape", d: `M${f1(cx - s.sw)} ${f1(neckY + 2)} L${f1(cx + s.sw)} ${f1(neckY + 2)} L${f1(wd)} ${f1(y0)} q${f1(-wd / 3)} ${f1(0.05 * H)} ${f1((-wd * 2) / 3)} 0 t${f1((-wd * 2) / 3)} 0 t${f1((-wd * 2) / 3)} 0 Z`, role: "top" });
  } else if (s.lap) {
    out.push({ k: "shape", d: `M${f1(s.kL.x - 2)} ${f1(s.kL.y + 2)} Q${f1(cx)} ${f1(hipY - 0.06 * H)} ${f1(s.kR.x + 2)} ${f1(s.kR.y + 2)} Q${f1(s.kR.x * 0.6)} ${f1(0.01 * H)} ${f1(cx)} ${f1(-0.005 * H)} Q${f1(s.kL.x * 0.6)} ${f1(0.01 * H)} ${f1(s.kL.x - 2)} ${f1(s.kL.y + 2)} Z`, role: tube && o.top === "sari" ? "top" : "bot" });
    out.push({ k: "dot", c: s.fL, r: 0.025 * H, role: "skin" }, { k: "dot", c: s.fR, r: 0.025 * H, role: "skin" });
  } else if (tube) {
    const span = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.045 * H;
    const hem = Math.max(s.fL.y, s.fR.y) - 0.03 * H;
    const legs: P[] = [{ x: s.fL.x, y: s.fL.y }, { x: s.fR.x, y: s.fR.y }];
    for (const p of legs) out.push({ k: "limb", pts: [{ x: p.x, y: hem - 2 }, p], w: armW * 0.8, role: "skin" });
    out.push({ k: "shape", d: poly([{ x: cx - s.hw * 1.1, y: hipY - 0.02 * H }, { x: cx + s.hw * 1.1, y: hipY - 0.02 * H }, { x: span, y: hem }, { x: -span, y: hem }]), role: o.top === "sari" || o.top === "robe" ? "top" : "bot" });
  } else {
    const shorts = o.bottom === "shorts";
    for (const [k, ft] of [[s.kL, s.fL], [s.kR, s.fR]] as [P, P][]) {
      const hp = { x: (k.x > 0 ? 1 : -1) * s.hw * 0.6 + cx * 0.5, y: hipY };
      if (shorts) { out.push({ k: "limb", pts: [k, ft], w: limbW * 0.7, role: "skin" }); out.push({ k: "limb", pts: [hp, { x: (hp.x + k.x) / 2, y: (hp.y + k.y) / 2 + 0.03 * H }], w: limbW * 1.2, role: "bot" }); }
      else out.push({ k: "limb", pts: [hp, k, ft], w: limbW, role: "bot" });
      out.push({ k: "dot", c: { x: ft.x, y: ft.y - 0.008 * H }, r: 0.024 * H, role: "hair" });
    }
  }
  // torso (and the tunic of a panjabi, kameez or frock)
  if (!ghost) {
    const bottom = tunicTo !== null && !s.lap && !EDGE_POSES.has(pose) ? Math.max(hipY + 0.02 * H, tunicTo + (hipY + 0.48 * H)) : hipY + 0.02 * H;
    const flare = tunicTo !== null ? 1.35 : 1;
    const top = o.top === "sari" ? "acc" : "top";
    out.push({ k: "shape", d: `M${f1(cx - s.sw)} ${f1(neckY + 0.015 * H)} Q${f1(cx)} ${f1(neckY - 0.02 * H)} ${f1(cx + s.sw)} ${f1(neckY + 0.015 * H)} L${f1(cx + s.hw * flare)} ${f1(bottom)} L${f1(cx - s.hw * flare)} ${f1(bottom)} Z`, role: top as Role });
    if (o.top === "sari") {
      // the pallu: a band from one shoulder across to the other hip (from behind, it falls down the back)
      out.push({ k: "shape", d: back ? poly([{ x: cx - s.sw, y: neckY + 0.01 * H }, { x: cx + s.sw * 0.2, y: neckY }, { x: cx + s.hw, y: hipY + 0.05 * H }, { x: cx - s.hw * 0.6, y: hipY + 0.06 * H }]) : poly([{ x: cx + s.sw, y: neckY + 0.01 * H }, { x: cx + s.sw * 0.1, y: neckY }, { x: cx - s.hw * 1.05, y: hipY - 0.04 * H }, { x: cx - s.hw * 0.3, y: hipY + 0.01 * H }]), role: "top" });
    }
    if (o.extra === "orna" || o.extra === "gamchha") {
      const g = o.extra === "gamchha";
      out.push({ k: "limb", pts: g ? [{ x: cx + s.sw * 0.9, y: neckY + 0.12 * H }, { x: cx + s.sw * 0.6, y: neckY + 0.01 * H }, { x: cx + s.sw * 1.05, y: neckY + 0.03 * H }] : [{ x: cx - s.sw * 0.95, y: neckY + 0.13 * H }, { x: cx - s.sw * 0.5, y: neckY + 0.015 * H }, { x: cx + s.sw * 0.5, y: neckY + 0.015 * H }, { x: cx + s.sw * 0.95, y: neckY + 0.13 * H }], w: armW * 0.75, role: "acc" });
    }
    if (o.extra === "bag") {
      if (back) out.push({ k: "shape", d: poly([{ x: cx - s.sw * 0.7, y: neckY + 0.04 * H }, { x: cx + s.sw * 0.7, y: neckY + 0.04 * H }, { x: cx + s.sw * 0.65, y: neckY + 0.2 * H }, { x: cx - s.sw * 0.65, y: neckY + 0.2 * H }]), role: "acc" });
      else out.push({ k: "limb", pts: [{ x: cx - s.sw * 0.7, y: neckY }, { x: cx - s.sw * 0.7, y: neckY + 0.15 * H }], w: armW * 0.35, role: "acc" }, { k: "limb", pts: [{ x: cx + s.sw * 0.7, y: neckY }, { x: cx + s.sw * 0.7, y: neckY + 0.15 * H }], w: armW * 0.35, role: "acc" });
    }
  }
  // arms: a sleeve to the elbow (a long sleeve for a panjabi, kameez or robe), bare for a vest or a sari blouse
  const sleeve: Role | null = o.top === "vest" || o.top === "sari" ? null : "top";
  const longSleeve = o.top === "panjabi" || o.top === "kameez" || o.top === "robe";
  for (const [e, a, side] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]) {
    const sh = { x: cx + side * s.sw * 0.92, y: neckY + 0.03 * H };
    out.push({ k: "limb", pts: [sh, e, a], w: armW, role: "skin" });
    if (sleeve) out.push({ k: "limb", pts: longSleeve ? [sh, e, { x: e.x + (a.x - e.x) * 0.75, y: e.y + (a.y - e.y) * 0.75 }] : [sh, { x: (sh.x + e.x) / 2, y: (sh.y + e.y) / 2 }], w: armW * 1.12, role: sleeve });
  }
  if (o.extra === "stick" && !s.lap) out.push({ k: "limb", pts: [s.aR, { x: s.aR.x + 0.03 * H, y: EDGE_POSES.has(pose) ? 0.27 * H : 0 }], w: armW * 0.45, role: "basket" });
  // head: faceless, hair or a head cover
  const hd = s.head, r = s.r;
  if (o.head === "cover") out.push({ k: "shape", d: circ({ x: hd.x, y: hd.y - r * 0.08 }, r * 1.2), role: o.top === "sari" ? "top" : "acc" });
  out.push({ k: "shape", d: circ(hd, r), role: back && o.head !== "bald" && o.head !== "cover" ? "hair" : "skin" });
  if (!back) {
    if (o.head === "short" || o.head === "long" || o.head === "bun" || o.head === "plait") out.push({ k: "shape", d: `M${f1(hd.x - r * 1.02)} ${f1(hd.y + r * 0.05)} A${f1(r)} ${f1(r)} 0 0 1 ${f1(hd.x + r * 1.02)} ${f1(hd.y + r * 0.05)} Q${f1(hd.x + r * 0.2)} ${f1(hd.y - r * 0.55)} ${f1(hd.x - r * 1.02)} ${f1(hd.y + r * 0.05)} Z`, role: "hair" });
    if (o.head === "bald") out.push({ k: "limb", pts: [{ x: hd.x - r * 0.98, y: hd.y + r * 0.2 }, { x: hd.x - r * 0.85, y: hd.y - r * 0.35 }], w: r * 0.3, role: "hair" }, { k: "limb", pts: [{ x: hd.x + r * 0.98, y: hd.y + r * 0.2 }, { x: hd.x + r * 0.85, y: hd.y - r * 0.35 }], w: r * 0.3, role: "hair" });
  }
  if (o.head === "bun") out.push({ k: "dot", c: { x: hd.x, y: hd.y - r * 1.05 }, r: r * 0.42, role: "hair" });
  if (o.head === "plait" && back) out.push({ k: "limb", pts: [{ x: hd.x, y: hd.y + r * 0.5 }, { x: hd.x + r * 0.15, y: hd.y + r * 2.6 }], w: r * 0.4, role: "hair" });
  if (o.head === "cover" && !back) out.push({ k: "shape", d: `M${f1(hd.x - r * 1.2)} ${f1(hd.y + r * 0.2)} A${f1(r * 1.2)} ${f1(r * 1.2)} 0 0 1 ${f1(hd.x + r * 1.2)} ${f1(hd.y + r * 0.2)} Q${f1(hd.x)} ${f1(hd.y - r * 0.75)} ${f1(hd.x - r * 1.2)} ${f1(hd.y + r * 0.2)} Z`, role: o.top === "sari" ? "top" : "acc" });
  if (o.extra === "basket") out.push({ k: "shape", d: `M${f1(hd.x - r * 1.6)} ${f1(hd.y - r * 0.9)} L${f1(hd.x + r * 1.6)} ${f1(hd.y - r * 0.9)} L${f1(hd.x + r * 1.15)} ${f1(hd.y - r * 0.15)} L${f1(hd.x - r * 1.15)} ${f1(hd.y - r * 0.15)} Z`, role: "basket" });
  return out;
}

// ───────────── the three hands ─────────────
const FLAT_INK = "#1d1b2e", PEN = "#1f3aa0", PAPER = "#fbf6e6";
const v = (role: Role) => (role === "basket" ? "#b98a4a" : `var(--${role})`);
const hv = (role: Role) => (role === "basket" ? "#ffb86b" : role === "skin" ? "none" : `var(--h${role})`);

function drawPrims(ps: Prim[], style: StyleKey, dark: boolean, ghost: boolean): React.ReactNode[] {
  const ink = style === "flat" ? (ghost ? "#5d6b8a" : FLAT_INK) : style === "doodle" ? PEN : dark ? "#eceef6" : "#15161c";
  const page = dark ? "#14151c" : style === "doodle" ? PAPER : "#f3f2ee";
  const line = (pts: P[]) => `M${pts.map((p) => `${f1(p.x)} ${f1(p.y)}`).join(" L")}`;
  return ps.map((p, i) => {
    if (style === "flat") {
      if (p.k === "limb") return <g key={i}><path d={line(p.pts)} stroke={ink} strokeWidth={p.w + 2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /><path d={line(p.pts)} stroke={v(p.role)} strokeWidth={p.w} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>;
      const d = p.k === "dot" ? circ(p.c, p.r) : p.d;
      return <path key={i} d={d} fill={v(p.role)} stroke={ink} strokeWidth={1.3} strokeLinejoin="round" />;
    }
    if (style === "doodle") {
      if (p.k === "limb") return <g key={i} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={line(p.pts)} stroke={PEN} strokeWidth={p.w + 2.2} /><path d={line(p.pts)} stroke={PAPER} strokeWidth={p.w} />{hv(p.role) !== "none" ? <path d={line(p.pts)} stroke={hv(p.role)} strokeWidth={p.w * 0.9} opacity={0.7} style={{ mixBlendMode: "multiply" }} /> : null}</g>;
      const d = p.k === "dot" ? circ(p.c, p.r) : p.d;
      const hl = p.role === "hair" ? "#b9c0d6" : hv(p.role);
      return <g key={i}><path d={d} fill={PAPER} stroke={PEN} strokeWidth={1.1} strokeLinejoin="round" />{hl !== "none" ? <path d={d} fill={hl} opacity={0.72} transform="translate(1.6 1.1)" style={{ mixBlendMode: "multiply" }} /> : null}</g>;
    }
    // stick: lines in the person's own colour; only cloth that hangs (a dress, a robe, a lungi) is an outline
    if (p.k === "limb") return <path key={i} d={line(p.pts)} stroke={p.role === "basket" ? ink : "var(--ln)"} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
    if (p.k === "dot") return p.role === "skin" ? null : <path key={i} d={circ(p.c, p.r * 0.7)} fill="var(--ln)" />;
    if (p.role === "skin") return <path key={i} d={p.d} fill={page} stroke="var(--ln)" strokeWidth={2.4} />;
    if (p.role === "hair") return <path key={i} d={p.d} fill="var(--ln)" />;
    return <path key={i} d={p.d} fill={page} stroke="var(--ln)" strokeWidth={2} strokeLinejoin="round" />;
  });
}

/** In stickman the torso is a spine, not a shape: a line from neck to hips (drawn under the outlines). */
function stickSpine(body: BodyType, pose: Pose, f: number): React.ReactNode {
  const s = skeleton(body, pose, f);
  return <path d={`M${f1(s.head.x)} ${f1(s.head.y + s.r)} L${f1(s.head.x * 0.4)} ${f1(s.hip)} M${f1(s.kL.x)} ${f1(s.kL.y)} L${f1(s.head.x * 0.4)} ${f1(s.hip)} L${f1(s.kR.x)} ${f1(s.kR.y)} M${f1(s.kL.x)} ${f1(s.kL.y)} L${f1(s.fL.x)} ${f1(s.fL.y)} M${f1(s.kR.x)} ${f1(s.kR.y)} L${f1(s.fR.x)} ${f1(s.fR.y)}`} stroke="var(--ln)" strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
}

/** One card: a person in one pose frame, in one art style. */
export function CardArt({ style, body, outfit, pose, frame, back, dark, ghost }: { style: StyleKey; body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; dark: boolean; ghost: boolean }): React.ReactElement {
  const ps = prims(body, outfit, pose, frame, back, ghost);
  if (style === "stick") {
    // the stick hand keeps hanging cloth (tube, tunic) as an outline and draws everything else as lines
    const dressy = outfit.top === "sari" || outfit.top === "frock" || outfit.top === "robe" || outfit.top === "kameez" || outfit.bottom === "lungi" || outfit.bottom === "skirt";
    const keep = ps.filter((p) => p.k === "shape"
      ? p.role === "skin" || p.role === "hair" || p.role === "basket" || (dressy && (p.role === "top" || p.role === "bot")) || (outfit.head === "cover" && p.role === "acc")
      : p.k === "limb" ? p.role === "skin" || p.role === "basket" : false);
    return <g>{ghost ? null : stickSpine(body, pose, frame)}{drawPrims(keep, style, dark, ghost)}</g>;
  }
  return <g>{drawPrims(ps, style, dark, ghost)}</g>;
}

/** A far-ring silhouette: one shape per person, flat in the haze colour (--sil), bobbing as a group. */
export function SilhouetteArt({ style, seated, dark }: { style: StyleKey; seated: boolean; dark: boolean }): React.ReactElement {
  const top = seated ? -52 : -100, r = 9;
  const d = `M${-r} ${top + r} a${r} ${r} 0 1 1 ${2 * r} 0 a${r} ${r} 0 1 1 ${-2 * r} 0 Z M-12 ${top + 2 * r + 2} Q0 ${top + 2 * r - 2} 12 ${top + 2 * r + 2} L${seated ? 20 : 10} ${seated ? -2 : 0} L${seated ? -20 : -10} ${seated ? -2 : 0} Z`;
  if (style === "stick") return <path d={`M0 ${top + 2 * r} V${seated ? -10 : -42} M-9 0 L0 ${seated ? -10 : -42} L9 0 M-12 ${top + 34} L0 ${top + 26} L12 ${top + 34}`} stroke="var(--ln)" strokeWidth={3.5} fill="none" strokeLinecap="round" />;
  if (style === "doodle") return <path d={d} fill="var(--sil)" stroke={PEN} strokeWidth={2} opacity={0.85} />;
  return <path d={d} fill="var(--sil)" opacity={dark ? 0.75 : 0.92} />;
}

// ───────────── vehicles (P1): side-view cards for a crowd of `kind: vehicles` ─────────────
export const VEHICLES = ["rickshaw", "cng", "car", "bus", "truck", "boat"] as const;
export type Vehicle = (typeof VEHICLES)[number];
/** length in card units (a person is ~100 tall) */
export const VEHICLE_LEN: Record<Vehicle, number> = { rickshaw: 120, cng: 105, car: 150, bus: 330, truck: 280, boat: 210 };

export function VehicleArt({ style, kind, frame, dark }: { style: StyleKey; kind: Vehicle; frame: number; dark: boolean }): React.ReactElement {
  const ink = style === "flat" ? FLAT_INK : style === "doodle" ? PEN : dark ? "#eceef6" : "#15161c";
  const page = dark ? "#14151c" : style === "doodle" ? PAPER : "#f3f2ee";
  const body = style === "stick" ? page : style === "doodle" ? PAPER : "var(--top)";
  const acc = style === "stick" ? page : style === "doodle" ? PAPER : "var(--acc)";
  const sw = style === "flat" ? 3 : 2.4;
  const hl = (d: string) => (style === "doodle" ? <path d={d} fill="var(--htop)" opacity={0.7} transform="translate(2 1.5)" style={{ mixBlendMode: "multiply" }} /> : null);
  const wheel = (x: number, r: number) => { const a = (frame * 40) % 360; return <g transform={`translate(${x} ${-r})`}><circle r={r} fill={style === "flat" ? "#2b2a3a" : page} stroke={ink} strokeWidth={sw} /><path transform={`rotate(${a})`} d={`M${-r * 0.7} 0 H${r * 0.7} M0 ${-r * 0.7} V${r * 0.7}`} stroke={style === "flat" ? "#8a8a9a" : ink} strokeWidth={sw * 0.6} /></g>; };
  const L = VEHICLE_LEN[kind], h = L / 2;
  const shape = (d: string, fill: string) => <><path d={d} fill={fill} stroke={ink} strokeWidth={sw} strokeLinejoin="round" />{fill === body ? hl(d) : null}</>;
  switch (kind) {
    case "rickshaw": return <g>{wheel(-40, 24)}{wheel(42, 20)}<path d={`M-40 -24 L20 -24 L42 -20 M20 -24 L30 -70`} stroke={ink} strokeWidth={sw} fill="none" />{shape(`M-62 -40 H-10 V-30 H-62 Z`, acc)}{shape(`M-66 -40 Q-70 -110 -30 -118 Q8 -118 4 -76 L0 -72 Q-6 -100 -32 -100 Q-56 -96 -54 -40 Z`, body)}</g>;
    case "cng": return <g>{wheel(-34, 15)}{wheel(36, 15)}{shape(`M-52 -14 Q-56 -86 -8 -92 L30 -92 Q50 -70 52 -14 Z`, body)}{shape(`M-36 -78 H18 V-44 H-36 Z`, page)}</g>;
    case "car": return <g>{wheel(-h + 30, 16)}{wheel(h - 30, 16)}{shape(`M${-h} -16 V-40 Q${-h + 8} -50 ${-h + 30} -52 L-35 -54 L-15 -78 H35 L55 -54 L${h - 8} -50 Q${h} -44 ${h} -16 Z`, body)}{shape(`M-28 -56 L-12 -73 H30 L44 -56 Z`, page)}</g>;
    case "bus": return <g>{wheel(-h + 55, 22)}{wheel(h - 55, 22)}{shape(`M${-h} -18 V-150 Q${-h} -160 ${-h + 12} -160 H${h - 12} Q${h} -160 ${h} -148 V-18 Z`, body)}{[...Array(7)].map((_, i) => <rect key={i} x={-h + 18 + i * ((L - 36) / 7)} y={-140} width={(L - 36) / 7 - 8} height={42} fill={page} stroke={ink} strokeWidth={sw * 0.8} />)}{shape(`M${-h} -80 H${h} V-66 H${-h} Z`, acc)}</g>;
    case "truck": return <g>{wheel(-h + 50, 24)}{wheel(h - 45, 24)}{shape(`M${-h} -24 V-140 H${h - 70} V-24 Z`, body)}{shape(`M${h - 70} -24 V-110 Q${h - 30} -112 ${h} -70 V-24 Z`, acc)}{shape(`M${h - 58} -100 H${h - 26} L${h - 12} -72 H${h - 58} Z`, page)}</g>;
    case "boat": { const bob = Math.sin(frame / 6) * 2; return <g transform={`translate(0 ${bob})`}>{shape(`M${-h} -40 Q0 18 ${h} -40 Q${h - 30} -10 0 -6 Q${-h + 30} -10 ${-h} -40 Z`, body)}{shape(`M-40 -34 Q0 -84 40 -34 Z`, acc)}</g>; }
  }
}
