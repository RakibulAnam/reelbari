import type { Cam, CamView, P3, Seen } from "../../../remotion/stage/cam";
import { project as projectCam, solveCam, type Box3 } from "../../../remotion/stage/camera3";
import type { Projection } from "../../looks/direction/types";
import type { Look } from "./facts";

/** the part of the picture that is free of the apps' buttons and, at the top, of words */
export const SAFE = { side: 86, top: 330, quiet: 210, bottom: 1690 };
type LensCam = Extract<Cam, { kind: "lens" }>;
const RAD = Math.PI / 180;
type Turned = LensCam & { cy_: number; sy_: number; cp_: number; sp_: number };
const turned = (c: LensCam): Turned => ({ ...c, cy_: Math.cos(c.yaw * RAD), sy_: Math.sin(c.yaw * RAD), cp_: Math.cos(c.pitch * RAD), sp_: Math.sin(c.pitch * RAD) });
function see(c: Turned, p: P3): Seen {
  const dx = p[0] - c.eye[0], dy = p[1] - c.eye[1], dz = p[2] - c.eye[2], x = dx * c.cy_ - dz * c.sy_, z0 = -(dx * c.sy_ + dz * c.cy_), z = z0 * c.cp_ - dy * c.sp_, y = dy * c.cp_ + z0 * c.sp_, k = c.f / Math.max(1e-3, z);
  return { x: c.cx + x * k, y: c.cy - y * k, k, z };
}
export type Rect = { l: number; r: number; t: number; b: number; z: number };
/** a body on the picture; from: the share of its height it is looked at from (a close shot shows its head and chest) */
export function rectOf(c: Turned, b: Box3, from = 0): Rect {
  const out: Rect = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity, z: Infinity }, deep = b.half * 0.6;
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const y of [from * b.h, b.h]) { const q = see(c, [b.at[0] + i * b.half, b.at[1] + y, b.at[2] + j * deep]); out.l = Math.min(out.l, q.x); out.r = Math.max(out.r, q.x); out.t = Math.min(out.t, q.y); out.b = Math.max(out.b, q.y); out.z = Math.min(out.z, q.z); }
  return out;
}
/** how much of a body has to be in a picture of this size: all of it, or from the thigh or the chest up */
export const cutFrom = (share: number): number => (share <= 0.62 ? 0 : 1 - Math.min(1, 0.74 / share));

/** The planner's own quick look through the lens: as near as everybody in `frame` fits whole and the subject is no larger than its share. */
export function quickCam(v: CamView, frame: readonly Box3[], bubble: boolean): LensCam {
  const from = cutFrom(v.share), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const b of frame) { const top = b.at[1] + b.h, low = b.at[1] + b.h * from; lo[0] = Math.min(lo[0], b.at[0] - b.half); hi[0] = Math.max(hi[0], b.at[0] + b.half); lo[1] = Math.min(lo[1], low); hi[1] = Math.max(hi[1], top); lo[2] = Math.min(lo[2], b.at[2]); hi[2] = Math.max(hi[2], b.at[2]); }
  const aim: P3 = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], f = 960 / Math.tan((v.fov / 2) * RAD), top = bubble ? SAFE.top : SAFE.quiet, cy = (top + SAFE.bottom) / 2, sy = Math.sin(v.yaw * RAD), cyw = Math.cos(v.yaw * RAD), cp = Math.cos(v.pitch * RAD), sp = Math.sin(v.pitch * RAD), subject = frame[0];
  const at = (d: number): Turned => ({ kind: "lens", eye: [aim[0] + sy * cp * d, aim[1] + sp * d, aim[2] + cyw * cp * d], yaw: v.yaw, pitch: v.pitch, roll: v.roll ?? 0, f, cx: 540, cy, cy_: cyw, sy_: sy, cp_: cp, sp_: sp });
  const fits = (c: Turned, d: number) => (subject.h * f) / d <= v.share * 1920 * 1.001 && frame.every((b) => { const q = rectOf(c, b, from); return q.z > 0.6 && q.l >= SAFE.side && q.r <= 1080 - SAFE.side && q.t >= top && q.b <= SAFE.bottom; });
  let a = 2, z = 260; for (let k = 0; k < 18; k++) { const d = (a + z) / 2; if (fits(at(d), d)) z = d; else a = d; }
  const { cy_, sy_, cp_, sp_, ...cam } = at(z); void cy_; void sy_; void cp_; void sp_; return cam;
}
/** the camera as it will be drawn, or the planner's own while there is no other */
export function camOf(v: CamView, frame: readonly Box3[], o: { bubble: boolean; projection: Projection; t: number }): LensCam {
  try { const c = solveCam(v, frame, o); if (c.kind === "lens" && Number.isFinite(c.eye[2]) && Number.isFinite(c.f)) return c; } catch { /* the quick one */ }
  return quickCam(v, frame, o.bubble);
}
/** a thing as a box: in the hand that holds it. who: whose hand is looked at, when the thing has just changed hands */
export function thingBox(id: string, tall: number, bodies: readonly Box3[], holds: Readonly<Record<string, string>>, who?: string): Box3 {
  const holder = bodies.find((b) => b.who === who) ?? bodies.find((b) => holds[b.who] === id) ?? bodies[0], hand = holder?.reach?.[0] ?? (holder ? ([holder.at[0], holder.at[1] + holder.h * 0.5, holder.at[2]] as const) : ([0, 1, -27] as const)), h = Math.max(0.5, Math.min(3, tall));
  return { who: id, at: [hand[0], hand[1] - h / 2, hand[2]], h, half: h / 2, head: [hand[0], hand[1], hand[2]], headR: 0, heading: 0 };
}
/** nobody in it: the place, as if somebody stood in the middle of it */
export const EMPTY_BOX: Box3 = { who: "", at: [0, 0, -27], h: 5.4, half: 2.4, head: [0, 5, -27], headR: 0, heading: 0 };
export { projectCam };

