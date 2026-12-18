import React from "react";
import { FLOOR, H, W } from "./catalog";
import { noise, rand } from "./seed";

/**
 * Light in 2D (A12, A16f): cast shadows by the sun's place from the time of day, silhouettes against a bright sky,
 * gobos (window bars, blinds, jali, leaves, a ceiling fan, water caustics), indoor weather (a leaking roof, rain
 * and wind at a window) and horror light (flicker, under-lighting, a single swinging bulb, sodium, tube and
 * emergency presets). Pure numbers first (sunAt, shadowMatrix, flickerAt), then small React layers the stage mounts.
 * Everything is cheap SVG (transforms, clip paths, one small filter at most) and deterministic per frame and seed.
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const f1 = (v: number) => (Number.isFinite(v) ? Math.round(v * 10) / 10 : 0);

// ───────────── the sun, and the shadows it casts ─────────────
export type SunNow = {
  /** true while the sun (or, faintly, the moon) casts shadows */
  on: boolean;
  /** 0 on the horizon .. 1 overhead */
  up: number;
  /** -1 the light is on the left of the stage .. 1 on the right */
  side: number;
  /** the shadow's offset per unit of body height: dx sideways, dy on screen (negative: away from the camera) */
  dx: number; dy: number;
  opacity: number;
  /** a warm low sun: silhouettes and long shadows read best near 0.8+ */
  low: number;
  /** the light comes from behind the people (a sunset behind them): shadows fall toward the camera */
  backlit: boolean;
};

/**
 * Where the light is at an hour (0..24). The sun rises on the left (6:00), stands overhead at noon and sets on the
 * right (18:00); between about 19:00 and 5:00 a weak moon on the right. Indoors the light is softer and shorter.
 * `backlit` puts the light behind the people (shadows come toward the camera); `lightX` (0..1080) replaces the sun's
 * side with a lamp or a window at that x. Lenient: anything not a number is noon.
 */
export function sunAt(hour: unknown, opts: { place?: string; backlit?: boolean; lightX?: number } = {}): SunNow {
  const h = ((fin(hour, 12) % 24) + 24) % 24;
  const room = opts.place === "room";
  const day = h >= 5.5 && h <= 18.6;
  const u = clamp((h - 6) / 12, -0.05, 1.05); // 0 sunrise .. 1 sunset
  const up = day ? clamp(Math.sin(clamp(u) * Math.PI)) : 0.55;
  let side = day ? clamp((u - 0.5) * 2, -1, 1) : 0.7;
  if (typeof opts.lightX === "number" && Number.isFinite(opts.lightX)) side = clamp((opts.lightX - W / 2) / (W / 2), -1, 1);
  // the shadow's length grows as the sun sinks (1/tan of its height), capped so a dawn shadow stays on screen
  const elev = Math.max(0.12, up * 1.35);
  const len = Math.min(room ? 0.7 : 1.6, 0.35 / Math.tan(elev * 0.9) + 0.12);
  const back = !!opts.backlit;
  const dx = -side * len;
  const dy = (back ? 0.42 : -0.3) * len;
  const opacity = !day ? (room ? 0.2 : 0.14) : room ? 0.32 : 0.28 + (1 - up) * 0.12;
  const low = day ? clamp(1 - up * 1.6) : 0;
  return { on: true, up, side, dx, dy, opacity, low, backlit: back };
}

/**
 * The planar projection (Blinn's fake shadow) of a drawing standing on `foot` onto the floor: a shear and a squash
 * about the foot line. Points above the foot move by (dx, dy) per unit of height. Returns an SVG matrix().
 */
export function shadowMatrix(foot: { x: number; y: number }, sun: Pick<SunNow, "dx" | "dy">): string {
  const fx = fin(foot.x, 0), fy = fin(foot.y, 0);
  const shx = -fin(sun.dx, 0), sy = -fin(sun.dy, -0.3);
  // x' = x + shx (y - fy), y' = fy + sy (y - fy)
  return `matrix(1 0 ${f1(shx * 1000) / 1000} ${f1(sy * 1000) / 1000} ${f1(-shx * fy)} ${f1(fy * (1 - sy))})`;
}

