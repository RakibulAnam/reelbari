import React from "react";
import { FLOOR, H, W } from "./catalog";
import type { StyleKey } from "./grade";
import { Caustics } from "./light2d";
import { rand } from "./seed";
import { containerDrop, floatAt, rainRings, rowScale, surfaceTop, waveAt, type FloatInput, type FloatNow, type WaterPalette, type WaterRegion } from "./waterplan";

/**
 * Water with depth (A6), drawn in 2D. Four pieces the stage mounts in its own drawing order:
 *  - <WaterBody>: the surface of every region (after the set's floor, before the people): banded colour, a wavy
 *    edge on the bank, foam where it meets land, glints sliding with the flow, rain rings when it rains;
 *  - <WaterCut>: wraps one body (an actor, a prop) standing in water: above the line as drawn, below it faded,
 *    tinted and wobbling in slices, with a foam ring at the cut. It replaces Phase 1's per-actor ripple whenever the
 *    shot has a water region; `actorCut` (water.ts) gives the line;
 *  - <Floater>: a thing riding the surface (a slipper, a pot, a paper boat), half under, bobbing and drifting;
 *  - <Reflection>: anything mirrored in water, a puddle, wet ground or a mirror: flipped about its base, rippled,
 *    faded with distance, clipped to the reflecting surface.
 * Plus <UnderwaterGrade> for a camera at or below the waterline. All of it is cheap SVG: clip paths, `<use>` of
 * one drawing (no re-render of the body), and transforms; no displacement filters on the whole frame.
 */

const f1 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);
/** the line colour of each 2D art style */
/** the water of a dark place */
const night = (p: WaterPalette) => { const m = /^#([0-9a-f]{6})$/i.exec(p.top), n = m ? parseInt(m[1], 16) : 0xffffff; return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255) < 260; };
const ink = (style: StyleKey | undefined, p: WaterPalette, dark?: boolean) => (style === "doodle" ? "#1f3aa0" : style === "stick" ? (dark ? "#eceef6" : "#15161c") : p.line);

/** the path of a region's outline at frame f, with a wavy edge on its bank (or its whole rim, for a pool) */
export function regionPath(r: WaterRegion, f: number): string {
  const step = 36;
  const wavy = (x0: number, x1: number, y: number) => {
    const pts: string[] = [];
    for (let x = x0; x <= x1 + 0.1; x += step) pts.push(`${f1(x)} ${f1(y + waveAt(r, x, f, rowScale(y) * 0.6))}`);
    return pts;
  };
  const top = surfaceTop(r), bot = Math.min(r.y1, H + 40);
  switch (r.place) {
    case "all": case "front": { const p = wavy(r.x0 - 20, r.x1 + 20, top); return `M${p.join(" L")} L${r.x1 + 20} ${bot} L${r.x0 - 20} ${bot} Z`; }
    case "back": { const p = wavy(r.x0 - 20, r.x1 + 20, r.y1).reverse(); return `M${r.x0 - 20} ${top} L${r.x1 + 20} ${top} L${p.join(" L")} Z`; }
    case "left": case "right": {
      // the bank runs down the stage in a lazy curve; the far side is off the frame
      const edge = r.place === "left" ? r.x1 : r.x0, off = r.place === "left" ? r.x0 - 20 : r.x1 + 20, pts: string[] = [];
      for (let y = r.y0; y <= bot + 0.1; y += step) pts.push(`${f1(edge + Math.sin(y / 90 + r.phase) * 26 + (y - r.y0) * (r.place === "left" ? 0.25 : -0.25) + waveAt(r, y, f, 0.5))} ${f1(y)}`);
      return `M${off} ${r.y0} L${pts.join(" L")} L${off} ${bot} Z`;
    }
    default: {
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2 + containerDrop(r), rx = (r.x1 - r.x0) / 2, ry = (r.y1 - r.y0) / 2, n = 28, pts: string[] = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, wob = r.container ? 0 : Math.sin(a * 3 + r.phase) * 0.05 + Math.sin(a * 5 + r.phase * 2) * 0.03;
        pts.push(`${f1(cx + Math.cos(a) * rx * (1 + wob))} ${f1(cy + Math.sin(a) * ry * (1 + wob) + (Math.sin(a) < 0 ? waveAt(r, cx + Math.cos(a) * rx, f, 0.3) : 0))}`);
      }
      return `M${pts.join(" L")} Z`;
    }
  }
}

