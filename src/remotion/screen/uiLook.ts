import { fontStack, FONT_STACK } from "../fonts";
import { graphemes } from "../text/graphemes";
import type { ScreenKitId } from "./kitTypes";
import { grey, lookOf, mix, type Style } from "./screenArt";

/**
 * How UI is drawn in each art style (06 §2: overlays "drawn in ink" in Stickman and Notebook Doodle so they match).
 *  - toon (Toon World): rounded, saturated, a thin navy outline and a soft shadow;
 *  - flat (Flat Cartoon): flat colour, bold dark outlines;
 *  - stick (Stickman): black ink on white, everything grey except one red accent for what matters;
 *  - ink (Notebook Doodle): blue ballpoint lines on paper, colours as pale washes, a hand wobble on every line.
 * And each kit's own made-up THEME (colours of an app that reads as "a chat app", never a real one's).
 */

export type UiLook = {
  style: Style;
  ink: string;
  /** outline width in UI units (a 1080-wide screen) */
  line: number;
  paper: string;
  font: string;
  /** a display font for big words (news bands, titles) */
  display: string;
  /** px of hand wobble (SVG displacement) on the whole screen; 0 none */
  wobble: number;
  shadow: boolean;
  /** radius multiplier for rounded corners */
  round: number;
  /** keep outlines off where the style is outline-free */
  outline: boolean;
};

export function uiLook(template: string): UiLook {
  const L = lookOf(template);
  switch (L.style) {
    case "stick":
      return { style: "stick", ink: "#1d1b1a", line: 4, paper: "#fbf8f1", font: FONT_STACK, display: fontStack("anek"), wobble: 1.6, shadow: false, round: 0.8, outline: true };
    case "ink":
      return { style: "ink", ink: "#2f5fc6", line: 3.5, paper: "#fbf6ea", font: FONT_STACK, display: fontStack("baloo"), wobble: 2.6, shadow: false, round: 1, outline: true };
    case "flat":
      return { style: "flat", ink: "#2a1d14", line: 5, paper: "#f4ead8", font: FONT_STACK, display: fontStack("anek"), wobble: 0, shadow: false, round: 1.1, outline: true };
    default:
      return { style: "toon", ink: "#1d1b2e", line: 2.5, paper: "#fffaf0", font: FONT_STACK, display: fontStack("anek"), wobble: 0, shadow: true, round: 1.25, outline: true };
  }
}

/** the RED that survives in Stickman (decline, live dots, breaking bands, errors) */
export const STICK_ACCENT = "#d83a2e";
const KEEP_RED = new Set(["#ef4444", "#e0393e", "#d83a2e", "#b3122e", "#e11d48", "#dc2626"]);

/** a colour as the style paints it: greys in Stickman (red kept), a pale wash in Doodle, itself otherwise */
export function paintOf(L: UiLook, c: string, keepAccent = false): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(c)) return c;
  if (L.style === "stick") return KEEP_RED.has(c.toLowerCase()) ? STICK_ACCENT : keepAccent ? "#34302c" : grey(c);
  if (L.style === "ink") return mix(c, L.paper, keepAccent ? 0.35 : 0.62);
  return c;
}

/** a readable text colour on a fill */
export function textOn(L: UiLook, fill: string): string {
  if (L.style === "ink") return L.ink;
  const n = /^#[0-9a-fA-F]{6}$/.test(fill) ? parseInt(fill.slice(1), 16) : 0xffffff;
  const y = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return y < 0.58 ? "#ffffff" : L.style === "stick" ? "#1d1b1a" : "#1d1b2e";
}

/** a kit's made-up app colours */
export type Theme = {
  /** app name shown in chrome (made-up words) */
  app: string;
  appBn: string;
  bg: string;
  bar: string;
  accent: string;
  me: string;
  them: string;
  text: string;
  sub: string;
  dark: boolean;
};

