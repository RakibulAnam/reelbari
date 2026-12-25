/**
 * Phase 4 WIRING check (MASTER §6 items 27–29, A-1/A-2): the prop system, events, prop states, a tracked subject,
 * first-person hands and replays, as the product uses them.
 *
 *   npx tsx scripts/check-phase4.ts [--sheet]
 *
 *  - CONTRACT: the stage validator keeps `subject`, `replay`, `fp` (and `pov`/`hands`/`tutorial`), a sky time-lapse;
 *    junk never throws; a staging with none of them gains nothing.
 *  - STUDIO: kit4 reads the script's words (English and Bangla) into state curves, events, a follow, a replay and a
 *    first-person tutorial, within budgets; a library object becomes a Thing that carries its prop reference.
 *  - STAGE: a reel with library props, a fill curve, a lantern lit, a collapse, a growth, a sky time-lapse, a
 *    decorated room and a followed chase draws in every 2D style without throwing; event contacts reach the bus; a
 *    prop's handle is a bind target; a first-person shot plans and draws.
 *  - --sheet writes PNG stills to test-videos/phase4/ to look at.
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Internals } from "remotion";
import { SceneTimelineSchema, ThingSchema, type SceneTimeline, type Thing } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/utils";
import { ensureStaging } from "../src/remotion/stage/direct";
import { toStaging } from "../src/remotion/stage/fromdirection";
import { StageScene } from "../src/remotion/stage/Stage";
import { playScene } from "../src/remotion/stage/play";
import { propsOfPlay } from "../src/remotion/stage/grapple";
import { contactsFor } from "../src/remotion/stage/contact";
import type { Staging } from "../src/remotion/stage/types";
import { libraryThing } from "../src/lib/studio/things";
import { kit4Budget, shotKit4, tutorialFor } from "../src/lib/studio/kit4";
import { fpPlanOf } from "../src/remotion/fp/reel";
import { FpShot } from "../src/remotion/fp/FpShot";
import { planEdits, readEdit } from "../src/remotion/edit";
import { cameraContext, plainCamera } from "../src/lib/studio/camera";

let passed = 0, failed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const safe = <T,>(f: () => T): T | Error => { try { return f(); } catch (e) { return e as Error; } };
const SHEET = process.argv.includes("--sheet");

// ───────────── the test reel ─────────────
const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
const [hero, rival] = raw.characters.map((c: { id: string }) => c.id);
const base = raw.scenes[0];
const scene = (id: string, sec = 3) => ({ ...base, id, voiceover: "একটা ছোট্ট গল্প।", headline: id, durationSec: sec, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null, narrated: true });
const lib = (id: string, what: string): Thing => libraryThing(ThingSchema.parse({ id, what, parts: [] }), true) ?? ThingSchema.parse({ id, what, parts: [] });
const things = [lib("kettle", "kettle"), lib("chacup", "cha cup"), lib("lantern", "hurricane lantern"), lib("trunk", "tin trunk"), lib("umbrella", "umbrella")];
raw.things = things;
raw.scenes = ["tea", "hut", "grow", "days", "decor", "chase", "replay", "fp"].map((id) => scene(id));
const two = () => [{ who: hero, at: 0, spot: "left", act: "idle", mood: "happy" }, { who: rival, at: 0, spot: "right", act: "idle", mood: "neutral" }];
const direction = {
  seed: 4242,
  sets: [
    { place: "room", light: "day", wall: "#e0d2b0", floor: "#a8714c", pieces: [{ id: "kettle", kind: "thing", thing: "kettle", x: 24 }, { id: "chacup", kind: "thing", thing: "chacup", x: 40 }, { id: "lantern", kind: "thing", thing: "lantern", x: 62 }, { id: "trunk", kind: "thing", thing: "trunk", x: 80 }] },
    { place: "outdoor", light: "day", backdrop: "village", pieces: [{ id: "hut", kind: "hut", x: 70 }, { id: "plant", kind: "plant", x: 25 }] },
  ],
  shots: [
    { id: "tea", set: 0, camera: [{ at: 0, shot: "wide" }], actors: two(), curves: [{ target: "chacup", param: "fill", keys: [[0, 0.05], [0.3, 0.05], [0.8, 0.9]] }, { target: "lantern", param: "lit", keys: [[0, 0], [0.4, 1]], step: true }, { target: "trunk", param: "open", keys: [[0, 0], [0.5, 1]] }] },
    { set: 1, camera: [{ at: 0, shot: "wide" }], actors: two(), events: [{ kind: "collapse", on: "hut", at: 0.3, d: 0.4 }] },
    { set: 1, camera: [{ at: 0, shot: "wide" }], actors: two(), events: [{ kind: "grow", on: "plant", into: "banyan", at: 0.1, d: 0.8 }] },
    { set: 1, camera: [{ at: 0, shot: "wide" }], actors: two(), events: [{ kind: "timelapse", to: "dusk", at: 0.05, d: 0.9 }] },
    { set: 0, camera: [{ at: 0, shot: "wide" }], actors: two(), events: [{ kind: "transform_set", to: "decorated", style: "spread", at: 0.2, d: 0.5 }] },
    { set: 1, camera: [{ at: 0, shot: "medium", on: hero }], actors: [{ who: hero, at: 0, spot: "left", act: "walk", mood: "happy" }, { who: hero, at: 0.2, spot: "right", walk: true }, { who: rival, at: 0, spot: "center", act: "idle" }], subject: { on: hero, tight: 1.2 } },
    { set: 1, camera: [{ at: 0, shot: "wide" }], actors: two(), link: { kind: "repeat", of: "hutfall" }, replay: { mode: "slowmo" } },
    { set: 0, camera: [{ at: 0, shot: "wide", pov: "fp" }], actors: two(), tutorial: "cha", povWho: hero },
  ],
};
// the replay links to the collapse shot by id
(direction.shots[1] as Record<string, unknown>).id = "hutfall";
const t0 = SceneTimelineSchema.parse({ ...raw, staging: undefined, template: "rubberHose", sfx: false });
const { staging, notes } = toStaging(direction, t0);
const reel: SceneTimeline = { ...t0, staging };
const st = staging as Staging;

// ───────────── contract ─────────────
{
  ok(things.every((t) => t.prop && t.parts.length > 0), "library things carry their prop reference and parts");
  ok(st.shots[5].subject?.id === hero && st.shots[5].subject?.tight === 1.2, "a subject to follow is kept");
  ok(st.shots[6].link?.of === "hutfall" && st.shots[6].replay?.mode === "slowmo", "a replay link and its mode are kept");
  ok(st.shots[7].fp?.pov === "fp" && st.shots[7].fp.tutorial === "cha" && st.shots[7].fp.povWho === hero, "a first-person tutorial shot is kept");
  ok(st.shots[3].events?.[0]?.kind === "timelapse" && (st.shots[3].events[0] as { on: string }).on === "sky", "a time-lapse of the sky needs no piece");
  ok(st.shots[0].curves?.length === 3, "prop state curves on library things are kept");
  ok(readEdit(st, 6)?.mode === "slowmo", "the edit layer reads the stored replay");
  const plain = toStaging({ ...direction, seed: undefined, shots: direction.shots.slice(0, 2).map((s) => ({ set: s.set, camera: s.camera, actors: s.actors })) }, t0).staging;
  ok(plain.shots.every((s) => !("subject" in s) && !("fp" in s) && !("replay" in s)), "a shot without Phase 4 fields gains nothing");
  const junk: unknown[] = [null, 5, "x", [], { on: 3 }, { mode: 7 }, { hands: "x" }, { tutorial: {} }];
  ok(junk.every((j) => !(safe(() => toStaging({ ...direction, shots: [{ set: 0, camera: [], subject: j, replay: j, fp: j, hands: j, pov: j, tutorial: j }] }, t0)) instanceof Error)), "junk Phase 4 fields never throw");
  if (notes.length) console.log(`  (validator notes: ${notes.slice(0, 4).join("; ")})`);
}

// ───────────── studio kit4 ─────────────
{
  const pieces = [{ id: "chacup", what: "cha cup", lib: true }, { id: "lantern", what: "hurricane lantern", lib: true }, { id: "hut", what: "village hut" }, { id: "plant", what: "small plant" }, { id: "mangoes", what: "basket of mangoes" }, { id: "trunk", what: "tin trunk", lib: true }];
  const run = (words: string, extra: Partial<Parameters<typeof shotKit4>[0]> = {}) => shotKit4({ index: 2, words, pieces, people: new Set([hero, rival]), minors: new Set(), paths: [], earlier: [{ words: "he kicks the ball, goal!", acts: ["kick"] }, { words: "", acts: [] }], howTo: false, budget: kit4Budget(), scene: { present: [hero, rival], speaker: hero } as never, ...extra });
  const tea = run("Ma pours tea into the cup");
  ok(tea.curves?.some((c) => c.target === "chacup" && c.param === "fill"), "words: tea poured fills the cup");
  ok(run("মা কাপে চা ঢালে").curves?.some((c) => c.param === "fill"), "words (Bangla): চা ঢালে fills the cup");
  ok(run("He eats the mangoes one by one").curves?.some((c) => c.target === "mangoes" && c.param === "count"), "words: mangoes eaten count down");
  ok(run("She lights the hurricane lantern").curves?.some((c) => c.target === "lantern" && c.param === "lit"), "words: a lantern lit");
  ok(run("He opens the tin trunk").curves?.some((c) => c.target === "trunk" && c.param === "open"), "words: a trunk opened");
  ok(run("The old hut collapses in the storm").events?.some((e) => e.kind === "collapse" && e.on === "hut"), "words: a hut collapses");
  ok(run("ঘরটা ধসে পড়ে").events?.some((e) => e.kind === "collapse"), "words (Bangla): ধসে পড়ে is a collapse");
  ok(run("the seed sprouts and grows into a banyan").events?.some((e) => e.kind === "grow" && e.into === "banyan"), "words: a seed grows into a banyan");
  ok(run("Days pass, from morning till dusk").events?.some((e) => e.kind === "timelapse" && e.on === "sky"), "words: days pass is a sky time-lapse");
  ok(run("নদী ভাঙনে বাড়ি নদীতে বিলীন").events?.some((e) => e.kind === "erode"), "words (Bangla): river erosion");
  ok(run("The room is decorated for the wedding").events?.some((e) => e.kind === "transform_set" && e.to === "decorated"), "words: a room decorated");
  ok(run("Rafi chases the goat across the field").subject?.on === hero, "words: a chase follows the lead");
  ok(run("the kite flies, he runs after it", { paths: ["kite"] }).subject?.on === "kite", "words: a kite on a path is followed");
  const rp = run("We see it again in slow motion");
  ok(rp.replay?.of === 0 && rp.replay.mode === "slowmo", "words: slow motion replays the kick");
  ok(run("How to make cha: step by step").fp?.tutorial === "cha" && tutorialFor("কাগজের নৌকা") === "paper_boat", "words: a how-to becomes a first-person tutorial");
  ok(Array.isArray(run("Through her own eyes she peels and cuts the potato").fp?.hands), "words: first-person hands from the verbs");
  ok(!run("Rafi talks about his day").curves && !run("Rafi talks about his day").events && !run("Rafi talks about his day").fp, "plain words add nothing");
  const b = kit4Budget(); for (let i = 0; i < 6; i++) run("we see it again in slow motion", { budget: b });
  ok(b.replays === 2, "a reel has at most two replays");
  ok(!(safe(() => shotKit4({} as never)) instanceof Error), "kit4 never throws on junk");
  ok(!run("The hut collapses", { raw: { events: [{ kind: "grow", on: "plant" }] } }).events?.some((e) => e.kind === "grow"), "a Director's event the words do not show is dropped");
}

// ───────────── the stage draws it ─────────────
const I = Internals as unknown as Record<string, React.Context<unknown>> & { VideoProvider: React.FC<{ children: React.ReactNode }> };
const wrap = (ctx: React.Context<unknown>, value: unknown, el: React.ReactElement) => React.createElement(ctx.Provider, { value }, el);
const comp = { id: "p4", width: 1080, height: 1920, fps: 30, durationInFrames: 100000, defaultProps: {}, component: () => null };
const manager = { compositions: [comp], canvasContent: { type: "composition", compositionId: "p4" }, currentCompositionMetadata: { width: 1080, height: 1920, fps: 30, durationInFrames: 100000, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null, defaultSampleRate: null }, currentAssetMetadata: null, folders: [] };
const hooks = (frame: number, el: React.ReactElement) => wrap(I.CompositionManager, manager, React.createElement(I.VideoProvider, null, wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: { p4: 0 }, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false }, audioAndVideoTags: { current: [] } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
  wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null, localFrameEnd: 100000 }, el)))))));
const sheet: { file: string; svg: string }[] = [];
for (const style of ["rubberHose", "lightShadow", "notebookDoodle"]) {
  const tl = ensureStaging({ ...reel, template: style } as SceneTimeline);
  const m = computeTimelineMeta(tl, null);
  const starts: number[] = [];
  m.sceneFrames.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
  let bad: Error | null = null;
  const at = (i: number, f: number) => safe(() => renderToStaticMarkup(hooks(f, React.createElement(StageScene, { scene: tl.scenes[i], index: i, timeline: tl, durationInFrames: m.sceneFrames[i], from: starts[i], totalFrames: m.durationInFrames } as never))));
  const frames: Record<string, string> = {};
  for (let i = 0; i < 7; i++) for (const k of [0.05, 0.5, 0.9]) {
    const f = Math.round(m.sceneFrames[i] * k), r = at(i, f);
    if (r instanceof Error) bad = r; else frames[`${i}-${k}`] = r;
  }
  ok(!bad, `${style}: every Phase 4 shot draws${bad ? `: ${bad.message}` : ""}`);
  if (bad) continue;
  ok(frames["0-0.05"] !== frames["0-0.9"] && frames["0-0.9"].length > 2000, `${style}: the cup fills and the lantern lights over the shot`);
  ok(frames["1-0.05"] !== frames["1-0.9"], `${style}: the hut collapses`);
  ok(frames["2-0.05"] !== frames["2-0.9"], `${style}: the plant grows`);
  // each style paints the flags and the marigolds in its own colours, so count them: two strings of 14 flowers, at least
  const shapes = (html: string) => (html.match(/<(circle|path|ellipse|rect)\b/g) ?? []).length;
  ok(shapes(frames["4-0.9"]) >= shapes(frames["4-0.05"]) + 28, `${style}: the room is decorated (${shapes(frames["4-0.05"])} shapes, then ${shapes(frames["4-0.9"])})`);
  if (SHEET) for (const [k, html] of Object.entries(frames)) { const svg = /<svg[\s\S]*?<\/svg>/.exec(html)?.[0]; if (svg) sheet.push({ file: `${style}-${k}.png`, svg }); }
}
{
  // a tracked subject: the planner is told whom to follow, and films the chase on them in one framing (the lens moves by itself)
  const tl = ensureStaging(reel), m = computeTimelineMeta(tl, null);
  const starts: number[] = []; m.sceneFrames.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
  const brief = { scenes: tl.scenes.map(() => ({ seen: "", line: "", beat: "build", focus: "", event: "none", emotion: "neutral" })), roster: [] } as never;
  const ctx = cameraContext(st, brief), cam = plainCamera(ctx)[5];
  ok(ctx[5].follow === st.shots[5].subject?.id && !ctx[4].follow, "a followed subject reaches the camera's planner");
  ok(cam.length === 1 && cam[0].on === st.shots[5].subject?.id && cam[0].shot === "medium", `the chase is filmed on the one followed (${JSON.stringify(cam)})`);
  // contacts: the collapse lands on the bus
  const cs = contactsFor(st, tl);
  ok(cs.some((c) => c.shot === 1 && c.on === "hut"), "the collapse's shards land on the contact bus");
  // sockets: a bind on the kettle reaches for its handle, not its mark
  const pl = playScene(tl, tl.scenes[0], 0, 10, m.sceneFrames[0], starts[0]);
  const props = propsOfPlay(pl);
  ok(!!props["kettle.grip"] && props.kettle && (props.kettle.x !== pl.layout.marks.kettle?.x || props.kettle.y !== pl.layout.marks.kettle?.y), "a library prop's socket is a bind target");
  // first person
  const fp = fpPlanOf(tl, 7, m.sceneFrames[7] / 30);
  ok(!!fp && fp.keys.length > 3, "the first-person tutorial shot plans its keys");
  const html = fp ? safe(() => renderToStaticMarkup(hooks(40, React.createElement(FpShot, { plan: fp, scene: tl.scenes[7], template: "notebookDoodle", durationInFrames: m.sceneFrames[7] })))) : new Error("no plan");
  ok(!(html instanceof Error) && html.length > 3000, `the first-person shot draws${html instanceof Error ? `: ${html.message}` : ""}`);
  ok(fpPlanOf(tl, 0, 3) === null, "a shot that is not first person has no hands");
  const ed = planEdits(tl, m.sceneFrames, 30);
  ok(ed.any && ed.shots.some((s) => s && s.index === 6 && s.mode === "slowmo"), "the replay plans as slow motion in the edit layer");
}

async function writeSheet() {
  const sharp = (await import("sharp")).default;
  const dir = "test-videos/phase4";
  fs.mkdirSync(dir, { recursive: true });
  let bad = 0;
  for (const s of sheet) {
    const svg = s.svg.replace(/<svg[^>]*?viewBox="([^"]+)"[^>]*>/, (_m, vb) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb}" width="540" height="960">`);
    await sharp(Buffer.from(svg)).png().toFile(path.join(dir, s.file)).catch((e) => { if (!bad++) console.log(`  (a still failed: ${e instanceof Error ? e.message : e})`); });
  }
  console.log(`stills in ${dir}`);
}

(async () => {
  if (SHEET) await writeSheet();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
