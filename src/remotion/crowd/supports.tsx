import React from "react";
import { hash32 } from "../stage/seed";
import { pointOn, unitAt, type Surface } from "../stage/surfaces";
import type { StyleKey } from "./cards";
import type { SupportItem } from "./plan";

/**
 * What a declared surface stands on, drawn: a row of plastic chairs, a bench, a woven mat, a flight of ghat steps,
 * stadium stands, a launch deck with its railing, a bus or a train carriage under a roof full of people, a country
 * boat, a house under a roof, a bamboo bridge, a wall. A person is never drawn sitting on thin air (A9: the support
 * stays in frame). Drawn in stage px in each art style's own hand: flat colour with the dark outline, ballpoint and
 * highlighter on paper, or the stickman's thin grey diagram.
 */
const FLAT_INK = "#1d1b2e", PEN = "#1f3aa0", PAPER = "#fbf6e6";
type Pen = { shape: (d: string, col: string, key?: string | number) => React.ReactNode; line: (d: string, col: string, w: number, key?: string | number) => React.ReactNode; sw: number };
function penOf(style: StyleKey, dark: boolean, u: number): Pen {
  const sw = Math.max(2, 1.3 * u);
  if (style === "doodle") return {
    sw,
    shape: (d, col, key) => <g key={key}><path d={d} fill={PAPER} stroke={PEN} strokeWidth={sw * 0.9} strokeLinejoin="round" /><path d={d} fill={col} opacity={0.42} transform={`translate(${(u * 1.2).toFixed(1)} ${(u * 0.9).toFixed(1)})`} style={{ mixBlendMode: "multiply" }} /></g>,
    line: (d, col, w, key) => <g key={key} fill="none" strokeLinecap="round"><path d={d} stroke={PEN} strokeWidth={w + sw * 1.4} /><path d={d} stroke={PAPER} strokeWidth={w} /><path d={d} stroke={col} strokeWidth={w} opacity={0.42} style={{ mixBlendMode: "multiply" }} /></g>,
  };
  if (style === "stick") {
    const grey = dark ? "#8f93a6" : "#8a8a92", page = dark ? "#14151c" : "#f3f2ee";
    return {
      sw,
      shape: (d, _col, key) => <path key={key} d={d} fill={page} stroke={grey} strokeWidth={Math.max(2, sw * 0.8)} strokeLinejoin="round" />,
      line: (d, _col, w, key) => <path key={key} d={d} fill="none" stroke={grey} strokeWidth={Math.max(2, Math.min(w, sw * 1.2))} strokeLinecap="round" />,
    };
  }
  return {
    sw,
    shape: (d, col, key) => <path key={key} d={d} fill={col} stroke={FLAT_INK} strokeWidth={sw} strokeLinejoin="round" />,
    line: (d, col, w, key) => <g key={key} fill="none" strokeLinecap="round"><path d={d} stroke={FLAT_INK} strokeWidth={w + sw * 1.6} /><path d={d} stroke={col} strokeWidth={w} /></g>,
  };
}
const f = (n: number) => n.toFixed(1);
const rect = (x0: number, y0: number, x1: number, y1: number) => `M${f(x0)} ${f(y0)} H${f(x1)} V${f(y1)} H${f(x0)} Z`;
const pickOf = (s: Surface, list: string[]) => list[hash32(s.id) % list.length];

