import type { Thing, ThingPart } from "../schema";

/**
 * How a designed thing is DRAWN, as plain data: for every part an outline, what is painted inside it (the
 * colour, a pattern, a soft shade, a highlight) and the pen that goes round it, in a style's own medium. The 2D
 * stage turns this into SVG and Toon World paints the same list onto a card, so a football is the same football
 * in every art style and no style has a drawing of its own to keep up to date. No React, no DOM: pure numbers.
 */
export type Medium = {
  /** outline colour */
  ink: string;
  /** the heaviest outline, in stage px (a small prop gets a little less, so it never clogs) */
  line: number;
  /** solid paint (cartoon), a swipe of highlighter under a pen line (notebook), or pale paper under an ink line (stickman) */
  fill: "solid" | "tint" | "paper";
  /** draw outlines */
  outline: boolean;
  /** (older styles) a highlight on round bodies; the shading below is automatic */
  shade: boolean;
  /** the page / paper colour */
  paper: string;
  /** outlines in a darker shade of each part's own colour instead of ink */
  selfInk?: boolean;
  /** a style whose material is not paint (thread) redraws the finished parts itself (thing.tsx); `k`: stage px to a canvas unit */
  sew?: (drawing: unknown, k: number) => unknown;
};

const FONT = `"Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif`;
const hexToRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};
export const lumOf = (c: string) => { const [r, g, b] = hexToRgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
const n2 = (v: number) => Math.round(v * 100) / 100;

// ───────────── paths that can be shifted (the shade is the outline, moved) ─────────────
type Seg = [string, ...number[]];
class Pth {
  s: Seg[] = [];
  M(x: number, y: number) { this.s.push(["M", x, y]); return this; }
  L(x: number, y: number) { this.s.push(["L", x, y]); return this; }
  Q(cx: number, cy: number, x: number, y: number) { this.s.push(["Q", cx, cy, x, y]); return this; }
  C(a: number, b: number, c: number, d: number, x: number, y: number) { this.s.push(["C", a, b, c, d, x, y]); return this; }
  A(rx: number, ry: number, large: number, sweep: number, x: number, y: number) { this.s.push(["A", rx, ry, 0, large, sweep, x, y]); return this; }
  Z() { this.s.push(["Z"]); return this; }
  ellipse(rx: number, ry: number, cx = 0, cy = 0) { return this.M(cx - rx, cy).A(rx, ry, 1, 1, cx + rx, cy).A(rx, ry, 1, 1, cx - rx, cy).Z(); }
  /** a closed polygon with its corners rounded by `r` */
  poly(pts: number[][], r = 0) {
    const n = pts.length;
    pts.forEach((v, i) => {
      const p = pts[(i + n - 1) % n], q = pts[(i + 1) % n];
      const dp = Math.hypot(p[0] - v[0], p[1] - v[1]) || 1, dq = Math.hypot(q[0] - v[0], q[1] - v[1]) || 1;
      const rr = Math.min(r, dp / 2, dq / 2);
      if (rr < 0.05) { if (i) this.L(v[0], v[1]); else this.M(v[0], v[1]); return; }
      const a = [v[0] + ((p[0] - v[0]) / dp) * rr, v[1] + ((p[1] - v[1]) / dp) * rr], b = [v[0] + ((q[0] - v[0]) / dq) * rr, v[1] + ((q[1] - v[1]) / dq) * rr];
      if (i) this.L(a[0], a[1]); else this.M(a[0], a[1]);
      this.Q(v[0], v[1], b[0], b[1]);
    });
    return this.Z();
  }
  d(ox = 0, oy = 0): string {
    return this.s.map(([c, ...v]) => {
      if (c === "Z") return "Z";
      if (c === "A") return `A${n2(v[0])} ${n2(v[1])} ${v[2]} ${v[3]} ${v[4]} ${n2(v[5] + ox)} ${n2(v[6] + oy)}`;
      return c + v.map((x, i) => n2(x + (i % 2 ? oy : ox))).join(" ");
    }).join("");
  }
}

const OPEN = new Set(["line", "arc"]);
const ROUNDED = new Set(["ellipse", "round", "capsule", "blob", "cylinder", "dome", "drop", "heart", "lens", "sheet"]);
/** how deep a cylinder's rim ellipse is */
const rimOf = (p: ThingPart) => Math.min(p.w * 0.16, p.h * 0.2);

/** The closed outline of a part, centred on (0, 0). Lines and arcs have none (they are strokes). */
function outlineOf(p: ThingPart, seed: number): { path: Pth; evenodd?: boolean } | null {
  const w = p.w, h = p.h, hw = w / 2, hh = h / 2, P = new Pth(), short = Math.min(hw, hh);
  const box = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  switch (p.shape) {
    case "line": case "arc": case "text": return null;
    case "rect": return { path: P.poly(box, (p.round ?? 0) * short) };
    case "round": return { path: P.poly(box, (p.round ?? 0.6) * short) };
    case "capsule": return { path: P.poly(box, short) };
    case "triangle": return { path: P.poly([[0, -hh], [hw, hh], [-hw, hh]], (p.round ?? 0) * short) };
    case "trapezoid": {
      const t = p.taper ?? 0.7, top = t <= 1 ? hw * t : hw, bot = t <= 1 ? hw : hw / t;
      return { path: P.poly([[-top, -hh], [top, -hh], [bot, hh], [-bot, hh]], (p.round ?? 0.12) * short) };
    }
    case "poly": {
      const n = Math.round(p.sides ?? 5);
      return { path: P.poly(Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [Math.cos(a) * hw, Math.sin(a) * hh]; }), (p.round ?? 0) * short) };
    }
    case "cylinder": { const e = rimOf(p); return { path: P.M(-hw, -hh + e).A(hw, e, 0, 1, hw, -hh + e).L(hw, hh - e).A(hw, e, 0, 1, -hw, hh - e).Z() }; }
    case "dome": return { path: P.M(-hw, hh).A(hw, h, 0, 1, hw, hh).Z() };
    case "lens": return { path: P.M(-hw, 0).Q(0, -h, hw, 0).Q(0, h, -hw, 0).Z() };
    case "ring": { const t = Math.min(short * 0.9, p.thick ?? short * 0.36); return { path: P.ellipse(hw, hh).ellipse(Math.max(0.2, hw - t), Math.max(0.2, hh - t)), evenodd: true }; }
    case "sheet": {
      const n = 4, step = w / n, top = Math.min(hw, h * 0.6);
      P.M(-hw, hh).L(-hw, -hh + top).A(hw, top, 0, 1, hw, -hh + top).L(hw, hh);
      for (let i = 0; i < n; i++) P.Q(hw - step * i - step / 2, hh - h * 0.16, hw - step * (i + 1), hh);
      return { path: P.Z() };
    }
    case "blob": {
      const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, r = 0.82 + 0.2 * hash(`${seed}-${i}`); return [Math.cos(a) * hw * r, Math.sin(a) * hh * r]; });
      const mid = (i: number) => { const a = pts[i % 8], b = pts[(i + 1) % 8]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
      const m0 = mid(7); P.M(m0[0], m0[1]);
      for (let i = 0; i < 8; i++) { const m = mid(i); P.Q(pts[i][0], pts[i][1], m[0], m[1]); }
      return { path: P.Z() };
    }
    case "star": {
      const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.45 : 1; return [Math.cos(a) * hw * r, Math.sin(a) * hh * r]; });
      return { path: P.poly(pts, 0) };
    }
    case "heart": return { path: P.M(0, hh).C(-hw * 1.6, -hh * 0.2, -hw * 0.6, -hh * 1.4, 0, -hh * 0.4).C(hw * 0.6, -hh * 1.4, hw * 1.6, -hh * 0.2, 0, hh).Z() };
    case "moon": return { path: P.M(hw * 0.2, -hh).A(hw, hh, 1, 0, hw * 0.2, hh).A(hw * 0.75, hh * 0.85, 1, 1, hw * 0.2, -hh).Z() };
    case "drop": return { path: P.M(0, -hh).C(hw * 0.4, -hh * 0.3, hw, hh * 0.1, hw, hh * 0.4).A(hw, hh * 0.6, 0, 1, -hw, hh * 0.4).C(-hw, hh * 0.1, -hw * 0.4, -hh * 0.3, 0, -hh).Z() };
    default: return { path: P.ellipse(hw, hh) };
  }
}

