import React from "react";
import { toBanglaDigits } from "../text/graphemes";
import { graphemes } from "../text/graphemes";
import type { KitPerson } from "./kitTypes";
import type { MsgStatus } from "./kitState";
import { BatteryIcon, Icon, SignalIcon, WifiIcon, back, clamp, crackPaths, mix } from "./screenArt";
import { fit, paintOf, STICK_ACCENT, textOn, textWidth, wrapPx, type Theme, type UiLook } from "./uiLook";

/**
 * UI ATOMS (06 §5.1): the small parts every screen kit is built from: status bar, app bar, avatar, chat bubble with
 * ticks and timestamp, typing dots, input bar, keyboard, button, notification banner, call buttons with a ringing
 * pulse, video player bar, like / comment counters, a map pin, a spinner, a badge, glass cracks and a tap ripple.
 *
 * All are SVG, drawn in the art style's look (uiLook.ts) and the kit's made-up theme, positioned in the kit's own
 * units (a phone screen is 1080 × 1920). Digits follow the reel's language (Bangla digits in a Bangla reel, in
 * timestamps too). Nothing reads the clock: every atom is a function of the numbers it is given.
 */

export type Ctx = { L: UiLook; T: Theme; lang: "bn" | "en"; uid: string; seed: number };

/** digits as the reel's language writes them */
export const dg = (C: Ctx, s: string | number) => (C.lang === "bn" ? toBanglaDigits(String(s)) : String(s));
/** a label in the reel's language */
export const say = (C: Ctx, en: string, bn: string) => (C.lang === "bn" ? bn : en);

/** outline props for the style (none when the colour is the same as the line would be) */
export const ol = (C: Ctx, w = 1) => (C.L.outline ? { stroke: C.L.ink, strokeWidth: C.L.line * w } : {});
/** a fill as the style paints it */
export const pf = (C: Ctx, c: string, accent = false) => paintOf(C.L, c, accent);

type TxtProps = { x: number; y: number; size: number; fill: string; children: React.ReactNode; weight?: number; anchor?: "start" | "middle" | "end"; opacity?: number; font?: string; italic?: boolean; spacing?: number };
export const Txt: React.FC<TxtProps> = ({ x, y, size, fill, children, weight = 500, anchor = "start", opacity = 1, font, italic, spacing }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={weight} textAnchor={anchor} opacity={opacity} fontFamily={font} fontStyle={italic ? "italic" : undefined} letterSpacing={spacing}>{children}</text>
);

/** a rounded box in the style: fill, outline, a soft shadow in Toon World */
export const Box: React.FC<{ C: Ctx; x: number; y: number; w: number; h: number; r?: number; fill: string; accent?: boolean; line?: number; opacity?: number; noShadow?: boolean }> = ({ C, x, y, w, h, r = 18, fill, accent, line = 1, opacity = 1, noShadow }) => {
  const rr = Math.min(r * C.L.round, h / 2, w / 2);
  return (
    <g opacity={opacity}>
      {C.L.shadow && !noShadow ? <rect x={x + 3} y={y + 7} width={w} height={h} rx={rr} fill="#000" opacity={0.16} /> : null}
      <rect x={x} y={y} width={w} height={h} rx={rr} fill={pf(C, fill, accent)} {...(line > 0 ? ol(C, line) : {})} />
    </g>
  );
};

// ───────────── tiny glyphs (drawn, no icon font) ─────────────
export type GlyphName = "back" | "phone" | "video" | "search" | "mic" | "send" | "heart" | "comment" | "share" | "home" | "menu" | "dots" | "camera" | "plus" | "lock" | "bell" | "attach" | "mute" | "speaker" | "flip" | "end" | "bookmark" | "eye" | "play" | "pause" | "folder" | "trash" | "x";

