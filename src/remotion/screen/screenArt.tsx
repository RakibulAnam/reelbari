import React from "react";

/**
 * Drawing kit for the screen close-up (ScreenLayer): small maths, colour helpers, the per-style look, the status
 * icons (Wi-Fi, signal, battery), the picture icons and the cracked glass. Everything is deterministic: "random"
 * values come from a hash of the frame number, never Math.random.
 */

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** a stable pseudo random number in 0..1 for any input */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export const easeOutQuart = (u: number) => 1 - Math.pow(1 - clamp(u), 4);
/** an entrance that overshoots a little */
export const back = (u: number) => {
  const c = 1.7, x = clamp(u) - 1;
  return 1 + (c + 1) * x * x * x + c * x * x;
};

// ───────────── colour ─────────────
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (c: number[]) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
/** a → b by t */
export const mix = (a: string, b: string, t: number) => {
  const x = rgb(a), y = rgb(b);
  return toHex(x.map((v, i) => lerp(v, y[i], t)));
};
export const lum = (hex: string) => {
  const c = rgb(hex).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const grey = (hex: string) => { const [r, g, b] = rgb(hex); const v = 0.3 * r + 0.59 * g + 0.11 * b; return toHex([v, v, v]); };

// ───────────── the look of each art style ─────────────
export type Style = "toon" | "flat" | "stick" | "ink";
export type Look = {
  style: Style;
  /** outline colour and width */
  ink: string;
  line: number;
  /** paper colour for the 2D-paper styles */
  paper: string;
  /** light-on-dark text colour and dark-on-light text colour for screen content */
  light: string;
  dark: string;
};
export function lookOf(template: string): Look {
  switch (template) {
    case "stickman":
      return { style: "stick", ink: "#1d1b1a", line: 5, paper: "#f7f2e6", light: "#fafaf7", dark: "#1d1b1a" };
    case "notebookDoodle":
      return { style: "ink", ink: "#2f5fc6", line: 4.5, paper: "#fbf6ea", light: "#fbf6ea", dark: "#1f3f9a" };
    case "flatCartoon":
      return { style: "flat", ink: "#2a1d14", line: 8, paper: "#f4ead8", light: "#ffffff", dark: "#1f1a2e" };
    default:
      return { style: "toon", ink: "#1d1b2e", line: 10, paper: "#fffaf0", light: "#ffffff", dark: "#1d1b2e" };
  }
}

// ───────────── text ─────────────
/** splits text into lines of about `max` characters (word wrap; a long word is cut) */
export function wrap(text: string, max: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= max) cur += " " + w;
    else { lines.push(cur); cur = w; }
    while (cur.length > max * 1.4) { lines.push(cur.slice(0, max)); cur = cur.slice(max); }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

// ───────────── status icons ─────────────
type Paint = { color: string; ghost: string; outline?: string; line: number };

/** A Wi-Fi fan of size S (about S wide), anchored at the dot. `lit` bars are on, `on(i)` lets a bar blink off. */
export const WifiIcon: React.FC<{ S: number; bars: number; on?: (i: number) => boolean; paint: Paint }> = ({ S, bars, on = () => true, paint }) => {
  const radii = [0.36, 0.62, 0.88].map((r) => r * S * 0.62);
  const th = S * 0.62 * 0.15;
  const arc = (r: number) => { const a = Math.PI / 4; return `M${-r * Math.sin(a)} ${-r * Math.cos(a)} A${r} ${r} 0 0 1 ${r * Math.sin(a)} ${-r * Math.cos(a)}`; };
  const parts = radii.map((r, i) => ({ d: arc(r), lit: i < bars && on(i) }));
  const dotR = S * 0.62 * 0.1;
  return (
    <g>
      {/* missing bars stay as faint ghosts so you can see what was lost */}
      {parts.filter((p) => !p.lit).map((p, i) => <path key={`g${i}`} d={p.d} stroke={paint.ghost} strokeWidth={th} strokeLinecap="round" fill="none" />)}
      {paint.outline ? parts.filter((p) => p.lit).map((p, i) => <path key={`o${i}`} d={p.d} stroke={paint.outline} strokeWidth={th + paint.line * 2} strokeLinecap="round" fill="none" />) : null}
      {paint.outline ? <circle r={dotR + paint.line} cy={-dotR * 0.2} fill={paint.outline} /> : null}
      {parts.filter((p) => p.lit).map((p, i) => <path key={`l${i}`} d={p.d} stroke={paint.color} strokeWidth={th} strokeLinecap="round" fill="none" />)}
      <circle r={dotR} cy={-dotR * 0.2} fill={paint.color} />
    </g>
  );
};

/** Four rising signal bars of size S, anchored bottom-centre. */
export const SignalIcon: React.FC<{ S: number; bars: number; on?: (i: number) => boolean; paint: Paint }> = ({ S, bars, on = () => true, paint }) => {
  const w = S * 0.18, gap = S * 0.08;
  const x0 = -(4 * w + 3 * gap) / 2;
  return (
    <g>
      {[0, 1, 2, 3].map((i) => {
        const h = S * 0.25 * (i + 1);
        const lit = i < bars && on(i);
        return <rect key={i} x={x0 + i * (w + gap)} y={-h} width={w} height={h} rx={w * 0.3} fill={lit ? paint.color : paint.ghost} stroke={lit && paint.outline ? paint.outline : "none"} strokeWidth={paint.line} />;
      })}
    </g>
  );
};

/** A battery S wide, centred, filled to `pct`. */
export const BatteryIcon: React.FC<{ S: number; pct: number; paint: Paint; colorize?: boolean }> = ({ S, pct, paint, colorize }) => {
  const h = S * 0.5, pad = S * 0.07;
  const fill = colorize ? (pct > 50 ? "#22c55e" : pct > 20 ? "#f59e0b" : "#ef4444") : paint.color;
  return (
    <g>
      <rect x={-S / 2} y={-h / 2} width={S * 0.9} height={h} rx={h * 0.25} fill="none" stroke={paint.outline ?? paint.color} strokeWidth={Math.max(2, S * 0.06)} />
      <rect x={S * 0.42} y={-h * 0.2} width={S * 0.08} height={h * 0.4} rx={S * 0.03} fill={paint.outline ?? paint.color} />
      <rect x={-S / 2 + pad} y={-h / 2 + pad} width={Math.max(0, (S * 0.9 - pad * 2) * clamp(pct / 100))} height={h - pad * 2} rx={h * 0.12} fill={fill} />
    </g>
  );
};

// ───────────── picture icons ─────────────
/** the colour an icon word is drawn in by default */
export function iconColor(name: string): string {
  const k = iconKey(name);
  return ({ check: "#22c55e", cross: "#ef4444", warning: "#f59e0b", heart: "#ef4444", star: "#facc15", fire: "#f97316", bell: "#facc15", upload: "#3b82f6", download: "#3b82f6", lock: "#64748b", play: "#ef4444", mail: "#3b82f6", camera: "#475569", wifi: "#38bdf8" } as Record<string, string>)[k] ?? "#8b5cf6";
}
/** an icon word (English or Bangla, loosely) → one of the drawn icons */
export function iconKey(name: string): string {
  const k = (name || "").toLowerCase();
  if (/check|tick|done|ok|success|complete|সফল|ঠিক/.test(k)) return "check";
  if (/cross|error|fail|close|wrong|cancel|ভুল/.test(k)) return "cross";
  if (/warn|alert|danger|caution|সতর্ক/.test(k)) return "warning";
  if (/upload|cloud|send/.test(k)) return "upload";
  if (/download|save/.test(k)) return "download";
  if (/bell|notif|ring/.test(k)) return "bell";
  if (/heart|love|like|ভালোবাসা/.test(k)) return "heart";
  if (/lock|secure|private|password/.test(k)) return "lock";
  if (/play|video|youtube/.test(k)) return "play";
  if (/mail|letter|message|inbox|চিঠি/.test(k)) return "mail";
  if (/star|favou?rite|rating/.test(k)) return "star";
  if (/fire|flame|hot|lit|আগুন/.test(k)) return "fire";
  if (/camera|photo|picture|selfie|ছবি/.test(k)) return "camera";
  if (/wi-?fi|internet|network|signal/.test(k)) return "wifi";
  return k ? "dot" : "check";
}

const starPath = (() => {
  const p: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 20 : 48, a = -Math.PI / 2 + (i * Math.PI) / 5;
    p.push(`${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r + 4).toFixed(1)}`);
  }
  return `M${p.join(" L")} Z`;
})();

