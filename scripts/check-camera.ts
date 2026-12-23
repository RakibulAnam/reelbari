/**
 * Camera moves, transitions and the contact bus (MASTER §6 item 10, 06 §3, 07 §7.2, A16j), checked without drawing:
 *  - move words read leniently (aliases, directions, targets, amounts) and junk never throws;
 *  - each move resolves into the channels both stages already read (push, camFrom → cam glide, shake) or into the
 *    post transform MainVideo applies, continuously (no jumps), deterministically, and never showing an edge;
 *  - transitions read from `shot.transition` or the v2 `bridge`, fit inside the frames the shots already have, and
 *    an old reel gets none;
 *  - contacts land on the very frame and place the picture shows the hit (checked against playActions' bursts);
 *  - old reels: the stage-golden fingerprint is unchanged and no camera move or transition appears.
 *   npm run check:camera
 */
import { lensLooks, lensReels } from "./lens-scenes";
import type { Cam } from "../src/remotion/stage/cam";
import { readFileSync } from "node:fs";
import type { SceneTimeline } from "../src/remotion/schema";
import { ARRIVE, CAM_MOVES, camPostAt, coverFor, parseMove, postTransform, shotHasMoves } from "../src/remotion/stage/camera2";
import { CONTACT_KINDS, contactsFor } from "../src/remotion/stage/contact";
import { playScene } from "../src/remotion/stage/play";
import type { CamKey, Staging } from "../src/remotion/stage/types";
import { fromBridge, readTransition, transitionInto, TRANSITIONS } from "../src/remotion/transitions/plan";
import { transitionLook } from "../src/remotion/transitions/Transition";
import { computeTimelineMeta } from "../src/remotion/utils";
import { fixtures, GOLDEN_FILE, stageGolden } from "./stage-golden";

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
const toon = fx.find((x) => x.name.startsWith("picnic"))!.timeline;
const flat = fx.find((x) => x.name.startsWith("fish"))!.timeline;
const withCam = (tl: SceneTimeline, shot: number, cam: CamKey[]): SceneTimeline => { const t = clone(tl); (t.staging as Staging).shots[shot].cam = cam; return t; };
const play = (tl: SceneTimeline, i: number, f: number) => { const m = computeTimelineMeta(tl, null); const from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0); return playScene(tl, tl.scenes[i], i, Math.min(f, m.sceneFrames[i] - 1), m.sceneFrames[i], from); };
const lenOf = (tl: SceneTimeline, i: number) => computeTimelineMeta(tl, null).sceneFrames[i];

// old reels: nothing changes
ok(JSON.stringify(stageGolden()) === JSON.stringify(JSON.parse(readFileSync(GOLDEN_FILE, "utf8"))), "old reels: the stage-golden fingerprint is unchanged");
ok(fx.every(({ timeline }) => timeline.scenes.every((_, i) => { const n = lenOf(timeline, i); return [0, Math.floor(n / 2), n - 1].every((f) => play(timeline, i, f).camMove === null); })), "old reels: no camera move anywhere");
ok(fx.every(({ timeline }) => timeline.scenes.every((_, i) => transitionInto(timeline.staging as Staging, i, timeline.fps, computeTimelineMeta(timeline, null).sceneFrames) === null)), "old reels: no transition anywhere (hard cuts, as before)");

