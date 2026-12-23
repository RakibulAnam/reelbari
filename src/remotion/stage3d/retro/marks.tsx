import React from "react";
import { FONT_STACK } from "../../fonts";
import { KIND, LIFE, MIN, SYMBOL, comicWordSpots, wordOf, type MarksProps } from "../../stage/comic";
import { comicPen, symbolArt } from "../../stage/emote";
import { rand } from "../../stage/seed";

/**
 * Hits, dust, dashes and sound words as an old game showed them: little pictures of square dots, a few frames each.
 * Every mark is asked, dot by dot, what colour it has there; dots of one colour become one path. The words stay crisp.
 */
const S = 7, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), PEN = comicPen("flat", false, true);
type At = (x: number, y: number) => string | null;
/** paints w x h px round 0,0; runs of one colour are one bar */
const dots = (w: number, h: number, at: At): React.ReactNode => {
  const by = new Map<string, string>(), nx = Math.min(70, Math.ceil(w / S)), ny = Math.min(70, Math.ceil(h / S));
  for (let j = -ny; j < ny; j++) for (let i = -nx; i < nx; ) { const c = at((i + 0.5) * S, (j + 0.5) * S); let e = i + 1; while (e < nx && at((e + 0.5) * S, (j + 0.5) * S) === c) e++; if (c) by.set(c, `${by.get(c) ?? ""}M${i * S} ${j * S}h${(e - i) * S}v${S}h${(i - e) * S}z`); i = e; }
  return [...by].map(([c, d]) => <path key={c} d={d} fill={c} />);
};
/** a star's edge at an angle, 0..1 of its reach */
const spike = (a: number, n: number, rot: number, low: number) => { const q = ((((a - rot) / (Math.PI * 2)) * n) % 1 + 1) % 1; return low + (1 - low) * Math.abs(q * 2 - 1); };
const hit = (k: number, age: number, rot: number) => { const r = (62 + age * 7) * k, hole = age > 5 ? (age - 5) * 16 * k : 0; return dots(r + S, r + S, (x, y) => { const d = Math.hypot(x, y), e = r * spike(Math.atan2(y, x), 8, rot, 0.42); return d > e || d < hole ? null : d > e * 0.78 ? "#e2452c" : d > e * 0.42 ? "#ffb52e" : "#fff6c8"; }); };
/** puffs that roll out and thin into a checker of dots; in the rain, drops of mud and water */
const puffs = (k: number, age: number, seed: number, wet?: boolean) => {
  const u = clamp(age / LIFE.dust), ps = Array.from({ length: wet ? 9 : 6 }, (_, i) => { const n = Math.floor(i / 2), side = i % 2 ? 1 : -1, a = rand(seed, `a${i}`); return wet ? { x: side * (24 + n * 30 + a * 18) * k * (0.5 + u), y: -(60 + a * 60) * k * 4 * u * (1 - u) - 6, r: 9 * k, c: i % 3 ? "#8c7353" : "#b9d3e3" } : { x: side * (36 + n * 42 + a * 18) * k * (0.4 + u * 0.9), y: (-14 - u * 28 - n * 6) * k, r: (24 + n * 5 + a * 9) * k * (0.6 + u * 0.6), c: "" }; });
  return dots(260 * k, 150 * k, (x, y) => { for (const p of ps) { const d = Math.hypot(x - p.x, y - p.y); if (d > p.r) continue; const i = Math.round(x / S), j = Math.round(y / S); if (u > 0.75 ? (i & 1) || (j & 1) : u > 0.5 && (i + j) & 1) return null; return p.c || (y - p.y > p.r * 0.35 ? "#b39a74" : y - p.y < -p.r * 0.4 ? "#fbf0d8" : "#dcc8a2"); } return null; });
};
const dash = (k: number, age: number, dir: { x: number; y: number } | undefined, seed: number) => { const a = (Math.atan2(dir?.y ?? 0, dir?.x ?? 1) * 180) / Math.PI, u = age / LIFE.speed; return <g transform={`rotate(${a.toFixed(1)})`}>{Array.from({ length: 6 }, (_, i) => { const x = -(60 + rand(seed, `b${i}`) * 50 + u * 60) * k, l = (130 + rand(seed, `l${i}`) * 120) * k * (1 - u); return <rect key={i} x={x - l} y={Math.round(((i - 2.5) * 32 * k) / S) * S} width={l} height={S} fill={i % 2 ? "#ffffff" : "#bfe6ff"} />; })}</g>; };
/** the plate a sound word stands on */
const plates = new Map<string, React.ReactNode>();
const plate = (w: number, hot: boolean) => { const id = `${w}|${hot}`; let p = plates.get(id); if (!p) { const h = 84; p = dots(w * 0.72, h * 1.25, (x, y) => { const X = x / (w * 0.7), Y = y / (h * 1.2), d = Math.hypot(X, Y), e = spike(Math.atan2(Y, X), 14, 0.2, 0.74); return d > e ? null : d > e * 0.9 ? "#0b0e2a" : d > e * 0.78 ? "#ffe9a0" : y > h * 0.3 ? (hot ? "#b92a22" : "#2a3796") : hot ? "#e2452c" : "#3f52c8"; }); if (plates.size > 60) plates.clear(); plates.set(id, p); } return p; };

