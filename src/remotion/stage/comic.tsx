import React from "react";
import { rand } from "./seed";
import { Shape, Stroke, Word, comicPen, symbolArt, type ComicPen } from "./emote";

/**
 * Comic symbols and sound words (MASTER §6 item 10; 07 §4.3 and §4.4): what a cartoon draws when something lands.
 * An impact star, a dust cloud at the feet, speed lines behind a dash, a sweat drop, an anger vein, hearts, Zs, a
 * question mark, and a sound word in a jagged burst (ঢিশুম! ঠাস! ধপাস! POW! THUD!). Each is drawn in the art
 * style's own hand (emote.tsx's comic pens), in screen space over the picture.
 *
 * They are triggered by CONTACTS. The contact bus (contact.ts) puts this shot's contacts on the play state
 * (`pl.contacts`: `{ kind, at: shot frame, x, y: stage px, strength 0..1, text? }`). A shot may also carry a
 * hand-written `contacts` list for marks the bus never makes (a sweat drop, hearts, Zs): `{ t: shot time 0..1 (or
 * f: shot frame), kind, at: { x, y } stage px (a fraction of the stage when both are within 0..1) or a person's or
 * piece's id, strength 0..1, word?, dir? }`. readContacts takes either shape; anything malformed is skipped.
 * No contacts: nothing is drawn.
 */

/** one contact, as the comic layer reads it: when (shot time or shot frame), what, where, how hard */
/** `walk`: a footfall from the contact bus. Footfalls are heard, not drawn: a puff and a word on every step of a
 *  stomping walk buries the picture (the 3D stage leaves walks out the same way) */
export type Contact = { t: number; f?: number; kind: string; at: { x: number; y: number } | string; strength: number; word?: string; dir?: { x: number; y: number }; walk?: boolean; /** heard, never written: the story prints a word of its own here, or the moment is no joke */ mute?: true };

