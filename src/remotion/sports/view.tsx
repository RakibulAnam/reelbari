import React from "react";
import { BODY } from "../crowd/pools";
import { CardArt, EDGE_POSES, type Pose } from "../crowd/cards";
import type { BodyType, Outfit } from "../crowd/pools";
import type { P3 } from "../recipe/math";
import { restyle, type Paint } from "../stage/restyle";
import { fromMetres, METRE, toStage } from "../stage/room";
import { seenR, type GameNow, type PlayerNow } from "../world/arena";
import type { FormationNow, MemberAt } from "../world/formation";
import type { Arena } from "../world/types";

/**
 * A GAME AND A CROWD, DRAWN FLAT (new reels): every point goes through this frame's camera (`to`), so the line on the grass is under
 * the foot that stands on it and the net gives where the ball is. Each thing comes back with its own depth, for the picture to lay
 * it before or behind the cast (stage/lens2d.tsx `rest`); nothing here knows a sport. Shapes are few and flat: the style's own pen
 * (its place painter) makes them its own, and people are the style's own cards.
 */
export type Drawn = { key: string; /** how far before the lens it stands, room units: the farthest is painted first */ z: number; /** the row of the stage it stands on, stage px */ y: number; node: React.ReactNode };
export type CardOf = React.FC<{ body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }>;
export type ViewProps = { to: (p: P3) => { x: number; y: number; z: number; k: number }; pen?: Paint; Card?: CardOf; dark?: boolean; uid: string; /** the hand of the plain card */ hand?: "flat" | "doodle"; /** the place draws these itself */ has?: (what: string) => boolean; /** the turn of the lens, degrees */ yaw?: number };
type Pt = { x: number; y: number };
const NEAR = 0.6, f1 = (v: number) => (Math.abs(v) < 2e4 ? v : Math.sign(v) * 2e4).toFixed(1), RAD = Math.PI / 180;
const far = (p: ViewProps, x: number, z: number) => p.to(fromMetres([x, 0, z])).z, HERE = 0.05 * METRE;
const rowOf = (z: number) => toStage(fromMetres([0, 0, Math.min(z, 6)])).y;
const TEAM = [["#e4483a", "#fff3e0"], ["#2f6fd0", "#f4d35e"], ["#f0b429", "#23314f"], ["#3a9a68", "#ffffff"]];

/** lines, faces and bars through the lens; what begins behind it is cut where it comes into view */
function hand(p: ViewProps) {
  const at = (q: P3) => p.to(fromMetres(q)), path = (q: readonly P3[], close: boolean): string => { const all = q.map((a) => ({ a, s: at(a) })), n = all.length, pts: Pt[] = []; for (let i = 0; i < n; i++) { const A = all[i], B = all[(i + 1) % n]; if (A.s.z >= NEAR) pts.push(A.s); if ((close || i < n - 1) && A.s.z >= NEAR !== B.s.z >= NEAR) { const u = (NEAR - A.s.z) / (B.s.z - A.s.z), s = at([0, 1, 2].map((j) => A.a[j] + (B.a[j] - A.a[j]) * u) as P3); pts.push(s); } } return pts.length < 2 ? "" : `M${pts.map((s) => `${f1(s.x)} ${f1(s.y)}`).join("L")}${close ? "Z" : ""}`; };
  const wide = (q: readonly P3[], w: number) => { const s = q.map(at).filter((a) => a.z > NEAR); return s.length ? (s.reduce((a, b) => a + b.k, 0) / s.length) * METRE * w : 0; };
  return { at, path, face: (key: string, q: readonly P3[], fill: string, o?: number) => { const d = path(q, true); return d ? <path key={key} d={d} fill={fill} opacity={o} /> : null; }, bar: (key: string, q: readonly P3[], w: number, col: string, least = 2) => { const d = path(q, false), k = wide(q, w); return d && k ? <path key={key} d={d} fill="none" stroke={col} strokeWidth={f1(Math.max(least, Math.min(70, k)))} strokeLinecap="round" strokeLinejoin="round" /> : null; } };
}
const styled = (p: ViewProps, n: React.ReactNode, key: string): React.ReactNode => (p.pen ? restyle(<g>{n}</g>, p.pen, { dark: !!p.dark, uid: `${p.uid}${key}` }, key) : n);

