import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { FONT_STACK } from "../fonts";
import { artStyle } from "../stage/styles/registry";
import { styleLook } from "../looks";
import type { Scene, SceneTimeline, Screen, ScreenItem } from "../schema";
import { localizeDigits } from "../utils";
import {
  BatteryIcon, Icon, SignalIcon, WifiIcon, back, clamp, crackPaths, easeOutQuart, grey, hash, iconColor, isHex, lerp,
  lookOf, lum, mix, wrap, type Look,
} from "./screenArt";

/**
 * The screen close-up: when a scene carries `screen`, the story cuts to a big device (a phone in a hand, a laptop,
 * a TV, a watch on a wrist, a sign) filling the frame, and its screen shows what the script says (a Wi-Fi icon
 * losing bars, a progress bar creeping to 99%, "Upload complete" flashing green, the glass cracking). It covers the
 * stage between `from` and `to` of the scene; every time inside the screen is 0..1 of that window. Drawn in the art
 * style's own lines (lookOf). Deterministic: everything is a function of the frame.
 */
export const ScreenLayer: React.FC<{ scene: Scene; timeline: SceneTimeline; durationInFrames: number }> = ({ scene, timeline, durationInFrames }) => {
  const n = useCurrentFrame();
  const sc = scene.screen;
  if (!sc) return null;
  const f0 = Math.round(clamp(sc.from ?? 0) * durationInFrames);
  const f1 = Math.max(f0 + 1, Math.round(clamp(sc.to ?? 1) * durationInFrames));
  if (n < f0 || n >= f1) return null;
  const uid = `scr${Math.floor(hash(scene.id.length * 31 + scene.id.charCodeAt(scene.id.length - 1)) * 1e6)}`;
  return <ScreenView sc={sc} timeline={timeline} f={n - f0} len={f1 - f0} cutIn={f0 > 0} cutOut={f1 < durationInFrames} uid={uid} />;
};

// ───────────── device geometry (device-local, centred on 0,0) ─────────────
type Rect = { x: number; y: number; w: number; h: number; rx: number };
type Geo = { cy: number; w: number; h: number; rx: number; screen: Rect; bar: number };
const GEO: Record<Screen["device"], Geo> = {
  phone: { cy: 760, w: 620, h: 1140, rx: 96, screen: { x: -282, y: -542, w: 564, h: 1084, rx: 66 }, bar: 96 },
  laptop: { cy: 600, w: 960, h: 620, rx: 34, screen: { x: -444, y: -276, w: 888, h: 552, rx: 12 }, bar: 52 },
  monitor: { cy: 600, w: 980, h: 620, rx: 30, screen: { x: -452, y: -272, w: 904, h: 544, rx: 10 }, bar: 52 },
  tv: { cy: 640, w: 1010, h: 610, rx: 26, screen: { x: -482, y: -282, w: 964, h: 564, rx: 8 }, bar: 0 },
  watch: { cy: 700, w: 480, h: 570, rx: 136, screen: { x: -204, y: -246, w: 408, h: 492, rx: 104 }, bar: 0 },
  sign: { cy: 620, w: 900, h: 700, rx: 26, screen: { x: -404, y: -304, w: 808, h: 608, rx: 12 }, bar: 0 },
};

/** a capsule (a finger, a thumb, an arm): a round-capped thick line */
type Cap = [number, number, number, number, number];
// the hand behind the phone: forearm, palm, the ball of the thumb, and the ridge the fingers curl from
const HAND_BACK: Cap[] = [[60, 560, 200, 1500, 330], [-110, 480, 170, 480, 420], [-250, 560, -150, 660, 210], [352, 40, 338, 430, 120]];
const HAND_FRONT: Cap[] = [[-348, 560, -258, 222, 124], [396, 60, 290, 50, 96], [402, 182, 288, 174, 100], [400, 302, 290, 296, 98], [386, 416, 294, 410, 84]];
const SLEEVE: Cap = [178, 1260, 262, 1760, 430];
const WRIST: Cap[] = [[-1000, 90, 1000, -60, 390]];

const STATUS: ReadonlySet<string> = new Set(["wifi", "signal", "battery"]);

type ViewProps = { sc: Screen; timeline: SceneTimeline; f: number; len: number; cutIn: boolean; cutOut: boolean; uid: string };

