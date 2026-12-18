/**
 * A picture painted in the world (MASTER §1.7.7 `paints[]`, A5): an alpana spreading from its centre, a rickshaw
 * panel's border and peacock, a mehndi paisley, a village mural, revealed stroke by stroke with the tool at the
 * point being painted, so a painter's hand (`paint.by`) can follow `paintHead()`.
 *
 * Each stroke reveals in its own way: a line is drawn along its length, a fill grows out from its middle like a
 * brush working a region, a dab pops on. `order` (strokes, radial, scan, fill_regions, dots) decides the sequence
 * (art.ts `scheduleStrokes`). The medium changes the look: rice paste is white and lumpy, chalk is grainy and pale,
 * crayon is waxy and rough, spray is soft with overspray, ink and mehndi are one colour, brush is clean. `then`: dry
 * (the wet, darker paint lightens), drip, smudge, wash_away, as for writes.
 *
 * It is a <g>; the stage mounts it on the surface piece (`paint.on`) and passes its own clock. `t` and `d` are shares
 * of the shot, as in the contract.
 */
import React, { useId, useMemo } from "react";
import { rand } from "../stage/seed";
import type { Paint } from "../stage/types";
import { WriteTool, type ToolKind } from "../text/WriteSvg";
import { paintArt, pointAlong, scheduleStrokes, smoothPath, type PaintArt, type PaintStroke, type Pt, type StrokeSlot } from "./art";

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutBack = (v: number) => {
  const x = clamp01(v) - 1;
  return 1 + 2.2 * x * x * x + 1.2 * x * x;
};

const MEDIA: Paint["medium"][] = ["brush", "chalk", "rice_paste", "mehndi", "spray", "ink", "crayon"];
const ORDERS: Paint["order"][] = ["strokes", "radial", "scan", "fill_regions", "dots"];
export const PAINT_TOOL: Record<Paint["medium"], ToolKind> = { brush: "brush", chalk: "chalk", rice_paste: "finger", mehndi: "cone", spray: "spray", ink: "pen", crayon: "crayon" };

