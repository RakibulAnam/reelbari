import React from "react";
import { mix, shade } from "../light";
import { f1, ol, optN, optS, rv, type Ctx, type PartDef } from "./kit";
import type { PartUse } from "../types";

/**
 * Class D: grounds and floors. A ground is drawn from its top edge (the horizon or the foot of the back wall,
 * y = 0) down to `o.h` px, across `w`. Lines converge on a vanishing point at the horizon so the flat stage
 * reads as depth. Grounds answer the weather (wet ground darkens and gets puddle shine) and the season (paddy
 * goes green, golden, stubble; borsha floods it).
 */

const VP = 0; // vanishing point x (the ground's own centre)
/** lines from the horizon fanning towards the viewer */
const fan = (w: number, h: number, n: number, col: string, sw: number, spread = 3.2) => <path d={[...Array(n)].map((_, i) => { const k = (i / (n - 1) - 0.5) * 2; return `M${f1(VP + k * w * 0.18)} 0 L${f1(VP + k * w * spread * 0.5)} ${f1(h)}`; }).join(" ")} stroke={col} strokeWidth={sw} />;
/** bands across, closer together near the horizon */
const bands = (w: number, h: number, n: number, col: string, sw: number) => <path d={[...Array(n)].map((_, i) => { const y = h * Math.pow((i + 1) / (n + 1), 1.7); return `M${f1(-w / 2 - 20)} ${f1(y)} H${f1(w / 2 + 20)}`; }).join(" ")} stroke={col} strokeWidth={sw} />;
const wetten = (c: Ctx, col: string) => mix(col, shade(col, -0.35), c.L.wx.wet * 0.7);
const base = (u: PartUse, c: Ctx, col: string) => { const w = (u.w ?? 1080) + 400, h = optN(u, "h", 760); return <rect x={-w / 2} y={0} width={w} height={h} fill={c.c(wetten(c, col))} />; };
/** shine of wet ground: soft pale streaks reflecting the sky */
const shine = (u: PartUse, c: Ctx) => c.L.wx.wet < 0.2 ? null : <g opacity={c.L.wx.wet * 0.45}>{[...Array(6)].map((_, i) => <ellipse key={i} cx={f1((rv(u, `wx${i}`) - 0.5) * 900)} cy={f1(60 + rv(u, `wy${i}`) * 560)} rx={f1(60 + rv(u, `wr${i}`) * 90)} ry={f1(8 + rv(u, `wq${i}`) * 10)} fill={c.c(mix(c.L.low, "#ffffff", 0.3))} />)}</g>;
const specks = (u: PartUse, c: Ctx, col: string, n: number, salt = "s") => <g fill={c.c(col)}>{[...Array(n)].map((_, i) => { const y = 30 + rv(u, `${salt}y${i}`) * 640; return <ellipse key={i} cx={f1((rv(u, `${salt}x${i}`) - 0.5) * 1060)} cy={f1(y)} rx={f1(8 + y / 50)} ry={f1(3 + y / 160)} />; })}</g>;

