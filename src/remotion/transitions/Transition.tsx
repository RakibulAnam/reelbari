import React, { useEffect, useState } from "react";
import { AbsoluteFill, useCurrentFrame, useDelayRender } from "remotion";
import { camPostAt, postTransform, shotHasMoves } from "../stage/camera2";
import { rand } from "../stage/seed";
import { ART_STYLES, TO_LOAD } from "../stage/styles/registry";
import type { Shot } from "../stage/types";
import type { TransitionPlan } from "./plan";

/**
 * The drawing side of transitions and camera post moves. Each wrapper keeps the same element tree on every frame
 * (only styles change), so a stage under it, a three.js canvas included, is never remounted mid-shot.
 * Photosensitivity (MASTER rules 23–25): the smash cut's white pop is one frame band under 0.7 and at most one per
 * shot boundary; the glitch moves and tints the picture but never flashes it.
 */

const W = 1080, H = 1920;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
/** the radius that covers the whole frame from the iris centre (50%, 45%) */
const IRIS_R = Math.hypot(W / 2, H * 0.55) + 4;

/** a transform and filter for the picture, an overlay over it, glitch bars (amount) and a whip's horizontal smear (px) */
type Look = { transform?: string; filter?: string; overlay?: React.CSSProperties | null; bars?: number; smear?: number };

/** What a transition's out half (the end of the outgoing shot) or in half (the start of the incoming one) looks like at q (0..1). */
export function transitionLook(plan: TransitionPlan, half: "in" | "out", q: number, frame: number, uid: string): Look {
  const u = clamp(q);
  switch (plan.kind) {
    case "smash": {
      // a white pop that dies in a few frames and a small punch of scale
      if (half === "out") return {};
      return { transform: `scale(${(1 + 0.06 * (1 - easeOut(u))).toFixed(4)})`, overlay: { background: plan.color, opacity: 0.7 * Math.pow(1 - u, 2) } };
    }
    case "whip": {
      // the picture is flung sideways and smeared; the next one arrives from the other side, the smear clearing
      const x = half === "out" ? -plan.dir * W * 0.4 * easeIn(u) : plan.dir * W * 0.4 * (1 - easeOut(u));
      const b = half === "out" ? 46 * easeIn(u) : 46 * Math.pow(1 - u, 2);
      return { transform: `translateX(${x.toFixed(1)}px)`, smear: b };
    }
    case "dip":
      return { overlay: { background: plan.color, opacity: half === "out" ? easeIn(u) : 1 - easeOut(u) } };
    case "iris": {
      const r = half === "out" ? IRIS_R * (1 - easeInOut(u)) : IRIS_R * easeInOut(u);
      return { overlay: { background: `radial-gradient(circle at 50% 45%, transparent ${r.toFixed(1)}px, ${plan.color} ${(r + 1.5).toFixed(1)}px)` } };
    }
    case "glitch": {
      // seeded jitter that settles; colour bars tint, they never brighten the whole frame
      const left = half === "out" ? u : 1 - u;
      const j = (rand(frame, `${uid}gx`) - 0.5) * 60 * left, k = (rand(frame, `${uid}gy`) - 0.5) * 14 * left;
      return { transform: `translate(${j.toFixed(1)}px, ${k.toFixed(1)}px) skewX(${((rand(frame, `${uid}gs`) - 0.5) * 6 * left).toFixed(2)}deg)`, filter: `hue-rotate(${Math.round((rand(frame, `${uid}gh`) - 0.5) * 120 * left)}deg) saturate(${(1 + left * 0.6).toFixed(2)})`, bars: left };
    }
    default:
      return {};
  }
}

/** a few horizontal colour bars for the glitch, placed by the frame (seeded, the same on every render) */
const GlitchBars: React.FC<{ frame: number; uid: string; amount: number }> = ({ frame, uid, amount }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {Array.from({ length: 5 }, (_, i) => {
      const y = rand(frame, `${uid}by${i}`) * H, h = 12 + rand(frame, `${uid}bh${i}`) * 70, dx = (rand(frame, `${uid}bx${i}`) - 0.5) * 120;
      return <div key={i} style={{ position: "absolute", left: dx, top: y, width: W, height: h, background: i % 2 ? "#29e5ff" : "#ff3df2", opacity: 0.28 * amount, mixBlendMode: "screen" }} />;
    })}
  </AbsoluteFill>
);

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
  const style = useStyle(plan.join!.style);
  return <>{style?.join?.({ id: plan.join!.id, half, k: clamp(k), held, dir: plan.dir, uid }) ?? null}</>;
};
/**
 * One half of a style's own join, laid over the picture by ArtStyle.join. k runs 0..1 through that half: "out" ends at 1
 * on the last frame of the shot that leaves, "in" starts at 0 on the first frame of the one that comes. A style that is
 * not loaded, or draws nothing for this id, leaves the hard cut.
 */
