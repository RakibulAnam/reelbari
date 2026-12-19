import React from "react";
import { AbsoluteFill } from "remotion";
import { postTransform } from "../stage/camera2";
import { rand } from "../stage/seed";
import { toBanglaDigits } from "../text/graphemes";
import { Portrait, RoomBack } from "./kitArt";
import type { Presentation } from "./kitTypes";
import { mountForPov, mountPostAt, MOUNTS, type MountKind } from "./mount";
import { ScreenKitView, type HandLook } from "./ScreenKit";
import { mix } from "./screenArt";
import { uiLook, STICK_ACCENT, type UiLook } from "./uiLook";

/**
 * POINTS OF VIEW (06 §2: "a camera rig plus an overlay layer plus a motion profile"). A POV wraps the world's
 * picture (the stage) and makes it read as seen through something:
 *  - through a SCREEN: `phone_in_hand` (POV_PHONE), `ots_screen` (over the shoulder at a screen), `screen_full`
 *    (the screen fills the frame): these show a screen kit (ScreenKit.tsx);
 *  - through a CAMERA: `selfie` (front camera on a stick), `cctv` (high corner, grey-green, 8 fps, timestamp),
 *    `dashcam` (windscreen, speed and date, bonnet edge), `bodycam` (chest-mounted, wide, unit label);
 *  - through an OPENING: `binoculars` (twin circles) and `keyhole`.
 * Each camera POV takes its body motion from a mount preset (mount.ts) and draws its overlay in the art style
 * (a hand-drawn REC dot in Doodle). Closed form in the frame; nothing throws.
 */

export const POVS = ["phone_in_hand", "ots_screen", "screen_full", "selfie", "cctv", "dashcam", "bodycam", "binoculars", "keyhole"] as const;
export type PovId = (typeof POVS)[number];

const POV_ALIASES: Record<string, PovId> = {
  phone: "phone_in_hand", pov_phone: "phone_in_hand", hand: "phone_in_hand", in_hand: "phone_in_hand",
  ots: "ots_screen", over_shoulder: "ots_screen", over_the_shoulder: "ots_screen", ots_screen: "ots_screen",
  screen: "screen_full", full: "screen_full", fullscreen: "screen_full", insert: "screen_full",
  vlog: "selfie", pov_vlog: "selfie", selfie_cam: "selfie", front_camera: "selfie", webcam: "selfie",
  pov_cctv: "cctv", security: "cctv", security_cam: "cctv", cctv_cam: "cctv",
  dash: "dashcam", pov_dash: "dashcam", dash_cam: "dashcam",
  body: "bodycam", body_cam: "bodycam", gopro: "bodycam", pov_gopro: "bodycam", helmet: "bodycam", action_cam: "bodycam",
  bino: "binoculars", pov_bino: "binoculars", binocular: "binoculars",
  peephole: "keyhole", pov_keyhole: "keyhole", door_viewer: "keyhole",
};

/** a POV word read leniently; null when it names none (the default third-person camera) */
export function povOf(raw: unknown): PovId | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((POVS as readonly string[]).includes(s)) return s as PovId;
  return POV_ALIASES[s] ?? null;
}

export type PovInfo = {
  /** the screen presentation a screen POV maps to */
  presentation: Presentation | null;
  mount: MountKind | null;
  /** the frame rate the picture stutters at (null: the reel's own) */
  fps: number | null;
  /** how much the world is magnified behind a mask (binoculars, keyhole) */
  zoom: number;
  /** a CSS filter on the world (a CCTV grade) */
  filter: string | null;
};

