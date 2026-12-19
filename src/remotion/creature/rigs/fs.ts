/**
 * FS, the FISH AND SERPENT RIG (04 §4): rui and ilish-type fish, a dolphin, a crocodile-lite, a snake (a cobra
 * raises a hood), an earthworm. One spine chain of N points carries a tapered body; motion is a wave down the spine
 * (procedural, no clips): a fish's tail beat, a snake's slither, a dolphin's leap arc, a worm's stretch and squeeze.
 * Fins, a fluke, a forked tail, a croc's short legs, eyes and a mouth hang off the chain.
 */
import type { Prim } from "../../prop/types";
import { browP, eyeP, jawAngle, teethP, type FaceState } from "../face";
import { add, clamp, cyc, darker, ellD, f, fill, fillLimb, groundShadow, ik, leaf, lighter, polyD, smoothD, spineBodyD, stroke, TAU, turn, type Pt } from "../geom";
import type { CreatureFrame, CreatureSocket, CreatureSocketName, FSLook, Gait } from "../types";

/** the body's half-width along the spine (s: 0 tail .. 1 head) for each form */
function profile(lk: FSLook): (s: number) => number {
  const D = lk.depth / 2;
  switch (lk.form) {
    case "fish": return (s) => { const b = Math.pow(Math.sin(Math.PI * clamp(s * 0.94 + 0.04, 0, 1)), 0.75); const head = s > 0.82 ? 1 - Math.pow((s - 0.82) / 0.18, 2) * 0.5 : 1; return D * (0.13 + 0.87 * b) * head; };
    case "dolphin": return (s) => { const b = Math.pow(Math.sin(Math.PI * clamp(s * 0.9 + 0.06, 0, 1)), 0.9); const beak = s > 0.9 ? 1 - ((s - 0.9) / 0.1) * 0.55 : 1; return D * (0.12 + 0.88 * b) * beak; };
    case "croc": return (s) => (s < 0.45 ? D * (0.15 + 0.85 * Math.pow(s / 0.45, 0.8)) : s < 0.72 ? D : s < 0.8 ? D * (1 - (s - 0.72) * 2.5) : D * (0.62 - (s - 0.8) * 1.2));
    case "worm": return (s) => D * (s < 0.1 ? 0.6 + s * 4 : s > 0.92 ? 1 - (s - 0.92) * 4 : 1);
    default: return (s) => D * (s < 0.2 ? 0.25 + (s / 0.2) * 0.75 : s > 0.93 ? 1.25 - (s - 0.93) * 6 : s > 0.86 ? 1 + (s - 0.86) * 3.5 : 1); // snake, eel
  }
}

