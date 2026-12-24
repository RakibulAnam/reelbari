/**
 * The feed layer's contact sheet and demo reel (scripts/check-feeds.ts renders them): every shot of a timeline at a
 * chosen moment, through the real stage and the real feed layer, many to a still; and the timeline played as a reel
 * the way MainVideo would play it with the feed layer wired in (no sound).
 * It has its own entry point (sheet-entry.ts), so it is not part of the app's composition list.
 */
import React from "react";
import { AbsoluteFill, Composition, Freeze, Sequence, useDelayRender } from "remotion";
import { waitForFonts } from "../fonts";
import type { SceneTimeline } from "../schema";
import { StageScene } from "../stage/Stage";
import { scene3D } from "../stage3d/lazy";
import { computeTimelineMeta } from "../utils";
import { ensureStaging } from "../stage/direct";
import { loadStyle } from "../stage/styles/lazy";
import { loadParts, partsOf } from "../parts";
import { FeedShot } from "./FeedShot";

/** a cell: a shot at a share of its length; `bare` draws the stage alone, without the feed layer (to compare) */
type Cell = { index: number; at: number; label?: string; bare?: boolean };
type SheetProps = { timeline: SceneTimeline | null; cells: Cell[]; cols: number; cellW: number };

const startsOf = (tl: SceneTimeline) => { const m = computeTimelineMeta(tl, null); const s: number[] = []; m.sceneFrames.reduce((acc, n, i) => { s[i] = acc; return acc + n; }, 0); return { starts: s, frames: m.sceneFrames, total: m.durationInFrames }; };

/** the reel's art style and parts are here before the first drawing, as in MainVideo */
function useLoaded(tl: SceneTimeline | null): boolean {
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = React.useState(() => delayRender("Loading the art style")), [ready, setReady] = React.useState(!tl);
  React.useEffect(() => { if (tl) Promise.all([loadStyle(tl.template), loadParts(partsOf(tl))]).then(() => setReady(true)).catch(cancelRender); }, [cancelRender, tl]);
  React.useEffect(() => { if (ready) continueRender(handle); }, [continueRender, handle, ready]);
  return ready;
}

/** one shot's picture as the reel would draw it, at its own frame `f` */
const Shot: React.FC<{ tl: SceneTimeline; index: number; dur: number; from: number; total: number; bare?: boolean }> = ({ tl, index, dur, from, total, bare }) => {
  const Scene = scene3D(tl.template) ?? StageScene;
  if (bare) return <Scene scene={tl.scenes[index]} index={index} timeline={tl} durationInFrames={dur} from={from} totalFrames={total} />;
  return <FeedShot timeline={tl} index={index} durationInFrames={dur} from={from}><Scene scene={tl.scenes[index]} index={index} timeline={tl} durationInFrames={dur} from={from} totalFrames={total} /></FeedShot>;
};

const Sheet: React.FC<SheetProps> = ({ timeline: given, cells, cols, cellW }) => {
  // as MainVideo does: the staging is checked again in the page (props arrive as plain JSON)
  const timeline = React.useMemo(() => (given ? ensureStaging(given) : null), [given]), ready = useLoaded(timeline);
  if (!timeline || !ready) return <AbsoluteFill style={{ background: "#222" }} />;
  const { starts, frames, total } = startsOf(timeline);
  const cellH = cellW * (16 / 9), pad = 16, labelH = 40;
  return (
    <AbsoluteFill style={{ background: "#1b1d24" }}>
      {cells.map((c, n) => {
        const i = Math.max(0, Math.min(timeline.scenes.length - 1, c.index));
        const x = pad + (n % cols) * (cellW + pad), y = pad + Math.floor(n / cols) * (cellH + pad + labelH);
        const f = Math.max(0, Math.min(frames[i] - 1, Math.round(c.at * frames[i])));
        return (
          <div key={n} style={{ position: "absolute", left: x, top: y, width: cellW, height: cellH + labelH }}>
            <div style={{ position: "absolute", left: 0, top: 0, width: cellW, height: cellH, overflow: "hidden", borderRadius: 8 }}>
              <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${cellW / 1080})`, transformOrigin: "0 0" }}>
                <Freeze frame={f}><Shot tl={timeline} index={i} dur={frames[i]} from={starts[i]} total={total} bare={c.bare} /></Freeze>
              </div>
            </div>
            <div style={{ position: "absolute", left: 0, top: cellH + 6, color: "#e8e8ee", fontFamily: "system-ui, sans-serif", fontSize: 22 }}>{c.label ?? `${i + 1}. ${timeline.scenes[i].id} @${c.at}`}</div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

waitForFonts();

/** the timeline played shot after shot, each through the feed layer (MainVideo's drawing, without sound) */
const Reel: React.FC<{ timeline: SceneTimeline | null }> = ({ timeline: given }) => {
  const timeline = React.useMemo(() => (given ? ensureStaging(given) : null), [given]), ready = useLoaded(timeline);
  if (!timeline || !ready) return <AbsoluteFill style={{ background: "#222" }} />;
  const { starts, frames, total } = startsOf(timeline);
  return (
    <AbsoluteFill style={{ background: "#0b0e1e" }}>
      {timeline.scenes.map((s, i) => (
        <Sequence key={s.id + i} from={starts[i]} durationInFrames={frames[i]}><Shot tl={timeline} index={i} dur={frames[i]} from={starts[i]} total={total} /></Sequence>
      ))}
    </AbsoluteFill>
  );
};

const sheetSize = (p: SheetProps) => { const rows = Math.max(1, Math.ceil((p.cells?.length ?? 1) / Math.max(1, p.cols))); const ch = p.cellW * (16 / 9); return { width: Math.round(16 + p.cols * (p.cellW + 16)), height: Math.round(16 + rows * (ch + 16 + 40)) }; };

export const FeedSheetRoot: React.FC = () => (
  <>
    {/* a long composition: Remotion clamps every frame to it, and the cells hold frames well past 0 */}
    <Composition id="FeedSheet" component={Sheet as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={100000}
      defaultProps={{ timeline: null, cells: [], cols: 5, cellW: 360 }}
      calculateMetadata={({ props }) => sheetSize(props as unknown as SheetProps)} />
    <Composition id="FeedReel" component={Reel as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={30}
      defaultProps={{ timeline: null }}
      calculateMetadata={({ props }) => { const tl = (props as { timeline: SceneTimeline | null }).timeline; return { durationInFrames: tl ? computeTimelineMeta(tl, null).durationInFrames : 30, fps: tl?.fps ?? 30 }; }} />
  </>
);
