import React, { useEffect, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useDelayRender } from "remotion";
import { camPostAt, postTransform, shotHasMoves } from "../stage/camera2";
import { ART_STYLES, TO_LOAD } from "../stage/styles/registry";
import type { Shot } from "../stage/types";
import type { TransitionPlan } from "./plan";

/**
 * The drawing side of transitions and camera post moves. Each wrapper keeps the same element tree on every frame
 * (only styles change), so a stage under it, a three.js canvas included, is never remounted mid-shot.
 */
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** a join that fails to draw is a hard cut: it must never take the shot, or the reel, with it */
class OrCut extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err: unknown) { console.error("[join] left out:", err instanceof Error ? err.message : err); }
  render() { return this.state.failed ? null : this.props.children; }
}
/** a 3D style comes with its stage, after the shot's first frame is asked for: the frame waits for it (15 s at most), or a join would be missing wherever a render starts */
function useStyle(id: string) {
  const { delayRender, continueRender } = useDelayRender();
  const [ready, setReady] = useState(() => !!ART_STYLES[id] || TO_LOAD.has(id));
  const [handle] = useState(() => (ready ? null : delayRender(`Loading ${id} for its join`)));
  useEffect(() => {
    if (ready) return;
    let n = 0;
    const timer = setInterval(() => { if (ART_STYLES[id] || ++n > 300) setReady(true); }, 50);
    return () => clearInterval(timer);
  }, [id, ready]);
  // let go once the join is on the page, or when it goes away while its style still loads
  useEffect(() => { if (ready && handle !== null) continueRender(handle); }, [continueRender, handle, ready]);
  useEffect(() => () => { if (handle !== null) continueRender(handle); }, [continueRender, handle]);
  return ART_STYLES[id];
}
const Drawn: React.FC<{ plan: TransitionPlan; half: "out" | "in"; k: number; held?: React.ReactNode; uid: string }> = ({ plan, half, k, held, uid }) => {
  const style = useStyle(plan.join.style);
  return <>{style?.join?.({ id: plan.join.id, half, k: clamp(k), held, dir: 1, uid }) ?? null}</>;
};
/**
 * One half of a style's own join, laid over the picture by ArtStyle.join. k runs 0..1 through that half: "out" ends at 1
 * on the last frame of the shot that leaves, "in" starts at 0 on the first frame of the one that comes. A style that is
 * not loaded, or draws nothing for this id, leaves the hard cut.
 */
const OwnJoin: React.FC<React.ComponentProps<typeof Drawn>> = (p) => <AbsoluteFill style={{ pointerEvents: "none" }}><OrCut><Drawn {...p} /></OrCut></AbsoluteFill>;

/**
 * Wraps a shot's picture with the in half of the transition into it and the out half of the transition out of it.
 * With neither, it renders its children untouched (no wrapper at all).
 */
export const SceneFx: React.FC<{ into: TransitionPlan | null; out: TransitionPlan | null; durationInFrames: number; uid: string; children: React.ReactNode }> = ({ into, out, durationInFrames, uid, children }) => {
  const frame = useCurrentFrame();
  if (!into && !out) return <>{children}</>;
  const own = into && into.inFrames > 0 && !into.overlap && frame < into.inFrames ? <OwnJoin plan={into} half="in" k={frame / into.inFrames} uid={uid} />
    : out && out.outFrames > 0 && frame >= durationInFrames - out.outFrames ? <OwnJoin plan={out} half="out" k={(frame - (durationInFrames - out.outFrames) + 1) / out.outFrames} uid={uid} /> : null;
  return <AbsoluteFill><AbsoluteFill style={{ overflow: "hidden" }}>{children}</AbsoluteFill>{own}</AbsoluteFill>;
};

/**
 * A join that overlaps: the outgoing shot's held last frame (`children`, already frozen by the caller) drawn over the
 * start of the incoming shot, going away. Draws nothing once it has gone.
 */
export const TransitionOverlap: React.FC<{ plan: TransitionPlan; children: React.ReactNode }> = ({ plan, children }) => {
  const frame = useCurrentFrame();
  if (!plan.overlap || plan.inFrames <= 0 || frame >= plan.inFrames) return null;
  return <OwnJoin plan={plan} half="in" k={clamp((frame + 1) / (plan.inFrames + 1))} held={children} uid="held" />;
};

/**
 * The camera moves the stages have no channel for (camera2.ts): a pan or tilt slide, the crane's rise, dutch roll,
 * handheld drift, a whip's smear and a rack's focus breath, as a transform of the finished picture. A shot with no
 * move renders its children untouched.
 */
export const CamPost: React.FC<{ shot: Shot | undefined; seed: number; fps: number; durationInFrames: number; uid: string; children: React.ReactNode }> = ({ shot, seed, fps, durationInFrames, uid, children }) => {
  const frame = useCurrentFrame();
  if (!shotHasMoves(shot)) return <>{children}</>;
  const p = camPostAt(shot, frame, durationInFrames, seed, fps);
  const blur = p && p.blur > 0.2 ? p.blur : 0;
  const filter = !blur ? undefined : p!.blurDir === "x" ? `url(#${uid}mv)` : `blur(${blur.toFixed(2)}px)`;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}><filter id={`${uid}mv`} x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation={`${blur.toFixed(1)} 0`} /></filter></svg>
      <AbsoluteFill style={{ transform: postTransform(p), transformOrigin: "50% 50%", filter }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
