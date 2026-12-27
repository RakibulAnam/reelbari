import React, { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Freeze, Sequence, useCurrentFrame, useDelayRender } from "remotion";
import { Watermark } from "./components/Overlays";
import { loadLatinFonts, waitForFonts } from "./fonts";
import type { VideoProps } from "./schema";
import { ensureStaging, plainStaging } from "./stage/direct";
import { StageScene } from "./stage/Stage";
import { loadStyle } from "./stage/styles/lazy";
import { scene3D } from "./stage3d/lazy";
import { isThreeD } from "./looks";
import { plainOf, screensOf } from "./late";
import { computeTimelineMeta } from "./utils";
import { heldPicture } from "./stage/heldpicture";
import { atStep, useQuality } from "./stage/quality";
import { shotSeed } from "./stage/seed";
import type { Staging } from "./stage/types";
import { CamPost, SceneFx, TransitionOverlap, transitionInto } from "./transitions";
import { SoundLayer, readMix } from "./sound";
import { contactsFor } from "./stage/contact";
import { EditFrame, planEdits, withoutStitched } from "./edit";
import { fpPlanOf } from "./fp/reel";
import type { SceneTimeline } from "./schema";
import { PARTS, loadParts, partsOf } from "./parts";
import { KitFrame, PovFrame, RigPost, ScreenSpaceLayers } from "./stage/phase5";

/**
 * Renders a timeline as a video: every scene on the stage engine (src/remotion/stage, src/remotion/stage3d)
 * in the timeline's art style, with its voice, its sounds, any explainer visual over the top, and the
 * watermark. A timeline that was never directed gets a plain staging, so there is one way a video is made.
 */
/** The toon style draws the whole film itself, from a plan of its own (toon/): downloaded only for a reel in it. */
let toonHere: React.FC<VideoProps> | null = null;
const Toon: React.FC<VideoProps> = (p) => {
  const { delayRender, continueRender, cancelRender } = useDelayRender(), [T, setT] = useState<React.FC<VideoProps> | null>(() => toonHere), [handle] = useState(() => (toonHere ? null : delayRender("Loading the toon pen")));
  useEffect(() => { if (!T) void import("./toon/ToonVideo").then((m) => { toonHere = m.ToonVideo; setT(() => m.ToonVideo); }).catch(cancelRender); else if (handle !== null) continueRender(handle); }, [T, handle, continueRender, cancelRender]);
  return T ? <T {...p} /> : <AbsoluteFill style={{ backgroundColor: p.timeline.theme.background }} />;
};
export const MainVideo: React.FC<VideoProps> = (p) => (p.timeline.template === "toon" ? <Toon {...p} /> : <StageVideo {...p} />);

