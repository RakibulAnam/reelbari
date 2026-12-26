import type React from "react";
import type { Quality } from "../../../remotion/stage/quality";
import type { SceneTimeline } from "../../../remotion/schema";
import type { ShotFrame } from "../../../remotion/stage/shotframe";
import { artStyle } from "../../../remotion/stage/styles/index";
import { flatOf, ownOf, pageAt } from "../../../remotion/stage/pageat";

/**
 * WHERE A STYLE'S OWN PAGE HAS PUT THE PICTURE: a comic lays it in a panel, a notebook further down the sheet, a quilt in a sewn field, and
 * what is over the edge of that is not seen. The page is asked to draw itself with a mark in the place of the picture; the mark is found in
 * what it drew, with every shift and every edge round it. So no style has to tell twice where its panels are.
 */
type P = [number, number]; type Edge = { d: P[]; m: M };
/** a, b, c, d, e, f as in SVG */
type M = readonly [number, number, number, number, number, number];
export type View = { m: M; edges: Edge[]; /** nobody but them is drawn there */ who?: string };
const W = 1080, H = 1920, ONE: M = [1, 0, 0, 1, 0, 0], times = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const go = (m: M, [x, y]: P): P => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], numbers = (s: string): number[] => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) ?? []).map(Number);
function turned(s: unknown): M { let m = ONE; if (typeof s === "string") for (const q of s.matchAll(/(translate|scale|rotate|matrix)\(([^)]*)\)/g)) { const n = numbers(q[2]), c = Math.cos((n[0] * Math.PI) / 180), i = Math.sin((n[0] * Math.PI) / 180); m = times(m, q[1] === "translate" ? [1, 0, 0, 1, n[0], n[1] ?? 0] : q[1] === "scale" ? [n[0], 0, 0, n[1] ?? n[0], 0, 0] : q[1] === "rotate" ? times(times([1, 0, 0, 1, n[1] ?? 0, n[2] ?? 0], [c, i, -i, c, 0, 0]), [1, 0, 0, 1, -(n[1] ?? 0), -(n[2] ?? 0)]) : (n as unknown as M)); } return m; }
/** the corners of a line, its bends left out: an edge is asked for to a few px */
function cornersOf(d: string): P[] {
  const out: P[] = []; let x = 0, y = 0, x0 = 0, y0 = 0; for (const q of d.matchAll(/([a-z])([^a-z]*(?:e-?\d[^a-z]*)*)/gi)) { const c = q[1], C = c.toUpperCase(), n = numbers(q[2]), rel = c !== C, step = ({ H: 1, V: 1, Q: 4, S: 4, C: 6, A: 7 } as Record<string, number>)[C] ?? 2; if (C === "Z") { x = x0; y = y0; continue; }
    for (let i = 0; i + step <= n.length; i += step) { if (C === "H") x = n[i] + (rel ? x : 0); else if (C === "V") y = n[i] + (rel ? y : 0); else { x = n[i + step - 2] + (rel ? x : 0); y = n[i + step - 1] + (rel ? y : 0); } if (C === "M" && !i) { x0 = x; y0 = y; } out.push([x, y]); } } return out;
}
const within = (l: readonly P[], [x, y]: P): boolean => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
/* eslint-disable @typescript-eslint/no-explicit-any -- what a page drew is read as it comes */
const lineOf = (e: any): P[] => { const p = e?.props ?? {}, n = (k: string) => Number(p[k] ?? 0); return typeof p.d === "string" ? cornersOf(p.d) : e?.type === "circle" ? Array.from({ length: 20 }, (_, i): P => [n("cx") + n("r") * Math.cos(i * 0.314159), n("cy") + n("r") * Math.sin(i * 0.314159)]) : e?.type === "rect" ? [[n("x"), n("y")], [n("x") + n("width"), n("y")], [n("x") + n("width"), n("y") + n("height")], [n("x"), n("y") + n("height")]] : []; };
const kids = (n: any, f: (e: any) => void): void => { if (Array.isArray(n)) for (const x of n) kids(x, f); else if (n && typeof n === "object" && n.props) f(n); };
function found(root: any): View[] {
  const cuts = new Map<string, P[]>(), out: View[] = [], cut = (n: any): void => kids(n, (e) => { if (e.type === "clipPath") kids(e.props.children, (q) => { const l = lineOf(q); if (l.length) cuts.set(e.props.id, l); }); else cut(e.props.children); });
  const walk = (n: any, m: M, edges: Edge[]): void => kids(n, (e) => { const p = e.props; if (e.type === "clipPath" || e.type === "defs" || e.type === "mask") return; const own = /url\(#([^)]+)\)/.exec(String(p.clipPath ?? ""))?.[1], here = times(m, turned(p.transform)), l = own ? cuts.get(own) : undefined, now = l ? [...edges, { d: l, m: here }] : edges; if (p["data-pic"]) { out.push({ m: here, edges: now, ...(p["data-pic"] === true ? {} : { who: p["data-pic"] }) }); return; } walk(p.children, here, now); });
  cut(root); walk(root, ONE, []); return out;
}
const mark = (who: string | true, key?: string) => ({ type: "g", props: { "data-pic": who }, key: key ?? null }) as unknown as React.ReactElement;
/** every place where this very moment is drawn; null: the picture is the page */
export function viewsIn(t: SceneTimeline, sf: ShotFrame, at: { index: number; frame: number; dur: number; from: number }, shot: (f: number) => ShotFrame): View[] | null {
  const style = artStyle(t.template); if (!style.page) return null;
  try {
    const page = pageAt(style, flatOf(sf), at.dur, t.fps || 30, ownOf(t, style, sf.pl.shot), { step: 0 } as Quality, (f) => flatOf(shot(f))) as any; if (!page) return null;
    const one = (a: { who: string }) => mark(a.who, a.who), pic = (f: number, key: string) => (f === at.frame ? mark(true, key) : null), s = page.sheets?.(one, "v", pic), l = found(s ? [s.under.map((q: any) => q.node), s.over] : page.draw(one, "v", pic)); return l;
  } catch { return null; }
}
export type Placer = { point: (x: number, y: number) => P; k: number; /** the share of a box (0..1 of the page) that is on it */ share: (b: readonly number[]) => number; /** how much of the page it is */ size: number };
/** the largest place where somebody is drawn, as shifts of picture shares */
export function placerFor(views: readonly View[], who: string, box: readonly number[]): Placer | null {
  let best: Placer | null = null, most = -1; for (const w of views) {
    if (w.who && w.who !== who) continue; const back = w.edges.map((e) => e.d.map((p) => go(e.m, p))), free = (x: number, y: number) => x > 0 && x < W && y > 0 && y < H && back.every((l) => within(l, [x, y])), point = (x: number, y: number): P => { const [a, b] = go(w.m, [x * W, y * H]); return [a / W, b / H]; }, share = (b: readonly number[]) => { let n = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const [x, y] = point(b[0] + ((b[2] - b[0]) * (i + 0.5)) / 12, b[1] + ((b[3] - b[1]) * (j + 0.5)) / 12); if (free(x * W, y * H)) n++; } return n / 144; };
    const k = Math.hypot(w.m[0], w.m[1]), s = share(box) * k * k; if (s > most) { most = s; let n = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 20; j++) if (free(((i + 0.5) / 12) * W, ((j + 0.5) / 20) * H)) n++; best = { point, k, share, size: n / 240 }; }
  } return best;
}
