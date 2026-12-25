import React from "react";
import type { P2 } from "../../../recipe";
import { hsl, lum, num, parse, type Paint, type ShapeProps } from "../../restyle";
import { inksNow, isWeak } from "./mood";
import { INK, PAPER, atNight, blend, boxOf, dotsIn, flatten, outside, pen, print, rowsOf, shadeOf, shineOf, strip, swell, type Page } from "./ink";

/**
 * Any solid thing of the world in ink: a flat colour, a hard shadow on the far side that breaks into dots, and a line
 * that swells away from the light. Worked out once for each outline and colour, then kept.
 */
const HERE: Page = { x: 0, y: 0 };
export type Solid = {
  w: number; /** px of the drawing to one px of the page (a prop is drawn in units of its own) */ unit?: number; gap?: number;
  /** how much of its width lies in shadow */ deep?: number; night?: boolean; /** no line round it */ bare?: boolean; /** the colour is an ink already: do not mix it again */ raw?: boolean;
};
type Pass = { key: string } & React.SVGProps<SVGPathElement>;
const memo = new Map<string, Pass[]>();
/** at night everything turns violet but what gives light: a lit window or a lamp stays yellow */
export const lampOr = (c: string): string => { const q = parse(c); return q && q[0] > 215 && q[1] > 165 && q[2] < 185 && q[0] - q[2] > 60 ? "#ffd21a" : atNight(c); };
/** the passes that draw one outline, in order */
export function passes(d: string, fill: string, o: Solid): Pass[] {
  const weak = isWeak(), key = `${weak ? 1 : 0}${d}|${fill}|${o.w}|${o.unit ?? 1}|${o.gap ?? 0}|${o.deep ?? 0}|${o.night ? 1 : 0}${o.bare ? 1 : 0}${o.raw ? 1 : 0}`, had = memo.get(key); if (had) return had;
  const u = o.unit ?? 1, ls = flatten(d, 9 * u), b = boxOf(ls), size = Math.max(b.x1 - b.x0, b.y1 - b.y0) / u, thin = Math.min(b.x1 - b.x0, b.y1 - b.y0) / u, dark = lum(parse(fill) ?? [128, 128, 128]) < 0.17, col = o.night ? lampOr(fill) : o.raw ? fill : print(fill), out: Pass[] = [];
  const line: Pass[] = o.bare ? [] : [{ key: "l", d, ...pen(o.w) }];
  if (dark && !o.night) {
    out.push({ key: "f", d, fill: INK, fillRule: "evenodd" });
    if (size > 46 && thin > 16) { const g = 5 * u, s = strip(rowsOf(ls, g, HERE), g, HERE, (a, c, k) => { const l = c - a; return l < 18 * u ? null : [a + Math.min(l * 0.1, 9 * u), a + Math.min(l * 0.1, 9 * u) + Math.min(l * 0.16, 12 * u) * (k % 3 ? 1 : 0.6)]; }); if (s) out.push({ key: "h", d: s, fill: shineOf(fill) }); }
    out.push(...line);
  } else {
    out.push({ key: "f", d, fill: col, fillRule: "evenodd" });
    if (size > 34 && thin > 14) {
      const gap = (o.gap ?? 11) * (weak ? 1.9 : /* (something wide is seen from farther: its dots are the coarser screen) */ size > 420 ? 1.35 : 1) * u, g = Math.max(3, Math.min(6, size / 40)) * (weak ? 2 : 1) * u, tone = o.night ? blend(col, "#0d0722", 0.5) : shadeOf(col), k = o.deep ?? 0.22, cap = 74 * u, deep = (l: number) => Math.min(l * k, cap), hard = strip(rowsOf(ls, g, HERE), g, HERE, (a, c) => [c - deep(c - a), c]);
      if (hard) out.push({ key: "s", d: hard, fill: tone });
      for (const q of dotsIn(rowsOf(ls, gap, HERE), gap, HERE, (x, a, c) => { const l = c - a, s = c - deep(l), run = Math.min(l * 0.55, gap * (weak ? 2.6 : 8)); return x > s ? 0 : 1 - (s - x) / run; }, weak ? 3 : 5)) out.push({ key: `d${q.w.toFixed(1)}`, d: q.d, ...pen(q.w, tone) });
    }
    out.push(...line);
    if (!o.bare && size > (weak ? 200 : 60)) { const e = swell(ls.map((pts) => ({ pts: close(pts), closed: false })), o.w * 0.9, false, outside(ls)); if (e) out.push({ key: "b", d: e, fill: INK }); }
  }
  if (memo.size > 2600) memo.clear(); memo.set(key, out); return out;
}
/** long straight sides get points of their own, or the brush would have nothing to swell along */
const close = (p: P2[]): P2[] => { const out: P2[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.min(12, Math.max(1, Math.round(l / 24))); for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } return out; };
export const Shape: React.FC<{ d: string; fill: string; o: Solid; transform?: string }> = ({ d, fill, o, transform }) => <g transform={transform}>{passes(d, fill, o).map(({ key, ...p }) => <path key={key} {...p} />)}</g>;

