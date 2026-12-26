import type { SceneTimeline } from "../../../remotion/schema";
import type { Shot, ShotCue } from "../../../remotion/stage/types";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import type { Rec, SceneMust, Told } from "../types";
import { isMob, teamOf } from "./spots";

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
type Scene = SceneTimeline["scenes"][number];

/** when each word of a scene is said, in seconds of the scene: as recorded, or as it will be about (the same sum as shots/clock.ts wordStarts) */
export function startsOf(sc: Pick<Scene, "words" | "voiceover">, sec: number): number[] {
  const n = sc.voiceover.trim().split(/\s+/).filter(Boolean), said = sc.words?.filter((w) => Number.isFinite(w.start)); if (said?.length && said.length >= n.length) return said.map((w) => w.start);
  const long = Math.min(Math.max(0.6, sec - 0.5), Math.max(1, n.length * 0.42)), all = n.reduce((a, w) => a + w.length + 2, 0); let at = 0;
  return n.map((w) => { const s = 0.08 + (long * at) / all; at += w.length + 2; return s; });
}

/** Bends a time of the shot: through each cue's old and new share, straight in between. */
export function bend(cues: readonly ShotCue[], now: readonly number[]): (t: number) => number {
  const p: [number, number][] = [[0, 0]]; cues.forEach((c, k) => { const [x, y] = p.at(-1)!; if (c.t > x + 1e-4 && c.t < 1 - 1e-4) p.push([c.t, Math.min(0.999, Math.max(y + 1e-3, now[k]))]); }); p.push([1, 1]);
  return (t) => { if (t <= 0) return t; if (t >= 1) return t; let k = 1; while (p[k][0] < t) k++; const [a, b] = [p[k - 1], p[k]]; return a[1] + ((t - a[0]) / Math.max(1e-9, b[0] - a[0])) * (b[1] - a[1]); };
}

/** the fields of a shot whose `t` is a share of it. The camera's keys are not among them: the planner has cues of its own */
const TIMED = ["actions", "setKeys", "fx", "vfx", "wears", "lights", "lays", "steps", "binds", "shades", "glass", "events", "writes", "paints", "cloth", "curves"] as const;
type O = Record<string, unknown>;
const bent = (v: unknown, f: (t: number) => number): unknown => {
  if (Array.isArray(v)) return v.map((x) => bent(x, f)); if (!v || typeof v !== "object") return v;
  const o = v as O, out: O = { ...o }, t = typeof o.t === "number" ? o.t : undefined; if (t !== undefined) { out.t = r5(f(t)); if (typeof o.d === "number") out.d = r5(Math.max(0, f(Math.min(1, t + o.d)) - f(t)) + /* (what goes on past the end goes on past it: nobody is set down there) */ Math.max(0, t + o.d - 1)); if (typeof o.warns === "number") out.warns = r5(Math.max(0, f(t) - f(Math.max(0, t - o.warns)))); }
  for (const k of ["keys", "path", "level", "does"]) if (Array.isArray(o[k]) && (o[k] as unknown[]).some((x) => x && typeof x === "object" && typeof (x as O).t === "number")) out[k] = bent(o[k], f);
  return out;
};

/**
 * Every deed of the shot back on its word, once the voice is there: `sec` is the length of the scene now. Whoever retimes
 * the cuts calls it first (shots/retime.ts). The shot is not changed; twice is the same as once.
 */
export function warp(sh: Shot, sc: Pick<Scene, "words" | "voiceover">, sec: number): Shot {
  const cues = [...(sh.cues ?? [])].sort((a, b) => a.t - b.t); if (!cues.length || !(sec > 0)) return sh;
  const w = startsOf(sc, sec), now = cues.map((c) => (c.word === undefined || w[c.word] === undefined ? c.t : Math.max(0, Math.min(0.995, (w[c.word] + (c.dt ?? 0)) / sec)))); if (cues.every((c, k) => Math.abs(c.t - now[k]) < 2e-5)) return sh;
  const f = bend(cues, now), out = { ...sh } as Shot & O;
  for (const k of TIMED) if (Array.isArray(sh[k])) out[k] = bent(sh[k], f) as never;
  if (sh.actors) out.actors = Object.fromEntries(Object.entries(sh.actors).map(([who, l]) => [who, bent(l, f)])) as Shot["actors"];
  if (sh.shakes) out.shakes = sh.shakes.map((t) => r5(f(t)));
  if (sh.water) out.water = bent(sh.water, f) as Shot["water"];
  if (sh.combat) out.combat = bent(sh.combat, f) as Shot["combat"];
  if (sh.setMotion) out.setMotion = bent(sh.setMotion, f) as Shot["setMotion"];
  if (sh.world) out.world = Object.fromEntries(Object.entries(sh.world).map(([k, v]) => [k, Array.isArray(v) ? bent(v, f) : v && typeof v === "object" ? bent(v, f) : v])) as Shot["world"];
  out.cues = cues.map((c, k) => ({ ...c, t: r5(p2(now, cues, k)), ...(c.a !== undefined ? { a: r5(f(c.a)) } : {}), ...(c.b !== undefined ? { b: r5(f(c.b)) } : {}) }));
  return out;
}
/** the new share of a cue, as `bend` gives it (two cues on one word stay in order) */
const p2 = (now: readonly number[], cues: readonly ShotCue[], k: number) => bend(cues, now)(cues[k].t);