const StageVideo: React.FC<VideoProps> = ({ timeline: timelineIn, watermark, appName, maxDurationSec }) => {
  // the fonts, and the art style of this reel (each page downloads only the style it plays)
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const style = timelineIn.template, parts = useMemo(() => partsOf(timelineIn).join(), [timelineIn]), need = `${style}|${parts}`, fontsReady = readyFor === need;
  // the hook, not the global delayRender: only its waits are seen when the video is made in a browser (web renderer)
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Loading Bangla fonts and the art style"));

  useEffect(() => {
    let cancelled = false;
    // the title and kids fonts too (tutorial cards, screen kits, prop art): a font that loads mid-reel would change look
    Promise.all([waitForFonts(["anek", "baloo"]), style === "clay" ? loadLatinFonts() : null, loadStyle(style), loadParts(parts.split(",").filter(Boolean) as Parameters<typeof loadParts>[0])]).then(() => {
      if (!cancelled) setReadyFor(need);
    }).catch((err) => { if (!cancelled) cancelRender(err); });
    return () => {
      cancelled = true;
    };
  }, [cancelRender, style, parts, need]);
  // let go only once the reel itself is on the page: a frame taken in between would be blank
  useEffect(() => { if (fontsReady) continueRender(handle); }, [continueRender, fontsReady, handle]);

  // what this device can draw in time (stage/quality.ts): the reel carries it to everybody who works out where people stand
  const quality = useQuality(), timeline = useMemo(() => atStep(ensureStaging(timelineIn), quality), [timelineIn, quality, /* a reel nobody directed is staged when the parts are here */ fontsReady]);
  // only built if a shot fails to draw: the same reel with the plain staging every timeline can fall back to
  const plainRef = React.useRef<SceneTimeline | null>(null);
  const plainTimeline = () => (plainRef.current ??= { ...timeline, staging: plainStaging(timeline) });
  const meta = computeTimelineMeta(timeline, maxDurationSec);
  const Scene = scene3D(timeline.template) ?? StageScene;
  const staging = timeline.staging as Staging | undefined;
  // the edit layer (A-1 replays, variants, branches; A-2 stitched takes): an empty plan for a reel with no link or stitch
  const sceneFramesKey = meta.sceneFrames.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const edit = useMemo(() => planEdits(timeline, meta.sceneFrames, timeline.fps), [timeline, sceneFramesKey]);
  // the transition INTO each shot (null: a hard cut, as every reel before transitions); it never moves a frame.
  // A stitched seam is hidden by the edit layer itself, so its generic wipe is left out.
  const plans = withoutStitched(timeline.scenes.map((_, i) => transitionInto(staging, i, timeline.fps, meta.sceneFrames, timeline.template)), edit);
  // the reel's sound layer (beds, music, contact sounds), planned when the voices were made. It is only played
  // while it still fits the reel: a mix planned for other line lengths would duck the music in the wrong places.
  const mix = useMemo(() => {
    const m = readMix((timeline as { soundMix?: unknown }).soundMix);
    if (!m.enabled) return null;
    const full = computeTimelineMeta(timeline, null).durationInFrames;
    return Math.abs(m.totalFrames - full) <= 1 && m.fps === timeline.fps ? m : null;
  }, [timeline]);
  // With the sound layer playing, the contact bus already sounds every acted hit, fall and slam. An old AI cue
  // (scene.sounds) that lands within a few frames of such a contact in the same shot would make the hit sound twice, so
  // it is skipped. (A cue on a written sound word is kept: SoundLayer leaves that word's generic effect out instead.)
  // Reels without a mix keep every cue.
  const contactFrames = useMemo(() => {
    if (!mix) return null;
    try {
      return contactsFor(staging ?? null, timeline, timeline.fps).filter((c) => c.source === "action" || c.source === "set" || c.source === "shake").map((c) => ({ shot: c.shot, at: c.at }));
    } catch { return null; }
  }, [mix, staging, timeline]);
  const doubled = (shot: number, at: number) => !!contactFrames?.some((c) => c.shot === shot && Math.abs(c.at - at) <= Math.round(timeline.fps * 0.35));
  // first-person shots (A13): planned once per reel; a reel with none gets a list of nulls and draws as before
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fpPlans = useMemo(() => timeline.scenes.map((_, i) => fpPlanOf(timeline, i, (meta.sceneFrames[i] ?? 0) / (timeline.fps || 30))), [timeline, sceneFramesKey]);
  const starts: number[] = [];
  timeline.scenes.reduce((acc, _, i) => { starts[i] = acc; return acc + (meta.sceneFrames[i] ?? 0); }, 0);

  /**
   * one shot's picture (the stage under its camera post move, any screen close-up and explainer visual), no sound,
   * drawn from `tl`: the reel's own timeline, or a re-staged copy the edit layer hands in for a replay or a branch
   */
  const draw = (tl: SceneTimeline, index: number) => {
    const scene = tl.scenes[index], duration = meta.sceneFrames[index];
    const st = tl.staging as Staging | undefined;
    // a first-person shot is the POV person's hands, not the stage (any art style; a 3D style borrows the flat pen)
    const fp = tl === timeline ? fpPlans[index] : st?.shots?.[index]?.fp ? fpPlanOf(tl, index, duration / (tl.fps || 30)) : null;
    if (fp && PARTS.fp) return <PARTS.fp plan={fp} scene={scene} template={tl.template} durationInFrames={duration} />;
    const shot = st?.shots?.[index], seed = shotSeed(st, index), lang = tl.language === "en" ? "en" : "bn";
    // Phase 5, each layer only for a shot that asks for it (otherwise it hands its children back untouched):
    //  KitFrame   a made-up app the shot holds (full screen, in a hand, over a shoulder, a card), the stage behind it
    //  RigPost    the camera's body: a phone in a hand, a drone, a helmet, a car mount, a selfie stick, a tripod
    //  PovFrame   a point of view: selfie, CCTV, dashcam, bodycam, binoculars, keyhole
    //  FeedShot   feeds on the set's screens, show-in-show graphics, a CCTV console, a comic page, split panels (A-4)
    return (
      <>
        <KitFrame shot={shot} template={tl.template} durationInFrames={duration} fps={tl.fps} uid={`kf${index}`}>
          <RigPost shot={shot} seed={seed} fps={tl.fps} durationInFrames={duration}>
            <CamPost shot={shot} seed={seed} fps={tl.fps} durationInFrames={duration} uid={`cp${index}`}>
              <PovFrame shot={shot} template={tl.template} fps={tl.fps} seed={seed} lang={lang} uid={`pv${index}`}>
                <Feed timeline={tl} index={index} durationInFrames={duration} from={starts[index]}>
                  <Scene scene={scene} index={index} timeline={tl} durationInFrames={duration} from={starts[index]} totalFrames={meta.durationInFrames} />
                </Feed>
              </PovFrame>
            </CamPost>
          </RigPost>
        </KitFrame>
        {/* a 3D style has no 2D stage to draw them in: its overlays and kinetic type sit over the picture */}
        {isThreeD(tl.template) ? <ScreenSpaceLayers shot={shot} scene={scene} staging={st} index={index} durationInFrames={duration} fps={tl.fps} template={tl.template} lang={lang} /> : null}
        {/* a close-up of a phone / laptop / TV screen the story cuts to */}
        {/* (not over a shot that is a screen already: a CCTV console, a comic page or split panels fill the frame) */}
        {shot && ((shot as { cctv?: unknown }).cctv || (shot as { comic?: unknown }).comic || shot.panels) ? null : <Screen scene={scene} timeline={tl} durationInFrames={duration} />}
        {/* explainer visuals (numbers, charts, timelines…) sit over the stage */}
        {/* a shot with its own map or chart overlay shows that instead: both fill the upper half of the frame */}
        {Array.isArray(shot?.overlay) && shot.overlay.some((o) => o && (o.kind === "map" || o.kind === "chart")) || !PARTS.visual ? null : <PARTS.visual scene={scene} timeline={tl} durationInFrames={duration} />}
      </>
    );
  };
  /** a shot as the reel shows it: a replay, variant, branch or part of a stitched take through the edit layer, else drawn as it always was */
  const picture = (index: number) =>
    edit.any ? <EditFrame edit={edit} index={index} timeline={timeline} draw={draw} durationInFrames={meta.sceneFrames[index]} uid={`ed${index}`} /> : draw(timeline, index);

  return (
    <AbsoluteFill style={{ backgroundColor: timeline.theme.background }}>
      {fontsReady
        ? timeline.scenes.map((scene, index) => {
            const from = starts[index];
            const duration = meta.sceneFrames[index];
            if (from >= meta.durationInFrames) return null;
            const into = plans[index], out = plans[index + 1] ?? null;
            return (
              <Sequence key={scene.id} from={from} durationInFrames={duration} name={`Scene ${index + 1}`}>
                <SceneFx into={into} out={out} durationInFrames={duration} uid={`tx${index}`}>
                  {/* a shot that throws while drawing is drawn again from a plain staging, so one bad shot never fails the reel */}
                  <ShotBoundary fallback={() => <ShotBoundary fallback={() => null}><Plainly>{() => draw(plainTimeline(), index)}</Plainly></ShotBoundary>}>
                    {quality.picture > 1 ? <Hold frames={heldPicture(timeline, index, duration, quality, into, out)}>{picture(index)}</Hold> : picture(index)}
                  </ShotBoundary>
                </SceneFx>
                {/* a dissolve, match cut or page turn: the last shot's final frame, held, goes away over this one's start */}
                {into?.overlap && index > 0 ? (
                  <TransitionOverlap plan={into}>
                    <Freeze frame={Math.max(0, meta.sceneFrames[index - 1] - 1)}>{picture(index - 1)}</Freeze>
                  </TransitionOverlap>
                ) : null}
                {scene.audioUrl ? <Audio src={scene.audioUrl} /> : null}
                {/* the story's own sound effects, designed by the analysis and synthesised on the server */}
                {(scene.sounds ?? []).filter((c) => c.url && !doubled(index, Math.round((c.at ?? 0.2) * duration))).map((c, k) => (
                  <Sequence key={`sfx${k}`} from={Math.round((c.at ?? 0.2) * duration)} name={c.name}>
                    <Audio src={c.url!} volume={0.8} />
                  </Sequence>
                ))}
              </Sequence>
            );
          })
        : null}
      {fontsReady && mix ? <SoundLayer mix={mix} timeline={timeline} /> : null}
      {watermark ? <Watermark appName={appName} /> : null}
    </AbsoluteFill>
  );
};

