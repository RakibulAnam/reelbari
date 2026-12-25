import React from "react";
import type { P2 } from "../../../recipe";
import type { WorldFull } from "../../../world";
import { floodAt, isFlood, runOf, wayOf } from "../../../world/force";
import { breakerAt, breakerLine, TIP } from "../../../world/surface";
import type { Force, WorldSurface } from "../../../world/types";
import { fromMetres } from "../../room";
import type { MatterProps } from "../common";
import { driftAt, matter as plain } from "../matter";
import { sewShape } from "./sew";
import { GOLD, INDIGO, INK, RED, Row, along, threadOf } from "./thread";
import { Page } from "./world";

/**
 * Water on a quilt is rows of long stitches that lie along the wave, dark and pale by turns, with curls along its top. A flood comes
 * as one great curl that stands over everybody, sewn as large as the fear of it; whoever is in the water stands behind its rows.
 * Fire, dust and blasts are the common shapes with a back stitch round them.
 */
const W = 1080, H = 1920, f1 = (v: number) => (Math.round(v * 10) / 10).toString(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
type Dye = { body: string; rows: [string, string, string]; foam: string };
const CLEAR: Dye = { body: "#3f6fa0", rows: ["#4f8fb0", "#2f4a86", "#86b6c4"], foam: "#fffaf0" }, MUD: Dye = { body: "#5c6470", rows: ["#8d7352", "#44506a", "#a98f68"], foam: "#f4ead2" };
const LINE = "20 5";

/** rows of thread under a line that gives the top of the water for every x of the picture */
function rows(top: (x: number) => number | null, c: Dye, sec: number, dir: number, o: { gap: number; amp: number; curls: boolean; key: string }): React.ReactNode {
  const step = 54, xs = Array.from({ length: 23 }, (_, i) => -54 + i * step), ys = xs.map(top), on = xs.flatMap((x, i) => (ys[i] === null ? [] : [{ x, y: ys[i]! }])); if (on.length < 2) return null;
  const wavy = (x: number, i: number) => Math.sin(x / 74 + i * 1.9 - dir * sec * 1.5) * o.amp, d = ["", "", ""], lowest = Math.min(...on.map((p) => p.y));
  const smooth = (l: P2[]) => { let s = `M${f1(l[0][0])} ${f1(l[0][1])}`; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; s += `Q${f1(a[0])} ${f1(a[1])} ${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`; } return `${s}L${f1(l[l.length - 1][0])} ${f1(l[l.length - 1][1])}`; };
  // where the water ends inside the picture it has a round nose that runs ahead below: each row reaches a little farther than the one above it
  const l0 = on[0], l1 = on[on.length - 1], ends = [l0.x > 0, l1.x < W], out = (y: number, top: number) => 150 * Math.sqrt(clamp((y - top) / 420)), nose = (l: P2[]): P2[] => { const a = l[0], b = l[l.length - 1]; return [...(ends[0] ? [[a[0] - out(a[1], l0.y), a[1]] as P2] : []), ...l, ...(ends[1] ? [[b[0] + out(b[1], l1.y), b[1]] as P2] : [])]; };
  const side = (p: { x: number; y: number }, s: number, up: boolean) => { const l = Array.from({ length: 9 }, (_, i) => { const y = p.y + (i / 8) * 440; return `${f1(p.x + s * out(y, p.y))} ${f1(y)}`; }); return (up ? l.reverse() : l).join("L"); };
  const edge = on.map((p): P2 => [p.x, p.y + wavy(p.x, 0)]), line = smooth(edge), n = Math.min(40, Math.ceil((H - lowest) / o.gap));
  for (let i = 0; i < n; i++) d[i % 3] += smooth(nose(on.map((p): P2 => [p.x, p.y + (i + 0.62) * o.gap + wavy(p.x, i * 0.35) * (1 - i / (n + 6))])));
  let curl = ""; if (o.curls) { const P = 118, off = (((dir * sec * 46) % P) + P) % P; for (let x = -P + off; x < W + P; x += P) { const i = xs.findIndex((q) => q > x); if (i < 1 || ys[i] === null || ys[i - 1] === null) continue; const y = ys[i - 1]! + (ys[i]! - ys[i - 1]!) * ((x - xs[i - 1]) / step) + wavy(x, 0), s = dir; curl += `M${f1(x - s * 50)} ${f1(y + 4)}Q${f1(x - s * 16)} ${f1(y - 46)} ${f1(x + s * 22)} ${f1(y - 36)}Q${f1(x + s * 50)} ${f1(y - 20)} ${f1(x + s * 26)} ${f1(y - 8)}Q${f1(x + s * 8)} ${f1(y - 8)} ${f1(x + s * 16)} ${f1(y - 22)}`; } }
  return <g key={o.key}><path d={`${line}${ends[1] ? `L${side(l1, 1, false)}` : ""}V${H + 40}H${f1(edge[0][0] - (ends[0] ? 150 : 0))}${ends[0] ? `L${side(l0, -1, true)}` : ""}Z`} fill={c.body} /><g {...none} strokeWidth={o.gap * 0.5} strokeDasharray="46 9" strokeDashoffset={f1(-dir * sec * 40)}>{d.map((q, i) => <path key={i} d={q} stroke={c.rows[i]} strokeWidth={i === 2 ? o.gap * 0.24 : undefined} />)}</g><path d={line} {...none} stroke={INK} strokeWidth={6} strokeDasharray={LINE} />{curl ? <><path d={curl} {...none} stroke={INK} strokeWidth={17} /><path d={curl} {...none} stroke={c.foam} strokeWidth={10} /></> : null}</g>;
}

