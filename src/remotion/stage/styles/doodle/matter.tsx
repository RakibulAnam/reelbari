import React from "react";
import type { P2 } from "../../../recipe";
import type { WorldFull } from "../../../world";
import { floodAt, isFlood, runOf, wayOf } from "../../../world/force";
import { breakerAt, breakerLine } from "../../../world/surface";
import type { Force, WorldSurface } from "../../../world/types";
import { fromMetres } from "../../room";
import type { MatterProps } from "../common";
import { driftAt, matter as plain } from "../matter";
import { PAPER, PEN, SOFT, line } from "./pen";

/**
 * Water in a notebook is the ruled lines themselves: they lift, wave, and when it is a flood they stand up and come over. One pale
 * marker under them (blue, or brown for mud), so what is behind the water is still there. Fire, dust and blasts keep the common
 * shapes, in markers with a pen line round them.
 */
const W = 1080, H = 1920, f1 = (v: number) => (Math.round(v * 10) / 10).toString(), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
type Dye = { body: string; deep: string; pen: string };
const CLEAR: Dye = { body: "#cfe4f8", deep: "#a9cdf0", pen: "#4a78c8" }, MUD: Dye = { body: "#ecdcbd", deep: "#dcc296", pen: "#7a6a58" };
type At = (x: number, y: number, z: number) => { x: number; y: number; k: number };

/** the rules under a line that gives the top of the water for every x: they run with it, calmer the deeper they are */
function rows(top: (x: number) => number | null, c: Dye, sec: number, dir: number, o: { gap: number; amp: number; layer: MatterProps["layer"]; key: string }): React.ReactNode {
  const step = 60, xs = Array.from({ length: 21 }, (_, i) => -60 + i * step), ys = xs.map(top), on = xs.flatMap((x, i) => (ys[i] === null ? [] : [{ x, y: ys[i]! }])); if (on.length < 2) return null;
  const wavy = (x: number, i: number) => Math.sin(x / 66 + i * 1.7 - dir * sec * 1.7) * o.amp, smooth = (l: P2[]) => { let s = `M${f1(l[0][0])} ${f1(l[0][1])}`; for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; s += `Q${f1(a[0])} ${f1(a[1])} ${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2)}`; } return s; };
  const low = Math.min(...on.map((p) => p.y)), edge = on.map((p): P2 => [p.x, p.y + wavy(p.x, 0)]), n = Math.min(26, Math.ceil((H - low) / o.gap)); let hard = "", soft = "", curl = "";
  // every rule is lifted a while and let go: strokes with rests, not wallpaper
  for (let i = 1; i < n; i++) { const from = (i * 5) % 4, l = on.slice(from).map((p): P2 => [p.x, p.y + i * o.gap + wavy(p.x, i * 0.6) * (1 - i / (n + 5))]); if (l.length < 3) continue; const cut = Math.max(3, Math.round(l.length * (0.55 + ((i * 7) % 5) * 0.1))); if (i % 3 === 1) hard += smooth(l.slice(0, cut)); else soft += smooth(i % 2 ? l.slice(0, cut) : l.slice(l.length - cut)); }
  if (o.layer !== "mid") { const P = 250, off = (((dir * sec * 60) % P) + P) % P; for (let x = -P + off; x < W + P; x += P) { const i = xs.findIndex((q) => q > x); if (i < 1 || ys[i] === null || ys[i - 1] === null) continue; const y = ys[i - 1]! + (ys[i]! - ys[i - 1]!) * ((x - xs[i - 1]) / step) + wavy(x, 0), s = dir; curl += `M${f1(x - s * 70)} ${f1(y + 6)}Q${f1(x - s * 20)} ${f1(y - 62)} ${f1(x + s * 30)} ${f1(y - 48)}Q${f1(x + s * 66)} ${f1(y - 26)} ${f1(x + s * 34)} ${f1(y - 8)}Q${f1(x + s * 6)} ${f1(y - 8)} ${f1(x + s * 18)} ${f1(y - 28)}`; } }
  const l0 = edge[0], l1 = edge[edge.length - 1], top0 = smooth(edge);
  return <g key={o.key}><path d={`${top0}L${f1(l1[0])} ${H + 40}H${f1(l0[0])}Z`} fill={o.layer === "back" ? c.body : c.deep} opacity={o.layer === "back" ? 1 : 0.62} />{curl ? <path d={curl} {...line(5.4)} fill={PAPER} fillOpacity={0.9} /> : null}<path d={top0} {...line(o.layer === "back" ? 5 : 6.4)} /><path d={soft} {...line(3.2, c.pen)} opacity={0.7} /><path d={hard} {...line(4.4, c.pen)} /></g>;
}

