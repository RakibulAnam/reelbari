import { add, at, clamp, dist, dot, ID, join, len, mul, sub, turned, unit, way, type P3, type Xf } from "../recipe/math";
import { valueAt } from "../stage/curves";
import { pathAt, type WorldFull } from "./index";
import { machineOf, type Machine } from "./kits";
import { heightAt, normalAt } from "./surface";
import { STANDS, type Carried } from "./support";
import type { WorldBlock, WorldSupport } from "./types";

/**
 * A MACHINE AT ONE MOMENT (kits/ say what it is made of). One drive moves everything: `drive` is the metres it has gone, `engine` the
 * seconds its engine has run, and every turning part is a ratio of one of them or of another part, so wheels never slide and gears
 * agree. People aboard get their pose from the seat: bottom on it, hands on the bar, feet on the pedals, wherever those are now.
 * Pure numbers, metres and seconds: the flat styles, the 3D ones and the checks read the same.
 */
export type Running = { /** metres gone since the shot began */ gone: number; sec: number; /** share of the shot, for keys */ t: number; /** the engine, 0 off .. 1 */ on: number; f: Xf; apart?: number };
export type MachineNow = { m: Machine; f: Xf; parts: Map<string, Xf>; /** degrees (metres of a slide) each part has turned */ turns: Map<string, number>; r: Running; /** m/s */ v: number; /** how far it has left the ground */ up: number; /** the ground under it, m, when a page has put it lower (kits/stage.ts) */ low?: number; /** 0..1 fire under it, and the smoke on the ground */ fire: number };
const TAU = Math.PI * 2, RAD = Math.PI / 180, soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };

/** a rocket leaves slowly: light and smoke first, then the pull grows. Seconds since the fire is lit */
export const LIFT = { hold: 1.2, ramp: 3, a: 3 };
export function liftAt(sec: number): { up: number; v: number; fire: number } {
  const t = sec - LIFT.hold, A = LIFT.a, R = LIFT.ramp, fire = soft(0.1, 0.9, sec); if (t <= 0) return { up: 0, v: 0, fire };
  return t < R ? { up: (A * t ** 3) / (6 * R), v: (A * t * t) / (2 * R), fire } : { up: (A * R * R) / 6 + ((A * R) / 2) * (t - R) + (A / 2) * (t - R) ** 2, v: (A * R) / 2 + A * (t - R), fire };
}

/** how far a part's own drive has gone: never cut off, so that what hangs on it can go on */
export function turnOf(m: Machine, id: string, r: Running, deep = 0): number {
  const p = m.parts.find((q) => q.id === id); if (!p?.drive || deep > 8) return 0; if ("keys" in p.drive) return valueAt(p.drive.keys as never, r.t, 0);
  const d = p.drive, src = d.from === "drive" ? r.gone : d.from === "engine" ? r.sec * r.on : turnOf(m, d.from, r, deep + 1); return src * d.ratio + (d.phase ?? 0);
}
/** what its joint shows of that: a joint with a range swings between its ends */
function shown(p: Machine["parts"][number], turn: number): number {
  const g = p.joint?.range; if (!g) return turn; if ((p.joint as { loop?: boolean }).loop) { const w = g[1] - g[0]; return g[0] + ((((turn - g[0]) % w) + w) % w); } if (p.drive && "keys" in p.drive) return clamp(turn, Math.min(...g), Math.max(...g) + 360); return (g[0] + g[1]) / 2 + ((g[1] - g[0]) / 2) * Math.sin(turn * RAD);
}
/** degrees about an axis through a point */
function about(axis: "x" | "y" | "z", deg: number, p: P3): Xf { const f = axis === "x" ? turned([0, 0, 0], deg) : axis === "y" ? turned([0, 0, 0], 0, deg) : turned([0, 0, 0], 0, 0, deg); return { ...f, p: sub(p, way(f, p)) }; }

