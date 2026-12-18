import * as THREE from "three";
import { SHOT_V2_FIELDS, STAGING_V2_KEYS } from "../stage/contract";
import { curvesFor } from "../stage/curves";
import { FLOOR } from "../stage/catalog";
import type { ActorNow, Play } from "../stage/play";
import type { Mood } from "../stage/rig";
import { hash32, rand } from "../stage/seed";
import type { SetNow } from "../stage/setmotion";
import type { ToneNow } from "../stage/tone";
import type { Staging } from "../stage/types";
import type { GradeParams } from "./post/grade";
import { GRADES } from "./post/grade";
import { x3 } from "./world";

/**
 * Phase 1 for the 3D stage (Toon World): what staging contract v2 asks of a picture, turned into numbers the
 * three.js stage can use. Pure functions, no drawing, nothing here throws:
 *  - the set transform (roll, pitch, heave, sink, shake) as a matrix on the root of the world;
 *  - the sky, the sun and the colour grade for an hour of the day; weather that dims the light;
 *  - the tone's look (a tense shot is colder and darker at the edges, a grave one drained of colour);
 *  - the alive layers: seeded blinks, breath by mood, eye saccades and a weight shift when standing idle;
 *  - per-actor numbers (alpha, rot, age, scale, dx, dy) and the variant an actor is drawn as.
 * Everything new is gated: a reel with no v2 field is drawn exactly as before (see `isV2`).
 */

const U = 100;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ───────────── the gate ─────────────
/**
 * Do the seeded alive layers run in this shot? The same rule as the 2D stage (stage/alive.ts `aliveOn`): when the
 * reel carries a seed or the shot names its own (`seedKey`, `link`). They change how every actor moves, so an old
 * reel keeps its old, regular blink and is drawn pixel for pixel as before.
 */
export function aliveOn(staging: Staging | undefined | null, shot: object | undefined | null): boolean {
  const st = staging && typeof staging === "object" ? (staging as unknown as Record<string, unknown>) : {};
  const sh = shot && typeof shot === "object" ? (shot as Record<string, unknown>) : {};
  return (typeof st.seed === "number" && Number.isFinite(st.seed)) || (typeof sh.seedKey === "string" && !!sh.seedKey) || (!!sh.link && typeof sh.link === "object");
}
/** any contract-v2 field on the reel or the shot (for tools and sheets that want to know) */
export function isV2(staging: Staging | undefined | null, shot: object | undefined | null): boolean {
  const st = staging && typeof staging === "object" ? (staging as unknown as Record<string, unknown>) : {};
  const sh = shot && typeof shot === "object" ? (shot as Record<string, unknown>) : {};
  return STAGING_V2_KEYS.some((k) => st[k] !== undefined) || SHOT_V2_FIELDS.some((k) => sh[k] !== undefined);
}
/** the shot asks for an hour itself (a field or a curve); otherwise the set's own light is left alone */
export const hasTimeOfDay = (pl: Play) => pl.shot.timeOfDay !== undefined || pl.curves["shot.timeOfDay"] !== undefined;
/** the shot asks for a weather strength itself */
export const hasWeatherIntensity = (pl: Play) => pl.shot.weatherIntensity !== undefined || pl.curves["shot.weatherIntensity"] !== undefined;
/** the reel names its tone (a reel with none is the comic default, drawn as it always was) */
export const hasTone = (pl: Play) => !!(pl.staging as Staging & { tone?: unknown }).tone;

// ───────────── the set transform ─────────────
/**
 * The set as a matrix on the world's root. Stage pixels become world units the way the rest of the stage maps
 * them (x by SPREAD/100, y by 1/100); the pivot is the keel (the ground line under the floor), the centre of the
 * picture, or a point given as fractions of the frame. `frame: "set"` bolts the camera to the set: the set only
 * sinks, and the sky tilts the other way instead (see skyTilt).
 */