const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeBack = (t: number) => { const c = 1.9, x = clamp(t); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

/** Reads a contact list the way a renderer must: anything malformed is skipped, never thrown on. At most 40. */
export function readContacts(raw: unknown): Contact[] {
  if (!Array.isArray(raw)) return [];
  const out: Contact[] = [];
  for (const c of raw) {
    if (!c || typeof c !== "object" || out.length >= 40) continue;
    const o = c as Record<string, unknown>;
    const kind = typeof o.kind === "string" ? o.kind.trim().toLowerCase() : "";
    // the bus's shape: `at` is the shot frame and x, y the stage point; the hand-written shape: `t` (or `f`) and `at`
    const bus = fin(o.at) && fin(o.x) && fin(o.y);
    const t = fin(o.t) ? o.t : NaN, f = bus ? (o.at as number) : fin(o.f) ? o.f : undefined;
    if (!kind || (!Number.isFinite(t) && f === undefined)) continue;
    const a = o.at as Record<string, unknown> | string | undefined;
    const at = bus ? { x: o.x as number, y: o.y as number } : typeof a === "string" && a ? a : a && typeof a === "object" && fin(a.x) && fin(a.y) ? { x: a.x, y: a.y } : null;
    if (!at) continue;
    const d = o.dir as Record<string, unknown> | undefined;
    const word = typeof o.word === "string" && o.word.trim() ? o.word : typeof o.text === "string" && o.text.trim() ? o.text : undefined;
    out.push({ t: Number.isFinite(t) ? t : 0, ...(f !== undefined ? { f } : {}), kind, at, strength: fin(o.strength) ? clamp(o.strength) : 0.6, ...(word ? { word: word.trim().slice(0, 16) } : {}), ...(d && typeof d === "object" && fin(d.x) && fin(d.y) && (d.x || d.y) ? { dir: { x: d.x, y: d.y } } : {}), ...(o.source === "walk" ? { walk: true } : {}) });
  }
  return out;
}

/**
 * The contacts of a play state: the bus's (`pl.contacts`) and any hand-written on the shot, apart, so the stage can
 * choose (an old reel's actions make bus contacts too, and an old reel must draw as it always did).
 * What the bus adds by itself keeps to the moment: a shot whose story prints a sound word gets no second one, a tender or
 * a grave reel gets no stars and no words, and in a ghost story a thing that falls is a fright, not a joke. What was
 * written on the shot by hand is drawn as written.
 */
const FALLS = /^(?:drop|crash|smash|impact|slam|land|fall|thud|stomp)$/;
export function contactsOf(pl: { shot?: unknown } & Record<string, unknown>): { bus: Contact[]; written: Contact[] } {
  const sh = pl.shot as { contacts?: unknown } | undefined;
  const st = pl.staging as { tone?: unknown } | undefined, tone = st?.tone as { preset?: unknown; register?: unknown } | string | undefined, name = String((typeof tone === "string" ? tone : tone?.preset) ?? ""), tender = /^(?:gentle|solemn|heroic_solemn)$/.test(name) || /^(?:warm|grave)$/.test(String((typeof tone === "object" ? tone?.register : "") ?? "")), ghost = name === "spooky_comic";
  const told = ((sh as { fx?: unknown } | undefined)?.fx as { text?: unknown }[] | undefined), own = Array.isArray(told) && told.some((x) => typeof x?.text === "string" && x.text.trim());
  const bus = readContacts(pl.contacts).map((c): Contact => { const calm = tender || (ghost && FALLS.test(c.kind)); return calm && KIND[c.kind] === "impact" ? { ...c, kind: "hush", mute: true } : calm || own ? { ...c, mute: true } : c; });
  return { bus, written: sh && Array.isArray(sh.contacts) ? readContacts(sh.contacts) : [] };
}

/** what each contact kind draws */
export type Draw = "impact" | "dust" | "speed" | "word" | "symbol";
export const KIND: Record<string, Draw> = {
  impact: "impact", hit: "impact", strike: "impact", punch: "impact", kick: "impact", slap: "impact", bonk: "impact", bump: "impact", clash: "impact", crash: "impact", smash: "impact", star: "impact", slam: "impact", drop: "impact",
  dust: "dust", land: "dust", fall: "dust", thud: "dust", brake: "dust", skid: "dust", stomp: "dust",
  speed: "speed", speed_lines: "speed", whoosh: "speed", dash: "speed", zoom: "speed",
  word: "word", sound: "word", knock: "word",
  sweat: "symbol", anger: "symbol", hearts: "symbol", love: "symbol", zzz: "symbol", sleep: "symbol", question: "symbol", surprise: "symbol", exclaim: "symbol", steam: "symbol", music: "symbol", sparkle: "symbol", idea: "symbol",
  // a footstep, a catch and a bang (the stage already writes a bang's word) draw nothing of their own
};
/** below this strength a drop, a landing or a stamp is too small for a mark at all */
export const MIN: Record<string, number> = { drop: 0.3, land: 0.3, stomp: 0.3 };
/** how long each lasts, in frames at 30 fps */
export const LIFE: Record<Draw, number> = { impact: 9, dust: 20, speed: 12, word: 26, symbol: 40 };
/** the sound word a kind makes, in Bangla and in English (07 §4.4) */
const WORDS: Record<string, [string, string]> = {
  impact: ["ধুম!", "BAM!"], hit: ["ঢিশুম!", "POW!"], strike: ["ঢিশুম!", "POW!"], slam: ["ধড়াম!", "SLAM!"], knock: ["ঠক ঠক!", "KNOCK!"], drop: ["ঝনাৎ!", "CLANG!"], punch: ["ঢিশুম!", "POW!"], kick: ["ধুম!", "WHAM!"], slap: ["ঠাস!", "SLAP!"], bonk: ["ঠক!", "BONK!"], bump: ["ঠক!", "BONK!"],
  clash: ["ঢিশুম!", "CLANG!"], crash: ["ঝনঝন!", "CRASH!"], smash: ["ঝনঝন!", "SMASH!"],
  land: ["ধপ!", "THUD!"], fall: ["ধপাস!", "THUD!"], thud: ["ধপাস!", "THUD!"], stomp: ["ধপ!", "STOMP!"], brake: ["ঘ্যাঁচ!", "SCREECH!"], skid: ["ঘ্যাঁচ!", "SCREECH!"],
  whoosh: ["সাঁই!", "WHOOSH!"], dash: ["সাঁই!", "ZOOM!"],
};
/** a symbol kind as emote.tsx names it */
export const SYMBOL: Record<string, string> = { hearts: "love", zzz: "sleep", exclaim: "surprise" };

const star = (n: number, r1: number, r2: number, rot: number) => Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * Math.PI * 2 + rot, r = k % 2 ? r2 : r1; return `${k ? "L" : "M"}${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`; }).join(" ") + " Z";
const circle = (r: number) => `M${-r} 0 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

/** a jagged burst behind a sound word (flat: white with a red rim; pen styles: outline only) */
const burst = (w: number, h: number, seed: number) => Array.from({ length: 22 }, (_, k) => { const a = (k / 22) * Math.PI * 2, out = k % 2 ? 0.72 : 1 + rand(seed, `b${k}`) * 0.18; return `${k ? "L" : "M"}${(Math.cos(a) * w * out).toFixed(1)} ${(Math.sin(a) * h * out).toFixed(1)}`; }).join(" ") + " Z";

export type ComicPoint = { x: number; y: number; k: number };

type Box = { x0: number; y0: number; x1: number; y1: number };
const SIZE = 92;
const overlapOf = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
/** does a contact print a sound word, which, and from which frame to which */
export function wordOf(c: Contact, dur: number, sp: number, lang: "bn" | "en") {
  const draw = KIND[c.kind];
  if (!draw || c.mute || c.strength < (MIN[c.kind] ?? 0)) return null;
  const hasWord = !c.walk && (draw === "word" || (!!(c.word || WORDS[c.kind]) && ((draw === "impact" && (c.kind !== "drop" || c.strength >= 0.35)) || ((draw === "dust" || draw === "speed") && c.strength >= 0.45))));
  const text = hasWord ? c.word ?? WORDS[c.kind]?.[lang === "en" ? 1 : 0] : undefined;
  if (!text) return null;
  const f0 = c.f !== undefined ? c.f : clamp(c.t) * dur;
  return { text, draw, f0, end: f0 + Math.max(LIFE[draw], LIFE.word) * sp };
}
/**
 * Where each sound word sits this frame (shared by ComicLayer and scripts/check-overlap.ts). A word goes beside and
 * above the hit, on its seeded side. Two words whose lives overlap (a hit and the fall right after it) must not print
 * on top of each other, so a later word steps up (or down, near the top) clear of every earlier word that shares any
 * of its life; the set it steps around is fixed by timing alone, so a word never jumps when an earlier one fades out.
 * A word that would still land on a face, the bubble or an emote mark (`avoid`) moves to the other side, or higher.
 */
export function comicWordSpots(contacts: Contact[], dur: number, fps: number, seed: number, place: (at: Contact["at"], draw: Draw) => ComicPoint | null, lang: "bn" | "en", W = 1080, H = 1920, avoid: readonly Box[] = []) {
  const sp = fps / 30;
  const spots = new Map<number, { x: number; y: number; hw: number; hh: number } | null>();
  const wordSpot = (i: number): { x: number; y: number; hw: number; hh: number } | null => {
    if (spots.has(i)) return spots.get(i)!;
    spots.set(i, null);
    const c = contacts[i], wd = c ? wordOf(c, dur, sp, lang) : null;
    const at = wd ? place(c.at, wd.draw) : null;
    if (!c || !wd || !at) return null;
    // (three raps in a row are one "knock knock", not three on top of each other)
    if (contacts.some((o, j) => { const od = j < i ? wordOf(o, dur, sp, lang) : null; return !!od && od.text === wd.text && od.end > wd.f0; })) return null;
    const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8);
    const sd = (s: string) => rand(seed, `contact.${i}.${s}`);
    const w = Math.max(130, wd.text.length * SIZE * (lang === "en" ? 0.34 : 0.3)) + 30;
    // the margin covers the burst's full half-width (0.62 w), the pop's overshoot, the tilt and a handheld or dutch
    // camera post's overscan, so the word is never cut by the frame edge
    const half = w * k * 0.74 + 40, hh = SIZE * k * 0.95;
    const side = sd("side") < 0.5 ? -1 : 1;
    const X = (s: number, dx = 150) => clamp(at.x + s * dx * k, Math.min(W / 2, half), Math.max(W / 2, W - half));
    const Y = (dy: number) => clamp(at.y - dy * k, 160, H - 260);
    const x0 = X(side);
    let y = Y(150);
    // the earlier words whose lives overlap this one
    const earlier: { x: number; y: number; hw: number; hh: number }[] = [];
    for (let j = 0; j < i; j++) {
      const o = contacts[j], od = o ? wordOf(o, dur, sp, lang) : null;
      if (!od || od.end < wd.f0 || od.f0 > wd.end) continue;
      const b = wordSpot(j);
      if (b) earlier.push(b);
    }
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const b of earlier) {
        if (Math.abs(b.x - x0) >= b.hw + half - 40 || Math.abs(b.y - y) >= b.hh + hh) continue;
        const up = b.y - b.hh - hh - 10, down = b.y + b.hh + hh + 10;
        y = up >= 160 ? up : Math.min(H - 260, down);
        moved = true;
      }
      if (!moved) break;
    }
    const boxAt = (x: number, yy: number): Box => ({ x0: x - (half - 40), x1: x + (half - 40), y0: yy - hh, y1: yy + hh });
    const cost = (x: number, yy: number) => {
      const b = boxAt(x, yy);
      return avoid.reduce((n, a) => n + overlapOf(b, a), 0) + earlier.reduce((n, e) => n + 2 * overlapOf(b, { x0: e.x - e.hw, x1: e.x + e.hw, y0: e.y - e.hh, y1: e.y + e.hh }), 0);
    };
    let best = { x: x0, y }, bc = cost(x0, y);
    if (bc > 0) {
      for (const [x, yy] of [[X(-side), y], [x0, Y(300)], [X(-side), Y(300)], [X(side, 330), Y(150)], [X(-side, 330), Y(150)], [x0, Y(450)], [X(side, 330), Y(-40)], [X(-side, 330), Y(-40)]]) {
        const c2 = cost(x, yy);
        if (c2 < bc - 1) { best = { x, y: yy }; bc = c2; }
        if (bc <= 0) break;
      }
    }
    const spot = { x: best.x, y: best.y, hw: half - 40, hh };
    spots.set(i, spot);
    return spot;
  };
  return wordSpot;
}

/** everything a mark needs to know; a style with marks of its own (ArtStyle.Marks) is given the same */
export type MarksProps = React.ComponentProps<typeof ComicLayer>;
export const ComicLayer: React.FC<{
  contacts: Contact[];
  frame: number; dur: number; fps?: number;
  /** the shot's seed: rotations and scatter are seeded draws, so a replay lands the same */
  seed: number;
  /** where a contact is on screen now, and how big things are there (screen px per stage px, roughly); `draw`
   *  says what goes there, so a named person can lend their feet to a dust cloud and their head to a sweat drop */
  place: (at: Contact["at"], draw: Draw) => ComicPoint | null;
  style: "flat" | "doodle"; dark?: boolean;
  lang: "bn" | "en";
  /** grave shots draw no comic marks (tone.ts: implied death is never a laugh) */
  quiet?: boolean;
  W?: number; H?: number;
  /** rain on open ground: a fall or a stamp throws up mud and water, not a dry dust cloud */
  wet?: boolean;
  /** screen boxes a sound word keeps off (faces, the speech bubble, emote marks) */
  avoid?: readonly Box[];
  /** the marks are pressed out of clay (emote.tsx) */
  soft?: boolean;
}> = ({ soft, contacts, frame, dur, fps = 30, seed, place, style, dark, lang, quiet, W = 1080, H = 1920, wet, avoid = [] }) => {
  if (quiet || !contacts.length) return null;
  const pen = comicPen(style, soft), sp = fps / 30;
  const items: React.ReactNode[] = [];
  const size = 92;
  const wordSpot = comicWordSpots(contacts, dur, fps, seed, place, lang, W, H, avoid);
  contacts.forEach((c, i) => {
    if (c.walk) return;
    const draw = KIND[c.kind];
    if (!draw || c.strength < (MIN[c.kind] ?? 0)) return;
    const f0 = c.f !== undefined ? c.f : clamp(c.t) * dur;
    const age = (frame - f0) / sp;
    // a word stays a little longer than the hit that made it
    const hasWord = !c.walk && (draw === "word" || (!!(c.word || WORDS[c.kind]) && ((draw === "impact" && (c.kind !== "drop" || c.strength >= 0.35)) || ((draw === "dust" || draw === "speed") && c.strength >= 0.45))));
    const life = Math.max(LIFE[draw], hasWord ? LIFE.word : 0);
    if (age < 0 || age > life) return;
    const at = place(c.at, draw);
    if (!at) return;
    const k = (0.6 + 0.8 * c.strength) * clamp(at.k, 0.6, 1.8);
    const sd = (s: string) => rand(seed, `contact.${i}.${s}`);
    const key = `c${i}`;
    if (draw === "impact" && age <= LIFE.impact) items.push(<Impact key={key} x={at.x} y={at.y} k={k} age={age} pen={pen} rot={sd("rot") * Math.PI} />);
    if (draw === "dust" && age <= LIFE.dust) items.push(wet ? <Splash key={key} x={at.x} y={at.y} k={k} age={age} pen={pen} seed={seed + i} /> : <Dust key={key} x={at.x} y={at.y} k={k} age={age} pen={pen} seed={seed + i} />);
    if (draw === "speed" && age <= LIFE.speed) items.push(<Speed key={key} x={at.x} y={at.y} k={k} age={age} pen={pen} dir={c.dir} seed={seed + i} />);
    if (draw === "symbol" && age <= LIFE.symbol) {
      const s = easeBack(age / 6) * k, out = clamp((LIFE.symbol - age) / 6);
      const art = symbolArt(SYMBOL[c.kind] ?? c.kind, pen, age);
      if (art) items.push(<g key={key} transform={`translate(${at.x.toFixed(1)} ${(at.y + Math.sin(age / 5) * 4).toFixed(1)}) scale(${s.toFixed(3)})`} opacity={out}>{art}</g>);
    }
    if (hasWord) {
      const text = c.word ?? WORDS[c.kind]?.[lang === "en" ? 1 : 0];
      if (!text) return;
      const spot = wordSpot(i);
      if (!spot) return;
      const s = easeBack(age / 5) * k, out = clamp((LIFE.word - age) / 5);
      const w = Math.max(130, text.length * size * (lang === "en" ? 0.34 : 0.3)) + 30;
      const { x, y } = spot;
      items.push(
        <g key={`${key}w`} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((sd("tilt") * 2 - 1) * 11).toFixed(1)}) scale(${s.toFixed(3)})`} opacity={out}>
          <Shape d={burst(w * 0.62, size * 0.85, seed + i)} color={pen.soft ? "#e4502e" : pen.key === "flat" ? "#ffffff" : "#ffe14d"} pen={pen} w={7} />
          {pen.key === "flat" && !pen.soft ? <path d={burst(w * 0.62, size * 0.85, seed + i)} fill="none" stroke="#e5383b" strokeWidth={5} transform="scale(.86)" strokeLinejoin="round" /> : null}
          <Word text={text} color="#ffd23f" pen={pen} size={size} y={size * 0.34} stroke={14} />
        </g>,
      );
    }
  });
  if (!items.length) return null;
  return <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>{items}</svg>;
};

