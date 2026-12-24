/**
 * Checks the feed layer (MASTER item 31, A3: feeds, show-in-show with talk show and projector, CCTV grid, panels):
 *  - the lenient readers never throw on junk, repair what they can, keep to the budgets (2 feeds, 6 panels, 9 tiles)
 *    and resolve shot references (index, id, "scene 3", inline sub-shots);
 *  - reels without a feed: every fixture and sample timeline gets no plan at all, and FeedShot hands their picture back
 *    untouched (the same markup as the bare stage);
 *  - comic page geometry (2..6 panels inside the page, in reading order), split layouts, CCTV tile rects;
 *  - the real stage draws every demo shot through the feed layer in every 2D style (server markup), and an inner
 *    picture's SVG ids never clash with the outer shot's;
 *  - STILLS (renderStill, skip with --fast): a contact sheet of every demo shot per art style, and the time each takes,
 *    written to test-videos/feeds/ (add --reel to also render the demo reel as an mp4).
 *
 *   npx tsx scripts/check-feeds.ts [--fast] [--reel] [--style=clay,rubberHose,…] [--lang=en]
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Internals } from "remotion";
import { isThreeD } from "../src/remotion/looks";
import { SceneTimelineSchema, TEMPLATE_IDS, type SceneTimeline, type TemplateId } from "../src/remotion/schema";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { computeTimelineMeta } from "../src/remotion/utils";
import { ensureStaging } from "../src/remotion/stage/direct";
import { StageScene } from "../src/remotion/stage/Stage";
import type { Staging } from "../src/remotion/stage/types";
import {
  FEED_BUDGET, FeedShot, bboxOf, comicLayout, feedPlansOf, gridRects, innerFrame, innerSpecOf, readFeedPlan, readGrid, readShow, revealTimes, splitRects, words, coverFit,
} from "../src/remotion/feed";
import { FEED_DEMO_SHOTS, feedDemoTimeline } from "../src/remotion/feed/samples";
import { bundleFixture } from "../src/lib/render/remotion";

let passed = 0, failed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const safe = <T,>(f: () => T): T | Error => { try { return f(); } catch (e) { return e as Error; } };
const FAST = process.argv.includes("--fast");
const REEL = process.argv.includes("--reel");
const LANG = process.argv.find((a) => a.startsWith("--lang="))?.slice(7) === "en" ? "en" : "bn";
/** a closer look at a few demo shots (1-based numbers), bigger, with the browser's log */
const BARE = process.argv.includes("--bare");
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",").map((x) => Number(x) - 1).filter((x) => x >= 0);
const STYLES = (process.argv.find((a) => a.startsWith("--style="))?.slice(8) ?? TEMPLATE_IDS.join()).split(",");

function demo(style: string): SceneTimeline {
  const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
  const t0 = SceneTimelineSchema.parse({ ...raw, template: style, sfx: false });
  return ensureStaging(feedDemoTimeline(t0, LANG));
}

