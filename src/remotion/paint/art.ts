/**
 * Paintable images made from parameters (MASTER §1.7.7 `paints[]`, A5): alpana, rickshaw-art panels, mehndi and
 * simple village murals, each built as an ordered list of strokes so a painter can be seen making it.
 *
 * The 08 pipeline will later export real stroke-ordered art (catalogue field `strokes`); until then these generators
 * stand in, and they stay useful for festival packs (Pohela Boishakh alpana) because they never repeat: the image id
 * ("alpana_lotus_07", "rickshaw_peacock_03") seeds every choice, so one id always gives the same picture and a new
 * number gives a new one.
 *
 * Geometry is kept as point lists (not path strings) so the reveal, the painter's tip and stroke lengths all come
 * from the same numbers. Paths are drawn as smooth Catmull-Rom curves through the points.
 */
import { hash32, rng } from "../stage/seed";
import type { Paint } from "../stage/types";

export type Pt = [number, number];
/** stroke groups, in the order a painter works by default: outline, then fills, then details */
export type StrokeGroup = 0 | 1 | 2;
export type PaintStroke = {
  pts: Pt[];
  closed: boolean;
  /** line: a painted line; fill: a filled region; dot: one dab (pts[0], radius = width) */
  kind: "line" | "fill" | "dot";
  color: string;
  width: number;
  group: StrokeGroup;
  /** straight segments between the points (frames, sky and river bands) instead of a smooth curve */
  sharp?: boolean;
  /** length of the line (px), centroid, and the farthest point from the centroid (fills grow to it) */
  len: number;
  cx: number;
  cy: number;
  reach: number;
};
export type ArtKind = "alpana" | "rickshaw" | "mural" | "mehndi";
export type PaintArt = { kind: ArtKind; w: number; h: number; ground: string; strokes: PaintStroke[] };

const TAU = Math.PI * 2;

function finish(s: Omit<PaintStroke, "len" | "cx" | "cy" | "reach">): PaintStroke {
  const pts = s.pts.length ? s.pts : ([[0, 0]] as Pt[]);
  let len = 0;
  const ring = s.closed ? [...pts, pts[0]] : pts;
  for (let k = 1; k < ring.length; k++) len += Math.hypot(ring[k][0] - ring[k - 1][0], ring[k][1] - ring[k - 1][1]);
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const reach = pts.reduce((a, p) => Math.max(a, Math.hypot(p[0] - cx, p[1] - cy)), s.kind === "dot" ? s.width : 1);
  return { ...s, pts, len, cx, cy, reach };
}

const line = (pts: Pt[], color: string, width: number, group: StrokeGroup = 0, closed = false, sharp = false) => finish({ pts, closed, kind: "line", color, width, group, ...(sharp ? { sharp } : {}) });
const fill = (pts: Pt[], color: string, group: StrokeGroup = 1, sharp = false) => finish({ pts, closed: true, kind: "fill", color, width: 0, group, ...(sharp ? { sharp } : {}) });
const dot = (x: number, y: number, r: number, color: string, group: StrokeGroup = 2) => finish({ pts: [[x, y]], closed: false, kind: "dot", color, width: r, group });

function circle(cx: number, cy: number, r: number, n = 48, phase = 0): Pt[] {
  return Array.from({ length: n }, (_, k) => [cx + Math.cos(phase + (k / n) * TAU) * r, cy + Math.sin(phase + (k / n) * TAU) * r] as Pt);
}

/** A petal from radius r0 to r1 along angle a, `wide` px at its widest; `tip` sharpens the end. Closed outline. */
function petal(cx: number, cy: number, a: number, r0: number, r1: number, wide: number, tip = 1): Pt[] {
  const side: Pt[] = [];
  const other: Pt[] = [];
  const n = 10;
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const r = r0 + (r1 - r0) * u;
    const hw = (wide / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, u * (1 + 0.15 * tip))), 0.75 + 0.5 * tip) * (1 - u * 0.2);
    side.push([cx + ca * r - sa * hw, cy + sa * r + ca * hw]);
    other.push([cx + ca * r + sa * hw, cy + sa * r - ca * hw]);
  }
  return [...side, ...other.reverse().slice(1, -1)];
}

