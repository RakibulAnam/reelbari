/**
 * GH, the GHOST PACK (04 §2.1; MASTER §2.3): ORIGINAL designs of four Bangla ghost TYPES, comic first. They follow
 * the folk types' readable traits, never any film's or show's character:
 *   - sheet: the plain sheet ghost (a dome, a wavy hem, two eye holes);
 *   - tree: a long-necked tree ghost: a tall wispy figure with no feet, long dangling arms, a neck that stretches and a
 *     small head with long dark hair. No sari, no bangles, no sindoor: no community's or faith's markers (rule 9);
 *   - fish: a fish-loving ghost: a skinny, hunched, greenish figure with a big grin and two buck teeth, clutching a fish;
 *   - wisp: will-o'-the-wisp marsh lights (aleya): a few glowing orbs drifting.
 * Horror limits by tone (A16b, rule 22): `spooky` 0 is friendly (round eyes, a blush, a smile); up to 1 gives hollow
 * glowing eyes, ragged edges and a dark open mouth, and nothing more: no blood, no wounds, no gore at any setting.
 */
import type { Prim } from "../../prop/types";
import { browP, eyeP, glowDot, jawAngle, teethP, type FaceState } from "../face";
import { add, blob, clamp, darker, ellD, f, fill, fillLimb, groundShadow, leaf, lighter, mix, smoothD, stroke, TAU, type Pt } from "../geom";
import type { CreatureFrame, CreatureSocket, CreatureSocketName, Gait, GHLook } from "../types";

