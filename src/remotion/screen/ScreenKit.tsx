import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { FONT_STACK } from "../fonts";
import { Crack, type Ctx } from "./atoms";
import { fillKit } from "./kitFill";
import { kitAt } from "./kitState";
import { readScreenKit, type Presentation, type ScreenKitId, type ScreenKitSpec } from "./kitTypes";
import { CallKit, ChatKit, EmailKit, FeedPostKit, MoneyKit, NotificationsKit, SearchKit, ShortFeedKit, VideoCallKit, type KitProps } from "./kitsPhone";
import { CctvKit, DESKTOP_SIZE, DesktopKit, GameHudKit, KeypadKit, NewsKit } from "./kitsWide";
import { mountPostAt } from "./mount";
import { mix } from "./screenArt";
import { themeOf, uiLook, type UiLook } from "./uiLook";

/**
 * The screen kit PRESENTER: draws a kit spec at a moment, in an art style, shown one of four ways (06 §5):
 *  - `full`: the screen fills the 9:16 frame (a phone UI is 9:16 natively; a laptop sits on a desk);
 *  - `hand`: a phone held in the POV person's hand, the world soft behind (POV_PHONE);
 *  - `ots`: over a shoulder onto the phone, laptop or TV;
 *  - `pip`: a small card floating over the scene.
 * `world` is whatever is behind (the stage's picture); without one a soft room colour stands in.
 *
 * Also `ScreenKitSurface`, the bare screen at its own size, for the stage to put on a device in the set (INSCENE).
 */

const SIZES: Partial<Record<ScreenKitId, { w: number; h: number }>> = { desktop: DESKTOP_SIZE };
/** the kit's own drawing size (a phone kit is 1080 × 1920) */
export const kitSize = (kit: ScreenKitId) => SIZES[kit] ?? { w: 1080, h: 1920 };
/** the device a kit lives on */
export const deviceOf = (kit: ScreenKitId): "phone" | "laptop" | "tv" | "keypad" | "monitor" => (kit === "desktop" ? "laptop" : kit === "news" ? "tv" : kit === "keypad" ? "keypad" : kit === "cctv" ? "monitor" : "phone");

const KITS: Record<ScreenKitId, React.FC<KitProps>> = {
  chat: ChatKit, call: CallKit, video_call: VideoCallKit, notifications: NotificationsKit, feed_post: FeedPostKit, short_feed: ShortFeedKit,
  money: MoneyKit, search: SearchKit, email: EmailKit, news: NewsKit, game_hud: GameHudKit, cctv: CctvKit, desktop: DesktopKit, keypad: KeypadKit,
};

/** the hand wobble for the paper styles: a fixed turbulence displacing every line a little */
const Wobble: React.FC<{ id: string; L: UiLook }> = ({ id, L }) => (
  <filter id={id} x="-2%" y="-2%" width="104%" height="104%">
    <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={2} seed={7} result="n" />
    <feDisplacementMap in="SourceGraphic" in2="n" scale={L.wobble * 2} xChannelSelector="R" yChannelSelector="G" />
  </filter>
);

/** the kit's content as SVG children in its own units (no <svg> wrapper) */
export const KitDrawing: React.FC<{ spec: ScreenKitSpec; template: string; sec: number; frame: number; uid: string; remote?: React.ReactNode }> = ({ spec, template, sec, frame, uid, remote }) => {
  const L = uiLook(template);
  const C: Ctx = { L, T: themeOf(spec.kit, spec.dark), lang: spec.lang, uid, seed: spec.seed };
  const { w, h } = kitSize(spec.kit);
  const Kit = KITS[spec.kit] ?? ChatKit;
  let body: React.ReactNode;
  try {
    const n = kitAt(spec, Math.max(0, sec));
    body = (
      <>
        <Kit C={C} s={spec} n={n} w={w} h={h} frame={frame} remote={remote} />
        {n.cracked >= 0 ? <Crack w={w} h={h} age={n.cracked} seed={spec.seed} /> : null}
      </>
    );
  } catch {
    // a kit that cannot draw shows a plain screen rather than taking the reel down
    body = <rect x={0} y={0} width={w} height={h} fill={C.T.bg} />;
  }
  return (
    <g fontFamily={L.font}>
      {L.wobble > 0 ? <defs><Wobble id={`${uid}wob`} L={L} /></defs> : null}
      <g filter={L.wobble > 0 ? `url(#${uid}wob)` : undefined}>{body}</g>
    </g>
  );
};

