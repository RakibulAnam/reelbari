import type { SceneTimeline } from "../schema";
import { H, W } from "./catalog";
import type { castAt as CastAt } from "./play";
import { shotSeed } from "./seed";
import { pathAt, readPropPath } from "./travel";
import type { Shot, Staging } from "./types";

/**
 * TRACKED SUBJECT (MASTER A16e): `shot.subject` names an actor, a set piece or a prop on a path (a ball, a kite, a
 * paper boat), and the camera keeps it framed for the whole shot: it follows with a little lag, leaves room in
 * front of a moving subject (lead room), ignores small moves inside a dead zone (so a person shifting their weight
 * does not wobble the picture) and, if asked, frames it tighter.
 *
 * Pure functions, closed form (T1): the camera at a frame is a weighted look at where the subject was over the last
 * ~0.4 s, not a state carried from frame to frame, so any frame renders the same on its own. Two outputs, so both
 * cameras can use it:
 *  - trackBox: the 2D stage's framing box {cx, cy, h} (Stage.tsx frameFor) moved and tightened onto the subject;
 *  - trackPost: an offset and zoom of the finished picture (camera2.ts CamPost: dx, dy, scale), for a camera that
 *    only has a picture transform (MainVideo's post, or the 3D stage as an aim offset).
 * The contract does not carry `subject` yet (contract.ts drops unknown shot keys); `readSubject` is the lenient
 * reader for it, and `subjectOf` reads it off a shot when it is there. A shot without one is never touched.
 *
 *   "subject": "ball"                                   follow the prop on the path "ball"
 *   "subject": { "on": "rina", "tight": 1.4, "lead": 0.6, "zone": 0.25 }
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const r1 = (v: number) => Math.round(v * 10) / 10;

export type Subject = {
  /** an actor id, a piece id, or a path id (shot.paths[].id) */
  id: string;
  /** 1 keeps the shot's own framing size; 2 frames it twice as tight (≤ 3) */
  tight: number;
  /** 0..1: how much room is left in front of a moving subject (1: about a third of the frame) */
  lead: number;
  /** 0..0.6: the half-width of the dead zone, as a share of the frame's half-width; inside it the camera holds */
  zone: number;
  /** 0..1: how much the camera lags (0: locked on, 1: a slow, heavy follow) */
  lag: number;
  /** follow on one axis only ("x": a pan along a race; "y": a tilt up a climbing kite) */
  axis?: "x" | "y";
};

const ident = (v: unknown, max = 32): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.trim().slice(0, max);
  return s ? s : undefined;
};

/**
 * Reads a subject the way a director might write it: an id, or an object with `on` / `id` / `who` and optional
 * tight, lead, zone, lag and axis. Numbers are clamped; anything else is left out. `known` (optional) says whether
 * an id is in the shot; an unknown subject is null, never an error.
 */
export function readSubject(raw: unknown, known?: (id: string) => boolean): Subject | null {
  const o = typeof raw === "string" ? { on: raw } : raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!o) return null;
  const id = ident(o.on ?? o.id ?? o.who ?? o.target);
  if (!id || (known && !known(id))) return null;
  const axis = o.axis === "x" || o.axis === "y" ? o.axis : undefined;
  return {
    id,
    tight: clamp(num(o.tight ?? o.zoom) ?? 1, 0.6, 3),
    lead: clamp(num(o.lead) ?? 0.5, 0, 1),
    zone: clamp(num(o.zone ?? o.deadzone) ?? 0.2, 0, 0.6),
    lag: clamp(num(o.lag) ?? 0.4, 0, 1),
    ...(axis ? { axis } : {}),
  };
}

/** The subject a shot names (`shot.subject`), read leniently; null when it has none. */
export function subjectOf(shot: Shot | null | undefined, known?: (id: string) => boolean): Subject | null {
  const raw = shot && typeof shot === "object" ? (shot as Shot & { subject?: unknown }).subject : undefined;
  return raw === undefined || raw === null ? null : readSubject(raw, known);
}

