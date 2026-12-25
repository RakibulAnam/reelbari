/**
 * Checks the edit layer (MASTER §1.9.1 A-1 replays, variants and branches; §1.9.2 A-2 stitched takes):
 *  - the lenient readers (links, replay words on camera keys, stitches) never throw and repair what they can;
 *  - the solver's clocks: a replay at speed 1 is the very same frames, slow motion ends on the moment, a rewind runs
 *    back, a freeze holds; a variant re-stages only what it varies and keeps the source's seed; a branch undoes ending A;
 *  - a stitched take's camera drift is continuous across every seam, and its seams fit inside the shots' own frames;
 *  - reels with no link or stitch: an empty plan, the same transitions and the same total timing;
 *  - the real stage draws every mode in every 2D style (server markup), the replay's markup equal to the source's;
 *  - PIXELS (renderStill): a replay re-rendered from the source's seedKey matches the source pixel for pixel, and a
 *    stills sheet of every mode is written to test-videos/edit/ (skip both with --fast).
 *
 *   npx tsx scripts/check-edit.ts [--fast]      (npm run check:edit)
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Internals } from "remotion";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { computeTimelineMeta } from "../src/remotion/utils";
import { ensureStaging } from "../src/remotion/stage/direct";
import { toStaging } from "../src/remotion/stage/fromdirection";
import { shotSeed, shotSeedKey } from "../src/remotion/stage/seed";
import { StageScene } from "../src/remotion/stage/Stage";
import { playScene } from "../src/remotion/stage/play";
import type { Staging } from "../src/remotion/stage/types";
import { transitionInto } from "../src/remotion/transitions";
import { EditFrame, composeShot, frozenAt, markerFrame, planEdits, readEdit, readEditWord, readStitch, runDrift, sourceFrame, withoutStitched, type ShotEdit } from "../src/remotion/edit";

let passed = 0, failed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const safe = <T,>(f: () => T): T | Error => { try { return f(); } catch (e) { return e as Error; } };
const FAST = process.argv.includes("--fast");

// ───────────── a test reel: a trick, its replays, a what-if, two endings and a stitched oner ─────────────
function build(style: string): { timeline: SceneTimeline; notes: string[] } {
  const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
  const [hero, rival] = raw.characters.map((c: { id: string }) => c.id);
  const base = raw.scenes[0];
  const scene = (id: string, sec = 3) => ({ ...base, id, voiceover: "একটা ছোট্ট গল্প।", headline: id, durationSec: sec, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null, narrated: true });
  const ids = ["trick", "again", "slow", "rew", "freeze", "instant", "whatif", "end_a", "end_b", "room", "pass", "dark", "whip", "door", "push"];
  raw.scenes = ids.map((id) => scene(id));
  const two = (moodH = "neutral", moodR = "happy") => [{ who: hero, at: 0, spot: "left", act: "idle", mood: moodH }, { who: rival, at: 0, spot: "right", act: "idle", mood: moodR }];
  const direction = {
    seed: 909,
    sets: [
      { place: "room", light: "day", wall: "#bfe0d2", floor: "#b9644c", pieces: [{ id: "door", kind: "door", x: 86 }, { id: "lamp", kind: "lamp", x: 14 }] },
      { place: "outdoor", light: "day", backdrop: "village", pieces: [{ id: "tree", kind: "tree", x: 82 }] },
      { place: "room", light: "night", wall: "#d9c7a0", floor: "#6b4a3a", pieces: [{ id: "window", kind: "window", x: 30 }] },
    ],
    shots: [
      { id: "trick", set: 0, camera: [{ at: 0, shot: "wide" }], actors: two(), actions: [{ at: 0.4, kind: "hit", who: rival, to: hero }] },
      { set: 0, camera: [{ at: 0, shot: "wide" }], actors: two(), link: { kind: "repeat", of: "trick" } },
      { set: 0, camera: [{ at: 0, shot: "close", on: hero, move: "slowmo" }], actors: two(), link: { kind: "repeat", of: "trick", vary: ["cam", "time"] }, time: { speed: 0.3 } },
      { set: 0, camera: [{ at: 0, shot: "wide", move: "rewind@2" }], actors: two(), link: { kind: "repeat", of: "trick" } },
      { set: 0, camera: [{ at: 0, shot: "medium", on: rival, move: "freeze" }], actors: two(), link: { kind: "repeat", of: "trick", vary: ["cam"] } },
      { set: 0, camera: [{ at: 0, shot: "wide", move: "instant_replay" }], actors: two(), link: { kind: "repeat", of: "trick" } },
      { set: 0, camera: [{ at: 0, shot: "wide", move: "split_screen" }], actors: two("happy", "shock"), actions: [{ at: 0.4, kind: "hit", who: hero, to: rival }], link: { kind: "variant", of: "trick", vary: ["actors"] } },
      { id: "end_a", set: 0, camera: [{ at: 0, shot: "wide" }], actors: two("sad", "happy"), actions: [{ at: 0.3, kind: "fall", who: hero }] },
      { set: 0, camera: [{ at: 0, shot: "wide" }], actors: two("happy", "neutral"), link: { kind: "branch", of: "trick" } },
      { set: 2, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "walk", mood: "neutral" }] },
      { set: 1, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "center", act: "walk", mood: "neutral" }], bridge: { kind: "stitch", via: "pass_behind", run: "oner1" } },
      { set: 2, camera: [{ at: 0, shot: "medium", on: hero }], actors: [{ who: hero, at: 0, spot: "center", act: "idle", mood: "nervous" }], bridge: { kind: "stitch", via: "dark", run: "oner1" } },
      { set: 1, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "right", act: "walk", mood: "happy" }], bridge: { kind: "stitch", via: "whip", run: "oner1" } },
      { set: 0, camera: [{ at: 0, shot: "wide" }], actors: two(), bridge: { kind: "stitch", via: "door", run: "oner1" } },
      { set: 2, camera: [{ at: 0, shot: "wide" }], actors: two("happy", "happy"), bridge: { kind: "stitch", via: "push_through", run: "oner1" } },
    ],
  };
  const t0 = SceneTimelineSchema.parse({ ...raw, template: style, sfx: false });
  const { staging, notes } = toStaging(direction, t0);
  return { timeline: { ...t0, staging }, notes };
}

// ───────────── readers ─────────────
{
  ok(readEditWord("slowmo@0.25")?.mode === "slowmo" && readEditWord("slowmo@0.25")?.amount === 0.25, "an edit word reads its mode and amount");
  ok(readEditWord("Split Screen")?.marker === "split", "a marker word reads in any case and spacing");
  ok(readEditWord("push") === null && readEditWord(42) === null && readEditWord(null) === null, "a camera move or junk is no edit word");
  const junk: unknown[] = [null, undefined, 5, "x", {}, { shots: null }, { shots: [null, 3, "y"] }, { shots: [{ link: { of: 7 } }] }];
  ok(junk.every((j) => !(safe(() => readEdit(j as Staging, 0)) instanceof Error) && !(safe(() => readStitch(j as Staging, 1)) instanceof Error)), "the readers never throw on junk");
  ok(junk.every((j) => !(safe(() => planEdits({ scenes: [], staging: j } as unknown as SceneTimeline, [], 30)) instanceof Error)), "the planner never throws on junk");
  const st = { sets: [], shots: [{ id: "a", cam: [] }, { id: "b", cam: [], link: { kind: "repeat", of: "b", vary: [] } }, { cam: [], link: { kind: "repeat", of: "zz", vary: [] } }, { cam: [{ t: 0, size: "wide", move: "rewind@-3" }], link: { kind: "repeat", of: "a", vary: [] } }] } as unknown as Staging;
  ok(readEdit(st, 1) === null && readEdit(st, 2) === null, "a link to itself or to a missing shot is no link");
  const r3 = readEdit(st, 3);
  ok(r3?.mode === "rewind" && r3.speed === 3 && r3.badge === true, "a rewind word on the camera: a rewind at 3x, with its badge");
  const st2 = { sets: [], shots: [{ id: "a", cam: [] }, { cam: [], time: { speed: 0.25 }, link: { kind: "repeat", of: "a", vary: ["time"] } }, { cam: [], replay: { mode: "freeze", at: 0.7, badge: "থামো!" }, link: { kind: "repeat", of: "a", vary: [] } }, { cam: [], link: { kind: "branch", of: "a", vary: [] } }] } as unknown as Staging;
  ok(readEdit(st2, 1)?.mode === "slowmo" && readEdit(st2, 1)?.speed === 0.25, "time.speed 0.25 alone reads as slow motion");
  ok(readEdit(st2, 2)?.mode === "freeze" && readEdit(st2, 2)?.at === 0.7 && readEdit(st2, 2)?.badge === "থামো!", "a stored replay object: a freeze at 0.7 with a written badge");
  ok(readEdit(st2, 3)?.marker === "rewind" && readEdit(st2, 3)?.mode === "plain", "a branch is announced by a rewind by default, with no replay overlay");
  const s3 = { sets: [], shots: [{ cam: [] }, { cam: [], bridge: { kind: "stitch", via: "pass_behind", run: "Oner1" } }, { cam: [], bridge: "stitch" }, { cam: [], bridge: { kind: "memory" } }] } as unknown as Staging;
  ok(readStitch(s3, 1)?.via === "pass_behind" && readStitch(s3, 1)?.run === "oner1", "a stitch reads its wipe and its run");
  ok(readStitch(s3, 2)?.via === null && readStitch(s3, 2)?.run === "oner", "a bare stitch is a plain cut in the default run");
  ok(readStitch(s3, 3) === null && readStitch(s3, 0) === null, "other bridges and the first shot have no seam");
}

// ───────────── the solver's clocks ─────────────
{
  const base: ShotEdit = { kind: "repeat", src: 0, vary: [], mode: "plain", window: [0, 1], at: 1, badge: false, marker: "none", splitFocus: 0.6, index: 1, frames: 90, srcFrames: 90, tl: {} as SceneTimeline, same: true, other: 0, otherFrames: 90, markerFrames: 0 };
  ok(Array.from({ length: 90 }, (_, f) => sourceFrame(base, f) === f).every(Boolean), "a plain replay of the same length shows the very same frames");
  const slow = { ...base, mode: "slowmo" as const, speed: 0.25 };
  ok(Math.abs((sourceFrame(slow, 89) ?? 0) - 89) < 0.5 && (sourceFrame(slow, 0) ?? 0) > 60, "slow motion ends on the moment that mattered");
  ok((sourceFrame(slow, 11)! % 1) !== 0, "slow motion runs on in-between frames (smooth, not stepped)");
  const rew = { ...base, mode: "rewind" as const };
  ok(sourceFrame(rew, 0) === 89 && sourceFrame(rew, 89) === 0 && (sourceFrame(rew, 40)! < sourceFrame(rew, 20)!), "a rewind runs the source backwards");
  const fr = { ...base, mode: "freeze" as const, at: 0.5 };
  ok(sourceFrame(fr, 60) === 45 && sourceFrame(fr, 89) === 45 && frozenAt(fr, 60) && !frozenAt(fr, 10), "a freeze-frame stops on its moment and holds");
  const longer = { ...base, frames: 120 };
  ok(sourceFrame(longer, 119) === 89 && sourceFrame(longer, 0) === 0, "a plain replay in a longer shot is fitted to it");
  const variant = { ...base, kind: "variant" as const, marker: "rewind" as const, markerFrames: 20, other: 0 };
  ok(sourceFrame(variant, 5) === null && markerFrame(variant, 0) === 89 && markerFrame(variant, 19) === 0 && sourceFrame(variant, 20) === 0 && sourceFrame(variant, 89) === 89, "a variant: the last shot rewinds, then the source re-runs from its start, fitted");
  const branch = { ...base, kind: "branch" as const, marker: "split" as const };
  ok(sourceFrame(branch, 10) === null && markerFrame(branch, 0) === 0 && markerFrame(branch, 89) === 89, "a branch plays its own frames; the split keeps pace beside it");
}

// ───────────── the test reel: plan, re-staging, seeds, branch, stitched take ─────────────
const { timeline: reel, notes } = build("rubberHose");
const tl = ensureStaging(reel);
const st = tl.staging as Staging;
const meta = computeTimelineMeta(tl, null);
const plan = planEdits(tl, meta.sceneFrames, tl.fps);
{
  ok(st.shots.length === 15 && st.shots[1].link?.of === "trick", `the director's links survive the stage validator${notes.length ? ` (notes: ${notes.slice(0, 3).join(" | ")})` : ""}`);
  ok(st.shots[2].cam.some((k) => k.move === "slowmo") && st.shots[3].cam.some((k) => k.move === "rewind@2"), "edit words on camera keys survive the validator");
  ok(plan.any && plan.shots[0] === null && plan.shots[1]?.same === true, "a plain replay re-uses the reel's own staging (nothing re-staged)");
  ok(plan.shots[2]?.mode === "slowmo" && plan.shots[2]?.speed === 0.3 && plan.shots[2]?.same === false, "a slow replay with a new camera re-stages the source");
  const composed = (plan.shots[2]!.tl.staging as Staging).shots[0];
  ok(composed.cam[0].size === "close" && composed.actions === st.shots[0].actions && composed.actors === st.shots[0].actors, "vary cam: only the camera keys are the replay's");
  ok(shotSeed(plan.shots[2]!.tl.staging as Staging, 0) === shotSeed(st, 0) && shotSeedKey(st, 2) === shotSeedKey(st, 0), "the re-staged source draws with the source's own seed");
  ok(plan.shots[3]?.mode === "rewind" && plan.shots[3]?.speed === 2, "the rewind word plans a rewind at 2x");
  ok(plan.shots[4]?.mode === "freeze" && plan.shots[5]?.mode === "instant", "freeze-frame and instant replay are planned");
  const v = plan.shots[6]!;
  const vshot = (v.tl.staging as Staging).shots[0];
  ok(v.kind === "variant" && v.marker === "split" && vshot.actions?.[0]?.who === st.shots[6].actions?.[0]?.who && vshot.cam === st.shots[0].cam, "a variant swaps in its actors and actions, keeps the source's camera, and is split against it");
  ok(playScene(v.tl, v.tl.scenes[0], 0, 45, meta.sceneFrames[0], 0).actors.length === 2, "the variant's people stand where they stood in the source (keys with no spot are filled)");
  ok(composeShot(st.shots[0], st.shots[1], { kind: "repeat", vary: [] }) === st.shots[0], "a repeat that varies nothing is the source shot itself");
  const b = plan.shots[8]!;
  const bst = b.tl.staging as Staging;
  ok(b.kind === "branch" && b.marker === "rewind" && b.other === 7 && b.markerFrames > 0, "a branch rewinds ending A first");
  ok((bst.shots[7].actions ?? []).length === 0 && (st.shots[7].actions ?? []).length > 0 && bst.shots[8] === st.shots[8], "the branch is staged as if ending A never happened (ending A itself still plays)");
  // the stitched take
  ok([10, 11, 12, 13, 14].every((i) => plan.seams[i]?.run === "oner1") && plan.seams[9] === null, "the stitched shots have seams");
  ok([9, 10, 11, 12, 13, 14].every((i) => plan.runs[i]?.first === 9 && plan.runs[i]?.last === 14), "the take runs from its head shot to its last seam");
  ok([10, 11, 12, 13, 14].every((i) => plan.seams[i]!.inFrames <= meta.sceneFrames[i] * 0.4 && plan.seams[i]!.outFrames <= meta.sceneFrames[i - 1] * 0.4), "every seam fits in the frames the two shots already have");
  let smooth = true;
  for (let i = 10; i <= 14; i++) {
    const r0 = plan.runs[i - 1]!, r1 = plan.runs[i]!;
    const a = runDrift(r0, r0.offset + meta.sceneFrames[i - 1] - 1), c = runDrift(r1, r1.offset);
    if (Math.abs(c.scale - a.scale) > 0.002 || Math.abs(c.x - a.x) > 1) smooth = false;
  }
  ok(smooth, "the take's camera drift carries straight across every seam");
  const d0 = runDrift(plan.runs[9]!, 0);
  ok(d0.scale === 1 && d0.x === 0, "a take starts from the head shot's own framing");
  const tx = withoutStitched(tl.scenes.map((_, i) => transitionInto(st, i, tl.fps, meta.sceneFrames)), plan);
  ok([10, 11, 12, 13, 14].every((i) => tx[i] === null), "a stitched seam's generic wipe is left to the edit layer");
}

// ───────────── reels with no link: nothing changes ─────────────
{
  const plains: SceneTimeline[] = [...Object.values(SAMPLE_TIMELINES as Record<string, SceneTimeline>)];
  for (const f of ["ghost-story.json", "money-tree-story.json", "padma-explainer.json"]) {
    const t = safe(() => SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(path.join("scripts/fixtures", f), "utf8"))));
    if (!(t instanceof Error)) plains.push(t);
  }
  let empty = true, same = true;
  for (const t of plains) {
    const e = ensureStaging(t);
    const m = computeTimelineMeta(e, null);
    const p = planEdits(e, m.sceneFrames, e.fps);
    if (p.any) empty = false;
    const plans = e.scenes.map((_, i) => transitionInto(e.staging as Staging, i, e.fps, m.sceneFrames));
    if (withoutStitched(plans, p) !== plans) same = false;
  }
  ok(plains.length >= 3 && empty, `reels with no link get an empty edit plan (${plains.length} reels)`);
  ok(same, "and keep their very transition plans");
  // linking shots never changes the reel's length or any shot's frames
  const unlinked = { ...tl, staging: { ...st, shots: st.shots.map((s) => ({ ...s, link: undefined, bridge: undefined })) } } as SceneTimeline;
  const m2 = computeTimelineMeta(unlinked, null);
  ok(m2.durationInFrames === meta.durationInFrames && m2.sceneFrames.join() === meta.sceneFrames.join(), "links and stitches leave every shot's frames and the total unchanged");
}

// ───────────── the real stage draws every mode (server markup) ─────────────
{
  // a bare Remotion context around one frame: a composition (Freeze asks for its config), hooks allowed, a timeline
  // at 0, the frame set through a sequence offset
  const I = Internals as unknown as Record<string, React.Context<unknown>> & { VideoProvider: React.FC<{ children: React.ReactNode }> };
  const wrap = (ctx: React.Context<unknown>, value: unknown, el: React.ReactElement) => React.createElement(ctx.Provider, { value }, el);
  const comp = { id: "edit", width: 1080, height: 1920, fps: 30, durationInFrames: 100000, defaultProps: {}, component: () => null };
  const manager = { compositions: [comp], canvasContent: { type: "composition", compositionId: "edit" }, currentCompositionMetadata: { width: 1080, height: 1920, fps: 30, durationInFrames: 100000, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null, defaultSampleRate: null }, currentAssetMetadata: null, folders: [] };
  const video = (el: React.ReactElement) => wrap(I.CompositionManager, manager, React.createElement(I.VideoProvider, null, el));
  const hooks = (frame: number, el: React.ReactElement) => video(wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: { edit: 0 }, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false }, audioAndVideoTags: { current: [] } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
    wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null, localFrameEnd: 100000 }, el))))));
  for (const style of ["rubberHose", "lightShadow", "notebookDoodle"]) {
    const t = ensureStaging({ ...tl, template: style } as SceneTimeline);
    const m = computeTimelineMeta(t, null);
    const starts: number[] = [];
    m.sceneFrames.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
    const p = planEdits(t, m.sceneFrames, t.fps);
    const draw = (x: SceneTimeline, i: number) => React.createElement(StageScene, { scene: x.scenes[i], index: i, timeline: x, durationInFrames: m.sceneFrames[i], from: starts[i], totalFrames: m.durationInFrames } as never);
    const edit = (i: number, f: number) => renderToStaticMarkup(hooks(f, React.createElement(EditFrame, { edit: p, index: i, timeline: t, draw, durationInFrames: m.sceneFrames[i], uid: `ed${i}` })));
    // the plain replay's markup is the source's, frame for frame
    const same = [3, 36, 70].every((f) => {
      const a = safe(() => renderToStaticMarkup(hooks(f, draw(t, 0))));
      const b = safe(() => edit(1, f));
      return !(a instanceof Error) && !(b instanceof Error) && a === b;
    });
    ok(same, `${style}: a replay draws exactly what its source drew`);
    let bad: Error | null = null, size = 0;
    for (let i = 2; i < 15; i++) {
      for (const f of [0, 4, Math.round(m.sceneFrames[i] * 0.5), m.sceneFrames[i] - 3, m.sceneFrames[i] - 1]) {
        const r = safe(() => edit(i, f));
        if (r instanceof Error) bad = r; else size += r.length;
      }
    }
    ok(!bad && size > 50000, `${style}: every replay mode, marker and seam draws${bad ? `: ${bad.message}` : ""}`);
    const txt = (i: number, f: number) => { const r = safe(() => edit(i, f)); return r instanceof Error ? "" : r; };
    ok(txt(2, 40).includes("স্লো মোশন") && txt(3, 20).includes("রিওয়াইন্ড"), `${style}: the badges speak Bangla`);
    ok(txt(6, 30).includes(">ক<") && txt(6, 30).includes(">খ<"), `${style}: the split screen tags its halves ক and খ`);
  }
}

// ───────────── pixels: a replay is pixel-identical to its source; the stills sheet ─────────────
async function pixels() {
  const outDir = "test-videos/edit";
  fs.mkdirSync(outDir, { recursive: true });
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const { getServeUrl } = await import("../src/lib/render/remotion");
  const sharp = (await import("sharp")).default;
  const serveUrl = await getServeUrl();
  const chromiumOptions = { gl: (process.platform === "darwin" ? "angle" : "swangle") as "angle" | "swangle" };
  const starts: number[] = [];
  meta.sceneFrames.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
  const sheet: { file: string; label: string }[] = [];
  for (const style of ["rubberHose", "notebookDoodle", "lightShadow"]) {
    const timeline = { ...reel, template: style } as SceneTimeline;
    const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
    const composition = await selectComposition({ serveUrl, id: style, inputProps, chromiumOptions, timeoutInMilliseconds: 120_000 });
    const still = async (frame: number, name: string) => {
      const file = path.join(outDir, `${style}-${name}.png`);
      await renderStill({ composition, serveUrl, inputProps, frame, output: file, scale: 0.4, chromiumOptions, timeoutInMilliseconds: 120_000 });
      return file;
    };
    if (style === "rubberHose") {
      for (const f of [12, 40, 75]) {
        const a = await still(starts[0] + f, `src-${f}`), b = await still(starts[1] + f, `replay-${f}`);
        const [ra, rb] = await Promise.all([sharp(a).raw().toBuffer(), sharp(b).raw().toBuffer()]);
        ok(ra.length > 0 && ra.equals(rb), `pixels: the replay at frame ${f} matches its source pixel for pixel`);
      }
    }
    const looks: [number, number, string][] = [
      [0, 0.45, "source"], [2, 0.5, "slowmo"], [3, 0.4, "rewind"], [4, 0.8, "freeze"], [5, 0.12, "instant"], [6, 0.5, "variant-split"],
      [7, 0.6, "ending-a"], [8, 0.1, "branch-rewind"], [8, 0.7, "branch"], [10, 0.0, "seam-pass"], [11, 0.03, "seam-dark"], [12, 0.02, "seam-whip"], [13, 0.03, "seam-door"], [14, 0.04, "seam-push"],
    ];
    for (const [i, share, name] of looks) {
      const file = await still(starts[i] + Math.round(share * meta.sceneFrames[i]), `${String(i).padStart(2, "0")}-${name}`);
      sheet.push({ file, label: `${style} ${name}` });
    }
    // the moment before the pass_behind cut: the occluder half way across
    sheet.push({ file: await still(starts[10] - 4, "09-seam-pass-out"), label: `${style} seam-pass-out` });
  }
  // the contact sheet: one row per style
  const cw = 216, ch = 384, cols = 15, lab = 26;
  const rows = Math.ceil(sheet.length / cols);
  const tiles = await Promise.all(sheet.map(async (s, k) => ({ input: await sharp(s.file).resize(cw, ch).toBuffer(), left: (k % cols) * cw, top: Math.floor(k / cols) * (ch + lab) + lab })));
  const labels = Buffer.from(`<svg width="${cw * cols}" height="${rows * (ch + lab)}">${sheet.map((s, k) => `<text x="${(k % cols) * cw + 6}" y="${Math.floor(k / cols) * (ch + lab) + 19}" font-size="15" font-family="sans-serif">${s.label.split(" ")[1]}</text>`).join("")}</svg>`);
  const sheetFile = path.join(outDir, "edit-sheet.png");
  await sharp({ create: { width: cw * cols, height: rows * (ch + lab), channels: 3, background: "#ffffff" } }).composite([...tiles, { input: labels, left: 0, top: 0 }]).png().toFile(sheetFile);
  console.log("sheet", path.resolve(sheetFile));
}

(async () => {
  if (!FAST) await pixels().catch((e) => { failed++; console.log(`FAIL pixels: ${(e as Error).message}`); });
  console.log(`check-edit: ${passed} passed, ${failed} failed${FAST ? " (pixels skipped: --fast)" : ""}`);
  process.exit(failed ? 1 : 0);
})();
