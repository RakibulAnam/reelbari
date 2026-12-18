import React from "react";
import { FONT_STACK } from "../fonts";
import { rand } from "../stage/seed";
import type { ToneNow } from "../stage/tone";
import type { Anchor } from "../stage/vfx";
import { EmoteMark } from "../stage/emote";
import type { ContactNow } from "./phase1";

/**
 * Comic symbols and sound words for the contact bus (MASTER Phase 1 item 10; 07 §4.3–4.4), drawn in screen
 * space over the 3D picture the way a caption is, so they stay sharp at any camera distance:
 *  - an impact star (6–8 points, three frames, then white), a dust puff, splash drops, shards, sparks or ink;
 *  - a sound word (ঠাস!, ধপাস!, POW!) with a thick outline, a pop-in and a slight seeded tilt;
 *  - circling stars over a head after a hard comic hit.
 * The tone picks the style: comic and warm are stars, tense is black ink, heroic is sparks, grave shows only a
 * faint ring and no words (implied harm is never a laugh). Every draw is seeded on the shot's seed, so a replay
 * from the same seedKey looks the same.
 */
const INK = "#1d1b2e";
const pop = (t: number) => { const c = 1.9, x = Math.max(0, Math.min(1, t)); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** each kind of contact: its sound word in Bangla and English, and the symbol it leaves */
type KindLook = { bn: string; en: string; sym: "star" | "dust" | "splash" | "shards" | "ring" | "speed" | "none" | "mark" };
const KINDS: Record<string, KindLook> = {
  hit: { bn: "ধুম!", en: "POW!", sym: "star" }, punch: { bn: "ঢিশুম!", en: "POW!", sym: "star" }, slap: { bn: "ঠাস!", en: "SLAP!", sym: "star" },
  kick: { bn: "ধাম!", en: "WHAM!", sym: "star" }, bonk: { bn: "টং!", en: "BONK!", sym: "star" }, clash: { bn: "ঠং!", en: "CLANG!", sym: "star" },
  slam: { bn: "ধড়াম!", en: "SLAM!", sym: "dust" }, fall: { bn: "ধপাস!", en: "THUD!", sym: "dust" }, thud: { bn: "ধপ!", en: "THUD!", sym: "dust" }, land: { bn: "ধপ!", en: "THUD!", sym: "dust" },
  collapse: { bn: "হুড়মুড়!", en: "CRASH!", sym: "dust" }, crash: { bn: "ঝনঝন!", en: "CRASH!", sym: "shards" }, break: { bn: "ঝনাৎ!", en: "CRACK!", sym: "shards" },
  splash: { bn: "ছপাৎ!", en: "SPLASH!", sym: "splash" }, boom: { bn: "বুম!", en: "BOOM!", sym: "star" }, explode: { bn: "বুম!", en: "BOOM!", sym: "star" },
  knock: { bn: "ঠক ঠক!", en: "KNOCK!", sym: "ring" }, bounce: { bn: "টুং!", en: "BOING!", sym: "ring" }, boing: { bn: "টুং!", en: "BOING!", sym: "ring" },
  pop: { bn: "পট!", en: "POP!", sym: "ring" }, tug_pull: { bn: "হেঁইও!", en: "HEAVE!", sym: "dust" }, write_stroke: { bn: "", en: "", sym: "ring" },
  // the 2D stage's names for the same things (stage/comic.tsx), so one contact list draws in every style
  impact: { bn: "ধুম!", en: "BAM!", sym: "star" }, star: { bn: "ধুম!", en: "BAM!", sym: "star" }, bump: { bn: "ঠক!", en: "BONK!", sym: "star" }, smash: { bn: "ঝনঝন!", en: "SMASH!", sym: "shards" },
  dust: { bn: "", en: "", sym: "dust" }, stomp: { bn: "ধপ!", en: "STOMP!", sym: "dust" }, brake: { bn: "ঘ্যাঁচ!", en: "SCREECH!", sym: "dust" }, skid: { bn: "ঘ্যাঁচ!", en: "SCREECH!", sym: "dust" },
  speed: { bn: "", en: "", sym: "speed" }, speed_lines: { bn: "", en: "", sym: "speed" }, whoosh: { bn: "সাঁই!", en: "WHOOSH!", sym: "speed" }, dash: { bn: "সাঁই!", en: "ZOOM!", sym: "speed" }, zoom: { bn: "সাঁই!", en: "ZOOM!", sym: "speed" },
  word: { bn: "", en: "", sym: "none" }, sound: { bn: "", en: "", sym: "none" },
  // the bus's own kinds (stage/contact.ts)
  strike: { bn: "ঢিশুম!", en: "POW!", sym: "star" }, drop: { bn: "ঠন!", en: "CLINK!", sym: "ring" }, catch: { bn: "", en: "", sym: "ring" }, bang: { bn: "ধুম!", en: "BANG!", sym: "star" },
};
/** symbols that are a mark by the head (emote.tsx draws them), and their names there */
const MARKS: Record<string, string> = { sweat: "sweat", anger: "anger", hearts: "love", love: "love", zzz: "sleep", sleep: "sleep", question: "question", surprise: "surprise", exclaim: "surprise", music: "music", sparkle: "sparkle", idea: "idea", steam: "anger" };
const lookOf = (kind: string): KindLook => KINDS[kind] ?? (MARKS[kind] ? { bn: "", en: "", sym: "mark" } : KINDS.hit);

/** the style of a register: fill, outline and burst colours, and how a symbol is drawn */
type Style = { fill: string; stroke: string; burst: string; burst2: string; mode: "stars" | "sparks" | "ink" | "none" };
const STYLE: Record<ToneNow["fx"], Style> = {
  stars: { fill: "#ffe14d", stroke: INK, burst: "#ff6b4a", burst2: "#ffffff", mode: "stars" },
  sparks: { fill: "#fff3c4", stroke: "#6a2600", burst: "#ff9a2e", burst2: "#fff3c4", mode: "sparks" },
  ink: { fill: "#ffffff", stroke: "#0b0b10", burst: "#0b0b10", burst2: "#3a3a46", mode: "ink" },
  none: { fill: "#ffffff", stroke: INK, burst: "#ffffff", burst2: "#ffffff", mode: "none" },
};

/** a jagged star of n points around (0, 0) */
const starPath = (n: number, r0: number, r1: number, seed: number, salt: string) => {
  const pts: string[] = [];
  for (let k = 0; k < n * 2; k++) {
    const a = (k / (n * 2)) * Math.PI * 2 + rand(seed, `${salt}a`) * 0.6, r = k % 2 ? r0 : r1 * (0.8 + 0.35 * rand(seed, `${salt}${k}`));
    pts.push(`${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
};

const Contact: React.FC<{ c: ContactNow; age: number; at: Anchor; seed: number; lang: string; tone: Pick<ToneNow, "fx" | "register">; W: number; H: number }> = ({ c, age, at, seed, lang, tone, W, H }) => {
  const st = STYLE[tone.fx] ?? STYLE.stars, lk = lookOf(c.kind), salt = `contact.${c.i}`;
  const k = 0.6 + 0.7 * c.strength, sym = (c.symbol as KindLook["sym"]) || lk.sym;
  const out: React.ReactNode[] = [];
  // where the hit lands: the anchor's head for a person (a slap is at the face), its middle for anything else
  const x = at.head && (lk.sym === "star" || c.kind === "slap") ? at.head.x : at.x, y = at.head && (lk.sym === "star" || c.kind === "slap") ? at.head.y : at.y;
  const by = at.kind === "actor" && sym === "dust" && at.base ? at.base.y : y;
  // a grave shot: a faint ring where it happened, nothing else
  if (st.mode === "none") {
    if (age > 14) return null;
    const u = age / 14;
    return <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} width={W} height={H}><circle cx={x} cy={y} r={30 + 120 * u * k} fill="none" stroke="#ffffff" strokeWidth={6 * (1 - u)} opacity={0.5 * (1 - u)} /></svg>;
  }
  if (sym === "star" && age < 9) {
    // three frames of colour, then white, then gone
    const col = age < 3 ? st.burst : st.burst2, s = pop(age / 3) * k * (1 - Math.max(0, age - 6) / 4);
    const n = 6 + Math.floor(rand(seed, `${salt}n`) * 3);
    out.push(<g key="star" transform={`translate(${x} ${y}) scale(${s.toFixed(3)})`}>
      {st.mode === "ink" ? <path d={starPath(n + 4, 40, 150, seed, salt)} fill={col} /> : <path d={starPath(n, 52, 150, seed, salt)} fill={col} stroke={st.stroke} strokeWidth={8} strokeLinejoin="round" />}
      {st.mode === "sparks" ? Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * Math.PI * 2 + rand(seed, `${salt}sp${j}`), r0 = 90 + age * 22, r1 = r0 + 40 + 40 * rand(seed, `${salt}sl${j}`); return <line key={j} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke="#ffd166" strokeWidth={8} strokeLinecap="round" />; }) : null}
    </g>);
  }
  if (sym === "dust" && age < 20) {
    const u = age / 20;
    out.push(<g key="dust" opacity={(1 - u) * 0.9}>{Array.from({ length: 7 }, (_, j) => { const side = j - 3, r = (26 + 22 * rand(seed, `${salt}d${j}`)) * k * (0.6 + u * 0.9); return <circle key={j} cx={x + side * (26 + u * 60) * k} cy={by - r * 0.4 - Math.abs(side) * u * 6} r={r} fill={st.mode === "ink" ? "#2a2a33" : "#efe4cf"} stroke={st.mode === "ink" ? "none" : INK} strokeWidth={5} />; })}</g>);
  }
  if (sym === "splash" && age < 18) {
    const u = age / 18;
    out.push(<g key="splash">{Array.from({ length: 9 }, (_, j) => { const a = -Math.PI / 2 + (j - 4) * 0.3, v = (14 + 8 * rand(seed, `${salt}v${j}`)) * k, px = x + Math.cos(a) * v * age * 1.4, py = y + Math.sin(a) * v * age * 1.4 + 2.2 * age * age; return <path key={j} d="M0 -22 Q-14 4 -9 13 Q0 22 9 13 Q14 4 0 -22 Z" fill="#8fd3ff" stroke={INK} strokeWidth={5} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${(k * (1 - u * 0.5)).toFixed(3)})`} opacity={1 - u} />; })}</g>);
  }
  if (sym === "shards" && age < 18) {
    const u = age / 18;
    out.push(<g key="shards">{Array.from({ length: 8 }, (_, j) => { const a = (j / 8) * Math.PI * 2 + rand(seed, `${salt}h${j}`), d = (40 + 220 * u) * k, rot = age * (12 + j * 5); return <path key={j} d="M0 -18 L12 10 L-10 14 Z" fill={st.mode === "ink" ? "#0b0b10" : "#cfe9f5"} stroke={INK} strokeWidth={4} transform={`translate(${(x + Math.cos(a) * d).toFixed(1)} ${(y + Math.sin(a) * d + 60 * u * u).toFixed(1)}) rotate(${rot}) scale(${k.toFixed(3)})`} opacity={1 - u} />; })}</g>);
  }
  if (sym === "speed" && age < 12) {
    // streaks behind whatever dashes: opposite to `dir`, or behind the way a person faces
    const u = age / 12, dx = c.dir ? c.dir.x : at.face ?? 1, dy = c.dir ? c.dir.y : 0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    out.push(<g key="speed" opacity={1 - u}>{Array.from({ length: 7 }, (_, j) => { const off = (j - 3) * 26 * k, len = (120 + 120 * rand(seed, `${salt}L${j}`)) * k, back = (60 + 40 * u) * k; const x0 = x - ux * back - uy * off, y0 = y - uy * back + ux * off; return <line key={j} x1={x0} y1={y0} x2={x0 - ux * len} y2={y0 - uy * len} stroke={st.mode === "ink" ? "#0b0b10" : "#ffffff"} strokeWidth={7} strokeLinecap="round" />; })}</g>);
  }
  if (sym === "ring" && age < 14) {
    const u = age / 14;
    out.push(<circle key="ring" cx={x} cy={y} r={(30 + 90 * u) * k} fill="none" stroke={st.mode === "ink" ? "#0b0b10" : st.fill} strokeWidth={10 * (1 - u)} opacity={1 - u} />);
  }
  // circling stars over the head after a hard comic hit on a person
  if (st.mode === "stars" && tone.register === "comic" && at.kind === "actor" && at.top && c.strength >= 0.7 && lk.sym === "star" && age >= 4 && age < 48) {
    const u = (age - 4) / 44, fade = Math.min(1, (48 - age) / 8), r = Math.max(50, at.r * 0.9);
    out.push(<g key="dizzy" opacity={fade}>{[0, 1, 2].map((j) => { const a = age / 5 + (j * Math.PI * 2) / 3; return <path key={j} d="M0 -22 L6 -6 L22 -6 L9 4 L14 20 L0 10 L-14 20 L-9 4 L-22 -6 L-6 -6 Z" fill="#ffe14d" stroke={INK} strokeWidth={4} transform={`translate(${(at.top!.x + Math.cos(a) * r).toFixed(1)} ${(at.top!.y - 20 + Math.sin(a) * r * 0.28).toFixed(1)}) scale(${(1.7 + 0.3 * Math.sin(u * 9)).toFixed(3)})`} />; })}</g>);
  }
  // a mark by the head (a sweat drop, hearts, Zs): the same marks the emotes use
  const mark = MARKS[c.symbol ?? ""] ?? MARKS[c.kind];
  const markNode = mark && age < 48 && (sym === "mark" || c.symbol) ? <EmoteMark kind={mark} x={(at.head?.x ?? x) + (at.face ?? 1) * at.r * 0.9} y={(at.head?.y ?? y) - at.r * 1.05} size={Math.max(0.7, Math.min(1.3, at.r / 110)) * (0.8 + 0.4 * c.strength)} age={age} /> : null;
  // the sound word: pops in, holds, shrinks away; a little above and to the side of the hit, tilted
  const word = c.word ?? (sym === "mark" ? "" : lang === "en" ? lk.en : lk.bn);
  let text: React.ReactNode = null;
  if (word && age < 24) {
    const tilt = (rand(seed, `${salt}r`) * 2 - 1) * 12, side = rand(seed, `${salt}s`) > 0.5 ? 1 : -1;
    const fs = Math.round((lang === "en" ? 96 : 104) * k), s = pop(age / 6) * (age > 18 ? 1 - (age - 18) / 6 : 1);
    const wx = clamp(x + side * 90 * k, 40 + fs * word.length * 0.3, W - 40 - fs * word.length * 0.3), wy = clamp(y - 140 * k, 180, H - 420);
    text = <div key="word" style={{ position: "absolute", left: wx - 400, top: wy - fs * 0.7, width: 800, textAlign: "center", fontFamily: FONT_STACK, fontWeight: 800, fontSize: fs, lineHeight: 1.1, color: st.fill, WebkitTextStroke: `${Math.round(fs * 0.13)}px ${st.stroke}`, paintOrder: "stroke fill", transform: `rotate(${tilt.toFixed(1)}deg) scale(${s.toFixed(3)})`, textShadow: st.mode === "ink" ? "none" : `0 ${Math.round(fs * 0.08)}px 0 ${st.stroke}` }}>{word}</div>;
  }
  return (
    <>
      {out.length ? <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }} width={W} height={H}>{out}</svg> : null}
      {markNode}
      {text}
    </>
  );
};

/** every contact alive at this frame, anchored where its target is on screen now */
export const ContactLayer: React.FC<{ contacts: ContactNow[]; frame: number; resolve: (c: ContactNow) => Anchor | null; seed: number; lang: string; tone: Pick<ToneNow, "fx" | "register">; W?: number; H?: number }> = ({ contacts, frame, resolve, seed, lang, tone, W = 1080, H = 1920 }) => {
  if (!contacts.length) return null;
  const live = contacts.filter((c) => frame >= c.f0 && frame < c.f0 + 48);
  if (!live.length) return null;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {live.map((c) => { const at = resolve(c); return at ? <Contact key={c.i} c={c} age={frame - c.f0} at={at} seed={seed} lang={lang} tone={tone} W={W} H={H} /> : null; })}
    </div>
  );
};
