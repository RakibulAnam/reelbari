import React, { useMemo } from "react";
import { Freeze } from "remotion";
import type { Scene, SceneTimeline } from "../schema";
import { isThreeD } from "../looks";
import { shotFrame } from "../stage/shotframe";
import { StageScene } from "../stage/Stage";
import { artStyle } from "../stage/styles/registry";
import type { CamKey, Shot, Staging } from "../stage/types";
import { computeTimelineMeta } from "../utils";
import type { FeedSrc, FeedSync } from "./contract";

/**
 * An inner shot: another picture of the stage, drawn by the very same 2D stage renderer (Stage.tsx) and shown
 * inside a box of the frame: a TV's screen, a CCTV tile, a comic panel.
 *
 * How it stays cheap and correct:
 *  - The inner shot plays in a small timeline of its own: the reel's cast, sets, things and builds, with the inner
 *    shot alone in its place. It sits at a high slot (300 and up) behind empty shots in no set, so its SVG ids
 *    (`st<slot>…`) never clash with the outer shot's (`st<index>…`), and no earlier shot "carries on" into it.
 *  - A held still is a memoised picture under <Freeze>: React draws it once and skips it on every later frame.
 *    A CCTV camera recording at 10 fps re-draws only on every third frame for the same reason.
 *  - Inner pictures never nest: an inner shot's own feeds, panels, shows and links are stripped.
 */

/** the slot the first inner shot of a shot takes; each further one takes the next */
export const INNER_SLOT = 300;
/** fields an inner shot never keeps: nothing nests, nothing links, no title or speech over a screen */
const STRIP = ["feeds", "feed", "screens", "show", "cctv", "grid", "comic", "panels", "link", "replay", "fp", "pov", "povWho", "hands", "tutorial", "title", "say", "fx", "lines", "type", "frame", "subject"] as const;

/** the reel's first shot that plays in set `set` (or -1) */
export function firstShotIn(staging: Staging | undefined, set: number): number {
  return staging?.shots?.findIndex((s) => (s?.set ?? 0) === set) ?? -1;
}

export type InnerSpec = { shot: Shot; seedKey: string; template: string; srcFrames: number | null; /** whom the picture is about, when somebody says or is shown something in it */ who?: string };

/**
 * What an inner picture plays: the shot a source names (a reel shot, an inline sub-shot, a set's first shot or the
 * empty set), under the source's own camera when it gives one. `fallbackSet` is the set to use when it names none.
 */
export function innerSpecOf(timeline: SceneTimeline, src: FeedSrc, fallbackSet = 0, sceneFrames?: readonly number[]): InnerSpec {
  const staging = timeline.staging as Staging | undefined;
  const sets = staging?.sets?.length ?? 1;
  let base: Shot | undefined, seedKey = "feed", srcFrames: number | null = null;
  if (src.inline) { base = src.inline; seedKey = `feed:inline:${src.inline.set ?? 0}`; }
  else if (src.index !== undefined && staging?.shots?.[src.index]) { base = staging.shots[src.index]; seedKey = base.seedKey ?? String(src.index); srcFrames = sceneFrames?.[src.index] ?? null; }
  else {
    const set = Math.max(0, Math.min(sets - 1, src.set ?? fallbackSet));
    const i = firstShotIn(staging, set);
    if (i >= 0 && staging) { base = staging.shots[i]; seedKey = base.seedKey ?? String(i); srcFrames = sceneFrames?.[i] ?? null; }
    else { base = { set, cam: [{ t: 0, size: "wide" }] }; seedKey = `feed:set:${set}`; }
  }
  const shot: Shot = { ...(base ?? { cam: [{ t: 0, size: "wide" }] }) };
  for (const k of STRIP) delete (shot as Record<string, unknown>)[k];
  const who = src.on ?? base?.say ?? base?.cam?.find((k) => k.on)?.on;
  shot.say = null;
  shot.seedKey = seedKey;
  // the source's camera replaces the shot's own: one framing held for the whole inner shot
  if (src.on || src.size || src.angle) {
    const k: CamKey = { t: 0, size: src.size ?? (src.on ? "medium" : "wide"), ...(src.on ? { on: src.on } : {}), ...(src.angle ? { angle: src.angle } : {}) };
    shot.cam = [k];
  }
  if (!Array.isArray(shot.cam) || !shot.cam.length) shot.cam = [{ t: 0, size: "wide" }];
  const want = src.style ?? timeline.template;
  return { shot, seedKey, // a 3D reel's feeds are drawn in the flat style (no second WebGL context per feed)
    template: isThreeD(want) ? "plain" : want, srcFrames, ...(who ? { who } : {}) };
}