// ───────────── 1. the readers ─────────────
{
  const junk: unknown[] = [undefined, null, 0, "x", [], {}, { feeds: 5 }, { feed: "tv" }, { show: 7 }, { show: "opera" }, { cctv: [] }, { comic: { panels: [{}] } }, { panels: { items: "no" } },
    { feeds: [{ shot: 99 }, { shot: "nobody" }, { shot: -3 }] }, { screens: [{ piece: "TV", feed: { kind: "grid" } }] }, { comic: "yes" }, { cctv: { tiles: [{ shot: { cam: "x", actors: { a: "b" } } }] } }];
  const ctx = { shotCount: 4, shotIds: ["intro", undefined, "news", undefined], setCount: 2, who: new Set(["rafi"]) };
  for (const j of junk) { const r = safe(() => readFeedPlan(j, ctx)); ok(!(r instanceof Error), `readFeedPlan never throws (${JSON.stringify(j)})`); }
  ok(readFeedPlan({ set: 0, cam: [{ t: 0, size: "wide" }] }, ctx).plan === null, "a shot with no feed field has no plan");
  ok(readFeedPlan({ comic: { panels: [{}] } }, ctx).plan === null, "a comic of one panel is left out");
  const many = readFeedPlan({ feeds: [{ shot: 0 }, { shot: 1 }, { shot: 2 }, { shot: 3 }] }, ctx);
  ok(many.plan?.feeds.length === FEED_BUDGET.feeds && many.notes.some((n) => /at most/.test(n)), "feeds are cut to the budget, with a note");
  const refs = readFeedPlan({ feeds: [{ shot: "news" }, { shot: "scene 1", view: "Phone", sync: "offset:1.5" }] }, ctx).plan!;
  ok(refs.feeds[0].src.index === 2 && refs.feeds[1].src.index === 0 && refs.feeds[1].view === "phone" && refs.feeds[1].sync.mode === "offset" && refs.feeds[1].sync.offset === 1.5, "shot refs by id and by scene number; view and sync read");
  const bad = readFeedPlan({ feeds: [{ shot: 9 }] }, ctx);
  ok(bad.plan?.feeds[0]?.src.set === 0 && bad.notes.some((n) => /not in the reel/.test(n)), "a missing shot falls back to the first set, with a note");
  const inline = readFeedPlan({ feed: { shot: { set: 7, cam: [{ t: 0, size: "huge", on: "Rafi" }], actors: { Rafi: [{ t: 0, at: "left", mood: "happy", junk: { deep: 1 } }] }, crowds: [{}] } } }, ctx).plan!;
  const ish = inline.feeds[0].src.inline!;
  ok(ish.set === 1 && ish.cam[0].size === "wide" && ish.cam[0].on === "rafi" && !("junk" in (ish.actors!.rafi[0] as object)) && !("crowds" in ish), "an inline sub-shot is clamped and kept to set, cam and acting");
  const scr = readFeedPlan({ screens: [{ piece: "TV1", feed: { kind: "show", show: { format: "talk show", lowerThirds: [{ t: 0.5, name: "রিনা" }, { t: 0.1, name: "তানিম", role: "অতিথি" }] } } }] }, ctx).plan!;
  ok(scr.feeds[0].on === "tv1" && scr.feeds[0].kind === "show" && scr.feeds[0].show?.format === "talk" && scr.feeds[0].show.lowerThirds[0].name === "তানিম", "A3 screens: piece, show feed, talk-show alias, straps in time order");
  const sh = readShow({ format: "quiz", question: { text: "কোনটি?", options: ["ক", "খ", "গ", "ঘ", "ঙ"], answer: 9 } }, [])!;
  ok(sh.format === "game" && sh.question?.options.length === 4 && sh.question.answer === undefined, "a game show keeps four options and drops an impossible answer");
  const g = readGrid({ tiles: Array.from({ length: 12 }, (_, i) => ({ set: i % 2, static: i === 2 ? 2 : undefined })), clock: "7:05" }, ctx, [])!;
  ok(g.cols === 3 && g.tiles.length === 9 && g.tiles[2].static === 1 && g.clock === 7 * 3600 + 5 * 60 && g.tiles[0].src.angle === "high", "a CCTV grid: 3x3 cut to 9 tiles, times clamped, clock read, cameras look down");
  ok(readGrid({ tiles: [{ set: 0 }, { set: 1 }] }, ctx, [])!.cols === 2, "a small grid is 2x2");
  const cm = readFeedPlan({ comic: { panels: Array.from({ length: 9 }, () => ({ set: 1, size: "close", on: "rafi", caption: "অনেক দিন আগে, এক গ্রামে ছিল এক রাজা। ".repeat(5) })) }, cctv: { tiles: [{}] } }, ctx);
  ok(cm.plan?.comic?.panels.length === FEED_BUDGET.panels && !cm.plan.grid && (cm.plan.comic.panels[0].caption?.length ?? 999) <= 120, "a comic is cut to 6 panels, captions cut, and it wins the frame over a grid");
  const sp = readFeedPlan({ panels: { layout: "split_v", items: [{ set: 0, year: 1971 }, { set: 1, grade: "bw" }], merge: { t: 0.8, style: "wipe" } } }, ctx).plan!;
  ok(sp.split?.layout === "split_v" && sp.split.items[0].filter?.includes("sepia") && sp.split.items[1].filter?.includes("grayscale") && sp.split.merge?.style === "wipe", "A-4 split panels: era grade, merge");
  // Bangla is cut by whole letters
  const cut = words("কৃষ্ণচূড়া ফুল", 3)!;
  ok(cut === "কৃষ্ণচূ" && !cut.endsWith("\u09CD"), "words() cuts Bangla by whole letter clusters");
  ok(innerFrame({ mode: "live", offset: 0, at: 0.4 }, 50, 10, 30, 30) === 29 && innerFrame({ mode: "loop", offset: 0, at: 0 }, 45, 10, 30, 30) === 5 && innerFrame({ mode: "still", offset: 0, at: 0.5 }, 99, 0, 21, 30) === 10 && innerFrame({ mode: "offset", offset: 1, at: 0 }, 0, 0, 90, 30) === 30, "inner clocks: live holds the end, loop wraps, still holds, offset shifts");
  const fit = coverFit(900, 506, 0.6);
  ok(Math.abs(fit.k * 1080 - 900) < 1 && fit.oy <= 0 && fit.oy >= 506 - 1920 * fit.k, "a tall picture covers a wide screen, cut inside itself");
}