/** the ground a game is played on: its lines, painted as strips that lie on it */
export function linesOf(a: Arena, p: ViewProps): Drawn | null {
  if (!a.lines.length) return null; const h = hand(p), out: React.ReactNode[] = [], col = "#fbfaf2", W = 0.06, strip = (key: string, q: P3[]) => { const l: P3[] = [], r: P3[] = []; q.forEach((c, i) => { const A = q[Math.max(0, i - 1)], B = q[Math.min(q.length - 1, i + 1)], d = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, nx = (-(B[2] - A[2]) / d) * W, nz = ((B[0] - A[0]) / d) * W; l.push([c[0] + nx, 0.004, c[2] + nz]); r.push([c[0] - nx, 0.004, c[2] - nz]); }); out.push(h.face(key, [...l, ...r.reverse()], col, 0.92)); };
  a.lines.forEach((l, i) => {
    const q = l.at, line = (x0: number, z0: number, x1: number, z1: number, k: string) => strip(`${i}${k}`, [[x0, 0, z0], [x1, 0, z1]]);
    if (l.d === "line") line(q[0], q[1], q[2], q[3], "l"); else if (l.d === "rect") { line(q[0], q[1], q[2], q[1], "a"); line(q[2], q[1], q[2], q[3], "b"); line(q[2], q[3], q[0], q[3], "c"); line(q[0], q[3], q[0], q[1], "d"); }
    else if (l.d === "lane") { const n = l.n ?? 6; for (let j = 0; j <= n; j++) { const x = q[0] + ((q[2] - q[0]) * j) / n; line(x, q[1], x, q[3], `n${j}`); } }
    else { const [x, z, r, a0 = 0, a1 = 360] = q, n = r < 0.4 ? 8 : 40; if (r < 0.2) out.push(h.face(`${i}s`, Array.from({ length: 10 }, (_, j) => [x + Math.cos((j / 10) * 6.283) * 0.13, 0.004, z + Math.sin((j / 10) * 6.283) * 0.13] as P3), col, 0.92)); else strip(`${i}r`, Array.from({ length: n + 1 }, (_, j) => { const t = (a0 + ((a1 - a0) * j) / n) * RAD; return [x + Math.cos(t) * r, 0, z + Math.sin(t) * r] as P3; })); }
  });
  return { key: "lines", z: 1e6, y: -1e6, node: styled(p, out, "lines") };
}

