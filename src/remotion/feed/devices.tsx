import React from "react";
import type { Scene, SceneTimeline } from "../schema";
import { CctvGrid } from "./cctv";
import { ShowChrome, StaticNoise, type Lang } from "./chrome";
import type { FeedItem, FeedView } from "./contract";
import { InnerView, innerFrame, type InnerSpec } from "./inner";
import { pieceScreenRect, type Rect } from "./place";

/**
 * A feed on a screen: the picture of another shot (or a show, or a CCTV console) on the glass of a set piece in the
 * room, or on a device of its own in the frame when the shot has no such piece or its framing cannot be followed:
 * a TV on a stand, a phone in a hand, a laptop, a monitor, a classroom projector's pulled-down screen with its beam,
 * a cinema screen over a dark audience, a billboard on posts. All the devices are drawn plain and unbranded.
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t: number) => { const x = clamp(t); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

/** each device's glass when it stands in the frame on its own (1080 x 1920 px) */
export const FRAME_RECT: Record<FeedView, Rect> = {
  tv: { x: 90, y: 300, w: 900, h: 506 },
  monitor: { x: 120, y: 320, w: 840, h: 525 },
  cctv: { x: 120, y: 320, w: 840, h: 525 },
  laptop: { x: 170, y: 880, w: 740, h: 462 },
  phone: { x: 330, y: 700, w: 420, h: 747 },
  tablet: { x: 200, y: 560, w: 680, h: 906 },
  projector: { x: 70, y: 210, w: 940, h: 560 },
  cinema: { x: 0, y: 240, w: 1080, h: 608 },
  billboard: { x: 80, y: 170, w: 920, h: 518 },
};
/** how a screen's light changes a picture: a projector washes it out, a CCTV monitor turns it green-grey */
export const VIEW_FILTER: Partial<Record<FeedView, string>> = {
  projector: "contrast(0.82) brightness(1.1) saturate(0.82)",
  cctv: "grayscale(0.85) sepia(0.3) hue-rotate(55deg) saturate(1.5) contrast(1.18) brightness(0.92)",
  cinema: "contrast(1.05) saturate(1.08)",
};

/** what is drawn behind the glass (the body of the device) */
function deviceBack(view: FeedView, r: Rect): React.ReactNode {
  const b = (pad: number, fill: string, radius: number, extra?: React.CSSProperties) => <div style={{ position: "absolute", left: r.x - pad, top: r.y - pad, width: r.w + pad * 2, height: r.h + pad * 2, background: fill, borderRadius: radius, boxShadow: "0 18px 40px rgba(0,0,0,0.45)", ...extra }} />;
  switch (view) {
    case "tv": return <>{b(22, "#15161c", 18)}<div style={{ position: "absolute", left: r.x + r.w / 2 - 120, top: r.y + r.h + 22, width: 240, height: 70, background: "#23252e", clipPath: "polygon(30% 0, 70% 0, 100% 100%, 0 100%)" }} /></>;
    case "monitor": case "cctv": return <>{b(26, "#2b2d36", 12)}<div style={{ position: "absolute", left: r.x + r.w / 2 - 40, top: r.y + r.h + 26, width: 80, height: 90, background: "#3a3d48" }} /><div style={{ position: "absolute", left: r.x + r.w / 2 - 170, top: r.y + r.h + 112, width: 340, height: 26, borderRadius: 12, background: "#3a3d48" }} /></>;
    case "laptop": return <>{b(20, "#2a2c33", 16)}<div style={{ position: "absolute", left: r.x - 80, top: r.y + r.h + 20, width: r.w + 160, height: 54, background: "linear-gradient(#c9ccd4, #9fa3ad)", clipPath: "polygon(6% 0, 94% 0, 100% 100%, 0 100%)", borderRadius: 8 }} /></>;
    case "phone": case "tablet": return b(view === "phone" ? 18 : 24, "#111216", view === "phone" ? 52 : 40);
    case "billboard": return <>{[0.2, 0.8].map((k) => <div key={k} style={{ position: "absolute", left: r.x + r.w * k - 18, top: r.y + r.h, width: 36, height: 900, background: "#3b3f4a" }} />)}{b(28, "#262932", 6)}</>;
    case "projector": return <>
      {/* the pulled-down screen: a white sheet under its roller, with the cord hanging from its middle */}
      <div style={{ position: "absolute", left: r.x - 26, top: r.y - 44, width: r.w + 52, height: 34, borderRadius: 17, background: "#3c3f4a" }} />
      <div style={{ position: "absolute", left: r.x - 14, top: r.y - 14, width: r.w + 28, height: r.h + 40, background: "#f4f3ee", boxShadow: "0 12px 30px rgba(0,0,0,0.3)" }} />
      <div style={{ position: "absolute", left: r.x + r.w / 2 - 2, top: r.y + r.h + 26, width: 4, height: 90, background: "#3c3f4a" }} />
    </>;
    case "cinema": return <div style={{ position: "absolute", inset: 0, background: "rgba(6,6,12,0.82)" }} />;
    default: return null;
  }
}