export type WaterBodyProps = {
  regions: readonly WaterRegion[];
  frame: number;
  /** unique per scene: ids of gradients and clip paths */
  uid: string;
  style?: StyleKey;
  /** 0..1 rain landing on the water (pl.weatherIntensity when it rains) */
  rain?: number;
  seed?: number;
  /** the style draws dark itself (chalk): lighter lines */
  dark?: boolean;
};

/** The surface of every water region. Mount after the set's floor and back pieces, before the people. */
export const WaterBody: React.FC<WaterBodyProps> = ({ regions, frame: f, uid, style = "flat", rain = 0, seed = 1, dark }) => {
  if (!regions?.length) return null;
  return (
    <g>
      {regions.map((r, i) => {
        const p = r.palette, id = `${uid}wb${i}`, d = regionPath(r, f), top = surfaceTop(r), bot = Math.min(r.y1, H);
        const line = ink(style, p, dark), doodle = style === "doodle", stick = style === "stick";
        // glints: short dashes on the surface, sliding with the flow, fewer toward the far edge
        const glints = Array.from({ length: r.container ? 3 : 14 }, (_, k) => {
          const u = rand(seed, `glint${i}.${k}`), v = rand(seed, `glintv${i}.${k}`);
          const span = r.x1 - r.x0, x = r.x0 + ((((u * span + f * r.flow * 1.6 + Math.sin(f / 30 + k) * 8) % span) + span) % span);
          const y = top + 14 + v * v * Math.max(10, bot - top - 30), s = rowScale(y), len = (18 + u * 30) * s;
          return <path key={k} d={`M${f1(x)} ${f1(y)} q${f1(len / 2)} ${f1(-4 * s)} ${f1(len)} 0`} stroke={p.glint} strokeWidth={4 * s} fill="none" strokeLinecap="round" opacity={0.45 + 0.35 * Math.sin(f / 11 + k * 1.7) ** 2} />;
        });
        // foam: a broken white line just inside the bank; the sea's washes in and out
        const wash = r.kind === "sea" ? Math.sin(f / 26 + r.phase) * 18 : 0;
        const foamY = r.place === "front" ? top + 10 + wash : r.place === "back" ? r.y1 - 8 - wash : r.place === "all" ? top + 4 : null;
        return (
          <g key={r.id}>
            <defs>
              <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1={0} y1={top} x2={0} y2={bot}>
                <stop offset="0" stopColor={p.top} /><stop offset="1" stopColor={p.deep} />
              </linearGradient>
              <clipPath id={`${id}c`}><path d={d} /></clipPath>
            </defs>
            {/* a room flood leaves a wet stain on the wall just above the line */}
            {r.place === "all" ? <rect x={0} y={top - 26} width={W} height={30} fill={p.deep} opacity={0.16} /> : null}
            {doodle ? <><path d={d} fill="#fbf5e4" /><path d={d} fill={night(p) ? "#8fa9dc" : "#a9d3f5"} opacity={0.5} /></> : <path d={d} fill={stick ? "#9fb6cc" : `url(#${id}g)`} opacity={stick ? 0.3 : p.opacity} />}
            <g clipPath={`url(#${id}c)`}>
              {/* a doodle hatches its water in pen; the others glint */}
              {doodle ? Array.from({ length: Math.min(22, Math.ceil(((bot - top) * (r.x1 - r.x0)) / 26000)) }, (_, k) => { const span = r.x1 - r.x0 + 160, y = top + 24 + rand(seed, `wy${i}.${k}`) * Math.max(10, bot - top - 40), s = rowScale(y), x = r.x0 - 80 + ((((rand(seed, `wx${i}.${k}`) * span + f * r.flow * 1.5) % span) + span) % span), q = `q${f1(14 * s)} ${f1(-13 * s)} ${f1(28 * s)} 0`; return <path key={k} d={`M${f1(x)} ${f1(y)}${q}${q}${k % 3 ? q : ""}`} stroke="#4a86cf" strokeWidth={3.6} fill="none" strokeLinecap="round" />; }) : glints}
              {rain > 0.01 ? rainRings(r, f, rain, seed).map((c, k) => <ellipse key={k} cx={f1(c.x)} cy={f1(c.y)} rx={f1(c.rx)} ry={f1(c.ry)} fill="none" stroke={p.foam} strokeWidth={2.5} opacity={c.op} />) : null}
              {foamY !== null ? <path d={`M${r.x0 - 20} ${f1(foamY)} ${Array.from({ length: Math.ceil((r.x1 - r.x0 + 40) / 54) }, (_, k) => `q14 ${k % 2 ? -7 : 7} 27 0 m27 0`).join(" ")}`} stroke={p.foam} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.75} transform={`translate(${f1(Math.sin(f / 19 + r.phase) * 10)} 0)`} /> : null}
            </g>
            {/* the bank line, in the style's own pen */}
            <path d={d} fill="none" stroke={doodle ? "#40519b" : line} strokeWidth={doodle ? 4.4 : style === "flat" ? 5 : 3.5} strokeLinejoin="round" opacity={r.container || doodle ? 0.9 : 0.55} />
            {r.container ? <path d={regionPath({ ...r, level: 1, x0: r.x0 - 14, x1: r.x1 + 14, y0: r.y0 - 8, y1: r.y1 + 8 }, f)} fill="none" stroke={line} strokeWidth={style === "flat" ? 9 : 5} /> : null}
          </g>
        );
      })}
    </g>
  );
};