/** the great wave of the quilts, one tile of 1000 x 1000, its foot at 0,0, curling to the right; made once */
const GREAT = (() => {
  const bez = (l: P2[]): P2[] => { const out: P2[] = []; for (let i = 0; i + 3 < l.length; i += 3) for (let k = 0; k < 14; k++) { const t = k / 14, u = 1 - t; out.push([0, 1].map((j) => u * u * u * l[i][j] + 3 * u * u * t * l[i + 1][j] + 3 * u * t * t * l[i + 2][j] + t * t * t * l[i + 3][j]) as P2); } out.push(l[l.length - 1]); return out; };
  const back = bez([[-900, 0], [-560, -160], [-420, -880], [40, -960], [330, -1000], [520, -820], [470, -610], [430, -470], [270, -470], [270, -590], [270, -660], [340, -680], [360, -640]]), face = bez([[250, 0], [60, -160], [-90, -420], [-40, -620], [0, -740], [150, -800], [240, -770], [320, -740], [350, -700], [360, -640], [360, -640], [360, -640], [360, -640]]);
  const mid = (k: number): P2[] => back.map((p, i) => [p[0] + (face[i][0] - p[0]) * k, p[1] + (face[i][1] - p[1]) * k]), path = (l: P2[]) => `M${l.map((p) => p.map(f1).join(" ")).join("L")}`, r = Array.from({ length: 9 }, (_, i) => path(mid(0.06 + i * 0.11)));
  let foam = "", eyes = ""; for (let i = 14; i < 46; i += 2) { const p = back[i], q = back[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = p[0] + ((q[1] - p[1]) / l) * 34, y = p[1] - ((q[0] - p[0]) / l) * 34, R = 20 + (i % 3) * 7; for (let a = 0; a < 4; a++) { const w = (a / 4) * Math.PI, co = Math.cos(w) * R, s = Math.sin(w) * R; foam += `M${f1(x - co)} ${f1(y - s)}L${f1(x + co)} ${f1(y + s)}`; } eyes += `M${f1(x)} ${f1(y)}v1`; }
  return { body: `${path(back)}L${[...face].reverse().map((p) => p.map(f1).join(" ")).join("L")}Z`, r: [r[0] + r[3] + r[6], r[1] + r[4] + r[7], r[2] + r[5] + r[8]], foam, eyes, edge: along(back, false, 26, 6) + along(face, false, 26, 6) };
})();
const Great: React.FC<{ x: number; y: number; k: number; dir: number; c: Dye; sec: number }> = ({ x, y, k, dir, c, sec }) => { const lean = Math.sin(sec * 2.2) * 2; return <g transform={`translate(${f1(x)} ${f1(y)}) scale(${(k * dir).toFixed(3)} ${k.toFixed(3)}) rotate(${lean.toFixed(2)})`}><path d={GREAT.body} fill={c.body} /><g {...none} strokeDasharray="60 10" strokeDashoffset={f1(-sec * 190)}>{GREAT.r.map((d, i) => <path key={i} d={d} stroke={c.rows[i]} strokeWidth={i === 2 ? 15 : 34} />)}</g><path d={GREAT.edge} {...none} stroke={INK} strokeWidth={9} /><path d={GREAT.foam} {...none} stroke={INK} strokeWidth={17} opacity={0.35} /><path d={GREAT.foam} {...none} stroke={c.foam} strokeWidth={11} /><path d={GREAT.eyes} {...none} stroke={INDIGO} strokeWidth={17} /></g>; };

/** what a flood has taken along */
const FLOAT: Record<string, React.ReactNode> = {}, floating = (what: string) => (FLOAT[what] ??= <g>{(/barrel/.test(what) ? [["M-32 -46H32Q44 0 32 46H-32Q-44 0 -32 -46Z", "#b5532f"], ["M-38 -20H38V-8H-38ZM-38 14H38V26H-38Z", "#5b3a28"]] : /chair/.test(what) ? [["M-34 -70H-22V46H-34ZM-22 -66H20V-52H-22ZM-34 -14H36V0H-22V46H-34ZM24 0H36V46H24Z", "#9a6a3c"]] : /plank|log/.test(what) ? [["M-96 -14H96V14H-96Z", "#9a6a3c"]] : [["M-42 -42H42V40H-42Z", "#b98352"], ["M-42 -8H42V6H-42Z", "#6d4726"]]).map(([d, fill], i) => <React.Fragment key={i}>{sewShape("path", { d, fill, stroke: INK, strokeWidth: 5 }, "near", 1)}</React.Fragment>)}</g>);
const FISH = "M-46 0C-20 -34 34 -30 52 0C34 30 -20 34 -46 0ZM-40 0L-78 -26L-66 0L-78 26Z", fishes = [RED, GOLD, "#e8f0ea"].map((c) => { const t = threadOf(c); return <g key={c}><path d={FISH} fill={t.tints[0]} stroke={INK} strokeWidth={6} strokeLinejoin="round" /><path d="M-26 -8L20 -14M-28 6L24 10" {...none} stroke={t.base} strokeWidth={5} strokeDasharray="13 6" /><circle cx={32} cy={-6} r={6} fill="#fffaf0" stroke={INK} strokeWidth={3} /></g>; });

const lined = (n: React.ReactNode): React.ReactNode => {
  if (Array.isArray(n)) return n.map((q, i) => { const o = lined(q); return React.isValidElement(o) && o.key === null ? React.cloneElement(o, { key: i }) : o; });
  if (!React.isValidElement(n)) return n; const el = n as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>, p = el.props; if (el.type === "g" || el.type === React.Fragment) return React.cloneElement(el, {}, lined(p.children));
  // (light that fades is paint: the deep has its own rows of light thread, `deep`)
  if (el.type === "defs" || String(p.fill).startsWith("url(")) return null;
  if (el.type !== "path" || typeof p.fill !== "string" || !p.fill.startsWith("#") || p.stroke || (typeof p.opacity === "number" && p.opacity < 0.4) || String(p.d ?? "").split("M").length > 14) return el; return React.cloneElement(el, { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round", strokeLinecap: "round", strokeDasharray: "17 5" });
};

/** where there is no sky: under water row upon row of blue thread, darker the deeper; in space the dark cloth with its stars. One drawing, the same in every frame */
const DEEP = ["#5fa5b8", "#3f86a6", "#316a94", "#2a4f7c"]; let sea: React.ReactElement | undefined;
export const deep = (kind: string, uid: string): React.ReactNode | null => {
  if (kind === "vacuum") return <Page uid={`${uid}sp`} dark={1} sun={0} cloud={0} outdoor />;
  if (kind !== "water") return null; if (sea) return sea;
  const light = new Row(), low = new Row(); for (let r = 0, y = 10; y < H; y += 24, r++) for (let x = -40 + (r % 2) * 34; x < W; x += 68) { const j = Math.sin(r * 12.9 + x * 0.71) * 0.5 + 0.5, k = Math.round(6 * Math.sin(x / 120 + r * 0.6)); (j < 0.55 ? light : low).add(Math.round(x), y + k, Math.round(x + 34 + j * 12), y + Math.round(6 * Math.sin((x + 40) / 120 + r * 0.6))); }
  const beam = [0, 1, 2].map((i) => Array.from({ length: 13 }, (_, j) => { const x = 210 + i * 330 - j * 26, y = 30 + j * 78 + i * 22; return `M${x} ${y}l-13 38M${x + 46} ${y + 30}l-13 38`; }).join("")).join("");
  return (sea = <g>{DEEP.map((c, i) => <path key={i} d={`M-20 ${i * 480 - 20}${Array.from({ length: 12 }, (_, j) => `q45 ${j % 2 ? 26 : -26} 90 0`).join("")}V${H + 20}H-20Z`} fill={c} />)}<path d={light.d} {...none} stroke="#a9cdd2" strokeWidth={5} opacity={0.55} /><path d={low.d} {...none} stroke="#223f6c" strokeWidth={5} opacity={0.6} /><path d={beam} {...none} stroke="#f3e6b4" strokeWidth={6} opacity={0.75} /></g>);
};

export const matter = (p: MatterProps): React.ReactNode | null => {
  const now = p.now as WorldFull, sec = now.sec, pal = ["#2f4a86", "#4f8fb0", "#a9cdd2", "#fffaf0", "#d9692a", "#33203a", "#8d7352"];
  if (p.thin || now.medium.kind === "water") { const dry = p.thin && (now.forces.some((q) => isFlood(q.f)) || (now.border ?? 0) < -0.04 || now.surfaces.some((s) => s.kind === "waves" && s.mat === "mud")), n = plain({ ...p, pal, ...(dry ? { now: { ...now, border: undefined } as MatterProps["now"] } : {}) }); /* (null would have the shared hand draw it after all) */ return n ? lined(n) : dry ? <g /> : null; }
  const at = (x: number, y: number, z: number) => { const q = p.to(fromMetres([x, y, z])); return { x: q.x, y: q.y, k: q.k * 3.14 }; }, high = Math.max(0, ...Object.values(now.supports).map((q) => q.at[1])), z = p.layer === "back" ? (high > 0.8 ? -15 : -3.2) : p.layer === "mid" ? 0.35 : 1.6, o = at(0, 0, z), one = at(1, 0, z).x - o.x || 1, tall = Math.max(20, at(0, 0, 0).k), metres = (x: number) => (x - o.x) / one, out: React.ReactNode[] = [];
  const floods = now.forces.filter((q) => isFlood(q.f) && q.k > 0).map((q) => q.f), waves = now.surfaces.filter((s) => s.kind === "waves"), breaks = now.surfaces.filter((s) => s.kind === "breaker"), line = now.border ?? (waves.length ? waves[0].from?.[1] ?? 0 : undefined), muddy = waves.some((s) => s.mat === "mud") || floods.some((f) => f.carries?.surface?.mat !== "water"), c = muddy ? MUD : CLEAR, way = floods[0] ? wayOf(floods[0]) : null, dir = breaks[0]?.dir ?? (way && way[0] < 0 ? -1 : 1);
  const level = (m: number): number => Math.max(line !== undefined && line > -0.04 && (waves.length || breaks.length || now.border !== undefined) ? line : -9, ...floods.map((f) => { const h = floodAt(f, [m, 0, 0], sec); return h > 0.02 ? h : -9; })), A = Math.max(0.05, ...waves.map((s) => s.A ?? 0.2));
  const wet = Array.from({ length: 9 }, (_, i) => level(metres(i * 135))).some((v) => v > -1);
  if (p.layer === "back") for (const f of floods) { const x = noseOf(f, sec), q = at(x, 0, -2.4), w = wayOf(f), d = w && w[0] < 0 ? -1 : 1; if (w && Math.abs(w[0]) > Math.abs(w[2]) && q.x > -300 && q.x < W + 300) out.push(<Great key={`g${f.id}`} x={q.x - d * 120} y={q.y + 40} k={clamp(f.size * tall * 0.0034, 0.62, 1.15)} dir={d} c={c} sec={sec} />); }
  if (wet) out.push(<React.Fragment key="w">{rows((x) => { const v = level(metres(x)); return v < -1 ? null : at(metres(x), v, z).y; }, c, sec, dir, { gap: p.layer === "back" ? 30 : 36, amp: clamp(A * 40, 7, 24), curls: p.layer !== "mid", key: "r" })}</React.Fragment>);
  if (p.layer === "back") for (const s of breaks) out.push(<Breaker key={s.id} s={s} at={at} sec={sec} c={c} />);
  if (wet && p.layer !== "mid") for (let i = 0; i < 6; i++) { const front = p.layer === "front", b = driftAt(i, sec, 0), swim = i > 2 || !muddy; if ((i % 2 === 0) !== front) continue; const m = metres((((b.at[0] / 11 + 0.5) * 1300 + i * 210) % 1300) - 110), v = level(m); if (v < -1) continue; const q = at(m, v, z), y = q.y + (swim ? 90 + ((i * 67) % 150) : 6); out.push(<g key={`d${i}`} transform={`translate(${f1(q.x)} ${f1(y + Math.sin(sec * 1.7 + i) * 7)}) rotate(${f1(b.turn * (swim ? 0.2 : 1))}) scale(${swim ? dir * 0.7 : clamp(tall / 130, 0.8, 1.6)} ${swim ? 0.7 : clamp(tall / 130, 0.8, 1.6)})`}>{swim ? fishes[i % 3] : floating(b.what)}</g>); }
  const rest = plain({ ...p, pal, now: { ...now, border: undefined, surfaces: now.surfaces.filter((s) => s.kind !== "waves" && s.kind !== "breaker"), forces: now.forces.filter((q) => !isFlood(q.f)) } as MatterProps["now"] }); if (rest) out.push(<React.Fragment key="o">{lined(rest)}</React.Fragment>);
  /* (nothing yet: an empty group, else the shared hand draws a splash into water that has not come) */ return out.length ? <g>{out}</g> : floods.length || muddy || (now.border ?? 0) < -0.04 ? <g /> : null;
};
const noseOf = (f: Force, sec: number): number => { const w = wayOf(f); return (typeof f.from === "string" ? (f.from === "right" ? 6 : f.from === "left" ? -6 : 0) : f.from[0]) + (w?.[0] ?? 0) * runOf(f, sec); };
/** a sea wave that breaks: its own line, and rows of thread that follow it up its face */
const Breaker: React.FC<{ s: WorldSurface; at: (x: number, y: number, z: number) => { x: number; y: number; k: number }; sec: number; c: Dye }> = ({ s, at, sec, c }) => {
  const l = breakerLine(s, -0.45, sec).map(([x, y]) => at(x, y, -0.45)), b = breakerAt(s, 0, sec), d = s.dir ?? 1, k = l[0].k * b.A, far = { x: l[0].x - d * 2400, y: l[0].y }, end = { x: l[l.length - 1].x + d * 2400, y: l[l.length - 1].y }, path = (q: { x: number; y: number }[]) => `M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}`, r = ["", "", ""];
  for (let i = 1; i < 10; i++) r[i % 3] += path(l.slice(0, TIP + 1).map((a, j) => ({ x: a.x - d * i * k * 0.035 * (j / TIP), y: a.y + i * k * 0.085 }))); 
  let foam = ""; for (let j = TIP - 8; j <= TIP; j++) { const a = l[j]; if (a) for (let e = 0; e < 4; e++) { const w = (e / 4) * Math.PI, R = 15 + (j % 3) * 6; foam += `M${f1(a.x - Math.cos(w) * R)} ${f1(a.y - 14 - Math.sin(w) * R)}L${f1(a.x + Math.cos(w) * R)} ${f1(a.y - 14 + Math.sin(w) * R)}`; } }
  return <g><path d={`${path([far, ...l, end])}V${H + 60}H${f1(far.x)}Z`} fill={c.body} /><g {...none} strokeDasharray="48 9" strokeDashoffset={f1(sec * 160)}>{r.map((q, i) => <path key={i} d={q} stroke={c.rows[i]} strokeWidth={i === 2 ? 9 : 19} />)}</g><path d={path(l)} {...none} stroke={INK} strokeWidth={6} strokeDasharray={LINE} /><path d={foam} {...none} stroke={c.foam} strokeWidth={8} /></g>;
};
