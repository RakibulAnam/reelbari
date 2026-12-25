import React from "react";
import { rand } from "../../seed";
import { FONT_STACK } from "../../../fonts";
import { FLOOR } from "../../catalog";
import { KIND, LIFE, MIN, SYMBOL, comicWordSpots, wordOf, type MarksProps } from "../../comic";
import { comicPen, symbolArt } from "../../emote";
import { GUTTER, INK, PAPER } from "./ink";
import { Dots } from "./world";
import { pageNow } from "./page";

/**
 * What the printer lays over the picture: the page's gutter with the panel's black edge, and what happens to them when
 * something lands. A hit throws the panel aslant for a moment, runs black speed wedges in from its edges, bursts in
 * three colours and is lettered in Bangla. All of it is drawn on twos, as comic action is.
 */
const f1 = (v: number) => v.toFixed(1);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const back = (t: number) => { const c = 1.9, x = clamp(t); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const spikes = (n: number, rx: number, ry: number, inner: number, seed: number, wild = 0.4) => Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * Math.PI * 2 + 0.13, q = k % 2 ? inner * (0.92 + rand(seed, `i${k}`) * 0.16) : 1 - wild / 2 + rand(seed, `o${k}`) * wild; return `${k ? "L" : "M"}${f1(Math.cos(a) * rx * q)} ${f1(Math.sin(a) * ry * q)}`; }).join("") + "Z";
/** one wedge of ink from (x, y) pointing along (dx, dy), `l` long and `w` wide at its root */
const wedge = (x: number, y: number, dx: number, dy: number, l: number, w: number) => `M${f1(x - dy * w)} ${f1(y + dx * w)}L${f1(x + dx * l)} ${f1(y + dy * l)}L${f1(x + dy * w)} ${f1(y - dx * w)}Z`;

/** speed wedges running in from the edges of the panel towards a point */
function rush(cx: number, cy: number, W: number, H: number, seed: number, far: number, n = 54): string {
  let d = ""; for (let i = 0; i < n; i++) { const a = ((i + rand(seed, `a${i}`) * 0.8) / n) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a), tx = dx > 0 ? (W - cx) / dx : dx < 0 ? -cx / dx : 1e9, ty = dy > 0 ? (H - cy) / dy : dy < 0 ? -cy / dy : 1e9, r = Math.min(tx, ty) + 20, l = r * far * (0.45 + rand(seed, `l${i}`) * 0.7); d += wedge(cx + dx * r, cy + dy * r, -dx, -dy, Math.min(l, r - 210), 5 + rand(seed, `w${i}`) * 13); }
  return d;
}