// ───────────── 2. geometry ─────────────
for (let n = 2; n <= 6; n++) {
  for (const slant of [false, true]) {
    const ps = comicLayout(n, 22, slant);
    const inside = ps.every((p) => p.every(([x, y]) => x >= 39 && x <= 1041 && y >= 149 && y <= 1651));
    const cy = (i: number) => bboxOf(ps[i]).y + bboxOf(ps[i]).h / 2, cx = (i: number) => bboxOf(ps[i]).x;
    // reading order: down the page, and left to right within a row (a slanted gutter moves a row's tops a little)
    const order = ps.every((_, i) => i === 0 || cy(i) > cy(i - 1) + 80 || (Math.abs(cy(i) - cy(i - 1)) <= 80 && cx(i) > cx(i - 1)));
    const area = ps.every((p) => bboxOf(p).w > 300 && bboxOf(p).h > 250);
    ok(ps.length === n && inside && order && area, `comic layout of ${n} (${slant ? "slanted" : "straight"}): inside the page, reading order, panels big enough`);
  }
}
ok(revealTimes({ panels: [{ src: {} }, { src: {} }, { src: {} }, { src: {}, at: 0.9 }], gutter: 20, slant: true, reveal: "sequence" }).join() === "0,0.1875,0.375,0.9", "panels come in order; a panel's own time wins");
for (const l of ["split_h", "split_v", "grid3", "pip"] as const) ok(splitRects(l, l === "grid3" ? 3 : 2).every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 1080.5 && r.y + r.h <= 1920.5), `split layout ${l} stays in the frame`);
ok(gridRects(3, 9, 1080, 1500, 150, 8).every((r) => r.x + r.w <= 1080.5 && r.y + r.h <= 1500.5 && r.w > 300), "CCTV 3x3 tiles fit the console");

// ───────────── 3. reels without a feed: no plan, untouched picture ─────────────
const I = Internals as unknown as Record<string, React.Context<unknown>> & { VideoProvider: React.FC<{ children: React.ReactNode }> };
const wrap = (ctx: React.Context<unknown>, value: unknown, el: React.ReactElement) => React.createElement(ctx.Provider, { value }, el);
const comp = { id: "feeds", width: 1080, height: 1920, fps: 30, durationInFrames: 100000, defaultProps: {}, component: () => null };
const manager = { compositions: [comp], canvasContent: { type: "composition", compositionId: "feeds" }, currentCompositionMetadata: { width: 1080, height: 1920, fps: 30, durationInFrames: 100000, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null, defaultSampleRate: null }, currentAssetMetadata: null, folders: [] };
const hooks = (frame: number, el: React.ReactElement) => wrap(I.CompositionManager, manager, React.createElement(I.VideoProvider, null, wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: { feeds: 0 }, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false }, audioAndVideoTags: { current: [] } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
  wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null, localFrameEnd: 100000 }, el)))))));
