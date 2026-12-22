import { Filtered } from "../stage/filtered";
import React from "react";
import { AbsoluteFill, Freeze, useCurrentFrame } from "remotion";
import type { SceneTimeline } from "../schema";
import { frozenAt, markerFrame, runDrift, sourceFrame, type EditPlan, type RunEdit, type SeamEdit, type ShotEdit } from "./plan";
import { boxPath, penOf, type EditPen } from "./pen";

/**
 * The drawing side of the edit layer (plan.ts says what; this draws it). Every mark is pen-drawn in the reel's art
 * style and none of them flashes (MASTER rules 23–25): a sweep is a band that crosses, a rewind is moving bars and
 * a desaturated picture, a hidden cut goes through a dark shape, never through white.
 */

/** draws one shot's picture (stage, screen close-up, explainer visual) from a timeline: MainVideo's own drawing */
export type DrawPicture = (tl: SceneTimeline, index: number) => React.ReactNode;

const W = 1080, H = 1920;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

const WORDS: Record<"bn" | "en", Record<ShotEdit["mode"], string>> = {
  bn: { plain: "", replay: "রিপ্লে", instant: "রিপ্লে", slowmo: "স্লো মোশন", rewind: "রিওয়াইন্ড", freeze: "ফ্রিজ" },
  en: { plain: "", replay: "REPLAY", instant: "INSTANT REPLAY", slowmo: "SLOW-MO", rewind: "REWIND", freeze: "FREEZE" },
};
const langOf = (tl: SceneTimeline): "bn" | "en" => ((tl as { language?: string }).language === "en" ? "en" : "bn");

/** a small icon in the badge: a record dot, rewind arrows, pause bars */
const Icon: React.FC<{ mode: ShotEdit["mode"]; x: number; y: number; s: number; pen: EditPen }> = ({ mode, x, y, s, pen }) => {
  if (mode === "rewind") return <path d={`M${x + s},${y - s * 0.55}L${x + s * 0.5},${y}L${x + s},${y + s * 0.55}ZM${x + s * 0.5},${y - s * 0.55}L${x},${y}L${x + s * 0.5},${y + s * 0.55}Z`} fill={pen.accent} />;
  if (mode === "freeze") return <g fill={pen.accent}><rect x={x + s * 0.1} y={y - s * 0.5} width={s * 0.28} height={s} rx={3} /><rect x={x + s * 0.62} y={y - s * 0.5} width={s * 0.28} height={s} rx={3} /></g>;
  return <circle cx={x + s * 0.5} cy={y} r={s * 0.42} fill={pen.accent} />;
};

/** the corner badge of a replay: the mode's word (or the written one), its icon, and the speed of a slow motion */
const Badge: React.FC<{ e: ShotEdit; text: string; pen: EditPen; frame: number }> = ({ e, text, pen, frame }) => {
  const speed = e.mode === "slowmo" ? `×${(e.speed ?? 0.4).toFixed(2).replace(/0+$/, "").replace(/\.$/, "")}` : "";
  const label = speed ? `${text}  ${speed}` : text;
  const w = Math.min(760, 150 + label.length * 30), h = 92, x = 60, y = 220;
  // the badge drops in over its first frames; a recording dot breathes (slowly, never a blink)
  const k = easeOut(clamp(frame / 8));
  const dot = e.mode === "replay" || e.mode === "instant" || e.mode === "slowmo" ? 0.65 + 0.35 * Math.cos(frame / 9) : 1;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: k }}>
      <g transform={`translate(0 ${((1 - k) * -30).toFixed(1)})`}>
        <path d={boxPath(x, y, w, h, pen.radius, pen.wobble, 77)} fill={pen.paper} stroke={pen.stroke ? pen.ink : "none"} strokeWidth={pen.stroke} strokeLinejoin="round" />
        <g opacity={dot}><Icon mode={e.mode} x={x + 26} y={y + h / 2} s={40} pen={pen} /></g>
        <text x={x + 86} y={y + h / 2 + 15} fontFamily={pen.font} fontSize={44} fontWeight={700} fill={pen.ink}>{label}</text>
      </g>
    </svg>
  );
};