export const POV_INFO: Record<PovId, PovInfo> = {
  phone_in_hand: { presentation: "hand", mount: "handheld_phone", fps: null, zoom: 1, filter: null },
  ots_screen: { presentation: "ots", mount: "handheld_phone", fps: null, zoom: 1, filter: null },
  screen_full: { presentation: "full", mount: null, fps: null, zoom: 1, filter: null },
  selfie: { presentation: null, mount: "selfie_stick", fps: null, zoom: 1.04, filter: "saturate(1.08) brightness(1.04)" },
  cctv: { presentation: null, mount: "tripod", fps: 8, zoom: 1.08, filter: "grayscale(1) sepia(0.35) hue-rotate(55deg) contrast(1.15) brightness(0.92)" },
  dashcam: { presentation: null, mount: "car_mount", fps: null, zoom: 1.1, filter: "saturate(0.85) contrast(1.08)" },
  bodycam: { presentation: null, mount: "helmet", fps: null, zoom: 1.14, filter: "saturate(0.8) contrast(1.12)" },
  binoculars: { presentation: null, mount: "handheld_phone", fps: null, zoom: 1.7, filter: null },
  keyhole: { presentation: null, mount: "handheld_phone", fps: null, zoom: 1.35, filter: "brightness(0.95)" },
};

/** the frame a POV's picture shows at reel frame `frame` (a CCTV camera holds each picture for several frames) */
export function povHeldFrame(pov: unknown, frame: number, fps = 30): number {
  const p = povOf(pov);
  const f = Math.max(0, Math.floor(Number.isFinite(frame) ? frame : 0));
  const target = p ? POV_INFO[p].fps : null;
  if (!target || target >= fps) return f;
  const step = Math.max(1, Math.round(fps / target));
  return f - (f % step);
}

export type PovViewProps = {
  pov: unknown;
  /** the world's picture (the stage); a stand-in is drawn when missing */
  world?: React.ReactNode;
  template: string;
  frame: number;
  fps?: number;
  seed?: number;
  lang?: "bn" | "en";
  /** a screen kit for the screen POVs */
  kit?: unknown;
  /** the clock to stamp on camera POVs ("23:41"); seeded when missing */
  clock?: string;
  /** CCTV camera number, a bodycam unit number */
  cam?: number;
  /** a dashcam's speed 0..1 (scales the bumps, shown as km/h) */
  speed?: number;
  hand?: HandLook;
  uid?: string;
};

const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, "0");

/**
 * The world seen through a POV. A screen POV with a kit hands over to ScreenKitView; a camera or an opening POV
 * moves the world by its mount, grades it, holds frames, and draws its overlay on top.
 */
export const PovView: React.FC<PovViewProps> = ({ pov, world, template, frame, fps = 30, seed = 1, lang = "bn", kit, clock, cam, speed = 0.5, hand, uid = "pov" }) => {
  const p = povOf(pov) ?? "screen_full";
  const info = POV_INFO[p];
  const L = uiLook(template);
  if (info.presentation) {
    return <ScreenKitView kit={kit ?? {}} template={template} sec={frame / fps} frame={frame} fps={fps} presentation={info.presentation} world={world} hand={hand} uid={uid} />;
  }
  const held = povHeldFrame(p, frame, fps);
  const post = mountPostAt(info.mount, held, fps, seed, { speed, dur: fps * 6 });
  const tr = postTransform({ ...post, scale: post.scale * info.zoom });
  const filter = info.filter && L.style !== "stick" ? info.filter : info.filter && p === "cctv" ? "grayscale(1) contrast(1.2)" : null;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: tr, filter: filter ?? undefined }}>{world ?? <StandIn pov={p} L={L} seed={seed} frame={held} />}</AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        <PovOverlay p={p} L={L} frame={held} fps={fps} seed={seed} lang={lang} clock={clock} cam={cam} speed={speed} uid={uid} />
      </svg>
    </AbsoluteFill>
  );
};

