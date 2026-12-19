/**
 * Q4, the FOUR-LEGGED RIG (04 §4 plan table): one skeleton for cow, goat, dog, cat, tiger, elephant, horse, buffalo,
 * deer, fox, mouse, the dragon-lite and a robot dog. A spine from hip to shoulder carries the body; four two-bone legs
 * (analytic IK) reach feet placed by a procedural gait generator; a neck carries the face kit's head; a tail chain
 * sways. Gaits: idle, walk (lateral sequence), trot (diagonal pairs), run (rotary gallop with a bounding spine), sit,
 * lie, and for winged ones flap and glide. Pure: the same plan and moment always give the same marks.
 */
import type { Prim } from "../../prop/types";
import { q4Head, type FaceState } from "../face";
import { add, blob, cyc, membraneWing, darker, ease, ellD, ellRot, f, fill, fillLimb, groundShadow, ik, leaf, lighter, polyD, smoothD, stroke, TAU, turn, type Pt } from "../geom";
import type { CreatureFrame, CreatureSocketName, CreatureSocket, Gait, Q4Look } from "../types";

type Leg = { key: "LF" | "RF" | "LH" | "RH"; front: boolean; near: boolean };
const LEGS: Leg[] = [
  { key: "RH", front: false, near: false }, { key: "RF", front: true, near: false },
  { key: "LH", front: false, near: true }, { key: "LF", front: true, near: true },
];
/** phase offsets per gait (fractions of a cycle): walk is the four-beat lateral sequence, trot the diagonal pairs, run a rotary gallop */
const OFFSET: Record<string, Record<Leg["key"], number>> = {
  walk: { LH: 0, LF: 0.25, RH: 0.5, RF: 0.75 },
  trot: { LF: 0, RH: 0, RF: 0.5, LH: 0.5 },
  run: { LH: 0, RH: 0.1, LF: 0.5, RF: 0.6 },
};
const GAIT_K: Record<string, { duty: number; stride: number; lift: number; freq: number; bob: number }> = {
  walk: { duty: 0.64, stride: 0.55, lift: 0.17, freq: 0.85, bob: 0.025 },
  trot: { duty: 0.5, stride: 0.85, lift: 0.24, freq: 1.35, bob: 0.05 },
  run: { duty: 0.36, stride: 1.35, lift: 0.3, freq: 2.0, bob: 0.1 },
};