const n0 = lenOf(flat, 0);
const base = play(flat, 0, n0 - 1).push;
const pushed = withCam(flat, 0, [{ t: 0, size: "medium", move: "push@0.3" }]);
ok(near(play(pushed, 0, 0).push, play(withCam(flat, 0, [{ t: 0, size: "medium" }]), 0, 0).push) && Math.abs(play(pushed, 0, n0 - 1).push / play(withCam(flat, 0, [{ t: 0, size: "medium" }]), 0, n0 - 1).push - 1.3) < 0.02, "push: the stage push grows by its amount over the key");
ok(base > 0, "(the base push is a number)");
const crash = withCam(flat, 0, [{ t: 0, size: "medium" }, { t: 0.5, size: "medium", cut: true, move: "crash" }]);
ok(play(crash, 0, Math.round(n0 / 2) + 8).push > 1.5 && play(crash, 0, Math.round(n0 / 2) - 2).push < 1.2, "crash zoom: a fast punch in at its key");
const cast = (tl: SceneTimeline, i: number) => play(tl, i, Math.floor(lenOf(tl, i) / 2)).actors.map((a) => a.who);
const two = cast(flat, 0);
if (two.length >= 2) {
  const [a, b] = two;
  const pan = withCam(flat, 0, [{ t: 0, size: "medium", on: a, move: `pan:${b}` }]);
  const mid = play(pan, 0, Math.floor(n0 / 2)), last = play(pan, 0, n0 - 1);
  ok(mid.camFrom?.on === a && mid.cam.on === b && mid.glide > 0.2 && mid.glide < 0.8 && last.glide > 0.99, "pan onto a person: the stages glide camFrom → cam across the key");
  const rack = withCam(flat, 0, [{ t: 0, size: "medium", on: a, move: `rack:${b}` }]);
  ok(play(rack, 0, 2).glide < 0.05 && play(rack, 0, 30).cam.on === b && play(rack, 0, 30).glide > 0.95, "rack focus: the subject changes within a short pull");
  const wp = withCam(flat, 0, [{ t: 0, size: "medium", on: a, move: `whip:${b}` }]);
  ok(play(wp, 0, 3).glide === 0 && play(wp, 0, 6).glide === 1 && play(wp, 0, 6).cam.on === b, "whip onto a person: the subject switches under the smear");
  const ghost = withCam(flat, 0, [{ t: 0, size: "medium", on: a, move: "pan:nobody_here" }]);
  ok(play(ghost, 0, n0 - 1).cam.on === a, "a move onto somebody not in the shot leaves the framing alone");
  // after a pan onto b, the next key glides on from b (not from where the pan began)
  const chain = withCam(flat, 0, [{ t: 0, size: "medium", on: a, move: `pan:${b}` }, { t: 0.6, size: "wide" }]);
  ok(play(chain, 0, Math.round(n0 * 0.6) + 2).camFrom?.on === b, "the key after a pan glides on from where the pan ended");
} else ok(false, "rubberHose has two people to pan between");
const orbit = withCam(flat, 0, [{ t: 0, size: "medium", move: "orbit" }]);
ok(play(orbit, 0, n0 - 1).cam.angle === "side" && play(orbit, 0, 0).glide < 0.01, "orbit-lite: round to the side angle");
const crane = withCam(flat, 0, [{ t: 0, size: "wide", move: "crane_up" }]);
ok(play(crane, 0, n0 - 1).cam.angle === "high", "crane up ends looking down from high");
const shake = withCam(flat, 0, [{ t: 0, size: "medium" }, { t: 0.5, size: "medium", cut: true, move: "shake" }]);
ok(play(shake, 0, Math.round(n0 / 2)).shake !== 0 && play(shake, 0, Math.round(n0 / 2) + 10).shake === 0, "shake: an impact on the stages' own shake channel");
ok(play(withCam(flat, 0, [{ t: 0, size: "medium", move: "handheld" }]), 0, 40).camMove?.post.dx !== undefined, "the play state carries the post transform for the stages");

