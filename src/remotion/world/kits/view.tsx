import React from "react";
import { add, at, cross, dot, mul, sub, unit, way, type P3 } from "../../recipe/math";
import { fromMetres, METRE } from "../../stage/room";
import { restyle, type Paint } from "../../stage/restyle";
import { gripAt, type MachineNow } from "../assembly";
import { bent, ring, tone, type Shape } from "./shapes";

/**
 * A MACHINE ON PAPER, from any side: each solid as the flat shape it shows this lens, the farther first, its walls before or behind
 * whoever is aboard, in the style's own pen. The same numbers as in 3D (stage3d/moving3.ts), so a hand is on the bar it holds.
 */
export type To = (room: P3) => { x: number; y: number; z: number; k: number };
type Pt = { x: number; y: number; z: number; k: number };
type Bit = { d: string; fill?: string; line?: boolean; op?: number; w?: number; c?: string };
const INK = "#1d1b2e", f1 = (v: number) => (Number.isFinite(v) ? Math.max(-9e3, Math.min(9e3, v)).toFixed(1) : "0");
const area = (q: readonly Pt[]) => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; s += a.x * b.y - b.x * a.y; } return s / 2; };
const poly = (q: readonly { x: number; y: number }[], close = true) => (q.length < 2 ? "" : `M${q.map((p) => `${f1(p.x)} ${f1(p.y)}`).join("L")}${close ? "Z" : ""}`);
/** the outline round some points */
function round<T extends { x: number; y: number }>(l: readonly T[]): T[] {
  const p = [...l].sort((a, b) => a.x - b.x || a.y - b.y); if (p.length < 4) return p; const x = (o: T, a: T, b: T) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x), half = (q: T[]) => { const h: T[] = []; for (const c of q) { while (h.length > 1 && x(h[h.length - 2], h[h.length - 1], c) <= 0) h.pop(); h.push(c); } h.pop(); return h; }; return [...half(p), ...half([...p].reverse())];
}
/** what one sees inside a hull that is cut open: pale, so that people read against it */
const LINING = "#cdc6b6";
const LIGHT = unit([-0.45, 0.8, 0.5]);
const newell = (p: readonly P3[]): P3 => { let n: P3 = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n = add(n, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]); } return unit(n); };
/** a side's own light: up is bright, what looks down is dark */
const lit = (c: string, n: P3) => { const k = dot(n, LIGHT); return tone(c, k > 0.55 ? 0.14 : k > 0.1 ? 0 : k > -0.35 ? -0.13 : -0.26); };
const dome: P3[] = (() => { const o: P3[] = [[0, 1, 0], [0, -1, 0]]; for (const a of [-60, -30, 0, 30, 60]) for (let i = 0; i < 14; i++) { const q = (i / 14) * Math.PI * 2, r = Math.cos((a * Math.PI) / 180); o.push([Math.cos(q) * r, Math.sin((a * Math.PI) / 180), Math.sin(q) * r]); } return o; })();

type Eye = { to: (world: P3) => Pt; cut: boolean };
const facing = (e: Eye, q: readonly P3[]) => area(q.map(e.to)) < 0;
/** is this side of something at p turned to the lens? */
function sees(e: Eye, p: P3, n: P3): boolean { return facing(e, ring(p, n, 0.05, 4)); }