const OwnJoin: React.FC<React.ComponentProps<typeof Drawn>> = (p) => (p.plan.join ? <AbsoluteFill style={{ pointerEvents: "none" }}><OrCut><Drawn {...p} /></OrCut></AbsoluteFill> : null);

/**
 * Wraps a shot's picture with the in half of the transition into it and the out half of the transition out of it.
 * With neither, it renders its children untouched (no wrapper at all), so an old reel's tree is unchanged.
 */
export const SceneFx: React.FC<{ into: TransitionPlan | null; out: TransitionPlan | null; durationInFrames: number; uid: string; children: React.ReactNode }> = ({ into, out, durationInFrames, uid, children }) => {
  const frame = useCurrentFrame();
  if (!into && !out) return <>{children}</>;
  let look: Look = {}, own: React.ReactNode = null;
  const play = (plan: TransitionPlan, half: "in" | "out", q: number) => {
    if (plan.kind === "own") own = <OwnJoin plan={plan} half={half} k={q} uid={uid} />;
    else look = transitionLook(plan, half, q, frame, uid);
  };
  if (into && into.inFrames > 0 && !into.overlap && frame < into.inFrames) play(into, "in", frame / into.inFrames);
  else if (out && out.outFrames > 0 && frame >= durationInFrames - out.outFrames) play(out, "out", (frame - (durationInFrames - out.outFrames) + 1) / out.outFrames);
  const whip = into?.kind === "whip" || out?.kind === "whip";
  // the whip's smear is horizontal only: an SVG blur with no vertical spread
  const smear = look.smear ?? 0;
  if (smear > 0.3) look = { ...look, filter: `url(#${uid}whip)` };
  return (
    <AbsoluteFill>
      {whip ? <svg width={0} height={0} style={{ position: "absolute" }}><filter id={`${uid}whip`} x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation={`${smear.toFixed(1)} 0`} /></filter></svg> : null}
      <AbsoluteFill style={{ transform: look.transform, filter: look.filter, overflow: "hidden" }}>{children}</AbsoluteFill>
      {look.bars ? <GlitchBars frame={frame} uid={uid} amount={look.bars} /> : null}
      {look.overlay ? <AbsoluteFill style={{ pointerEvents: "none", ...look.overlay }} /> : null}
      {own}
    </AbsoluteFill>
  );
};

/**
 * The overlapping kinds (dissolve, match cut, page turn): the outgoing shot's held last frame (`children`, already
 * frozen by the caller) drawn over the start of the incoming shot, going away. Draws nothing once it has gone.
 */
export const TransitionOverlap: React.FC<{ plan: TransitionPlan; children: React.ReactNode }> = ({ plan, children }) => {
  const frame = useCurrentFrame();
  if (!plan.overlap || plan.inFrames <= 0 || frame >= plan.inFrames) return null;
  const q = clamp((frame + 1) / (plan.inFrames + 1));
  if (plan.kind === "own") return <OwnJoin plan={plan} half="in" k={q} held={children} uid="held" />;
  if (plan.kind === "page") {
    // the old page turns away about its left edge, darkening as it goes
    const a = 112 * easeIn(q);
    return (
      <AbsoluteFill style={{ perspective: 2600, pointerEvents: "none" }}>
        <AbsoluteFill style={{ transformOrigin: "0% 50%", transform: `rotateY(${(-a).toFixed(2)}deg)`, backfaceVisibility: "hidden", overflow: "hidden", boxShadow: `${Math.round(40 * q)}px 0 ${Math.round(60 * q)}px rgba(0,0,0,${(0.45 * q).toFixed(2)})` }}>
          {children}
          <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(0,0,0,0) 40%, rgba(0,0,0,0.5) 100%)", opacity: q }} />
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  // a dissolve (and the short dissolve a match cut uses to marry the two shapes)
  return <AbsoluteFill style={{ opacity: 1 - (plan.kind === "match" ? q : easeInOut(q)), pointerEvents: "none" }}>{children}</AbsoluteFill>;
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
