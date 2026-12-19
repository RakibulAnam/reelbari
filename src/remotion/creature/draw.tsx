import React from "react";
import { INK } from "../prop/geom";
import type { Prim } from "../prop/types";
import { restyle } from "../stage/restyle";
import { artStyle } from "../stage/styles";
import { f } from "./geom";
import { mouthAtFrame } from "./mouth";
import { poseCreature } from "./pose";
import type { CreatureFrame, CreaturePlan } from "./types";

/**
 * Draws a CreaturePlan as SVG at a frame, in its art style (or `style`). The marks are painted as Flat Cartoon paints
 * them (a fill and an even ink edge); Stickman and Notebook Doodle redraw every mark in their own pen through the
 * stage's restyle, the same pens as the people, places and props, so a creature never looks pasted in.
 *
 * Placement: the creature's ground point (between its feet) goes to (x, y); it faces right unless `flip`. Talking:
 * give `talk` (0..1) from the stage, or `speech` (the line's words and frames) and the mouth lip-syncs itself.
 * Lenient like any stage component: bad numbers are ignored and a broken plan draws nothing.
 */
export type CreatureDrawProps = {
  plan: CreaturePlan;
  frame?: number;
  fps?: number;
  gait?: string;
  speed?: number;
  /** 0..1 a cycle offset (members of a herd step out of time) */
  phase?: number;
  mood?: string;
  talk?: number;
  speech?: { text: string; start: number; end?: number };
  x?: number;
  y?: number;
  scale?: number;
  flip?: boolean;
  rotate?: number;
  style?: string;
  /** the ink line width in rig units (Flat Cartoon); default 4 */
  lw?: number;
  noShadow?: boolean;
  uid?: string;
  opacity?: number;
};

const ok = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? n : d);

/** marks to SVG elements (fills with an ink edge, lines, clipped patterns, glows) */
export function primsToSvg(prims: Prim[], lw: number, uid: string, keyBase: string): React.ReactNode[] {
  const clips = new Map<string, string>();
  const nodes: React.ReactNode[] = [];
  prims.forEach((p, i) => {
    if (!p || typeof p.d !== "string" || !p.d) return;
    const key = `${keyBase}${i}`;
    const op = p.op ?? 1;
    let clipRef: string | undefined;
    if (p.clip) {
      let id = clips.get(p.clip);
      if (!id) { id = `${uid}c${clips.size}`; clips.set(p.clip, id); nodes.push(<clipPath key={`${key}cp`} id={id}><path d={p.clip} /></clipPath>); }
      clipRef = `url(#${id})`;
    }
    let el: React.ReactNode;
    if (p.fill) {
      const ink = p.ink ?? 1;
      el = <path key={key} d={p.d} fill={p.fill} stroke={ink > 0 ? INK : undefined} strokeWidth={ink > 0 ? lw * ink : undefined} strokeLinejoin="round" strokeLinecap="round" opacity={op < 1 ? op : undefined} transform={p.tf} />;
    } else if (p.stroke) {
      const sw = p.sw ?? 3;
      el = sw >= 6 && p.role !== "glow" && !p.clip
        ? <g key={key} opacity={op < 1 ? op : undefined} transform={p.tf}><path d={p.d} fill="none" stroke={INK} strokeWidth={sw + lw * 1.2} strokeLinecap="round" strokeLinejoin="round" /><path d={p.d} fill="none" stroke={p.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /></g>
        : <path key={key} d={p.d} fill="none" stroke={p.stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" opacity={op < 1 ? op : undefined} transform={p.tf} />;
    } else return;
    nodes.push(clipRef ? <g key={`${key}g`} clipPath={clipRef}>{el}</g> : el);
  });
  return nodes;
}

/** one posed creature as SVG in its pen, at the origin (no placement): the shared body of CreatureDraw and the swarms */
export function creatureNode(fr: CreatureFrame, o: { style: string; lw: number; uid: string; noShadow?: boolean }): React.ReactNode {
  const pen = o.style === "stickman" || o.style === "notebookDoodle" ? artStyle(o.style) : null;
  let body: React.ReactNode = (
    <g>
      {!o.noShadow && fr.under.length ? <g>{primsToSvg(fr.under, o.lw, `${o.uid}u`, "u")}</g> : null}
      <g transform={fr.tf}>{primsToSvg(fr.prims, o.lw, o.uid, "m")}</g>
    </g>
  );
  if (pen?.paint) body = restyle(body, pen.paint, { dark: false, uid: o.uid }, `${o.uid}rs`);
  return <>{pen?.defs ? <defs>{pen.defs(o.uid)}</defs> : null}{body}</>;
}

export const CreatureDraw: React.FC<CreatureDrawProps> = ({ plan, frame = 0, fps = 30, gait, speed, phase, mood, talk, speech, x = 0, y = 0, scale = 1, flip = false, rotate = 0, style, lw = 4, noShadow = false, uid = "cd", opacity }) => {
  if (!plan || !plan.look) return null;
  const fr0 = ok(frame, 0);
  let t = ok(talk, 0), shape: "A" | "E" | "O" | "M" = "A";
  if (speech && typeof speech.text === "string") { const m = mouthAtFrame(speech.text, fr0, ok(speech.start, 0), speech.end, ok(fps, 30)); t = Math.max(t, m.open); shape = m.shape; }
  const fr = poseCreature(plan, { frame: fr0, fps, gait: gait ?? plan.gait, speed, phase, mood, talk: t, shape });
  const st = style ?? (plan.style === "toonWorld" ? "flatCartoon" : plan.style);
  const id = `${uid.replace(/[^a-zA-Z0-9_]/g, "")}k`;
  const k = ok(scale, 1);
  const outer = `translate(${f(ok(x, 0))} ${f(ok(y, 0))})${ok(rotate, 0) ? ` rotate(${f(rotate)})` : ""} scale(${f(flip ? -k : k)} ${f(k)})`;
  return (
    <g transform={outer} opacity={opacity !== undefined && Number.isFinite(opacity) ? opacity : undefined}>
      {creatureNode(fr, { style: st, lw: ok(lw, 4), uid: id, noShadow })}
    </g>
  );
};