export type CastShadowProps = {
  foot: { x: number; y: number };
  sun: SunNow;
  /** the body's drawing (the same element the stage draws), flattened to a black shape; `color` tints only the pool */
  children: React.ReactNode;
  /** width of the soft pool right under the feet */
  footW?: number;
  color?: string;
  opacity?: number;
  /** a story shadow: drawn longer than the sun says (A12 `long`) */
  stretch?: number;
};

/**
 * A cast shadow: the body's own drawing flattened dark and projected along the floor, plus a soft pool under the
 * feet. Pass a different drawing as children for A12's `other(shape)` (a horned shadow behind a smiling uncle), or
 * mount it alone for `only` (the shadow of somebody off screen).
 */
export const CastShadow: React.FC<CastShadowProps> = ({ foot, sun, children, footW = 120, color = "#000", opacity, stretch = 1 }) => {
  if (!sun.on || !Number.isFinite(foot.x) || !Number.isFinite(foot.y)) return null;
  const op = clamp(fin(opacity, sun.opacity));
  const s = { dx: sun.dx * stretch, dy: sun.dy * stretch };
  return (
    <g opacity={op} style={{ pointerEvents: "none" }}>
      <ellipse cx={f1(foot.x + s.dx * 40)} cy={f1(foot.y + 4)} rx={f1(footW)} ry={f1(footW * 0.18)} fill={color} opacity={0.9} style={{ filter: "blur(4px)" }} />
      <g transform={shadowMatrix(foot, s)} style={{ filter: "brightness(0) blur(2px)" }}>{children}</g>
    </g>
  );
};

/** Only the pool under a body or a prop (cheap: one ellipse), shifted by the sun. */
export const ContactShadow: React.FC<{ x: number; y: number; w: number; sun?: SunNow; opacity?: number }> = ({ x, y, w, sun, opacity }) =>
  !Number.isFinite(x) || !Number.isFinite(y) ? null : <ellipse cx={f1(x + (sun?.dx ?? 0) * 30)} cy={f1(y + 4)} rx={f1(w)} ry={f1(w * 0.2)} fill="#000" opacity={clamp(fin(opacity, (sun?.opacity ?? 0.2) * 0.9))} style={{ filter: "blur(3px)" }} />;

// ───────────── silhouettes ─────────────
/** How much a shot wants silhouettes at an hour (0 none .. 1 full): a low sun behind the people. */
export function silhouetteK(hour: unknown, backlit = true): number {
  const h = ((fin(hour, 12) % 24) + 24) % 24;
  if (!backlit) return 0;
  const dusk = clamp(1 - Math.abs(h - 18.2) / 1.3), dawn = clamp(1 - Math.abs(h - 5.9) / 1.1);
  return Math.max(dusk, dawn);
}

/** The filter that turns any drawing into a flat shape with a rim of light on the side the light comes from. Put it in defs once. */
export const SilhouetteFilter: React.FC<{ id: string; color?: string; rim?: string; side?: number; rimPx?: number }> = ({ id, color = "#1a1024", rim = "#ffd27a", side = -1, rimPx = 5 }) => (
  <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
    <feFlood floodColor={color} result="c" />
    <feComposite in="c" in2="SourceAlpha" operator="in" result="body" />
    {/* the rim: the edge of the shape facing the light (the shape minus itself shifted away from the light) */}
    <feOffset in="SourceAlpha" dx={f1(-Math.sign(side || -1) * rimPx)} dy={rimPx * 0.4} result="sh" />
    <feComposite in="SourceAlpha" in2="sh" operator="out" result="edge" />
    <feFlood floodColor={rim} result="rc" />
    <feComposite in="rc" in2="edge" operator="in" result="rimc" />
    <feMerge><feMergeNode in="body" /><feMergeNode in="rimc" /></feMerge>
  </filter>
);

