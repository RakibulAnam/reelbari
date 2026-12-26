import React from "react";
import type { RetroOwn } from "../../../lib/looks/direction/own/retro3d";
import { FONT_STACK } from "../../fonts";
import type { ArtStyle } from "../../stage/styles/common";

/**
 * What lies over the picture as his director wants it: the name of a place one has just come into, the marks that lock on to
 * somebody, the frame of the second camera. Everything in whole dots of six, none of it on a face, none of it under words.
 */
const D = 6, d = (v: number) => Math.round(v / D) * D, step = (u: number, n: number) => Math.floor(Math.max(0, Math.min(1, u)) * n) / n;
/** a wedge that points down, in rows of dots */
const wedge = (n: number) => Array.from({ length: n }, (_, i) => `M${-(n - i) * D} ${i * D}h${(n - i) * 2 * D}v${D}h${-(n - i) * 2 * D}Z`).join("");
const Mark: React.FC<{ x: number; y: number; turn: number; n: number }> = ({ x, y, turn, n }) => <g transform={`translate(${d(x)} ${d(y)}) rotate(${turn})`} shapeRendering="crispEdges"><path d={wedge(n + 2)} transform={`translate(0 ${-D})`} fill="#0b0e2a" /><path d={wedge(n)} fill="#ffcf3a" /><path d={wedge(Math.max(1, n - 3))} transform={`translate(0 ${D})`} fill="#fff3b8" /></g>;
export const over: NonNullable<ArtStyle["frame"]> = (_dark, more) => {
  const own = more?.own as RetroOwn | undefined; if (!more || !own) return null; const sec = more.frame / 30, out: React.ReactNode[] = [];
  const a = own.area; if (a && sec < 3) {
    // it comes in letter by letter from the dark side of a line, stands, and is gone in three steps
    const Y = a.low ? 1500 : 114, on = step(sec / 0.4, 6), off = 1 - step((sec - 2.6) / 0.35, 3), w = d(Math.max(300, Math.min(760, a.name.length * 33 + 70)));
    out.push(<g key="area" opacity={off} transform={`translate(${d(-80 * (1 - on))} 0)`} shapeRendering="crispEdges"><path d={`M0 ${Y}h${w * on}v${a.time ? 138 : 90}h${-w * on}Z`} fill="#0b0e2a" opacity={0.82} /><path d={`M0 ${Y}h${D * 2}v${a.time ? 138 : 90}h${-D * 2}Z`} fill="#ffcf3a" /><path d={`M0 ${Y + (a.time ? 132 : 84)}h${w * on}v${D}h${-w * on}Z`} fill="#7f8ad6" />
      {on >= 1 ? <><text x={48} y={Y + 62} fontFamily={FONT_STACK} fontWeight={700} fontSize={50} fill="#ffffff">{a.name}</text>{a.time ? <text x={48} y={Y + 114} fontFamily={FONT_STACK} fontWeight={600} fontSize={36} fill="#c5cbff">{a.time}</text> : null}</> : null}</g>);
  }
  for (const l of own.lock ?? []) {
    const f = more.faces.find((q) => q.who === l.who), age = sec - l.at; /* (whoever stands behind a nearer body is not marked: the marks would lie on the wrong one) */ if (!f || more.faces.some((q) => q !== f && q.r > f.r * 1.12 && Math.abs(q.x - f.x) < q.r * 2.4 && f.y > q.y - q.r * 1.5 && f.y < q.y + q.r * 13) || age < 0 || age > l.for || f.r < 13 || f.r > 120 || f.x < 70 || f.x > 1010) continue;
    // from wide to tight in four steps, then it breathes
    const k = 1 + 1.5 * (1 - step(age / 0.32, 4)) + 0.07 * (Math.floor(age * 6) % 2), n = Math.max(4, Math.min(9, Math.round(f.r / 9))), r = Math.max(f.r, 26);
    out.push(<g key={`lock${l.who}${l.at}`}><Mark x={f.x} y={f.y - r * 1.75 * k - n * D} turn={0} n={n} /><Mark x={f.x - r * 2.9 * k} y={f.y + r * 2.7} turn={-90} n={n} /><Mark x={f.x + r * 2.9 * k} y={f.y + r * 2.7} turn={90} n={n} /></g>);
  }
  const cam = own.spots.find((q) => q.stamp && q.at !== undefined && sec >= q.at && sec < q.at + (q.for ?? 9)); if (cam) {
    const c = "#e8f0ff", L = 78, blink = Math.floor((sec - cam.at!) * 2) % 2 === 0;
    out.push(<g key="cam" shapeRendering="crispEdges" fill={c}>{([[42, 54, 1, 1], [1038, 54, -1, 1], [42, 1866, 1, -1], [1038, 1866, -1, -1]] as const).map(([x, y, sx, sy]) => <path key={`${x}${y}`} transform={`translate(${x} ${y}) scale(${sx} ${sy})`} d={`M0 0h${L}v${D}h${D - L}v${L - D}h${-D}Z`} />)}<text x={66} y={1836} fontFamily="ui-monospace, Menlo, Consolas, monospace" fontWeight={700} fontSize={36}>{cam.stamp}</text>{blink ? <path d="M966 1812h24v24h-24Z" fill="#ff4a3a" /> : null}</g>);
    out.push(<g key="scan" fill="#081024" opacity={0.13}>{Array.from({ length: 80 }, (_, i) => <rect key={i} x={0} y={i * 24} width={1080} height={6} />)}</g>);
  }
  return out.length ? <>{out}</> : null;
};

