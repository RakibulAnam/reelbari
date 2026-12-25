import React from "react";
import type { P2 } from "../../../recipe";
import { useQuality } from "../../quality";
import { hsl, lum, num, parse, type Paint } from "../../restyle";
import { CLOTH, FAR_INK, GOLD, INK, along, flatten, hexMix, jog, lie, sew, threadOf, type Grain, type Stitches, type Thread } from "./thread";

/**
 * Whatever is not a person (set pieces, props, vehicles, designed things, water, marks) comes as plain shapes. `sewn`
 * walks such a drawing and sews every shape: cloth underneath, rows of thread that follow the shape, a dark back stitch
 * round it. A shape that has not changed is the very same element as in the frame before, so a standing set costs
 * nothing: neither the needlework nor React does it twice.
 */
const none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** the threads of one filled patch; `w` is how thick the thread is */
export const Threads: React.FC<{ st: Stitches; t: Thread; w: number; plain?: boolean; /** without the light on it: that is for people */ dull?: boolean; /** in a group that has round ends already */ capped?: boolean }> = ({ st, t, w, plain, dull, capped }) => {
  // On a weak phone every stitch stays, but the light on it goes: that is the longest path of a patch, drawn a second time.
  // What stands further off has two tints there, not three
  // (the cloth under them is the darkest tint: two threads of lighter tints over it are enough. What stands further off gets one)
  const lite = useQuality().lite, ends = capped ? ({ fill: "none" } as const) : none, W = Math.round(w * 100) / 100, by = plain ? [st[0] + st[1]] : [st[0], st[1] + (lite ? "" : st[2])];
  return <>
    {by.map((d, i) => (d ? <path key={i} d={d} {...ends} strokeWidth={W} stroke={t.tints[i]} /> : null))}
    {plain || dull || lite || !st[0] ? null : <path d={st[0]} {...ends} stroke={t.shine} strokeWidth={Math.round(w * 28) / 100} transform={`translate(${(-w * 0.12).toFixed(2)} ${(-w * 0.17).toFixed(2)})`} opacity={0.6} />}
  </>;
};
/** a dark back stitch over a faint line, so an outline holds together at the size of a phone */
export const Outline: React.FC<{ under: string; d: string; w: number; color?: string; plain?: boolean }> = ({ under, d, w, color = INK, plain }) => {
  // further off, or small: the line itself, broken as a back stitch is
  if (plain) return <path d={under} {...none} stroke={color} strokeWidth={w} strokeDasharray={`${(w * 5).toFixed(1)} ${(w * 1.7).toFixed(1)}`} />;
  return <g {...none}><path d={under} stroke={color} strokeWidth={w * 0.62} opacity={0.5} /><path d={d} stroke={color} strokeWidth={w} /></g>;
};