const middles = new WeakMap<Machine, Map<string, P3>>();
/** the middle of a part, in the machine's own room */
export function middleOf(m: Machine, id: string): P3 {
  let all = middles.get(m); if (!all) { all = new Map(); middles.set(m, all); for (const p of m.parts) { const q = p.solids.flatMap((i) => { const s = m.shapes[i]; return s.k === "box" || s.k === "ball" ? [s.at] : s.k === "tube" || s.k === "lathe" ? [s.a, s.b] : s.k === "hull" ? s.ribs.map((r): P3 => [r.x, r.y1, 0]) : s.k === "rope" ? [] : s.pts; }), n = q.length || 1; all.set(p.id, mul(q.reduce(add, [0, 0, 0] as P3), 1 / n)); } }
  return all.get(id) ?? [0, 0, 0];
}
export function poseOf(m: Machine, r: Running, extra: Partial<Pick<MachineNow, "v" | "up" | "fire">> = {}): MachineNow {
  const parts = new Map<string, Xf>(), turns = new Map<string, number>(), open = clamp(r.apart ?? 0), mid: P3 = [0, m.size[1] * 0.45, 0];
  const of = (id: string, deep = 0): Xf => {
    const had = parts.get(id); if (had) return had; const p = m.parts.find((q) => q.id === id); if (!p || deep > 10) return ID;
    const base = p.parent ? of(p.parent, deep + 1) : ID, j = p.joint, turn = turnOf(m, id, r), v = j ? shown(p, turn) : 0; turns.set(id, turn);
    let own: Xf = !j || j.kind === "fix" ? ID : j.kind === "slide" ? { ...ID, p: j.axis === "x" ? [v, 0, 0] : j.axis === "y" ? [0, v, 0] : [0, 0, v] } : about(j.axis, v, j.at);
    // taken apart: every part goes away from the middle along the way it lies already, in a row that can be read
    if (open) { const c = sub(middleOf(m, id), mid), i = m.parts.indexOf(p), d = len(c) > 0.25 ? unit(c) : ([0, i % 2 ? 1 : -0.4, i % 3 ? 0.8 : -0.8] as P3); own = { ...own, p: add(own.p, mul(d, open * (0.5 + 0.35 * Math.max(...m.size)) * (p.parent ? 0.4 : 1))) }; }
    const f = join(base, own); parts.set(id, f); return f;
  };
  for (const p of m.parts) of(p.id); const world = new Map<string, Xf>(); for (const [id, f] of parts) world.set(id, join(r.f, f));
  return { m, f: r.f, parts: world, turns, r, v: extra.v ?? 0, up: extra.up ?? 0, fire: extra.fire ?? 0 };
}
/** a named hold, pedal or part in the world now */
export function gripAt(n: MachineNow, name: string): P3 | null { const g = n.m.grips[name], f = n.parts.get(g ? g.part : name); if (!f) return null; return at(f, g ? g.at : n.m.parts.find((p) => p.id === name)?.joint?.at ?? middleOf(n.m, name)); }

/** how far a floating thing goes down under its water line, metres (below 0) */
export const keelOf = (m: Machine): number => Math.min(0, ...m.shapes.flatMap((q) => (q.k === "hull" ? q.ribs.map((r) => r.y0) : q.k === "box" ? [q.at[1] - q.size[1] / 2] : q.k === "tube" || q.k === "lathe" ? [Math.min(q.a[1], q.b[1])] : [])));