/** where the subject is at a shot frame (stage px), and how tall it stands (px); null when it is not there */
export type Where = (f: number) => { x: number; y: number; h?: number } | null;
export type TrackNow = {
  /** the smoothed point the camera aims at (stage px), already including lead room */
  x: number; y: number;
  /** the subject's own (smoothed) place, without lead, and its velocity in px / s */
  sx: number; sy: number; vx: number; vy: number;
  /** how tall the subject is (px), when known */
  h: number;
};

/** how many samples the follow looks back over, and how far apart (seconds) */
const SAMPLES = 6;

/**
 * Where the camera should aim at shot frame `f`: a weighted average of where the subject was over the last
 * ~0.1–0.5 s (more lag: longer and heavier), plus lead room along its velocity. Null when the subject cannot be
 * found at this frame (the caller keeps its own framing).
 */
export function trackAt(s: Subject, where: Where, f: number, fps = 30): TrackNow | null {
  const rate = fin(fps, 30) > 0 ? fin(fps, 30) : 30;
  const now = safe(where, f);
  if (!now) return null;
  const span = (0.08 + s.lag * 0.42) * rate; // frames looked back over
  let wx = 0, wy = 0, ws = 0, wh = 0;
  const pts: { x: number; y: number; k: number }[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const k = i / (SAMPLES - 1);
    const p = i === 0 ? now : safe(where, f - k * span);
    if (!p) continue;
    // later samples weigh more: an exponential kernel, so the follow eases rather than steps
    const w = Math.exp(-k * 2.2);
    wx += p.x * w; wy += p.y * w; wh += fin(p.h, 0) * w; ws += w;
    pts.push({ x: p.x, y: p.y, k });
  }
  if (!ws) return null;
  const sx = wx / ws, sy = wy / ws;
  // velocity from the oldest and newest sample, px per second
  const old = pts[pts.length - 1], dt = Math.max(1e-3, (old.k * span) / rate);
  const vx = pts.length > 1 ? (now.x - old.x) / dt : 0, vy = pts.length > 1 ? (now.y - old.y) / dt : 0;
  // lead room: look ahead along the motion, up to about a third of a wide frame, easing in with speed
  const speed = Math.hypot(vx, vy), ahead = s.lead * 0.55 * Math.min(1, speed / 500);
  const lx = speed > 1 ? (vx / speed) * ahead * 360 : 0, ly = speed > 1 ? (vy / speed) * ahead * 220 : 0;
  return { x: r1(sx + lx), y: r1(sy + ly), sx: r1(sx), sy: r1(sy), vx: r1(vx), vy: r1(vy), h: r1(wh / ws) };
}
const safe = (where: Where, f: number) => { try { const p = where(f); return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null; } catch { return null; } };

/** a soft dead zone: no move for small offsets, and a smooth hand-over (no kink) as the subject leaves the zone */
const soft = (d: number, half: number) => (half <= 0 ? d : d - half * Math.tanh(d / half));

/** the 2D stage's framing box: the centre of what is seen and its height (the width follows at 9:16) */
export type CamBox = { cx: number; cy: number; h: number };
/**
 * The 2D framing box moved onto the subject: the box's centre goes towards the aim point, less the dead zone; the
 * box tightens by `tight` (never under 420 px tall); the subject is kept inside the frame with a margin, whatever
 * the zone says. `k` (0..1) blends from the shot's own box to the tracked one (1 by default).
 */
export function trackBox(box: CamBox, tr: TrackNow | null, s: Subject, k = 1): CamBox {
  if (!tr || !box || !Number.isFinite(box.cx) || !Number.isFinite(box.cy) || !Number.isFinite(box.h)) return box;
  const h = clamp(box.h / Math.max(0.6, s.tight), 420, H), w = h * (W / H);
  let cx = box.cx, cy = box.cy;
  if (s.axis !== "y") cx = box.cx + soft(tr.x - box.cx, (w / 2) * s.zone);
  if (s.axis !== "x") cy = box.cy + soft(tr.y - box.cy, (h / 2) * s.zone);
  // whatever the dead zone says, the subject itself stays inside the frame with a margin
  const mx = w * 0.38, my = h * 0.4;
  cx = clamp(cx, tr.sx - mx, tr.sx + mx);
  cy = clamp(cy, tr.sy - my, tr.sy + my);
  const kk = clamp(fin(k, 1));
  return { cx: r1(box.cx + (cx - box.cx) * kk), cy: r1(box.cy + (cy - box.cy) * kk), h: r1(box.h + (h - box.h) * kk) };
}