/** what is drawn over the glass: a reflection, a hand, the projector's beam, an audience */
function deviceFront(view: FeedView, r: Rect, f: number, skin: string, inFrame: boolean): React.ReactNode {
  const glare = <div style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, background: "linear-gradient(125deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.03) 38%, rgba(255,255,255,0) 60%)", pointerEvents: "none" }} />;
  if (view === "projector") {
    // the beam from a projector behind the camera, with dust turning in it
    const lx = r.x + r.w * 0.6, ly = 2060;
    const motes = Array.from({ length: 14 }, (_, i) => { const s = (i * 7919) % 997; const t = ((f * (0.6 + (s % 5) * 0.1) + s * 13) % 400) / 400; const along = 0.15 + 0.8 * ((s % 89) / 89); const x = lx + (r.x + r.w * ((s % 61) / 61) - lx) * along + Math.sin(t * 6.28 + i) * 12; const y = ly + (r.y + r.h * ((s % 37) / 37) - ly) * along - t * 40; return <circle key={i} cx={x} cy={y} r={2 + (s % 3)} fill="#fffbe6" opacity={0.35 * Math.sin(t * Math.PI)} />; });
    return <>
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <defs><linearGradient id="fdbeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff6d0" stopOpacity={0.2} /><stop offset="1" stopColor="#fff6d0" stopOpacity={0.05} /></linearGradient></defs>
        <polygon points={`${lx - 14},${ly} ${lx + 14},${ly} ${r.x + r.w},${r.y + r.h} ${r.x + r.w},${r.y} ${r.x},${r.y} ${r.x},${r.y + r.h}`} fill="url(#fdbeam)" style={{ mixBlendMode: "screen" }} />
        {motes}
      </svg>
    </>;
  }
  if (view === "cinema") {
    // the backs of heads in the dark, lit at their edges by the screen
    const heads = Array.from({ length: 9 }, (_, i) => { const row = i < 5 ? 0 : 1, n = row ? 4 : 5, k = row ? i - 5 : i; const x = (1080 / n) * (k + 0.5) + (row ? 0 : 30); const y = row ? 1730 : 1560; const s = row ? 1.25 : 1; return <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><ellipse cx={0} cy={0} rx={78} ry={92} fill="#08080d" stroke="#4b5a7a" strokeWidth={3} strokeOpacity={0.5} /><path d="M-170 300 Q-150 90 0 80 Q150 90 170 300 Z" fill="#08080d" /></g>; });
    return <><div style={{ position: "absolute", left: 0, top: r.y + r.h, width: 1080, height: 400, background: "linear-gradient(rgba(150,170,220,0.10), rgba(0,0,0,0))", pointerEvents: "none" }} /><svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>{heads}</svg></>;
  }
  if (view === "phone" && inFrame) {
    // the hand that holds it: a thumb over the left edge, four fingertips round the right, the heel of the palm below
    const ink = "#2b2a3a";
    return <>{glare}<svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      <path d={`M${r.x + r.w * 0.12} ${r.y + r.h + 18} Q${r.x + r.w * 0.5} ${r.y + r.h + 120} ${r.x + r.w * 0.92} ${r.y + r.h + 10} L${r.x + r.w + 40} ${1920} L${r.x - 10} ${1920} Z`} fill={skin} stroke={ink} strokeWidth={5} />
      <rect x={r.x - 34} y={r.y + r.h * 0.6} width={52} height={150} rx={26} fill={skin} stroke={ink} strokeWidth={5} transform={`rotate(-12 ${r.x - 8} ${r.y + r.h * 0.6 + 75})`} />
      {[0.42, 0.56, 0.7, 0.84].map((k) => <rect key={k} x={r.x + r.w - 6} y={r.y + r.h * k} width={42} height={64} rx={21} fill={skin} stroke={ink} strokeWidth={5} />)}
    </svg></>;
  }
  return glare;
}

