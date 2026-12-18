/**
 * Travelling sets, props on paths (A10, MASTER §6 item 20) and 2D set motion P1 (A17, item 21), checked without a
 * browser:
 *  - `travel` reads leniently (aliases, names, junk is null and never throws);
 *  - the world is closed form and seeded: the same frame is the same, another seed another road;
 *  - strips tile seamlessly: an item keeps its identity frame to frame and moves exactly its layer's parallax step;
 *    the roadside never loops (no short period in what stands there); layers move slower the farther they are;
 *  - regions in `through` hand over at one moment with a join (gate, bridge) and the water ends where they do;
 *  - other vehicles come and go; a speed curve integrates to a monotone distance;
 *  - props on paths start at `from`, end at `to`, bounce lower each time and land on the contact frames;
 *  - set motion P1: a quake jolts and dies away, a capsize rolls (world frame only), loose props slide with the
 *    roll and stop at the wall, tip over, float; actors lean against the roll; the cues reach the contact bus kinds;
 *  - every carrier × view × light × look draws (static markup) without NaN;
 *  - old reels: setAt with no setMotion is still the identity and the stage-golden fingerprint is unchanged.
 *   npm run check:travel
 */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CONTACT_KINDS } from "../src/remotion/stage/contact";
import { footingAt, looseAt, SET_IDENTITY, setAt, setMotionCues } from "../src/remotion/stage/setmotion";
import {
  BED_PERIOD, bedPhase, CARRIERS, carrierAnchor, carrierSetMotion, distanceAt, LAYERS, pathAt, pathContacts, readPropPath, readTravel, regionOfCell, travelAt, type Travel,
} from "../src/remotion/stage/travel";
import { PathPropView, TRAVEL_LOOKS, TravelScene, travelLookFor } from "../src/remotion/stage/travelview";
import type { SetMotion } from "../src/remotion/stage/types";
import { GOLDEN_FILE, stageGolden } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const W = 1080;
const tr = (raw: unknown) => readTravel(raw) as Travel;

// ───────────── reading ─────────────
{
  ok([null, undefined, 3, "", "spaceship", { carrier: "dragon" }, [], { through: "city" }].every((x) => readTravel(x) === null), "travel: junk and unknown carriers are null, never a throw");
  const a = tr({ carrier: "Rikshaw", through: "old_dhaka_lane → paddy field", speed: "ride", dir: "left", light: "dusk" });
  ok(a.carrier === "rickshaw" && a.through.join() === "city,field" && a.speed === 650 && a.dir === -1 && a.light === "evening", "travel: aliases (rikshaw, old_dhaka_lane, paddy field), a named speed, left, dusk");
  const p = tr({ carrier: "aeroplane", through: ["city"] });
  ok(p.carrier === "plane" && p.through.join() === "sky" && p.view === "window", "travel: a plane flies through the sky and is seen from its window");
  const b = tr({ carrier: "bus", through: ["sky", "moon"], speed: 1e9, traffic: 7 });
  ok(b.through.join() === "highway,field" && b.speed === 4000 && b.traffic === 1, "travel: a bus cannot go through the sky (home regions instead); speed and traffic are clamped");
  ok(tr("launch").through.join() === "river" && tr({ view: "window" }).carrier === "bus", "travel: a bare carrier string, and a window view with no carrier is a bus");
  const k = tr({ carrier: "bus", speedKeys: [{ t: 1, v: 0 }, { t: 0, v: 1 }, "x"] });
  ok(k.speedKeys?.length === 2 && k.speedKeys[0].t === 0, "travel: speed keys are sorted and junk dropped");
}

