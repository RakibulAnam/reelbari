import { add, at, clamp, cross, mix, mul, unit, way, type P3 } from "./math";
import { lookIn, sculptIn } from "./build/faces";
import type { Frame } from "./solve";

/**
 * The face of a frame as marks on the head's own surface, in body space: a style may draw them as they are (project
 * each point, or make a thin shape of it) or make its own eyes and mouth from `frame.body.face` and `frame.face`.
 * A mark whose `n` points away from the viewer is not to be drawn.
 */
export type Mark = { id: string; what: "white" | "pupil" | "glint" | "lid" | "brow" | "mouth" | "teeth" | "tongue" | "visor" | "tear"; pts: P3[]; closed: boolean; /** a line's thickness, body units */ w?: number; color: string; n: P3; c: P3 };
export function faceMarks(f: Frame): Mark[] {
  const b = f.body, r = b.recipe, H = f.bones.head, S = f.face, out: Mark[] = [], h = b.head.h, ink = "#1d1513", onDark = "#f3ece0";
  const lum = (c: string) => { const v = parseInt(c.slice(1), 16); return (0.3 * (v >> 16) + 0.59 * ((v >> 8) & 255) + 0.11 * (v & 255)) / 255; }, dark = lum(r.colors.skin) < 0.2, lineCol = dark ? onDark : ink, K = lookIn(r.build), real = !!K && K.real > 0.8, small = K?.age === "child" || K?.age === "toddler";
  const toward = (a: string, c: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(c.slice(i, i + 2), 16), k)).toString(16).padStart(2, "0")).join("")}`;
  const base = (p: P3, n0: P3) => { const n = unit(way(H, n0)), up = unit(way(H, [0, 1, 0])), x = unit(cross(up, n)), y = cross(n, x), c = at(H, p); return { c, n, on: (u: number, v: number, o = 0): P3 => add(c, add(add(mul(x, u), mul(y, v)), mul(n, o))) }; };
  const oval = (q: ReturnType<typeof base>, rx: number, ry: number, o: number, dx = 0, dy = 0, from = 0, to = 1): P3[] => Array.from({ length: 22 }, (_, i) => { const a = mix(from, to, i / (to - from >= 1 ? 22 : 21)) * Math.PI * 2; return q.on(dx + Math.cos(a) * rx, dy + Math.sin(a) * ry, o); });
  const kind = r.face.eyes.kind, col = r.face.eyes.color;
  // a spirit looks out of them: they burn in one colour, with no pupil
  const haunt = r.state?.find((q) => q.startsWith("possessed:"))?.slice(10);
  // the lines of many years: across the forehead, and out from the corner of each eye
  if ((r.state?.includes("older") || (real && K.age === "old")) && b.face.eyes.length) {
    const es = b.face.eyes, m = es[0], mid: P3 = [0, m.at[1], m.at[2]], q = base(es.length > 1 ? mid : m.at, [0, 0, 1]), g = Math.max(...es.map((e) => Math.abs(e.at[0]))) || m.r, line = (id: string, z: typeof q, pts: [number, number][]) => out.push({ id, what: "lid", pts: pts.map(([u, v]) => z.on(u, v, 0.03 * h)), closed: false, w: 0.022 * h, color: real ? toward(r.colors.skin, lineCol, 0.5) : lineCol, n: z.n, c: z.c });
    const aged = !r.state?.includes("older"); // (old by nature: a line on the brow and one under each eye are enough)
    for (const [i, v] of (aged ? [3.4] : [2.1, 2.7]).entries()) line(`wr${i}`, q, [-1, -0.4, 0.3, 1].map((u) => [u * g * (0.95 - i * 0.2), m.r * v + Math.cos(u * 2) * m.r * 0.18]));
    for (const e of es) { const z = base(e.at, e.n), d = Math.sign(e.at[0]) || 1; if (!aged) for (const v of [-0.55, 0, 0.55]) line(`cf${e.side}${v}`, z, [[d * e.r * 1.35, v * e.r * 0.5], [d * e.r * 1.95, v * e.r * 1.1]]); line(`bg${e.side}`, z, [-0.8, 0, 0.8].map((u) => [u * e.r, -e.r * (1.5 - Math.abs(u) * 0.3)])); }
  }
  // from the wings of the nose down past the corners of the mouth
  if (real && K.age === "old" && r.face.beard.kind === "none") for (const s of [-1, 1]) { const y0 = b.face.nose[1] - 0.02 * h, y1 = b.face.mouth.at[1] - 0.04 * h, on3 = (x: number, y: number): P3 => [x * h, y, b.front(x * h, y) + 0.012 * h], pts = [on3(s * 0.19, y0), on3(s * 0.27, mix(y0, y1, 0.55)), on3(s * 0.31, y1)]; out.push({ id: `cheek${s}`, what: "lid", pts: pts.map((p) => at(H, p)), closed: false, w: 0.022 * h, color: toward(r.colors.skin, lineCol, 0.45), n: unit(way(H, [s * 0.45, 0, 1])), c: at(H, pts[1]) }); }
  for (const e of b.face.eyes) {
    if (haunt && kind !== "visor") { const q = base(e.at, e.n), R = e.r * Math.max(1, S.wide) * (kind === "dot" || kind === "button" ? 1.7 : 1); out.push({ id: `eye${e.side}`, what: "visor", pts: oval(q, R * 1.06, R * 0.96, 0.014 * h), closed: true, color: haunt, n: q.n, c: q.c }); continue; }
    const q0 = base(e.at, e.n), R = e.r * S.wide, id = `eye${e.side}`, lid = K && S.wide < 1.1 ? Math.max(S.lid, K.fold * (K.age === "old" ? 0.24 : small ? 0 : 0.1) * K.real) : S.lid;
    // (nobody's eyes lie quite level: the outer corner a little higher or lower)
    const lean = K && e.side ? (K.tilt * K.real * e.side * Math.PI) / 180 : 0, q = lean ? { ...q0, on: (u: number, v: number, o = 0) => q0.on(u * Math.cos(lean) - v * Math.sin(lean), u * Math.sin(lean) + v * Math.cos(lean), o) } : q0;
    if (kind === "visor") { const w = b.head.rx * 0.72; const face = (x: number, y: number) => at(H, [x, e.at[1] + y, b.front(x, e.at[1]) + 0.02 * h]); out.push({ id, what: "visor", pts: Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return face(Math.cos(a) * w, Math.sin(a) * e.r * 0.8 * (1 - lid * 0.8)); }), closed: true, color: col === "#241a16" ? "#ffcf3a" : col, n: q.n, c: q.c }); continue; }
    if (S.tears > 0.3 && b.face.eyes.length > 1) { const x = Math.sign(e.at[0]) * R * 0.25, y = -R * 1.05; out.push({ id: `tear${e.side}`, what: "tear", pts: Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2, d = Math.sin(a); return q0.on(x + Math.cos(a) * R * 0.3 * (d > 0 ? 1 - d * 0.75 : 1), y - R * 0.55 + d * R * (d > 0 ? 0.85 : 0.42), 0.03 * h); }), closed: true, color: "#8fc8f0", n: q0.n, c: q0.c }); }
    if (S.arch > 0.5) { out.push({ id: `${id}l`, what: "lid", pts: [-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((u) => q.on(u * R * 1.15, (Math.cos(u * 1.5) * 0.85 - 0.35) * R, 0.02 * h)), closed: false, w: 0.06 * h, color: lineCol, n: q.n, c: q.c }); continue; }
    if (kind === "dot" || kind === "button") { if (lid > 0.85) out.push({ id, what: "lid", pts: [-1, -0.5, 0, 0.5, 1].map((u) => q.on(u * R * 1.1, -Math.cos(u * 1.4) * R * 0.3, 0.01 * h)), closed: false, w: 0.045 * h, color: lineCol, n: q.n, c: q.c }); else { out.push({ id, what: "pupil", pts: oval(q, R, R * (1 - lid * 0.55), 0.01 * h, S.look[0] * R * 0.3, S.look[1] * R * 0.3), closed: true, color: dark ? onDark : col, n: q.n, c: q.c }); if (kind === "button") out.push({ id: `${id}g`, what: "glint", pts: oval(q, R * 0.3, R * 0.3, 0.02 * h, R * 0.3, R * 0.35), closed: true, color: "#fff", n: q.n, c: q.c }); } continue; }
    const ry = R * (kind === "oval" ? 1.3 : kind === "almond" ? 0.72 * (real ? K.open : 1) : 1), rx = R * (kind === "oval" ? 0.86 : kind === "almond" ? 1.18 : 1);
    if (lid > 0.9) { out.push({ id: `${id}l`, what: "lid", pts: [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => q.on(u * rx, -Math.cos(u * 1.4) * ry * 0.35, 0.02 * h)), closed: false, w: 0.045 * h, color: lineCol, n: q.n, c: q.c }); continue; }
    out.push({ id, what: "white", pts: oval(q, rx, ry, 0.012 * h), closed: true, color: /\bglow(?:ing|s)? \w*\s?eyes?\b|\beyes? (?:that )?glow|চোখ জ্বল/i.test(r.says) ? "#ffe04d" : "#fffaf0", n: q.n, c: q.c });
    const pr = R * (S.wide > 1.2 ? 0.34 : 0.5), lx = S.look[0] * (rx - pr) * 0.8, ly = clamp(S.look[1] * (ry - pr) * 0.8 - lid * ry * 0.35, -(ry - pr), ry - pr);
    out.push({ id: `${id}p`, what: "pupil", pts: oval(q, pr, pr, 0.02 * h, lx, ly), closed: true, color: col, n: q.n, c: q.c });
    out.push({ id: `${id}g`, what: "glint", pts: oval(q, pr * 0.32, pr * 0.32, 0.026 * h, lx + pr * 0.35, ly + pr * 0.4), closed: true, color: "#ffffff", n: q.n, c: q.c });
    if (lid > 0.03) { // the lid comes down over the top of the eye
      const y0 = mix(1, -1, lid), a0 = Math.asin(clamp(y0, -1, 1)), top = Array.from({ length: 12 }, (_, i) => { const a = mix(a0, Math.PI - a0, i / 11); return q.on(Math.cos(a) * rx * 1.05, Math.sin(a) * ry * 1.05, 0.03 * h); });
      out.push({ id: `${id}l`, what: "lid", pts: top, closed: true, color: r.colors.skin, n: q.n, c: q.c });
    }
  }
  for (const w of b.face.brows) { const lift = (S.raise * 0.18 + (S.wide - 1) * 0.35 + (S.skew && w.side > 0 ? S.skew * 0.16 : 0)) * h, t = S.brow * 0.18 * h + (S.skew && w.side > 0 ? -S.skew * 0.12 * h : 0), a = add(w.inner, [0, lift - t, 0]), c = add(w.outer, [0, lift + (w.side ? t * 0.7 : -t), 0]), m: P3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 0.05 * h, Math.max(a[2], c[2])]; if (!w.side) { m[1] = (a[1] + c[1]) / 2 - S.brow * 0.12 * h; } out.push({ id: `brow${w.side}`, what: "brow", pts: [a, m, c].map((p) => at(H, p)), closed: false, w: w.thick, color: r.hair.style === "bald" || r.plan !== "biped" ? (dark ? onDark : r.hair.color) : small ? toward(r.hair.color, r.colors.skin, 0.35) : r.hair.color, n: unit(way(H, [w.side * 0.35, 0, 1])), c: at(H, m) }); }
  const mk = r.face.mouth.kind, M = b.face.mouth, flat = base(M.at, M.n), wide = M.w * S.stretch * (S.open > 0.5 && S.mood === "shock" ? 0.6 : 1), /* (a person's face is round: a wide mouth lies on it to its corners, or from the side they stand in the air) */ round = Boolean(K) && !b.head.onBody && !/^(?:snout|beak|trunk)$/.test(r.face.nose.kind), W = round ? Math.min(wide, b.head.rx * 0.6) : wide,
    q = round ? { ...flat, on: (u: number, v: number, o = 0): P3 => at(H, [M.at[0] + u, M.at[1] + v, Math.min(M.at[2], b.front(M.at[0] + u, M.at[1] + v)) + o]) } : flat, beak = r.face.nose.kind === "beak" || mk === "beak";
  if (mk === "none") return out;
  const curve = clamp(S.smile + /* (somebody who smiles by nature does not beam while they say something flat, sad or cross) */ (mk === "smile" ? (S.mood === "happy" ? 0.25 : S.mood !== "neutral" ? 0 : S.open > 0.06 ? -0.12 : 0.18) : mk === "frown" ? -0.45 : 0), -1, 1), line = (o: number): P3[] => Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1; return q.on((u * W) / 1, (u * u - 0.5) * curve * W * 0.42 + o + (S.skew ? u * S.skew * W * 0.2 : 0), 0.015 * h); });
  if (mk === "grille") { for (let i = -2; i <= 2; i++) out.push({ id: `grille${i}`, what: "mouth", pts: [q.on(i * W * 0.4, W * 0.28 * (1 + S.open * 0.5), 0.015 * h), q.on(i * W * 0.4, -W * 0.28 * (1 + S.open * 0.5), 0.015 * h)], closed: false, w: 0.06 * h, color: lineCol, n: q.n, c: q.c }); return out; }
  if (beak) { if (S.open > 0.08) { const g = S.open * 0.35 * h, t = b.face.nose, k = r.face.nose.color ?? "#e8a33a", root: P3 = [0, M.at[1] - 0.1 * h, b.front(0, M.at[1])], tip: P3 = [0, t[1] - g, t[2] * 0.93]; out.push({ id: "beak", what: "mouth", pts: ([[0.12 * h, root[1], root[2]], [0, tip[1], tip[2]], [-0.12 * h, root[1], root[2]], [0, root[1] - 0.16 * h, root[2]]] as P3[]).map((p) => at(H, p)), closed: true, color: k, n: unit(way(H, [0, 0, 1])), c: q.c }); } return out; }
  const open = Math.max(S.open, mk === "open" ? 0.3 : 0);
  if (open > 0.06) {
    const top = line(0), /* (an open mouth ends above the chin) */ room = sculptIn(r.build) ? Math.max(0.16 * h, M.at[1] + 0.8 * h) : Infinity, d = Math.min(room, open * (S.mood === "shock" ? 1.5 : 0.95) * W), low = Array.from({ length: 9 }, (_, i) => { const u = 1 - i / 4; return q.on(u * W * 0.94, (u * u - 0.5) * curve * W * 0.42 + (S.skew ? u * S.skew * W * 0.2 : 0) - Math.sqrt(Math.max(0, 1 - u * u)) * d, 0.015 * h); });
    out.push({ id: "mouth", what: "mouth", pts: [...top, ...low], closed: true, color: "#4a1a1c", n: q.n, c: q.c });
    if (S.grit > 0.5) out.push({ id: "teeth", what: "teeth", pts: Array.from({ length: 18 }, (_, i) => { const k = i < 9 ? i / 4 - 1 : 1 - (i - 9) / 4, u = k * 0.86, y = (u * u - 0.5) * curve * W * 0.42, deep = Math.sqrt(Math.max(0, 1 - u * u)) * d; return q.on(u * W, y - deep * (i < 9 ? 0.14 : 0.74), 0.02 * h); }), closed: true, color: "#f6f0e2", n: q.n, c: q.c });
    else if (open > 0.35) out.push({ id: "tongue", what: "tongue", pts: oval(q, W * 0.45, d * 0.28, 0.02 * h, 0, -curve * W * 0.2 - d * 0.62), closed: true, color: "#d9606a", n: q.n, c: q.c });
  } else out.push({ id: "mouth", what: "mouth", pts: line(0), closed: false, w: 0.055 * h, color: lineCol, n: q.n, c: q.c });
  return out;
}
