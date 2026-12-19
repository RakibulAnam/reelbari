import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { SceneTimeline } from "../schema";
import type { Staging } from "../stage/types";
import { computeTimelineMeta } from "../utils";
import { CctvGrid } from "./cctv";
import { ShowChrome, type Lang } from "./chrome";
import { ComicPage, SplitPanels } from "./comic";
import { FEED_BUDGET, readFeedPlan, type FeedCtx, type FeedPlan } from "./contract";
import { ScreenFeed, feedRect } from "./devices";
import { INNER_SLOT, InnerView, innerFrame, innerSpecOf, type InnerSpec } from "./inner";

/**
 * The feed layer of one shot: a comic page, a CCTV console or a split screen in place of the shot's picture; a
 * show's graphics over it; feeds on its screens. A shot that asks for none of these gets its picture back
 * untouched (no wrapper at all), so every older reel's element tree is exactly what it was.
 *
 * Wiring (MainVideo's `draw`): put it inside CamPost around the stage, so a feed on the wall TV moves with any
 * camera post move:  <CamPost …><FeedShot timeline={tl} index={index} durationInFrames={duration} from={starts[index]}><Scene … /></FeedShot></CamPost>
 */

const plansOf = new WeakMap<SceneTimeline, { plans: (FeedPlan | null)[]; notes: string[] }>();

/** what the reel's shots say to the reader: how many shots and sets, their ids, the cast */
export function feedCtxOf(timeline: SceneTimeline): FeedCtx {
  const st = timeline.staging as Staging | undefined;
  return {
    shotCount: st?.shots?.length ?? 0,
    shotIds: (st?.shots ?? []).map((s) => (typeof s?.id === "string" ? s.id : undefined)),
    setCount: st?.sets?.length ?? 0,
    who: new Set((timeline.characters ?? []).map((c) => c.id.toLowerCase())),
  };
}

/** every shot's feed plan (null for a shot with none), read once per timeline, and the reader's notes */
export function feedPlansOf(timeline: SceneTimeline): { plans: (FeedPlan | null)[]; notes: string[] } {
  const hit = plansOf.get(timeline);
  if (hit) return hit;
  const st = timeline.staging as Staging | undefined;
  const ctx = feedCtxOf(timeline);
  const notes: string[] = [];
  const plans = (st?.shots ?? []).map((s, index) => { const r = readFeedPlan(s, { ...ctx, index }); notes.push(...r.notes); return r.plan; });
  const out = { plans, notes };
  plansOf.set(timeline, out);
  return out;
}
export const feedPlanOf = (timeline: SceneTimeline, index: number): FeedPlan | null => feedPlansOf(timeline).plans[index] ?? null;

type Specs = { feeds: InnerSpec[][]; grid: InnerSpec[]; comic: InnerSpec[]; split: InnerSpec[] };

