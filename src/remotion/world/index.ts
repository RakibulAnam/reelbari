import type { P3 } from "../recipe/math";
import { valueAt } from "../stage/curves";
import { hash32 } from "../stage/seed";
import { floodAt, inSeconds, isFlood, runOf, sourceOf, strengthAt, wayOf } from "./force";
import { fallen, fallSpeed, mediumAt, MEDIUMS } from "./medium";
import { scaleOf } from "./scale";
import { carried, change, kindOf, passing, rateOf, OFF, STANDS, STRIDE, type Carried, type End } from "./support";
import { along, bounceAt, heightAt, normalAt, onFace } from "./surface";
import type { Force, Medium, MediumKind, Mediums, WorldBlock, WorldNow, WorldSupport, WorldSurface } from "./types";

export type * from "./types";
export * from "./medium";
export * from "./surface";
export * from "./support";
export * from "./force";
export * from "./scale";
export { worldIn } from "./read";

/** the parts of the medium now, metres: smoke under a ceiling, air in a cabin. WorldNow.border tells only the water line */
export type Layer = { kind: MediumKind; x0: number; y0: number; x1: number; y1: number };
export type WorldFull = Omit<WorldNow, "supports"> & { layers: Layer[]; supports: Record<string, WorldNow["supports"][string] & { /** on the way from one support to the next: `at` is the middle of his hips, this high over the ground under him (metres; left out where there is none) */ passes?: { ground?: number } }> };
export type Moment = {
  /** seconds into the shot, and its length */
  sec: number; dur: number; seed?: number;
  /** where a thing or a person on set is, metres; without it only marks, surfaces and carried people are found */
  at?: (id: string) => P3 | null | undefined;
  talking?: (who: string) => boolean | number; height?: (who: string) => number;
  /** the hips of somebody who stands, metres over the soles; and how the stage has them stand, so a change ends in that very pose */
  hips?: (who: string) => number; stands?: (who: string) => Carried | undefined;
};
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (a: number, b: number, v: number) => { const u = clamp((v - a) / (b - a)); return u * u * (3 - 2 * u); };

/** where a path is at a share of the shot: through all its points without a corner */
export function pathAt(p: readonly { t: number; at: P3 }[], t: number): P3 {
  if (t <= p[0].t || p.length < 2) return p[0].at; const n = p.length - 1; if (t >= p[n].t) return p[n].at;
  let i = 1; while (p[i].t < t) i++;
  const a = p[i - 1], b = p[i], T = Math.max(1e-6, b.t - a.t), u = (t - a.t) / T, pre = p[i - 2], post = p[i + 1];
  return [0, 1, 2].map((q) => { const v = (b.at[q] - a.at[q]) / T, m0 = pre ? (b.at[q] - pre.at[q]) / Math.max(1e-6, b.t - pre.t) : v, m1 = post ? (post.at[q] - a.at[q]) / Math.max(1e-6, post.t - a.t) : v, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a.at[q] + (u3 - 2 * u2 + u) * T * m0 + (3 * u2 - 2 * u3) * b.at[q] + (u3 - u2) * T * m1; }) as P3;
}
/** what a body at p has round it: the parts of the shot's medium, and a flood that has come */
const roundAbout = (m: Mediums, floods: readonly Force[], p: P3, sec: number): Medium => { const q = mediumAt(m, p, 0); return q.kind !== "water" && floods.some((f) => floodAt(f, p, sec) > p[1] + 0.2) ? MEDIUMS.water : q; };
/** seconds until something has fallen h metres */
export function whenFallen(m: Medium, h: number): number { if (!(h > 0)) return 0; if (!(m.g > 0)) return Infinity; let a = 0, b = Math.sqrt((2 * h) / m.g) + (2 * h) / m.vt + 1; for (let i = 0; i < 40; i++) { const q = (a + b) / 2; if (fallen(m, q) < h) a = q; else b = q; } return (a + b) / 2; }
/** how long ago somebody went through the water line, seconds, where, and how fast; null: not in the last `within` */
export function crossed(now: WorldNow, who: string, within = 1.4): { ago: number; x: number; z: number; v: number; down: boolean } | null {
  const q = now.supports[who], line = now.border; if (!q || line === undefined) return null; const { s } = q, p = s.path;
  if (s.by === "none" && p?.length === 1 && p[0].at[1] > line) { const hit = whenFallen(MEDIUMS.air, p[0].at[1] - line), ago = now.sec - s.t - hit; return ago >= 0 && ago < within ? { ago, x: q.at[0], z: q.at[2], v: fallSpeed(MEDIUMS.air, hit), down: true } : null; }
  if (!p || p.length < 2) return null; const n = 24, e = within / n;
  for (let i = 0; i < n; i++) { const b = pathAt(p, now.sec - i * e), a = pathAt(p, now.sec - (i + 1) * e); if ((a[1] - line) * (b[1] - line) < 0) { const u = (b[1] - line) / (b[1] - a[1]); return { ago: (i + u) * e, x: b[0] + (a[0] - b[0]) * u, z: b[2], v: Math.hypot(b[0] - a[0], b[1] - a[1]) / e, down: a[1] > line }; } }
  return null;
}
/** walking, standing and sitting on firm ground belong to the stage; everything else is carried */
function isCarried(s: WorldSupport, on: WorldSurface | undefined, m: Medium): boolean {
  if (s.by === "seat") return false;
  if (s.by !== "feet") return true;
  if (s.move === "slide" || s.move === "glide" || s.move === "spin" || s.move === "bounce" || s.move === "climb") return true;
  if (m.kind === "thin" && (s.move === "walk" || s.move === "run") && !on) return true;
  return !!on && (/* (the bed of a pond lies farther back than the rows of the stage go) */ on.id === "pondbed" && !!s.path || on.kind === "rope" || on.kind === "bounce" || (s.move === "still" && (on.kind === "waves" || on.kind === "breaker" || on.kind === "deck" || (on.kind === "slope" && on.grip < 0.3))));
}