const Burst: React.FC<{ k: number; age: number; seed: number }> = ({ k, age, seed }) => {
  const u = clamp(age / 10), r = (66 + 44 * back(age / 4)) * k, rays = [...Array(12)].map((_, i) => { const a = (i / 12) * Math.PI * 2 + 0.2, q = r * (1.12 + u * 0.35); return wedge(Math.cos(a) * q, Math.sin(a) * q, Math.cos(a), Math.sin(a), 70 * k * (1 - u * 0.6), 7 * k); }).join("");
  // it opens round the blow and leaves what was hit in sight: a ring of spikes, not a sticker
  return <g><path d={`${spikes(11, r, r, 0.66, seed)}M${f1(r * 0.4 * (0.4 + u * 1.5))} 0A${f1(r * 0.4 * (0.4 + u * 1.5))} ${f1(r * 0.4 * (0.4 + u * 1.5))} 0 1 0 ${f1(-r * 0.4 * (0.4 + u * 1.5))} 0A${f1(r * 0.4 * (0.4 + u * 1.5))} ${f1(r * 0.4 * (0.4 + u * 1.5))} 0 1 0 ${f1(r * 0.4 * (0.4 + u * 1.5))} 0Z`} fillRule="evenodd" fill={age < 3 ? "#ffe11a" : "#ff7a1a"} stroke={INK} strokeWidth={8} strokeLinejoin="miter" /><path d={rays} fill={INK} /></g>;
};
const PUFF = "M-30 6C-44 -2 -34 -24 -18 -20C-14 -38 14 -38 18 -20C34 -26 44 -4 30 6C24 16 -24 16 -30 6Z";
const Puffs: React.FC<{ k: number; age: number; seed: number; wet?: boolean }> = ({ k, age, seed, wet }) => {
  const u = clamp(age / LIFE.dust);
  if (wet) return <g>{[...Array(9)].map((_, i) => { const s = i % 2 ? 1 : -1, x = s * (24 + rand(seed, `x${i}`) * 90) * k * (0.5 + u), y = -(40 + rand(seed, `y${i}`) * 90) * k * 4 * u * (1 - u), q = (1 - u * 0.5) * k; return <path key={i} transform={`translate(${f1(x)} ${f1(y)}) rotate(${s * 24}) scale(${f1(q)})`} d="M0 -18Q12 2 0 10Q-12 2 0 -18Z" fill="#c4f3f2" stroke={INK} strokeWidth={4} />; })}</g>;
  return <g>{[...Array(6)].map((_, i) => { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2), x = s * (38 + n * 48) * k * (0.45 + u * 0.95), q = k * (0.75 + n * 0.14) * (u < 0.5 ? 0.7 + u * 0.9 : 1.15 * (1 - (u - 0.5) * 1.9)); return q > 0.05 ? <path key={i} transform={`translate(${f1(x)} ${f1(-14 * k - u * 24)}) scale(${(s * q).toFixed(2)} ${q.toFixed(2)})`} d={PUFF} fill={PAPER} stroke={INK} strokeWidth={5.5} strokeLinejoin="round" /> : null; })}<path d={[...Array(6)].map((_, i) => { const s = i % 2 ? 1 : -1, y = -8 - Math.floor(i / 2) * 16; return wedge(s * (150 + u * 90) * k, y * k, s, -0.06, 60 * k * (1 - u), 4 * k); }).join("")} fill={INK} /></g>;
};
const Dash: React.FC<{ k: number; age: number; dir?: { x: number; y: number }; seed: number }> = ({ k, age, dir, seed }) => {
  const u = clamp(age / LIFE.speed), l0 = Math.hypot(dir?.x ?? 1, dir?.y ?? 0) || 1, dx = (dir?.x ?? 1) / l0, dy = (dir?.y ?? 0) / l0;
  return <path fill={INK} stroke={PAPER} strokeWidth={2} d={[...Array(8)].map((_, i) => { const o = (i - 3.5) * 30 * k, b = (50 + rand(seed, `b${i}`) * 60 + u * 70) * k; return wedge(-dx * b - dy * o, -dy * b + dx * o, -dx, -dy, (150 + rand(seed, `l${i}`) * 190) * k * (1 - u * 0.7), 6 * k); }).join("")} />;
};
/** a sound word: letters that step up in size, red to yellow, on a spiked burst of dots with a black block under it */
/** a heavy thing comes down: the word lies on the ground it shook, in letters as wide as the blow, flat like paint on a road */
const Ground: React.FC<{ text: string }> = ({ text }) => <g transform="skewX(-24) scale(1.5 0.74)">{([[INK, 24, 10, 14], [INK, 18, 0, 0], ["#ffffff", 0, 0, 0]] as const).map(([c, sw, x, y]) => <text key={`${sw}`} x={x} y={32 + y} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={112} fill={c} stroke={c} strokeWidth={sw} strokeLinejoin="round">{text}</text>)}</g>;
const Sound: React.FC<{ text: string; w: number; seed: number; hot: boolean }> = ({ text, w, seed, hot }) => {
  const rx = w * 0.7, ry = 96;
  return <g><path d={spikes(13, rx, ry, 0.72, seed, 0.5)} transform="translate(12 14)" fill={INK} /><path d={spikes(13, rx, ry, 0.72, seed, 0.5)} fill={hot ? "#e4002b" : "#0a6fd6"} stroke={INK} strokeWidth={8} strokeLinejoin="miter" /><path d={spikes(13, rx * 0.84, ry * 0.8, 0.74, seed, 0.4)} fill={hot ? "#ff8a1a" : "#8fe3f5"} />
    {([[INK, 26, 7, 8], [INK, 22, 0, 0], ["#ffffff", 7, 0, 0]] as const).map(([c, sw, x, y]) => <text key={`${sw}`} x={x} y={32 + y} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={96} fill={c} stroke={c} strokeWidth={sw} strokeLinejoin="round">{text}</text>)}
    <text y={32} textAnchor="middle" fontFamily={FONT_STACK} fontWeight={700} fontSize={96} fill="#ffe11a">{text}</text></g>;
};