// ───────────── what is seen ─────────────
export type Sight = { /** head on the picture */ heads: Record<string, { x: number; y: number; r: number }>; rects: Record<string, Rect>; /** the share of each face behind somebody nearer */ hidden: Record<string, number>; /** who the edge of the picture cuts */ cut: string[] };
export function sightOf(cam: LensCam, bodies: readonly Box3[], share = 0.3): Sight {
  const c = turned(cam), heads: Sight["heads"] = {}, rects: Sight["rects"] = {}, hidden: Sight["hidden"] = {}, cut: string[] = [], from = cutFrom(share), zs: Record<string, number> = {};
  for (const b of bodies) { const h = see(c, b.head); if (h.z <= 0.3) continue; heads[b.who] = { x: h.x, y: h.y, r: b.headR * h.k }; zs[b.who] = h.z; rects[b.who] = rectOf(c, b); const q = rects[b.who], w = q.r - q.l, inside = Math.max(0, Math.min(1080, q.r) - Math.max(0, q.l)) / Math.max(1, w); if (inside > 0.12 && inside < 0.94 && q.t < 1920 && q.b > 0) cut.push(b.who); }
  void from;
  for (const a of bodies) { const h = heads[a.who]; if (!h || !h.r) continue; let most = 0;
    for (const b of bodies) { if (b === a || !heads[b.who] || !b.headR) continue; const q = rects[b.who]; if (zs[b.who] >= zs[a.who] - 0.25) continue; const mid = (q.l + q.r) / 2, hw = Math.min((q.r - q.l) / 2, b.headR * 1.5 * (h.r / Math.max(0.01, a.headR)) * (zs[a.who] / zs[b.who])), ox = Math.min(h.x + h.r, mid + hw) - Math.max(h.x - h.r, mid - hw), top = heads[b.who].y - heads[b.who].r, oy = Math.min(h.y + h.r, q.b) - Math.max(h.y - h.r, top); if (ox > 0 && oy > 0) most = Math.max(most, (ox * oy) / (4 * h.r * h.r)); }
    hidden[a.who] = Math.min(1, most); }
  return { heads, rects, hidden, cut };
}