export type ScreenFeedProps = {
  item: FeedItem;
  /** what plays (a shot or a show); for a grid, one per tile */
  specs: InnerSpec[];
  timeline: SceneTimeline; scene: Scene; index: number;
  /** the outer frame in the shot, the shot's length, where it starts in the reel */
  f: number; dur: number; from: number; fps: number;
  lang: Lang; slot: number; uid: string;
  /** may this feed's picture play (else it holds a still) */
  live: boolean;
  /** live tiles allowed in a grid feed */
  liveTiles: number;
};

/** the glass a feed is on this frame, and whether it is a set piece's (no device of its own drawn) */
export function feedRect(item: FeedItem, timeline: SceneTimeline, scene: Scene, index: number, f: number, dur: number, from: number): { r: Rect; onPiece: boolean } {
  const on = item.on ? pieceScreenRect(timeline, scene, index, f, dur, from, item.on) : null;
  if (on && on.w > 4 && on.h > 4) return { r: on, onPiece: true };
  if (item.box) return { r: { x: item.box.x * 1080, y: item.box.y * 1920, w: item.box.w * 1080, h: item.box.h * 1920 }, onPiece: false };
  return { r: FRAME_RECT[item.view] ?? FRAME_RECT.tv, onPiece: false };
}

export const ScreenFeed: React.FC<ScreenFeedProps> = ({ item, specs, timeline, scene, index, f, dur, from, fps, lang, slot, uid, live, liveTiles }) => {
  const f0 = item.t0 * dur, f1 = item.t1 * dur;
  if (f < f0 || f > f1) return null;
  const { r, onPiece } = feedRect(item, timeline, scene, index, f, dur, from);
  // a device of its own comes into the frame and leaves it; a set piece's screen just turns on
  const k = Math.min(ease((f - f0) / 7), item.t1 >= 1 ? 1 : ease((f1 - f) / 7));
  const skin = (timeline.characters?.[0] as { skin?: string } | undefined)?.skin ?? "#d9a77e";
  const spec = specs[0];
  const idur = Math.max(2, spec?.srcFrames ?? dur);
  const fi = live ? innerFrame(item.sync, f, f0, idur, fps) : innerFrame({ ...item.sync, mode: "still" }, f, f0, idur, fps);
  const lost = item.static !== undefined && f >= item.static * dur ? Math.min(1, (f - item.static * dur) / 6) : 0;
  const filter = VIEW_FILTER[item.view];
  const keystone = item.view === "projector" ? "perspective(1400px) rotateX(3deg)" : undefined;
  let content: React.ReactNode = null;
  if (item.kind === "grid" && item.grid) content = <CctvGrid grid={item.grid} specs={specs} timeline={timeline} w={r.w} h={r.h} f={Math.round(f - f0)} dur={Math.max(1, Math.round(f1 - f0))} fps={fps} lang={lang} slot0={slot} liveMax={liveTiles} uid={`${uid}g`} />;
  else if (spec) content = <>
    <InnerView timeline={timeline} spec={spec} slot={slot} frame={fi} dur={idur} w={r.w} h={r.h} focus={item.focus} filter={filter} />
    {item.kind === "show" && item.show ? <ShowChrome show={item.show} w={r.w} h={r.h} f={Math.round(f - f0)} dur={Math.max(1, Math.round(f1 - f0))} fps={fps} lang={lang} /> : null}
  </>;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", opacity: onPiece ? 1 : k, transform: onPiece ? undefined : `translateY(${((1 - k) * 40).toFixed(1)}px)` }}>
      {onPiece ? null : deviceBack(item.view, r)}
      <div style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, overflow: "hidden", background: "#05060a", borderRadius: onPiece ? 4 : item.view === "phone" ? 34 : 6, transform: keystone, transformOrigin: "50% 0%" }}>
        {/* a screen in the room turns on: the picture comes up from black over a few frames */}
        <div style={{ position: "absolute", inset: 0, opacity: onPiece ? k : 1 }}>{content}</div>
        {lost > 0 ? <StaticNoise w={r.w} h={r.h} f={f} uid={`${uid}nz`} lang={lang} k={lost} /> : null}
      </div>
      {deviceFront(item.view, r, f, skin, !onPiece)}
    </div>
  );
};
