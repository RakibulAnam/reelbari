import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR, H, W } from "../catalog";
import { ComicLayer, type MarksProps } from "../comic";
import type { PartUse } from "../../place/types";
import type { Ctx } from "../../place/parts/kit";
import { tailAt, tailTo, type ArtStyle, type BubbleProps, type ShellProps } from "./common";
import { border } from "./nakshiKantha/border";
import { readOwn } from "./nakshiKantha/cloth";
import { Card } from "./nakshiKantha/crowd";
import { Actor } from "./nakshiKantha/people";
import { needle, sewShape, sewn } from "./nakshiKantha/sew";
import { join } from "./nakshiKantha/joins";
import { Dipped } from "./nakshiKantha/dark";
import { deep, matter } from "./nakshiKantha/matter";
import { pageOf } from "./nakshiKantha/page";
import { spill } from "./nakshiKantha/spill";
import { CLOTH, INK, RED } from "./nakshiKantha/thread";
import { weather } from "./nakshiKantha/weather";
import { Page, drawPart, place } from "./nakshiKantha/world";

/**
 * Nakshi Kantha: a Bangladeshi embroidered quilt that moves. Everything is thread on layered cloth. nakshiKantha/thread.ts
 * is the needle (stitches as numbers), sew.tsx sews any drawing, people.tsx everybody from their recipe, world.tsx the
 * cloth, the land and what grows on it, crowd.tsx and weather.tsx the rest.
 */
/** a set without a composed place: the same cloth, sky and ground, picked by the set's backdrop */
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

/** words said aloud are a patch of white cloth sewn on with red thread */
const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width, tip }) => {
  if (!tip) return null;
  const t = tailTo({ tailX, width, tip }, 28);
  return (
    <div style={{ position: "relative", width }}>
      <div style={{ position: "relative", background: "#fffaf0", borderRadius: 26, padding: "28px 44px 32px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 50, lineHeight: 1.3, color: INK, textAlign: "center", boxShadow: `0 0 0 5px #fffaf0, 4px 9px 0 3px rgba(58,26,40,.38)`, border: "0" }}>
        {text}
        <div style={{ position: "absolute", inset: 5, borderRadius: 20, border: `5px dashed ${RED}` }} />
      </div>
      <svg width={1} height={1} style={tailAt(t.root, tailDown, 2)}>
        <path d={t.d} fill="#fffaf0" stroke="#fffaf0" strokeWidth={8} strokeLinejoin="round" /><path d={t.d} fill="none" stroke={RED} strokeWidth={5} strokeLinecap="round" strokeDasharray="13 9" />
      </svg>
    </div>
  );
};

/**
 * What the stage paints with gradients has no thread colour of its own: the sky past a vehicle's window is pale blue
 * cloth and a pond is blue thread (the stage names which drawing it hands over).
 */
const washed = (color: string, depth: "mid" | "near") => needle("near", (tag, p, k) => (String(p.fill).startsWith("url(") ? sewShape(tag, { ...p, fill: color, opacity: 1 }, depth, k) : undefined));
const SCREEN = needle("near", (_tag, p) => (String(p.fill).startsWith("url(") ? null : undefined));
const plain = needle("near"), WINDOW = washed("#a9cdd6", "mid"), POND = washed("#4f8fb0", "near");
const paint = needle("near");
// (a first-person picture is a whole page of the quilt: it gets the hem that every other picture has)
paint.tree = (node, ctx, key) => (key === "fp" ? <>{plain.tree!(node, ctx, key)}<svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>{border()}</svg></> : (key === "vw" ? WINDOW : key === "screen" ? SCREEN : key === "water" ? POND : plain).tree!(node, ctx, key));

/** stars, dust, streaks and sound words: the common ones, sewn */
const Marks: NonNullable<ArtStyle["Marks"]> = (p) => <>{sewn((ComicLayer as (q: MarksProps) => React.ReactNode)({ ...p, style: "flat", soft: false }), { depth: "near", k: 1 })}</>;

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
  frame: (_dark, more) => border(more),
  page: { at: pageOf },
  readOwn,
  draws: { medium: ["water"], surface: ["waves", "breaker"], force: ["flow", "heat", "burst"] },
  matter,
  deep,
  dipped: Dipped,
  join,
  Marks,
  projection: "flat",
  fullRate: "cloth",
  near: (dark) => (dark ? { ink: "#1b2550", rim: "#7d8fd0" } : { ink: "#7a3f4a", rim: "#d9a98a" }),
};
