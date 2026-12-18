import React from "react";
import { AbsoluteFill } from "remotion";
import { FONT_STACK } from "../fonts";
import type { Vfx, VfxKind, Weather } from "./types";

/**
 * Light, energy, smoke and weather, drawn over the picture in screen space (1080 x 1920) by both stages, and the
 * title card (the script's "Text on Screen"). Everything here is a pure function of the frame: any scatter comes
 * from a seeded hash, never from Math.random, so a frame renders the same every time.
 *
 * A stage hands in a `resolve` that says where a name is on screen right now: a person (their chest, their hand,
 * their head), a set piece or a designed thing (its middle and top), "sky" (above the picture) or nothing (the
 * middle of the picture). The effects only ever see points.
 */
const W = 1080, H = 1920;
export type Pt = { x: number; y: number };
export type Anchor = Pt & {
  /** how big the thing is on screen (a person's head radius, a piece's half height / 2): effects scale with it */
  r: number;
  kind: "actor" | "piece" | "thing" | "sky" | "none";
  hand?: Pt;
  head?: Pt;
  top?: Pt;
  /** where a person stands (their feet) */
  base?: Pt;
  face?: 1 | -1;
};
export type Resolve = (id: string | undefined) => Anchor;
export const CENTRE: Anchor = { x: W / 2, y: H / 2, r: 70, kind: "none" };
export const SKY = (x = W / 2): Anchor => ({ x, y: -60, r: 70, kind: "sky" });

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const easeBack = (t: number) => { const c = 1.9, x = clamp(t); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
/** a seeded number in 0..1 */
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const hashStr = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003; return h; };

/** each kind's own colour, when the direction names none */
export const VFX_COLOR: Record<VfxKind, string> = {
  bolt: "#b06bff", beam: "#62e4ff", sparks: "#ffd34d", burst: "#ffe36e", smoke: "#7c7f8c", steam: "#ffffff", glow: "#ffd54a",
  shield: "#56dcff", trail: "#ffe680", lightning: "#dcebff", fire: "#ff7a1a", flash: "#ffffff", runes: "#7cf0ff", stars: "#ffe14d",
};
const rgb = (c: string) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
export const mixHex = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)); };
const lum = (c: string) => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const okHex = (c?: string) => (c && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined);

/** How long an effect lasts and how far through it is: it fades in fast and out a little slower. */
export function vfxLife(v: Vfx, frame: number, dur: number) {
  const f0 = v.t * dur, len = Math.max(12, (v.d ?? 0.25) * dur), age = frame - f0;
  if (age < 0 || age > len) return null;
  const a = clamp(age / Math.min(5, len * 0.25)) * clamp((len - age) / Math.min(9, len * 0.3));
  return { age, len, u: age / len, a };
}

