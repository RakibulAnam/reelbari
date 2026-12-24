/**
 * The world in numbers (src/remotion/world) and its plain picture (stage/styles/matter.tsx):
 * waves, falls, fronts and scale against the formulas, worked out here a second time and by another way; hands and feet that hold
 * stand still; joints bend the right way; any frame alone equals the same frame in sequence; a shot 20 % longer keeps every
 * event on its share; and no picture holds a number that is not one.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { FreePose } from "../src/remotion/recipe/build/types";
import { at as at0, type P3 } from "../src/remotion/recipe/math";
import { qualityAt } from "../src/remotion/stage/quality";
import { fromMetres } from "../src/remotion/stage/room";
import { matter, surround } from "../src/remotion/stage/styles/matter";
import * as W from "../src/remotion/world";
import { actingOf } from "../src/remotion/recipe/act";
import { FREE_YAW } from "../src/remotion/recipe/build/marks";
import { solve } from "../src/remotion/recipe/solve";
import { bodyOf } from "../src/remotion/stage/styles/figure/late";
import { recipeFor } from "../src/remotion/stage/styles/figure/where";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { timed, worldOf } from "../src/remotion/stage/carry";
import { contactsFor } from "../src/remotion/stage/contact";
import { SceneTimelineSchema } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";

let n = 0; const bad: string[] = [];
const ok = (v: unknown, what: string) => { n++; if (!v) bad.push(what); };
const near = (a: number, b: number, by: number, what: string) => ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(4)}, wanted ${b.toFixed(4)}`);
const G = 9.81, TAU = Math.PI * 2, still = { pitch: 0 } as const;

// ── falls
const M = W.MEDIUMS, moon = { ...M.thin, g: 1.62 };
near(W.fallen(M.air, 1), 4.9, 0.05, "Earth, 1 s"); near(W.fallen(moon, 1), 0.81, 0.01, "moon, 1 s"); near(W.fallen(M.water, 1), 0.36, 0.01, "sinking, 1 s");
ok(W.fallen(M.vacuum, 5) === 0 && W.fallen(M.air, 0) === 0 && W.fallen(M.air, -1) === 0, "nothing falls in space or before it is let go");
for (const [name, m] of [["air", M.air], ["water", M.water], ["moon", moon]] as const) {
  // the same fall in small steps: dv = g (1 - (v/vt)2) dt
  let v = 0, y = 0; const dt = 1e-4; for (let i = 0; i < 40000; i++) { const a = m.g * (1 - (v / m.vt) ** 2), v2 = v + a * dt; y += ((v + v2) / 2) * dt; v = v2; }
  near(W.fallen(m, 4), y, y * 0.002 + 0.001, `${name}: 4 s against small steps`); near(W.fallSpeed(m, 4), v, v * 0.002, `${name}: speed`);
  near(W.fallen(m, W.whenFallen(m, 2.2)), 2.2, 1e-6, `${name}: whenFallen`);
}
ok(W.fallen({ ...M.water, g: -1 }, 1) < 0, "a cork rises");
{ const a = W.thrown(M.vacuum, [0, 0, 0], [1, 0.5, 0], 3); near(a[0], 3, 1e-9, "in space it keeps its line"); near(a[1], 1.5, 1e-9, "in space it keeps its line, up"); }

// ── waves: against the curve itself (a point goes round; find the one that now stands over x by halving)
const sea: W.WorldSurface = { id: "sea", kind: "waves", mat: "water", grip: 0.2, A: 0.5, L: 9, dir: 1 };
let worst = 0; for (const s of [sea, { ...sea, id: "b", A: 1.6, L: 9, dir: -1 as const }, { ...sea, id: "c", A: 0.1, L: 2, speed: 3 }]) for (let i = 0; i < 60; i++) {
  const x = -12 + i * 0.41, t = i * 0.173, ws = W.wavesOf(s).map((w) => ({ ...w, z: 0 }));
  // z = 0 and no crossing: one dimension only, with the crossing waves laid flat for this test
  const flat = { ...s }, at = (a: number) => ws.reduce((o, w) => { const th = w.k * a * w.x - w.w * t + w.ph; return [o[0] - w.A * w.x * Math.sin(th), o[1] + w.A * Math.cos(th)] as [number, number]; }, [a, 0] as [number, number]);
  let lo = x - 4, hi = x + 4; for (let j = 0; j < 60; j++) { const q = (lo + hi) / 2; if (at(q)[0] < x) lo = q; else hi = q; }
  // the full sea at a point found forwards: walk the water's own circle and ask heightAt where it came out
  const full = W.wavesOf(flat), a = x, b = i * 0.31 - 5, p = full.reduce((o, w) => { const th = w.k * (a * w.x + b * w.z) - w.w * t + w.ph; return [o[0] - w.A * w.x * Math.sin(th), o[1] + w.A * Math.cos(th), o[2] - w.A * w.z * Math.sin(th)] as P3; }, [a, 0, b] as P3);
  worst = Math.max(worst, Math.abs(W.heightAt(flat, p[0], p[2], t) - p[1])); ok(at(lo)[1] <= (s.A ?? 0) + 1e-9, "no higher than A");
}
near(worst, 0, 1e-4, "wave height against the trochoid, metres");
{ const k = TAU / 9, c = Math.sqrt(G / k); let up = -9, down = 9; for (let i = 0; i < 4000; i++) { const y = W.heightAt(sea, i * 0.05, 0, 2); up = Math.max(up, y); down = Math.min(down, y); } ok(up <= 0.5001 && up > 0.4 && down >= -0.5001 && down < -0.36, `crest ${up.toFixed(2)}, trough ${down.toFixed(2)} for A 0.5`);
  near(W.wavesOf(sea)[0].w / W.wavesOf(sea)[0].k, c, 1e-9, "a wave of 9 m runs at the square root of g L / 2 pi"); ok(W.wavesOf({ ...sea, A: 5 }).reduce((q, w) => q + w.A * w.k, 0) <= 0.7801, "never so steep that it would break"); }
const surfaces: W.WorldSurface[] = [sea, { id: "hill", kind: "slope", mat: "snow", grip: 0.1, from: [-6, 5], to: [6, 0] }, { id: "dune", kind: "dunes", mat: "sand", grip: 0.5, A: 2, L: 20 }, { id: "line", kind: "rope", mat: "rope", grip: 0.6, from: [-4, 3], to: [4, 3], A: 0.4 }, { id: "ship", kind: "deck", mat: "planks", grip: 0.6, from: [-5, 1], to: [5, 1], A: 0.4, L: 10 }];
for (const s of surfaces) for (let i = 0; i < 24; i++) { const x = -3.4 + i * 0.29, z = s.kind === "rope" ? 0 : 0.4, t = i * 0.37, e = 1e-3, m = W.normalAt(s, x, z, t); near(Math.hypot(...m), 1, 1e-6, `${s.id}: length of the normal`); near(-m[0] / m[1], (W.heightAt(s, x + e, z, t) - W.heightAt(s, x - e, z, t)) / (2 * e), 0.05, `${s.id}: normal against the slope`); }
near(W.heightAt(surfaces[1], 0, 0, 0), 2.5, 1e-9, "middle of the slope"); near(W.heightAt(surfaces[3], 0, 0, 0), 2.6, 0.03, "the rope sags by A"); near(W.along(surfaces[3], 0, 1)[1], 3, 1e-9, "the rope ends where it is tied");
{ const st: W.WorldSurface = { id: "st", kind: "steps", mat: "tiles", grip: 1, from: [0, 0], to: [3, 1.7] }, ys = new Set(Array.from({ length: 300 }, (_, i) => W.heightAt(st, 0.005 + i * 0.00996, 0, 0).toFixed(3))); ok(ys.size === 10, `10 steps of 17 cm (${ys.size})`); near(W.heightAt(st, 2.99, 0, 0), 1.7, 1e-9, "top step");
  const roof: W.WorldSurface = { id: "r", kind: "flat", mat: "tiles", grip: 0.8, from: [-3, 4], to: [3, 4], edges: "drop" }; ok(W.heightAt(roof, 0, 0, 0) === 4 && W.heightAt(roof, 3.2, 0, 0) < -20 && !W.onSurface(roof, 3.2, 0), "over the edge there is nothing");
  const ice: W.WorldSurface = { id: "i", kind: "flat", mat: "ice", grip: 0, breaks: { t: 2, x: 1, r: 0.8 } }; ok(W.heightAt(ice, 1, 0, 1.9) === 0 && W.heightAt(ice, 1, 0, 3) < -20 && W.heightAt(ice, 2.5, 0, 3) === 0, "ice breaks at its second, only there"); }
// the breaking wave: its crest is A high, it curls over, the face is one line from the trough up
for (const curl of [0, 0.3, 0.6, 1]) for (const dir of [1, -1] as const) {
  const w: W.WorldSurface = { id: "w", kind: "breaker", mat: "water", grip: 0.3, A: 3, dir, curl, from: [1, 0] }, l = W.breakerLine(w, 0, 0), top = Math.max(...l.map((p) => p[1])); near(top, 3, 0.25, `crest at curl ${curl}`);
  const tip = l[W.TIP], over = l.slice(W.TIP + 1, W.FRONT + 1).filter((p) => (p[0] - tip[0]) * dir < -0.05).length; ok(curl < 1 ? true : over > 8 && tip[1] < 2.2, `curl ${curl}: the lip hangs over the face`);
  let was = -9; for (let u = 0.05; u <= 0.6; u += 0.05) { const f = W.onFace(w, u, 0); ok(f.at[1] > was, `curl ${curl}: up the face`); was = f.at[1]; ok(f.n[0] * dir > -0.3 && Math.abs(Math.hypot(...f.n) - 1) < 1e-6, `curl ${curl}: the face looks forward (${f.n[0].toFixed(2)})`); if (u < 0.45) near(W.heightAt(w, f.at[0], 0, 0), f.at[1], 0.08, `curl ${curl} u ${u.toFixed(2)}: feet stand on the face`); }
}

// ── fronts
const front: W.Force = { id: "f", t: 2, d: 6, kind: "flow", from: [-20, 0, 0], shape: "front", speed: 5, size: 4, power: 3 };
near(W.arrive(front, [0, 0, 0]), 6, 1e-9, "20 m at 5 m/s: 4 s after it starts"); near(W.arrive(front, [5, 0, 3]), 7, 1e-9, "a front is a line, not a circle"); ok(W.arrive(front, [15, 0, 0]) === Infinity, "35 m are too far for 6 s");
ok(W.hitAt(front, [0, 0, 0], 5.99) === 0 && W.hitAt(front, [0, 0, 0], 6.01) === 3, "nobody is hit before it is there"); ok(W.floodAt(front, [0, 0, 0], 5.9) === 0 && W.floodAt(front, [0, 0, 0], 6.4) > 0.8 && W.floodAt(front, [0, 0, 0], 8) > W.floodAt(front, [0, 0, 0], 6.4), "the water keeps rising behind the nose"); near(W.floodAt(front, [0, 0, 0], 60), W.floodAt(front, [0, 0, 0], 8), 1e-9, "and it stays when the front has stopped");
{ const b: W.Force = { id: "b", t: 1, d: 0.2, kind: "burst", from: [0, 0, 0], shape: "point", size: 4, power: 3 }; ok(W.arrive(b, [34, 0, 0]) === Infinity, "too far for a blast"); near(W.arrive(b, [10, 0, 0]), 1 + 10 / 340, 1e-9, "a blast runs at the speed of sound"); ok(W.hitAt(b, [2, 0, 0], 1.05) === 3 && W.hitAt(b, [7, 0, 0], 1.05) === 2 && W.hitAt(b, [15, 0, 0], 1.05) === 1 && W.hitAt(b, [2, 0, 0], 3) === 0, "a blast fades with distance and is short");
  ok(W.arrive({ ...front, from: "the tower" }, [0, 0, 0]) === Infinity, "a source nobody has placed reaches nobody"); }

// ── scale
near(W.slowness(27), Math.sqrt(27 / 1.7), 1e-9, "a robot of 27 m"); ok(W.slowness(500) === 4 && W.slowness(1.7) === 1, "at most four times slower"); near(W.zoomAt(1000, 1, 0.5), Math.sqrt(1000), 1e-6, "a zoom counts in tens"); near(W.zoomAt(1e9, 1, 0), 1e4, 1e-3, "four tens in one take"); ok(W.sizeOf("the old fishing boat") === 1.2 && W.sizeOf("Lighthouse") === 30 && W.sizeOf("qwx") === undefined, "true sizes by name");

// ── people that are carried: whole films of one moment after another
const path = (a: P3, b: P3) => [{ t: 0, at: a }, { t: 1, at: b }], cliff: W.WorldSurface = { id: "cliff", kind: "wall", mat: "rock", grip: 1, from: [0.5, 0], to: [0.9, 9], dir: 1 }, ropeH: W.WorldSurface = { id: "rope", kind: "rope", mat: "rope", grip: 1, from: [-3, 3], to: [3, 3] };
const water = { base: M.water, parts: [{ kind: "air" as const, region: "above" as const, y: [{ t: 0, v: 3 }, { t: 1, v: 4 }] }] };
const FILMS: Record<string, W.WorldBlock> = {
  swim: { medium: water, supports: [{ who: "a", t: 0, by: "medium", turn: { pitch: 80 }, move: "kick", path: path([-3, 1, 0], [3, 1.6, 0]) }, { who: "b", t: 0, by: "medium", turn: { pitch: 80 }, move: "stroke", path: path([3, 1, 0], [-3, 2, 0]) }] },
  tread: { surfaces: [sea], supports: [{ who: "a", t: 0, by: "medium", on: "sea", turn: still, move: "still" }] },
  space: { medium: { base: M.vacuum }, supports: [{ who: "a", t: 0, by: "medium", turn: { pitch: 10 }, move: "spin" }, { who: "b", t: 0, by: "medium", turn: still, move: "still" }] },
  sky: { supports: [{ who: "a", t: 0, by: "medium", turn: { pitch: 80 }, move: "still" }, { who: "a", t: 0.5, by: "harness", on: "parachute", turn: still, move: "still" }] },
  flail: { supports: [{ who: "a", t: 0, by: "none", turn: still, move: "still", path: [{ t: 0, at: [0, 6, 0] }] }] },
  dive: { medium: { base: M.air, parts: [{ kind: "water", region: "below", y: 1 }] }, supports: [{ who: "a", t: 0.1, by: "none", turn: { pitch: 170 }, move: "still", path: [{ t: 0.1, at: [0, 5, 0] }] }] },
  climb: { surfaces: [cliff], supports: [{ who: "a", t: 0, by: "hands+feet", on: "cliff", turn: still, move: "climb" }] },
  monkey: { surfaces: [ropeH], supports: [{ who: "a", t: 0, by: "hands", on: "rope", turn: still, move: "climb", path: path([-1.5, 0, 0], [1.5, 0, 0]) }] },
  hang: { surfaces: [ropeH], supports: [{ who: "a", t: 0, by: "hands", on: "rope", turn: still, move: "still", effort: 3 }] },
  surf: { surfaces: [{ id: "w", kind: "breaker", mat: "water", grip: 0.3, A: 3, dir: 1, curl: [{ t: 0, v: 0.2 }, { t: 1, v: 1 }] }], supports: [{ who: "a", t: 0, by: "feet", on: "w", turn: still, move: "glide" }] },
  crawl: { medium: { base: M.air, parts: [{ kind: "smoke", region: "above", y: 1.2 }] }, supports: [{ who: "a", t: 0, by: "knees", turn: { pitch: 82 }, move: "crawl", path: path([-1, 0.46, 0], [1, 0.46, 0]) }, { who: "b", t: 0, by: "belly", turn: { pitch: 85 }, move: "crawl" }, { who: "c", t: 0, by: "hands+feet", turn: { pitch: 78 }, move: "crawl" }] },
  ski: { surfaces: [surfaces[1]], supports: [{ who: "a", t: 0, by: "feet", on: "hill", turn: still, move: "slide" }, { who: "b", t: 0, by: "back", on: "hill", turn: { pitch: -80 }, move: "slide" }] },
  jump: { surfaces: [{ id: "tr", kind: "bounce", mat: "cloth", grip: 1, A: 1.4 }], supports: [{ who: "a", t: 0, by: "feet", on: "tr", turn: still, move: "bounce" }] },
  deck: { surfaces: [surfaces[4]], supports: [{ who: "a", t: 0, by: "feet", on: "ship", turn: still, move: "still" }, { who: "b", t: 0, by: "head", turn: { pitch: 180 }, move: "still" }] },
  flood: { forces: [{ id: "wave", t: 0.2, d: 0.7, kind: "flow", from: "left", shape: "front", speed: 4, size: 3, power: 3, warns: 0.15, carries: { medium: "water", debris: ["plank"] } }], supports: [{ who: "a", t: 0, by: "feet", turn: still, move: "still" }, { who: "a", t: 0.6, by: "medium", turn: { pitch: 20 }, move: "still", path: path([0, 1, 0], [3, 2, 0]) }] },
  fire: { forces: [{ id: "fire", t: 0.1, d: 0.9, kind: "heat", from: [1, 0, -1], shape: "point", size: 1.4, power: 2 }, { id: "bang", t: 0.5, d: 0.1, kind: "burst", from: [-1, 0.4, -2], shape: "point", size: 1.2, power: 3 }, { id: "gale", t: 0, d: 1, kind: "wind", from: "right", shape: "everywhere", size: 5, power: 3 }, { id: "quake", t: 0.3, d: 0.6, kind: "shake", from: "below", shape: "everywhere", size: 5, power: 3, warns: 0.1 }, { id: "wildfire", t: 0, d: 1, kind: "spread", from: [0, 0, -4], shape: "point", size: 3, power: 2 }] },
};
const DUR = 5, FPS = 30, steps = DUR * FPS, say = (v: unknown) => JSON.stringify(v);
const jump = (a: number, b: number) => Math.abs(((((b - a) % 360) + 540) % 360) - 180), limbs = (f: FreePose) => [f.armN, f.armF, f.legN, f.legF];
for (const [name, w] of Object.entries(FILMS)) {
  const seq = Array.from({ length: steps + 1 }, (_, i) => W.worldAt(w, { sec: i / FPS, dur: DUR })), whole = seq.map(say);
  // alone, out of order, from a fresh copy of the block
  for (const i of [149, 3, 77, 40, 111, 0]) ok(say(W.worldAt(JSON.parse(JSON.stringify(w)), { sec: i / FPS, dur: DUR })) === whole[i], `${name}: frame ${i} alone equals the same frame in sequence`);
  ok(whole.every((q) => !/null,null|NaN/.test(q)) && seq.every((q) => Object.values(q.supports).every((s) => s.at.every(Number.isFinite))), `${name}: only numbers`);
  let turn = 0, move = 0, wrong = 0, slips = 0, far = 0; const legs = new Set<string>();
  for (let i = 1; i < seq.length; i++) for (const who of Object.keys(seq[i].supports)) {
    const a = seq[i - 1].supports[who], b = seq[i].supports[who]; /* (hips against hips: standing, `at` is the soles; on the way from one support to the next it is the hips, `passes`) */ const hipsOf = (q: typeof a): readonly number[] => ((q as { passes?: object }).passes || (q.free && q.s.by !== "feet") ? q.at : [q.at[0], q.at[1] + 0.53 * 1.7 * Math.cos(((q.free?.pitch ?? 0) * Math.PI) / 180), q.at[2]]), from = hipsOf(a); move = Math.max(move, Math.hypot(...hipsOf(b).map((v, j) => v - from[j]))); if (!a.free || !b.free) continue;
    limbs(b.free).forEach((l, j) => { const bend = l[1] - l[0]; if (j < 2 ? bend < 3.9 || bend > 142.1 : bend > -2.9 || bend < -135.1) wrong++; turn = Math.max(turn, jump(limbs(a.free!)[j][0], l[0]), jump(limbs(a.free!)[j][1], l[1])); }); turn = Math.max(turn, jump(a.free.pitch, b.free.pitch), jump(a.free.roll, b.free.roll)); legs.add(b.free.legN[0].toFixed(1));
    // what holds stands still: between two frames a hand is either where it was or on its way
    const ra = a.free.reach?.hand, rb = b.free.reach?.hand; if (ra && rb) { const d = ra.map((p, j) => (p && rb[j] ? Math.hypot(...p.map((v, q) => v - rb[j]![q])) : 0)); if (d.filter((v) => v > 0.01).length > 1) slips++; rb.forEach((p) => { if (p) far = Math.max(far, Math.hypot(...p.map((v, q) => v - b.at[q]))); }); }
  }
  ok(wrong === 0, `${name}: ${wrong} elbows or knees bend the wrong way`); ok(turn < 32, `${name}: a limb jumps ${turn.toFixed(0)} degrees in one frame`); ok(move < 0.42, `${name}: a body jumps ${move.toFixed(2)} m in one frame`);
  if (name === "climb" || name === "monkey" || name === "hang") { ok(slips === 0, `${name}: ${slips} frames in which both hands slide`); ok(far > 0.7 && far < 1.25, `${name}: hands within reach (${far.toFixed(2)} m)`); }
  if (["swim", "tread", "space", "climb", "surf", "crawl"].includes(name)) ok(legs.size > 20, `${name}: he is never a poster`);
}
{ const at = (w: W.WorldBlock, sec: number, dur = DUR) => W.worldAt(w, { sec, dur }), c = at(FILMS.climb, 5).supports.a.at[1] - at(FILMS.climb, 0).supports.a.at[1]; ok(c > 0.7, `he gets up the wall (${c.toFixed(2)} m)`);
  near(at(FILMS.dive, 1.2).supports.a.at[1], 5 - (G * 0.49) / 2, 0.03, "0.7 seconds after he let go"); { const y = at(FILMS.dive, 3).supports.a.at[1]; ok(y < 1 && y > -1.6, `the water stops the diver (${y.toFixed(2)} m)`); } near(at(FILMS.tread, 2).supports.a.at[1], W.heightAt(sea, 0, 0, 2) - 0.35, 0.05, "he floats on the wave");
  ok(at(FILMS.flood, 1).supports.a.free === null && at(FILMS.flood, 4).supports.a.free !== null, "he stands until the water carries him"); ok(at(FILMS.space, 1).shadow === false && at(FILMS.surf, 1).shadow === true, "no shadow in space");
  near(at(FILMS.swim, 2.5).border!, 3.5, 1e-9, "the water line follows its keys"); ok(W.mediumAt(water, [0, 3.2, 0], 0).kind === "air" && W.mediumAt(water, [0, 3.2, 0], 1).kind === "water", "and the medium with it"); ok(at(FILMS.crawl, 1).layers[0].kind === "smoke" && at(FILMS.crawl, 1).border === undefined, "smoke is a layer, not a water line");
  const tide: W.WorldBlock = { surfaces: [{ ...sea, from: [-1e4, 1], to: [1e4, 1] }], forces: [{ id: "back", t: 0, d: 0.5, kind: "pull", from: "sea", shape: "everywhere", size: 2, power: 2 }] }; ok(W.heightAt(at(tide, 3).surfaces[0], 0, 0, 3) < 0.45 && W.heightAt(at(tide, 0).surfaces[0], 0, 0, 0) > 0.4, "the sea is pulled away first"); }

