import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR } from "../catalog";
import type { PartUse } from "../../place/types";
import type { Ctx } from "../../place/parts/kit";
import { placeLight } from "../../place/light";
import type { ArtStyle, BubbleProps, ShellProps } from "./common";
import { INK, PAPER } from "./halftoneComic/ink";
import { Actor } from "./halftoneComic/people";
import { inked, passes } from "./halftoneComic/solid";
import { Marks, splashes, weather } from "./halftoneComic/over";
import { Card } from "./halftoneComic/crowd";
import { spill } from "./halftoneComic/spill";
import { Dots, drawPart, place } from "./halftoneComic/world";
import { join } from "./halftoneComic/joins";
import { matter } from "./halftoneComic/matter";
import { pageOf, readOwn } from "./halftoneComic/page";

/**
 * Halftone Comic: a printed page come alive. One light from the upper left, brush ink that swells on the dark side, solid
 * blacks, and dots that belong to the paper (halftoneComic/ink.ts). People: people.tsx. Places: world.tsx. Things:
 * solid.tsx. What lies over the picture (panels, sound words, weather): over.tsx.
 */
/** a set without a composed place: the same sky, ground and walls, picked by the set's backdrop */
const Shell: React.FC<ShellProps> = ({ plan, frame, uid, night }) => {
  const L = placeLight({ mods: { hour: night ? 22 : plan.light === "evening" ? 18.2 : 12, weather: "clear" } } as Parameters<typeof placeLight>[0]), out = plan.place === "outdoor", town = plan.backdrop === "city" || plan.backdrop === "market";
  const u = (v: number, x: number, y: number, o?: PartUse["o"]): PartUse => ({ part: "", x, y, s: 1, v, w: 1500, o }), c = { frame, L, uid, mods: { season: "sharat" }, pal: { wall: "#ffd27a" }, c: (q: string) => q, lw: 0, ink: INK } as unknown as Ctx;
  const at = (id: string, q: PartUse) => <g key={`${id}${q.v}`} transform={`translate(${q.x} ${q.y})`}>{drawPart(id, q, c)}</g>;
  return (
    <g>
      {out ? place.page({ layers: [] } as unknown as Parameters<typeof place.page>[0], L, { uid, frame, outdoor: true }) : at("wall_plaster", u(0.4, 540, FLOOR))}
      {out ? <>{at(night ? "moon" : "sun", u(0.4, 780, 280))}{at("cloud_cumulus", u(0.31, 260, 330))}{at("cloud_cumulus", u(0.72, 760, 560))}{at(town ? "field_horizon" : "hills_low", u(0.37, 540, FLOOR))}</> : null}
      {at(out ? (plan.backdrop === "river" ? "ground_water" : town ? "ground_footpath" : "ground_grass") : "floor_wood", u(0.61, 540, FLOOR, plan.backdrop === "river" ? { shore: 0.3 } : undefined))}
    </g>
  );
};

