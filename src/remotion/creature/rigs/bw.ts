/**
 * BW, the BIRD AND WINGED RIG (04 §4): crow, myna, doel, owl, kingfisher, hen, duck, pigeon, tuntuni and bat. A body
 * ellipse tilted on two thin legs, a neck, a round head from the face kit (an owl's face turns to the viewer), a beak,
 * a tail and two wings that fold along the body or beat. Gaits: idle, walk (a waddle or a head-bobbing strut), hop,
 * peck, perch, flap, glide and, for ducks, swim. A bat rests hanging upside down from its feet.
 */
import type { Prim } from "../../prop/types";
import { beakP, browP, eyeP, jawAngle, type FaceState } from "../face";
import { add, blob, clamp, membraneWing, cyc, darker, ellD, f, fill, groundShadow, leaf, lighter, polyD, smoothD, stroke, TAU, turn, type Pt } from "../geom";
import type { BWLook, CreatureFrame, CreatureSocket, CreatureSocketName, Gait } from "../types";

export function poseBW(lk: BWLook, seed: number, gait: Gait, t: number, face: FaceState, speed: number, phase: number): CreatureFrame {
  const R = lk.bodyR, Ry = lk.bodyRy, legL = lk.legL;
  const size = R * 2;
  const flying = gait === "flap" || gait === "glide";
  const swimming = gait === "swim";
  const hangs = lk.bat && gait === "perch";
  // a small bird beats its wings fast, a big one slowly
  const wingHz = (lk.bat ? 5 : 2.2 + 90 / Math.max(20, size)) * speed;
  const stepHz = (1.6 + 40 / Math.max(20, size)) * speed;
  const ph = t * (flying ? wingHz : stepHz) + phase;

  // ── body placement and tilt
  let lift = 0, tilt = lk.tilt, legsOut = !flying && !swimming;
  let headDrop = 0, headFwd = 0;
  if (gait === "hop") { const u = cyc(ph * 0.5); if (u < 0.45) { lift = Math.sin((u / 0.45) * Math.PI) * legL * 1.6; } }
  if (gait === "walk") { headFwd = Math.sin(ph * TAU) * R * 0.12; tilt += Math.sin(ph * TAU) * 3; }
  if (gait === "peck") { const u = cyc(ph * 0.45); const k = u < 0.18 ? Math.sin((u / 0.18) * Math.PI) : 0; tilt += 32 * k; headDrop = k; }
  if (gait === "perch") tilt -= 8;
  if (flying) tilt = lk.tilt * 0.3 + 4;
  const ta = (tilt * Math.PI) / 180;
  const bodyY = swimming ? -Ry * 0.45 + Math.sin(t * 2 + seed) * 1.2 : flying ? -(legL + Ry) + Math.sin(ph * TAU) * Ry * 0.12 : -(legL + Ry * 0.85) - lift;
  const C: Pt = [0, bodyY];
  const B = (x: number, y: number): Pt => add(C, turn([x * R, y * Ry], ta));

  const far: Prim[] = [], legs: Prim[] = [], body: Prim[] = [], near: Prim[] = [], headM: Prim[] = [];

  // ── legs: thin, bending back at the ankle, three toes forward
  if (legsOut) {
    for (const side of [0, 1]) {
      const nearLeg = side === 1;
      const hipP = B(-0.05 + side * 0.12, 0.8);
      let footX = hipP[0], footY = -lift;
      if (gait === "walk") footX += Math.sin(ph * TAU + side * Math.PI) * R * 0.35;
      if (gait === "hop" && lift > 1) footY = -lift + legL * 0.25;
      const knee: Pt = [(hipP[0] + footX) / 2 - legL * 0.18, (hipP[1] + footY) / 2];
      const col = nearLeg ? lk.legCol : darker(lk.legCol, 0.2);
      const sw = Math.max(1.6, R * 0.07);
      const toes = lk.swims
        ? fill(polyD([[footX - sw, footY], [footX + R * 0.32, footY + 0.5], [footX + R * 0.2, footY - sw * 1.6]]), col, "detail")
        : stroke(`M${f(footX - R * 0.12)} ${f(footY)}L${f(footX + R * 0.22)} ${f(footY)}M${f(footX)} ${f(footY)}L${f(footX + R * 0.16)} ${f(footY + 1.5)}`, col, sw * 0.8, "detail");
      const legM = stroke(`M${f(hipP[0])} ${f(hipP[1])}L${f(knee[0])} ${f(knee[1])}L${f(footX)} ${f(footY)}`, col, sw, "detail");
      (nearLeg ? legs : far).push(legM, toes);
    }
  }

  // ── wings: the angle a wing points (radians; −π/2 up, π back); folded, it lies along the body
  const wingAngle = (nearWing: boolean): number => {
    if (gait === "flap") { const k = 0.5 - 0.5 * Math.cos(ph * TAU + (nearWing ? 0 : 0.25)); return ((-105 - 125 * k) * Math.PI) / 180; }
    if (gait === "glide") return ((-155 + Math.sin(t * 1.3) * 4 + (nearWing ? 0 : 10)) * Math.PI) / 180;
    return Math.PI + ta - 0.18;
  };
  const wing = (nearWing: boolean): Prim[] => {
    const root = B(0.2, -0.35);
    const a = wingAngle(nearWing);
    const spread = flying;
    const len = lk.wingL * (spread ? 1 : 0.82) * (nearWing ? 1 : 0.94);
    const tip = add(root, [Math.cos(a) * len, Math.sin(a) * len]);
    const col = nearWing ? lk.wingCol : darker(lk.wingCol, 0.2);
    if (lk.wing === "membrane") return membraneWing(root, a, len, B(-0.6, 0.3), col, darker(col, 0.4), Math.max(1.5, R * 0.06));
    const w = len * (spread ? 0.24 : 0.28);
    const out: Prim[] = [leaf(root, tip, w, col, "body", { bulge: spread ? 0.4 : 0.45 })];
    if (spread) {
      // primaries: three feather fingers at the wing tip
      for (let i = 0; i < 3; i++) { const aa = a + (i - 1) * 0.16, s0 = add(root, [Math.cos(a) * len * 0.62, Math.sin(a) * len * 0.62]); out.push(leaf(s0, add(s0, [Math.cos(aa) * len * 0.5, Math.sin(aa) * len * 0.5]), len * 0.06, darker(col, 0.12), "detail")); }
    } else if (lk.mark !== lk.wingCol) out.push(leaf(lerp(root, tip, 0.45), tip, w * 0.45, lk.mark, "detail", { bulge: 0.4 }));
    return out;
  };

  // ── tail
  const T0 = B(-0.85, -0.05);
  const tailBack = Math.PI + ta;
  const tailMarks: Prim[] = [];
  const tl = lk.tailL, flick = Math.sin(t * 3 + seed) * 0.06;
  switch (lk.tail) {
    case "fan": tailMarks.push(fill(polyD([add(T0, turn([0, -Ry * 0.2], 0)), add(T0, [Math.cos(tailBack - 0.25) * tl, Math.sin(tailBack - 0.25) * tl]), add(T0, [Math.cos(tailBack + 0.2) * tl, Math.sin(tailBack + 0.2) * tl]), add(T0, [0, Ry * 0.2])]), darker(lk.main, 0.08), "body")); break;
    case "long": tailMarks.push(leaf(T0, add(T0, [Math.cos(tailBack + 0.15) * tl, Math.sin(tailBack + 0.15) * tl]), tl * 0.12, lk.dark, "body", { bulge: 0.55 })); break;
    case "cocked": { const a = tailBack + 0.9 + flick * 3; tailMarks.push(leaf(T0, add(T0, [Math.cos(a) * tl, Math.sin(a) * tl]), tl * 0.13, lk.dark, "body", { bulge: 0.6 }), leaf(add(T0, [Math.cos(a) * tl * 0.55, Math.sin(a) * tl * 0.55]), add(T0, [Math.cos(a) * tl, Math.sin(a) * tl]), tl * 0.06, lk.mark, "detail")); break; }
    case "hen": for (let i = 0; i < 3; i++) { const a = tailBack + 0.95 - i * 0.28 + flick; const tip = add(T0, [Math.cos(a) * tl * (1 - i * 0.12), Math.sin(a) * tl * (1 - i * 0.12)]); tailMarks.push(fill(smoothD([T0, add(lerp(T0, tip, 0.5), [-tl * 0.12, -tl * 0.2]), tip]) + `Q${f(lerp(T0, tip, 0.6)[0])} ${f(lerp(T0, tip, 0.6)[1] + tl * 0.05)} ${f(T0[0])} ${f(T0[1] + 4)}Z`, i === 1 ? lk.mark : lk.dark, "body")); } break;
    case "short": { const a = tailBack + 0.45 + flick; tailMarks.push(leaf(T0, add(T0, [Math.cos(a) * tl, Math.sin(a) * tl]), tl * 0.3, darker(lk.main, 0.1), "body")); break; }
    case "spade": { const tip = add(T0, [Math.cos(tailBack) * tl, Math.sin(tailBack) * tl]); tailMarks.push(stroke(`M${f(T0[0])} ${f(T0[1])}L${f(tip[0])} ${f(tip[1])}`, lk.main, R * 0.12, "body")); break; }
  }

  // ── the body
  const bodyD = blob([B(1, -0.1), B(0.6, -0.9), B(-0.2, -0.95), B(-0.95, -0.1), B(-0.3, 0.9), B(0.55, 0.8)], lk.main).d;
  body.push(fill(bodyD, lk.main, "body", { hint: { shape: "ellipse", cx: C[0], cy: C[1], w: R * 2, h: Ry * 2 } }));
  if (lk.belly !== lk.main) body.push({ d: ellD(...B(0.35, 0.6), R * 0.75, Ry * 0.6), fill: lk.belly, role: "detail", ink: 0, clip: bodyD });
  if (lk.neckBand) body.push({ d: ellD(...B(0.75, -0.45), R * 0.32, Ry * 0.42), fill: lk.neckBand, role: "detail", ink: 0, clip: bodyD, op: 0.85 });
  if (swimming) body.push(stroke(`M${f(-R * 1.2)} 0Q${f(-R * 0.6)} -3 0 0T${f(R * 1.2)} 0`, "#ffffff", Math.max(2, R * 0.08), "detail", { op: 0.7 }));

  // ── head (on its neck), its face and beak
  const neckTop = B(0.72 + headFwd / R, -0.65);
  let Hc: Pt = add(neckTop, [R * 0.15 + headFwd, -lk.neckL - lk.headR * 0.55]);
  if (headDrop > 0) Hc = lerp(Hc, [R * 1.25, -lk.headR * 1.1 - (swimming ? 0 : 0)], headDrop * 0.9);
  if (lk.neckL > 3 || headDrop > 0) headM.push(fill(`M${f(B(0.55, -0.85)[0])} ${f(B(0.55, -0.85)[1])}L${f(Hc[0] - lk.headR * 0.55)} ${f(Hc[1])}L${f(Hc[0] + lk.headR * 0.3)} ${f(Hc[1] + lk.headR * 0.6)}L${f(B(0.95, -0.2)[0])} ${f(B(0.95, -0.2)[1])}Z`, lk.head, "body"));
  const hr = lk.headR;
  const look = headDrop > 0.3 ? 0.6 : 0.05 + Math.sin(t * 0.8 + seed) * 0.05;
  if (lk.crest === "comb") headM.push(fill(smoothD([add(Hc, [-hr * 0.5, -hr * 0.7]), add(Hc, [-hr * 0.35, -hr * 1.45]), add(Hc, [-hr * 0.05, -hr * 1.05]), add(Hc, [hr * 0.15, -hr * 1.55]), add(Hc, [hr * 0.4, -hr * 1.0]), add(Hc, [hr * 0.6, -hr * 1.3]), add(Hc, [hr * 0.65, -hr * 0.65])]) + "Z", "#d83a2e", "body"));
  if (lk.crest === "tuft") headM.push(leaf(add(Hc, [-hr * 0.2, -hr * 0.7]), add(Hc, [-hr * 0.9, -hr * 1.6]), hr * 0.22, lk.head, "body"));
  if (lk.crest === "ears") for (const s of [-1, 1]) headM.push(fill(polyD([add(Hc, [s * hr * 0.15 - hr * 0.35, -hr * 0.6]), add(Hc, [s * hr * 0.35 - hr * 0.25, -hr * 1.75]), add(Hc, [s * hr * 0.15 + hr * 0.15, -hr * 0.75])]), s < 0 ? darker(lk.head, 0.2) : lk.head, "body"));
  const open = jawAngle(face.talk, face.shape, 1);
  const eerie = face.spooky > 0.55;
  if (lk.front) {
    // an owl: a face disc turned to us, two big forward eyes, a small hooked beak between them
    headM.push({ d: ellD(Hc[0], Hc[1], hr * 1.08, hr), fill: lk.head, role: "body" });
    headM.push({ d: ellD(Hc[0] - hr * 0.42, Hc[1] - hr * 0.05, hr * 0.5, hr * 0.52), fill: lk.belly, role: "detail", ink: 0.4 });
    headM.push({ d: ellD(Hc[0] + hr * 0.42, Hc[1] - hr * 0.05, hr * 0.5, hr * 0.52), fill: lk.belly, role: "detail", ink: 0.4 });
    for (const s of [-1, 1]) headM.push(...eyeP([Hc[0] + s * hr * 0.42, Hc[1] - hr * 0.05], hr * 0.3, eerie ? "glow" : lk.eye, { open: face.blink, look: [0.1, 0], col: lk.eyeCol, mood: face.mood, skin: lk.head }));
    headM.push(fill(polyD([[Hc[0] - hr * 0.13, Hc[1] + hr * 0.2], [Hc[0] + hr * 0.13, Hc[1] + hr * 0.2], [Hc[0], Hc[1] + hr * (0.6 + open * 0.2)]]), lk.beakCol, "detail"));
    if (open > 0.1) headM.push({ d: ellD(Hc[0], Hc[1] + hr * 0.45, hr * 0.1, hr * 0.12 * open), fill: "#5a1e24", role: "detail", ink: 0 });
  } else {
    headM.push({ d: ellD(Hc[0], Hc[1], hr, hr * 0.95), fill: lk.head, role: "body", hint: { shape: "ellipse", cx: Hc[0], cy: Hc[1], w: hr * 2, h: hr * 1.9 } });
    const beakBase: Pt = add(Hc, [hr * 0.78, hr * 0.12]);
    const ba = headDrop * 0.9 + 0.08 + look * 0.4;
    if (lk.beak === "none") {
      // a bat's small muzzle and mouth
      headM.push({ d: ellD(Hc[0] + hr * 0.75, Hc[1] + hr * 0.2, hr * 0.38, hr * 0.28), fill: lighter(lk.head, 0.1), role: "detail" });
      if (open > 0.05) headM.push({ d: ellD(Hc[0] + hr * 0.82, Hc[1] + hr * 0.45, hr * 0.2, hr * 0.1 + hr * 0.18 * open), fill: "#5a1e24", role: "detail", ink: 0.4 });
      else headM.push(stroke(`M${f(Hc[0] + hr * 0.6)} ${f(Hc[1] + hr * 0.42)}q${f(hr * 0.2)} ${f(hr * 0.12)} ${f(hr * 0.45)} 0`, "#2a1a1a", Math.max(1.2, hr * 0.08), "detail"));
    } else headM.push(...beakP(beakBase, lk.beakL, lk.beak, ba, open, lk.beakCol));
    if (lk.wattle) headM.push({ d: ellD(Hc[0] + hr * 0.7, Hc[1] + hr * 0.85, hr * 0.18, hr * 0.3), fill: "#d83a2e", role: "detail" });
    if (lk.mark !== lk.head && lk.beak === "cone" && lk.mark !== lk.wingCol) headM.push({ d: ellD(Hc[0] + hr * 0.3, Hc[1] - hr * 0.1, hr * 0.38, hr * 0.32), fill: lk.mark, role: "detail", ink: 0, clip: ellD(Hc[0], Hc[1], hr, hr * 0.95) });
    const ec: Pt = add(Hc, [hr * 0.3, -hr * 0.2]);
    headM.push(...eyeP(ec, hr * (lk.young ? 0.34 : 0.27), eerie ? "glow" : lk.eye, { open: face.blink, look: [0.5, headDrop * 0.6], col: lk.eyeCol, mood: face.mood, skin: lk.head }));
    const br = browP(ec, hr * 0.27, face.mood, darker(lk.head, 0.6));
    if (br) headM.push(br);
  }

  const prims: Prim[] = [...wing(false), ...far, ...tailMarks, ...legs, ...body, ...headM, ...wing(true), ...near];
  const sockets: Partial<Record<CreatureSocketName, CreatureSocket>> = {
    feet: { x: 0, y: 0 },
    back: { x: B(-0.1, -1)[0], y: B(-0.1, -1)[1] },
    head: { x: Hc[0], y: Hc[1] - hr },
    mouth: { x: Hc[0] + hr * 0.8 + (lk.front ? -hr * 0.8 : lk.beakL), y: Hc[1] + hr * (lk.front ? 0.5 : 0.15) },
    hold: { x: C[0], y: C[1] },
    tail: { x: T0[0] - lk.tailL, y: T0[1] },
    lap: { x: C[0], y: C[1] + Ry },
  };
  const under = swimming ? [] : flying ? [groundShadow(R * 1.4, 0.4)] : [groundShadow(R * 1.8, clamp(1 - lift / (legL * 3 + 1), 0.4, 1))];
  return { prims, under, sockets, gait, ...(hangs ? { tf: "scale(1 -1)" } : {}) };
}
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
// keep the shared helpers referenced for tree-shaking tools that flag unused imports