// ── a shot that got 20 % longer: every event stays on its share of the words
for (const [name, w] of Object.entries(FILMS)) for (const u of [0.04, 0.12, 0.33, 0.52, 0.71, 0.96]) {
  const a = W.worldAt(w, { sec: u * DUR, dur: DUR }), b = W.worldAt(w, { sec: u * DUR * 1.2, dur: DUR * 1.2 });
  ok(say(a.forces.filter((q) => q.f.kind !== "burst" && q.f.kind !== "shake" && q.f.kind !== "heat").map((q) => q.f.id)) === say(b.forces.filter((q) => q.f.kind !== "burst" && q.f.kind !== "shake" && q.f.kind !== "heat").map((q) => q.f.id)), `${name} at ${u}: the same forces`);
  a.forces.forEach((q) => { const z = b.forces.find((v) => v.f.id === q.f.id); if (z) { near(z.f.t / 1.2, q.f.t, 1e-9, `${name}: ${q.f.id} starts on its share`); near(z.f.d / 1.2, q.f.d, 1e-9, `${name}: ${q.f.id} lasts its share`); near((z.f.warns ?? 0) / 1.2, q.f.warns ?? 0, 1e-9, `${name}: ${q.f.id} warns on its share`); near(z.f.speed ?? 0, q.f.speed ?? 0, 0, "speeds stay m/s"); } });
  ok(a.border === b.border && a.surfaces.every((s, i) => Math.abs(Number(s.curl ?? 0) - Number(b.surfaces[i].curl ?? 0)) < 1e-9), `${name} at ${u}: keys on their share`);
  for (const who of Object.keys(a.supports)) { const s = a.supports[who], z = b.supports[who]; ok(s.s.by === z.s.by && Math.abs(z.s.t / 1.2 - s.s.t) < 1e-9, `${name}: the same support`); if ((w.supports!.find((q) => q.who === who)!.path?.length ?? 0) > 1 && name !== "flood" && name !== "monkey") near(z.at[0], s.at[0], 0.02, `${name} at ${u}: ${who} is at the same place of his path`); }
}