export type WaterCutProps = {
  uid: string;
  /** the screen y of the surface at this body (actorCut / cutAt) */
  lineY: number;
  /** how far the body is pushed down into a river or pond bed (actorCut's `sink`, px); 0 in a raised flood */
  sink?: number;
  /** centre x of the body and half the width of its foam ring */
  x: number; w: number;
  frame: number;
  palette: WaterPalette;
  style?: StyleKey;
  /** moving bodies push a wider, livelier ring */
  moving?: boolean;
  /** horizontal slices the submerged part is wobbled in (more is smoother and dearer) */
  slices?: number;
  /** how much of the submerged part shows through the water, 0..1 */
  through?: number;
  dark?: boolean;
  children: React.ReactNode;
};

/**
 * One body cut by the water line. The body is drawn once (in defs) and shown through `<use>`: once clipped above the
 * line, and in a few slices below it, each nudged sideways by the ripple, faded and dulled, so it reads as seen
 * through water. A foam ring sits on the cut.
 */
export const WaterCut: React.FC<WaterCutProps> = ({ uid, lineY, sink = 0, x, w, frame: f, palette: p, style = "flat", moving, slices = 5, through = 0.32, dark, children }) => {
  if (!Number.isFinite(lineY)) return <>{children}</>;
  const down = Number.isFinite(sink) && sink > 0 ? sink : 0;
  const src = `${uid}src`, n = Math.max(1, Math.min(10, Math.round(slices))), sh = 46;
  const line = ink(style, p, dark);
  const grow = (f % 40) / 40, rw = w * (moving ? 1.35 : 1);
  return (
    <g>
      <defs>
        <g id={src}>{down ? <g transform={`translate(0 ${f1(down)})`}>{children}</g> : children}</g>
        <clipPath id={`${uid}up`}><rect x={x - 3000} y={lineY - 6000} width={6000} height={6000} /></clipPath>
        {Array.from({ length: n }, (_, i) => <clipPath key={i} id={`${uid}s${i}`}><rect x={x - 3000} y={lineY + i * sh - 0.5} width={6000} height={i === n - 1 ? 6000 : sh + 1} /></clipPath>)}
      </defs>
      {/* below the line: dulled and faded so the water behind shows through, each slice swayed by the ripple */}
      <g opacity={through} style={{ filter: "saturate(0.55) brightness(0.82)" }}>
        {Array.from({ length: n }, (_, i) => <use key={i} href={`#${src}`} clipPath={`url(#${uid}s${i})`} transform={`translate(${f1(Math.sin(f / 7 + i * 1.3) * (2 + i * 2.2))} 0)`} />)}
      </g>
      {/* a tint over the submerged part, only where the body is: the body's own shape, flooded with the water colour */}
      <g opacity={0.45} style={{ mixBlendMode: "multiply" }}>
        <defs><filter id={`${uid}tf`}><feFlood floodColor={p.tint} /><feComposite in2="SourceAlpha" operator="in" /></filter></defs>
        <g filter={`url(#${uid}tf)`}>{Array.from({ length: n }, (_, i) => <use key={i} href={`#${src}`} clipPath={`url(#${uid}s${i})`} transform={`translate(${f1(Math.sin(f / 7 + i * 1.3) * (2 + i * 2.2))} 0)`} />)}</g>
      </g>
      <use href={`#${src}`} clipPath={`url(#${uid}up)`} />
      {/* the surface right round the body, then the ring it pushes out */}
      <ellipse cx={x} cy={lineY + 5} rx={rw} ry={rw * 0.18} fill={style === "stick" ? "none" : style === "doodle" ? "#cfe6fa" : p.top} opacity={0.62} />
      <path d={`M${f1(x - rw)} ${f1(lineY)} q${f1(rw / 4)} ${f1(-8 - Math.sin(f / 7) * 3)} ${f1(rw / 2)} 0 t${f1(rw / 2)} 0 t${f1(rw / 2)} 0 t${f1(rw / 2)} 0`} fill="none" stroke={style === "flat" ? p.foam : line} strokeWidth={style === "flat" ? 6 : 4} strokeLinecap="round" />
      <ellipse cx={x} cy={lineY + 4} rx={f1(rw * (1 + grow * 0.5))} ry={f1(rw * (1 + grow * 0.5) * 0.17)} fill="none" stroke={style === "flat" ? p.foam : line} strokeWidth={style === "flat" ? 4 : 3} opacity={f1(0.8 * (1 - grow) * 100) / 100} />
    </g>
  );
};

