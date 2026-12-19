import React from "react";
import { FONT_STACK } from "../fonts";
import { restyle } from "../stage/restyle";
import { artStyle } from "../stage/styles";
import { f, INK } from "./geom";
import type { Prim, PropPlan } from "./types";

/**
 * Draws a PropPlan as SVG, in the plan's art style (or `style`), at frame `frame` (flames flicker, fans spin, steam
 * rises, cloth sways). The marks are drawn as Flat Cartoon paints them (fill + an even ink edge); Stickman and
 * Notebook Doodle redraw every mark in their own pen through the stage's restyle (the same pens as the places and
 * set pieces), so a prop never looks pasted in from another style.
 *
 * Placement: the prop's base centre (its floor point) goes to (x, y) unless `anchor` is "grip" (the hand's grip
 * point goes there: draw it inside a transform from character/hands placeProp) or "centre".
 * Lean on it as on any component: bad numbers are ignored, and a broken plan draws nothing rather than throwing.
 */
export type PropDrawProps = {
  plan: PropPlan;
  frame?: number;
  x?: number;
  y?: number;
  scale?: number;
  /** mirror left-right (a vehicle facing left) */
  flip?: boolean;
  /** extra rotation, degrees */
  rotate?: number;
  anchor?: "base" | "grip" | "centre";
  /** override the plan's style */
  style?: string;
  /** the ink line width in prop units (Flat Cartoon); default 4 */
  lw?: number;
  /** leave the floor shadow and puddles out (a held prop) */
  noUnder?: boolean;
  /** a unique id for clip paths and pen patterns when several props share one SVG */
  uid?: string;
  opacity?: number;
};

const ok = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? n : d);

/** the transform a moving mark gets at this frame */
function fxTransform(p: Prim, frame: number): string | undefined {
  const fx = p.fx;
  if (!fx) return undefined;
  const t = frame + (fx.phase ?? 0) * 7;
  switch (fx.k) {
    case "flicker": { const sy = 0.88 + 0.12 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1), sx = 1 + 0.05 * Math.sin(t * 1.3); return `translate(${f(fx.cx)} ${f(fx.cy)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${f(-fx.cx)} ${f(-fx.cy)})`; }
    case "spin": return `rotate(${f((t * (fx.speed ?? 20)) % 360)} ${f(fx.cx)} ${f(fx.cy)})`;
    case "sway": { const a = (fx.amp ?? 3) * Math.sin(t * 0.12 * (fx.speed ?? 1)); return `rotate(${f(a)} ${f(fx.cx)} ${f(fx.cy)})`; }
    case "drift": { const period = 60, u = (((t * Math.abs(fx.speed ?? 1)) % period) + period) % period / period; return `translate(${f(Math.sin(u * 6) * 3)} ${f((fx.speed ?? 1) >= 0 ? -u * 40 : u * 14)})`; }
    case "blink": return undefined;
  }
}
const fxOpacity = (p: Prim, frame: number): number => {
  if (!p.fx) return 1;
  const t = frame + (p.fx.phase ?? 0) * 7;
  if (p.fx.k === "blink") return 0.55 + 0.45 * Math.abs(Math.sin(t * 0.1 * (p.fx.speed ?? 4)));
  if (p.fx.k === "drift") { const period = 60, u = (((t * Math.abs(p.fx.speed ?? 1)) % period) + period) % period / period; return 1 - u * 0.7; }
  return 1;
};

