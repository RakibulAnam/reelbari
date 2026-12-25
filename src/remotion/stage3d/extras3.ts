import * as THREE from "three";
import { herdAt, swarmAt } from "../creature";
import { crowdAt, planCrowd, readCrowds, type CrowdPlan, type MemberNow } from "../crowd/plan";
import { BODY } from "../crowd/pools";
import { mix } from "../place/light";
import { acting, bodyOf, fieldsRecipe, solve, viewOf, type Acting, type Post, type Recipe } from "../recipe";
import { FLOOR, W } from "../stage/catalog";
import { actorBoxes, crowdContacts } from "../stage/phase2";
import type { ShotFrame } from "../stage/shotframe";
import { pathAt } from "../stage/travel";
import { floatAt, raised, type FloatInput, type WaterRegion } from "../stage/waterplan";
import { Bench, Px } from "./cast3";
import type { Hour3, Look3 } from "./look3";
import type { Figure3 } from "./body3";
import { rollWheels, vehicleForm } from "./rides3";
import { at, depthAt, pxAt, stand } from "./space3";

/** Everything of a shot that is neither its set nor its cast: crowds, water, flocks and herds, things on a path, the star of an impact. */
export type Extras = {
  sf: ShotFrame; look: Look3; hour: Hour3; fps: number; dur: number; frame: number;
  /** the comic layer draws the hits of this shot (stage/comic.tsx) */ comic: boolean;
  form: (key: string, make: () => THREE.Object3D) => THREE.Object3D; add: (o: THREE.Object3D) => void;
  figure: (who: string, recipe: Recipe, /** where they stand and how high they are, in the scene */ at?: readonly [number, number, number], high?: number) => { fig: Figure3; outer: THREE.Group; inner: THREE.Group };
};
export function extras3(x: Extras): void {
  const { shot } = x.sf.pl; crowds(x); if (x.sf.p2.regions.length && !x.sf.p2.travel) x.sf.p2.regions.forEach((r, i) => water(x, r, i));
  if (shot.swarms?.length) shot.swarms.slice(0, 2).forEach((s, n) => swarm(x, s as never, n)); if (shot.herds?.length) shot.herds.slice(0, 2).forEach((h, n) => herd(x, h as never, n));
  (shot.paths ?? []).forEach((p, i) => { const q = pathAt(p, x.sf.pl.shotT, x.sf.p2.sec, x.sf.pl.seed), o = x.form(`pp|${p.prop}`, () => pathForm(x.look, p.prop)); if (["rickshaw", "cycle", "car", "bus"].includes(p.prop)) rollWheels(o, (q.u * Math.abs(p.to.x - p.from.x)) / 0.42); stand(o, q.x, q.y, p.prop === "kite" || p.prop === "bird" ? 33 : depthAt(Math.max(FLOOR + 60, Math.min(p.from.y, p.to.y, 1700))), q.scale * (["rickshaw", "cycle", "car", "bus"].includes(p.prop) ? 0.42 : 1)); o.scale.x *= q.face; o.rotation.z = (-q.rot * Math.PI) / 180; x.add(o); void i; });
  weather(x);
  if (!x.comic) x.sf.pl.act.bursts.forEach((b, i) => { const o = x.form(`burst`, () => star(x.look)), k = (0.55 + b.age * 0.11) * (b.age > 6 ? Math.max(0.05, (9 - b.age) / 3) : 1); stand(o, b.x, b.y, 24, k); o.rotation.z = i * 0.7 + b.age * 0.05; x.add(o); });
}
/** the moment of impact: a spiky star of two colours of clay */
function star(look: Look3) { const b = new Bench(look), m = b.on(); for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, l = i % 2 ? 1.05 : 1.5; m.cone(0.3, l, i % 2 ? "#f2742c" : "#ffd23c", 0, 0, i % 2 ? 0.05 : 0, { rz: a }); } m.ball(0.62, "#ffd23c", 0, 0, 0.1, { sz: 0.5 }); m.ball(0.34, "#fff4cf", 0, 0, 0.36, { sz: 0.4 }); return b.build({ seed: 4, shadow: false }); }