/** A small spiral curl (shankha / conch motif), centred at (x, y), opening outwards along angle a. */
function curl(x: number, y: number, r: number, a: number, turns = 1.6): Pt[] {
  const pts: Pt[] = [];
  const n = 26;
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const t = a + u * turns * TAU;
    const rr = r * (1 - u * 0.85);
    pts.push([x + Math.cos(t) * rr, y + Math.sin(t) * rr]);
  }
  return pts;
}

// ───────────── alpana: white rice paste on a red floor, drawn from the centre out ─────────────
function alpana(seed: number): PaintArt {
  const r = rng(seed);
  const W = 1000, C = 500;
  const paste = "#fbf6ea", yellow = "#f2b705", red = "#d42a1e";
  const s: PaintStroke[] = [];
  const n1 = [8, 10, 12][Math.floor(r() * 3)];
  const spin = r() * TAU;
  s.push(fill(circle(C, C, 26, 24), yellow, 1), line(circle(C, C, 46, 40), paste, 7, 0, true));
  for (let k = 0; k < n1; k++) {
    const a = spin + (k / n1) * TAU;
    s.push(line(petal(C, C, a, 52, 150 + r() * 10, 56, 1), paste, 7, 0, true));
    s.push(fill(petal(C, C, a, 70, 128, 22, 1), k % 2 ? red : yellow, 1));
  }
  s.push(line(circle(C, C, 168, 64), paste, 6, 0, true));
  for (let k = 0; k < 40; k++) s.push(dot(C + Math.cos(spin + (k / 40) * TAU) * 186, C + Math.sin(spin + (k / 40) * TAU) * 186, 6, paste));
  const n2 = n1 * 2;
  const pointed = r() < 0.5;
  for (let k = 0; k < n2; k++) {
    const a = spin + ((k + 0.5) / n2) * TAU;
    s.push(line(petal(C, C, a, 200, 318, pointed ? 60 : 74, pointed ? 1.4 : 0.6), paste, 6, 0, true));
    s.push(dot(C + Math.cos(a) * 250, C + Math.sin(a) * 250, 7, k % 2 ? yellow : paste));
  }
  // the scalloped band
  const sc = n2;
  const band: Pt[] = Array.from({ length: sc * 12 }, (_, k) => {
    const t = (k / (sc * 12)) * TAU;
    const rr = 340 + 34 * Math.abs(Math.sin((t * sc) / 2));
    return [C + Math.cos(t + spin) * rr, C + Math.sin(t + spin) * rr];
  });
  s.push(line(circle(C, C, 334, 80), paste, 5, 0, true), line(band, paste, 6, 0, true));
  const curls = r() < 0.6;
  for (let k = 0; k < n1; k++) {
    const a = spin + (k / n1) * TAU;
    const x = C + Math.cos(a) * 430, y = C + Math.sin(a) * 430;
    if (curls) {
      s.push(line(curl(x, y, 38, a + Math.PI), paste, 6, 2));
      s.push(line(curl(x, y, 38, a + Math.PI, -1.6), paste, 6, 2));
    } else s.push(line(petal(C, C, a, 395, 470, 46, 1), paste, 6, 2, true));
  }
  for (let k = 0; k < n1 * 3; k++) {
    const a = spin + ((k + 0.5) / (n1 * 3)) * TAU;
    s.push(dot(C + Math.cos(a) * 474, C + Math.sin(a) * 474, 8, k % 3 === 0 ? red : paste));
  }
  return { kind: "alpana", w: W, h: W, ground: "#8f3a22", strokes: s };
}

// ───────────── rickshaw art: a bright panel with a vine border, corner rosettes and a centre motif ─────────────
function rosette(cx: number, cy: number, rad: number, petals: number, cols: string[], centre: string): PaintStroke[] {
  const out: PaintStroke[] = [];
  for (let k = 0; k < petals; k++) out.push(fill(petal(cx, cy, (k / petals) * TAU, rad * 0.15, rad, rad * 0.62, 0.7), cols[k % cols.length], 1));
  out.push(dot(cx, cy, rad * 0.22, centre, 2));
  return out;
}

