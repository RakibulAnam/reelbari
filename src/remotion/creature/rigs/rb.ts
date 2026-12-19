/**
 * RB, the ROBOT POOL (04 §3; MASTER §2.3 "robot pools"): ORIGINAL robots composed from parts: a chassis (box, round,
 * capsule, can), a head (dome, box, a screen face, or none), eyes (two LEDs, a visor, one lens, drawn on a screen),
 * antennae, arms (claws, noodles, none), and a way of moving (wheels, treads, two legs, hovering on a jet). A seed picks
 * every part, so no two reels share a robot and none is any film's or toy line's design. A robot faces us; its mouth
 * is a little light bar that dances when it talks.
 */
import type { Prim } from "../../prop/types";
import { eyeP, glowDot, jawAngle, type FaceState } from "../face";
import { add, cyc, darker, ellD, f, fill, fillLimb, groundShadow, ik, lighter, polyD, stroke, TAU, type Pt } from "../geom";
import { rrectD } from "../../prop/geom";
import type { CreatureFrame, CreatureSocket, CreatureSocketName, Gait, RBLook } from "../types";

export function poseRB(lk: RBLook, seed: number, gait: Gait, t: number, face: FaceState, speed: number, phase: number): CreatureFrame {
  const W = lk.w, Hh = lk.h;
  const ph = t * speed + phase;
  const prims: Prim[] = [];
  const moving = gait === "roll" || gait === "walk";
  // how high the body rides on what moves it
  const wheelR = W * 0.2;
  const locoH = lk.move === "wheels" ? wheelR * 1.6 : lk.move === "tread" ? Hh * 0.28 : lk.move === "legs" ? Hh * 0.55 : Hh * 0.35;
  const hoverBob = lk.move === "hover" ? Math.sin(ph * TAU * 0.8) * Hh * 0.05 : 0;
  const walkBob = lk.move === "legs" && moving ? -Math.abs(Math.sin(ph * TAU * 1.2)) * Hh * 0.04 : 0;
  const tilt = moving && lk.move !== "legs" ? 4 : 0;
  const by = -locoH + hoverBob + walkBob; // the bottom of the chassis
  const cx = 0, cy = by - Hh / 2;
  const tf = tilt ? `rotate(${tilt} 0 ${f(by)})` : undefined;
  const at = (p: Prim): Prim => (tf ? { ...p, tf: p.tf ? `${tf} ${p.tf}` : tf } : p);

  // ── locomotion
  if (lk.move === "wheels") {
    const spin = moving ? ph * 360 * 1.4 : 0;
    for (const x of [-W * 0.32, W * 0.32]) {
      const c: Pt = [x, -wheelR];
      prims.push({ d: ellD(c[0], c[1], wheelR, wheelR), fill: "#2b2d36", role: "wheel" }, { d: ellD(c[0], c[1], wheelR * 0.55, wheelR * 0.55), fill: lk.trim, role: "metal" });
      prims.push(stroke(`M${f(c[0] - wheelR * 0.45)} ${f(c[1])}H${f(c[0] + wheelR * 0.45)}M${f(c[0])} ${f(c[1] - wheelR * 0.45)}V${f(c[1] + wheelR * 0.45)}`, darker(lk.trim, 0.4), Math.max(1.5, wheelR * 0.12), "detail", { tf: `rotate(${f(spin % 360)} ${f(c[0])} ${f(c[1])})` }));
    }
    prims.push(fill(rrectD(-W * 0.42, -locoH - 4, W * 0.84, locoH * 0.45, 4), lk.dark, "metal"));
  } else if (lk.move === "tread") {
    const th = Hh * 0.28;
    prims.push(fill(rrectD(-W * 0.55, -th, W * 1.1, th, th / 2), "#2b2d36", "wheel"));
    let d = ""; const off = moving ? (ph * 30) % 12 : 0;
    for (let x = -W * 0.5 + off; x < W * 0.5; x += 12) d += `M${f(x)} ${f(-th)}v${f(th * 0.22)}M${f(x)} 0v${f(-th * 0.22)}`;
    prims.push(stroke(d, "#555866", 2, "detail"));
    for (const x of [-W * 0.35, 0, W * 0.35]) prims.push({ d: ellD(x, -th / 2, th * 0.3, th * 0.3), fill: lk.trim, role: "metal" });
  } else if (lk.move === "legs") {
    for (const side of [0, 1]) {
      const near = side === 1;
      const hip: Pt = [(side ? 1 : -1) * W * 0.22, by];
      const p = cyc(ph * 1.2 + side * 0.5);
      const fx = moving ? (p < 0.5 ? W * 0.18 - W * 0.36 * (p / 0.5) : -W * 0.18 + W * 0.36 * ((p - 0.5) / 0.5)) : 0;
      const fy = moving && p >= 0.5 ? -Math.sin(((p - 0.5) / 0.5) * Math.PI) * Hh * 0.12 : 0;
      const foot: Pt = [hip[0] + fx, fy - W * 0.05];
      const sol = ik(hip, foot, locoH * 0.52, locoH * 0.52, side ? -1 : 1);
      const col = near ? lk.trim : darker(lk.trim, 0.2);
      prims.push(fillLimb([hip, sol.mid, sol.end], [W * 0.14, W * 0.12, W * 0.11], col, "metal"));
      prims.push({ d: ellD(sol.mid[0], sol.mid[1], W * 0.08, W * 0.08), fill: lk.dark, role: "metal" });
      prims.push(fill(rrectD(foot[0] - W * 0.13, foot[1], W * 0.28, W * 0.08, W * 0.03), lk.dark, "metal"));
    }
  } else {
    const k = 0.7 + 0.3 * Math.sin(ph * TAU * 3);
    prims.push(fill(polyD([[-W * 0.18, by + 2], [W * 0.18, by + 2], [W * 0.1, by + Hh * 0.12], [-W * 0.1, by + Hh * 0.12]]), lk.dark, "metal"));
    prims.push({ d: `M${f(-W * 0.12)} ${f(by + Hh * 0.12)}Q0 ${f(by + Hh * 0.12 + locoH * 0.7 * k)} ${f(W * 0.12)} ${f(by + Hh * 0.12)}Z`, fill: "#ffb03a", role: "flame", glow: true, ink: 0 });
    prims.push(...glowDot([0, by + Hh * 0.2], W * 0.08, "#ffd27a", 0.8));
  }

  // ── arms behind or beside the body
  const armMarks = (side: -1 | 1): Prim[] => {
    if (lk.arms === "none") return [];
    const sh: Pt = [cx + side * W * 0.5, cy - Hh * 0.15];
    const swing = moving ? Math.sin(ph * TAU * 1.2 + (side > 0 ? 0 : Math.PI)) * 0.4 : Math.sin(t * 1.5 + side) * 0.08;
    const wave = face.mood === "happy" && side > 0 ? -1.6 + Math.sin(t * 8) * 0.3 : 0;
    const a = Math.PI / 2 - side * 0.25 + swing * side + wave * side;
    const len = Hh * 0.45;
    const el: Pt = add(sh, [Math.cos(a) * len * 0.5 + side * W * 0.05, Math.sin(a) * len * 0.5]);
    const hand: Pt = add(el, [Math.cos(a - side * 0.3) * len * 0.5, Math.sin(a - side * 0.3) * len * 0.5]);
    const out: Prim[] = [];
    if (lk.arms === "noodle") out.push(fillLimb([sh, el, hand], [W * 0.1, W * 0.09, W * 0.08], lk.trim, "metal"));
    else { out.push(fillLimb([sh, el], [W * 0.12, W * 0.1], lk.trim, "metal"), fillLimb([el, hand], [W * 0.1, W * 0.09], lk.trim, "metal"), { d: ellD(el[0], el[1], W * 0.07, W * 0.07), fill: lk.dark, role: "metal" }); }
    // a claw: two rounded fingers; a noodle arm ends in a ball hand
    if (lk.arms === "claw") out.push(stroke(`M${f(hand[0] - W * 0.06)} ${f(hand[1])}q${f(-W * 0.04)} ${f(W * 0.1)} ${f(W * 0.04)} ${f(W * 0.14)}M${f(hand[0] + W * 0.06)} ${f(hand[1])}q${f(W * 0.04)} ${f(W * 0.1)} ${f(-W * 0.04)} ${f(W * 0.14)}`, lk.dark, W * 0.05, "metal"));
    else out.push({ d: ellD(hand[0], hand[1], W * 0.08, W * 0.08), fill: lk.main, role: "metal" });
    return out;
  };
  prims.push(...armMarks(-1).map(at));

  // ── chassis
  const bx = cx - W / 2, byTop = cy - Hh / 2;
  let chassisD: string;
  switch (lk.chassis) {
    case "round": chassisD = ellD(cx, cy, W / 2, Hh / 2); break;
    case "capsule": chassisD = rrectD(bx, byTop, W, Hh, W / 2); break;
    case "can": chassisD = rrectD(bx, byTop, W, Hh, W * 0.12); break;
    default: chassisD = rrectD(bx, byTop, W, Hh, W * 0.06);
  }
  prims.push(at(fill(chassisD, lk.main, "metal", { hint: { shape: "round", cx, cy, w: W, h: Hh, round: 0.3 } })));
  prims.push(at({ d: rrectD(bx + W * 0.08, byTop + Hh * 0.08, W * 0.12, Hh * 0.6, W * 0.06), fill: lighter(lk.main, 0.35), role: "glass", ink: 0, op: 0.6, clip: chassisD }));
  if (lk.chassis === "can") prims.push(at({ d: ellD(cx, byTop + 2, W / 2, W * 0.1), fill: lighter(lk.main, 0.15), role: "metal" }));
  if (lk.rivets) { let d = ""; for (const [x, y] of [[0.12, 0.1], [0.88, 0.1], [0.12, 0.9], [0.88, 0.9]]) d += ellD(bx + W * x, byTop + Hh * y, W * 0.025, W * 0.025); prims.push(at({ d, fill: darker(lk.main, 0.3), role: "detail", ink: 0 })); }
  const chest: Pt = [cx, cy + Hh * 0.08];
  if (lk.chest === "light") prims.push(...glowDot(chest, W * 0.09, lk.light, 0.6 + 0.4 * Math.sin(t * 3 + seed)).map(at));
  if (lk.chest === "dial") { prims.push(at({ d: ellD(chest[0], chest[1], W * 0.14, W * 0.14), fill: "#f4f1e6", role: "glass" })); const a = -2.2 + (0.5 + 0.5 * Math.sin(t * 1.7 + seed)) * 2.4; prims.push(at(stroke(`M${f(chest[0])} ${f(chest[1])}l${f(Math.cos(a) * W * 0.11)} ${f(Math.sin(a) * W * 0.11)}`, "#d83a3a", Math.max(1.5, W * 0.025), "detail"))); }
  if (lk.chest === "grill") { let d = ""; for (let i = 0; i < 4; i++) d += `M${f(chest[0] - W * 0.16)} ${f(chest[1] - W * 0.08 + i * W * 0.055)}h${f(W * 0.32)}`; prims.push(at(stroke(d, lk.dark, Math.max(1.5, W * 0.025), "detail"))); }

  // ── head and face
  const talk = jawAngle(face.talk, face.shape, 1);
  let face0: Pt = [cx, byTop + Hh * 0.28];
  let faceW = W * 0.7;
  let headTop = byTop;
  if (lk.head !== "none") {
    const hs = lk.headS, hw = W * 0.8 * hs, hh = Hh * 0.55 * hs, hy = byTop - hh * 0.95;
    const neck: Pt = [cx, byTop];
    prims.push(at(fill(rrectD(cx - W * 0.08, byTop - hh * 0.2, W * 0.16, hh * 0.3, 3), lk.dark, "metal")));
    let headD: string;
    if (lk.head === "dome") headD = `M${f(cx - hw / 2)} ${f(hy + hh)}V${f(hy + hh * 0.5)}A${f(hw / 2)} ${f(hh * 0.5)} 0 0 1 ${f(cx + hw / 2)} ${f(hy + hh * 0.5)}V${f(hy + hh)}Z`;
    else headD = rrectD(cx - hw / 2, hy, hw, hh, lk.head === "screen" ? hw * 0.08 : hw * 0.14);
    prims.push(at(fill(headD, lk.head === "screen" ? lk.dark : lk.main, "metal")));
    if (lk.head === "screen") prims.push(at(fill(rrectD(cx - hw * 0.4, hy + hh * 0.12, hw * 0.8, hh * 0.72, hw * 0.06), lk.screen, "screen", { glow: true })));
    face0 = [cx, hy + hh * 0.5];
    faceW = hw * 0.8;
    headTop = hy;
    void neck;
  }
  // antennae
  for (let i = 0; i < lk.antenna; i++) {
    const x = cx + (lk.antenna === 1 ? 0 : (i ? 1 : -1) * faceW * 0.3);
    const top: Pt = [x + Math.sin(t * 2 + i) * 3, headTop - Hh * 0.22];
    prims.push(at(stroke(`M${f(x)} ${f(headTop + 2)}L${f(top[0])} ${f(top[1])}`, lk.dark, Math.max(1.5, W * 0.025), "detail")));
    const blink = Math.floor(t * 2 + i) % 2 === 0;
    prims.push(...(blink ? glowDot(top, W * 0.04, lk.light, 0.9) : [{ d: ellD(top[0], top[1], W * 0.04, W * 0.04), fill: darker(lk.light, 0.3), role: "glow" as const }]).map(at));
  }
  // eyes: looking a little to the right (the way every creature faces)
  const ey = face0[1] - faceW * 0.1, er = faceW * 0.13;
  const look: Pt = [0.4, 0];
  const eyeOpen = face.blink;
  if (lk.eyes === "led2" || lk.eyes === "screen") for (const s of [-1, 1]) prims.push(...eyeP([face0[0] + s * faceW * 0.25 + faceW * 0.04, ey], er, lk.eyes === "screen" ? "round" : "led", { open: eyeOpen, look, col: lk.eyeCol, mood: face.mood }).map(at));
  if (lk.eyes === "visor") prims.push(...eyeP([face0[0], ey], er, "visor", { open: eyeOpen, col: lk.eyeCol }).map(at));
  if (lk.eyes === "lens") { prims.push(at({ d: ellD(face0[0], ey, er * 1.5, er * 1.5), fill: "#2b2d36", role: "metal" })); prims.push(...eyeP([face0[0] + er * 0.2, ey], er * 0.9, "glow", { open: eyeOpen, col: lk.eyeCol }).map(at)); }
  // mouth: a light bar; when talking, a little equaliser
  const my = face0[1] + faceW * 0.22;
  if (talk > 0.05) {
    let d = "";
    for (let i = 0; i < 5; i++) { const h = faceW * (0.03 + talk * 0.14 * (0.4 + 0.6 * Math.abs(Math.sin(t * 11 + i * 1.7)))); d += `M${f(face0[0] - faceW * 0.2 + i * faceW * 0.1)} ${f(my - h)}V${f(my + h)}`; }
    prims.push(at(stroke(d, lk.eyeCol, Math.max(2, faceW * 0.05), "glow", { glow: true })));
  } else prims.push(at(stroke(face.mood === "sad" ? `M${f(face0[0] - faceW * 0.15)} ${f(my + 3)}q${f(faceW * 0.15)} ${f(-faceW * 0.08)} ${f(faceW * 0.3)} 0` : `M${f(face0[0] - faceW * 0.15)} ${f(my)}q${f(faceW * 0.15)} ${f(face.mood === "happy" ? faceW * 0.12 : faceW * 0.04)} ${f(faceW * 0.3)} 0`, lk.eyeCol, Math.max(2, faceW * 0.04), "glow", { glow: true })));

  prims.push(...armMarks(1).map(at));
  const sockets: Partial<Record<CreatureSocketName, CreatureSocket>> = {
    feet: { x: 0, y: 0 }, head: { x: cx, y: headTop - Hh * 0.22 * (lk.antenna ? 1 : 0) }, mouth: { x: face0[0], y: my },
    hold: { x: cx, y: cy }, back: { x: cx, y: byTop }, lap: { x: cx, y: by },
  };
  return { prims, under: [groundShadow(W * 1.2, lk.move === "hover" ? 0.5 : 1)], sockets, gait };
}
