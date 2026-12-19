import React from "react";
import { ClothArt, type MarkPen } from "../../stage/lookdraw";
import { mixHex } from "./skin";
import { curveThrough, pathOf } from "./shapes";
import type { P } from "./proportions";
import type { Figure, HairKind } from "./types";

/**
 * The head slots (03 §2.2–2.3): hair, facial hair and headwear, in the head's own space, laid round whatever head
 * an art style draws. A style describes its head with a HeadFrame (the ellipse of the skull, where its eyes and
 * mouth sit); every part here is placed in units of that ellipse, so one hairstyle fits Flat's round head, Doodle's
 * ballpoint head and Stick's circle, and never covers the eyes, the brows or the mouth.
 *
 * Coordinates: (u, v) with (0, 0) the centre of the skull, u = 1 its front edge (the way the face looks), v = -1 its
 * top. An angle θ on the skull is 0 at the front, -90 (or 270) at the top, 180 at the back, 90 under the chin.
 */
export type HeadFrame = { cx: number; cy: number; rx: number; ry: number; eyes: [P, P]; mouth: P };
export type HeadLayers = { behind: React.ReactNode; over: React.ReactNode; top: React.ReactNode };

const at = (F: HeadFrame, u: number, v: number): P => ({ x: F.cx + u * F.rx, y: F.cy + v * F.ry });
const arc = (F: HeadFrame, a0: number, a1: number, k: number | ((t: number, a: number) => number), n = 18): P[] =>
  [...Array(n + 1)].map((_, i) => { const t = i / n, a = a0 + (a1 - a0) * t, r = typeof k === "number" ? k : k(t, a), q = (a * Math.PI) / 180; return at(F, Math.cos(q) * r, Math.sin(q) * r); });
/** a face feature in skull units */
const uv = (F: HeadFrame, p: P) => ({ u: (p.x - F.cx) / F.rx, v: (p.y - F.cy) / F.ry });

type Cap = { back: number; front: number; k: number; edge?: "smooth" | "spiky" | "curly" | "wavy"; fringe?: "swept" | "part" | "bowl" | "short" | "none" };
const CAPS: Partial<Record<HairKind, Cap>> = {
  short: { back: 160, front: 330, k: 1.07, fringe: "short" },
  crew: { back: 164, front: 322, k: 1.03, fringe: "short" },
  spiky: { back: 160, front: 334, k: 1.08, edge: "spiky", fringe: "short" },
  sidepart: { back: 158, front: 338, k: 1.09, fringe: "part" },
  curly: { back: 150, front: 334, k: 1.15, edge: "curly", fringe: "short" },
  wavy: { back: 140, front: 336, k: 1.12, edge: "wavy", fringe: "part" },
  bowl: { back: 156, front: 352, k: 1.09, fringe: "bowl" },
  bob: { back: 118, front: 344, k: 1.1, fringe: "swept" },
  long: { back: 150, front: 344, k: 1.08, fringe: "swept" },
  bun: { back: 158, front: 342, k: 1.06, fringe: "swept" },
  braid: { back: 156, front: 342, k: 1.06, fringe: "swept" },
  ponytail: { back: 158, front: 342, k: 1.06, fringe: "swept" },
  plaits: { back: 156, front: 342, k: 1.06, fringe: "part" },
};

/** the hair over the skull: an outer edge round the back and top, a hairline that keeps clear of the brows and the ear */
function capPts(F: HeadFrame, c: Cap): P[] {
  const kf = (t: number, a: number) => {
    const top = a > 200 && a < 340;
    if (c.edge === "spiky" && top) return c.k + (Math.round(t * 30) % 2 ? 0.16 : 0);
    if (c.edge === "curly") return c.k + 0.07 * Math.abs(Math.sin(t * Math.PI * 9));
    if (c.edge === "wavy") return c.k + 0.04 * Math.sin(t * Math.PI * 6);
    return c.k;
  };
  const outer = arc(F, c.back, c.front, kf, c.edge === "spiky" ? 30 : c.edge ? 40 : 18);
  const brow = Math.min(...F.eyes.map((e) => uv(F, e).v)) - 0.46;
  const f = c.front;
  const frontPt = outer[outer.length - 1];
  // the hairline, from the front back to the nape, over the top of the ear
  const line: P[] =
    c.fringe === "bowl" ? [at(F, 0.95, brow + 0.02), at(F, 0.2, brow + 0.05), at(F, -0.3, brow + 0.1), at(F, -0.42, -0.1), at(F, -0.72, 0.28)]
    : c.fringe === "swept" ? [at(F, 0.9, brow - 0.06), at(F, 0.5, brow - 0.02), at(F, 0.08, brow - 0.1), at(F, -0.24, -0.4), at(F, -0.42, -0.12), at(F, -0.7, 0.3)]
    : c.fringe === "part" ? [at(F, 0.62, brow - 0.12), at(F, 0.38, brow - 0.02), at(F, 0.12, brow - 0.16), at(F, -0.24, -0.42), at(F, -0.42, -0.14), at(F, -0.7, 0.26)]
    : [at(F, 0.6, brow - 0.18), at(F, 0.2, brow - 0.12), at(F, -0.18, -0.5), at(F, -0.42, -0.16), at(F, -0.7, 0.22)];
  void f; void frontPt;
  return [...outer, ...line];
}