/** The balloon: broad and squarish, big letters with air round them, and a tail that grows out of its flat side. It keeps its foot (or its top) where the stage put it, however many lines the words take. */
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width, tip: to }) => {
  if (!to) return null;
  const root = Math.max(width * 0.34, Math.min(width * 0.66, tailX)), /* it reaches for whoever speaks, however low they sit */ len = Math.max(48, Math.min(640, to.y - 34)), tip = root + Math.max(-60 - len, Math.min(60 + len, to.x - root)), lines = Math.ceil((text.length * 30) / (width - 80)), foot = lines * 68 + 70;
  const bend = (tip - root) * 0.25, tail = `M${(root - 34).toFixed(1)} 0C${(root - 26).toFixed(1)} ${(len * 0.42).toFixed(1)} ${(tip - 14 - bend).toFixed(1)} ${(len * 0.72).toFixed(1)} ${tip.toFixed(1)} ${len.toFixed(1)}C${(tip + 8 - bend).toFixed(1)} ${(len * 0.72).toFixed(1)} ${(root + 30).toFixed(1)} ${(len * 0.45).toFixed(1)} ${(root + 30).toFixed(1)} 0`;
  const at: React.CSSProperties = { position: "absolute", left: 0, overflow: "visible", ...(tailDown ? { bottom: 5 } : { top: 5, transform: "scaleY(-1)" }) };
  return (
    <div style={{ height: tailDown ? foot : undefined, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div style={{ position: "relative", width, flexShrink: 0 }}>
        <svg width={width} height={1} style={at}><path d={tail} fill={INK} stroke={INK} strokeWidth={14} strokeLinejoin="round" /></svg>
        <div style={{ background: "#ffffff", border: `7px solid ${INK}`, borderRadius: "17% / 46%", padding: "26px 46px 30px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 60, lineHeight: 1.18, color: INK, textAlign: "center", textWrap: "balance" }}>{text}</div>
        {/* the tail's inside, over the rim: balloon and tail are one white shape */}
        <svg width={width} height={1} style={at}><path d={`${tail}V-8H${(root - 34).toFixed(1)}Z`} fill="#ffffff" /></svg>
      </div>
    </div>
  );
};
/** something that shines: a ring of dots round it that breathes, and short strokes, never a blur */
const glow = (at: { x: number; y: number }, r: number, age: number) => { const t = Math.floor(age / 5) % 3, q = r * (1.15 + t * 0.1); return <g><Dots box={{ x0: at.x - q * 2.2, y0: at.y - q * 2.2, x1: at.x + q * 2.2, y1: at.y + q * 2.2 }} gap={15} color="#ffe11a" tone={(x, y) => { const d = Math.hypot(x - at.x, y - at.y) / q; return d < 0.95 || d > 2.1 ? 0 : 0.85 * (1 - (d - 0.95) / 1.15); }} /><path d={[...Array(9)].map((_, i) => { const a = (i / 9) * Math.PI * 2 + t * 0.12, c = Math.cos(a), s = Math.sin(a), u = q * 1.5, v = q * (1.95 + (i % 2) * 0.25); return `M${(at.x + c * u - s * 4).toFixed(1)} ${(at.y + s * u + c * 4).toFixed(1)}L${(at.x + c * v).toFixed(1)} ${(at.y + s * v).toFixed(1)}L${(at.x + c * u + s * 4).toFixed(1)} ${(at.y + s * u - c * 4).toFixed(1)}Z`; }).join("")} fill={INK} /></g>; };
/** a designed thing (a tank, a stair, a cup): the kit's soft shade and gloss go, and every part gets the page's hard shadow and dots */
const inDots = (n: React.ReactNode, k: number): React.ReactNode => {
  if (Array.isArray(n)) return n.map((q, i) => { const o = inDots(q, k); return React.isValidElement(o) && o.key === null ? React.cloneElement(o, { key: i }) : o; });
  if (!React.isValidElement(n)) return n; const el = n as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>, p = el.props; if (el.type === "defs") return el;
  if (el.type !== "path") return p.children === undefined ? el : React.cloneElement(el, {}, inDots(p.children, k));
  if (!p.fill || p.fill === "none") return el; if (typeof p.opacity === "number" && p.opacity < 0.55) return null;
  return <g key={el.key} transform={p.transform as string | undefined}>{passes(String(p.d), String(p.fill), { w: 1, unit: 1 / k, gap: 10, bare: true }).map(({ key, ...q }) => <path key={key} {...q} />)}{p.stroke && p.stroke !== "none" ? <path d={String(p.d)} fill="none" stroke={INK} strokeWidth={p.strokeWidth as number} strokeLinejoin="round" /> : null}</g>;
};

export const halftoneComic: ArtStyle = {
  Actor,
  head: 1,
  ownFinger: true,
  Shell,
  paint: inked("near"),
  place,
  Card,
  Marks,
  weather,
  splashes,
  bare: true,
  night: { mode: "own", color: "#4a349a", deep: 0, glow: 0 },
  thing: { ink: INK, line: 4.4, fill: "solid", outline: true, shade: false, paper: PAPER, sew: (n, k) => inDots(n as React.ReactNode, Math.max(0.2, k)) },
  readOwn,
  join,
  matter,
  page: { at: pageOf },
  projection: "lens",
  fullRate: "panels",
  spill,
  hardCut: true,
  glow,
  Bubble,
  caption: { color: "#ffe11a", stroke: INK },
  words: { color: INK, said: "#d9102f", stroke: "#ffe11a", line: 0, box: { paper: "#ffe11a", edge: INK } },
};