/** A drawing as a silhouette (k 0..1 blends from the drawing to the flat shape). */
export const Silhouette: React.FC<{ uid: string; k?: number; color?: string; rim?: string; side?: number; children: React.ReactNode }> = ({ uid, k = 1, color, rim, side, children }) => {
  const a = clamp(fin(k, 1));
  if (a < 0.01) return <>{children}</>;
  const src = `${uid}sl`;
  return (
    <g>
      <defs><g id={src}>{children}</g><SilhouetteFilter id={`${uid}sf`} color={color} rim={rim} side={side} /></defs>
      {a < 0.99 ? <use href={`#${src}`} /> : null}
      <use href={`#${src}`} filter={`url(#${uid}sf)`} opacity={a} />
    </g>
  );
};

/** The bright sky a silhouette needs: a big low sun and a hot gradient (`sunset`, `dawn`), a lit wall, or a full moon. */
export const SilhouetteSky: React.FC<{ uid: string; kind?: "sunset" | "dawn" | "wall" | "moon"; frame?: number; horizon?: number; sunX?: number }> = ({ uid, kind = "sunset", frame = 0, horizon = FLOOR, sunX = 700 }) => {
  const c: Record<string, [string, string, string, string]> = { sunset: ["#3b1d5a", "#e8556a", "#ffb35c", "#fff1b8"], dawn: ["#2c3f7a", "#d98bb8", "#ffd0a0", "#fff8dc"], wall: ["#f4e3c0", "#fff1d6", "#fff8e8", "#ffffff"], moon: ["#0b1236", "#1d2b66", "#40508f", "#f4f3e0"] };
  const [a, b, d, sun] = c[kind] ?? c.sunset;
  return (
    <g>
      <defs><linearGradient id={`${uid}ss`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a} /><stop offset="0.6" stopColor={b} /><stop offset="1" stopColor={d} /></linearGradient>
        <radialGradient id={`${uid}sg`}><stop offset="0" stopColor={sun} /><stop offset="0.35" stopColor={sun} stopOpacity={0.9} /><stop offset="1" stopColor={sun} stopOpacity={0} /></radialGradient></defs>
      <rect width={W} height={horizon} fill={`url(#${uid}ss)`} />
      {kind === "wall" ? null : <circle cx={sunX} cy={horizon - (kind === "moon" ? 520 : 120) + Math.sin(frame / 200) * 4} r={kind === "moon" ? 260 : 380} fill={`url(#${uid}sg)`} />}
      {kind === "wall" ? null : <circle cx={sunX} cy={horizon - (kind === "moon" ? 520 : 120)} r={kind === "moon" ? 110 : 150} fill={sun} />}
    </g>
  );
};

// ───────────── gobos ─────────────
export const GOBO_KINDS = ["window", "blinds", "bars", "jali", "leaves", "fan", "caustics"] as const;
export type GoboKind = (typeof GOBO_KINDS)[number];

export type GoboProps = {
  kind: string;
  /** the patch of light: its top-left corner, size, and a skew (the light comes in at an angle) */
  x: number; y: number; w: number; h: number; skew?: number;
  frame: number;
  /** 0..1 */
  strength?: number;
  color?: string;
  uid: string;
  seed?: number;
};

/** The lit shapes of a pattern in a 0..100 box; what is drawn lights up the set under it. */
function goboShapes(kind: string, f: number, seed: number): React.ReactNode {
  switch (kind) {
    case "blinds": return Array.from({ length: 9 }, (_, i) => <rect key={i} x={0} y={i * 11.2} width={100} height={6.5} />);
    case "bars": return Array.from({ length: 7 }, (_, i) => <rect key={i} x={i * 14.6 + 3} y={0} width={10.5} height={100} />);
    case "jali": return Array.from({ length: 49 }, (_, i) => { const cx = (i % 7) * 14.3 + 7, cy = Math.floor(i / 7) * 14.3 + 7; return <path key={i} d={`M${cx} ${cy - 5.5} L${cx + 5.5} ${cy} L${cx} ${cy + 5.5} L${cx - 5.5} ${cy} Z`} />; });
    case "leaves": return Array.from({ length: 22 }, (_, i) => { const sx = noise(seed, `lv${i}`, f / 60) * 4, cx = rand(seed, `lx${i}`) * 100 + sx, cy = rand(seed, `ly${i}`) * 100, r = 3 + rand(seed, `lr${i}`) * 7; return <ellipse key={i} cx={f1(cx)} cy={f1(cy)} rx={f1(r)} ry={f1(r * 0.7)} transform={`rotate(${f1(rand(seed, `la${i}`) * 180)} ${f1(cx)} ${f1(cy)})`} />; });
    case "fan": return <circle cx={50} cy={50} r={50} />;
    case "caustics": return null;
    default: // a window: four panes between the bars
      return [0, 1].flatMap((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={c * 51 + 2} y={r * 33.5 + 2} width={45} height={29} />));
  }
}