/** what each inner picture plays: worked out once per plan (a held still needs the very same spec every frame) */
export function specsOf(timeline: SceneTimeline, index: number, plan: FeedPlan): Specs {
  const st = timeline.staging as Staging | undefined;
  const own = st?.shots?.[index]?.set ?? 0;
  const frames = computeTimelineMeta(timeline, null).sceneFrames;
  const one = (src: Parameters<typeof innerSpecOf>[1]) => innerSpecOf(timeline, src, own, frames);
  return {
    feeds: plan.feeds.map((fd) => (fd.kind === "grid" && fd.grid ? fd.grid.tiles.map((t) => one(t.src)) : [one(fd.src)])),
    grid: plan.grid ? plan.grid.tiles.map((t) => one(t.src)) : [],
    comic: plan.comic ? plan.comic.panels.map((p) => one(p.src)) : [],
    split: plan.split ? plan.split.items.map((it) => one(it.src)) : [],
  };
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeInOut = (t: number) => { const x = clamp(t); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

export const FeedShot: React.FC<{ timeline: SceneTimeline; index: number; durationInFrames: number; from: number; plan?: FeedPlan | null; children?: React.ReactNode }> = ({ timeline, index, durationInFrames, from, plan: given, children }) => {
  const plan = given === undefined ? feedPlanOf(timeline, index) : given;
  if (!plan) return <>{children}</>;
  return <FeedShotOn timeline={timeline} index={index} durationInFrames={durationInFrames} from={from} plan={plan}>{children}</FeedShotOn>;
};

const FeedShotOn: React.FC<{ timeline: SceneTimeline; index: number; durationInFrames: number; from: number; plan: FeedPlan; children?: React.ReactNode }> = ({ timeline, index, durationInFrames: dur, from, plan, children }) => {
  const f = useCurrentFrame();
  const fps = timeline.fps || 30;
  const lang: Lang = timeline.language === "en" ? "en" : "bn";
  const specs = useMemo(() => specsOf(timeline, index, plan), [timeline, index, plan]);
  const scene = timeline.scenes[index];
  const uid = `fd${index}`;
  // each shot's inner pictures take their own run of 30 slots, so two shots on screen at once (a dissolve) never
  // share an SVG id; a shot's feeds take the run's second and third tens
  const slot0 = INNER_SLOT + (index % 40) * 30;

  // the picture: a comic page, a CCTV console or a split screen replaces the shot's own; else the shot itself
  let base: React.ReactNode = children;
  if (plan.comic) base = <ComicPage comic={plan.comic} specs={specs.comic} timeline={timeline} f={f} dur={dur} fps={fps} lang={lang} slot0={slot0} livePanels={FEED_BUDGET.livePanels} uid={`${uid}c`} />;
  else if (plan.grid) base = <CctvGrid grid={plan.grid} specs={specs.grid} timeline={timeline} w={1080} h={1920} f={f} dur={dur} fps={fps} lang={lang} slot0={slot0} liveMax={FEED_BUDGET.livePanels} uid={`${uid}g`} />;
  else if (plan.split) base = <SplitPanels split={plan.split} specs={specs.split} timeline={timeline} f={f} dur={dur} lang={lang} slot0={slot0}>{children}</SplitPanels>;

  // feeds on screens: each takes its own run of slots; the first two play live (T8), any later one holds a still
  const feeds = plan.feeds.map((item, j) => (
    <ScreenFeed key={`f${j}`} item={item} specs={specs.feeds[j] ?? []} timeline={timeline} scene={scene} index={index} f={f} dur={dur} from={from} fps={fps} lang={lang}
      slot={slot0 + 10 + j * 10} uid={`${uid}s${j}`} live={j < FEED_BUDGET.liveFeeds} liveTiles={Math.max(1, FEED_BUDGET.livePanels - (plan.feeds.length - 1))} />
  ));

  // a push into a screen: the camera closes on the glass until (at push 1) it fills the frame
  const pushed = plan.feeds.find((x) => (x.push ?? 0) > 0);
  let transform: string | undefined, takeover: React.ReactNode = null;
  if (pushed && !plan.comic && !plan.grid) {
    const { r } = feedRect(pushed, timeline, scene, index, f, dur, from);
    const k = (pushed.push ?? 0) * easeInOut((f - pushed.t0 * dur) / Math.max(1, (pushed.t1 - pushed.t0) * dur));
    // at push 1 the glass spans the frame; then the feed's own picture takes the whole frame (below)
    const S = 1 + (Math.min(1080 / Math.max(1, r.w), 1920 / Math.max(1, r.h)) - 1) * k;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const dx = cx + (540 - cx) * k - S * cx, dy = cy + (960 - cy) * k - S * cy;
    if (S > 1.0005) transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(${S.toFixed(5)})`;
    // the last of a full push: the feed's picture dissolves up to fill the frame, and the feed has become the shot
    const j = plan.feeds.indexOf(pushed), spec = specs.feeds[j]?.[0];
    const q = (pushed.push ?? 0) >= 0.95 ? clamp((k - 0.82) / 0.16) : 0;
    if (q > 0 && spec && pushed.kind !== "grid") {
      const idur = Math.max(2, spec.srcFrames ?? dur);
      const fi = innerFrame(pushed.sync, f, pushed.t0 * dur, idur, fps);
      takeover = (
        <AbsoluteFill style={{ opacity: q }}>
          <InnerView timeline={timeline} spec={spec} slot={slot0 + 19 + j * 10} frame={fi} dur={idur} w={1080} h={1920} />
          {pushed.kind === "show" && pushed.show ? <ShowChrome show={pushed.show} w={1080} h={1920} f={Math.round(f - pushed.t0 * dur)} dur={Math.max(1, Math.round((pushed.t1 - pushed.t0) * dur))} fps={fps} lang={lang} /> : null}
        </AbsoluteFill>
      );
    }
  }
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform, transformOrigin: "0 0" }}>
        {base}
        {feeds}
      </AbsoluteFill>
      {takeover}
      {plan.show ? <ShowChrome show={plan.show} w={1080} h={1920} f={f} dur={dur} fps={fps} lang={lang} board={!!scene?.visual && !scene.code && !scene.screen} /> : null}
    </AbsoluteFill>
  );
};
