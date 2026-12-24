/**
 * 2D crowds, surfaces and the nav graph (MASTER §6 items 17–18, A1, A9, §1.7.6), checked without a browser:
 *  - shot.crowds and surfaces read leniently (junk never throws, budgets hold), the seated and ghost pools resolve;
 *  - plans are seeded (same seed, same crowd; another seed, another crowd) and spaced (no two heads on top of each
 *    other in a row), keep clear of the actors, snap rows to chairs and mats, ride carriers, and keep the rules
 *    (worship from behind and never cheering, no children on carrier roofs);
 *  - play: ripples spread by distance, contacts make people flinch, a flight leaves the picture, traffic flows;
 *  - nav: a path from the floor to a roof climbs, steps are walked row by row, walkPath moves forward;
 *  - budget: hundreds of people per frame stay cheap, and the layer renders in every style;
 *  - old reels: the stage-golden fingerprint is unchanged.
 *   npm run check:crowd
 */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CrowdLayer, crowdAt, planCrowd, readCrowds, type CrowdCtx } from "../src/remotion/crowd";
import { layoutSet, FLOOR, type SetPlan } from "../src/remotion/stage/catalog";
import { buildNav, findPath, navTrack, walkPath } from "../src/remotion/stage/nav";
import { findSurface, placeDecl, readSurfaces, slotsOn, surfacesOf, unitAt } from "../src/remotion/stage/surfaces";
import type { Crowd } from "../src/remotion/stage/types";
import { formationAt, shares } from "../src/remotion/world/formation";
import type { Formation } from "../src/remotion/world/types";
import { GOLDEN_FILE, stageGolden } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };

const outdoor: SetPlan = { place: "outdoor", light: "day", wall: "#bfe0d2", floor: "#b9644c", backdrop: "village", pieces: [{ id: "bench", kind: "bench", x: 75 }, { id: "rickshaw", kind: "rickshaw", x: 25 }] };
const layout = layoutSet(outdoor);
// a second place with a house: its roof is a surface
const village2 = layoutSet({ ...outdoor, pieces: [{ id: "hut", kind: "hut", x: 30 }] });
const ctx = (over: Partial<CrowdCtx> = {}): CrowdCtx => ({ layout, seed: 4242, fps: 30, dur: 120, backdrop: "village", ...over });
const one = (raw: unknown): Crowd => readCrowds({ crowds: [raw] })[0];

// ───────────── reading ─────────────
for (const junk of [undefined, null, 5, "x", {}, [null, 3, "a"], [{ count: "lots", keys: "no" }]]) {
  let threw = false; try { readCrowds({ crowds: junk }); readSurfaces(junk); } catch { threw = true; }
  ok(!threw, `junk crowds/surfaces never throw (${JSON.stringify(junk)})`);
}
const notes: string[] = [];
const three = readCrowds({ crowds: [{ count: 10 }, { count: 10 }, { count: 10 }] }, notes);
ok(three.length === 2 && notes.some((n) => /at most 2 crowds/.test(n)), "at most 2 crowds per shot, with a note");
ok(readCrowds({ crowds: [{ count: 999 }] })[0].count === 200, "a crowd holds at most 200");
ok(readCrowds({ crowds: [{ count: 999, region: "on(deck)" }] })[0].count === 60, "a crowd on a carrier holds at most 60");
const sd = readSurfaces([{ id: "Ghat Steps", support: "ghat", x: [10, 90], depth: 0.3, rows: 3 }, { support: "spaceship" }, { kind: "bus", x0: 0, x1: 100 }], notes);
ok(sd.length === 2 && sd[0].support === "steps" && sd[0].id === "ghat_steps" && sd[1].support === "bus_roof", "surfaces read leniently, aliases resolve, unknown supports are dropped");

// ───────────── surfaces ─────────────
const surf = surfacesOf(layout, sd), surf2 = surfacesOf(village2, sd);
ok(!!findSurface(surf2, "hut.roof") && !!findSurface(surf2, "roof") && !!findSurface(surf, "bench.seat") && !!findSurface(surf, "rickshaw.seat"), "pieces bring their surfaces (hut roof, bench seat, rickshaw seat)");
ok(!!findSurface(surf, "bench.sitL"), "every sit spot is a one-seat surface");
const steps = findSurface(surf, "ghat_steps")!;
const sl = slotsOn(steps, 24);
ok(sl.length === 24 && new Set(sl.map((s) => s.row)).size === 3 && sl.every((s) => s.row === 0 || s.y < sl.find((q) => q.row === 0)!.y), "slots fill steps row by row, back rows higher");
ok(slotsOn(placeDecl({ id: "b", support: "benches", x0: 40, x1: 60, depth: 0.4 }), 99).length <= placeDecl({ id: "b", support: "benches", x0: 40, x1: 60, depth: 0.4 }).capacity, "never more than a surface holds");