/** a net between points: strings both ways, pushed out where the ball is */
function net(h: ReturnType<typeof hand>, key: string, at: (u: number, v: number) => P3, nu: number, nv: number, col: string, w = 0.018): React.ReactNode {
  const d: string[] = []; for (let i = 0; i <= nu; i++) d.push(h.path(Array.from({ length: 11 }, (_, j) => at(i / nu, j / 10)), false)); for (let j = 0; j <= nv; j++) d.push(h.path(Array.from({ length: 17 }, (_, i) => at(i / 16, j / nv)), false)); const k = h.at(at(0.5, 0.5)); if (k.z < NEAR) return null; return <path key={key} d={d.join("")} fill="none" stroke={col} strokeWidth={f1(Math.max(1, Math.min(4, k.k * METRE * w)))} opacity={0.8} />;
}
/** what stands on the ground of a game, and what the ball does to it */
export function uprightsOf(a: Arena, g: GameNow | null, p: ViewProps): Drawn[] {
  const h = hand(p), out: Drawn[] = [], hit = g?.hit, put = (key: string, z: number, n: React.ReactNode) => out.push({ key, z: far(p, X0, z), y: rowOf(z), node: styled(p, n, key) }); let X0 = 0;
  a.uprights.forEach((u, i) => {
    if (p.has?.(u.what)) return; const [x, z] = u.at, w = u.w ?? 1, key = `${u.what}${i}`; X0 = x; const H = u.h, away = z < 1 ? -1 : 1, near = hit && Math.hypot(hit.at[0] - x, hit.at[2] - z) < Math.max(3, w) ? hit : undefined;
    if (u.what === "goal") {
      const deep = Math.min(2, H * 0.8), top = deep * 0.45, L = x - w / 2, R = x + w / 2, pull = (q: P3): P3 => { if (!near || near.what !== "net") return q; const d = Math.hypot(q[0] - near.at[0], (q[1] - near.at[1]) * 1.2), k = near.k * Math.exp(-(d * d) / 0.55); return [q[0], q[1], q[2] + away * k]; }, nu = Math.min(24, Math.round(w / 0.33)), nv = Math.min(9, Math.round(H / 0.3));
      put(key, z - 0.1, <>{net(h, "b", (s, v) => pull([L + (R - L) * s, H * (1 - v), z + away * (top + (deep - top) * v)]), nu, nv, "#e9eef2")}{[L, R].map((X, j) => net(h, `s${j}`, (s, v) => [X, H * (1 - v), z + away * (top + (deep - top) * v) * s], 5, nv, "#dfe6ea"))}{net(h, "t", (s, v) => [L + (R - L) * s, H, z + away * top * v], nu, 3, "#e9eef2")}
        {h.bar("p", [[L, 0, z], [L, H, z], [R, H, z], [R, 0, z]], 0.12, "#ffffff", 3)}{h.bar("r", [[L, H, z], [L, H, z + away * top], [L, 0, z + away * deep], [R, 0, z + away * deep], [R, H, z + away * top], [R, H, z]], 0.045, "#cfd6dc")}</>);
    } else if (u.what === "hoop") {
      const r = w / 2, rim = (y: number, k: number, from = 0, to = 6.2832): P3[] => Array.from({ length: 17 }, (_, j) => { const t = from + ((to - from) * j) / 16; return [x + Math.cos(t) * r * k, y, z + Math.sin(t) * r * k]; }), sway = near?.what === "cloth" ? near.k * 0.12 : 0, bz = z + away * (r + 0.15), pole = z + away * (r + 1.1), long = 0.42;
      put(`${key}b`, bz - 0.2, <>{h.bar("p", [[x, 0, pole], [x, H + 0.2, pole], [x, H + 0.3, bz]], 0.16, "#5a6a7c", 3)}{h.face("bd", [[x - 0.9, H - 0.15, bz], [x + 0.9, H - 0.15, bz], [x + 0.9, H + 0.9, bz], [x - 0.9, H + 0.9, bz]], "#f5f8fa")}{h.bar("bl", [[x - 0.9, H - 0.15, bz], [x + 0.9, H - 0.15, bz], [x + 0.9, H + 0.9, bz], [x - 0.9, H + 0.9, bz], [x - 0.9, H - 0.15, bz]], 0.05, "#d8503c")}{h.bar("sq", [[x - 0.3, H + 0.02, bz], [x - 0.3, H + 0.46, bz], [x + 0.3, H + 0.46, bz], [x + 0.3, H + 0.02, bz]], 0.045, "#d8503c")}{h.bar("rb", rim(H, 1, away < 0 ? Math.PI : 0, away < 0 ? Math.PI * 2 : Math.PI), 0.045, "#e8622c", 3)}</>);
      put(`${key}f`, z + r, <><g>{Array.from({ length: 9 }, (_, j) => { const t = (j / 9) * 6.2832, t2 = t + 0.7; return h.bar(`n${j}`, [[x + Math.cos(t) * r, H, z + Math.sin(t) * r], [x + Math.cos(t2) * r * 0.72 + sway, H - long * 0.55, z + Math.sin(t2) * r * 0.72], [x + Math.cos(t) * r * 0.6 + sway * 1.6, H - long, z + Math.sin(t) * r * 0.6]], 0.016, "#f4f4ee", 1.2); })}</g>{h.bar("rf", rim(H, 1, away < 0 ? 0 : Math.PI, away < 0 ? Math.PI : Math.PI * 2), 0.05, "#f07a35", 3)}</>);
    } else if (u.what === "stumps") {
      const t = near && near.what === "stumps" ? near.ago : -1; put(key, z, <>{[-1, 0, 1].map((s) => { const X = x + (s * w) / 2, fly = t < 0 ? 0 : t, a0 = (s * 60 + 80) * fly * RAD * 4, y0 = t < 0 ? 0 : Math.max(0.04, 2.4 * fly - 4.9 * fly * fly), rest = y0 <= 0.04 && fly > 0.2, A = t < 0 ? 0 : rest ? 84 * RAD : a0, X0 = X + s * fly * (rest ? 0.6 : 0.9) + (s ? 0 : 0.3 * Math.min(fly, 0.6)); return h.bar(`s${s}`, [[X0, y0, z + Math.min(fly, 0.6) * 0.8], [X0 + Math.sin(A) * H, y0 + Math.cos(A) * H, z + Math.min(fly, 0.6) * 0.8]], 0.045, "#f0d9a4", 3); })}{t < 0 ? h.bar("bl", [[x - w / 2, H + 0.01, z], [x + w / 2, H + 0.01, z]], 0.03, "#c98a3a") : null}</>);
    } else if (u.what === "net") {
      const nu = Math.min(40, Math.round(w / 0.3)); put(key, z, <>{net(h, "m", (s, v) => [x + (s - 0.5) * w, H - Math.min(H, 1) * v, z], nu, 6, p.dark ? "#cfd6e2" : "#5d6672", 0.014)}{h.bar("t", [[x - w / 2, H, z], [x + w / 2, H, z]], 0.07, "#ffffff", 2.5)}{[-1, 1].map((s) => h.bar(`p${s}`, [[x + (s * w) / 2, 0, z], [x + (s * w) / 2, H + 0.04, z]], 0.08, "#6b5a49", 3))}</>);
    } else if (u.what === "table") {
      const d = a.ball ? 1.37 : 0.9, L = x - w / 2, R = x + w / 2; put(key, z, <>{[[L, -d], [R, -d], [L, d], [R, d]].map(([X, D], j) => h.bar(`g${j}`, [[X * 0.9 + x * 0.1, 0, z + D * 0.85], [X * 0.9 + x * 0.1, H, z + D * 0.85]], 0.07, "#4a4f58"))}{h.face("t", [[L, H, z - d], [R, H, z - d], [R, H, z + d], [L, H, z + d]], a.ball ? "#2f7d74" : "#a8764a")}{h.face("e", [[L, H - 0.05, z + d], [R, H - 0.05, z + d], [R, H, z + d], [L, H, z + d]], a.ball ? "#205a54" : "#7e5533")}{a.ball ? <>{h.bar("c", [[x, H, z - d], [x, H, z + d]], 0.02, "#fff")}{net(h, "n", (s, v) => [x + (s - 0.5) * w * 1.1, H + 0.153 * (1 - v), z], 16, 3, "#f4f4ee", 0.01)}</> : null}</>);
    } else if (u.what === "ring") {
      const r = w / 2, F = 0.0, C2: P3[] = [[x - r, F, z - r], [x + r, F, z - r], [x + r, F, z + r], [x - r, F, z + r]], rope = (A: P3, B: P3, k: string) => [0.4, 0.7, 1, 1.3].map((y, j) => h.bar(`${k}${j}`, [[A[0], y, A[2]], [B[0], y, B[2]]], 0.045, ["#e4483a", "#f6f1e6", "#2f6fd0", "#e4483a"][j]));
      put(`${key}b`, z - r - 0.05, <>{h.face("m", C2, "#dfe7ee")}{[0, 1].map((j) => h.bar(`p${j}`, [C2[j], [C2[j][0], H + 0.15, C2[j][2]]], 0.13, "#39424e"))}{rope(C2[0], C2[1], "a")}{rope(C2[0], C2[3], "l")}{rope(C2[1], C2[2], "r")}</>);
      // the ropes on our side go in front of the two, thin enough to see them; nearer than the lens they are not in the picture
      put(`${key}f`, z + r, <>{rope(C2[3], C2[2], "f")}</>);
    } else if (u.what === "tape") { const done = g && g.result && g.ago > 0; put(key, z, done ? null : <>{h.bar("t", [[x - Math.min(w, 5) / 2, H, z], [x + Math.min(w, 5) / 2, H, z]], 0.06, "#e4483a", 3)}</>); }
    else if (u.what === "basket" || u.what === "hole") { const r = w / 2, el = (y: number, k = 1): P3[] => Array.from({ length: 20 }, (_, j) => [x + Math.cos((j / 20) * 6.2832) * r * k, y, z + Math.sin((j / 20) * 6.2832) * r * k]); put(key, z, u.what === "hole" ? h.face("h", el(0.006), "#2b2119") : <>{h.face("b", [[x - r * 0.75, 0, z], [x + r * 0.75, 0, z], [x + r, H, z], [x - r, H, z]], "#b98a4a")}{[0.3, 0.6].map((v) => h.bar(`w${v}`, [[x - r * (0.75 + v * 0.25), H * v, z + 0.02], [x + r * (0.75 + v * 0.25), H * v, z + 0.02]], 0.03, "#8d6530"))}{h.face("m", el(H), "#4c3518")}</>); }
    else if (u.what === "stack") { const t = near?.what === "stack" ? near.ago : -1; put(key, z, <>{Array.from({ length: 6 }, (_, j) => { const row = j < 3 ? 0 : j < 5 ? 1 : 2, s = H / 3, X = x + ((j < 3 ? j - 1 : j < 5 ? j - 3.5 : 0) * w) / 2.4, k = t < 0 ? 0 : Math.min(t, 0.9), y = Math.max(0, row * s + (t < 0 ? 0 : 1.6 * k - 4.9 * k * k)), X2 = X + (j - 2.5) * k * 0.7, q = 0.44 * s; return h.face(`c${j}`, [[X2 - q, y, z], [X2 + q, y, z], [X2 + q, y + s * 0.92, z], [X2 - q, y + s * 0.92, z]], ["#d9694a", "#e8b04b", "#4f9d8a"][j % 3]); })}</>); }
    else if (u.what === "target") put(key, z, <>{[1, 0.75, 0.5, 0.25].map((k, j) => h.face(`r${j}`, Array.from({ length: 22 }, (_, q) => [x + Math.cos((q / 22) * 6.2832) * w * k, H + Math.sin((q / 22) * 6.2832) * w * k, z]), ["#f6f1e6", "#2f6fd0", "#e4483a", "#f6d34a"][j]))}{h.bar("l", [[x, 0, z - 0.1], [x, H - w, z - 0.1]], 0.08, "#8d6530")}</>);
    else if (u.what === "bench" || u.what === "stage") { const d = u.what === "stage" ? 2.4 : 0.6; put(key, z + (u.what === "stage" ? -d : d), <>{h.face("f", [[x - w / 2, 0, z + d], [x + w / 2, 0, z + d], [x + w / 2, H, z + d], [x - w / 2, H, z + d]], u.what === "stage" ? "#4b3f58" : "#8a5a34")}{h.face("t", [[x - w / 2, H, z + d], [x + w / 2, H, z + d], [x + w / 2, H, z - d], [x - w / 2, H, z - d]], u.what === "stage" ? "#75658a" : "#b07d4c")}{h.bar("e", [[x - w / 2, H, z + d], [x + w / 2, H, z + d]], 0.06, u.what === "stage" ? "#f0b429" : "#6f4526")}</>); }
  });
  return out;
}