export type Depth = "far" | "mid" | "near";
/** how the needlework is done at each distance: far things in thin pale thread, near ones thick and full */
const HAND: Record<Depth, { gap: number; len: number; rest: number; w: number; soft: number; line: number; ink: string }> = {
  far: { gap: 11, len: 26, rest: 9, w: 6, soft: 0.16, line: 3, ink: "#7a4a58" },
  mid: { gap: 10, len: 26, rest: 6, w: 7, soft: 0.07, line: 3.6, ink: FAR_INK },
  near: { gap: 8.6, len: 23, rest: 4, w: 7.4, soft: 0, line: 4.6, ink: INK },
};
const NAMED: Record<string, string> = { white: "#ffffff", black: "#000000", red: "#d0342c", gold: "#e3ac3a", yellow: "#f2c53d", gray: "#888888", grey: "#888888" };
const hexOf = (c: unknown): string | null => { if (typeof c !== "string") return null; const q = NAMED[c.toLowerCase()] ?? c; const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?/.exec(q); if (m) return m[4] !== undefined && Number(m[4]) < 0.3 ? null : `#${[m[1], m[2], m[3]].map((v) => Math.round(Number(v)).toString(16).padStart(2, "0")).join("")}`; const p = parse(q); return p ? `#${p.map((v) => v.toString(16).padStart(2, "0")).join("")}` : null; };
const n2 = (v: number) => Math.round(v * 100) / 100;
/** a shape's outline as a path */
export function pathOf(tag: string, p: Record<string, unknown>): string | null {
  switch (tag) {
    case "path": return typeof p.d === "string" ? p.d : null;
    case "rect": { const x = num(p.x), y = num(p.y), w = num(p.width), h = num(p.height), r = Math.min(num(p.rx, num(p.ry)), w / 2, h / 2); if (!(w > 0 && h > 0)) return null; return r > 0.5 ? `M${n2(x + r)} ${n2(y)}H${n2(x + w - r)}Q${n2(x + w)} ${n2(y)} ${n2(x + w)} ${n2(y + r)}V${n2(y + h - r)}Q${n2(x + w)} ${n2(y + h)} ${n2(x + w - r)} ${n2(y + h)}H${n2(x + r)}Q${n2(x)} ${n2(y + h)} ${n2(x)} ${n2(y + h - r)}V${n2(y + r)}Q${n2(x)} ${n2(y)} ${n2(x + r)} ${n2(y)}Z` : `M${n2(x)} ${n2(y)}H${n2(x + w)}V${n2(y + h)}H${n2(x)}Z`; }
    case "circle": case "ellipse": { const x = num(p.cx), y = num(p.cy), a = tag === "circle" ? num(p.r) : num(p.rx), b = tag === "circle" ? num(p.r) : num(p.ry); return a > 0 && b > 0 ? `M${n2(x - a)} ${n2(y)}A${n2(a)} ${n2(b)} 0 1 1 ${n2(x + a)} ${n2(y)}A${n2(a)} ${n2(b)} 0 1 1 ${n2(x - a)} ${n2(y)}Z` : null; }
    case "line": return `M${num(p.x1)} ${num(p.y1)}L${num(p.x2)} ${num(p.y2)}`;
    case "polygon": case "polyline": { const q = String(p.points ?? "").match(/-?[\d.]+(?:e-?\d+)?/g); if (!q || q.length < 4) return null; let d = ""; for (let i = 0; i + 1 < q.length; i += 2) d += `${i ? "L" : "M"}${q[i]} ${q[i + 1]}`; return tag === "polygon" ? `${d}Z` : d; }
  }
  return null;
}
/** how much bigger a transform makes things */
export function growth(t: unknown): number { if (typeof t !== "string") return 1; let k = 1; for (const m of t.matchAll(/scale\(\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?/g)) { const a = Math.abs(Number(m[1])), b = m[2] === undefined ? a : Math.abs(Number(m[2])); k *= Math.sqrt(Math.max(1e-4, a * b)); } return k; }

const memo = new Map<string, React.ReactElement | null>();
const keep = (k: string, v: React.ReactElement | null) => { if (memo.size > 5000) { let i = 0; for (const q of memo.keys()) { memo.delete(q); if (++i > 1200) break; } } memo.set(k, v); return v; };
/** the size of thread for a drawing shown `k` times as large: in steps, so a thing that grows is not sewn anew in every frame */
export const stepOf = (k: number) => Math.pow(1.3, Math.round(Math.log(Math.max(0.01, k)) / Math.log(1.3)));

/** One shape, sewn. `k`: how much larger than its own numbers it is shown. */
export function sewShape(tag: string, p: Record<string, unknown>, depth: Depth, shown: number, night = false): React.ReactElement | null {
  const d = pathOf(tag, p); if (!d) return null;
  // (sewn for the step, not for the size itself: what is kept goes by the step, and the frame that happens to be drawn first must not decide)
  const s = stepOf(shown), k = s, op = num(p.opacity, 1) * (p.fill !== "none" ? num(p.fillOpacity, 1) : 1), blur = /blur/.test(String((p.style as { filter?: string } | undefined)?.filter ?? "")), key = `${depth}${night ? "n" : ""}|${s.toFixed(3)}|${p.fill}|${p.stroke}|${p.strokeWidth}|${op.toFixed(2)}|${blur ? 1 : 0}|${p.fillRule ?? ""}|${p.strokeDasharray ?? ""}|${p.transform ?? ""}|${d}`;
  const had = memo.get(key); if (had !== undefined) return had;
  const H = HAND[depth], filled = p.fill !== "none" && p.fill !== undefined && p.fill !== "transparent" && tag !== "line", stroke = p.stroke === "none" ? null : hexOf(p.stroke), sw = num(p.strokeWidth, 1) * k;
  let fill = filled ? hexOf(p.fill) ?? (String(p.fill).startsWith("url(") && !blur && num(p.width) < 1000 ? "#a9b7c4" : null) : null;
  // gloss, soft shadows and haze are painter's tricks: thread has none. A soft light becomes rings of gold stitches
  const light = String(p.fill).startsWith("url(") && (tag === "circle" || tag === "ellipse") ? true : fill && op < 0.6 && !stroke && (() => { const [h, sat, l] = hsl(parse(fill)!); return h > 35 && h < 65 && sat > 0.5 && l > 0.55; })();
  if (fill && (op < 0.42 || blur || (tag === "ellipse" && lum(parse(fill)!) < 0.3 && num(p.rx) > num(p.ry) * 2.6 && op < 0.95)) && !stroke && !light) return keep(key, null);
  const polys = flatten(d, Math.max(0.4, 5 / s)), rows = polys.map((q) => q.line), box = lie(rows), W = box.w * k, Ht = box.h * k, least = Math.min(W, Ht), G = p.transform as string | undefined;
  if (!rows.length || !(Math.max(W, Ht) > 1.2)) return keep(key, null);
  // a colour only the browser knows (a crowd's clothes): its own cloth, with light and dark threads laid over it
  if (filled && /^(?:var|color-mix)\(/.test(String(p.fill))) {
    // (one edge, one row of light thread: there are many of them)
    const st = least > 26 ? sew(rows, grainFor(box, "#7a5a9a", W, Ht), { gap: 7.4 / s, len: 17 / s, rest: 4 / s, seed: Math.round(box.w * 3) }) : null, line = stroke ? hexMix(stroke, INK, 0.3) : null;
    return keep(key, <g transform={G}><path d={d} fill={String(p.fill)} stroke={line ?? "none"} strokeWidth={3.4 / s} strokeDasharray={`${n2(15 / s)} ${n2(4 / s)}`} strokeLinecap="round" strokeLinejoin="round" />{st ? <path d={st[0] + st[1]} {...none} stroke="#fff6e2" strokeWidth={4.4 / s} opacity={0.34} /> : null}</g>);
  }
  if (light) { if (least < 60) return keep(key, null); const rings = [0.45, 0.7, 0.95].map((q) => along(ellipse(box.x, box.y, (box.w / 2) * q, (box.h / 2) * q), true, 15 / s, 17 / s)); return keep(key, <g transform={G} {...none}><path d={rings.join("")} stroke={GOLD} strokeWidth={4.4 / s} opacity={0.8} /></g>); }
  if (op < 0.6 && fill) fill = hexMix(fill, night ? "#2a3768" : CLOTH, 0.4);
  const out: React.ReactNode[] = [], rule = p.fillRule === "evenodd" ? ("evenodd" as const) : undefined;
  if (fill) {
    const big = W * Ht > 200000 && least > 260; if (big && !night) { const c = parse(fill)!, [, , lig] = hsl(c); if (Math.max(...c) - Math.min(...c) < 62 && lig > 0.25 && fill !== "#fffaf0") fill = hexMix(fill, dyeOf(fill, lig), lig > 0.7 ? 0.82 : 0.66); }
    const soft = H.soft + (big ? 0.06 : 0), t = threadOf(fill, soft);
    if (least < 11) out.push(<path key="f" d={d} fill={t.tints[0]} fillRule={rule} />);
    else {
      const g = grainFor(box, fill, W, Ht), fine = least < 26 ? 0.62 : least < 54 ? 0.8 : 1;
      // a whole wall is a patch of cloth, quilted down with a few rows of running stitch; everything smaller is filled with thread
      const st = big ? sew(rows, g, { gap: 28 / s, len: 34 / s, rest: 22 / s, seed: 5 }) : sew(rows, g, { gap: (H.gap * fine) / s, len: (H.len * fine) / s, rest: (H.rest * fine) / s, seed: Math.round(box.w * 3 + box.h) });
      out.push(<path key="f" d={d} fill={big ? hexMix(t.tints[0], t.tints[1], 0.35) : depth === "far" ? hexMix(t.base, t.tints[1], 0.62) : depth === "mid" ? hexMix(t.base, t.tints[0], 0.35) : t.base} fillRule={rule} />);
      if (big) out.push(<path key="q" d={st.join("")} {...none} stroke={t.tints[1]} strokeWidth={5 / s} />);
      else out.push(<Threads key="t" st={st} t={t} w={(H.w * fine) / s} plain={depth !== "near"} dull />);
    }
  }
  if (stroke) {
    const dark = lum(parse(stroke)!) < 0.36;
    if (fill || (dark && sw < 9)) {
      const small = Math.max(W, Ht) < 90, w = Math.min(H.line, small ? 3 : 9, fill ? Math.max(2, least * 0.16) : Math.max(2.4, sw)) / s, len = (small ? 9 : 17) / s, c = dark ? H.ink : threadOf(stroke, H.soft).tints[2];
      out.push(<Outline key="o" under={d} d={polys.map((q) => along(q.line, q.closed, len, 3.4 / s)).join("")} w={w} color={c} plain={depth !== "near" || least < 50} />);
    } else if (sw < 9) {
      const t = threadOf(stroke, H.soft), w = Math.max(2.6, Math.min(6, sw)) / s; out.push(<g key="o" {...none}><path d={d} stroke={t.base} strokeWidth={w * 0.6} opacity={0.45} /><path d={polys.map((q) => along(q.line, q.closed, 14 / s, 4 / s)).join("")} stroke={t.tints[0]} strokeWidth={w} /></g>);
    } else {
      // a thick line (a pole, a handlebar, a rope) is a cord: a dark edge, its colour, and threads laid over it
      const t = threadOf(stroke, H.soft), n = Math.max(1, Math.min(16, Math.round(sw / 9))), dash = polys.flatMap((q) => Array.from({ length: n }, (_, i) => along(shifted(q.line, (((i + 0.5) / n - 0.5) * sw * 0.86) / k), q.closed, (20 + 5 * jog(i, 1)) / s, 4 / s)));
      out.push(<g key="o" {...none}>{dark ? null : <path d={d} stroke={H.ink} strokeWidth={(sw + (depth === "near" ? 6 : 3)) / k} />}<path d={d} stroke={t.base} strokeWidth={sw / k} />{[0, 1, 2].map((c) => dash.filter((_, i) => i % 3 === c).join("")).map((q, i) => (q ? <path key={i} d={q} stroke={t.tints[i]} strokeWidth={Math.min(7, (sw / n) * 0.8) / s} /> : null))}</g>);
    }
  }
  if (!out.length) return keep(key, null);
  const thin = op < 0.98 && op >= 0.6 ? op : undefined;
  return keep(key, G || thin !== undefined ? <g transform={G} opacity={thin}>{out}</g> : <React.Fragment>{out}</React.Fragment>);
}
/** nobody quilts with plaster and concrete: a big pale or grey surface is a length of dyed cloth, always the same one for the same colour */
const LIGHT_DYE = ["#e2ad48", "#d9866a", "#93b56c", "#74aeb2"], DEEP_DYE = ["#b95a44", "#4f7796", "#bf8436", "#5f8f63"];
export const dyeOf = (fill: string, light: number): string => { const c = parse(fill)!, q = jog(c[0], c[1], c[2] + 3); return (light > 0.6 ? LIGHT_DYE : DEEP_DYE)[Math.floor(q * 3.999)]; };
const ellipse = (x: number, y: number, a: number, b: number): P2[] => Array.from({ length: 40 }, (_, i) => { const q = (i / 40) * Math.PI * 2 - 1.57; return [x + Math.cos(q) * a, y + Math.sin(q) * b]; });
/** a line moved sideways */
export const shifted = (l: readonly P2[], by: number): P2[] => (Math.abs(by) < 0.01 ? [...l] : l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; return [p[0] - (dy / m) * by, p[1] + (dx / m) * by]; }));
/** which way the threads of a shape run: the way it is long; a square one goes by its colour, so neighbours differ */
function grainFor(b: ReturnType<typeof lie>, fill: string, W: number, H: number): Grain {
  const c = parse(fill)!, q = jog(c[0], c[1], c[2]), lean = (q - 0.5) * 12;
  return { x: b.x, y: b.y, rot: b.k > 1.55 ? b.rot + lean * 0.3 : W > H * 1.2 ? lean : H > W * 1.2 ? 90 + lean : [6, 84, 38, -38][Math.floor(q * 3.99)] };
}