/** an impact star: a 8-point burst for three frames, then white, then gone, with short lines flying out */
const Impact: React.FC<{ x: number; y: number; k: number; age: number; pen: ComicPen; rot: number }> = ({ x, y, k, age, pen, rot }) => {
  const u = clamp(age / LIFE.impact), r = (70 + age * 9) * k;
  const hot = age < 3;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={1 - Math.max(0, u - 0.6) / 0.4}>
      <Shape d={star(8, r, r * 0.45, rot)} color={hot || pen.soft ? "#ffce3a" : "#ffffff"} pen={pen} w={8} />
      {(hot || pen.soft) && pen.key === "flat" ? <path d={star(8, r * 0.55, r * 0.25, rot + 0.2)} fill="#ff6b4a" /> : null}
      {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + rot + 0.2, r0 = r * 1.15, r1 = r0 + 40 * k * (1 - u); return <path key={i} d={`M${(Math.cos(a) * r0).toFixed(1)} ${(Math.sin(a) * r0).toFixed(1)} L${(Math.cos(a) * r1).toFixed(1)} ${(Math.sin(a) * r1).toFixed(1)}`} stroke={pen.ink} strokeWidth={pen.w(7)} strokeLinecap="round" />; })}
    </g>
  );
};

/** a dust cloud at the feet: puffs roll out to both sides, rise a little, grow and fade */
const Dust: React.FC<{ x: number; y: number; k: number; age: number; pen: ComicPen; seed: number }> = ({ x, y, k, age, pen, seed }) => {
  const u = clamp(age / LIFE.dust), out = 1 - u * u;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={out}>
      {Array.from({ length: 6 }, (_, i) => {
        const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), spread = (40 + n * 46 + rand(seed, `d${i}`) * 20) * k * (0.4 + u * 0.9);
        const r = (24 + n * 6 + rand(seed, `r${i}`) * 10) * k * (0.6 + u * 0.7);
        return <Shape key={i} d={circle(r)} color={pen.key === "flat" ? "#e9dcc4" : "#cdb79a"} pen={pen} w={5} transform={`translate(${(side * spread).toFixed(1)} ${(-r * 0.5 - u * 26 * k - n * 6).toFixed(1)})`} />;
      })}
    </g>
  );
};