export function poseFS(lk: FSLook, seed: number, gait: Gait, t: number, face: FaceState, speed: number, phase: number): CreatureFrame {
  const len = lk.len, D = lk.depth, n = lk.segs;
  const half = profile(lk);
  const eerie = face.spooky > 0.55;
  const prims: Prim[] = [], back: Prim[] = [], under: Prim[] = [];
  const hz = (lk.form === "worm" ? 0.6 : lk.form === "snake" ? 0.9 : lk.form === "croc" ? 0.8 : 1.6) * speed;
  const ph = t * hz + phase;
  let spinePts: Pt[];
  let rot = 0, lift = 0;
  const sockets: Partial<Record<CreatureSocketName, CreatureSocket>> = { feet: { x: 0, y: 0 } };

  if (lk.form === "snake" || lk.form === "eel") {
    // slithering on the ground: an S-wave travelling back down the body, the front third raised (a cobra stands tall)
    const moving = gait === "slither" || gait === "swim";
    const raise = lk.hood ? 1 : moving ? 0.35 : 0.55;
    const A = D * (moving ? 0.75 : 0.45);
    spinePts = Array.from({ length: n }, (_, i) => {
      const s = i / (n - 1);
      const x = -len * 0.42 + s * len * (lk.hood ? 0.62 : 0.78);
      let y = -D / 2 - A * Math.sin(TAU * (s * 2.1 - (moving ? ph : t * 0.15)));
      const r0 = lk.hood ? 0.62 : 0.8;
      if (s > r0) { const u = (s - r0) / (1 - r0); y -= Math.sin(u * Math.PI * 0.5) * D * 4.2 * raise; }
      return [x, y] as Pt;
    });
    // the raised front curls forward to the head
    if (lk.hood) { const last = spinePts.length - 1; spinePts[last] = add(spinePts[last], [D * 0.6, D * 0.25]); }
  } else if (lk.form === "worm") {
    // peristalsis: segments bunch and stretch in a wave, the body inching forward
    const squeeze = (s: number) => 1 + Math.sin(TAU * (s * 1.5 - ph)) * (gait === "crawl" ? 0.22 : 0.05);
    let x = -len / 2;
    spinePts = [];
    for (let i = 0; i < n; i++) { const s = i / (n - 1); spinePts.push([x, -D / 2 - Math.max(0, Math.sin(TAU * (s * 1.5 - ph))) * D * 0.35 * (gait === "crawl" ? 1 : 0.2) - (s > 0.85 ? (s - 0.85) * D * 3 : 0)]); x += (len / (n - 1)) * squeeze(s); }
  } else if (lk.form === "croc") {
    const swimming = gait === "swim";
    const legH = lk.legs && !swimming ? D * 0.55 : 0;
    const A = D * (swimming ? 0.25 : gait === "crawl" ? 0.08 : 0.03);
    spinePts = Array.from({ length: n }, (_, i) => { const s = i / (n - 1); return [-len / 2 + s * len, -(legH + D / 2) - A * Math.pow(1 - s, 1.6) * Math.sin(TAU * (s * 1.2 - ph))] as Pt; });
    if (swimming) spinePts = spinePts.map(([x, y]) => [x, y + D * 0.42] as Pt);
  } else {
    // fish and dolphin: the body is level; the tail beats; a dolphin leaps in an arc
    const A = D * (gait === "swim" || gait === "leap" ? 0.2 : 0.08);
    spinePts = Array.from({ length: n }, (_, i) => { const s = i / (n - 1); return [-len / 2 + s * len, -D / 2 - 2 - A * Math.pow(1 - s, 1.5) * Math.sin(TAU * (ph - s * 0.8))] as Pt; });
    if (gait === "leap") { const u = cyc(ph * 0.25); lift = Math.sin(u * Math.PI) * len * 0.9; rot = Math.cos(u * Math.PI) * -0.75; }
    if (gait === "idle") spinePts = spinePts.map(([x, y]) => [x, y + Math.sin(t * 1.6 + seed) * 2] as Pt);
  }

  const body = spineBodyD(spinePts, half);
  const head = spinePts[n - 1], neck = spinePts[n - 2];
  const hAng = Math.atan2(head[1] - neck[1], head[0] - neck[0]);
  const H = (x: number, y: number): Pt => add(head, turn([x, y], hAng));
  const ji = jawAngle(face.talk, face.shape, 0.5);
  const hw = half(1) || D / 2;

  // ── tail fins and fins behind the body
  const tail = spinePts[0], tail1 = spinePts[1];
  const tAng = Math.atan2(tail[1] - tail1[1], tail[0] - tail1[0]);
  const T = (x: number, y: number): Pt => add(tail, turn([x, y], tAng));
  if (lk.tailFin === "fork") back.push(fill(polyD([T(-2, -D * 0.06), T(D * 0.62, -D * 0.5), T(D * 0.38, 0), T(D * 0.62, D * 0.5), T(-2, D * 0.06)]), lk.fin, "body"));
  if (lk.tailFin === "round") back.push({ d: ellD(...T(D * 0.3, 0), D * 0.34, D * 0.4), fill: lk.fin, role: "body" });
  if (lk.tailFin === "fluke") back.push(fill(`M${f(T(-2, 0)[0])} ${f(T(-2, 0)[1])}Q${f(T(D * 0.3, -D * 0.12)[0])} ${f(T(D * 0.3, -D * 0.12)[1])} ${f(T(D * 0.55, -D * 0.32)[0])} ${f(T(D * 0.55, -D * 0.32)[1])}L${f(T(D * 0.42, 0)[0])} ${f(T(D * 0.42, 0)[1])}L${f(T(D * 0.55, D * 0.32)[0])} ${f(T(D * 0.55, D * 0.32)[1])}Q${f(T(D * 0.3, D * 0.12)[0])} ${f(T(D * 0.3, D * 0.12)[1])} ${f(T(-2, 0)[0])} ${f(T(-2, 0)[1])}Z`, lk.back, "body"));
  const at = (s: number): { p: Pt; top: Pt; bot: Pt } => { const i = Math.round(clamp(s, 0, 1) * (n - 1)); return { p: spinePts[i], top: body.top[i], bot: body.bottom[i] }; };
  if (lk.dorsal === "soft" || lk.dorsal === "spiny") { const a = at(0.4), b = at(0.66); back.push(fill(smoothD([add(a.top, [0, 3]), add(lerp(a.top, b.top, 0.4), [0, -D * (lk.dorsal === "spiny" ? 0.42 : 0.3)]), add(b.top, [0, 2])]) + "Z", lk.fin, "body")); }
  if (lk.dorsal === "fin") { const a = at(0.42), b = at(0.58); back.push(fill(`M${f(a.top[0])} ${f(a.top[1] + 3)}Q${f(b.top[0] - D * 0.1)} ${f(b.top[1] - D * 0.2)} ${f(a.top[0] - D * 0.15)} ${f(a.top[1] - D * 0.55)}Q${f(b.top[0] + D * 0.1)} ${f(b.top[1] - D * 0.1)} ${f(b.top[0])} ${f(b.top[1] + 3)}Z`, lk.back, "body")); }
  if (lk.form === "fish") { const a = at(0.18), b = at(0.3); back.push(fill(polyD([add(a.bot, [0, -2]), add(lerp(a.bot, b.bot, 0.3), [0, D * 0.22]), add(b.bot, [0, -2])]), lk.fin, "body")); }

  // ── a crocodile's legs: short, sprawled, stepping in diagonal pairs
  const legsNear: Prim[] = [], legsFar: Prim[] = [];
  if (lk.form === "croc" && lk.legs && gait !== "swim") {
    const crawl = gait === "crawl";
    const pairs: [number, boolean, number][] = [[0.66, true, 0], [0.38, true, 0.5], [0.66, false, 0.5], [0.38, false, 0]];
    for (const [s, nearL, off] of pairs) {
      const j = at(s).p;
      const p = cyc(ph + off);
      const stride = D * 0.9;
      const fx = crawl ? (p < 0.55 ? stride / 2 - stride * (p / 0.55) : -stride / 2 + stride * ((p - 0.55) / 0.45)) : 0;
      const fy = crawl && p >= 0.55 ? -Math.sin(((p - 0.55) / 0.45) * Math.PI) * D * 0.2 : 0;
      const foot: Pt = [j[0] + fx + (nearL ? 0 : D * 0.25), fy];
      const root: Pt = [j[0] + (nearL ? 0 : D * 0.25), j[1] + D * 0.2];
      const sol = ik(root, [foot[0], foot[1] - D * 0.12], D * 0.42, D * 0.42, s > 0.5 ? -1 : 1);
      const col = nearL ? lk.main : darker(lk.main, 0.22);
      (nearL ? legsNear : legsFar).push(fillLimb([root, sol.mid, sol.end], [D * 0.36, D * 0.26, D * 0.22], col), { d: ellD(foot[0] + D * 0.12, foot[1] - D * 0.08, D * 0.22, D * 0.1), fill: col, role: "body" });
    }
  }

  // ── the body, its pattern and belly
  prims.push(...back, ...legsFar);
  prims.push(fill(body.d, lk.main, "body", { hint: { shape: "lens", cx: 0, cy: -D / 2, w: len, h: D } }));
  const bodyClip = body.d;
  // the darker back and lighter belly as bands along the spine
  if (lk.back !== lk.main) prims.push(stroke(smoothD(body.top.map((p, i) => lerp(p, spinePts[i], 0.25))), lk.back, D * 0.42, "detail", { clip: bodyClip }));
  if (lk.belly !== lk.main) prims.push(stroke(smoothD(body.bottom.map((p, i) => lerp(p, spinePts[i], 0.2))), lk.belly, D * 0.38, "detail", { clip: bodyClip }));
  prims.push(...patternOn(lk, spinePts, body.top, body.bottom, half, bodyClip, seed));
  if (lk.dorsal === "ridge") {
    let d = "";
    for (let i = 2; i < n - 3; i += 1) { const p = body.top[i], q = body.top[i + 1]; const m = lerp(p, q, 0.5); d += `M${f(p[0])} ${f(p[1])}L${f(m[0])} ${f(m[1] - D * 0.16)}L${f(q[0])} ${f(q[1])}`; }
    prims.push(fill(d + "Z", darker(lk.main, 0.18), "detail", { ink: 0.6 }));
  }
  prims.push(...legsNear);
  if (lk.form === "fish" || lk.form === "dolphin") { const a = at(0.72); prims.push(leaf(add(lerp(a.p, a.bot, 0.4), [0, 0]), add(lerp(a.p, a.bot, 0.4), [-D * 0.45, D * 0.3]), D * 0.12, lk.form === "dolphin" ? lk.back : lk.fin, "body")); }

  // ── head: eye, mouth, gill, hood, tongue
  if (lk.form === "snake" && lk.hood) {
    const a = at(0.86);
    prims.push(leaf(add(a.p, [0, D * 1.2]), add(head, [-D * 0.4, -D * 0.2]), D * 1.15, lk.main, "body", { bulge: 0.5 }));
    prims.push(leaf(add(a.p, [D * 0.1, D * 1.0]), add(head, [-D * 0.5, D * 0.1]), D * 0.55, lk.belly, "detail", { bulge: 0.5 }));
    prims.push({ d: ellD(head[0], head[1], hw * 1.2, hw * 1.0), fill: lk.main, role: "body" });
  }
  if (lk.form === "fish") {
    const g = H(-hw * 1.1, 0);
    prims.push(stroke(`M${f(g[0])} ${f(g[1] - hw * 0.75)}Q${f(g[0] + hw * 0.35)} ${f(g[1])} ${f(g[0])} ${f(g[1] + hw * 0.75)}`, darker(lk.main, 0.35), Math.max(1.4, D * 0.03), "detail", { clip: bodyClip }));
  }
  // mouth
  if (lk.form === "croc") {
    // the upper jaw lifts on its hinge when it talks; blunt white teeth on both jaws (never sharp)
    const hinge = at(0.78).p;
    const jawLen = len * 0.22;
    const upAng = hAng - ji * 0.9;
    const U = (x: number, y: number): Pt => add(hinge, turn([x, y], upAng));
    if (ji > 0.03) {
      prims.push(fill(polyD([hinge, U(jawLen, 0), add(hinge, turn([jawLen, D * 0.05], hAng))]), "#7a2a30", "detail", { ink: 0 }));
      prims.push(fill(polyD([U(-D * 0.1, -D * 0.28), U(jawLen, -D * 0.05), U(jawLen, D * 0.05), U(-D * 0.1, D * 0.12)]), lk.main, "body"));
      const tUp = teethP(U(D * 0.1, D * 0.08), U(jawLen * 0.95, D * 0.05), 5, D * 0.09, 1);
      if (tUp) prims.push(tUp);
    } else {
      const tt = teethP(add(hinge, turn([D * 0.1, D * 0.02], hAng)), add(hinge, turn([jawLen * 0.9, 0], hAng)), 5, D * 0.08, 1);
      if (tt) prims.push(tt);
      prims.push(stroke(`M${f(hinge[0])} ${f(hinge[1])}L${f(head[0])} ${f(head[1])}`, darker(lk.main, 0.45), Math.max(1.4, D * 0.03), "detail"));
    }
    const nose = add(head, turn([-D * 0.05, -D * 0.22], hAng));
    prims.push({ d: ellD(nose[0], nose[1], D * 0.1, D * 0.07), fill: darker(lk.main, 0.2), role: "detail" });
    // eyes on bumps on top of the head
    const eb = add(at(0.74).top, [0, -D * 0.05]);
    prims.push({ d: ellD(eb[0], eb[1], D * 0.22, D * 0.2), fill: lk.main, role: "body" });
    prims.push(...eyeP([eb[0] + D * 0.03, eb[1] - D * 0.02], D * 0.13, eerie ? "glow" : lk.eye, { open: face.blink, col: lk.eyeCol, mood: face.mood, skin: lk.main }));
  } else {
    const mouth = H(-hw * 0.05, hw * 0.25);
    if (ji > 0.03) prims.push({ d: ellD(mouth[0] - hw * 0.15, mouth[1], hw * 0.28, hw * (0.08 + ji * 0.6)), fill: "#5a1e24", role: "detail", ink: 0.5 });
    else if (lk.form === "dolphin" || face.mood === "happy") prims.push(stroke(`M${f(H(-hw * 1.4, hw * 0.25)[0])} ${f(H(-hw * 1.4, hw * 0.25)[1])}Q${f(H(-hw * 0.6, hw * 0.55)[0])} ${f(H(-hw * 0.6, hw * 0.55)[1])} ${f(mouth[0])} ${f(mouth[1])}`, darker(lk.main, 0.5), Math.max(1.4, D * 0.035), "detail"));
    else prims.push(stroke(`M${f(H(-hw * 0.55, hw * 0.3)[0])} ${f(H(-hw * 0.55, hw * 0.3)[1])}L${f(mouth[0])} ${f(mouth[1])}`, darker(lk.main, 0.5), Math.max(1.2, D * 0.03), "detail"));
    if (lk.form === "snake" && ji < 0.03) {
      // the tongue flicks out every couple of seconds (forked, harmless)
      const k = cyc(t * 0.55 + phase);
      if (k < 0.12) { const out = Math.sin((k / 0.12) * Math.PI) * hw * 1.6, base = H(hw * 0.2, hw * 0.25), tip = H(hw * 0.2 + out, hw * 0.3); prims.push(stroke(`M${f(base[0])} ${f(base[1])}L${f(tip[0])} ${f(tip[1])}l${f(hw * 0.3)} ${f(-hw * 0.2)}M${f(tip[0])} ${f(tip[1])}l${f(hw * 0.3)} ${f(hw * 0.2)}`, "#d8506a", Math.max(1.2, hw * 0.12), "detail")); }
    }
    const er = lk.form === "worm" ? hw * 0.32 : lk.form === "snake" ? hw * 0.36 : Math.max(hw * 0.3, D * 0.1);
    const ec = H(-hw * (lk.form === "fish" ? 0.6 : lk.form === "dolphin" ? 1.6 : 0.4), -hw * (lk.form === "worm" ? 0.2 : 0.3));
    prims.push(...eyeP(ec, er * (lk.young ? 1.25 : 1), eerie && lk.form !== "worm" ? "glow" : lk.eye, { open: face.blink, look: [0.5, 0], col: lk.eyeCol, mood: face.mood, skin: lk.main }));
    const br = browP(ec, er, face.mood, darker(lk.main, 0.6));
    if (br) prims.push(br);
  }

  sockets.mouth = { x: head[0] + hw, y: head[1] };
  sockets.head = { x: head[0], y: head[1] - hw };
  sockets.back = { x: at(0.5).top[0], y: at(0.5).top[1] };
  sockets.hold = { x: at(0.5).p[0], y: at(0.5).p[1] };
  sockets.tail = { x: tail[0], y: tail[1] };
  sockets.lap = { x: at(0.5).bot[0], y: at(0.5).bot[1] };
  if (lk.form === "fish" || lk.form === "dolphin") under.push(groundShadow(len * 0.8, lift > 0 ? 0.3 : 0.5));
  else under.push(groundShadow(len * 0.85, 0.8));
  const tf = lift || rot ? `translate(0 ${f(-lift)}) rotate(${f((rot * 180) / Math.PI)} 0 ${f(-D / 2)})` : undefined;
  return { prims, under: lift > D ? [] : under, sockets, gait, ...(tf ? { tf } : {}) };
}