/** the bare screen as an <svg> at its own size (a texture for a device in the set) */
export const ScreenKitSurface: React.FC<{ kit: unknown; template: string; sec: number; frame?: number; uid?: string; style?: React.CSSProperties }> = ({ kit, template, sec, frame = 0, uid = "kits", style }) => {
  const spec = React.useMemo(() => fillKit(readScreenKit(kit)), [kit]);
  const { w, h } = kitSize(spec.kit);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" style={{ display: "block", fontFamily: FONT_STACK, ...style }} preserveAspectRatio="xMidYMid slice">
      <KitDrawing spec={spec} template={template} sec={sec} frame={frame} uid={uid} />
    </svg>
  );
};

export type HandLook = { skin?: string; sleeve?: string };

/** the presentation a kit can actually take (a laptop is not held in one hand, a keypad phone is its own picture) */
export function presentationFor(kit: ScreenKitId, want: Presentation | undefined): Presentation {
  const p = want ?? "full";
  if (kit === "desktop" && p === "hand") return "ots";
  if (kit === "keypad" && (p === "ots" || p === "pip")) return "hand";
  return p;
}

export type ScreenKitViewProps = {
  /** a kit spec (or anything readScreenKit reads) */
  kit: unknown;
  template: string;
  /** seconds into the screen window */
  sec: number;
  frame: number;
  fps?: number;
  presentation?: Presentation;
  /** the picture behind (the stage); a soft colour when missing */
  world?: React.ReactNode;
  hand?: HandLook;
  uid?: string;
};

