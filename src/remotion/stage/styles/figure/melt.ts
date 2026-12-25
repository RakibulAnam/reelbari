import type { P2 } from "../../../recipe";

/**
 * Outlines for a flat style, fast enough for every body in every frame of a customer's browser.
 *
 * `melt` does what recipe/view.ts outlineOf does (convex pieces run together into one soft closed line) many times
 * faster: distances come from the pieces' edge lines, and only the cells near an EDGE of a piece are looked at. Points are
 * stage pixels, y down.
 */
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** one line of a contour walk: which two sides of a cell the line crosses, by which corners are inside */
const WALK: readonly (readonly (readonly [number, number])[])[] = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 0], [1, 2]], [[0, 2]], [[3, 2]], [[2, 3]], [[2, 0]], [[0, 1], [2, 3]], [[2, 1]], [[1, 3]], [[1, 0]], [[0, 3]], []];

/** the room `melt` works in, used again and again: it never waits in the middle, so there is only ever one */
let GRID = new Float64Array(0), NEXT = new Int32Array(0), ROWS = new Int32Array(0), SA = new Float64Array(0), SC = new Float64Array(0), SX = new Float64Array(0);
export type MeltOptions = {
  /** how softly pieces run into one another, px */ blend?: number;
  /** how far outside them the line runs (below 0 inside), px */ grow?: number;
  /** the size of a grid cell, px: 5 is plenty for a body, 3 for a face */ cell?: number;
};
/** Convex pieces melted into one closed outline (or several, holes included: fill with the even-odd rule). */
export function melt(polys: readonly (readonly P2[])[], o: MeltOptions = {}): P2[][] {
  const k = o.blend ?? 0, grow = o.grow ?? 0;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, most = 0;
  // every piece as its edge lines: nx, ny, off (px outside when above 0)
  const ps: { e: Float64Array; n: number; a: number; b: number; c: number; d: number }[] = [];
  for (const q of polys) {
    if (q.length < 3) continue;
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, area = 0;
    for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; area += p[0] * n[1] - n[0] * p[1]; if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; }
    if (Math.abs(area) < 0.5) continue;
    // by slope, so that a row can be read from left to right (below)
    const s = area > 0 ? 1 : -1, e = new Float64Array(q.length * 3); let n = 0, px = q[0][0], py = q[0][1];
    for (let i = 1; i <= q.length; i++) {
      const p = q[i % q.length], dx = p[0] - px, dy = p[1] - py, l = Math.sqrt(dx * dx + dy * dy); if (l < 0.6 && i < q.length) continue;
      if (l > 1e-6) { const u = (dy / l) * s, w = (-dx / l) * s, o = ((px * dy - py * dx) / l) * s; let j = n; while (j && e[j - 3] > u) { e[j] = e[j - 3]; e[j + 1] = e[j - 2]; e[j + 2] = e[j - 1]; j -= 3; } e[j] = u; e[j + 1] = w; e[j + 2] = o; n += 3; }
      px = p[0]; py = p[1];
    }
    ps.push({ e, n, a, b, c, d }); if (n > most * 3) most = n / 3;
    x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d);
  }
  if (!ps.length) return [];
  const cell = Math.max(o.cell ?? 5, Math.max(x1 - x0, y1 - y0) / 150), pad = Math.max(0, grow) + k + cell * 2;
  // the grid is pinned to whole cells, so a body that stands still keeps the very same line
  x0 = Math.floor((x0 - pad) / cell) * cell; y0 = Math.floor((y0 - pad) / cell) * cell; x1 += pad; y1 += pad;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, far = k + Math.max(0, grow) + cell * 2, N = nx * ny, v = N <= GRID.length ? GRID : (GRID = new Float64Array(N * 2)); v.fill(far, 0, N);
  // so far inside that no line can run here, whatever is melted in beside it: only that it is inside matters then
  const deep = grow - cell * 3 - k * 0.5;
  if (SA.length <= most) { SA = new Float64Array(most * 2 + 2); SC = new Float64Array(most * 2 + 2); SX = new Float64Array(most * 2 + 2); }
  if (ROWS.length < ny * 2) ROWS = new Int32Array(ny * 4); for (let j = 0; j < ny; j++) { ROWS[j * 2] = nx; ROWS[j * 2 + 1] = -1; }
  const A = SA, C = SC, X = SX, rows = ROWS;
  for (const p of ps) {
    const i0 = Math.max(0, Math.floor((p.a - far - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((p.c + far - x0) / cell)), j0 = Math.max(0, Math.floor((p.b - far - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((p.d + far - y0) / cell)), E = p.e, n = p.n;
    for (let j = j0; j <= j1; j++) {
      // along one row the distance to a convex piece is a chain of straight stretches, each the distance to one edge line: A its slope, C its
      // height, X where it begins. So each cell asks one edge and not all of them
      const y = y0 + j * cell, row = j * nx; let m = 0;
      for (let q = 0; q < n; q += 3) {
        const a = E[q], c = E[q + 1] * y - E[q + 2]; let from = -Infinity;
        while (m) { const up = a - A[m - 1]; if (up < 1e-12) { if (c <= C[m - 1]) { from = Infinity; break; } from = -Infinity; m--; continue; } from = (C[m - 1] - c) / up; if (from > X[m - 1]) break; from = -Infinity; m--; }
        if (from === Infinity) continue; A[m] = a; C[m] = c; X[m] = from; m++;
      }
      // where this row comes near the piece at all, and where it is deep inside, a cell wide of the mark
      let lo = -Infinity, hi = Infinity, dlo = -Infinity, dhi = Infinity;
      for (let q = 0; q < m; q++) {
        const a = A[q], c = C[q];
        if (a > 1e-9) { const h = (far - c) / a, d = (deep - c) / a; if (h < hi) hi = h; if (d < dhi) dhi = d; } else if (a < -1e-9) { const l = (far - c) / a, d = (deep - c) / a; if (l > lo) lo = l; if (d > dlo) dlo = d; }
        else { if (c > far + 1e-3) hi = -Infinity; if (c > deep - 1e-3) dhi = -Infinity; }
      }
      const a = Math.max(i0, Math.floor((lo - x0) / cell) - 1), b = Math.min(i1, Math.ceil((hi - x0) / cell) + 1); if (!(a <= b)) continue;
      if (a < rows[j * 2]) rows[j * 2] = a; if (b > rows[j * 2 + 1]) rows[j * 2 + 1] = b;
      let da = Math.max(a, Math.ceil((dlo - x0) / cell) + 1), db = Math.min(b, Math.floor((dhi - x0) / cell) - 1); if (!(da <= db)) { da = b + 1; db = b; }
      for (let i = da; i <= db; i++) if (v[row + i] > deep) v[row + i] = deep;
      let q = 0;
      for (let i = a, end = da - 1; ; i++) {
        if (i > end) { if (end === b || db >= b) break; i = db + 1; end = b; }
        const at = row + i, d = v[at]; if (d <= deep) continue;
        const x = x0 + i * cell; while (q + 1 < m && X[q + 1] <= x) q++;
        const w = A[q] * x + C[q]; if (w >= far) continue;
        if (k > 0) { const h = 0.5 + (0.5 * (d - w)) / k; if (h >= 1) v[at] = w; else if (h > 0) v[at] = d + (w - d) * h - k * h * (1 - h) * 0.6; } else if (w < d) v[at] = w;
      }
    }
  }
  if (grow) for (let i = 0; i < N; i++) v[i] -= grow;
  // which side of a cell the line goes on to from each side (-1: none), and the sides in the order they were met
  const next = N * 2 <= NEXT.length ? NEXT : (NEXT = new Int32Array(N * 4)), met: number[] = []; next.fill(-1, 0, N * 2);
  const side = (i: number, j: number, s: number) => (s === 0 ? j * nx + i : s === 1 ? N + j * nx + i + 1 : s === 2 ? (j + 1) * nx + i : N + j * nx + i);
  for (let j = 0; j < ny - 1; j++) {
    // (outside of what was near a piece no line runs)
    const from = Math.max(0, Math.min(rows[j * 2], rows[j * 2 + 2]) - 1), to = Math.min(nx - 1, Math.max(rows[j * 2 + 1], rows[j * 2 + 3]) + 1);
    let a = j * nx + from, l = (v[a] < 0 ? 1 : 0) | (v[a + nx] < 0 ? 8 : 0);
    for (let i = from; i < to; i++, a++) {
      const r = (v[a + 1] < 0 ? 2 : 0) | (v[a + nx + 1] < 0 ? 4 : 0), c = l | r; l = (r >> 1 & 1) | (r & 4) << 1;
      if (c === 0 || c === 15) continue;
      for (const [s, t] of WALK[c]) { const id = side(i, j, s); if (next[id] < 0) met.push(id); next[id] = side(i, j, t); }
    }
  }
  const point = (id: number): P2 => { const up = id >= N, a = up ? id - N : id, b = up ? a + nx : a + 1, t = v[a] / (v[a] - v[b]), i = a % nx, j = (a - i) / nx; return up ? [x0 + i * cell, y0 + (j + t) * cell] : [x0 + (i + t) * cell, y0 + j * cell]; };
  const out: P2[][] = [], near = (cell * 0.7) ** 2;
  for (const start of met) {
    if (next[start] < 0) continue;
    // points that nearly touch make a curve kink
    const thin: P2[] = []; let px = Infinity, py = Infinity;
    for (let id = start; ; ) { const to = next[id]; if (to < 0) break; const p = point(id), dx = p[0] - px, dy = p[1] - py; if (dx * dx + dy * dy > near) { thin.push(p); px = p[0]; py = p[1]; } next[id] = -1; id = to; if (id === start) break; }
    if (thin.length > 5) out.push(tidy(thin));
  }
  return out;
}

/** the steps of the grid taken out of a line, corners kept, and then only the points it needs */
export function tidy(l: P2[], tol = 0.45): P2[] {
  const N = l.length; if (N < 12) return l;
  let X = new Float64Array(N), Y = new Float64Array(N), U = new Float64Array(N), V = new Float64Array(N); const corner = new Uint8Array(N);
  for (let i = 0; i < N; i++) { X[i] = l[i][0]; Y[i] = l[i][1]; }
  for (let i = 0; i < N; i++) { const a = i < 3 ? i - 3 + N : i - 3, b = i + 3 >= N ? i + 3 - N : i + 3, ux = X[i] - X[a], uy = Y[i] - Y[a], vx = X[b] - X[i], vy = Y[b] - Y[i]; if ((ux * vx + uy * vy) / (Math.sqrt((ux * ux + uy * uy) * (vx * vx + vy * vy)) || 1) < 0.42) corner[i] = 1; }
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < N; i++) { if (corner[i]) { U[i] = X[i]; V[i] = Y[i]; continue; } const a = i ? i - 1 : N - 1, b = i === N - 1 ? 0 : i + 1; U[i] = X[i] * 0.5 + (X[a] + X[b]) * 0.25; V[i] = Y[i] * 0.5 + (Y[a] + Y[b]) * 0.25; }
    const x = X, y = Y; X = U; Y = V; U = x; V = y;
  }
  // a point goes when the line is as good without it, but a curve keeps one every few steps
  const out: P2[] = [[X[0], Y[0]]]; let i = 0;
  while (i < N) {
    let j = i + 1; const ax = X[i], ay = Y[i];
    for (let t = i + 2, end = Math.min(N, i + 9); t <= end; t++) {
      // (between two points a corner is never left out)
      if (corner[t - 1]) break;
      const b = t === N ? 0 : t, dx = X[b] - ax, dy = Y[b] - ay, L = (Math.sqrt(dx * dx + dy * dy) || 1) * tol; let ok = true; for (let m = i + 1; m < t; m++) if (!(Math.abs((X[m] - ax) * dy - (Y[m] - ay) * dx) < L)) { ok = false; break; }
      if (!ok) break; j = t;
    }
    if (j < N) out.push([X[j], Y[j]]); i = j;
  }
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
