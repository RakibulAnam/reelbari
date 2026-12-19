/**
 * IN, the INSECT POOL (04 §4): bee, butterfly, mosquito, ant and firefly, drawn as cartoon characters (a little larger
 * than life when cast; small when they swarm). Wings buzz by alternating frames, a butterfly's wings open and close,
 * an ant walks on a tripod gait, a firefly's tail pulses. Stingers are a tiny blunt point; nothing is gross.
 */
import type { Prim } from "../../prop/types";
import { eyeP, glowDot, jawAngle, type FaceState } from "../face";
import { add, clamp, cyc, darker, ellD, ellRot, f, fill, groundShadow, lighter, polyD, stroke, TAU, type Pt } from "../geom";
import type { CreatureFrame, CreatureSocket, CreatureSocketName, Gait, INLook } from "../types";

export function poseIN(lk: INLook, seed: number, gait: Gait, t: number, face: FaceState, speed: number, phase: number): CreatureFrame {
  const L = lk.len;
  const prims: Prim[] = [];
  const walking = lk.form === "ant";
  const ph = t * speed + phase;
  const bob = walking ? 0 : Math.sin(ph * TAU * 1.3) * L * 0.08 + Math.sin(ph * TAU * 3.1 + seed) * L * 0.03;
  const C: Pt = walking ? [0, -L * 0.28] : [Math.sin(ph * TAU * 0.7 + seed) * L * 0.05, -L * 0.75 + bob];
  const buzz = Math.floor((t * 30 + seed) % 2) === 0;
  const mouthOpen = jawAngle(face.talk, face.shape, 1);
  const eye = (c: Pt, r: number) => eyeP(c, r, face.spooky > 0.55 ? "glow" : lk.eye, { open: face.blink, look: [0.5, 0], col: lk.eyeCol, mood: face.mood, skin: lk.dark });
  const mouth = (c: Pt, r: number) => (mouthOpen > 0.06 ? [{ d: ellD(c[0], c[1], r * 0.5, r * (0.15 + mouthOpen * 0.6)), fill: "#5a1e24", role: "detail" as const, ink: 0.4 }] : face.mood === "happy" || face.mood === "neutral" ? [stroke(`M${f(c[0] - r * 0.4)} ${f(c[1])}q${f(r * 0.4)} ${f(r * 0.35)} ${f(r * 0.8)} 0`, "#2a1a1a", Math.max(1, r * 0.12), "detail")] : []);
  const antenna = (base: Pt, len: number, col: string): Prim[] => {
    const sw = Math.sin(t * 4 + seed) * 0.15;
    const a = add(base, [len * 0.3, -len * 0.75]), b = add(base, [len * (0.75 + sw), -len * (1.0 - sw * 0.3)]);
    return [stroke(`M${f(base[0])} ${f(base[1])}Q${f(a[0])} ${f(a[1])} ${f(b[0])} ${f(b[1])}`, col, Math.max(1, L * 0.02), "detail"), { d: ellD(b[0], b[1], L * 0.03, L * 0.03), fill: col, role: "detail" }];
  };
  const sockets: Partial<Record<CreatureSocketName, CreatureSocket>> = { feet: { x: 0, y: 0 }, hold: { x: C[0], y: C[1] } };

  switch (lk.form) {
    case "bee": {
      const wingA = buzz ? -0.9 : -0.3;
      const wing = (k: number) => ellRot(C[0] - L * 0.02 + k, C[1] - L * 0.25, L * 0.22, L * 0.12, wingA + k * 0.01, lk.wingCol, "glass", { op: 0.65 });
      prims.push(wing(-L * 0.06));
      // legs dangling
      prims.push(stroke(`M${f(C[0] - L * 0.05)} ${f(C[1] + L * 0.12)}l${f(-L * 0.05)} ${f(L * 0.14)}M${f(C[0] + L * 0.05)} ${f(C[1] + L * 0.12)}l${f(-L * 0.02)} ${f(L * 0.15)}M${f(C[0] + L * 0.14)} ${f(C[1] + L * 0.1)}l${f(L * 0.02)} ${f(L * 0.13)}`, lk.dark, Math.max(1, L * 0.025), "detail"));
      // abdomen with stripes, a tiny blunt stinger
      const ab: Pt = [C[0] - L * 0.2, C[1] + L * 0.04];
      prims.push(fill(polyD([[ab[0] - L * 0.3, ab[1] + L * 0.02], [ab[0] - L * 0.22, ab[1] - L * 0.03], [ab[0] - L * 0.22, ab[1] + L * 0.07]]), lk.dark, "detail"));
      const abD = ellD(ab[0], ab[1], L * 0.25, L * 0.19);
      prims.push(fill(abD, lk.main, "body"));
      let sd = "";
      for (let i = 0; i < lk.stripes; i++) { const x = ab[0] - L * 0.17 + i * (L * 0.34 / Math.max(1, lk.stripes - 1)); sd += `M${f(x)} ${f(ab[1] - L * 0.25)}V${f(ab[1] + L * 0.25)}`; }
      prims.push({ d: sd, stroke: lk.dark, sw: L * 0.06, role: "detail", clip: abD });
      prims.push({ d: ellD(C[0] + L * 0.05, C[1], L * 0.13, L * 0.13), fill: lighter(lk.main, 0.1), role: "body" });
      const hd: Pt = [C[0] + L * 0.2, C[1] - L * 0.03];
      prims.push(...antenna(add(hd, [L * 0.02, -L * 0.1]), L * 0.18, lk.dark));
      prims.push({ d: ellD(hd[0], hd[1], L * 0.13, L * 0.12), fill: lk.dark, role: "body" });
      prims.push(...eye(add(hd, [L * 0.04, -L * 0.02]), L * 0.06), ...mouth(add(hd, [L * 0.07, L * 0.06]), L * 0.06));
      prims.push(wing(0));
      sockets.mouth = { x: hd[0] + L * 0.12, y: hd[1] + L * 0.05 };
      sockets.head = { x: hd[0], y: hd[1] - L * 0.12 };
      break;
    }
    case "butterfly": {
      const k = 0.25 + 0.75 * Math.abs(Math.cos(Math.PI * cyc(ph * 2.2)));
      // two wings on each side, seen edge-on as they beat: a big forewing up and forward, a rounder hindwing behind
      const wing = (far: boolean) => {
        const col = far ? darker(lk.wingCol, 0.2) : lk.wingCol, col2 = far ? darker(lk.wingCol2, 0.2) : lk.wingCol2;
        const root: Pt = [C[0] + (far ? L * 0.05 : 0), C[1] - L * 0.02];
        const fore: Pt = [root[0] + L * 0.22 * lk.wingShape, root[1] - L * 0.62 * k];
        const hind: Pt = [root[0] - L * 0.2, root[1] - L * 0.36 * k + L * 0.05];
        const foreD = `M${f(root[0])} ${f(root[1])}Q${f(root[0] + L * 0.38)} ${f(root[1] - L * 0.3 * k)} ${f(fore[0])} ${f(fore[1])}Q${f(fore[0] - L * 0.2)} ${f(fore[1] + L * 0.05)} ${f(root[0] - L * 0.05)} ${f(root[1] - L * 0.05)}Z`;
        const hindD = `M${f(root[0])} ${f(root[1])}Q${f(root[0] - L * 0.02)} ${f(hind[1] - L * 0.12 * k)} ${f(hind[0])} ${f(hind[1])}Q${f(hind[0] - L * 0.06)} ${f(root[1] + L * 0.05)} ${f(root[0] - L * 0.05)} ${f(root[1] + L * 0.02)}Z`;
        const out: Prim[] = [{ d: hindD, fill: col2, role: "cloth" }, { d: foreD, fill: col, role: "cloth" }];
        if (!far && k > 0.4) { let sd = ""; for (let i = 0; i < lk.spots; i++) { const u = 0.45 + i * 0.14; sd += ellD(root[0] + (fore[0] - root[0]) * u + L * 0.03, root[1] + (fore[1] - root[1]) * u, L * 0.035, L * 0.035 * Math.max(0.5, k)); } out.push({ d: sd, fill: col2 === col ? lk.dark : col2, role: "detail", ink: 0, clip: foreD }); out.push({ d: `M${f(fore[0] - L * 0.1)} ${f(fore[1])}L${f(fore[0] + L * 0.05)} ${f(fore[1] + L * 0.1)}`, stroke: lk.dark, sw: L * 0.05, role: "detail", clip: foreD }); }
        return out;
      };
      prims.push(...wing(true));
      prims.push(ellRot(C[0], C[1], L * 0.26, L * 0.05, 0, lk.dark, "body"));
      const hd: Pt = [C[0] + L * 0.27, C[1] - L * 0.02];
      prims.push(...antenna(hd, L * 0.22, lk.dark));
      prims.push({ d: ellD(hd[0], hd[1], L * 0.07, L * 0.07), fill: lk.dark, role: "body" });
      prims.push(...eye(add(hd, [L * 0.02, -L * 0.01]), L * 0.04));
      prims.push(...wing(false));
      sockets.mouth = { x: hd[0] + L * 0.07, y: hd[1] };
      sockets.head = { x: hd[0], y: hd[1] - L * 0.07 };
      break;
    }
    case "mosquito": {
      const wingA = buzz ? -1.0 : -0.4;
      prims.push(ellRot(C[0] - L * 0.05, C[1] - L * 0.15, L * 0.22, L * 0.07, wingA, lk.wingCol, "glass", { op: 0.55 }));
      let ld = "";
      for (let i = 0; i < 3; i++) { const x = C[0] - L * 0.05 + i * L * 0.08; ld += `M${f(x)} ${f(C[1] + L * 0.04)}l${f(-L * 0.12 + i * L * 0.06)} ${f(L * 0.15)}l${f(-L * 0.04)} ${f(L * 0.2)}`; }
      prims.push(stroke(ld, lk.dark, Math.max(1, L * 0.018), "detail"));
      const abD = ellD(C[0] - L * 0.22, C[1] + L * 0.04, L * 0.24, L * 0.06);
      prims.push(fill(abD, lk.main, "body"));
      let sd = ""; for (let i = 0; i < lk.stripes; i++) sd += `M${f(C[0] - L * 0.38 + i * L * 0.08)} ${f(C[1] - L * 0.1)}v${f(L * 0.3)}`;
      prims.push({ d: sd, stroke: lk.dark, sw: L * 0.025, role: "detail", clip: abD });
      prims.push({ d: ellD(C[0] + L * 0.04, C[1], L * 0.08, L * 0.07), fill: lk.main, role: "body" });
      const hd: Pt = [C[0] + L * 0.15, C[1] - L * 0.01];
      prims.push(stroke(`M${f(hd[0] + L * 0.05)} ${f(hd[1] + L * 0.02)}l${f(L * 0.2)} ${f(L * 0.08)}`, lk.dark, Math.max(1, L * 0.018), "detail"));
      prims.push(...antenna(hd, L * 0.12, lk.dark));
      prims.push({ d: ellD(hd[0], hd[1], L * 0.06, L * 0.06), fill: lk.dark, role: "body" });
      prims.push(...eye(add(hd, [L * 0.02, -L * 0.01]), L * 0.035));
      prims.push(ellRot(C[0] - L * 0.02, C[1] - L * 0.14, L * 0.2, L * 0.06, wingA + 0.15, lk.wingCol, "glass", { op: 0.6 }));
      sockets.mouth = { x: hd[0] + L * 0.25, y: hd[1] + L * 0.1 };
      sockets.head = { x: hd[0], y: hd[1] - L * 0.06 };
      break;
    }
    case "ant": {
      // tripod gait: legs 1 and 3 on one side move with leg 2 on the other
      const walk = gait === "crawl" || gait === "walk";
      let ld = "", fd = "";
      for (let i = 0; i < 6; i++) {
        const near = i >= 3, k = i % 3;
        const hip: Pt = [C[0] + L * (-0.04 + k * 0.07) + (near ? 0 : L * 0.02), C[1] + L * 0.03];
        const p = cyc(ph * 1.6 + ((k + (near ? 1 : 0)) % 2) * 0.5);
        const sx = walk ? (p < 0.5 ? L * 0.08 - L * 0.16 * (p / 0.5) : -L * 0.08 + L * 0.16 * ((p - 0.5) / 0.5)) : 0;
        const sy = walk && p >= 0.5 ? -Math.sin(((p - 0.5) / 0.5) * Math.PI) * L * 0.05 : 0;
        const foot: Pt = [hip[0] + (k - 1) * L * 0.14 + sx, sy];
        const knee: Pt = [(hip[0] + foot[0]) / 2 + (k - 1) * L * 0.03, hip[1] - L * 0.1];
        const seg = `M${f(hip[0])} ${f(hip[1])}L${f(knee[0])} ${f(knee[1])}L${f(foot[0])} ${f(foot[1])}`;
        if (near) ld += seg; else fd += seg;
      }
      prims.push(stroke(fd, darker(lk.dark, 0.2), Math.max(1, L * 0.022), "detail"));
      prims.push({ d: ellD(C[0] - L * 0.25, C[1] - L * 0.02, L * 0.17, L * 0.13), fill: lk.main, role: "body" });
      prims.push({ d: ellD(C[0] + L * 0.02, C[1], L * 0.1, L * 0.07), fill: lk.main, role: "body" });
      const hd: Pt = [C[0] + L * 0.2, C[1] - L * 0.05];
      prims.push(...antenna(add(hd, [0, -L * 0.06]), L * 0.18, lk.dark));
      prims.push({ d: ellD(hd[0], hd[1], L * 0.11, L * 0.1), fill: lk.main, role: "body" });
      prims.push(...eye(add(hd, [L * 0.04, -L * 0.02]), L * 0.05), ...mouth(add(hd, [L * 0.08, L * 0.05]), L * 0.05));
      prims.push(stroke(ld, lk.dark, Math.max(1, L * 0.025), "detail"));
      sockets.mouth = { x: hd[0] + L * 0.1, y: hd[1] + L * 0.04 };
      sockets.head = { x: hd[0], y: hd[1] - L * 0.1 };
      sockets.back = { x: C[0] - L * 0.2, y: C[1] - L * 0.15 };
      break;
    }
    case "firefly": {
      const pulse = 0.5 + 0.5 * Math.sin(ph * TAU * 0.8);
      const tail: Pt = [C[0] - L * 0.25, C[1] + L * 0.03];
      prims.push(...glowDot(tail, L * 0.1, lk.glow, 0.4 + 0.6 * pulse));
      prims.push(ellRot(C[0] - L * 0.05, C[1] - L * 0.18, L * 0.18, L * 0.08, buzz ? -0.8 : -0.3, lk.wingCol, "glass", { op: 0.55 }));
      prims.push({ d: ellD(tail[0], tail[1], L * 0.12, L * 0.1), fill: lighter(lk.glow, 0.2 + 0.3 * pulse), role: "glow", glow: true });
      prims.push(ellRot(C[0] - L * 0.04, C[1] - L * 0.02, L * 0.2, L * 0.11, -0.12, lk.main, "body"));
      const hd: Pt = [C[0] + L * 0.18, C[1] - L * 0.01];
      prims.push({ d: ellD(hd[0] - L * 0.04, hd[1] - L * 0.02, L * 0.09, L * 0.08), fill: lk.wingCol2, role: "body" });
      prims.push(...antenna(hd, L * 0.14, lk.dark));
      prims.push({ d: ellD(hd[0], hd[1], L * 0.07, L * 0.07), fill: lk.dark, role: "body" });
      prims.push(...eye(add(hd, [L * 0.02, -L * 0.01]), L * 0.04));
      sockets.mouth = { x: hd[0] + L * 0.07, y: hd[1] };
      sockets.head = { x: hd[0], y: hd[1] - L * 0.07 };
      break;
    }
  }
  sockets.tail = { x: C[0] - L * 0.45, y: C[1] };
  return { prims, under: [groundShadow(L * 0.6, walking ? 0.8 : clamp(0.35, 0, 1))], sockets, gait };
}