// ───────────── closed form, seeded ─────────────
const bus = tr({ carrier: "bus", through: ["city", "highway", "village"], speed: 900 });
{
  ok(JSON.stringify(travelAt(bus, 0.4, 4, 7)) === JSON.stringify(travelAt(bus, 0.4, 4, 7)), "world: the same frame is the same");
  const a = travelAt(bus, 0.4, 4, 7).items.filter((i) => i.layer === "mid").map((i) => i.kind).join(), b = travelAt(bus, 0.4, 4, 8).items.filter((i) => i.layer === "mid").map((i) => i.kind).join();
  ok(a !== b, "world: another seed is another road");
  ok(distanceAt(bus, 0.5, 4) === 1800 && distanceAt(bus, 1, 4) === 3600, "distance: speed × time without keys");
  const slow = { ...bus, speedKeys: [{ t: 0, v: 0 }, { t: 0.5, v: 1 }, { t: 1, v: 1 }] };
  const ds = [...Array(21)].map((_, i) => distanceAt(slow, i / 20, 4));
  ok(ds.every((d, i) => i === 0 || d >= ds[i - 1]) && ds[0] === 0 && Math.abs(ds[20] - 900 * 4 * 0.75) < 1, "distance: a speed curve (pulling away) integrates exactly and never runs backwards");
}

// ───────────── seamless strips, parallax, no loops ─────────────
{
  const fps = 30, dur = 4;
  let worst = 0, common = 0;
  for (let f = 0; f < dur * fps - 1; f++) {
    const a = travelAt(bus, f / (dur * fps), dur, 11), b = travelAt(bus, (f + 1) / (dur * fps), dur, 11);
    for (const it of a.items) {
      const nx = b.items.find((x) => x.layer === it.layer && x.i === it.i);
      if (!nx) continue;
      common++;
      const step = (bus.speed / fps) * LAYERS[it.layer].factor;
      worst = Math.max(worst, Math.abs((it.x - nx.x) - step * bus.dir), nx.kind !== it.kind ? 999 : 0);
    }
  }
  ok(common > 500 && worst < 0.01, `strips: every item keeps its kind and moves exactly its parallax step each frame (worst error ${worst.toFixed(4)} px over ${common} pairs)`);
  const now = travelAt(bus, 0.5, 4, 3);
  const o = now.offset;
  ok(o.sky < o.far && o.far < o.mid && o.mid < o.near && o.near < o.front, "parallax: the farther the layer, the slower it slides");
  for (const bed of ["road", "rail", "water", "path"] as const) { const ph = bedPhase(now, bed); ok(ph >= 0 && ph < BED_PERIOD[bed], `bed: the ${bed} band is drawn from a phase inside its period`); }
  // what stands along a long road has no short period: the seeded grammar never repeats a strip
  const long = tr({ carrier: "car", through: ["village"], speed: 3000 });
  const kinds: string[] = [];
  for (let i = 0; i < 80; i++) kinds.push(`${travelAt(long, i / 80, 20, 5).items.filter((x) => x.layer === "mid").sort((p, q) => p.i - q.i).map((x) => x.kind + Math.round(x.v * 9)).join("|")}`);
  const cells = new Map<number, string>();
  for (let i = 0; i < 80; i++) for (const x of travelAt(long, i / 80, 20, 5).items) if (x.layer === "mid") cells.set(x.i, x.kind + Math.round(x.v * 9));
  const seq = [...cells.keys()].sort((a, b) => a - b).map((k) => cells.get(k)!);
  const periodic = [1, 2, 3, 4, 5, 6, 8, 10, 12].some((p) => seq.every((s, i) => i < p || s === seq[i - p]));
  ok(seq.length > 60 && !periodic && new Set(seq.map((s) => s.replace(/\d+$/, ""))).size >= 5, `strips: ${seq.length} cells of village road, at least five kinds of part, and no repeating period`);
}