// ── the plain picture, through a lens and through a crop
const lens = (yaw: number) => (p: P3) => { const e = fromMetres([0, 1.8, 9]), a = (yaw * Math.PI) / 180, x = p[0] - e[0], z = -(p[2] - e[2]), u = x * Math.cos(a) - z * Math.sin(a), d = x * Math.sin(a) + z * Math.cos(a); return { x: 540 + (2000 * u) / d, y: 960 - (2000 * (p[1] - e[1])) / d, k: 2000 / d, z: d }; };
let big = 0, slow = 0; const q = qualityAt("flat", 0);
for (const [name, w] of Object.entries(FILMS)) for (const sec of [0.2, 1.4, 2.7, 4.6]) for (const yaw of [0, 35]) {
  const now = W.worldAt(w, { sec, dur: DUR }), t0 = performance.now(), p = (layer: "back" | "mid" | "front") => ({ now, layer, to: lens(yaw), pal: [], q, uid: "x" }), svg = renderToStaticMarkup(createElement("svg", null, surround(p("back")), matter(p("back")), matter(p("mid")), matter(p("front")))); slow = Math.max(slow, performance.now() - t0);
  ok(!/NaN|undefined|Infinity/.test(svg), `${name} ${sec}s yaw ${yaw}: a number that is not one`); big = Math.max(big, svg.length); ok(!/<filter|<mask|mix-blend/.test(svg), `${name}: no filter, mask or blend`);
  if (["swim", "tread", "space", "surf", "fire", "sky", "crawl", "dive"].includes(name)) ok(svg.length > 900, `${name} ${sec}s: something is drawn`);
}
ok(big < 90_000, `a picture's matter is ${(big / 1024).toFixed(0)} KB of shapes`);
ok(matter({ now: W.worldAt({}, { sec: 1, dur: 3 }), layer: "back", to: lens(0), pal: [], q, uid: "x" }) === null, "an empty world draws nothing");