/** the ball with its shade on the ground */
export function ballOf(g: GameNow, p: ViewProps): Drawn | null {
  const b = g.ball; if (!b) return null; const h = hand(p), s = h.at(b.at); if (s.z < NEAR) return null; const ground = h.at([b.at[0], 0, b.at[2]]), R = Math.max(5, seenR(b) * s.k * METRE * (b.r < 0.06 ? 1.5 : 1.08)), a = b.turn % 6.2832, up = Math.max(0, b.at[1] - b.r), col = COLOUR[b.what] ?? ["#f4f1e8", "#3b3f4c"], spots = b.what === "football" ? [0, 1, 2].map((i) => { const t = a + (i * 6.2832) / 3; return <circle key={i} cx={f1(s.x + Math.cos(t) * R * 0.52)} cy={f1(s.y + Math.sin(t) * R * 0.52)} r={f1(R * 0.26)} fill={col[1]} />; }) : b.what === "disc" ? null : <path d={`M${f1(s.x - Math.cos(a) * R)} ${f1(s.y - Math.sin(a) * R)}Q${f1(s.x + Math.sin(a) * R * 0.6)} ${f1(s.y - Math.cos(a) * R * 0.6)} ${f1(s.x + Math.cos(a) * R)} ${f1(s.y + Math.sin(a) * R)}`} fill="none" stroke={col[1]} strokeWidth={f1(Math.max(1, R * 0.14))} />;
  const shade = b.held || up > 7 ? null : <ellipse cx={f1(ground.x)} cy={f1(ground.y)} rx={f1(R * (1.1 + up * 0.15))} ry={f1(R * 0.34)} fill="#120e18" opacity={(0.34 * Math.max(0.15, 1 - up / 5)).toFixed(2)} />;
  const body = b.what === "shuttle" ? <><path d={`M${f1(s.x)} ${f1(s.y)}l${f1(-R * 1.1)} ${f1(-R * 2.2)}h${f1(R * 2.2)}Z`} fill="#fbfaf4" stroke="#3b3f4c" strokeWidth={1.6} /><circle cx={f1(s.x)} cy={f1(s.y)} r={f1(R * 0.62)} fill="#e4573d" /></> : b.what === "disc" ? <ellipse cx={f1(s.x)} cy={f1(s.y)} rx={f1(R)} ry={f1(R * 0.3)} fill={col[0]} stroke={col[1]} strokeWidth={2} /> : b.what === "arrow" ? <path d={`M${f1(s.x)} ${f1(s.y)}l${f1(R * 5)} ${f1(R * 1.6)}`} stroke={col[1]} strokeWidth={f1(Math.max(2, R * 0.4))} /> : <><circle cx={f1(s.x)} cy={f1(s.y)} r={f1(R)} fill={col[0]} stroke={col[1]} strokeWidth={f1(Math.max(1.6, R * 0.1))} />{spots}</>;
  return { key: "ball", z: far(p, b.at[0], b.at[2]) - HERE, y: rowOf(b.at[2] + 0.05), node: <><g key="sh">{shade}</g>{styled(p, body, "ball")}</> };
}
const COLOUR: Record<string, [string, string]> = { football: ["#fbfaf4", "#23262f"], basketball: ["#e2803a", "#5a2d14"], cricket_ball: ["#c1322b", "#fff0dc"], tennis_ball: ["#d8ec4a", "#ffffff"], volleyball: ["#fdf6df", "#3f6fb5"], coconut: ["#7a5232", "#3f2815"], stone: ["#9b968c", "#5d594f"], puck: ["#23262f", "#4b4f5a"], disc: ["#f0b429", "#8a5a14"], marble: ["#4aa3a8", "#e9f6f6"], ring: ["#e4483a", "#ffffff"] };