/** a muddy splash at the feet in the rain: a low brown spray and drops thrown up and out, falling back as they fade */
const Splash: React.FC<{ x: number; y: number; k: number; age: number; pen: ComicPen; seed: number }> = ({ x, y, k, age, pen, seed }) => {
  const u = clamp(age / LIFE.dust), out = 1 - u * u;
  const mud = pen.key === "flat" ? "#8c7353" : "#7a6650", water = pen.key === "flat" ? "#b9d3e3" : "#9fb8c8";
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={out}>
      {Array.from({ length: 8 }, (_, i) => {
        const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), sp = (30 + n * 34 + rand(seed, `s${i}`) * 18) * k * (0.5 + u);
        // each drop flies up and out on a little arc and falls back down
        const hgt = (50 + rand(seed, `h${i}`) * 60) * k, yy = -hgt * 4 * u * (1 - u) - 6 * k;
        const r = (7 + rand(seed, `r${i}`) * 6) * k * (1 - u * 0.4);
        return <Shape key={i} d={circle(r)} color={i % 3 === 0 ? water : mud} pen={pen} w={3} transform={`translate(${(side * sp).toFixed(1)} ${yy.toFixed(1)})`} />;
      })}
      <ellipse cx={0} cy={0} rx={(70 + u * 60) * k} ry={(10 + u * 4) * k} fill={mud} opacity={0.55} />
    </g>
  );
};

