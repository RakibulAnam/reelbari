import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR, H, W } from "../catalog";
import type { PartUse } from "../../place/types";
import type { Ctx } from "../../place/parts/kit";
import type { ArtStyle, BubbleProps, ShellProps } from "./common";
import { Card } from "./nakshiKantha/crowd";
import { Actor } from "./nakshiKantha/people";
import { needle, sewShape, sewn } from "./nakshiKantha/sew";
import { spill } from "./nakshiKantha/spill";
import { CLOTH, GOLD, GREEN, INK, RED, along } from "./nakshiKantha/thread";
import { weather } from "./nakshiKantha/weather";
import { Page, Star, chevrons, drawPart, place } from "./nakshiKantha/world";

/**
 * Nakshi Kantha: a Bangladeshi embroidered quilt that moves. Everything is thread on layered cloth. nakshiKantha/thread.ts
 * is the needle (stitches as numbers), sew.tsx sews any drawing, people.tsx everybody from their recipe, world.tsx the
 * cloth, the land and what grows on it, crowd.tsx and weather.tsx the rest.
 */
/** a set without a composed place (older reels): the same cloth, sky and ground, picked by the set's backdrop */
const Shell: React.FC<ShellProps> = ({ plan, frame, uid, night }) => {
  const out = plan.place === "outdoor", town = plan.backdrop === "city" || plan.backdrop === "market", dusk = plan.light === "evening", L = { dark: night ? 1 : 0, day: { sun: night ? 0 : dusk ? 0.3 : 1 }, wx: { cloud: 0.25, wet: 0 } } as unknown as Ctx["L"];
  const u = (v: number, x: number, y: number, o?: PartUse["o"]): PartUse => ({ part: "", x, y, s: 1, v, w: W, o }), c = { frame, L, uid, layer: "far", mods: { season: "sharat" } } as unknown as Ctx;
  const page = Page({ uid, dark: L.dark, sun: L.day.sun, cloud: 0.25, outdoor: out }) as React.ReactElement;
  const at = (id: string, q: PartUse, layer = "far") => <g key={`${id}${q.v}`} transform={`translate(${q.x} ${q.y})`}>{drawPart(id, q, { ...c, layer } as Ctx) as React.ReactElement | null}</g>;
  return (
    <g>
      {page}
      {out ? <>{at(night ? "moon" : "sun", u(0.4, 820, 300))}{night ? at("stars", u(0.3, W / 2, FLOOR)) : null}{at("cloud_cumulus", u(0.31, 260, 330))}{at("cloud_cumulus", u(0.72, 760, 540))}{at(town ? "field_horizon" : "hills_low", u(0.37, W / 2, FLOOR))}</> : null}
      {at(out ? (plan.backdrop === "river" ? "ground_water" : town ? "ground_footpath" : "ground_grass") : "floor_clay", u(0.61, W / 2, FLOOR, plan.backdrop === "river" ? { shore: 0.3 } : undefined), "ground")}
    </g>
  );
};