export function setMatrix3(set: SetNow, m = new THREE.Matrix4()): THREE.Matrix4 {
  m.identity();
  if (!set || !set.active) return m;
  const sinkY = (fin(set.sink) * (FLOOR + 222)) / U;
  if (set.frame === "set") return m.makeTranslation(0, -sinkY, 0);
  const px = fin(set.pivot?.x, 540), py = fin(set.pivot?.y, FLOOR + 222);
  const pivot = new THREE.Vector3(x3(px), (FLOOR - py) / U, 3);
  const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((-fin(set.pitch) * Math.PI) / 180, 0, (-fin(set.roll) * Math.PI) / 180, "ZXY"));
  const move = new THREE.Vector3(fin(set.shakeX) / U, fin(set.heave) / U - sinkY - fin(set.shakeY) / U, 0);
  return m.makeTranslation(move.x + pivot.x, move.y + pivot.y, move.z + pivot.z).multiply(rot).multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
}
/** how far the sky turns (radians) when the camera is bolted to a rolling set */
export const skyTilt = (set: SetNow) => (set?.active && set.frame === "set" ? (fin(set.roll) * Math.PI) / 180 : 0);

// ───────────── time of day ─────────────
type SkyKey = { h: number; top: string; bottom: string; sun: string; day: number; golden: number };
/** the sky through a day: night, dawn, morning, noon, afternoon, evening (the kit's own), dusk, night */
const DAY: SkyKey[] = [
  { h: 0, top: "#0b1030", bottom: "#2c3a78", sun: "#8f9dff", day: 0, golden: 0 },
  { h: 4.8, top: "#151c48", bottom: "#4a4a86", sun: "#9aa3ff", day: 0.08, golden: 0 },
  { h: 5.8, top: "#33407a", bottom: "#d99a8e", sun: "#ffb08a", day: 0.4, golden: 0.7 },
  { h: 7, top: "#5f86d8", bottom: "#ffd2a0", sun: "#ffd2a0", day: 0.8, golden: 0.55 },
  { h: 9, top: "#4a8ae6", bottom: "#d6ecff", sun: "#fff0d8", day: 1, golden: 0 },
  { h: 12, top: "#3f7fe0", bottom: "#cfe6ff", sun: "#fff4e0", day: 1, golden: 0 },
  { h: 15.5, top: "#4a86dc", bottom: "#e4e8d4", sun: "#ffefd0", day: 1, golden: 0.1 },
  { h: 18, top: "#5f7fd0", bottom: "#ffc48a", sun: "#ffb070", day: 0.85, golden: 1 },
  { h: 19.2, top: "#2c3270", bottom: "#e0786a", sun: "#ff8a5a", day: 0.4, golden: 0.8 },
  { h: 20.5, top: "#121a4a", bottom: "#3b4a8c", sun: "#8f9dff", day: 0.06, golden: 0 },
  { h: 24, top: "#0b1030", bottom: "#2c3a78", sun: "#8f9dff", day: 0, golden: 0 },
];
const C1 = new THREE.Color(), C2 = new THREE.Color();
const mixHex = (a: string, b: string, t: number) => "#" + C1.set(a).lerp(C2.set(b), clamp(t)).getHexString();
export type SkyNow = { hour: number; top: string; bottom: string; sun: string; day: number; golden: number };
/** The sky and the sun at an hour (0..24, wrapped). Quantised to a quarter of an hour so textures are reused. */
export function skyAt(hour: number): SkyNow {
  const h0 = ((fin(hour, 12) % 24) + 24) % 24, h = Math.round(h0 * 4) / 4;
  let i = 0;
  while (i < DAY.length - 2 && DAY[i + 1].h <= h) i++;
  const a = DAY[i], b = DAY[i + 1], t = clamp((h - a.h) / Math.max(1e-6, b.h - a.h));
  return { hour: h, top: mixHex(a.top, b.top, t), bottom: mixHex(a.bottom, b.bottom, t), sun: mixHex(a.sun, b.sun, t), day: lerp(a.day, b.day, t), golden: lerp(a.golden, b.golden, t) };
}