/** A generic floating thing, drawn when the story names no designed prop: kept simple and in the water's light. */
export const FLOAT_KINDS = ["slipper", "pot", "bottle", "log", "leaf", "boat", "hyacinth", "cloth", "ball"] as const;
export type FloatKind = (typeof FLOAT_KINDS)[number];
function floatShape(kind: string, s: number, ln: string, color?: string): React.ReactNode {
  const sw = Math.max(2.5, s * 0.04);
  switch (kind) {
    case "slipper": return <g><ellipse cx={0} cy={0} rx={s * 0.5} ry={s * 0.16} fill={color ?? "#3a6fd8"} stroke={ln} strokeWidth={sw} /><path d={`M${-s * 0.1} ${-s * 0.1} q${s * 0.12} ${-s * 0.16} ${s * 0.24} 0`} stroke="#f2f2f2" strokeWidth={sw * 1.4} fill="none" /></g>;
    case "pot": return <g><path d={`M${-s * 0.42} ${-s * 0.1} q0 ${s * 0.5} ${s * 0.42} ${s * 0.5} q${s * 0.42} 0 ${s * 0.42} ${-s * 0.5} Z`} fill={color ?? "#c46a3a"} stroke={ln} strokeWidth={sw} /><ellipse cx={0} cy={-s * 0.1} rx={s * 0.3} ry={s * 0.08} fill="#5a2a14" stroke={ln} strokeWidth={sw} /></g>;
    case "bottle": return <g transform="rotate(80)"><rect x={-s * 0.14} y={-s * 0.4} width={s * 0.28} height={s * 0.62} rx={s * 0.08} fill={color ?? "#8fd6c8"} stroke={ln} strokeWidth={sw} opacity={0.9} /><rect x={-s * 0.06} y={-s * 0.52} width={s * 0.12} height={s * 0.14} fill="#e2493b" stroke={ln} strokeWidth={sw} /></g>;
    case "log": return <g><rect x={-s * 0.7} y={-s * 0.12} width={s * 1.4} height={s * 0.26} rx={s * 0.12} fill={color ?? "#8a5a33"} stroke={ln} strokeWidth={sw} /><ellipse cx={s * 0.7} cy={0} rx={s * 0.08} ry={s * 0.12} fill="#d8a86e" stroke={ln} strokeWidth={sw} /></g>;
    case "leaf": return <path d={`M${-s * 0.4} 0 q${s * 0.4} ${-s * 0.3} ${s * 0.8} 0 q${-s * 0.4} ${s * 0.22} ${-s * 0.8} 0 Z`} fill={color ?? "#5fae4a"} stroke={ln} strokeWidth={sw} />;
    case "boat": return <g><path d={`M${-s * 0.5} ${-s * 0.05} L${s * 0.5} ${-s * 0.05} L${s * 0.32} ${s * 0.16} L${-s * 0.32} ${s * 0.16} Z`} fill={color ?? "#fbfbf5"} stroke={ln} strokeWidth={sw} strokeLinejoin="round" /><path d={`M${-s * 0.22} ${-s * 0.05} L0 ${-s * 0.42} L${s * 0.22} ${-s * 0.05} Z`} fill="#f0efe4" stroke={ln} strokeWidth={sw} strokeLinejoin="round" /></g>;
    case "hyacinth": return <g><ellipse cx={0} cy={0} rx={s * 0.7} ry={s * 0.16} fill="#3f8f3a" stroke={ln} strokeWidth={sw} />{[-0.4, -0.1, 0.25, 0.5].map((u, i) => <ellipse key={i} cx={u * s} cy={-s * 0.12} rx={s * 0.16} ry={s * 0.1} fill="#5fb84e" stroke={ln} strokeWidth={sw * 0.8} />)}<circle cx={s * 0.05} cy={-s * 0.26} r={s * 0.08} fill="#b98ae8" stroke={ln} strokeWidth={sw * 0.8} /></g>;
    case "cloth": return <path d={`M${-s * 0.7} 0 q${s * 0.3} ${-s * 0.14} ${s * 0.6} 0 t${s * 0.8} 0 l${-s * 0.1} ${s * 0.14} q${-s * 0.6} ${s * 0.1} ${-s * 1.3} 0 Z`} fill={color ?? "#d83a5c"} stroke={ln} strokeWidth={sw} opacity={0.92} />;
    default: return <circle cx={0} cy={-s * 0.05} r={s * 0.28} fill={color ?? "#f4d03f"} stroke={ln} strokeWidth={sw} />;
  }
}