// ───────────── drawing helpers ─────────────
/** a jagged line from a to b: kinks across the line, fixed for `hold` frames at a time so it crackles */
function jag(a: Pt, b: Pt, n: number, amp: number, seed: number): Pt[] {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, k = i === 0 || i === n ? 0 : (rnd(seed * 13.1 + i * 7.7) * 2 - 1) * amp * Math.sin(Math.PI * t);
    return { x: a.x + dx * t + nx * k, y: a.y + dy * t + ny * k };
  });
}
/** the first share p (0..1) of a polyline */
function upTo(pts: Pt[], p: number): Pt[] {
  if (p >= 1) return pts;
  const seg = (pts.length - 1) * clamp(p), i = Math.floor(seg), f = seg - i;
  const out = pts.slice(0, i + 1);
  if (pts[i + 1]) out.push({ x: lerp(pts[i].x, pts[i + 1].x, f), y: lerp(pts[i].y, pts[i + 1].y, f) });
  return out;
}
const poly = (pts: Pt[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
const starPts = (cx: number, cy: number, r1: number, r2: number, n: number, rot = 0) =>
  Array.from({ length: n * 2 }, (_, k) => { const a = rot + (k / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? r2 : r1; return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(" ");
/** a stroke with a glow: a wide blurred halo, a coloured body and a hot white core */
function GlowLine({ pts, col, w, uid, core = "#ffffff", op = 1 }: { pts: Pt[]; col: string; w: number; uid: string; core?: string; op?: number }) {
  if (pts.length < 2) return null;
  const p = poly(pts);
  return (
    <g opacity={op} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <polyline points={p} stroke={col} strokeWidth={w * 3.2} opacity={0.45} filter={`url(#${uid}b16)`} />
      <polyline points={p} stroke={col} strokeWidth={w * 1.5} opacity={0.95} filter={`url(#${uid}b3)`} />
      <polyline points={p} stroke={core} strokeWidth={Math.max(2.5, w * 0.5)} />
    </g>
  );
}
function Halo({ x, y, r, col, uid, op = 1, gid }: { x: number; y: number; r: number; col: string; uid: string; op?: number; gid: string }) {
  return (
    <g opacity={op}>
      <defs><radialGradient id={`${uid}${gid}`}><stop offset="0" stopColor="#ffffff" stopOpacity={0.95} /><stop offset="0.22" stopColor={col} stopOpacity={0.85} /><stop offset="1" stopColor={col} stopOpacity={0} /></radialGradient></defs>
      <circle cx={x} cy={y} r={Math.max(1, r)} fill={`url(#${uid}${gid})`} />
    </g>
  );
}
/** sparks thrown out from a point: streaks that fly, fall and fade */
function Spray({ at, n, age, life, col, k, seed, spread = 1, up = 0, uid, emit = 0 }: { at: Pt; n: number; age: number; life: number; col: string; k: number; seed: number; spread?: number; up?: number; uid: string; emit?: number }) {
  const lines: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const born = emit ? rnd(seed + i * 3.3) * emit : 0, t = age - born;
    if (t < 0 || t > life) continue;
    const ang = -Math.PI / 2 + (rnd(seed + i * 1.7) * 2 - 1) * Math.PI * spread, sp = (7 + rnd(seed + i * 9.1) * 12) * k;
    const vx = Math.cos(ang) * sp, vy = Math.sin(ang) * sp - up * k;
    const x = at.x + vx * t, y = at.y + vy * t + 0.55 * k * t * t, tx = x - vx * 1.7, ty = y - (vy + 1.1 * k * t) * 1.7;
    const o = 1 - t / life;
    lines.push(<g key={i} opacity={o}><line x1={tx} y1={ty} x2={x} y2={y} stroke={col} strokeWidth={9 * k} strokeLinecap="round" opacity={0.7} filter={`url(#${uid}b3)`} /><line x1={tx} y1={ty} x2={x} y2={y} stroke="#ffffff" strokeWidth={3.2 * k} strokeLinecap="round" /></g>);
  }
  return <g>{lines}</g>;
}
const Burst = ({ at, age, col, k, uid, seed, gid }: { at: Pt; age: number; col: string; k: number; uid: string; seed: number; gid: string }) => {
  if (age < 0 || age > 16) return null;
  const u = age / 16, R = (40 + easeOut(u) * 210) * k;
  const star = age < 9 ? easeBack(age / 4) * (1 - age / 9) : 0;
  return (
    <g>
      <Halo x={at.x} y={at.y} r={R * 1.1} col={col} uid={uid} gid={gid} op={1 - u} />
      <circle cx={at.x} cy={at.y} r={R} fill="none" stroke={col} strokeWidth={30 * k * (1 - u)} opacity={0.9 * (1 - u)} filter={`url(#${uid}b3)`} />
      <circle cx={at.x} cy={at.y} r={R * 0.96} fill="none" stroke="#ffffff" strokeWidth={8 * k * (1 - u)} opacity={1 - u} />
      {star > 0 ? <polygon points={starPts(at.x, at.y, 120 * k * star, 46 * k * star, 8, seed)} fill={mixHex(col, "#ffffff", 0.55)} stroke={col} strokeWidth={6 * k} strokeLinejoin="round" /> : null}
      <Spray at={at} n={16} age={age} life={16} col={col} k={k * 1.2} seed={seed} uid={uid} />
    </g>
  );
};
/** soft puffs: smoke, steam */
function Puff({ x, y, r, col, op, uid, hi = true }: { x: number; y: number; r: number; col: string; op: number; uid: string; hi?: boolean }) {
  return (
    <g opacity={op}>
      <circle cx={x} cy={y} r={r} fill={col} filter={`url(#${uid}b6)`} />
      {hi ? <circle cx={x - r * 0.25} cy={y - r * 0.28} r={r * 0.55} fill={mixHex(col, "#ffffff", 0.35)} opacity={0.6} filter={`url(#${uid}b6)`} /> : null}
    </g>
  );
}
/** a flame tongue: a teardrop that flickers */
const tongue = (x: number, y: number, w: number, h: number, sway: number) =>
  `M${x - w} ${y} C${x - w} ${y - h * 0.45} ${x - w * 0.25} ${y - h * 0.62} ${x + sway} ${y - h} C${x + w * 0.35} ${y - h * 0.6} ${x + w} ${y - h * 0.45} ${x + w} ${y} Q${x} ${y + w * 0.75} ${x - w} ${y} Z`;
/** simple rune glyphs drawn as strokes (no font needed): a box of -1..1 */
const RUNES = ["M0 -1 V1 M0 -0.3 L0.7 -1 M0 0.2 L0.7 -0.5", "M-0.6 1 V-1 L0.6 -0.2 L-0.6 0.4", "M0 -1 V1 M-0.7 -0.4 L0 0.2 L0.7 -0.4", "M-0.7 -1 L0.7 1 M0.7 -1 L-0.7 1", "M-0.6 1 V-1 M-0.6 -1 L0.6 -0.4 L-0.6 0.2 M-0.2 0 L0.6 1", "M0 -1 L0.7 0 L0 1 L-0.7 0 Z"];

/** Where a shield stands: an upright bubble between whoever raises it and what comes at them. */
function shieldOf(v: Vfx, resolve: Resolve) {
  const from = resolve(v.from), to = v.to && v.to !== "sky" ? resolve(v.to) : undefined;
  const R = clamp(from.r * 3.2, 160, 440);
  const dir = to ? (to.x >= from.x ? 1 : -1) : from.face ?? 1;
  let off = to ? clamp(Math.abs(to.x - from.x) * 0.45, R * 0.35, R * 0.8) : R * 0.6, rx = R * 0.5;
  // never over the one it guards against: two people standing close get a slimmer shield between them
  const reach = to ? Math.abs((to.hand ?? to).x - from.x) - 30 : Infinity;
  if (off + rx > reach) { off = Math.max(R * 0.15, reach - rx); rx = Math.max(70, Math.min(rx, reach - off)); }
  return { cx: from.x + dir * off, cy: from.y - R * 0.08, rx, ry: R, dir };
}

/** One effect, drawn. */
function Effect({ v, i, frame, dur, resolve, uid, trail, block }: { v: Vfx; i: number; frame: number; dur: number; resolve: Resolve; uid: string; trail?: Pt[]; block?: { cx: number; cy: number; rx: number; ry: number } }) {
  const life = vfxLife(v, frame, dur);
  if (!life) return null;
  const { age, len, u, a } = life;
  const col = okHex(v.color) ?? VFX_COLOR[v.kind] ?? "#ffffff";
  const dark = lum(col) < 0.3;
  const glowCol = dark ? "#8a4dff" : col;
  const from = v.from === "sky" ? SKY() : resolve(v.from), to = v.to === "sky" ? SKY(from.x) : v.to ? resolve(v.to) : undefined;
  const k = clamp(from.r / 70, 0.75, 1.9);
  const seed = i * 101 + hashStr(v.kind + (v.from ?? "") + (v.to ?? ""));
  const gid = `v${i}`;
  const hand = from.hand ?? from;
  switch (v.kind) {
    case "bolt": case "lightning": {
      const sky = v.kind === "lightning";
      // lightning comes down out of the sky onto `from` (or the far ground); a bolt shoots from a hand to its target
      const A = sky ? { x: (v.from ? from.x : 200 + rnd(seed) * 680) + (rnd(seed + 1) - 0.5) * 260, y: -40 } : hand;
      let B = sky ? (v.from ? { x: from.x, y: from.top?.y ?? from.y } : { x: A.x + (rnd(seed + 2) - 0.5) * 300, y: 980 }) : to ? { x: to.x, y: to.y } : { x: hand.x + (from.face ?? 1) * 500, y: hand.y - 120 };
      // a shield in the way stops it at the shield's face
      if (block && !sky) { const an = Math.atan2(A.y - block.cy, A.x - block.cx); B = { x: block.cx + Math.cos(an) * block.rx, y: block.cy + Math.sin(an) * block.ry }; }
      const dist = Math.hypot(B.x - A.x, B.y - A.y);
      // lightning strikes twice in a flicker; a bolt shoots out in 6 frames and crackles while it lasts
      const on = sky ? (age < 4 || (age >= 6 && age < 10) || (age >= 13 && age < 15 && len > 18)) : true;
      if (!on) return null;
      const reach = sky ? 1 : easeOut(age / 6);
      const tick = Math.floor(age / 2);
      const main = upTo(jag(A, B, sky ? 14 : 11, dist * (sky ? 0.09 : 0.075), seed + tick), reach);
      const forks = [0.35, 0.6, 0.8].map((p, n) => {
        const base = main[Math.min(main.length - 1, Math.round(p * (main.length - 1)))];
        const ang = Math.atan2(B.y - A.y, B.x - A.x) + (rnd(seed + tick * 3 + n) - 0.5) * 1.6;
        const l = dist * (0.12 + rnd(seed + n * 5 + tick) * 0.12);
        return reach > p + 0.05 ? jag(base, { x: base.x + Math.cos(ang) * l, y: base.y + Math.sin(ang) * l }, 4, l * 0.18, seed + tick * 7 + n) : null;
      });
      const w = sky ? 13 : 8 * k;
      const gc = sky ? "#6f9cff" : glowCol;
      return (
        <g opacity={a}>
          {sky ? <rect width={W} height={H} fill={col} opacity={age < 2 ? 0.55 : 0.25} /> : null}
          {dark ? main.filter((_, n) => n % 2).map((p, n) => <Puff key={n} x={p.x} y={p.y} r={(26 + rnd(seed + n) * 22) * k} col={col} op={0.75} uid={uid} hi={false} />) : null}
          <GlowLine pts={main} col={gc} w={w} uid={uid} core={dark ? mixHex(glowCol, "#ffffff", 0.6) : "#ffffff"} />
          {forks.map((f, n) => (f ? <GlowLine key={n} pts={f} col={gc} w={w * 0.55} uid={uid} /> : null))}
          {!sky ? <Halo x={A.x} y={A.y} r={70 * k} col={glowCol} uid={uid} gid={gid + "a"} /> : null}
          {reach >= 1 ? <Burst at={B} age={age - 6} col={gc} k={k * (sky ? 0.8 : 0.55)} uid={uid} seed={seed} gid={gid + "b"} /> : null}
          {reach >= 1 && !sky ? <Halo x={B.x} y={B.y} r={(50 + Math.sin(age) * 8) * k} col={glowCol} uid={uid} gid={gid + "c"} op={0.8} /> : null}
        </g>
      );
    }
    case "beam": {
      const A = hand;
      let B = to ? { x: to.x, y: to.y } : { x: hand.x + (from.face ?? 1) * 700, y: hand.y - 100 };
      if (block) { const an = Math.atan2(A.y - block.cy, A.x - block.cx); B = { x: block.cx + Math.cos(an) * block.rx, y: block.cy + Math.sin(an) * block.ry }; }
      const reach = easeOut(age / 5), w = (17 + Math.sin(age / 1.6) * 4) * k;
      const end = { x: lerp(A.x, B.x, reach), y: lerp(A.y, B.y, reach) };
      return (
        <g opacity={a}>
          <GlowLine pts={[A, end]} col={glowCol} w={w} uid={uid} />
          <line x1={A.x} y1={A.y} x2={end.x} y2={end.y} stroke="#ffffff" strokeWidth={w * 0.3} strokeDasharray={`${30 * k} ${70 * k}`} strokeDashoffset={-age * 34} strokeLinecap="round" opacity={0.9} />
          <Halo x={A.x} y={A.y} r={w * 3.4} col={glowCol} uid={uid} gid={gid + "a"} />
          {reach > 0.95 ? <Halo x={B.x} y={B.y} r={w * (5 + Math.sin(age / 2))} col={glowCol} uid={uid} gid={gid + "b"} /> : null}
          {reach > 0.95 ? <Spray at={B} n={14} age={age - 5} life={12} col={glowCol} k={k} seed={seed} uid={uid} emit={len - 17} /> : null}
        </g>
      );
    }
    case "sparks": {
      const at = from.kind === "actor" ? hand : from;
      return (
        <g opacity={clamp((len - age) / 6)}>
          <Halo x={at.x} y={at.y} r={(60 + Math.sin(age / 2) * 10) * k} col={col} uid={uid} gid={gid} op={a * 0.8} />
          <Spray at={at} n={34} age={age} life={16} col={col} k={k * 1.3} seed={seed} uid={uid} emit={Math.max(1, len - 16)} up={3} />
        </g>
      );
    }
    case "burst": {
      const at = from;
      return <g><Burst at={at} age={age * (16 / Math.max(16, Math.min(len, 22)))} col={col} k={k * 1.3} uid={uid} seed={seed} gid={gid} /></g>;
    }
    case "smoke": {
      // smoke round a person rises from where they stand (a puff as they vanish); at a piece, from its middle
      const at = from.base ? { x: from.base.x, y: from.base.y - from.r * 1.4 } : from;
      return (
        <g opacity={a}>
          {Array.from({ length: 10 }, (_, n) => {
            const ang = rnd(seed + n) * Math.PI * 2, spread = (40 + rnd(seed + n * 3) * 90) * k * (0.4 + easeOut(u) * 0.9);
            const r = (45 + rnd(seed + n * 7) * 45) * k * (0.55 + easeOut(u) * 0.8);
            return <Puff key={n} x={at.x + Math.cos(ang) * spread + Math.sin(age / 9 + n) * 8} y={at.y + Math.sin(ang) * spread * 0.6 - u * 150 * k - n * 4} r={r} col={col} op={0.82 - n * 0.03} uid={uid} />;
          })}
        </g>
      );
    }
    case "steam": {
      const at = from.top ?? from;
      const puffs: React.ReactNode[] = [];
      for (let n = 0; n < 22; n++) {
        const born = n * 2.4, t = age - born, life2 = 26;
        if (t < 0 || t > life2 || born > len - 10) continue;
        const p = t / life2;
        puffs.push(<Puff key={n} x={at.x + Math.sin(t / 4 + n) * 18 * k * p + (rnd(seed + n) - 0.5) * 30 * k} y={at.y - t * 9 * k} r={(14 + p * 46) * k} col={col} op={Math.sin(Math.PI * p) * 0.8} uid={uid} hi={false} />);
      }
      return <g opacity={a}>{puffs}</g>;
    }
    case "glow": {
      const at = from.kind === "actor" ? hand : from;
      const R = (100 + Math.sin(age / 3) * 12) * k;
      return (
        <g opacity={a}>
          <Halo x={at.x} y={at.y} r={R * 1.5} col={col} uid={uid} gid={gid} op={0.85} />
          <circle cx={at.x} cy={at.y} r={14 * k} fill="#ffffff" filter={`url(#${uid}b3)`} />
          {Array.from({ length: 6 }, (_, n) => { const an = age * 0.05 + (n / 6) * Math.PI * 2, rr = R * (0.7 + 0.25 * Math.sin(age / 4 + n)), tw = 0.5 + 0.5 * Math.sin(age / 2.5 + n * 2);
            return <polygon key={n} points={starPts(at.x + Math.cos(an) * rr, at.y + Math.sin(an) * rr * 0.8, 20 * k * tw, 5 * k * tw, 4)} fill="#ffffff" stroke={col} strokeWidth={2} opacity={tw} />; })}
        </g>
      );
    }
    case "shield": {
      // a glowing bubble in front of whoever raises it, between them and what comes at them
      const g = shieldOf(v, resolve), cx = g.cx, cy = g.cy;
      const pop = easeBack(age / 8), sh = age / 3;
      const rx = g.rx * pop, ry = g.ry * pop;
      return (
        <g opacity={a}>
          <defs><radialGradient id={`${uid}${gid}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0.55" stopColor={col} stopOpacity={0.05} /><stop offset="0.9" stopColor={col} stopOpacity={0.4} /><stop offset="1" stopColor="#ffffff" stopOpacity={0.75} /></radialGradient></defs>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={col} strokeWidth={46} opacity={0.4} filter={`url(#${uid}b16)`} />
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}${gid})`} />
          {/* a honeycomb shimmer across the face of it */}
          <g opacity={0.35 + 0.2 * Math.sin(sh)}>
            {[-0.5, 0, 0.5].map((f) => <ellipse key={f} cx={cx} cy={cy} rx={rx * Math.abs(Math.cos((f + sh * 0.12) * 1.4))} ry={ry} fill="none" stroke={mixHex(col, "#ffffff", 0.5)} strokeWidth={3} />)}
            {[-0.45, 0, 0.45].map((f) => <ellipse key={`h${f}`} cx={cx} cy={cy + f * ry} rx={rx * Math.sqrt(1 - f * f)} ry={ry * 0.12} fill="none" stroke={mixHex(col, "#ffffff", 0.5)} strokeWidth={3} />)}
          </g>
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={col} strokeWidth={12} filter={`url(#${uid}b3)`} />
          <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke="#ffffff" strokeWidth={4} opacity={0.9} />
          {/* a bright glint sweeping round its rim */}
          <path d={`M${cx + Math.cos(sh) * rx} ${cy + Math.sin(sh) * ry} A${rx} ${ry} 0 0 1 ${cx + Math.cos(sh + 0.9) * rx} ${cy + Math.sin(sh + 0.9) * ry}`} fill="none" stroke="#ffffff" strokeWidth={10} strokeLinecap="round" filter={`url(#${uid}b3)`} />
          {age < 12 ? <ellipse cx={cx} cy={cy} rx={rx * (1 + age / 10)} ry={ry * (1 + age / 10)} fill="none" stroke={col} strokeWidth={14 * (1 - age / 12)} opacity={1 - age / 12} /> : null}
        </g>
      );
    }
    case "trail": {
      const pts = trail && trail.length > 1 ? trail : [{ x: from.x, y: from.y + 6 * k }, from];
      const head = pts[pts.length - 1];
      return (
        <g opacity={a}>
          {pts.length > 1 ? pts.slice(1).map((p, n) => { const q = pts[n], w = (n + 1) / pts.length; return <line key={n} x1={q.x} y1={q.y} x2={p.x} y2={p.y} stroke={col} strokeWidth={34 * k * w} strokeLinecap="round" opacity={0.55 * w} filter={`url(#${uid}b6)`} />; }) : null}
          {pts.flatMap((p, n) => Array.from({ length: 3 }, (_, m) => { const s2 = seed + n * 11 + m * 3 + Math.floor((frame + n) / 3), tw = rnd(s2);
            return <polygon key={`${n}-${m}`} points={starPts(p.x + (rnd(s2 + 1) - 0.5) * 80 * k, p.y + (rnd(s2 + 2) - 0.5) * 80 * k + (pts.length - n) * 3, 26 * k * tw, 5 * k * tw, 4)} fill="#ffffff" stroke={col} strokeWidth={2.5} opacity={0.4 + 0.6 * (n / pts.length)} />; }))}
          <Halo x={head.x} y={head.y} r={70 * k} col={col} uid={uid} gid={gid} op={0.8} />
        </g>
      );
    }
    case "fire": {
      const at = from.base ? { x: from.base.x, y: from.base.y } : { x: from.x, y: from.y };
      const grow = easeBack(age / 8);
      const tongues = [-1, -0.5, 0, 0.5, 1];
      return (
        <g opacity={a}>
          <Halo x={at.x} y={at.y - 60 * k} r={190 * k * grow} col={col} uid={uid} gid={gid} op={0.7} />
          {[{ c: col, s: 1 }, { c: "#ffc43a", s: 0.66 }, { c: "#fff4c2", s: 0.36 }].map(({ c, s }, layer) => (
            <g key={layer} filter={layer === 0 ? `url(#${uid}b3)` : undefined}>
              {tongues.map((o, n) => { const fl = 0.8 + 0.2 * Math.sin(age * 0.9 + n * 1.7 + layer) + 0.1 * Math.sin(age * 2.1 + n), h = (130 - Math.abs(o) * 45) * k * fl * grow * s, w = (34 - Math.abs(o) * 6) * k * s * grow;
                return <path key={n} d={tongue(at.x + o * 62 * k * grow, at.y, w, h, Math.sin(age / 2.2 + n) * 14 * k)} fill={c} />; })}
            </g>
          ))}
          {Array.from({ length: 10 }, (_, n) => { const t = (age + rnd(seed + n) * 30) % 30, x = at.x + (rnd(seed + n * 2) - 0.5) * 140 * k + Math.sin(t / 3 + n) * 10, y = at.y - t * 8 * k;
            return <circle key={n} cx={x} cy={y} r={5 * k * (1 - t / 30)} fill="#ffd34d" opacity={1 - t / 30} />; })}
        </g>
      );
    }
    case "flash": {
      const op = age < 2 ? 0.8 : 0.8 * Math.exp(-(age - 2) / 4);
      return <rect width={W} height={H} fill={col} opacity={op * clamp((len - age) / 4)} />;
    }
    case "runes": {
      const R = clamp(from.r * 2.6, 140, 380);
      return (
        <g opacity={a}>
          <ellipse cx={from.x} cy={from.y} rx={R} ry={R * 0.32} fill="none" stroke={col} strokeWidth={6} opacity={0.5} filter={`url(#${uid}b3)`} />
          {RUNES.map((d, n) => {
            const an = age * 0.07 + (n / RUNES.length) * Math.PI * 2, depth = Math.sin(an), s = 36 * clamp(R / 200, 0.8, 1.6) * (0.85 + depth * 0.15);
            const x = from.x + Math.cos(an) * R, y = from.y + depth * R * 0.32 - 10;
            return (
              <g key={n} transform={`translate(${x} ${y}) scale(${s})`} opacity={0.55 + 0.45 * (depth + 1) / 2}>
                <path d={d} fill="none" stroke={col} strokeWidth={0.7} strokeLinecap="round" strokeLinejoin="round" filter={`url(#${uid}b3s)`} />
                <path d={d} fill="none" stroke={col} strokeWidth={0.34} strokeLinecap="round" strokeLinejoin="round" />
                <path d={d} fill="none" stroke="#ffffff" strokeWidth={0.14} strokeLinecap="round" strokeLinejoin="round" />
              </g>
            );
          })}
        </g>
      );
    }
    case "stars": {
      const hd = from.head ?? { x: from.x, y: from.y - from.r * 2 };
      const R = clamp(from.r * 1.3, 60, 220), cy = hd.y - from.r * 1.15;
      return (
        <g opacity={a}>
          {Array.from({ length: 5 }, (_, n) => { const an = age * 0.16 + (n / 5) * Math.PI * 2, depth = Math.sin(an), s = (19 + depth * 5) * clamp(R / 100, 0.7, 1.7);
            return <polygon key={n} points={starPts(hd.x + Math.cos(an) * R, cy + depth * R * 0.28, s, s * 0.45, 5, age * 0.1)} fill={col} stroke="#1d1b2e" strokeWidth={4} strokeLinejoin="round" opacity={0.6 + 0.4 * (depth + 1) / 2} />; })}
        </g>
      );
    }
  }
  return null;
}

/** Every effect of a scene, over the picture. `trailOf` gives the recent path of a moving thing (oldest first). */
export const VfxLayer: React.FC<{ vfx: Vfx[] | undefined; frame: number; dur: number; resolve: Resolve; uid: string; trailOf?: (id: string | undefined) => Pt[] }> = ({ vfx, frame, dur, resolve, uid, trailOf }) => {
  const live = (vfx ?? []).map((v, i) => ({ v, i })).filter(({ v }) => vfxLife(v, frame, dur));
  if (!live.length) return null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none" }}>
      <defs>
        {[["b3", 3], ["b6", 7], ["b16", 16]].map(([n, s]) => <filter key={n} id={`${uid}${n}`} filterUnits="userSpaceOnUse" x={-400} y={-400} width={W + 800} height={H + 800}><feGaussianBlur stdDeviation={s} /></filter>)}
        {/* glyphs are drawn at a scale of ~30: their blur is in their own units */}
        <filter id={`${uid}b3s`} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation={0.12} /></filter>
      </defs>
      {live.map(({ v, i }) => {
        // a bolt or a beam at somebody who has a shield up ends on the shield
        const sh = (v.kind === "bolt" || v.kind === "beam") && v.to ? live.find(({ v: w }) => w.kind === "shield" && w.from === v.to && (vfxLife(w, frame, dur)?.age ?? 0) >= 3) : undefined;
        return <Effect key={i} v={v} i={i} frame={frame} dur={dur} resolve={resolve} uid={uid} trail={v.kind === "trail" ? trailOf?.(v.from) : undefined} block={sh ? shieldOf(sh.v, resolve) : undefined} />;
      })}
    </svg>
  );
};

// ───────────── weather ─────────────
/** The weather over the whole picture: it is the same at every frame of the scene, whatever the camera does. */
export const WeatherLayer: React.FC<{ kind: Weather | undefined; frame: number; seed?: number; uid: string; intensity?: number }> = ({ kind, frame: f, seed = 1, uid, intensity }) => {
  if (!kind) return null;
  // contract v2 weatherIntensity (0..1, may be a curve): fewer drops and a lighter veil as it eases off. Absent: full,
  // drawn exactly as before.
  const k = intensity === undefined || !Number.isFinite(intensity) ? 1 : clamp(intensity);
  if (k < 0.01) return null;
  const cnt = (c: number) => (k === 1 ? c : Math.round(c * k));
  const S = seed * 17;
  const rain = (n: number, heavy: boolean) => Array.from({ length: n }, (_, i) => {
    const sp = (heavy ? 78 : 62) + rnd(S + i) * 30, len = (heavy ? 90 : 70) + rnd(S + i * 3) * 50, slant = heavy ? 0.32 : 0.2;
    const y = ((rnd(S + i * 7) * 2300 + f * sp) % 2300) - 200, x = ((rnd(S + i * 11) * 1400 - y * slant) % 1400 + 1400) % 1400 - 160;
    const near = rnd(S + i * 13) > 0.7;
    return <line key={i} x1={x} y1={y} x2={x - len * slant} y2={y + len} stroke={near ? "#eef6ff" : "#c9daf0"} strokeWidth={near ? 5 : 3} strokeLinecap="round" opacity={near ? 0.75 : 0.5} />;
  });
  const splashes = (n: number) => Array.from({ length: n }, (_, i) => {
    const per = 14, t = (f + Math.floor(rnd(S + i) * per)) % per, cyc = Math.floor((f + Math.floor(rnd(S + i) * per)) / per);
    const x = rnd(S + i * 5 + cyc * 3.1) * W, y = 1380 + rnd(S + i * 9 + cyc * 1.7) * 520, u = t / per;
    return <ellipse key={i} cx={x} cy={y} rx={10 + u * 34} ry={(10 + u * 34) * 0.3} fill="none" stroke="#e6f0ff" strokeWidth={3 * (1 - u)} opacity={0.7 * (1 - u)} />;
  });
  let body: React.ReactNode = null;
  if (kind === "rain" || kind === "storm") {
    const storm = kind === "storm";
    // a storm lights up now and then: two quick flashes about every two and a half seconds
    const cyc = 76, t = (f + 40) % cyc, n = Math.floor((f + 40) / cyc);
    const flash = storm ? (t < 3 ? 0.55 : t >= 5 && t < 7 ? 0.35 : 0) : 0;
    const bx = 160 + rnd(S + n) * 760;
    body = (
      <>
        <rect width={W} height={H} fill="#1d2a48" opacity={(storm ? 0.34 : 0.2) * k} />
        {rain(cnt(storm ? 190 : 120), storm)}
        {splashes(cnt(storm ? 26 : 16))}
        {flash && k > 0.4 ? <rect width={W} height={H} fill="#eaf2ff" opacity={flash * k} /> : null}
        {flash > 0.4 && k > 0.6 ? <polyline points={poly(jag({ x: bx, y: -40 }, { x: bx + (rnd(S + n * 3) - 0.5) * 400, y: 760 }, 12, 90, S + n))} fill="none" stroke="#ffffff" strokeWidth={10} strokeLinejoin="round" style={{ filter: "drop-shadow(0 0 18px #bcd6ff)" }} /> : null}
      </>
    );
  } else if (kind === "snow") {
    body = (
      <>
        <rect width={W} height={H} fill="#dfe9ff" opacity={0.12 * k} />
        {Array.from({ length: cnt(120) }, (_, i) => {
          const r = 4 + rnd(S + i) * 9, sp = 2.2 + r * 0.42, y = ((rnd(S + i * 7) * 2100 + f * sp) % 2100) - 80, x = (rnd(S + i * 3) * W + Math.sin(f / 26 + i) * 34 + 1200) % 1200 - 60;
          return <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity={0.6 + rnd(S + i * 5) * 0.35} filter={r > 10 ? `url(#${uid}wb)` : undefined} />;
        })}
      </>
    );
  } else if (kind === "fog") {
    body = (
      <>
        <defs><linearGradient id={`${uid}fg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#eef2f6" stopOpacity={0.12} /><stop offset="0.55" stopColor="#eef2f6" stopOpacity={0.38} /><stop offset="1" stopColor="#eef2f6" stopOpacity={0.6} /></linearGradient></defs>
        <rect width={W} height={H} fill={`url(#${uid}fg)`} />
        {Array.from({ length: 10 }, (_, i) => {
          const y = 560 + i * 140 + Math.sin(f / 60 + i) * 30, x = (((rnd(S + i) * 1800 + f * (1.2 + rnd(S + i * 3) * 1.6) * (i % 2 ? 1 : -1)) % 2400) + 2400) % 2400 - 700;
          return <ellipse key={i} cx={x} cy={y} rx={520 + rnd(S + i * 5) * 260} ry={110 + rnd(S + i * 7) * 60} fill="#f4f7fa" opacity={0.6} filter={`url(#${uid}wf)`} />;
        })}
      </>
    );
  } else if (kind === "wind" || kind === "dust") {
    const dust = kind === "dust";
    body = (
      <>
        {dust ? <rect width={W} height={H} fill="#d9a35f" opacity={0.22 * k} /> : null}
        {dust ? Array.from({ length: 5 }, (_, i) => { const x = ((rnd(S + i) * 2000 + f * 9) % 2600) - 800; return <ellipse key={`h${i}`} cx={x} cy={900 + i * 220} rx={520} ry={150} fill="#e8c08a" opacity={0.35} filter={`url(#${uid}wf)`} />; }) : null}
        {Array.from({ length: cnt(dust ? 26 : 16) }, (_, i) => {
          // gusts: curling streaks that blow across
          const sp = 30 + rnd(S + i) * 26, x = ((rnd(S + i * 3) * 2400 + f * sp) % 2400) - 600, y = 200 + rnd(S + i * 5) * 1600 + Math.sin(f / 10 + i) * 20, l = 160 + rnd(S + i * 7) * 220;
          return <path key={i} d={`M${x - l} ${y} Q${x - l / 2} ${y - 26} ${x} ${y} T${x + l * 0.35} ${y - 30}`} fill="none" stroke={dust ? "#f3d9b0" : "#ffffff"} strokeWidth={dust ? 4 : 5} strokeLinecap="round" opacity={dust ? 0.5 : 0.6} />;
        })}
        {Array.from({ length: cnt(dust ? 90 : 20) }, (_, i) => {
          const sp = 14 + rnd(S + i) * 20, x = ((rnd(S + i * 3) * 1300 + f * sp) % 1300) - 110, y = (rnd(S + i * 5) * H + Math.sin(f / 8 + i) * 30 + f * 0.6) % H;
          return <circle key={`m${i}`} cx={x} cy={y} r={2 + rnd(S + i * 9) * 4} fill={dust ? "#c58a4a" : "#ffffff"} opacity={0.6} />;
        })}
      </>
    );
  } else if (kind === "leaves") {
    const cols = ["#e0782f", "#c9462c", "#e9b13b", "#8a9a3a", "#b85a24"];
    body = (
      <>
        {Array.from({ length: cnt(28) }, (_, i) => {
          const sp = 3 + rnd(S + i) * 3.5, y = ((rnd(S + i * 7) * 2200 + f * sp) % 2200) - 120, x = ((rnd(S + i * 3) * 1300 + f * (2 + rnd(S + i) * 3) + Math.sin(f / 18 + i) * 60) % 1300) - 110;
          const s = 0.8 + rnd(S + i * 5) * 0.9, rot = f * (3 + rnd(S + i * 2) * 5) * (i % 2 ? 1 : -1), flip = Math.cos(f / 9 + i);
          return (
            <g key={i} transform={`translate(${x} ${y}) rotate(${rot}) scale(${s * flip} ${s})`}>
              <path d="M0 -26 C18 -14 18 14 0 26 C-18 14 -18 -14 0 -26 Z" fill={cols[i % cols.length]} stroke="#5a2e12" strokeWidth={2.5} />
              <path d="M0 -22 V24" stroke="#5a2e12" strokeWidth={2} />
            </g>
          );
        })}
      </>
    );
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <defs>
        <filter id={`${uid}wb`} x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation={2} /></filter>
        <filter id={`${uid}wf`} filterUnits="userSpaceOnUse" x={-1200} y={-400} width={W + 2400} height={H + 800}><feGaussianBlur stdDeviation={50} /></filter>
      </defs>
      {k === 1 || kind !== "fog" ? body : <g opacity={k}>{body}</g>}
    </svg>
  );
};

// ───────────── the title card ─────────────
type CardLook = { fill: string; stroke?: string; box?: React.CSSProperties; shadow?: string; rotate: number; under?: string };
/** each art style's own title card: a toon sticker, a flat poster banner, a stick-figure placard, a marker note */
const CARD: Record<string, CardLook> = {
  toonWorld: { fill: "#ffd84d", stroke: "#2a1f3d", shadow: "0 10px 0 rgba(42,31,61,.55)", box: { background: "rgba(42,31,61,.5)", borderRadius: 34, padding: "14px 34px 22px" }, rotate: -3 },
  flatCartoon: { fill: "#ffffff", stroke: "#1c1020", box: { background: "#ff4f6d", border: "8px solid #1c1020", borderRadius: 30, boxShadow: "0 12px 0 rgba(28,16,32,.45)", padding: "18px 40px 24px" }, rotate: -2 },
  stickman: { fill: "#15161c", box: { background: "#ffffff", border: "9px solid #15161c", borderRadius: 6, boxShadow: "12px 12px 0 #15161c", padding: "16px 38px 22px" }, rotate: 1.5 },
  notebookDoodle: { fill: "#23308f", under: "#ffe45c", rotate: -2.5 },
};
/**
 * Words on screen (a title, "COMING SOON"): pops in at `f0` and stays to the end of the scene, bold, wrapped,
 * centred in the lower middle of the picture, and moved off any face it would cover.
 */
export const TitleCard: React.FC<{ text: string; frame: number; f0: number; look: string; faces?: { x: number; y: number; r: number }[]; avoid?: [number, number][] }> = ({ text, frame, f0, look, faces = [], avoid = [] }) => {
  const age = frame - f0;
  if (age < 0 || !text.trim()) return null;
  const L = CARD[look] ?? CARD.toonWorld;
  const n = [...text].length;
  // a short title fits on one line as big as it can; a long one wraps, smaller
  const one = 860 / (n * 0.72);
  const fs = one >= 84 ? Math.min(124, Math.floor(one)) : n <= 22 ? 100 : n <= 40 ? 80 : 64;
  // a rough size of the card, to keep it off faces: lines of about 860px
  const perLine = Math.max(4, Math.floor(860 / (fs * 0.6))), lines = Math.ceil(n / perLine), h = lines * fs * 1.3 + (L.box ? 50 : 10);
  const ys = [1240, 1180, 1300, 1120, 1380, 1060, 1460, 1000, 900, 800, 700, 250];
  let best = ys[0], cost = Infinity;
  for (const y of ys) {
    let c = Math.abs(y - 1240) * 0.6;
    for (const f of faces) { const oy = Math.min(y + h, f.y + f.r * 1.1) - Math.max(y, f.y - f.r * 1.1), ox = Math.min(980, f.x + f.r) - Math.max(100, f.x - f.r); if (oy > 0 && ox > 0) c += oy * ox; }
    for (const [a, b] of avoid) { const o = Math.min(y + h, b) - Math.max(y, a); if (o > 0) c += o * 900; }
    if (c < cost) { cost = c; best = y; }
  }
  const pop = easeBack(age / 10), bob = Math.sin(age / 14) * 6;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: 60, right: 60, top: best + bob, display: "flex", justifyContent: "center", opacity: clamp(age / 3), transform: `scale(${pop}) rotate(${L.rotate}deg)`, transformOrigin: "50% 50%" }}>
        <div style={{ position: "relative", maxWidth: 960, textAlign: "center", ...(L.box ?? {}) }}>
          {/* the highlighter band sits under the lower part of the text; a title that wraps gets a band under each line
              (one band under the whole block would leave the first line half outside it) */}
          {L.under && lines <= 1 ? <div style={{ position: "absolute", left: -24, right: -24, top: "28%", bottom: "8%", background: L.under, opacity: 0.85, borderRadius: 18, transform: "rotate(1.5deg) skewX(-8deg)" }} /> : null}
          <div style={{ position: "relative", fontFamily: FONT_STACK, fontWeight: 700, fontSize: fs, lineHeight: 1.28, color: L.fill, letterSpacing: n <= 22 ? 2 : 0, whiteSpace: "normal", overflowWrap: "anywhere", textWrap: "balance" as React.CSSProperties["textWrap"], ...(L.stroke ? { WebkitTextStroke: `${Math.round(fs * 0.1)}px ${L.stroke}`, paintOrder: "stroke fill" } : {}), textShadow: L.shadow }}>
            {L.under && lines > 1
              ? <span style={{ backgroundImage: `linear-gradient(${L.under}, ${L.under})`, backgroundSize: "100% 62%", backgroundPosition: "0 78%", backgroundRepeat: "no-repeat", padding: "0 20px", borderRadius: 14, WebkitBoxDecorationBreak: "clone", boxDecorationBreak: "clone" }}>{text}</span>
              : text}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** How visible a speech bubble is: it fades out about 0.6 s after the line's audio ends (kept up if unknown). */
export function bubbleFade(audioDurationSec: number | null | undefined, frame: number, fps: number): number {
  if (audioDurationSec == null) return 1;
  if (audioDurationSec <= 0) return 0;
  const end = (audioDurationSec + 0.6) * fps;
  return clamp((end + 6 - frame) / 6);
}