const f1 = (v: number) => v.toFixed(1);
/** the outline of any closed shape as a path; null for lines and words */
export function pathOfShape(tag: string, p: ShapeProps): string | null {
  const n = (k: string) => num(p[k]);
  switch (tag) {
    case "path": return typeof p.d === "string" ? p.d : null;
    case "rect": { const x = n("x"), y = n("y"), w = n("width"), h = n("height"), r = Math.min(num(p.rx, num(p.ry)), w / 2, h / 2); if (w <= 0 || h <= 0) return null; return r > 0.5 ? `M${f1(x + r)} ${f1(y)}H${f1(x + w - r)}Q${f1(x + w)} ${f1(y)} ${f1(x + w)} ${f1(y + r)}V${f1(y + h - r)}Q${f1(x + w)} ${f1(y + h)} ${f1(x + w - r)} ${f1(y + h)}H${f1(x + r)}Q${f1(x)} ${f1(y + h)} ${f1(x)} ${f1(y + h - r)}V${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y)}Z` : `M${f1(x)} ${f1(y)}H${f1(x + w)}V${f1(y + h)}H${f1(x)}Z`; }
    case "circle": case "ellipse": { const rx = tag === "circle" ? n("r") : n("rx"), ry = tag === "circle" ? rx : n("ry"), x = n("cx"), y = n("cy"); return rx > 0 && ry > 0 ? `M${f1(x - rx)} ${f1(y)}A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(x + rx)} ${f1(y)}A${f1(rx)} ${f1(ry)} 0 1 1 ${f1(x - rx)} ${f1(y)}Z` : null; }
    case "polygon": { const q = String(p.points ?? "").trim().split(/[\s,]+/); let d = ""; for (let i = 0; i + 1 < q.length; i += 2) d += `${i ? "L" : "M"}${q[i]} ${q[i + 1]}`; return d ? `${d}Z` : null; }
  }
  return null;
}