/** speed lines: streaks trailing behind something moving fast, in the opposite direction to its dash */
const Speed: React.FC<{ x: number; y: number; k: number; age: number; pen: ComicPen; dir?: { x: number; y: number }; seed: number }> = ({ x, y, k, age, pen, dir, seed }) => {
  const u = clamp(age / LIFE.speed), len0 = Math.hypot(dir?.x ?? 1, dir?.y ?? 0) || 1;
  const dx = (dir?.x ?? 1) / len0, dy = (dir?.y ?? 0) / len0, nx = -dy, ny = dx;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} opacity={1 - u}>
      {Array.from({ length: 7 }, (_, i) => {
        const off = (i - 3) * 30 * k + (rand(seed, `o${i}`) - 0.5) * 14 * k, back = (50 + rand(seed, `b${i}`) * 50 + u * 60) * k, len = (130 + rand(seed, `l${i}`) * 140) * k * (1 - u * 0.5);
        const x0 = -dx * back + nx * off, y0 = -dy * back + ny * off;
        return <Stroke key={i} d={`M${x0.toFixed(1)} ${y0.toFixed(1)} L${(x0 - dx * len).toFixed(1)} ${(y0 - dy * len).toFixed(1)}`} color={pen.ink} pen={pen} w={Math.max(3, (pen.key === "flat" ? 4 : 7) * k)} />;
      })}
    </g>
  );
};