const startsOf = (t: SceneTimeline) => { const m = computeTimelineMeta(t, null); const s: number[] = []; m.sceneFrames.reduce((a, n, i) => { s[i] = a; return a + n; }, 0); return { m, s }; };
const stage = (t: SceneTimeline, i: number, dur: number, from: number, total: number) => React.createElement(StageScene, { scene: t.scenes[i], index: i, timeline: t, durationInFrames: dur, from, totalFrames: total });
{
  const files = ["scripts/fixtures/ghost-story.json", "scripts/fixtures/money-tree-story.json", "scripts/fixtures/padma-explainer.json", ...fs.readdirSync("scripts/fixtures/showcase").map((f) => `scripts/fixtures/showcase/${f}`)];
  const plains: SceneTimeline[] = [...Object.values(SAMPLE_TIMELINES as Record<string, SceneTimeline>)];
  for (const f of files) { const r = safe(() => SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(f, "utf8")))); if (!(r instanceof Error)) plains.push(r); }
  let none = true, same = true, checked = 0;
  for (const t0 of plains) {
    const t = ensureStaging(t0);
    if (feedPlansOf(t).plans.some((p) => p !== null)) none = false;
    if (isThreeD(t.template) || checked >= 6) continue;
    const { m, s } = startsOf(t);
    const a = safe(() => renderToStaticMarkup(hooks(12, stage(t, 0, m.sceneFrames[0], s[0], m.durationInFrames))));
    const b = safe(() => renderToStaticMarkup(hooks(12, React.createElement(FeedShot, { timeline: t, index: 0, durationInFrames: m.sceneFrames[0], from: s[0] }, stage(t, 0, m.sceneFrames[0], s[0], m.durationInFrames)))));
    if (a instanceof Error || b instanceof Error || a !== b) same = false;
    checked++;
  }
  ok(none && plains.length >= 5, `reels without a feed (${plains.length}) have no feed plan`);
  ok(same && checked > 0, `they draw exactly the same through FeedShot (${checked} checked)`);
}

// ───────────── 4. the demo reel through the real stage ─────────────
for (const style of STYLES.filter((s) => !isThreeD(s as TemplateId))) {
  const t = demo(style);
  const { m, s } = startsOf(t);
  const { plans, notes } = feedPlansOf(t);
  ok(plans.every((p, i) => (p !== null) === !["__none__"].includes(FEED_DEMO_SHOTS[i])), `${style}: every demo shot has its plan`);
  ok(notes.length === 0, `${style}: the demo reel reads without notes ${notes.join(" | ")}`);
  for (let i = 0; i < t.scenes.length; i++) {
    for (const share of [0.1, 0.6]) {
      const f = Math.round(share * m.sceneFrames[i]);
      const html = safe(() => renderToStaticMarkup(hooks(f, React.createElement(FeedShot, { timeline: t, index: i, durationInFrames: m.sceneFrames[i], from: s[i] }, stage(t, i, m.sceneFrames[i], s[i], m.durationInFrames)))));
      if (html instanceof Error) { ok(false, `${style}: ${FEED_DEMO_SHOTS[i]} @${share} draws (${html.message.slice(0, 160)})`); continue; }
      ok(html.length > 2000, `${style}: ${FEED_DEMO_SHOTS[i]} @${share} draws`);
      // the inner pictures' SVG ids (st<slot>) are not the outer shot's (st<index>)
      const ids = [...html.matchAll(/id="(st\d+)dark"/g)].map((x) => x[1]);
      ok(new Set(ids).size === ids.length, `${style}: ${FEED_DEMO_SHOTS[i]} has no clashing stage ids (${ids.join(",")})`);
    }
  }
  // inner specs: a reel shot plays at its own length, a set plays its first shot, a camera replaces the shot's own
  const st = t.staging as Staging;
  const sp = innerSpecOf(t, { index: 1 }, 0, m.sceneFrames);
  ok(sp.srcFrames === m.sceneFrames[1] && !("show" in sp.shot) && sp.shot.say === null, `${style}: an inner shot plays at its own length, with nothing nested and no speech`);
  const sp2 = innerSpecOf(t, { set: 4, on: "x", size: "close" }, 0, m.sceneFrames);
  ok(sp2.shot.set === 4 && sp2.shot.cam.length === 1 && sp2.shot.cam[0].size === "close" && st.shots.indexOf(sp2.shot) < 0, `${style}: a set's first shot under the source's own camera (a copy)`);
}
for (const id of TEMPLATE_IDS.filter((s) => isThreeD(s))) ok(innerSpecOf(demo(id), { set: 0 }).template === "plain", `a ${id} reel's feeds are drawn on the 2D stage in the neutral pen`);