// ── the people of a whole reel, as every style gets them: hands and feet are where they hold, each water is there once
let miss = 0, held = 0;
{ const cast = (id: string, build: string) => ({ id, name: id, look: { sex: "m", age: "adult", build } });
  const reel = (world: unknown, template = "halftoneComic", more: object = {}) => ({ template, gen: 2, fps: 30, width: 1080, height: 1920, characters: [cast("a", "average")], scenes: [{ id: "s", text: "x", durationInFrames: 150 }], staging: { sets: [{ id: "x", place: "outdoor", pieces: [] }], shots: [{ set: 0, cam: [{ t: 0, size: "wide" }], actors: { a: [{ t: 0, at: "@540,1610", pose: "stand", face: 1 }] }, world, ...more }] } }) as unknown as Parameters<typeof shotFrame>[0];
  const still0 = { pitch: 0 }, films: Record<string, W.WorldBlock> = {
    climber: { surfaces: [{ id: "rock", kind: "wall", mat: "rock", grip: 0.8, from: [0.6, 0], to: [0.6, 9] }], supports: [{ who: "a", t: 0, by: "hands+feet", on: "rock", turn: still0, move: "climb" }] },
    surfer: { surfaces: [{ id: "w", kind: "breaker", mat: "water", grip: 0.3, A: 3, dir: 1, curl: [{ t: 0, v: 0.2 }, { t: 1, v: 1 }] }], supports: [{ who: "a", t: 0, by: "feet", on: "w", turn: still0, move: "glide" }] },
  } as Record<string, W.WorldBlock>;
  for (const [name, w] of Object.entries(films)) for (let f = 24; f < 150; f += 7) {
    const t = reel(w), a = shotFrame(t, t.scenes[0], 0, f, 150, 0, 1).pl.actors[0] as Parameters<typeof actingOf>[0] & { carried?: { at: P3 } }; ok(!!a.carried, `${name}: the world carries him`); if (!a.carried) break;
    const b = bodyOf(recipeFor(t, "a")!), act = actingOf(a, b), fr = act.free as (FreePose & { heading?: number }) | undefined, q = solve(b, act, f / 30); ok(!!fr?.reach, `${name}: he has a hold`); if (!fr?.reach) break;
    const h = (-(fr.heading ?? FREE_YAW) * Math.PI) / 180, body = (p: P3): P3 => [p[0] * Math.cos(h) + p[2] * Math.sin(h), p[1], -p[0] * Math.sin(h) + p[2] * Math.cos(h)];
    for (const [use, list] of [["arm", fr.reach.hand], ["leg", fr.reach.foot]] as const) for (const l of q.limbs.filter((v) => v.limb.use === use)) { const to = list?.[l.limb.side < 0 ? 0 : 1]; if (!to) continue; const wall = use === "leg" && !!fr.reach.into, /* (feet on a wall push with the ball of the foot: the ankle stays off it) */ bone = q.bones[`${l.limb.id}.e`], e = wall ? at0(bone, [0, 0, l.limb.end * 1.45]) : l.points[l.points.length - 1], p = body(to), far = Math.hypot(e[0] - p[0], e[1] - p[1], e[2] - p[2]), own = wall ? 0 : use === "leg" ? l.limb.stand[1] : b.marks[l.limb.side < 0 ? "palmR" : "palmL"]?.at[1] ?? l.limb.end * 0.85, gap = Math.abs(far - Math.abs(own)) / b.H; held++; miss = Math.max(miss, gap); ok(gap <= 0.03, `${name}: a ${use === "arm" ? "hand" : "foot"} is ${(gap * 100).toFixed(1)} % of his height off its hold`); }
  }
  // each water once
  const wave = { id: "w", kind: "breaker", mat: "water", grip: 0.3, A: 3, dir: 1 } as const, front = { id: "f", t: 0.1, d: 0.9, kind: "flow", from: "left", shape: "front", size: 4, power: 3, speed: 9 } as const;
  ok((worldOf({ world: { surfaces: [wave], forces: [front] } } as never)?.forces ?? []).length === 0, "a wave that stands there is not also a front that comes");
  const land = worldOf({ world: { surfaces: [{ id: "sea", kind: "waves", mat: "water", grip: 0.2, A: 0.5, L: 6 }], forces: [front], place: { shell: "open", ground: "asphalt" } } } as never); ok(!land?.surfaces?.some((v) => v.kind === "waves") && land?.forces?.length === 1, "a front that comes over a street finds a street");
  const brings = worldOf({ world: { forces: [{ ...front, carries: { medium: "water", surface: { kind: "waves", mat: "water", A: 0.8, L: 10 } } }] } } as never)!; ok(W.worldAt(brings, { sec: 2, dur: 5 }).surfaces.length === 0 && brings.forces!.length === 1, "the waves a front carries do not lie on the street before it is there");
  // what breaks breaks when it gets there; what no force reaches stays as it was written
  const evs = [{ kind: "collapse", on: "hut", t: 0.02, d: 0.3 }, { kind: "grow", on: "seed", t: 0.4, d: 0.3 }] as never, at = (id: string): P3 | null => (id === "hut" ? [2, 0, 0] : null), late = timed(evs, { forces: [front] } as never, 5, at)!; ok(late[0].t > 0.1 && late[0].t < 0.95 && Math.abs(late[0].t * 5 - W.arrive(W.inSeconds(front as never, 5), [2, 0, 0])) < 1e-9 && late[1].t === 0.4, `the hut falls when the wave is there (${late[0].t.toFixed(2)})`); ok(timed(evs, {}, 5, at) === evs, "without a force every event stays");
  // and it is heard when it is seen: the sound bus and the picture have one time for the fall, and a wave that comes later makes both later
  { const reel = (t: number) => SceneTimelineSchema.parse({ title: "x", template: "halftoneComic", gen: 2, language: "en", theme: {}, fps: 30, characters: [{ id: "a", name: "A", gender: "male", age: "adult" }], scenes: [{ id: "s1", headline: "x", voiceover: "The water comes down the street.", durationSec: 5 }],
      staging: { sets: [{ place: "outdoor", light: "day", wall: "#f3e6c8", floor: "#a9a39a", backdrop: "city", pieces: [{ id: "hut1", kind: "hut", x: 70 }] }], shots: [{ set: 0, actors: { a: [{ t: 0, at: "center", pose: "stand" }] }, say: null, cam: [{ t: 0, focus: null, size: "wide" }], events: [{ kind: "collapse", on: "hut1", t: 0.02, d: 0.3 }], world: { forces: [{ ...front, t }] } }] } });
    const hear = (t: number) => { const q = reel(t), len = computeTimelineMeta(q, null).sceneFrames[0], pl = shotFrame(q, q.scenes[0], 0, 0, len, 0, 1).pl, ev = (pl.shot.events as { t: number; d: number }[])[0], c = contactsFor(null, q).filter((x) => x.source === "set"); return { from: ev.t * len, to: (ev.t + ev.d) * len, c: c.map((x) => x.f) }; };
    const early = hear(0.1), later = hear(0.4); for (const h of [early, later]) ok(h.c.length > 0 && h.c.every((x) => x >= h.from - 1 && x <= h.to + 12), `the fall is heard while it falls (${h.c.join()} in ${h.from.toFixed(0)}-${h.to.toFixed(0)})`); ok(later.c[0] - early.c[0] > 20, "a later wave, a later bang"); }
  const quake = reel({ forces: [{ id: "q", t: 0.1, d: 0.8, kind: "shake", from: "below", shape: "everywhere", size: 1, power: 3 }] }), sh = Array.from({ length: 150 }, (_, f) => shotFrame(quake, quake.scenes[0], 0, f, 150, 0, 1).pl.shake ?? 0); ok(sh.slice(0, 14).every((v) => !v) && Math.max(...sh.map(Math.abs)) > 0.4, "the ground shakes when the force does, not before");
}

if (bad.length) { console.error(`check:world FAILED ${bad.length} of ${n}\n${[...new Set(bad)].slice(0, 40).join("\n")}`); process.exit(1); }
console.log(`check:world OK: ${n} tests; ${held} holds, the worst ${(miss * 100).toFixed(1)} % of a body off; wave error ${(worst * 1000).toFixed(3)} mm; largest picture ${(big / 1024).toFixed(0)} KB, slowest ${slow.toFixed(0)} ms`);