/** the rules that stood up: one great curl, a tile of 1000 x 1000 with its foot at 0,0, coming to the right */
const GREAT = (() => {
  const bez = (l: P2[]): P2[] => { const out: P2[] = []; for (let i = 0; i + 3 < l.length; i += 3) for (let k = 0; k < 8; k++) { const t = k / 8, u = 1 - t; out.push([0, 1].map((j) => u * u * u * l[i][j] + 3 * u * u * t * l[i + 1][j] + 3 * u * t * t * l[i + 2][j] + t * t * t * l[i + 3][j]) as P2); } out.push(l[l.length - 1]); return out; };
  const back = bez([[-1000, 0], [-600, -160], [-430, -880], [40, -960], [330, -1000], [520, -820], [470, -610], [430, -470], [270, -470], [270, -590], [270, -660], [340, -680], [360, -640]]), face = bez([[250, 0], [60, -160], [-90, -420], [-40, -620], [0, -740], [150, -800], [240, -770], [320, -740], [350, -700], [360, -640], [360, -640], [360, -640], [360, -640]]);
  const mid = (k: number): P2[] => back.map((p, i) => [p[0] + (face[i][0] - p[0]) * k, p[1] + (face[i][1] - p[1]) * k]), path = (l: P2[]) => `M${l.map((p) => p.map(f1).join(" ")).join("L")}`; let hard = "", soft = "", foam = `M${back[13].map(f1).join(" ")}`;
  for (let i = 1; i < 13; i++) { const l = mid(i / 13); if (i % 3 === 0) hard += path(l); else soft += path(l.slice(i % 2 ? 0 : 5, i % 2 ? 24 : 32)); }
  for (let i = 14; i < 27; i++) { const p = back[i], q = back[i - 1], dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1, k = 1.15; foam += `C${f1(q[0] + dy * k)} ${f1(q[1] - dx * k)} ${f1(p[0] + dy * k + (dx / l) * 20)} ${f1(p[1] - dx * k + (dy / l) * 20)} ${f1(p[0])} ${f1(p[1])}`; }
  return { body: `${path(back)}L${[...face].reverse().map((p) => p.map(f1).join(" ")).join("L")}Z`, edge: path(back) + path(face), hard, soft, foam };
})();
const Great: React.FC<{ x: number; y: number; k: number; dir: number; c: Dye; sec: number }> = ({ x, y, k, dir, c, sec }) => <g transform={`translate(${f1(x)} ${f1(y)}) scale(${(k * dir).toFixed(3)} ${k.toFixed(3)}) rotate(${(Math.sin(sec * 2.4) * 2).toFixed(2)})`}><path d={GREAT.body} fill={c.deep} /><path d={GREAT.soft} {...line(5, c.pen)} /><path d={GREAT.hard} {...line(8)} /><path d={GREAT.edge} {...line(10)} /><path d={GREAT.foam} fill={PAPER} stroke={PEN} strokeWidth={9} strokeLinejoin="round" /></g>;

/** what a flood has taken along, each in two paths */
const FLOAT: Record<string, [string, string]> = { barrel: ["M-32 -46H32Q44 0 32 46H-32Q-44 0 -32 -46Z", "M-39 -16H39M-39 18H39"], chair: ["M-34 -70H-22V46H-34ZM-22 -66H20V-52H-22ZM-34 -14H36V0H-34ZM24 0H36V46H24Z", "M-22 -34H20"], plank: ["M-96 -14L92 -20L96 10L-92 16Z", "M-60 0L20 -4M40 -6L70 -8"], box: ["M-42 -42H42V40H-42Z", "M-42 -42L42 40M42 -42L-42 40"] };
const floating = (what: string) => { const [d, l] = FLOAT[/barrel/.test(what) ? "barrel" : /chair/.test(what) ? "chair" : /plank|log/.test(what) ? "plank" : "box"]; return <><path d={d} fill="#e3b98d" stroke={PEN} strokeWidth={5} strokeLinejoin="round" /><path d={l} {...line(3.4)} /></>; };
const FISH = "M-46 0C-20 -34 34 -30 52 0C34 30 -20 34 -46 0L-78 -26L-66 0L-78 26ZM30 -7v1";

