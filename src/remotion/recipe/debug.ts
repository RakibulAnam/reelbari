import { faceMarks } from "./face";
import { mix } from "./math";
import type { Frame } from "./solve";
import { groupsOf, outlineOf, pathOf, project, viewOf, type Group, type View } from "./view";

/**
 * The neutral picture of a character: flat colours with a line round each lump, or a black shape with its joints. It
 * is not a style and no reel uses it: it shows whether a body is put together right (scripts/sheet-recipe.ts), and it
 * is the smallest example of a 2D builder.
 */
export type DebugOptions = { px: number; x: number; y: number; face?: 1 | -1; view?: View; mode?: "colour" | "shape" | "joints" };
const shade = (hex: string, k: number) => { const n = parseInt(hex.slice(1), 16), f = (v: number) => Math.round(k < 0 ? v * (1 + k) : mix(v, 255, k)); return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`; };
export function drawDebug(f: Frame, o: DebugOptions): string {
  const v = o.view ?? viewOf(f), k = o.px, gs = groupsOf(f, v), out: string[] = [], mode = o.mode ?? "colour", ink = "#241c1a", H = f.body.H, line = Math.max(1.2, 0.011 * k * Math.sqrt(H));
  const solid = (g: Group) => g.pieces.flatMap((p) => p.polys);
  if (mode !== "colour") out.push(`<path d="${gs.map((g) => solid(g).map((q) => pathOf(q, k)).join("")).join("")}" fill="${mode === "shape" ? "#111" : "#c9c4bb"}" fill-rule="nonzero" stroke="${mode === "shape" ? "#111" : "#c9c4bb"}" stroke-width="1"/>`);
  else for (const g of gs) {
    out.push(`<path d="${outlineOf(solid(g), { cells: 44, blend: 0.012 * H }).map((q) => pathOf(q, k)).join("")}" fill="${ink}" stroke="${ink}" stroke-width="${line * 2}" stroke-linejoin="round"/>`);
    for (const p of g.pieces) { const c = p.part.color, d = p.polys.map((q) => pathOf(q, k)).join(""); if (p.part.layer > 0 && !p.behind && p.part.what !== "mark") out.push(`<path d="${d}" fill="${shade(c, -0.28)}" stroke="${shade(c, -0.28)}" stroke-width="${line * 0.9}" stroke-linejoin="round"/>`); out.push(`<path d="${d}" fill="${p.behind ? shade(c, -0.3) : c}" stroke="${p.behind ? shade(c, -0.3) : c}" stroke-width="0.6"/>`); }
    if (g.name === (f.body.head.onBody ? "torso" : "head")) for (const m of faceMarks(f)) { const s = project([m.c[0] + m.n[0], m.c[1] + m.n[1], m.c[2] + m.n[2]], v).z - project(m.c, v).z; if (s < 0.12) continue; const pts = m.pts.map((p) => { const q = project(p, v); return [q.x, q.y] as [number, number]; }); out.push(m.closed ? `<path d="${pathOf(pts, k)}" fill="${m.color}" ${m.what === "white" ? `stroke="${ink}" stroke-width="${line * 0.6}"` : ""}/>` : `<path d="${pathOf(pts, k, true, false)}" fill="none" stroke="${m.color}" stroke-width="${Math.max(1, (m.w ?? 0.01) * k)}" stroke-linecap="round"/>`); }
  }
  if (mode === "joints") {
    const P = (p: [number, number, number]) => project(p, v), dot = (p: [number, number, number], c: string, r = 3) => { const q = P(p); return `<circle cx="${(q.x * k).toFixed(1)}" cy="${(q.y * k).toFixed(1)}" r="${r}" fill="${c}"/>`; };
    for (const l of f.limbs) out.push(`<path d="${l.points.map((p, i) => { const q = P(p); return `${i ? "L" : "M"}${(q.x * k).toFixed(1)} ${(q.y * k).toFixed(1)}`; }).join("")}" fill="none" stroke="#3b6fd1" stroke-width="2"/>`, ...l.points.map((p) => dot(p, "#3b6fd1", 2.4)));
    const j = f.joints; out.push(dot(j.head.at, "#111", 4), dot(j.mouth.at, "#d63a3a", 4), ...j.graspers.map((g, i) => dot(g.at, i ? "#e99b2d" : "#e0541b", 5)), ...j.feet.map((q) => dot(q.at, "#2f9e55", 4)), dot(j.seat.at, "#8d3fc0", 4), dot(j.back.at, "#777", 3), dot(j.contacts.belly.at, "#0aa", 3), dot(j.contacts.chin.at, "#0aa", 3), dot(j.contacts.hip.at, "#0aa", 3));
  }
  for (const h of f.held) { const p = project(h.at.p, v), t = project([h.at.p[0] + h.at.y[0] * 0.12, h.at.p[1] + h.at.y[1] * 0.12, h.at.p[2] + h.at.y[2] * 0.12], v); out.push(`<path d="M${(p.x * k).toFixed(1)} ${(p.y * k).toFixed(1)}L${(t.x * k).toFixed(1)} ${(t.y * k).toFixed(1)}" stroke="#c2185b" stroke-width="${0.05 * k}" stroke-linecap="round"/>`); }
  return `<g transform="translate(${o.x} ${o.y}) scale(${o.face ?? 1} 1)">${out.join("")}</g>`;
}