/**
 * A pattern of light laid on the set (a window's bars on the floor at noon, blinds across a detective's office, a
 * jali's lattice, dappled leaves, a turning ceiling fan's shadow, water caustics under a ghat). Mount after the set
 * and people, before the night layer. Light is added with a screen blend, so it brightens what it falls on.
 */
export const Gobo: React.FC<GoboProps> = ({ kind, x, y, w, h, skew = 0, frame: f, strength = 0.6, color = "#fff1c4", uid, seed = 1 }) => {
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  const k = clamp(strength);
  if (k < 0.01) return null;
  const tf = `translate(${f1(x)} ${f1(y)}) skewX(${f1(fin(skew, 0))}) scale(${f1((w / 100) * 1000) / 1000} ${f1((h / 100) * 1000) / 1000})`;
  if (kind === "caustics") return <Caustics x={x} y={y} w={w} h={h} frame={f} strength={k} color={color} />;
  return (
    <g style={{ mixBlendMode: "screen", pointerEvents: "none" }} opacity={k}>
      <g transform={tf} fill={color} style={{ filter: "blur(3px)" }}>
        {goboShapes(kind, f, seed)}
        {kind === "fan" ? (
          // the fan's blades turn over the lit circle as dark wedges
          <g transform={`rotate(${f1((f * 9) % 360)} 50 50)`} fill="#000">{[0, 120, 240].map((a) => <path key={a} d="M50 50 L40 8 Q50 -2 60 8 Z" transform={`rotate(${a} 50 50)`} />)}<circle cx={50} cy={50} r={5} /></g>
        ) : null}
      </g>
    </g>
  );
};

/** Water caustics: a net of bright wavy lines that crawls (under a ghat, a pool's floor, the underwater grade). */
export const Caustics: React.FC<{ x: number; y: number; w: number; h: number; frame: number; strength?: number; color?: string }> = ({ x, y, w, h, frame: f, strength = 0.5, color = "#eafff8" }) => {
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  const rows = Math.max(3, Math.round(h / 70)), cols = Math.max(3, Math.round(w / 90));
  const wav = (i: number, horiz: boolean) => {
    const pts: string[] = [], n = 14;
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      if (horiz) pts.push(`${f1(x + u * w)} ${f1(y + ((i + 0.5) / rows) * h + Math.sin(u * 9 + f / 14 + i * 2.1) * 14 + Math.sin(u * 23 - f / 9 + i) * 5)}`);
      else pts.push(`${f1(x + ((i + 0.5) / cols) * w + Math.sin(u * 8 - f / 12 + i * 1.7) * 16 + Math.sin(u * 19 + f / 8 + i) * 5)} ${f1(y + u * h)}`);
    }
    return `M${pts.join(" L")}`;
  };
  return (
    <g opacity={clamp(strength)} style={{ mixBlendMode: "screen", pointerEvents: "none" }} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round">
      {Array.from({ length: rows }, (_, i) => <path key={`h${i}`} d={wav(i, true)} />)}
      {Array.from({ length: cols }, (_, i) => <path key={`v${i}`} d={wav(i, false)} />)}
    </g>
  );
};

// ───────────── indoor weather ─────────────
export type RoofLeakProps = {
  /** where the drip falls from (a crack in the ceiling) and the floor row it lands on */
  x: number; ceilingY?: number; floorY: number;
  frame: number;
  /** 0..1: a slow drip .. a steady trickle */
  intensity?: number;
  /** 0..1 through the shot: the puddle grows with it */
  shotT?: number;
  seed?: number;
  uid: string;
  /** draw a crack where it comes from */
  crack?: boolean;
};