const rowOf = (x0: number, y0: number, x1: number, y1: number, len: number, rest: number) => along([[x0, y0], [x1, y1]], false, len, rest);
/** words said aloud are a patch of white cloth sewn on with red thread */
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => {
  return (
    <div style={{ position: "relative", width }}>
      <div style={{ position: "relative", background: "#fffaf0", borderRadius: 26, padding: "28px 44px 32px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: INK, textAlign: "center", boxShadow: `0 0 0 5px #fffaf0, 4px 9px 0 3px rgba(58,26,40,.38)`, border: "0" }}>
        {text}
        <div style={{ position: "absolute", inset: 5, borderRadius: 20, border: `5px dashed ${RED}` }} />
      </div>
      <svg width={84} height={76} viewBox="0 0 84 76" style={{ position: "absolute", left: tailX - 26, ...(tailDown ? { bottom: -66 } : { top: -66, transform: "scaleY(-1)" }) }}>
        <path d="M6 2Q24 36 18 72Q48 46 62 2Z" fill="#fffaf0" /><path d={along([[6, 6], [18, 34], [18, 70]], false, 13, 6) + along([[62, 6], [46, 38], [18, 70]], false, 13, 6)} fill="none" stroke={RED} strokeWidth={5} strokeLinecap="round" />
      </svg>
    </div>
  );
};

/** the hem of the quilt: a bound edge with the arrow border all the way round, over every picture */
const HEM = 30;
const hem = (() => {
  const v = (x: number, flip: number) => { let d = ""; for (let i = 0, y = HEM + 8; y < H - HEM - 14; y += 24, i++) d += `M${x + (i % 2 ? -5 : 5) * flip} ${y}l${(i % 2 ? 10 : -10) * flip} 16`; return d; }, q = HEM / 2;
  const edge = rowOf(HEM, HEM, W - HEM, HEM, 19, 6) + rowOf(HEM, H - HEM, W - HEM, H - HEM, 19, 6) + rowOf(HEM, HEM, HEM, H - HEM, 19, 6) + rowOf(W - HEM, HEM, W - HEM, H - HEM, 19, 6);
  return <g fill="none" strokeLinecap="round">
    <path d={`M0 0H${W}V${H}H0ZM${HEM} ${HEM}V${H - HEM}H${W - HEM}V${HEM}Z`} fill={CLOTH} stroke="none" /><path d={`M${HEM + 2} ${HEM + 3}H${W - HEM}M${HEM + 3} ${HEM}V${H - HEM}`} stroke="#3a1a28" strokeWidth={6} opacity={0.2} />
    <g strokeWidth={5.4}><path d={chevrons(HEM + 8, W - HEM, q, 24, 5) + chevrons(HEM + 8, W - HEM, H - q, 24, 5)} stroke={RED} /><path d={v(q, 1) + v(W - q, -1)} stroke={GREEN} /><path d={edge} stroke={INK} strokeWidth={4.4} /></g>
    {[[q, q], [W - q, q], [q, H - q], [W - q, H - q]].map(([x, y]) => <Star key={`${x}.${y}`} x={x} y={y} r={13} a={RED} b={GOLD} w={3.6} />)}
  </g>;
})();

/**
 * What the stage paints with gradients has no thread colour of its own: the sky past a vehicle's window is pale blue
 * cloth and a pond is blue thread (the stage names which drawing it hands over).
 */
const washed = (color: string, depth: "mid" | "near") => needle("near", (tag, p, k) => (String(p.fill).startsWith("url(") ? sewShape(tag, { ...p, fill: color, opacity: 1 }, depth, k) : undefined));
const SCREEN = needle("near", (_tag, p) => (String(p.fill).startsWith("url(") ? null : undefined));
const plain = needle("near"), WINDOW = washed("#a9cdd6", "mid"), POND = washed("#4f8fb0", "near");
const paint = needle("near");
// (a first-person picture is a whole page of the quilt: it gets the hem that every other picture has)
paint.tree = (node, ctx, key) => (key === "fp" ? <>{plain.tree!(node, ctx, key)}<svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>{hem}</svg></> : (key === "vw" ? WINDOW : key === "screen" ? SCREEN : key === "water" ? POND : plain).tree!(node, ctx, key));

export const nakshiKantha: ArtStyle = {
  Actor,
  head: 1,
  ownFinger: true,
  Shell,
  paint,
  place,
  Card,
  bare: true,
  night: { mode: "own", color: "#c9c6ea", deep: 0, glow: 0 },
  thing: { ink: INK, line: 5, fill: "solid", outline: true, shade: false, paper: CLOTH, sew: (n, k) => sewn(n as React.ReactNode, { depth: "near", k }) },
  Bubble,
  caption: { color: "#fffaf0", stroke: RED },
  weather,
  spill,
  words: { color: "#fffaf0", said: "#ffd35a", stroke: "#5a1524", line: 0.2, shadow: "0 5px 0 rgba(58,16,28,.45)" },
  board: (uid, dark) => <Page uid={`${uid}bd`} dark={dark ? 1 : 0} sun={1} cloud={0} outdoor={dark} />,
  frame: () => hem,
};