/** One support item (a chair, a row, or a whole carrier's back or front part). */
export function SupportArt({ item, style, dark }: { item: SupportItem; style: StyleKey; dark: boolean }): React.ReactElement | null {
  const s = item.surface;
  const u = item.unit ?? unitAt(item.z);
  const P = penOf(style, dark, u);
  switch (item.support) {
    case "chairs": {
      const x = item.x ?? 0, y = item.y ?? 0, col = pickOf(s, ["#d9473f", "#3f7fbf", "#e9b44c", "#3f9a6a"]);
      // a plastic chair: back behind the sitter (or in front, seen from behind), seat at the line, four legs to the floor
      return <g>{P.shape(`M${f(x - 13 * u)} ${f(y)} L${f(x - 12 * u)} ${f(y - 34 * u)} Q${f(x)} ${f(y - 39 * u)} ${f(x + 12 * u)} ${f(y - 34 * u)} L${f(x + 13 * u)} ${f(y)} Z`, col, "b")}{P.line(`M${f(x - 12 * u)} ${f(y + 2 * u)} L${f(x - 14 * u)} ${f(y + 26 * u)} M${f(x + 12 * u)} ${f(y + 2 * u)} L${f(x + 14 * u)} ${f(y + 26 * u)}`, col, 2.6 * u, "l")}{P.shape(rect(x - 16 * u, y - 2 * u, x + 16 * u, y + 3 * u), col, "s")}</g>;
    }
    case "benches": {
      const a = pointOn(s, 0, item.row), b = pointOn(s, 1, item.row), uu = a.unit, col = "#a8703f", y = a.y;
      const legs = [a.x + 8 * uu, (a.x + b.x) / 2, b.x - 8 * uu].map((x) => `M${f(x)} ${f(y)} V${f(a.z)}`).join(" ");
      return <g>{P.line(legs, "#7a4c2a", 3.4 * uu, "l")}{P.shape(rect(a.x - 6 * uu, y - 2 * uu, b.x + 6 * uu, y + 4 * uu), col, "p")}</g>;
    }
    case "mat": {
      const a = pointOn(s, 0, item.row), b = pointOn(s, 1, item.row), uu = a.unit, y = a.z, col = pickOf(s, ["#d9b25a", "#c9a24a", "#b8475a", "#5a8f6a"]);
      const x0 = a.x - 14 * uu, x1 = b.x + 14 * uu, d = 8 * uu;
      const stripes = style === "stick" ? null : [...Array(Math.max(2, Math.round((x1 - x0) / (16 * uu))))].map((_, i, arr) => { const x = x0 + ((x1 - x0) * (i + 0.5)) / arr.length; return <path key={i} d={`M${f(x - 2 * uu)} ${f(y - d)} L${f(x + 2 * uu)} ${f(y + d)}`} stroke={style === "doodle" ? PEN : "#8a5a2a"} strokeWidth={Math.max(1.2, 0.8 * uu)} opacity={0.55} />; });
      return <g>{P.shape(`M${f(x0 + 4 * uu)} ${f(y - d)} H${f(x1 - 4 * uu)} L${f(x1)} ${f(y + d)} H${f(x0)} Z`, col, "m")}{stripes}</g>;
    }
    case "steps": case "stands": {
      const a = pointOn(s, 0, item.row), b = pointOn(s, 1, item.row), uu = a.unit;
      const below = item.row === 0 ? Math.max(a.y + 8 * uu, s.z) : pointOn(s, 0, item.row - 1).y;
      const col = item.support === "steps" ? pickOf(s, ["#c9b9a0", "#bfb2a0"]) : pickOf(s, ["#9fb3c8", "#c8b89f"]);
      const ext = item.support === "steps" ? 30 * uu : 10 * uu;
      return <g>{P.shape(rect(a.x - ext, a.y, b.x + ext, below), col, "f")}{P.line(`M${f(a.x - ext)} ${f(a.y)} H${f(b.x + ext)}`, item.support === "steps" ? "#e6dccb" : "#dbe4ee", 2.4 * uu, "t")}</g>;
    }
    case "deck": {
      const a = s.a, b = s.b, back = pointOn(s, 0.5, Math.max(0, s.rows - 1)), uu = unitAt(s.z), x0 = a.x - 30 * uu, x1 = b.x + 30 * uu;
      if (item.part === "back") {
        // the deck floor, the cabin wall behind the passengers, and the upper deck's roof on posts
        const top = back.y - 118 * uu;
        return <g>{P.shape(rect(x0, top + 14 * uu, x1, back.y - 2 * uu), "#e9e2cf", "w")}{[...Array(Math.max(2, Math.round((x1 - x0) / (60 * uu))))].map((_, i, arr) => P.shape(rect(x0 + 12 * uu + i * ((x1 - x0 - 24 * uu) / arr.length), top + 34 * uu, x0 + 12 * uu + i * ((x1 - x0 - 24 * uu) / arr.length) + 30 * uu, top + 62 * uu), "#3a5f8a", `win${i}`))}{P.shape(rect(x0 - 8 * uu, top, x1 + 8 * uu, top + 14 * uu), "#d2382d", "r")}{P.shape(rect(x0, back.y - 4 * uu, x1, a.y + 2 * uu), "#b9895a", "d")}</g>;
      }
      // the railing in front of their legs, and the hull down to the water line
      const ry = a.y - 20 * uu;
      const posts = [...Array(Math.max(3, Math.round((x1 - x0) / (28 * uu))))].map((_, i, arr) => `M${f(x0 + ((x1 - x0) * i) / (arr.length - 1))} ${f(ry)} V${f(a.y)}`).join(" ");
      return <g>{P.line(posts, "#f1ead8", 1.6 * uu, "p")}{P.line(`M${f(x0)} ${f(ry)} H${f(x1)}`, "#f1ead8", 2.6 * uu, "rail")}{P.shape(`M${f(x0 - 20 * uu)} ${f(a.y)} H${f(x1 + 40 * uu)} L${f(x1 + 10 * uu)} ${f(s.z)} H${f(x0)} Z`, "#2f5d8a", "h")}{P.shape(rect(x0 - 12 * uu, a.y + 6 * uu, x1 + 30 * uu, a.y + 14 * uu), "#d2382d", "band")}</g>;
    }
    case "bus_roof": case "train_roof": {
      const a = s.a, b = s.b, uu = unitAt(s.z), x0 = a.x - 36 * uu, x1 = b.x + 36 * uu, bus = item.support === "bus_roof";
      const col = bus ? pickOf(s, ["#d2382d", "#2f7d5a", "#e9a21b"]) : "#3f6f4a";
      const wins = Math.max(3, Math.round((x1 - x0) / (46 * uu)));
      const wheels = (bus ? [x0 + 60 * uu, x1 - 60 * uu] : [x0 + 40 * uu, x0 + 80 * uu, x1 - 80 * uu, x1 - 40 * uu]).map((x, i) => <g key={i}>{P.shape(`M${f(x - 16 * uu)} ${f(s.z)} a${f(16 * uu)} ${f(16 * uu)} 0 1 1 ${f(32 * uu)} 0 Z`, "#2b2a3a", `w${i}`)}</g>);
      return <g>{P.shape(`M${f(x0)} ${f(s.z - 14 * uu)} V${f(a.y + 6 * uu)} Q${f(x0)} ${f(a.y)} ${f(x0 + 10 * uu)} ${f(a.y)} H${f(x1 - 10 * uu)} Q${f(x1)} ${f(a.y)} ${f(x1)} ${f(a.y + 6 * uu)} V${f(s.z - 14 * uu)} Z`, col, "body")}{[...Array(wins)].map((_, i) => P.shape(rect(x0 + 10 * uu + i * ((x1 - x0 - 20 * uu) / wins), a.y + 16 * uu, x0 + 10 * uu + (i + 1) * ((x1 - x0 - 20 * uu) / wins) - 8 * uu, a.y + 52 * uu), bus ? "#bfe3f5" : "#26323a", `win${i}`))}{P.shape(rect(x0, a.y + 68 * uu, x1, a.y + 76 * uu), bus ? "#f1ead8" : "#e9b44c", "stripe")}{wheels}</g>;
    }
    case "boat": {
      const a = s.a, b = s.b, uu = unitAt(s.z), x0 = a.x - 30 * uu, x1 = b.x + 30 * uu, mid = (x0 + x1) / 2;
      if (item.part === "back") return <g>{P.shape(`M${f(x0)} ${f(a.y - 14 * uu)} Q${f(mid)} ${f(a.y - 2 * uu)} ${f(x1)} ${f(a.y - 14 * uu)} L${f(x1 - 10 * uu)} ${f(a.y + 4 * uu)} H${f(x0 + 10 * uu)} Z`, "#6b3e2e", "in")}</g>;
      return <g>{P.shape(`M${f(x0 - 16 * uu)} ${f(a.y - 18 * uu)} Q${f(mid)} ${f(s.z + 16 * uu)} ${f(x1 + 16 * uu)} ${f(a.y - 18 * uu)} Q${f(mid)} ${f(a.y + 2 * uu)} ${f(x0 - 16 * uu)} ${f(a.y - 18 * uu)} Z`, "#8a5a3c", "hull")}</g>;
    }
    case "roof": {
      const a = s.a, b = s.b, uu = unitAt(s.z), x0 = a.x - 20 * uu, x1 = b.x + 20 * uu;
      return <g>{P.shape(rect(x0 + 8 * uu, a.y + 10 * uu, x1 - 8 * uu, s.z), "#e2c9a0", "wall")}{P.shape(rect(x0 + (x1 - x0) * 0.42, a.y + 40 * uu, x0 + (x1 - x0) * 0.58, s.z), "#3a2a22", "door")}{P.shape(`M${f(x0 - 10 * uu)} ${f(a.y + 16 * uu)} L${f(x0)} ${f(a.y - 2 * uu)} H${f(x1)} L${f(x1 + 10 * uu)} ${f(a.y + 16 * uu)} Z`, "#8f9aa6", "tin")}</g>;
    }
    case "bridge": {
      const a = s.a, b = s.b, uu = unitAt(s.z);
      const posts = [...Array(4)].map((_, i) => { const x = a.x + ((b.x - a.x) * (i + 0.5)) / 4; return `M${f(x)} ${f(a.y)} V${f(s.z)}`; }).join(" ");
      return <g>{P.line(posts, "#c9a86a", 2.4 * uu, "p")}{P.line(`M${f(a.x)} ${f(a.y)} L${f(b.x)} ${f(b.y)}`, "#c9a86a", 3.4 * uu, "d")}{P.line(`M${f(a.x)} ${f(a.y - 24 * uu)} L${f(b.x)} ${f(b.y - 24 * uu)}`, "#c9a86a", 1.4 * uu, "h")}</g>;
    }
    case "wall": {
      const a = s.a, b = s.b, uu = unitAt(s.z);
      return <g>{P.shape(rect(a.x - 10 * uu, a.y, b.x + 10 * uu, s.z), "#c2654a", "w")}{P.shape(rect(a.x - 14 * uu, a.y - 4 * uu, b.x + 14 * uu, a.y + 4 * uu), "#d9cbb5", "c")}</g>;
    }
    default: return null;
  }
}