// ───────────── the grade: hour, weather and tone ─────────────
/** a night grade: darker mids, a blue cast in the shadows, a heavier vignette */
export const GRADE_NIGHT: GradeParams = { ky: [0, 0.075, 0.22, 0.5, 0.76, 0.9, 1], sat: [0.85, 0.9, 0.95], tintS: [0.03, -0.008], tintM: [0.016, -0.004], tintH: [0, 0], vig: [0.26, 0.38] };
const lerpP = (p: GradeParams, q: GradeParams, t: number): GradeParams => {
  const L = (a: number, b: number) => lerp(a, b, clamp(t));
  return { ky: p.ky.map((v, i) => L(v, q.ky[i])), sat: [L(p.sat[0], q.sat[0]), L(p.sat[1], q.sat[1]), L(p.sat[2], q.sat[2])], tintS: [L(p.tintS[0], q.tintS[0]), L(p.tintS[1], q.tintS[1])], tintM: [L(p.tintM[0], q.tintM[0]), L(p.tintM[1], q.tintM[1])], tintH: [L(p.tintH[0], q.tintH[0]), L(p.tintH[1], q.tintH[1])], vig: [L(p.vig[0], q.vig[0]), L(p.vig[1], q.vig[1])] };
};
/** the grade of an hour: day, golden near sunrise and sunset, night after dark */
export function gradeAtHour(sky: SkyNow): GradeParams {
  return lerpP(lerpP(GRADES.day, GRADES.golden, sky.golden), GRADE_NIGHT, clamp((0.5 - sky.day) * 2));
}
/**
 * The tone's look over a grade (MASTER §1.7.8: the register chooses the effect style and camera devices; here,
 * the colour): warm is a little warmer, comic is untouched, tense is colder with pressed darks, heroic is teal and
 * orange, grave is drained and dark at the edges. Horror dressing adds a green cast and more vignette.
 */
export function toneGrade(p: GradeParams, tone: Pick<ToneNow, "register" | "horror">): GradeParams {
  const g: GradeParams = { ky: p.ky.slice(), sat: [...p.sat], tintS: [...p.tintS], tintM: [...p.tintM], tintH: [...p.tintH], vig: [...p.vig] };
  const sat = (k: number) => { g.sat = [g.sat[0] * k, g.sat[1] * k, g.sat[2] * k]; };
  const add = (t: [number, number], cb: number, cr: number): [number, number] => [t[0] + cb, t[1] + cr];
  switch (tone.register) {
    case "warm": sat(1.06); g.tintM = add(g.tintM, -0.008, 0.012); g.vig[0] += 0.03; break;
    case "tense": sat(0.74); g.tintS = add(g.tintS, 0.03, -0.008); g.tintM = add(g.tintM, 0.01, -0.004); g.ky[1] *= 0.78; g.ky[2] *= 0.86; g.ky[3] *= 0.95; g.vig[0] += 0.18; break;
    case "heroic": sat(1.08); g.tintS = add(g.tintS, 0.02, -0.014); g.tintH = add(g.tintH, -0.014, 0.014); g.ky[1] *= 0.9; g.vig[0] += 0.08; break;
    case "grave": sat(0.5); g.tintM = add(g.tintM, 0.01, -0.002); g.ky = g.ky.map((v, i) => (i > 0 && i < 6 ? v * 0.94 : v)); g.vig[0] += 0.2; break;
    default: break;
  }
  if (tone.horror) { g.tintS = add(g.tintS, -0.006, -0.014); g.vig[0] += 0.1; }
  g.vig[0] = clamp(g.vig[0], 0, 0.6);
  return g;
}
/** a weather that darkens the day: rain and storm most, fog a little, the rest not at all */
export const weatherDim = (kind: string | undefined, intensity: number) => clamp(intensity) * (kind === "storm" ? 0.45 : kind === "rain" ? 0.3 : kind === "fog" ? 0.18 : 0);
/** a grade for wet, grey weather: less colour, a cool cast */
export function weatherGrade(p: GradeParams, dim: number): GradeParams {
  if (dim <= 0) return p;
  return { ...p, sat: [p.sat[0] * (1 - dim * 0.5), p.sat[1] * (1 - dim * 0.5), p.sat[2] * (1 - dim * 0.4)], tintM: [p.tintM[0] + dim * 0.02, p.tintM[1] - dim * 0.006] };
}
/** a short key of a grade, so the effect's uniforms are written only when the look really changes */
export const gradeKey = (p: GradeParams) => [...p.ky, ...p.sat, ...p.tintS, ...p.tintM, ...p.tintH, ...p.vig].map((v) => v.toFixed(3)).join(",");