export function poseQ4(lk: Q4Look, seed: number, gait: Gait, t: number, face: FaceState, speed: number, phase: number): CreatureFrame {
  const L = lk.bodyL, hw = lk.bodyH / 2, legL = lk.legL;
  const moving = gait === "walk" || gait === "trot" || gait === "run";
  const flying = (gait === "flap" || gait === "glide") && lk.wings !== "none";
  const gk = GAIT_K[moving ? gait : "walk"];
  const freq = gk.freq * Math.max(0.55, Math.min(1.8, Math.sqrt(150 / Math.max(20, legL)))) * speed;
  const ph = t * freq + phase;

  // ── where the body is: hip and shoulder joints, and the spine angle
  let hip: Pt, sh: Pt;
  const breathe = Math.sin(t * 2.2 + seed) * 0.012;
  if (gait === "sit") {
    hip = [-L * 0.28, -hw * 0.9];
    sh = [L * 0.22, -(legL * 0.95 + hw * 0.1)];
  } else if (gait === "lie") {
    hip = [-L * 0.33, -hw * 0.95];
    sh = [L * 0.3, -hw * 1.0];
  } else if (flying) {
    const bob = Math.sin(ph * TAU * 0.8) * legL * 0.06;
    hip = [-L * 0.33, -(legL + hw * 0.2) + bob];
    sh = [L * 0.31, -(legL + hw * 0.25) + bob - L * 0.04];
  } else {
    let bob = 0, pitch = 0;
    if (moving) {
      if (gait === "run") { bob = -Math.pow(Math.sin(ph * TAU), 2) * legL * gk.bob; pitch = Math.sin(ph * TAU) * 0.07; }
      else bob = -Math.abs(Math.cos(ph * TAU * 2)) * legL * gk.bob;
    }
    const y0 = -(legL + hw * 0.2) + bob;
    hip = [-L * 0.33, y0 + pitch * L * 0.5];
    sh = [L * 0.31, y0 - pitch * L * 0.5];
  }
  const ang = Math.atan2(sh[1] - hip[1], sh[0] - hip[0]);
  const stretch = gait === "run" ? 1 + Math.sin(ph * TAU) * 0.06 : 1;
  const C: Pt = [(hip[0] + sh[0]) / 2, (hip[1] + sh[1]) / 2 - hw * 0.35];
  const B = (x: number, y: number): Pt => add(C, turn([x * L * stretch, y * hw * (1 + breathe)], ang));

  const back: Prim[] = [], legsFar: Prim[] = [], legsNear: Prim[] = [], body: Prim[] = [], top: Prim[] = [];

  // ── legs
  const jointLen = (j: Pt) => Math.max(10, -j[1]);
  for (const leg of LEGS) {
    const j = leg.front ? add(sh, [0, hw * 0.05]) : add(hip, [0, hw * 0.05]);
    const total = Math.max(10, jointLen(j) - lk.legW * 0.35) * 1.01; // nearly straight when standing, the joint bends as the foot lifts
    const l1 = total * (leg.front ? 0.48 : 0.47), l2 = total * (leg.front ? 0.52 : 0.545);
    const legCol = leg.near ? lk.main : darker(lk.main, 0.2);
    const sock = lk.pattern === "socks" ? (leg.near ? lk.mark : darker(lk.mark, 0.15)) : null;
    const out = leg.near ? legsNear : legsFar;
    const xOff = leg.near ? 0 : L * 0.045;
    let pts: Pt[];
    if (gait === "sit" && !leg.front) {
      // a folded hind leg: the haunch and a foot flat on the ground ahead of it
      const foot: Pt = [hip[0] + L * 0.2 + xOff, -lk.legW * 0.45];
      const hock: Pt = [hip[0] - L * 0.08 + xOff, -lk.legW * 0.55];
      pts = [add(hip, [xOff, 0]), hock, foot];
      out.push(fillLimb(pts, [lk.legW * 1.6, lk.legW, lk.legW * 0.8], legCol));
      out.push(ellRot(hip[0] + xOff - L * 0.02, hip[1] + hw * 0.15, L * 0.2, hw * 0.75, ang - 0.4, legCol));
      out.push(foot0(foot, lk, leg.near));
      continue;
    }
    if (gait === "lie") {
      const fwd = leg.front ? 1 : 0.6;
      const knee: Pt = [j[0] + L * 0.05 * fwd + xOff, -lk.legW * 0.7];
      const foot: Pt = [j[0] + legL * 0.45 * fwd + xOff, -lk.legW * 0.45];
      pts = [add(j, [xOff, 0]), knee, foot];
      out.push(fillLimb(pts, [lk.legW * (leg.front ? 1.3 : 1.7), lk.legW, lk.legW * 0.8], legCol));
      if (!leg.front) out.push(ellRot(hip[0] + xOff, hip[1] + hw * 0.1, L * 0.2, hw * 0.65, ang - 0.15, legCol));
      out.push(foot0(foot, lk, leg.near));
      continue;
    }
    let foot: Pt;
    if (flying) {
      // legs hang and trail a little behind in flight
      const swing = Math.sin(ph * TAU + (leg.front ? 0 : 1.5)) * 0.1;
      foot = add(j, turn([-total * 0.35, total * 0.8], swing));
    } else if (moving) {
      const off = OFFSET[gait][leg.key];
      const p = cyc(ph + off);
      const stride = legL * gk.stride;
      let fx: number, fy: number;
      if (p < gk.duty) { const u = p / gk.duty; fx = stride / 2 - stride * u; fy = 0; }
      else { const u = (p - gk.duty) / (1 - gk.duty); fx = -stride / 2 + stride * ease(u); fy = -Math.sin(u * Math.PI) * legL * gk.lift; }
      foot = [j[0] + fx + xOff + (leg.front ? L * 0.02 : 0), fy];
    } else {
      // idle and the front legs of a sit: feet planted under the joints (front legs a touch forward)
      const shift = gait === "sit" ? L * 0.04 : 0;
      foot = [j[0] + xOff + shift + (leg.front ? L * 0.02 : -L * 0.02), 0];
    }
    const soleY = foot[1] - lk.legW * 0.35;
    const solved = ik(add(j, [xOff, 0]), [foot[0], soleY], l1, l2, leg.front ? -1 : 1);
    pts = [add(j, [xOff, 0]), solved.mid, solved.end];
    out.push(fillLimb(pts, [lk.legW * (leg.front ? 1.35 : 1.75), lk.legW * 0.95, lk.legW * 0.82], legCol));
    if (sock) out.push(fillLimb([solved.mid, solved.end], [lk.legW * 0.97, lk.legW * 0.84], sock, "detail"));
    out.push(foot0([solved.end[0], foot[1]], lk, leg.near));
  }

  // ── wings (the far one behind everything, the near one over the body)
  const wing = (near: boolean): Prim[] => {
    if (lk.wings === "none") return [];
    const root = B(0.12, -0.75);
    let a: number;
    if (gait === "flap") a = -0.35 + Math.sin(ph * TAU * 1.6) * 0.85;
    else if (gait === "glide") a = -0.2 + Math.sin(ph * TAU * 0.3) * 0.05;
    else a = 0.55 + Math.sin(t * 1.2) * 0.04; // folded along the back
    const span = L * (flying ? 0.95 : 0.55) * (near ? 1 : 0.92);
    const col = near ? lk.mark : darker(lk.mark, 0.22);
    const dir = flying ? -Math.PI / 2 - 0.5 - a : -2.35 + Math.sin(t * 1.2) * 0.04;
    const elbow = add(root, [Math.cos(dir) * span * 0.45, Math.sin(dir) * span * 0.45]);
    const tip = add(root, [Math.cos(dir - 0.35) * span, Math.sin(dir - 0.35) * span]);
    const back0 = B(-0.25, -0.7);
    if (lk.wings === "membrane") return membraneWing(root, dir - 0.2, span, back0, col, darker(col, 0.35), Math.max(2, lk.legW * 0.22));
    return [leaf(root, tip, span * 0.22, col, "body", { bulge: 0.35 }), leaf(lerp(root, tip, 0.3), add(tip, [-span * 0.1, span * 0.15]), span * 0.12, lighter(col, 0.12), "detail")];
  };

  // ── tail
  const T0 = B(-0.5, -0.45);
  const tailPts = tailChain(lk, T0, gait, t, freq, flying || gait === "run");
  const tailCol = lk.main;
  const tailMarks: Prim[] = [];
  if (lk.tail === "bushy") tailMarks.push(fillLimb(tailPts, [lk.legW * 0.9, lk.legW * 2.2, lk.legW * 2.3, lk.legW * 1.2], tailCol), fillLimb(tailPts.slice(2), [lk.legW * 1.4, lk.legW * 0.7], lk.belly, "detail"));
  else if (lk.tail === "horse") tailMarks.push(fillLimb(tailPts, [lk.legW * 0.9, lk.legW * 1.5, lk.legW * 1.7, lk.legW * 1.1], lk.dark));
  else {
    const w = lk.tail === "thin" || lk.tail === "mouse" || lk.tail === "spade" ? lk.legW * 0.55 : lk.tail === "curl" ? lk.legW * 0.75 : lk.tail === "short" ? lk.legW * 0.9 : lk.legW * 0.4;
    tailMarks.push(fillLimb(tailPts, [w, w * 0.9, w * 0.75, w * 0.55], lk.tail === "mouse" ? lighter(lk.nose, 0.1) : tailCol));
    const tip = tailPts[tailPts.length - 1];
    if (lk.tail === "tuft" || lk.tail === "rope") tailMarks.push(leaf(tailPts[tailPts.length - 2], add(tip, [(tip[0] - tailPts[tailPts.length - 2][0]) * 0.6, (tip[1] - tailPts[tailPts.length - 2][1]) * 0.6]), lk.legW * 0.5, lk.dark, "body"));
    if (lk.tail === "spade") tailMarks.push(fill(polyD([add(tip, [-lk.legW, -lk.legW * 0.6]), add(tip, [lk.legW * 0.4, lk.legW * 1.6]), add(tip, [lk.legW * 1.2, -lk.legW * 0.4])]), lk.mark, "body"));
    if (lk.pattern === "stripes" && lk.tail === "thin") tailMarks.push(stroke(`M${f(tailPts[2][0] - 4)} ${f(tailPts[2][1] - 4)}l8 8M${f(tip[0] - 4)} ${f(tip[1] - 4)}l8 8`, lk.mark, lk.legW * 0.3, "detail"));
  }

  // ── the body: one smooth outline, a lighter belly, its markings clipped inside
  const hump = lk.hump;
  const outline: Pt[] = [B(-0.5, -0.35), B(-0.28, -0.95), B(0.08, -1.0), B(0.3 - hump * 0.05, -1.0 - hump), B(0.45, -0.8), B(0.53, -0.05), B(0.42, 0.85), B(0.05, 1.0), B(-0.36, 0.88), B(-0.53, 0.25)];
  const bodyD = blob(outline, lk.main).d;
  body.push(fill(bodyD, lk.main, "body", { hint: { shape: "ellipse", cx: C[0], cy: C[1], w: L, h: hw * 2 } }));
  if (lk.belly !== lk.main) body.push({ d: ellD(C[0], C[1] + hw * 0.85, L * 0.42, hw * 0.45), fill: lk.belly, role: "detail", ink: 0, clip: bodyD });
  body.push(...markings(lk, seed, bodyD, C, L, hw, ang));
  if (lk.metal) body.push(stroke(`M${f(B(-0.1, -0.9)[0])} ${f(B(-0.1, -0.9)[1])}L${f(B(-0.1, 0.9)[0])} ${f(B(-0.1, 0.9)[1])}M${f(B(0.25, -0.95)[0])} ${f(B(0.25, -0.95)[1])}L${f(B(0.25, 0.9)[0])} ${f(B(0.25, 0.9)[1])}`, darker(lk.main, 0.3), Math.max(1.5, hw * 0.04), "detail", { clip: bodyD }));

  // ── neck and head
  const N0 = B(0.36, -0.45);
  let na = lk.neckA;
  if (gait === "lie") na *= 0.55;
  if (gait === "run" || flying) na *= 0.6;
  if (moving) na += Math.sin(ph * TAU * 2) * 0.04;
  else na += Math.sin(t * 0.7 + seed) * 0.04;
  const naRad = (na * Math.PI) / 180;
  const Hc: Pt = add(N0, [Math.cos(naRad) * lk.neckL, -Math.sin(naRad) * lk.neckL]);
  const headTilt = gait === "lie" ? 0.12 : gait === "run" ? 0.15 : moving ? Math.sin(ph * TAU * 2) * 0.04 : 0;
  const head = q4Head(lk, Hc, lk.headR, headTilt, face);
  const neck: Prim[] = [];
  if (lk.neckL > 2) {
    neck.push(fillLimb([N0, lerp(N0, Hc, 0.55), Hc], [lk.neckW, lk.neckW * 0.85, lk.headR * 1.1], lk.main));
    if (lk.mane) neck.push(leaf(add(N0, [-lk.neckW * 0.15, -lk.neckW * 0.45]), add(Hc, [-lk.headR * 0.5, -lk.headR * 0.75]), lk.neckW * 0.28, lk.dark, "body", { bulge: 0.45 }));
    if (lk.dewlap) neck.push(fill(smoothD([lerp(N0, Hc, 0.2), add(lerp(N0, Hc, 0.45), [0, lk.neckW * 0.75]), add(Hc, [0, lk.headR * 0.4])]) + "Z", lk.main, "body"));
  }
  if (lk.collar) {
    const c0 = lerp(N0, Hc, 0.55);
    neck.push(ellRot(c0[0], c0[1], lk.neckW * 0.14, lk.neckW * 0.52, naRad * -1 + Math.PI / 2 - Math.PI / 2, lk.collar, "detail"));
    if (lk.bell) neck.push({ d: ellD(c0[0] + 2, c0[1] + lk.neckW * 0.55, lk.neckW * 0.16, lk.neckW * 0.18), fill: "#e0b440", role: "metal" });
  }

  // ── assemble back to front
  const prims: Prim[] = [
    ...wing(false), ...legsFar, ...head.back, ...tailMarks, ...back, ...legsNear, ...body, ...neck, ...head.front, ...wing(true), ...top,
  ];
  const sockets: Partial<Record<CreatureSocketName, CreatureSocket>> = {
    ride: { x: B(0.02, -1.0)[0], y: B(0.02, -1.0)[1] - hump * hw },
    ride2: { x: B(-0.24, -0.95)[0], y: B(-0.24, -0.95)[1] },
    back: { x: B(-0.12, -1.0)[0], y: B(-0.12, -1.0)[1] },
    neck: { x: lerp(N0, Hc, 0.5)[0], y: lerp(N0, Hc, 0.5)[1] },
    mouth: { x: head.mouth[0], y: head.mouth[1] },
    head: { x: head.top[0], y: head.top[1] },
    hold: { x: C[0], y: C[1] },
    lap: { x: C[0], y: C[1] + hw },
    tail: { x: tailPts[tailPts.length - 1][0], y: tailPts[tailPts.length - 1][1] },
    feet: { x: 0, y: 0 },
  };
  const under = flying ? [groundShadow(L * 0.8, 0.5)] : [groundShadow(L * 1.15)];
  return { prims, under, sockets, gait };
}