/** Mixes a #rrggbb colour toward another by k. */
function mix(a: string, b: string, k: number): string {
  const pa = /^#([0-9a-f]{6})$/i.exec(a), pb = /^#([0-9a-f]{6})$/i.exec(b);
  if (!pa || !pb) return a;
  const va = parseInt(pa[1], 16), vb = parseInt(pb[1], 16);
  const ch = (s: number) => Math.round(((va >> s) & 255) * (1 - k) + ((vb >> s) & 255) * k).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/** The colour a stroke takes in a medium: ink and mehndi are one colour, chalk is pastel, rice paste is white. */
export function mediumColor(medium: Paint["medium"], art: PaintArt, color: string): string {
  switch (medium) {
    case "ink":
      return "#15151a";
    case "mehndi":
      return "#6e2a10";
    case "chalk":
      return mix(color, "#ffffff", 0.45);
    case "rice_paste":
      return art.kind === "alpana" ? color : "#fbf6ea";
    default:
      return color;
  }
}

const artCache = new Map<string, { art: PaintArt; slots: StrokeSlot[] }>();
/** The art and its schedule for a paint, cached by image, medium and order (every frame asks for the same one). */
export function paintPlan(paint: Pick<Paint, "image" | "medium" | "order">): { art: PaintArt; slots: StrokeSlot[] } {
  const medium = MEDIA.includes(paint?.medium) ? paint.medium : "brush";
  const order = ORDERS.includes(paint?.order) ? paint.order : medium === "rice_paste" ? "radial" : "strokes";
  const key = `${paint?.image}|${medium}|${order}`;
  const known = artCache.get(key);
  if (known) return known;
  const art = paintArt(paint?.image, medium);
  const plan = { art, slots: scheduleStrokes(art, order) };
  if (artCache.size > 64) artCache.clear();
  artCache.set(key, plan);
  return plan;
}

/** When a paint runs, in seconds of the shot (at least half a second, however short `d` is). */
export function paintTiming(paint: Pick<Paint, "t" | "d">, shotSec: number): { start: number; dur: number; end: number } {
  const S = shotSec > 0 && Number.isFinite(shotSec) ? shotSec : 4;
  const start = clamp01(typeof paint?.t === "number" ? paint.t : 0.1) * S;
  const dur = Math.max(0.5, clamp01(typeof paint?.d === "number" && paint.d > 0 ? paint.d : 0.6) * S);
  return { start, dur, end: start + dur };
}

/** How far through its own slot stroke k is at paint progress p (0..1). */
const strokeQ = (slot: StrokeSlot, p: number) => (p >= 1 ? 1 : clamp01((p - slot.start) / Math.max(1e-4, slot.end - slot.start)));

/** Where the tool is at paint progress p, in the art's own units; undefined when nothing is being painted. */
export function headInArt(art: PaintArt, slots: StrokeSlot[], p: number): Pt | undefined {
  if (p <= 0 || p >= 1) return undefined;
  let best = -1;
  for (let k = 0; k < slots.length; k++) if (slots[k].start <= p && p < slots[k].end && (best < 0 || slots[k].start > slots[best].start)) best = k;
  if (best < 0) return undefined;
  const s = art.strokes[best];
  const q = strokeQ(slots[best], p);
  if (s.kind === "dot") return [s.cx, s.cy];
  if (s.kind === "fill") {
    // the brush works a region in a widening spiral from its middle
    const r = s.reach * q * 0.85;
    return [s.cx + Math.cos(q * 14) * r, s.cy + Math.sin(q * 14) * r];
  }
  return pointAlong(s, q);
}

export type PaintBox = { x?: number; y?: number; width?: number; height?: number };

/** The art's placement in a box: scale and offset that fit it whole and centred. */
export function fitArt(art: PaintArt, box: PaintBox): { scale: number; ox: number; oy: number } {
  const w = box.width && box.width > 0 ? box.width : art.w;
  const h = box.height && box.height > 0 ? box.height : art.h;
  const scale = Math.min(w / art.w, h / art.h);
  return { scale, ox: (box.x ?? 0) + (w - art.w * scale) / 2, oy: (box.y ?? 0) + (h - art.h * scale) / 2 };
}

/** The painter's tip in the parent's units at `sec` (for the hand's IK target); `active` is false between strokes. */
export function paintHead(paint: Paint, sec: number, shotSec: number, box: PaintBox = {}): { x: number; y: number; active: boolean; progress: number } {
  const { art, slots } = paintPlan(paint);
  const { start, dur } = paintTiming(paint, shotSec);
  const p = Number.isFinite(sec) ? clamp01((sec - start) / dur) : 1;
  const { scale, ox, oy } = fitArt(art, box);
  const h = headInArt(art, slots, p);
  const pt = h ?? [art.w / 2, art.h / 2];
  return { x: ox + pt[0] * scale, y: oy + pt[1] * scale, active: !!h, progress: p };
}

export type PaintSvgProps = {
  paint: Paint;
  sec: number;
  shotSec: number;
  /** the surface's box in the parent SVG's units; the art fits inside it */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** draw the art's own ground (floor, panel, wall) under it; off when the surface piece already is the ground */
  ground?: boolean;
  /** draw the tool at the painting point (default true) */
  tool?: boolean;
  seed?: number;
};

export const PaintSvg: React.FC<PaintSvgProps> = ({ paint, sec, shotSec, x = 0, y = 0, width, height, ground = false, tool = true, seed = 0 }) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const plan = useMemo(() => paintPlan(paint), [paint?.image, paint?.medium, paint?.order]); // eslint-disable-line react-hooks/exhaustive-deps
  const { art, slots } = plan;
  const medium: Paint["medium"] = MEDIA.includes(paint?.medium) ? paint.medium : "brush";
  const dotted = paint?.order === "dots";
  const S = shotSec > 0 && Number.isFinite(shotSec) ? shotSec : 4;
  const now = Number.isFinite(sec) ? sec : S;
  const { start, dur, end } = paintTiming(paint, S);
  const p = clamp01((now - start) / dur);
  const { scale, ox, oy } = fitArt(art, { x, y, width, height });
  const then = paint?.then;
  const q = then ? clamp01((now - end) / (then === "wash_away" ? 1.6 : 1.2)) : 0;
  const unit = Math.max(art.w, art.h) / 100;

  const clips: React.ReactNode[] = [];
  const body: React.ReactNode[] = [];
  if (now >= start) {
    art.strokes.forEach((s, k) => {
      const sq = strokeQ(slots[k], p);
      if (sq <= 0) return;
      const col = mediumColor(medium, art, s.color);
      if (s.kind === "dot") {
        body.push(<circle key={k} cx={s.cx} cy={s.cy} r={s.width * easeOutBack(sq)} fill={col} />);
        return;
      }
      if (s.kind === "fill") {
        const d = smoothPath(s.pts, true, s.sharp);
        if (sq >= 1) {
          body.push(<path key={k} d={d} fill={col} />);
          return;
        }
        const id = `${uid}c${k}`;
        clips.push(
          <clipPath id={id} key={id}>
            <circle cx={s.cx} cy={s.cy} r={s.reach * 1.08 * sq} />
          </clipPath>,
        );
        body.push(<path key={k} d={d} fill={col} clipPath={`url(#${id})`} opacity={0.55 + 0.45 * sq} />);
        return;
      }
      if (dotted) {
        // the "dots" order lays each line as a row of dabs
        const gap = Math.max(4, s.width * 2.4);
        const n = Math.max(1, Math.floor(s.len / gap));
        const shown = Math.floor(n * sq + 1e-6);
        for (let j = 0; j <= shown && j <= n; j++) {
          const pt = pointAlong(s, j / n);
          body.push(<circle key={`${k}.${j}`} cx={pt[0]} cy={pt[1]} r={s.width * 0.75} fill={col} />);
        }
        return;
      }
      body.push(
        <path
          key={k}
          d={smoothPath(s.pts, s.closed, s.sharp)}
          fill="none"
          stroke={col}
          strokeWidth={s.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1000}
          strokeDasharray={sq >= 1 ? undefined : "1000 1000"}
          strokeDashoffset={sq >= 1 ? undefined : 1000 * (1 - sq)}
        />,
      );
    });
  }

  // drips run down from the lowest point of some lines once they are painted
  const drips: React.ReactNode[] = [];
  if (then === "drip") {
    art.strokes.forEach((s, k) => {
      if (s.kind === "dot" || rand(seed, `pd${k}`) > 0.12) return;
      const doneAt = start + dur * slots[k].end;
      const r = clamp01((now - doneAt - 0.2) / 1.5);
      if (r <= 0) return;
      const low = s.pts.reduce((a, b) => (b[1] > a[1] ? b : a), s.pts[0]);
      const len = unit * (3 + rand(seed, `pdl${k}`) * 7) * (1 - (1 - r) * (1 - r));
      const w = Math.max(unit * 0.5, (s.width || unit) * 0.6);
      const col = mediumColor(medium, art, s.color);
      drips.push(
        <g key={`d${k}`}>
          <line x1={low[0]} y1={low[1]} x2={low[0]} y2={low[1] + len} stroke={col} strokeWidth={w} strokeLinecap="round" />
          <circle cx={low[0]} cy={low[1] + len} r={w * 0.85} fill={col} />
        </g>,
      );
    });
  }

  const head = tool && now >= start && p < 1 ? headInArt(art, slots, p) : undefined;
  const wet = then === "dry" ? 1 - q : 0;
  const blur = then === "smudge" ? q * unit * 0.6 : then === "wash_away" ? q * unit * 1.2 : 0;
  const fade = then === "wash_away" ? 1 - q : 1;
  const sink = then === "wash_away" ? q * unit * 4 : 0;
  const texture = medium === "chalk" || medium === "crayon" || medium === "rice_paste" || medium === "spray";
  const fid = `${uid}f`;
  const sprayMist: React.ReactNode[] = [];
  if (medium === "spray" && head) {
    for (let j = 0; j < 22; j++) {
      const a = rand(seed, `m${Math.floor(now * 30)}a${j}`) * Math.PI * 2;
      const d = Math.sqrt(rand(seed, `m${Math.floor(now * 30)}d${j}`)) * unit * 4;
      sprayMist.push(<circle key={j} cx={head[0] + Math.cos(a) * d} cy={head[1] + Math.sin(a) * d} r={unit * 0.25} fill={mediumColor(medium, art, art.strokes[0]?.color ?? "#ff3d9a")} opacity={0.7} />);
    }
  }

  return (
    <g opacity={fade}>
      <g transform={`translate(${ox.toFixed(2)} ${(oy + sink * scale).toFixed(2)}) scale(${scale.toFixed(5)})`}>
        <defs>
          {clips}
          {(texture || blur > 0) && (
            <filter id={fid} x="-5%" y="-5%" width="110%" height="110%">
              {medium === "chalk" || medium === "crayon" ? (
                <>
                  <feTurbulence type="fractalNoise" baseFrequency={medium === "chalk" ? 0.8 : 0.35} numOctaves={2} seed={seed % 997} result="n" />
                  <feDisplacementMap in="SourceGraphic" in2="n" scale={unit * (medium === "crayon" ? 0.9 : 0.5)} result="rough" />
                  <feColorMatrix in="n" type="matrix" values={`0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2 ${medium === "chalk" ? 1.7 : 1.9}`} result="grain" />
                  <feComposite in="rough" in2="grain" operator="in" result="g" />
                  <feGaussianBlur in="g" stdDeviation={blur} />
                </>
              ) : medium === "rice_paste" ? (
                <>
                  {/* rice paste sits up off the floor in soft lumps */}
                  <feTurbulence type="fractalNoise" baseFrequency={0.06} numOctaves={2} seed={seed % 997} result="n" />
                  <feDisplacementMap in="SourceGraphic" in2="n" scale={unit * 0.8} result="lumpy" />
                  <feGaussianBlur in="lumpy" stdDeviation={unit * 0.08 + blur} />
                </>
              ) : medium === "spray" ? (
                <>
                  <feGaussianBlur in="SourceGraphic" stdDeviation={unit * 0.9 + blur} result="halo" />
                  <feGaussianBlur in="SourceGraphic" stdDeviation={unit * 0.15 + blur} result="core" />
                  <feMerge>
                    <feMergeNode in="halo" />
                    <feMergeNode in="core" />
                  </feMerge>
                </>
              ) : (
                <feGaussianBlur stdDeviation={blur} />
              )}
            </filter>
          )}
        </defs>
        {ground && <rect x={0} y={0} width={art.w} height={art.h} fill={art.ground} />}
        <g filter={texture || blur > 0 ? `url(#${fid})` : undefined}>
          {/* wet paint is a little darker and richer; it lightens as it dries */}
          <g style={wet > 0 ? { filter: `saturate(${(1 + 0.35 * wet).toFixed(3)}) brightness(${(1 - 0.12 * wet).toFixed(3)})` } : undefined}>
            {then === "smudge" && q > 0 && <g transform={`translate(${unit * 2.5 * q} ${unit * 0.8 * q})`} opacity={0.35 * q}>{body}</g>}
            {body}
            {drips}
          </g>
        </g>
        {sprayMist}
        {head && (
          <g transform={`translate(${head[0].toFixed(2)} ${head[1].toFixed(2)}) scale(${(1 / scale).toFixed(4)})`}>
            <WriteTool kind={PAINT_TOOL[medium]} size={60} color={mediumColor(medium, art, "#c3161f")} />
          </g>
        )}
      </g>
    </g>
  );
};