// ───────────── the alive layers (07 §2.2) ─────────────
/** blinks per mood: nervous and shocked people blink more, sleepy ones slowly */
const BLINK_GAP: Partial<Record<Mood, number>> = { nervous: 0.55, shock: 0.6, angry: 0.8, sleepy: 1.4, sad: 1.2 };
/** seconds per breath, by mood */
const BREATH: Partial<Record<Mood, number>> = { nervous: 1.9, shock: 1.6, angry: 2.1, happy: 3.0, sleepy: 5.0, sad: 4.2 };

/**
 * Is this actor's eye shut at local frame f? Closed form (T1): the gaps between blinks are seeded draws of 2..6
 * seconds, 15% of blinks are doubles, a sleepy blink is slow. Keyed on the shot's seed and the actor, never on
 * the frame order, so a replay from the same seedKey blinks the same.
 */
export function blinkAt(seed: number, who: string, f: number, fps: number, mood: Mood = "neutral"): boolean {
  if (!Number.isFinite(f) || f < 0) return false;
  const k = BLINK_GAP[mood] ?? 1, len = mood === "sleepy" ? 7 : 4;
  let at = rand(seed, `blink.${who}.0`) * 2 * fps;
  for (let i = 1; i < 400 && at <= f; i++) {
    if (f < at + len) return true;
    // a double blink: a second one a few frames after the first
    if (rand(seed, `blink.${who}.d${i}`) < 0.15 && f >= at + len + 3 && f < at + 2 * len + 3) return true;
    at += (2 + rand(seed, `blink.${who}.${i}`) * 4) * fps * k;
  }
  return false;
}
/** a small eye jump every 0.5..2 s that holds, then returns to where the actor looks (-1..1 across) */
export function saccadeAt(seed: number, who: string, f: number, fps: number): number {
  if (!Number.isFinite(f) || f < 0) return 0;
  let at = 0, i = 0;
  for (; i < 400; i++) { const gap = (0.5 + rand(seed, `sacc.${who}.${i}`) * 1.5) * fps; if (at + gap > f) break; at += gap; }
  // every third jump comes back to the target; the others look a little away
  return i % 3 === 2 ? 0 : (rand(seed, `sacc.${who}.x${i}`) * 2 - 1) * 0.28;
}
/** the chest's rise: a sine whose rate follows the mood (0 = out, 1 = in) */
export function breathAt(who: string, f: number, fps: number, mood: Mood = "neutral"): number {
  const per = (BREATH[mood] ?? 3.6) * fps, ph = (hash32(who) % 1000) / 1000;
  return 0.5 + 0.5 * Math.sin(((f / per) + ph) * Math.PI * 2);
}
/** weight from foot to foot every 3..5 s when idle: -1..1, eased between holds */
export function swayAt(seed: number, who: string, f: number, fps: number): number {
  let at = 0, i = 0, gap = 0;
  for (; i < 200; i++) { gap = (3 + rand(seed, `sway.${who}.${i}`) * 2) * fps; if (at + gap > f) break; at += gap; }
  const side = (n: number) => (n % 2 ? 1 : -1) * (0.6 + 0.4 * rand(seed, `sway.${who}.s${n}`));
  const u = clamp((f - at) / (0.8 * fps)), e = u * u * (3 - 2 * u);
  return lerp(i ? side(i - 1) : 0, side(i), e);
}