// ───────────── regions hand over together ─────────────
{
  const t2 = tr({ carrier: "bus", through: ["city", "village"], speed: 900 });
  const centre = (t: number, layer: "mid" | "near") => travelAt(t2, t, 4, 9).items.filter((x) => x.layer === layer && Math.abs(x.x - W / 2) < 300).map((x) => x.region);
  ok(centre(0.15, "mid").every((r) => r === "city") && centre(0.85, "mid").every((r) => r === "village"), "regions: the city at the start, the village at the end");
  let joins = 0;
  for (let i = 0; i <= 40; i++) joins += travelAt(t2, i / 40, 4, 9).items.filter((x) => x.join).length > 0 ? 1 : 0;
  ok(joins > 0, "regions: a gate stands at the join between them");
  // every layer changes region at the same moment: the cell at screen centre is city just before, village just after
  const atCentre = (t: number, l: "far" | "mid" | "near") => { const now = travelAt(t2, t, 4, 9); return regionOfCell(t2, l, Math.floor((now.offset[l] + W / 2) / LAYERS[l].cell), 4); };
  // (a slow layer can only change a whole cell at a time, so its handover is within half a cell's crossing time)
  const within = (l: "far" | "mid" | "near") => { const d = (LAYERS[l].cell / 2) / (900 * LAYERS[l].factor) / 4 + 0.01; return atCentre(0.5 - d, l) === "city" && atCentre(0.5 + d, l) === "village"; };
  ok((["far", "mid", "near"] as const).every(within), "regions: far, mid and near hand over from city to village at the same moment");
  const river = tr({ carrier: "car", through: ["highway", "river"] });
  ok(travelAt(river, 0.9, 4, 2).items.some((x) => x.layer === "mid" && x.region === "river") && regionOfCell(river, "mid", -5, 4) === "highway", "regions: the river comes in later along the road");
}

// ───────────── traffic ─────────────
{
  const city = tr({ carrier: "rickshaw", through: ["city"], traffic: 1 });
  let seen = 0, kinds = new Set<string>();
  for (let i = 0; i < 60; i++) { const n = travelAt(city, i / 60, 6, 4); seen += n.others.length; n.others.forEach((o) => kinds.add(o.kind)); }
  ok(seen > 10 && kinds.size >= 2, `traffic: a city road has others in the lane (${[...kinds].join(", ")})`);
  const boat = tr({ carrier: "boat", through: ["river"], traffic: 1 });
  let boats = 0, notBoats = 0;
  for (let i = 0; i < 60; i++) for (const o of travelAt(boat, i / 60, 6, 4).others) { if (o.kind === "boat" || o.kind === "launch") boats++; else notBoats++; }
  ok(boats > 0 && notBoats === 0, "traffic: on the river only boats pass");
  ok(travelAt(tr("plane"), 0.5, 4, 1).others.length === 0, "traffic: none beside a plane");
  const a = travelAt(city, 0.5, 6, 4), b = travelAt(city, 0.5 + 1 / 180, 6, 4);
  ok(a.others.every((o) => { const n = b.others.find((x) => x.k === o.k); return !n || Math.abs(n.x - o.x) < 60; }), "traffic: each vehicle moves smoothly frame to frame");
}

// ───────────── carriers ─────────────
{
  ok(CARRIERS.every((c) => { const a = carrierAnchor(tr({ carrier: c })); return a.seats.length >= 1 && a.seats.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y)); }), "carriers: every carrier has seats");
  const l = carrierAnchor(tr({ carrier: "rickshaw", dir: "left" })), r = carrierAnchor(tr({ carrier: "rickshaw" }));
  ok(l.seats[2].x < W / 2 && r.seats[2].x > W / 2 && l.seats[2].face === -1, "carriers: the driver is at the front, whichever way it heads");
  ok(carrierSetMotion(tr("launch"))?.rock?.period === 3.4 && carrierSetMotion(tr("car")) === null, "carriers: a launch rolls on the swell; a car does not rock");
  const ride = [...Array(30)].map((_, i) => travelAt(tr("rickshaw"), i / 30, 3, 2).bob);
  ok(ride.some((x) => Math.abs(x) > 1) && ride.every((x) => Math.abs(x) < 12), "carriers: a rickshaw bumps along, gently");
}

