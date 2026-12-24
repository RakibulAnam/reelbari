/**
 * The camera's moves, the joins between shots and the contact bus (MASTER §6 item 10, 06 §3, 07 §7.2, A16j), checked without drawing:
 *  - move words read leniently (aliases, directions, targets, amounts) and junk never throws;
 *  - a hand-held or leaning picture is a transform of the finished one: continuous, repeatable, never showing an edge;
 *  - a style's own join fits inside the frames the shots already have; a name nobody has is a hard cut;
 *  - contacts land on the very frame and place the picture shows the hit (checked against playActions' bursts);
 *  - the planned camera: one solution per cut, and every move goes one way without a jump.
 *   npm run check:camera
 */
import { lensLooks, lensReels } from "./lens-scenes";
import type { Cam } from "../src/remotion/stage/cam";
import type { SceneTimeline } from "../src/remotion/schema";
import { ARRIVE, CAM_MOVES, camPostAt, coverFor, parseMove, postTransform, shotHasMoves } from "../src/remotion/stage/camera2";
import { CONTACT_KINDS, contactsFor } from "../src/remotion/stage/contact";
import { playScene } from "../src/remotion/stage/play";
import type { CamKey, Staging } from "../src/remotion/stage/types";
import { JOINS, readJoin, transitionInto } from "../src/remotion/transitions";
import { computeTimelineMeta } from "../src/remotion/utils";
import { fixtures } from "./fixtures/reels";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) <= eps;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const W = 1080, H = 1920;

// ───────────── move words ─────────────
const pm = (s: unknown) => parseMove(s);
ok(pm("push")?.kind === "push", "push reads");
ok(pm("Push In")?.kind === "push" && pm("zoom_out")?.kind === "pull" && pm("dolly-out")?.kind === "pull", "push and pull aliases read");
ok(pm("pan_left")?.kind === "pan" && pm("pan_left")?.dir === "left", "a direction is read off the end");
ok(pm("pan:mum")?.to === "mum" && pm("whip_right:dad")?.to === "dad" && pm("whip_right:dad")?.dir === "right", "a target is read after a colon");
ok(pm("dutch@8")?.amount === 8 && pm("crash_zoom:boy@1.2")?.kind === "crash" && pm("crash_zoom:boy@1.2")?.amount === 1.2, "an amount is read after @");
ok(["slow_push", "ken_burns", "hold"].every((s) => pm(s)?.kind === "creep"), "slow push on hold reads as creep");
ok(["rack_focus", "handheld", "orbit", "crane_up", "tilt_down", "truck_right", "whip", "shake", "punch", "static"].every((s) => !!pm(s)), "every P0 move word reads");
ok(CAM_MOVES.every((m) => pm(m)?.kind === m), "every move kind reads as itself");
ok([undefined, null, 42, "", "@@", "pan:", ":::", "fly_to_the_moon", { kind: "push" }, ["push"]].every((s) => { try { const r = pm(s); return r === null || !!r.kind; } catch { return false; } }), "junk move words give null, never throw");

