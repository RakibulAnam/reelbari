import type { P2 } from "../../../recipe";

/**
 * Outlines for a flat style, fast enough for every body in every frame of a customer's browser.
 *
 * `melt` does what recipe/view.ts outlineOf does (convex pieces run together into one soft closed line) about fifteen
 * times faster: distances come from the pieces' edge lines, and only the cells near a piece are looked at. Points are
 * stage pixels, y down.
 */
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** one line of a contour walk: which two sides of a cell the line crosses, by which corners are inside */
const WALK: readonly (readonly (readonly [number, number])[])[] = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[2, 0]], [[0, 1], [2, 3]], [[2, 1]], [[1, 3]], [[1, 0]], [[0, 3]], []];

export type MeltOptions = {
  /** how softly pieces run into one another, px */ blend?: number;
  /** how far outside them the line runs (below 0 inside), px */ grow?: number;
  /** the size of a grid cell, px: 5 is plenty for a body, 3 for a face */ cell?: number;
};
/** Convex pieces melted into one closed outline (or several, holes included: fill with the even-odd rule). */
export function melt(polys: readonly (readonly P2[])[], o: MeltOptions = {}): P2[][] {
  const k = o.blend ?? 0, grow = o.grow ?? 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  // every piece as its edge lines: nx, ny, off (px outside when above 0)
  const ps: { e: Float64Array; a: number; b: number; c: number; d: number }[] = [];
  for (const q of polys) {
    if (q.length < 3) continue;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, area = 0;
    for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; area += p[0] * n[1] - n[0] * p[1]; if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
    if (Math.abs(area) < 0.5) continue;
    const s = area > 0 ? 1 : -1, e: number[] = []; let px = q[0][0], py = q[0][1];
    for (let i = 1; i <= q.length; i++) { const p = q[i % q.length], dx = p[0] - px, dy = p[1] - py, l = Math.hypot(dx, dy); if (l < 0.6 && i < q.length) continue; if (l > 1e-6) e.push((dy / l) * s, (-dx / l) * s, ((px * dy - py * dx) / l) * s); px = p[0]; py = p[1]; }
    ps.push({ e: Float64Array.from(e), a, b, c, d });
    x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d);
  }
  if (!ps.length) return [];
  const cell = Math.max(o.cell ?? 5, Math.max(x1 - x0, y1 - y0) / 150), pad = Math.max(0, grow) + k + cell * 2;
  // the grid is pinned to whole cells, so a body that stands still keeps the very same line
  x0 = Math.floor((x0 - pad) / cell) * cell; y0 = Math.floor((y0 - pad) / cell) * cell; x1 += pad; y1 += pad;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, far = k + Math.max(0, grow) + cell * 2, v = new Float64Array(nx * ny).fill(far);
  for (const p of ps) {
    const i0 = Math.max(0, Math.floor((p.a - far - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((p.c + far - x0) / cell)), j0 = Math.max(0, Math.floor((p.b - far - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((p.d + far - y0) / cell)), E = p.e, n = E.length;
    for (let j = j0; j <= j1; j++) { const y = y0 + j * cell; for (let i = i0; i <= i1; i++) {
      const x = x0 + i * cell; let m = -Infinity;
      for (let q = 0; q < n; q += 3) { const w = E[q] * x + E[q + 1] * y - E[q + 2]; if (w > m) { m = w; if (m >= far) break; } }
      if (m >= far) continue;
      const at = j * nx + i, d = v[at];
      if (k > 0) { const h = clamp(0.5 + (0.5 * (d - m)) / k, 0, 1); v[at] = d + (m - d) * h - k * h * (1 - h) * 0.6; } else if (m < d) v[at] = m;
    } }
  }
  if (grow) for (let i = 0; i < v.length; i++) v[i] -= grow;
  const next = new Map<number, number>(), N = nx * ny;
  const side = (i: number, j: number, s: number) => (s === 0 ? j * nx + i : s === 1 ? N + j * nx + i + 1 : s === 2 ? (j + 1) * nx + i : N + j * nx + i);
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, c = (v[a] < 0 ? 1 : 0) | (v[a + 1] < 0 ? 2 : 0) | (v[a + nx + 1] < 0 ? 4 : 0) | (v[a + nx] < 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    for (const [s, t] of WALK[c]) next.set(side(i, j, s), side(i, j, t));
  }
  const point = (id: number): P2 => { const up = id >= N, a = up ? id - N : id, b = up ? a + nx : a + 1, t = v[a] / (v[a] - v[b]), i = a % nx, j = (a - i) / nx; return up ? [x0 + i * cell, y0 + (j + t) * cell] : [x0 + (i + t) * cell, y0 + j * cell]; };
  const out: P2[][] = [];
  while (next.size) {
    const start = next.keys().next().value as number; let id: number | undefined = start; const line: P2[] = [];
    while (id !== undefined) { const to: number | undefined = next.get(id); if (to === undefined) break; line.push(point(id)); next.delete(id); id = to; if (id === start) break; }
    // points that nearly touch make a curve kink
    const thin: P2[] = []; for (const p of line) { const q = thin[thin.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > cell * 0.7) thin.push(p); }
    if (thin.length > 5) out.push(tidy(thin));
  }
  return out;
}

/** the steps of the grid taken out of a line, corners kept, and then only the points it needs */
export function tidy(l: P2[], tol = 0.45): P2[] {
  const N = l.length; if (N < 12) return l;
  const at = (q: readonly P2[], i: number) => q[(i + N) % N];
  const corner = l.map((p, i) => { const a = at(l, i - 3), b = at(l, i + 3), ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1]; return (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1) < 0.42; });
  let q = l; for (let k = 0; k < 4; k++) { const r = q; q = r.map((p, i) => { if (corner[i]) return p; const a = at(r, i - 1), b = at(r, i + 1); return [p[0] * 0.5 + (a[0] + b[0]) * 0.25, p[1] * 0.5 + (a[1] + b[1]) * 0.25] as P2; }); }
  // a point goes when the line is as good without it, but a curve keeps one every few steps
  const out: P2[] = [q[0]]; let i = 0;
  while (i < N) { let j = i + 1; for (let t = i + 2; t <= Math.min(N, i + 9); t++) { const a = q[i], b = q[t % N], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let ok = true; for (let m = i + 1; m < t && ok; m++) ok = Math.abs((q[m][0] - a[0]) * dy - (q[m][1] - a[1]) * dx) / L < tol && !(corner[m]); if (!ok) break; j = t; } if (j < N) out.push(q[j]); i = j; }
  return out;
}


const n1 = (v: number) => Math.round(v * 10) / 10;
/** a line through points as an SVG path, straight from one to the next */
export const straight = (l: readonly P2[], closed = true): string => (l.length ? `M${l.map((p) => `${n1(p[0])} ${n1(p[1])}`).join("L")}${closed ? "Z" : ""}` : "");
/** a soft curve through points as an SVG path */
export function soft(l: readonly P2[], closed = true): string {
  const N = l.length; if (N < 3) return straight(l, closed);
  const q = (i: number) => l[closed ? (i + N) % N : clamp(i, 0, N - 1)]; let s = `M${n1(l[0][0])} ${n1(l[0][1])}`;
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2), L = Math.hypot(c[0] - b[0], c[1] - b[1]);
    // the handles are as long as this stretch asks for, so a long straight run beside a tight curve does not bulge
    const h = (p: P2, r: P2): P2 => { const x = r[0] - p[0], y = r[1] - p[1], m = Math.hypot(x, y) || 1, k = Math.min(L / 3, m / 6); return [(x / m) * k, (y / m) * k]; }, u = h(a, c), v = h(b, d);
    s += `C${n1(b[0] + u[0])} ${n1(b[1] + u[1])} ${n1(c[0] - v[0])} ${n1(c[1] - v[1])} ${n1(c[0])} ${n1(c[1])}`;
  }
  return s + (closed ? "Z" : "");
}
/** a steady unevenness of a hand: about -1..1 each way, smooth over `size` px, the same for the same place for ever */
export function waver(x: number, y: number, size = 60): P2 {
  const u = x / size, w = y / size;
  return [Math.sin(u * 2.1 + w * 1.3 + 0.7) * 0.6 + Math.sin(u * 4.7 - w * 3.9 + 2.1) * 0.4, Math.sin(w * 2.3 - u * 1.7 + 1.9) * 0.6 + Math.sin(w * 5.1 + u * 3.3 + 0.4) * 0.4];
}
/** the same line drawn by hand: every point off by up to `amp` px */
export const shaky = (l: readonly P2[], amp: number, size = 60): P2[] => l.map((p) => { const w = waver(p[0], p[1], size); return [p[0] + w[0] * amp, p[1] + w[1] * amp]; });