/** the common shapes with a pen line round them */
const lined = (n: React.ReactNode): React.ReactNode => {
  if (Array.isArray(n)) return n.map((q, i) => { const o = lined(q); return React.isValidElement(o) && o.key === null ? React.cloneElement(o, { key: i }) : o; });
  if (!React.isValidElement(n)) return n; const el = n as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>, p = el.props; if (el.type === "g" || el.type === React.Fragment) return React.cloneElement(el, {}, lined(p.children));
  // a soft ball of dust is a curl of the pen, a bank of flat discs is left out: on paper they are tea stains
  if (el.type === "path" && typeof p.opacity === "number" && p.opacity < 0.6 && !p.stroke && /a[\d.]+ [\d.]+ 0 1 1/.test(String(p.d))) return null;
  if ((el.type === "circle" || el.type === "ellipse") && typeof p.opacity === "number" && p.opacity < 0.7 && Number(p.r ?? p.rx) > 14 && !String(p.fill).startsWith("url")) { const x = Number(p.cx ?? 0), y = Number(p.cy ?? 0), r = Math.min(46, Number(p.r ?? p.rx) * 0.7); return <path key={el.key ?? undefined} transform={p.transform as string | undefined} d={`M${f1(x - r)} ${f1(y + r * 0.4)}C${f1(x - r * 1.2)} ${f1(y - r)} ${f1(x + r)} ${f1(y - r * 1.2)} ${f1(x + r)} ${f1(y)}C${f1(x + r)} ${f1(y + r * 0.8)} ${f1(x)} ${f1(y + r * 0.6)} ${f1(x + r * 0.1)} ${f1(y - r * 0.1)}`} {...line(3.4, SOFT)} opacity={Math.min(0.9, p.opacity * 2)} />; }
  if (el.type !== "path" || typeof p.fill !== "string" || !p.fill.startsWith("#") || p.stroke || (typeof p.opacity === "number" && p.opacity < 0.4) || String(p.d ?? "").split("M").length > 14) return el; return React.cloneElement(el, { stroke: PEN, strokeWidth: 4.2, strokeLinejoin: "round" });
};
const noseOf = (f: Force, sec: number): number => { const w = wayOf(f); return (typeof f.from === "string" ? (f.from === "right" ? 6 : f.from === "left" ? -6 : 0) : f.from[0]) + (w?.[0] ?? 0) * runOf(f, sec); };