// ───────────── post transforms (no actors needed) ─────────────
const dur = 120;
const shotOf = (cam: CamKey[]) => ({ cam });
const postAt = (cam: CamKey[], f: number, seed = 7) => camPostAt(shotOf(cam), f, dur, seed, 30)!;
ok(camPostAt(shotOf([{ t: 0, size: "wide" }]), 30, dur) === null && !shotHasMoves(shotOf([{ t: 0, size: "wide" }])), "no move: no post transform at all");
ok(postTransform(null) === undefined && postTransform({ dx: 0, dy: 0, roll: 0, scale: 1, blur: 0, blurDir: "all" }) === undefined, "an identity post gives no CSS transform");
const covers = (p: { dx: number; dy: number; roll: number; scale: number }) => p.scale + 1e-9 >= coverFor(p.roll) * (1 + 2 * Math.max(Math.abs(p.dx) / W, Math.abs(p.dy) / H)) - 1e-9;
const smooth = (cam: CamKey[], maxStep: number, seed = 7) => { let prev = postAt(cam, 0, seed); for (let f = 1; f < dur; f++) { const p = postAt(cam, f, seed); if (Math.abs(p.dx - prev.dx) > maxStep || Math.abs(p.dy - prev.dy) > maxStep || Math.abs(p.roll - prev.roll) > 1.6) return false; prev = p; } return true; };
const panL = [{ t: 0, size: "medium", move: "pan_left" }] as CamKey[];
ok(postAt(panL, 0).dx === 0 && postAt(panL, dur).dx > 50 && postAt(panL, dur).dx <= 0.12 * W + 1e-6, "pan left: the picture slides right, from 0, within its range");
ok(postAt([{ t: 0, size: "medium", move: "pan_right" }], dur).dx < -50, "pan right slides the other way");
ok(postAt([{ t: 0, size: "medium", move: "tilt_up" }], dur).dy > 0 && postAt([{ t: 0, size: "medium", move: "tilt_down" }], dur).dy < 0, "tilt up and down");
ok(near(postAt([{ t: 0, size: "medium", move: "dutch" }], 60).roll, 4) && near(postAt([{ t: 0, size: "medium", move: "dutch_left@7" }], 60).roll, -7), "dutch tilt: 4° by default, a direction and an amount");
ok(near(postAt([{ t: 0, size: "medium", move: "dutch@40" }], 60).roll, 8), "dutch tilt is held to 8°");
const all = ["pan_left", "truck_right", "tilt_up", "crane_up", "orbit", "dutch", "handheld@3", "whip", "rack", "creep", "push"];
ok(all.every((m) => Array.from({ length: dur }, (_, f) => postAt([{ t: 0, size: "medium", move: m }], f)).every(covers)), "the post scale always covers the frame (no edge ever shows)");
ok(["pan_left", "truck_right", "tilt_up", "crane_up", "orbit", "dutch", "handheld@3"].every((m) => smooth([{ t: 0, size: "medium", move: m }], 12)), "slow moves never jump between frames");
const hh = [{ t: 0, size: "medium", move: "handheld@2" }] as CamKey[];
ok(JSON.stringify(postAt(hh, 40)) === JSON.stringify(postAt(hh, 40)) && JSON.stringify(postAt(hh, 40, 7)) !== JSON.stringify(postAt(hh, 40, 8)), "handheld is seeded: the same seed draws the same shake, another seed another");
ok(Math.abs(postAt(hh, 40).dx) <= 18 + 1e-9 && postAt(hh, 0).dx === 0, "handheld stays small and fades in from nothing");
const whip = [{ t: 0, size: "medium", move: "whip_left" }] as CamKey[];
ok(postAt(whip, 0).blur === 0 && postAt(whip, 4).blur > 20 && postAt(whip, 4).blurDir === "x" && postAt(whip, 12).blur === 0 && near(postAt(whip, 12).dx, 0, 1e-6), "whip: a horizontal smear that peaks mid-swing and clears");
ok(postAt([{ t: 0, size: "medium", move: "rack" }], 0).blur === 0 && postAt([{ t: 0, size: "medium", move: "rack" }], 12).blur > 2, "rack focus stand-in breathes the focus");
// a lasting offset eases away over the next key's arrival; a cut drops it
const carry = [{ t: 0, size: "medium", move: "pan_left" }, { t: 0.5, size: "close" }] as CamKey[];
const end = postAt([{ t: 0, size: "medium", move: "pan_left" }, { t: 0.5, size: "close", cut: true }], 59);
ok(Math.abs(postAt(carry, 60).dx - end.dx) < 3 && near(postAt(carry, 60 + ARRIVE).dx, 0) && postAt([{ t: 0, size: "medium", move: "pan_left" }, { t: 0.5, size: "close", cut: true }], 60).dx === 0, "a pan's offset carries into the next key and eases away; a cut drops it");
ok([0, 1, 59, 60, 119, 120, 500, -3].every((f) => { try { postAt([{ t: 0, size: "wide", move: "pan_left" }, { t: 0.5, size: "close", move: "nonsense" }, { t: NaN, size: "two", move: "dutch@x" } as unknown as CamKey], f); return true; } catch { return false; } }), "odd keys and frames never throw");

