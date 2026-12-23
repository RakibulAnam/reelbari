import React from "react";
import type { ShotFrame } from "../../shotframe";
import type { ActorNow } from "../../play";
import { headOf } from "../../play";
import type { FaceBox } from "../../screenfit";
import type { StylePage } from "../common";
import { GUTTER, INK } from "./ink";
import { Dots } from "./world";

/**
 * The page inside the page: when the director cuts to two people's faces, the frame splits into slanted panels with a
 * cream gutter, one face in each on one loud flat colour; when he goes close on somebody who feels something, the place
 * falls away behind them. Only for moments that are all face: nobody walks, gives, holds or drops anything in them.
 */
const W = 1080, H = 1920, f1 = (v: number) => v.toFixed(1), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
type Paper = { base: string; ray?: string; dot: string; rush?: boolean };
const DAY: Record<string, Paper> = {
  angry: { base: "#ffd21a", ray: "#ff8a1a", dot: "#e4002b" }, stern: { base: "#ffb01a", dot: "#d6241f" }, shock: { base: "#ffe11a", dot: "#ff8a1a", rush: true }, sad: { base: "#4f9be8", dot: "#1b4fae" }, nervous: { base: "#b59bf0", dot: "#5a35b8" },
  happy: { base: "#35c9c0", ray: "#7fe6d6", dot: "#0c8f96" }, neutral: { base: "#35c3bd", dot: "#0f8f96" }, sleepy: { base: "#8d9be0", dot: "#4650a8" }, deadpan: { base: "#a5abd0", dot: "#5d6096" },
};
const NIGHT: Record<string, Paper> = {
  angry: { base: "#d8203a", ray: "#ff5a2a", dot: "#5c0a35" }, stern: { base: "#b52a5a", dot: "#4a0d3a" }, shock: { base: "#ffc21a", dot: "#d6401f", rush: true }, sad: { base: "#4a3fb0", dot: "#1f1460" }, nervous: { base: "#7a4fd0", dot: "#2c1468" },
  happy: { base: "#1f8fa8", ray: "#35b8b8", dot: "#123a7a" }, neutral: { base: "#5631ab", dot: "#1f0f4c" }, sleepy: { base: "#3f3c84", dot: "#191440" }, deadpan: { base: "#4a4890", dot: "#1f1c50" },
};
const paperOf = (mood: string, dark: boolean): Paper => (dark ? NIGHT : DAY)[mood] ?? (dark ? NIGHT : DAY).neutral;

type Panel = { who: string; view: { s: number; tx: number; ty: number }; poly: [number, number][]; mood: string; paper: Paper };
const kept = new Map<string, React.ReactNode>();
/** one flat colour: rays or black wedges run to the face, dots gather towards the edges and leave the face clear */
function backOf(p: Panel, at: { x: number; y: number; r: number }): React.ReactNode {
  const x = Math.round(at.x / 40) * 40, y = Math.round(at.y / 40) * 40, y0 = Math.min(...p.poly.map((q) => q[1])), y1 = Math.max(...p.poly.map((q) => q[1])), key = `${p.paper.base}|${p.paper.dot}|${x}|${y}|${Math.round(y0)}|${Math.round(y1)}`, had = kept.get(key); if (had) return had;
  let rays = ""; if (p.paper.ray || p.paper.rush) for (let i = 0, n = p.paper.rush ? 44 : 14; i < n; i++) { const a = ((i + 0.1) / n) * Math.PI * 2, b = a + (Math.PI / n) * (p.paper.rush ? 0.5 + ((i * 7) % 5) * 0.16 : 1), r0 = p.paper.rush ? at.r * (1.9 + ((i * 13) % 7) * 0.14) : 0, m = (a + b) / 2; rays += `M${f1(x + Math.cos(m) * r0)} ${f1(y + Math.sin(m) * r0)}L${f1(x + Math.cos(a) * 2300)} ${f1(y + Math.sin(a) * 2300)}L${f1(x + Math.cos(b) * 2300)} ${f1(y + Math.sin(b) * 2300)}Z`; }
  const node = <g><rect x={-20} y={y0 - 20} width={W + 40} height={y1 - y0 + 40} fill={p.paper.base} />{rays ? <path d={rays} fill={p.paper.rush ? INK : p.paper.ray} /> : null}<Dots box={{ x0: -20, y0: y0 - 20, x1: W + 20, y1: y1 + 20 }} gap={26} color={p.paper.dot} tone={(u, v) => clamp((Math.hypot(u - x, (v - y) * 0.92) - at.r * 1.35) / (at.r * 4.2)) * 0.98} /></g>;
  if (kept.size > 30) kept.clear(); kept.set(key, node); return node;
}