/** a cap of hair round the back of the head only (receding, thin white hair) */
const backBand = (F: HeadFrame, k: number): P[] => [...arc(F, 132, 208, k, 10), at(F, -0.76, -0.36), at(F, -0.66, 0.02), at(F, -0.72, 0.4)];

export type HeadArtOpts = { hairColor: string; skin: string; sparse?: boolean };

/** Hair, beard and headwear for one figure on a style's head, in three layers round the style's own face. */
export function figureHead(f: Figure, F: HeadFrame, pen: MarkPen, id: string, o: HeadArtOpts): HeadLayers {
  const behind: React.ReactNode[] = [], over: React.ReactNode[] = [], top: React.ReactNode[] = [];
  const hair = o.hairColor, paint = (pts: P[], col: string, key: string, size = 60, round = false) => { const d = round ? curveThrough([...pts, pts[0]]) + " Z" : pathOf(pts); return <g key={key}>{pen.paint(d, col, "p")}{pen.edge(d, "e", size)}</g>; };
  const cloth = (pts: P[], col: string, col2: string | undefined, pattern: "plain" | "checks" | "stripes" | "dots" | "border" | "floral", key: string, hem?: P[]) =>
    <ClothArt key={key} c={{ pts, hem: hem ?? [pts[0], pts[1] ?? pts[0]], ang: 0 }} g={{ color: col, ...(col2 ? { color2: col2 } : {}), pattern, length: "hip", cut: "straight" }} pen={pen} id={`${id}${key}`} />;
  const covered = f.head === "hijab";
  const mouth = uv(F, F.mouth), eyeV = Math.min(...F.eyes.map((e) => uv(F, e).v));

  // ── hair ──
  if (!covered) {
    if (f.hair === "bun") { const c = at(F, -0.78, -0.72); behind.push(<g key="bun">{pen.paint(`M${c.x - F.rx * 0.36} ${c.y} a${F.rx * 0.36} ${F.rx * 0.34} 0 1 0 ${F.rx * 0.72} 0 a${F.rx * 0.36} ${F.rx * 0.34} 0 1 0 ${-F.rx * 0.72} 0 Z`, hair, "p")}{pen.edge(`M${c.x - F.rx * 0.36} ${c.y} a${F.rx * 0.36} ${F.rx * 0.34} 0 1 0 ${F.rx * 0.72} 0 a${F.rx * 0.36} ${F.rx * 0.34} 0 1 0 ${-F.rx * 0.72} 0 Z`, "e", 40)}</g>); }
    if (f.hair === "bob") behind.push(paint([...arc(F, 95, 215, 1.12, 14), at(F, -0.2, 0.2), at(F, 0.1, 0.78)], hair, "bobBack"));
    const cap = CAPS[f.hair];
    if (cap) over.push(paint(capPts(F, cap), hair, "cap"));
    else if (f.hair === "receding" || f.hair === "thin") {
      over.push(paint(backBand(F, f.hair === "thin" ? 1.03 : 1.06), hair, "band"));
      if (f.hair === "thin" && !o.sparse) top.push(<g key="strands">{[0, 1, 2].map((i) => pen.line(curveThrough([at(F, -0.7 + i * 0.25, -0.62 + i * 0.04), at(F, -0.3 + i * 0.25, -1.04), at(F, 0.1 + i * 0.22, -0.9)]), hair, 3, `s${i}`))}</g>);
    }
    if (cap?.fringe === "part" && !o.sparse) over.push(<g key="part">{pen.line(curveThrough([at(F, 0.3, -0.98), at(F, 0.22, -0.82), at(F, 0.14, -0.62)]), mixHex(hair, "#000000", 0.45), 3, "pl")}</g>);
    if ((f.hair === "plaits" || f.hair === "braid" || f.hair === "ponytail") && !o.sparse) {
      // the hair tie where the chain leaves the head
      const t = f.hair === "ponytail" ? at(F, -0.98, -0.42) : at(F, -0.84, 0.3);
      top.push(<g key="tie">{pen.paint(`M${t.x - 9} ${t.y} a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 Z`, "#c8402f", "p")}</g>);
    }
  }

  // ── facial hair: round the jaw, clear of the mouth ──
  const beardCol = hair;
  if (f.facial === "stubble") {
    // stubble is a scatter of short strokes along the jaw, so it reads in every style (a fill would be a mask)
    const ticks = [...Array(16)].map((_, i) => { const t = i / 15, p = at(F, -0.3 + t * 1.15, 0.42 + Math.sin(t * Math.PI) * 0.5 - (i % 2) * 0.1); return `M${p.x.toFixed(1)} ${p.y.toFixed(1)} l1.5 4`; }).join(" ");
    over.push(<g key="stub" opacity={0.6}>{pen.line(ticks, hair, 2.5, "s")}</g>);
  }
  if (f.facial === "beard" || f.facial === "longBeard") {
    const low = f.facial === "longBeard" ? 1.62 : 1.1;
    const outer = [at(F, -0.34, 0.14), at(F, -0.46, 0.5), at(F, -0.2, 0.9), at(F, 0.14, low), at(F, 0.56, low - 0.12), at(F, 0.9, 0.64), at(F, 0.94, 0.48)];
    const inner = [at(F, mouth.u + 0.4, mouth.v + 0.06), at(F, mouth.u + 0.18, mouth.v + 0.24), at(F, mouth.u - 0.2, mouth.v + 0.22), at(F, mouth.u - 0.36, mouth.v + 0.02), at(F, -0.2, 0.24)];
    const d = curveThrough([...outer, ...inner, outer[0]]) + " Z";
    over.push(<g key="beard">{pen.paint(d, beardCol, "p")}{pen.edge(d, "e", 50)}</g>);
  }
  if (f.facial === "moustache" || f.facial === "beard" || f.facial === "longBeard") {
    const m = at(F, mouth.u, mouth.v - 0.13), w = F.rx * 0.34, h = F.ry * 0.1;
    const d = `M${m.x - w} ${m.y + h * 0.8} Q${m.x - w * 0.6} ${m.y - h} ${m.x} ${m.y - h * 0.3} Q${m.x + w * 0.6} ${m.y - h} ${m.x + w} ${m.y + h * 0.8} Q${m.x} ${m.y + h * 0.3} ${m.x - w} ${m.y + h * 0.8} Z`;
    over.push(<g key="mo">{pen.paint(d, hair, "p")}{pen.edge(d, "e", 20)}</g>);
  }

  // ── headwear ──
  const hc = f.headColor;
  if (f.head === "hijab") {
    // the scarf round the head and under the chin, with the face left open (even-odd: the hole is part of the path)
    const outerPts = [at(F, 0.86, 1.02), at(F, 0.32, 1.38), at(F, -0.5, 1.42), at(F, -1.12, 0.9), ...arc(F, 165, 352, 1.14, 20), at(F, 1.12, 0.12)];
    const fc = { u: (uv(F, F.eyes[0]).u + uv(F, F.eyes[1]).u) / 2, v: (eyeV + mouth.v) / 2 }, frx = Math.abs(uv(F, F.eyes[1]).u - uv(F, F.eyes[0]).u) / 2 + 0.34, fry = (mouth.v - eyeV) / 2 + 0.52;
    const hole = [...Array(25)].map((_, i) => { const a = (i / 24) * Math.PI * 2; return at(F, fc.u + Math.cos(a) * frx, fc.v + Math.sin(a) * fry); });
    const d = `${curveThrough([...outerPts, outerPts[0]])} Z ${pathOf(hole)}`;
    over.push(<g key="hijab" fillRule="evenodd">{pen.paint(d, hc, "p")}{pen.edge(d, "e", 60)}</g>);
  } else if (f.head === "anchal") {
    // the saree's end drawn over the head: the hair shows in front, the cloth falls behind the ear to the shoulder
    const pts = [...arc(F, 118, 296, 1.12, 18), at(F, 0.46, -0.86), at(F, 0.02, -0.66), at(F, -0.36, -0.22), at(F, -0.52, 0.42), at(F, -0.6, 1.3), at(F, -1.12, 1.26)];
    over.push(cloth(pts, hc, f.lower.color2 ?? "#f2c94c", "plain", "anchal"));
    over.push(<g key="anchalB">{pen.line(curveThrough([at(F, 0.46, -0.86), at(F, 0.02, -0.66), at(F, -0.36, -0.22), at(F, -0.52, 0.42), at(F, -0.6, 1.3)]), f.lower.color2 ?? "#f2c94c", 7, "b")}</g>);
  } else if (f.head === "topi") {
    const pts = [...arc(F, 196, 344, 1.05, 16), at(F, 0.84, -0.46), at(F, 0, -0.62), at(F, -0.96, -0.36)];
    top.push(cloth(pts, hc, mixHex(hc, "#8a8a8a", 0.35), o.sparse ? "plain" : "dots", "topi"));
  } else if (f.head === "gamchha") {
    const pts = [at(F, -1.1, -0.66), at(F, -0.4, -1.0), at(F, 0.4, -0.98), at(F, 1.02, -0.74), at(F, 1.04, -0.5), at(F, 0.4, -0.68), at(F, -0.4, -0.7), at(F, -1.08, -0.36)];
    top.push(cloth(pts, hc, "#f4f1ea", o.sparse ? "plain" : "checks", "gam"));
    // the knot and its two short ends behind
    behind.push(paint([at(F, -1.06, -0.56), at(F, -1.5, -0.3), at(F, -1.42, -0.14), at(F, -1.04, -0.38)], hc, "gk1", 20));
    behind.push(paint([at(F, -1.04, -0.5), at(F, -1.36, 0.06), at(F, -1.2, 0.12), at(F, -0.98, -0.36)], hc, "gk2", 20));
  } else if (f.head === "cap") {
    const dome = [...arc(F, 192, 346, 1.07, 16), at(F, 0.9, -0.5), at(F, 0, -0.6), at(F, -0.98, -0.42)];
    top.push(paint(dome, hc, "cap"));
    top.push(paint([at(F, 0.72, -0.56), at(F, 1.5, -0.5), at(F, 1.46, -0.36), at(F, 0.66, -0.44)], mixHex(hc, "#000000", 0.25), "brim", 14));
  } else if (f.head === "beret") {
    const c = at(F, -0.12, -0.84);
    const pts = [...Array(21)].map((_, i) => { const a = (i / 20) * Math.PI * 2; return { x: c.x + Math.cos(a) * F.rx * 1.02, y: c.y + Math.sin(a) * F.ry * 0.3 - Math.max(0, -Math.sin(a)) * F.ry * 0.12 }; });
    top.push(paint(pts.map((p) => ({ x: p.x, y: p.y + (p.x - c.x) * 0.12 })), hc, "beret", 30));
  }

  // ── glasses: round each eye, a bridge, an arm back to the ear ──
  if (f.acc.includes("glasses")) {
    const [e0, e1] = F.eyes, r = F.rx * 0.3;
    const ring = (e: P) => `M${e.x - r} ${e.y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0`;
    top.push(<g key="gl">{pen.line(`${ring(e0)} ${ring(e1)} M${e0.x + r} ${e0.y} L${e1.x - r} ${e1.y} M${e0.x - r} ${e0.y - 2} L${at(F, -0.5, eyeV).x} ${at(F, -0.5, eyeV).y + 4}`, "#2b2a3a", 4, "g")}</g>);
  }
  return { behind, over, top };
}

/** where on the skull the hair chains hang from, in skull units */
export const HAIR_ROOTS: Partial<Record<HairKind, { u: number; v: number }[]>> = {
  braid: [{ u: -0.84, v: 0.3 }], ponytail: [{ u: -0.98, v: -0.42 }], plaits: [{ u: -0.78, v: 0.42 }, { u: -0.5, v: 0.62 }], long: [{ u: -0.86, v: -0.2 }],
};
export const headPoint = (F: HeadFrame, u: number, v: number) => at(F, u, v);