// ───────────── props on paths ─────────────
{
  const ball = readPropPath({ prop: "ball", from: [200, 1500], to: [900, 1600], t0: 0.1, t1: 0.9 })!;
  ok(ball.path === "bounce" && readPropPath({ prop: "spaceship" }) === null && readPropPath(null) === null, "paths: a ball bounces by default; junk is null");
  const a = pathAt(ball, 0.1, 4, 1), z = pathAt(ball, 0.9, 4, 1), before = pathAt(ball, 0, 4, 1);
  ok(Math.abs(a.x - 200) < 1 && Math.abs(z.x - 900) < 1 && Math.abs(z.y - 1600) < 1 && !before.on && Math.abs(before.x - 200) < 1, "paths: it waits at from, sets off at t0 and arrives at to at t1");
  let below = 0;
  for (let i = 0; i <= 100; i++) { const p = pathAt(ball, i / 100, 4, 1), ground = 1500 + (1600 - 1500) * Math.max(0, Math.min(1, (i / 100 - 0.1) / 0.8)); if (p.y > ground + 0.5) below++; }
  ok(below === 0, "paths: a bouncing ball never goes through the ground");
  const cs = pathContacts(ball);
  ok(cs.length >= 4 && cs.every((c, i) => i === 0 || (c.strength <= cs[i - 1].strength && c.t > cs[i - 1].t)) && cs.every((c) => (CONTACT_KINDS as readonly string[]).includes(c.kind)), "paths: each bounce lands later and softer, as a contact-bus kind");
  const hop = cs[0];
  ok(Math.abs(pathAt(ball, hop.t, 4, 1).y - hop.y) < 2, "paths: the first landing contact is where the picture shows the ball touch down");
  const kite = readPropPath({ prop: "kite", from: { x: 0.3, y: 0.7 }, to: { x: 0.7, y: 0.2 } })!;
  const kp = [...Array(20)].map((_, i) => pathAt(kite, 0.5 + i / 40, 6, 3));
  ok(Math.abs(kite.from.x - 324) < 1 && kp.every((p) => p.string && Math.hypot(p.x - kite.to.x, p.y - kite.to.y) < 260) && new Set(kp.map((p) => Math.round(p.x))).size > 5, "paths: shares of the stage are read; the kite flies on its string near its place and sways");
  const boat = readPropPath({ prop: "boat", from: [1200, 1280], to: [-200, 1280], loop: true })!;
  ok(pathAt(boat, 0.3, 4, 1).face === -1 && pathAt(boat, 0.99, 4, 1).on, "paths: a boat crossing leftward faces left; a looped path keeps going");
  const pts = readPropPath({ prop: "car", path: "points", points: [[100, 1500], [540, 1400], [980, 1500]] })!;
  ok(Math.abs(pathAt(pts, 0.5, 4, 1).y - 1400) < 2, "paths: a points path passes through its waypoints");
}