/** Rain leaking through a roof: drops falling from a crack, splashing, and a puddle spreading below. */
export const RoofLeak: React.FC<RoofLeakProps> = ({ x, ceilingY = 120, floorY, frame: f, intensity = 0.6, shotT = 0.5, seed = 1, uid, crack = true }) => {
  if (!Number.isFinite(x) || !Number.isFinite(floorY)) return null;
  const k = clamp(intensity), fall = floorY - ceilingY, per = Math.round(28 - k * 20), drops = 1 + Math.round(k * 3);
  const pw = 40 + clamp(fin(shotT, 0.5)) * 130 * (0.5 + k);
  return (
    <g>
      {/* a wet streak where the water runs from the crack */}
      <path d={`M${x} ${ceilingY} q-6 30 2 70`} stroke="#6f8fb0" strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.35 * (0.4 + k)} />
      {crack ? <path d={`M${x - 60} ${ceilingY - 10} l20 8 l14 -6 l12 10 l18 -4 l16 8`} fill="none" stroke="#2b2230" strokeWidth={5} strokeLinejoin="round" opacity={0.7} /> : null}
      {/* the puddle: darker floor with a glint */}
      <ellipse cx={x} cy={floorY} rx={f1(pw)} ry={f1(pw * 0.2)} fill="#5f7fa6" opacity={0.45} />
      <ellipse cx={x - pw * 0.25} cy={floorY - pw * 0.04} rx={f1(pw * 0.3)} ry={f1(pw * 0.04)} fill="#eaf4ff" opacity={0.5} />
      {Array.from({ length: drops }, (_, i) => {
        const off = Math.floor(rand(seed, `${uid}d${i}`) * per), u = ((f + off) % per) / per, dx = (rand(seed, `${uid}dx${i}`) - 0.5) * 24;
        const yy = ceilingY + u * u * fall;
        return <g key={i}>
          <path d={`M${f1(x + dx)} ${f1(yy - 34)} q11 22 0 34 q-11 -12 0 -34 Z`} fill="#bfe0ff" stroke="#3d6a9a" strokeWidth={3} />
          {u > 0.85 ? <ellipse cx={f1(x + dx)} cy={floorY} rx={f1(10 + (u - 0.85) * 160)} ry={f1(3 + (u - 0.85) * 30)} fill="none" stroke="#eaf4ff" strokeWidth={3} opacity={1 - (u - 0.85) * 6} /> : null}
        </g>;
      })}
    </g>
  );
};

export type WindowWeatherProps = {
  /** the window's glass in stage px */
  x: number; y: number; w: number; h: number;
  kind?: "rain" | "storm" | "wind" | "snow";
  frame: number;
  intensity?: number;
  seed?: number;
  uid: string;
  /** which way the wind blows into the room (+1 to the right) */
  dir?: number;
};

/**
 * Weather seen through and coming in at a window: rain streaks and drops running down the glass, a storm's flash,
 * snow drifting past, or wind: a curtain flapping in, gusts and a few leaves and papers blown across the room.
 */