// ───────────── where it is ─────────────
/** what the stage says about a ride of a travelling shot: it stays where it is and the road runs under it */
export type Told = { at: P3; yaw: number; gone: number; v: number; on?: number; nose?: number; bank?: number };
/** All machines of a shot now. A support whose `who` is the machine's id says where it goes; a mark of the place says where it stands. */
export function machinesAt(w: Pick<WorldBlock, "assemblies" | "place" | "supports">, now: WorldFull, t: number, dur: number, told?: Record<string, Told>): MachineNow[] {
  return (w.assemblies ?? []).map((a, i): MachineNow => {
    const m = machineOf(a), sec = now.sec, says = told?.[a.id], s = (w.supports ?? []).filter((q) => q.who === a.id && q.t <= t + 1e-6).sort((p, q) => q.t - p.t)[0] ?? w.supports?.find((q) => q.who === a.id), path = s?.path?.length ? s.path : null, apart = a.state === undefined ? 0 : valueAt(a.state, t, 0);
    const wet = m.goes?.on === "water", sea = wet ? now.surfaces.find((q) => q.kind === "waves" || q.kind === "breaker") : undefined, mark = w.place?.marks.find((q) => q.what === a.id), alone = (w.assemblies!.length - 1) / 2;
    if (says) return poseOf(m, { gone: says.gone, sec, t, on: says.on ?? 1, f: turned(says.at, says.bank ?? 0, says.yaw - 90, says.nose ?? 0), apart }, { v: says.v });
    // a board under somebody who stands on a wave or a slope goes where the feet go
    const rider = m.seats[0]?.support === "feet" && m.size[2] < 1 ? Object.values(now.supports).find((q) => q.s.on?.split(".")[0] !== a.id && q.s.by === "feet" && q.s.move === "glide" && now.surfaces.some((g) => g.id === q.s.on && /^(?:breaker|waves|slope)$/.test(g.kind))) : undefined;
    if (rider) { const g = now.surfaces.find((q) => q.id === rider.s.on)!, n = normalAt(g, rider.at[0], rider.at[2], sec), d = Math.sin((rider.free?.yaw ?? 90) * RAD) < 0 ? -1 : 1; return poseOf(m, { gone: sec * 6, sec, t, on: 1, f: turned(sub(rider.at, mul(n, 0.06)), 0, d > 0 ? 0 : 180, Math.atan2(-n[0] * d, n[1]) / RAD), apart }, { v: 6 }); }
    let p: P3 = path ? pathAt(path, t) : mark ? [mark.at[0], 0, mark.at[1]] : [(i - alone) * (m.size[0] + 1.5), 0, m.size[0] > 5 ? -4 : -1.2], yaw = s?.turn.yaw !== undefined ? valueAt(s.turn.yaw, t, 90) : 90, gone = 0, v = 0, on = path && path.length > 1 ? 1 : s && s.move !== "still" ? 1 : m.goes?.on === "space" || m.goes?.by === "none" ? 1 : 0, up = 0, fire = 0, nose = -valueAt(s?.turn.pitch, t, 0), bank = valueAt(s?.turn.roll, t, 0);
    if (path && path.length > 1) {
      const a0 = path[0], z = path[path.length - 1], climbs = m.goes?.by === "rocket" && z.at[1] - a0.at[1] > 1 && Math.hypot(z.at[0] - a0.at[0], z.at[2] - a0.at[2]) < (z.at[1] - a0.at[1]);
      if (climbs) { const l = liftAt(sec - a0.t * dur); up = l.up; v = l.v; fire = l.fire; p = [a0.at[0], a0.at[1] + up, a0.at[2]]; on = fire > 0 ? 1 : 0; nose = 0; gone = up; }
      else { const N = 32, step = (q: number) => pathAt(path, q); let last = step(0); for (let k = 1; k <= N; k++) { const q = step((t * k) / N); gone += dist(q, last); last = q; } const e = 0.02, b0 = step(clamp(t - e)), b1 = step(clamp(t + e)), g = sub(b1, b0), flat = Math.hypot(g[0], g[2]); v = len(g) / (2 * e * dur); if (s?.turn.yaw === undefined) { const all = sub(z.at, a0.at); yaw = flat > 0.02 ? Math.atan2(g[0], g[2]) / RAD : Math.hypot(all[0], all[2]) > 0.05 ? Math.atan2(all[0], all[2]) / RAD : 90; } if (s?.turn.pitch === undefined || !nose) nose = m.goes?.by === "rotor" ? -Math.min(9, v * 0.7) : /^(?:air|space|underwater)$/.test(m.goes?.on ?? "") && flat > 0.02 ? clamp(Math.atan2(g[1], flat) / RAD, -28, 28) * 0.8 : 0; up = Math.max(0, p[1]); if (m.goes?.by === "rocket" || m.goes?.by === "jet") fire = clamp(v / 3); }
    }
    // what floats lies on the water that is there; what stands, on the ground
    const c = Math.sin(yaw * RAD), q = Math.cos(yaw * RAD); if (sea) { const n = normalAt(sea, p[0], p[2], sec); p = [p[0], heightAt(sea, p[0], p[2], sec), p[2]]; nose += (Math.atan2(-(n[0] * c + n[2] * q), n[1]) / RAD) * 0.7; bank += (Math.atan2(n[2] * c - n[0] * q, n[1]) / RAD) * 0.6; }
    // a boat on land lies on its keel, a little on its side
    else if (wet && now.border === undefined && w.place?.ground !== "water") { p = [p[0], p[1] - keelOf(m) * 0.94, p[2]]; if (v < 0.05) bank += 5; }
    else if (wet && !path) p = [p[0], (now.border ?? 0.05) + 0.03 * Math.sin(sec * 1.7 + i), p[2]];
    else if (!path && m.goes?.on === "underwater") p = [p[0], p[1] + 0.35 + 0.06 * Math.sin(sec * 0.9), p[2]]; else if (now.medium.kind === "vacuum" && !path) { p = [p[0], p[1] + 0.5 + 0.12 * Math.sin(sec * 0.5), p[2]]; bank += 3 * Math.sin(sec * 0.35); }
    return poseOf(m, { gone, sec, t, on, f: turned(p, bank, yaw - 90, nose), apart }, { v, up, fire });
  });
}