/** a simple world for sheets and previews when no stage picture is given */
export const StandIn: React.FC<{ pov: PovId; L: UiLook; seed: number; frame: number }> = ({ pov, L, seed, frame }) => {
  const C = { L, T: { app: "", appBn: "", bg: "#ffffff", bar: "#ffffff", accent: "#5b4bdb", me: "#5b4bdb", them: "#ffffff", text: "#1d1b2e", sub: "#6b6f86", dark: false }, lang: "bn" as const, uid: `si${pov}`, seed };
  const road = pov === "dashcam";
  return (
    <svg viewBox="0 0 1080 1920" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      {road ? (
        <g>
          <rect x={0} y={0} width={1080} height={900} fill={L.style === "stick" ? "#f4f4f4" : L.style === "ink" ? L.paper : "#9fd3f0"} />
          <rect x={0} y={900} width={1080} height={1020} fill={L.style === "stick" ? "#dddddd" : L.style === "ink" ? mix(L.paper, L.ink, 0.1) : "#7cc56b"} />
          <path d="M440 900 L640 900 L1180 1920 L-100 1920 Z" fill={L.style === "stick" ? "#bbbbbb" : L.style === "ink" ? mix(L.paper, L.ink, 0.2) : "#5b5e66"} stroke={L.ink} strokeWidth={L.line} />
          {Array.from({ length: 6 }, (_, i) => {
            const u = ((i / 6 + frame / 45) % 1);
            const y = 900 + u * u * 1020, hh = 20 + u * 140;
            return <rect key={i} x={540 - 6 - u * 14} y={y} width={12 + u * 28} height={hh} fill="#ffffff" />;
          })}
          {[0, 1].map((i) => {
            const u = ((i / 2 + frame / 90) % 1);
            const x = i ? 640 + u * 700 : 440 - u * 700, y = 900 - 40 - u * 500, s = 0.3 + u * 2.2;
            return <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><rect x={-10} y={0} width={20} height={60} fill="#7a4e2d" /><circle cy={-10} r={50} fill={L.style === "stick" ? "#cccccc" : "#3f8f4a"} stroke={L.ink} strokeWidth={L.line / s} /></g>;
          })}
          <rect x={470} y={760} width={140} height={110} rx={14} fill={L.style === "stick" ? "#999999" : "#e1a23b"} stroke={L.ink} strokeWidth={L.line} />
        </g>
      ) : pov === "selfie" ? (
        <g>
          <RoomBack C={C} x={0} y={0} w={1080} h={1920} seed={seed} />
          <Portrait C={C} x={540} y={1180} s={560} seed={seed + 2} talk={frame / 30} />
        </g>
      ) : (
        <g>
          <RoomBack C={C} x={0} y={0} w={1080} h={1920} seed={seed + 4} />
          <rect x={160} y={1150} width={760} height={60} fill={L.style === "stick" ? "#bbbbbb" : "#8a5a3b"} stroke={L.ink} strokeWidth={L.line} />
          <Portrait C={C} x={560} y={1060} s={300} seed={seed + 9} talk={pov === "cctv" ? 0 : frame / 30} look={pov === "cctv" ? "down" : "front"} />
        </g>
      )}
    </svg>
  );
};

const DashBonnet: React.FC<{ L: UiLook }> = ({ L }) => (
  <g>
    <path d="M-40 1920 L-40 1660 C200 1560 880 1560 1120 1660 L1120 1920 Z" fill={L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : "#2a2d36"} stroke={L.ink} strokeWidth={L.line * 1.6} />
    <path d="M120 1700 C380 1640 700 1640 960 1700" stroke={L.style === "stick" || L.style === "ink" ? L.ink : "#4b4f5c"} strokeWidth={L.line * 1.2} fill="none" />
  </g>
);