// ───────────── rain and snow: strings and beads of clay between the camera and the people ─────────────
function weather(x: Extras) {
  const kind = x.sf.pl.shot.weather; if (kind !== "rain" && kind !== "storm" && kind !== "snow") return; if (x.sf.p2.place && !x.sf.p2.place.outdoor) return;
  const own = x.look.own?.has("rain"), k = x.sf.pl.shot.weather ? x.sf.pl.weatherIntensity ?? 1 : 1, tall = 16, snow = kind === "snow", steps = Math.max(1, Math.round(3 * k)), t = (x.frame / x.fps) * (snow ? 1.3 : 19);
  if (!own) for (let s = 0; s < steps; s++) for (const up of [0, 1]) {
    const o = x.form(`rain|${kind}|${s}`, () => { const b = new Bench(x.look), R = (n: number) => { const v = Math.sin(n * 127.1 + s * 311.7) * 43758.5; return v - Math.floor(v); }; for (let i = 0; i < 22; i++) { const X = (R(i) - 0.5) * 13, Y = R(i + 50) * tall, Z = (R(i + 90) - 0.5) * 6; if (snow) b.on().ball(0.06 + R(i + 9) * 0.07, "#fbfdff", X, Y, Z); else b.on().stick([X, Y, Z], [X - 0.14, Y - 0.5 - R(i + 9) * 0.4, Z], 0.03, i % 3 ? "#9fd0f0" : "#d4ecfa"); } return b.build({ kind: "small", size: 0.5, shadow: false }); });
    const off = ((t * (1 + s * 0.13) + s * 5.3) % tall + tall) % tall; o.position.set(snow ? Math.sin(t * 0.8 + s) * 0.4 : off * 0.24 - 2, 2 - off + (up ? tall : 0), -25); x.add(o);
  }
  if (kind === "storm") { const c = (x.frame + 40) % 76, n = Math.floor((x.frame + 40) / 76); if (c < 7) { const o = x.form(`bolt|${n % 3}`, () => { const p = new Px(x.look, 0); p.b.on("glow"); const z = [[0, -700], [70, -500], [-10, -470], [90, -230], [10, -210], [60, 0]]; p.roll(z.slice(), 15, "#fff2b0", "glow"); return p.build(1); }); stand(o, 200 + ((n * 317) % 680), 860, 90); x.add(o); } }
}