// ───────────── set motion P1 ─────────────
{
  ok(setAt(undefined, 0.5, 4, 1) === SET_IDENTITY && footingAt(undefined, 0.5, 4, 1, "a").lean === 0 && looseAt(undefined, 0.5, 4, 1, { id: "cup", x: 500 }).dx === 0 && setMotionCues(null, 4, 1).length === 0, "set: no setMotion moves nothing, leans nobody, slides nothing, cues nothing");
  const quake: SetMotion = { frame: "world", pivot: "keel", keys: [], loose: "topple", actors: "stagger", events: [{ t: 0.3, kind: "quake" }] };
  const pre = setAt(quake, 0.25, 6, 1), hit = setAt(quake, 0.35, 6, 1), late = setAt(quake, 1, 6, 1);
  ok(!pre.active && hit.active && hit.shake > 0.7 && late.shake < hit.shake * 0.3, "set: a quake jolts in on its cue and dies away");
  const cap: SetMotion = { frame: "world", pivot: "keel", keys: [], events: [{ t: 0.4, kind: "capsize" }] };
  ok(Math.abs(setAt(cap, 1, 6, 1).roll) > 60 && setAt(cap, 0.35, 6, 1).roll === 0 && setAt({ ...cap, frame: "set" }, 1, 6, 1).roll === 0, "set: a capsize rolls the hull over in world frame only");
  const list: SetMotion = { frame: "world", pivot: "keel", keys: [{ t: 0, roll: 0 }, { t: 0.4, roll: 16 }, { t: 1, roll: 16 }], loose: "slide", actors: "brace" };
  const cup = { id: "cup", x: 400, w: 60, h: 60 };
  const mid = looseAt(list, 0.6, 4, 1, cup), end = looseAt(list, 1, 4, 1, cup);
  ok(mid.dx > 0 && end.dx >= mid.dx && Math.abs(400 + end.dx - (W - 60 - 30)) < 0.5 && end.hits.length === 1 && end.hits[0].wall === 1, "loose: listing to starboard, the cup slides right and stops at the wall");
  ok(JSON.stringify(looseAt(list, 0.7, 4, 1, cup)) === JSON.stringify((looseAt(list, 0.2, 4, 1, cup), looseAt(list, 0.7, 4, 1, cup))), "loose: closed form: a frame is the same whichever frame came before");
  const swell: SetMotion = { frame: "world", pivot: "keel", rock: { period: 3, roll: 3, pitch: 0 }, keys: [], loose: "slide" };
  ok(Math.abs(looseAt(swell, 1, 6, 1, cup).dx) < 1e-6, "loose: a gentle 3° swell never moves a cup (friction holds it)");
  ok(looseAt({ ...list, loose: undefined }, 1, 4, 1, cup).dx === 0, "loose: without `loose` things stay put (fixed)");
  const top = looseAt({ ...list, loose: "topple" }, 1, 4, 1, { id: "vase", x: 500, w: 40, h: 160 });
  ok(top.fallen && Math.abs(top.rot - 90) < 1e-6 && top.toppledAt! > 0, "loose: a tall vase topples with the roll");
  const sinking: SetMotion = { frame: "world", pivot: "keel", keys: [{ t: 0, sink: 0 }, { t: 1, sink: 0.3 }], loose: "float" };
  const fl = looseAt(sinking, 1, 4, 1, { id: "box", x: 500 });
  ok(fl.dy < -100, "loose: a floating box rises out of the sinking set (the water stays level)");
  const ft = footingAt(list, 0.8, 4, 1, "hero");
  ok(ft.lean < -8 && ft.arms === "grab" && ft.crouch > 0, "footing: bracing against a 16° list, they lean the other way, knees bent, reaching for a grip");
  const lurch = footingAt(quake, 0.32, 6, 1, "hero");
  ok(lurch.stumble > 0.4 && lurch.arms === "out", "footing: the quake's jolt nearly takes their feet; arms go out");
  const slider = footingAt({ ...list, actors: "slide" }, 1, 4, 1, "clown", 300);
  ok(slider.dx > 50, "footing: a comic slide carries the actor along the deck");
  const cues = setMotionCues({ ...quake, loose: "slide" }, 6, 1, { actors: [{ who: "hero", x: 400, y: 1600 }], loose: [{ id: "vase", x: 500, w: 40, h: 160 }] });
  const lc = setMotionCues(list, 4, 1, { loose: [cup] }), tc = setMotionCues({ ...list, loose: "topple" }, 4, 1, { loose: [{ id: "vase", x: 500, w: 40, h: 160 }] });
  ok(cues.some((c) => c.kind === "bang" && Math.abs(c.t - 0.3) < 1e-3) && cues.some((c) => c.kind === "stomp" && c.by === "hero"), "cues: the quake is a bang on its cue; the stagger a stomp by the actor");
  ok(lc.some((c) => c.kind === "drop" && c.on === "cup") && tc.some((c) => c.kind === "fall" && c.on === "vase"), "cues: the cup hitting the rail is a drop; the vase toppling a fall");
  ok([...cues, ...lc, ...tc].every((c) => (CONTACT_KINDS as readonly string[]).includes(c.kind) && c.t >= 0 && c.t <= 1 && c.strength > 0 && c.strength <= 1), "cues: all are contact-bus kinds inside the shot");
  ok(looseAt({ keys: "junk" } as unknown as SetMotion, 0.5, NaN, NaN, { id: "x", x: NaN }).dx === 0 && footingAt({ keys: null } as unknown as SetMotion, NaN, -1, 0, "") !== null, "set: junk set motions never throw");
}

