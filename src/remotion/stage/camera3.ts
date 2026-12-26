import type { Projection } from "../../lib/looks/direction/types";
import type { P3 } from "../recipe/math";
import type { Cam, CamView, Seen } from "./cam";
import { H, W } from "./catalog";
import { toStage } from "./room";

/**
 * THE CAMERA: a real eye in the room, worked out once per cut from a planned set-up (CamView). The same Cam is
 * used by the flat styles (stage/lens2d.tsx) and by three.js.
 *
 * Its turn, its height angle and its lens are the planned ones, always; only where the eye stands is searched for. It moves
 * sideways to put people where they belong and goes back until everybody in `frame` is whole inside the safe box. When the
 * planned size and the angle cannot both show the feet (a worm's eye looks up from the floor) the feet go first.
 */

/** a body as the solver sees it, room units:
 *  { who: "mina", at: [0, 0, -30], h: 5.2, half: 0.8, head: [0, 4.8, -30], headR: 0.35, heading: 20, reach: [[1.2, 3.4, -29.5]] } */
export type Box3 = { who: string; at: P3; h: number; half: number; head: P3; headR: number; heading: number; reach?: P3[]; /** hands and elbows at their widest over the cut: in the picture even when the feet are not */ wide?: P3[] };
type Lens = Extract<Cam, { kind: "lens" }>;
const RAD = Math.PI / 180, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, u: number) => a + (b - a) * u;
/** the picture's safe box: beside it buttons and captions of the apps lie; with words over the heads there is a line's room above them */
export const SAFE = { side: 86, top: 210, said: 330, bottom: 1690, low: 1540 };
/** the eye never goes lower than this over the ground (room units, 3.14 to a metre) */
const LOWEST = 0.3;

const axes = (c: Lens): { r: P3; u: P3; f: P3 } => {
  const cy = Math.cos(c.yaw * RAD), sy = Math.sin(c.yaw * RAD), cp = Math.cos(c.pitch * RAD), sp = Math.sin(c.pitch * RAD);
  return { r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp], f: [-sy * cp, -sp, -cy * cp] };
};
const go = (p: P3, d: P3, k: number): P3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
export function project(c: Cam, p: P3): Seen {
  if (c.kind === "crop") { const q = toStage(p); return { x: q.x * c.s + c.tx, y: q.y * c.s + c.ty, k: (3000 / q.d) * c.s, z: -p[2] }; }
  const cy = Math.cos(c.yaw * RAD), sy = Math.sin(c.yaw * RAD), cp = Math.cos(c.pitch * RAD), sp = Math.sin(c.pitch * RAD);
  const d0 = p[0] - c.eye[0], d1 = p[1] - c.eye[1], d2 = p[2] - c.eye[2], flat = -(d0 * sy + d2 * cy), z = flat * cp - d1 * sp, k = c.f / (Math.abs(z) < 1e-3 ? 1e-3 : z);
  let x = (d0 * cy - d2 * sy) * k, y = -(d1 * cp + flat * sp) * k;
  if (c.roll) { const a = c.roll * RAD, x1 = x * Math.cos(a) - y * Math.sin(a); y = x * Math.sin(a) + y * Math.cos(a); x = x1; }
  return { x: c.cx + x, y: c.cy + y, k, z };
}
/** a room point as a lens has it: to its right, up, and how far before it (room units) */
export function intoLens(c: Lens, p: P3): P3 { const a = axes(c), d: P3 = [p[0] - c.eye[0], p[1] - c.eye[1], p[2] - c.eye[2]]; return [d[0] * a.r[0] + d[2] * a.r[2], d[0] * a.u[0] + d[1] * a.u[1] + d[2] * a.u[2], d[0] * a.f[0] + d[1] * a.f[1] + d[2] * a.f[2]]; }
/** a corner of something large that reaches past the lens: drawn at the lens' own plane, on its own side. Turned round by the sum it would be one flat colour over the whole page */
export function beside(c: Cam, p: P3): Seen { const q = project(c, p); if (c.kind === "crop" || q.z >= 0.4) return q; const a = axes(c).f, on = project(c, go(p, a, 0.4 - q.z)); return { ...on, z: q.z }; }
/** the way a lens looks through a point of its picture (its roll left out) */
export function rayOf(c: Lens, x: number, y: number): P3 { const a = axes(c); return go(go(a.f, a.r, (x - c.cx) / c.f), a.u, (c.cy - y) / c.f); }
/** a flat shape of the room on the picture; what lies behind the lens is cut off. Empty: nothing of it is before the lens */
export function polyOf(c: Lens, pts: readonly P3[]): { x: number; y: number }[] {
  const q = pts.map((p) => intoLens(c, p)), out: P3[] = [], N = 0.4;
  q.forEach((a, i) => { const b = q[(i + 1) % q.length]; if (a[2] >= N) out.push(a); if (a[2] >= N !== b[2] >= N) { const u = (N - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, N]); } });
  const co = Math.cos(c.roll * RAD), si = Math.sin(c.roll * RAD); return out.map(([x, y, z]) => { const X = (x * c.f) / z, Y = (-y * c.f) / z; return { x: c.cx + X * co - Y * si, y: c.cy + X * si + Y * co }; });
}
/** how a body with this heading is seen: yaw 0..180, over 90 we see the back */
export function relYaw(heading: number, c: Cam): { yaw: number; mirror: boolean } {
  const r = ((((heading - (c.kind === "lens" ? c.yaw : 0)) % 360) + 540) % 360) - 180;
  return { yaw: Math.abs(r), mirror: r < 0 };
}

