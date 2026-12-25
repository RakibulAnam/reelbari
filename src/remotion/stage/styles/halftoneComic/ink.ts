import type { P2 } from "../../../recipe";
import { fromHsl, hsl, lum, parse, type RGB } from "../../restyle";

/**
 * The print shop of Halftone Comic: one black plate, a few flat inks, and a dot screen.
 *
 * The light always comes from the upper left. Whatever is drawn gets a flat colour, a hard shadow on the far side and,
 * between the two, dots that grow towards the shadow. The dots sit on ONE grid that belongs to the page (stage px), so
 * a figure walks through them and they never crawl over it. Everything here is geometry: no filter, no clip, no pattern.
 */
export const INK = "#15101c", PAPER = "#fff8e4", GUTTER = "#fbf3dd";
/** the way the light travels, degrees, and the same as a direction */
export const LIGHT = 32, LX = Math.cos((LIGHT * Math.PI) / 180), LY = Math.sin((LIGHT * Math.PI) / 180);
const n1 = (v: number) => (Math.round(v * 10) / 10).toString();

// ───────────── inks ─────────────
const hex = (c: RGB) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;
export const blend = (a: string, b: string, k: number): string => { const p = parse(a) ?? [128, 128, 128], q = parse(b) ?? [128, 128, 128]; return hex(p.map((v, i) => v + (q[i] - v) * k) as RGB); };
const kept = new Map<string, string>();
const keep = (k: string, f: () => string) => { const h = kept.get(k); if (h) return h; const v = f(); if (kept.size > 3000) kept.clear(); kept.set(k, v); return v; };
/** a colour as this printer has it: loud, and cyan, magenta and yellow only in steps of a fifth */
export const print = (c: string | undefined): string => keep(`p${c}`, () => {
  const rgb = parse(c); if (!rgb) return PAPER;
  const [h, s, l] = hsl(rgb), y = lum(rgb);
  if (y < 0.13) return INK;
  if (s < 0.14) return y > 0.88 ? PAPER : y > 0.7 ? "#dcdff0" : y > 0.45 ? "#a5abd0" : y > 0.25 ? "#5d6096" : "#35305e";
  /* (a screaming green would be the loudest thing on every page with a tree or a roof on it) */ const leaf = h > 75 && h < 165;
  const q = parse(fromHsl(h, leaf ? Math.min(0.42, s * 0.8) : Math.min(1, s * 1.3 + 0.12), l > 0.86 ? l - 0.05 : l < 0.3 ? l + 0.04 : l))!;
  return hex(q.map((v) => 255 - Math.round((255 - v) / 51) * 51 + (v > 230 ? 0 : 5)) as RGB);
});
/** Skin and fur keep their own colour, only warmer and fuller. The deepest skins are printed with light in them, each still darker than the next: every line of a face is black ink, and must be read on all of them. */
export const flesh = (c: string): string => keep(`f${c}`, () => { const rgb = parse(c); if (!rgb) return "#d9915f"; const [h, s, l0] = hsl(rgb), y = lum(rgb), l = y < 0.4 && y > 0.02 && h > 8 && h < 40 && s > 0.2 ? l0 * ((0.21 + 0.47 * y) / y) : l0; if (y < 0.11 && l === l0) return "#2b2140"; return s < 0.12 ? print(c) : fromHsl(h, Math.min(0.95, s * 1.25 + 0.06), Math.min(0.86, l * 1.02)); });
/** the same colour in shadow: darker and turned towards violet */
export const shadeOf = (c: string): string => keep(`s${c}`, () => { const rgb = parse(c); if (!rgb) return "#8a7fae"; const y = lum(rgb); if (y < 0.13) return "#05030a"; if (y > 0.88) return "#a9b0dd"; return hex([rgb[0] * 0.66, rgb[1] * 0.5, rgb[2] * 0.68 + 14] as RGB); });
/** the light on something black */
export const shineOf = (c: string): string => keep(`h${c}`, () => { const rgb = parse(c); if (!rgb) return "#4f63c8"; const [h, s] = hsl(rgb); return s > 0.3 && lum(rgb) > 0.06 ? fromHsl(h, Math.min(0.8, s + 0.1), 0.42) : "#4a5cc4"; });
const NIGHT: [number, string][] = [[0, "#0b0818"], [0.25, "#1b1340"], [0.5, "#35297a"], [0.75, "#5d59bc"], [1, "#b4c0f4"]];
/** a colour of the place after dark: violet by how light it is; what shines (a lit window, a lamp) stays yellow */
export const atNight = (c: string): string => keep(`n${c}`, () => {
  const rgb = parse(c); if (!rgb) return NIGHT[2][1]; const [h, s, l] = hsl(rgb), y = lum(rgb);
  if (h > 34 && h < 62 && s > 0.75 && l > 0.6) return "#ffd93b";
  const i = NIGHT.findIndex(([k]) => k >= y), b = NIGHT[Math.max(1, i)], a = NIGHT[Math.max(1, i) - 1]; return blend(blend(a[1], b[1], (y - a[0]) / (b[0] - a[0])), print(c), 0.16);
});

