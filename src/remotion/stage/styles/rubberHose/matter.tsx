import React from "react";
import { matter as plain } from "../matter";
import type { MatterProps } from "../common";
import { H } from "../../catalog";
import { CREAM, INK, blend, poster } from "./ink";
import { show, swing } from "./show";

/**
 * Water, fire and smoke as they were inked: a few cut strips one behind the other, each with the full black line and a hem of round
 * scallops that rolls. Water that comes for somebody has fingers of foam, on the beat. Where a real flood is told it has none, and
 * nothing rolls to any music.
 */
const WATER = () => { const s = show(), deep = s.mood === "danger" || s.mood === "real"; return [deep ? "#1f474d" : "#2f6b70", deep ? "#356a6c" : "#4f8f88", "#9cc3b2", "#fbf2dc", "#d9782f", INK, "#8f7a55"]; };
const LINE: Record<MatterProps["layer"], number> = { back: 3.4, mid: 5, front: 6.5 };
/** the water is cut out of card: one crest after another with the ink on its edge and foam hanging under it; the row slides to and fro */
function crest(top: readonly [number, number][], w: number, fill: string, under?: number, /** it ends where the water ends */ ends = false): React.ReactNode {
  const s = show(), still = s.mood === "real", x0 = top[0][0], x1 = top[top.length - 1][0], yAt = (x: number) => { const u = Math.max(0, Math.min(top.length - 1.001, ((x - x0) / (x1 - x0)) * (top.length - 1))), i = Math.floor(u); return top[i][1] + (top[i + 1][1] - top[i][1]) * (u - i); };
  const y = yAt(540), L = 62 + 90 * Math.max(0, Math.min(1, (y - 500) / 1100)), a = L * (still ? 0.2 : 0.27), seed = Math.round(y / 90), off = ((still ? (s.g * 0.7) % (L * 2) : L * 0.42 * swing(seed * 0.5) + s.g * 0.5) + seed * 47) % L, dir = seed % 2 ? 1 : -1, count = Math.ceil((x1 - x0) / L) + 2, f = (q: number) => q.toFixed(1); let edge = "", foam = "", curls = "";
  for (let i = -1; i < count; i++) { const l0 = x0 + i * L + dir * off, px0 = ends ? Math.max(x0, l0) : l0, q = ends ? Math.min(x1, l0 + L) : l0 + L; if (q - px0 < L * 0.3) continue; const yp = yAt(px0), yq = yAt(q), lift = i % 2 ? 1 : 0.82; edge += `${edge ? "" : `M${f(px0)} ${f(yp - a * 0.5)}`}C${f(px0 + L * 0.22)} ${f(yp + a * 0.75 * lift)} ${f(q - L * 0.36)} ${f(yq + a * 0.75 * lift)} ${f(q)} ${f(yq - a * 0.5)}`; foam += `M${f(px0 + L * 0.02)} ${f(yp - a * 0.34)}C${f(px0 + L * 0.22)} ${f(yp + a * 0.8)} ${f(q - L * 0.36)} ${f(yq + a * 0.8)} ${f(q - L * 0.02)} ${f(yq - a * 0.34)}C${f(q - L * 0.34)} ${f(yq + a * 1.7)} ${f(px0 + L * 0.26)} ${f(yp + a * 1.7)} ${f(px0 + L * 0.02)} ${f(yp - a * 0.34)}Z`; if (i % 3 === 0) curls += `M${f(px0 + L * 0.4)} ${f(yp + a * 3)}q${f(L * 0.22)} ${f(a * 0.8)} ${f(L * 0.44)} 0`; }
  const y0 = yAt(x0) + a * 2, y1 = yAt(x1) + a * 2, card = `${edge}L${f(ends ? x1 : x1 + L)} ${f(under ?? y1)}L${f(ends ? x0 : x0 - L)} ${f(under ?? y0)}Z`;
  return <><path d={card} fill={fill} /><path d={edge} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" /><path d={foam} fill={blend(fill, CREAM, still ? 0.4 : 0.55)} /><path d={curls} fill="none" stroke={blend(fill, INK, 0.4)} strokeWidth={w * 0.8} strokeLinecap="round" /></>;
}
function lined(n: React.ReactNode, w: number): React.ReactNode {
  if (Array.isArray(n)) return n.map((q, i) => { const o = lined(q, w); return React.isValidElement(o) && o.key === null ? React.cloneElement(o, { key: i }) : o; });
  if (!React.isValidElement(n)) return n; const el = n as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>, p = el.props;
  if (el.type === "g" || el.type === React.Fragment) return React.cloneElement(el, {}, lined(p.children, w));
  if (el.type !== "path" || typeof p.fill !== "string" || !p.fill.startsWith("#") || typeof p.opacity === "number" && p.opacity < 0.4) return el;
  const d = String(p.d ?? "");
  // a flood on land: a wall and the water's top behind it, in one path; the crest runs along where they meet
  if (d.split("M").length === 3 && d.length > 300 && /^[-\d. LMZ]+$/.test(d)) { const q = d.slice(1, d.indexOf("Z")).split("L").map((s) => s.split(" ").map(Number) as [number, number]), top = q.slice(0, q.length >> 1).sort((a, b) => a[0] - b[0]); return <g key={el.key ?? undefined}><path d={d} fill={p.fill} />{top.length > 8 && top[top.length - 1][0] - top[0][0] > 160 ? crest(top, w, p.fill, undefined, true) : null}</g>; }
  if (p.stroke || d.split("M").length > 14) return el;
  // a body of water (a strip that goes down to the foot of the picture) gets a hem of scallops under its edge
  const v = /^M[-\d. L]+Z$/.test(d) ? d.match(/-?\d+(?:\.\d+)?/g)!.map(Number) : [], top: [number, number][] = []; for (let i = 0; i + 1 < v.length && v[i + 1] < H + 40; i += 2) top.push([v[i], v[i + 1]]); const inked = React.cloneElement(el, { stroke: INK, strokeWidth: w, strokeLinejoin: "round" });
  if (top.length < 12 || top[top.length - 1][0] - top[0][0] < 700) { // (the thin strip of light under a crest is drawn by the crest itself)
    const xs = v.filter((_, i) => !(i % 2)); return top.length > 30 && xs.length === top.length && Math.max(...xs) - Math.min(...xs) > 700 ? null : inked; }
  if (v.length / 2 - top.length > 3) return Math.abs(top[0][0] - top[top.length - 1][0]) < 60 ? null : inked;
  return <g key={el.key ?? undefined} opacity={p.opacity as number | undefined}>{crest(top, w, p.fill, v[v.length - 1])}</g>;
}
export const matter = (p: MatterProps): React.ReactNode | null => { const n = plain({ ...p, pal: WATER().map((c, i) => (i === 6 && p.pal[6] ? blend(poster(p.pal[6]), "#4f7468", 0.45) : i === 5 ? c : poster(c) === INK ? c : blend(c, poster(c), 0.4))) }); return n ? lined(n, LINE[p.layer]) : null; };