// ───────────── per-actor numbers ─────────────
/** a child is smaller: height as a share of a grown-up's, by age in years */
export function ageHeight(years: number): number {
  const y = clamp(fin(years, 30), 0, 120);
  if (y >= 18) return y > 70 ? 0.97 : 1;
  const pts: [number, number][] = [[0, 0.42], [3, 0.55], [6, 0.66], [10, 0.78], [14, 0.92], [18, 1]];
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][0] <= y) i++;
  const [a, b] = [pts[i], pts[i + 1]];
  return lerp(a[1], b[1], (y - a[0]) / (b[0] - a[0]));
}
const NOMINAL_AGE: Record<string, number> = { child: 8, young: 20, adult: 32, old: 68 };
export type Tune3 = { alpha: number; rot: number; scale: number; dx: number; dy: number; variant?: string };
/**
 * What the 3D stage does with an actor's v2 numbers this frame. `scale` here is only the v2 part (keys and
 * curves; the 3D card is sized by the design, not by the 2D spot scale), times an age change against the
 * character's own age. dx and dy are world units.
 */
export function tuneOf(pl: Play, a: ActorNow, charAge?: string): Tune3 {
  const cv = pl.shot.curves ? curvesFor(pl.curves, a.who) : {};
  // the newest `scale` key of this actor in this shot up to now
  let ks = 1;
  const keys = pl.shot.actors?.[a.who];
  if (Array.isArray(keys)) for (const k of keys) { if (!k || fin(k.t, 2) > pl.shotT) break; const s = (k as { scale?: unknown }).scale; if (typeof s === "number" && Number.isFinite(s) && s > 0) ks = s; }
  const age = a.tune?.age;
  const ageK = typeof age === "number" && Number.isFinite(age) ? ageHeight(age) / ageHeight(NOMINAL_AGE[charAge ?? "adult"] ?? 32) : 1;
  const sc = clamp(ks * fin(cv.scale, 1) * ageK, 0.05, 6);
  return {
    alpha: clamp(fin(a.tune?.alpha, 1)), rot: fin(a.tune?.rot), scale: sc,
    dx: (fin(cv.dx) * 1.45) / U, dy: -fin(cv.dy) / U,
    ...(a.variant ? { variant: a.variant } : {}),
  };
}

// ───────────── contacts (the contact bus, MASTER Phase 1 item 10) ─────────────
export type ContactNow = { i: number; f0: number; kind: string; at?: string | { x: number; y: number }; strength: number; word?: string; symbol?: string; dir?: { x: number; y: number }; bus?: boolean };
/** the bus's kinds the 3D stage leaves alone: footsteps are only heard, and a written bang or a scripted shake is
 *  already drawn by the shot's own fx words and shake */
const QUIET_KINDS = new Set(["step"]);
const QUIET_SOURCES = new Set(["fx", "shake", "walk"]);
/**
 * Reads contacts leniently, in either shape:
 *  - the contact bus's (stage/contact.ts, on `pl.contacts`): {kind, at: the shot frame, x, y: stage px, strength,
 *    on?, by?, text?, source}; it is anchored on what it landed `on` (or, for a fall, on who fell), else its point;
 *  - hand-written on the shot (as the 2D stage reads them, stage/comic.tsx): {t: shot time 0..1 | f: shot frame,
 *    kind, at: an id or {x, y} (fractions of the stage when both are within 0..1, else stage px), strength,
 *    word?, symbol?, dir?}.
 * Bad entries are dropped, never thrown on; at most 40 are kept. `dur` is the shot's length in frames.
 */