/**
 * A picture icon `size` px tall, centred at 0,0, drawn in a 100-unit box. `fill` is the icon's colour, `ink` its
 * outline (none for flat paint-only looks), `mark` the colour of the mark on top of a filled disc.
 */
export const Icon: React.FC<{ name: string; size: number; fill: string; ink: string; line: number; mark?: string }> = ({ name, size, fill, ink, line, mark = "#ffffff" }) => {
  const s = size / 100;
  const sw = line / s;
  const o = { stroke: ink, strokeWidth: sw, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const m = { stroke: mark, strokeWidth: 11, strokeLinejoin: "round" as const, strokeLinecap: "round" as const, fill: "none" };
  const disc = <circle r={46} fill={fill} {...o} />;
  let body: React.ReactNode;
  switch (iconKey(name)) {
    case "check": body = <>{disc}<path d="M-24 2 L-7 19 L26 -16" {...m} strokeWidth={13} /></>; break;
    case "cross": body = <>{disc}<path d="M-18 -18 L18 18 M18 -18 L-18 18" {...m} strokeWidth={13} /></>; break;
    case "warning": body = <><path d="M0 -44 L48 38 L-48 38 Z" fill={fill} {...o} strokeWidth={Math.max(sw, 6)} /><path d="M0 -14 V10" {...m} stroke={ink === "none" ? "#1d1b2e" : ink} /><circle cy={25} r={6} fill={ink === "none" ? "#1d1b2e" : ink} /></>; break;
    case "upload": body = <>{disc}<path d="M0 24 V-22 M-19 -4 L0 -24 L19 -4" {...m} /></>; break;
    case "download": body = <>{disc}<path d="M0 -24 V22 M-19 4 L0 24 L19 4" {...m} /></>; break;
    case "bell": body = <><path d="M-30 22 Q-32 -34 0 -38 Q32 -34 30 22 L40 32 H-40 Z" fill={fill} {...o} /><circle cy={-42} r={6} fill={fill} {...o} /><circle cy={40} r={9} fill={fill} {...o} /></>; break;
    case "heart": body = <path d="M0 40 C-62 0 -42 -50 0 -20 C42 -50 62 0 0 40 Z" fill={fill} {...o} />; break;
    case "lock": body = <><path d="M-22 -4 V-20 A22 22 0 0 1 22 -20 V-4" fill="none" stroke={ink === "none" ? fill : ink} strokeWidth={12} strokeLinecap="round" /><rect x={-36} y={-6} width={72} height={52} rx={12} fill={fill} {...o} /><circle cy={14} r={7} fill={mark} /><path d="M0 16 V30" {...m} strokeWidth={8} /></>; break;
    case "play": body = <>{disc}<path d="M-12 -22 L24 0 L-12 22 Z" fill={mark} stroke={mark} strokeWidth={6} strokeLinejoin="round" /></>; break;
    case "mail": body = <><rect x={-46} y={-32} width={92} height={64} rx={10} fill={fill} {...o} /><path d="M-42 -26 L0 6 L42 -26" {...m} strokeWidth={8} /></>; break;
    case "star": body = <path d={starPath} fill={fill} {...o} />; break;
    case "fire": body = <><path d="M0 46 C-34 46 -42 16 -30 -4 C-24 -16 -14 -18 -14 -30 C-4 -24 0 -16 2 -10 C8 -24 6 -36 0 -48 C26 -34 42 -10 36 14 C34 34 18 46 0 46 Z" fill={fill} {...o} /><path d="M0 44 C-16 44 -20 28 -12 16 C-8 10 -4 6 -2 -2 C10 8 18 20 14 32 C12 40 8 44 0 44 Z" fill="#fde047" /></>; break;
    case "camera": body = <><path d="M-20 -30 L-12 -40 H12 L20 -30 Z" fill={fill} {...o} /><rect x={-48} y={-30} width={96} height={66} rx={12} fill={fill} {...o} /><circle cy={2} r={22} fill={mark} {...o} /><circle cy={2} r={11} fill={ink === "none" ? "#1d1b2e" : ink} /></>; break;
    case "wifi": body = <g transform="translate(0 34)"><WifiIcon S={150} bars={3} paint={{ color: fill, ghost: "none", outline: ink === "none" ? undefined : ink, line: sw / 2 }} /></g>; break;
    default: body = disc;
  }
  return <g transform={`scale(${s})`}>{body}</g>;
};

// ───────────── cracked glass ─────────────
/** Spider-web crack lines from an impact point, fixed for a given seed; `grow` 0..1 draws them out from the centre. */
export function crackPaths(cx: number, cy: number, reach: number, seed: number, grow: number): string[] {
  const rays = 11;
  const pts: [number, number][][] = [];
  for (let i = 0; i < rays; i++) {
    let a = (i / rays) * Math.PI * 2 + (hash(seed + i) - 0.5) * 0.45;
    const len = reach * (0.55 + hash(seed + i * 3.1) * 0.6) * grow;
    const ray: [number, number][] = [[cx, cy]];
    let x = cx, y = cy;
    const segs = 5;
    for (let k = 0; k < segs; k++) {
      a += (hash(seed + i * 7 + k) - 0.5) * 0.5;
      const l = (len / segs) * (0.7 + hash(seed + i * 11 + k) * 0.6);
      x += Math.cos(a) * l; y += Math.sin(a) * l;
      ray.push([x, y]);
    }
    pts.push(ray);
  }
  const paths = pts.map((r) => `M${r.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" L")}`);
  // rings: short jagged links between neighbouring rays, like a spider web
  for (const ringAt of [1, 2, 3]) {
    for (let i = 0; i < rays; i++) {
      if (hash(seed + ringAt * 31 + i) < 0.35) continue;
      const a = pts[i][ringAt], b = pts[(i + 1) % rays][ringAt];
      const mx = (a[0] + b[0]) / 2 + (cx - (a[0] + b[0]) / 2) * 0.12, my = (a[1] + b[1]) / 2 + (cy - (a[1] + b[1]) / 2) * 0.12;
      paths.push(`M${a[0].toFixed(1)} ${a[1].toFixed(1)} L${mx.toFixed(1)} ${my.toFixed(1)} L${b[0].toFixed(1)} ${b[1].toFixed(1)}`);
    }
  }
  return paths;
}