function drawPrims(prims: Prim[], frame: number, lw: number, uid: string, keyBase: string): React.ReactNode[] {
  const clips = new Map<string, string>();
  const nodes: React.ReactNode[] = [];
  prims.forEach((p, i) => {
    const key = `${keyBase}${i}`;
    const tf = [p.tf, fxTransform(p, frame)].filter(Boolean).join(" ") || undefined;
    const op = (p.op ?? 1) * fxOpacity(p, frame);
    let clipRef: string | undefined;
    if (p.clip) {
      let id = clips.get(p.clip);
      if (!id) { id = `${uid}c${clips.size}`; clips.set(p.clip, id); nodes.push(<clipPath key={`${key}cp`} id={id}><path d={p.clip} /></clipPath>); }
      clipRef = `url(#${id})`;
    }
    let el: React.ReactNode;
    if (p.text) {
      el = <text key={key} x={f(p.text.x)} y={f(p.text.y)} fontSize={p.text.size} fontFamily={FONT_STACK} fontWeight={p.text.weight ?? 700} textAnchor={p.text.anchor ?? "middle"} fill={p.fill ?? INK} opacity={op < 1 ? op : undefined} transform={tf}>{p.text.str}</text>;
    } else if (!p.d) {
      return;
    } else if (p.fill) {
      const ink = p.ink ?? 1;
      el = <path key={key} d={p.d} fill={p.fill} stroke={ink > 0 ? INK : undefined} strokeWidth={ink > 0 ? lw * ink : undefined} strokeLinejoin="round" strokeLinecap="round" opacity={op < 1 ? op : undefined} transform={tf} />;
    } else if (p.stroke) {
      const sw = p.sw ?? 3;
      // a thick coloured line gets an ink edge (drawn as a wider ink line under it), as the role props do
      el = sw >= 5 && p.role !== "steam" && p.role !== "glow"
        ? <g key={key} opacity={op < 1 ? op : undefined} transform={tf}><path d={p.d} fill="none" stroke={INK} strokeWidth={sw + lw * 1.2} strokeLinecap="round" strokeLinejoin="round" /><path d={p.d} fill="none" stroke={p.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /></g>
        : <path key={key} d={p.d} fill="none" stroke={p.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" opacity={op < 1 ? op : undefined} transform={tf} />;
    } else return;
    nodes.push(clipRef ? <g key={`${key}g`} clipPath={clipRef}>{el}</g> : el);
  });
  return nodes;
}

export const PropDraw: React.FC<PropDrawProps> = ({ plan, frame = 0, x = 0, y = 0, scale = 1, flip = false, rotate = 0, anchor = "base", style, lw = 4, noUnder = false, uid = "pd", opacity }) => {
  if (!plan || !Array.isArray(plan.prims)) return null;
  const fr = ok(frame, 0), k = ok(scale, 1), w = ok(plan.w, 100), h = ok(plan.h, 100);
  const st = style ?? plan.style;
  const pen = st === "stickman" || st === "notebookDoodle" ? artStyle(st) : null;
  const id = `${uid.replace(/[^a-zA-Z0-9_]/g, "")}p`;
  // anchor: the base centre, the grip point, or the middle of the box goes to (x, y)
  const g = plan.sockets?.grip;
  const ax = anchor === "grip" && g ? -g.x : 0, ay = anchor === "grip" && g ? -g.y : anchor === "centre" ? h / 2 : 0;
  // a tilt: a small lean rotates about the base; lying on its side (|tilt| > 45) rests the side on the floor
  const t = ok(plan.tilt, 0);
  const tiltTf = !t ? "" : Math.abs(t) > 45 ? `translate(0 ${f(-w / 2)}) rotate(${f(t)}) translate(0 ${f(h / 2)})` : `rotate(${f(t)} 0 0)`;
  let body: React.ReactNode = (
    <g>
      {!noUnder && plan.under?.length ? <g>{drawPrims(plan.under, fr, lw, `${id}u`, "u")}</g> : null}
      <g transform={tiltTf || undefined}>{drawPrims(plan.prims, fr, lw, id, "m")}</g>
    </g>
  );
  if (pen?.paint) body = restyle(body, pen.paint, { dark: false, uid: id }, `${id}rs`);
  const outer = `translate(${f(ok(x, 0))} ${f(ok(y, 0))})${ok(rotate, 0) ? ` rotate(${f(rotate)})` : ""} scale(${f(flip ? -k : k)} ${f(k)})${ax || ay ? ` translate(${f(ax)} ${f(ay)})` : ""}`;
  return (
    <g transform={outer} opacity={opacity !== undefined && Number.isFinite(opacity) ? opacity : undefined}>
      {pen?.defs ? <defs>{pen.defs(id)}</defs> : null}
      {body}
    </g>
  );
};