/** the paper round the panel. `hit` 0..1 throws it aslant; `open` 0..1 is the panel being laid down */
function panel(W: number, H: number, seed: number, hit: number, open: number, flash: boolean, frame: number): React.ReactNode {
  // a page of several panels has its own edges (page.tsx)
  if (pageNow(seed, frame)) return null;
  const m = 26 + (1 - open) * 54, s = (q: string, a: number) => (rand(seed, q) - 0.5) * a, tilt = hit * 60 * (rand(seed, "way") < 0.5 ? -1 : 1), L = m, T = m, R = W - m, B = H - m;
  const p = [[L + s("a", 8), T + s("b", 22) + Math.max(0, tilt)], [R + s("c", 8), T + s("d", 22) + Math.max(0, -tilt)], [R + s("e", 8), B + s("f", 22) - Math.max(0, tilt)], [L + s("g", 8), B + s("h", 22) - Math.max(0, -tilt)]].map((q) => q.map(f1).join(" "));
  return <g><path fillRule="evenodd" d={`M-60 -60H${W + 60}V${H + 60}H-60ZM${p.join("L")}Z`} fill={flash ? "#ffe11a" : GUTTER} /><path d={`M${p.join("L")}Z`} fill="none" stroke={INK} strokeWidth={13} strokeLinejoin="miter" /></g>;
}

export const Marks: React.FC<MarksProps> = ({ contacts, frame, dur, fps = 30, seed, place: place0, lang, quiet, W = 1080, H = 1920, wet, avoid = [] }) => {
  // on a page of panels everything happens in the live one, which shows its own cut of the picture
  const pg = pageNow(seed, frame), place: typeof place0 = (a, d) => { const q = place0(a, d); return q && pg ? { ...q, x: q.x * pg.s + pg.tx, y: q.y * pg.s + pg.ty } : q; };
  const sp = fps / 30, pen = comicPen("flat"), items: React.ReactNode[] = [], under: React.ReactNode[] = [], spot = comicWordSpots(contacts, dur, fps, seed, place, lang, W, H, avoid); let hit = 0, flash = false;
  // a panel of a fast page lands with its lines still running
  if (!quiet && pg?.fast && pg.fast.age < 8) under.push(<g key="land"><clipPath id={`hcl${seed}`}><rect x={pg.live[0]} y={pg.live[1]} width={pg.live[2]} height={pg.live[3]} /></clipPath><path clipPath={`url(#hcl${seed})`} d={rush(pg.fast.x, pg.fast.y, W, H, seed + (pg.fast.age >> 1), 0.42 * (1 - pg.fast.age / 9), 46)} fill={INK} /></g>);
  if (!quiet) contacts.forEach((c, i) => {
    const draw = KIND[c.kind]; if (c.walk || !draw || c.strength < (MIN[c.kind] ?? 0)) return;
    const f0 = c.f !== undefined ? c.f : clamp(c.t) * dur, raw = (frame - f0) / sp, age = Math.floor(raw / 2) * 2; if (raw < 0 || raw > 44) return;
    const word = wordOf(c, dur, sp, lang), at = place(c.at, draw); if (!at) return;
    const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8), g = `translate(${f1(at.x)} ${f1(at.y)})`, sd = seed + i * 7;
    if (draw === "impact") {
      if (raw <= 11) items.push(<g key={`c${i}`} transform={g}><Burst k={k} age={age} seed={sd} /></g>);
      // the frame of the blow itself is only ink: black and paper change places, and the blow stays in sight
      if (c.strength >= 0.55 && raw < 2) under.push(<g key={`i${i}`}><path fillRule="evenodd" d={`M0 0H${W}V${H}H0ZM${f1(at.x - 330)} ${f1(at.y)}a330 330 0 1 0 660 0a330 330 0 1 0 -660 0Z`} fill={INK} /><path d={rush(at.x, at.y, W, H, sd + 3, 0.9, 40)} fill="#ffffff" /></g>);
      else if (c.strength >= 0.45 && raw <= 14) { under.push(<path key={`r${i}`} d={rush(at.x, at.y, W, H, sd + (age >> 1), 0.62 * (1 - raw / 20))} fill={INK} />); hit = Math.max(hit, c.strength * (raw < 2 ? 1 : 1 - (raw - 2) / 14)); flash ||= raw < 5; }
    }
    if (draw === "dust" && raw <= LIFE.dust) { items.push(<g key={`c${i}`} transform={g}><Puffs k={k} age={age} seed={sd} wet={wet} /></g>); if (c.strength >= 0.6 && raw < 12) hit = Math.max(hit, c.strength * 0.6 * (1 - raw / 12)); }
    if (draw === "speed" && raw <= LIFE.speed) items.push(<g key={`c${i}`} transform={g}><Dash k={k} age={age} dir={c.dir} seed={sd} /></g>);
    if (draw === "symbol" && raw <= LIFE.symbol) { const art = symbolArt(SYMBOL[c.kind] ?? c.kind, pen, age); if (art) items.push(<g key={`c${i}`} transform={`${g} scale(${f1(back(raw / 6) * k)})`}>{art}</g>); }
    if (word && raw <= LIFE.word) {
      const s = spot(i); if (!s) return; const q = back(raw / 5) * k * (raw > LIFE.word - 4 ? Math.max(0.01, (LIFE.word - raw) / 4) : 1), w = Math.max(130, word.text.length * 92 * (lang === "en" ? 0.34 : 0.3)) + 30;
      items.push(<g key={`w${i}`} transform={`translate(${f1(s.x)} ${f1(s.y)}) rotate(${f1((rand(seed, `contact.${i}.tilt`) * 2 - 1) * 9 - 3)}) scale(${q.toFixed(3)})`}>{draw === "dust" && c.strength >= 0.6 && !wet ? <Ground text={word.text} /> : <Sound text={word.text} w={w} seed={sd} hot={draw !== "dust"} />}</g>);
    }
  });
  return <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>{under}{panel(W, H, seed, hit, 1, flash, frame)}{items}</svg>;
};

