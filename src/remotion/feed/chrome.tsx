import React from "react";
import { FONT_STACK } from "../fonts";
import { localizeDigits } from "../utils";
import type { ShowFormat, ShowPlan } from "./contract";

/**
 * Show-in-show graphics: what turns a shot into a broadcast. A talk show's name straps and topic, a news bulletin's
 * headline box and crawl, a game show's question card and timer, a cooking show's step cards. Every channel, show
 * name and colour here is made up for Reelbari: no real channel, logo or broadcast package is copied.
 *
 * The graphics are laid out in any box: the whole 9:16 frame (the shot IS the show) or a TV's glass (the show plays
 * on a screen in the room). A tall box keeps everything in the middle band, clear of a reel app's own buttons at
 * the top and bottom; a wide box lays them out the way a television does.
 * Nothing flashes: straps slide, a dot breathes, an answer turns green over a few frames.
 */

export type Lang = "bn" | "en";
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

/** each format's own made-up channel look */
export const SHOW_LOOK: Record<ShowFormat, { main: string; deep: string; hi: string; text: string; title: Record<Lang, string> }> = {
  news: { main: "#d62839", deep: "#12263a", hi: "#ffffff", text: "#ffffff", title: { bn: "সন্ধ্যার খবর", en: "Evening News" } },
  talk: { main: "#b5179e", deep: "#240046", hi: "#ffd166", text: "#ffffff", title: { bn: "রাতের আড্ডা", en: "Late Night Adda" } },
  game: { main: "#3a0ca3", deep: "#10002b", hi: "#ffd60a", text: "#ffffff", title: { bn: "প্রশ্নের খেলা", en: "The Question Game" } },
  cooking: { main: "#e85d04", deep: "#2d6a4f", hi: "#fff1d6", text: "#ffffff", title: { bn: "আজকের রান্না", en: "Today's Kitchen" } },
};
const WORD: Record<Lang, Record<string, string>> = {
  bn: { live: "সরাসরি", breaking: "ব্রেকিং নিউজ", latest: "সর্বশেষ", topic: "আজকের বিষয়", step: "ধাপ", question: "প্রশ্ন", noSignal: "সিগন্যাল নেই" },
  en: { live: "LIVE", breaking: "BREAKING", latest: "LATEST", topic: "TONIGHT", step: "STEP", question: "QUESTION", noSignal: "NO SIGNAL" },
};
export const wordFor = (lang: Lang, k: string) => WORD[lang][k] ?? k;
const OPTION_MARKS: Record<Lang, string[]> = { bn: ["ক", "খ", "গ", "ঘ"], en: ["A", "B", "C", "D"] };

/** the LIVE pill: a dot that breathes (never blinks) and the word */
const LivePill: React.FC<{ u: number; frame: number; lang: Lang; x: number; y: number }> = ({ u, frame, lang, x, y }) => {
  const dot = 0.6 + 0.4 * Math.cos(frame / 10);
  return (
    <div style={{ position: "absolute", left: x, top: y, display: "flex", alignItems: "center", gap: 10 * u, padding: `${6 * u}px ${18 * u}px`, background: "rgba(10,10,18,0.72)", borderRadius: 40 * u, fontFamily: FONT_STACK, fontWeight: 700, fontSize: 32 * u, color: "#fff" }}>
      <div style={{ width: 18 * u, height: 18 * u, borderRadius: "50%", background: "#ff3b3b", opacity: dot }} />
      {wordFor(lang, "live")}
    </div>
  );
};

/** the channel's bug: the show's name in a tag */
const Bug: React.FC<{ u: number; text: string; look: (typeof SHOW_LOOK)[ShowFormat]; x: number; y: number; right?: boolean }> = ({ u, text, look, x, y, right }) => (
  <div style={{ position: "absolute", ...(right ? { right: x } : { left: x }), top: y, padding: `${8 * u}px ${22 * u}px`, background: look.main, color: look.text, fontFamily: FONT_STACK, fontWeight: 800, fontSize: 34 * u, borderRadius: 14 * u, borderBottom: `${5 * u}px solid ${look.hi}`, boxShadow: `0 ${4 * u}px ${14 * u}px rgba(0,0,0,0.35)`, whiteSpace: "nowrap" }}>{text}</div>
);