/** a kit shown one of the four ways, filling a 1080 × 1920 frame */
export const ScreenKitView: React.FC<ScreenKitViewProps> = ({ kit, template, sec, frame, fps = 30, presentation, world, hand, uid = "skv" }) => {
  const spec = React.useMemo(() => fillKit(readScreenKit(kit)), [kit]);
  const L = uiLook(template);
  const pres = presentationFor(spec.kit, presentation);
  const { w, h } = kitSize(spec.kit);
  // a video call shows the stage's own picture as the far end's camera (the cast's real faces), and the room behind
  // the phone is then a soft colour, so the stage is drawn once. Toon World's 3D canvas is left out of the phone: a
  // WebGL canvas inside an SVG foreignObject does not paint reliably, so it keeps the drawn stand-in.
  const remote = spec.kit === "video_call" && world && !/toon ?world/i.test(template) && pres !== "pip" ? world : undefined;
  const draw = <KitDrawing spec={spec} template={template} sec={sec} frame={frame} uid={uid} remote={remote} />;
  if (remote) world = undefined;
  const room = L.style === "ink" ? L.paper : L.style === "stick" ? "#f1efe9" : "#5d5a6e";
  const behind = (blur: number) => (
    <AbsoluteFill style={{ filter: blur ? `blur(${blur}px)` : undefined, transform: blur ? "scale(1.06)" : undefined }}>
      {world ?? <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 35%, ${mix(room, "#ffffff", 0.25)}, ${room})` }} />}
    </AbsoluteFill>
  );

  if (pres === "full") {
    if (spec.kit === "desktop") {
      // a laptop on a desk fills the frame: the screen is landscape, the reel is not
      return (
        <AbsoluteFill style={{ background: L.style === "ink" ? L.paper : L.style === "stick" ? "#f6f4ee" : "#3b3550" }}>
          <svg viewBox="0 0 1080 1920" width="100%" height="100%">
            <rect x={640} y={140} width={320} height={300} fill={L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : "#24304f"} stroke={L.ink} strokeWidth={L.line * 1.5} />
            <path d="M800 140 V440 M640 290 H960" stroke={L.ink} strokeWidth={L.line * 1.5} />
            <circle cx={900} cy={200} r={26} fill={L.style === "stick" ? "#dddddd" : "#f4f1d0"} />
            <rect x={0} y={1240} width={1080} height={680} fill={L.style === "stick" ? "#dddddd" : L.style === "ink" ? mix(L.paper, L.ink, 0.12) : "#8a5a3b"} stroke={L.ink} strokeWidth={L.line * 1.5} />
            <g transform="translate(880 1330)"><rect x={-50} y={-70} width={100} height={120} rx={14} fill={L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : "#e8d1a8"} stroke={L.ink} strokeWidth={L.line * 1.5} /><path d="M50 -40 q50 0 50 30 q0 30 -50 30" fill="none" stroke={L.ink} strokeWidth={L.line * 2} /></g>
            <Laptop L={L} x={60} y={640} w={960}>{draw}</Laptop>
          </svg>
        </AbsoluteFill>
      );
    }
    return (
      <AbsoluteFill>
        <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%" preserveAspectRatio="xMidYMid slice">{draw}</svg>
      </AbsoluteFill>
    );
  }

  if (pres === "pip") {
    const pw = 400, ph = (400 * h) / w;
    const pop = Math.min(1, sec / 0.3);
    return (
      <AbsoluteFill>
        {behind(0)}
        {/* below the top 300 px a reel app covers with its own bar (and a day-in-the-life time stamp sits in) */}
        <div style={{ position: "absolute", right: 40, top: 330, width: pw, height: ph, borderRadius: 34, overflow: "hidden", transform: `scale(${0.6 + 0.4 * pop})`, transformOrigin: "top right", opacity: pop, boxShadow: L.shadow ? "0 18px 40px rgba(0,0,0,0.35)" : undefined, border: L.outline ? `${L.line * 1.5}px solid ${L.ink}` : undefined }}>
          <svg viewBox={`0 0 ${w} ${h}`} width="100%" height="100%">{draw}</svg>
        </div>
      </AbsoluteFill>
    );
  }

  // a phone in the hand: the mount's breathing drift moves the phone, not the world
  const post = mountPostAt("handheld_phone", frame, fps, spec.seed, { amount: 0.8 });
  if (pres === "hand") {
    return (
      <AbsoluteFill>
        {behind(spec.kit === "keypad" ? 0 : 14)}
        <AbsoluteFill style={{ background: "rgba(0,0,0,0.18)" }} />
        <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
          <g transform={`translate(${post.dx * 1.4} ${post.dy * 1.4}) rotate(${-3 + post.roll * 1.5} 540 1100)`}>
            {spec.kit === "keypad" ? (
              <g transform="translate(140 260) scale(0.74)">
                <defs><clipPath id={`${uid}kp`}><rect x={220} y={170} width={640} height={1640} rx={150} /></clipPath></defs>
                <g clipPath={`url(#${uid}kp)`}><svg viewBox="0 0 1080 1920" width={1080} height={1920}>{draw}</svg></g>
                <KeypadHand L={L} hand={hand} />
              </g>
            ) : (
              <HeldPhone L={L} hand={hand} x={180} y={300} w={720} kw={w} kh={h}>{draw}</HeldPhone>
            )}
          </g>
        </svg>
      </AbsoluteFill>
    );
  }

  // over the shoulder: the screen mid-ground, a shoulder and the back of a head in front
  const dev = deviceOf(spec.kit);
  return (
    <AbsoluteFill>
      {behind(8)}
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        <g transform={`translate(${post.dx * 0.5} ${post.dy * 0.5})`}>
          {dev === "laptop" ? (
            <Laptop L={L} x={170} y={640} w={860}>{draw}</Laptop>
          ) : dev === "tv" || dev === "monitor" ? (
            <g>
              <rect x={150} y={330} width={880} height={1000} rx={20} fill={L.style === "ink" ? L.paper : "#1b1b22"} stroke={L.ink} strokeWidth={L.line * 2} />
              <svg x={180} y={360} width={820} height={940} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice">{draw}</svg>
              <rect x={540} y={1330} width={100} height={80} fill={L.style === "ink" ? L.paper : "#2a2a33"} stroke={L.ink} strokeWidth={L.line} />
            </g>
          ) : (
            <HeldPhone L={L} hand={hand} x={400} y={360} w={540} kw={w} kh={h} tilt={6}>{draw}</HeldPhone>
          )}
        </g>
        <Shoulder L={L} hand={hand} />
      </svg>
    </AbsoluteFill>
  );
};