export const WindowWeather: React.FC<WindowWeatherProps> = ({ x, y, w, h, kind = "rain", frame: f, intensity = 1, seed = 1, uid, dir = 1 }) => {
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  const k = clamp(intensity), d = dir < 0 ? -1 : 1;
  const wet = kind === "rain" || kind === "storm";
  const flash = kind === "storm" && (f % 80) < 3 ? 0.7 : 0;
  return (
    <g>
      <defs><clipPath id={`${uid}ww`}><rect x={x} y={y} width={w} height={h} /></clipPath></defs>
      <g clipPath={`url(#${uid}ww)`}>
        {wet ? <rect x={x} y={y} width={w} height={h} fill="#26385e" opacity={0.35 * k} /> : null}
        {wet ? Array.from({ length: Math.round(34 * k) }, (_, i) => { const sp = 40 + rand(seed, `wr${i}`) * 20, yy = y + ((rand(seed, `wy${i}`) * (h + 120) + f * sp) % (h + 120)) - 60, xx = x + rand(seed, `wx${i}`) * w; return <line key={i} x1={f1(xx)} y1={f1(yy)} x2={f1(xx - 8)} y2={f1(yy + 44)} stroke="#dbe8ff" strokeWidth={2.5} opacity={0.6} />; }) : null}
        {wet ? Array.from({ length: Math.round(8 * k) }, (_, i) => { const per = 120, off = Math.floor(rand(seed, `gd${i}`) * per), u = ((f + off) % per) / per, xx = x + rand(seed, `gx${i}.${Math.floor((f + off) / per)}`) * w, yy = y + u * u * h; return <g key={i}><path d={`M${f1(xx)} ${f1(y + 4)} L${f1(xx + Math.sin(i) * 3)} ${f1(yy)}`} stroke="#eef6ff" strokeWidth={3} opacity={0.35} /><circle cx={f1(xx)} cy={f1(yy)} r={5} fill="#eef6ff" opacity={0.8} /></g>; }) : null}
        {kind === "snow" ? Array.from({ length: Math.round(30 * k) }, (_, i) => { const yy = y + ((rand(seed, `sy${i}`) * h + f * (1.5 + rand(seed, `ss${i}`))) % h), xx = x + ((rand(seed, `sx${i}`) * w + Math.sin(f / 20 + i) * 12 + w) % w); return <circle key={i} cx={f1(xx)} cy={f1(yy)} r={4 + (i % 3) * 2} fill="#ffffff" opacity={0.85} />; }) : null}
        {flash ? <rect x={x} y={y} width={w} height={h} fill="#f2f6ff" opacity={flash} /> : null}
      </g>
      {kind === "wind" || kind === "storm" ? (
        <g>
          {/* a curtain pushed into the room, flapping */}
          <path d={(() => { const ex = x + (d > 0 ? w : 0), push = (70 + Math.sin(f / 5) * 30 + noise(seed, "cur", f / 12) * 25) * k * d;
            return `M${ex} ${y} Q${f1(ex + push * 0.6)} ${f1(y + h * 0.35)} ${f1(ex + push)} ${f1(y + h * 0.7 + Math.sin(f / 4) * 10)} L${f1(ex + push * 0.6)} ${f1(y + h + 20)} Q${f1(ex + push * 0.2)} ${f1(y + h * 0.5)} ${ex - 20 * d} ${y} Z`; })()} fill="#f2d7a8" stroke="#6b4a2a" strokeWidth={4} opacity={0.95} />
          {/* gusts and blown leaves and papers crossing the room */}
          {Array.from({ length: 5 }, (_, i) => { const per = 70, off = Math.floor(rand(seed, `gu${i}`) * per), u = ((f + off) % per) / per, sx = x + (d > 0 ? w : 0) + d * u * 900, sy = y + h * (0.2 + rand(seed, `gy${i}`) * 0.7) + u * 120; return <path key={i} d={`M${f1(sx)} ${f1(sy)} q${f1(d * 50)} -18 ${f1(d * 110)} 0`} stroke="#ffffff" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.6 * (1 - u) * k} />; })}
          {Array.from({ length: Math.round(4 * k) }, (_, i) => { const per = 90, off = Math.floor(rand(seed, `lf${i}`) * per), u = ((f + off) % per) / per, sx = x + (d > 0 ? w : 0) + d * u * 1000, sy = y + h * 0.5 + Math.sin(u * 9 + i) * 80 + u * 300; return <rect key={i} x={f1(sx)} y={f1(sy)} width={i % 2 ? 26 : 34} height={i % 2 ? 16 : 40} fill={i % 2 ? "#6fae4a" : "#fbfbf2"} stroke="#2b2a3a" strokeWidth={2.5} transform={`rotate(${f1(f * 11 + i * 50)} ${f1(sx)} ${f1(sy)})`} />; })}
        </g>
      ) : null}
    </g>
  );
};