/** a name strap: slides in from the left at its time, holds, slides away */
const Strap: React.FC<{ u: number; w: number; y: number; name: string; role?: string; look: (typeof SHOW_LOOK)[ShowFormat]; k: number }> = ({ u, w, y, name, role, look, k }) => {
  if (k <= 0) return null;
  const bw = Math.min(w - 60 * u, 820 * u);
  return (
    <div style={{ position: "absolute", left: 40 * u, top: y, width: bw, transform: `translateX(${(-(1 - easeOut(k)) * (bw + 80 * u)).toFixed(1)}px)`, fontFamily: FONT_STACK }}>
      <div style={{ background: look.main, color: look.text, fontWeight: 800, fontSize: 52 * u, padding: `${10 * u}px ${26 * u}px`, borderRadius: `${12 * u}px ${12 * u}px 0 0`, whiteSpace: "nowrap", overflow: "hidden" }}>{name}</div>
      {role ? <div style={{ background: look.hi, color: look.deep, fontWeight: 700, fontSize: 34 * u, padding: `${6 * u}px ${26 * u}px`, borderRadius: `0 0 ${12 * u}px ${12 * u}px`, whiteSpace: "nowrap", overflow: "hidden", display: "inline-block", minWidth: "60%" }}>{role}</div> : null}
    </div>
  );
};

/** news: the crawl along the bottom, at a constant speed */
const Ticker: React.FC<{ u: number; w: number; y: number; text: string; frame: number; look: (typeof SHOW_LOOK)[ShowFormat]; lang: Lang; tagKey?: string }> = ({ u, w, y, text, frame, look, lang, tagKey = "breaking" }) => {
  const fs = 34 * u, tag = wordFor(lang, tagKey);
  const unit = text.length * fs * 0.62 + 120 * u;
  const x = -((frame * 4.2 * u) % unit);
  return (
    <div style={{ position: "absolute", left: 0, top: y, width: w, height: fs * 1.7, background: look.hi, overflow: "hidden", display: "flex", alignItems: "center", fontFamily: FONT_STACK, borderTop: `${4 * u}px solid ${look.main}` }}>
      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, display: "flex", alignItems: "center", transform: `translateX(${(x + 230 * u).toFixed(1)}px)`, whiteSpace: "nowrap", fontSize: fs, fontWeight: 700, color: look.deep }}>
        {[0, 1, 2, 3].map((i) => <span key={i} style={{ paddingRight: 120 * u }}>{text}</span>)}
      </div>
      <div style={{ position: "relative", zIndex: 1, height: "100%", display: "flex", alignItems: "center", padding: `0 ${18 * u}px`, background: look.main, color: "#fff", fontWeight: 800, fontSize: fs * 0.9, whiteSpace: "nowrap" }}>{tag}</div>
    </div>
  );
};