// ───────────── shapes as points ─────────────
const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
/** an SVG path as lines of points; closed or not is all the same to whoever fills it */
export function flatten(d: string, step = 9): P2[][] {
  const out: P2[][] = [], tk = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []; let i = 0, cmd = "M", x = 0, y = 0, sx = 0, sy = 0, px = 0, py = 0, cur: P2[] = [];
  const curve = (f: (t: number) => P2, len: number) => { const n = Math.max(2, Math.min(24, Math.ceil(len / step))); for (let k = 1; k <= n; k++) cur.push(f(k / n)); };
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++]; const C = cmd.toUpperCase(), rel = cmd !== C, n = ARGS[C]; if (n === undefined) return out;
    if (C === "Z") { x = sx; y = sy; if (cur.length) { out.push(cur); cur = [[x, y]]; } if (i < tk.length && !/[a-zA-Z]/.test(tk[i])) return out; continue; }
    const a: number[] = []; for (let k = 0; k < n; k++) {
      // the two flags of an arc may be written without a space
      if (C === "A" && (k === 3 || k === 4) && /^[01]\d/.test(tk[i] ?? "")) { a.push(+tk[i][0]); tk[i] = tk[i].slice(1); } else a.push(+(tk[i++] ?? 0));
    }
    const X = (v: number) => (rel ? x + v : v), Y = (v: number) => (rel ? y + v : v), x0 = x, y0 = y; let cx = 0, cy = 0;
    if (C === "M") { if (cur.length > 1) out.push(cur); x = sx = X(a[0]); y = sy = Y(a[1]); cur = [[x, y]]; cmd = rel ? "l" : "L"; }
    else if (C === "L") { x = X(a[0]); y = Y(a[1]); cur.push([x, y]); }
    else if (C === "H") { x = X(a[0]); cur.push([x, y]); }
    else if (C === "V") { y = Y(a[0]); cur.push([x, y]); }
    else if (C === "Q" || C === "T") { const q = C === "Q"; cx = q ? X(a[0]) : 2 * x - px; cy = q ? Y(a[1]) : 2 * y - py; const ex = X(a[q ? 2 : 0]), ey = Y(a[q ? 3 : 1]); curve((t) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * ex, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * ey], Math.hypot(cx - x, cy - y) + Math.hypot(ex - cx, ey - cy)); x = ex; y = ey; px = cx; py = cy; continue; }
    else if (C === "C" || C === "S") { const q = C === "C", ax = q ? X(a[0]) : 2 * x - px, ay = q ? Y(a[1]) : 2 * y - py; cx = X(a[q ? 2 : 0]); cy = Y(a[q ? 3 : 1]); const ex = X(a[q ? 4 : 2]), ey = Y(a[q ? 5 : 3]); curve((t) => { const u = 1 - t; return [u ** 3 * x0 + 3 * u * u * t * ax + 3 * u * t * t * cx + t ** 3 * ex, u ** 3 * y0 + 3 * u * u * t * ay + 3 * u * t * t * cy + t ** 3 * ey]; }, Math.hypot(ax - x, ay - y) + Math.hypot(cx - ax, cy - ay) + Math.hypot(ex - cx, ey - cy)); x = ex; y = ey; px = cx; py = cy; continue; }
    else if (C === "A") {
      const ex = X(a[5]), ey = Y(a[6]); let rx = Math.abs(a[0]), ry = Math.abs(a[1]); const ph = (a[2] * Math.PI) / 180, c = Math.cos(ph), s = Math.sin(ph), dx = (x - ex) / 2, dy = (y - ey) / 2, u = c * dx + s * dy, v = -s * dx + c * dy;
      if (rx < 0.01 || ry < 0.01 || (!dx && !dy)) cur.push([ex, ey]);
      else {
        const big = Math.max(1, (u / rx) ** 2 + (v / ry) ** 2); rx *= Math.sqrt(big); ry *= Math.sqrt(big);
        const k = (a[3] === a[4] ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * v * v - ry * ry * u * u) / (rx * rx * v * v + ry * ry * u * u))), cu = (k * rx * v) / ry, cv = (-k * ry * u) / rx, mx = c * cu - s * cv + (x + ex) / 2, my = s * cu + c * cv + (y + ey) / 2;
        const t0 = Math.atan2((v - cv) / ry, (u - cu) / rx); let dt = Math.atan2((-v - cv) / ry, (-u - cu) / rx) - t0; if (a[4] && dt < 0) dt += Math.PI * 2; if (!a[4] && dt > 0) dt -= Math.PI * 2;
        curve((t) => { const q = t0 + dt * t, e = Math.cos(q) * rx, f = Math.sin(q) * ry; return [mx + c * e - s * f, my + s * e + c * f]; }, Math.abs(dt) * Math.max(rx, ry));
      }
      x = ex; y = ey;
    }
    px = x; py = y;
  }
  if (cur.length > 1) out.push(cur); return out;
}
export type Box = { x0: number; y0: number; x1: number; y1: number };
export const boxOf = (ls: readonly (readonly P2[])[]): Box => { const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; for (const l of ls) for (const [x, y] of l) { if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; } return b; };