/** the points of a body that must be in the picture, from `low` (0..1 of its height) up */
function pointsOf(b: Box3, low: number): P3[] {
  const out: P3[] = [], w = b.half * 0.95, top = Math.max(b.h, b.head[1] + b.headR - b.at[1]);
  for (const y of [low * b.h, top]) for (const [i, j] of [[-1, 0], [1, 0], [0, -0.7], [0, 0.7]]) out.push([b.at[0] + i * w, b.at[1] + y, b.at[2] + j * w]);
  for (const s of [-1, 1]) out.push([b.head[0] + s * b.headR * 1.1, b.head[1], b.head[2]], [b.head[0], b.head[1] + s * b.headR * 1.15, b.head[2]]);
  if (low < 0.5) out.push(...(b.reach ?? [])); out.push(...(b.wide ?? []));
  return out;
}
type Bounds = { l: number; r: number; t: number; b: number; near: number };
const boundsOf = (c: Cam, pts: readonly P3[]): Bounds => { const o = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity, near: Infinity }; for (const p of pts) { const q = project(c, p); o.l = Math.min(o.l, q.x); o.r = Math.max(o.r, q.x); o.t = Math.min(o.t, q.y); o.b = Math.max(o.b, q.y); o.near = Math.min(o.near, q.z); } return o; };
/** the subject's height on the picture / the picture's: as if it were seen upright, so a view from above is not "smaller" */
export function shareOf(c: Cam, b: Box3): number { const m: P3 = [b.at[0], b.at[1] + b.h * 0.55, b.at[2]]; return (project(c, m).k * b.h) / H; }

/** The camera of a planned set-up, worked out once per cut. projection comes from ArtStyle.projection. t: share of the shot (the bodies are those of that moment) */
export function solveCam(v: CamView, bodies: readonly Box3[], o: { bubble: boolean; projection: Projection; walls?: readonly P3[][]; t: number; /** water stands so high there: the lens stays over it */ low?: number }): Cam {
  const named = v.frame.flatMap((w) => bodies.find((b) => b.who === w) ?? []), need = named.length ? named : [...bodies];
  // nobody there (an empty place): the middle of the play line as if somebody of a grown-up's size stood on it
  if (!need.length) need.push({ who: "", at: [0, 0, -30], h: 5.6, half: 1, head: [0, 5.1, -30], headR: 0.5, heading: 0 });
  const flat = o.projection !== "lens" && o.projection !== "cards";
  return flat ? cropOf(v, need, o.bubble) : lensOf(v, need, o);
}

