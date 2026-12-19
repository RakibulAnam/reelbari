/**
 * Checks change inside a shot (MASTER item 28 part 1, A7, A16e) and renders a stills sheet of it:
 *  - prop states from curves: fill (a glass filling, a kolshi emptying), count (5 mangoes become 2), condition
 *    (clean → dirty, whole → cracked) and cut (a fruit cut in half, paper torn, a rope cut);
 *  - 2D events: collapse, grow, timelapse, transform_set, erode, each deterministic per frame;
 *  - their impacts on the contact bus (eventContacts), on a real staged timeline;
 *  - the tracked subject: lenient reading, the follow with lead room and a dead zone, the no-edge post transform.
 * Then (scripts/sheet-events.tsx) every drawing at four moments in the three 2D art styles (flat, stickman, notebook doodle), straight to SVG
 * with react-dom/server and rasterised with sharp, so it runs in seconds without a Remotion bundle.
 *   npx tsx scripts/check-events.ts [outDir]          (default test-videos/events-sheet)
 */
import fs from "node:fs";
import path from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { toStaging } from "../src/remotion/stage/direct";
import { castAt } from "../src/remotion/stage/play";
import { FLOOR, H, W } from "../src/remotion/stage/catalog";
import type { Staging } from "../src/remotion/stage/types";
import { shotSeed } from "../src/remotion/stage/seed";
import { contactsFor } from "../src/remotion/stage/contact";
import {
  collapseAt, collapsePlan, conditionAt, countAt, cutAt, erodeAt, erodePlan, eventContacts, fillAt, growAt, growPlan, pieceBox, pileOf,
  replacedPieces, revealOf, riseAt, spanOf, timelapseAt, transformAt, type PieceBox,
} from "../src/remotion/stage/events";
import { readSubject, subjectOf, subjectWhere, trackAt, trackBox, trackPost } from "../src/remotion/stage/subject";