/** a picture transform (the shape of camera2.ts CamPost, without roll and blur) */
export type TrackPost = { dx: number; dy: number; scale: number };
/**
 * The same follow as a transform of the finished picture: the picture is zoomed by `tight` about its centre and
 * shifted so the aim point (where the subject is on the PICTURE, px of the 1080×1920 frame) comes towards the
 * centre, less the dead zone. The zoom is raised just enough that the shift never shows an edge (as camera2 does).
 * `view` maps stage px to picture px (Stage.tsx: x·s + tx); the identity when the picture is the whole stage.
 */
export function trackPost(tr: TrackNow | null, s: Subject, view: { s: number; tx: number; ty: number } = { s: 1, tx: 0, ty: 0 }): TrackPost {
  if (!tr) return { dx: 0, dy: 0, scale: 1 };
  const vs = fin(view.s, 1) || 1, px = tr.x * vs + fin(view.tx, 0), py = tr.y * vs + fin(view.ty, 0);
  const z = Math.max(1, s.tight);
  let dx = s.axis === "y" ? 0 : -soft((px - W / 2) * z, (W / 2) * s.zone);
  let dy = s.axis === "x" ? 0 : -soft((py - H / 2) * z, (H / 2) * s.zone);
  // never move further than the zoom can cover: an edge must not show
  const lim = (n: number, size: number, sc: number) => clamp(n, -(size * (sc - 1)) / 2, (size * (sc - 1)) / 2);
  const need = Math.max(z, 1 + (2 * Math.abs(dx)) / W, 1 + (2 * Math.abs(dy)) / H);
  const scale = Math.min(need, z * 1.35);
  dx = lim(dx, W, scale); dy = lim(dy, H, scale);
  return { dx: r1(dx), dy: r1(dy), scale: Math.round(scale * 10000) / 10000 };
}

/**
 * Where a named subject is in shot `index` of a timeline, at a shot frame: an actor (their chest, from castAt),
 * a set piece (its mark), or a prop on one of the shot's paths (pathAt). The returned function is what trackAt
 * samples. Cheap enough for a handful of samples a frame; a subject that is not there gives null.
 * `castAt` is play.ts's, passed in so this file never imports play.ts (play.ts may import this one without a cycle).
 */
export function subjectWhere(timeline: SceneTimeline, index: number, id: string, castAt: typeof CastAt): Where {
  const st = timeline?.staging as Staging | undefined;
  if (!st || !Array.isArray(st.shots) || !st.shots[index]) return () => null;
  const shot = st.shots[index];
  // a prop on a path: its own closed-form position
  const raw = (Array.isArray(shot.paths) ? shot.paths : []).find((p) => p && (p as { id?: string }).id === id);
  const path = raw ? readPropPath(raw) : null;
  let first: ReturnType<typeof castAt> | null = null;
  try { first = castAt(timeline, index, 0); } catch { return () => null; }
  const len = first.meta.sceneFrames[index] ?? 0, s0 = first.starts[index] ?? 0, fps = fin(timeline.fps, 30) || 30;
  if (path) {
    const seed = shotSeed(st, index);
    return (f) => { const n = pathAt(path, len > 0 ? clamp(f / len) : 0, len / fps, seed); return { x: n.x, y: n.y, h: 80 * fin(n.scale, 1) }; };
  }
  const mark = first.layout.marks[id];
  if (mark) return () => ({ x: mark.x, y: mark.y, h: mark.h * 0.45 });
  return (f) => {
    const a = castAt(timeline, index, Math.round(s0 + clamp(f, 0, Math.max(0, len - 1)))).actors0.find((q) => q.who === id);
    if (!a) return null;
    const tall = a.thingPx ?? 560 * fin(a.scale, 1);
    return { x: a.x, y: a.y - tall * 0.55, h: tall };
  };
}