/** how far a drawn page may slide past the edge of its stage */
const PAST = 190;
/** a flat page, a cloth, a drum: no lens, only how near; the angle words are the style's own to translate */
function cropOf(v: CamView, need: readonly Box3[], bubble: boolean): Cam {
  const one: Cam = { kind: "crop", s: 1, tx: 0, ty: 0 }, top = bubble ? SAFE.said : SAFE.top, sub = need[0], tight = v.share > 0.66;
  const low = tight ? clamp(1 - 0.62 / v.share, 0, 0.72) : 0, b = boundsOf(one, need.flatMap((q) => pointsOf(q, q === sub || tight ? low : 0)));
  const most = Math.min((W - 2 * SAFE.side) / Math.max(1, b.r - b.l), (SAFE.bottom - top) / Math.max(1, b.b - b.t)), s = clamp(Math.min(most, v.share / Math.max(0.02, shareOf(one, sub))), 1, /* (whoever sits in a machine that stands far back on the page is small: their face may be come nearer to) */ shareOf(one, sub) < 0.06 ? 4.6 : 3.2);
  // the drawn stage ends at its edges: the crop stays inside it
  const face = project(one, sub.head), wantX = v.at ? v.at[0] * W - face.x * s : W / 2 - ((b.l + b.r) / 2) * s, wantY = v.at ? v.at[1] * H - face.y * s : clamp(1020 - ((b.t + b.b) / 2) * s, top - b.t * s, SAFE.bottom - b.b * s);
  const tx = clamp(wantX, Math.max(W - W * s, Math.min(SAFE.side - b.l * s, W - SAFE.side - b.r * s)), Math.min(0, Math.max(SAFE.side - b.l * s, W - SAFE.side - b.r * s)));
  // (whoever lies on a bed at the very edge has the head outside it: then the page slides on, as far as that body needs and no more)
  const in0 = clamp(tx, W - W * s, 0), left = b.l * s + in0 - 24, right = b.r * s + in0 + 24, slide = left < 0 && right - left < W ? Math.min(PAST, -left) : right > W && right - left < W ? -Math.min(PAST, right - W) : 0;
  return { kind: "crop", s, tx: in0 + slide, ty: clamp(wantY, H - H * s, 0) };
}