/** a laptop: a screen bezel with the kit inside and the keyboard base below */
const Laptop: React.FC<{ L: UiLook; x: number; y: number; w: number; children: React.ReactNode }> = ({ L, x, y, w, children }) => {
  const sh = (w * DESKTOP_SIZE.h) / DESKTOP_SIZE.w;
  const body = L.style === "ink" ? L.paper : L.style === "stick" ? "#ffffff" : "#3b3f4c";
  const ol = L.outline ? { stroke: L.ink, strokeWidth: L.line * 2 } : {};
  return (
    <g>
      <rect x={x - 26} y={y - 26} width={w + 52} height={sh + 52} rx={26} fill={body} {...ol} />
      <svg x={x} y={y} width={w} height={sh} viewBox={`0 0 ${DESKTOP_SIZE.w} ${DESKTOP_SIZE.h}`}>{children}</svg>
      <path d={`M${x - 70} ${y + sh + 30} H${x + w + 70} L${x + w + 140} ${y + sh + 110} H${x - 140} Z`} fill={L.style === "ink" ? L.paper : L.style === "stick" ? "#eeeeee" : "#5a5f6e"} {...ol} />
      <rect x={x + w / 2 - 90} y={y + sh + 72} width={180} height={22} rx={8} fill="#000" opacity={0.15} />
    </g>
  );
};

/** a phone held in a hand: palm behind, thumb over the left edge, fingers curling round the right */
const HeldPhone: React.FC<{ L: UiLook; hand?: HandLook; x: number; y: number; w: number; kw: number; kh: number; tilt?: number; children: React.ReactNode }> = ({ L, hand, x, y, w, kw, kh, tilt = 0, children }) => {
  const sh = (w * kh) / kw;
  const pad = w * 0.045;
  const pw = w + pad * 2, ph = sh + pad * 4.2;
  const skin = L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : hand?.skin ?? "#c98e62";
  const sleeve = L.style === "stick" ? "#ffffff" : L.style === "ink" ? mix(L.paper, "#3f6fb5", 0.3) : hand?.sleeve ?? "#3f6fb5";
  const ol = L.outline ? { stroke: L.ink, strokeWidth: L.line * 1.6 } : {};
  const cap = (x1: number, y1: number, x2: number, y2: number, r: number, fill: string) => (
    <g>
      {L.outline ? <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={L.ink} strokeWidth={r * 2 + L.line * 3.2} strokeLinecap="round" /> : null}
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={fill} strokeWidth={r * 2} strokeLinecap="round" />
    </g>
  );
  const px = x - pad, py = y - pad * 2.1;
  return (
    <g transform={`rotate(${tilt} ${x + w / 2} ${y + sh / 2})`}>
      {/* forearm and palm behind the phone: the palm shows below and left of it */}
      {cap(px + pw * 0.5, py + ph + 560, px + pw * 0.52, py + ph * 1.02, 150, sleeve)}
      {cap(px + pw * 0.3, py + ph * 0.98, px + pw * 0.62, py + ph * 0.8, 165, skin)}
      <rect x={px + 10} y={py + 16} width={pw} height={ph} rx={pw * 0.13} fill="#000" opacity={L.shadow ? 0.25 : 0} />
      <rect x={px} y={py} width={pw} height={ph} rx={pw * 0.13} fill={L.style === "ink" ? L.paper : L.style === "stick" ? "#ffffff" : "#1c1c22"} {...ol} />
      <svg x={x} y={y} width={w} height={sh} viewBox={`0 0 ${kw} ${kh}`}>{children}</svg>
      <rect x={x} y={y} width={w} height={sh} rx={pw * 0.06} fill="none" {...ol} strokeWidth={L.line} />
      <rect x={x + w / 2 - 50} y={py + pad * 0.7} width={100} height={pad * 0.6} rx={pad * 0.3} fill={L.style === "stick" || L.style === "ink" ? L.ink : "#000"} opacity={0.8} />
      {/* thumb over the left edge, fingers round the right */}
      {cap(px - 6, py + ph * 0.9, px + pw * 0.1, py + ph * 0.72, 46, skin)}
      {[0.48, 0.6, 0.72, 0.84].map((k, i) => <React.Fragment key={i}>{cap(px + pw + 34, py + ph * k + 6, px + pw - 20, py + ph * k - 6, 36 - i * 2, skin)}</React.Fragment>)}
    </g>
  );
};