function rickshaw(seed: number, motif: "peacock" | "flower" | "none"): PaintArt {
  const r = rng(seed);
  const W = 1000, H = 600;
  const mag = "#e6197a", yel = "#ffd400", cya = "#1fc4e8", grn = "#2fbf4a", red = "#ec2a2a", wht = "#fffaf0";
  const s: PaintStroke[] = [];
  const rect = (i: number): Pt[] => [[i, i], [W - i, i], [W - i, H - i], [i, H - i]];
  const straight = (pts: Pt[]) => {
    // corners need many points or the smooth curve rounds them off
    const out: Pt[] = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length];
      for (let j = 0; j < 8; j++) out.push([a[0] + ((b[0] - a[0]) * j) / 8, a[1] + ((b[1] - a[1]) * j) / 8]);
    }
    return out;
  };
  s.push(line(straight(rect(22)), yel, 10, 0, true, true), line(straight(rect(92)), mag, 7, 0, true, true));
  // the vine along the band, with leaves and small flowers
  const bandY = 57;
  const vine = (from: Pt, to: Pt, phase: number) => {
    const pts: Pt[] = [];
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const ux = (to[0] - from[0]) / L, uy = (to[1] - from[1]) / L;
    const waves = Math.round(L / 120);
    for (let k = 0; k <= 60; k++) {
      const u = k / 60;
      const off = Math.sin(phase + u * waves * TAU) * 14;
      pts.push([from[0] + ux * L * u - uy * off, from[1] + uy * L * u + ux * off]);
    }
    s.push(line(pts, grn, 5, 2));
    for (let k = 0; k < waves; k++) {
      const u = (k + 0.25) / waves;
      const px = from[0] + ux * L * u, py = from[1] + uy * L * u;
      const a = Math.atan2(uy, ux) + (k % 2 ? 1 : -1) * 1.0;
      s.push(fill(petal(px, py, a, 2, 30, 16, 1), grn, 2));
      const fu = (k + 0.75) / waves;
      s.push(...rosette(from[0] + ux * L * fu, from[1] + uy * L * fu, 16, 5, [k % 2 ? red : mag], yel).map((x) => ({ ...x, group: 2 as StrokeGroup })));
    }
  };
  vine([130, bandY], [W - 130, bandY], r() * TAU);
  vine([130, H - bandY], [W - 130, H - bandY], r() * TAU);
  vine([bandY, 130], [bandY, H - 130], r() * TAU);
  vine([W - bandY, 130], [W - bandY, H - 130], r() * TAU);
  for (const [x, y] of [[57, 57], [W - 57, 57], [W - 57, H - 57], [57, H - 57]] as Pt[]) s.push(...rosette(x, y, 46, 8, [mag, yel], cya));

  const cx = W / 2, cy = H / 2 + 10;
  if (motif === "peacock") {
    // tail fan behind, then body, neck, head and crest
    const feathers = 9;
    for (let k = 0; k < feathers; k++) {
      const a = Math.PI * (1.12 + (k / (feathers - 1)) * 0.76);
      const fx = cx + 30 + Math.cos(a) * 190, fy = cy + 40 + Math.sin(a) * 175;
      s.push(line([[cx + 30, cy + 40], [(cx + 30 + fx) / 2, (cy + 40 + fy) / 2 + 6], [fx, fy]], grn, 5, 0));
      s.push(fill(circle(fx, fy, 26, 20), cya, 1), fill(circle(fx, fy, 15, 16), mag, 1));
      s.push(dot(fx, fy, 7, yel, 2));
    }
    const body: Pt[] = [[cx - 70, cy + 40], [cx - 40, cy - 20], [cx + 10, cy - 30], [cx + 70, cy + 10], [cx + 60, cy + 70], [cx - 10, cy + 85]];
    s.push(fill(body, "#1d5fd1", 1), line(body, wht, 4, 0, true));
    const neck: Pt[] = [[cx - 40, cy - 10], [cx - 70, cy - 60], [cx - 72, cy - 110], [cx - 55, cy - 135]];
    s.push(line(neck, "#1d5fd1", 22, 0), fill(circle(cx - 52, cy - 140, 20, 18), "#1d5fd1", 1));
    s.push(dot(cx - 46, cy - 144, 5, wht), dot(cx - 46, cy - 144, 2.5, "#111111"));
    s.push(fill([[cx - 34, cy - 142], [cx - 14, cy - 136], [cx - 34, cy - 132]], yel, 2));
    for (let k = 0; k < 3; k++) {
      const tx = cx - 62 + k * 10;
      s.push(line([[cx - 54, cy - 158], [tx, cy - 186]], wht, 3, 2), dot(tx, cy - 190, 6, k === 1 ? mag : yel));
    }
    s.push(line([[cx - 20, cy + 80], [cx - 26, cy + 120]], yel, 5, 2), line([[cx + 20, cy + 80], [cx + 18, cy + 120]], yel, 5, 2));
  } else if (motif === "flower") {
    s.push(...rosette(cx, cy, 130, 12, [mag, red], yel), ...rosette(cx, cy, 70, 8, [yel, wht], mag));
    for (const side of [-1, 1]) {
      s.push(fill(petal(cx, cy + 60, Math.PI / 2 + side * 0.9, 120, 230, 60, 1), grn, 1));
      s.push(line(petal(cx, cy + 60, Math.PI / 2 + side * 0.9, 120, 230, 60, 1), wht, 3, 2, true));
    }
  }
  for (let k = 0; k < 26; k++) s.push(dot(110 + (k * (W - 220)) / 25, 100, 5, wht));
  return { kind: "rickshaw", w: W, h: H, ground: r() < 0.5 ? "#16224f" : "#151515", strokes: s };
}