/** scales, bands, diamonds, spots, rings or a silver sheen, inside the body */
function patternOn(lk: FSLook, sp: Pt[], top: Pt[], bot: Pt[], half: (s: number) => number, clip: string, seed: number): Prim[] {
  const n = sp.length, D = lk.depth;
  let d = "";
  switch (lk.pattern) {
    case "scales": {
      // rows of small arcs, the old drawing of a fish's scales
      for (let i = 2; i < n - 2; i++) for (const k of [-0.45, 0, 0.45]) { const c = lerp(sp[i], k < 0 ? top[i] : bot[i], Math.abs(k)); const r = D * 0.09; d += `M${f(c[0] - r)} ${f(c[1] - r * 0.6)}Q${f(c[0] + r * 0.4)} ${f(c[1])} ${f(c[0] - r)} ${f(c[1] + r * 0.6)}`; }
      return [{ d, stroke: darker(lk.main, 0.22), sw: Math.max(1, D * 0.025), role: "detail", clip, op: 0.8 }];
    }
    case "sheen": return [{ d: smoothD(sp.slice(2, n - 2).map((p, i) => lerp(p, top[i + 2], 0.15))), stroke: lighter(lk.main, 0.45), sw: D * 0.12, role: "detail", clip, op: 0.55 }, { d: smoothD(sp.slice(3, n - 3).map((p, i) => lerp(p, bot[i + 3], 0.25))), stroke: "#c8a8e0", sw: D * 0.06, role: "detail", clip, op: 0.35 }];
    case "bands": for (let i = 2; i < n - 2; i += 2) d += `M${f(top[i][0])} ${f(top[i][1])}L${f(bot[i][0])} ${f(bot[i][1])}`; return [{ d, stroke: lk.mark, sw: Math.max(2, half(0.5) * 0.7), role: "detail", clip }];
    case "rings": for (let i = 1; i < n - 1; i++) d += `M${f(top[i][0])} ${f(top[i][1])}L${f(bot[i][0])} ${f(bot[i][1])}`; return [{ d, stroke: lk.mark, sw: Math.max(1, half(0.5) * 0.15), role: "detail", clip, op: 0.7 }];
    case "diamonds": for (let i = 2; i < n - 2; i += 2) { const c = lerp(sp[i], top[i], 0.35), r = half(i / (n - 1)) * 0.45; d += `M${f(c[0] - r)} ${f(c[1])}L${f(c[0])} ${f(c[1] - r)}L${f(c[0] + r)} ${f(c[1])}L${f(c[0])} ${f(c[1] + r)}Z`; } return [{ d, fill: lk.mark, role: "detail", clip, ink: 0 }];
    case "spots": for (let i = 2; i < n - 2; i++) { const k = ((seed >> (i % 16)) & 1) ? 0.3 : -0.3; const c = lerp(sp[i], k < 0 ? top[i] : bot[i], Math.abs(k)); const r = D * 0.05; d += ellD(c[0], c[1], r, r); } return [{ d, fill: lk.mark, role: "detail", clip, ink: 0 }];
  }
  return [];
}
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