/** the flat shapes of one solid, and the order it is painted in: walls seen from inside, what is within, walls seen from outside */
function solid(e: Eye, s: Shape, put: (p: P3) => P3, turn: (n: P3) => P3, now: MachineNow, shell: boolean): { rank: number; bits: Bit[]; z: number }[] {
  const T = (p: P3) => e.to(put(p)), c = s.c, op = s.fin === "glass" && s.k !== "mark" ? 0.42 : undefined;
  const mid: P3 = s.k === "box" || s.k === "ball" ? s.at : s.k === "tube" || s.k === "lathe" ? mul(add(s.a, s.b), 0.5) : s.k === "hull" ? [0, 0, 0] : s.k === "rope" ? [0, 0, 0] : mul(s.pts.reduce(add, [0, 0, 0] as P3), 1 / s.pts.length), rank = s.out ? (sees(e, put(mid), turn(s.out)) ? 1 : -1) * (s.rank ?? 1) : 0, z = T(mid).z;
  if (T(mid).z < 0.5) return []; const one = (bits: Bit[]) => [{ rank, bits: bits.filter((b) => b.d), z }];
  /** a band of shade on the side that is turned from the light */
  const shade = (pts: { p: P3; n: P3 }[]): Bit[] => { const q = pts.filter(({ p, n }) => { const w = turn(n); return dot(w, LIGHT) < -0.12 && e.to(add(put(p), mul(w, 0.02))).z <= T(p).z + 1e-4; }).map(({ p }) => T(p)); return q.length > 4 ? [{ d: poly(round(q)), fill: tone(c, -0.2) }] : []; };
  if (s.k === "box") {
    const [w, h, d] = s.size.map((v) => v / 2), [tx, tz] = s.top ?? [1, 1], le = s.lean ?? 0, [x, y, zz] = s.at, P = (i: number, j: number, k: number): P3 => put(j > 0 ? [x + i * w * tx + le, y + h, zz + k * d * tz] : [x + i * w, y - h, zz + k * d]);
    const faces: P3[][] = [[P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)], [P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1)], [P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)], [P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)], [P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)], [P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)]];
    return one(faces.filter((q) => facing(e, q)).map((q) => ({ d: poly(q.map(e.to)), fill: s.fin === "glow" ? c : lit(c, newell(q)), line: true })));
  }
  if (s.k === "tube" || s.k === "lathe") {
    const ax = unit(sub(s.b, s.a)), secs = s.k === "tube" ? [[0, s.r], [1, s.r2 ?? s.r]] : bent(s.r), big = Math.max(...secs.map((q) => q[1])), n = big > 0.25 ? 20 : 12, at0 = (u: number) => add(s.a, mul(sub(s.b, s.a), u)), rings = (k: number, u0 = 0, u1 = 1) => secs.map(([u, r]) => { const o = at0(u0 + (u1 - u0) * u); return ring(o, ax, Math.max(0.004, r * k), n).map((p) => ({ p, n: unit(sub(p, o)) })); });
    const all = rings(1).flat(), sil = poly(round(all.map(({ p }) => T(p))));
    // cut open: its own colour is only the rim of it, and the inside is seen with whoever sits there
    if (shell && e.cut) return s.on ? [{ rank: -3, bits: [{ d: sil, fill: c }], z }] : [{ rank: -3, bits: [{ d: sil, fill: c, line: true }], z }, { rank: -2, bits: [{ d: poly(round(rings(0.9, 0.035, 0.955).flat().map(({ p }) => T(p)))), fill: s.fin === "glass" ? tone(c, 0.5) : LINING, line: true }], z }];
    const ends: Bit[] = [[s.b, ax, secs[secs.length - 1][1]] as const, [s.a, mul(ax, -1), secs[0][1]] as const].flatMap(([p, nn, r]) => { if (r < 0.03) return []; const q = ring(p, nn, r, n).map(put); return facing(e, q) ? [{ d: poly(q.map(e.to)), fill: lit(c, turn(nn)), line: r > 0.08 }] : []; });
    return [{ rank: rank || (shell ? 1 : 0), bits: [{ d: sil, fill: c, line: true, op }, ...(op || s.fin ? [] : shade(all)), ...(op ? [] : ends)], z }];
  }
  if (s.k === "ball") { const pts = dome.map((q) => ({ p: add(s.at, [(q[0] * s.size[0]) / 2, (q[1] * s.size[1]) / 2, (q[2] * s.size[2]) / 2]), n: unit([q[0] / s.size[0], q[1] / s.size[1], q[2] / s.size[2]]) })); return [{ rank: rank || (shell && !op ? 1 : shell && op && e.cut ? -2 : shell ? 1.5 : 0), bits: [{ d: poly(round(pts.map(({ p }) => T(p)))), fill: c, line: true, op }, ...(s.fin || Math.max(...s.size) < 0.16 ? [] : shade(pts))], z }]; }
  if (s.k === "plate") {
    const nn = newell(s.pts), A = dot(nn, s.thick) > 0 ? [...s.pts].reverse() : s.pts, B2 = A.map((p) => add(p, s.thick)).reverse(), sides = A.map((p, i) => { const q = A[(i + 1) % A.length]; return [p, add(p, s.thick), add(q, s.thick), q].map(put); }).filter((q) => facing(e, q)), wide = T(mid), other = T(add(mid, s.thick)), deep = Math.hypot(wide.x - other.x, wide.y - other.y) > 1.5, fa = facing(e, A.map(put)), face = (fa ? A : B2).map(put);
    return [{ rank: rank || (shell ? 1 : 0), bits: [...(deep && !op ? [...(A.length > 9 ? [{ d: A.length > 40 ? "" : poly(round([...A, ...B2].map(T))), fill: tone(c, -0.2), line: true }] : []), ...sides.map((q): Bit => ({ d: poly(q.map(e.to)), fill: lit(tone(c, -0.08), newell(q)), line: A.length <= 9 }))] : []), { d: poly(face.map(e.to)), fill: s.fin ? c : lit(c, newell(face)), line: true, op }].filter((b) => b.d), z }];
  }
  if (s.k === "hull") {
    const R = s.ribs, side = (k: 1 | -1, lv: 0 | 1 | 2) => R.map((r): P3 => (lv === 0 ? [r.x, r.y1, k * r.w] : lv === 1 ? [r.x, r.y0 + (r.y1 - r.y0) * 0.34, k * r.w * 0.8] : [r.x, r.y0, k * r.w * 0.22])), out: { rank: number; bits: Bit[]; z: number }[] = [];
    const rim = [...side(1, 0), ...side(-1, 0).reverse()].map(put); if (facing(e, rim)) out.push({ rank: -2, bits: [{ d: poly(rim.map(e.to)), fill: s.inside, line: true }], z });
    for (const k of [1, -1] as const) { const [a, b, g] = [side(k, 0), side(k, 1), side(k, 2)].map((l) => l.map(put)), strip = (u: P3[], v: P3[], col: string) => { const on = R.slice(1).map((_, i) => facing(e, k > 0 ? [v[i], v[i + 1], u[i + 1], u[i]] : [v[i + 1], v[i], u[i], u[i + 1]])), res: Bit[] = []; for (let i = 0; i < on.length; ) { if (!on[i]) { i++; continue; } let j = i; while (j < on.length && on[j]) j++; res.push({ d: poly([...u.slice(i, j + 1), ...v.slice(i, j + 1).reverse()].map(e.to)), fill: col, line: true }); i = j; } return res; };
      const low = strip(b, g, tone(c, -0.24)), up = strip(a, b, c); if (up.length + low.length) out.push({ rank: 1, bits: [...low, ...up], z: T([R[Math.floor(R.length / 2)].x, 0, k * 0.5]).z }); }
    const t = R[0]; if (t.w > 0.2) { const q: P3[] = ([[t.x, t.y0, -t.w * 0.22], [t.x, t.y0, t.w * 0.22], [t.x, t.y0 + (t.y1 - t.y0) * 0.34, t.w * 0.8], [t.x, t.y1, t.w], [t.x, t.y1, -t.w], [t.x, t.y0 + (t.y1 - t.y0) * 0.34, -t.w * 0.8]] as P3[]).map(put); if (facing(e, q)) out.push({ rank: 1.1, bits: [{ d: poly(q.map(e.to)), fill: tone(c, -0.1), line: true }], z }); }
    return out;
  }
  if (s.k === "line" || s.k === "rope") {
    let q: Pt[]; if (s.k === "line") q = s.pts.map(T); else { const a = now.parts.get(s.from[0]), b = now.parts.get(s.to[0]); if (!a || !b) return []; q = [at(a, s.from[1]), at(b, s.to[1])].map(e.to); } if (q.some((p) => p.z < 0.4)) return [];
    const k = q.reduce((o, p) => o + p.k, 0) / q.length, w = Math.max(2, s.w * k * METRE); return [{ rank, z: s.k === "rope" ? q[0].z : z, bits: [{ d: poly(q, false), w, c, line: w > 7 }] }];
  }
  const q = s.pts.map(put); return facing(e, q) !== (shell && e.cut) ? [{ rank, bits: [{ d: poly(q.map(e.to)), fill: c }], z }] : [];
}

