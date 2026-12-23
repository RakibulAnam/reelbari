import React, { useLayoutEffect, useRef } from "react";
import { FONT_STACK } from "../../fonts";
import { KIND, LIFE, MIN, SYMBOL, comicWordSpots, wordOf, type MarksProps } from "../../stage/comic";
import { comicPen, symbolArt } from "../../stage/emote";
import { rand } from "../../stage/seed";

/**
 * Hits, dust, dashes and sound words as slabs of clay. Each piece is pressed out once: its outline becomes a rounded relief
 * with finger marks, lit from the upper left like the set, and is kept as a small picture; a frame only lays those down.
 */
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), PEN = comicPen("flat", false, true), Q = 0.75, PAD = 26, RES = 0.75;
type Ctx = CanvasRenderingContext2D;
/** one layer of clay: its colour, how round its edge is, and its outline drawn in black */
type Layer = { color: string; round: number; draw: (c: Ctx) => void };
const canvasOf = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const bump = (x: number, y: number) => Math.sin(x * 0.21 + Math.sin(y * 0.13) * 2.1) * Math.sin(y * 0.17 + Math.sin(x * 0.09) * 1.7) * 0.6 + Math.sin(x * 0.53 + y * 0.31) * 0.16 + Math.sin(Math.hypot(x - 60, y - 34) * 0.95) * 0.1;
/** softens a mask in place, twice, which is near enough to a round blur */
const soften = (a: Float32Array, w: number, h: number, r: number) => { const t = new Float32Array(a.length), n = 2 * r + 1; for (let p = 0; p < 2; p++) { for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { s += x + r < w ? a[y * w + x + r] : 0; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1]; if (x >= 0) t[y * w + x] = s / n; } } for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { s += y + r < h ? t[(y + r) * w + x] : 0; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) a[y * w + x] = s / n; } } } return a; };
const made = new Map<string, HTMLCanvasElement>();
/** the finished piece, w x h px round its middle */
function piece(key: string, w: number, h: number, layers: () => Layer[]): HTMLCanvasElement {
  const had = made.get(key); if (had) return had; const W = Math.ceil((w + PAD * 2) * Q), H = Math.ceil((h + PAD * 2) * Q), out = canvasOf(W, H), octx = out.getContext("2d")!;
  layers().forEach((l, li) => {
    const c = canvasOf(W, H), x = c.getContext("2d", { willReadFrequently: true })!; x.setTransform(Q, 0, 0, Q, W / 2, H / 2); x.fillStyle = x.strokeStyle = "#000"; x.lineJoin = x.lineCap = "round"; l.draw(x); const im = x.getImageData(0, 0, W, H), d = im.data, a = new Float32Array(W * H); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
    const e = soften(a.slice(), W, H, Math.max(1, Math.round(l.round * Q * 0.5))), g = soften(a.slice(), W, H, Math.max(1, Math.round(l.round * Q))), [r0, g0, b0] = rgb(l.color), hgt = new Float32Array(W * H); for (let i = 0; i < hgt.length; i++) hgt[i] = (e[i] + g[i]) * l.round * 0.42 + bump((i % W) / Q, Math.floor(i / W) / Q) * 0.7;
    for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) { const i = y * W + q; if (!d[i * 4 + 3]) continue; const dx = hgt[i + (q < W - 1 ? 1 : 0)] - hgt[i - (q ? 1 : 0)], dy = hgt[y < H - 1 ? i + W : i] - hgt[y ? i - W : i], n = 1 / Math.hypot(dx, dy, 1.7), lit = 0.5 + 0.86 * Math.max(0, (dx * 0.42 + dy * 0.62 + 1.7 * 0.66) * n), shine = Math.max(0, lit - 1.12) * 170; d[i * 4] = Math.min(255, r0 * lit + shine); d[i * 4 + 1] = Math.min(255, g0 * lit + shine); d[i * 4 + 2] = Math.min(255, b0 * lit + shine); }
    x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(im, 0, 0);
    // what lies on top throws a soft shadow on what is under it
    octx.save(); octx.shadowColor = "rgba(50,18,8,.55)"; octx.shadowBlur = (li ? 4 : 9) * Q; octx.shadowOffsetX = (li ? 3 : 7) * Q; octx.shadowOffsetY = (li ? 5 : 11) * Q; octx.drawImage(c, 0, 0); octx.restore();
  });
  if (made.size > 80) made.clear(); made.set(key, out); return out;
}
const star = (c: Ctx, n: number, rx: number, ry: number, low: number, rot: number, seed: number) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 + rot, k = (i % 2 ? low : 1) * (0.9 + 0.16 * rand(seed, `p${i}`)); c[i ? "lineTo" : "moveTo"](Math.cos(a) * rx * k, Math.sin(a) * ry * k); } c.closePath(); c.fill(); c.lineWidth = 9; c.stroke(); };
const HIT = () => piece("hit", 240, 240, () => [{ color: "#f0b52a", round: 13, draw: (c) => star(c, 9, 104, 104, 0.52, 0.2, 3) }, { color: "#e2532f", round: 10, draw: (c) => star(c, 8, 54, 54, 0.6, 0.5, 5) }, { color: "#fff0c4", round: 8, draw: (c) => { c.beginPath(); c.ellipse(0, 0, 17, 15, 0, 0, 7); c.fill(); } }]);
const BALL = (i: number, wet?: boolean) => piece(`ball${i}${!!wet}`, 92, 92, () => [{ color: (wet ? ["#8c6a48", "#a9c6d8", "#7a5a3c"] : ["#e0c79c", "#cfb184", "#ecd9b6"])[i % 3], round: 30, draw: (c) => { c.beginPath(); c.ellipse(0, 0, 41, 36 + (i % 2) * 4, i, 0, 7); c.fill(); } }]);
const ROLL = (i: number) => piece(`roll${i}`, 210, 20, () => [{ color: i % 2 ? "#fff1d2" : "#f3d79a", round: 9, draw: (c) => { c.lineWidth = 13; c.beginPath(); c.moveTo(-96, 0); c.quadraticCurveTo(0, i % 2 ? 5 : -5, 96, 0); c.stroke(); } }]);
const WORD = (text: string, w: number, hot: boolean, ready: boolean) => piece(`w|${text}|${hot}|${ready}`, w * 1.3, 210, () => {
  const letters = (c: Ctx, more: number) => { c.font = `800 88px ${FONT_STACK}`; c.textAlign = "center"; c.fillText(text, 0, 30); if (more) { c.lineWidth = more; c.strokeText(text, 0, 30); } };
  return [{ color: hot ? "#cf3f2a" : "#3c7f86", round: 15, draw: (c) => star(c, 13, w * 0.6, 88, 0.76, 0.1, text.length + 3) }, { color: hot ? "#7c2217" : "#1f4b52", round: 6, draw: (c) => letters(c, 20) }, { color: "#ffd445", round: 7, draw: (c) => letters(c, 5) }];
});

