import React from "react";
import { rand } from "../../seed";
import { FONT_STACK } from "../../../fonts";
import { KIND, LIFE, MIN, SYMBOL, comicWordSpots, wordOf, type MarksProps } from "../../comic";
import { comicPen, symbolArt, type ComicPen } from "../../emote";
import { BONE, INK, line, poster } from "./ink";

/**
 * What a bump, a landing or a dash leaves on the picture: a burst of loose strokes, round puffs with a curl in them,
 * long whisking lines, and the sound lettered in cream on a poster-red cloud. Drawn on twos, as the figures' world is.
 */
const f1 = (v: number) => v.toFixed(1);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const back = (t: number) => { const c = 1.9, x = clamp(t); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/** the shared signs (stars, a heart, a drop) in this film's ink and poster colours */
const PEN: ComicPen = { ...comicPen("flat"), ink: INK, fill: (c) => (/^#f{3,6}$/i.test(c) ? BONE : poster(c)), paper: BONE };
const PUFF = "M-30 8C-46 2 -38 -22 -20 -19C-16 -38 14 -38 18 -20C36 -24 44 0 30 8C18 16 -20 16 -30 8Z", CURL = "M-10 -2C-12 -14 6 -16 7 -5C8 2 -1 4 -2 -2";
const spike = (n: number, rx: number, ry: number, inner: number, seed: number) => `${[...Array(n * 2)].map((_, i) => { const a = (i / (n * 2)) * Math.PI * 2 + 0.12, q = i % 2 ? inner : 0.88 + rand(seed, `s${i}`) * 0.2; return `${i ? "L" : "M"}${f1(Math.cos(a) * rx * q)} ${f1(Math.sin(a) * ry * q)}`; }).join("")}Z`;
/** a cloud of round lobes about an oval */
const lobes = (n: number, rx: number, ry: number) => { let d = ""; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; d += i ? `A${f1((rx + ry) / n * 1.75)} ${f1((rx + ry) / n * 1.75)} 0 0 1 ${f1(x)} ${f1(y)}` : `M${f1(x)} ${f1(y)}`; } return `${d}Z`; };

const Bump: React.FC<{ k: number; age: number; seed: number }> = ({ k, age, seed }) => {
  const u = clamp(age / 10), r = (52 + 34 * back(age / 4)) * k;
  return <g opacity={1 - Math.max(0, u - 0.7) * 3}><path d={spike(9, r, r, 0.52, seed)} fill="#f2b53c" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d={spike(9, r * 0.5, r * 0.5, 0.55, seed + 1)} fill={BONE} />
    <path d={[...Array(9)].map((_, i) => { const a = (i / 9) * Math.PI * 2 + 0.4, p = r * (1.18 + u * 0.3), q = p + (30 + rand(seed, `l${i}`) * 26) * k * (1 - u * 0.5); return `M${f1(Math.cos(a) * p)} ${f1(Math.sin(a) * p)}L${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}`; }).join("")} {...line(7)} /></g>;
};
const Puffs: React.FC<{ k: number; age: number; seed: number; wet?: boolean }> = ({ k, age, seed, wet }) => {
  const u = clamp(age / LIFE.dust);
  if (wet) return <g>{[...Array(8)].map((_, i) => { const s = i % 2 ? 1 : -1, x = s * (22 + rand(seed, `x${i}`) * 84) * k * (0.5 + u), y = -(40 + rand(seed, `y${i}`) * 80) * k * 4 * u * (1 - u); return <path key={i} transform={`translate(${f1(x)} ${f1(y)}) rotate(${s * 22}) scale(${f1((1 - u * 0.5) * k)})`} d="M0 -18C10 -4 11 10 0 11C-11 10 -10 -4 0 -18Z" fill="#8fb3b0" stroke={INK} strokeWidth={4} />; })}</g>;
  return <g>{[...Array(6)].map((_, i) => { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2), q = k * (0.7 + n * 0.14) * (u < 0.5 ? 0.7 + u * 0.9 : 1.15 * (1 - (u - 0.5) * 1.9)); return q > 0.05 ? <g key={i} transform={`translate(${f1(s * (36 + n * 46) * k * (0.45 + u * 0.95))} ${f1(-14 * k - u * 24)}) scale(${(s * q).toFixed(3)} ${q.toFixed(3)})`}><path d={PUFF} fill="#e9d7b1" stroke={INK} strokeWidth={5} strokeLinejoin="round" /><path d={CURL} {...line(4)} /></g> : null; })}</g>;
};
const Whisk: React.FC<{ k: number; age: number; dir?: { x: number; y: number }; seed: number }> = ({ k, age, dir, seed }) => {
  const u = clamp(age / LIFE.speed), l0 = Math.hypot(dir?.x ?? 1, dir?.y ?? 0) || 1, dx = (dir?.x ?? 1) / l0, dy = (dir?.y ?? 0) / l0;
  return <path {...line(6 * (1 - u * 0.5))} d={[...Array(6)].map((_, i) => { const o = (i - 2.5) * 36 * k, b = (56 + rand(seed, `b${i}`) * 60 + u * 70) * k, l = (110 + rand(seed, `l${i}`) * 150) * k * (1 - u * 0.75), x = -dx * b - dy * o, y = -dy * b + dx * o; return `M${f1(x)} ${f1(y)}q${f1(-dx * l * 0.5 - dy * 8)} ${f1(-dy * l * 0.5 + dx * 8)} ${f1(-dx * l)} ${f1(-dy * l)}`; }).join("")} />;
};
const Sound: React.FC<{ text: string; w: number; hot: boolean }> = ({ text, w, hot }) => {
  const d = lobes(12, w * 0.62, 78), t = { y: 32, textAnchor: "middle" as const, fontFamily: FONT_STACK, fontWeight: 700, fontSize: 94 };
  return <g><path d={d} transform="translate(9 11)" fill={INK} stroke={INK} strokeWidth={8} /><path d={d} fill={hot ? "#c4432f" : "#4f8f88"} stroke={INK} strokeWidth={8} strokeLinejoin="round" /><text {...t} fill={INK} stroke={INK} strokeWidth={20} strokeLinejoin="round">{text}</text><text {...t} fill="#fff3d6">{text}</text></g>;
};

export const Marks: React.FC<MarksProps> = ({ contacts, frame, dur, fps = 30, seed, place, lang, quiet, W = 1080, H = 1920, wet, avoid = [] }) => {
  if (quiet || !contacts.length) return null;
  const sp = fps / 30, items: React.ReactNode[] = [], spot = comicWordSpots(contacts, dur, fps, seed, place, lang, W, H, avoid);
  contacts.forEach((c, i) => {
    const draw = KIND[c.kind]; if (c.walk || !draw || c.strength < (MIN[c.kind] ?? 0)) return;
    const raw = (frame - (c.f !== undefined ? c.f : clamp(c.t) * dur)) / sp, age = Math.floor(raw / 2) * 2; if (raw < 0 || raw > 44) return;
    const word = wordOf(c, dur, sp, lang), at = place(c.at, draw); if (!at) return;
    const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8), g = `translate(${f1(at.x)} ${f1(at.y)})`, sd = seed + i * 7;
    if (draw === "impact" && raw <= 13) items.push(<g key={`c${i}`} transform={g}><Bump k={k} age={age} seed={sd} /></g>);
    if (draw === "dust" && raw <= LIFE.dust) items.push(<g key={`c${i}`} transform={g}><Puffs k={k} age={age} seed={sd} wet={wet} /></g>);
    if (draw === "speed" && raw <= LIFE.speed) items.push(<g key={`c${i}`} transform={g}><Whisk k={k} age={age} dir={c.dir} seed={sd} /></g>);
    if (draw === "symbol" && raw <= LIFE.symbol) { const art = symbolArt(SYMBOL[c.kind] ?? c.kind, PEN, age); if (art) items.push(<g key={`c${i}`} transform={`${g} scale(${f1(back(raw / 6) * k)})`}>{art}</g>); }
    if (word && raw <= LIFE.word) {
      const s = spot(i); if (!s) return; const q = back(raw / 5) * k * (raw > LIFE.word - 4 ? Math.max(0.01, (LIFE.word - raw) / 4) : 1), w = Math.max(150, word.text.length * 92 * (lang === "en" ? 0.34 : 0.3)) + 40;
      items.push(<g key={`w${i}`} transform={`translate(${f1(s.x)} ${f1(s.y)}) rotate(${f1((rand(seed, `contact.${i}.tilt`) * 2 - 1) * 9)}) scale(${q.toFixed(3)})`}><Sound text={word.text} w={w} hot={draw !== "dust"} /></g>);
    }
  });
  return <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>{items}</svg>;
};