export type ViewProps = { ms: readonly MachineNow[]; /** room units through this frame's lens */ to: To; pen?: Paint; dark: boolean; uid: string; /** who sits where, the hips in metres */ riders?: { who: string; machine: string; at: P3 }[]; /** show this one open (an explaining shot) */ open?: string; night?: boolean };
/** What to paint, the farthest first, each with its distance; and how far whoever is aboard is, so that they are painted inside it. */
export function machineItems(p: ViewProps): { items: { key: string; z: number; node: React.ReactNode }[]; riderZ: Record<string, number>; /** how much lower than the people's own floor the land lies, room units (kits/mount.ts) */ low?: number } {
  const items: { key: string; z: number; node: React.ReactNode }[] = [], riderZ: Record<string, number> = {}, to = (w: P3) => p.to(fromMetres(w)), ink = (n: React.ReactNode, key: string) => (p.pen ? restyle(n, p.pen, { dark: p.dark, uid: `${p.uid}ma` }, key) : n);
  const dk = p.ms.find((n) => n.m.under && n.m.what.startsWith("underfoot deck ")), /* (measured at its planks, a little behind the people of the back row, who stand on it) */ deck = dk && to(at(dk.f, [0, 0, 0])).z + 0.3;
  for (const n of p.ms) {
    const aboard = (p.riders ?? []).filter((r) => r.machine === n.m.id), e: Eye = { to, cut: !!n.m.closed && (aboard.length > 0 || p.open === n.m.id) }, here = to(at(n.f, [0, n.m.size[1] * 0.4, 0])), /* (what drives on a ship's deck is before its rail, even where a page has it stand further back to be seen whole) */ base = deck !== undefined && !n.m.under && !/^(?:water|underwater|space)$/.test(n.m.goes?.on ?? "") ? Math.min(here.z, deck - 0.1) : n === dk && deck !== undefined ? Math.max(here.z, deck) : here.z; if (base < 0.5) continue;
    type Row = { rank: number; z: number; i: number; bits?: Bit[]; who?: string }; const rows: Row[] = aboard.map((r) => ({ rank: 0, z: to(r.at).z, i: 0, who: r.who }));
    for (const part of n.m.parts) {
      const f = n.parts.get(part.id)!, shell = part.layer === "shell", inside = part.layer === "inside"; if (inside && n.m.closed && !e.cut && part.id !== "engine") continue;
      const put = (q: P3) => at(f, q), turn = (v: P3) => unit(way(f, v)); let host: Row[] = [];
      for (const i of part.solids) { const s = n.m.shapes[i], got = solid(e, s, put, turn, n, shell); if (s.on && host.length) { const h = host[host.length - 1]; if (e.cut && shell) { const under = host[0]; got.forEach((g) => (s.k === "mark" ? h : under).bits!.push(...g.bits)); } else if (s.k !== "mark" || host.some((q) => q.rank >= 0 || !s.out)) got.forEach((g) => h.bits!.push(...g.bits)); continue; } host = got.map((g) => ({ ...g, i })); rows.push(...host); }
    }
    rows.sort((a, b) => a.rank - b.rank || b.z - a.z || a.i - b.i);
    let run: Row[] = [], k = 0; const sw = Math.max(2, Math.min(5.5, here.k * METRE * 0.016)), flush = () => { if (!run.length) return; const key = `${n.m.id}${k}`; items.push({ key: `m${key}`, z: base - 1e-4 * k++, node: ink(<g>{run.flatMap((r, i) => r.bits!.map((b, j) => b.w ? <React.Fragment key={`${i}.${j}`}>{b.line ? <path d={b.d} fill="none" stroke={INK} strokeWidth={f1(b.w + sw * 1.6)} strokeLinecap="round" strokeLinejoin="round" /> : null}<path d={b.d} fill="none" stroke={b.c} strokeWidth={f1(b.w)} strokeLinecap="round" strokeLinejoin="round" /></React.Fragment> : <path key={`${i}.${j}`} d={b.d} fill={b.fill} opacity={b.op} {...(b.line ? { stroke: INK, strokeWidth: +sw.toFixed(1), strokeLinejoin: "round" as const } : {})} />))}</g>, key) }); run = []; };
    if (!/^(?:water|underwater|space)$/.test(n.m.goes?.on ?? "") && n.f.p[1] - (n.low ?? 0) < 9) { const [L, , W] = n.m.size, up = Math.max(0, n.f.p[1] - (n.low ?? 0)), k0 = 1 / (1 + up * 0.25), q = Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, w = at(n.f, [Math.cos(a) * L * 0.52 * k0, 0, Math.sin(a) * W * 0.62 * k0]); return to([w[0] + 0.12, 0.01 + (n.low ?? 0), w[2]]); }); if (q.every((s) => s.z > 0.4)) items.push({ key: `sh${n.m.id}`, z: base + 40, node: <path data-own="1" d={`M${q.map((s) => `${f1(s.x)} ${f1(s.y)}`).join("L")}Z`} fill="#120c1c" opacity={0.34 * k0} /> }); }
    const under = givesOf(n, to, "under"); if (under) items.push({ key: `g${n.m.id}u`, z: base + 0.01, node: ink(under, `${n.m.id}gu`) });
    for (const r of rows) if (r.who) { flush(); riderZ[r.who] = base - 1e-4 * k++; } else run.push(r); flush();
    const over = givesOf(n, to, "over"); if (over) items.push({ key: `g${n.m.id}o`, z: base - 1e-4 * k - 0.01, node: ink(over, `${n.m.id}go`) });
  }
  const low = p.ms.find((n) => n.m.under)?.m.low; return { items, riderZ, ...(low ? { low: low * METRE } : {}) };
}