/**
 * Everything resolved for one moment. Hand it worldIn(shot), never shot.world. Starts, ends, paths and turns are shares of the
 * shot and stay on them when it gets longer; waves, kicks, falls and fronts run in seconds. The same (block, moment) always
 * gives the same answer, so any frame can be drawn alone.
 */
export function worldAt(w: WorldBlock, c: Moment): WorldFull {
  const dur = Math.max(0.001, c.dur), sec = c.sec, t = clamp(sec / dur), scale = w.scale ? scaleOf(w.scale) : undefined, sized = scaleOf(w.scale), seed = c.seed ?? 1;
  const base = w.medium?.base ?? MEDIUMS.air, mediums: Mediums = { base, parts: w.medium?.parts?.map((p) => ({ ...p, y: valueAt(p.y, t, 0) })) };

  // forces first: they move the sea
  const place = (id: string): P3 | null => {
    const near = c.at?.(id); if (near) return near;
    const m = w.place?.marks.find((q) => q.what === id); if (m) return [m.at[0], 0, m.at[1]];
    const s = w.supports?.find((q) => q.who === id && q.path?.length); if (s) return pathAt(s.path!, t);
    const g = w.surfaces?.find((q) => q.id === id); return g ? (g.from && g.to ? [(g.from[0] + g.to[0]) / 2, (g.from[1] + g.to[1]) / 2, 0] : [g.from?.[0] ?? 0, g.from?.[1] ?? 0, 0]) : null;
  };
  const forces = (w.forces ?? []).map((raw) => { const f = inSeconds(raw, dur), from = sourceOf(f.from, sized) ?? (typeof f.from === "string" ? place(f.from) : null); return { f: from ? { ...f, from } : f, k: strengthAt(f, sec) }; }).filter(({ f }) => sec >= f.t - (f.warns ?? 0) && (f.kind === "flow" || f.kind === "pull" || f.kind === "spread" || sec <= f.t + f.d + (f.kind === "burst" || f.kind === "heat" ? 4 : 0.5)));
  const floods = forces.filter(({ f }) => isFlood(f)).map(({ f }) => f);

  // the water line: where water ends below, or air begins above
  const line = mediums.parts?.find((p) => (p.kind === "water" && p.region === "below") || (base.kind === "water" && p.kind !== "water" && p.region === "above"));
  let border = line ? (line.y as number) : undefined;
  const surfaces: WorldSurface[] = (w.surfaces ?? []).map((s) => {
    const q: WorldSurface = { ...s, ...(s.curl !== undefined ? { curl: valueAt(s.curl, t, 0) } : {}), ...(s.breaks ? { breaks: { ...s.breaks, t: s.breaks.t * dur } } : {}) };
    if (s.kind !== "waves" && s.kind !== "breaker") return q;
    if ((!q.from || s.mat === "mud") && border !== undefined) { /* (brown water over land stands as high as the block says now) */ q.from = s.kind === "waves" ? [-1e4, border] : [0, border]; if (s.kind === "waves") q.to = [1e4, border]; }
    // a sea that is pulled away lies lower and calm, until the front brings it back
    const pull = forces.find(({ f }) => f.kind === "pull" && (f.carries?.surface?.id === s.id || f.carries?.medium === "water" || (w.forces ?? []).some((r) => r.id === f.id && r.from === s.id)));
    if (pull && s.kind === "waves") { const y = pull.f.size * 0.4 * pull.k; q.from = [q.from?.[0] ?? -1e4, (q.from?.[1] ?? 0) - y]; q.to = [q.to?.[0] ?? 1e4, (q.to?.[1] ?? 0) - y]; q.A = (q.A ?? 0.3) * (1 - 0.75 * pull.k); }
    return q;
  });
  if (border === undefined && base.kind !== "water") { const s = surfaces.find((q) => q.kind === "waves" && /water|sea|river|lake/i.test(q.mat)); if (s) border = s.from?.[1] ?? 0; }
  // a front may bring a shape with it: it stands in the nose and travels with it
  for (const { f, k } of forces) if (f.carries?.surface?.kind && k > 0) {
    const g = f.carries.surface, way = wayOf(f, sized), from = sourceOf(f.from, sized); if (!way || !from) continue;
    const made: WorldSurface = { mat: "water", grip: 0.2, ...g, id: g.id ?? `${f.id}.surface`, kind: g.kind!, A: (g.A ?? f.size) * soft(0, 0.6, k), dir: way[0] < -0.01 ? -1 : 1, from: [from[0] + way[0] * runOf(f, sec), border ?? 0], ...(g.curl !== undefined ? { curl: valueAt(g.curl, t, 0) } : {}) }; delete made.to; delete made.speed;
    const i = surfaces.findIndex((q) => q.id === made.id); if (i >= 0) surfaces[i] = made; else surfaces.push(made);
  }

  // ── people: where each is, and how he is carried
  const under = (id?: string) => (id ? surfaces.find((s) => s.id === id) : undefined);
  const one = (s: WorldSupport): { at: P3; free: Carried | null } => {
    const on = under(s.on), since = Math.max(0, sec - s.t * dur), p = s.path?.length ? s.path : undefined, h = c.height?.(s.who) ?? 1.7, ks = h / 1.7;
    let at: P3 = p ? pathAt(p, t) : [clamp(0, on?.from && on.to ? Math.min(on.from[0], on.to[0]) : 0, on?.from && on.to ? Math.max(on.from[0], on.to[0]) : 0), 0, 0], normal: P3 | undefined, gone: number | undefined;
    const m0 = roundAbout(mediums, floods, [at[0], at[1] + 0.9, at[2]], sec), rate = rateOf(s, m0), climbs = s.move === "climb", level = !!on?.from && !!on.to && Math.abs(on.to[0] - on.from[0]) >= Math.abs(on.to[1] - on.from[1]) * 0.35;
    if (climbs) { const p0 = p ? pathAt(p, s.t) : at; gone = p ? (on?.kind === "rope" && level ? Math.abs(at[0] - p0[0]) : at[1] - p0[1]) : rate * STRIDE * ks * since; }
    if (on) {
      const hill = on.from ?? [0, 0], top = on.to ?? (on.kind === "wall" ? [hill[0], hill[1] + 6] : hill), upright = on.kind === "wall" || (on.kind === "rope" && !level);
      if (upright) {
        // on a wall or a hanging rope the height says where: `at` is his middle, a hand's length off it
        const rise = top[1] - hill[1], tall = Math.hypot(top[0] - hill[0], rise) || 1, off = (on.kind === "wall" ? OFF.wall : OFF.rope) * ks, u = p ? (at[1] - hill[1]) / (rise || 1) : (rise < 0 ? 1 : 0) + ((0.95 * ks + (gone ?? 0)) / tall) * (rise < 0 ? -1 : 1), q = along(on, u, sec);
        normal = on.kind === "wall" ? normalAt(on, q[0], q[2], sec) : [-(on.dir ?? 1), 0, 0]; at = [q[0] + normal[0] * off, q[1] + normal[1] * off, at[2]];
      } else if (on.kind === "breaker") {
        if (p) { at = [at[0], heightAt(on, at[0], at[2], sec), at[2]]; normal = normalAt(on, at[0], at[2], sec); }
        else { const f = onFace(on, 0.34 + 0.09 * Math.sin(sec * 0.9 + seed), sec); at = f.at; normal = f.n; }
      } else {
        if (climbs && level && !p) at = [Math.min(hill[0], top[0]) + 0.5 + gone!, 0, at[2]];
        else if (!p && on.from && on.to && (s.move === "slide" || s.move === "glide") && on.kind === "slope") { const run = clamp(since / Math.max(0.5, dur * (1 - s.t))); at = along(on, on.from[1] >= on.to[1] ? run : 1 - run, sec); }
        const hx = (s.by === "hands" || (s.by === "feet" && s.move === "still")) && on.kind === "flat" && on.from && on.to ? clamp(at[0], Math.min(on.from[0], on.to[0]), Math.max(on.from[0], on.to[0])) : at[0] /* (whoever hangs is beside the edge, not on it) */, y = heightAt(on, hx, at[2], sec); normal = normalAt(on, hx, at[2], sec);
        at = [at[0], s.by === "hands" ? y - (climbs ? 1.06 : 1.12) * ks : s.by === "medium" || s.by === "none" ? (p ? at[1] : y - 0.35 * ks) : y + (s.by === "belly" || s.by === "back" ? 0.16 * ks : s.by === "knees" || (s.by === "hands+feet" && !climbs) ? 0.46 * ks : 0) + (on.kind === "bounce" ? Math.max(0, bounceAt(on, sec).y) : 0), at[2]];
      }
    } else if (!p && s.by !== "feet" && s.by !== "seat") at = [0, s.by === "belly" || s.by === "back" ? (m0.kind === "water" ? sized.m * 0.5 : 0.16 * ks) : s.by === "knees" || (s.by === "hands+feet" && !climbs) ? 0.46 * ks : s.by === "hands+feet" ? 0.95 * ks + (gone ?? 0) : s.by === "head" ? 0.95 * ks : sized.m * 0.5, 0];
    let m = roundAbout(mediums, floods, [at[0], at[1] + (s.by === "feet" ? 0.9 * ks : 0), at[2]], sec);
    // let go: from there on the medium decides. A path of one point is where it happens
    if (s.by === "none" && (!p || p.length === 1)) {
      const wet = border !== undefined && m.kind !== "water" && at[1] > border, low = m.kind === "water" || m.kind === "vacuum" ? -Infinity : 0.16 * ks, y = at[1] - fallen(m, since);
      if (wet && y < border!) { const hit = whenFallen(m, at[1] - border!), v = fallSpeed(m, hit), u = since - hit; at = [at[0], border! - Math.min(2.4, v * 0.24) * (1 - Math.exp(-u / 0.24)) + 0.35 * soft(0.5, 2, u), at[2]]; m = MEDIUMS.water; }
      else at = [at[0], at[1] > low ? Math.max(low, y) : at[1], at[2]];
    }
    if (!isCarried(s, on, m)) return { at, free: null };
    // a turn nobody gave: the way he goes; and a swimmer points along his path
    let turn: WorldSupport["turn"] = { pitch: valueAt(s.turn.pitch, t, 0), roll: valueAt(s.turn.roll, t, 0), ...(s.turn.yaw !== undefined ? { yaw: valueAt(s.turn.yaw, t, 90) } : {}) };
    if (p && p.length > 1) {
      const e = 0.05, a = pathAt(p, clamp(t - e, p[0].t, p[p.length - 1].t)), b = pathAt(p, clamp(t + e, p[0].t, p[p.length - 1].t)), all = [p[p.length - 1].at[0] - p[0].at[0], p[p.length - 1].at[2] - p[0].at[2]], dx = b[0] - a[0], dz = b[2] - a[2], go = Math.hypot(dx, dz);
      if (turn.yaw === undefined) turn = { ...turn, yaw: go > 0.02 ? (Math.atan2(dx, dz) * 180) / Math.PI : Math.hypot(all[0], all[1]) > 0.02 ? (Math.atan2(all[0], all[1]) * 180) / Math.PI : 90 };
      if (s.by === "medium" && (s.move === "kick" || s.move === "stroke" || s.move === "glide") && (turn.pitch as number) > 45 && (turn.pitch as number) < 135) turn = { ...turn, pitch: (turn.pitch as number) + clamp((Math.atan2(a[1] - b[1], Math.max(0.02, go)) * 180) / Math.PI, -70, 80) * (Math.hypot(go, b[1] - a[1]) > 0.02 ? 0.85 : 0) };
    }
    if (turn.yaw === undefined) turn = { ...turn, yaw: on?.kind === "breaker" ? 90 * (on.dir ?? 1) : 90 };
    const r = carried({ ...s, turn }, m, { t: sec, seed: seed + (hash32(s.who) % 89), talking: c.talking?.(s.who) ?? false, normal, at, h, on, gone });
    return { at: r.at, free: r.free };
  };
  const supports: WorldFull["supports"] = {};
  for (const who of new Set((w.supports ?? []).map((s) => s.who))) {
    const all = w.supports!.filter((s) => s.who === who).sort((a, b) => a.t - b.t); let i = 0; while (i + 1 < all.length && all[i + 1].t * dur <= sec + 1e-9) i++;
    // his first support holds from the start of the shot: nobody is seen before he is held by something
    const s = all[i], now = one(s), before = i > 0 ? all[i - 1] : undefined; let { at, free } = now, passes: { ground?: number } | undefined;
    if (before && (sec - s.t * dur) < 5) {
      const was = one(before); if (was.free || free) {
        // both ends by the middle of the hips; whoever stands does it as the stage has them
        const h = c.height?.(who) ?? 1.7, leg = c.hips?.(who) ?? 0.53 * h, stands = c.stands?.(who) ?? STANDS, end = (q: WorldSupport, r: { at: P3; free: Carried | null }, other: Carried | null): End => {
          const kind = kindOf(q), soles = q.by === "feet" || !r.free, up = soles ? leg * Math.cos(((r.free?.pitch ?? 0) * Math.PI) / 180) : 0;
          return { kind: r.free || kind === "feet" ? kind : "other", hips: [r.at[0], r.at[1] + up, r.at[2]], ground: soles ? leg : kind === "fours" ? 0.46 * (h / 1.7) : kind === "belly" || kind === "back" ? 0.16 * (h / 1.7) : 0, free: r.free ?? { ...stands, ...(c.stands?.(who) ? {} : { yaw: other?.yaw ?? 90 }) } };
        };
        const A = end(before, was, free), B = end(s, now, was.free), since = sec - s.t * dur, whole = passing(A.kind, B.kind, Math.hypot(B.hips[0] - A.hips[0], B.hips[2] - A.hips[2])).sec, room = ((all[i + 1]?.t ?? 1) - s.t) * dur, last = Math.max(0.3, Math.min(whole, room * 0.92));
        if (since < last) { const m = change(A, B, since, last, leg); at = m.hips; free = m.free; passes = m.ground === undefined ? {} : { ground: m.ground }; }
      }
    }
    supports[who] = { s: { ...s, t: s.t * dur, turn: { pitch: valueAt(s.turn.pitch, t, 0), roll: valueAt(s.turn.roll, t, 0), yaw: free?.yaw ?? valueAt(s.turn.yaw, t, 90) }, ...(s.path ? { path: s.path.map((q) => ({ ...q, t: q.t * dur })) } : {}) }, at, free, ...(passes ? { passes } : {}) };
  }

  const said = w.explain?.find((e) => t >= e.t && t < e.t + e.d);
  const layers: Layer[] = (mediums.parts ?? []).map((p) => { const b = p.box, y = p.y as number; return p.region === "box" && b ? { kind: p.kind, x0: Math.min(b[0], b[2]), y0: Math.min(b[1], b[3]), x1: Math.max(b[0], b[2]), y1: Math.max(b[1], b[3]) } : p.region === "below" ? { kind: p.kind, x0: -1e4, y0: -1e4, x1: 1e4, y1: y } : { kind: p.kind, x0: -1e4, y0: y, x1: 1e4, y1: 1e4 }; });
  return { medium: base, ...(border !== undefined ? { border } : {}), surfaces, supports, forces, ...(scale ? { scale } : {}), ...(said ? { explain: { ...said, t: said.t * dur, d: said.d * dur } } : {}), shadow: base.kind !== "vacuum" && base.kind !== "water" && !(border !== undefined && border > 0.6 && !surfaces.some((s) => s.kind === "deck")), sec, layers };
}