export const matter = (p: MatterProps): React.ReactNode | null => {
  const now = p.now as WorldFull, sec = now.sec, pal = ["#86c4f3", "#a9d3f5", "#cfe4f8", PAPER, "#ffa95c", "#2f3f86", "#dcc296"];
  if (p.thin || now.medium.kind === "water") { const dry = p.thin && (now.forces.some((q) => isFlood(q.f)) || (now.border ?? 0) < -0.04 || now.surfaces.some((s) => s.kind === "waves" && s.mat === "mud")), n = plain({ ...p, pal, ...(dry ? { now: { ...now, border: undefined } as MatterProps["now"] } : {}) }); return n ? lined(n) : dry ? <g /> : null; }
  const at: At = (x, y, z) => { const q = p.to(fromMetres([x, y, z])); return { x: q.x, y: q.y, k: q.k * 3.14 }; }, high = Math.max(0, ...Object.values(now.supports).map((q) => q.at[1])), z = p.layer === "back" ? (high > 0.8 ? -15 : -3.2) : p.layer === "mid" ? 0.35 : 1.6, o = at(0, 0, z), one = at(1, 0, z).x - o.x || 1, tall = Math.max(20, at(0, 0, 0).k), metres = (x: number) => (x - o.x) / one, out: React.ReactNode[] = [];
  const floods = now.forces.filter((q) => isFlood(q.f) && q.k > 0).map((q) => q.f), waves = now.surfaces.filter((s) => s.kind === "waves"), breaks = now.surfaces.filter((s) => s.kind === "breaker"), rim = now.border ?? (waves.length ? waves[0].from?.[1] ?? 0 : undefined), muddy = waves.some((s) => s.mat === "mud") || floods.some((f) => f.carries?.surface?.mat !== "water"), c = muddy ? MUD : CLEAR, way = floods[0] ? wayOf(floods[0]) : null, dir = breaks[0]?.dir ?? (way && way[0] < 0 ? -1 : 1);
  const level = (m: number): number => Math.max(rim !== undefined && rim > -0.04 && (waves.length || breaks.length || now.border !== undefined) ? rim : -9, ...floods.map((f) => { const h = floodAt(f, [m, 0, 0], sec); return h > 0.02 ? h : -9; })), A = Math.max(0.05, ...waves.map((s) => s.A ?? 0.2));
  const wet = Array.from({ length: 9 }, (_, i) => level(metres(i * 135))).some((v) => v > -1);
  if (p.layer === "back") for (const f of floods) { const x = noseOf(f, sec), q = at(x, 0, -2.4), w = wayOf(f), d = w && w[0] < 0 ? -1 : 1; if (w && Math.abs(w[0]) > Math.abs(w[2]) && q.x > -300 && q.x < W + 300) out.push(<Great key={`g${f.id}`} x={q.x - d * 120} y={q.y + 40} k={clamp(f.size * tall * 0.0034, 0.7, 1.25)} dir={d} c={c} sec={sec} />); }
  if (wet) out.push(<React.Fragment key="w">{rows((x) => { const v = level(metres(x)); return v < -1 ? null : at(metres(x), v, z).y; }, c, sec, dir, { gap: p.layer === "back" ? 64 : 80, amp: clamp(A * 46, 8, 26), layer: p.layer, key: "r" })}</React.Fragment>);
  if (p.layer === "back") for (const s of breaks) out.push(<Breaker key={s.id} s={s} at={at} sec={sec} c={c} />);
  if (wet && p.layer !== "mid") for (let i = 0; i < 4; i++) { const front = p.layer === "front", b = driftAt(i, sec, 0), swim = !muddy; if ((i % 2 === 0) !== front) continue; const m = metres((((b.at[0] / 11 + 0.5) * 1300 + i * 330) % 1300) - 110), v = level(m); if (v < -1) continue; const q = at(m, v, z), k = swim ? 0.7 : clamp(tall / 130, 0.8, 1.5); out.push(<g key={`d${i}`} transform={`translate(${f1(q.x)} ${f1(q.y + (swim ? 110 + ((i * 67) % 150) : 6) + Math.sin(sec * 1.7 + i) * 7)}) rotate(${f1(b.turn * (swim ? 0.2 : 1))}) scale(${f1(swim ? dir * k : k)} ${f1(k)})`}>{swim ? <path d={FISH} fill={["#f2796d", "#ffd952", "#84cd93"][i % 3]} stroke={PEN} strokeWidth={6} strokeLinejoin="round" /> : floating(b.what)}</g>); }
  const rest = plain({ ...p, pal, now: { ...now, border: undefined, surfaces: now.surfaces.filter((s) => s.kind !== "waves" && s.kind !== "breaker"), forces: now.forces.filter((q) => !isFlood(q.f)) } as MatterProps["now"] }); if (rest) out.push(<React.Fragment key="o">{lined(rest)}</React.Fragment>);
  /* (nothing yet: an empty group, else the shared hand draws a splash into water that has not come) */ return out.length ? <g>{out}</g> : floods.length || muddy || (now.border ?? 0) < -0.04 ? <g /> : null;
};
/** a sea wave that breaks: its own line, and the rules that follow it up its face */
const Breaker: React.FC<{ s: WorldSurface; at: At; sec: number; c: Dye }> = ({ s, at, sec, c }) => {
  const l = breakerLine(s, -0.45, sec).map(([x, y]) => at(x, y, -0.45)), b = breakerAt(s, 0, sec), d = s.dir ?? 1, k = l[0].k * b.A, far = { x: l[0].x - d * 2400, y: l[0].y }, end = { x: l[l.length - 1].x + d * 2400, y: l[l.length - 1].y }, path = (q: { x: number; y: number }[]) => `M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}`; let r = "";
  for (let i = 1; i < 8; i++) r += path(l.filter((_, j) => j % 2 === 0).map((a, j, all) => ({ x: a.x - d * i * k * 0.04 * (j / all.length), y: a.y + i * k * 0.11 })));
  return <g><path d={`${path([far, ...l, end])}V${H + 60}H${f1(far.x)}Z`} fill={c.body} /><path d={r} {...line(4, SOFT)} /><path d={path(l)} {...line(6.4)} /></g>;
};