// ───────────── moves on the stages' own channels ─────────────
const fx = fixtures();
/** the picnic, with the crate in the place and the two balls kicked at it: one goes wide, one hits */
const toon = clone(fx.find((x) => x.name.startsWith("picnic"))!.timeline);
{ const st = toon.staging as Staging; st.sets[0].pieces = [...st.sets[0].pieces, { id: "cancrate", kind: "thing", x: 78, thing: "cancrate" } as never]; st.shots[0].actions = [{ t: 0.4, kind: "kick", who: "tarek", thing: "football", to: "off", result: "miss" }] as never; st.shots[1].actions = [{ t: 0.4, kind: "kick", who: "ronny", thing: "football", to: "cancrate", result: "hit" }] as never; }
const flat = fx.find((x) => x.name.startsWith("fish"))!.timeline;
const play = (tl: SceneTimeline, i: number, f: number) => { const m = computeTimelineMeta(tl, null); const from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0); return playScene(tl, tl.scenes[i], i, Math.min(f, m.sceneFrames[i] - 1), m.sceneFrames[i], from); };
const lenOf = (tl: SceneTimeline, i: number) => computeTimelineMeta(tl, null).sceneFrames[i];

const n0 = lenOf(flat, 0);
{ const t = clone(flat); (t.staging as Staging).shots[0].cam = [{ t: 0, size: "medium" }, { t: 0.5, size: "medium", cut: true, move: "shake" }]; ok(play(t, 0, Math.round(n0 / 2)).shake !== 0 && play(t, 0, Math.round(n0 / 2) + 10).shake === 0, "shake: an impact on the stages' own shake channel"); }

// ───────────── joins ─────────────
ok(readJoin("a")?.id === "a" && readJoin({ id: "a", d: 0.6 })?.sec === 0.6 && readJoin({ id: " a ", d: -1 })?.sec === undefined, "a name and a length read");
ok([undefined, null, 7, "", " ", {}, { id: 3 }, [], { d: 2 }].every((x) => { try { return readJoin(x) === null; } catch { return false; } }), "junk joins read as none, never throw");
const frames = [90, 100, 12], stT = (js: unknown[], sets: number[] = js.map((_, i) => i)): Staging => ({ sets: [], shots: js.map((x, i) => ({ set: sets[i], cam: [{ t: 0, size: "wide" }], ...(x !== undefined ? { join: x } : {}) })) } as unknown as Staging);
const own = Object.entries(JOINS).flatMap(([style, l]) => (l ?? []).map((d) => ({ style, d })));
for (const { style, d } of own) {
  const sets = d.needs === "samePlace" ? [0, 0, 0] : [0, 1, 2], p = transitionInto(stT([undefined, { id: d.id }, { id: d.id }], sets), 1, 30, frames, style), short = transitionInto(stT([undefined, { id: d.id }, { id: d.id }], sets), 2, 30, frames, style);
  ok(p && p.join.id === d.id && p.outFrames <= 36 && p.inFrames <= 40 && p.outFrames + p.inFrames > 0, `${style} ${d.id}: fits into the two shots`); ok(!short || short.inFrames <= Math.floor(12 * 0.4), `${style} ${d.id}: never more than 40% of a short shot`);
  ok(transitionInto(stT([{ id: d.id }]), 0, 30, frames, style)?.overlap !== true && (transitionInto(stT([{ id: d.id }]), 0, 30, frames, style)?.outFrames ?? 0) === 0, `${style} ${d.id}: the first shot has nothing to hold`);
  if (d.needs) ok(!transitionInto(stT([undefined, { id: d.id }], d.needs === "samePlace" ? [0, 1] : [0, 0]), 1, 30, frames, style), `${style} ${d.id}: only where it belongs`);
  const other = Object.keys(JOINS).find((q) => q !== style && !JOINS[q as keyof typeof JOINS].some((x) => x.id === d.id)); if (other) ok(!transitionInto(stT([undefined, { id: d.id }], sets), 1, 30, frames, other), `${d.id} is ${style}'s own: ${other} cuts`);
}
ok(["hard", "nobody_has_this", "dissolve"].every((id) => transitionInto(stT([undefined, { id }]), 1, 30, frames) === null) && transitionInto(null, 1, 30, frames) === null && transitionInto(stT([undefined, { id: "x" }]), 9, 30, frames) === null, "a name nobody has, no staging and no shot are hard cuts");
const sumFrames = (tl: SceneTimeline) => computeTimelineMeta(tl, null).durationInFrames;
{ const t = clone(flat); (t.staging as Staging).shots.forEach((s, i) => { if (i) s.join = { id: own.length ? own[i % own.length].d.id : "hard" }; }); ok(sumFrames(t) === sumFrames(flat), "joins never change the reel's length"); }

