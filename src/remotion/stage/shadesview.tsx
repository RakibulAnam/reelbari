import React from "react";
import type { Thing } from "../schema";
import type { PropPlan } from "../prop";

/** Shadows and glasses of the story, drawn round a body the stage hands over (shades.ts says what each is doing). */

const f1 = (v: number) => Math.round(v * 10) / 10;
/** a body as a flat dark shape; `soft` 0 for a style whose edges are cut or printed */
const flat = (soft: number) => ({ filter: `brightness(0)${soft ? ` blur(${soft}px)` : ""}` });

/** along the ground from the feet: `sx` across and `sy` towards us for every px of height */
export const GroundShade: React.FC<{ x: number; y: number; to?: number; sx: number; sy: number; k?: number; opacity: number; soft: number; children: React.ReactNode }> = ({ x, y, to = x, sx, sy, k = 1, opacity, soft, children }) => (
  // (a point h above the feet lands h*sx across and h*sy down)
  <g opacity={opacity} style={{ pointerEvents: "none" }}><g transform={`matrix(${k} 0 ${f1(-sx * k * 100) / 100} ${f1(-sy * k * 100) / 100} ${f1(to + sx * k * y - k * x)} ${f1(y + sy * k * y)})`}><g style={flat(soft)}>{children}</g></g></g>
);
/** up the wall: upright, a little bigger, its feet where the wall begins; `from` its owner's feet, joined to it over the floor */
export const WallShade: React.FC<{ x: number; y: number; to: number; foot: number; k: number; from?: { x: number; y: number }; opacity: number; soft: number; children: React.ReactNode }> = ({ x, y, to, foot, k, from, opacity, soft, children }) => (
  <g opacity={opacity} style={{ pointerEvents: "none" }}>
    <g style={flat(soft)}>
      {from ? <path d={`M${f1(from.x - 46)} ${f1(from.y)}L${f1(to - 40)} ${f1(foot - 6)}H${f1(to + 40)}L${f1(from.x + 46)} ${f1(from.y)}Z`} /> : null}
      <g transform={`translate(${f1(to)} ${f1(foot)}) scale(${k}) translate(${f1(-x)} ${f1(-y)})`}>{children}</g>
    </g>
  </g>
);

/** where the glass of a thing is, measured from the middle of its foot, in the px it is drawn at */
export type Pane = { cx: number; cy: number; rx: number; ry: number; round: boolean };
export function paneOf(th: Thing, plan: PropPlan | null, k: number): Pane | null {
  if (plan) {
    const p = plan.prims.find((q) => (q.role === "glass" || q.role === "screen") && q.hint); if (!p?.hint) return null;
    return { cx: p.hint.cx * k, cy: p.hint.cy * k, rx: (p.hint.w / 2) * k, ry: (p.hint.h / 2) * k, round: p.hint.shape === "ellipse" };
  }
  const w = (th.parts ?? []).filter((q) => q.role === "window" || q.role === "screen" as string).sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (!w) return null;
  return { cx: (w.x - 50) * k, cy: (w.y - 100) * k, rx: (w.w / 2) * k, ry: (w.h / 2) * k, round: w.shape === "ellipse" };
}
const paneD = (p: Pane) => (p.round ? `M${f1(p.cx - p.rx)} ${f1(p.cy)}a${f1(p.rx)} ${f1(p.ry)} 0 1 0 ${f1(p.rx * 2)} 0a${f1(p.rx)} ${f1(p.ry)} 0 1 0 ${f1(-p.rx * 2)} 0Z` : `M${f1(p.cx - p.rx)} ${f1(p.cy - p.ry)}h${f1(p.rx * 2)}v${f1(p.ry * 2)}h${f1(-p.rx * 2)}Z`);
/** what is seen in a pane: its own ground, whoever stands in it (each already put in place), the glass over them */
export const GlassView: React.FC<{ pane: Pane; kind: "mirror" | "screen"; dark: boolean; uid: string; children?: React.ReactNode }> = ({ pane, kind, dark, uid, children }) => {
  const d = paneD(pane), { cx, cy, rx, ry } = pane, ground = kind === "screen" ? "#141a26" : dark ? "#46547e" : "#c9dfe8", low = kind === "screen" ? "#0b0f18" : dark ? "#27304f" : "#9fbccb";
  return (
    <g>
      <clipPath id={`${uid}cp`}><path d={d} /></clipPath>
      <linearGradient id={`${uid}gr`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ground} /><stop offset="0.74" stopColor={ground} /><stop offset="0.76" stopColor={low} /><stop offset="1" stopColor={low} /></linearGradient>
      <g clipPath={`url(#${uid}cp)`}>
        <path d={d} fill={`url(#${uid}gr)`} />
        {children ? <g opacity={kind === "screen" ? 0.72 : 1} style={kind === "screen" ? { filter: "brightness(0.82) saturate(0.55)" } : undefined}>{children}</g> : null}
        {/* the glass: a cool breath over it and the light running across a corner */}
        <path d={d} fill={kind === "screen" ? "#5f86b8" : "#dff2ff"} opacity={kind === "screen" ? 0.13 : 0.1} />
        <path d={`M${f1(cx - rx * 0.95)} ${f1(cy - ry * 0.25)}L${f1(cx - rx * 0.2)} ${f1(cy - ry)}h${f1(rx * 0.22)}L${f1(cx - rx * 0.95)} ${f1(cy + ry * 0.05)}Z`} fill="#fff" opacity={0.3} />
      </g>
    </g>
  );
};
/** a mirror turned round: the boards of its back, a cross brace and the wire it hangs by */
export function paneBack(pane: Pane): React.ReactNode {
  const { cx, cy, rx, ry } = pane, d = paneD(pane), n = 4;
  return (
    <g>
      <path d={d} fill="#8a5f3c" stroke="#4a2f1c" strokeWidth={5} />
      {Array.from({ length: n - 1 }, (_, i) => { const x = cx - rx + ((i + 1) * rx * 2) / n, h = pane.round ? ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)) : ry; return <path key={i} d={`M${f1(x)} ${f1(cy - h * 0.98)}V${f1(cy + h * 0.98)}`} fill="none" stroke="#5b3b24" strokeWidth={4} />; })}
      {[-0.45, 0.45].map((v) => { const w = pane.round ? rx * Math.sqrt(1 - v * v) : rx; return <path key={v} d={`M${f1(cx - w * 0.96)} ${f1(cy + v * ry - 11)}h${f1(w * 1.92)}v22h${f1(-w * 1.92)}Z`} fill="#a87a4e" stroke="#4a2f1c" strokeWidth={4} />; })}
      <path d={`M${f1(cx - rx * 0.6)} ${f1(cy - ry * 0.45)}Q${f1(cx)} ${f1(cy - ry * 0.05)} ${f1(cx + rx * 0.6)} ${f1(cy - ry * 0.45)}`} fill="none" stroke="#2f2a2a" strokeWidth={4} />
    </g>
  );
}
