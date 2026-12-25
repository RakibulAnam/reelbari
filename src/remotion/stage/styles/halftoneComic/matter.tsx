import React from "react";
import { matter as plain } from "../matter";
import type { MatterProps } from "../common";
import type { WorldFull } from "../../../world";
import { rand } from "../../seed";
import { INK } from "./ink";
import { inkId, isWeak } from "./mood";

/** Water, fire and smoke in this printer's hand: the common shapes in his five inks, each with a black line round it, as he would cut them. */
const INKS = ["#0b3a6a", "#1c7fb8", "#8fe3f5", "#fff8e4", "#ff7a1a", "#15101c", "#9a7446"];
/** a flood is told cold: steel and foam, no sunny green */
const COLD = ["#101f38", "#456f92", "#a9c4d6", "#eef2f6", "#ff7a1a", "#15101c", "#7d6f63"], VOID = ["#120c2c", "#4d4a72", "#8f8cb0", "#e4e2f2", "#ff7a1a", "#15101c", "#6f6d88"];
const LINE: Record<MatterProps["layer"], number> = { back: 3.4, mid: 5, front: 6.5 };
function lined(n: React.ReactNode, w: number): React.ReactNode {
  if (Array.isArray(n)) return n.map((q, i) => { const o = lined(q, w); return React.isValidElement(o) && o.key === null ? React.cloneElement(o, { key: i }) : o; });
  if (!React.isValidElement(n)) return n; const el = n as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>, p = el.props;
  if (el.type === "g" || el.type === React.Fragment) return React.cloneElement(el, {}, lined(p.children, w));
  if (el.type !== "path" || typeof p.fill !== "string" || !p.fill.startsWith("#") || p.stroke || (typeof p.opacity === "number" && p.opacity < 0.4)) return el;
  // spray and sparks are only colour: a line round each drop would be a black cloud
  const d = String(p.d ?? ""); return d.split("M").length > 14 ? el : React.cloneElement(el, { stroke: INK, strokeWidth: w, strokeLinejoin: "round" });
}
const f1 = (v: number) => v.toFixed(1);
/** one rolling edge of smoke across the picture, its bellies hanging down to about `y` */
function rolls(y: number, r: number, sec: number, go: number, seed: number): { d: string; curls: string } {
  const step = r * 1.5, n = Math.ceil(1500 / step) + 2, span = n * step, off = (((sec * go) % step) + step) % step, first = Math.floor((sec * go) / step); let d = "", curls = "", x = -220 + off;
  const h = (i: number) => y - r * 0.5 + Math.sin(sec * 0.8 + (i - first) * 1.9) * r * 0.14 + (rand(seed, `h${(((i - first) % 97) + 97) % 97}`) - 0.5) * r * 0.9; d = `M-240 -40H${f1(span)}V${f1(h(n))}`;
  // from right to left, belly after belly
  for (let i = n - 1; i >= 0; i--) { const x0 = x + i * step, y0 = h(i), q = r * 0.86; d += `A${f1(q)} ${f1(q)} 0 0 1 ${f1(x0)} ${f1(y0)}`; if ((i - first) % 2 === 0) curls += `M${f1(x0 + step * 0.86)} ${f1(y0 - r * 0.1)}Q${f1(x0 + step * 0.72)} ${f1(y0 + r * 0.42)} ${f1(x0 + step * 0.3)} ${f1(y0 + r * 0.3)}Q${f1(x0 + step * 0.66)} ${f1(y0 + r * 0.18)} ${f1(x0 + step * 0.86)} ${f1(y0 - r * 0.1)}Z`; }
  return { d: `${d}L-240 ${f1(h(0))}Z`, curls };
}
/** Smoke is clouds of ink: solid, with an edge and a hard shadow. The thick of it hangs behind whoever is in it; before them only its lowest bellies roll along the top, so a face is never behind it. */
function smoke({ now: seen, layer, to }: MatterProps): React.ReactNode {
  const now = seen as WorldFull;
  const l = now.layers?.find((q) => q.kind === "smoke"); if ((!l && now.medium.kind !== "smoke") || layer === "mid") return null;
  const sec = Math.floor(now.sec * 15) / 15, base = to([0, l && l.y0 > -9e3 ? l.y0 : 1.15, -2.5]).y, y = Math.max(420, Math.min(1180, Number.isFinite(base) ? base : 900));
  const row = (at: number, r: number, go: number, fill: string, dark: string, seed: number) => { const q = rolls(at, r, sec, go, seed); return <g key={seed}><path d={q.d} fill={fill} stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d={q.curls} fill={dark} /></g>; };
  if (layer === "front") return row(Math.max(60, y - 760), 120, -26, "#3a3348", INK, 5);
  return <g>{row(y, 104, 16, "#8b8494", "#5d566c", 1)}{row(y - 190, 130, -12, "#655d74", "#3a3348", 2)}{isWeak() ? null : row(y - 420, 150, 9, "#474058", "#241d33", 3)}</g>;
}
export const matter = (p: MatterProps): React.ReactNode | null => {
  const inks = inkId() === "cold" ? COLD : inkId() === "space" ? VOID : INKS, full = p.now as WorldFull, now = full.layers?.some((q) => q.kind === "smoke") || p.now.medium.kind === "smoke" ? { ...full, layers: full.layers?.filter((q) => q.kind !== "smoke"), medium: p.now.medium.kind === "smoke" ? { ...p.now.medium, kind: "air" as const } : p.now.medium } : p.now;
  const n = plain({ ...p, now, pal: inks.map((c, i) => (i === 6 && p.pal[6] && inks === INKS ? p.pal[6] : c)) }), s = p.thin ? null : smoke(p);
  return n || s ? <>{n ? lined(n, LINE[p.layer]) : null}{s}</> : null;
};