const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/** a foot: a dark hoof, a soft paw, or an elephant's round pad with toenails */
function foot0(p: Pt, lk: Q4Look, near: boolean): Prim {
  const w = lk.legW;
  if (lk.feet === "hoof") return fill(polyD([[p[0] - w * 0.48, p[1] - w * 0.55], [p[0] + w * 0.5, p[1] - w * 0.55], [p[0] + w * 0.62, p[1]], [p[0] - w * 0.5, p[1]]]), near ? lk.hoof : darker(lk.hoof, 0.2), "detail");
  if (lk.feet === "pad") return { d: ellD(p[0] + w * 0.05, p[1] - w * 0.18, w * 0.6, w * 0.22), fill: near ? lighter(lk.main, 0.12) : lk.main, role: "detail" };
  return { d: ellD(p[0] + w * 0.22, p[1] - w * 0.3, w * 0.62, w * 0.33), fill: near ? (lk.pattern === "socks" ? lk.mark : lk.main) : darker(lk.main, 0.2), role: "body" };
}

/** the tail as a chain of four points, swaying (a cat's curls up, a cow's hangs and swishes, everything streams in a run) */
function tailChain(lk: Q4Look, T0: Pt, gait: Gait, t: number, freq: number, stream: boolean): Pt[] {
  const len = lk.tailL;
  const sw = Math.sin(t * (gait === "idle" ? 2.1 : freq * 3.1)) * (lk.tail === "curl" ? 0.12 : lk.tail === "tuft" || lk.tail === "rope" ? 0.35 : 0.22);
  let angles: number[];
  if (stream) angles = [Math.PI * 0.97, Math.PI * 0.95 + sw * 0.4, Math.PI * 0.93 + sw * 0.6, Math.PI * 0.95 + sw * 0.8];
  else switch (lk.tail) {
    case "tuft": case "rope": angles = [Math.PI * 0.62, Math.PI * 0.55 + sw * 0.5, Math.PI * 0.52 + sw, Math.PI * 0.52 + sw * 1.4]; break;
    case "thin": angles = [Math.PI * 0.85, Math.PI * 0.62 + sw, Math.PI * 1.25 + sw, Math.PI * 1.5 + sw * 1.3]; break;
    case "curl": angles = [Math.PI * 1.35, Math.PI * 1.7 + sw, Math.PI * 2.1 + sw, Math.PI * 2.4]; break;
    case "short": angles = [Math.PI * 1.25 + sw * 0.5, Math.PI * 1.35 + sw * 0.6, Math.PI * 1.4, Math.PI * 1.45]; break;
    case "horse": angles = [Math.PI * 0.8, Math.PI * 0.62 + sw * 0.3, Math.PI * 0.55 + sw * 0.5, Math.PI * 0.53 + sw * 0.6]; break;
    case "mouse": angles = [Math.PI * 0.9, Math.PI * 0.75 + sw, Math.PI * 0.95 + sw, Math.PI * 1.15 + sw]; break;
    case "spade": angles = [Math.PI * 0.95, Math.PI * 0.85 + sw, Math.PI * 1.0 + sw, Math.PI * 1.15 + sw]; break;
    default: angles = [Math.PI * 0.85, Math.PI * 0.8 + sw, Math.PI * 0.78 + sw, Math.PI * 0.8 + sw]; // bushy
  }
  if (gait === "sit" || gait === "lie") angles = angles.map((a, i) => (i === 0 ? a : Math.PI * 0.97 + (i - 1) * 0.08 * Math.sign(Math.sin(a))));
  const pts: Pt[] = [T0];
  const seg = len / 3;
  for (let i = 1; i < 4; i++) {
    const p = pts[i - 1], a = angles[i];
    let q: Pt = [p[0] + Math.cos(a) * seg, p[1] + Math.sin(a) * seg];
    if (q[1] > -2) q = [q[0], -2]; // never through the floor
    pts.push(q);
  }
  return pts;
}

