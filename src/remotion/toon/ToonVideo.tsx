import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AbsoluteFill, Audio, Sequence, useCurrentFrame, useDelayRender } from "remotion";
import { waitForFonts } from "../fonts";
import { computeTimelineMeta } from "../meta";
import type { SceneTimeline, VideoProps } from "../schema";
import { readMix, SoundLayer } from "../sound";
import { useQuality } from "../stage/quality";
import { LETTERS, toonFilm, type ToonFilm } from "./film";
import { readToon, timedShots, toonHeld } from "./plan";

/** A reel in the toon style: one canvas for the whole film (film.ts), its voices and its sound layer. */
export const ToonVideo: React.FC<VideoProps> = ({ timeline, watermark, appName, maxDurationSec }) => {
  const { delayRender, continueRender, cancelRender } = useDelayRender(), [handle] = useState(() => delayRender("Loading the letters of the cartoon")), [ready, setReady] = useState(false);
  useEffect(() => { let over = false; waitForFonts(LETTERS).then(() => { if (!over) setReady(true); }).catch((e) => { if (!over) cancelRender(e); }); return () => { over = true; }; }, [cancelRender]);
  useEffect(() => { if (ready) continueRender(handle); }, [ready, continueRender, handle]);
  const meta = computeTimelineMeta(timeline, maxDurationSec), full = useMemo(() => computeTimelineMeta(timeline, null).durationInFrames, [timeline]);
  const mix = useMemo(() => { const m = readMix(timeline.soundMix); return m.enabled && Math.abs(m.totalFrames - full) <= 1 ? m : null; }, [timeline, full]);
  const starts = meta.sceneFrames.map((_, i, all) => all.slice(0, i).reduce((a, b) => a + b, 0));
  return (
    <AbsoluteFill style={{ backgroundColor: "#2b1826" }}>
      {ready ? <Film timeline={timeline} mark={watermark ? appName : null} total={full} /> : null}
      {ready ? timeline.scenes.map((s, i) => (s.audioUrl && starts[i] < meta.durationInFrames ? <Sequence key={s.id} from={starts[i]} durationInFrames={meta.sceneFrames[i]} name={`Scene ${i + 1}`} layout="none"><Audio src={s.audioUrl} /></Sequence> : null)) : null}
      {ready && mix ? <SoundLayer mix={mix} timeline={timeline} contacts={[]} /> : null}
    </AbsoluteFill>
  );
};

const Film: React.FC<{ timeline: SceneTimeline; mark: string | null; total: number }> = ({ timeline, mark, total }) => {
  const frame = useCurrentFrame(), quality = useQuality(), ref = useRef<HTMLCanvasElement>(null), film = useRef<{ of: string; at: SceneTimeline; film: ToonFilm | null } | null>(null), last = useRef(-1);
  const held = useMemo(() => { const plan = readToon(timeline.toon); return plan ? toonHeld(timedShots(timeline, plan), total, quality.picture) : []; }, [timeline, total, quality.picture]), f = held[Math.min(frame, held.length - 1)] ?? 0;
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d", { alpha: false }); if (!ctx) return;
    if (film.current?.at !== timeline || film.current.of !== String(mark)) { film.current?.film?.free(); film.current = { at: timeline, of: String(mark), film: toonFilm(timeline, mark) }; last.current = -1; }
    if (last.current === f) return; film.current.film?.draw(ctx, f); last.current = f;
  });
  useEffect(() => () => { film.current?.film?.free(); film.current = null; last.current = -1; }, []);
  return <canvas ref={ref} width={1080} height={1920} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain" }} />;
};