// ───────────── transitions ─────────────
const rt = (x: unknown) => readTransition(x);
ok(rt("dissolve")?.kind === "dissolve" && rt("Cross Fade")?.kind === "dissolve" && rt("dip_white")?.color === "#ffffff" && rt("whip_right")?.dir === -1 && rt("page_turn")?.kind === "page", "transition words and aliases read");
ok(rt("dissolve@0.6")?.sec === 0.6 && rt({ kind: "iris", d: 0.8, color: "#112233" })?.color === "#112233", "a length and a colour read");
ok([undefined, 7, "", "warp_speed", { kind: 3 }, [], { color: "red" }].every((x) => { try { return rt(x) === null; } catch { return false; } }), "junk transitions read as none, never throw");
ok(TRANSITIONS.every((k) => rt(k)?.kind === k), "every transition kind reads as itself");
ok(fromBridge({ kind: "stitch", via: "whip" }) === "whip" && fromBridge({ kind: "time_skip" }) === "dip" && fromBridge({ kind: "memory" }) === "dissolve" && fromBridge({ kind: "match_cut" }) === "match" && fromBridge({ kind: "portal" }) === "iris" && fromBridge({ kind: "cut" }) === null && fromBridge({ kind: "stitch" }) === null, "v2 bridges map onto transitions");
const frames = [90, 100, 12];
const stT = (tr: unknown[], bridge?: unknown): Staging => ({ sets: [], shots: tr.map((x, i) => ({ cam: [{ t: 0, size: "wide" }], ...(x !== undefined ? { transition: x } : {}), ...(i === 1 && bridge ? { bridge } : {}) })) } as unknown as Staging);
const dis = transitionInto(stT([undefined, "dissolve"]), 1, 30, frames)!;
ok(dis.kind === "dissolve" && dis.overlap && dis.inFrames === 12 && dis.outFrames === 0, "dissolve: 12 frames over the start of the shot, overlapping");
const dip = transitionInto(stT([undefined, "dip"]), 1, 60, frames)!;
ok(dip.outFrames === 14 && dip.inFrames === 14 && dip.color === "#000000", "dip: halves on both sides, scaled to the frame rate");
ok(transitionInto(stT([undefined, undefined, "iris"]), 2, 30, frames)!.inFrames <= Math.floor(12 * 0.4), "a transition never takes more than 40% of a short shot");
ok(transitionInto(stT(["dissolve"]), 0, 30, frames) === null && transitionInto(stT(["dip"]), 0, 30, frames)?.outFrames === 0, "the first shot: no overlap, only an entrance");
ok(transitionInto(stT([undefined, undefined], { kind: "stitch", via: "dark" }), 1, 30, frames)?.kind === "dip" && transitionInto(stT([undefined, "cut"], { kind: "memory" }), 1, 30, frames) === null, "the bridge is used when no transition is written; a written cut wins");
ok(transitionInto(null, 1, 30, frames) === null && transitionInto(stT([undefined, "whip"]), 9, 30, frames) === null, "missing stagings and shots give none");
const sumFrames = (tl: SceneTimeline) => computeTimelineMeta(tl, null).durationInFrames;
const tlT = clone(flat); (tlT.staging as Staging).shots.forEach((s, i) => { if (i) (s as unknown as { transition: string }).transition = TRANSITIONS[i % TRANSITIONS.length]; });
ok(sumFrames(tlT) === sumFrames(flat), "transitions never change the reel's length");
ok(TRANSITIONS.filter((k) => k !== "cut").every((k) => { const p = transitionInto(stT([undefined, k]), 1, 30, frames)!; return [0, 0.5, 1].every((q) => { const a = transitionLook(p, "in", q, 3, "u"), b = transitionLook(p, "out", q, 3, "u"); return typeof a === "object" && typeof b === "object"; }); }), "every transition has a look at every point of both halves");
const smash = transitionInto(stT([undefined, "smash"]), 1, 30, frames)!;
ok(Number(transitionLook(smash, "in", 0, 0, "u").overlay?.opacity) <= 0.7, "the smash cut's white pop stays under 0.7 (photosensitivity)");
ok(transitionLook(transitionInto(stT([undefined, "glitch"]), 1, 30, frames)!, "in", 0.2, 5, "u").overlay === undefined, "the glitch never flashes the whole frame");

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
const stick = fx.find((x) => x.name.startsWith("gym"))!.timeline;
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