/** The outline of a part as an SVG path (null for a line, an arc, a word). */
export const partOutline = (p: ThingPart, seed = 0): string | null => outlineOf(p, seed)?.path.d() ?? null;

export type Item =
  | { k: "path"; d: string; fill?: string; stroke?: string; sw?: number; op?: number; evenodd?: boolean; tx?: number; ty?: number }
  | { k: "text"; text: string; size: number; fill: string; stroke?: string; sw?: number; op?: number };
/** One part, ready to draw: `under` as it is, `inside` clipped to the outline, then `over` (the pen). */
export type PartPaint = { clip: string | null; evenodd: boolean; under: Item[]; inside: Item[]; over: Item[]; blur?: number };

const regular = (n: number, r: number, cx: number, cy: number, a0: number, sx: number, sy: number) => Array.from({ length: n }, (_, i) => { const a = a0 + (i * 2 * Math.PI) / n; return [(cx + Math.cos(a) * r) * sx, (cy + Math.sin(a) * r) * sy]; });

/** A pattern inside a part, in its second colour. */
function patternOf(p: ThingPart, c2: string, soft: number): Item[] {
  const w = p.w, h = p.h, hw = w / 2, hh = h / 2, out: Item[] = [];
  const n = Math.round(p.count ?? 0);
  const rect = (x: number, y: number, ww: number, hh2: number): Item => ({ k: "path", d: `M${n2(x)} ${n2(y)}h${n2(ww)}v${n2(hh2)}h${n2(-ww)}Z`, fill: c2, op: soft });
  switch (p.pattern) {
    case "stripes": { const k = n || 4, s = w / (2 * k + 1); for (let i = 0; i < k; i++) out.push(rect(-hw + (2 * i + 1) * s, -hh - 1, s, h + 2)); break; }
    case "bands": { const k = n || 3, s = h / (2 * k + 1); for (let i = 0; i < k; i++) out.push(rect(-hw - 1, -hh + (2 * i + 1) * s, w + 2, s)); break; }
    case "band": out.push(rect(-hw - 1, -h * 0.17, w + 2, h * 0.36)); break;
    case "ribbon": { const t = Math.max(2, Math.min(w, h) * 0.16); out.push(rect(-t / 2, -hh - 1, t, h + 2), rect(-hw - 1, -t / 2, w + 2, t)); break; }
    case "checks": { const k = n || 4, sx = w / k, sy = h / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if ((i + j) % 2 === 0) out.push(rect(-hw + i * sx, -hh + j * sy, sx, sy)); break; }
    case "dots": {
      const k = n || 4, cell = w / k, rows = Math.max(1, Math.round(h / cell)), r = cell * 0.24, P = new Pth();
      for (let j = 0; j < rows; j++) for (let i = 0; i < k + 1; i++) P.ellipse(r, r, -hw + (i + (j % 2 ? 0 : 0.5)) * cell, -hh + (j + 0.5) * (h / rows));
      out.push({ k: "path", d: P.d(), fill: c2, op: soft });
      break;
    }
    case "scales": {
      const k = n || 5, cell = w / k, rows = Math.max(2, Math.round(h / (cell * 0.7)));
      let d = "";
      for (let j = 0; j < rows; j++) for (let i = -1; i < k + 1; i++) { const x = -hw + (i + (j % 2 ? 0.5 : 0)) * cell, y = -hh + j * (h / rows); d += `M${n2(x)} ${n2(y)}q${n2(cell / 2)} ${n2(cell * 0.75)} ${n2(cell)} 0`; }
      out.push({ k: "path", d, stroke: c2, sw: Math.max(0.5, cell * 0.14), op: soft });
      break;
    }
    case "patches": {
      // a football: one pentagon in the middle, five more half seen round the edge, a seam from each corner
      const up = -Math.PI / 2;
      const P = new Pth().poly(regular(5, 0.36, 0, 0, up, hw, hh), 0);
      let seams = "";
      for (let i = 0; i < 5; i++) {
        const a = up + (i * 2 * Math.PI) / 5;
        P.poly(regular(5, 0.33, Math.cos(a) * 1.0, Math.sin(a) * 1.0, a + Math.PI, hw, hh), 0);
        seams += `M${n2(Math.cos(a) * 0.36 * hw)} ${n2(Math.sin(a) * 0.36 * hh)}L${n2(Math.cos(a) * 0.68 * hw)} ${n2(Math.sin(a) * 0.68 * hh)}`;
        // the seams between neighbouring edge patches
        const b = a + Math.PI / 5, c = a + (2 * Math.PI) / 5;
        seams += `M${n2(Math.cos(a) * 0.68 * hw + Math.cos(a + Math.PI / 2) * 0.2 * hw)} ${n2(Math.sin(a) * 0.68 * hh + Math.sin(a + Math.PI / 2) * 0.2 * hh)}L${n2(Math.cos(b) * 0.8 * hw)} ${n2(Math.sin(b) * 0.8 * hh)}L${n2(Math.cos(c) * 0.68 * hw - Math.cos(c + Math.PI / 2) * 0.2 * hw)} ${n2(Math.sin(c) * 0.68 * hh - Math.sin(c + Math.PI / 2) * 0.2 * hh)}`;
        seams += `M${n2(Math.cos(b) * 0.8 * hw)} ${n2(Math.sin(b) * 0.8 * hh)}L${n2(Math.cos(b) * 1.05 * hw)} ${n2(Math.sin(b) * 1.05 * hh)}`;
      }
      out.push({ k: "path", d: P.d(), fill: c2, op: soft }, { k: "path", d: seams, stroke: c2, sw: Math.max(0.6, Math.min(w, h) * 0.022), op: soft });
      break;
    }
    case "screen": {
      const m = Math.max(1.2, Math.min(w, h) * 0.1), sw2 = w - m * 2, sh = h - m * 2.6;
      if (sw2 > 1 && sh > 1) {
        out.push({ k: "path", d: new Pth().poly([[-sw2 / 2, -sh / 2], [sw2 / 2, -sh / 2], [sw2 / 2, sh / 2], [-sw2 / 2, sh / 2]], Math.min(sw2, sh) * 0.1).d(), fill: c2, op: soft });
        out.push({ k: "path", d: `M${n2(-sw2 * 0.3)} ${n2(sh / 2)}L${n2(sw2 * 0.1)} ${n2(-sh / 2)}L${n2(sw2 * 0.34)} ${n2(-sh / 2)}L${n2(-sw2 * 0.06)} ${n2(sh / 2)}Z`, fill: "#ffffff", op: 0.22 });
      }
      break;
    }
  }
  return out;
}