/** a hand round the keypad handset (in the handset's own units: x 220..860, y 170..1810) */
const KeypadHand: React.FC<{ L: UiLook; hand?: HandLook }> = ({ L, hand }) => {
  const skin = L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : hand?.skin ?? "#c98e62";
  const sleeve = L.style === "stick" ? "#ffffff" : L.style === "ink" ? mix(L.paper, "#3f6fb5", 0.3) : hand?.sleeve ?? "#3f6fb5";
  const cap = (x1: number, y1: number, x2: number, y2: number, r: number, fill: string) => (
    <g>
      {L.outline ? <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={L.ink} strokeWidth={r * 2 + L.line * 3.2} strokeLinecap="round" /> : null}
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={fill} strokeWidth={r * 2} strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      {cap(560, 2500, 560, 1900, 200, sleeve)}
      {cap(400, 1900, 640, 1740, 190, skin)}
      {cap(190, 1640, 300, 1420, 56, skin)}
      {[1240, 1380, 1520, 1660].map((y, i) => <React.Fragment key={i}>{cap(920, y + 10, 830, y - 6, 48 - i * 3, skin)}</React.Fragment>)}
    </g>
  );
};

/** the back of a head and a shoulder in the bottom-left foreground (over-the-shoulder) */
const Shoulder: React.FC<{ L: UiLook; hand?: HandLook }> = ({ L, hand }) => {
  const top = L.style === "stick" ? "#ffffff" : L.style === "ink" ? mix(L.paper, "#3f6fb5", 0.3) : hand?.sleeve ?? "#3f6fb5";
  const hair = L.style === "stick" ? "#1d1b1a" : L.style === "ink" ? mix(L.paper, L.ink, 0.55) : "#1d1b1a";
  const ol = L.outline ? { stroke: L.ink, strokeWidth: L.line * 2 } : {};
  return (
    <g>
      <path d="M-120 1980 C-100 1600 120 1430 420 1440 C620 1450 700 1600 720 1980 Z" fill={top} {...ol} />
      <ellipse cx={260} cy={1300} rx={240} ry={280} fill={hair} {...ol} />
      <ellipse cx={470} cy={1330} rx={40} ry={70} fill={L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : hand?.skin ?? "#c98e62"} {...ol} />
    </g>
  );
};

/**
 * A screen kit inside a scene's window, on the frame clock: from `from` to `to` (0..1 of the scene's frames). The
 * wiring agent mounts it where a scene carries a kit; outside its window it draws nothing.
 */
export const ScreenKitLayer: React.FC<{ kit: unknown; template: string; durationInFrames: number; from?: number; to?: number; presentation?: Presentation; world?: React.ReactNode; hand?: HandLook; uid?: string }> = ({ kit, template, durationInFrames, from = 0, to = 1, presentation, world, hand, uid }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f0 = Math.round(Math.max(0, Math.min(1, from)) * durationInFrames);
  const f1 = Math.max(f0 + 1, Math.round(Math.max(0, Math.min(1, to)) * durationInFrames));
  if (frame < f0 || frame >= f1) return null;
  return <ScreenKitView kit={kit} template={template} sec={(frame - f0) / fps} frame={frame - f0} fps={fps} presentation={presentation} world={world} hand={hand} uid={uid} />;
};