// ───────────── the screen ─────────────
/** where the page is under a drawing: its own (0, 0) is at (x, y) of the page, and `flip` says it is drawn mirrored */
export type Page = { x: number; y: number; flip?: boolean };
export type Row = { k: number; spans: [number, number][] };
/** lines along the light, `gap` apart, cut where they cross a shape: each span runs from the lit edge to the dark one */
export function rowsOf(ls: readonly (readonly P2[])[], gap: number, at: Page = { x: 0, y: 0 }): Row[] {
  const s = at.flip ? -1 : 1, rows = new Map<number, number[]>();
  for (const l of ls) for (let i = 0, j = l.length - 1; i < l.length; j = i++) {
    const ax = at.x + s * l[j][0], ay = at.y + l[j][1], bx = at.x + s * l[i][0], by = at.y + l[i][1], v0 = -ax * LY + ay * LX, v1 = -bx * LY + by * LX; if (v0 === v1) continue;
    const u0 = ax * LX + ay * LY, u1 = bx * LX + by * LY, lo = Math.min(v0, v1), hi = Math.max(v0, v1);
    for (let k = Math.ceil(lo / gap); k * gap < hi; k++) { const u = u0 + ((u1 - u0) * (k * gap - v0)) / (v1 - v0), r = rows.get(k); if (r) r.push(u); else rows.set(k, [u]); }
  }
  return [...rows].sort((a, b) => a[0] - b[0]).map(([k, q]) => { q.sort((a, b) => a - b); const spans: [number, number][] = []; for (let i = 0; i + 1 < q.length; i += 2) if (q[i + 1] - q[i] > 0.5) spans.push([q[i], q[i + 1]]); return { k, spans }; });
}
/** a point of a row (u along the light, v across) back in the drawing's own space */
const back = (u: number, v: number, at: Page): string => { const x = u * LX - v * LY - at.x, y = u * LY + v * LX - at.y; return `${n1(at.flip ? -x : x)} ${n1(y)}`; };
/** A strip of a shape as one closed path: `cut` gives for each span the part that is kept, or null. This is how a hard shadow is cut. */
export function strip(rows: Row[], gap: number, at: Page, cut: (a: number, b: number, k: number) => [number, number] | null): string {
  type Rib = { k: number; a: number; b: number; l: string[]; r: string[] }; let live: Rib[] = [], d = "";
  const end = (q: Rib) => { if (q.l.length > 1) d += `M${q.l.join("L")}L${q.r.reverse().join("L")}Z`; };
  for (const { k, spans } of rows) {
    const next: Rib[] = [];
    for (const [a, b] of spans) {
      const c = cut(a, b, k); if (!c || c[1] - c[0] < 0.2) continue;
      const i = live.findIndex((q) => q.k === k - 1 && q.a < c[1] && q.b > c[0]), q: Rib = i >= 0 ? live.splice(i, 1)[0] : { k, a: 0, b: 0, l: [], r: [] };
      q.k = k; q.a = c[0]; q.b = c[1]; q.l.push(back(c[0], k * gap, at)); q.r.push(back(c[1], k * gap, at)); next.push(q);
    }
    live.forEach(end); live = next;
  }
  live.forEach(end); return d;
}
export type Dots = { w: number; d: string }[];
const LEVELS = 7;
/** Dots over a shape, each on the page's grid; `tone` 0..1 is how much ink there is at a point of a span. Stroke each `d` round, `w` wide. */
export function dotsIn(rows: Row[], gap: number, at: Page, tone: (u: number, a: number, b: number) => number, /** how many sizes of dots */ sizes = LEVELS): Dots {
  // (each dot is written as the step from the one before: a third less to read for the phone)
  const by: string[] = Array(sizes + 1).fill(""), px = new Float64Array(sizes + 1), py = new Float64Array(sizes + 1);
  for (const { k, spans } of rows) for (const [a, b] of spans) for (let i = Math.ceil(a / gap - (k & 1) / 2); ; i++) {
    const u = (i + (k & 1) / 2) * gap; if (u >= b) break; const q = Math.round(Math.max(0, Math.min(1, tone(u, a, b))) * sizes); if (!q) continue;
    const v = k * gap, x0 = u * LX - v * LY - at.x, x = at.flip ? -x0 : x0, y = u * LY + v * LX - at.y, dx = Math.round((x - px[q]) * 10) / 10, dy = Math.round((y - py[q]) * 10) / 10;
    by[q] += `${by[q] ? "m" : "M"}${dx}${dy < 0 ? "" : " "}${dy}h.01`; px[q] += dx + 0.01; py[q] += dy;
  }
  return by.flatMap((d, q) => (d ? [{ w: gap * (0.2 + (0.98 * q) / sizes), d }] : []));
}
/** A big field of dots (a sky, a wall): `tone` by place. Rows lie level here and equal dots are one dashed line, so ten thousand of them are a few short paths. */
export function field(b: Box, gap: number, tone: (x: number, y: number) => number): { w: number; d: string; gap: number }[] {
  const by: string[] = Array(LEVELS * 2 + 1).fill(""), N = LEVELS * 2, h = gap * 0.6, r0 = Math.floor(b.y0 / h), r1 = Math.ceil(b.y1 / h);
  for (let r = r0; r <= r1; r++) {
    const y = r * h, off = r & 1 ? gap / 2 : 0, i0 = Math.floor((b.x0 - off) / gap), i1 = Math.ceil((b.x1 - off) / gap); let from = i0, had = -1;
    for (let i = i0; i <= i1 + 1; i++) { const q = i > i1 ? -1 : Math.round(Math.max(0, Math.min(1, tone(i * gap + off, y))) * N); if (q !== had) { if (had > 0) by[had] += `M${n1(from * gap + off)} ${n1(y)}H${n1((i - 1) * gap + off + 0.1)}`; had = q; from = i; } }
  }
  return by.flatMap((d, q) => (d ? [{ w: gap * (0.12 + (1.0 * q) / N), d, gap }] : []));
}