const FACE = new Set(["eye", "pupil", "mouth", "nose"]);

/**
 * Everything drawn for one part, in the part's own space (centred on 0,0, before its rotation).
 * `L` is the style's outline in canvas units for this thing at the size it is shown.
 */
export function paintPart(p: ThingPart, medium: Medium, L: number, o: { seed?: number; dim?: number } = {}): PartPaint {
  const base = o.dim ? mix(p.color, "#0b0d1a", o.dim) : p.color;
  const w = p.w, h = p.h, short = Math.min(w, h);
  const light = lumOf(base);
  const c2raw = p.color2 ?? (light > 0.5 ? mix(base, "#000000", 0.4) : mix(base, "#ffffff", 0.5));
  const c2 = o.dim ? mix(c2raw, "#0b0d1a", o.dim) : c2raw;
  const ink = medium.selfInk ? mix(base, "#000000", 0.45) : medium.ink;
  const face = FACE.has(p.role), glow = p.role === "glow";
  // the pen: a little thinner on details, never thicker than a small part can carry
  const pen = Math.max(L * 0.35, Math.min(L * (p.role === "detail" || face ? 0.7 : 1), short * 0.2));
  const out: PartPaint = { clip: null, evenodd: false, under: [], inside: [], over: [] };
  const paper = medium.fill === "paper", tint = medium.fill === "tint";
  // what colour the paint is in this medium
  const paintOf = (c: string) => (paper ? mix(c, medium.paper, lumOf(c) < 0.3 ? 0.3 : 0.62) : tint ? mix(c, medium.paper, lumOf(c) < 0.3 ? 0.25 : 0.42) : c);

  if (p.shape === "text") {
    const text = (p.text ?? "").trim();
    if (text) out.over.push({ k: "text", text, size: Math.max(2, Math.min(h, (w / Math.max(1, [...text].length)) * 1.7)), fill: paper || tint ? mix(base, medium.ink, 0.5) : base });
    return out;
  }
  if (OPEN.has(p.shape)) {
    const hw = w / 2, hh = h / 2, arc = p.shape === "arc";
    const d = arc ? `M${n2(-hw)} ${n2(-hh)}Q0 ${n2(hh)} ${n2(hw)} ${n2(-hh)}` : h >= w ? `M0 ${n2(-hh)}L0 ${n2(hh)}` : `M${n2(-hw)} 0L${n2(hw)} 0`;
    const thick = p.thick ?? (arc ? Math.max(1.2, L * 0.9) : Math.max(1.2, short));
    // a bar or a curved handle: its colour with the pen round it; too thin to fill, it is just a line
    if (medium.outline && !face && thick > L * 1.6) out.under.push({ k: "path", d, stroke: ink, sw: thick + pen * 2 }, { k: "path", d, stroke: paintOf(base), sw: thick });
    else out.under.push({ k: "path", d, stroke: paper || tint ? ink : base, sw: Math.max(thick, L * 0.7) });
    return out;
  }
  const o2 = outlineOf(p, o.seed ?? 0);
  if (!o2) return out;
  const d = o2.path.d();
  out.clip = d; out.evenodd = !!o2.evenodd;
  if (glow) { out.under.push({ k: "path", d, fill: base, op: 0.4, evenodd: out.evenodd }); out.blur = Math.max(1, w * 0.12); return out; }
  const tiny = short < 7, darkFace = p.role === "pupil" || p.role === "mouth" || p.role === "nose" || (p.role === "eye" && tiny);
  const fill = paper ? (darkFace ? medium.ink : paintOf(base)) : tint ? (light > 0.9 ? medium.paper : paintOf(base)) : base;
  // the paint: flat in a cartoon; on a notebook page the highlighter sits a little off the pen line
  if (tint && light <= 0.9 && !face) { out.under.push({ k: "path", d, fill: medium.paper, evenodd: out.evenodd }, { k: "path", d, fill, evenodd: out.evenodd, tx: Math.min(1.6, short * 0.08), ty: Math.min(1.2, short * 0.06), op: 0.9 }); }
  else out.under.push({ k: "path", d, fill, evenodd: out.evenodd });
  const solid = !o2.evenodd && !face && !tiny;
  if (solid) {
    if (p.pattern && p.pattern !== "none") out.inside.push(...patternOf(p, paper || tint ? paintOf(mix(c2, "#000000", lumOf(c2) > 0.6 ? 0.25 : 0)) : c2, 1));
    if (p.shape === "cylinder") {
      // the top of a can: a lighter disc, and a darker line where the side begins
      const e = rimOf(p), top = p.color2 && p.pattern === "none" ? paintOf(c2) : mix(fill, light > 0.6 ? "#000000" : "#ffffff", light > 0.6 ? 0.14 : 0.3);
      out.inside.push({ k: "path", d: new Pth().ellipse(w / 2, e, 0, -h / 2 + e).d(), fill: top, stroke: medium.outline ? ink : undefined, sw: pen * 0.7 });
    }
    const s = Math.min(7, Math.max(0.8, short * 0.13));
    if (!paper && !tint && short >= 6) {
      // a soft shade down the lower right, a little light along the upper left
      out.inside.push({ k: "path", d: `M-300 -300H300V300H-300Z${o2.path.d(-s, -s)}`, fill: light < 0.25 ? "#000000" : mix(base, "#1a1030", 0.75), op: light < 0.25 ? 0.3 : 0.2, evenodd: true });
      if (short >= 10) out.inside.push({ k: "path", d: `M-300 -300H300V300H-300Z${o2.path.d(s * 0.55, s * 0.55)}`, fill: "#ffffff", op: light > 0.85 ? 0.5 : 0.16, evenodd: true });
    }
    if (tint && short >= 9) {
      // a notebook's shade: pen hatching in the lower right corner
      let hd = "";
      const step = Math.max(2, short * 0.1);
      for (let c = (w + h) * 0.66; c < w + h; c += step) hd += `M${n2(-w / 2 + c)} ${n2(-h / 2)}L${n2(-w / 2 + c - h)} ${n2(h / 2)}`;
      out.inside.push({ k: "path", d: hd, stroke: ink, sw: Math.max(0.35, L * 0.3), op: light < 0.3 ? 0.9 : 0.5 });
    }
    if (!paper && !tint && short >= 12 && ROUNDED.has(p.shape)) {
      if (p.shape === "cylinder" || p.shape === "capsule" && h > w * 1.3) out.inside.push({ k: "path", d: new Pth().poly([[-w * 0.33, -h * 0.26], [-w * 0.22, -h * 0.26], [-w * 0.22, h * 0.3], [-w * 0.33, h * 0.3]], w * 0.05).d(), fill: "#ffffff", op: 0.32 });
      else { const hx = -w * 0.2, hy = -h * 0.23, a = -0.5, rx = w * 0.13, ry = h * 0.06, cs = Math.cos(a), sn = Math.sin(a); out.inside.push({ k: "path", d: `M${n2(hx - rx * cs)} ${n2(hy - rx * sn)}Q${n2(hx + ry * sn * 2)} ${n2(hy - ry * cs * 2)} ${n2(hx + rx * cs)} ${n2(hy + rx * sn)}Q${n2(hx - ry * sn * 2)} ${n2(hy + ry * cs * 2)} ${n2(hx - rx * cs)} ${n2(hy - rx * sn)}Z`, fill: "#ffffff", op: 0.38 }); }
    }
    if (paper && short >= 12 && light < 0.92) {
      // line art: two short pen ticks where the light falls, instead of paint
      out.inside.push({ k: "path", d: `M${n2(-w * 0.28)} ${n2(-h * 0.1)}L${n2(-w * 0.28)} ${n2(-h * 0.28)}M${n2(-w * 0.18)} ${n2(-h * 0.2)}L${n2(-w * 0.18)} ${n2(-h * 0.32)}`, stroke: "#ffffff", sw: Math.max(0.6, L * 0.6), op: 0.8 });
    }
  }
  if (medium.outline && !(p.role === "pupil")) {
    out.over.push({ k: "path", d, stroke: ink, sw: pen, evenodd: out.evenodd });
    if (tint && short >= 9) out.over.push({ k: "path", d, stroke: ink, sw: pen * 0.5, op: 0.55, tx: -0.5, ty: 0.6 });
  }
  return out;
}