// ───────────── horror light ─────────────
export const HORROR_LIGHTS = ["flicker", "under", "bulb", "sodium", "tube", "emergency"] as const;
export type HorrorKind = (typeof HORROR_LIGHTS)[number];
/** the colour each horror light casts */
export const HORROR_COLOURS: Record<HorrorKind, string> = { flicker: "#fff2cf", under: "#ffcf86", bulb: "#ffe7a8", sodium: "#ff9a3c", tube: "#c9ffcf", emergency: "#ff2a2a" };

/**
 * How bright a failing light is at frame f (0 off .. 1 full): mostly on, with seeded stutters and short dropouts; a
 * tube light stutters faster, emergency light pulses. Deterministic per seed.
 */
export function flickerAt(kind: string, f: number, seed = 1): number {
  if (kind === "emergency") return 0.35 + 0.65 * Math.max(0, Math.sin(f / 7)) ** 2;
  const fast = kind === "tube" ? 3 : 1;
  const slot = Math.floor((f * fast) / 6);
  const r = rand(seed, `flk${slot}`);
  const stutter = r < 0.12 ? 0.08 : r < 0.22 ? 0.45 : 1;
  const hum = 0.92 + noise(seed, "hum", f / 3) * 0.08;
  return clamp(stutter * hum);
}

export type HorrorLightProps = {
  kind: string;
  frame: number;
  uid: string;
  seed?: number;
  /** the light's place: the bulb's hook, or the source under a face */
  x?: number; y?: number;
  /** the floor row a bulb's pool lands on */
  floorY?: number;
  /** 0..1 how far it goes */
  strength?: number;
};

/**
 * A horror light over the whole picture (mount after the set and people, before captions):
 *  - flicker: the room's light stutters (a dark veil that comes and goes);
 *  - under: a light below the face (a torch under the chin): warm from below, dark above;
 *  - bulb: one bare bulb on a cord, swinging, its pool of light moving with it, all else dark;
 *  - sodium / tube / emergency: a street lamp's orange, a failing green tube light, a red pulsing alarm.
 */