// ───────────── the contact bus ─────────────
for (const { name, timeline } of fx) {
  const list = contactsFor(timeline.staging as Staging, timeline);
  const total = sumFrames(timeline);
  ok(list.every((c, i) => (CONTACT_KINDS as readonly string[]).includes(c.kind) && Number.isFinite(c.x) && Number.isFinite(c.y) && c.strength >= 0 && c.strength <= 1 && c.f >= 0 && c.f < total + 40 && (i === 0 || list[i - 1].f <= c.f)), `${name}: contacts are typed, finite, in range and in time order`);
  ok(contactsFor(timeline.staging as Staging, timeline) === list, `${name}: contacts are computed once per staging (cached)`);
}
const kicks = contactsFor(toon.staging as Staging, toon);
ok(kicks.some((c) => c.kind === "strike") && kicks.some((c) => c.kind === "hit" && c.on === "cancrate"), "retro3d: the kicks strike the ball and hit the crate");
// the picture and the bus agree: on each hit's frame playActions bursts at the same place
const meta = computeTimelineMeta(toon, null);
const starts = meta.sceneFrames.map((_, i) => meta.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0));
// (the picture shows a flight's arrival frame as the last flight frame, so its burst is first drawn one frame on, aged 1)
ok(kicks.some((c) => c.kind === "hit") && kicks.filter((c) => c.kind === "hit").every((c) => { const pl = playScene(toon, toon.scenes[c.shot], c.shot, c.f + 1 - starts[c.shot], meta.sceneFrames[c.shot], starts[c.shot]); return pl.act.bursts.some((b) => b.age === 1 && Math.abs(b.x - c.x) < 1 && Math.abs(b.y - c.y) < 1); }), "every hit lands on the frame and the spot the picture bursts on");
ok(play(toon, kicks[0].shot, kicks[0].at).contacts.some((c) => c.age === 0), "the play state carries this shot's contacts with their age");
const stick = clone(fx.find((x) => x.name.startsWith("gym"))!.timeline);
{ const s = (stick.staging as Staging).shots[0]; s.fx = [{ t: s.actions![0].t, at: "boy", text: "ধপাস!" }]; }
const falls = contactsFor(stick.staging as Staging, stick);
ok(falls.some((c) => c.kind === "fall" && c.on === "boy"), "lightShadow: the boy's fall hits the floor");
ok(falls.some((c) => c.text === "ধপাস!"), "a sound word written at the moment names its contact");
ok(contactsFor(toon.staging as Staging, toon, 60).every((c, i) => Math.abs(c.f - kicks[i].f * 2) <= 1), "contacts can be asked for in another frame rate");
// the set: a knock and a slam
const door = clone(flat);
const ds = door.staging as Staging;
ds.sets[0] = { ...ds.sets[0], place: "room", backdrop: "none", pieces: [{ id: "door", kind: "door", x: 50 }] } as never;
ds.shots[0].setKeys = [{ t: 0.1, piece: "door", open: 1, over: 0.3 }, { t: 0.5, piece: "door", open: 0, over: 0.2 }, { t: 0.8, piece: "door", knock: 1 }];
const dl = contactsFor(ds, door);
ok(dl.filter((c) => c.kind === "slam").length === 1 && dl.filter((c) => c.kind === "knock").length === 3, "a door slammed shut is one slam; a knock is three raps");
const soft = clone(door); (soft.staging as Staging).shots[0].setKeys = [{ t: 0.1, piece: "door", open: 1 }, { t: 0.5, piece: "door", open: 0, over: 1.5 }];
ok(!contactsFor(soft.staging as Staging, soft).some((c) => c.kind === "slam"), "a slow close is no slam");
ok([null, undefined, { shots: "x" }, { sets: [], shots: [] }, { sets: [{}], shots: [{ actions: [{ kind: "kick", t: "x" }], setKeys: [null], fx: [7] }] }].every((s) => { try { return Array.isArray(contactsFor(s as unknown as Staging, { ...flat, staging: s } as SceneTimeline)); } catch { return false; } }), "junk stagings give a list, never throw");

