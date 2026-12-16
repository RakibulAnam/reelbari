import React from "react";
import type { Look, Mark } from "./design";
import { bodyFrames, color2Of, headLayers, markGeo, pathOf, patternOf, withHeadExtras, type Cloth, type FaceMap, type Frame, type Garment, type P } from "./look";
import type { Pose, Solved } from "./rig";

/**
 * Drawing a designed character in SVG. The geometry is look.ts; the HAND is the art style's: each style gives
 * a pen (how it fills a shape, how it outlines one, how it draws a line), and everything a designer can ask
 * for (hair, a beard, a cap, a coat, a lungi's checks, a bat in the hand) goes through that pen.
 */
export type MarkPen = {
  /** a filled shape, without its outline */
  paint: (d: string, color: string, key: string) => React.ReactNode;
  /** the outline of a shape whose smaller side is `size` pixels */
  edge: (d: string, key: string, size: number) => React.ReactNode;
  /** a line or a ring */
  line: (d: string, color: string, w: number, key: string) => React.ReactNode;
  /** patterns: the colour they are drawn in, how big, how heavy, how strong */
  tint: (c: string) => string;
  pat?: { k?: number; lw?: number; op?: number };
};

export const uidOf = (id: string) => `lk${[...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 99991, 7)}`;

const draw = (marks: Mark[], f: Frame, pen: MarkPen, k: string) => marks.map((m, i) => {
  const g = markGeo(m, f), key = `${k}${i}`;
  if (g.kind !== "fill") return pen.line(pathOf(g.pts, g.kind === "ring"), m.color, g.w, key);
  const d = pathOf(g.pts);
  return <g key={key}>{pen.paint(d, m.color, "p")}{pen.edge(d, "e", g.size)}</g>;
});

/** Hair and everything worn on the face, in three layers around the engine's own head and features. */
export function headArt(look: Look, f: Frame, pen: MarkPen, skin: string | ((d: string) => React.ReactNode), map?: FaceMap): { behind: React.ReactNode; over: React.ReactNode; top: React.ReactNode } {
  const L = headLayers(look, map);
  const bare = (m: typeof L.patch) => { if (!m) return null; const d = pathOf(markGeo(m, f).pts); return typeof skin === "string" ? <path d={d} fill={skin} /> : skin(d); };
  return {
    behind: draw(L.behind, f, pen, "hb"),
    over: <>{draw(L.upper, f, pen, "hu")}{bare(L.patch)}{draw(L.lower, f, pen, "hl")}{bare(L.lips)}</>,
    top: draw(L.lines, f, pen, "ht"),
  };
}

/** What is worn or carried on the body, by where it is pinned. `back` also holds every mark asked to go behind. */
export function bodyArt(look: Look, s: Solved, pose: Pose, pen: MarkPen, tw = 50): Record<"back" | "handFar" | "feet" | "waist" | "chest" | "neck" | "handNear", React.ReactNode> {
  const fr = bodyFrames(s, pose, tw);
  const out: Record<string, React.ReactNode[]> = { back: [], handFar: [], feet: [], waist: [], chest: [], neck: [], handNear: [] };
  look.extras.forEach((e, i) => {
    if (e.on === "head") return;
    const f = fr[e.on];
    const behind = e.on === "back" ? e.marks : e.marks.filter((m) => m.behind), front = e.on === "back" ? [] : e.marks.filter((m) => !m.behind);
    if (behind.length) out.back.push(<g key={`b${i}`}>{draw(behind, f, pen, "x")}</g>);
    if (front.length) out[e.on].push(<g key={`f${i}`}>{draw(front, f, pen, "x")}</g>);
  });
  return out as Record<"back" | "handFar" | "feet" | "waist" | "chest" | "neck" | "handNear", React.ReactNode>;
}
export { withHeadExtras };

/** A piece of cloth in the style's hand, with its pattern clipped to it. */
export const ClothArt: React.FC<{ c: Cloth; g: Garment; pen: MarkPen; id: string; color?: string; fold?: string }> = ({ c, g, pen, id, color, fold }) => {
  const d = pathOf(c.pts), k = pen.pat?.k ?? 1, lw = pen.pat?.lw ?? 1;
  const pr = patternOf(g.pattern, c, k), c2 = pen.tint(color2Of(g));
  const has = pr.lines.length + pr.dots.length > 0;
  return (
    <g>
      {pen.paint(d, color ?? g.color, "p")}
      {has ? (
        <>
          <clipPath id={id}><path d={d} /></clipPath>
          <g clipPath={`url(#${id})`} opacity={pen.pat?.op ?? 1}>
            {pr.lines.map((l, i) => <path key={i} d={pathOf(l.pts, false)} fill="none" stroke={c2} strokeWidth={l.w * (g.pattern === "border" ? 1 : lw)} strokeLinejoin="round" />)}
            {pr.dots.map((o, i) => <circle key={`d${i}`} cx={o.c.x.toFixed(1)} cy={o.c.y.toFixed(1)} r={o.r} fill={o.inner ? pen.tint(color ?? g.color) : c2} />)}
          </g>
        </>
      ) : null}
      {fold ? (c.folds ?? []).map((l, i) => <path key={`f${i}`} d={pathOf(l, false)} fill="none" stroke={fold} strokeWidth={3} strokeLinecap="round" opacity={0.55} />) : null}
      {pen.edge(d, "e", 200)}
    </g>
  );
};

/** part of a limb drawn as one soft curve (a sleeve that stops at the elbow): the curve a→(b)→c up to t */
export const curvePart = (a: P, b: P, c: P, t: number) => {
  const l = (p: P, q: P): P => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
  const ab = l(a, b), e = l(ab, l(b, c));
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${ab.x.toFixed(1)} ${ab.y.toFixed(1)} ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
};
/** part of a limb drawn as two bones, up to `reach` (1 = the joint, 2 = the end) */
export const bonePart = (a: P, b: P, c: P, reach: number) => {
  const m = reach <= 1 ? { x: a.x + (b.x - a.x) * reach, y: a.y + (b.y - a.y) * reach } : { x: b.x + (c.x - b.x) * Math.min(1, reach - 1), y: b.y + (c.y - b.y) * Math.min(1, reach - 1) };
  return pathOf(reach <= 1 ? [a, m] : [a, b, m], false);
};