// ───────────── crowds ─────────────
const plans = new WeakMap<object, { k: string; plans: CrowdPlan[] }>();
const POST: Record<string, Post> = { sit_ground: "ground", sitg_cheer: "ground", sit_edge: "sit", site_cheer: "sit", row: "sit", squat: "ground", kneel: "ground" };
const who = new Map<string, Recipe>();
/** somebody in a crowd: their body type, clothes and colours as a recipe of their own, so a crowd is people too */
function memberRecipe(m: MemberNow["m"]): Recipe {
  const c = (k: string, d: string) => { const v = m.vars?.[`--${k}`]; return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : d; }, k = `${m.body}|${Object.values(m.outfit).join()}|${m.i % 12}|${c("top", "")}`, had = who.get(k); if (had) return had;
  const women = m.body.startsWith("woman"), top = m.outfit.top;
  const r = fieldsRecipe({ id: `crowd${k}`, kind: "person", gender: women ? "female" : "male", age: m.body === "child" ? "child" : m.body === "elder" ? "old" : "adult", hair: { short: "short", long: "long", bun: "bun", cover: "hijab", bald: "bald", plait: "long" }[m.outfit.head] ?? "short", hairColor: c("hair", "#1d1414"), skin: c("skin", "#b97c55"), top: { sari: "saree", vest: "tshirt", tee: "tshirt", frock: "dress", robe: "panjabi" }[top as string] ?? top, topColor: c("top", "#3f6fb5"), bottom: { trousers: "pants", pyjama: "pants" }[m.outfit.bottom as string] ?? m.outfit.bottom, bottomColor: c("bot", "#3b3f52"), build: m.body === "broad" || m.body === "woman2" ? "stout" : m.body === "slim" || m.body === "tall" ? "slim" : null, extras: m.outfit.extra === "bag" ? ["bag"] : m.outfit.extra === "gamchha" || m.outfit.extra === "orna" ? ["scarf"] : [] } as never, m.i);
  if (who.size > 200) who.clear(); who.set(k, r); return r;
}
function crowds(x: Extras) {
  // (crowds in metres stand in for these: sports/scene3.ts)
  if ((x.sf.pl.shot as { world?: { formations?: unknown[] } }).world?.formations?.length) return;
  const { pl, p2 } = x.sf, { shot, layout } = pl; if (!shot.crowds?.length) return;
  const key = `${pl.seed}|${x.dur}`; let had = plans.get(shot.crowds); if (!had || had.k !== key) { const ctx = { layout, seed: pl.seed >>> 0, fps: x.fps, dur: x.dur, avoid: actorBoxes(pl.actors, layout.spots), pointOf: (id: string) => { const a = pl.actors.find((q) => q.who === id), m = layout.marks[id]; return a ? { x: a.x, y: a.y } : m ?? null; }, surfaces: shot.surfaces, backdrop: pl.plan.backdrop }; try { had = { k: key, plans: readCrowds({ crowds: shot.crowds }).slice(0, 2).map((c) => planCrowd(c, ctx as never)) }; } catch { had = { k: key, plans: [] }; } plans.set(shot.crowds, had); }
  const all = had.plans.flatMap((p) => crowdAt(p, x.frame, { fps: x.fps, dur: x.dur, contacts: crowdContacts(pl) as never }).filter((n) => n.alpha > 0.4 && n.x > -160 && n.x < W + 160).map((n) => ({ n, id: `${p.id}.${n.m.i}`, aboard: p.carrier })));
  // people behind the front row are half hidden anyway: past sixty the furthest are left out, always the same ones
  const vis = all.length > 60 ? [...all].sort((a, b) => b.n.sortZ - a.n.sortZ || a.n.m.i - b.n.m.i).slice(0, 60) : all, fine = x.sf.p2.place?.outdoor !== false;
  for (const { n, id } of vis) {
    const m = n.m, row = n.sortZ, d = Math.min(fine ? 58 : 37.2, depthAt(Math.max(FLOOR + 6, row)));
    if (m.vehicle) { const o = x.form(`ve|${m.vehicle}|${m.i % 4}`, () => vehicleForm(x.look, m.vehicle!, (m.i % 4) / 4)); rollWheels(o, n.x * n.face); stand(o, n.x, n.y, d, n.unit * 0.34); o.scale.x *= n.face; x.add(o); continue; }
    const p = at(n.x, n.y, d), high = BODY[m.body].h * n.unit * 1.02, r = memberRecipe(m), a = x.figure(`crowd${id}`, r, p, high * pxAt(d)), body = bodyOf(r), px = high / Math.max(0.3, body.H), post: Post = POST[n.pose] ?? "stand", act: Acting = acting((n.pose === "panic" ? "scared" : /cheer/.test(n.pose) ? "cheer" : "idle") as never, post, { mood: (/cheer/.test(n.pose) ? "happy" : n.pose === "panic" ? "scared" : "neutral") as never, blink: (x.frame + m.i * 17) % 91 < 4, ...(post === "sit" ? { seat: 0.2 } : {}), ...(n.pose === "walk" ? { walk: { dist: (n.x * n.face) / px, k: 1 } } : {}) });
    const f = solve(body, act, x.frame / x.fps + m.phase * 9), v = viewOf(f); a.fig.pose(f); a.inner.rotation.set(((v.pitch ?? 0) * Math.PI) / 180, m.back ? Math.PI - 0.5 : (v.yaw * Math.PI) / 180, 0);
    const k = px * pxAt(d); a.outer.position.set(p[0], p[1], p[2]); a.outer.scale.set(k * n.face, k, k); a.outer.rotation.set(0, 0, (-n.rot * Math.PI) / 180); x.add(a.outer);
    // the face is painted by whoever gave the figure: its own `set`
    (a as unknown as { face?: { set: (f: unknown) => void } }).face?.set(f);
  }
  void p2;
}