/** the inner picture's own timeline: the reel with the inner shot alone at `slot`, behind empty shots in no set */
/** an inner picture is the place, not the shot's graphics: its overlays and kinetic type stay on the outer shot */
function plainInner(shot: Shot): Shot {
  if (!shot || (shot.overlay === undefined && shot.type === undefined)) return shot;
  const { overlay: _o, type: _t, ...rest } = shot;
  void _o; void _t;
  return rest as Shot;
}

export function innerTimeline(timeline: SceneTimeline, spec: InnerSpec, slot: number, durationInFrames: number): { tl: SceneTimeline; from: number; total: number } {
  const staging = timeline.staging as Staging;
  const fps = timeline.fps || 30;
  const base: Scene = timeline.scenes[0];
  // a filler scene lasts the shortest a scene can (2 s); none of them is ever drawn
  const filler: Scene = { ...base, id: "feed_filler", voiceover: "", headline: "", words: null, sounds: [], visual: null, screen: undefined, audioUrl: null, audioDurationSec: null, durationSec: 0 } as Scene;
  const inner: Scene = { ...base, id: `feed_${slot}`, voiceover: "", headline: "", words: null, sounds: [], visual: null, screen: undefined, audioUrl: null, audioDurationSec: null, durationSec: Math.max(0.1, durationInFrames / fps) } as Scene;
  // the fillers stand in no set; the one just before the inner shot stands in its set, so the stage plays no
  // "new place" dip as the inner picture starts (and no earlier shot carries on into it: that one holds nothing)
  const nowhere: Shot = { set: -1, cam: [{ t: 0, size: "wide" }] };
  const before: Shot = { set: spec.shot.set ?? 0, cam: [{ t: 0, size: "wide" }] };
  const shots = new Array<Shot>(slot).fill(nowhere);
  if (slot > 0) shots[slot - 1] = before;
  const tl: SceneTimeline = {
    ...timeline,
    template: spec.template as SceneTimeline["template"],
    scenes: [...new Array<Scene>(slot).fill(filler), inner],
    staging: { ...staging, shots: [...shots, plainInner(spec.shot)] },
  };
  const meta = computeTimelineMeta(tl, null);
  const from = meta.sceneFrames.slice(0, slot).reduce((a, b) => a + b, 0);
  return { tl, from, total: meta.durationInFrames };
}

/** the inner frame at outer frame `f` of the window the picture shows for (which starts at `f0`) */
export function innerFrame(sync: FeedSync, f: number, f0: number, dur: number, fps: number): number {
  const local = f - f0 + Math.round(sync.offset * fps);
  const last = Math.max(0, dur - 1);
  if (sync.mode === "still") return Math.round(sync.at * last);
  if (sync.mode === "loop") return ((local % dur) + dur) % dur;
  return Math.max(0, Math.min(last, local));
}

/** the stage drawn at one inner frame; memoised, so a held still is drawn once */
const InnerPicture = React.memo(function InnerPicture({ tl, slot, frame, dur, from, total }: { tl: SceneTimeline; slot: number; frame: number; dur: number; from: number; total: number }) {
  return (
    <Freeze frame={frame}>
      <StageScene scene={tl.scenes[slot]} index={slot} timeline={tl} durationInFrames={dur} from={from} totalFrames={total} />
    </Freeze>
  );
});