const THEMES: Record<ScreenKitId, Theme> = {
  chat: { app: "Alap", appBn: "আলাপ", bg: "#eef0f7", bar: "#5b4bdb", accent: "#5b4bdb", me: "#5b4bdb", them: "#ffffff", text: "#1d1b2e", sub: "#6b6f86", dark: false },
  call: { app: "Alap", appBn: "আলাপ", bg: "#16203a", bar: "#16203a", accent: "#34c38f", me: "#34c38f", them: "#e0393e", text: "#ffffff", sub: "#b8c0dd", dark: true },
  video_call: { app: "Alap", appBn: "আলাপ", bg: "#0f1424", bar: "#0f1424", accent: "#34c38f", me: "#34c38f", them: "#e0393e", text: "#ffffff", sub: "#b8c0dd", dark: true },
  notifications: { app: "", appBn: "", bg: "#27305a", bar: "#27305a", accent: "#ffb547", me: "#ffffff", them: "#ffffff", text: "#ffffff", sub: "#d5daf0", dark: true },
  feed_post: { app: "Adda", appBn: "আড্ডা", bg: "#f3f1ee", bar: "#ffffff", accent: "#e4572e", me: "#e4572e", them: "#ffffff", text: "#22201d", sub: "#7a756e", dark: false },
  short_feed: { app: "Jhalak", appBn: "ঝলক", bg: "#111111", bar: "#111111", accent: "#ff3d6e", me: "#ff3d6e", them: "#ffffff", text: "#ffffff", sub: "#d6d6d6", dark: true },
  news: { app: "", appBn: "", bg: "#0d1b3d", bar: "#b3122e", accent: "#f5c518", me: "#b3122e", them: "#0d1b3d", text: "#ffffff", sub: "#c8d2ea", dark: true },
  money: { app: "TakaGhor", appBn: "টাকাঘর", bg: "#f2f7f5", bar: "#0f8a7a", accent: "#0f8a7a", me: "#e9b949", them: "#ffffff", text: "#13322d", sub: "#5c7771", dark: false },
  search: { app: "Khoj", appBn: "খোঁজ", bg: "#ffffff", bar: "#ffffff", accent: "#3949ab", me: "#3949ab", them: "#f1f3f8", text: "#1f2333", sub: "#5f667d", dark: false },
  email: { app: "Chithi", appBn: "চিঠি", bg: "#ffffff", bar: "#c2510c", accent: "#c2510c", me: "#fde7d6", them: "#ffffff", text: "#211a16", sub: "#70645b", dark: false },
  game_hud: { app: "", appBn: "", bg: "#7cc4e8", bar: "#20163a", accent: "#ffd23f", me: "#4ade80", them: "#ef4444", text: "#ffffff", sub: "#e5e7ff", dark: true },
  cctv: { app: "", appBn: "", bg: "#0b0f0c", bar: "#0b0f0c", accent: "#e0393e", me: "#cfe8d4", them: "#7c8a80", text: "#e9f5ea", sub: "#9fb3a4", dark: true },
  desktop: { app: "", appBn: "", bg: "#3a6ea5", bar: "#e9edf3", accent: "#2f6fd6", me: "#2f6fd6", them: "#ffffff", text: "#1b2230", sub: "#5c6577", dark: false },
  keypad: { app: "", appBn: "", bg: "#9fb58a", bar: "#9fb58a", accent: "#22301a", me: "#22301a", them: "#22301a", text: "#22301a", sub: "#4c5e3d", dark: false },
};

/** the theme of a kit, dark-moded when asked (chat, feed, search, email, money) */
export function themeOf(kit: ScreenKitId, dark = false): Theme {
  const t = THEMES[kit] ?? THEMES.chat;
  if (!dark || t.dark) return t;
  return { ...t, bg: "#12131a", bar: mix(t.bar, "#000000", 0.45), them: "#262a36", text: "#eef0f7", sub: "#9aa0b6", dark: true };
}

// ───────────── text measuring (estimate; the screen is drawn in SVG text) ─────────────
const isBn = (g: string) => /[ঀ-৿]/.test(g);
/** an estimated width in px of text at `size` (Hind Siliguri metrics, averaged) */
export function textWidth(text: string, size: number): number {
  let w = 0;
  for (const g of graphemes(text)) {
    if (g === " ") w += 0.27;
    // a Bangla cluster: a conjunct (virama) is wider, and a vowel sign before or around the letter adds width
    else if (isBn(g)) w += 0.74 + (g.includes("্") ? 0.24 : 0) + (/[িেৈোৌ]/.test(g) ? 0.16 : 0) + (/[ীূৃ]/.test(g) ? 0.06 : 0);
    else if (/[A-Z@#%&mwMW]/.test(g)) w += 0.62;
    else if (/[il.,:;'|!]/.test(g)) w += 0.26;
    else if (/[\u{1F000}-\u{1FFFF}☀-➿]/u.test(g)) w += 1.25;
    else if (/[0-9]/.test(g)) w += 0.5;
    else w += 0.47;
  }
  return w * size;
}

/** word-wraps text to lines no wider than `maxW` at `size` (a word too long is split between clusters) */
export function wrapPx(text: string, maxW: number, size: number, maxLines = 12): string[] {
  const words = (text || "").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  const push = (s: string) => { if (lines.length < maxLines) lines.push(s); };
  for (const w of words) {
    const tryLine = cur ? `${cur} ${w}` : w;
    if (textWidth(tryLine, size) <= maxW) { cur = tryLine; continue; }
    if (cur) push(cur);
    if (textWidth(w, size) <= maxW) { cur = w; continue; }
    // split a long word by clusters
    let piece = "";
    for (const g of graphemes(w)) {
      if (textWidth(piece + g, size) > maxW && piece) { push(piece); piece = g; } else piece += g;
    }
    cur = piece;
  }
  if (cur) push(cur);
  if (lines.length === maxLines && words.length) {
    const last = lines[maxLines - 1];
    if (textWidth(text, size) > maxW * maxLines * 0.98) lines[maxLines - 1] = `${last.replace(/\s*\S*$/, "")}…`;
  }
  return lines.length ? lines : [""];
}

/** text cut to fit one line of `maxW` with an ellipsis */
export function fit(text: string, maxW: number, size: number): string {
  if (textWidth(text, size) <= maxW) return text;
  let out = "";
  for (const g of graphemes(text)) {
    if (textWidth(`${out}${g}…`, size) > maxW) break;
    out += g;
  }
  return `${out}…`;
}