/** a tape running back: bars of noise climbing the picture, the picture drained of colour */
const RewindBars: React.FC<{ frame: number; pen: EditPen }> = ({ frame, pen }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {[0, 1, 2].map((k) => {
      const y = H - ((frame * 47 + k * 690) % (H + 240));
      const h = 26 + ((k * 31 + frame * 7) % 40);
      return <div key={k} style={{ position: "absolute", left: 0, top: y, width: W, height: h, background: `linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.22) 40%, rgba(255,255,255,0.08))`, borderTop: `2px solid ${pen.ink}33` }} />;
    })}
    {/* the tape's arrows, large and faint in the middle of the picture */}
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      <g opacity={0.5} transform={`translate(${W / 2 - 90} ${H * 0.42})`}><Icon mode="rewind" x={0} y={0} s={180} pen={{ ...pen, accent: "#ffffff" }} /></g>
    </svg>
  </AbsoluteFill>
);

/** the instant replay's sweep: a band in the pen's accent crosses the picture once (a band, never a whole-frame flash) */
const Sweep: React.FC<{ frame: number; pen: EditPen }> = ({ frame, pen }) => {
  const q = frame / 12;
  if (q >= 1) return null;
  const x = -1500 + 3000 * easeOut(clamp(q));
  return <div style={{ position: "absolute", left: x, top: -300, width: 300, height: H + 600, background: pen.accent, transform: "rotate(-14deg)", opacity: 0.92, boxShadow: `0 0 0 22px ${pen.paper}` }} />;
};

/** one half of a split screen: a full picture, shown through a band of the frame centred on `focus` */
const Half: React.FC<{ top: boolean; focus: number; children: React.ReactNode }> = ({ top, focus, children }) => {
  const shift = clamp(focus * H - H / 4, 0, H / 2);
  return (
    <div style={{ position: "absolute", left: 0, top: top ? 0 : H / 2, width: W, height: H / 2, overflow: "hidden" }}>
      <AbsoluteFill style={{ top: -shift, height: H }}>{children}</AbsoluteFill>
    </div>
  );
};

/** the split screen's divider and its two tags (ক / খ, or A / B): two versions shown side by side, never a vote (D13) */
const SplitMarks: React.FC<{ pen: EditPen; lang: "bn" | "en"; frame: number }> = ({ pen, lang, frame }) => {
  const k = easeOut(clamp(frame / 10));
  const [a, b] = lang === "en" ? ["A", "B"] : ["ক", "খ"];
  const tag = (y: number, t: string, s: number) => (
    <g>
      <path d={boxPath(50, y, 96, 96, pen.radius, pen.wobble, s)} fill={pen.paper} stroke={pen.stroke ? pen.ink : "none"} strokeWidth={pen.stroke} />
      <text x={98} y={y + 66} textAnchor="middle" fontFamily={pen.font} fontSize={56} fontWeight={700} fill={pen.ink}>{t}</text>
    </g>
  );
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <rect x={0} y={H / 2 - 7} width={W * k} height={14} fill={pen.ink} />
      <rect x={0} y={H / 2 - 2} width={W * k} height={4} fill={pen.paper} />
      <g opacity={k}>{tag(250, a, 11)}{tag(H / 2 + 40, b, 12)}</g>
    </svg>
  );
};