export function readContacts(raw: unknown, dur: number): ContactNow[] {
  if (!Array.isArray(raw)) return [];
  const out: ContactNow[] = [];
  const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  raw.slice(0, 200).forEach((c, i) => {
    if (!c || typeof c !== "object" || out.length >= 40) return;
    const o = c as Record<string, unknown>;
    const kind = typeof o.kind === "string" && o.kind.trim() ? o.kind.trim().toLowerCase().slice(0, 24) : "";
    if (!kind) return;
    const strength = clamp(fin(o.strength, 0.6));
    // the bus: `at` is the shot frame and x, y the stage point
    if (num(o.at) && num(o.x) && num(o.y)) {
      if (QUIET_KINDS.has(kind) || (typeof o.source === "string" && QUIET_SOURCES.has(o.source))) return;
      const on = typeof o.on === "string" && o.on ? o.on : undefined, by = typeof o.by === "string" && o.by ? o.by : undefined;
      const target = on ?? (["fall", "land", "stomp"].includes(kind) ? by : undefined);
      out.push({ i, f0: Math.round(o.at), kind, at: target ?? { x: o.x, y: o.y }, strength, bus: true, ...(typeof o.text === "string" && o.text.trim() ? { word: o.text.trim().slice(0, 16) } : {}) });
      return;
    }
    const f0 = num(o.f) ? o.f : num(o.t) ? clamp(o.t) * Math.max(0, fin(dur)) : NaN;
    if (!Number.isFinite(f0) || f0 < 0) return;
    const p = o.at as Record<string, unknown> | undefined;
    const at = typeof o.at === "string" && o.at ? o.at : p && typeof p === "object" && num(p.x) && num(p.y) ? { x: p.x, y: p.y } : undefined;
    const d = o.dir as Record<string, unknown> | undefined;
    out.push({ i, f0: Math.round(f0), kind, ...(at ? { at } : {}), strength,
      ...(typeof o.word === "string" && o.word.trim() ? { word: o.word.trim().slice(0, 16) } : {}), ...(typeof o.symbol === "string" && o.symbol ? { symbol: o.symbol } : {}),
      ...(d && typeof d === "object" && num(d.x) && num(d.y) && (d.x || d.y) ? { dir: { x: d.x, y: d.y } } : {}) });
  });
  return out;
}
/**
 * The contacts this shot draws: the contact bus's (`pl.contacts`) only on reels whose alive layers run (an old
 * reel's actions make bus contacts too, and an old reel must draw as it always did: the same rule as the 2D
 * stage), plus any hand-written on the shot (no old reel has any). Neither: none, and nothing is drawn.
 */
export function contactsOf(pl: Play, dur: number, live: boolean): ContactNow[] {
  const bus = live ? readContacts((pl as Play & { contacts?: unknown }).contacts, dur) : [];
  const own = readContacts((pl.shot as { contacts?: unknown } | undefined)?.contacts, dur).map((c) => ({ ...c, i: c.i + 1000 }));
  return [...bus, ...own];
}
/** a contact's stage point as a world point (a fraction of the stage when both numbers are within 0..1) */
export function stagePoint3(at: { x: number; y: number }): THREE.Vector3 {
  const frac = at.x >= 0 && at.x <= 1 && at.y >= 0 && at.y <= 1;
  const px = frac ? at.x * 1080 : at.x, py = frac ? at.y * 1920 : at.y;
  return new THREE.Vector3(x3(px), Math.max(0, (FLOOR - py) / U), 3.4);
}
/** the picture's kick from contacts: a short shake that flips each frame, by strength; none in a grave shot */
export function contactShake(cs: ContactNow[], frame: number, register: string): number {
  if (register === "grave") return 0;
  let s = 0;
  for (const c of cs) { const d = frame - c.f0; if (d >= 0 && d < 6 && c.strength >= 0.45) s += (d % 2 ? -1 : 1) * (1 - d / 6) * c.strength; }
  return clamp(s, -1, 1);
}