/** a simple line glyph `s` px tall centred at x,y */
export const Glyph: React.FC<{ name: GlyphName; x: number; y: number; s: number; color: string; fill?: boolean; w?: number }> = ({ name, x, y, s, color, fill, w }) => {
  const k = s / 40;
  const sw = (w ?? 3.6) / k;
  const st = { stroke: color, strokeWidth: sw, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const solid = { fill: color, stroke: color, strokeWidth: sw * 0.5, strokeLinejoin: "round" as const };
  let d: React.ReactNode;
  switch (name) {
    case "back": d = <path d="M8 -14 L-6 0 L8 14" {...st} />; break;
    case "phone": d = <path d="M-12 -16 C-16 -10 -14 2 -4 10 C4 18 12 18 16 13 L11 6 L5 9 C1 7 -5 1 -7 -4 L-4 -10 Z" {...(fill ? solid : st)} />; break;
    case "video": d = <><rect x={-16} y={-10} width={22} height={20} rx={4} {...(fill ? solid : st)} /><path d="M7 -3 L17 -9 V9 L7 3 Z" {...(fill ? solid : st)} /></>; break;
    case "search": d = <><circle cx={-3} cy={-3} r={10} {...st} /><path d="M5 5 L14 14" {...st} /></>; break;
    case "mic": d = <><rect x={-5} y={-16} width={10} height={20} rx={5} {...(fill ? solid : st)} /><path d="M-11 0 C-11 12 11 12 11 0 M0 9 V16" {...st} /></>; break;
    case "send": d = <path d="M-14 -13 L16 0 L-14 13 L-9 0 Z" {...(fill ? solid : st)} />; break;
    case "heart": d = <path d="M0 14 C-22 0 -14 -18 0 -7 C14 -18 22 0 0 14 Z" {...(fill ? solid : st)} />; break;
    case "comment": d = <path d="M-15 -11 H15 V8 H-2 L-10 15 V8 H-15 Z" {...(fill ? solid : st)} />; break;
    case "share": d = <path d="M-14 12 C-12 -2 -2 -6 6 -6 V-14 L17 -2 L6 9 V2 C-2 2 -9 5 -14 12 Z" {...(fill ? solid : st)} />; break;
    case "home": d = <path d="M-15 -1 L0 -14 L15 -1 M-11 -4 V13 H11 V-4" {...st} />; break;
    case "menu": d = <path d="M-14 -9 H14 M-14 0 H14 M-14 9 H14" {...st} />; break;
    case "dots": d = <><circle cy={-10} r={2.6} fill={color} /><circle r={2.6} fill={color} /><circle cy={10} r={2.6} fill={color} /></>; break;
    case "camera": d = <><rect x={-15} y={-9} width={30} height={21} rx={4} {...st} /><circle cy={1.5} r={6} {...st} /><path d="M-6 -9 L-3 -14 H3 L6 -9" {...st} /></>; break;
    case "plus": d = <path d="M0 -13 V13 M-13 0 H13" {...st} />; break;
    case "lock": d = <><rect x={-11} y={-3} width={22} height={17} rx={3} {...(fill ? solid : st)} /><path d="M-7 -3 V-8 C-7 -16 7 -16 7 -8 V-3" {...st} /></>; break;
    case "bell": d = <path d="M-11 8 C-10 -16 10 -16 11 8 L14 11 H-14 Z M-3 14 H3" {...(fill ? solid : st)} />; break;
    case "attach": d = <path d="M8 -6 L-5 7 C-9 11 -14 6 -10 2 L4 -12 C7 -15 12 -10 9 -7 L-4 6" {...st} />; break;
    case "mute": d = <><rect x={-5} y={-16} width={10} height={20} rx={5} {...st} /><path d="M-11 0 C-11 12 11 12 11 0 M-14 -14 L14 14" {...st} /></>; break;
    case "speaker": d = <><path d="M-14 -5 H-7 L2 -12 V12 L-7 5 H-14 Z" {...(fill ? solid : st)} /><path d="M7 -6 C10 -2 10 2 7 6 M11 -11 C17 -4 17 4 11 11" {...st} /></>; break;
    case "flip": d = <><path d="M-12 -4 A12 12 0 0 1 10 -8 M12 4 A12 12 0 0 1 -10 8" {...st} /><path d="M10 -14 V-8 H4 M-10 14 V8 H-4" {...st} /></>; break;
    case "end": d = <path d="M-16 4 C-12 -6 12 -6 16 4 L12 8 L6 4 V0 C2 -2 -2 -2 -6 0 V4 L-12 8 Z" {...solid} />; break;
    case "bookmark": d = <path d="M-9 -14 H9 V14 L0 7 L-9 14 Z" {...(fill ? solid : st)} />; break;
    case "eye": d = <><path d="M-16 0 C-8 -12 8 -12 16 0 C8 12 -8 12 -16 0 Z" {...st} /><circle r={4.5} fill={color} /></>; break;
    case "play": d = <path d="M-8 -12 L12 0 L-8 12 Z" {...solid} />; break;
    case "pause": d = <path d="M-6 -11 V11 M6 -11 V11" {...st} strokeWidth={sw * 1.6} />; break;
    case "folder": d = <path d="M-16 -10 H-4 L0 -6 H16 V12 H-16 Z" {...(fill ? solid : st)} />; break;
    case "trash": d = <path d="M-11 -9 H11 M-7 -9 L-6 13 H6 L7 -9 M-4 -9 V-13 H4 V-9" {...st} />; break;
    case "x": d = <path d="M-10 -10 L10 10 M10 -10 L-10 10" {...st} />; break;
  }
  return <g transform={`translate(${x} ${y}) scale(${k})`}>{d}</g>;
};

// ───────────── status bar ─────────────
/** time on the left, signal, Wi-Fi and battery on the right; `light` draws white icons for a dark screen */
export const StatusBar: React.FC<{ C: Ctx; w: number; clock: string; battery: number; signal: number; light: boolean; y?: number; h?: number }> = ({ C, w, clock, battery, signal, light, y = 0, h = 66 }) => {
  const col = light ? "#ffffff" : C.L.style === "ink" ? C.L.ink : "#1d1b2e";
  const paint = { color: col, ghost: mix(col, light ? "#000000" : "#ffffff", 0.6), line: 2 };
  const bars = Math.round((clamp(signal, 0, 100) * 4) / 100);
  const low = battery <= 15;
  return (
    <g transform={`translate(0 ${y})`}>
      <Txt x={40} y={h * 0.66} size={30} fill={col} weight={700}>{dg(C, clock)}</Txt>
      <g transform={`translate(${w - 300} ${h * 0.7})`}><SignalIcon S={38} bars={bars} paint={paint} /></g>
      <g transform={`translate(${w - 236} ${h * 0.74})`}><WifiIcon S={42} bars={signal > 30 ? 3 : signal > 0 ? 1 : 0} paint={paint} /></g>
      <Txt x={w - 112} y={h * 0.66} size={24} fill={col} weight={600} anchor="end">{dg(C, `${Math.round(battery)}%`)}</Txt>
      <g transform={`translate(${w - 72} ${h * 0.52})`}><BatteryIcon S={50} pct={battery} paint={{ ...paint, color: low ? pf(C, "#ef4444", true) : col }} /></g>
    </g>
  );
};

// ───────────── avatar ─────────────
/** a round avatar: the person's colour, a simple drawn face-and-shoulders, their initial; an online dot */
export const Avatar: React.FC<{ C: Ctx; x: number; y: number; r: number; person?: KitPerson | null; online?: boolean; initial?: boolean }> = ({ C, x, y, r, person, online, initial }) => {
  const base = pf(C, person?.color ?? "#8e5bd0");
  const skin = C.L.style === "stick" ? "#ffffff" : C.L.style === "ink" ? C.L.paper : "#c98e62";
  const letter = graphemes(person?.name ?? "?")[0] ?? "?";
  const clip = `${C.uid}av${Math.round(x)}_${Math.round(y)}_${Math.round(r)}`;
  return (
    <g>
      <defs><clipPath id={clip}><circle cx={x} cy={y} r={r} /></clipPath></defs>
      <circle cx={x} cy={y} r={r} fill={base} />
      {initial ? (
        <Txt x={x} y={y + r * 0.36} size={r} fill={textOn(C.L, base)} weight={700} anchor="middle">{letter}</Txt>
      ) : (
        <g clipPath={`url(#${clip})`}>
          <ellipse cx={x} cy={y + r * 1.05} rx={r * 0.82} ry={r * 0.62} fill={mix(base, "#000000", C.L.style === "stick" ? 0 : 0.25)} {...(C.L.style === "stick" || C.L.style === "ink" ? ol(C, 0.7) : {})} />
          <circle cx={x} cy={y - r * 0.12} r={r * 0.38} fill={skin} {...(C.L.style === "stick" || C.L.style === "ink" ? ol(C, 0.7) : {})} />
        </g>
      )}
      <circle cx={x} cy={y} r={r} fill="none" {...ol(C, 0.8)} />
      {online ? <circle cx={x + r * 0.7} cy={y + r * 0.7} r={r * 0.22} fill={pf(C, "#22c55e")} stroke="#ffffff" strokeWidth={r * 0.07} /> : null}
    </g>
  );
};

// ───────────── chat bubble ─────────────
export const BUBBLE = { size: 48, pad: 28, line: 1.28, timeSize: 22 } as const;

export type BubbleBox = { lines: string[]; w: number; h: number };
/** the size a bubble needs for its text (and a sender line in a group) */
export function bubbleBox(text: string, maxW: number, sender: boolean, size: number = BUBBLE.size): BubbleBox {
  const lines = wrapPx(text, (maxW - BUBBLE.pad * 2 - 16) / 1.06, size, 8);
  const tw = Math.max(...lines.map((l) => textWidth(l, size)), 150);
  const w = Math.min(maxW, tw * 1.06 + BUBBLE.pad * 2 + 16);
  const h = lines.length * size * BUBBLE.line + BUBBLE.pad * 1.3 + 26 + (sender ? 36 : 0);
  return { lines, w, h };
}

/** read ticks: one (sent), two (delivered), two coloured (read), a clock (sending) */
export const Ticks: React.FC<{ C: Ctx; x: number; y: number; status: MsgStatus; color: string; read: string }> = ({ C, x, y, status, color, read }) => {
  if (status === "sending") return <g><circle cx={x - 10} cy={y - 8} r={8} fill="none" stroke={color} strokeWidth={2.4} /><path d={`M${x - 10} ${y - 13} V${y - 8} H${x - 6}`} stroke={color} strokeWidth={2.4} fill="none" /></g>;
  const c = status === "read" ? read : color;
  const one = (dx: number) => <path d={`M${x - 26 + dx} ${y - 8} L${x - 19 + dx} ${y - 1} L${x - 6 + dx} ${y - 16}`} stroke={c} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  return <g>{one(0)}{status !== "sent" ? one(9) : null}</g>;
};

/**
 * A chat bubble whose TOP-left (or top-right when `mine`) is at x,y: tail, words, a timestamp in the reel's digits,
 * ticks on mine, a sender name in a group, a tombstone when deleted. `age` pops it in.
 */
export const Bubble: React.FC<{ C: Ctx; x: number; y: number; box: BubbleBox; mine: boolean; time: string; status?: MsgStatus; sender?: KitPerson | null; deleted?: boolean; age?: number; tail?: boolean }> = ({ C, x, y, box, mine, time, status = "read", sender, deleted, age = 9, tail = true }) => {
  const fill = mine ? C.T.me : C.T.them;
  const paint = pf(C, fill);
  const ink = deleted ? C.T.sub : textOn(C.L, paint);
  const s = back(clamp(age / 0.28));
  const bx = mine ? x - box.w : x;
  const ox = mine ? x : x;
  const r = 30 * C.L.round;
  const tailPath = mine
    ? `M${x - 20} ${y + box.h - 26} Q${x - 2} ${y + box.h - 4} ${x + 14} ${y + box.h} Q${x - 18} ${y + box.h + 2} ${x - 36} ${y + box.h - 10} Z`
    : `M${x + 20} ${y + box.h - 26} Q${x + 2} ${y + box.h - 4} ${x - 14} ${y + box.h} Q${x + 18} ${y + box.h + 2} ${x + 36} ${y + box.h - 10} Z`;
  const subCol = mine ? mix(ink, paint, 0.35) : C.T.sub;
  let ty = y + BUBBLE.pad + BUBBLE.size * 0.9;
  return (
    <g transform={`translate(${ox} ${y + box.h}) scale(${s}) translate(${-ox} ${-(y + box.h)})`} opacity={clamp(age / 0.12)}>
      {C.L.shadow ? <rect x={bx + 2} y={y + 6} width={box.w} height={box.h} rx={r} fill="#000" opacity={0.1} /> : null}
      {tail ? <path d={tailPath} fill={paint} {...ol(C, 0.8)} /> : null}
      <rect x={bx} y={y} width={box.w} height={box.h} rx={r} fill={paint} {...ol(C, 0.8)} />
      {sender && !mine ? (() => { const sy = ty - 4; ty += 36; return <Txt x={bx + BUBBLE.pad} y={sy} size={27} fill={pf(C, sender.color ?? C.T.accent, true)} weight={700}>{fit(sender.name, box.w - BUBBLE.pad * 2, 27)}</Txt>; })() : null}
      {deleted ? (
        <Txt x={bx + BUBBLE.pad} y={ty} size={BUBBLE.size * 0.86} fill={ink} italic>{say(C, "🚫 This message was deleted", "🚫 এই মেসেজটি মুছে ফেলা হয়েছে")}</Txt>
      ) : box.lines.map((l, i) => <Txt key={i} x={bx + BUBBLE.pad} y={ty + i * BUBBLE.size * BUBBLE.line} size={BUBBLE.size} fill={ink}>{l}</Txt>)}
      <Txt x={bx + box.w - BUBBLE.pad - (mine ? 34 : 0)} y={y + box.h - 16} size={BUBBLE.timeSize} fill={subCol} anchor="end">{dg(C, time)}</Txt>
      {mine && !deleted ? <Ticks C={C} x={bx + box.w - BUBBLE.pad + 6} y={y + box.h - 14} status={status} color={subCol} read={C.L.style === "stick" ? STICK_ACCENT : C.L.style === "ink" ? C.L.ink : "#6fe3ff"} /> : null}
    </g>
  );
};

/** three bouncing dots in a small bubble (the other side is typing) */
export const TypingDots: React.FC<{ C: Ctx; x: number; y: number; sec: number }> = ({ C, x, y, sec }) => {
  const fill = pf(C, C.T.them);
  const dot = textOn(C.L, fill) === "#ffffff" ? "#d0d4e4" : C.L.style === "ink" ? C.L.ink : "#8a8fa6";
  return (
    <g>
      <rect x={x} y={y} width={150} height={78} rx={39} fill={fill} {...ol(C, 0.8)} />
      {[0, 1, 2].map((i) => {
        const b = Math.max(0, Math.sin(sec * 9 - i * 0.9));
        return <circle key={i} cx={x + 42 + i * 33} cy={y + 41 - b * 10} r={10} fill={dot} opacity={0.55 + b * 0.45} />;
      })}
    </g>
  );
};

// ───────────── input bar and keyboard ─────────────
/** the message input: the draft typed so far with a blinking caret, a send button that lights when there is text */
export const InputBar: React.FC<{ C: Ctx; y: number; w: number; draft: string; sec: number; placeholder?: string; h?: number }> = ({ C, y, w, draft, sec, placeholder, h = 104 }) => {
  const field = C.T.dark ? "#262a36" : "#ffffff";
  const ink = C.L.style === "ink" ? C.L.ink : C.T.dark ? "#eef0f7" : "#1d1b2e";
  const size = 38;
  const maxW = w - 270;
  const shown = textWidth(draft, size) > maxW ? `…${fitEnd(draft, maxW - 20, size)}` : draft;
  const caret = Math.floor(sec * 2.2) % 2 === 0;
  const cx = 104 + Math.min(maxW, textWidth(shown, size)) + 4;
  return (
    <g>
      <rect x={0} y={y} width={w} height={h + 40} fill={pf(C, C.T.dark ? "#171a22" : "#f4f5fa")} />
      <Box C={C} x={24} y={y + 14} w={w - 170} h={h - 24} r={40} fill={field} noShadow />
      <Glyph name="plus" x={70} y={y + h / 2 + 2} s={34} color={C.T.sub} />
      {draft ? <Txt x={104} y={y + h / 2 + 15} size={size} fill={ink}>{shown}</Txt> : <Txt x={104} y={y + h / 2 + 14} size={size} fill={C.T.sub} opacity={0.8}>{placeholder ?? say(C, "Message", "মেসেজ লিখুন")}</Txt>}
      {draft && caret ? <rect x={cx} y={y + h / 2 - 22} width={3.5} height={46} fill={pf(C, C.T.accent, true)} /> : null}
      <circle cx={w - 76} cy={y + h / 2 + 2} r={44} fill={pf(C, C.T.accent, true)} {...ol(C, 0.8)} />
      <Glyph name={draft ? "send" : "mic"} x={w - 74} y={y + h / 2 + 2} s={40} color="#ffffff" fill />
    </g>
  );
};

/** the tail of a long string that fits `maxW` */
function fitEnd(text: string, maxW: number, size: number): string {
  const g = graphemes(text);
  let out = "";
  for (let i = g.length - 1; i >= 0; i--) {
    if (textWidth(g[i] + out, size) > maxW) break;
    out = g[i] + out;
  }
  return out;
}

const KEYS_EN = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const KEYS_BN = [["ঙ", "য", "ড", "প", "ট", "চ", "জ", "হ", "গ", "ড়"], ["ৃ", "ু", "ি", "া", "্", "ব", "ক", "ত", "দ"], ["ো", "ে", "র", "ন", "স", "ম", "শ"]];

/** an on-screen keyboard; the key just typed lights up (the last letter of the draft) */
export const Keyboard: React.FC<{ C: Ctx; y: number; w: number; h: number; keyHit: string | null; bangla: boolean }> = ({ C, y, w, h, keyHit, bangla }) => {
  const bg = pf(C, C.T.dark ? "#1b1e27" : "#d9dce6");
  const key = pf(C, C.T.dark ? "#3a3f4f" : "#ffffff");
  const ink = C.L.style === "ink" ? C.L.ink : C.T.dark ? "#f2f3f8" : "#1d1b2e";
  const rows: string[][] = bangla ? KEYS_BN : KEYS_EN.map((r) => r.split(""));
  const hit = (keyHit ?? "").toLowerCase();
  const rowH = (h - 40) / 4;
  const kw = (w - 30) / 10;
  return (
    <g>
      <rect x={0} y={y} width={w} height={h} fill={bg} />
      {rows.map((row, ri) => {
        const x0 = (w - row.length * kw) / 2;
        return row.map((k, ki) => {
          const on = hit && (k === hit || hit.includes(k));
          return (
            <g key={`${ri}.${ki}`}>
              <rect x={x0 + ki * kw + 5} y={y + 14 + ri * rowH} width={kw - 10} height={rowH - 14} rx={12} fill={on ? pf(C, C.T.accent, true) : key} {...(C.L.style === "stick" || C.L.style === "ink" ? ol(C, 0.5) : {})} />
              <Txt x={x0 + ki * kw + kw / 2} y={y + 14 + ri * rowH + rowH * 0.58} size={rowH * 0.42} fill={on ? "#ffffff" : ink} anchor="middle">{bangla && /^[ািীুূৃেৈোৌ্]$/.test(k) ? `◌${k}` : bangla ? k : k.toUpperCase()}</Txt>
            </g>
          );
        });
      })}
      {/* space bar row */}
      <rect x={w * 0.25} y={y + 14 + 3 * rowH} width={w * 0.5} height={rowH - 14} rx={12} fill={key} {...(C.L.style === "stick" || C.L.style === "ink" ? ol(C, 0.5) : {})} />
      <Txt x={w / 2} y={y + 14 + 3 * rowH + rowH * 0.56} size={rowH * 0.3} fill={C.T.sub} anchor="middle">{bangla ? "বাংলা" : "space"}</Txt>
      <rect x={30} y={y + 14 + 3 * rowH} width={w * 0.2} height={rowH - 14} rx={12} fill={pf(C, C.T.dark ? "#2b2f3c" : "#c4c8d4")} />
      <Txt x={30 + w * 0.1} y={y + 14 + 3 * rowH + rowH * 0.56} size={rowH * 0.3} fill={ink} anchor="middle">{bangla ? "১২৩" : "123"}</Txt>
    </g>
  );
};

// ───────────── buttons, banners, badges ─────────────
export type ButtonKind = "primary" | "ghost" | "danger" | "ok";
export const Button: React.FC<{ C: Ctx; x: number; y: number; w: number; h: number; label: string; kind?: ButtonKind; pressed?: number; size?: number }> = ({ C, x, y, w, h, label, kind = "primary", pressed = 0, size }) => {
  const fill = kind === "ghost" ? (C.T.dark ? "#2b2f3c" : "#ffffff") : kind === "danger" ? "#e0393e" : kind === "ok" ? "#22a06b" : C.T.accent;
  const p = pf(C, fill, kind !== "ghost");
  const s = 1 - 0.06 * Math.sin(clamp(pressed) * Math.PI);
  return (
    <g transform={`translate(${x + w / 2} ${y + h / 2}) scale(${s}) translate(${-(x + w / 2)} ${-(y + h / 2)})`}>
      <Box C={C} x={x} y={y} w={w} h={h} r={h / 2} fill={p} line={1} />
      <Txt x={x + w / 2} y={y + h * 0.64} size={size ?? h * 0.4} fill={textOn(C.L, p)} weight={700} anchor="middle">{fit(label, w - 30, size ?? h * 0.4)}</Txt>
    </g>
  );
};

/** a red count badge ("3", "99+") */
export const Badge: React.FC<{ C: Ctx; x: number; y: number; n: number; r?: number }> = ({ C, x, y, n, r = 22 }) => {
  const label = n > 99 ? "99+" : String(Math.max(0, Math.round(n)));
  const w = Math.max(r * 2, textWidth(label, r * 1.15) + r);
  return (
    <g>
      <rect x={x - w / 2} y={y - r} width={w} height={r * 2} rx={r} fill={pf(C, "#e0393e", true)} stroke="#ffffff" strokeWidth={3} />
      <Txt x={x} y={y + r * 0.42} size={r * 1.15} fill="#ffffff" weight={700} anchor="middle">{dg(C, label)}</Txt>
    </g>
  );
};

/**
 * A notification banner that slides down from the top (age 0 → in over 0.35 s): an app icon, the sender or app,
 * "now" or "2m", the text in two lines at most.
 */
export const NoteBanner: React.FC<{ C: Ctx; x: number; y: number; w: number; app: string; title: string; text: string; age: number; color?: string; icon?: string; slide?: boolean; when?: string }> = ({ C, x, y, w, app, title, text, age, color, icon = "bell", slide = true, when }) => {
  const p = slide ? back(clamp(age / 0.38)) : 1;
  const dy = (1 - p) * -260;
  const lines = wrapPx(text, w - 170, 34, 2);
  const h = 118 + lines.length * 42;
  const fill = C.T.dark ? "#f5f6fb" : "#ffffff";
  const ink = C.L.style === "ink" ? C.L.ink : "#1d1b2e";
  return (
    <g transform={`translate(0 ${dy})`} opacity={clamp(age / 0.15)}>
      <Box C={C} x={x} y={y} w={w} h={h} r={34} fill={fill} opacity={0.97} />
      <rect x={x + 28} y={y + 26} width={64} height={64} rx={16 * C.L.round} fill={pf(C, color ?? C.T.accent, true)} {...ol(C, 0.6)} />
      <g transform={`translate(${x + 60} ${y + 58})`}><Icon name={icon} size={40} fill="#ffffff" ink="none" line={0} mark={pf(C, color ?? C.T.accent, true)} /></g>
      <Txt x={x + 112} y={y + 52} size={26} fill={C.L.style === "ink" ? C.L.ink : "#6b6f86"} weight={600}>{fit(app.toUpperCase(), w - 300, 26)}</Txt>
      <Txt x={x + w - 30} y={y + 52} size={24} fill={"#8a8fa6"} anchor="end">{when ?? say(C, "now", "এখন")}</Txt>
      <Txt x={x + 112} y={y + 92} size={34} fill={ink} weight={700}>{fit(title, w - 150, 34)}</Txt>
      {lines.map((l, i) => <Txt key={i} x={x + 112} y={y + 134 + i * 42} size={33} fill={ink}>{l}</Txt>)}
    </g>
  );
};

// ───────────── call ─────────────
export type CallBtn = "accept" | "decline" | "mute" | "speaker" | "video" | "end" | "flip";
/** a round call button with its glyph and a label under it */
export const CallButton: React.FC<{ C: Ctx; x: number; y: number; r: number; kind: CallBtn; label?: string; wiggle?: number }> = ({ C, x, y, r, kind, label, wiggle = 0 }) => {
  const fill = kind === "accept" ? "#22c55e" : kind === "decline" || kind === "end" ? "#e0393e" : "#ffffff";
  const p = pf(C, fill, kind === "decline" || kind === "end");
  const glyphCol = kind === "accept" || kind === "decline" || kind === "end" ? "#ffffff" : C.L.style === "ink" ? C.L.ink : "#1d1b2e";
  const g: GlyphName = kind === "accept" ? "phone" : kind === "decline" || kind === "end" ? "end" : kind === "mute" ? "mute" : kind === "speaker" ? "speaker" : kind === "flip" ? "flip" : "video";
  return (
    <g transform={`translate(${x} ${y}) rotate(${wiggle})`}>
      <circle r={r} fill={p} {...ol(C, 1)} opacity={kind === "mute" || kind === "speaker" || kind === "video" || kind === "flip" ? 0.92 : 1} />
      <Glyph name={g} x={0} y={0} s={r * 0.95} color={glyphCol} fill />
      {label ? <Txt x={0} y={r + 50} size={28} fill={C.T.sub} anchor="middle">{label}</Txt> : null}
    </g>
  );
};

/** rings that pulse out from an avatar while a call rings */
export const Pulse: React.FC<{ x: number; y: number; r: number; sec: number; color: string }> = ({ x, y, r, sec, color }) => (
  <g>
    {[0, 1, 2].map((i) => {
      const u = (sec * 0.8 + i / 3) % 1;
      return <circle key={i} cx={x} cy={y} r={r * (1 + u * 0.9)} fill="none" stroke={color} strokeWidth={6} opacity={(1 - u) * 0.55} />;
    })}
  </g>
);

// ───────────── video player bar, counters ─────────────
/** a thin progress bar with a knob and "0:12 / 0:45" (a video, a voice note) */
export const VideoBar: React.FC<{ C: Ctx; x: number; y: number; w: number; p: number; total: number; light?: boolean; times?: boolean }> = ({ C, x, y, w, p, total, light = true, times = true }) => {
  const col = light ? "#ffffff" : C.L.style === "ink" ? C.L.ink : "#1d1b2e";
  const acc = pf(C, C.T.accent, true);
  const u = clamp(p);
  const tt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return (
    <g>
      <rect x={x} y={y - 4} width={w} height={8} rx={4} fill={col} opacity={0.35} />
      <rect x={x} y={y - 4} width={w * u} height={8} rx={4} fill={acc} />
      <circle cx={x + w * u} cy={y} r={13} fill={acc} stroke={col} strokeWidth={3} />
      {times ? <Txt x={x} y={y + 44} size={26} fill={col}>{dg(C, `${tt(total * u)} / ${tt(total)}`)}</Txt> : null}
    </g>
  );
};

/** an icon with a rolling count under (vertical, a short-video rail) or beside it; bumps when it just changed */
export const Counter: React.FC<{ C: Ctx; x: number; y: number; glyph: GlyphName; value: string; age?: number; vertical?: boolean; color: string; on?: boolean; size?: number }> = ({ C, x, y, glyph, value, age = 9, vertical, color, on, size = 54 }) => {
  const bump = age < 0.35 ? 1 + 0.25 * Math.sin((age / 0.35) * Math.PI) : 1;
  const gc = on ? pf(C, "#ff3d6e", true) : color;
  return vertical ? (
    <g>
      <g transform={`translate(${x} ${y}) scale(${bump}) translate(${-x} ${-y})`}><Glyph name={glyph} x={x} y={y} s={size} color={gc} fill={on || glyph === "heart" ? !!on : false} w={4} /></g>
      <Txt x={x} y={y + size * 0.95} size={size * 0.48} fill={color} weight={700} anchor="middle">{dg(C, value)}</Txt>
    </g>
  ) : (
    <g>
      <g transform={`translate(${x} ${y}) scale(${bump}) translate(${-x} ${-y})`}><Glyph name={glyph} x={x} y={y} s={size} color={gc} fill={!!on} w={3.6} /></g>
      <Txt x={x + size * 0.75} y={y + size * 0.3} size={size * 0.62} fill={color} weight={600}>{dg(C, value)}</Txt>
    </g>
  );
};

// ───────────── map pin, spinner, ripple, crack ─────────────
/** a map pin that drops in (age 0 → lands with a bounce) and a shadow */
export const MapPin: React.FC<{ C: Ctx; x: number; y: number; s: number; color?: string; age?: number }> = ({ C, x, y, s, color = "#e0393e", age = 9 }) => {
  const u = clamp(age / 0.45);
  const drop = (1 - back(u)) * -s * 2.2;
  const p = pf(C, color, true);
  return (
    <g>
      <ellipse cx={x} cy={y + 4} rx={s * 0.32 * (0.4 + 0.6 * u)} ry={s * 0.1} fill="#000" opacity={0.22 * u} />
      <g transform={`translate(${x} ${y + drop})`}>
        <path d={`M0 0 C${-s * 0.15} ${-s * 0.35} ${-s * 0.42} ${-s * 0.55} ${-s * 0.42} ${-s * 0.82} A${s * 0.42} ${s * 0.42} 0 1 1 ${s * 0.42} ${-s * 0.82} C${s * 0.42} ${-s * 0.55} ${s * 0.15} ${-s * 0.35} 0 0 Z`} fill={p} {...ol(C, 1)} />
        <circle cy={-s * 0.82} r={s * 0.16} fill="#ffffff" />
      </g>
    </g>
  );
};

/** a loading spinner: an arc chasing round */
export const Spinner: React.FC<{ C: Ctx; x: number; y: number; r: number; sec: number; color?: string }> = ({ C, x, y, r, sec, color }) => {
  const c = color ?? pf(C, C.T.accent, true);
  const a0 = sec * 420, span = 90 + 140 * (0.5 + 0.5 * Math.sin(sec * 4));
  const pt = (a: number) => [x + r * Math.cos((a * Math.PI) / 180), y + r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = pt(a0), [x1, y1] = pt(a0 + span);
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="none" stroke={c} strokeWidth={r * 0.18} opacity={0.18} />
      <path d={`M${x0} ${y0} A${r} ${r} 0 ${span > 180 ? 1 : 0} 1 ${x1} ${y1}`} fill="none" stroke={c} strokeWidth={r * 0.18} strokeLinecap="round" />
    </g>
  );
};

/** a finger-tap ripple (age 0..0.5 s) */
export const Ripple: React.FC<{ x: number; y: number; age: number; color?: string }> = ({ x, y, age, color = "#ffffff" }) => {
  if (age < 0 || age > 0.6) return null;
  const u = age / 0.6;
  return (
    <g>
      <circle cx={x} cy={y} r={30 + 60 * u} fill={color} opacity={0.35 * (1 - u)} />
      <circle cx={x} cy={y} r={26} fill={color} opacity={0.5 * (1 - u)} />
    </g>
  );
};

/** cracked glass over a w × h screen, growing out over 0.25 s from `age` 0 */
export const Crack: React.FC<{ w: number; h: number; age: number; seed: number }> = ({ w, h, age, seed }) => {
  if (age < 0) return null;
  const grow = clamp(age / 0.25);
  const paths = crackPaths(w * 0.62, h * 0.38, Math.max(w, h) * 0.6, seed % 997, grow);
  return (
    <g>
      {paths.map((d, i) => <path key={`s${i}`} d={d} stroke="#000" strokeWidth={6} fill="none" opacity={0.25} />)}
      {paths.map((d, i) => <path key={i} d={d} stroke="#ffffff" strokeWidth={3} fill="none" opacity={0.85} />)}
      <circle cx={w * 0.62} cy={h * 0.38} r={16 * grow} fill="#ffffff" opacity={0.6} />
    </g>
  );
};

/** "LIVE" or "REC" pill with a blinking dot */
export const LivePill: React.FC<{ C: Ctx; x: number; y: number; label: string; sec: number; size?: number }> = ({ C, x, y, label, sec, size = 30 }) => {
  const w = textWidth(label, size) + size * 1.8;
  const on = Math.floor(sec * 2) % 2 === 0;
  return (
    <g>
      <rect x={x} y={y} width={w} height={size * 1.5} rx={size * 0.4} fill={pf(C, "#e0393e", true)} {...ol(C, 0.6)} />
      <circle cx={x + size * 0.62} cy={y + size * 0.75} r={size * 0.22} fill="#ffffff" opacity={on ? 1 : 0.3} />
      <Txt x={x + size * 1.05} y={y + size * 1.1} size={size} fill="#ffffff" weight={800}>{label}</Txt>
    </g>
  );
};
