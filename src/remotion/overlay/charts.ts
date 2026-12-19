import type { Candle, ChartSpec, Datum } from "./spec";

/**
 * Chart geometry (A11): bars, a line, a pie and candlesticks laid out in a box, plus the chart's sockets, the named
 * points the cast can use when a chart is on the stage layer ("line@0.6" for a tug of war on the price line, "bar2"
 * to climb the second bar, "slice1" to sit on a slice). Pure numbers; the views draw them.
 *
 * Rule 33: a data chart (illustrative: false) only ever shows script values; `pushedSeries` moves it to its next
 * script values (`pushTo`), never to an invented shape.
 */
export type Box = { x: number; y: number; w: number; h: number };
export type Pt = { x: number; y: number };

/** a "nice" axis range and ticks (1, 2, 5 × 10^n) that includes zero for bars */
export function niceRange(values: number[], withZero = true): { lo: number; hi: number; ticks: number[] } {
  const vs = values.filter(Number.isFinite);
  let lo = vs.length ? Math.min(...vs) : 0, hi = vs.length ? Math.max(...vs) : 1;
  if (withZero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (hi - lo < 1e-9) { hi = lo + (Math.abs(lo) || 1); }
  const raw = (hi - lo) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map((k) => k * mag).find((s) => s >= raw) ?? 10 * mag;
  const nlo = Math.floor(lo / step) * step, nhi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = nlo; v <= nhi + step * 1e-6 && ticks.length < 12; v += step) ticks.push(+v.toFixed(10));
  return { lo: nlo, hi: nhi, ticks };
}

export type BarGeom = { x: number; y: number; w: number; h: number; value: number; label: string; i: number };
/** bars growing from zero; `grow` 0..1 is how far they have risen (each starts a little after the one before) */
export function barGeom(series: readonly Datum[], box: Box, grow = 1): { bars: BarGeom[]; zeroY: number; range: ReturnType<typeof niceRange> } {
  const range = niceRange(series.map((d) => d.value));
  const n = Math.max(1, series.length), gap = box.w / n;
  const Y = (v: number) => box.y + box.h - ((v - range.lo) / (range.hi - range.lo)) * box.h;
  const zeroY = Y(0);
  const bars = series.map((d, i) => {
    const u = Math.max(0, Math.min(1, grow * (1 + n * 0.12) - i * 0.12));
    const e = 1 - Math.pow(1 - u, 3);
    const top = zeroY + (Y(d.value) - zeroY) * e;
    return { x: box.x + gap * i + gap * 0.16, w: gap * 0.68, y: Math.min(top, zeroY), h: Math.abs(zeroY - top), value: d.value * e, label: d.label, i };
  });
  return { bars, zeroY, range };
}

/** the line's points; `draw` 0..1 is how much of it is drawn so far */
export function lineGeom(series: readonly Datum[], box: Box): { pts: Pt[]; range: ReturnType<typeof niceRange> } {
  const range = niceRange(series.map((d) => d.value), false);
  const n = series.length;
  const pts = series.map((d, i) => ({ x: box.x + (n <= 1 ? box.w / 2 : (box.w * i) / (n - 1)), y: box.y + box.h - ((d.value - range.lo) / (range.hi - range.lo)) * box.h }));
  return { pts, range };
}
/** the point `share` (0..1) of the way along a polyline, by length */
export function along(pts: readonly Pt[], share: number): Pt & { angle: number } {
  if (!pts.length) return { x: 0, y: 0, angle: 0 };
  if (pts.length === 1) return { ...pts[0], angle: 0 };
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  let want = Math.max(0, Math.min(1, Number.isFinite(share) ? share : 0)) * total;
  for (let i = 0; i < lens.length; i++) {
    if (want <= lens[i] || i === lens.length - 1) {
      const u = lens[i] ? Math.min(1, want / lens[i]) : 0, a = pts[i], b = pts[i + 1];
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
    }
    want -= lens[i];
  }
  return { ...pts[pts.length - 1], angle: 0 };
}
/** the polyline cut at `share` of its length (a line that draws itself) */
export function partial(pts: readonly Pt[], share: number): Pt[] {
  if (pts.length < 2) return [...pts];
  const s = Math.max(0, Math.min(1, share));
  if (s >= 1) return [...pts];
  const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  let want = s * total;
  const out: Pt[] = [pts[0]];
  for (let i = 0; i < lens.length; i++) {
    if (want >= lens[i]) { out.push(pts[i + 1]); want -= lens[i]; continue; }
    const u = lens[i] ? want / lens[i] : 0;
    out.push({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * u, y: pts[i].y + (pts[i + 1].y - pts[i].y) * u });
    break;
  }
  return out;
}