/** on a weak phone: the picture stands for two or three frames, the voices and the sounds beside it go on */
const Hold: React.FC<{ frames: number[]; children: React.ReactNode }> = ({ frames, children }) => { const f = useCurrentFrame(); return <Freeze frame={frames[Math.max(0, Math.min(frames.length - 1, f))] ?? f}>{children}</Freeze>; };

/** the plain staging of a shot that threw: hardly ever wanted, so it is loaded only then, and the frame waits for it */
const Plainly: React.FC<{ children: () => React.ReactNode }> = ({ children }) => {
  const [here, setHere] = useState(() => !!plainOf()), { delayRender, continueRender, cancelRender } = useDelayRender();
  // (asked for once it stands, never while it is drawn: React draws twice what comes after an error, and the first wait would never end)
  useLayoutEffect(() => {
    if (here) return; const handle = delayRender("Loading the plain staging");
    loadParts(["plain"]).then(() => setHere(true)).catch(cancelRender);
    return () => continueRender(handle);
  }, [here, delayRender, continueRender, cancelRender]);
  return here ? <>{children()}</> : null;
};
/** a close-up of a screen, when the scene has one (late.ts) */
const Screen: React.FC<React.ComponentProps<NonNullable<ReturnType<typeof screensOf>>["ScreenLayer"]>> = (p) => { const L = p.scene.screen ? screensOf()?.ScreenLayer : undefined; return L ? <L {...p} /> : null; };
/** the pictures within a shot's picture, when the reel has any (parts.ts); else the shot as it is */
const Feed: NonNullable<typeof PARTS.feed> = (p) => (PARTS.feed ? <PARTS.feed {...p} /> : <>{p.children}</>);

/** Catches a shot that throws while it is drawn and shows the fallback instead (logged once per shot). */
class ShotBoundary extends React.Component<{ fallback: () => React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error("[stage] a shot failed to draw and was drawn plainly:", err instanceof Error ? (err.stack ?? err.message).split("\n").slice(0, 6).join(" | ") : err);
  }
  render() {
    return this.state.failed ? this.props.fallback() : this.props.children;
  }
}