/** a bat, a racket, a stick: from the grip to its tip, metres */
export function toolOf(t: NonNullable<PlayerNow["tool"]>, p: ViewProps, key: string): React.ReactNode {
  const h = hand(p), q = (u: number): P3 => [0, 1, 2].map((i) => t.a[i] + (t.b[i] - t.a[i]) * u) as P3, A = h.at(q(0)), B = h.at(q(1)); if (A.z < NEAR || B.z < NEAR) return null; const k = ((A.k + B.k) / 2) * METRE, M = (u: number) => h.at(q(u)), line = (u: number, v: number, w: number, c: string) => { const a = M(u), b = M(v); return <path key={`${u}${c}`} d={`M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}`} stroke={c} strokeWidth={f1(Math.max(2, w * k))} strokeLinecap="round" fill="none" />; };
  if (/racket|paddle/.test(t.what)) { const c = M(0.76), ang = (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI, rx = Math.max(6, 0.15 * k), ry = Math.max(3, 0.115 * k), solid = t.what === "paddle"; return styled(p, <>{line(0, 0.55, 0.035, "#3b3f4c")}<g transform={`translate(${f1(c.x)} ${f1(c.y)}) rotate(${f1(ang)})`}><ellipse rx={f1(rx)} ry={f1(ry)} fill={solid ? "#c93a2e" : "#ffffff"} fillOpacity={solid ? 1 : 0.35} stroke="#e0523f" strokeWidth={f1(Math.max(2.4, 0.024 * k))} />{solid ? null : <path d={[-0.5, 0, 0.5].map((v) => `M${f1(v * rx)} ${f1(-ry * 0.8)}V${f1(ry * 0.8)}M${f1(-rx * 0.8)} ${f1(v * ry)}H${f1(rx * 0.8)}`).join("")} stroke="#8d949e" strokeWidth={1.2} fill="none" />}</g></>, key); }
  return styled(p, t.what === "bat" ? <>{line(0, 0.4, 0.035, "#3b3f4c")}{line(0.42, 0.97, 0.125, "#8d6530")}{line(0.42, 0.97, 0.1, "#ecc98a")}</> : t.what === "hockey_stick" ? <>{line(0, 0.98, 0.045, "#8d6530")}{line(0.9, 1, 0.09, "#d9a862")}</> : <>{line(0, 0.5, 0.045, "#8d6530")}{line(0.45, 0.98, 0.075, "#d2a468")}</>, key);
}

// ───────────── people without a name ─────────────
const CARD: Record<PlayerNow["act"], Pose> = { ready: "ready", watch: "idle", run: "walk", strike: "strike", dive: "cheer", cheer: "cheer", slump: "slump", down: "idle", sit: "sit_edge" };
/** a player nobody knows by name: the style's own card in the shirt of the side */
export function playerOf(q: PlayerNow, side: number, p: ViewProps, frame: number, defs: Map<string, React.ReactNode>): Drawn | null {
  const h = hand(p), flat = q.by === "none", roll = q.free.roll, soles: P3 = flat ? [q.at[0] - Math.sin(-roll * RAD) * 0.5 * q.h, q.at[1] - Math.cos(roll * RAD) * 0.5 * q.h, q.at[2]] : q.at, s = h.at(soles); if (s.z < NEAR || s.x < -400 || s.x > 1480) return null;
  const down = q.act === "down", unit = (s.k * METRE * q.h) / 100, rel = ((((q.yaw - (p.yaw ?? 0)) % 360) + 540) % 360) - 180, back = Math.abs(rel) > 100, face = rel < -20 ? -1 : 1, reach = q.free.reach?.hand, pose: Pose = q.act === "strike" && (reach || !q.free.reach?.foot) ? (q.free.armN[0] > 100 ? "wave" : "ready") : CARD[q.act], n = pose === "walk" ? Math.floor(q.step * 4) % 4 : pose === "cheer" && !flat ? Math.floor(frame / 6) % 3 : pose === "ready" ? Math.floor(frame / 11) % 2 : flat ? 2 : 0;
  const outfit: Outfit = { top: "tee", bottom: q.tool ? "trousers" : "shorts", head: "short", extra: "none" }, team = TEAM[side % TEAM.length], vars = { "--top": team[0], "--bot": team[1], "--acc": team[1], "--skin": ["#c68a5e", "#8d5a3b", "#e0ac80"][q.id.length % 3], "--hair": "#241a18", "--htop": team[0], "--hbot": team[1], "--hacc": team[1], "--sil": "#3a3140", "--sild": team[0] }, body: BodyType = (["slim", "tall", "slim", "broad"] as const)[(q.id.length + (q.id.charCodeAt(q.id.length - 1) || 0)) % 4];
  const id = `${p.uid}p${body}${outfit.bottom}${pose}${n}${back ? 1 : 0}`, node = cardDef(p, id, defs, { body, outfit, pose, frame: n, back }), k = (unit * 100) / BODY[body].h, tilt = down ? q.free.pitch * -1 * face : -roll, edge = EDGE_POSES.has(pose) ? -0.27 * q.h * s.k * METRE : 0, g = h.at([soles[0], 0, soles[2]]);
  void node; return { key: `pl${q.id}`, z: far(p, soles[0], soles[2]), y: rowOf(soles[2]), node: <><ellipse key="s" cx={f1(g.x)} cy={f1(g.y)} rx={f1(26 * unit)} ry={f1(6 * unit)} fill="#120e18" opacity={0.26} /><use key="u" href={`#${id}`} transform={`translate(${f1(s.x)} ${f1(s.y + edge)}) rotate(${f1(-tilt)}) scale(${(k * face).toFixed(3)} ${k.toFixed(3)})`} style={vars as React.CSSProperties} /></> };
}
function cardDef(p: ViewProps, id: string, defs: Map<string, React.ReactNode>, c: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean }): string { if (!defs.has(id)) defs.set(id, <g id={id} key={id}>{p.Card ? <p.Card {...c} ghost={false} /> : <CardArt style={p.hand ?? "flat"} {...c} ghost={false} />}</g>); return id; }