// ───────────── water ─────────────
function water(x: Extras, r: WaterRegion, n: number) {
  const g = x.sf.pl.g, up = raised(r), d0 = Math.min(up ? 37.6 : 58, depthAt(Math.max(FLOOR - 60, r.y0))), d1 = Math.max(19, depthAt(r.y1 + (r.y1 > 1800 ? 200 : 0))), mid = (d0 + d1) / 2, wide = r.x1 - r.x0 > 1000 ? 26 : Math.round((r.x1 - r.x0) * pxAt(mid) * 10) / 10, cx = wide > 25 ? 0 : at((r.x0 + r.x1) / 2, 0, mid)[0], tall = up ? Math.round(r.level * 1000 * pxAt(30) * 86) / 100 : 0.07, col = mix(r.palette.top, r.palette.deep, 0.35), dark = x.hour.dark;
  const o = x.form(`wt|${r.id}|${n}|${wide.toFixed(1)}|${tall.toFixed(2)}|${dark > 0.5}`, () => {
    const b = new Bench(x.look), deep = d0 - d1; if (r.place === "pool" || (wide < 25 && !r.container)) { b.on("water").ball(1, col, 0, tall * 0.4, 0, { sx: wide / 2, sy: tall, sz: deep / 2 }); b.on().add(x.look.shapes.ring(1, 0.09), "#a87848", 0, 0.02, 0, { rx: Math.PI / 2, sx: wide / 2, sy: deep / 2, sz: 1.4 }); }
    else b.on("water").add(new THREE.BoxGeometry(wide, tall + 0.4, deep, 30, 1, 26), col, 0, tall / 2 - 0.2, 0);
    return b.build({ size: 1.2, seed: 5 + n, shadow: false });
  });
  o.position.set(cx, 0, -mid); x.add(o);
  // rolls of foam that come and go across it, by the hand's beat
  for (let i = 0; i < 9; i++) { const u = ((g / 90 + i * 0.37 + r.phase) % 1 + 1) % 1, w = x.form(`wf|${r.palette.foam}`, () => { const b = new Bench(x.look); b.on().ball(0.7, mix(col, r.palette.foam, 0.6), 0, 0, 0, { sy: 0.07, sz: 0.14 }); return b.build({ size: 0.4, shadow: false }); }), z = d1 + (d0 - d1) * ((i * 0.618) % 1) * 0.92 + 0.4, X = cx + (((i * 0.417 + r.flow * (g / 300) + 10) % 1) - 0.5) * wide * 0.84; w.position.set(X, tall + 0.03 + Math.sin(u * 6.28) * 0.02, -z); w.scale.set(0.5 + Math.sin(u * 3.14) * 0.8, 1, 1); x.add(w); }
  (x.sf.pl.shot.water?.floats ?? []).forEach((it, i) => { if (n) return; const q = floatAt(r, it as FloatInput, i, g, x.sf.pl.shotT, x.sf.pl.seed); if (!q.visible || q.under > 0.95) return; const boat = /boat|নৌকা/i.test(q.id), o2 = x.form(`fl|${boat}|${i % 4}`, () => { if (boat) return vehicleForm(x.look, "boat", 0.4); const p = new Px(x.look, 0), c = ["#d8402f", "#eab43c", "#2f8f6b", "#8a5230"][i % 4]; if (i % 2) p.box(-40, -46, 80, 52, c, { t: 60 }); else p.ball(0, -16, 40, 34, c); return p.build(i); }); stand(o2, q.x, q.y + q.under * 60, depthAt(Math.max(FLOOR + 40, q.y)), boat ? 0.5 : q.size > 5 ? q.size / 90 : 1); o2.rotation.z = (-q.rot * Math.PI) / 180; x.add(o2); });
}