/** seeded markings clipped to the body: patches, stripes, spots, a robot's panels */
function markings(lk: Q4Look, seed: number, clip: string, C: Pt, L: number, hw: number, ang: number): Prim[] {
  const out: Prim[] = [];
  const R = (k: string) => { let h = 2166136261 ^ seed; for (const ch of k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
  const at = (x: number, y: number): Pt => add(C, turn([x * L, y * hw], ang));
  switch (lk.pattern) {
    case "patches": {
      const n = 2 + Math.floor(R("pn") * 3);
      let d = "";
      for (let i = 0; i < n; i++) { const p = at(-0.4 + R(`px${i}`) * 0.75, -0.7 + R(`py${i}`) * 1.0); d += ellD(p[0], p[1], L * (0.09 + R(`pr${i}`) * 0.1), hw * (0.35 + R(`ps${i}`) * 0.35)); }
      out.push({ d, fill: lk.mark, role: "detail", ink: 0, clip });
      break;
    }
    case "stripes": {
      const n = 6 + Math.floor(R("sn") * 3);
      let d = "";
      for (let i = 0; i < n; i++) { const x = -0.45 + (i + 0.5) * (0.9 / n), w = 0.06 + R(`sw${i}`) * 0.04; const a = at(x - 0.04, -1.1), b = at(x + 0.03, -0.2), c = at(x - 0.02, 0.35); d += `M${f(a[0])} ${f(a[1])}Q${f(b[0] + w * L)} ${f(b[1])} ${f(c[0])} ${f(c[1])}`; }
      out.push({ d, stroke: lk.mark, sw: L * 0.035, role: "detail", clip });
      break;
    }
    case "spots": {
      let d = "";
      for (let i = 0; i < 12; i++) { const p = at(-0.4 + R(`dx${i}`) * 0.8, -0.85 + R(`dy${i}`) * 0.75); const r = L * 0.018 + R(`dr${i}`) * L * 0.012; d += ellD(p[0], p[1], r, r); }
      out.push({ d, fill: lk.mark, role: "detail", ink: 0, clip });
      break;
    }
    case "panel": {
      const p = at(0, -0.2);
      out.push({ d: ellD(p[0], p[1], L * 0.06, L * 0.06), fill: lk.mark, role: "glow", glow: true, ink: 0.5, clip });
      break;
    }
  }
  return out;
}