// ───────────── what it gives off ─────────────
const seeded = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
/** one puff of many: where it is, how big and how far gone (0 new .. 1 lost), metres. The same in 3D */
export type Puff = { at: P3; r: number; age: number };
/** the smoke, dust or foam of one of its outlets now: puffs are born at a steady beat and stay where they were born, while the machine goes on */
export function puffsOf(n: MachineNow, g: NonNullable<MachineNow["m"]["gives"]>[number]): Puff[] {
  const p = gripAt(n, g.at); if (!p) return []; const sec = n.r.sec, out: Puff[] = [], back = way(n.f, [-1, 0, 0]);
  if (g.with === "drive" && n.r.on <= 0) return [];
  if (n.m.goes?.by === "rocket" && n.m.goes.on === "space" && g.kind === "smoke") { // it spreads over the ground from under the fire, and goes on spreading when the rocket has left
    if (n.fire <= 0) return []; const lit = n.up > 0 ? Math.sqrt(n.up) + 1.2 : n.fire * 1.2, foot: P3 = [n.f.p[0], n.f.p[1] - n.up, n.f.p[2]]; for (let i = 0; i < 26; i++) { const q = i * 2.399, born = (i % 13) * 0.09, age = lit - born; if (age <= 0) continue; const run = 1 - Math.exp(-age * 0.9), far = 0.9 + run * (2.2 + 4.2 * seeded(i, 1)); out.push({ at: [foot[0] + Math.cos(q) * far, foot[1] + 0.35 + run * (0.3 + 1.1 * seeded(i, 2)), foot[2] + Math.sin(q) * far * 0.7], r: 0.4 + run * (0.55 + 0.75 * seeded(i, 3)), age: Math.min(0.6, age / 9) }); }
    if (n.up > 0.3) for (let i = 0; i < 9; i++) { const u = (i + 0.5) / 9; out.push({ at: [foot[0] + (seeded(i, 5) - 0.5) * 0.9, foot[1] + u * Math.max(0, n.up - 2.2), foot[2]], r: 0.55 + 0.5 * seeded(i, 6) + (1 - u) * 0.5, age: 0.25 + (1 - u) * 0.4 }); } return out;
  }
  if (g.kind === "dust") p[1] = n.f.p[1] + 0.04; // it comes up from the ground, wherever its outlet is
  const many = g.kind === "wake" ? 14 : g.kind === "dust" ? 9 : 10, life = g.kind === "wake" ? 2.4 : g.kind === "dust" ? 1.1 : 2.2, v = Math.max(n.v, g.with === "always" ? 0.4 : 0); if (g.kind === "dust" && n.v < 1.2 && n.m.goes?.by !== "rotor") return []; if (g.kind === "wake" && n.v < 0.3) return [];
  for (let i = 0; i < many; i++) { const beat = life / many, age = (((sec + i * beat) % life) + life) % life, id = Math.floor((sec + i * beat) / life) * many + i, u = age / life, s1 = seeded(id, 1) - 0.5, s2 = seeded(id, 2) - 0.5; if (n.m.goes?.by === "rotor" && g.kind === "dust") { if (n.up > 5) return []; const q = seeded(id, 3) * 6.283, far = 1.2 + u * 4; out.push({ at: [p[0] + Math.cos(q) * far, (n.low ?? 0) + 0.2 + u * 0.5, p[2] + Math.sin(q) * far * 0.7], r: 0.16 + u * 0.34, age: 0.4 + u * 0.6 }); continue; } const off = mul(back, v * age); out.push(g.kind === "wake" ? { at: [p[0] + off[0] + s1 * 0.5, p[1] + 0.05, p[2] + off[2] + s2 * (0.6 + u * 3)], r: 0.16 + u * 0.34, age: u } : { at: [p[0] + off[0] * 0.9 + s1 * 0.3, p[1] + (g.kind === "dust" ? 0.1 + u * 0.4 : u * 1.7), p[2] + off[2] * 0.9 + s2 * 0.4], r: g.kind === "dust" ? 0.07 + u * 0.2 : 0.12 + u * 0.42, age: u }); }
  return out;
}
/** a flame out of a nozzle: its root, the way it blows, how long and how wide it is now */
export function flameOf(n: MachineNow, at0: string): { p: P3; d: P3; l: number; r: number } | null {
  const p = gripAt(n, at0); const air = n.m.parts.some((q) => q.id === "envelope"); if (!p || (n.fire <= 0 && !air)) return null; if (air) return { p, d: way(n.f, [0, 1, 0]), l: 0.9 + 0.2 * Math.sin(n.r.sec * 31), r: 0.2 }; const up = n.m.goes?.by === "rocket" && n.m.goes.on === "space" && n.m.size[1] > n.m.size[0], t = n.r.sec, fl = 0.88 + 0.12 * Math.sin(t * 47) + 0.06 * Math.sin(t * 81 + 1), k = n.fire; return { p, d: up ? way(n.f, [0, -1, 0]) : way(n.f, [-1, 0, 0]), l: (up ? 1.1 + Math.min(2.6, n.up * 0.7) : 1.4) * k * fl * (n.m.size[up ? 1 : 0] / (up ? 12 : 7)), r: 0.52 * (0.6 + 0.4 * k) * (up ? n.m.size[0] / 3.4 : 0.9) };
}
function givesOf(n: MachineNow, to: (w: P3) => Pt, when: "under" | "over"): React.ReactNode {
  const out: React.ReactNode[] = []; for (const [j, g] of (n.m.gives ?? []).entries()) {
    if (g.kind === "fire") { if (when !== "under") continue; const f = flameOf(n, g.at); if (!f || f.l < 0.05) continue; const u = unit(cross(Math.abs(f.d[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], f.d)), t = n.r.sec; [["#e8542a", 1, 1.25], ["#f7a531", 0.72, 0.95], ["#fff0b8", 0.42, 0.6]].forEach(([c, l, r], i) => { const P = (a: number, b: number) => to(add(f.p, add(mul(f.d, a * f.l * (l as number)), mul(u, b * f.r * (r as number))))), w = 0.12 * Math.sin(t * 39 + i * 2), q = [P(0, -0.8), P(0.35, -1), P(0.72, -0.6 + w), P(1, w * 0.6), P(0.74, 0.55 + w), P(0.35, 1), P(0, 0.8)]; if (q.every((x) => x.z > 0.4)) out.push(<path key={`f${j}${i}`} d={`M${f1(q[0].x)} ${f1(q[0].y)}Q${f1(q[1].x)} ${f1(q[1].y)} ${f1(q[2].x)} ${f1(q[2].y)}L${f1(q[3].x)} ${f1(q[3].y)}L${f1(q[4].x)} ${f1(q[4].y)}Q${f1(q[5].x)} ${f1(q[5].y)} ${f1(q[6].x)} ${f1(q[6].y)}Z`} fill={c as string} />); }); continue; }
    if (g.kind === "light" || g.kind === "water") continue; const col = g.kind === "wake" ? "#f3fafa" : g.kind === "dust" ? "#cdb48c" : g.kind === "steam" ? "#f4f4f2" : "#d9d6d0", near = to(n.f.p).z;
    puffsOf(n, g).map((p) => ({ p, s: to(p.at) })).filter(({ s }) => s.z > 0.6 && (g.kind === "wake" ? when === "under" : (s.z > near) === (when === "under"))).sort((a, b) => b.s.z - a.s.z).forEach(({ p, s }, i) => { const r = p.r * s.k * METRE; if (r > 1) out.push(<ellipse key={`p${j}.${i}`} cx={f1(s.x)} cy={f1(s.y)} rx={f1(r)} ry={f1(r * (g.kind === "wake" ? 0.32 : 0.92))} fill={tone(col, i % 3 ? 0 : -0.07)} opacity={+(0.96 * (1 - Math.max(0, p.age - 0.45) / 0.55)).toFixed(2)} />); });
  }
  return out.length ? <g>{out}</g> : null;
}