/** game: the question card, its four options and a timer ring; the answer turns green when it is revealed */
const QuestionCard: React.FC<{ u: number; w: number; y: number; q: NonNullable<ShowPlan["question"]>; f: number; dur: number; look: (typeof SHOW_LOOK)[ShowFormat]; lang: Lang }> = ({ u, w, y, q, f, dur, look, lang }) => {
  const k = easeOut((f - q.t * dur) / 10);
  if (k <= 0) return null;
  const reveal = q.answer !== undefined ? clamp((f - (q.reveal ?? 0.75) * dur) / 8) : 0;
  const left = (q.reveal ?? 0.9) * dur - f, total = Math.max(1, ((q.reveal ?? 0.9) - q.t) * dur);
  const ring = clamp(left / total);
  const cw = Math.min(w - 60 * u, 980 * u), x = (w - cw) / 2;
  const marks = OPTION_MARKS[lang];
  return (
    <div style={{ position: "absolute", left: x, top: y, width: cw, opacity: k, transform: `translateY(${((1 - k) * 40 * u).toFixed(1)}px)`, fontFamily: FONT_STACK }}>
      <div style={{ position: "relative", background: look.deep, color: "#fff", border: `${5 * u}px solid ${look.hi}`, borderRadius: 26 * u, padding: `${22 * u}px ${110 * u}px ${22 * u}px ${30 * u}px`, fontSize: 44 * u, fontWeight: 700, lineHeight: 1.3 }}>
        {q.text}
        <svg width={84 * u} height={84 * u} viewBox="0 0 84 84" style={{ position: "absolute", right: 16 * u, top: "50%", transform: "translateY(-50%)" }}>
          <circle cx={42} cy={42} r={34} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={9} />
          <circle cx={42} cy={42} r={34} fill="none" stroke={look.hi} strokeWidth={9} strokeDasharray={213.6} strokeDashoffset={(1 - ring) * 213.6} transform="rotate(-90 42 42)" strokeLinecap="round" />
          <text x={42} y={54} textAnchor="middle" fontSize={32} fontWeight={800} fill="#fff" fontFamily={FONT_STACK}>{localizeDigits(String(Math.max(0, Math.ceil(left / 30))), lang)}</text>
        </svg>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 * u, marginTop: 16 * u }}>
        {q.options.map((o, i) => {
          const right = q.answer === i;
          const bg = right && reveal > 0 ? `rgba(46, 196, 110, ${(0.25 + 0.75 * reveal).toFixed(3)})` : look.main;
          return (
            <div key={i} style={{ background: bg, color: "#fff", borderRadius: 18 * u, padding: `${14 * u}px ${18 * u}px`, fontSize: 36 * u, fontWeight: 700, display: "flex", gap: 12 * u, alignItems: "center", opacity: q.answer !== undefined && !right ? 1 - 0.5 * reveal : 1, border: `${3 * u}px solid ${right && reveal > 0 ? "#b7f5cf" : "rgba(255,255,255,0.35)"}` }}>
              <span style={{ color: look.hi, fontWeight: 800 }}>{marks[i]}</span>{o}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** cooking: one step card after another across the shot, with the step number */
const StepCard: React.FC<{ u: number; w: number; y: number; steps: string[]; f: number; dur: number; look: (typeof SHOW_LOOK)[ShowFormat]; lang: Lang }> = ({ u, w, y, steps, f, dur, look, lang }) => {
  const n = steps.length, span = dur / n, i = Math.min(n - 1, Math.max(0, Math.floor(f / span)));
  const k = easeOut((f - i * span) / 9);
  const cw = Math.min(w - 80 * u, 900 * u);
  return (
    <div style={{ position: "absolute", left: (w - cw) / 2, top: y, width: cw, fontFamily: FONT_STACK, opacity: k, transform: `translateY(${((1 - k) * 30 * u).toFixed(1)}px)` }}>
      <div style={{ display: "flex", alignItems: "stretch", borderRadius: 22 * u, overflow: "hidden", boxShadow: `0 ${6 * u}px ${18 * u}px rgba(0,0,0,0.3)` }}>
        <div style={{ background: look.main, color: "#fff", padding: `${16 * u}px ${22 * u}px`, fontWeight: 800, fontSize: 36 * u, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", lineHeight: 1.1 }}>
          <span style={{ fontSize: 26 * u }}>{wordFor(lang, "step")}</span>{localizeDigits(String(i + 1), lang)}
        </div>
        <div style={{ flex: 1, background: look.hi, color: look.deep, padding: `${16 * u}px ${24 * u}px`, fontWeight: 700, fontSize: 42 * u, display: "flex", alignItems: "center" }}>{steps[i]}</div>
      </div>
      <div style={{ display: "flex", gap: 8 * u, marginTop: 10 * u, justifyContent: "center" }}>
        {steps.map((_, j) => <div key={j} style={{ width: 16 * u, height: 16 * u, borderRadius: "50%", background: j <= i ? look.main : "rgba(255,255,255,0.6)" }} />)}
      </div>
    </div>
  );
};

/** the straps' timing: each holds until the next one (or its own length), never under 1.5 s */
function strapK(show: ShowPlan, i: number, f: number, dur: number, fps: number): number {
  const s = show.lowerThirds[i], f0 = s.t * dur;
  const next = show.lowerThirds[i + 1];
  const f1 = s.d !== undefined ? f0 + s.d * dur : next ? next.t * dur : f0 + Math.max(fps * 3, dur * 0.4);
  const end = Math.max(f0 + fps * 1.5, f1);
  return Math.min(clamp((f - f0) / 9), clamp((end - f) / 8));
}

/**
 * A show's graphics laid over a w x h box at frame `f` of a `dur`-frame shot (the box is the frame or a screen).
 */
/** `board`: an explainer board covers the frame's top (visual/VisualLayer): the LIVE pill and the channel bug, which
 * sit there, are left out rather than peek out from under it */
export const ShowChrome: React.FC<{ show: ShowPlan; w: number; h: number; f: number; dur: number; fps: number; lang: Lang; board?: boolean }> = ({ show, w, h, f, dur, fps, lang, board }) => {
  const look = SHOW_LOOK[show.format];
  const tall = h > w * 1.2;
  const u = Math.max(0.12, Math.min(w, tall ? 1080 : h * 1.9) / 1080);
  const title = show.title ?? look.title[lang];
  // a tall frame keeps its graphics in the middle band, clear of a reel app's own buttons
  const top = tall ? h * 0.07 : 22 * u;
  const strapY = tall ? h * 0.52 : h - (show.ticker ? 200 : 150) * u;
  const tickerY = tall ? h * 0.705 : h - 60 * u;
  const strapIdx = show.lowerThirds.map((_, i) => strapK(show, i, f, dur, fps));
  // the headline's room beside its BREAKING tag, and a size that fits it on one line where it can (about 0.56 em a letter)
  const headRoom = w - 60 * u - (lang === "bn" ? 230 : 190) * u - 36 * u;
  const headFs = Math.max(36 * u, Math.min(40 * u, headRoom / Math.max(1, (show.headline ?? "").length * 0.56)));
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden", pointerEvents: "none" }}>
      {show.live && !board ? <LivePill u={u} frame={f} lang={lang} x={30 * u} y={top} /> : null}
      {board ? null : <Bug u={u} text={title} look={look} x={30 * u} y={top} right />}
      {show.format === "news" && show.headline ? (
        <div style={{ position: "absolute", left: 30 * u, right: 30 * u, top: tall ? h * 0.64 : h - 260 * u, display: "flex", fontFamily: FONT_STACK, opacity: easeOut(f / 10) }}>
          <div style={{ background: look.main, color: "#fff", fontWeight: 800, fontSize: 34 * u, padding: `${10 * u}px ${18 * u}px`, whiteSpace: "nowrap" }}>{wordFor(lang, "breaking")}</div>
          {/* a long headline shrinks, then takes a second line, rather than running off the frame's edge */}
          <div style={{ flex: 1, background: "rgba(255,255,255,0.95)", color: look.deep, fontWeight: 800, fontSize: headFs, lineHeight: 1.2, padding: `${8 * u}px ${18 * u}px`, whiteSpace: headFs * 0.56 * show.headline.length > headRoom ? "normal" : "nowrap", overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{show.headline}</div>
        </div>
      ) : null}
      {show.format === "news" && show.ticker ? <Ticker u={u} w={w} y={tickerY} text={show.ticker} frame={f} look={look} lang={lang} tagKey={show.headline ? "latest" : "breaking"} /> : null}
      {show.format === "talk" && show.topic ? (
        <div style={{ position: "absolute", left: 30 * u, top: tall ? h * 0.65 : h - 70 * u, display: "flex", fontFamily: FONT_STACK, borderRadius: 12 * u, overflow: "hidden", opacity: easeOut(f / 12) }}>
          <div style={{ background: look.hi, color: look.deep, fontWeight: 800, fontSize: 30 * u, padding: `${8 * u}px ${16 * u}px` }}>{wordFor(lang, "topic")}</div>
          <div style={{ background: look.deep, color: "#fff", fontWeight: 700, fontSize: 32 * u, padding: `${8 * u}px ${16 * u}px`, whiteSpace: "nowrap" }}>{show.topic}</div>
        </div>
      ) : null}
      {show.format === "game" && show.scores?.length ? (
        <div style={{ position: "absolute", left: 30 * u, top: top + 80 * u, display: "flex", gap: 12 * u, fontFamily: FONT_STACK }}>
          {show.scores.map((s, i) => <div key={i} style={{ background: look.deep, border: `${3 * u}px solid ${look.hi}`, color: "#fff", borderRadius: 14 * u, padding: `${6 * u}px ${14 * u}px`, fontSize: 30 * u, fontWeight: 700 }}>{s.name} <span style={{ color: look.hi }}>{localizeDigits(String(s.score), lang)}</span></div>)}
        </div>
      ) : null}
      {show.format === "game" && show.question ? <QuestionCard u={u} w={w} y={tall ? h * 0.5 : h * 0.42} q={show.question} f={f} dur={dur} look={look} lang={lang} /> : null}
      {show.format === "cooking" && show.steps?.length ? <StepCard u={u} w={w} y={tall ? h * 0.62 : h - 190 * u} steps={show.steps} f={f} dur={dur} look={look} lang={lang} /> : null}
      {show.lowerThirds.map((s, i) => <Strap key={i} u={u} w={w} y={strapY} name={s.name} role={s.role} look={look} k={strapIdx[i]} />)}
    </div>
  );
};

/** a lost signal: grey noise that churns (its average brightness stays put, so it never flashes) and the words */
export const StaticNoise: React.FC<{ w: number; h: number; f: number; uid: string; lang: Lang; k?: number }> = ({ w, h, f, uid, lang, k = 1 }) => {
  const seed = Math.floor(f / 2) % 97;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: k }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0 }}>
        <filter id={`${uid}nz`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={0.85} numOctaves={1} seed={seed} />
          <feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0.08  0.33 0.33 0.33 0 0.08  0.33 0.33 0.33 0 0.08  0 0 0 0 1" />
        </filter>
        <rect width={w} height={h} fill="#808080" filter={`url(#${uid}nz)`} />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: "50%", transform: "translateY(-50%)", textAlign: "center", fontFamily: FONT_STACK, fontWeight: 800, fontSize: Math.max(12, Math.min(w, h) * 0.09), color: "#fff", textShadow: "0 2px 6px #000" }}>
        <span style={{ background: "rgba(0,0,0,0.55)", padding: "0.15em 0.6em", borderRadius: 6 }}>{wordFor(lang, "noSignal")}</span>
      </div>
    </div>
  );
};