/** what is wrong with a planned key: { shot: 2, key: 1, what: "head cut: mina" } */
export type Fault = { shot: number; key: number; what: string };
/** The guards on one picture. framed: whose heads it promises; speaker: whose face counts most; loose: cut on purpose (a shoulder at the edge) */
export function faultsAt(v: CamView, s: Sight, o: { speaker?: string; raised?: readonly string[]; people: ReadonlySet<string> }): string[] {
  const out: string[] = [], edge = v.near?.kind === "shoulder" ? v.near.who : undefined, need = v.frame.filter((w) => o.people.has(w));
  for (const w of need) { const h = s.heads[w]; if (!h) { out.push(`not in the picture: ${w}`); continue; } if (h.x - h.r < 20 || h.x + h.r > 1060 || h.y - h.r < 150 || h.y + h.r > 1720) out.push(`head cut: ${w}`); if ((s.hidden[w] ?? 0) > (w === o.speaker || w === v.frame[0] ? 0.12 : 0.3)) out.push(`face hidden: ${w}`); }
  // (a picture of a thing alone shows the hand that holds it, so an arm comes in from the edge there)
  // a neighbour is whole, or not there: nobody is cut in half by the edge
  if (need.length && (v.share <= 0.62 || v.setup.startsWith("ots"))) for (const w of s.cut) if (w !== edge && o.people.has(w) && !v.stage?.drop?.includes(w) && !(need.includes(w) && v.share > 0.62)) out.push(`cut by the edge: ${w}`);
  // somebody who is no part of it stands right behind or before those it is about
  if (need.length && v.share >= 0.36) for (const [w, a] of Object.entries(s.rects)) if (!need.includes(w) && w !== edge && o.people.has(w) && need.some((n) => { const b = s.rects[n]; return !!b && (Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) > 0.35 * Math.min((a.r - a.l) * (a.b - a.t), (b.r - b.l) * (b.b - b.t)) && a.r > b.l && a.l < b.r; })) out.push(`cut by the edge: ${w}`);
  // near to one, and half of another face at the edge
  if (v.share > 0.62 && need.length) for (const [w, h] of Object.entries(s.heads)) if (w !== edge && !need.includes(w) && o.people.has(w) && h.r > 0 && h.x + h.r > 0 && h.x - h.r < 1080 && (h.x - h.r < 40 || h.x + h.r > 1040)) out.push(`cut by the edge: ${w}`);
  if (v.share > 0.62 && o.raised?.some((w) => w === v.frame[0])) out.push(`an arm over the head is cut: ${v.frame[0]}`);
  return out;
}
/** the bodies of a stretch of the scene as one box each: the camera stands still, so it holds all of where they go */
export function boxesIn(looks: readonly Look[], t0: number, t1: number): { bodies: Box3[]; vehicles: Box3[]; raised: string[]; seated: string[] } {
  let l = looks.filter((q) => q.t >= t0 - 0.03 && q.t <= t1 + 0.03); if (!l.length && looks.length) l = [[...looks].sort((a, b) => Math.abs(a.t - (t0 + t1) / 2) - Math.abs(b.t - (t0 + t1) / 2))[0]];
  const hold = (pick: (q: Look) => Box3[]): Box3[] => { const m = new Map<string, Box3[]>(); for (const q of l) for (const b of pick(q)) m.set(b.who, [...(m.get(b.who) ?? []), b]);
    return [...m.values()].map((bs) => { const mid = bs[bs.length >> 1]; if (bs.length < 2) return mid; const lo = Math.min(...bs.map((b) => b.at[0] - b.half)), hi = Math.max(...bs.map((b) => b.at[0] + b.half)); return { ...mid, at: [(lo + hi) / 2, mid.at[1], mid.at[2]], half: (hi - lo) / 2, h: Math.max(...bs.map((b) => b.h)) }; }); };
  return { bodies: hold((q) => q.bodies), vehicles: hold((q) => q.vehicles), raised: [...new Set(l.flatMap((q) => q.raised))], seated: [...new Set(l.flatMap((q) => q.seated))] };
}
/** a body where this one shot puts it */
export function restaged(bodies: readonly Box3[], stage: CamView["stage"]): Box3[] {
  if (!stage) return [...bodies];
  return bodies.filter((b) => !stage.drop?.includes(b.who)).map((b) => { const m = stage.who[b.who]; if (!m) return b; const dx = m.dx ?? 0, dz = m.dz ?? 0, go = (p: P3): P3 => [p[0] + dx, p[1], p[2] + dz]; return { ...b, at: go(b.at), head: go(b.head), heading: b.heading + (m.turn ?? 0), ...(b.reach ? { reach: b.reach.map(go) } : {}) }; });
}