/** the camera key that holds now, and when the next one takes over (share of the shot) */
function keyNow(sf: ShotFrame): { t: number; end: number; size: string; on?: string; cut: boolean } | null {
  const cam = sf.pl.shot.cam ?? [], i = cam.findIndex((k, n) => k.t <= sf.pl.shotT && (cam[n + 1]?.t ?? 1.01) > sf.pl.shotT); if (i < 0) return null;
  const k = cam[i]; return { t: k.t, end: Math.min(1, cam[i + 1]?.t ?? 1), size: String(k.size), on: k.on, cut: i === 0 || !!k.cut };
}
/** in a panel an arm that only points out of it hangs down: a face, not a limb across the page (a finger held up, a hand at the head stay) */
const calm = (a: ActorNow): ActorNow => { const out = ([u, l]: [number, number]) => u > 28 && l < 118; if (a.held) return a.pose.armN[1] > 118 ? { ...a, pose: { ...a.pose, armN: [12, 84] } } : a; /* (what is in the hand is not pressed on the eyes) */ return (a.pose.finger ?? 0) > 0.55 ? a : { ...a, pose: { ...a.pose, armN: out(a.pose.armN) ? [9, 18] : a.pose.armN, armF: out(a.pose.armF) ? [6, 14] : a.pose.armF } }; };
/** the panels of this frame, or null for the plain picture */
export const pageOf: StylePage["at"] = (sf, dur, fps) => {
  const { pl, p2 } = sf, shot = pl.shot, k = keyNow(sf); if (!k || !k.cut || !/^(two|medium|close)$/.test(k.size) || (k.end - k.t) * dur < fps * 0.9) return null;
  if (p2.travel || sf.board || p2.regions.length || shot.binds?.length || shot.routine || shot.combat || shot.title || pl.blackout > 0 || pl.shades || pl.glass.size || pl.dip > 0) return null;
  const busy = (t: number, d = 0) => t + d > k.t - 0.02 && t < k.end;
  if (shot.actions?.some((a) => busy(a.t, 0.25)) || shot.steps?.some((s) => busy(s.t, s.d)) || (shot as { vfx?: { t: number; d?: number }[] }).vfx?.some((v) => busy(v.t, v.d ?? 0.2))) return null;
  const good = (a: ActorNow | undefined): a is ActorNow => !!a?.at && !a.ride && !a.lift && !a.clip && !a.thingPx && !a.spot.startsWith("off") && Math.abs(a.pose.lean) < 45 && !(shot.actors?.[a.who] ?? []).some((q) => q.at !== undefined && q.by !== "cut" && busy(q.t, 0.12));
  const lead = pl.actors.find((a) => a.who === (k.on ?? pl.speaker?.who)) ?? pl.speaker ?? undefined; if (!good(lead)) return null;
  const others = pl.actors.filter((a) => a !== lead && good(a)).sort((a, b) => (b.mood !== "neutral" ? 1 : 0) - (a.mood !== "neutral" ? 1 : 0) || Math.abs(a.x - lead.x) - Math.abs(b.x - lead.x));
  // one face: only when it feels something and says so; two or three: when the director frames them together
  // somebody listens while another speaks: both faces, the one who speaks first
  const voice = pl.speaker && pl.speaker.who !== lead.who ? pl.actors.find((a) => a.who === pl.speaker!.who) : undefined, heard = k.size !== "two" && good(voice) ? voice : undefined;
  const many = k.size === "two" || !!heard, cast = heard ? [heard, lead] : many ? [lead, ...others].slice(0, others.length > 1 ? 3 : 2) : [lead]; if (many ? cast.length < 2 : lead.mood === "neutral" || !!voice) return null;
  // whoever speaks is on the page, or the words would seem to be somebody else's
  if (pl.speaker && !cast.some((a) => a.who === pl.speaker!.who)) return null;
  const dark = pl.dark, age = (pl.shotT - k.t) * dur, slant = lead.face > 0 ? -1 : 1, g = 15, n = cast.length;
  // where the gutters run: the speaker's panel is the tall one, so there is room over the head for what is said
  const cuts = n === 1 ? [] : n === 2 ? [1010] : pl.speaker ? [800, 1350] : [980, 1440], tilt = n === 3 ? 60 : 86;
  const faces: FaceBox[] = [], panels = cast.map((a, i): Panel & { a: ActorNow; at: { x: number; y: number; r: number } } => {
    const top = i ? cuts[i - 1] : 0, low = cuts[i] ?? H, st = (i % 2 ? -1 : 1) * slant * tilt, sp = ((i - 1) % 2 ? -1 : 1) * slant * tilt;
    const poly: [number, number][] = [[-20, i ? top + g - sp : -20], [W + 20, i ? top + g + sp : -20], [W + 20, cuts[i] ? low - g + st : H + 20], [-20, cuts[i] ? low - g - st : H + 20]];
    const h = headOf(a), r0 = a.at!.r, /* a finger or a hand held up over the head keeps its room under the panel's edge */ over = Math.max(0, (h.y - (a.y + Math.min(a.at!.hand.y, a.at!.handF.y))) / r0) + ((a.pose.finger ?? 0) > 0.55 ? 1.1 : 0.4), say = pl.speaker ? pl.speaker.who === a.who : !i, tall = low - top, /* what was spilled on the chest is what the quarrel is about: it stays in the panel */ soiled = n < 3 && !!a.worn?.some((w) => w.kind === "stain"), r1 = soiled ? 146 : n === 1 ? 205 : Math.min(i ? 176 : 170, tall * (n === 3 ? 0.235 : 0.2)), r = over > 1.6 && n > 1 ? Math.min(r1, (tall - 110) / (over + 1.75)) : r1, s = r / r0;
    // a slow push keeps the held picture alive
    const push = 1 + 0.035 * clamp(age / 90), cx = n === 1 ? W / 2 - a.face * 40 : W / 2 + (i % 2 ? 1 : -1) * slant * -120, cy = n === 1 ? (soiled ? 820 : 900) : over > 1.6 ? low - r * 1.75 : i ? top + tall * (n === 3 ? 0.44 : 0.4) : say ? low - r * (soiled ? 3.3 : 1.75) : top + tall * 0.55, S = s * push;
    const slide = n > 1 && i ? (1 - clamp((age - (i - 1) * 3 + 1) / 6)) ** 2 * (i % 2 ? 1 : -1) * W : 0, tx = cx - h.x * S + slide, ty = cy - h.y * S, at = { x: cx + slide, y: cy, r: r * push };
    faces.push({ who: a.who, x: at.x, y: at.y, r: at.r });
    return { a, who: a.who, view: { s: S, tx, ty }, poly: poly.map(([x, y]) => [x + slide, y]), mood: a.mood, paper: paperOf(a.mood, dark), at };
  });
  // two of one colour side by side would run together
  panels.forEach((p, i) => { if (i && p.paper.base === panels[i - 1].paper.base) p.paper = paperOf(p.mood === "neutral" || p.mood === "happy" ? "nervous" : "neutral", dark); });
  const line = (p: Panel) => `M${p.poly.map((q) => q.map(f1).join(" ")).join("L")}Z`;
  return {
    faces, crown: faces[0].y - faces[0].r * 1.3,
    draw: (one, uid) => <g><rect width={W} height={H} fill={GUTTER} />{panels.map((p, i) => <g key={p.who}>
      <clipPath id={`${uid}pp${i}`}><path d={line(p)} /></clipPath>
      <g clipPath={`url(#${uid}pp${i})`}><g transform={`translate(${f1(p.at.x - faces[i].x)} 0)`}>{backOf(p, { ...p.at, r: Math.round(p.at.r / 20) * 20 })}</g><g transform={`translate(${p.view.tx.toFixed(2)} ${p.view.ty.toFixed(2)}) scale(${p.view.s.toFixed(4)})`}>{one(calm(p.a), p.view.s)}</g></g>
      {panels.length > 1 ? <path d={line(p)} fill="none" stroke={INK} strokeWidth={11} strokeLinejoin="miter" /> : null}
    </g>)}</g>,
  };
};