/** where the rain hits the ground: small crowns, on the floor of the set and so behind whoever stands on it, never in a panel */
export function splashes(frame: number, seed: number, k: number): React.ReactNode {
  const t = Math.floor(frame / 2) * 2; let s = "";
  for (let i = 0, n = Math.round(22 * clamp(k, 0.3, 1.2)); i < n; i++) { const at = Math.floor((t + i * 3) / 10) + i * 7, x = rand(seed + at, `sx${i}`) * 1240 - 80, y = FLOOR + 40 + rand(seed + at, `sy${i}`) * 560, q = (0.6 + (y - FLOOR) / 700) * (((t + i * 3) % 10) < 6 ? 1 : 0.6); s += `M${f1(x - 20 * q)} ${f1(y - 15 * q)}L${f1(x - 7 * q)} ${f1(y)}L${f1(x - 2 * q)} ${f1(y - 24 * q)}L${f1(x + 5 * q)} ${f1(y)}L${f1(x + 21 * q)} ${f1(y - 13 * q)}L${f1(x + 9 * q)} ${f1(y + 5 * q)}H${f1(x - 11 * q)}Z`; }
  return <path d={s} fill="#ffffff" stroke={INK} strokeWidth={2.4} strokeLinejoin="miter" />;
}

/** rain is cut in white wedges with black ones among them, wind and dust are strokes of the brush, fog is a screen of dots */
export function weather(kind: string, frame: number, seed: number, k: number, on?: { seed: number; frame: number }): React.ReactNode | undefined {
  const node = air(kind, frame, seed, k), pg = on && pageNow(on.seed, on.frame); if (!node || !pg) return node;
  // on a page it rains in the live panel, never over the gutter
  return <g><clipPath id={`hcw${on.seed}`}><rect x={pg.live[0]} y={pg.live[1]} width={pg.live[2]} height={pg.live[3]} /></clipPath><g clipPath={`url(#hcw${on.seed})`}>{node}</g></g>;
}
function air(kind: string, frame: number, seed: number, k: number): React.ReactNode | undefined {
  const r = (i: number, q: string) => rand(seed * 31 + 7, `${q}${i}`), t = Math.floor(frame / 2) * 2;
  if (kind === "rain" || kind === "storm") {
    const n = Math.round((kind === "storm" ? 110 : 80) * clamp(k, 0.25, 1.4)); let w = "", b = "";
    for (let i = 0; i < n; i++) { const near = r(i, "z"), l = 90 + near * 150, v = 46 + near * 34, y = ((r(i, "y") * 2300 + t * v) % 2300) - 240, x = r(i, "x") * 1400 - 40 - (y / 1920) * 210, d = `M${f1(x)} ${f1(y)}L${f1(x - l * 0.13 - 2 - near * 4)} ${f1(y + l)}L${f1(x - l * 0.13 + 2 + near * 3)} ${f1(y + l)}Z`; if (i % 4) w += d; else b += d; }
    const bolt = kind === "storm" && t % 96 < 8; return <g>{bolt ? <><rect width={1080} height={1920} fill={t % 96 < 2 ? PAPER : "#ffe11a"} opacity={0.35} /><path transform={`translate(${f1(180 + rand(seed + Math.floor(t / 96), "bolt") * 600)} -20)`} d="M60 0L-40 330L30 320L-70 640L10 625L-60 980L150 540L62 552L170 270L88 282L170 0Z" fill="#ffe11a" stroke={INK} strokeWidth={11} strokeLinejoin="miter" /></> : null}<path d={b} fill={INK} /><path d={w} fill="#ffffff" /></g>;
  }
  if (kind === "snow") return <g fill="#ffffff" stroke={INK} strokeWidth={3}>{[...Array(Math.round(64 * clamp(k, 0.3, 1.3)))].map((_, i) => { const q = 5 + r(i, "r") ** 2 * 15, y = ((r(i, "y") * 2000 + t * (2 + q * 0.34)) % 2000) - 40; return <circle key={i} cx={f1(r(i, "x") * 1100 + Math.sin(t / 24 + i) * 20)} cy={f1(y)} r={f1(q)} />; })}</g>;
  // (it lies over the ground and hangs in the sky; the faces between stay clear)
  if (kind === "fog") return <g>{[[60, 760], [1330, 1800]].map(([a, b]) => <Dots key={a} box={{ x0: -20, y0: a, x1: 1100, y1: b }} gap={30} color="#eef0ff" tone={(x, y) => 0.86 * clamp(k, 0.3, 1.1) * Math.sin((Math.PI * (y - a)) / (b - a)) * (0.75 + 0.25 * Math.sin(x / 170 + y / 90))} />)}</g>;
  if (kind === "wind" || kind === "dust" || kind === "leaves") {
    let b = "", w = ""; for (let i = 0; i < 17; i++) { const l = 180 + r(i, "l") * 320, x = ((r(i, "x") * 1700 + t * (26 + r(i, "v") * 22)) % 1700) - 420, y = 180 + r(i, "y") * 1500, d = `M${f1(x)} ${f1(y)}Q${f1(x + l * 0.5)} ${f1(y - 26)} ${f1(x + l)} ${f1(y - 4)}Q${f1(x + l * 0.5)} ${f1(y - 14)} ${f1(x)} ${f1(y)}Z`; if (i % 3) w += d; else b += d; }
    return <g><path d={w} fill={kind === "dust" ? "#ffdf9a" : "#ffffff"} /><path d={b} fill={INK} />{kind === "wind" ? null : [...Array(20)].map((_, i) => { const x = ((r(i, "p") * 1400 + t * (9 + r(i, "q") * 9)) % 1400) - 140, y = ((r(i, "o") * 1900 + t * 5) % 1900) + Math.sin(t / 12 + i) * 26; return kind === "dust" ? <circle key={i} cx={f1(x)} cy={f1(y)} r={f1(4 + r(i, "r") * 7)} fill="#e6a65c" stroke={INK} strokeWidth={2.6} /> : <path key={i} transform={`translate(${f1(x)} ${f1(y)}) rotate(${(t * 7 + i * 40) % 360}) scale(${f1(0.8 + r(i, "r") * 0.6)})`} d="M-24 0Q0 -17 26 0Q0 17 -24 0Z" fill={["#ff8a1a", "#e4002b", "#7dc242"][i % 3]} stroke={INK} strokeWidth={4} />; })}</g>;
  }
  return undefined;
}