// ───────────── mehndi: a paisley with nested lines, dots and a vine ─────────────
function mehndi(seed: number): PaintArt {
  const r = rng(seed);
  const W = 600, H = 900;
  const ink = "#6e2a10";
  const s: PaintStroke[] = [];
  const paisley = (sc: number): Pt[] => {
    const pts: Pt[] = [];
    for (let k = 0; k < 40; k++) {
      const t = (k / 40) * TAU;
      const rr = 1 + 0.45 * Math.cos(t);
      // a teardrop whose tip curls to the right
      const x = Math.sin(t) * rr * 0.75 + 0.25 * Math.max(0, Math.cos(t)) ** 3;
      const y = -Math.cos(t) * rr;
      pts.push([W / 2 + x * 190 * sc, H * 0.4 + y * 215 * sc]);
    }
    return pts;
  };
  s.push(line(paisley(1), ink, 6, 0, true), line(paisley(0.78), ink, 4, 0, true), line(paisley(0.56), ink, 3, 0, true));
  s.push(fill(circle(W / 2, H * 0.47, 30, 18), ink, 1));
  const petals = 6 + Math.floor(r() * 4);
  for (let k = 0; k < petals; k++) s.push(line(petal(W / 2, H * 0.47, (k / petals) * TAU, 38, 92, 36, 1), ink, 3, 2, true));
  const halo = paisley(1.14);
  for (let k = 0; k < 30; k++) {
    const p = halo[Math.floor((k / 30) * 40) % 40];
    s.push(dot(p[0], p[1], 4 + (k % 2) * 2, ink));
  }
  const vine: Pt[] = Array.from({ length: 30 }, (_, k) => [W / 2 + Math.sin(k * 0.5 + r() * 0.2) * 40, H * 0.7 + k * 8.5] as Pt);
  s.push(line(vine, ink, 4, 2));
  for (let k = 0; k < 6; k++) {
    const v = vine[4 + k * 4];
    s.push(line(petal(v[0], v[1], k % 2 ? 0.3 : Math.PI - 0.3, 4, 46, 20, 1), ink, 3, 2, true));
  }
  return { kind: "mehndi", w: W, h: H, ground: "#e2b48c", strokes: s };
}