export const Marks: React.FC<MarksProps> = ({ contacts, frame, dur, fps = 30, seed, place, lang, quiet, W = 1080, H = 1920, wet, avoid = [] }) => {
  const ref = useRef<HTMLCanvasElement>(null), sp = fps / 30, signs: React.ReactNode[] = [], lay: ((c: Ctx) => void)[] = [];
  if (!quiet && contacts.length) {
    const spot = comicWordSpots(contacts, dur, fps, seed, place, lang, W, H, avoid);
    const put = (p: () => HTMLCanvasElement, x: number, y: number, sx: number, sy = sx, rot = 0) => lay.push((c) => { const im = p(), w = im.width / Q, h = im.height / Q; c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); });
    contacts.forEach((c, i) => {
      const draw = KIND[c.kind]; if (c.walk || !draw || c.strength < (MIN[c.kind] ?? 0)) return;
      // moved by hand twelve times a second, like everything here
      const raw = (frame - (c.f !== undefined ? c.f : clamp(c.t) * dur)) / sp, age = Math.floor(raw / 2.5) * 2.5; if (raw < 0 || raw > Math.max(...Object.values(LIFE))) return;
      const word = wordOf(c, dur, sp, lang), at = place(c.at, draw); if (!at) return; const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8), sd = (s: string) => rand(seed + i, s);
      if (draw === "impact" && raw <= LIFE.impact) { const u = age / LIFE.impact, s = age < 2 ? 0.55 : u > 0.72 ? 0.5 : u > 0.5 ? 0.85 : 1.08; put(HIT, at.x, at.y, k * s, k * s, sd("r") * 3 + (age > 4 ? 0.12 : 0)); }
      // balls of dust roll out and are pinched smaller, never see-through
      if (draw === "dust" && raw <= LIFE.dust) { const u = clamp(age / LIFE.dust); for (let j = 0; j < (wet ? 8 : 6); j++) { const n = Math.floor(j / 2), s = j % 2 ? 1 : -1, a = sd(`a${j}`), r = (0.52 + n * 0.12 + a * 0.2) * k * (wet ? 0.45 : 1) * (u < 0.15 ? 0.6 : 1.05 - u * 0.95); if (r > 0.05) put(() => BALL(j, wet), at.x + s * (30 + n * 42 + a * 18) * k * (0.5 + u * 0.9), at.y - (wet ? (60 + a * 60) * 4 * u * (1 - u) + 6 : 12 + u * 30 + n * 5) * k, r, r, a * 6); } }
      if (draw === "speed" && raw <= LIFE.speed) { const u = age / LIFE.speed, a = Math.atan2(c.dir?.y ?? 0, c.dir?.x ?? 1); for (let j = 0; j < 4; j++) { const l = (0.55 + sd(`l${j}`) * 0.4) * k * (1 - u * 0.8), b = -(120 + sd(`b${j}`) * 50 + u * 60) * k, y = (j - 1.5) * 42 * k; if (l > 0.12) put(() => ROLL(j), at.x + Math.cos(a) * b - Math.sin(a) * y, at.y + Math.sin(a) * b + Math.cos(a) * y, l, k * 0.9, a); } }
      if (draw === "symbol" && raw <= LIFE.symbol) { const art = symbolArt(SYMBOL[c.kind] ?? c.kind, PEN, age); if (art) signs.push(<g key={i} transform={`translate(${Math.round(at.x)} ${Math.round(at.y)}) scale(${(clamp(age / 5, 0.2) * k).toFixed(2)})`}>{art}</g>); }
      const s = word && raw <= LIFE.word ? spot(i) : null;
      if (word && s) { const w = Math.max(130, word.text.length * 92 * (lang === "en" ? 0.34 : 0.3)) + 30, q = k * (age < 2 ? 0.6 : age < 5 ? 1.1 : raw > LIFE.word - 3 ? 0.6 : 1); put(() => WORD(word.text, w, draw !== "dust", typeof document === "undefined" || document.fonts.check(`800 88px ${FONT_STACK}`)), s.x, s.y, q, q, (sd("tilt") - 0.5) * 0.16 + (age % 5 ? 0.012 : 0)); }
    });
  }
  useLayoutEffect(() => { const c = ref.current?.getContext("2d"); if (!c) return; c.setTransform(RES, 0, 0, RES, 0, 0); c.clearRect(0, 0, W, H); lay.forEach((f) => f(c)); });
  return <>{lay.length ? <canvas ref={ref} width={W * RES} height={H * RES} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} /> : null}{signs.length ? <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>{signs}</svg> : null}</>;
};