// ── the planned camera: one solution per cut, and every move goes one way without a jump
{
  const us = Array.from({ length: 13 }, (_, i) => i / 12), eyes = (t: SceneTimeline[], l = us) => { const m = new Map<number, { cam: Cam; k: number }[]>(); for (const { i, q } of lensLooks(t, l)) (m.get(i) ?? m.set(i, []).get(i)!).push({ cam: q.cam, k: (q.lens?.pic ?? q).faces[0]?.r ?? 0 }); return [...m.values()]; };
  const still = eyes(lensReels("halftoneComic", ["wide-front", "two-low"])); ok(still.every((l) => l.every((q) => JSON.stringify(q.cam) === JSON.stringify(l[0].cam))), "without a move the camera is one and the same from the first frame of a cut to its last");
  const back = lensReels("halftoneComic", ["wide-front", "two-low"]), last = eyes(back, [...us].reverse()); ok(still.every((l, i) => JSON.stringify(l[0].cam) === JSON.stringify(last[i][last[i].length - 1].cam)), "any frame can be asked for first: the camera is the same");
  for (const [kind, amount] of [["creep", 0.08], ["push", 0.3], ["pull", 0.4], ["arc", 25], ["crane", 0.8], ["pan", 0.3], ["track", 0.3]] as const) for (const style of ["halftoneComic", "rubberHose"]) {
    const runs = eyes(lensReels(style, ["two-three"], { kind, amount })), step = (a: Cam, b: Cam) => (a.kind === "lens" && b.kind === "lens" ? Math.hypot(a.eye[0] - b.eye[0], a.eye[1] - b.eye[1], a.eye[2] - b.eye[2]) + Math.abs(a.yaw - b.yaw) / 6 : a.kind === "crop" && b.kind === "crop" ? Math.hypot(a.tx - b.tx, a.ty - b.ty) / 100 + Math.abs(a.s - b.s) * 5 : 99);
    const all = runs.map((l) => { const d = l.slice(1).map((q, i) => step(l[i].cam, q.cam)), sum = d.reduce((a, b) => a + b, 0); return { sum, jump: Math.max(...d) / Math.max(0.05, sum) }; });
    ok(all.every((q) => Number.isFinite(q.sum) && (q.sum < 0.05 || q.jump < 0.4)), `${style}: a ${kind} runs without a jump`); ok(all.some((q) => q.sum > 0.08), `${style}: a ${kind} is seen to move`);
    if (kind === "push") ok(runs.every((l) => l[l.length - 1].k >= l[0].k * 0.97), `${style}: a push never ends further away`); if (kind === "pull") ok(runs.some((l) => l[l.length - 1].k < l[0].k * 0.95), `${style}: a pull ends further away`);
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
console.log("All camera checks passed");
