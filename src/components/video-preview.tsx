"use client";
import { Player, type PlayerRef } from "@remotion/player";
import { createContext, forwardRef, useContext, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { rememberWatched, watchedAt, workOn } from "@/lib/render/device/remember";
import { firstRung, judge, paceOf, type Pace } from "@/lib/render/device/watch";
import { isThreeD } from "@/remotion/looks";
import { MainVideo } from "@/remotion/MainVideo";
import type { SceneTimeline, VideoProps } from "@/remotion/schema";
import { soundsAtOnce } from "@/remotion/sound/clips";
import { qualityAt, qualityContext, WORTH } from "@/remotion/stage/quality";
import { computeTimelineMeta } from "@/remotion/utils";
import { cn } from "@/lib/utils";

type Props = { timeline: SceneTimeline; watermark: boolean; appName: string; maxDurationSec?: number | null; className?: string; autoPlay?: boolean };

const Rung = createContext(0);
/** the reel at the step this device can play */
const AtRung: React.FC<VideoProps> = (p) => {
  const id = p.timeline.template, rung = useContext(Rung), quality = useMemo(() => qualityAt(isThreeD(id) ? "solid" : "flat", rung), [id, rung]), Q = qualityContext();
  return <Q.Provider value={quality}><MainVideo {...p} /></Q.Provider>;
};
const picture = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
/** a hidden page gets no frames: its figures would say nothing */
const seen = () => new Promise<void>((r) => { if (!document.hidden) return r(); const on = () => { if (!document.hidden) { document.removeEventListener("visibilitychange", on); r(); } }; document.addEventListener("visibilitychange", on); });

/** Live, interactive Three.js preview — identical code path to the server MP4 render. */
export const VideoPreview = forwardRef<PlayerRef, Props>(function VideoPreview(
  { timeline, watermark, appName, maxDurationSec = null, className, autoPlay },
  ref,
) {
  const meta = useMemo(() => computeTimelineMeta(timeline, maxDurationSec), [timeline, maxDurationSec]);
  const inputProps: VideoProps = useMemo(() => ({ timeline, watermark, appName, maxDurationSec }), [timeline, watermark, appName, maxDurationSec]);
  // (two to spare: where one shot goes over into the next both are there for a moment)
  const tags = useMemo(() => { try { return Math.max(5, soundsAtOnce(timeline, maxDurationSec) + 2); } catch { return 24; } }, [timeline, maxDurationSec]);
  const vertical = meta.height > meta.width, id = timeline.template, solid = isThreeD(id), worth = WORTH[solid ? "solid" : "flat"];
  const player = useRef<PlayerRef>(null), box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => player.current!, []);
  // (loaded in the browser only: what this device has shown before is known at once)
  const start = () => { const w = watchedAt(id), n = navigator as { deviceMemory?: number }; return w ? { rung: w.rung, highest: w.highest, tried: true } : { rung: firstRung(worth, { work: workOn(id), cores: navigator.hardwareConcurrency, memoryGb: n.deviceMemory }), highest: worth[0], tried: false }; };
  const [first] = useState(start), [rung, setRung] = useState(first.rung), [ready, setReady] = useState(first.tried);
  const at = useRef(first), [look, setLook] = useState<number>();

  // A device that has not played this style yet draws a few frames unseen first, up or down from the middle: nobody has to see the stutter that would tell us
  useEffect(() => {
    if (ready) return;
    let over = false; const from = Math.floor(meta.durationInFrames * 0.4), known = new Map<number, string>();
    const measure = async (): Promise<number[]> => {
      const ms: number[] = [];
      // (the first ones build the set)
      for (let k = 0; k < 9 && !over; k++) { await seen(); const t = performance.now(); player.current?.seekTo(from + k); await picture(); await picture(); const took = (performance.now() - t) / 2; if (document.hidden) { k = -1; ms.length = 0; continue; } if (k > 2) ms.push(took); if (ms.length === 3 && Math.min(...ms) > 100) break; }
      return ms;
    };
    void (async () => {
      // (fonts and the art style come first: before that a frame is empty and says nothing)
      for (let k = 0; k < 600 && !over && !box.current?.querySelector(solid || id === "toon" ? ".__remotion-player canvas" : ".__remotion-player svg"); k++) await new Promise((r) => setTimeout(r, 50));
      const began = performance.now();
      // what two empty pictures take is the screen's own beat, not our work
      const beats: number[] = []; for (let k = 0; k < 4; k++) { const t = performance.now(); await picture(); beats.push(performance.now() - t); } const beat = Math.min(...beats.slice(1));
      let i = worth.indexOf(first.rung), high = 0;
      for (let turn = 0; turn < worth.length && !over; turn++) {
        const ms = (await measure()).map((v) => Math.max(0, v - beat)), say = judge(ms, meta.fps); if (over) return; known.set(i, say);
        const next = say === "poor" ? (Math.min(...ms) > 100 ? worth.length - 1 : i + 1) : say === "room" ? i - 1 : i; if (say === "poor") high = Math.max(high, Math.min(i + 1, worth.length - 1));
        if (next === i || next < high || next >= worth.length || known.has(next)) { if (known.has(next) && known.get(next) !== "poor" && say === "poor") { i = next; setRung(worth[i]); } break; }
        i = next; setRung(worth[i]); await picture(); await picture();
      }
      if (over) return;
      at.current = { rung: worth[i], highest: worth[high], tried: true }; rememberWatched(id, { rung: worth[i], highest: worth[high] });
      player.current?.seekTo(0); await picture(); await picture(); if (!over) { setLook(Math.round(performance.now() - began)); setReady(true); if (autoPlay) player.current?.play(); }
    })();
    return () => { over = true; };
    // once per page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // while it plays: down as soon as it stutters, up only where the change is not seen
  useEffect(() => {
    const p = player.current; if (!p || !ready) return;
    const pace: Pace = paceOf(worth, at.current.rung, meta.fps, at.current.highest); let last = -1;
    const take = (stuttered: boolean) => { const r = pace.rung(); at.current = { rung: r, highest: stuttered ? r : at.current.highest, tried: true }; rememberWatched(id, at.current); setRung(r); };
    const begin = () => { pace.restart(performance.now()); };
    const frame = (e: { detail: { frame: number } }) => {
      const back = e.detail.frame < last; last = e.detail.frame; if (!p.isPlaying() || document.hidden) return;
      // (a 3D style builds its whole set again for another step: that waits for a pause)
      if (back) { if (!solid && pace.rest()) take(false); begin(); return; }
      if (pace.frame(performance.now())) take(true);
    };
    const paused = () => { if (pace.rest()) take(false); };
    p.addEventListener("frameupdate", frame); p.addEventListener("play", begin); p.addEventListener("seeked", begin); p.addEventListener("resume", begin); p.addEventListener("pause", paused); document.addEventListener("visibilitychange", begin);
    return () => { p.removeEventListener("frameupdate", frame); p.removeEventListener("play", begin); p.removeEventListener("seeked", begin); p.removeEventListener("resume", begin); p.removeEventListener("pause", paused); document.removeEventListener("visibilitychange", begin); };
  }, [ready, id, solid, worth, meta.fps]);

  return (
    <div ref={box} className={cn(className, ready ? "" : "animate-pulse rounded-2xl bg-white/10 motion-reduce:animate-none")} data-rung={rung} data-ready={ready} data-look={look} aria-busy={!ready} style={{ aspectRatio: `${meta.width} / ${meta.height}`, maxHeight: vertical ? "72vh" : undefined, margin: "0 auto" }}>
      <div className="h-full w-full" inert={!ready} style={{ opacity: ready ? 1 : 0 }}>
        <Rung.Provider value={rung}>
          <Player
            ref={player}
            component={AtRung}
            inputProps={inputProps}
            durationInFrames={meta.durationInFrames}
            compositionWidth={meta.width}
            compositionHeight={meta.height}
            fps={meta.fps}
            controls
            numberOfSharedAudioTags={tags}
            key={tags /* (the player wants the same number all its life) */}
            acknowledgeRemotionLicense
            loop
            autoPlay={autoPlay && first.tried}
            style={{ width: "100%", height: "100%", borderRadius: 16, overflow: "hidden", background: timeline.theme.background }}
          />
        </Rung.Provider>
      </div>
    </div>
  );
});