/** many people: rows of heads far off, cards nearer by; one entry a row, so the cast can stand between the rows */
export function formationOf(f: FormationNow, p: ViewProps, defs: Map<string, React.ReactNode>, key: string): Drawn[] {
  // (rows as the lens has them, so they are right from the side too)
  const h = hand(p), rows = new Map<number, { z: number; y: number; n: React.ReactNode[] }>(), at = (x: number, z: number) => { const d = far(p, x, z), k = Math.round(d / (0.8 * METRE)); let r = rows.get(k); if (!r) rows.set(k, (r = { z: k * 0.8 * METRE, y: rowOf(z), n: [] })); return r; };
  f.steps.forEach((s, i) => { const n = <g key={`st${i}`}>{h.face("f", [[s.x0, s.y - s.rise, s.z], [s.x1, s.y - s.rise, s.z], [s.x1, s.y, s.z], [s.x0, s.y, s.z]], "#6f7683")}{h.face("t", [[s.x0, s.y, s.z], [s.x1, s.y, s.z], [s.x1, s.y, s.z - 0.85], [s.x0, s.y, s.z - 0.85]], "#8f96a3")}</g>; at((s.x0 + s.x1) / 2, s.z - 0.45).n.unshift(<React.Fragment key={`s${i}`}>{styled(p, n, `${key}s${i}`)}</React.Fragment>); });
  for (const b of f.bands) {
    // one shape: shoulders and heads along the top, arms where the wave has them up
    const a0 = h.at([b.x0, b.y, b.z]), a1 = h.at([b.x1, b.y, b.z]); if (a0.z < NEAR || a1.z < NEAR) continue; const k = ((a0.k + a1.k) / 2) * METRE, tall = b.seated ? 1.25 : 1.62, r = 0.115 * k, lo = Math.max(b.x0, b.x0 + ((-60 - a0.x) / (a1.x - a0.x)) * (b.x1 - b.x0)), hi = Math.min(b.x1, b.x0 + ((1140 - a0.x) / (a1.x - a0.x)) * (b.x1 - b.x0)); if (!(hi > lo)) continue; let first = Math.ceil((lo - b.x0) / b.step), last = Math.floor((hi - b.x0) / b.step); if (last - first > 90) { const m = (first + last) / 2; first = Math.floor(m - 45); last = Math.ceil(m + 45); } let d = "", arms = "";
    for (let i = first; i <= last; i++) { const x = b.x0 + i * b.step, s = h.at([x, b.y, b.z]), y = s.y - tall * k * (1 + 0.05 * Math.sin(i * 7.3)), up = b.up(x), w = 0.24 * k; d += `M${f1(s.x - r)} ${f1(y + r)}a${f1(r)} ${f1(r)} 0 1 1 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 1 ${f1(-2 * r)} 0M${f1(s.x - w)} ${f1(s.y)}V${f1(y + r * 3.1)}Q${f1(s.x)} ${f1(y + r * 1.5)} ${f1(s.x + w)} ${f1(y + r * 3.1)}V${f1(s.y)}Z`; if (up > 0.15) arms += `M${f1(s.x - w * 0.8)} ${f1(y + r * 3)}L${f1(s.x - w * 1.1)} ${f1(y + r * 3 - up * 0.62 * k)}M${f1(s.x + w * 0.8)} ${f1(y + r * 3)}L${f1(s.x + w * 0.95)} ${f1(y + r * 3 - up * 0.6 * k)}`; }
    const c = shaded(b.vars["--top"] ?? "#4a4657", p.dark ? 0.42 : 0.5 + 0.03 * (b.row % 3)); at((b.x0 + b.x1) / 2, b.z).n.push(<g key={`b${b.row}${b.x0.toFixed(0)}`}>{styled(p, <><path d={d} fill={c} />{arms ? <path d={arms} fill="none" stroke={c} strokeWidth={f1(Math.max(2, 0.075 * k))} strokeLinecap="round" /> : null}</>, `${key}b${b.row}`)}</g>);
  }
  // five ways to look, each in everybody's own colours: a drawing used again costs next to nothing
  const byI = [...f.members].sort((a, b) => a.i - b.i), look = new Map(byI.map((m, n) => [m.i, n < LOOKS ? m : { ...m, body: byI[n % LOOKS].body, outfit: byI[n % LOOKS].outfit }]));
  for (const m of [...look.values()].sort((a, b) => far(p, b.at[0], b.at[2]) - far(p, a.at[0], a.at[2]) || a.i - b.i)) { const n = memberOf(m, p, defs, h); if (n) at(m.at[0], m.at[2]).n.push(n); }
  return [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([k, r]) => ({ key: `${key}${k}`, z: r.z, y: r.y, node: <>{r.n}</> }));
}
const LOOKS = 5;
function memberOf(m: MemberAt, p: ViewProps, defs: Map<string, React.ReactNode>, h: ReturnType<typeof hand>): React.ReactNode {
  const s = h.at([m.at[0], m.at[1] + m.hop, m.at[2]]); if (s.z < NEAR || s.x < -160 || s.x > 1240) return null; const k = (s.k * METRE * 1.7) / 100, rel = ((((m.yaw - (p.yaw ?? 0)) % 360) + 540) % 360) - 180, back = m.back || Math.abs(rel) > 100, id = `${p.uid}c${m.body}.${m.outfit.top}.${m.outfit.bottom}.${m.outfit.head}.${m.outfit.extra}.${m.pose}.${m.frame}.${back ? 1 : 0}`.replace(/[^a-zA-Z0-9_.-]/g, "");
  cardDef(p, id, defs, { body: m.body, outfit: m.outfit, pose: m.pose, frame: m.frame, back }); return <use key={m.i} href={`#${id}`} transform={`translate(${f1(s.x)} ${f1(s.y)})${m.rot ? ` rotate(${f1(m.rot)})` : ""} scale(${(k * (rel < -20 ? -1 : 1)).toFixed(3)} ${k.toFixed(3)})`} style={m.vars as React.CSSProperties} />;
}
const shaded = (c: string, k: number) => (/^#[0-9a-f]{6}$/i.test(c) ? `#${[1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k + 40 * (1 - k)).toString(16).padStart(2, "0")).join("")}` : c);
/** the tools in the hands of the cast lie just before whoever holds them */
export const toolsOf = (g: GameNow, p: ViewProps): Drawn[] => g.players.flatMap((q) => (q.tool ? [{ key: `tl${q.id}`, z: far(p, q.at[0], q.at[2]) - 2 * HERE, y: rowOf(q.at[2] + 0.12), node: toolOf(q.tool, p, `tl${q.id}`) }] : []));