const ScreenView: React.FC<ViewProps> = ({ sc, timeline, f, len, cutIn, cutOut, uid }) => {
  const L = lookOf(timeline.template);
  const geo = GEO[sc.device] ?? GEO.phone;
  const S = geo.screen;
  const t = f / Math.max(1, len); // 0..1 through the close-up
  const F = (u: number | null | undefined) => clamp(u ?? 0) * len; // a 0..1 time → frames into the window
  const dark = !!sc.dark;
  const held = sc.held !== false && (sc.device === "phone");
  const lang = timeline.language;

  // ── the screen's colour, and the flash ──
  const baseFill = L.style === "stick" ? grey(sc.bg) : L.style === "ink" ? L.paper : sc.bg;
  const flashK = sc.flash ? f - F(sc.flash.at) : -1;
  const flashed = sc.flash && flashK >= 0;
  const fill = flashed ? (L.style === "ink" ? mix(sc.flash!.color, L.paper, 0.45) : sc.flash!.color) : baseFill;
  const bump = flashed ? (flashK < 3 ? flashK / 3 : Math.max(0, 1 - (flashK - 3) / 9)) : 0;
  const onDark = lum(fill) < 0.45 && L.style !== "ink";
  const fg = L.style === "ink" ? L.dark : onDark ? L.light : L.dark;
  const ghost = mix(fg, fill, 0.78);
  const glowCol = L.style === "stick" ? mix(fill, "#ffffff", 0.5) : fill === "#000000" ? "#335" : mix(fill, "#ffffff", 0.15);

  // ── the crack ──
  const crackK = sc.crack != null ? f - F(sc.crack) : -1;
  const cracked = crackK >= 0;

  // ── how the device moves: hand sway, nervous tremble, the crack's jolt, the cut-in punch ──
  const sway = held || sc.device === "watch" ? 1 : 0.4;
  const sec = f / 30;
  let tx = Math.sin(sec * 1.1) * 8 * sway;
  let ty = Math.sin(sec * 1.9) * 10 * sway;
  let rot = (sc.device === "phone" ? -4 : -1.5) + Math.sin(sec * 1.3) * 1.3 * sway;
  const shake = clamp(sc.shake ?? 0);
  if (shake > 0) {
    tx += (hash(f * 1.7) - 0.5) * 2 * shake * 22;
    ty += (hash(f * 2.3 + 5) - 0.5) * 2 * shake * 22;
    rot += (hash(f * 3.1 + 9) - 0.5) * 2 * shake * 2;
  }
  if (cracked && crackK < 10) {
    const a = 1 - crackK / 10;
    tx += (hash(crackK * 4.7 + 1) - 0.5) * 70 * a;
    ty += (hash(crackK * 6.1 + 2) - 0.5) * 70 * a;
    rot += (hash(crackK * 2.9 + 3) - 0.5) * 6 * a;
  }
  const punch = cutIn || f < 6 ? 1 + 0.1 * (1 - easeOutQuart(f / 6)) : 1;
  const scale = punch * (1 + 0.05 * bump);
  const opacity = Math.min(cutIn ? clamp((f + 1) / 4) : 1, cutOut ? clamp((len - f) / 4) : 1);

  // ── skin and sleeve from the first designed character ──
  const ch = (timeline.characters ?? [])[0] as { skin?: unknown; topColor?: unknown } | undefined;
  const skin0 = isHex(ch?.skin) ? ch!.skin : "#d9a066";
  const sleeve0 = isHex(ch?.topColor) ? ch!.topColor : timeline.theme.primary;
  const skin = L.style === "ink" ? L.paper : L.style === "stick" ? "#ffffff" : dark ? mix(skin0, "#0b0b12", 0.45) : skin0;
  const sleeve = L.style === "ink" ? L.paper : L.style === "stick" ? "#ffffff" : dark ? mix(sleeve0, "#0b0b12", 0.5) : sleeve0;

  // ── device body colours ──
  const body = L.style === "toon" ? "#343852" : L.style === "flat" ? timeline.theme.primary : L.style === "stick" ? "#ffffff" : L.paper;
  const bodyFill = L.style === "ink" ? `url(#${uid}-hatch)` : L.style === "toon" ? `url(#${uid}-body)` : body;
  const glass = L.style === "toon" || L.style === "flat" ? "#0e0f16" : "none";
  const isSign = sc.device === "sign";
  const signWood = L.style === "toon" || L.style === "flat" ? "#a0673a" : bodyFill;

  const ink = L.ink, line = L.line;
  const boil = L.style === "ink" || L.style === "stick" ? `url(#${uid}-boil)` : undefined;
  const outlined = { stroke: ink, strokeWidth: line, strokeLinejoin: "round" as const };

  // ── capsules: an outline pass, a skin pass, and (dark rooms) the screen's light on them ──
  const caps = (list: Cap[], col: string, key: string, hatch?: boolean) => (
    <g key={key}>
      {list.map((c, i) => <path key={`o${i}`} d={`M${c[0]} ${c[1]} L${c[2]} ${c[3]}`} stroke={ink} strokeWidth={c[4] + line * 2} strokeLinecap="round" />)}
      {list.map((c, i) => <path key={`f${i}`} d={`M${c[0]} ${c[1]} L${c[2]} ${c[3]}`} stroke={col} strokeWidth={c[4]} strokeLinecap="round" />)}
      {hatch ? list.map((c, i) => <path key={`h${i}`} d={`M${c[0]} ${c[1]} L${c[2]} ${c[3]}`} stroke={`url(#${uid}-hatchLight)`} strokeWidth={c[4]} strokeLinecap="round" />) : null}
      {L.style === "toon" && !dark ? list.map((c, i) => <path key={`s${i}`} d={`M${c[0] - c[4] * 0.12} ${c[1] - c[4] * 0.22} L${c[2] - c[4] * 0.12} ${c[3] - c[4] * 0.22}`} stroke={mix(col, "#ffffff", 0.35)} strokeWidth={c[4] * 0.3} strokeLinecap="round" opacity={0.55} />) : null}
      {/* one solid pass faded by a radial mask, so overlapping capsules do not stack up the light */}
      {dark && L.style !== "ink" ? <g mask={`url(#${uid}-lightM)`} opacity={0.55 + bump * 0.3}>{list.map((c, i) => <path key={`l${i}`} d={`M${c[0]} ${c[1]} L${c[2]} ${c[3]}`} stroke={glowCol} strokeWidth={c[4]} strokeLinecap="round" />)}</g> : null}
    </g>
  );
  const nails = (list: Cap[]) => list.map((c, i) => {
    const dx = c[2] - c[0], dy = c[3] - c[1], d = Math.hypot(dx, dy) || 1;
    const nx = c[2] + (dx / d) * c[4] * 0.12, ny = c[3] + (dy / d) * c[4] * 0.12;
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    return <ellipse key={`n${i}`} cx={nx} cy={ny} rx={c[4] * 0.3} ry={c[4] * 0.24} transform={`rotate(${ang} ${nx} ${ny})`} fill={L.style === "ink" || L.style === "stick" ? "none" : mix(skin, "#ffffff", 0.4)} stroke={ink} strokeWidth={line * 0.45} opacity={0.9} />;
  });

  // ── the device itself ──
  const B = { x: -geo.w / 2, y: -geo.h / 2, w: geo.w, h: geo.h };
  const deviceExtras = (() => {
    switch (sc.device) {
      case "phone":
        return (
          <g {...outlined} fill={bodyFill}>
            <rect x={B.x - 14} y={-300} width={22} height={90} rx={8} />
            <rect x={B.x - 14} y={-190} width={22} height={90} rx={8} />
            <rect x={-B.x - 8} y={-260} width={22} height={150} rx={8} />
          </g>
        );
      case "laptop": {
        const keys: React.ReactNode[] = [];
        for (let r = 0; r < 3; r++) {
          const y = 322 + r * 30, half = 440 + r * 26, n = 13, kw = (half * 2) / n;
          for (let k = 0; k < n; k++) keys.push(<rect key={`${r}-${k}`} x={-half + k * kw + 4} y={y} width={kw - 8} height={22} rx={5} fill={L.style === "ink" ? "none" : mix(body, "#000000", 0.35)} stroke={L.style === "toon" || L.style === "flat" ? "none" : ink} strokeWidth={line * 0.5} />);
        }
        return (
          <g>
            <path d="M-486 312 L486 312 L566 420 L-566 420 Z" fill={L.style === "toon" || L.style === "flat" ? mix(body, "#ffffff", 0.18) : bodyFill} {...outlined} />
            {keys}
            <rect x={-566} y={418} width={1132} height={30} rx={14} fill={L.style === "toon" || L.style === "flat" ? mix(body, "#000000", 0.2) : bodyFill} {...outlined} />
          </g>
        );
      }
      case "monitor":
        return (
          <g {...outlined} fill={bodyFill}>
            <rect x={-50} y={290} width={100} height={210} />
            <ellipse cx={0} cy={510} rx={250} ry={42} />
          </g>
        );
      case "tv":
        return (
          <g {...outlined} fill={bodyFill}>
            <path d="M-380 300 L-430 390 L-390 390 L-340 300 Z" />
            <path d="M380 300 L430 390 L390 390 L340 300 Z" />
          </g>
        );
      case "sign":
        return (
          <g {...outlined} fill={signWood}>
            <rect x={-330} y={300} width={56} height={900} rx={10} />
            <rect x={274} y={300} width={56} height={900} rx={10} />
          </g>
        );
      case "watch":
        return (
          <g {...outlined}>
            <rect x={-150} y={-340} width={300} height={680} rx={40} fill={L.style === "toon" || L.style === "flat" ? "#2b2d3f" : bodyFill} />
            {[-1, 1].map((s) => <circle key={s} cx={0} cy={s * 310} r={9} fill={ink} stroke="none" />)}
            <rect x={geo.w / 2 - 8} y={-60} width={34} height={120} rx={12} fill={bodyFill} />
          </g>
        );
    }
  })();

  // ── what the screen shows ──
  const items = (sc.items ?? []).filter(Boolean) as ScreenItem[];
  const content = (
    <ScreenContent items={items} S={S} bar={geo.bar} device={sc.device} f={f} t={t} len={len} L={L} fg={fg} ghost={ghost} fill={fill} onDark={onDark} lang={lang} uid={uid} accent={timeline.theme.primary} />
  );

  // ── the crack ──
  const crackColor = onDark ? "#ffffff" : L.style === "ink" ? L.ink : "#1d1b2e";
  const P = { x: S.w * 0.62, y: S.h * 0.6 };
  const crack = cracked ? (() => {
    const paths = crackPaths(P.x, P.y, Math.max(S.w, S.h) * 0.7, 17, clamp((crackK + 1) / 3));
    const ray = crackPaths(P.x, P.y, Math.max(S.w, S.h) * 0.7, 17, 1);
    const flash = clamp(1 - crackK / 6);
    return (
      <g>
        {/* faint shards between the first rays */}
        {ray.slice(0, 11).map((d, i) => (i % 3 === 0 ? <path key={`sh${i}`} d={`${d.split(" L").slice(0, 2).join(" L")} L${P.x + Math.cos(i) * 60} ${P.y + Math.sin(i) * 60} Z`} fill={crackColor} opacity={0.12} /> : null))}
        {L.style !== "ink" && L.style !== "stick" ? paths.map((d, i) => <path key={`u${i}`} d={d} stroke={onDark ? "#000000" : "#ffffff"} strokeWidth={7} opacity={0.35} fill="none" strokeLinejoin="round" strokeLinecap="round" />) : null}
        {paths.map((d, i) => <path key={`c${i}`} d={d} stroke={crackColor} strokeWidth={i < 11 ? 3.6 : 2.4} fill="none" strokeLinejoin="round" strokeLinecap="round" />)}
        <circle cx={P.x} cy={P.y} r={22} fill={crackColor} opacity={0.55} />
        <circle cx={P.x} cy={P.y} r={44} fill="none" stroke={crackColor} strokeWidth={2.4} opacity={0.6} />
        {flash > 0 ? <circle cx={P.x} cy={P.y} r={60 + crackK * 55} fill="#ffffff" opacity={flash * 0.9} /> : null}
      </g>
    );
  })() : null;

  // a style whose material is not paint (thread) lays its own cloth behind the device and sews the rest
  const art = styleLook(timeline.template).threeD ? null : artStyle(timeline.template);
  const inHand = (n: React.ReactNode) => (art?.paint?.tree ? art.paint.tree(n, { dark, uid }, "screen") : n);

  // ── the backdrop ──
  const cy = geo.cy;
  const theme = timeline.theme;
  const backdrop = (() => {
    if (L.style === "ink") {
      const rules = [];
      for (let y = 150; y < 1920; y += 66) rules.push(<path key={y} d={`M0 ${y} H1080`} stroke="#8fb3e8" strokeWidth={2} opacity={0.55} />);
      return (
        <g>
          <rect width={1080} height={1920} fill={L.paper} />
          {rules}
          <path d="M112 0 V1920" stroke="#e58c8c" strokeWidth={3} opacity={0.8} />
          {/* a dark room: ballpoint cross-hatching that clears around the glowing device */}
          {dark ? <rect width={1080} height={1920} fill={`url(#${uid}-cross)`} mask={`url(#${uid}-vig)`} /> : null}
        </g>
      );
    }
    if (dark) {
      return <rect width={1080} height={1920} fill={L.style === "stick" ? "#3b3b41" : "#06070c"} />;
    }
    if (L.style === "stick") return <rect width={1080} height={1920} fill={L.paper} />;
    const a = mix(theme.primary, "#ffffff", 0.6), b = mix(theme.secondary, "#ffffff", 0.62);
    const soft = (c: string) => (L.style === "flat" ? mix(c, "#ffffff", 0.45) : c);
    const dots: [number, number, number, string][] = [[150, 300, 170, soft(theme.accent)], [930, 420, 220, soft(theme.secondary)], [880, 1500, 260, soft(theme.primary)], [170, 1360, 200, "#ffffff"], [560, 120, 140, "#ffffff"], [980, 1060, 120, soft(theme.accent)]];
    return (
      <g>
        <rect width={1080} height={1920} fill={`url(#${uid}-bg)`} />
        <g filter={L.style === "toon" ? `url(#${uid}-blur)` : undefined}>
          {dots.map(([x, y, r, c], i) => <circle key={i} cx={x + Math.sin(sec * 0.6 + i) * 14} cy={y + Math.cos(sec * 0.5 + i) * 14} r={r} fill={c} opacity={L.style === "toon" ? 0.32 : 0.4} />)}
        </g>
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
        </defs>
      </g>
    );
  })();

  // ── a desk under a laptop, a monitor or a TV, so it stands on something ──
  const deskY = ({ laptop: 450, monitor: 548, tv: 388 } as Record<string, number>)[sc.device];
  const desk = deskY != null ? (() => {
    const top = cy + deskY - 4;
    const col = L.style === "ink" || L.style === "stick" ? L.paper : dark ? "#15161f" : mix(theme.secondary, "#8a5a3a", 0.6);
    return (
      <g>
        <rect x={-20} y={top} width={1120} height={1920 - top + 20} fill={col} />
        {L.style === "ink" ? <rect x={-20} y={top} width={1120} height={1920 - top} fill={`url(#${uid}-hatchLight)`} /> : null}
        {L.style === "toon" || L.style === "flat" ? <rect x={-20} y={top + 34} width={1120} height={24} fill="#000" opacity={0.12} /> : null}
        <path d={`M-20 ${top} H1100`} stroke={ink} strokeWidth={line} />
      </g>
    );
  })() : null;

  // ── the glow around the device (the screen lights the room) ──
  const glowAmt = (dark ? 0.85 : 0.35) + bump * 0.5;
  const halo = L.style === "ink" ? (
    dark || flashed ? (
      <g stroke={ink} strokeWidth={line} strokeLinecap="round" opacity={0.85}>
        {Array.from({ length: 18 }, (_, i) => {
          const a = (i / 18) * Math.PI * 2, rx = geo.w / 2 + 50, ry = geo.h / 2 + 50, r0 = 1, r1 = 1.12 + 0.06 * (i % 2) + bump * 0.1;
          return <path key={i} d={`M${540 + Math.cos(a) * rx * r0} ${cy + Math.sin(a) * ry * r0} L${540 + Math.cos(a) * rx * r1} ${cy + Math.sin(a) * ry * r1}`} />;
        })}
      </g>
    ) : null
  ) : (
    <g filter={`url(#${uid}-halo)`} opacity={glowAmt}>
      <rect x={540 - geo.w / 2 - 30} y={cy - geo.h / 2 - 30} width={geo.w + 60} height={geo.h + 60} rx={geo.rx + 30} fill={glowCol} />
    </g>
  );

  const deviceRect = isSign ? <rect x={B.x} y={B.y} width={B.w} height={B.h} rx={geo.rx} fill={signWood} {...outlined} /> : <rect x={B.x} y={B.y} width={B.w} height={B.h} rx={geo.rx} fill={bodyFill} {...outlined} />;

  return (
    <AbsoluteFill style={{ opacity, pointerEvents: "none" }}>
      <svg width="100%" height="100%" viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid meet" style={{ position: "absolute", inset: 0, background: dark ? "#06070c" : L.paper }}>
        <defs>
          <filter id={`${uid}-halo`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={dark ? 70 : 50} /></filter>
          <filter id={`${uid}-blur`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={34} /></filter>
          <filter id={`${uid}-soft`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={18} /></filter>
          {/* hand-drawn line boil for the paper styles: the outline wobbles a little, changing every 4 frames */}
          <filter id={`${uid}-boil`} x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves={2} seed={Math.floor(f / 4) % 7} />
            <feDisplacementMap in="SourceGraphic" scale={4} />
          </filter>
          <pattern id={`${uid}-hatch`} patternUnits="userSpaceOnUse" width={13} height={13} patternTransform="rotate(38)">
            <rect width={13} height={13} fill={L.paper} />
            <path d="M0 0 V13" stroke={L.ink} strokeWidth={2.4} opacity={0.75} />
          </pattern>
          <pattern id={`${uid}-hatchLight`} patternUnits="userSpaceOnUse" width={18} height={18} patternTransform="rotate(-40)">
            <path d="M0 0 V18" stroke={L.ink} strokeWidth={1.6} opacity={0.35} />
          </pattern>
          <pattern id={`${uid}-cross`} patternUnits="userSpaceOnUse" width={16} height={16} patternTransform="rotate(30)">
            <path d="M0 0 V16 M0 0 H16" stroke={L.ink} strokeWidth={2.2} opacity={0.8} />
          </pattern>
          <radialGradient id={`${uid}-vigG`} cx={540} cy={cy} r={1150} gradientUnits="userSpaceOnUse">
            <stop offset="0.3" stopColor="#000" /><stop offset="0.58" stopColor="#fff" />
          </radialGradient>
          <mask id={`${uid}-vig`}><rect width={1080} height={1920} fill={`url(#${uid}-vigG)`} /></mask>
          <radialGradient id={`${uid}-shade`} cx={540} cy={cy} r={1250} gradientUnits="userSpaceOnUse">
            <stop offset="0.35" stopColor="#000" stopOpacity={0} /><stop offset="1" stopColor="#000" stopOpacity={dark ? 0.75 : 0.18} />
          </radialGradient>
          {/* the screen's light falling on the hand (device-local) */}
          <radialGradient id={`${uid}-light`} cx={0} cy={0} r={900} gradientUnits="userSpaceOnUse">
            <stop offset="0.25" stopColor="#ffffff" /><stop offset="1" stopColor="#000000" />
          </radialGradient>
          <mask id={`${uid}-lightM`} maskUnits="userSpaceOnUse" x={-1500} y={-1500} width={3000} height={3500}>
            <rect x={-1500} y={-1500} width={3000} height={3500} fill={`url(#${uid}-light)`} />
          </mask>
          <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={mix(body, "#ffffff", 0.25)} /><stop offset="1" stopColor={mix(body, "#000000", 0.3)} />
          </linearGradient>
          <clipPath id={`${uid}-clip`}><rect x={0} y={0} width={S.w} height={S.h} rx={S.rx} /></clipPath>
        </defs>

        {art?.board ? art.board(uid, dark) : backdrop}
        {inHand(<>
        {art?.board ? null : halo}
        {desk}

        <g transform={`translate(${540 + tx} ${cy + ty}) rotate(${rot}) scale(${scale * (sc.device === "phone" ? 1.08 : 1)})`}>
          {/* a soft drop shadow on light backdrops */}
          {!dark && (L.style === "toon" || L.style === "flat") ? (
            <rect x={B.x + 26} y={B.y + 34} width={B.w} height={B.h} rx={geo.rx} fill="#000" opacity={0.2} filter={L.style === "toon" ? `url(#${uid}-soft)` : undefined} />
          ) : null}

          <g filter={boil}>
            {held ? <>{caps(HAND_BACK, skin, "hb", L.style === "ink")}{caps([SLEEVE], sleeve, "sl", L.style === "ink")}<path d={`M${SLEEVE[0] - 210} ${SLEEVE[1] - 30} L${SLEEVE[0] + 205} ${SLEEVE[1] + 60}`} stroke={ink} strokeWidth={line} opacity={0.6} /></> : null}
            {sc.device === "watch" ? (
              <>
                {caps(WRIST, skin, "wr", L.style === "ink")}
                {/* the sleeve's cuff, leaving the frame on the left */}
                <path d="M-1100 -150 L-430 -175 Q-405 60 -420 250 L-1100 290 Z" fill={L.style === "ink" ? `url(#${uid}-hatch)` : sleeve} {...outlined} />
              </>
            ) : null}
            {deviceExtras}
            {deviceRect}
            {/* toon: a glossy rim highlight down the left edge */}
            {L.style === "toon" && !isSign ? <path d={`M${B.x + 22} ${B.y + geo.rx} V${B.y + B.h - geo.rx}`} stroke="#ffffff" strokeWidth={8} opacity={0.22} strokeLinecap="round" /> : null}
            {glass !== "none" && !isSign ? <rect x={S.x - 14} y={S.y - 14} width={S.w + 28} height={S.h + 28} rx={S.rx + 12} fill={glass} /> : null}
          </g>

          {/* the screen */}
          <g transform={`translate(${S.x} ${S.y})`}>
            <g clipPath={`url(#${uid}-clip)`}>
              <rect width={S.w} height={S.h} fill={fill} />
              {L.style === "ink" && (sc.dark || lum(sc.bg) < 0.2) && !flashed ? <rect width={S.w} height={S.h} fill={`url(#${uid}-hatchLight)`} /> : null}
              {/* the screen glows from its middle */}
              {L.style !== "ink" && L.style !== "stick" ? <rect width={S.w} height={S.h} fill={`url(#${uid}-scr)`} /> : null}
              <defs>
                <radialGradient id={`${uid}-scr`} cx="0.5" cy="0.42" r="0.75">
                  <stop offset="0" stopColor="#ffffff" stopOpacity={onDark ? 0.1 : 0.18} /><stop offset="1" stopColor="#000000" stopOpacity={onDark ? 0.2 : 0.06} />
                </radialGradient>
              </defs>
              {content}
              {/* the flash: a white pop as the colour snaps */}
              {flashed && flashK < 8 ? <rect width={S.w} height={S.h} fill="#ffffff" opacity={0.85 * (1 - flashK / 8)} /> : null}
              {crack}
              {/* glass reflection */}
              {L.style === "toon" || L.style === "flat" ? <path d={`M${S.w * 0.55} 0 L${S.w * 0.95} 0 L${S.w * 0.25} ${S.h} L${-S.w * 0.15} ${S.h} Z`} fill="#ffffff" opacity={0.05} /> : null}
            </g>
            <rect width={S.w} height={S.h} rx={S.rx} fill="none" stroke={L.style === "toon" || L.style === "flat" ? "none" : ink} strokeWidth={line * 0.7} filter={boil} />
          </g>

          {held ? <g filter={boil}>{caps(HAND_FRONT, skin, "hf", L.style === "ink")}{nails(HAND_FRONT)}</g> : null}
        </g>

        {/* the room darkens towards the edges; the flash and the impact light it up for a moment */}
        {L.style !== "ink" ? <rect width={1080} height={1920} fill={`url(#${uid}-shade)`} /> : null}
        {bump > 0 && L.style !== "ink" ? <rect width={1080} height={1920} fill={fill} opacity={0.22 * bump} /> : null}
        {cracked && crackK < 5 ? <rect width={1080} height={1920} fill="#ffffff" opacity={0.5 * (1 - crackK / 5)} /> : null}
        </>)}
        {art?.board ? art.frame?.(dark) : null}
      </svg>
    </AbsoluteFill>
  );
};

// ───────────── the screen's contents ─────────────
type ContentProps = {
  items: ScreenItem[]; S: Rect; bar: number; device: Screen["device"]; f: number; t: number; len: number; L: Look;
  fg: string; ghost: string; fill: string; onDark: boolean; lang: "bn" | "en"; uid: string; accent: string;
};

/** an item's value at time t: `value`, moving to `to` between `at` and `change` with the given easing */
function valueAt(it: ScreenItem, t: number, ease: (u: number) => number = (u) => u): number {
  const v0 = it.value ?? 100;
  if (it.to == null) return v0;
  const a = it.at ?? 0, c = Math.max(a + 0.02, it.change ?? 0.8);
  return lerp(v0, it.to, ease(clamp((t - a) / (c - a))));
}
const barsOf = (v: number, n: number) => Math.round((clamp(v, 0, 100) * n) / 100);

const ScreenContent: React.FC<ContentProps> = ({ items, S, bar, device, f, t, len, L, fg, ghost, fill, onDark, lang, uid, accent }) => {
  const W = S.w, H = S.h;
  const nonStatus = items.filter((i) => !STATUS.has(i.kind));
  const stacked = nonStatus.filter((i) => i.kind !== "notification");
  // a Wi-Fi / signal / battery item is drawn big in the middle when it is the story (the only item, or it changes,
  // flickers, shakes or has its own colour); otherwise it lives in the status bar
  const big = (i: ScreenItem) => STATUS.has(i.kind) && (bar === 0 || stacked.length === 0 || i.to != null || !!i.flicker || !!i.shake || !!i.color);
  const main = items.filter((i) => (STATUS.has(i.kind) ? big(i) : i.kind !== "notification"));
  const alone = main.length === 1;
  const outline = L.style === "toon" || L.style === "flat" ? L.ink : L.style === "stick" || L.style === "ink" ? L.ink : undefined;
  const glow = onDark && (L.style === "toon" || L.style === "flat");
  const appear = (it: ScreenItem) => (f - clamp(it.at ?? 0) * len);
  const tx = (s: string) => localizeDigits(s, lang);

  // layout: each main item's height at u = 1, then fit and centre the stack in the screen below the status bar
  let u = Math.min(1.15, W / 564, (H - bar) / 720);
  const availW = W * 0.86;
  const fitLines = (text: string, fs: number) => wrap(text, Math.max(4, Math.floor(availW / (fs * u * 0.56))));
  const heights = main.map((it) => {
    switch (it.kind) {
      case "wifi": case "signal": return alone ? 520 : 280;
      case "battery": return alone ? 320 : 170;
      case "progress": return (it.label ? 70 : 0) + 210;
      case "title": return fitLines(it.label || "", 96).length * 108;
      case "text": return fitLines(it.label || "", 58).length * 70;
      case "icon": return main.length <= 2 ? 300 : 210;
      case "button": return 130;
      case "message": return fitLines(it.label || "", 46).length * 58 + 70;
      case "clock": return 220;
      default: return 100;
    }
  });
  const gap = 56;
  const total = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, main.length - 1);
  const avail = H - bar - 90;
  if (total * u > avail) u = avail / total;
  let y = bar + Math.max(20, (avail - total * u) * 0.42) + 30;

  const paint = (it: ScreenItem) => ({ color: it.color ?? fg, ghost, outline: undefined as string | undefined, line: 0 });
  const flick = (it: ScreenItem, seed: number) => (i: number) => !it.flicker || hash(Math.floor(f / 2) * 13.3 + i * 7.1 + seed) > (i === 0 ? 0.12 : 0.3 + 0.12 * i);
  const jitter = (it: ScreenItem, amp: number, seed: number) => it.shake ? `translate(${(hash(f * 3.1 + seed) - 0.5) * 2 * amp} ${(hash(f * 4.3 + seed + 2) - 0.5) * amp}) rotate(${(hash(f * 5.7 + seed + 4) - 0.5) * 2 * amp * 0.25})` : "";

  const drawn = main.map((it, k) => {
    const h = heights[k] * u, top = y;
    y += h + gap * u;
    const since = appear(it);
    if (since < 0) return null;
    const pop = back(since / 7), cx = W / 2;
    const seed = k * 17 + 3;
    let el: React.ReactNode = null;
    switch (it.kind) {
      case "wifi": case "signal": case "battery": {
        const v = valueAt(it, t);
        const size = (alone ? 580 : 300) * u;
        const p = paint(it);
        if (it.kind === "wifi") {
          // the dot shivers once only it is left
          const bars = barsOf(v, 3);
          el = <g transform={`translate(${cx} ${top + h * 0.82})`}><WifiIcon S={size} bars={bars} on={flick(it, seed)} paint={p} /></g>;
        } else if (it.kind === "signal") {
          el = <g transform={`translate(${cx} ${top + h * 0.88})`}><SignalIcon S={size * 0.8} bars={barsOf(v, 4)} on={flick(it, seed)} paint={p} /></g>;
        } else {
          el = <g transform={`translate(${cx} ${top + h / 2})`}><BatteryIcon S={size} pct={v} paint={p} colorize={!it.color} /><Text x={0} y={size * 0.5} size={58 * u} fill={fg}>{tx(`${Math.round(v)}%`)}</Text></g>;
        }
        el = <g transform={jitter(it, 14 * u, seed)}>{el}</g>;
        break;
      }
      case "progress": {
        const v = valueAt(it, t, easeOutQuart);
        const bw = W * 0.8, bh = 64 * u, bx = cx - bw / 2;
        const lab = it.label ? 70 * u : 0;
        const col = it.color ?? (L.style === "ink" ? L.ink : onDark ? "#38bdf8" : accent);
        const by = top + lab + 140 * u;
        const fw = Math.max(bh, (bw * clamp(v, 0, 100)) / 100);
        const stripes = [];
        for (let sx = -bh * 2 + ((f * 3) % (bh * 1.2)); sx < fw + bh; sx += bh * 1.2) stripes.push(<path key={sx} d={`M${bx + sx} ${by + bh} L${bx + sx + bh * 0.6} ${by} L${bx + sx + bh * 1.1} ${by} L${bx + sx + bh * 0.5} ${by + bh} Z`} fill="#ffffff" opacity={0.18} />);
        el = (
          <g transform={jitter(it, 9 * u, seed)}>
            {it.label ? <Text x={cx} y={top + 50 * u} size={46 * u} fill={fg} weight={600} opacity={0.85}>{it.label}</Text> : null}
            <Text x={cx} y={by - 26 * u} size={118 * u} fill={fg} weight={700}>{tx(`${Math.floor(v)}%`)}</Text>
            <rect x={bx} y={by} width={bw} height={bh} rx={bh / 2} fill={ghost} stroke={outline} strokeWidth={outline ? L.line * 0.6 : 0} />
            <clipPath id={`${uid}-pb${k}`}><rect x={bx} y={by} width={fw} height={bh} rx={bh / 2} /></clipPath>
            <g clipPath={`url(#${uid}-pb${k})`}>
              <rect x={bx} y={by} width={fw} height={bh} fill={L.style === "ink" ? `url(#${uid}-hatch)` : col} />
              {L.style === "ink" || L.style === "stick" ? null : stripes}
              {L.style === "toon" ? <rect x={bx} y={by + bh * 0.14} width={fw} height={bh * 0.22} rx={bh * 0.11} fill="#ffffff" opacity={0.3} /> : null}
            </g>
            <rect x={bx} y={by} width={fw} height={bh} rx={bh / 2} fill="none" stroke={outline ?? "none"} strokeWidth={outline ? L.line * 0.6 : 0} />
          </g>
        );
        break;
      }
      case "title": case "text": {
        const fs = (it.kind === "title" ? 96 : 58) * u;
        const lines = fitLines(it.label || "", it.kind === "title" ? 96 : 58);
        el = (
          <g transform={`translate(${cx} ${top + h / 2}) scale(${pop}) ${jitter(it, 8 * u, seed)}`}>
            {lines.map((ln, i) => <Text key={i} x={0} y={(i - (lines.length - 1) / 2) * fs * 1.12 + fs * 0.36} size={fs} fill={it.color ?? fg} weight={it.kind === "title" ? 700 : 600} stroke={it.kind === "title" && L.style !== "ink" && L.style !== "stick" ? mix(fill, "#000000", 0.45) : undefined}>{ln}</Text>)}
          </g>
        );
        break;
      }
      case "icon": {
        const size = h * 0.92;
        const col = it.color ?? (L.style === "stick" ? mix(iconColor(it.icon || it.label || ""), "#ffffff", 0.2) : iconColor(it.icon || it.label || ""));
        el = <g transform={`translate(${cx} ${top + h / 2}) scale(${pop}) ${jitter(it, 10 * u, seed)}`}><Icon name={it.icon || it.label || ""} size={size} fill={L.style === "ink" ? mix(col, L.paper, 0.45) : col} ink={outline ?? "none"} line={L.line * 0.8} mark={L.style === "ink" ? L.ink : "#ffffff"} /></g>;
        break;
      }
      case "button": {
        const fs = 50 * u, bw = Math.min(W * 0.8, Math.max(W * 0.45, (it.label || "").length * fs * 0.6 + 120 * u)), bh = 116 * u;
        const col = it.color ?? (L.style === "ink" ? L.paper : accent);
        el = (
          <g transform={`translate(${cx} ${top + h / 2}) scale(${pop}) ${jitter(it, 6 * u, seed)}`}>
            <rect x={-bw / 2} y={-bh / 2} width={bw} height={bh} rx={bh / 2} fill={col} stroke={outline ?? "none"} strokeWidth={L.line * 0.6} />
            <Text x={0} y={fs * 0.36} size={fs} fill={lum(col) < 0.45 ? "#ffffff" : L.dark} weight={700}>{it.label}</Text>
          </g>
        );
        break;
      }
      case "message": {
        const fs = 46 * u, lines = fitLines(it.label || "", 46);
        const bw = Math.min(W * 0.84, Math.max(...lines.map((l) => l.length)) * fs * 0.58 + 70 * u), bh = h - 10 * u;
        const col = it.color ?? (L.style === "ink" ? L.paper : L.style === "stick" ? "#ffffff" : "#3b82f6");
        const tc = lum(col) < 0.45 ? "#ffffff" : L.dark;
        el = (
          <g transform={`translate(${cx - W * 0.04} ${top}) scale(${pop}) ${jitter(it, 6 * u, seed)}`}>
            <path d={`M${-bw / 2 + 40 * u} ${bh} L${-bw / 2 + 10 * u} ${bh + 30 * u} L${-bw / 2 + 80 * u} ${bh - 2}`} fill={col} stroke={outline ?? "none"} strokeWidth={L.line * 0.5} strokeLinejoin="round" />
            <rect x={-bw / 2} y={0} width={bw} height={bh} rx={38 * u} fill={col} stroke={outline ?? "none"} strokeWidth={L.line * 0.5} />
            {lines.map((ln, i) => <Text key={i} x={0} y={35 * u + fs * (i + 0.85) * 1.2} size={fs} fill={tc} weight={600}>{ln}</Text>)}
          </g>
        );
        break;
      }
      case "clock": {
        el = <g transform={`translate(${cx} ${top + h * 0.72}) scale(${pop})`}><Text x={0} y={0} size={180 * u} fill={it.color ?? fg} weight={700}>{tx(it.label || "9:41")}</Text></g>;
        break;
      }
    }
    return <g key={k} opacity={clamp(since / 3)}>{el}</g>;
  });

  // ── status bar: time on the left, signal / Wi-Fi / battery on the right ──
  const st = (kind: string) => items.find((i) => i.kind === kind);
  const sb = bar / 96;
  const statusBar = bar > 0 ? (() => {
    const w = st("wifi"), s = st("signal"), b = st("battery");
    const wv = w ? valueAt(w, t) : 100, sv = s ? valueAt(s, t) : 100, bv = b ? valueAt(b, t) : 82;
    const p = (it?: ScreenItem) => ({ color: it && f >= clamp(it.at ?? 0) * len ? it.color ?? fg : fg, ghost, line: 0 });
    const by = bar * 0.66;
    return (
      <g>
        <Text x={56 * sb} y={by} size={36 * sb} fill={fg} weight={700} anchor="start">{tx("9:41")}</Text>
        <g transform={`translate(${W - 190 * sb} ${by - 2 * sb})`}><SignalIcon S={40 * sb} bars={barsOf(sv, 4)} on={s ? flick(s, 91) : undefined} paint={p(s)} /></g>
        <g transform={`translate(${W - 128 * sb} ${by})`}><WifiIcon S={56 * sb} bars={barsOf(wv, 3)} on={w ? flick(w, 93) : undefined} paint={p(w)} /></g>
        <g transform={`translate(${W - 66 * sb} ${by - 13 * sb})`}><BatteryIcon S={62 * sb} pct={bv} paint={p(b)} /></g>
        {/* the phone's camera island */}
        {device === "phone" ? <rect x={W / 2 - 70} y={22} width={140} height={42} rx={21} fill={L.style === "ink" ? "none" : "#050507"} stroke={L.style === "ink" || L.style === "stick" ? L.ink : "none"} strokeWidth={L.line * 0.6} /> : null}
      </g>
    );
  })() : null;

  // ── a notification banner slides in from the top ──
  const notes = items.filter((i) => i.kind === "notification").map((it, k) => {
    const since = appear(it);
    if (since < 0) return null;
    const slide = back(since / 9);
    const nh = 150 * Math.min(1, W / 564), nw = Math.min(W - 40, 600), nx = W - nw - 20, ny = lerp(-nh - 20, bar + 14 + k * (nh + 14), slide);
    const card = L.style === "ink" ? L.paper : onDark ? "#f4f4f7" : "#ffffff";
    const col = it.color ?? iconColor(it.icon || it.label || "bell");
    const lines = wrap(it.label || "", Math.floor((nw - 170) / (38 * 0.56)));
    return (
      <g key={`n${k}`} transform={`translate(${nx} ${ny})`}>
        <rect x={0} y={0} width={nw} height={nh} rx={34} fill={card} stroke={L.style === "toon" || L.style === "flat" || L.style === "ink" || L.style === "stick" ? L.ink : "none"} strokeWidth={L.line * 0.6} opacity={0.97} />
        <g transform={`translate(${nh / 2 + 4} ${nh / 2})`}><Icon name={it.icon || "bell"} size={nh * 0.56} fill={L.style === "ink" ? mix(col, L.paper, 0.45) : col} ink={L.ink} line={L.line * 0.5} mark={L.style === "ink" ? L.ink : "#ffffff"} /></g>
        {lines.slice(0, 2).map((ln, i) => <Text key={i} x={nh + 10} y={nh / 2 + 13 + (i - (Math.min(2, lines.length) - 1) / 2) * 44} size={38} fill={L.dark} weight={700} anchor="start">{ln}</Text>)}
        <Text x={nw - 24} y={44} size={26} fill={mix(L.dark, card, 0.45)} weight={600} anchor="end">{lang === "bn" ? "এখন" : "now"}</Text>
      </g>
    );
  });

  return (
    <g>
      {statusBar}
      {glow ? (
        <>
          <filter id={`${uid}-glow`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation={10} result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <g filter={`url(#${uid}-glow)`}>{drawn}</g>
        </>
      ) : drawn}
      {notes}
    </g>
  );
};

/** Screen text in the app's Bangla + Latin font. */
const Text: React.FC<{ x: number; y: number; size: number; fill: string; children: React.ReactNode; weight?: number; anchor?: "start" | "middle" | "end"; opacity?: number; stroke?: string }> = ({ x, y, size, fill, children, weight = 700, anchor = "middle", opacity = 1, stroke }) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={fill} textAnchor={anchor} opacity={opacity} stroke={stroke} strokeWidth={stroke ? size * 0.08 : undefined} strokeLinejoin="round" paintOrder="stroke" style={{ fontFamily: FONT_STACK }}>
    {children}
  </text>
);