// ───────────── the ways into the next picture ─────────────
const W = 1080, H = 1920, P = 1500, /** how far the leaves stay open */ GAP = 0.6;
/** a door leaf hinged on one side, `a` 0 shut .. 1 wide open: worked out by hand, every renderer can draw it */
const Leaf: React.FC<{ side: 1 | -1; a: number; away: boolean }> = ({ side, a, away }) => {
  const t = (a * Math.PI) / 2.05, x0 = side < 0 ? 0 : W, pt = (u: number, y: number) => { const X = u * (W / 2 + 4) * Math.cos(t), Z = u * (W / 2) * Math.sin(t) * (away ? 1 : -0.6), k = P / (P + Z), px = x0 - side * X; return [W / 2 + (px - W / 2) * k, H / 2 + (y - H / 2) * k] as const; }, quad = (u0: number, u1: number, y0: number, y1: number) => [pt(u0, y0), pt(u1, y0), pt(u1, y1), pt(u0, y1)].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "), dim = 1 - a * 0.6, tone = (c: [number, number, number]) => `rgb(${c.map((v) => Math.round(v * dim)).join()})`;
  return <g shapeRendering="crispEdges"><polygon points={quad(0, 1, -90, H + 90)} fill={tone([58, 34, 26])} />{[0, 1, 2, 3].map((i) => <polygon key={i} points={quad(i / 4 + 0.012, (i + 1) / 4 - 0.012, -90, H + 90)} fill={tone(i % 2 ? [122, 74, 44] : [108, 64, 40])} />)}
    {[[250, 330], [900, 980], [1560, 1640]].map(([y0, y1]) => <React.Fragment key={y0}><polygon points={quad(0, 1, y0, y1)} fill={tone([74, 80, 92])} /><polygon points={quad(0, 1, y0, y0 + 14)} fill={tone([128, 136, 150])} />{[0.1, 0.36, 0.64, 0.9].map((u) => <polygon key={u} points={quad(u - 0.014, u + 0.014, y0 + 32, y0 + 48)} fill={tone([190, 198, 208])} />)}</React.Fragment>)}
    <polygon points={quad(0.84, 0.92, 1040, 1230)} fill={tone([214, 168, 72])} /><polygon points={quad(0.855, 0.875, 1060, 1210)} fill={tone([255, 226, 140])} /></g>;
};
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k }) => {
  const full: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
  // the light under a door, and somebody's two feet go by before it: never a plain black picture, which looks like a fault
  if (id === "retro_steps") { const x = half === "out" ? 190 + k * 330 : 540 + k * 330, n = Math.floor(k * 2); return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={full} shapeRendering="crispEdges"><rect width={W} height={H} fill="#0a0810" /><rect x={96} y={300} width={888} height={890} fill="#120e18" /><rect x={96} y={1190} width={888} height={34} fill="#ffc470" /><polygon points="96,1224 984,1224 1080,1560 0,1560" fill="#6a4426" /><polygon points="160,1224 920,1224 980,1400 100,1400" fill="#93602f" />{[0, 1].map((i) => <polygon key={i} points={`${x + i * 120},1190 ${x + 76 + i * 120},1190 ${x + 96 + i * 124},${i === n ? 1470 : 1540} ${x - 20 + i * 116},${i === n ? 1470 : 1540}`} fill="#0d0a12" />)}</svg>; }
  if (id !== "retro_door") return null; const out = half === "out";
  // it falls to before the lens, all at once, but never quite shut: through the gap one sees who is there, and then it opens away from us on another place
  const u = out ? 1 - Math.min(1, (k * 1.12) ** 2) : Math.max(0, (k - 0.16) / 0.84), a = GAP + (1 - GAP) * u * u * (3 - 2 * u), veil = (1 - a) * 0.5;
  return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={full}>{veil > 0.01 ? <rect width={W} height={H} fill="#05040a" opacity={veil} /> : null}<Leaf side={-1} a={a} away={!out} /><Leaf side={1} a={a} away={!out} /></svg>;
};
