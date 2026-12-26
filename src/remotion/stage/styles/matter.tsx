import React from "react";
import type { P3 } from "../../recipe/math";
import { crossed, type WorldFull } from "../../world";
import { debrisOf, floodAt, isFlood, pathTo, runOf, signAt, strengthAt, wayOf } from "../../world/force";
import { breakerAt, breakerLine, FRONT, sea, TIP } from "../../world/surface";
import type { Force, WorldNow, WorldSurface } from "../../world/types";
import { fromMetres } from "../room";
import type { MatterProps } from "./common";

/**
 * The world's matter, plain: seas, a breaking wave, a flood front, fire, a blast, dust, bubbles and the dark of space for every
 * 2D style that has no hand of its own for them (ArtStyle.matter). In picture px (1080 x 1920); `to` puts the points there, so it
 * holds under any camera. Everything comes from WorldNow and the time alone.
 *   back   over the set, behind the people        mid  in front of the people's plane, close to them        front  nearest to us
 *   pal    [deep water, water, light water, foam, fire, dark, mud]; what is missing is taken from PLAIN
 * `surround` is what takes the place of the SKY where there is none: under water, in space. Draw it under the set.
 */
const PLAIN = ["#174a5e", "#2b7a92", "#8fc7d1", "#f2f8f6", "#ef7d22", "#141a26", "#85683f"] as const;
const W = 1080, H = 1920;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); }, f1 = (v: number) => (Number.isFinite(v) ? Math.round(clamp(v, -9000, 9000) * 10) / 10 : 0);
/** a number 0..1 that belongs to piece i for ever */
const r = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const hex = (c: string) => { const m = /^#([0-9a-f]{6})$/i.exec(c), n = m ? parseInt(m[1], 16) : 0x808080; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixc = (a: string, b: string, k: number) => { const x = hex(a), y = hex(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * clamp(k)).toString(16).padStart(2, "0")).join("")}`; };
const dot = (x: number, y: number, q: number) => (q > 0.4 ? `M${f1(x - q)} ${f1(y)}a${f1(q)} ${f1(q)} 0 1 1 ${f1(2 * q)} 0a${f1(q)} ${f1(q)} 0 1 1 ${f1(-2 * q)} 0` : "");
type Pt = { x: number; y: number; /** px a metre */ k: number; m: number };
type Kit = { pt: (x: number, y: number, z: number) => Pt; row: (z: number, y: number, at: (x: number) => number, step?: number, lo?: number, hi?: number) => Pt[]; c: string[]; now: WorldFull; n: (v: number) => number; uid: string; sec: number };

function kitOf(p: MatterProps): Kit {
  const pt = (x: number, y: number, z: number): Pt => { const s = p.to(fromMetres([x, y, z])); return { x: s.x, y: s.y, k: s.z > 0.05 ? s.k * 3.14 : 0, m: x }; };
  // the metres under each picture x of a row: a row stays a straight line under any lens, so two points of it tell the rest
  const row: Kit["row"] = (z, y, at, step = 27, lo = -Infinity, hi = Infinity) => {
    const a = p.to(fromMetres([0, y, z])), b = p.to(fromMetres([10, y, z])), n0 = a.x * a.z, dn = b.x * b.z - n0, dd = b.z - a.z, out: Pt[] = []; if (a.z <= 0.05 && b.z <= 0.05) return out;
    let was = -Infinity;
    for (let x = -40; x <= W + 40 + step; x += step) { const q = dn - x * dd; if (Math.abs(q) < 1e-9) continue; const m = clamp((10 * (x * a.z - n0)) / q, lo, hi); if (m === was) continue; was = m; const s = pt(m, at(m), z); if (s.k > 0) out.push(s); }
    return out;
  };
  return { pt, row, c: PLAIN.map((d, i) => (p.pal[i] && /^#[0-9a-f]{6}$/i.test(p.pal[i]) ? p.pal[i] : d)), now: p.now as WorldFull, n: (v) => Math.max(1, Math.round(v * p.q.particles)), uid: p.uid, sec: p.now.sec };
}
const poly = (q: readonly Pt[], close = true) => (q.length < 2 ? "" : `M${q.map((s) => `${f1(s.x)} ${f1(s.y)}`).join("L")}${close ? `L${f1(q[q.length - 1].x)} ${H + 60}L${f1(q[0].x)} ${H + 60}Z` : ""}`);
/** a strip under an edge, thick where `t` says: the light on the top of a wave */
const strip = (q: readonly Pt[], t: (s: Pt, i: number) => number) => (q.length < 2 ? "" : `M${q.map((s) => `${f1(s.x)} ${f1(s.y)}`).join("L")}L${q.map((s, i) => `${f1(s.x)} ${f1(s.y + Math.max(0, t(s, i)))}`).reverse().join("L")}Z`);

// ── the sea: rows of cut waves, far and pale to near and deep; the near ones stand in front of the people
const FAR = [-160, -80, -42, -23, -12.5, -6.4, -2.6, -0.35] as const;
function seaRows(k: Kit, s: WorldSurface, rows: readonly number[], see: number): React.ReactNode {
  const y0 = s.from?.[1] ?? 0, lo = s.from && s.from[0] > -9e3 ? s.from[0] : -Infinity, hi = s.to && s.to[0] < 9e3 ? s.to[0] : Infinity, A = Math.max(0.05, s.A ?? 0.3), [deep, mid, light, foam] = k.c;
  return rows.map((z, i) => {
    // far out, where a wave is thinner than the steps of the row, the sea is a line
    const flat = 1 - soft(25, 130, -z * (6 / Math.max(2, s.L ?? 8)));
    const now = new Map<number, ReturnType<typeof sea>>(), q = k.row(z, y0, (x) => { const h = sea(s, x, z, k.sec); now.set(x, h); return y0 + h.y * flat; }, 27, lo, hi); if (q.length < 2) return null;
    const away = soft(0, 1, Math.log(1 + Math.max(0, -z)) / Math.log(160)), body = mixc(mixc(deep, mid, 0.25 + away * 0.75), light, away * 0.55), near = z > 0.1;
    let tops = "", bits = "";
    for (let j = 1; j < q.length; j++) { const h = now.get(q[j].m)!, g = now.get(q[j - 1].m)!; if (h.foam > 0.2 && g.foam > 0.06 && r(Math.round(q[j].m * 1.7), i) > 0.22) tops += `M${f1(q[j - 1].x)} ${f1(q[j - 1].y + 2)}L${f1(q[j].x)} ${f1(q[j].y + 2)}`; if (h.foam > 0.4 && q[j].k > 45) for (let e = 0; e < 3; e++) bits += dot(q[j].x + (r(j, e) - 0.5) * 34, q[j].y + q[j].k * (0.02 + 0.13 * r(j, e + 3)), q[j].k * (0.012 + 0.035 * r(j, i + e)) * h.foam); }
    // long glints lie on the water between two rows
    let glint = ""; for (let j = 0; j < k.n(9); j++) { const a = q[Math.floor(r(j, i + 3) * q.length)], w = a.k * (0.25 + r(j, i + 7) * 0.8) * (0.55 + 0.45 * Math.sin(k.sec * 1.3 + j * 2)), y = a.y + a.k * (0.16 + r(j, i + 9) * 0.7) * (0.35 + A); if (w > 7) glint += `M${f1(a.x - w / 2)} ${f1(y)}q${f1(w / 2)} ${f1(-w * 0.07)} ${f1(w)} 0`; }
    const kk = q[q.length >> 1].k;
    return <g key={z} opacity={near && see > 0 ? see : undefined}>
      <path d={poly(q)} fill={body} />
      <path d={strip(q, (a) => { const h = now.get(a.m)!; return a.k * A * (0.1 + 0.42 * clamp(0.5 + (0.5 * h.y) / A)) * (0.72 - 0.5 * clamp(h.n[0] * 2.5, -0.55, 0.9)); })} fill={mixc(body, light, 0.34)} />
      {glint ? <path d={glint} stroke={mixc(body, light, 0.6)} strokeWidth={clamp(kk * 0.018, 1.6, 6)} fill="none" strokeLinecap="round" /> : null}
      {tops ? <path d={tops} stroke={foam} strokeWidth={clamp(kk * 0.055, 2, 15)} strokeLinecap="round" fill="none" /> : null}
      {bits ? <path d={bits} fill={foam} /> : null}
    </g>;
  });
}

/** the same hand with brown water in it */
const muddy = (k: Kit): Kit => { const [, , , foam, , dark, mud] = k.c; return { ...k, c: [mixc(mud, dark, 0.42), mud, mixc(mud, "#cdb98f", 0.5), mixc(foam, mud, 0.3), ...k.c.slice(4)] }; };
/** what a flood takes along, half under water: a barrel, a crate, a plank, a chair, a trunk, a rock */
function afloat(k: Kit, what: string, at: P3, size: number, turn: number, key: React.Key, dry = false): React.ReactNode {
  const c = k.pt(...at); if (!c.k || c.x < -300 || c.x > W + 300) return null; const q = size * c.k, wood = "#9a6a3c", low = "#6d4726", pale = "#c08d55", R = (x: number, y: number, w: number, h: number, f: string, rx = 0) => <rect x={f1(x * q)} y={f1(y * q)} width={f1(w * q)} height={f1(h * q)} rx={f1(rx * q)} fill={f} />, wet = mixc(k.c[6], k.c[5], 0.12);
  const it = /barrel|drum|keg/.test(what) ? <>{R(-0.34, -0.5, 0.68, 0.95, "#b5532f", 0.14)}{R(-0.36, -0.34, 0.72, 0.09, "#5b3a28")}{R(-0.36, 0.06, 0.72, 0.09, "#5b3a28")}{R(-0.26, -0.5, 0.12, 0.95, "#d4754d", 0.06)}</>
    : /chair|stool|table|furniture/.test(what) ? <>{R(-0.34, -0.72, 0.09, 1.2, low)}{R(-0.34, -0.72, 0.64, 0.12, wood)}{R(-0.34, -0.46, 0.64, 0.1, pale)}{R(-0.36, -0.16, 0.76, 0.12, wood)}{R(0.3, -0.12, 0.09, 0.6, low)}</>
    : /plank|board|door|log|trunk|tree/.test(what) ? <>{R(-0.95, -0.14, 1.9, 0.28, /log|trunk|tree/.test(what) ? low : wood, /log|trunk|tree/.test(what) ? 0.14 : 0.03)}{R(-0.9, -0.09, 1.7, 0.05, pale)}</>
    : /rock|stone|boulder/.test(what) ? <path d={`M${f1(-0.5 * q)} ${f1(0.34 * q)}L${f1(-0.42 * q)} ${f1(-0.12 * q)}L${f1(-0.08 * q)} ${f1(-0.4 * q)}L${f1(0.36 * q)} ${f1(-0.24 * q)}L${f1(0.5 * q)} ${f1(0.34 * q)}Z`} fill="#7d7468" />
    : <>{R(-0.42, -0.42, 0.84, 0.8, wood)}{R(-0.42, -0.42, 0.84, 0.11, pale)}{R(-0.42, -0.06, 0.84, 0.08, low)}{R(-0.42, -0.42, 0.1, 0.8, pale)}{R(0.32, -0.42, 0.1, 0.8, low)}</>;
  return <g key={key}><g transform={`translate(${f1(c.x)} ${f1(c.y)}) rotate(${f1(turn)})`}>{it}</g>{dry ? null : <path d={`M${f1(c.x - q * 1.05)} ${f1(c.y + q * 0.16)}q${f1(q * 0.5)} ${f1(-q * 0.12)} ${f1(q * 1.05)} 0t${f1(q * 1.05)} 0L${f1(c.x + q * 0.8)} ${f1(c.y + q * 0.62)}Q${f1(c.x)} ${f1(c.y + q * 0.8)} ${f1(c.x - q * 0.8)} ${f1(c.y + q * 0.62)}Z`} fill={wet} />}{dry ? null : <path d={`M${f1(c.x - q * 1.05)} ${f1(c.y + q * 0.16)}q${f1(q * 0.5)} ${f1(-q * 0.12)} ${f1(q * 1.05)} 0t${f1(q * 1.05)} 0`} stroke={mixc(k.c[3], k.c[6], 0.35)} strokeWidth={clamp(c.k * 0.02, 1.5, 6)} fill="none" strokeLinecap="round" />}</g>;
}
/** things that drift by on water that stands over land */
export const DRIFT = ["barrel", "crate", "plank", "chair", "log", "crate", "barrel", "plank"] as const;
export const driftAt = (i: number, sec: number, y: number): { what: string; at: P3; size: number; turn: number } => { const near = i % 4 === 3, wide = 11, x = ((((r(i, 51) * wide + i * 2.9 + sec * (0.2 + 0.16 * r(i, 52))) % wide) + wide) % wide) - wide / 2; return { what: DRIFT[i % DRIFT.length], at: [x, y + 0.04 * Math.sin(sec * 1.7 + i * 2), near ? 0.9 + 0.5 * r(i, 53) : -0.9 - 3.6 * r(i, 53)], size: 0.34 + 0.16 * r(i, 54), turn: (r(i, 55) - 0.5) * 34 + 7 * Math.sin(sec * 1.3 + i) }; };
const drifting = (k: Kit, y: number, layer: MatterProps["layer"]): React.ReactNode => (y < 0.06 || layer === "mid" ? null : Array.from({ length: 8 }, (_, i) => driftAt(i, k.sec, y)).filter((b) => (layer === "front") === b.at[2] > 0).sort((a, b) => a.at[2] - b.at[2]).map((b, i) => afloat(k, b.what, b.at, b.size, b.turn, i)));

// ── a dam or a hillside behind a place, and how it gives way: cracks, then a hole with brown water shooting out; or a scar with mud and rocks running down
const BACK_Z = -9;
function bulk(k: Kit, s: WorldSurface): React.ReactNode {
  const [x0] = s.from ?? [-16, 0], [x1, h] = s.to ?? [16, 6], z = BACK_Z, P = (x: number, y: number) => k.pt(x, y, z), L = (q: Pt[]) => `M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}Z`, b = s.breaks, u = b ? k.sec - b.t : -9, old = b?.x === 0.001, go = old ? 1 : soft(0, 0.7, u), mud = k.c[6], dark = k.c[5], foam = k.c[3], kk = P(0, 1).k, out: React.ReactNode[] = [], N = 16; if (!kk) return null;
  // (its foot stands on ground of its own, which hides the town that is painted there)
  { const g = -4.2, a = k.pt(x0, 0, g), c = k.pt(x1, 0, g); if (a.k && c.k) out.push(<path key="a" d={L([P(x0, 0.05), P(x1, 0.05), c, a])} fill={s.mat === "dam" ? "#8b8468" : "#74904b"} />); }
  if (s.mat === "dam") {
    const wall = "#a9a79f", quad = (a: number, c: number, y0: number, y1: number) => L([P(a, y0), P(a, y1), P(c, y1), P(c, y0)]);
    out.push(<path key="w" d={quad(x0, x1, 0, h)} fill={wall} />, <path key="t" d={quad(x0, x1, h - 0.5, h)} fill={mixc(wall, "#ffffff", 0.35)} />, <path key="u" d={quad(x0, x1, h - 0.72, h - 0.5)} fill={mixc(wall, dark, 0.45)} />);
    let ribs = "", stain = ""; for (let i = -5; i <= 5; i++) { ribs += quad(i * 2.6 - 0.22, i * 2.6 + 0.22, 0, h - 0.72); stain += quad(i * 2.6 + 0.9, i * 2.6 + 1.2, h * (0.15 + 0.3 * r(i + 9, 1)), h - 0.72); } out.push(<path key="r" d={ribs} fill={mixc(wall, dark, 0.2)} />, <path key="s" d={stain} fill={mixc(wall, "#4e6a5c", 0.4)} opacity={0.5} />);
    // cracks that leak long before
    let crack = ""; for (let j = 0; j < 5; j++) { let x = (j - 2) * 0.7, y = h * 0.62; const a = P(x, y); crack += `M${f1(a.x)} ${f1(a.y)}`; for (let e = 1; e < 6; e++) { x += (r(j, e) - 0.5) * 0.9 + (j - 2) * 0.16; y += (j % 2 ? 0.45 : -0.5) * (0.6 + r(e, j)); const q = P(x, clamp(y, 0.1, h - 0.8)); crack += `L${f1(q.x)} ${f1(q.y)}`; } } out.push(<path key="c" d={crack} fill="none" stroke={mixc(wall, dark, 0.75)} strokeWidth={Math.max(3, kk * 0.05)} strokeLinejoin="round" />);
    if (go > 0) {
      const R = (b!.r ?? 2) * go, edge = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, q = R * (0.8 + 0.35 * r(i, 3)); return P(Math.cos(a) * q * 1.15, Math.max(0, h * 0.5 + Math.sin(a) * q * 1.1)); }), notch = L([P(-R * 0.8, h * 0.5), P(-R * 1.1, h + 0.05), P(R * 1.05, h + 0.05), P(R * 0.75, h * 0.5)]);
      out.push(<path key="h" d={L(edge)} fill={mixc(mud, dark, 0.5)} stroke={mixc(wall, dark, 0.6)} strokeWidth={kk * 0.09} strokeLinejoin="round" />, go > 0.8 ? <path key="n" d={notch} fill={mixc(mud, dark, 0.35)} /> : null);
      // the water comes through and falls, wider and wider, white at its edges
      const w0 = R * 0.95, w1 = R * (1.2 + 1.5 * soft(0, 1.6, old ? 9 : u)), foot = k.pt(0, 0, z + 1.5), top = P(0, h * (go > 0.8 ? 0.94 : 0.62)), side = (d: 1 | -1) => Array.from({ length: 9 }, (_, i) => { const v = i / 8; return { x: top.x + d * (w0 + (w1 - w0) * v * v) * kk * (1 + 0.05 * Math.sin(i * 2.1 + k.sec * 9)), y: top.y + (foot.y - top.y) * v }; }), a = side(-1), c = side(1), body = `M${a.map((q) => `${f1(q.x)} ${f1(q.y)}`).join("L")}L${c.reverse().map((q) => `${f1(q.x)} ${f1(q.y)}`).join("L")}Z`;
      let run = "", spray = ""; for (let j = 0; j < k.n(34); j++) { const e = r(j, 6) * 2 - 1, v = ((k.sec * (0.9 + 0.5 * r(j, 7)) + r(j, 8)) % 1 + 1) % 1, y = top.y + (foot.y - top.y) * v, X = (vv: number) => top.x + e * (w0 + (w1 - w0) * vv * vv) * kk * 0.92; run += `M${f1(X(v))} ${f1(y)}L${f1(X(Math.min(1, v + 0.14)))} ${f1(y + (foot.y - top.y) * 0.13)}`; } for (let j = 0; j < k.n(26); j++) spray += dot(foot.x + (r(j, 9) - 0.5) * 2.3 * w1 * kk, foot.y - Math.abs(Math.sin(k.sec * 4 + j * 1.7)) * kk * 0.7 * r(j, 10), kk * (0.12 + 0.24 * r(j, 11)));
      out.push(<path key="f" d={body} fill={mixc(mud, "#cdb98f", 0.22)} stroke={mixc(mud, dark, 0.45)} strokeWidth={kk * 0.07} strokeLinejoin="round" />, <path key="e" d={run} stroke={mixc(foam, mud, 0.25)} strokeWidth={kk * 0.09} strokeLinecap="round" fill="none" opacity={0.8} />, <path key="g" d={spray} fill={mixc(foam, mud, 0.3)} />);
      if (!old && u < 2.4) { let bits = ""; for (let j = 0; j < 11; j++) { const v = 1.5 + 3 * r(j, 13), up = 1 + 3.4 * r(j, 14), y = Math.max(0, h * 0.6 + up * u - 4.9 * u * u), q = P((r(j, 15) - 0.5) * 2 * (1 + v * u), y), e = q.k * (0.24 + 0.36 * r(j, 16)), t = j + u * 5 * (r(j, 17) - 0.5); bits += `M${[0, 1, 2, 3].map((n) => `${f1(q.x + Math.cos(t + n * 1.57) * e)} ${f1(q.y + Math.sin(t + n * 1.57) * e * 0.8)}`).join("L")}Z`; } out.push(<path key="b" d={bits} fill={mixc(wall, dark, 0.25)} stroke={mixc(wall, dark, 0.7)} strokeWidth={3} />); }
    }
    return out;
  }
  // a hill: its own line against the sky, trees on it
  const line = (x: number) => h * (0.52 + 0.48 * Math.exp(-((x / 6.5) ** 2))) * (1 + 0.03 * Math.sin(x * 1.3)), green = "#7f9a52", q = Array.from({ length: 33 }, (_, i) => x0 + ((x1 - x0) * i) / 32); out.push(<path key="w" d={L([...q.map((x) => P(x, line(x))), P(x1, 0), P(x0, 0)])} fill={green} />, <path key="t" d={L([...q.map((x) => P(x, line(x))), ...[...q].reverse().map((x) => P(x, line(x) - 0.5))])} fill={mixc(green, "#ffffff", 0.25)} />);
  let crowns = "", trunks = ""; for (let j = 0; j < 22; j++) { const x = x0 + (x1 - x0) * r(j, 21), y = line(x) * (0.25 + 0.6 * r(j, 22)), hit = Math.abs(x) < 2.6, fall = hit && b ? soft(0, 1.3, u - (1 - y / h) * 0.3) : 0; if (fall > 0.95 || (hit && old)) continue; const p = P(x, y - fall * y * 0.9), e = p.k * (0.42 + 0.25 * r(j, 23)); trunks += `M${f1(p.x)} ${f1(p.y)}v${f1(e * 0.9)}`; crowns += dot(p.x, p.y - e * 0.4, e); } 
  if (go > 0) { const all = old ? 1 : soft(0, 1.6, u), low = (v: number) => h * 0.97 * (1 - v * all), half = (v: number) => 0.5 + 2.3 * v ** 0.8 + 0.18 * Math.sin(v * 17), L1 = Array.from({ length: 13 }, (_, i) => P(-half(i / 12), low(i / 12))), R1 = Array.from({ length: 13 }, (_, i) => P(half(i / 12), low(i / 12))).reverse(); out.push(<path key="f" d={L([...L1, ...R1])} fill={mud} stroke={mixc(mud, dark, 0.4)} strokeWidth={kk * 0.08} strokeLinejoin="round" />); let run = "", rocks = ""; const moves = old || u > 3.2 ? 0 : 1; for (let j = 0; j < k.n(18); j++) { const v = (((moves * k.sec * (0.5 + 0.3 * r(j, 31)) + r(j, 32)) % 1) + 1) % 1, p = P((r(j, 33) * 2 - 1) * half(v) * 0.85, low(v)); if (j % 2) run += `M${f1(p.x)} ${f1(p.y)}l${f1((r(j, 34) - 0.5) * p.k * 0.2)} ${f1(p.k * 0.7)}`; else rocks += dot(p.x, p.y, p.k * (0.12 + 0.24 * r(j, 35))); } out.push(<path key="e" d={run} stroke={mixc(mud, dark, 0.35)} strokeWidth={kk * 0.08} strokeLinecap="round" fill="none" />, <path key="g" d={rocks} fill="#8d8478" stroke={mixc(mud, dark, 0.5)} strokeWidth={2.5} />); }
  out.push(<path key="k" d={trunks} stroke="#5d4327" strokeWidth={kk * 0.12} fill="none" />, <path key="c" d={crowns} fill={mixc(green, "#1d4a2c", 0.5)} />); return out;
}

// ── a breaking wave: slices along its crest, so that one looks down the tube
function breaker(k: Kit, s: WorldSurface, layer: MatterProps["layer"]): React.ReactNode {
  const [deep, mid, light, foam] = k.c, d = s.dir ?? 1, b0 = breakerAt(s, 0, k.sec), A = b0.A, zs = [-9, -6.2, -4.1, -2.5, -1.3, -0.45].map((z) => z * Math.max(1, A * 0.55)), line = (z: number) => breakerLine(s, z, k.sec).map(([x, y]) => k.pt(x, y, z));
  if (layer !== "back") {
    // white water that runs along in front, over the foot of the board
    const z = layer === "mid" ? 0.5 : 2.2, q = k.row(z, b0.y, (x) => b0.y - A * (layer === "mid" ? 0.06 : 0.16) + 0.05 * A * Math.sin(x * 2.1 + k.sec * 3 * d + z)), body = mixc(deep, mid, layer === "mid" ? 0.45 : 0.2); if (q.length < 2) return null;
    // rags of foam that the wave has left, sliding by in flat patches
    let bits = ""; for (let j = 0; j < k.n(7); j++) { const u = (((r(j, 1) - d * k.sec * (0.1 + 0.03 * z)) % 1) + 1) % 1, a = q[Math.floor(u * (q.length - 1))], w = a.k * (0.35 + 0.8 * r(j, 2)), y = a.y + a.k * (0.16 + 0.7 * r(j, 3)); bits += `M${f1(a.x - w)} ${f1(y)}q${f1(w * 0.4)} ${f1(-a.k * 0.08)} ${f1(w)} ${f1(-a.k * 0.03)}t${f1(w)} ${f1(a.k * 0.02)}q${f1(-w * 0.5)} ${f1(a.k * 0.07)} ${f1(-w)} ${f1(a.k * 0.03)}t${f1(-w)} ${f1(-a.k * 0.02)}Z`; }
    return <g><path d={poly(q)} fill={body} /><path d={strip(q, (a) => a.k * 0.07)} fill={mixc(body, light, 0.4)} /><path d={bits} fill={mixc(foam, light, 0.35)} opacity={0.85} /></g>;
  }
  const sl = zs.map(line), out: React.ReactNode[] = [], near = sl[sl.length - 1], whole = (q: Pt[]) => { const lo = Math.max(...q.map((a) => a.y)); return `M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}L${f1(q[q.length - 1].x + d * 2400)} ${f1(q[q.length - 1].y)}V${f1(Math.max(lo, H) + 60)}H${f1(q[0].x - d * 2400)}V${f1(q[0].y)}Z`; };
  sl.forEach((q, i) => {
    const u = i / (sl.length - 1), body = mixc(mixc(light, mid, 0.35 + u * 0.5), deep, u * 0.62);
    out.push(<path key={`b${i}`} d={whole(q)} fill={body} />);
    // the thin top of the wave lets the light through
    const lip = q.slice(TIP - 9, TIP + 1), under = q.slice(TIP, TIP + 9).reverse(); out.push(<path key={`l${i}`} d={`M${lip.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}L${[...under].reverse().map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}Z`} fill={mixc(body, light, 0.42)} />);
  });
  // the water is drawn UP the face: streaks that run from the trough to the lip, for ever
  let up = "", up2 = ""; const n = FRONT - TIP;
  for (let j = 0; j < k.n(30); j++) { const i = Math.floor(r(j, 4) * (zs.length - 1)), v = (((r(j, 5) + k.sec * (0.34 + 0.2 * r(j, 6))) % 1) + 1) % 1, w = 0.1 + 0.16 * r(j, 7), a = sl[i], b = sl[i + 1], e = r(j, 8); let p = ""; for (let q = 0; q <= 6; q++) { const u = FRONT - n * clamp(v * 1.1 - w + (w * q) / 6), h = Math.min(FRONT - 1, Math.floor(u)), f = u - h, P = (l: Pt[]) => [l[h].x + (l[h + 1].x - l[h].x) * f, l[h].y + (l[h + 1].y - l[h].y) * f], A0 = P(a), B0 = P(b); p += `${q ? "L" : "M"}${f1(A0[0] + (B0[0] - A0[0]) * e)} ${f1(A0[1] + (B0[1] - A0[1]) * e)}`; } if (j % 3) up += p; else up2 += p; }
  out.push(<path key="up" d={up} stroke={mixc(mid, light, 0.75)} strokeWidth={Math.max(2, near[0].k * 0.022)} fill="none" strokeLinecap="round" opacity={0.75} />, <path key="up2" d={up2} stroke={foam} strokeWidth={Math.max(2, near[0].k * 0.03)} fill="none" strokeLinecap="round" opacity={0.7} />);
  // foam: along the lip of every slice, thick where it falls, and a cloud where it lands
  let curls = "", drops = ""; const c = b0.curl;
  sl.forEach((q, i) => { const cz = breakerAt(s, zs[i], k.sec).curl; if (cz < 0.12) return; for (let j = 0; j < 9; j++) { const a = q[TIP - 7 + j]; if (a) curls += dot(a.x + (r(j, i) - 0.5) * a.k * 0.1, a.y - a.k * 0.02 + Math.sin(k.sec * 5 + j + i) * a.k * 0.012, a.k * A * (0.012 + 0.036 * cz * r(j, i + 5) + (j > 5 ? 0.022 * cz : 0))); } });
  if (c > 0.25) for (let j = 0; j < k.n(34); j++) { const l = (((k.sec * (0.9 + r(j, 1) * 0.5) + r(j, 2)) % 1) + 1) % 1, i = sl.length - 1 - Math.floor(r(j, 3) * 3), a = sl[i][TIP], fall = l * l * 0.5 * A * a.k; drops += dot(a.x + d * a.k * A * (0.02 + 0.2 * l * r(j, 4)) - d * a.k * 0.05, a.y + fall, a.k * (0.018 + 0.045 * r(j, 5)) * (1 - 0.5 * l)); }
  if (c > 0.6) { const a = sl[sl.length - 1][TIP], foot = k.pt(b0.x + d * A * 1.15, b0.y, zs[zs.length - 1]); for (let j = 0; j < 22; j++) curls += dot(foot.x + (r(j, 7) - 0.4) * a.k * A * 0.75, foot.y - Math.abs(Math.sin(k.sec * 2.4 + j * 1.9)) * a.k * A * 0.17 * (c - 0.6) * 2.5 * r(j, 8), a.k * A * (0.025 + 0.06 * r(j, 9)) * soft(0.6, 1, c)); }
  out.push(<path key="c" d={curls} fill={foam} />, <path key="d" d={drops} fill={foam} opacity={0.92} />);
  return out;
}

// ── a flood on land: a steep dirty nose that runs, and water that goes on rising behind it. It never curls
function flood(k: Kit, f: Force, layer: MatterProps["layer"]): React.ReactNode {
  const way = wayOf(f), [, mid, , foam, , dark, mud] = k.c, dirty = f.carries?.surface?.mat === "water" ? mid : mud, side = !!way && Math.abs(way[0]) > Math.abs(way[2]); if (!way) return null;
  // rows from far to near; between two of them lies the water's top, under each stands its wall. They end where the ground is dry
  const nose = typeof f.from === "string" ? 0 : f.from[2] + way[2] * runOf(f, k.sec), extra = side ? [] : [0.3, 0, -0.35, -1.1, -2.6].map((o) => nose + way[2] * o).filter((z) => z > -80 && z < 6);
  const all = [...[-60, -30, -16, -9, -5, -2.4, -0.9], 0, 0.55, 1.7, 3.2, 5.2, 7.4, 9.4, 13, 19, ...extra].map((z, id) => ({ z, id })).filter((a) => a.id < 14 || Math.abs(a.z) < 90).sort((a, b) => a.z - b.z), out: React.ReactNode[] = [], in0 = layer === "back" ? [-99, 0] : layer === "mid" ? [0, 0.55] : [0.55, 99];
  const rag = (x: number, z: number) => 0.34 * Math.sin((side ? z : x) * 1.3 + k.sec * 2.1) + 0.2 * Math.sin((side ? z : x) * 3.1 - k.sec * 3.3), dry = (x: number, z: number): P3 => (side ? [x + way[0] * rag(x, z), 0, z] : [x, 0, z + way[2] * rag(x, z)]);
  const high = (x: number, z: number) => { const y = floodAt(f, dry(x, z), k.sec); return y > 0 ? y + (0.05 * Math.sin(x * 1.9 + z * 2 + k.sec * 2.6) + 0.035 * Math.sin(x * 4.3 - z - k.sec * 3.9)) * Math.min(1, y) * (1 + f.size * 0.12) : 0; };
  const rowsOf = all.map(({ z, id }) => ({ z, id, q: k.row(z, 0, (x) => high(x, z), 18).map((a) => ({ ...a, h: high(a.m, z) })) }));
  // coming at us, the last strip runs out along the ragged edge of the nose
  const runsOut = (l: readonly Pt[], z: number, z2: number): Pt[] => l.map((a) => { const e = nose - way[2] * rag(a.m, 0); return (z2 - e) * way[2] < 0 ? k.pt(a.m, high(a.m, z2), z2) : k.pt(a.m, 0, way[2] > 0 ? Math.max(z, e) : e); }).filter((a) => a.k > 0);
  rowsOf.forEach(({ z, id, q: whole }, i) => {
    if (z < in0[0] || z >= in0[1] || whole.length < 2) return; const next = rowsOf[i + 1]?.q ?? [], q = whole.filter((a, j) => a.h > 0 || (whole[j - 1]?.h ?? 0) > 0 || (whole[j + 1]?.h ?? 0) > 0), q2 = next.filter((a, j) => a.h > 0 || (next[j - 1]?.h ?? 0) > 0 || (next[j + 1]?.h ?? 0) > 0);
    if (q.length < 2 && q2.length < 2) return;
    const away = soft(0, 1, Math.log(1 + Math.max(0, -z)) / Math.log(60)), body = mixc(mixc(dirty, dark, 0.3 * (1 - away)), "#c9cdca", away * 0.3), top = mixc(body, foam, 0.24), edge: readonly Pt[] = side ? q : whole, edge2: readonly Pt[] = side ? q2 : rowsOf[i + 1] ? runsOut(whole, z, rowsOf[i + 1].z) : []; let bits = "", lines = "";
    const wall = q.length < 2 ? "" : `M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}L${q.map((a) => { const g = k.pt(a.m, 0, z); return `${f1(g.x)} ${f1(g.y)}`; }).reverse().join("L")}Z`, lid = edge2.length < 2 || edge.length < 2 ? (q.length > 1 && !next.length ? poly(q) : "") : `M${edge.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}L${edge2.map((a) => `${f1(a.x)} ${f1(a.y)}`).reverse().join("L")}Z`;
    // foam belongs to the nose, not to the picture: each fleck keeps its place in it while it runs
    const fleck = (a: Pt & { h: number }, j: number, n: number) => { for (let e = 0; e < 4; e++) if (r(j, id * 3 + e) < n * 1.05) { const flick = Math.sin(k.sec * (7 + 3 * r(j, e)) + j * 2.3 + e), g = k.pt(a.m, 0, z).y; bits += dot(a.x + (r(j, e + 20) - 0.5) * 30, a.y + (g - a.y) * r(j, e + 9) * 0.8 - a.k * 0.05 * (1 + flick) * n, a.k * (0.035 + 0.1 * r(j, e + 4) * n) * (0.85 + 0.15 * flick)); } }, thin = Math.max(0.6, f.size * 0.4);
    if (side) for (let j = 0, x0 = typeof f.from === "string" ? 0 : f.from[0]; j < 34 && q.length > 1; j++) { const back = (j + 0.5) * thin * 0.1, m = x0 + way[0] * (runOf(f, k.sec) - back - rag(0, z)), h = high(m, z), p = k.pt(m, h, z); if (h > 0 && p.k && p.x > -60 && p.x < W + 60) fleck({ ...p, h }, j, Math.exp(-back / thin)); }
    else for (let j = 0; j < whole.length; j++) if (whole[j].h > 0) fleck(whole[j], j, Math.exp(-Math.max(0, runOf(f, k.sec) - pathTo(f, dry(whole[j].m, z))) / thin));
    for (let j = 0; j < k.n(8) && q.length > 1; j++) { const a = q[Math.floor((((r(j, id + 40) + (side ? way[0] : 0) * k.sec * 0.1) % 1) + 1) % 1 * q.length)], w = a.k * (0.4 + r(j, id + 41)); if (a.h > 0.3 && runOf(f, k.sec) - pathTo(f, side ? [a.m, 0, z] : [0, 0, z]) > 1.6) lines += `M${f1(a.x - w / 2)} ${f1(a.y + a.k * a.h * (0.1 + 0.5 * r(j, id + 42)))}q${f1(w / 2)} ${f1(-w * 0.09)} ${f1(w)} ${f1(w * 0.03)}`; }
    out.push(<g key={id}><path d={wall + lid} fill={body} stroke={side ? body : undefined} strokeWidth={1.5} />{q.length > 1 ? <path d={strip(q, (a) => Math.min(24, a.k * 0.09) * Math.min(1, high(a.m, z)))} fill={top} /> : null}{lines ? <path d={lines} stroke={top} strokeWidth={clamp((q[0]?.k ?? 60) * 0.02, 1.5, 7)} fill="none" strokeLinecap="round" opacity={0.7} /> : null}{bits ? <path d={bits} fill={mixc(foam, dirty, 0.14 + 0.2 * away)} /> : null}</g>);
  });
  if (layer !== "front") out.push(<path key="bits" d={debrisOf(f, k.n(12), k.sec).filter((b) => (layer === "mid" ? b.at[2] > 0.2 : b.at[2] <= 0.2)).filter((b) => !f.carries?.debris?.some((d) => FLOATS.test(d))).map((b) => piece(k, b.at, b.size * 0.62, b.turn, b.i)).join("")} fill={mixc(dark, "#8a6a45", 0.55)} />);
  if (layer !== "front") debrisOf(f, k.n(12), k.sec).filter((b) => FLOATS.test(b.what) && (layer === "mid" ? b.at[2] > 0.2 : b.at[2] <= 0.2)).forEach((b) => out.push(afloat(k, b.what, b.at, b.size * 0.55, b.turn, `fl${b.i}`)));
  return out;
}
const FLOATS = /barrel|drum|keg|chair|stool|table|furniture|plank|board|door|log|trunk|tree|rock|stone|boulder|crate|box/;
/** a broken plank, a crate, a sheet: a turned four-sided thing */
function piece(k: Kit, at: P3, size: number, turn: number, i: number): string {
  const c = k.pt(...at); if (!c.k) return ""; const a = (turn * Math.PI) / 180, w = size * c.k * 0.75, h = size * c.k * [0.12, 0.5, 0.2][i % 3], cs = Math.cos(a), sn = Math.sin(a);
  return `M${[[-w, -h], [w, -h * 0.8], [w * 0.92, h], [-w * 0.96, h * 0.9]].map(([x, y]) => `${f1(c.x + x * cs - y * sn)} ${f1(c.y + x * sn + y * cs)}`).join("L")}Z`;
}

// ── fire: three flat tongues inside each other, a glow, smoke that leans away, sparks
function tongues(x: number, y: number, w: number, h: number, t: number, id: number): string {
  const n = 5, p: string[] = []; let d = `M${f1(x - w / 2)} ${f1(y)}`;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, tall = h * (0.42 + 0.58 * Math.sin(Math.PI * u) ** 0.8) * (0.72 + 0.2 * Math.sin(t * (6.1 + i) + id * 3 + i * 2.2) + 0.13 * Math.sin(t * 11.3 + i * 4.1 + id)), sway = w * 0.09 * Math.sin(t * 3.7 + i * 1.4 + id), cx = x + (u - 0.5) * w + sway, x0 = x + (i / n - 0.5) * w, x1 = x + ((i + 1) / n - 0.5) * w, low = y - h * 0.2 * (i < n - 1 ? 1 : 0); p.push(`C${f1(x0 - w * 0.06)} ${f1(y - tall * 0.45)} ${f1(cx - w * 0.02 + sway)} ${f1(y - tall * 0.66)} ${f1(cx + sway * 1.6)} ${f1(y - tall)}C${f1(cx + w * 0.07)} ${f1(y - tall * 0.62)} ${f1(x1 + w * 0.05)} ${f1(y - tall * 0.4)} ${f1(x1)} ${f1(low)}`); }
  d += p.join(""); return `${d}Q${f1(x)} ${f1(y + h * 0.09)} ${f1(x - w / 2)} ${f1(y)}Z`;
}
const burns = (f: Force) => typeof f.from !== "string" && f.shape !== "everywhere" && (f.kind === "heat" || (f.kind === "spread" && /fire|flame|burn|আগুন/i.test(f.id)));
function fire(k: Kit, f: Force, i: number, layer: MatterProps["layer"]): React.ReactNode {
  const a = f.from as P3, on = strengthAt(f, k.sec), age = k.sec - f.t, hot = k.c[4], n = f.kind === "spread" ? 6 : 1, all: { x: number; y: number; k: number; w: number; h: number; id: number }[] = [];
  for (let j = 0; j < n; j++) { const go = n === 1 ? 0 : Math.sqrt(j / n) * f.size, b = j * 2.4 + i, late = n === 1 ? on : soft(0, 0.9, age - (go / Math.max(0.01, f.size)) * f.d), size = n === 1 ? f.size : f.size * (0.34 + 0.2 * r(j, 3)); if (late <= 0.01) continue; const p = k.pt(a[0] + Math.cos(b) * go, a[1], a[2] + Math.sin(b) * go * 0.4); if (p.k) all.push({ x: p.x, y: p.y, k: p.k, w: size * p.k * (0.5 + 0.5 * late), h: size * p.k * (0.75 + 0.35 * f.power) * late * (0.92 + 0.08 * Math.sin(k.sec * 9 + j)), id: j + i * 7 }); }
  if (!all.length) return null; all.sort((p, q) => p.y - q.y); const top = all.reduce((p, q) => (q.h > p.h ? q : p)), out: React.ReactNode[] = [];
  if (layer === "back") {
    const g = `${k.uid}fg${i}`, R = top.h * 1.9 * (1 + 0.04 * Math.sin(k.sec * 13)), puffs = 16;
    let smoke = ""; for (let j = 0; j < puffs; j++) { const u = (((k.sec * 0.19 + j / puffs) % 1) + 1) % 1, born = age - u / 0.19 > -0.4 ? 1 : 0; if (born) smoke += dot(top.x + top.w * (0.18 * Math.sin(j * 2.1) + 0.75 * u * u + 0.12 * Math.sin(k.sec * 0.9 + j)), top.y - top.h * (0.75 + 2.7 * u), top.w * (0.2 + 0.52 * u) * (u > 0.85 ? (1 - u) / 0.15 : 1)); }
    out.push(<defs key="d"><radialGradient id={g}><stop offset="0" stopColor={mixc(hot, "#ffe9a8", 0.5)} stopOpacity={0.62} /><stop offset="0.45" stopColor={hot} stopOpacity={0.2} /><stop offset="1" stopColor={hot} stopOpacity={0} /></radialGradient></defs>, <path key="s" d={smoke} fill={mixc(k.c[5], "#6b6a6c", 0.45)} opacity={0.7 * on} />, <circle key="g" cx={f1(top.x)} cy={f1(top.y - top.h * 0.4)} r={f1(R)} fill={`url(#${g})`} />);
  } else if (layer === "mid") {
    const tone = [mixc(hot, "#8f1d10", 0.42), hot, mixc(hot, "#ffd84f", 0.72), "#fff3c4"], size = [1, 0.78, 0.52, 0.27]; tone.forEach((c, j) => out.push(<path key={j} d={all.map((q) => tongues(q.x, q.y, q.w * size[j], q.h * size[j] ** 1.12, k.sec + j * 0.31, q.id + j)).join("")} fill={c} />));
    let sparks = ""; for (let j = 0; j < k.n(22); j++) { const u = (((k.sec * (0.5 + 0.4 * r(j, 1)) + r(j, 2)) % 1) + 1) % 1; sparks += dot(top.x + top.w * ((r(j, 3) - 0.5) * 0.9 + 0.3 * u * Math.sin(k.sec * 2 + j)), top.y - top.h * (0.3 + 1.7 * u), top.k * 0.022 * (1 - u)); } out.push(<path key="sp" d={sparks} fill={tone[2]} opacity={on} />);
  }
  return out;
}
// ── a blast: light, a ball of fire that turns to smoke, a ring of dust along the ground, pieces
function blast(k: Kit, f: Force, i: number, layer: MatterProps["layer"]): React.ReactNode {
  if (typeof f.from === "string") return null; const u = k.sec - f.t, p = k.pt(...f.from); if (u < 0 || !p.k) return null;
  const R = f.size * p.k * (1 - Math.exp(-u * 7)) * (1 + 0.12 * u), hot = k.c[4], g = `${k.uid}bg${i}`, lobes = (n: number, spread: number, q: number, s: number, rise = 0) => Array.from({ length: n }, (_, j) => dot(p.x + Math.cos(j * 2.4 + s) * R * spread * (0.5 + 0.5 * r(j, s)), p.y - rise + Math.sin(j * 2.4 + s) * R * spread * 0.8 * (0.5 + 0.5 * r(j, s + 1)), R * q * (0.6 + 0.5 * r(j, s + 2)))).join("");
  const fades = 1 - soft(0.35, 1.1, u), smoke = soft(0.1, 0.5, u) * (1 - soft(1.8, 4, u)), rise = u * u * 9 + u * R * 0.12;
  if (layer === "back") { const w = R * (1.5 + u * 1.4), y = k.pt(f.from[0], 0.05, f.from[2]).y; return [<path key="s" d={lobes(12, 0.85, 0.44, 5, rise)} fill={mixc(k.c[5], "#77706a", 0.42)} opacity={0.85 * smoke} />, u < 2.4 ? <path key="r" d={Array.from({ length: 26 }, (_, j) => { const o = (j % 2 ? 1 : -1) * Math.sqrt(r(j, 6)); return dot(p.x + o * w, y - R * 0.03 - R * 0.16 * r(j, 2) * (1 - 0.6 * Math.abs(o)), R * (0.05 + 0.2 * r(j, 1) ** 2) * Math.min(1, u * 5)); }).join("")} fill={mixc(k.c[6], "#ddd2c0", 0.55)} opacity={0.85 * (1 - soft(0.7, 2.4, u))} /> : null, <path key="p" d={debrisOf({ ...f, carries: { debris: f.carries?.debris?.length ? f.carries.debris : ["shard"] } }, k.n(6 + 6 * f.power), k.sec).map((b) => piece(k, b.at, b.size * 0.8, b.turn, b.i)).join("")} fill={mixc(k.c[5], "#5b4a3a", 0.5)} />]; }
  if (layer !== "mid" || fades <= 0) return null;
  // one soft swell of light, never a white picture: nobody's eyes are hurt
  return [<defs key="d"><radialGradient id={g}><stop offset="0" stopColor="#fff6d8" stopOpacity={0.95} /><stop offset="0.3" stopColor={mixc(hot, "#ffd56a", 0.6)} stopOpacity={0.55} /><stop offset="1" stopColor={hot} stopOpacity={0} /></radialGradient></defs>, <circle key="g" cx={f1(p.x)} cy={f1(p.y)} r={f1(f.size * p.k * 2.3)} fill={`url(#${g})`} opacity={Math.exp(-u * 5) * soft(-0.01, 0.04, u)} />, <g key="b" opacity={fades}><path d={lobes(11, 0.68, 0.42, 1)} fill={mixc(hot, "#8f1d10", 0.4)} /><path d={lobes(9, 0.5, 0.36, 2)} fill={hot} /><path d={lobes(7, 0.32 * (1 - 0.4 * soft(0, 0.6, u)), 0.32 * (1 - 0.5 * soft(0.1, 0.7, u)), 3)} fill={mixc(hot, "#ffe27a", 0.75)} /></g>];
}
// ── wind you can see, and dust that a shake brings down
function wind(k: Kit, f: Force, i: number, layer: MatterProps["layer"]): React.ReactNode {
  if (layer === "mid") return null; const on = strengthAt(f, k.sec), d = (wayOf(f)?.[0] ?? 1) < 0 ? -1 : 1, v = (f.speed ?? 14) * 62; let s = "", dust = ""; if (on <= 0) return null;
  for (let j = layer === "back" ? 0 : 50; j < (layer === "back" ? k.n(9) : 50 + k.n(5)); j++) { const len = 180 + 330 * r(j, 1), x = ((((r(j, 2) * 1900 + d * k.sec * v * (0.6 + 0.6 * r(j, 3))) % 1900) + 1900) % 1900) - 410, y = 260 + r(j, 4) * 1180, b = 16 + 22 * r(j, 5); s += `M${f1(x)} ${f1(y)}c${f1(len * 0.3)} ${f1(-b)} ${f1(len * 0.6)} ${f1(b)} ${f1(len)} ${f1(-b * 0.3)}${j % 3 ? "" : `c${f1(d * 40)} -14 ${f1(d * 46)} -58 ${f1(d * 6)} -52`}`; }
  // dust runs along the ground in low clouds, each a few puffs with a flat foot and a tail
  if (f.power >= 2 && layer === "back") for (let j = 0; j < k.n(6); j++) { const z = -2.6 - 7 * r(j, 6), a = k.pt(0, 0, z), big = a.k * (0.3 + 0.3 * r(j, 3)) * (0.6 + 0.2 * f.power), x = ((((r(j, 8) * 1900 + d * k.sec * v * 0.55 * (0.7 + r(j, 9) * 0.5)) % 1900) + 1900) % 1900) - 410; for (let e = 0; e < 7; e++) { const q = big * (1 - e * 0.115) * (0.62 + 0.12 * Math.sin(k.sec * 5 + e + j)); dust += dot(x - d * (e + r(e, j)) * big * 0.42, a.y - q * 0.5 - big * 0.3 * r(j, e + 3), q * (0.6 + 0.6 * r(j, e + 11))); } }
  return <g key={i} opacity={on}><path d={dust} fill={mixc(k.c[6], "#efe3cc", 0.7)} opacity={0.6} /><path d={s} stroke={k.c[3]} strokeWidth={layer === "back" ? 6 : 10} strokeLinecap="round" fill="none" opacity={0.85} /></g>;
}
function shaken(k: Kit, f: Force, i: number, layer: MatterProps["layer"]): React.ReactNode {
  if (layer === "mid") return null; const u = k.sec - f.t, on = soft(0.1, 0.8, u) * (1 - soft(f.d + 0.2, f.d + 0.5, u)); if (on <= 0) return null; let s = "", low = "";
  for (let j = 0; j < k.n(layer === "back" ? 110 : 30); j++) { const fall = (((k.sec * (0.45 + 0.3 * r(j, 1)) + r(j, 2)) % 1) + 1) % 1, lane = Math.floor(r(j, 3) * 7); s += dot(90 + lane * 150 + (r(j, 4) - 0.5) * 60 * (0.4 + fall), 40 + fall * fall * 1500, (layer === "back" ? 2 : 3) + 5 * r(j, 5) ** 3 * f.power); }
  for (let j = 0; j < k.n(22); j++) { const z = layer === "back" ? -6 * r(j, 6) : 1 + r(j, 6), x = (r(j, 7) - 0.5) * 12, a = k.pt(x, 0.05 + 0.25 * r(j, 8) * on, z); low += dot(a.x, a.y, a.k * (0.08 + 0.2 * r(j, 9)) * on * (0.8 + 0.2 * Math.sin(k.sec * 3 + j))); }
  return <g key={i} opacity={on}><path d={low} fill={mixc(k.c[6], "#ddd2c0", 0.6)} opacity={0.42} /><path d={s} fill={mixc(k.c[6], "#e9dfcd", 0.45)} opacity={0.75} /></g>;
}

/** what is behind everything where there is no sky: the dark with its stars, or the deep. null where there is air */
export function surround(p: MatterProps): React.ReactNode | null {
  const k = kitOf(p), kind = p.now.medium.kind, id = `${p.uid}su`;
  if (kind === "vacuum") {
    const far = k.pt(0, 0, -900); let small = "", big = "";
    for (let i = 0; i < k.n(170); i++) { const x = ((((r(i, 1) * 1120 + far.x) % 1120) + 1120) % 1120) - 20, y = ((((r(i, 2) * 1960 + far.y) % 1960) + 1960) % 1960) - 20; if (i % 9) small += dot(x, y, 1.1 + 1.3 * r(i, 3)); else big += dot(x, y, 2.6 + 1.8 * r(i, 3)); }
    return <g><rect width={W} height={H} fill={mixc(k.c[5], "#04060c", 0.6)} /><path d={small} fill="#cfd6e6" opacity={0.75} /><path d={big} fill="#ffffff" /></g>;
  }
  if (kind === "water") { const [deep, mid, light] = k.c; return <g><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mixc(mid, light, 0.5)} /><stop offset="0.45" stopColor={mid} /><stop offset="1" stopColor={mixc(deep, k.c[5], 0.45)} /></linearGradient></defs><rect width={W} height={H} fill={`url(#${id})`} /></g>; }
  return null;
}
/** under water: shafts of light, motes that drift, the roof of the sea; and the bubbles of whoever breathes there */
function under(k: Kit, layer: MatterProps["layer"], thin = false): React.ReactNode {
  const { now, sec } = k, [deep, mid, light, foam] = k.c, out: React.ReactNode[] = [], id = `${k.uid}uw`, shift = k.pt(0, 0, -12);
  if (layer === "back") {
    let shafts = ""; for (let i = 0; i < 4; i++) { const x = 120 + i * 290 + 46 * Math.sin(sec * 0.35 + i * 1.8) + (shift.x - 540) * 0.2, w = 16 + 26 * r(i, 1), lean = 150 + 40 * Math.sin(sec * 0.22 + i); shafts += `M${f1(x - w)} -20L${f1(x + w)} -20L${f1(x + w * 3 - lean)} 1500L${f1(x - w * 3 - lean)} 1500Z`; }
    out.push(<defs key="d"><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={mixc(light, foam, 0.5)} stopOpacity={0.34} /><stop offset="1" stopColor={light} stopOpacity={0} /></linearGradient></defs>, <path key="s" d={shafts} fill={`url(#${id})`} />);
    if (now.border !== undefined) { const q = k.row(thin ? -0.5 : -4, now.border, (x) => now.border! + 0.09 * Math.sin(x * 1.7 + sec * 1.9) + 0.05 * Math.sin(x * 3.9 - sec * 2.7)); /* (a lens that is turned sees the water line level all the same) */ if (q.length > 1) { const a = q[0], b = q[q.length - 1], m = (b.y - a.y) / Math.max(1, b.x - a.x); q.forEach((s) => { s.y -= (s.x - W / 2) * m; }); } if (q.length > 1 && q.some((a) => a.y > -40)) out.push(<path key="r" d={`M${q.map((a) => `${f1(a.x)} ${f1(a.y)}`).join("L")}L${W + 60} -60L-60 -60Z`} fill={thin ? `url(#${id}r)` : mixc(light, foam, 0.65)} />, ...(thin ? [<defs key="rd"><linearGradient id={`${id}r`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={f1(Math.max(1, Math.min(...q.map((a) => a.y))))} y2="-20"><stop offset="0" stopColor={mixc(light, foam, 0.75)} stopOpacity={0.55} /><stop offset="0.12" stopColor={light} stopOpacity={0.2} /><stop offset="1" stopColor={light} stopOpacity={0} /></linearGradient></defs>] : []), <path key="rl" d={strip(q, (a) => a.k * 0.09)} fill={mixc(light, foam, 0.2)} />); }
  }
  if (layer !== "mid") { let motes = ""; for (let i = 0; i < k.n(layer === "back" ? 34 : 10); i++) motes += dot(((((r(i, 1) * 1160 + sec * (9 + 14 * r(i, 2)) + 20 * Math.sin(sec * 0.6 + i) + shift.x) % 1160) + 1160) % 1160) - 40, ((((r(i, 3) * 1960 - sec * 12 * r(i, 4) + shift.y) % 1960) + 1960) % 1960) - 20, (layer === "back" ? 1.6 : 3.5) + 2.6 * r(i, 5)); out.push(<path key="m" d={motes} fill={mixc(light, foam, 0.5)} opacity={layer === "back" ? 0.5 : 0.3} />); }
  if (layer === "front") out.push(<rect key="w" width={W} height={H} fill={mixc(mid, deep, 0.5)} opacity={0.12} />);
  return out;
}
function bubbles(k: Kit): React.ReactNode {
  const { now, sec } = k, line = now.border ?? Infinity; let b = "";
  Object.entries(now.supports).forEach(([who, q], i) => {
    const wet = q.free && (now.medium.kind === "water" || (now.border !== undefined && q.at[1] < now.border - 0.35)); if (!wet) return;
    const a = (q.free!.pitch * Math.PI) / 180, y = (q.free!.yaw * Math.PI) / 180, head: P3 = [q.at[0] + Math.sin(a) * Math.sin(y) * 0.72, q.at[1] + Math.cos(a) * 0.72, q.at[2]];
    // a breath every 2.6 s, let out in a string that opens as it climbs
    for (let n = 0; n < 3; n++) { const T = 2.6, one = Math.floor(sec / T) - n, t0 = one * T + (who.length % 5) * 0.2; for (let j = 0; j < k.n(7); j++) { const u = sec - t0 - j * 0.09; if (u < 0 || u > 5 || t0 < -3) continue; const up = head[1] + 0.12 + u * (0.42 + 0.1 * r(j, one + 9)); if (up > line - 0.05) continue; const p = k.pt(head[0] + 0.16 * Math.sin(y) + 0.09 * Math.sin(u * 3.2 + j) * Math.min(1, u) + (r(j, one + 3) - 0.5) * 0.3 * Math.min(1, u * 0.6), up, head[2] + 0.1); b += dot(p.x, p.y, p.k * (0.016 + 0.035 * r(j, i + one + 5)) * (0.7 + 0.16 * u)); } }
  });
  return b ? <g key="bub"><path d={b} fill={k.c[2]} fillOpacity={0.28} stroke={k.c[3]} strokeWidth={3} /></g> : null;
}
/** through the water line: a crown of drops as high as the fall was fast, and rings */
function splashes(k: Kit, layer: MatterProps["layer"]): React.ReactNode {
  if (layer === "back" || k.now.border === undefined) return null; const out: React.ReactNode[] = [];
  Object.keys(k.now.supports).forEach((who) => {
    const c = crossed(k.now, who); if (!c) return; const y = k.now.border!, p = k.pt(c.x, y, c.z + 0.1); if (!p.k) return;
    if (layer === "front") return; const big = clamp(c.v / 9, 0.25, 1.5), u = c.ago; let d = ""; for (let j = 0; j < k.n(34); j++) { const b = (r(j, 1) - 0.5) * 2, v = (1.8 + 3.2 * r(j, 2)) * big, h = v * u - 4.9 * u * u; if (h > -0.05) d += dot(p.x + b * (0.25 + 1.5 * u * big) * p.k * 0.8, p.y - h * p.k * (1 - 0.45 * Math.abs(b)), p.k * (0.025 + 0.06 * r(j, 3)) * (1 - u * 0.5)); }
    const w = p.k * (0.35 + 1.5 * u), col = Math.max(0, Math.sin(Math.min(1, u / 0.7) * Math.PI)) * big * 0.8 * p.k;
    out.push(<g key={who}><path d={`M${f1(p.x - p.k * 0.42)} ${f1(p.y + 8)}Q${f1(p.x - p.k * 0.3)} ${f1(p.y - col * 0.8)} ${f1(p.x - p.k * 0.5 * (0.6 + u))} ${f1(p.y - col)}Q${f1(p.x)} ${f1(p.y - col * 0.35)} ${f1(p.x + p.k * 0.5 * (0.6 + u))} ${f1(p.y - col)}Q${f1(p.x + p.k * 0.3)} ${f1(p.y - col * 0.8)} ${f1(p.x + p.k * 0.42)} ${f1(p.y + 8)}Z`} fill={k.c[3]} opacity={u < 0.62 ? 1 : 0} /><path d={d} fill={k.c[3]} /><ellipse cx={f1(p.x)} cy={f1(p.y + 6)} rx={f1(w)} ry={f1(w * 0.13)} fill="none" stroke={k.c[3]} strokeWidth={f1(7 * (1 - u / 1.4) + 1)} opacity={1 - u / 1.4} /></g>);
  });
  return out;
}
/** somebody falls through open sky and the camera falls with him: the clouds and the air go up past him */
function falling(k: Kit, layer: MatterProps["layer"]): React.ReactNode {
  if (k.now.forces.some((q) => isFlood(q.f))) return null;
  const who = Object.values(k.now.supports).find((q) => q.free && (q.s.by === "medium" || q.s.by === "harness" || (q.s.by === "none" && !q.s.on && q.at[1] > 1.2 && k.sec - q.s.t > 0.35 && q.s.path?.length === 1)) && !q.s.on?.startsWith("rope") && k.now.medium.kind === "air" && /* (where nothing falls nothing rushes past) */ (k.now.medium.g ?? 1) > 0.05 && k.now.border === undefined && q.s.move !== "climb" && !(q.s.by === "medium" && q.s.move === "kick" && k.now.surfaces.some((w) => w.mat === "water" && w.kind === "flat"))); if (!who || layer === "mid") return null;
  const slow = who.s.by === "harness", v = slow ? 90 : 760; if (slow && !/chute|glider|প্যারাসুট/i.test(who.s.on ?? "") && who.s.move !== "glide") return null;
  let c = "", s = ""; const up = (i: number, span: number, z: number) => span - ((((r(i, 1) * span + k.sec * v * z) % span) + span) % span);
  if (layer === "back" && who.s.by !== "none") for (let i = 0; i < 5; i++) { const z = 0.3 + 0.7 * (i / 4), y = up(i, 2500, z) - 290, x = r(i, 2) * 1080, q = 60 + 110 * z; c += dot(x, y, q) + dot(x - q * 1.1, y + q * 0.3, q * 0.68) + dot(x + q * 1.15, y + q * 0.25, q * 0.74) + dot(x + q * 0.4, y + q * 0.4, q * 0.7); }
  if (!slow) for (let i = 0; i < k.n(layer === "back" ? 14 : 5); i++) { const l = (layer === "back" ? 120 : 240) * (0.6 + r(i, 4)), x = r(i, 5 + (layer === "back" ? 0 : 3)) * 1080; s += `M${f1(x)} ${f1(up(i + 9, 2400, layer === "back" ? 2.2 : 3.4) - 240)}v${f1(l)}`; }
  return <g key="fall">{c ? <path d={c} fill={k.c[3]} opacity={0.85} /> : null}{s ? <path d={s} stroke={k.c[3]} strokeWidth={layer === "back" ? 4 : 7} strokeLinecap="round" opacity={0.6} /> : null}</g>;
}
/** thick air: it hangs from above, low down one can see. A layer of smoke ends in soft rolls */
function smoke(k: Kit, layer: MatterProps["layer"]): React.ReactNode {
  const l = k.now.layers?.find((q) => q.kind === "smoke"), all = k.now.medium.kind === "smoke"; if ((!l && !all) || layer === "mid") return null;
  const z = layer === "back" ? -2.5 : 1.1, y0 = l ? (l.y0 > -9e3 ? l.y0 : 1.1) : 1.15, base = k.pt(0, y0, z), id = `${k.uid}sm${layer}`, tone = mixc(k.c[5], "#8d8a88", layer === "back" ? 0.72 : 0.55), y = base.k ? base.y : 900; let rolls = "", thin = "";
  for (let i = 0; i < 9; i++) { const x = ((((i * 170 + k.sec * (layer === "back" ? 22 : -34) + 60) % 1530) + 1530) % 1530) - 200; rolls += dot(x, y - 60 + 26 * Math.sin(k.sec * 0.7 + i * 1.9), 104 + 46 * r(i, 1)); thin += dot(((((i * 170 - k.sec * 40 + 130) % 1530) + 1530) % 1530) - 200, y - 6 + 34 * Math.sin(k.sec * 0.5 + i * 2.7), 92 + 60 * r(i, 2)); }
  return <g key="smoke" opacity={layer === "back" ? 0.8 : 0.42}><defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={Math.min(-1, y - 900)} x2={0} y2={y}><stop offset="0" stopColor={mixc(tone, k.c[5], 0.4)} /><stop offset="1" stopColor={tone} /></linearGradient></defs><path d={`M-20 -20H${W + 20}V${f1(y - 50)}H-20Z${rolls}`} fill={`url(#${id})`} /><path d={thin} fill={tone} opacity={0.42} /></g>;
}
/** the sign before it comes: grains jump, a line of white stands far out */
function signs(k: Kit): React.ReactNode {
  let d = ""; for (const { f } of k.now.forces) { const s = signAt(f, k.sec); if (s <= 0 || (f.kind !== "shake" && !isFlood(f))) continue; for (let j = 0; j < k.n(26); j++) { const p = k.pt((r(j, 1) - 0.5) * 7, 0.02 + 0.09 * s * Math.abs(Math.sin(k.sec * 19 + j * 2.7)) * r(j, 2), -2.5 * r(j, 3)); d += dot(p.x, p.y, p.k * 0.012); } } return d ? <path key="sign" d={d} fill={mixc(k.c[6], k.c[5], 0.4)} /> : null;
}

/** The world's matter for a 2D style that has no hand of its own for it. null: nothing here. */
export const matter = (p: MatterProps): React.ReactNode | null => {
  const now: WorldNow = p.now, k = kitOf(p), out: React.ReactNode[] = [], put = (key: string, n: React.ReactNode) => { if (n && !(Array.isArray(n) && !n.some(Boolean))) out.push(<g key={key}>{n}</g>); };
  if (now.medium.kind === "water") put("under", under(k, p.layer, p.thin));
  if (p.thin) { put("falls", falling(k, p.layer)); if (p.layer === "mid") { put("splash", splashes(k, p.layer)); put("bubbles", bubbles(k)); } return out.length ? <g>{out}</g> : null; }
  // the water before somebody who has gone under is thin: they are what the picture is about, not the foam
  const under0 = now.border === undefined ? 0 : Math.max(0, ...Object.values(now.supports).map((s) => (s.free && !s.s.on ? soft(0.25, 0.9, now.border! - s.at[1]) : 0))), see = Object.values(now.supports).some((s) => s.free) ? 0.9 - 0.72 * under0 : 0;
  if (p.layer === "back") for (const s of now.surfaces) if (s.mat === "dam" || s.mat === "hill") put(s.id, bulk(k, s));
  for (const s of now.surfaces) {
    if (s.kind === "waves" && s.mat === "mud" && now.medium.kind !== "water") { const y = s.from?.[1] ?? 0, m = muddy(k); if (y > -0.04) { put(s.id, seaRows(m, s, p.layer === "back" ? FAR.slice(2) : p.layer === "mid" ? [0.6] : [2.6], see || 0.92)); put(`${s.id}d`, drifting(m, y, p.layer)); } }
    else if (s.kind === "breaker") { if (p.layer === "back") put(`f${s.id}`, seaRows(k, { ...s, kind: "waves", A: (s.A ?? 2) * 0.06, L: 7, curl: undefined, from: undefined, to: undefined }, FAR.slice(0, 5), 0)); put(s.id, breaker(k, s, p.layer)); }
    else if (s.kind === "waves" && now.medium.kind !== "water") put(s.id, seaRows(k, s, p.layer === "back" ? FAR : p.layer === "mid" ? [0.6] : [2.6], see));
  }
  // a water line without waves of its own is a calm sea
  if (now.border !== undefined && now.medium.kind !== "water" && !now.surfaces.some((s) => s.kind === "waves" || s.kind === "breaker")) put("calm", seaRows(k, { id: "calm", kind: "waves", mat: "water", grip: 0.2, A: 0.05, L: 5, from: [-1e4, now.border], to: [1e4, now.border] }, p.layer === "back" ? FAR : p.layer === "mid" ? [0.6] : [2.6], see || 0.9));
  if (p.layer === "back") put("signs", signs(k));
  const deep = (f: Force) => (typeof f.from === "string" ? 0 : f.from[2]);
  now.forces.map((q, i) => ({ ...q, i })).sort((a, b) => (burns(a.f) || a.f.kind === "burst" ? deep(a.f) : 0) - (burns(b.f) || b.f.kind === "burst" ? deep(b.f) : 0)).forEach(({ f, k: on, i }) => {
    if (isFlood(f)) { if (on > 0 && f.carries?.surface?.kind !== "breaker") { /* (higher than the people: thin before them, so that they are still seen) */ const over = p.layer === "back" ? 0 : soft(1.2, 1.8, floodAt(f, [0, 0, 0], now.sec)); put(f.id, over > 0 ? <g opacity={1 - 0.6 * over}>{flood(k, f, p.layer)}</g> : flood(k, f, p.layer)); } }
    else if (burns(f) || f.kind === "burst") {
      // what burns behind the people stays behind them
      const one = burns(f) ? fire : blast, behind = typeof f.from !== "string" && f.from[2] < -0.1;
      put(f.id, behind && p.layer === "back" ? [<g key="b">{one(k, f, i, "back")}</g>, <g key="m">{one(k, f, i, "mid")}</g>] : behind && p.layer === "mid" ? null : one(k, f, i, p.layer));
    }
    else if (f.kind === "wind") put(f.id, wind(k, f, i, p.layer));
    else if (f.kind === "shake") put(f.id, shaken(k, f, i, p.layer));
  });
  put("smoke", smoke(k, p.layer)); put("falls", falling(k, p.layer));
  if (p.layer === "mid") { put("splash", splashes(k, p.layer)); put("bubbles", bubbles(k)); }
  return out.length ? <g>{out}</g> : null;
};
