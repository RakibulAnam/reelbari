import React from "react";
import { rand } from "../../seed";
import { H, W } from "../../catalog";
import type { ArtStyle } from "../common";
import { BONE, INK, blend, line, poster } from "./ink";
import { kick, pulse, show, swing, type Show } from "./show";

/**
 * What a film of 1930 lays before its picture: a hole of light in the black, eyes that look out of that black, the curtain of the
 * theatre and the band in its pit, dark grass that whips past the lens. None of it covers a face that speaks, a hand at work or a word:
 * every one of them asks first where the people are.
 */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u, ease = (u: number) => u * u * (3 - 2 * u);
const round = { strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** the black with a round hole in it: the edge is never quite true, as an iris of thin blades is not */
export function iris(x: number, y: number, r: number, g = 0, col = "#120c0a"): React.ReactNode {
  if (r > 1500) return null; const n = 14, q = Math.max(0, r), rough = Math.min(9, q * 0.03), pts = [...Array(n)].map((_, i) => { const a = (-i / n) * Math.PI * 2, k = q + rough * Math.sin(i * 2.4 + Math.floor(g / 3)); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
  const mid = (i: number) => { const a = pts[i % n], b = pts[(i + 1) % n]; return `${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`; }, hole = q < 2 ? "" : `M${mid(n - 1)}${pts.map((p, i) => `Q${f1(p[0])} ${f1(p[1])} ${mid(i)}`).join("")}Z`;
  return <g><path d={`M-40 -40H${W + 40}V${H + 40}H-40Z${hole}`} fill={col} fillRule="evenodd" />{hole ? <path d={hole} fill="none" stroke={col} strokeWidth={26} opacity={0.35} /> : null}</g>;
}
/** the round of light that holds these people: its middle and its radius */
export function ringOf(s: Show, pad = 1): { x: number; y: number; r: number } {
  const l = s.faces.filter((f) => f.r > 14); if (!l.length) return { x: W / 2, y: 940, r: 480 * pad };
  const x0 = Math.min(...l.map((f) => f.x - f.r * 1.9)), x1 = Math.max(...l.map((f) => f.x + f.r * 1.9)), y0 = Math.min(...l.map((f) => f.y - f.r * 2)), y1 = Math.max(...l.map((f) => Math.min(H - 60, f.y + f.r * 5.8)));
  return { x: clamp((x0 + x1) / 2, 200, 880), y: (y0 + y1) / 2, r: Math.max(430, Math.hypot(x1 - x0, y1 - y0) * 0.5) * pad };
}
/** eyes in the dark: two and two, they blink, and they look at the light */
const watchers = (s: Show, c: { x: number; y: number; r: number }): React.ReactNode => { const spots = [[130, 420], [930, 330], [90, 1500], [960, 1560], [300, 1700], [790, 220]] as const; return <g>{spots.map(([x, y], i) => { const far = Math.hypot(x - c.x, y - c.y) - c.r; if (far < 90 || (s.g + i * 47) % 110 < 6 || rand(s.seed, `w${i}`) < 0.25 || s.faces.some((f) => Math.hypot(f.x - x, f.y - y) < f.r * 2.4)) return null; const a = Math.atan2(c.y - y, c.x - x), k = 0.8 + rand(s.seed, `k${i}`) * 0.6; return <g key={i} transform={`translate(${x} ${f1(y + 4 * swing(i))}) scale(${f1(k)})`}>{[-17, 17].map((e) => <g key={e}><ellipse cx={e} rx={14} ry={21} fill="#f3e6c4" /><circle cx={f1(e + Math.cos(a) * 6)} cy={f1(Math.sin(a) * 9)} r={6.5} fill="#120c0a" /></g>)}</g>; })}</g>; };

/** the caption leaves before the hole shuts only where the stage can ask a style for it; until it can, the hole stays open on the last eye, so that no words are left on a black picture */
const SHUTS = true;
const closes = (s: Show) => (s.mood === "grief" || s.mood === "real" ? 48 : 34);
/** the words have been read by the time the hole is small */
export const mute = (): boolean => { const s = show(); return !!s.own?.end && s.dur >= 60 && s.dur - s.f < closes(s) * 0.45; };
/** the last picture closes round what matters most, waits a beat with one eye on it, and shuts. Quick for a joke, slow and whole for a sad one */
function closing(s: Show): React.ReactNode {
  const slow = s.mood === "grief" || s.mood === "real", len = closes(s), left = s.dur - s.f; if (!s.own?.end || left > len || s.dur < 60) return null;
  const c = ringOf(s), q = s.faces.find((f) => f.who === s.weeps) ?? s.lead, u = 1 - left / len, /* (those who laugh together are all in it) */ small = s.glee && !slow ? c.r * 0.86 : slow || !q ? c.r * 0.72 : Math.max(190, q.r * 1.9), x = slow || !q || s.glee ? c.x : mix(c.x, q.x, ease(clamp(u * 2))), y = slow || !q || s.glee ? c.y : mix(c.y, q.y, ease(clamp(u * 2)));
  const r = u < 0.42 ? mix(1300, small, 1 - (1 - u / 0.42) ** 3) : u < 0.84 ? small * (1 + (slow ? 0 : 0.05 * pulse(0, s))) : small * (1 - ((u - 0.84) / 0.16) ** 2);
  return iris(x, y, SHUTS ? (left <= 1 ? 0 : r) : u < 0.84 ? r : small * (1 - 0.3 * ((u - 0.84) / 0.16)), s.g);
}
function hole(s: Show): React.ReactNode {
  const p = s.pic; if (!p) return null; const c = ringOf(s, 1.04), opens = p.id === "hole-in-the-dark" && s.own?.open;
  // the film begins in the black: a small round light looks for them, finds them on the beat, and the black runs off to the sides
  if (p.lay === "hole" && opens && s.pic === s.own!.pics[0]) { const a = clamp(s.age / (s.talks ? 7 : Math.max(10, s.T * 0.9))), b = clamp((s.age - (s.talks ? 6 : s.long - 9)) / 8), find = 1 - (1 - a) ** 3, sway = (1 - find) * 230; return <g>{iris(c.x + Math.sin(a * 5) * sway, c.y - sway * 0.4, mix(110, c.r, find) + b ** 2 * 1300, s.g)}{b < 0.3 && s.alive ? watchers(s, c) : null}</g>; }
  if (p.lay === "hole" && !(s.own?.end && p.id === "iris-on-the-tail")) { /* (on a talk it only opens, within half a second: who listens to a head in the dark sees nothing of what it tells) */ const a = s.talks ? 1 : clamp(s.age / 8), b = clamp((s.age - (s.talks ? 5 : s.long - 7)) / (s.talks ? 9 : 6)); return <g>{iris(c.x, c.y, mix(1400, c.r, 1 - (1 - a) ** 3) + b ** 2 * 1300, s.g)}{a > 0.9 && b < 0.2 && s.alive && s.mood === "fear" ? watchers(s, c) : null}</g>; }
  return null;
}
/** the red curtain of the first picture: it goes up in three pulls and leaves its hem at the top */
function curtain(s: Show): React.ReactNode {
  const p = s.pic; if (!p || p.id !== "curtain-stage" || !s.own?.open || p !== s.own.pics[0] || s.mood === "real") return null;
  /* (the story is told from the first word: it is up within half a second and only its hem stays) */ const n = Math.min(3, s.age / Math.min(5, s.T * 0.5)), k = clamp((Math.floor(n) + (1 - (1 - (n % 1)) ** 3)) / 3), end = clamp((s.age - (s.long - 8)) / 8), red = poster("#c4432f"), shade = blend(red, INK, 0.4), y = mix(H * 0.7, 36, k) - end * 320; let folds = "", hem = "";
  for (let i = 0; i <= 9; i++) { const x = i * 120; folds += `M${x + 60} -40Q${f1(x + 60 + (540 - x) * 0.1 * k)} ${f1(y * 0.5)} ${x + 60} ${f1(y + 20)}`; } for (let i = 0; i < 9; i++) hem += `Q${i * 120 + 60} ${f1(y + 70 + 10 * swing(i % 2))} ${i * 120 + 120} ${f1(y)}`;
  return <g><path d={`M0 -40H${W}V${f1(y)}V-40H0ZM0 -40V${f1(y)}${hem}V-40Z`} fill={red} stroke={INK} strokeWidth={8} {...round} /><path d={folds} fill="none" stroke={shade} strokeWidth={30} opacity={0.5} strokeLinecap="round" /><path d={`M0 ${f1(y)}${hem}`} {...line(13, poster("#e3ad3b"))} /></g>;
}
/** the pit before the stage: a bass, a horn, a drum and the one who leads, black against the light, on the beat */
function band(s: Show): React.ReactNode {
  const on = s.pic?.lay === "band" || (s.pic?.id === "curtain-stage" && s.own?.open); /* (nobody fiddles while somebody runs, drowns or is afraid) */ if (!on || s.mood !== "glad" || /^(?:chase|flood|fight|fear)$/.test(s.is) || s.feet > 1640) return null;
  const inn = 1 - (1 - clamp(s.age / 10)) ** 3, y = H + 30 + (1 - inn) * 260, b = (i: number) => 16 * pulse(i % 2 ? 0.5 : 0, s) - 8, k = clamp((H - 40 - s.feet) / 250, 0.62, 1), ink = "#17100d", w = swing(0, s);
  const head = (x: number, i: number, r = 40) => <g transform={`translate(${x} ${f1(b(i))})`}><path d={`M${-r * 2} 40C${-r * 1.9} -50 ${-r * 0.8} -62 ${-r * 0.5} -78A${r} ${r * 1.12} 0 1 1 ${r * 0.5} -78C${r * 0.8} -62 ${r * 1.9} -50 ${r * 2} 40Z`} fill={ink} /></g>;
  return <g transform={`translate(540 ${f1(y)}) scale(${k.toFixed(3)}) translate(-540 0)`}>
    <path d="M-300 60V-26Q540 -58 1380 -26V60Z" fill={ink} />
    {head(150, 0)}<g transform={`translate(262 ${f1(b(0) - 30)}) rotate(${f1(8 + 3 * w)})`}><path d="M-8 -190H8V-120C46 -118 40 -76 30 -64C62 -44 58 50 0 50C-58 50 -62 -44 -30 -64C-40 -76 -46 -118 -8 -120Z" fill={ink} /><path d={`M-70 ${f1(-20 + 26 * w)}L66 ${f1(-34 - 20 * w)}`} {...line(6, ink)} /></g>
    {head(470, 1, 36)}<path d={`M500 ${f1(-66 + b(1))}L610 ${f1(-128 + b(1) - 26 * pulse(0, s))}L636 ${f1(-168 + b(1) - 26 * pulse(0, s))}L664 ${f1(-104 + b(1) - 26 * pulse(0, s))}L620 ${f1(-112 + b(1) - 26 * pulse(0, s))}L506 ${f1(-50 + b(1))}Z`} fill={ink} stroke={ink} strokeWidth={8} {...round} />
    {head(800, 0, 42)}<g transform={`translate(930 ${f1(-34 + b(1))})`}><circle r={62} fill={ink} /><circle r={48} fill="#3a2a20" /></g><path d={`M838 -40L${f1(900 + 26 * w)} ${f1(-120 + 40 * pulse(0, s))}M850 -30L${f1(930 - 26 * w)} ${f1(-120 + 40 * pulse(0.5, s))}`} {...line(12, ink)} />
    {/* what they play goes up in notes, beside the picture and not over it */}
    {[0, 1, 2].map((i) => { const u = ((s.g / s.T + i * 1.3) % 4) / 4, x = [70, 1010, 60][i] + 22 * Math.sin(u * 9 + i), yy = -180 - u * 620; return <g key={i} transform={`translate(${f1(x)} ${f1(yy)}) scale(${f1(Math.min(1, u * 6))})`} opacity={clamp((1 - u) * 4)}><ellipse rx={17} ry={13} transform="rotate(-20)" fill={ink} stroke={BONE} strokeWidth={3} /><path d="M15 -6V-66Q34 -58 36 -36" fill="none" stroke={ink} strokeWidth={7} strokeLinecap="round" /></g>; })}
  </g>;
}
/** what stands at the kerb of a town: hydrants and bollards, black before the lens */
function posts(s: Show): React.ReactNode {
  const top = Math.max(s.feet + 70, 1660), room = H - top; if (room < 90) return null; const gap = 640, n = 4, off = s.g * s.run * 2.1, ink = s.night ? "#0d0f18" : "#2a1b13";
  return <g>{[...Array(n)].map((_, i) => { const x = ((((i * gap - off) % (gap * n)) + gap * n) % (gap * n)) - gap * 0.5, h = Math.min(room, 190); return <path key={i} d={i % 2 ? `M${f1(x - 42)} ${H + 20}V${f1(H - h * 0.55)}H${f1(x - 60)}V${f1(H - h * 0.72)}H${f1(x - 40)}Q${f1(x - 38)} ${f1(H - h)} ${f1(x)} ${f1(H - h - 12)}Q${f1(x + 38)} ${f1(H - h)} ${f1(x + 40)} ${f1(H - h * 0.72)}H${f1(x + 60)}V${f1(H - h * 0.55)}H${f1(x + 42)}V${H + 20}Z` : `M${f1(x - 26)} ${H + 20}V${f1(H - h * 0.8)}Q${f1(x)} ${f1(H - h * 1.05)} ${f1(x + 26)} ${f1(H - h * 0.8)}V${H + 20}Z`} fill={ink} {...round} />; })}</g>;
}
/** the ground right before the lens on a run: dark tufts and stones that go past twice as fast as the road */
function rushes(s: Show): React.ReactNode {
  if (!s.run || s.inside) return null; if (s.paved) return posts(s); const top = Math.max(s.feet + 70, 1660), room = H - top; if (room < 90) return null; const gap = 330, off = (s.g * s.run * 2.1) % (gap * 7), ink = s.night ? "#0d0f18" : "#2a1b13";
  return <g>{[...Array(7)].map((_, i) => { const x = ((((i * gap - off) % (gap * 7)) + gap * 7) % (gap * 7)) - gap, h = Math.min(room, 110 + rand(i, "rh") * 130), lean = -s.run * 1.6; return rand(i, "rk") < 0.3 ? <path key={i} d={`M${f1(x - 90)} ${H + 20}C${f1(x - 80)} ${f1(H - h * 0.7)} ${f1(x + 60)} ${f1(H - h * 0.7)} ${f1(x + 90)} ${H + 20}Z`} fill={ink} /> : <path key={i} d={[-2, -1, 0, 1, 2].map((j) => `M${f1(x + j * 26 - 16)} ${H + 20}Q${f1(x + j * 34)} ${f1(H - h * 0.5)} ${f1(x + j * 46 + lean)} ${f1(H - h * (1 - Math.abs(j) * 0.18))}Q${f1(x + j * 34 + 22)} ${f1(H - h * 0.4)} ${f1(x + j * 26 + 18)} ${H + 20}Z`).join("")} fill={ink} />; })}</g>;
}
/** short strokes round a head that has just seen it */
function jolt(s: Show): React.ReactNode { const q = s.lead; if (!q || (s.mood !== "glad" && !/^(?:chase|fear)$/.test(s.is)) || !/^(?:head-pops|sun-looks|knees-knock|houses-hop|long-arm)$/.test(s.pic?.gag?.what ?? "") || s.hit < 4 || s.hit > 15 || q.r < 20 || s.mood === "grief" || s.mood === "real") return null; const u = (s.hit - 4) / 11, d = [...Array(9)].map((_, i) => { const a = Math.PI * (1.08 + (i / 8) * 0.84), r0 = q.r * (1.7 + u * 0.7), l = q.r * (0.5 - 0.35 * u) * (i % 2 ? 0.7 : 1); return `M${f1(q.x + Math.cos(a) * r0)} ${f1(q.y + Math.sin(a) * r0)}L${f1(q.x + Math.cos(a) * (r0 + l))} ${f1(q.y + Math.sin(a) * (r0 + l))}`; }).join(""); return <g><path d={d} {...line(Math.max(9, q.r * 0.16), BONE)} /><path d={d} {...line(Math.max(5, q.r * 0.085))} /></g>; }
/** a small round bird that belongs to nobody: it looks in at the edge of the film, looks again, and then falls into the picture with its hat in the air */
function bird(s: Show): React.ReactNode {
  if (s.pic?.gag?.what !== "edge-bird" || s.step < 0 || s.mood !== "glad") return null; const k = Math.max(0, kick(s)), free = (x: number, y: number) => s.faces.every((q) => Math.hypot(q.x - x, q.y - y) > q.r * 1.6 + 190), y0 = [1250, 1040, 720, 480].find((y) => free(980, y)), y1 = y0 === undefined ? [1250, 1040, 720, 480].find((y) => free(100, y)) : undefined, y = y0 ?? y1; if (y === undefined) return null;
  const side = y0 === undefined ? -1 : 1, x = side > 0 ? W + 130 - 300 * k : 300 * k - 130, big = s.step === 2, flap = big ? 26 * Math.sin(s.g * 1.6) : 0, teal = poster("#4f8f88"), w = 7;
  return <g transform={`translate(${f1(x)} ${f1(y)}) scale(${-side} 1) rotate(${f1(big ? 10 - 8 * k : 6)})`}><path d={`M-40 30Q-120 ${f1(20 - flap)} -128 ${f1(-34 - flap)}Q-84 -34 -34 -6Z`} fill={blend(teal, INK, 0.2)} stroke={INK} strokeWidth={w} {...round} /><path d="M-86 6C-86 -62 -38 -96 14 -96C66 -96 92 -56 92 -6C92 56 46 92 -4 92C-54 92 -86 58 -86 6Z" fill={teal} stroke={INK} strokeWidth={w} /><path d="M-40 60C-20 20 50 14 74 40C56 74 24 90 -4 90C-20 88 -34 76 -40 60Z" fill={BONE} />
    {[14, 58].map((e) => <g key={e}><ellipse cx={e} cy={-30} rx={21} ry={f1(big ? 36 : 29)} fill={BONE} stroke={INK} strokeWidth={5} /><path d={`M${e + 4} -26L${e + 14} -44A12 18 0 1 0 ${e + 16} -24Z`} fill={INK} /></g>)}<path d={`M78 0L132 ${big ? -10 : 8}L82 18Z`} fill={poster("#e3ad3b")} stroke={INK} strokeWidth={5} {...round} />{big ? <path d="M80 20L122 36L74 34Z" fill={poster("#d9782f")} stroke={INK} strokeWidth={5} {...round} /> : null}
    <g transform={`translate(20 ${f1(-94 - (big ? 90 * k : 0))}) rotate(${f1(-8 + (big ? 40 * k : 0))})`}><path d="M-36 0C-36 -50 36 -50 36 0Z" fill={INK} /><path d="M-54 2H54" {...line(11)} /><path d="M-35 -9H35" {...line(8, poster("#c4432f"))} /></g></g>;
}
/** stars round the head of whoever has had the worst of it: one, two, and then a whole ring of them */
function stars(s: Show): React.ReactNode { const q = s.lead; if (s.pic?.gag?.what !== "stars" || s.step < 0 || !q || q.r < 20 || s.mood === "grief" || s.mood === "real") return null; const n = [1, 2, 5][s.step], r = q.r * 0.24 * Math.min(1, (s.since + 2) / 5), gold = poster("#e3ad3b"); return <g>{[...Array(n)].map((_, i) => { const a = s.g * 0.16 + (i / n) * Math.PI * 2; return <path key={i} transform={`translate(${f1(q.x + Math.cos(a) * q.r * 1.5)} ${f1(q.y - q.r * 1.25 + Math.sin(a) * q.r * 0.34)}) rotate(${f1(s.g * 5)}) scale(${f1(r)})`} d="M0 -1L0.28 -0.36L0.95 -0.31L0.45 0.14L0.59 0.81L0 0.46L-0.59 0.81L-0.45 0.14L-0.95 -0.31L-0.28 -0.36Z" fill={gold} stroke={INK} strokeWidth={0.2} strokeLinejoin="round" />; })}</g>; }
export const frame: NonNullable<ArtStyle["frame"]> = () => { const s = show(); return <>{rushes(s)}{jolt(s)}{stars(s)}{bird(s)}{band(s)}{curtain(s)}{hole(s)}{closing(s)}</>; };