/** A linked shot's picture: a replay, a variant or a branch, with its overlay or marker. */
const Linked: React.FC<{ e: ShotEdit; timeline: SceneTimeline; draw: DrawPicture; frame: number }> = ({ e, timeline, draw, frame }) => {
  const pen = penOf(timeline.template), lang = langOf(timeline);
  const mf = markerFrame(e, frame);
  // the rewind marker's head: the shot before runs back, then the new version starts
  if (e.marker === "rewind" && mf !== null) {
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{ filter: "saturate(0.45) contrast(1.08)" }}><Freeze frame={mf}>{draw(timeline, e.other)}</Freeze></AbsoluteFill>
        <RewindBars frame={frame} pen={pen} />
      </AbsoluteFill>
    );
  }
  const sf = sourceFrame(e, frame);
  const own = e.kind === "branch" ? draw(e.tl, e.index) : <Freeze frame={sf ?? 0}>{draw(e.tl, e.src)}</Freeze>;
  if (e.marker === "split" && mf !== null) {
    return (
      <AbsoluteFill style={{ background: pen.ink }}>
        <Half top focus={e.splitFocus}><Freeze frame={mf}>{draw(timeline, e.other)}</Freeze></Half>
        <Half top={false} focus={e.splitFocus}>{own}</Half>
        <SplitMarks pen={pen} lang={lang} frame={frame} />
      </AbsoluteFill>
    );
  }
  // a variant, a branch, and a plain repeat with no badge (a recap, a loop ending) are the picture alone
  if (e.kind !== "repeat" || (e.mode === "plain" && !e.badge)) return <>{own}</>;
  const frozen = frozenAt(e, frame), sinceFreeze = frame - Math.round(e.frames * 0.4);
  const filter = e.mode === "rewind" ? "saturate(0.5) contrast(1.08)" : frozen ? `saturate(${(1 - 0.45 * clamp(sinceFreeze / 6)).toFixed(3)})` : undefined;
  const zoom = frozen ? 1 + 0.04 * easeOut(clamp(sinceFreeze / 15)) : 1;
  const text = typeof e.badge === "string" ? e.badge : e.badge ? WORDS[lang][e.mode] || WORDS[lang].replay : "";
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ filter, transform: zoom !== 1 ? `scale(${zoom.toFixed(4)})` : undefined }}>{own}</AbsoluteFill>
      {e.mode === "slowmo" || frozen ? <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.35) 100%)" }} /> : null}
      {frozen ? <AbsoluteFill style={{ pointerEvents: "none", boxShadow: `inset 0 0 0 ${Math.round(18 * clamp(sinceFreeze / 6))}px ${pen.paper}` }} /> : null}
      {e.mode === "rewind" ? <RewindBars frame={frame} pen={pen} /> : null}
      {e.mode === "instant" ? <Sweep frame={frame} pen={pen} /> : null}
      {text ? <Badge e={e} text={text} pen={pen} frame={frame} /> : null}
    </AbsoluteFill>
  );
};