/** what the camera must show, per scene, on that scene's clock. People of a group are asked for one by one; whoever is only words is nobody's picture */
export function mustsOn(told: Told, t: SceneTimeline, rec: Rec): SceneMust[][] {
  const C = clockOf(t, rec), out: SceneMust[][] = t.scenes.map(() => []);
  for (const m of told.see) {
    // (where somebody is, and what lies there, holds for every scene it lasts in)
    if (/ (?:is at |lies$)/.test(m.what)) { const p = C.at(m.a).scene, q = Math.max(p, m.b.s === m.a.s ? p : C.at(m.b).scene); for (let i = p; i <= q && i < out.length; i++) out[i].push({ scene: i, t0: 0, t1: 1, at: i === p ? r5(C.at(m.a).u) : 0, who: m.who.flatMap((w) => teamOf(w, rec) ?? [w]), things: m.things, what: m.what, strict: false }); continue; }
    const a = C.at(m.a), b = C.at(m.b), here = rec.beats.find((x) => x.s === m.a.s)?.place, // (when a crowd does it, the picture is of everybody there)
      who = m.who.flatMap((w) => (isMob(w, rec) ? rec.cast.filter((c) => !isMob(c.id, rec) && ((v) => v && v.pose !== "gone" && v.place === here)(nowOf(told.is[c.id], m.a))).map((c) => c.id) : [w])).flatMap((w) => teamOf(w, rec) ?? [w]); /* (a thing that falls by itself is seen beside somebody who is there: a picture of nobody is not looked for) */ if (!who.length && m.things?.length && m.deed !== undefined && /^(?:fall|drop|break)$/.test(told.deeds[m.deed]?.do ?? "")) { const near = rec.cast.find((c) => !isMob(c.id, rec) && !c.living && ((v) => v && v.pose !== "gone" && v.place === here)(nowOf(told.is[c.id], m.a))); if (near) who.push(...(teamOf(near.id, rec)?.slice(0, 1) ?? [near.id])); } if (!who.length || !out[a.scene]) continue; const sec = C.sec(a.scene), end = b.scene > a.scene ? 1 : b.u;
    if (m.says) { const w = startsOf(t.scenes[a.scene], sec), n = w.length; if (n) out[a.scene].push({ scene: a.scene, t0: r5(w[0] / sec), t1: r5(Math.min(1, (w[n - 1] + 0.4) / sec)), who, what: m.what, strict: true, says: true }); continue; }
    out[a.scene].push({ scene: a.scene, t0: r5(Math.max(0, a.u - 0.35 / sec)), t1: r5(Math.min(1, Math.max(end, a.u + 0.8 / sec))), at: r5(a.u), who, ...(m.things?.length ? { things: m.things } : {}), what: m.what, strict: m.strict, ...(m.deed !== undefined ? { deed: m.deed } : {}), ...(C.word(m.a) ? { word: C.word(m.a)!.word } : {}) });
  }
  // (a sentence in which nobody does anything is about what it names: "A sandwich.", "The cow does not move.")
  for (const s of rec.sentences) { if (s.says || told.see.some((m) => m.s === s.n && m.deed !== undefined)) continue; const place = rec.beats.find((b) => b.s === s.n)?.place, said = s.text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u), n = said.length, named = [...rec.cast.filter((c) => ((v) => v && v.pose !== "gone" && v.place === place)(nowOf(told.is[c.id], { s: s.n, k: 0.5 }))).map((c) => c.id), ...Object.keys(rec.things).filter((x) => rec.things[x] !== "gone")].map((id) => ({ id, k: said.findIndex((w) => w.replace(/s$/, "") === id.split("-").pop()!.replace(/s$/, "")) })).filter((q) => q.k >= 0).sort((p, q) => p.k - q.k)[0]; if (!named) continue;
    const a = C.at({ s: s.n, k: 0 }), b = C.at({ s: s.n, k: 0.999 }), one = rec.cast.some((c) => c.id === named.id), h = nowOf(told.holds.filter((q) => q.v.thing === named.id), { s: s.n, k: 0.5 }); if (out[a.scene]) out[a.scene].push({ scene: a.scene, t0: r5(a.u), t1: r5(b.scene > a.scene ? 1 : b.u), at: r5(Math.min(1, a.u + named.k / n * (b.u - a.u))), who: one ? teamOf(named.id, rec) ?? [named.id] : h ? [h.who] : [], ...(one ? {} : { things: [named.id] }), what: one || h ? `${named.id} is told` : `${named.id} lies`, strict: one || !!h }); }
  // (three who laugh at one word are one picture of three)
  return out.map((l) => l.reduce((a: SceneMust[], m) => { const p = / (?:is at |lies$)/.test(m.what) ? undefined : a.find((x) => !x.says && !m.says && !/ (?:is at |lies$)/.test(x.what) && x.at !== undefined && m.at !== undefined && Math.abs(x.at - m.at) < 0.012); if (p) { p.who = [...new Set([...p.who, ...m.who])]; p.what += `, ${m.what}`; p.t1 = Math.max(p.t1, m.t1); p.strict ||= m.strict; } else a.push({ ...m }); return a; }, []));
}