export type FloaterProps = {
  uid: string;
  /** floatAt(...) for this frame */
  at: FloatNow;
  palette: WaterPalette;
  frame: number;
  style?: StyleKey;
  /** a built-in shape when no drawing is given */
  kind?: string; color?: string;
  /** the designed prop, drawn with its centre on (0, 0) at size `at.size` (ThingView, translated by the caller) */
  children?: React.ReactNode;
  dark?: boolean;
};

/** A thing riding the surface: bobbing and turning, its lower part under the water, ripples spreading from it. */
export const Floater: React.FC<FloaterProps> = ({ uid, at, palette: p, frame: f, style = "flat", kind = "ball", color, children, dark }) => {
  if (!at.visible) return null;
  const ln = ink(style, p, dark), s = at.size, rr = s * (0.55 + at.ripple * 0.7);
  const body = children ?? floatShape(kind, s, style === "flat" ? "#1d1b2e" : ln, color);
  return (
    <g>
      <ellipse cx={f1(at.x)} cy={f1(at.y + s * 0.08)} rx={f1(rr)} ry={f1(rr * 0.2)} fill="none" stroke={p.foam} strokeWidth={3} opacity={f1(0.7 * (1 - at.ripple) * 100) / 100} />
      <WaterCut uid={uid} lineY={at.y + s * 0.06 + at.under * s * 0.3} x={at.x} w={s * 0.55} frame={f} palette={p} style={style} slices={2} through={0.5} dark={dark}>
        <g transform={`translate(${f1(at.x)} ${f1(at.y)}) rotate(${f1(at.rot)})`} opacity={1 - at.under * 0.6}>{body}</g>
      </WaterCut>
    </g>
  );
};