/** what passes in front of the lens on a pass_behind seam: a pillar, or the back of somebody walking by */
const Occluder: React.FC<{ cx: number; pick: number; pen: EditPen }> = ({ cx, pick, pen }) => {
  const w = 1500, x = cx - w / 2;
  if (pick < 0.5) {
    return (
      <Filtered filter="blur(5px)"><svg width={W} height={H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <rect x={x} y={-40} width={w} height={H + 80} rx={pen.wobble ? 30 : 0} fill={pen.shade} />
        <rect x={x + w * 0.18} y={-40} width={w * 0.07} height={H + 80} fill="#ffffff" opacity={0.07} />
      </svg></Filtered>
    );
  }
  // shoulders and a head, so close to the lens they fill the frame
  const top = H * 0.16;
  return (
    <Filtered filter="blur(7px)"><svg width={W} height={H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <circle cx={cx} cy={top + 60} r={360} fill={pen.shade} />
      <path d={`M${x},${H + 40}L${x},${top + 760}Q${x + 40},${top + 420} ${cx},${top + 400}Q${x + w - 40},${top + 420} ${x + w},${top + 760}L${x + w},${H + 40}Z`} fill={pen.shade} />
    </svg></Filtered>
  );
};

type Look = { x: number; scale: number; blur: number; blurX: number; overlay: React.ReactNode };

/** what a hidden seam looks like at q (0..1) of its out half (the end of the shot before) or its in half */
function seamLook(s: SeamEdit, half: "in" | "out", q: number, pen: EditPen): Look {
  const u = clamp(q);
  const none: Look = { x: 0, scale: 1, blur: 0, blurX: 0, overlay: null };
  switch (s.via) {
    case "whip": {
      // the camera swings on in the take's direction: the picture smears away, the next one smears in
      const x = half === "out" ? -s.dir * W * 0.45 * easeIn(u) : s.dir * W * 0.45 * (1 - easeOut(u));
      return { ...none, x, blurX: half === "out" ? 44 * easeIn(u) : 44 * Math.pow(1 - u, 2) };
    }
    case "pass_behind": {
      // one pass from edge to edge, at a constant speed: covering the whole frame on the cut
      const p = half === "out" ? u - 1 : u;
      return { ...none, overlay: <Occluder cx={W / 2 - s.dir * p * (W / 2 + 750)} pick={s.pick} pen={pen} /> };
    }
    case "dark": {
      // the camera pushes into the dark; on the other side it is still pushing as the light comes back
      const r = half === "out" ? 1 - easeIn(u) : easeOut(u), R = 1250;
      const soft = Math.max(1, 300 * r);
      return { ...none, scale: half === "out" ? 1 + 0.3 * easeIn(u) : 0.9 + 0.1 * easeOut(u), overlay: <AbsoluteFill style={{ pointerEvents: "none", background: `radial-gradient(circle at 50% 55%, rgba(0,0,0,0) ${(R * r).toFixed(1)}px, ${pen.shade} ${(R * r + soft).toFixed(1)}px)` }} /> };
    }
    case "door": {
      // through a doorway: the jambs close in from both sides, and open out again beyond it
      const c = half === "out" ? easeIn(u) : 1 - easeOut(u);
      const jw = (W / 2 + 4) * c;
      return { ...none, scale: half === "out" ? 1 + 0.12 * easeIn(u) : 0.95 + 0.05 * easeOut(u), overlay: <AbsoluteFill style={{ pointerEvents: "none" }}><div style={{ position: "absolute", left: 0, top: 0, width: jw, height: H, background: pen.shade }} /><div style={{ position: "absolute", right: 0, top: 0, width: jw, height: H, background: pen.shade }} /></AbsoluteFill> };
    }
    case "push_through": {
      // a push so close the picture goes soft; it sharpens again already in the next place
      return { ...none, scale: half === "out" ? 1 + 0.25 * easeIn(u) : 0.85 + 0.15 * easeOut(u), blur: half === "out" ? 16 * easeIn(u) : 16 * Math.pow(1 - u, 2) };
    }
    default:
      return none;
  }
}

/** the continuous take: the run's camera drift and the hidden seams at this shot's two ends */
const Take: React.FC<{ run: RunEdit | null; into: SeamEdit | null; out: SeamEdit | null; frame: number; durationInFrames: number; pen: EditPen; uid: string; children: React.ReactNode }> = ({ run, into, out, frame, durationInFrames, pen, uid, children }) => {
  const d = run ? runDrift(run, run.offset + frame) : { scale: 1, x: 0 };
  let look: Look = { x: 0, scale: 1, blur: 0, blurX: 0, overlay: null };
  if (into && into.inFrames > 0 && frame < into.inFrames) look = seamLook(into, "in", frame / into.inFrames, pen);
  else if (out && out.outFrames > 0 && frame >= durationInFrames - out.outFrames) look = seamLook(out, "out", (frame - (durationInFrames - out.outFrames) + 1) / out.outFrames, pen);
  const scale = d.scale * look.scale, x = d.x + look.x;
  const filter = look.blurX > 0.3 ? `url(#${uid}sw)` : look.blur > 0.2 ? `blur(${look.blur.toFixed(2)}px)` : undefined;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}><filter id={`${uid}sw`} x="-20%" y="0" width="140%" height="100%"><feGaussianBlur stdDeviation={`${look.blurX.toFixed(1)} 0`} /></filter></svg>
      <AbsoluteFill style={{ transform: `translateX(${x.toFixed(2)}px) scale(${scale.toFixed(5)})`, transformOrigin: "50% 55%", filter }}>{children}</AbsoluteFill>
      {look.overlay}
    </AbsoluteFill>
  );
};

/**
 * One shot as the edit layer sees it. A shot with no link, no seam and no take renders `draw(timeline, index)`
 * untouched (no wrapper at all), so every older reel's element tree is exactly what it was.
 */
export const EditFrame: React.FC<{ edit: EditPlan; index: number; timeline: SceneTimeline; draw: DrawPicture; durationInFrames: number; uid: string }> = ({ edit, index, timeline, draw, durationInFrames, uid }) => {
  const frame = useCurrentFrame();
  const e = edit.any ? edit.shots[index] ?? null : null;
  const into = edit.any ? edit.seams[index] ?? null : null, out = edit.any ? edit.seams[index + 1] ?? null : null, run = edit.any ? edit.runs[index] ?? null : null;
  if (!e && !into && !out && !run) return <>{draw(timeline, index)}</>;
  const body = e ? <Linked e={e} timeline={timeline} draw={draw} frame={frame} /> : draw(timeline, index);
  if (!into && !out && !run) return <>{body}</>;
  return <Take run={run} into={into} out={out} frame={frame} durationInFrames={durationInFrames} pen={penOf(timeline.template)} uid={uid}>{body}</Take>;
};