export const Marks: React.FC<MarksProps> = ({ contacts, frame, dur, fps = 30, seed, place, lang, quiet, W = 1080, H = 1920, wet, avoid = [] }) => {
  if (quiet || !contacts.length) return null;
  const sp = fps / 30, items: React.ReactNode[] = [], spot = comicWordSpots(contacts, dur, fps, seed, place, lang, W, H, avoid);
  contacts.forEach((c, i) => {
    const draw = KIND[c.kind]; if (c.walk || !draw || c.strength < (MIN[c.kind] ?? 0)) return;
    // the little pictures change on the beat the people move on, every second frame
    const raw = (frame - (c.f !== undefined ? c.f : clamp(c.t) * dur)) / sp, age = Math.floor(raw / 2) * 2; if (raw < 0 || raw > Math.max(...Object.values(LIFE))) return;
    const word = wordOf(c, dur, sp, lang), at = place(c.at, draw); if (!at) return;
    const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8), g = `translate(${Math.round(at.x)} ${Math.round(at.y)})`, r0 = rand(seed, `contact.${i}.rot`) * Math.PI;
    if (draw === "impact" && raw <= LIFE.impact) items.push(<g key={`c${i}`} transform={g}>{hit(k, age, r0)}</g>);
    if (draw === "dust" && raw <= LIFE.dust) items.push(<g key={`c${i}`} transform={g}>{puffs(k, age, seed + i, wet)}</g>);
    if (draw === "speed" && raw <= LIFE.speed) items.push(<g key={`c${i}`} transform={g}>{dash(k, age, c.dir, seed + i)}</g>);
    if (draw === "symbol" && raw <= LIFE.symbol) { const art = symbolArt(SYMBOL[c.kind] ?? c.kind, PEN, age); if (art) items.push(<g key={`c${i}`} transform={`${g} scale(${(clamp(age / 5, 0.2) * k).toFixed(2)})`}>{art}</g>); }
    const s = word && raw <= LIFE.word ? spot(i) : null;
    if (word && s) { const w = Math.round((Math.max(130, word.text.length * 92 * (lang === "en" ? 0.34 : 0.3)) + 30) / 10) * 10, q = k * (age < 2 ? 0.6 : age < 4 ? 1.12 : 1); if (raw <= LIFE.word - 4 || age % 4) items.push(<g key={`w${i}`} transform={`translate(${Math.round(s.x)} ${Math.round(s.y)}) scale(${q.toFixed(2)})`}>{plate(w, draw !== "dust")}<text textAnchor="middle" y={30} fontFamily={FONT_STACK} fontWeight={800} fontSize={88} fill="#ffffff" stroke="#0b0e2a" strokeWidth={13} strokeLinejoin="round" paintOrder="stroke">{word.text}</text></g>); }
  });
  return items.length ? <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" shapeRendering="crispEdges" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>{items}</svg> : null;
};