// ───────────── a village mural: sky, sun, hills, river, a boat and a palm ─────────────
function mural(seed: number): PaintArt {
  const r = rng(seed);
  const W = 1000, H = 700;
  const out = "#2b1d12";
  const s: PaintStroke[] = [];
  s.push(fill([[0, 0], [W, 0], [W, 400], [0, 400]], "#9fd3e8", 1, true));
  const sunX = 680 + r() * 180, sunY = 140;
  s.push(fill(circle(sunX, sunY, 62, 32), "#f39a1e", 1), line(circle(sunX, sunY, 62, 32), out, 4, 0, true));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    s.push(line([[sunX + Math.cos(a) * 78, sunY + Math.sin(a) * 78], [sunX + Math.cos(a) * 108, sunY + Math.sin(a) * 108]], "#f39a1e", 6, 2));
  }
  const hill = (base: number, amp: number, ph: number, col: string) => {
    // many points and straight segments: the base corners stay square and the ridge still looks smooth
    const pts: Pt[] = [[0, 460]];
    for (let k = 0; k <= 80; k++) pts.push([(k / 80) * W, base - Math.abs(Math.sin(ph + k * 0.1125)) * amp]);
    pts.push([W, 460]);
    s.push(fill(pts, col, 1, true), line(pts.slice(1, -1), out, 4, 0, false, true));
  };
  hill(330, 90, r() * 3, "#5aa04a");
  hill(400, 60, r() * 3, "#3f8a3a");
  s.push(fill([[0, 440], [W, 440], [W, H], [0, H]], "#2f7fc1", 1, true));
  for (let k = 0; k < 7; k++) {
    const y = 480 + k * 30 + r() * 8, x0 = r() * 600;
    s.push(line(Array.from({ length: 12 }, (_, j) => [x0 + j * 30, y + Math.sin(j * 1.3) * 5] as Pt), "#e8f6ff", 4, 2));
  }
  // the boat (nouka): hull, mast, sail
  const bx = 220 + r() * 300, by = 520;
  const hull: Pt[] = [[bx - 130, by - 20], [bx - 80, by + 22], [bx + 80, by + 22], [bx + 140, by - 26], [bx, by - 4]];
  s.push(fill(hull, "#6b3b1c", 1), line(hull, out, 4, 0, true));
  s.push(line([[bx + 4, by - 6], [bx + 4, by - 190]], out, 6, 0));
  const sail: Pt[] = [[bx + 10, by - 182], [bx + 110, by - 60], [bx + 10, by - 40]];
  s.push(fill(sail, "#e23b2e", 1), line(sail, out, 4, 0, true));
  // a palm on the bank
  const px = 90 + r() * 60;
  const trunk: Pt[] = [[px, 430], [px + 10, 360], [px + 26, 290], [px + 46, 230]];
  s.push(line(trunk, "#7a4a26", 16, 0));
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI * (0.05 + (k / 6) * 0.9);
    s.push(fill(petal(px + 46, 230, a, 6, 110, 30, 1), "#2f8f3a", 1));
  }
  for (let k = 0; k < 4; k++) {
    const x = 300 + r() * 300, y = 90 + r() * 120;
    s.push(line([[x - 16, y - 8], [x, y], [x + 16, y - 8]], out, 3, 2));
  }
  return { kind: "mural", w: W, h: H, ground: "#efe2c6", strokes: s };
}

/** Which kind of art an image id asks for; the medium decides when the id says nothing. */
export function artKindOf(image: unknown, medium?: Paint["medium"]): ArtKind {
  const id = typeof image === "string" ? image.toLowerCase() : "";
  if (/alpana|alpona|kolam|rangoli|mandala/.test(id)) return "alpana";
  if (/rickshaw|riksha|border|panel|truck/.test(id)) return "rickshaw";
  if (/mehndi|mehendi|henna|paisley/.test(id)) return "mehndi";
  if (/mural|wall|village|river|boat|nouka|landscape/.test(id)) return "mural";
  if (medium === "rice_paste" || medium === "chalk") return "alpana";
  if (medium === "mehndi") return "mehndi";
  return "mural";
}

/** Builds the art for an image id. Same id, same picture; never throws (an empty id still draws something). */
export function paintArt(image: unknown, medium?: Paint["medium"]): PaintArt {
  const id = typeof image === "string" && image ? image.toLowerCase() : "art";
  const seed = hash32(id);
  const kind = artKindOf(id, medium);
  if (kind === "alpana") return alpana(seed);
  if (kind === "mehndi") return mehndi(seed);
  if (kind === "rickshaw") return rickshaw(seed, /peacock|mayur|bird/.test(id) ? "peacock" : /plain|border_only/.test(id) ? "none" : "flower");
  return mural(seed);
}