type Els = React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>;
const DOWN = ["fill", "stroke", "strokeWidth", "fillRule"] as const, SHAPES = new Set(["path", "rect", "circle", "ellipse", "line", "polygon", "polyline"]), AS_IS = new Set(["defs", "clipPath", "mask", "linearGradient", "radialGradient", "pattern", "filter", "image", "stop"]);
export type WalkOptions = { depth: Depth; k: number; night?: boolean; /** a shape this drawing wants done otherwise: undefined leaves it to the needle */ own?: (tag: string, p: Record<string, unknown>, k: number) => React.ReactNode | undefined };
/** A whole drawing, sewn shape by shape. */
export function sewn(node: React.ReactNode, o: WalkOptions, from: Record<string, unknown> = {}, k = o.k): React.ReactNode {
  if (Array.isArray(node)) return node.map((n, i) => { const q = sewn(n, o, from, k); return React.isValidElement(q) ? React.cloneElement(q, { key: (React.isValidElement(n) && n.key) || i }) : q; });
  if (!React.isValidElement(node)) return node;
  const el = node as Els;
  if (typeof el.type === "function") return sewn((el.type as (p: unknown) => React.ReactNode)(el.props), o, from, k);
  if (typeof el.type === "string" && AS_IS.has(el.type)) return el;
  const props = el.props, tf = typeof props.transform === "string" ? props.transform : undefined;
  if (typeof el.type === "string" && SHAPES.has(el.type)) {
    const p: Record<string, unknown> = { ...props }; for (const q of DOWN) if (p[q] === undefined && from[q] !== undefined) p[q] = from[q]; if (p.fill === undefined && el.type !== "line") p.fill = p.stroke ? "none" : "#000000";
    // glows are light on a screen, not thread
    if ((p.style as React.CSSProperties | undefined)?.mixBlendMode && num(p.opacity, 1) < 0.5) return null;
    const kk = k * growth(tf), own = o.own?.(el.type, p, kk), q = own !== undefined ? own : sewShape(el.type, p, o.depth, kk, o.night);
    if (!q || !React.isValidElement(q)) return q ?? null; const clip = props.clipPath as string | undefined, wrap = clip ? <g clipPath={clip}>{q}</g> : q; return el.key ? React.cloneElement(wrap, { key: el.key }) : wrap;
  }
  if (el.type === "text") { const p = { ...props }; if (p.fill === undefined && from.fill !== undefined) p.fill = from.fill; const c = hexOf(p.fill); return React.createElement("text", { ...p, key: el.key ?? undefined, fill: c ? threadOf(c).tints[lum(parse(c)!) > 0.6 ? 1 : 2] : p.fill }); }
  if (props["data-sewn"]) return el;
  const { children, ...own } = props;
  if (el.type === "g") { const next = { ...from }; for (const q of DOWN) if (own[q] !== undefined) { next[q] = own[q]; delete own[q]; } delete own.strokeLinecap; delete own.strokeLinejoin; const op = num(own.opacity, 1); if (op < 0.03) return null; return React.createElement("g", { ...own, key: el.key ?? undefined }, sewn(children, o, next, k * growth(tf))); }
  if ((el.type as unknown) === React.Fragment) return React.createElement(React.Fragment, { key: el.key ?? undefined }, sewn(children, o, from, k));
  return children === undefined ? el : React.cloneElement(el, {}, sewn(children, o, from, k));
}
/** a Paint for the stage (restyle.tsx): the whole drawing goes under the needle at once */
export function needle(depth: Depth, own?: WalkOptions["own"], k = 1): Paint {
  const paint: Paint = (_tag, p) => p;
  paint.tree = (node, ctx) => sewn(node, { depth, k, night: ctx.dark, own });
  return paint;
}