// ───────────── planning ─────────────
const village = one({ id: "haat", pool: "market", count: 80, formation: "cluster", region: "fill", keys: [{ t: 0, state: "idle" }] });
const p1 = planCrowd(village, ctx()), p2 = planCrowd(one({ id: "haat", pool: "market", count: 80, formation: "cluster", region: "fill" }), ctx()), p3 = planCrowd(village, ctx({ seed: 7 }));
ok(p1.members.length >= 60, `a cluster of 80 places most people (${p1.members.length})`);
ok(JSON.stringify(p1.members.map((m) => [m.x0, m.z0, m.body])) === JSON.stringify(p2.members.map((m) => [m.x0, m.z0, m.body])), "same seed, same crowd");
ok(JSON.stringify(p1.members.map((m) => m.x0)) !== JSON.stringify(p3.members.map((m) => m.x0)), "another seed, another crowd");
let crowded = 0;
for (const a of p1.members) for (const b of p1.members) if (a !== b && Math.abs(a.z0 - b.z0) < 3 && Math.abs(a.x0 - b.x0) < 12 * unitAt(a.z0)) crowded++;
ok(crowded === 0, "no two people in a row stand on top of each other (heads stay distinct)");
ok(new Set(p1.members.map((m) => JSON.stringify(m.vars))).size > p1.members.length * 0.6, "members are dressed differently");
const hero = { x: 540, y: FLOOR + 400, w: 260, h: 700 };
const clear = planCrowd(one({ id: "c2", count: 120, region: "fill", formation: "scatter" }), ctx({ avoid: [hero] }));
ok(clear.members.every((m) => !(m.z0 > hero.y - 40 && Math.abs(m.x0 - hero.x) < hero.w / 2)), "nobody stands in front of a named actor");
const worship = planCrowd(one({ id: "w", pool: "prayer", count: 40, keys: [{ t: 0, state: "seated" }, { t: 0.5, state: "cheer" }] }), ctx());
ok(worship.members.length > 0 && worship.members.every((m) => m.back) && worship.supports.some((s) => s.support === "mat"), "a prayer crowd is seen from behind, in rows on mats");
ok(crowdAt(worship, 110, { fps: 30, dur: 120 }).every((n) => n.pose !== "cheer" && n.pose !== "sitg_cheer" && n.pose !== "site_cheer"), "a worship crowd never cheers (rule 39)");
const cinema = planCrowd(one({ id: "cin", pool: "cinema", count: 24 }), ctx());
ok(cinema.members.every((m) => m.rest === "sit_edge" && m.back) && cinema.supports.filter((s) => s.support === "chairs").length === cinema.members.length, "a cinema audience sits on chairs, one each, from behind");
const busC = one({ id: "bus", pool: "village", count: 40, region: "on(bus)", keys: [{ t: 0, state: "seated" }] });
const bus = planCrowd(busC, ctx({ surfaces: [{ id: "bus", support: "bus_roof", x: [5, 95], depth: 0.45 }] }));
ok(bus.carrier && bus.members.length > 0 && bus.members.every((m) => m.body !== "child") && bus.supports.some((s) => s.support === "bus_roof"), "a crowd rides a bus roof: a carrier, no children (rule 22), the bus is drawn");
const deck = planCrowd(one({ id: "deck", pool: "village", count: 30, region: "on(launch)" }), ctx({ surfaces: [{ id: "launch", support: "deck", x: [0, 100], depth: 0.5 }] }));
ok(deck.members.length === 30 && deck.supports.some((s) => s.part === "front"), "a launch deck crowd stands behind its railing");
const ghosts = planCrowd(one({ id: "g", pool: "bhoot", count: 8, region: "back" }), ctx());
ok(ghosts.members.every((m) => m.ghost) && crowdAt(ghosts, 30, { fps: 30, dur: 120 }).every((n) => n.alpha < 0.8), "ghosts float, see-through");
const kids = planCrowd(one({ id: "k", pool: "classroom", count: 20 }), ctx());
ok(kids.supports.some((s) => s.support === "benches") && kids.members.every((m) => m.rest === "sit_edge"), "a classroom sits in rows of benches");
const missing: string[] = [];
const lost = planCrowd(one({ id: "x", count: 10, region: "on(nowhere)" }), ctx());
ok(lost.members.length > 0 && lost.notes.some((n) => /no surface/.test(n)), "a crowd on an unknown surface still stands somewhere, with a note");
void missing;