export const GROUND_PARTS: PartDef[] = [
  {
    id: "ground_uthan", cls: "D", layer: "ground", name: { en: "swept courtyard (uthan)", bn: "উঠান" }, tags: ["village", "home", "earth"], size: [1080, 680], strip: true,
    says: "the swept earth courtyard of a village home, broom marks in arcs",
    draw: (u, c) => <g>{base(u, c, c.pal.ground)}<ellipse cx={0} cy={330} rx={560} ry={240} fill={c.c(wetten(c, shade(c.pal.ground, 0.12)))} /><g stroke={c.c(shade(c.pal.ground, -0.08))} strokeWidth={3} fill="none" opacity={0.7}>{[...Array(10)].map((_, i) => <path key={i} d={`M${f1(-420 + i * 90)} ${f1(200 + rv(u, `b${i}`) * 300)} q40 -30 90 -6`} />)}</g>{shine(u, c)}</g>,
  },
  {
    id: "ground_mud_path", cls: "D", layer: "ground", name: { en: "mud road", bn: "কাঁচা রাস্তা" }, tags: ["village", "road", "earth"], size: [1080, 680], strip: true,
    says: "grass verges and a rutted earth road widening towards the viewer; puddles in the rain",
    draw: (u, c) => <g>{base(u, c, c.pal.ground2)}<path d="M-90 0 L90 0 L560 700 L-560 700 Z" fill={c.c(wetten(c, c.pal.path))} /><path d="M-40 0 L-240 700 M40 0 L240 700" stroke={c.c(shade(c.pal.path, -0.15))} strokeWidth={10} opacity={0.6} />{specks(u, c, shade(c.pal.ground2, -0.12), 14)}{c.L.wx.wet > 0.3 ? [0, 1, 2].map((i) => <ellipse key={i} cx={f1((rv(u, `p${i}`) - 0.5) * 300)} cy={f1(200 + i * 160)} rx={f1(60 + i * 30)} ry={f1(12 + i * 6)} fill={c.c(mix(c.L.low, "#8aa0b8", 0.3))} opacity={0.8} />) : null}</g>,
  },
  {
    id: "ground_grass", cls: "D", layer: "ground", name: { en: "grass", bn: "ঘাসের মাঠ" }, tags: ["grass", "field", "park", "school"], size: [1080, 680], strip: true,
    says: "an open grass field with darker patches and tufts",
    draw: (u, c) => <g>{base(u, c, c.pal.ground2)}{specks(u, c, shade(c.pal.ground2, -0.1), 18)}<g stroke={c.c(shade(c.pal.ground2, -0.2))} strokeWidth={4} strokeLinecap="round">{[...Array(30)].map((_, i) => { const y = 20 + rv(u, `ty${i}`) * 640, x = (rv(u, `tx${i}`) - 0.5) * 1060, s = 0.4 + y / 600; return <path key={i} d={`M${f1(x)} ${f1(y)} l${f1(-6 * s)} ${f1(-16 * s)} M${f1(x)} ${f1(y)} l${f1(6 * s)} ${f1(-18 * s)}`} />; })}</g>{shine(u, c)}</g>,
  },
  {
    id: "ground_paddy", cls: "D", layer: "ground", name: { en: "paddy field", bn: "ধানক্ষেত" }, tags: ["field", "village", "farm", "rice"], size: [1080, 680], strip: true,
    says: "paddy rows running to the horizon between raised dykes (aal): green, golden, stubble or flooded by season",
    draw: (u, c) => {
      const s = c.mods.season, col = s === "hemonto" ? "#e2b23c" : s === "sheet" ? "#c8a868" : s === "grishmo" ? "#a8844e" : s === "boshonto" ? "#8ccc5a" : "#5cb84a";
      const flooded = s === "borsha" || c.mods.condition === "flooded";
      return <g>{base(u, c, flooded ? mix(c.pal.water, col, 0.25) : col)}{fan(u.w ?? 1080, 760, 26, c.c(shade(col, flooded ? 0.1 : -0.18)), 6)}{bands(u.w ?? 1080, 760, 3, c.c(c.pal.path), 16)}{s === "hemonto" ? specks(u, c, "#f2d070", 16, "g") : null}{flooded ? shine({ ...u }, { ...c, L: { ...c.L, wx: { ...c.L.wx, wet: 1 } } }) : null}</g>;
    },
  },
  {
    id: "ground_mustard", cls: "D", layer: "ground", name: { en: "mustard field", bn: "সরিষা ক্ষেত" }, tags: ["field", "winter", "village", "romance"], size: [1080, 680], strip: true,
    says: "a carpet of yellow mustard flowers (winter)",
    draw: (u, c) => <g>{base(u, c, "#e8c82a")}{fan(u.w ?? 1080, 760, 18, c.c("#a8a830"), 4)}{specks(u, c, "#fff070", 30, "m")}</g>,
  },
  {
    id: "ground_sand", cls: "D", layer: "ground", name: { en: "beach sand", bn: "বালুচর" }, tags: ["beach", "sand", "river", "char"], size: [1080, 680], strip: true,
    says: "sand; with `surf` a foaming wave line runs along the top edge",
    draw: (u, c) => { const surf = optN(u, "surf", 0); const off = Math.sin(c.frame / 30) * 14; return <g>{base(u, c, c.pal.ground)}{specks(u, c, shade(c.pal.ground, -0.08), 20)}{surf ? <g><path d={`M-700 0 H700 V${f1(70 + off)} Q350 ${f1(90 + off)} 0 ${f1(64 + off)} Q-350 ${f1(44 + off)} -700 ${f1(74 + off)} Z`} fill={c.c(mix(c.pal.water, c.pal.ground, 0.35))} /><path d={`M-700 ${f1(74 + off)} Q-350 ${f1(44 + off)} 0 ${f1(64 + off)} Q350 ${f1(90 + off)} 700 ${f1(70 + off)}`} stroke={c.c("#ffffff")} strokeWidth={10} fill="none" opacity={0.8} /></g> : null}{[0, 1, 2].map((i) => <path key={i} d={`M${f1((rv(u, `sh${i}`) - 0.5) * 900)} ${f1(300 + rv(u, `sy${i}`) * 300)} q8 -12 16 0 Z`} fill={c.c("#f4e8e0")} {...ol(c, 0.4)} />)}</g>; },
  },
  {
    id: "ground_water", cls: "D", layer: "ground", name: { en: "water (river, pond, lake, sea)", bn: "পানি" }, tags: ["water", "river", "pond", "lake", "sea"], size: [1080, 680], strip: true,
    says: "a body of water reflecting the sky, ripples moving; `shore` 0..1 is how much of the ground is water before the near bank",
    draw: (u, c) => {
      const w = (u.w ?? 1080) + 400, h = optN(u, "h", 760), shore = Math.max(0.05, Math.min(1, optN(u, "shore", 1))), kind = optS(u, "kind", "river");
      const id = `${c.uid}wat${Math.round(u.v * 1e6)}`, wh = h * shore, flow = kind === "river" ? c.frame * 1.2 : kind === "sea" ? Math.sin(c.frame / 25) * 30 : 0;
      const deep = kind === "sea" ? mix(c.pal.water, "#1c4a7a", 0.3) : kind === "pond" ? mix(c.pal.water, "#3a6a4a", 0.35) : c.pal.water;
      return (
        <g>
          <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.c(mix(deep, c.L.low, 0.45))} /><stop offset="1" stopColor={c.c(shade(deep, -0.12))} /></linearGradient></defs>
          <rect x={-w / 2} y={0} width={w} height={wh} fill={`url(#${id})`} />
          <g stroke={c.c(mix(c.L.low, "#ffffff", 0.4))} strokeWidth={4} fill="none" opacity={0.6} strokeLinecap="round">{[...Array(16)].map((_, i) => { const y = wh * Math.pow((i + 1) / 17, 1.5), s = 0.4 + y / 400, x = ((rv(u, `r${i}`) * 1400 + flow * s) % 1400) - 700; return <path key={i} d={`M${f1(x)} ${f1(y)} q${f1(14 * s)} ${f1(-5 * s)} ${f1(28 * s)} 0 q${f1(14 * s)} ${f1(5 * s)} ${f1(28 * s)} 0`} />; })}</g>
          {c.L.day.sun > 0.05 && c.L.day.sun < 0.5 ? <path d={`M-20 4 L20 4 L80 ${f1(wh)} L-80 ${f1(wh)} Z`} fill={c.glow("#ffd080")} opacity={0.25} transform="translate(250 0)" /> : null}
          {shore < 1 ? <g><path d={`M-700 ${f1(wh)} Q-300 ${f1(wh - 30)} 0 ${f1(wh + 6)} Q300 ${f1(wh + 30)} 700 ${f1(wh - 10)} V${f1(h)} H-700 Z`} fill={c.c(wetten(c, optS(u, "bank", c.pal.ground)))} /><path d={`M-700 ${f1(wh)} Q-300 ${f1(wh - 30)} 0 ${f1(wh + 6)} Q300 ${f1(wh + 30)} 700 ${f1(wh - 10)}`} stroke={c.c("#ffffff")} strokeWidth={4} fill="none" opacity={0.5} /></g> : null}
        </g>
      );
    },
  },
  {
    id: "ground_road", cls: "D", layer: "ground", name: { en: "asphalt road", bn: "পাকা রাস্তা" }, tags: ["city", "road", "street", "traffic"], years: { from: 1920 }, swap: "ground_brick", size: [1080, 680], strip: true,
    says: "a city road with lane markings to the horizon and a footpath with kerb in front; shines when wet",
    draw: (u, c) => {
      const road = mix("#5a5e66", c.pal.path, 0.15), h = optN(u, "h", 760), kerb = h * 0.62;
      return <g>{base(u, c, road)}<path d={`M-10 0 L10 0 L60 ${f1(kerb)} L-60 ${f1(kerb)} Z`} fill="none" stroke={c.c("#f2f2e8")} strokeWidth={8} strokeDasharray="40 40" />{optN(u, "zebra", 0) ? <g fill={c.c("#f2f2e8")}>{[...Array(7)].map((_, i) => <rect key={i} x={-330 + i * 100} y={f1(kerb - 90)} width={50} height={70} />)}</g> : null}<rect x={-800} y={f1(kerb)} width={1600} height={20} fill={c.c("#b8b4a8")} {...ol(c, 0.6)} /><rect x={-800} y={f1(kerb + 20)} width={1600} height={f1(h - kerb)} fill={c.c(wetten(c, "#c8c0b0"))} /><path d={[...Array(14)].map((_, i) => `M${-700 + i * 110} ${f1(kerb + 20)} l-40 ${f1(h - kerb)}`).join(" ")} stroke={c.c("#a8a090")} strokeWidth={3} />{shine(u, c)}</g>;
    },
  },
  {
    id: "ground_brick", cls: "D", layer: "ground", name: { en: "brick-paved lane", bn: "ইটের রাস্তা" }, tags: ["old_dhaka", "town", "village", "road"], size: [1080, 680], strip: true,
    says: "a lane paved with red bricks laid on edge (old towns, village roads)",
    draw: (u, c) => <g>{base(u, c, mix(c.pal.brick, "#8a6a5a", 0.3))}{bands(u.w ?? 1080, 760, 14, c.c(shade(c.pal.brick, -0.3)), 3)}{fan(u.w ?? 1080, 760, 24, c.c(shade(c.pal.brick, -0.3)), 2.5, 2.4)}{shine(u, c)}</g>,
  },
  {
    id: "ground_footpath", cls: "D", layer: "ground", name: { en: "paved square", bn: "ফুটপাত" }, tags: ["city", "park", "campus"], size: [1080, 680], strip: true,
    says: "square paving tiles (footpaths, plazas, station platforms)",
    draw: (u, c) => <g>{base(u, c, "#c8c4b8")}{bands(u.w ?? 1080, 760, 9, c.c("#a8a498"), 3)}{fan(u.w ?? 1080, 760, 14, c.c("#a8a498"), 3)}{shine(u, c)}</g>,
  },
  {
    id: "ground_roof", cls: "D", layer: "ground", name: { en: "concrete rooftop", bn: "ছাদ" }, tags: ["rooftop", "city"], years: { from: 1940 }, size: [1080, 680], strip: true,
    says: "a flat concrete roof, stained, with a drain spout",
    draw: (u, c) => <g>{base(u, c, "#b8b4ac")}{[...Array(5)].map((_, i) => <ellipse key={i} cx={f1((rv(u, `s${i}`) - 0.5) * 900)} cy={f1(100 + rv(u, `t${i}`) * 500)} rx={f1(80 + rv(u, `r${i}`) * 80)} ry={f1(20 + rv(u, `q${i}`) * 20)} fill={c.c("#9a968c")} opacity={0.5} />)}{fan(u.w ?? 1080, 760, 8, c.c("#a09c94"), 2)}{shine(u, c)}</g>,
  },
  {
    id: "floor_red_cement", cls: "D", layer: "ground", name: { en: "red cement floor", bn: "লাল সিমেন্টের মেঝে" }, tags: ["floor", "home", "bangla"], size: [1080, 680], strip: true,
    says: "the polished red cement floor of so many Bangla homes",
    draw: (u, c) => <g>{base(u, c, "#b8543c")}{fan(u.w ?? 1080, 760, 12, c.c("#a2462f"), 3)}{bands(u.w ?? 1080, 760, 6, c.c("#a2462f"), 3)}<ellipse cx={120} cy={260} rx={300} ry={40} fill={c.c("#d8806a")} opacity={0.35} /></g>,
  },
  {
    id: "floor_tile", cls: "D", layer: "ground", name: { en: "tiled floor", bn: "টাইলসের মেঝে" }, tags: ["floor", "home", "office", "hospital"], size: [1080, 680], strip: true,
    says: "a tiled floor: plain, or chequered by seed",
    draw: (u, c) => { const a = c.pal.floor, check = rv(u, "ch") < 0.3; return <g>{base(u, c, a)}{check ? <g fill={c.c(shade(a, -0.15))}>{[...Array(8)].map((_, r) => [...Array(12)].map((__, k) => (r + k) % 2 ? null : <rect key={`${r}.${k}`} x={-540 + k * 90} y={r * 90} width={90} height={90} />))}</g> : null}{fan(u.w ?? 1080, 760, 14, c.c(shade(a, -0.12)), 3)}{bands(u.w ?? 1080, 760, 7, c.c(shade(a, -0.12)), 3)}</g>; },
  },
  {
    id: "floor_wood", cls: "D", layer: "ground", name: { en: "wooden floor", bn: "কাঠের মেঝে" }, tags: ["floor", "office", "rich", "stage"], size: [1080, 680], strip: true,
    says: "wooden floor planks running away from the viewer",
    draw: (u, c) => <g>{base(u, c, c.pal.wood)}{fan(u.w ?? 1080, 760, 22, c.c(shade(c.pal.wood, -0.2)), 3)}</g>,
  },
  {
    id: "floor_mosaic", cls: "D", layer: "ground", name: { en: "terrazzo (mosaic) floor", bn: "মোজাইক মেঝে" }, tags: ["floor", "home", "nostalgia", "office"], years: { from: 1950 }, size: [1080, 680], strip: true,
    says: "a speckled terrazzo floor (1960s–90s homes and offices)",
    draw: (u, c) => <g>{base(u, c, "#d8d0c0")}{specks(u, c, "#8a8478", 40, "a")}{specks(u, c, "#b86a4a", 20, "b")}{bands(u.w ?? 1080, 760, 5, c.c("#b8b0a0"), 2)}</g>,
  },
  {
    id: "floor_clay", cls: "D", layer: "ground", name: { en: "mud floor", bn: "মাটির মেঝে" }, tags: ["floor", "village", "poor", "old"], size: [1080, 680], strip: true,
    says: "a smooth plastered mud floor, swept",
    draw: (u, c) => <g>{base(u, c, mix(c.pal.mud, "#a87a50", 0.3))}<g stroke={c.c(shade(c.pal.mud, -0.1))} strokeWidth={3} fill="none" opacity={0.6}>{[...Array(8)].map((_, i) => <path key={i} d={`M${f1(-420 + i * 110)} ${f1(150 + rv(u, `b${i}`) * 400)} q50 -26 100 0`} />)}</g></g>,
  },
  {
    id: "floor_carpet", cls: "D", layer: "ground", name: { en: "patterned carpet", bn: "কার্পেট" }, tags: ["floor", "wedding", "rich", "hall"], size: [1080, 680], strip: true,
    says: "a red patterned hall carpet (wedding halls, drawing rooms)",
    draw: (u, c) => <g>{base(u, c, "#a8282e")}<path d="M-400 40 H400 L620 700 H-620 Z" fill="none" stroke={c.c("#e8b040")} strokeWidth={10} />{[...Array(5)].map((_, i) => <path key={i} d={`M0 ${f1(120 + i * 110)} l${f1(30 + i * 8)} ${f1(30 + i * 6)} l${f1(-30 - i * 8)} ${f1(30 + i * 6)} l${f1(-30 - i * 8)} ${f1(-30 - i * 6)} Z`} fill={c.c("#e8b040")} />)}</g>,
  },
  {
    id: "floor_deck", cls: "D", layer: "ground", name: { en: "boat deck", bn: "পাটাতন" }, tags: ["boat", "launch", "deck"], size: [1080, 680], strip: true,
    says: "wooden deck planks running across (boats, launch decks, jetties)",
    draw: (u, c) => <g>{base(u, c, c.pal.wood2)}{bands(u.w ?? 1080, 760, 12, c.c(shade(c.pal.wood2, -0.25)), 4)}</g>,
  },
  {
    id: "void_grid", cls: "D", layer: "ground", name: { en: "abstract grid floor", bn: "গ্রিড" }, tags: ["abstract", "explainer", "void"], size: [1080, 680], strip: true,
    says: "a clean grid floor to an infinite horizon (explainers, abstract space)",
    draw: (u, c) => <g>{base(u, c, c.pal.floor)}{fan(u.w ?? 1080, 760, 20, c.c(shade(c.pal.floor, 0.25)), 2, 6)}{bands(u.w ?? 1080, 760, 12, c.c(shade(c.pal.floor, 0.25)), 2)}</g>,
  },
  {
    id: "flood_water", cls: "D", layer: "ground", name: { en: "flood water", bn: "বন্যার পানি" }, tags: ["flood", "water", "monsoon"], size: [1080, 400], strip: true,
    says: "brown flood water lying over the ground, rippling (condition flooded)",
    draw: (u, c) => { const h = optN(u, "h", 760); return <g opacity={0.85}><rect x={-800} y={-6} width={1600} height={h} fill={c.c(mix(c.pal.water, "#8a7a5a", 0.45))} /><g stroke={c.c("#e8e4d8")} strokeWidth={4} fill="none" opacity={0.6}>{[...Array(12)].map((_, i) => { const y = h * Math.pow((i + 1) / 13, 1.5), x = ((rv(u, `r${i}`) * 1200 + c.frame * 0.6) % 1200) - 600; return <path key={i} d={`M${f1(x)} ${f1(y)} q20 -6 40 0 q20 6 40 0`} />; })}</g></g>; },
  },
];