function lensOf(v: CamView, need: readonly Box3[], o: { bubble: boolean; projection: Projection; walls?: readonly P3[][]; low?: number }): Lens {
  const low = Math.max(LOWEST, o.low ?? 0);
  // flat cards are never seen from the side or from above: they slide and the horizon moves
  const cards = o.projection === "cards", yaw = cards ? clamp(v.yaw, -24, 24) : v.yaw, pitch = cards ? clamp(v.pitch, -14, 16) : v.pitch;
  const f = 960 / Math.tan((clamp(v.fov, 5, 100) / 2) * RAD), top = o.bubble ? SAFE.said : SAFE.top, sub = need[0], tight = v.share > 0.66;
  // a shoulder, a door or leaves at one edge take their share of the picture: nobody it is about stands behind them
  const edge = v.near && /^(?:shoulder|door|leaves)$/.test(v.near.kind) ? (v.near.kind === "door" ? 150 : 215) : 0, L0 = SAFE.side + (v.near?.edge === "l" ? edge : 0), R0 = W - SAFE.side - (v.near?.edge === "r" ? edge : 0);
  const base: Lens = { kind: "lens", eye: [0, 0, 0], yaw, pitch, roll: v.roll ?? 0, f, cx: W / 2, cy: H / 2 }, ax = axes(base);
  /** the camera at this distance, moved in its own plane until the bounds stand where they belong */
  const at = (dist: number, pts: readonly P3[], mid: P3): { cam: Lens; b: Bounds } => {
    let cam: Lens = { ...base, eye: go(mid, ax.f, -dist) }, b = boundsOf(cam, pts);
    for (let i = 0; i < 4; i++) {
      const face = project(cam, sub.head), z = Math.max(0.5, dist), px = z / f;
      const roomX = [L0 - b.l, R0 - b.r], roomY = [top - b.t, SAFE.bottom - b.b];
      let dx = v.at && !cards ? v.at[0] * W - face.x : (L0 + R0) / 2 - (b.l + b.r) / 2, dy = v.at ? v.at[1] * H - face.y : (b.b - b.t > SAFE.low - top ? (top + SAFE.bottom) / 2 : clamp(1030, top + (b.b - b.t) / 2, SAFE.low - (b.b - b.t) / 2)) - (b.t + b.b) / 2;
      // where the face is asked to be gives way to nobody being cut
      if (roomX[0] <= roomX[1]) dx = clamp(dx, roomX[0], roomX[1]); else dx = (roomX[0] + roomX[1]) / 2;
      if (roomY[0] <= roomY[1]) dy = clamp(dy, roomY[0], roomY[1]); else dy = (roomY[0] + roomY[1]) / 2;
      let eye = go(go(cam.eye, ax.r, -dx * px), ax.u, dy * px);
      if (eye[1] < low) eye = [eye[0], low, eye[2]];
      cam = { ...cam, eye }; b = boundsOf(cam, pts);
    }
    return { cam, b };
  };
  const fits = (b: Bounds) => b.near > 0.6 && b.l >= L0 - 1 && b.r <= R0 + 1 && b.t >= top - 1 && b.b <= SAFE.bottom + 1;
  // the whole of them; or, close by or from the floor, from the knee, the hip or the chest up
  const first = tight ? clamp(1 - 0.6 / v.share, 0.12, 0.74) : 0, lows = [first, 0.3, 0.46, 0.62, 0.76].filter((l, i) => i === 0 || l > first);
  let best: { cam: Lens; b: Bounds } | null = null, whole = false;
  for (const low of lows) {
    const pts = need.flatMap((q) => pointsOf(q, low)), c = [0, 1, 2].map((i) => (Math.min(...pts.map((p) => p[i])) + Math.max(...pts.map((p) => p[i]))) / 2) as P3;
    // no nearer than the planned size: that is a ceiling
    const nearest = (f * sub.h) / (H * Math.max(0.03, v.share)), ok = (d: number) => { const q = at(d, pts, c); return fits(q.b) && shareOf(q.cam, sub) <= v.share * 1.03; };
    // from near to far: from the floor the far end can fail again (feet sink), so the first that fits is looked for
    let lo = nearest * 0.55, hi = 0; for (let d = lo, i = 0; i < 48; i++, d *= 1.09) { if (ok(d)) { hi = d; break; } lo = d; }
    if (!hi) { best ??= at(nearest * 1.4, pts, c); continue; }
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; if (ok(d)) hi = d; else lo = d; }
    const got = at(hi, pts, c);
    // everybody whole, but so small that the planned size is lost (the feet of somebody seen from the floor): rather without the feet
    if (!whole || shareOf(got.cam, sub) > shareOf(best!.cam, sub) * 1.02) best = got; whole = true;
    if (shareOf(best!.cam, sub) >= v.share * (need.length > 1 ? 0.5 : 0.72) || !(pitch < -8)) break;
  }
  return behindWall(best!.cam, need, o.walls);
}
/** a wall between the eye and them: the eye comes in front of it and the lens gets wider, so the same people fill the same picture */
function behindWall(c: Lens, need: readonly Box3[], walls?: readonly P3[][]): Lens {
  if (!walls?.length) return c;
  const mid = need.reduce<P3>((s, b) => [s[0] + b.at[0] / need.length, s[1] + (b.at[1] + b.h / 2) / need.length, s[2] + b.at[2] / need.length], [0, 0, 0]), to: P3 = [mid[0] - c.eye[0], mid[1] - c.eye[1], mid[2] - c.eye[2]];
  let from = 0;
  for (const w of walls) {
    if (w.length < 3) continue; const a: P3 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], b: P3 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]], n: P3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = Math.hypot(...n) || 1;
    const side = (p: P3) => ((p[0] - w[0][0]) * n[0] + (p[1] - w[0][1]) * n[1] + (p[2] - w[0][2]) * n[2]) / len, e = side(c.eye), m = side(mid); if (Math.sign(e) === Math.sign(m) && Math.abs(e) >= 1.5) continue;
    const u = (e - Math.sign(m) * 1.5) / (e - m); if (u > from && u < 0.8) from = u;
  }
  return from > 0 ? { ...c, eye: go(c.eye, to, from), f: Math.max(960 / Math.tan(37 * RAD), c.f * (1 - from)) } : c;
}