/** The outline weight for a thing shown `px` stage px tall, in its canvas units. */
export const lineFor = (medium: Medium, px: number) => (Math.min(medium.line, Math.max(2.4, px * 0.03)) * 100) / Math.max(20, px);

// ───────────── repeats and sub-objects ─────────────
const boundsOf = (parts: ThingPart[]) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of parts) {
    if (p.clip || p.role === "glow") continue;
    const a = ((p.rot ?? 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = (p.w * c + p.h * s) / 2, hh = (p.w * s + p.h * c) / 2;
    x0 = Math.min(x0, p.x - hw); x1 = Math.max(x1, p.x + hw); y0 = Math.min(y0, p.y - hh); y1 = Math.max(y1, p.y + hh);
  }
  return x1 < x0 ? { x0: 0, y0: 0, x1: 100, y1: 100 } : { x0, y0, x1, y1 };
};
export { boundsOf as thingBounds };

const expanded = new WeakMap<Thing, Thing>();
/**
 * A repeated thing as it is drawn: the parts draw ONE can, `repeat` says three in a pyramid, and this lays the
 * three out on the canvas, each a sub-object (unit 1, 2, 3) that can fly off on its own. A thing with no repeat
 * comes back as it is.
 */
export function expandThing(thing: Thing): Thing {
  const n = Math.round(thing.repeat?.count ?? 1);
  if (n < 2 || !thing.parts.length) return thing;
  const hit = expanded.get(thing);
  if (hit) return hit;
  const b = boundsOf(thing.parts), bw = Math.max(4, b.x1 - b.x0), bh = Math.max(4, b.y1 - b.y0), layout = thing.repeat?.layout ?? "row";
  // where each copy stands: [column offset in widths from the centre, rows up from the ground, tilt]
  const cells: [number, number, number][] = [];
  let cols = n, rows = 1;
  if (layout === "stack") { cols = 1; rows = n; for (let i = 0; i < n; i++) cells.push([0, i, 0]); }
  else if (layout === "pyramid" || layout === "pile") {
    let r = 1; while ((r * (r + 1)) / 2 < n) r++;
    cols = r; rows = 0;
    for (let j = 0, left = n; j < r && left > 0; j++, rows++) { const k = Math.min(r - j, left); for (let i = 0; i < k; i++) cells.push([i - (k - 1) / 2, j, layout === "pile" ? (hash(`${thing.id}${j}${i}`) - 0.5) * 30 : 0]); left -= k; }
  } else for (let i = 0; i < n; i++) cells.push([i - (n - 1) / 2, 0, 0]);
  const gap = 1.04, s = Math.min(1, 96 / (cols * bw * gap), 96 / (rows * bh));
  const cx = (b.x0 + b.x1) / 2, ground = Math.min(100, Math.max(b.y1, 60));
  const parts: ThingPart[] = [];
  cells.forEach(([col, row, tilt], u) => {
    const ox = 50 + col * bw * gap * s, oy = ground - row * bh * s * (layout === "pile" ? 0.8 : 1), ucx = ox, ucy = oy - (bh * s) / 2, a = (tilt * Math.PI) / 180;
    for (const p of thing.parts) {
      let x = ox + (p.x - cx) * s, y = oy + (p.y - b.y1) * s;
      if (tilt) { const dx = x - ucx, dy = y - ucy; x = ucx + dx * Math.cos(a) - dy * Math.sin(a); y = ucy + dx * Math.sin(a) + dy * Math.cos(a); }
      parts.push({ ...p, x, y, w: p.w * s, h: p.h * s, rot: (p.rot ?? 0) + tilt, ...(p.thick ? { thick: p.thick * s } : {}), unit: u + 1 });
    }
  });
  const out = { ...thing, parts, repeat: null };
  expanded.set(thing, out);
  return out;
}

/** Parts in drawing groups: a part and the parts clipped to it (its label, its screen). */
export function clipGroups(parts: ThingPart[]): { lead: ThingPart; kids: ThingPart[]; i: number }[] {
  const out: { lead: ThingPart; kids: ThingPart[]; i: number }[] = [];
  parts.forEach((p, i) => { if (p.clip && out.length && !OPEN.has(out[out.length - 1].lead.shape) && out[out.length - 1].lead.shape !== "text") out[out.length - 1].kids.push(p); else out.push({ lead: p, kids: [], i }); });
  return out;
}

/**
 * What flies when a thing is hit. Sub-objects (the cans of a stack) each fly whole and whatever is not part of
 * one (the crate they stood on) stays. A thing with no sub-objects comes apart as before: what was on top
 * (y < 72) flies off piece by piece, a part taking what is painted on it along, and what it stood on stays.
 */
export function scatterPieces(thing: Thing): { staying: ThingPart[]; flying: { parts: ThingPart[]; x: number; y: number }[] } {
  const parts = expandThing(thing).parts;
  const piece = (ps: ThingPart[]) => { const b = boundsOf(ps); return { parts: ps, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 }; };
  const units = [...new Set(parts.map((p) => Math.round(p.unit ?? 0)).filter((u) => u > 0))];
  if (units.length >= 2 || (units.length === 1 && parts.some((p) => !Math.round(p.unit ?? 0)))) {
    return { staying: parts.filter((p) => !Math.round(p.unit ?? 0)), flying: units.map((u) => piece(parts.filter((p) => Math.round(p.unit ?? 0) === u))) };
  }
  const groups = clipGroups(parts).map((g) => [g.lead, ...g.kids]);
  const top = (g: ThingPart[]) => (g[0].y ?? 50) < 72;
  const some = groups.some(top) && groups.some((g) => !top(g));
  return { staying: some ? groups.filter((g) => !top(g)).flat() : [], flying: (some ? groups.filter(top) : groups).map(piece) };
}

// ───────────── a canvas (Toon World's cards) ─────────────
type Ctx = CanvasRenderingContext2D;
function drawItem(g: Ctx, it: Item, alpha: number) {
  g.save();
  g.globalAlpha = alpha * (it.op ?? 1);
  if (it.k === "text") {
    g.font = `700 ${it.size}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = it.fill; g.fillText(it.text, 0, it.size * 0.06);
  } else {
    if (it.tx || it.ty) g.translate(it.tx ?? 0, it.ty ?? 0);
    const path = new Path2D(it.d);
    if (it.fill) { g.fillStyle = it.fill; g.fill(path, it.evenodd ? "evenodd" : "nonzero"); }
    if (it.stroke) { g.strokeStyle = it.stroke; g.lineWidth = it.sw ?? 1; g.stroke(path); }
  }
  g.restore();
}
/** Paints a thing's parts onto a canvas whose units are the thing's own (100 x 100, y down). */
export function drawThing(g: Ctx, thing: Thing, medium: Medium, L: number, only?: (p: ThingPart) => boolean) {
  const parts = expandThing(thing).parts;
  g.lineJoin = "round"; g.lineCap = "round";
  for (const { lead, kids } of clipGroups(parts)) {
    if (only && !only(lead)) continue;
    const place = (p: ThingPart) => { g.translate(p.x, p.y); g.rotate(((p.rot ?? 0) * Math.PI) / 180); };
    const seed = hash(`${thing.id}-${Math.round(lead.w * 7 + lead.h * 13)}`) * 1000;
    const pp = paintPart(lead, medium, L, { seed });
    const alpha = lead.opacity ?? 1;
    g.save(); place(lead);
    if (pp.blur) g.filter = `blur(${pp.blur}px)`;
    for (const it of pp.under) drawItem(g, it, alpha);
    if (pp.clip && pp.inside.length) { g.save(); g.clip(new Path2D(pp.clip), pp.evenodd ? "evenodd" : "nonzero"); for (const it of pp.inside) drawItem(g, it, alpha); g.restore(); }
    g.restore();
    if (kids.length && pp.clip) {
      // the clip is set in the lead's space, then the children are drawn in their own
      g.save();
      const was = g.getTransform();
      place(lead); g.clip(new Path2D(pp.clip), pp.evenodd ? "evenodd" : "nonzero"); g.setTransform(was);
      for (const kid of kids) {
        const kp = paintPart(kid, medium, L, { seed });
        g.save(); place(kid);
        for (const it of kp.under) drawItem(g, it, kid.opacity ?? 1);
        if (kp.clip && kp.inside.length) { g.save(); g.clip(new Path2D(kp.clip), kp.evenodd ? "evenodd" : "nonzero"); for (const it of kp.inside) drawItem(g, it, kid.opacity ?? 1); g.restore(); }
        for (const it of kp.over) drawItem(g, it, kid.opacity ?? 1);
        g.restore();
      }
      g.restore();
    }
    g.save(); place(lead);
    for (const it of pp.over) drawItem(g, it, alpha);
    g.restore();
  }
}