const outDir = process.argv.slice(2).find((a) => !a.startsWith("--")) || "test-videos/events-sheet";
let failed = 0;
const ok = (cond: unknown, what: string, info?: unknown) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}${!cond && info !== undefined ? ` ${JSON.stringify(info)}` : ""}`); if (!cond) failed++; };
const noThrow = (f: () => unknown) => { try { f(); return true; } catch (e) { console.log("   threw:", (e as Error).message); return false; } };

// ═════════════ prop states ═════════════
{
  const fill = [{ t: 0.1, v: 0.05 }, { t: 0.6, v: 0.9 }];
  const a = fillAt(fill, 0.35, 4), still = fillAt(0.5, 0.3), after = fillAt(fill, 0.95, 4), just = fillAt(fill, 0.62, 4);
  ok(a.pour === "in" && a.rate > 0 && a.level > 0.3 && a.level < 0.7, "a filling glass rises, pours in and has a rate", a);
  ok(still.level === 0.5 && still.slosh === 0 && still.pour === null, "a fixed fill is a still level");
  ok(after.slosh < 0.05 && after.pour === null && Math.abs(after.level - 0.9) < 1e-6, "the surface settles after the pour stops", after);
  ok(just.slosh > after.slosh, "and still sloshes just after it stops", { just, after });
  const empty = fillAt([{ t: 0, v: 1 }, { t: 1, v: 0 }], 0.5, 4);
  ok(empty.pour === "out" && empty.rate < 0, "an emptying kolshi pours out", empty);

  const eat = [{ t: 0.1, v: 5 }, { t: 0.9, v: 2 }];
  const c0 = countAt(eat, 0, { kind: "mango", seed: 3 }), cm = countAt(eat, 0.5, { kind: "mango", seed: 3 }), c1 = countAt(eat, 1, { kind: "mango", seed: 3 });
  ok(c0.n === 5 && c1.n === 2 && c0.items.length === 5, "five mangoes become two as they are eaten", { c0: c0.n, c1: c1.n });
  ok(cm.leaving !== null && cm.leaving.i === cm.n - 1, "the top one lifts away as the count passes through it", cm.leaving);
  const step = [{ t: 0, v: 4 }, { t: 0.5, v: 3 }];
  const sJust = countAt(step, 0.52, { step: true }), sLater = countAt(step, 0.7, { step: true });
  ok(sJust.n === 4 && sJust.leaving?.i === 3 && sLater.n === 3 && !sLater.leaving, "a step count never makes a thing vanish in one frame", { sJust, sLater: sLater.n });
  ok(JSON.stringify(pileOf("mango", 6, 9)) === JSON.stringify(pileOf("mango", 6, 9)) && JSON.stringify(pileOf("mango", 6, 9)) !== JSON.stringify(pileOf("mango", 6, 10)), "a pile is the same for a seed and different for another");
  ok(pileOf("roti", 6, 1).every((p, i, a) => i === 0 || p.y < a[i - 1].y), "flat things stack in a column");

  const crk = [0, 0.3, 0.6, 1].map((k) => conditionAt(k, "crack", 5).cracks.length);
  ok(crk[0] === 0 && crk[1] > 0 && crk[3] >= crk[2] && crk[2] >= crk[1], "a crack runs out in arms as condition rises", crk);
  const d1 = conditionAt(0.25, "dirt", 5), d2 = conditionAt(0.9, "dirt", 5);
  ok(d2.marks.length > d1.marks.length && d1.marks.length > 0, "dirt spreads outward (more marks as it grows)", [d1.marks.length, d2.marks.length]);
  ok(conditionAt("junk", 42, NaN).k === 0, "a junk condition is clean, never an error");

  const cuts = [0, 0.3, 0.8, 1].map((p) => cutAt(p, "fruit", 1, 120));
  ok(cuts[0].phase === "whole" && cuts[1].phase === "cutting" && cuts[2].phase === "apart" && cuts[3].gap > cuts[2].gap * 0.9, "a fruit: whole, then cut, then the halves part", cuts.map((c) => c.phase));
  ok(cutAt(1, "paper", 1).jag.length > 0 && cutAt(1, "fruit", 1).jag.length === 0 && cutAt(1, "rope", 1).drop > 0, "paper tears ragged, a fruit cuts clean, a rope's ends drop");
}

// ═════════════ 2D events ═════════════
const hutBox: PieceBox = { x: 250, y: FLOOR - 780, w: 580, h: 780 };
{
  const plan = collapsePlan(hutBox, 77), plan2 = collapsePlan(hutBox, 77);
  const area = plan.shards.reduce((s, x) => s + x.area, 0);
  ok(plan.shards.length >= 6 && plan.shards.length <= 16, "a wall breaks into 6–16 shards", plan.shards.length);
  ok(Math.abs(area / (hutBox.w * hutBox.h) - 1) < 0.03, "the shards tile the piece (no gaps, no overlaps)", area / (hutBox.w * hutBox.h));
  ok(JSON.stringify(plan) === JSON.stringify(plan2), "the fracture is planned once from the seed");
  const ev = { t: 0.2, d: 0.4 };
  const before = collapseAt(ev, plan, 0.1, 4), late = collapseAt(ev, plan, 1, 4);
  ok(!before.started && before.shards.every((s) => s.dx === 0 && s.dy === 0), "before the event nothing moves");
  ok(late.shards.every((s) => s.landed), "by the end every shard has landed", late.shards.filter((s) => !s.landed).length);
  ok(late.shards.every((s, i) => plan.shards[i].cy + s.dy <= plan.floorY + 1), "shards rest on the floor, not under it");
  ok(JSON.stringify(collapseAt(ev, plan, 0.43, 4)) === JSON.stringify(collapseAt(ev, plan, 0.43, 4)), "a collapse frame is the same every time (closed form)");
  ok(collapseAt(ev, plan, 0.5, 4).dust !== null, "a dust front rises as the shards hit");

  for (const kind of ["tree", "banyan", "plant", "flower", "paddy", "bamboo"]) {
    const g = growPlan(kind, { x: 300, y: FLOOR - 900, w: 500, h: 900 }, 4);
    const shown = (p: number) => g.segs.filter((s) => revealOf(s.th0, s.th1, p) > 0).length + g.leaves.filter((l) => revealOf(l.th0, l.th1, p) > 0).length;
    ok(shown(0) === 0 && shown(0.4) > 0 && shown(1) === g.segs.length + g.leaves.length && shown(0.4) <= shown(0.8), `a ${kind} grows trunk first, then the rest`, [shown(0), shown(0.4), shown(1)]);
  }
  ok(growAt({ t: 0.2, d: 0.5 }, 0.1) === 0 && growAt({ t: 0.2, d: 0.5 }, 0.9) === 1, "growth is 0 before its span and 1 after");

  const tl = [0, 0.25, 0.5, 0.75, 1].map((t) => timelapseAt({ t: 0, d: 1 }, t, "building"));
  ok(tl.every((x, i) => i === 0 || (x.hour > tl[i - 1].hour && x.sun.x >= tl[i - 1].sun.x)), "the time-lapse clock runs and the sun arcs left to right", tl.map((x) => [x.hour, x.sun.x]));
  ok(tl[0].shadow.dx > 0 && tl[4].shadow.dx < 0, "shadows sweep from one side to the other", [tl[0].shadow.dx, tl[4].shadow.dx]);
  ok(tl[0].rise === 0 && tl[4].rise === 1 && riseAt(hutBox, 1, 1).floors.every((f) => f.walls === 1), "a building rises floor by floor to the top");
  ok(timelapseAt({ t: 0, d: 1, to: "night" }, 1).sun.moon, "a time-lapse to night ends under the moon");

  const tf = (style: "spread" | "dissolve" | "fold" | "stretch" | "slide", t: number) => transformAt({ t: 0.2, d: 0.5, style }, t, 9, { x: 540, y: 1300 });
  const dis = [0.3, 0.45, 0.6].map((t) => tf("dissolve", t)), spr = [0.3, 0.5].map((t) => tf("spread", t));
  const cellArea = (m: ReturnType<typeof tf>) => m.mask.kind === "cells" ? m.mask.cells.reduce((s, c) => s + c.w * c.h, 0) : 0;
  ok(cellArea(dis[0]) < cellArea(dis[1]) && cellArea(dis[1]) < cellArea(dis[2]), "a dissolve turns more cells over as it goes", dis.map(cellArea));
  ok(spr[0].mask.kind === "circle" && spr[1].mask.kind === "circle" && spr[0].mask.r < spr[1].mask.r, "a spread grows from its origin");
  ok(!tf("fold", 0.1).started && tf("slide", 0.8).done, "before: only the old place; after: only the new");

  const ep = erodePlan("left", 12);
  const eNow = [0.2, 0.5, 0.8, 1.01].map((t) => erodeAt({ t: 0.1, d: 0.8 }, ep, t));
  const gone = eNow.map((e) => e.chunks.filter((c) => c.gone).length);
  ok(ep.chunks.length >= 5 && gone[0] === 0 && gone[3] === ep.chunks.length && gone.every((g, i) => i === 0 || g >= gone[i - 1]), "the bank breaks off chunk by chunk, edge first", gone);
  ok(eNow.some((e) => e.splashes.length > 0), "each chunk splashes where it hits the river");
  ok(eNow[1].chunks[0].rot !== 0 || eNow[1].chunks[0].crack > 0, "a chunk cracks and leans before it goes");

  ok(Math.abs(spanOf({ t: 0.5, d: 0.2 }, 0.6) - 0.5) < 1e-9 && spanOf({ t: 0.5, d: NaN as never }, 0.6) > 0, "an event's span is lenient");
  ok(replacedPieces({ events: [{ t: 0.4, kind: "collapse", on: "hut", d: 0.3 }, { t: 0, kind: "grow", on: "plant", d: 0.5 }] }, 0.2).has("plant") && !replacedPieces({ events: [{ t: 0.4, kind: "collapse", on: "hut", d: 0.3 }] }, 0.2).has("hut") && replacedPieces({ events: [{ t: 0.4, kind: "collapse", on: "hut", d: 0.3 }] }, 0.5).has("hut"), "a collapsing piece is replaced by its shards only once it lets go");
  ok(noThrow(() => { collapsePlan({} as never, NaN); growPlan(undefined, {} as never, 0); erodePlan("", NaN, null); timelapseAt({} as never, NaN); transformAt({} as never, NaN, NaN); cutAt(undefined, undefined, NaN); countAt(undefined, NaN); fillAt("x" as never, NaN); }), "junk in, nothing thrown");
}

// ═════════════ a real staged timeline: contacts and the tracked subject ═════════════
function build(): SceneTimeline {
  const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/flatCartoon.timeline.json", "utf8"));
  const [hero, rival] = raw.characters.map((c: { id: string }) => c.id);
  raw.characters = raw.characters.slice(0, 2);
  const base = raw.scenes[0];
  const scene = (id: string, voiceover: string, sec: number) => ({ ...base, id, voiceover, headline: voiceover.slice(0, 30), durationSec: sec, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null, narrated: true });
  raw.scenes = [scene("storm", "ঝড়ে কুঁড়েঘর ভেঙে পড়ল।", 4), scene("bank", "নদী ভাঙন: পাড় ভেঙে নদীতে।", 4), scene("tea", "মা চা ঢাললেন, আম খাওয়া হল।", 4), scene("plain", "শুধু কথা।", 3)];
  const direction = {
    seed: 4242,
    sets: [
      { place: "outdoor", light: "day", backdrop: "village", pieces: [{ id: "hut", kind: "hut", x: 30 }, { id: "tree", kind: "tree", x: 80 }] },
      { place: "outdoor", light: "evening", backdrop: "river", pieces: [{ id: "plant", kind: "plant", x: 80 }] },
      { place: "room", light: "day", wall: "#e9dcc4", floor: "#b9844c", pieces: [{ id: "table", kind: "table", x: 50 }] },
    ],
    shots: [
      { set: 0, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "shock" }], events: [{ t: 0.25, kind: "collapse", on: "hut", d: 0.4 }], subject: { on: hero, tight: 1.3 } },
      { set: 1, camera: [{ at: 0, shot: "wide" }], actors: [{ who: rival, at: 0, spot: "right", act: "idle", mood: "sad" }], events: [{ t: 0.1, kind: "erode", region: "left", into: "river", d: 0.8 }, { t: 0, kind: "grow", on: "plant", into: "banyan", d: 0.9 }],
        paths: [{ id: "ball", prop: "ball", path: "arc", from: { x: 120, y: 1500 }, to: { x: 960, y: 1500 }, height: 400 }] },
      { set: 2, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "happy" }], curves: [{ target: "table", param: "cut", keys: [[0.2, 0], [0.7, 1]] }] },
      { set: 2, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "neutral" }] },
    ],
  };
  const t0 = SceneTimelineSchema.parse({ ...raw, template: "flatCartoon", sfx: false });
  const { staging, notes } = toStaging(direction, t0, direction.sets.map((s) => ({ ...s, wall: (s as { wall?: string }).wall ?? "#bfe0d2", floor: (s as { floor?: string }).floor ?? "#c9a36a" })) as never);
  if (notes.length) console.log("   notes:", notes.join(" | "));
  return { ...t0, staging };
}
const tl = build();
const st = tl.staging as Staging;
{
  ok(st.shots[0].events?.[0]?.kind === "collapse" && st.shots[1].events?.length === 2 && st.shots[2].curves?.[0]?.param === "cut", "the contract keeps the events and a cut curve", st.shots.map((s) => s.events?.map((e) => e.kind)));
  const all: ReturnType<typeof eventContacts> = [];
  for (let i = 0; i < st.shots.length; i++) {
    const c = castAt(tl, i, 0);
    const len = c.meta.sceneFrames[i], s0 = c.starts[i];
    const list = eventContacts(st.shots[i], { shot: i, s0, len, fps: tl.fps, seed: shotSeed(st, i), boxOf: (id) => pieceBox(c.layout, id), kindOf: (id) => c.layout.placed.find((p) => p.id === id)?.kind });
    ok(list.every((x) => x.f >= s0 && x.f <= s0 + len && x.shot === i), `shot ${i + 1}: event contacts land inside the shot`, list.map((x) => [x.f, s0, len]));
    if (i === 0) ok(list.some((x) => x.kind === "bang") && list.some((x) => x.kind === "fall"), "a collapse lands with a fall and a bang", list.map((x) => x.kind));
    if (i === 1) ok(list.filter((x) => x.thing === "splash").length >= 3, "an eroding bank splashes chunk by chunk", list.length);
    if (i === 2) ok(list.length === 1 && list[0].kind === "drop", "a cut's halves drop once", list);
    if (i === 3) ok(list.length === 0, "a shot with no events has no event contacts");
    all.push(...list);
    ok(JSON.stringify(list) === JSON.stringify(eventContacts(st.shots[i], { shot: i, s0, len, fps: tl.fps, seed: shotSeed(st, i), boxOf: (id) => pieceBox(c.layout, id) })), `shot ${i + 1}: contacts are the same every time`);
  }
  ok(noThrow(() => contactsFor(st, tl)), "the contact bus still runs on a staging with events (wiring adds eventContacts to it)");
  ok(eventContacts(null, { shot: 0, s0: 0, len: 0, fps: 30, seed: 0, boxOf: () => null }).length === 0, "no shot, no contacts");

  // the subject
  const sub = readSubject({ on: "rina", tight: "9", lead: -2, zone: 0.3, axis: "x" });
  ok(sub?.tight === 3 && sub.lead === 0 && sub.axis === "x", "a subject is read leniently and clamped", sub);
  ok(readSubject(42) === null && readSubject({ on: "ghost" }, (id) => id === "rina") === null && readSubject("ball")?.id === "ball", "an unknown subject is left out, a bare id is a subject");
  const s0 = subjectOf(st.shots[0]);
  ok(s0 === null || s0.id === (tl.characters?.[0]?.id), "a staged shot's subject (kept only once the contract carries it)", s0);
  const moving = (f: number) => ({ x: 200 + f * 12, y: 1300, h: 500 });
  const subj = readSubject({ on: "x", lead: 1, zone: 0.2 })!;
  const tr = trackAt(subj, moving, 40, 30)!;
  ok(tr.x > tr.sx && tr.vx > 300, "the camera leaves lead room ahead of a moving subject", tr);
  const still = trackAt(subj, () => ({ x: 560, y: 1200 }), 10, 30)!;
  const box = { cx: 540, cy: 1200, h: 1400 };
  const held = trackBox(box, still, subj);
  ok(Math.abs(held.cx - 540) < 12, "inside the dead zone the camera holds", held);
  const far = trackBox(box, trackAt(subj, () => ({ x: 1000, y: 1200 }), 10, 30), subj);
  ok(far.cx > 600 && Math.abs(far.cx - 1000) <= (far.h * (W / H)) * 0.38 + 1, "a subject leaving the frame is brought back into it", far);
  const tight = trackBox(box, still, readSubject({ on: "x", tight: 2 })!);
  ok(Math.abs(tight.h - 700) < 1, "tight 2 frames twice as close", tight);
  const post = trackPost(trackAt(subj, () => ({ x: 980, y: 300 }), 0, 30), readSubject({ on: "x", tight: 1.2, zone: 0 })!);
  ok(post.scale >= 1 + (2 * Math.abs(post.dx)) / W - 1e-6 && post.scale >= 1 + (2 * Math.abs(post.dy)) / H - 1e-6 && post.dx < 0 && post.dy > 0, "the post transform follows without ever showing an edge", post);
  ok(JSON.stringify(trackPost(null, subj)) === JSON.stringify({ dx: 0, dy: 0, scale: 1 }) && trackBox(box, null, subj) === box, "no subject found: the camera is untouched");
  const hero = tl.characters![0].id;
  const wa = subjectWhere(tl, 0, hero, castAt), wp = subjectWhere(tl, 0, "hut", castAt), wb = subjectWhere(tl, 1, "ball", castAt);
  const a0 = wa(0), p0 = wp(0), b0 = wb(0), b1 = wb(100);
  ok(a0 && Number.isFinite(a0.x) && a0.y < FLOOR + 600, "an actor subject is found in the shot", a0);
  ok(p0 && Number.isFinite(p0.x), "a piece subject is found at its mark", p0);
  ok(b0 && b1 && b1.x > b0.x, "a prop on a path is followed along it", [b0, b1]);
  ok(subjectWhere(tl, 9, hero, castAt)(0) === null && subjectWhere(tl, 0, "nobody", castAt)(0) === null, "a subject not in the shot is null");
}

// ═════════════ drawings (scripts/sheet-events.tsx): every component renders, then the stills sheet ═════════════
(async () => {
  const { drawChecks, renderSheet } = await import("./sheet-events");
  failed += drawChecks(tl, ok, noThrow);
  await renderSheet(outDir);
  console.log(failed ? `\n${failed} FAILED` : "\nall events checks passed");
  process.exit(failed ? 1 : 0);
})();