export const HorrorLight: React.FC<HorrorLightProps> = ({ kind, frame: f, uid, seed = 1, x = W / 2, y = 0, floorY = FLOOR + 300, strength = 1 }) => {
  const k = clamp(strength);
  if (k < 0.01) return null;
  const hk = ((HORROR_LIGHTS as readonly string[]).includes(kind) ? kind : "flicker") as HorrorKind;
  const col = HORROR_COLOURS[hk], lit = flickerAt(hk, f, seed);
  if (hk === "under") {
    const cy = Number.isFinite(y) ? y : H * 0.6;
    return (
      <g style={{ pointerEvents: "none" }}>
        <defs><linearGradient id={`${uid}hu`} gradientUnits="userSpaceOnUse" x1={0} y1={cy + 200} x2={0} y2={cy - 600}><stop offset="0" stopColor="#000" stopOpacity={0} /><stop offset="0.45" stopColor="#000" stopOpacity={0.45} /><stop offset="1" stopColor="#000" stopOpacity={0.85} /></linearGradient>
          <radialGradient id={`${uid}hg`}><stop offset="0" stopColor={col} stopOpacity={0.85} /><stop offset="1" stopColor={col} stopOpacity={0} /></radialGradient></defs>
        <rect width={W} height={H} fill={`url(#${uid}hu)`} opacity={k} />
        <ellipse cx={x} cy={cy - 120} rx={260} ry={340} fill={`url(#${uid}hg)`} opacity={k * (0.7 + lit * 0.3)} style={{ mixBlendMode: "screen" }} />
      </g>
    );
  }
  if (hk === "bulb") {
    const len = Math.max(80, (Number.isFinite(y) ? y : 520)), sw = Math.sin(f / 26) * 13 + noise(seed, "sw", f / 50) * 4, a = (sw * Math.PI) / 180;
    const bx = x + Math.sin(a) * len, by = Math.cos(a) * len, px = bx + (floorY - by) * Math.tan(a) * 0.6;
    return (
      <g style={{ pointerEvents: "none" }}>
        <defs>
          <radialGradient id={`${uid}bh`}><stop offset="0" stopColor="#000" /><stop offset="0.5" stopColor="#000" stopOpacity={0.6} /><stop offset="1" stopColor="#000" stopOpacity={0} /></radialGradient>
          <mask id={`${uid}bm`} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
            <rect width={W} height={H} fill="#fff" />
            <circle cx={f1(bx)} cy={f1(by)} r={f1(420 * (0.6 + lit * 0.4))} fill={`url(#${uid}bh)`} />
            <ellipse cx={f1(px)} cy={floorY} rx={f1(380 * (0.6 + lit * 0.4))} ry={160} fill={`url(#${uid}bh)`} />
          </mask>
          <radialGradient id={`${uid}bg`}><stop offset="0" stopColor={col} stopOpacity={0.9} /><stop offset="1" stopColor={col} stopOpacity={0} /></radialGradient>
        </defs>
        <rect width={W} height={H} fill="#05040a" opacity={0.86 * k} mask={`url(#${uid}bm)`} />
        <line x1={x} y1={0} x2={f1(bx)} y2={f1(by - 30)} stroke="#1b1a22" strokeWidth={4} />
        <circle cx={f1(bx)} cy={f1(by)} r={120} fill={`url(#${uid}bg)`} opacity={lit} style={{ mixBlendMode: "screen" }} />
        <rect x={f1(bx - 12)} y={f1(by - 40)} width={24} height={18} fill="#4a4652" />
        <circle cx={f1(bx)} cy={f1(by)} r={22} fill={lit > 0.5 ? "#fffbe6" : "#8a8470"} stroke="#2b2a33" strokeWidth={3} />
      </g>
    );
  }
  if (hk === "flicker") return <rect width={W} height={H} fill="#06050c" opacity={f1((1 - lit) * 0.78 * k * 100) / 100} style={{ pointerEvents: "none" }} />;
  // a coloured wash: the shadows sink and the light takes the preset's colour; it dims as the light stutters
  return (
    <g style={{ pointerEvents: "none" }}>
      <rect width={W} height={H} fill={col} opacity={0.38 * k} style={{ mixBlendMode: "multiply" }} />
      <rect width={W} height={H} fill="#05040a" opacity={f1((0.08 + (1 - lit) * 0.4) * k * 100) / 100} />
      <rect width={W} height={H} fill={col} opacity={f1(lit * 0.12 * k * 100) / 100} style={{ mixBlendMode: "screen" }} />
    </g>
  );
};

/** A wet floor after rain: darker, with a sheen band and a few glints. Pair with <Reflection kind="wet">. */
export const WetGround: React.FC<{ y0: number; y1?: number; frame: number; uid: string; strength?: number; seed?: number }> = ({ y0, y1 = H, frame: f, uid, strength = 0.7, seed = 1 }) => {
  if (!Number.isFinite(y0)) return null;
  const k = clamp(strength);
  return (
    <g style={{ pointerEvents: "none" }} opacity={k}>
      <defs><linearGradient id={`${uid}wg`} gradientUnits="userSpaceOnUse" x1={0} y1={y0} x2={0} y2={y1}><stop offset="0" stopColor="#1c2440" stopOpacity={0.35} /><stop offset="1" stopColor="#1c2440" stopOpacity={0.15} /></linearGradient></defs>
      <rect x={0} y={y0} width={W} height={y1 - y0} fill={`url(#${uid}wg)`} style={{ mixBlendMode: "multiply" }} />
      {Array.from({ length: 12 }, (_, i) => { const x = rand(seed, `wgx${i}`) * W, y = y0 + 20 + rand(seed, `wgy${i}`) * (y1 - y0 - 40); return <path key={i} d={`M${f1(x)} ${f1(y)} h${f1(30 + rand(seed, `wgl${i}`) * 50)}`} stroke="#eef4ff" strokeWidth={4} strokeLinecap="round" opacity={0.3 + 0.3 * Math.sin(f / 13 + i) ** 2} />; })}
    </g>
  );
};