const small = (tag: string, p: ShapeProps) => (tag === "circle" ? num(p.r) < 8 : tag === "ellipse" ? Math.max(num(p.rx), num(p.ry)) < 9 : tag === "rect" ? Math.min(num(p.width), num(p.height)) < 9 : false);
/** a wall or a floor seen through a lens comes back here in the ink it already has, or a shade of it: it is not mixed twice */
const isInk = (c: string): boolean => { const q = parse(c); if (!q) return false; const [h, s] = hsl(q), i = inksNow(); return [i.wall, i.floor, i.lid].some((w) => { const [a, b] = hsl(parse(w)!); return Math.abs(((h - a + 540) % 360) - 180) < 13 && s < b + 0.45; }); };
/** How the plain shapes of a set piece, a prop or a building are inked, by how far away they stand. */
/** Smoke is drawn as a small cloud of solid paper with one hard shadow: it does not fade, it shrinks, and nothing is seen through it. */
function puff(cx: number, cy: number, r: number, fill: string, w: number, transform?: string): object[] {
  const n = 6, turn = (Math.round(cx * 0.05) % 6) * 0.35, at = (i: number, k: number) => { const a = turn + (i / n) * Math.PI * 2; return `${(cx + Math.cos(a) * r * k).toFixed(1)} ${(cy + Math.sin(a) * r * k * 0.86).toFixed(1)}`; }, a = (r * 0.52).toFixed(1);
  const d = `M${at(0, 0.82)}${Array.from({ length: n }, (_, i) => `A${a} ${a} 0 0 1 ${at(i + 1, 0.82)}`).join("")}Z`, x = cx + r * 0.72, y = cy + r * 0.5;
  return [{ as: "path", transform, d, fill, stroke: INK, strokeWidth: w * 1.2, strokeLinejoin: "round" }, { as: "path", transform, d: `M${(x - r * 0.1).toFixed(1)} ${(y - r * 0.75).toFixed(1)}Q${x.toFixed(1)} ${y.toFixed(1)} ${(x - r * 1.15).toFixed(1)} ${(y + r * 0.12).toFixed(1)}Q${(x - r * 0.35).toFixed(1)} ${(y - r * 0.12).toFixed(1)} ${(x - r * 0.1).toFixed(1)} ${(y - r * 0.75).toFixed(1)}Z`, fill: shadeOf(fill), stroke: "none" }];
}
export function inked(depth: "far" | "mid" | "near", o: { night?: boolean; black?: boolean; /** another way to mix a colour */ mix?: (c: string) => string; /** what a window's glass is filled with */ sky?: string } = {}): Paint {
  const base = depth === "far" ? 2.4 : depth === "mid" ? 3.4 : 4.4, plain = memoStroke();
  return (tag, p, ctx) => {
    const night = o.night ?? ctx.dark, sw = num(p.strokeWidth), had = !!p.stroke && p.stroke !== "none" && sw !== 0, rgb = parse(p.fill), op = num(p.opacity, 1), tone = (c: unknown) => (o.black ? INK : night ? lampOr(String(c)) : (o.mix ?? (isInk(String(c)) ? String : print))(String(c)));
    if (tag === "image") return p;
    if (tag === "text") return { ...p, fill: o.black ? PAPER : rgb && lum(rgb) > 0.4 ? print(String(p.fill)) : INK, stroke: undefined };
    if (op < 0.5 && !had) return null;
    if (!rgb && String(p.fill).startsWith("rgba")) return null;
    const url = !rgb && String(p.fill).startsWith("url(");
    // a soft stain or a glow has no plate to be printed from; a window's sky is one flat colour
    if (url && !/rect/.test(tag)) return null;
    // something drawn small and blown up (a prop has units of its own): its pen tells how much
    const unit = had && sw > 0 && sw < 60 ? Math.max(0.25, Math.min(4, sw / 4)) : 1, w = had ? Math.max(base * unit * 0.9, Math.min(sw, 6) * 0.9) : base;
    if (!rgb && !url) return had ? { ...p, ...plain(p, tone, w, sw), opacity: op < 1 ? Math.max(0.75, op) : undefined } : p;
    const fill = url ? o.sky ?? "#7fd4f5" : String(p.fill), d = pathOfShape(tag, p); if (!d) return { ...p, fill: tone(fill) };
    if (o.black) return { as: "path", d, transform: p.transform, fill: INK, stroke: INK, strokeWidth: had ? w : 0, clipPath: p.clipPath };
    const keepT = { as: "path", transform: p.transform, clipPath: p.clipPath, ...(op < 1 ? { opacity: Math.max(0.8, op) } : {}) }, big = tag === "rect" && num(p.width) >= 700 && num(p.height) >= 300;
    if (big || url) return { ...keepT, d, fill: tone(fill), stroke: big ? "none" : INK, strokeWidth: w * 1.3 };
    if (small(tag, p)) return { ...keepT, d, fill: lum(rgb!) < 0.2 ? INK : tone(fill), ...(had ? { stroke: INK, strokeWidth: w * 0.75 } : { stroke: "none" }) };
    const rx = num(p.rx) || num(p.r), ry = num(p.ry) || num(p.r);
    if (!had && ry > 14 && rx < ry * 1.3 && p.opacity !== undefined && (tag === "circle" || tag === "ellipse")) return puff(num(p.cx), num(p.cy), ry * 0.72 * Math.sqrt(Math.max(0.15, op)), tone(fill), w, keepT.transform as string | undefined) as unknown as ShapeProps[];
    if (!had) return { ...keepT, d, fill: tone(fill), ...(tag === "circle" && num(p.r) > 24 || tag === "ellipse" && num(p.ry) > 24 ? /* a puff of smoke is a shape with an edge */ { stroke: INK, strokeWidth: w } : { stroke: "none" }), ...(p.fillRule ? { fillRule: p.fillRule } : {}) };
    // far things fade into the paper of the page: they are never louder than whoever stands in front
    const own = !night && !o.mix && isInk(fill), faded = depth === "far" && !night && !own;
    return passes(d, faded ? blend(print(fill), inksNow().far, 0.55) : fill, { w, unit, night, raw: faded || own, gap: depth === "far" ? 9 : 11 }).map(({ key: _, ...q }) => ({ ...keepT, ...q })) as unknown as ShapeProps[];
  };
}
/** lines that are only lines: dark ones are ink, coloured ones keep their colour, a thick one gets an edge by its dark side only */
const memoStroke = () => (p: ShapeProps, tone: (c: unknown) => string, w: number, sw: number): ShapeProps => { const rgb = parse(p.stroke), ink = !rgb || lum(rgb) < 0.3; return { fill: "none", stroke: ink ? INK : tone(p.stroke), strokeWidth: ink ? Math.max(sw, Math.min(w, sw * 1.4)) : sw, strokeLinecap: (p.strokeLinecap as "round") ?? "round", strokeLinejoin: "round" }; };