// ───────────── play ─────────────
const rip = planCrowd(one({ id: "r", count: 60, region: "fill", formation: "scatter", keys: [{ t: 0, state: "idle" }, { t: 0.3, state: "cheer", ripple: { from: "left", ms: 250 } }] }), ctx());
const cheerAt = (frame: number) => new Set(crowdAt(rip, frame, { fps: 30, dur: 120 }).filter((n) => n.state === "cheer").map((n) => n.m.i));
const early = cheerAt(62), late = cheerAt(90);
const meanX = (ids: Set<number>) => [...ids].reduce((s, i) => s + rip.members[i].x0, 0) / Math.max(1, ids.size);
ok(early.size > 0 && late.size > early.size && meanX(early) < meanX(late), "a ripple from the left reaches the left first");
const calm = planCrowd(one({ id: "c", count: 40, region: "fill", formation: "scatter" }), ctx());
const before = crowdAt(calm, 60, { fps: 30, dur: 120 }), after = crowdAt(calm, 66, { fps: 30, dur: 120, contacts: [{ at: 60, x: 540, y: FLOOR + 250, strength: 0.9 }] });
ok(after.some((n, i) => n.pose === "panic" && before[i].pose !== "panic"), "a hit nearby makes people flinch");
const flee = planCrowd(one({ id: "f", count: 40, region: "fill", keys: [{ t: 0, state: "idle" }, { t: 0.1, state: "flee" }] }), ctx({ dur: 300 }));
ok(crowdAt(flee, 290, { fps: 30, dur: 300 }).length < 6, "a flight empties the picture");
const traffic = planCrowd(one({ id: "t", kind: "vehicles", pool: "dhaka_traffic", count: 18, formation: "lanes", lanes: 3, keys: [{ t: 0, state: "stream" }, { t: 0.6, state: "jam" }] }), ctx());
const tA = crowdAt(traffic, 10, { fps: 30, dur: 120 }), tB = crowdAt(traffic, 20, { fps: 30, dur: 120 });
ok(traffic.members.length === 18 && traffic.members.every((m) => m.vehicle) && tA.some((n, i) => Math.abs(n.x - tB[i].x) > 5), "traffic flows in lanes");
const jA = crowdAt(traffic, 100, { fps: 30, dur: 120 }), jB = crowdAt(traffic, 110, { fps: 30, dur: 120 });
ok(jA.every((n, i) => Math.abs(n.x - jB[i].x) < 2), "a jam stands still");
const animals = planCrowd(one({ id: "a", kind: "animals", count: 10 }), ctx());
ok(animals.members.length === 0 && animals.notes.length > 0, "animal crowds are deferred with a note");

// ───────────── nav ─────────────
const g = buildNav(layout, surf), g2 = buildNav(village2, surf2);
const up = findPath(g2, "left", "hut.roof", surf2);
ok(!!up && up.some((l) => l.kind === "climb"), "from the floor to the roof is a climb");
const stairs = findPath(g, "right", "ghat_steps#2", surf);
ok(!!stairs && stairs.filter((l) => l.kind === "step").length === 2, "up the steps row by row");
const sit = findPath(g, "center", "bench.seat", surf);
ok(!!sit && sit[sit.length - 1].kind === "sit", "to a bench is a walk then a sit");
const ws = [0, 0.25, 0.5, 0.75, 1].map((u) => walkPath(up, u)!);
ok(ws.every(Boolean) && ws[4].act === "arrive" && Math.abs(ws[4].y - (FLOOR - 598)) < 2, "walkPath arrives on the roof");
ok(findPath(g, "left", "nowhere", surf) === null && walkPath(null, 0.5) === null, "no way is null, never a throw");
ok((navTrack(surf, "ghat_steps")?.length ?? 0) === 3, "a flight of steps is a track through every row");
const climbers = planCrowd(one({ id: "q", count: 12, nav: "ghat_steps", keys: [{ t: 0, state: "ascend" }] }), ctx({ surfaces: [{ id: "ghat_steps", support: "steps", x: [10, 90], depth: 0.3, rows: 3 }] }));
const c0 = crowdAt(climbers, 0, { fps: 30, dur: 120 }), c1 = crowdAt(climbers, 30, { fps: 30, dur: 120 });
ok(climbers.track && c0.length === 12 && c0.some((n, i) => Math.abs(n.y - c1[i].y) > 1), "a crowd on a nav path climbs the steps");