// ───────────── flocks, herds, things on a path ─────────────
function swarm(x: Extras, spec: { kind: string; seed?: number }, n: number) {
  const kind = spec.kind, big = { bees: 0.5, mosquitoes: 0.32, fireflies: 0.3, butterflies: 0.8, fish: 0.9, bats: 1.1 }[kind] ?? 1;
  for (const a of swarmAt({ seed: x.sf.pl.seed + n, ...spec } as never, x.sf.pl.g, x.fps)) {
    if (kind === "fireflies" && a.glow < 0.25) continue; const beat = Math.floor((x.sf.pl.g / x.fps) * 6 + a.phase * 6) % 2, o = x.form(`sw|${kind}|${beat}`, () => flier(x.look, kind, beat === 1)); stand(o, a.x, a.y, 29, big * a.size); if (a.vx < 0) o.scale.x *= -1; o.rotation.z = Math.max(-0.5, Math.min(0.5, -Math.atan2(a.vy, Math.abs(a.vx) || 1))) * 0.6; x.add(o);
  }
}
function flier(look: Look3, kind: string, up: boolean): THREE.Group {
  const p = new Px(look, 0); if (kind === "fireflies") { p.ball(0, 0, 13, 13, "#f0ff8a", { on: "glow" }); return p.build(2, "small"); }
  if (kind === "fish") { p.ball(0, 0, 40, 17, "#9fb8c8", { rz: 11 }); p.ball(-46, up ? -5 : 5, 16, 20, "#7a98ac", { rz: 5 }); p.ball(24, -5, 5, 5, "#22202a", { z: 10 }); return p.build(2, "small"); }
  const c = { bees: "#f2c230", butterflies: "#f0752c", mosquitoes: "#5a5a66", crows: "#2b2a36", bats: "#43394f" }[kind] ?? "#4a5a7a", w = kind === "bees" || kind === "mosquitoes" ? "#e4f0f4" : kind === "butterflies" ? "#ffc23c" : c;
  p.ball(0, 0, 32, 17, c, { rz: 15 }); p.ball(30, -9, 14, 13, c, { rz: 12 }); if (kind === "bees") p.box(-8, -17, 12, 34, "#2b2a33", { t: 32 }); for (const s of [-1, 1]) p.ball(-4, (up ? -30 : 14) - (s < 0 ? 5 : 0), 17, 34, w, { z: s * 14, rz: 5, rot: up ? 14 : -20 }); if (kind !== "bees" && kind !== "mosquitoes" && kind !== "butterflies") { p.ball(-36, 0, 18, 7, c, { rz: 9 }); p.b.on().cone(0.05, 0.15, "#eab43c", 0.42, 0.08, 0, { rz: -Math.PI / 2 }); }
  p.ball(36, -13, 4, 4, "#fffaf0", { z: 10 }); return p.build(2, "small");
}
const animals = new Map<string, Recipe>();
function herd(x: Extras, spec: { species: string }, n: number) {
  const k = (y: number) => Math.max(0.35, Math.min(1.1, 0.55 + ((y - FLOOR) / 370) * 0.5)); let r = animals.get(spec.species); if (!r) { r = fieldsRecipe({ id: spec.species, name: spec.species, kind: "animal", look: spec.species } as never); animals.set(spec.species, r); }
  for (const m of herdAt({ seed: x.sf.pl.seed + n, scale: 0.5, ...spec } as never, x.sf.pl.g, x.fps)) { if (!m.visible) continue; const a = x.figure(`herd${n}.${m.i}`, r), body = bodyOf(r), px = (m.plan.h * k(m.y)) / Math.max(0.2, body.H), f = solve(body, acting("idle", "stand", m.arrived ? {} : { walk: { dist: (m.x * m.face) / px, k: 1 } }), x.sf.pl.g / x.fps + m.phase), v = viewOf(f), d = depthAt(Math.max(FLOOR + 6, m.y)), q = at(m.x, m.y, d), s = px * pxAt(d); a.fig.pose(f); (a as unknown as { face?: { set: (f: unknown) => void } }).face?.set(f); a.inner.rotation.set(0, (v.yaw * Math.PI) / 180, 0); a.outer.position.set(q[0], q[1], q[2]); a.outer.scale.set(s * m.face, s, s); x.add(a.outer); }
}
function pathForm(look: Look3, kind: string): THREE.Object3D {
  if (["rickshaw", "cycle", "car", "bus", "boat"].includes(kind)) { const g = vehicleForm(look, kind); if (kind !== "boat") return g; const w = new THREE.Group(); g.scale.setScalar(0.42); w.add(g); return w; }
  const p = new Px(look, 0);
  if (kind === "kite") { p.box(-36, -36, 72, 72, "#e4452f", { t: 8, rot: 45 }); p.box(-18, -18, 36, 36, "#f2c14e", { t: 10, z: 3, rot: 45 }); p.roll([[0, 50], [12, 90], [-10, 130], [8, 170]], 5, "#f2c14e"); }
  else if (kind === "bird") return flier(look, "birds", true); else if (kind === "leaf") p.ball(0, 0, 28, 12, "#7cb83a", { rz: 6 }); else if (kind === "balloon") { p.ball(0, 0, 42, 52, "#e4452f"); p.roll([[0, 52], [4, 120], [-4, 180]], 3, "#fff4dc"); }
  else if (kind === "paper_plane") { p.b.on().cone(0.24, 1.2, "#fffaf0", 0.6, 0, 0, { rz: -Math.PI / 2 }); p.box(-60, -8, 90, 8, "#efe6d4", { t: 70 }); }
  else if (kind === "cow") { p.ball(0, -90, 90, 46, "#a5623a", { rz: 40 }); p.ball(98, -120, 34, 28, "#a5623a"); for (const a of [-56, 56]) for (const z of [-18, 18]) p.cyl(a, 0, 74, 12, 13, "#8a4f2e", { z }); }
  else { p.ball(0, 0, 29, 29, "#fff4dc"); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; p.ball(Math.cos(a) * 19, Math.sin(a) * 19, 8, 8, "#e4452f", { z: 19, rz: 4 }); } }
  return p.build(3, "small");
}