// ───────────── who is aboard ─────────────
/** the machine and the seat a support names: "boat", "boat.driver" */
export function seatOf(ms: readonly MachineNow[], s: Pick<WorldSupport, "on">, taken: readonly string[] = []): { n: MachineNow; seat: string } | null {
  const [id, seat] = (s.on ?? "").split("."), n = ms.find((q) => q.m.id === id); if (n && TOPS.test(seat ?? "")) return { n, seat }; if (!n || !n.m.seats.length) return null; const own = n.m.seats.find((q) => q.id === seat) ?? n.m.seats.find((q) => !taken.includes(`${id}.${q.id}`)); return own ? { n, seat: own.id } : null;
}
/** places on its roof, that no kit names: "top", "top2" */
const TOPS = /^top\d?$/;
type Two = [number, number];
/** two bones to a point in the body's own side plane (y up, z front) from the joint: degrees as in world/support.ts */
function two(y: number, z: number, a: number, b: number, bend: 1 | -1): Two { const d = clamp(Math.hypot(y, z), Math.abs(a - b) + 0.02, (a + b) * 0.995), base = Math.atan2(z, -y) / RAD, up = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)) / RAD, low = Math.acos(clamp((b * b + d * d - a * a) / (2 * b * d), -1, 1)) / RAD; return [base - bend * up, base + bend * low]; }
export type Rider = { /** the hips; of somebody who stands, the soles */ at: P3; free: Carried; by: "seat" | "feet"; /** how far each named hand and foot is from its hold, m: 0 in reach */ miss: Record<string, number>; /** the way ahead, degrees */ yaw: number };
/** Somebody in a seat of a machine now: `h` metres tall. The trunk leans until the hands are on the bar; what is out of reach is not reached for. */
export function riderOn(n: MachineNow, seat: string, h = 1.7, o: { seed?: number; talking?: boolean | number; /** flat on the back there */ lies?: boolean; upright?: boolean } = {}): Rider | null {
  const s0: Pick<Machine["seats"][number], "id" | "at" | "face"> & Partial<Machine["seats"][number]> | undefined = TOPS.test(seat) ? { id: seat, at: [[0, 0.95, -0.95][(+seat.slice(3) || 1) - 1] ?? 0, n.m.size[1], 0], face: 0, support: o.upright ? "feet" : "seat" } : n.m.seats.find((q) => q.id === seat); if (!s0) return null; /* (who stands in a boat stands on its boards, not on its rim) */ const s = o.upright && s0.support !== "feet" && (n.m.floats || n.m.goes?.on === "water") && !TOPS.test(seat) ? { ...s0, at: [s0.at[0], Math.max(0.2, s0.at[1] - 0.45), s0.at[2]] as P3, support: "feet" as const, feet: undefined, hands: undefined } : s0; const k = h / 1.7, f = n.parts.get(n.m.on[s.id]) ?? n.f, fwd = unit(way(f, [Math.cos(s.face * RAD), 0, Math.sin(s.face * RAD)])), yaw = Math.atan2(fwd[0], fwd[2]) / RAD, nose = Math.asin(clamp(fwd[1], -1, 1)) / RAD, side = unit(way(f, [-Math.sin(s.face * RAD), 0, Math.cos(s.face * RAD)])), bank = Math.asin(clamp(side[1], -1, 1)) / RAD;
  const t = n.r.sec + (o.seed ?? 0) * 0.37, stands = s.support === "feet", spot = at(f, s.at), hands = (s.hands ?? []).map((q) => gripAt(n, q)), feet = (s.feet ?? []).map((q) => gripAt(n, q)), open = !n.m.roof?.[s.id], moving = n.v > 0.2 || n.r.on > 0, board = stands && n.m.size[2] < 1, miss: Record<string, number> = {};
  const hip = stands ? add(spot, [0, (board ? 0.72 : 0.84) * k, 0]) : add(spot, mul(unit(way(f, [0, 1, 0])), 0.1 * k)), sway = moving ? 0.8 * Math.sin(t * 5.1) + 0.6 * Math.sin(t * 3.3 + 1) : 0.4 * Math.sin(t * 1.3);
  // (on a roof flat, in a seat with the back against its rest and the legs along it)
  if (o.lies) { const flat = TOPS.test(seat), b = turned([0, 0, 0], 0, yaw), breath = 1.2 * Math.sin(t * 1.7); return { at: add(spot, add([0, (flat ? 0.04 : 0.2) * k, 0], mul(b.z, flat ? 0 : 0.12))), free: { ...STANDS, pitch: (flat ? -88 : -64) + nose, roll: 0, yaw, armN: [16 + breath, 26], armF: [flat ? 158 : 8, flat ? 70 : 40], legN: [flat ? 34 : 6, flat ? 62 : 14], legF: [flat ? 4 : -4, flat ? 6 : 4], plant: false, head: flat ? 4 : 14 }, by: "seat", miss, yaw }; }
  // hands: right, left as the body has them (the seat names its holds in that order)
  const reachOf = (pitch: number) => { const b = turned(hip, pitch, yaw, -bank * (stands ? 0.4 : 1)); return hands.map((g, i) => { if (!g) return null; const sh = add(add(hip, mul(b.y, 0.5 * k)), mul(b.x, (i ? 0.2 : -0.2) * k)); return { b, d: dist(g, sh), o: sub(g, sh) }; }); }, base = (board ? 10 : stands ? 4 : open ? 4 : -4) - nose * (stands ? 0.3 : 1);
  let lean = base; if (hands.length) while (lean < base + 46 && reachOf(lean).some((q) => q && q.d > 0.6 * k)) lean += 2; lean += sway * (hands.length ? 0.4 : 1);
  const got = reachOf(lean), arms = got.map((q, i): Two | null => { if (!q) return null; if (q.d > 0.64 * k) { miss[s.hands![i]] = q.d - 0.62 * k; return null; } return two(dot(q.o, q.b.y), dot(q.o, q.b.z), 0.3 * k, 0.32 * k, 1); }), b = turned(hip, lean, yaw, -bank * (stands ? 0.4 : 1));
  const legs = feet.map((g, i): Two | null => { if (!g) return null; const j = add(hip, mul(b.x, (i ? 0.09 : -0.09) * k)), sole = add(g, [0, 0.07 * k, 0]), q = sub(sole, j), d = len(q); if (d > 0.875 * k) { miss[s.feet![i]] = d - 0.86 * k; } return two(dot(q, b.y), dot(q, b.z), 0.43 * k, 0.43 * k, -1); });
  const w = Math.sin(t * 2.1), free0: Two = board ? [64 + 9 * w, 82 + 9 * w] : stands ? [10, 24] : [18 + 2 * w, 62 + 2 * w], free1: Two = board ? [-70 + 8 * w, -52 + 8 * w] : stands ? [2, 16] : [14 - 2 * w, 58 - 2 * w], ok = (l: (P3 | null)[], names: string[] = []) => l.map((g, i) => (g && !miss[names[i]] ? g : null));
  // (what somebody does with a hand nobody asked for is the acting's: here it rests on a thigh)
  const free: Carried = { ...STANDS, pitch: lean, roll: -bank * (stands ? 0.4 : 1), yaw, armN: arms[0] ?? free0, armF: arms[1] ?? free1, legN: legs[0] ?? (stands ? [4, 0] : [78, 4]), legF: legs[1] ?? (stands ? [-4, -8] : [74, 0]), plant: stands, head: clamp(lean * 0.7, -8, 26), ...(got.some(Boolean) || feet.some(Boolean) ? { reach: { ...(got.some((q, i) => q && arms[i]) ? { hand: ok(hands, s.hands) } : {}), ...(feet.some(Boolean) ? { foot: ok(feet, s.feet) } : {}) } } : {}) };
  return { at: stands ? spot : hip, free, by: stands ? "feet" : "seat", miss, yaw };
}
/** degrees a wheel of radius r has turned after so many metres: what check:machines measures the ratios by */
export const rolls = (r: number, m: number) => -(m / (TAU * r)) * 360;