export type Slice = { a0: number; a1: number; mid: number; value: number; label: string; share: number; i: number };
/** pie slices clockwise from 12 o'clock (radians); `sweep` 0..1 opens the pie; negatives count as zero */
export function pieGeom(series: readonly Datum[], sweep = 1): Slice[] {
  const vals = series.map((d) => Math.max(0, d.value));
  const total = vals.reduce((a, b) => a + b, 0) || 1;
  let a = -Math.PI / 2;
  const full = Math.PI * 2 * Math.max(0, Math.min(1, sweep));
  return series.map((d, i) => {
    const share = vals[i] / total, a1 = a + share * full;
    const s = { a0: a, a1, mid: (a + a1) / 2, value: d.value, label: d.label, share, i };
    a = a1;
    return s;
  });
}
export function arcPath(cx: number, cy: number, r: number, a0: number, a1: number, inner = 0): string {
  const f = (v: number) => (Math.round(v * 10) / 10).toString();
  if (a1 - a0 <= 1e-4) return "";
  const big = a1 - a0 > Math.PI ? 1 : 0;
  const p = (a: number, rr: number) => `${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
  // a whole circle cannot be one arc: split it
  if (a1 - a0 >= Math.PI * 2 - 1e-3) return arcPath(cx, cy, r, a0, a0 + Math.PI, inner) + " " + arcPath(cx, cy, r, a0 + Math.PI, a1, inner);
  return inner > 0
    ? `M${p(a0, r)} A${f(r)} ${f(r)} 0 ${big} 1 ${p(a1, r)} L${p(a1, inner)} A${f(inner)} ${f(inner)} 0 ${big} 0 ${p(a0, inner)} Z`
    : `M${f(cx)} ${f(cy)} L${p(a0, r)} A${f(r)} ${f(r)} 0 ${big} 1 ${p(a1, r)} Z`;
}

export type CandleGeom = { x: number; w: number; yo: number; yc: number; yh: number; yl: number; up: boolean; i: number; label?: string };
/** candlesticks; `reveal` 0..1 is how many have appeared (the newest one grows from its open) */
export function candleGeom(candles: readonly Candle[], box: Box, reveal = 1): { candles: CandleGeom[]; range: ReturnType<typeof niceRange> } {
  const range = niceRange(candles.flatMap((c) => [c.h, c.l]), false);
  const n = Math.max(1, candles.length), gap = box.w / n;
  const Y = (v: number) => box.y + box.h - ((v - range.lo) / (range.hi - range.lo)) * box.h;
  const shown = reveal * n;
  const out: CandleGeom[] = [];
  candles.forEach((c, i) => {
    if (i >= Math.ceil(shown - 1e-9)) return;
    const u = Math.max(0, Math.min(1, shown - i));
    const close = c.o + (c.c - c.o) * u, high = c.o + (Math.max(c.h, close) - c.o) * u, low = c.o + (Math.min(c.l, close) - c.o) * u;
    out.push({ x: box.x + gap * i + gap / 2, w: gap * 0.62, yo: Y(c.o), yc: Y(close), yh: Y(Math.max(high, c.o, close)), yl: Y(Math.min(low, c.o, close)), up: c.c >= c.o, i, ...(c.label ? { label: c.label } : {}) });
  });
  return { candles: out, range };
}

/** rule 33: a pushed data chart moves only toward its next script values; an illustration may use them freely */
export function pushedSeries(spec: Pick<ChartSpec, "series" | "pushTo">, u: number): Datum[] {
  const to = spec.pushTo ?? [];
  if (!to.length) return [...spec.series];
  const k = Math.max(0, Math.min(1, u));
  return spec.series.map((d, i) => (to[i] === undefined ? d : { ...d, value: d.value + (to[i] - d.value) * k }));
}

/**
 * A chart's sockets in frame px: "line@0.6" (a point 60% along the line), "bar<n>" (the top middle of bar n, from
 * 1), "slice<n>" (the middle of slice n's rim), "candle<n>" (the close of candle n), "top", "base". Unknown names
 * fall back to the chart's centre, so a bind on a misspelt socket still lands on the chart.
 */
export function chartSocket(spec: Pick<ChartSpec, "chart" | "series" | "candles">, box: Box, name: string): Pt {
  const centre = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  const s = String(name ?? "").trim().toLowerCase();
  const m = /^(line|bar|slice|candle)@?(\d+(?:\.\d+)?)$/.exec(s);
  if (s === "top") return { x: centre.x, y: box.y };
  if (s === "base") return { x: centre.x, y: box.y + box.h };
  if (!m) return centre;
  const k = Number(m[2]);
  if (m[1] === "line") { const { pts } = lineGeom(spec.series, box); const share = k > 1 ? (k - 1) / Math.max(1, pts.length - 1) : k; const p = along(pts, share); return { x: p.x, y: p.y }; }
  if (m[1] === "bar") { const b = barGeom(spec.series, box).bars[Math.round(k) - 1]; return b ? { x: b.x + b.w / 2, y: b.y } : centre; }
  if (m[1] === "candle") { const c = candleGeom(spec.candles, box).candles[Math.round(k) - 1]; return c ? { x: c.x, y: c.yc } : centre; }
  const sl = pieGeom(spec.series)[Math.round(k) - 1], r = Math.min(box.w, box.h) / 2;
  return sl ? { x: centre.x + Math.cos(sl.mid) * r * 0.7, y: centre.y + Math.sin(sl.mid) * r * 0.7 } : centre;
}