/** A smooth closed or open path through the points (Catmull-Rom as cubic Béziers). */
export function smoothPath(pts: Pt[], closed: boolean, sharp = false): string {
  const n = pts.length;
  if (n === 0) return "";
  if (sharp) return `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;
  if (n === 1) return `M${pts[0][0]} ${pts[0][1]}`;
  if (n === 2) return `M${pts[0][0]} ${pts[0][1]}L${pts[1][0]} ${pts[1][1]}`;
  const at = (k: number) => (closed ? pts[(k + n) % n] : pts[Math.max(0, Math.min(n - 1, k))]);
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let k = 0; k < last; k++) {
    const p0 = at(k - 1), p1 = at(k), p2 = at(k + 1), p3 = at(k + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** The point a share `q` of the way along a stroke's points (the painter's tip). */
export function pointAlong(s: PaintStroke, q: number): Pt {
  const pts = s.closed ? [...s.pts, s.pts[0]] : s.pts;
  if (pts.length < 2 || s.len <= 0) return pts[0] ?? [0, 0];
  let want = Math.max(0, Math.min(1, q)) * s.len;
  for (let k = 1; k < pts.length; k++) {
    const seg = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    if (want <= seg || k === pts.length - 1) {
      const u = seg > 0 ? Math.min(1, want / seg) : 0;
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * u, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u];
    }
    want -= seg;
  }
  return pts[pts.length - 1];
}

export type StrokeSlot = { start: number; end: number };

/**
 * When each stroke is painted, as shares 0..1 of the paint's time, for an order from the contract:
 * strokes (outline → fills → details), radial (from the centre out: alpana), scan (top to bottom), fill_regions
 * (big fills first, then lines, then dots), dots (round the centre, every line laid as dabs). Time per stroke follows
 * its size, so a long border takes longer than a dot; neighbours overlap a little, as a hand overlaps moves.
 */
export function scheduleStrokes(art: PaintArt, order: Paint["order"] | string | undefined): StrokeSlot[] {
  const S = art.strokes;
  const cx = art.w / 2, cy = art.h / 2;
  const area = (s: PaintStroke) => s.reach * s.reach;
  const idx = S.map((_, k) => k);
  const key: (k: number) => number[] = (() => {
    switch (order) {
      case "radial":
        // by the stroke's mean distance from the centre, so a ring is drawn at its own radius, not first
        return (k) => [Math.round(S[k].pts.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cy), 0) / S[k].pts.length / 40), S[k].group, (Math.atan2(S[k].cy - cy, S[k].cx - cx) + TAU) % TAU];
      case "scan":
        return (k) => [Math.round(Math.min(...S[k].pts.map((p) => p[1])) / 25), S[k].cx];
      case "fill_regions":
        return (k) => [S[k].kind === "fill" ? 0 : S[k].kind === "line" ? 1 : 2, -area(S[k]), k];
      case "dots":
        return (k) => [(Math.atan2(S[k].cy - cy, S[k].cx - cx) + TAU + Math.PI / 2) % TAU, k];
      default:
        return (k) => [S[k].group, k];
    }
  })();
  idx.sort((a, b) => {
    const ka = key(a), kb = key(b);
    for (let j = 0; j < Math.max(ka.length, kb.length); j++) if ((ka[j] ?? 0) !== (kb[j] ?? 0)) return (ka[j] ?? 0) - (kb[j] ?? 0);
    return a - b;
  });
  const cost = (s: PaintStroke) => (s.kind === "dot" ? 14 : s.kind === "fill" ? 30 + Math.sqrt(area(s)) * 1.6 : 20 + s.len);
  const total = idx.reduce((a, k) => a + cost(S[k]), 0) || 1;
  const slots: StrokeSlot[] = S.map(() => ({ start: 0, end: 1 }));
  let at = 0;
  for (const k of idx) {
    const share = cost(S[k]) / total;
    slots[k] = { start: Math.min(1, at), end: Math.min(1, at + share * 1.25 + 0.004) };
    at += share;
  }
  return slots;
}