// ───────────── drawing ─────────────
{
  let bad = 0, n = 0;
  for (const c of CARRIERS) for (const view of ["side", "window"] as const) for (const light of ["day", "night"] as const) for (const look of [TRAVEL_LOOKS.flat, TRAVEL_LOOKS.doodle]) {
    const t = tr({ carrier: c, view, light, through: c === "boat" || c === "launch" ? ["river", "village"] : ["city", "field"] });
    try {
      const svg = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(TravelScene, { travel: t, t: 0.37, durSec: 4, seed: 5, look, uid: "c" })));
      n++;
      if (/NaN|undefined|Infinity/.test(svg) || svg.length < 2000) { bad++; console.log("bad drawing", c, view, light); }
    } catch (e) { bad++; console.log("throws", c, view, light, (e as Error).message); }
  }
  ok(bad === 0 && n === CARRIERS.length * 8, `drawing: ${n} carrier × view × light × look scenes draw with no NaN`);
  const pp = ["ball", "kite", "boat", "paper_plane", "bird", "leaf", "rickshaw", "cow", "balloon"].map((p) => renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PathPropView, { spec: readPropPath({ prop: p })!, t: 0.5, durSec: 4, seed: 1 }))));
  ok(pp.every((s) => !/NaN/.test(s) && s.length > 100), "drawing: every prop on a path draws");
  ok(travelLookFor("stickman") === TRAVEL_LOOKS.stick && travelLookFor("notebookDoodle") === TRAVEL_LOOKS.doodle && travelLookFor(undefined) === TRAVEL_LOOKS.flat, "drawing: each 2D art style has its look");
}

// ───────────── cost ─────────────
{
  const t0 = performance.now();
  for (let i = 0; i < 400; i++) travelAt(bus, i / 400, 4, 9);
  const per = (performance.now() - t0) / 400;
  ok(per < 3, `cost: travelAt takes ${per.toFixed(2)} ms a frame`);
  const t1 = performance.now();
  const sm: SetMotion = { frame: "world", pivot: "keel", rock: { period: 2, roll: 9, pitch: 1 }, keys: [], loose: "slide" };
  for (let i = 0; i < 12; i++) looseAt(sm, 1, 6, 3, { id: `p${i}`, x: 100 + i * 70 });
  const first = performance.now() - t1, t2 = performance.now();
  for (let f = 0; f < 180; f++) for (let i = 0; i < 12; i++) looseAt(sm, f / 180, 6, 3, { id: `p${i}`, x: 100 + i * 70 });
  ok(first < 400 && (performance.now() - t2) / 180 < 2, `cost: twelve loose props solve once (${first.toFixed(0)} ms) then cost ${((performance.now() - t2) / 180).toFixed(2)} ms a frame`);
}

// ───────────── old reels ─────────────
{
  const golden = JSON.parse(readFileSync(GOLDEN_FILE, "utf8"));
  ok(JSON.stringify(stageGolden()) === JSON.stringify(golden), "old reels: the stage-golden fingerprint is unchanged");
}

console.log(`${failed ? "FAILED" : "ok"}: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