const ease = (u: number) => { const x = clamp(u, 0, 1); return x * x * (3 - 2 * x); };
/**
 * The solved camera at a moment of its key. u: how much of the key has gone by (0..1); aim: what it looks at; gone: how far the
 * subject has walked since the cut, room units. The move is all that changes between two cuts.
 *   creep, push, pull: `amount` is the share of the way to them (0.04 a breath, 0.3 a real push)
 *   track, lead: goes along with whoever walks; where nobody walks it slides by `amount` of the picture's width
 *   arc: degrees (or a share of a quarter turn under 2) · crane: their heights up · pan: widths of the picture · whip, crash: quick ones
 *   mount: the camera is fixed to what they sit on: it stands still
 */
export function movedCam(c: Cam, m: CamView["move"], u: number, aim: P3, gone: P3 = [0, 0, 0]): Cam {
  if (!m || m.kind === "hold" || m.kind === "mount" || !Number.isFinite(m.amount)) return c;
  const a = m.from ?? 0, b = m.to ?? 1, x = clamp((u - a) / Math.max(1e-3, b - a), 0, 1), e = m.kind === "whip" || m.kind === "crash" ? 1 - Math.pow(1 - clamp(x * 3.2, 0, 1), 3) : m.kind === "creep" ? x : ease(x), k = m.amount * e;
  if (c.kind === "crop") return moveCrop(c, m.kind, m.amount, e, aim, gone);
  const ax = axes(c), to: P3 = [aim[0] - c.eye[0], aim[1] - c.eye[1], aim[2] - c.eye[2]], far = Math.max(1, to[0] * ax.f[0] + to[1] * ax.f[1] + to[2] * ax.f[2]), wide = (W / c.f) * far;
  switch (m.kind) {
    case "creep": case "push": case "crash": return { ...c, eye: go(c.eye, to, clamp(k, 0, 0.6)) };
    case "pull": { const eye = go(c.eye, to, -clamp(k, 0, 1.5)); return { ...c, eye: [eye[0], Math.max(LOWEST, eye[1]), eye[2]] }; }
    case "track": case "lead": { /* beside whoever walks; while nobody does, a slow slide. One passes into the other as they set off */ const w = clamp(Math.hypot(gone[0], gone[2]) / 1.5, 0, 1), s = go(c.eye, ax.r, clamp(k, -0.3, 0.3) * wide * 0.5 * (1 - w)); return { ...c, eye: [s[0] + gone[0] * 0.92, s[1], s[2] + gone[2] * 0.92] }; }
    case "arc": { const d = (Math.abs(m.amount) > 2 ? k : k * 90) * RAD, s = Math.sin(d), q = Math.cos(d), x0 = c.eye[0] - aim[0], z0 = c.eye[2] - aim[2]; return { ...c, eye: [aim[0] + x0 * q + z0 * s, c.eye[1], aim[2] - x0 * s + z0 * q], yaw: c.yaw + d / RAD }; }
    case "crane": { const up = k * 5, y = Math.max(LOWEST, c.eye[1] + up), lev = Math.hypot(to[0], to[2]), was = Math.atan2(c.eye[1] - aim[1], lev), now = Math.atan2(y - aim[1], lev); return { ...c, eye: [c.eye[0], y, c.eye[2]], pitch: clamp(c.pitch + (now - was) / RAD, -60, 80) }; }
    default: return { ...c, yaw: c.yaw - (Math.atan((clamp(k, -1.2, 1.2) * W) / 2 / c.f) * 2) / RAD };
  }
}
function moveCrop(c: Extract<Cam, { kind: "crop" }>, kind: string, amount: number, e: number, aim: P3, gone: P3): Cam {
  // how far it may go is settled first, then it eases over that way: a move that ran into the edge of the drawn stage would stop dead
  const q = project(c, aim), put = (s: number): Cam => { const z = clamp(s, 1, 3.6), p = toStage(aim); return { kind: "crop", s: z, tx: clamp(q.x - p.x * z, Math.min(c.kind === "crop" ? c.tx : 0, W - W * z), Math.max(c.kind === "crop" ? c.tx : 0, 0)), ty: clamp(q.y - p.y * z, H - H * z, 0) }; };
  if (kind === "creep" || kind === "push" || kind === "crash") return put(c.s * (1 + clamp(amount, 0, 0.8) * e));
  if (kind === "pull") return put(c.s / (1 + clamp(amount, 0, Math.min(1.5, c.s - 1)) * e));
  if (kind === "crane") return { ...c, ty: c.ty + clamp(amount * 220, H - H * c.s - c.ty, -c.ty) * e };
  /* (a page that already lies past its edge stays where it is) */ const lo = Math.min(c.tx, W - W * c.s), hi = Math.max(c.tx, 0), room = (d: number) => clamp(d, lo - c.tx, hi - c.tx), slides = kind === "track" || kind === "lead", w = slides ? clamp(Math.abs(gone[0]) / 1.5, 0, 1) : 0;
  // a drawing cannot be walked round: an arc is a slide past it
  const dx = kind === "arc" ? -Math.sin((Math.abs(amount) > 2 ? amount : amount * 90) * RAD) * W * 0.25 : slides ? -clamp(amount, -0.3, 0.3) * W * 0.5 * (1 - w) : -amount * W;
  return { ...c, tx: clamp(c.tx + room(dx) * e - (slides ? gone[0] * 0.92 * q.k : 0), lo, hi) };
}
/** half way between two cameras of the same shot (a key that is not a cut glides to its set-up) */
export function mixCam(a: Cam, b: Cam, u: number): Cam {
  if (u >= 1 || a.kind !== b.kind) return b; if (u <= 0) return a;
  if (a.kind === "crop" && b.kind === "crop") return { kind: "crop", s: mix(a.s, b.s, u), tx: mix(a.tx, b.tx, u), ty: mix(a.ty, b.ty, u) };
  if (a.kind !== "lens" || b.kind !== "lens") return b; const turn = ((((b.yaw - a.yaw) % 360) + 540) % 360) - 180;
  return { kind: "lens", eye: [0, 1, 2].map((i) => mix(a.eye[i], b.eye[i], u)) as P3, yaw: a.yaw + turn * u, pitch: mix(a.pitch, b.pitch, u), roll: mix(a.roll, b.roll, u), f: mix(a.f, b.f, u), cx: mix(a.cx, b.cx, u), cy: mix(a.cy, b.cy, u) };
}
/** where the horizon lies on the picture, px from the top */
export const horizonOf = (c: Cam): number => (c.kind === "lens" ? c.cy - c.f * Math.tan(c.pitch * RAD) : 400 * c.s + c.ty);
/** the camera that can never fail: from the front, everybody whole */
export const wideFront = (v: CamView, who: string[]): CamView => ({ ...v, setup: "wide-front", frame: who, yaw: 0, pitch: 0, fov: 32, share: 0.34, at: undefined, near: undefined, roll: undefined });