// ───────────── the brush ─────────────
/** How a brush swells: the extra ink on the side away from the light, as shapes to fill beside a plain stroke. `out` 1 or -1: which side is outside. */
export function swell(lines: readonly { pts: P2[]; closed: boolean }[], w: number, flip: boolean, out: 1 | -1): string {
  let d = ""; const lx = flip ? -0.62 : 0.62, ly = 0.78;
  for (const { pts: p, closed } of lines) {
    const n = p.length; if (n < 4) continue; let a: string[] = [], b: string[] = []; const end = () => { if (a.length > 2) d += `M${a.join("L")}L${b.reverse().join("L")}Z`; a = []; b = []; };
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const q = p[i % n], u = p[closed ? (i - 2 + n) % n : Math.max(0, i - 2)], v = p[closed ? (i + 2) % n : Math.min(n - 1, i + 2)], tx = v[0] - u[0], ty = v[1] - u[1], l = Math.hypot(tx, ty) || 1, nx = (ty / l) * out, ny = (-tx / l) * out, k = nx * lx + ny * ly, tip = closed ? 1 : Math.min(1, Math.min(i, n - 1 - i) / 5);
      if (k <= 0.02) { end(); continue; } const e = w * Math.min(1, k * 1.25) * tip; a.push(`${n1(q[0])} ${n1(q[1])}`); b.push(`${n1(q[0] + nx * e)} ${n1(q[1] + ny * e)}`);
    }
    end();
  }
  return d;
}
/** which side of these lines is outside (they all run the same way round) */
export const outside = (ls: readonly (readonly P2[])[]): 1 | -1 => { let big = 0; for (const l of ls) { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += l[j][0] * l[i][1] - l[i][0] * l[j][1]; if (Math.abs(s) > Math.abs(big)) big = s; } return big > 0 ? 1 : -1; };
export const pen = (w: number, stroke = INK) => ({ fill: "none", stroke, strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round" }) as const;