console.log(`\n${passed} passed, ${failed} failed`);

// ───────────── 5. stills (renderStill) ─────────────
async function stills() {
  const outDir = "test-videos/feeds";
  fs.mkdirSync(outDir, { recursive: true });
  const { renderStill, renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundleFixture(path.join(process.cwd(), "src", "remotion", "feed", "sheet-entry.ts"));
  const chromiumOptions = { gl: (process.platform === "darwin" ? "angle" : "swangle") as "angle" | "swangle" };
  // the moment each shot is worth a look at
  const AT: Record<string, number[]> = { tv_news: [0.5], news_studio: [0.4], talk_show: [0.45, 0.8], projector: [0.5], market_phone: [0.6], cctv_2x2: [0.7], cctv_3x3: [0.5], comic_4: [0.95], comic_6: [0.95], game_show: [0.5, 0.85], cooking_show: [0.6], cinema: [0.5], split_years: [0.4, 0.92], tv_push: [0.15, 0.95] };
  // a shot that fails to draw is caught by the page and logged: an error there is a failed check, not a line to scroll past
  let errors = 0;
  for (const style of STYLES) {
    const timeline = demo(style);
    const cells = FEED_DEMO_SHOTS.flatMap((id, index) => (ONLY && !ONLY.includes(index) ? [] : (AT[id] ?? [0.5]).flatMap((at) => [{ index, at, label: `${index + 1}. ${id} @${at}` }, ...(BARE ? [{ index, at, label: `${index + 1}. bare stage`, bare: true }] : [])])));
    const inputProps = ONLY ? { timeline, cells, cols: Math.min(4, cells.length), cellW: 540 } : { timeline, cells, cols: 6, cellW: 300 };
    const composition = await selectComposition({ serveUrl, id: "FeedSheet", inputProps, chromiumOptions, timeoutInMilliseconds: 180_000 });
    const out = path.join(outDir, `${style}-${LANG}-${ONLY ? `only${ONLY.map((i) => i + 1).join("_")}` : "sheet"}.png`);
    const t0 = Date.now();
    await renderStill({ composition, serveUrl, inputProps, frame: 0, output: out, imageFormat: "png", chromiumOptions, timeoutInMilliseconds: 300_000, onBrowserLog: (l) => { if (l.type === "error") errors++; if (ONLY || l.type === "error") console.log(`  [browser ${l.type}] ${l.text.slice(0, 400)}`); } });
    console.log(`  ${out} (${cells.length} shots, ${Date.now() - t0} ms)`);
    if (REEL) {
      const rp = { timeline };
      const rc = await selectComposition({ serveUrl, id: "FeedReel", inputProps: rp, chromiumOptions, timeoutInMilliseconds: 180_000 });
      const mp4 = path.join(outDir, `${style}-${LANG}-reel.mp4`);
      const t1 = Date.now();
      await renderMedia({ composition: rc, serveUrl, inputProps: rp, codec: "h264", outputLocation: mp4, chromiumOptions, timeoutInMilliseconds: 300_000 });
      console.log(`  ${mp4} (${rc.durationInFrames} frames, ${Math.round((Date.now() - t1) / rc.durationInFrames)} ms/frame)`);
    }
  }
  if (errors) throw new Error(`${errors} browser error(s) while the sheets were drawn`);
}

if (failed) process.exit(1);
if (!FAST) stills().catch((e) => { console.error(e); process.exit(1); });