/** Several floating things on a region at once (max 12 per shot, A6 rules). */
export const Floaters: React.FC<{ uid: string; region: WaterRegion; items: readonly (FloatInput & { kind?: string; color?: string })[]; frame: number; shotT: number; seed?: number; style?: StyleKey; dark?: boolean }> = ({ uid, region, items, frame, shotT, seed = 1, style, dark }) => {
  if (!items?.length) return null;
  const now = items.slice(0, 12).map((it, i) => ({ it, at: floatAt(region, it, i, frame, shotT, seed) })).sort((a, b) => a.at.y - b.at.y);
  return <g>{now.map(({ it, at }, i) => <Floater key={at.id} uid={`${uid}fl${i}`} at={at} palette={region.palette} frame={frame} style={style} kind={it.kind} color={it.color} dark={dark} />)}</g>;
};

export type ReflectionProps = {
  uid: string;
  /** what reflects: water (rippled, half strength), wet ground and puddles (short and soft), a mirror or glass (sharp, sideways) */
  kind?: "water" | "wet" | "puddle" | "mirror" | "glass";
  /** the mirror line: for water and wet ground the y the thing stands on (its feet); for a mirror the x of its plane */
  axis: number;
  frame: number;
  /** the reflecting surface's outline (a region path, a puddle ellipse, the mirror's glass); none = unclipped */
  clipD?: string;
  /** how far (px) the reflection runs before it is gone (water: a full body; wet ground: about half) */
  length?: number;
  opacity?: number;
  tint?: string;
  slices?: number;
  children: React.ReactNode;
};

/**
 * Anything mirrored. Water and wet ground flip it about the line it stands on, ripple it in slices that sway more the
 * further they are from the line, and fade it out over `length`; a mirror or glass flips it sideways about its plane.
 * The drawing is made once and shown through `<use>`.
 */
export const Reflection: React.FC<ReflectionProps> = ({ uid, kind = "water", axis, frame: f, clipD, length, opacity, tint, slices, children }) => {
  if (!Number.isFinite(axis)) return null;
  const src = `${uid}rs`, side = kind === "mirror" || kind === "glass";
  const len = Math.max(40, length ?? (kind === "water" ? 620 : kind === "puddle" ? 320 : side ? 2000 : 280));
  const op = opacity ?? (kind === "water" ? 0.5 : kind === "wet" ? 0.3 : kind === "puddle" ? 0.55 : kind === "glass" ? 0.35 : 0.9);
  const n = side ? 1 : Math.max(1, Math.min(12, Math.round(slices ?? (kind === "water" ? 9 : kind === "puddle" ? 5 : 3))));
  const sh = len / n, flip = side ? `translate(${2 * axis} 0) scale(-1 1)` : `translate(0 ${2 * axis}) scale(1 -1)`;
  const amp = kind === "water" ? 3.2 : kind === "puddle" ? 1.6 : 0.5;
  return (
    <g>
      <defs>
        <g id={src}>{children}</g>
        {clipD ? <clipPath id={`${uid}rc`}><path d={clipD} /></clipPath> : null}
        {!side ? (
          <>
            <linearGradient id={`${uid}rf`} gradientUnits="userSpaceOnUse" x1={0} y1={axis} x2={0} y2={axis + len}>
              <stop offset="0" stopColor="#fff" stopOpacity={1} /><stop offset="1" stopColor="#fff" stopOpacity={0} />
            </linearGradient>
            <mask id={`${uid}rm`} maskUnits="userSpaceOnUse" x={-2000} y={axis - 4} width={6000} height={len + 8}><rect x={-2000} y={axis} width={6000} height={len} fill={`url(#${uid}rf)`} /></mask>
            {Array.from({ length: n }, (_, i) => <clipPath key={i} id={`${uid}r${i}`}><rect x={-2000} y={axis + i * sh - 0.5} width={6000} height={sh + 1} /></clipPath>)}
          </>
        ) : null}
        {tint ? <filter id={`${uid}rt`}><feFlood floodColor={tint} floodOpacity={0.45} result="t" /><feComposite in="t" in2="SourceAlpha" operator="in" result="ti" /><feMerge><feMergeNode in="SourceGraphic" /><feMergeNode in="ti" /></feMerge></filter> : null}
      </defs>
      <g clipPath={clipD ? `url(#${uid}rc)` : undefined} opacity={op}>
        <g mask={side ? undefined : `url(#${uid}rm)`} filter={tint ? `url(#${uid}rt)` : undefined} style={kind === "wet" ? { filter: "blur(2px)" } : undefined}>
          {side ? <use href={`#${src}`} transform={flip} /> : Array.from({ length: n }, (_, i) => (
            <g key={i} clipPath={`url(#${uid}r${i})`}>
              <use href={`#${src}`} transform={`translate(${f1(Math.sin(f / 8 + i * 1.1) * amp * (1 + i * 0.8))} 0) ${flip}`} />
            </g>
          ))}
        </g>
      </g>
    </g>
  );
};