/** the overlay a camera or opening POV draws on top of the world */
const PovOverlay: React.FC<{ p: PovId; L: UiLook; frame: number; fps: number; seed: number; lang: "bn" | "en"; clock?: string; cam?: number; speed: number; uid: string }> = ({ p, L, frame, fps, seed, lang, clock, cam, speed, uid }) => {
  const sec = frame / fps;
  const dg = (s: string) => (lang === "bn" ? toBanglaDigits(s) : s);
  const ink = L.style === "ink" ? L.ink : "#ffffff";
  const red = L.style === "ink" ? mix("#e0393e", L.paper, 0.2) : L.style === "stick" ? STICK_ACCENT : "#e0393e";
  const font = L.style === "ink" ? L.font : "'Courier New', monospace";
  const base = /^(\d{1,2}):(\d{2})$/.exec(clock ?? "");
  const t0 = base ? Number(base[1]) * 3600 + Number(base[2]) * 60 : Math.floor(rand(seed, "pov.clock") * 86000);
  const t = Math.floor(t0 + sec);
  const stamp = `2026-12-${pad2(10 + Math.floor(rand(seed, "pov.day") * 18))} ${pad2(Math.floor(t / 3600) % 24)}:${pad2(Math.floor(t / 60) % 60)}:${pad2(t % 60)}`;
  const blink = Math.floor(sec * 2) % 2 === 0;
  const rec = (x: number, y: number, label = "REC") => (
    <g>
      {L.style === "ink" ? <path d={`M${x - 16} ${y} a16 15 0 1 0 32 0 a16 17 0 1 0 -32 0`} fill={blink ? red : "none"} stroke={L.ink} strokeWidth={3} /> : <circle cx={x} cy={y} r={16} fill={red} opacity={blink ? 1 : 0.25} />}
      <text x={x + 30} y={y + 13} fontSize={38} fill={ink} fontFamily={font} fontWeight={700}>{label}</text>
    </g>
  );
  const vignette = (k: number) => (
    <>
      <defs>
        <radialGradient id={`${uid}vig`} cx="50%" cy="50%" r="60%">
          <stop offset={`${80 - k * 30}%`} stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity={0.55 + k * 0.3} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={1080} height={1920} fill={`url(#${uid}vig)`} />
    </>
  );
  switch (p) {
    case "cctv":
      return (
        <g>
          {Array.from({ length: 240 }, (_, k) => <rect key={k} x={0} y={k * 8} width={1080} height={2.5} fill="#000" opacity={0.16} />)}
          {vignette(0.9)}
          <text x={50} y={110} fontSize={44} fill={ink} fontFamily={font} fontWeight={700}>{`CAM ${pad2(cam ?? 1 + Math.floor(rand(seed, "pov.cam") * 8))}`}</text>
          {rec(880, 96)}
          <text x={50} y={170} fontSize={38} fill={ink} fontFamily={font}>{stamp}</text>
        </g>
      );
    case "dashcam": {
      const kmh = Math.round(20 + speed * 60 + Math.sin(sec * 0.7) * 3);
      const lat = (22 + rand(seed, "lat") * 3).toFixed(4), lon = (89 + rand(seed, "lon") * 3).toFixed(4);
      return (
        <g>
          <DashBonnet L={L} />
          {vignette(0.6)}
          {rec(60, 96)}
          <text x={1030} y={110} fontSize={38} fill={ink} fontFamily={font} textAnchor="end">{stamp}</text>
          <text x={60} y={1520} fontSize={58} fill={ink} fontFamily={font} fontWeight={700}>{dg(`${kmh} km/h`)}</text>
          <text x={1030} y={1520} fontSize={32} fill={ink} fontFamily={font} textAnchor="end">{`N${lat} E${lon}`}</text>
        </g>
      );
    }
    case "bodycam":
      return (
        <g>
          <path d="M-40 1920 C120 1760 380 1720 540 1720 C700 1720 960 1760 1120 1920 Z" fill={L.style === "stick" ? "#ffffff" : L.style === "ink" ? L.paper : "#22262e"} stroke={L.ink} strokeWidth={L.line * 1.6} />
          {vignette(1)}
          <text x={50} y={110} fontSize={36} fill={ink} fontFamily={font} fontWeight={700}>{`BODY CAM · UNIT ${pad2(cam ?? 7)}`}</text>
          {rec(880, 96)}
          <text x={50} y={170} fontSize={34} fill={ink} fontFamily={font}>{stamp}</text>
        </g>
      );
    case "selfie": {
      const recSec = Math.floor(sec);
      return (
        <g>
          {/* the stick held out from the bottom corner */}
          <line x1={1120} y1={2000} x2={860} y2={1500} stroke={L.style === "ink" ? L.ink : "#2a2a33"} strokeWidth={34} strokeLinecap="round" />
          {vignette(0.35)}
          <rect x={0} y={0} width={1080} height={170} fill="#000" opacity={0.35} />
          {rec(430, 100, dg(`${pad2(recSec / 60)}:${pad2(recSec % 60)}`))}
          <circle cx={540} cy={1730} r={92} fill="none" stroke="#ffffff" strokeWidth={10} />
          <circle cx={540} cy={1730} r={70} fill={red} />
          <g transform="translate(880 1730)"><circle r={56} fill="#000" opacity={0.35} /><path d="M-24 -6 A24 24 0 0 1 20 -12 M24 6 A24 24 0 0 1 -20 12" stroke="#fff" strokeWidth={6} fill="none" /></g>
        </g>
      );
    }
    case "binoculars": {
      const wob = Math.sin(sec * 1.3) * 10;
      return (
        <g>
          <defs>
            <mask id={`${uid}bin`}>
              <rect x={0} y={0} width={1080} height={1920} fill="#fff" />
              <circle cx={330 + wob} cy={960} r={400} fill="#000" />
              <circle cx={750 + wob} cy={960} r={400} fill="#000" />
            </mask>
          </defs>
          <rect x={0} y={0} width={1080} height={1920} fill={L.style === "ink" ? L.paper : "#000"} mask={`url(#${uid}bin)`} />
          {L.outline ? <><circle cx={330 + wob} cy={960} r={400} fill="none" stroke={L.ink} strokeWidth={L.line * 2} /><circle cx={750 + wob} cy={960} r={400} fill="none" stroke={L.ink} strokeWidth={L.line * 2} /></> : null}
          <path d={`M${540 + wob} 900 V1020 M${480 + wob} 960 H${600 + wob}`} stroke={ink} strokeWidth={3} opacity={0.6} />
        </g>
      );
    }
    case "keyhole": {
      const sway = Math.sin(sec * 0.9) * 8;
      const hole = `M${540 + sway} 560 a230 230 0 1 1 -0.1 0 Z M${400 + sway} 960 L${680 + sway} 960 L${760 + sway} 1500 L${320 + sway} 1500 Z`;
      return (
        <g>
          <defs>
            <mask id={`${uid}key`}>
              <rect x={0} y={0} width={1080} height={1920} fill="#fff" />
              <path d={hole} fill="#000" />
            </mask>
            <radialGradient id={`${uid}kv`} cx="50%" cy="45%" r="45%"><stop offset="0.6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.7" /></radialGradient>
          </defs>
          <rect x={0} y={0} width={1080} height={1920} fill={`url(#${uid}kv)`} />
          <rect x={0} y={0} width={1080} height={1920} fill={L.style === "ink" ? L.paper : L.style === "stick" ? "#1d1b1a" : "#2b1d14"} mask={`url(#${uid}key)`} />
          {L.outline ? <path d={hole} fill="none" stroke={L.style === "stick" ? "#ffffff" : L.ink} strokeWidth={L.line * 2} /> : null}
        </g>
      );
    }
    default:
      return null;
  }
};

/** the mount a POV moves with (for the wiring agent: a camera key with `pov` and no `mount`) */
export const povMount = (pov: unknown): MountKind | null => {
  const p = povOf(pov);
  return p ? POV_INFO[p].mount : mountForPov(pov);
};
export { MOUNTS };