// ───────────── budget and drawing ─────────────
const big = planCrowd(one({ id: "big", count: 200, region: "fill" }), ctx());
const t0 = performance.now();
for (let f = 0; f < 120; f++) crowdAt(big, f, { fps: 30, dur: 120, contacts: [{ at: 40, x: 500, y: FLOOR + 200, strength: 0.8 }] });
const perFrame = (performance.now() - t0) / 120;
ok(perFrame < 4, `200 people cost under 4 ms a frame to play (${perFrame.toFixed(2)} ms)`);
for (const style of ["flat", "doodle", "stick"]) {
  const t1 = performance.now();
  const html = renderToStaticMarkup(React.createElement("svg", null, React.createElement(CrowdLayer, { crowds: [{ id: "big", count: 200, region: "fill" }, { id: "rows", pool: "cinema", count: 30, region: "front" }], layout, frame: 30, dur: 120, fps: 30, seed: 4242, style })));
  const uses = (html.match(/<use /g) ?? []).length, ms = performance.now() - t1;
  ok(uses >= 150 && html.length < 900_000, `${style}: the layer draws hundreds with <use> (${uses} uses, ${(html.length / 1024).toFixed(0)} KB, ${ms.toFixed(0)} ms)`);
}
ok(renderToStaticMarkup(React.createElement("svg", null, React.createElement(CrowdLayer, { crowds: undefined, layout, frame: 0, dur: 10, fps: 30, seed: 1, style: "flat" }))) === "<svg></svg>", "no crowds, nothing drawn");

// ───────────── formations in metres (new reels) ─────────────
{
  const F = (o: Partial<Formation> = {}): Formation => ({ id: "f", of: "fans", n: 160, shape: "scatter", area: [-7, -14, 7, -2], faces: "camera", does: [{ t: 0.1, act: "cheer", from: "left" }], vary: 2, ...o }), full = { real: 14, cards: 40 }, phone = { real: 8, cards: 20 }, M = (sec: number, crowd = full, more = {}) => ({ sec, dur: 5, seed: 3, crowd, ...more });
  for (const shape of ["rows", "ring", "column", "wedge", "queue", "school", "scatter", "stream", "tiers"] as const) for (const [name, cap] of [["full", full], ["phone", phone]] as const) for (const n of [1, 12, 300, 5000]) {
    const now = formationAt(F({ shape, n }), M(2, cap)), real = now.members.filter((m) => m.ring === "real").length, bad = now.members.some((m) => ![...m.at, m.yaw, m.hop, m.rot].every(Number.isFinite));
    ok(real <= cap.real && now.members.length - real <= cap.cards && !bad, `${shape} of ${n} on the ${name} step: at most ${cap.real} bodies and ${cap.cards} cards, all numbers real (${real}, ${now.members.length - real})`);
  }
  const two = shares(2, full); ok(two.reduce((s, q) => s + q.real, 0) <= 14 && two.reduce((s, q) => s + q.cards, 0) <= 40, "two formations share the same places");
  ok(JSON.stringify(formationAt(F(), M(1.3)).members) === JSON.stringify(formationAt(F(), M(1.3)).members), "the same moment is the same crowd");
  // a reaction runs through them: those near its source are up before those far from it, and one is not
  const up = (sec: number, f = F()) => formationAt(f, M(sec)).members.filter((m) => m.act === "cheer"), first = [0.6, 0.8, 1, 1.2, 1.4].map((q) => up(q)).find((l) => l.length > 4 && l.length < 40), all = formationAt(F(), M(4.5)).members;
  ok(first && first.reduce((s, m) => s + m.at[0], 0) / first.length < -0.5, "a cheer from the left has only reached the left at first"); ok(up(4.5).length > all.length * 0.9, "in the end everybody cheers");
  const odd = F({ odd: [{ i: 5, act: "idle" }] }); ok(formationAt(odd, M(4.5)).members.filter((m) => m.act !== "cheer").length === 1, "the one who does not is the only one");
  const face: [number, number, number] = [0, 0, 0], near = formationAt(F({ gap: "rafi" }), M(1, full, { at: (id: string) => (id === "rafi" ? face : null), cast: [face] })).members; ok(near.every((m) => Math.hypot(m.at[0], m.at[2]) > 0.6), "nobody stands on a named person");
  const rows = formationAt(F({ of: "army", shape: "rows", does: [{ t: 0, act: "march" }] }), M(2)).members; ok(new Set(rows.map((m) => m.frame)).size === 1 && new Set(rows.map((m) => m.outfit.top)).size === 1, "soldiers are dressed alike and step together");
  ok(formationAt(F({ of: "mourners" }), M(4)).members.every((m) => m.act !== "cheer") || !formationAt(F({ of: "mourners" }), M(4)).solemn, "a solemn crowd never cheers");
}

// ───────────── old reels ─────────────
ok(JSON.stringify(stageGolden()) === JSON.stringify(JSON.parse(readFileSync(GOLDEN_FILE, "utf8"))), "old reels: the stage-golden fingerprint is unchanged");

console.log(`check:crowd ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