/** The reflection of one standing body in the region it stands at the edge of (a person on the ghat steps). */
export function reflectionClip(r: WaterRegion, f: number): string {
  return regionPath(r, f);
}

/**
 * The camera at the waterline (cam `waterline`): `split` grades the frame below a wobbling line, `below` the whole
 * frame. Blue-green, a little dimmer, caustic light dancing over it, a few bubbles rising. Mount over the picture.
 */
export const UnderwaterGrade: React.FC<{ uid: string; mode: "split" | "below"; frame: number; lineY?: number; seed?: number; palette?: WaterPalette }> = ({ uid, mode, frame: f, lineY = H * 0.52, seed = 1, palette }) => {
  const top = mode === "below" ? -20 : lineY;
  const tint = palette?.deep ?? "#1d6a8a";
  const pts: string[] = [];
  for (let x = -20; x <= W + 20; x += 40) pts.push(`${x} ${f1(top + (mode === "split" ? Math.sin(x / 60 + f / 6) * 10 + Math.sin(x / 23 - f / 4) * 4 : 0))}`);
  const d = `M${pts.join(" L")} L${W + 20} ${H + 20} L-20 ${H + 20} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
      <defs><clipPath id={`${uid}uw`}><path d={d} /></clipPath></defs>
      <g clipPath={`url(#${uid}uw)`}>
        <rect width={W} height={H} fill={tint} opacity={0.5} style={{ mixBlendMode: "multiply" }} />
        <rect width={W} height={H} fill="#3fd0c8" opacity={0.18} style={{ mixBlendMode: "screen" }} />
        <Caustics x={0} y={0} w={W} h={H} frame={f} strength={0.35} color="#d8fff6" />
        {Array.from({ length: 14 }, (_, i) => { const per = 90, off = Math.floor(rand(seed, `bub${i}`) * per), u = ((f + off) % per) / per, x = rand(seed, `bx${i}.${Math.floor((f + off) / per)}`) * W, y = H - u * (H - Math.max(0, top)) ; return <circle key={i} cx={f1(x + Math.sin(f / 9 + i) * 10)} cy={f1(y)} r={4 + (i % 3) * 3} fill="none" stroke="#e8fbff" strokeWidth={2.5} opacity={0.7 * (1 - u * 0.6)} />; })}
      </g>
      {mode === "split" ? <path d={`M${pts.join(" L")}`} fill="none" stroke="#e8fbff" strokeWidth={5} opacity={0.8} /> : null}
    </svg>
  );
};

/** the pure logic (waterplan.ts), so the stage imports water from one place: `import { WaterBody, actorCut } from "./water"` */
export * from "./waterplan";
/** the y below which nothing of the set is visible in a room flood (for the stage's own drawing order) */
export const floodLine = (r: WaterRegion | undefined) => (r && r.place === "all" ? surfaceTop(r) : FLOOR);