export function poseGH(lk: GHLook, seed: number, gait: Gait, t: number, face: FaceState, speed: number, phase: number): CreatureFrame {
  const s = face.spooky;
  const ph = t * speed + phase;
  const prims: Prim[] = [];
  const float = Math.sin(ph * TAU * 0.45) * lk.h * 0.03;
  const sway = Math.sin(ph * TAU * 0.3 + seed) * 0.05 + (gait === "drift" ? 0.08 : 0);
  const op = 0.94 - s * 0.14;
  const talk = jawAngle(face.talk, face.shape, 1);
  const mood = face.mood;
  const sockets: Partial<Record<CreatureSocketName, CreatureSocket>> = { feet: { x: 0, y: 0 } };
  // eyes: friendly round eyes with a shine, or hollow glowing ones when the tone allows
  const eyes = (c: Pt, r: number, gap: number): Prim[] => {
    const out: Prim[] = [];
    for (const k of [-1, 1]) {
      const p: Pt = [c[0] + k * gap + gap * 0.25, c[1]];
      if (s > 0.55) { out.push({ d: ellD(p[0], p[1], r * 2.2, r * 2.4), fill: lk.glow, op: 0.12, role: "glow", glow: true, ink: 0 }); out.push(...eyeP(p, r * 1.25, "hollow", { open: face.blink, look: [0.4, 0], col: lk.glow, mood })); }
      else { out.push({ d: ellD(p[0], p[1], r * 0.8, r * 1.1 * Math.max(0.15, face.blink)), fill: "#1d1b2e", role: "detail", ink: 0 }); if (face.blink > 0.3) out.push({ d: ellD(p[0] + r * 0.25, p[1] - r * 0.4, r * 0.28, r * 0.28), fill: "#ffffff", role: "detail", ink: 0 }); }
    }
    const br = browP([c[0] - gap + gap * 0.25, c[1]], r * 0.9, mood, "#1d1b2e", -1), br2 = browP([c[0] + gap + gap * 0.25, c[1]], r * 0.9, mood, "#1d1b2e", 1);
    if (br) out.push(br); if (br2) out.push(br2);
    if (s < 0.35) for (const k of [-1, 1]) out.push({ d: ellD(c[0] + k * gap * 1.7 + gap * 0.25, c[1] + r * 1.3, r * 0.55, r * 0.3), fill: "#f2a0b0", role: "detail", ink: 0, op: 0.6 });
    return out;
  };
  const mouthM = (c: Pt, w: number): Prim[] => {
    if (talk > 0.05 || s > 0.7) { const o = Math.max(talk, s > 0.7 ? 0.5 : 0); return [{ d: ellD(c[0], c[1], w * (0.35 + o * 0.1), w * (0.15 + o * 0.45)), fill: "#2a1a2a", role: "detail", ink: 0.5 }]; }
    if (mood === "sad" || mood === "scared") return [stroke(`M${f(c[0] - w * 0.35)} ${f(c[1] + w * 0.15)}q${f(w * 0.35)} ${f(-w * 0.3)} ${f(w * 0.7)} 0`, "#1d1b2e", Math.max(2, w * 0.1), "detail")];
    return [stroke(`M${f(c[0] - w * 0.4)} ${f(c[1] - w * 0.05)}q${f(w * 0.4)} ${f(w * 0.45)} ${f(w * 0.8)} 0`, "#1d1b2e", Math.max(2, w * 0.1), "detail")];
  };
  const hem = (x0: number, x1: number, y: number, n: number, amp: number): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x0 + (x1 - x0) * u, y + Math.sin(u * TAU * 1.5 + ph * TAU * 0.9) * amp + (i % 2 ? amp * (0.6 + lk.ragged) : 0)] as Pt; });

  switch (lk.form) {
    case "sheet": {
      const H = lk.h, W = lk.w, base = -H * 0.12 + float;
      const top: Pt = [Math.sin(sway) * H * 0.1, base - H];
      const left = hem(-W / 2 - W * 0.06, W / 2 + W * 0.06, base, 6, H * 0.04);
      const body = smoothD([[W / 2 + W * 0.05, base], [W / 2, base - H * 0.55], add(top, [W * 0.3, H * 0.05]), top, add(top, [-W * 0.3, H * 0.05]), [-W / 2, base - H * 0.55], [-W / 2 - W * 0.05, base]]) + smoothD(left, false) + "Z";
      const col = mix(lk.main, "#8fa4cc", s * 0.6);
      if (s > 0.55) prims.push({ d: ellD(0, base - H * 0.5, W * 0.8, H * 0.65), fill: lk.glow, op: 0.1 * s, role: "glow", glow: true, ink: 0 });
      // little arms: bumps that wave
      const wave = Math.sin(ph * TAU * 0.8) * 0.3;
      prims.push(leaf([-W * 0.42, base - H * 0.5], [-W * 0.78, base - H * (0.6 + wave * 0.2)], H * 0.07, darker(col, 0.06), "body", { op }));
      prims.push(fill(body, col, "cloth", { op, hint: { shape: "sheet", cx: 0, cy: base - H / 2, w: W, h: H } }));
      prims.push({ d: smoothD([[W * 0.2, base - H * 0.85], [W * 0.38, base - H * 0.5], [W * 0.3, base - H * 0.1]]), stroke: lighter(col, 0.5), sw: W * 0.05, role: "detail", op: 0.5, clip: body });
      prims.push(leaf([W * 0.42, base - H * 0.5], [W * 0.78, base - H * (0.62 - wave * 0.2)], H * 0.07, col, "body", { op }));
      const fc: Pt = [top[0] * 0.6, base - H * 0.62];
      prims.push(...eyes(fc, W * 0.08, W * 0.17), ...mouthM([fc[0] + W * 0.05, fc[1] + W * 0.25], W * 0.22));
      sockets.head = { x: top[0], y: top[1] }; sockets.mouth = { x: fc[0], y: fc[1] + W * 0.25 }; sockets.hold = { x: 0, y: base - H * 0.5 };
      break;
    }
    case "tree": {
      // tall and wispy: a gown-like body flaring to a curled, footless hem; a long neck that stretches; long arms;
      // a round face framed by long dark hair falling behind the shoulders
      const H = lk.h, W = lk.w;
      const stretch = gait === "stretch" ? 1 + (0.5 + 0.5 * Math.sin(ph * TAU * 0.35)) * 0.7 : 1;
      const base = -H * 0.05 + float;
      const shoulder: Pt = [Math.sin(sway) * W * 0.12, base - H * 0.62];
      const col = mix(lk.main, "#8fa4bc", s * 0.6);
      const swirl = Math.sin(ph * TAU * 0.6) * W * 0.12;
      const hemPts = hem(W * 0.55, -W * 0.45, base - H * 0.04, 5, H * 0.025);
      const bodyD = smoothD([add(shoulder, [-W * 0.3, 0]), add(shoulder, [-W * 0.36, H * 0.25]), [-W * 0.5 + swirl, base - H * 0.1], ...hemPts.slice(1, -1).reverse(), [W * 0.5 + swirl, base - H * 0.08], add(shoulder, [W * 0.36, H * 0.25]), add(shoulder, [W * 0.3, 0])]) + "Z";
      const neckTop: Pt = add(shoulder, [W * 0.06 + Math.sin(ph * TAU * 0.4) * W * 0.06, -lk.neckL * stretch]);
      const hr = W * 0.3;
      const headC: Pt = add(neckTop, [0, -hr * 0.75]);
      if (s > 0.55) prims.push({ d: ellD(0, base - H * 0.5, W * 1.1, H * 0.6), fill: lk.glow, op: 0.08 * s, role: "glow", glow: true, ink: 0 });
      // hair behind: from the crown down past the shoulders, swaying
      const hs = Math.sin(ph * TAU * 0.5) * W * 0.06;
      prims.push(fill(smoothD([add(headC, [-hr * 0.2, -hr * 1.08]), add(headC, [-hr * 1.15, -hr * 0.3]), add(headC, [-hr * 1.25, hr * 1.2]), add(shoulder, [-W * 0.42 + hs, H * 0.2]), add(shoulder, [-W * 0.1 + hs, H * 0.16]), add(shoulder, [W * 0.3 + hs, H * 0.18]), add(headC, [hr * 1.2, hr * 1.1]), add(headC, [hr * 1.1, -hr * 0.4])]) + "Z", lk.hair, "body"));
      // far arm, body, near arm
      const arm = (k: -1 | 1): Prim[] => {
        const sh = add(shoulder, [k * W * 0.27, H * 0.03]);
        const reach = gait === "stretch" && k > 0 ? 1.1 : 0;
        const a0 = Math.PI / 2 - k * 0.18 + Math.sin(ph * TAU * 0.35 + k) * 0.12 - reach;
        const el = add(sh, [Math.cos(a0) * H * 0.2, Math.sin(a0) * H * 0.2]);
        const hand = add(el, [Math.cos(a0 - k * 0.2) * H * 0.2, Math.sin(a0 - k * 0.2) * H * 0.2]);
        const c2 = k < 0 ? darker(col, 0.1) : col;
        return [fillLimb([sh, el, hand], [W * 0.13, W * 0.1, W * 0.085], c2, "body", { op }), stroke(`M${f(hand[0])} ${f(hand[1])}l${f(-W * 0.05)} ${f(W * 0.13)}M${f(hand[0])} ${f(hand[1])}l${f(W * 0.01)} ${f(W * 0.15)}M${f(hand[0])} ${f(hand[1])}l${f(W * 0.07)} ${f(W * 0.11)}`, c2, W * 0.04, "detail", { op })];
      };
      prims.push(...arm(-1));
      prims.push(fill(bodyD, col, "cloth", { op, hint: { shape: "sheet", cx: 0, cy: base - H * 0.3, w: W, h: H * 0.6 } }));
      prims.push({ d: smoothD([add(shoulder, [W * 0.12, H * 0.1]), [W * 0.18 + swirl * 0.5, base - H * 0.25], [W * 0.1 + swirl, base - H * 0.08]]), stroke: lighter(col, 0.5), sw: W * 0.05, role: "detail", op: 0.5, clip: bodyD });
      prims.push(fillLimb([add(shoulder, [0, W * 0.05]), lerp(shoulder, neckTop, 0.5), neckTop], [W * 0.2, W * 0.13, W * 0.13], col, "body", { op }));
      prims.push(...arm(1));
      prims.push({ d: ellD(headC[0], headC[1], hr, hr * 1.1), fill: col, role: "body", op });
      // a fringe over the forehead (lower over the eyes when eerie)
      const fr = 0.3 + s * 0.45;
      prims.push(fill(smoothD([add(headC, [-hr * 1.08, hr * 0.2]), add(headC, [-hr * 0.95, -hr * 0.85]), add(headC, [hr * 0.1, -hr * 1.2]), add(headC, [hr * 1.0, -hr * 0.6]), add(headC, [hr * 1.08, hr * 0.15]), add(headC, [hr * 0.75, -hr * (0.55 - fr)]), add(headC, [hr * 0.1, -hr * (0.7 - fr * 0.9)]), add(headC, [-hr * 0.6, -hr * (0.55 - fr)])]) + "Z", lk.hair, "body"));
      const fc: Pt = add(headC, [hr * 0.02, hr * 0.2]);
      prims.push(...eyes(fc, hr * 0.17, hr * 0.34), ...mouthM(add(fc, [hr * 0.08, hr * 0.5]), hr * 0.55));
      sockets.head = { x: headC[0], y: headC[1] - hr }; sockets.mouth = { x: fc[0], y: fc[1] + hr * 0.5 }; sockets.hold = { x: shoulder[0], y: shoulder[1] + H * 0.2 };
      break;
    }
    case "fish": {
      // hunched and skinny, a big grin, two blunt buck teeth, a fish held up to its mouth
      const H = lk.h, W = lk.w, base = -H * 0.06 + float;
      const col = mix(lk.main, "#8aa098", s * 0.35);
      const hunch: Pt = [Math.sin(sway) * W * 0.15, base - H * 0.62];
      const bodyD = smoothD([add(hunch, [-W * 0.4, -H * 0.08]), add(hunch, [-W * 0.42, H * 0.25]), [-W * 0.3 + Math.sin(ph * TAU * 0.6) * W * 0.1, base], [W * 0.05, base - H * 0.15], add(hunch, [W * 0.32, H * 0.2]), add(hunch, [W * 0.3, -H * 0.12])]) + "Z";
      prims.push(fill(bodyD, col, "cloth", { op, hint: { shape: "sheet", cx: 0, cy: base - H * 0.4, w: W, h: H * 0.7 } }));
      // ribs as three soft lines (cartoon thinness, not bones)
      prims.push({ d: `M${f(hunch[0] - W * 0.2)} ${f(hunch[1] + H * 0.08)}q${f(W * 0.2)} ${f(H * 0.03)} ${f(W * 0.4)} 0M${f(hunch[0] - W * 0.2)} ${f(hunch[1] + H * 0.14)}q${f(W * 0.2)} ${f(H * 0.03)} ${f(W * 0.38)} 0`, stroke: darker(col, 0.2), sw: W * 0.025, role: "detail", op: 0.5, clip: bodyD });
      const hr = W * 0.32;
      const headC: Pt = add(hunch, [W * 0.25, -H * 0.12]);
      prims.push({ d: ellD(headC[0], headC[1], hr * 1.05, hr), fill: col, role: "body", op });
      prims.push(fill(smoothD([add(headC, [-hr, -hr * 0.1]), add(headC, [-hr * 0.6, -hr * 1.15]), add(headC, [hr * 0.1, -hr * 0.9]), add(headC, [hr * 0.55, -hr * 1.2]), add(headC, [hr * 0.7, -hr * 0.7])]) + `L${f(headC[0] - hr * 0.2)} ${f(headC[1] - hr * 0.6)}Z`, lk.hair, "body"));
      // a long nose
      prims.push({ d: ellD(headC[0] + hr * 0.95, headC[1] + hr * 0.12, hr * 0.3, hr * 0.24), fill: darker(col, 0.06), role: "body", op });
      const fc: Pt = add(headC, [hr * 0.1, -hr * 0.2]);
      prims.push(...eyes(fc, hr * 0.2, hr * 0.32));
      // grin with two blunt teeth (or an open mouth when talking)
      const mc: Pt = add(headC, [hr * 0.35, hr * 0.5]);
      if (talk > 0.05) prims.push(...mouthM(mc, hr * 0.8));
      else {
        prims.push(fill(`M${f(mc[0] - hr * 0.5)} ${f(mc[1] - hr * 0.1)}Q${f(mc[0])} ${f(mc[1] + hr * 0.4)} ${f(mc[0] + hr * 0.5)} ${f(mc[1] - hr * 0.15)}Q${f(mc[0])} ${f(mc[1] + hr * 0.1)} ${f(mc[0] - hr * 0.5)} ${f(mc[1] - hr * 0.1)}Z`, "#2a1a2a", "detail", { ink: 0.5 }));
        const tt = teethP([mc[0] - hr * 0.15, mc[1] - hr * 0.02], [mc[0] + hr * 0.2, mc[1] - hr * 0.02], 2, hr * 0.13, 1);
        if (tt) prims.push(tt);
      }
      // the fish in its hand, held up near its mouth, wiggling
      const hand: Pt = add(headC, [hr * 1.2, hr * 1.4 + Math.sin(ph * TAU) * 4]);
      prims.push(fillLimb([add(hunch, [W * 0.25, H * 0.05]), add(hunch, [W * 0.55, H * 0.12]), hand], [W * 0.09, W * 0.07, W * 0.06], col, "body", { op }));
      // the fish, held by the middle, head up toward the mouth, its tail wagging
      const fl = W * 0.75, wig = Math.sin(ph * TAU * 2) * 0.25;
      const fa = -0.55, fx = (u: number, v: number): Pt => add(hand, [Math.cos(fa) * u - Math.sin(fa) * v, Math.sin(fa) * u + Math.cos(fa) * v]);
      prims.push(fill(`M${f(fx(-fl * 0.42, 0)[0])} ${f(fx(-fl * 0.42, 0)[1])}L${f(fx(-fl * 0.62, -fl * (0.16 + wig * 0.1))[0])} ${f(fx(-fl * 0.62, -fl * (0.16 + wig * 0.1))[1])}L${f(fx(-fl * 0.6, fl * (0.16 - wig * 0.1))[0])} ${f(fx(-fl * 0.6, fl * (0.16 - wig * 0.1))[1])}Z`, "#9aa8b8", "body"));
      prims.push(fill(smoothD([fx(-fl * 0.45, 0), fx(-fl * 0.05, -fl * 0.17), fx(fl * 0.45, 0), fx(-fl * 0.05, fl * 0.15)]) + "Z", "#c9d2dc", "body"));
      prims.push({ d: ellD(...fx(fl * 0.3, -fl * 0.03), fl * 0.035, fl * 0.035), fill: "#1d1b2e", role: "detail", ink: 0 });
      prims.push({ d: ellD(hand[0], hand[1], W * 0.06, W * 0.05), fill: col, role: "body" });
      sockets.head = { x: headC[0], y: headC[1] - hr }; sockets.mouth = { x: mc[0], y: mc[1] }; sockets.hold = { x: hunch[0], y: hunch[1] + H * 0.2 };
      break;
    }
    case "wisp": {
      // marsh lights: orbs drifting on their own slow loops, pulsing
      for (let i = 0; i < lk.count; i++) {
        const a = ph * (0.15 + 0.05 * i) * TAU + i * 2.1 + seed % 7;
        const c: Pt = [Math.cos(a) * lk.w * (0.25 + 0.12 * i) + (i - lk.count / 2) * lk.w * 0.25, -lk.h * (0.45 + 0.12 * Math.sin(a * 1.3 + i)) + float];
        const pulse = 0.55 + 0.45 * Math.sin(ph * TAU * 0.7 + i * 1.3);
        prims.push(...glowDot(c, lk.w * (0.075 + 0.02 * (i % 2)), i % 2 ? lk.glow : lk.main, pulse));
        if (i === 0) sockets.head = { x: c[0], y: c[1] };
      }
      sockets.hold = { x: 0, y: -lk.h * 0.45 };
      break;
    }
  }
  return { prims, under: lk.form === "wisp" ? [] : [groundShadow(lk.w * 0.9, clamp(0.55 - s * 0.2, 0.2, 1))], sockets, gait };
}
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
void blob;