/** where the 1080 x 1920 inner picture sits in a box: it covers the box, cut around a band at `focus` (0 top .. 1 bottom) */
export function coverFit(w: number, h: number, focus: number): { k: number; ox: number; oy: number } {
  const k = Math.max(w / 1080, h / 1920);
  const ox = (w - 1080 * k) / 2;
  const oy = Math.max(h - 1920 * k, Math.min(0, h / 2 - focus * 1920 * k));
  return { k, ox, oy };
}

/** the band of a tall picture worth showing in a wide box, by the inner camera: a wide shot's people stand low */
export function focusOf(shot: Shot): number {
  const s = shot.cam?.[0]?.size ?? "wide";
  return s === "wide" ? 0.64 : s === "two" ? 0.56 : s === "close" ? 0.46 : 0.5;
}

/**
 * The part of a tall picture a panel shows: whoever it is about stands in the middle of it with their head in its upper
 * half, wherever the camera has them over the whole shot; one place for all of it, a panel does not slide about.
 */
function fitOn(it: { tl: SceneTimeline; from: number }, spec: InnerSpec, slot: number, dur: number, w: number, h: number): ReturnType<typeof coverFit> {
  const plain = coverFit(w, h, focusOf(spec.shot));
  try {
    const all = [0.1, 0.5, 0.9].map((u) => { const sf = shotFrame(it.tl, it.tl.scenes[slot], slot, Math.round(u * (dur - 1)), dur, it.from, artStyle(it.tl.template).head); return (sf.lens?.pic.faces ?? sf.faces).filter((f) => f.x > -f.r && f.x < 1080 + f.r); }), mine = all.flatMap((l) => l.filter((f) => f.who === spec.who)), faces = mine.length ? mine : all.flat(); if (!faces.length) return plain;
    const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2, k = plain.k, at = (size: number, box: number, p: number, share: number) => Math.max(box - size * k, Math.min(0, box * share - p * k)), top = Math.min(...faces.map((f) => f.y - f.r * 1.5));
    // (a head that comes nearer in the shot never leaves by the top)
    return { k, ox: at(1080, w, mid(faces.map((f) => f.x)), 0.5), oy: Math.max(at(1920, h, mid(faces.map((f) => f.y)), 0.38), Math.min(0, -top * k)) };
  } catch { return plain; }
}

export type InnerViewProps = {
  timeline: SceneTimeline;
  spec: InnerSpec;
  slot: number;
  /** the inner frame to draw (already synced, stepped or held by the caller) */
  frame: number;
  /** the inner shot's length in frames */
  dur: number;
  w: number; h: number;
  focus?: number;
  /** a panel: the box goes to whoever the picture is about (fitOn) */
  follow?: boolean;
  /** a CSS filter over the picture (CCTV's green, a panel's era grade) */
  filter?: string;
};

/** an inner picture covering a w x h box (positioned by the caller) */
export const InnerView: React.FC<InnerViewProps> = ({ timeline, spec, slot, frame, dur, w, h, focus, follow, filter }) => {
  // the inner timeline is made once per spec and length: a held still's memo needs the same object every frame
  const it = useMemo(() => innerTimeline(timeline, spec, slot, dur), [timeline, spec, slot, dur]);
  const fit = useMemo(() => (follow && focus === undefined ? fitOn(it, spec, slot, dur, w, h) : coverFit(w, h, focus ?? focusOf(spec.shot))), [it, spec, slot, dur, w, h, focus, follow]);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", filter, background: "#0b0e1e" }}>
      <div style={{ position: "absolute", left: fit.ox, top: fit.oy, width: 1080, height: 1920, transform: `scale(${fit.k.toFixed(5)})`, transformOrigin: "0 0" }}>
        <InnerPicture tl={it.tl} slot={slot} frame={Math.max(0, Math.min(dur - 1, Math.round(frame)))} dur={dur} from={it.from} total={it.total} />
      </div>
    </div>
  );
};