/**
 * Declared surfaces drawn on their own (no crowd on them yet: a bus roof an actor will climb, an empty ghat).
 * The crowd layer draws the supports of crowds itself, interleaved with the people.
 */
export function SurfaceLayer({ surfaces, style, dark = false }: { surfaces: readonly Surface[]; style: StyleKey; dark?: boolean }): React.ReactElement {
  const items: SupportItem[] = [];
  for (const s of surfaces) {
    if (!s.drawn) continue;
    if (s.support === "chairs") { const per = Math.max(1, Math.round(s.capacity / Math.max(1, s.rows))); for (let r = 0; r < s.rows; r++) for (let i = 0; i < per; i++) { const p = pointOn(s, (i + 0.5) / per, r); items.push({ key: `${s.id}${r}.${i}`, support: "chairs", surface: s, z: p.z, sub: -1, part: "all", row: r, x: p.x, y: p.y, unit: p.unit }); } }
    else if (["benches", "mat", "steps", "stands"].includes(s.support)) for (let r = 0; r < s.rows; r++) items.push({ key: `${s.id}.r${r}`, support: s.support, surface: s, z: s.z - r * s.depth, sub: -1, part: "all", row: r });
    else { items.push({ key: `${s.id}.b`, support: s.support, surface: s, z: s.z - 0.5, sub: -1, part: "back", row: 0 }); if (s.support === "deck" || s.support === "boat") items.push({ key: `${s.id}.f`, support: s.support, surface: s, z: s.z + 0.5, sub: 1, part: "front", row: 0 }); }
  }
  items.sort((a, b) => a.z - b.z || a.sub - b.sub);
  return <g>{items.map((it) => <SupportArt key={it.key} item={it} style={style} dark={dark} />)}</g>;
}
