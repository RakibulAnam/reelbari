import { worldOf } from "../world";
import { z } from "zod";
import type { SceneTimeline } from "../../remotion/schema";
import { parseMove, type CamMoveKind } from "../../remotion/stage/camera2";
import { hash32 } from "../../remotion/stage/seed";
import { readTone } from "../../remotion/stage/tone";
import { PAINT_MEDIA, TONE_PRESETS, WRITE_MEDIA, type CastRecord, type CurveKey, type Keyed, type Paint, type Register, type SoundPlan, type Staging, type Tone, type TonePreset, type Write } from "../../remotion/stage/types";
import { readTransition, type TransitionKind } from "../../remotion/transitions/plan";
import { castVoices, type CastInput } from "../voice/cast";
import { presetFor, readPresetId, PRESET_IDS } from "../voice/presets";
import { arr, num, str } from "./ask";
import type { Brief, BriefScene } from "./brief";
import type { CameraContext, Framing } from "./camera";
import { roleFor, type PersonRaw } from "./kit3";

/**
 * The Phase 1 kit, directed (MASTER §6 items 10–14): the reel-wide and per-shot choices the new engine layers read —
 * the tone, the reel's seed, the hour and its change, the weather's strength, camera moves and transitions, words
 * written and pictures painted in the world, the sound plan and a voice preset for everybody who speaks.
 *
 * Every choice has two sources: what a studio role wrote (the Supervisor, the Director, the Cameraman), put right
 * here; and a code fallback read from the script's own words, so a reel gets these even when no model answered.
 * Nothing is sprinkled: an hour, a write or a paint is only ever given to a shot whose words ask for it, and moves
 * and transitions keep to a budget with variety rules (most framings and most cuts stay plain, so the few that
 * move are felt). The stage validator (contract.ts) still checks every value afterwards.
 *
 * Pure and lenient: nothing here throws on a bad answer, and nothing here calls a model.
 */

// ───────────── lenient readers for what the roles may write ─────────────
/** a number, a "from-to" pair, or an object {from, to}: whatever a small model writes for a value that may change */
const loose = z.preprocess((v) => (v === undefined || v === null || v === "" ? undefined : v), z.unknown().optional());
export const KitShotSchema = {
  hour: loose,
  rain: loose,
  writes: arr(z.object({ at: num, on: str(40), text: str(120), medium: str(12), by: str(24) }), 3),
  paints: arr(z.object({ at: num, on: str(40), image: str(40), medium: str(12), by: str(24) }), 2),
};
/** what the Director may add to a shot for the kit, before it is checked */
export type KitShotRaw = { hour?: unknown; rain?: unknown; writes?: { at?: number; on?: string; text?: string; medium?: string; by?: string }[]; paints?: { at?: number; on?: string; image?: string; medium?: string; by?: string }[] };
/** what the Script Supervisor may add for the whole reel */
export const KitReelSchema = {
  tone: str(24),
  music: str(16),
  /** the reel's format (src/lib/formats): the Supervisor may name one; code reads it from the idea when it does not */
  format: str(24),
  voices: arr(z.object({ id: str(24), voice: str(24) }), 16),
};
export type KitReelRaw = { tone?: string; music?: string; format?: string; voices?: { id?: string; voice?: string }[] };

const fin = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lower = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");

// ───────────── tone ─────────────
/** what each preset is for, said to the Supervisor in one line */
export const TONE_GUIDE = "comic (a comedy, slapstick) | gentle (warm, family, children's, a moral, a bedtime story; nobody gets hurt) | adventure (action, a chase, a mystery) | spooky_comic (a ghost or horror story told for fun) | solemn (grief, a funeral, a sad true story) | heroic_solemn (1971, a national hero, history told with respect) | stylised (a fight story drawn like an action film)";
const TONE_WORDS: [RegExp, TonePreset][] = [
  [/1971|liberation war|মুক্তিযুদ্ধ|martyr|শহীদ|freedom fighter|মুক্তিযোদ্ধা|national hero|ভাষা আন্দোলন|language movement/i, "heroic_solemn"],
  [/funeral|mourning|tragedy|tragic|grief|জানাজা|শোক|মৃত্যু|condolence/i, "solemn"],
  [/horror|ghost|spooky|haunt|scary|creepy|ভূত|পেত্নী|শাঁকচুন্নি|জ্বিন|jinn|witch|ডাইনি/i, "spooky_comic"],
  [/action|adventure|thriller|chase|heist|mystery|detective|গোয়েন্দা|রহস্য|অ্যাডভেঞ্চার/i, "adventure"],
  [/martial|kung ?fu|fight film|action film|boxing|wrestl/i, "stylised"],
  [/comedy|comic|funny|humou?r|satire|parody|prank|slapstick|joke|মজা|হাস্য|কমেডি|হাসির/i, "comic"],
  [/heart ?warming|emotional|family|romance|love story|moral|bedtime|children|kids|nostalgi|gentle|calm|motivat|inspir|explainer|educat|lesson|শিক্ষা|নীতি|পরিবার|ভালোবাসা/i, "gentle"],
];
/** a person struck in the script (a slap, a kick at somebody): a gentle tone would take it away, so it is comic */
function strikesPeople(brief: Brief, people: Set<string>): boolean {
  return brief.scenes.some((s) => (s.happens ?? []).some((h) => (h.kind === "hit" || h.kind === "kick" || h.kind === "throw") && !!h.to && people.has(h.to.toLowerCase())));
}
/** The reel's tone preset: the Supervisor's word when it is one, else the genre and tone words of the brief. */
export function toneFor(brief: Brief, t: SceneTimeline, ai?: string): { tone: Tone; source: "ai" | "code" } {
  const people = new Set((t.characters ?? []).map((c) => c.id.toLowerCase()));
  const named = lower(ai).replace(/[\s-]+/g, "_");
  let preset: TonePreset | undefined = (TONE_PRESETS as readonly string[]).includes(named) ? (named as TonePreset) : undefined;
  const source: "ai" | "code" = preset ? "ai" : "code";
  if (!preset) {
    // what the writer said the reel is first; then who is in it and what is seen (a ghost in the cast is a ghost story)
    const said = [brief.genre.join(" "), brief.tone, t.production?.tone ?? "", (t.production?.genre ?? []).join(" "), brief.logline, t.direction ?? ""].join(" | ");
    const shown = [...(t.things ?? []).map((x) => x.what), ...brief.roster.map((r) => r.role), ...brief.scenes.map((s) => s.seen ?? "")].join(" | ");
    preset = TONE_WORDS.find(([re]) => re.test(said))?.[1] ?? TONE_WORDS.find(([re]) => re.test(shown))?.[1] ?? "comic";
  }
  // a gentle reel may not strike anybody: when the script does, the tone it really has is comic
  if (preset === "gentle" && strikesPeople(brief, people)) preset = "comic";
  return { tone: readTone(preset)!, source };
}

// ───────────── the reel's seed ─────────────
/** One number for the reel (alive layers, comic marks, moves): the same script stages the same; a new version is a new take. */
export function reelSeed(t: SceneTimeline, prior?: unknown): number {
  const p = fin(prior);
  if (p !== undefined) return (Math.abs(Math.round(p)) + 0x9e3779b9) >>> 0;
  return hash32(`${t.title}|${t.template}|${t.scenes.map((s) => s.voiceover).join("|")}`) >>> 0;
}

// ───────────── the hour and its change ─────────────
const HOUR_WORDS: [RegExp, number][] = [
  [/\bmidnight\b|মধ্যরাত|মাঝরাত|গভীর রাত/i, 0.5],
  [/\b(?:dawn|daybreak|sunrise|first light)\b|ভোর|সূর্যোদয়|ফজর/i, 6],
  [/\bmorning\b|সকাল/i, 8.5],
  [/\b(?:noon|midday)\b|দুপুর|মধ্যাহ্ন/i, 13],
  [/\bafternoon\b|বিকেল|বিকাল/i, 16],
  [/\b(?:golden hour|sunset|sundown)\b|সূর্যাস্ত|গোধূলি/i, 18],
  [/\b(?:dusk|evening|twilight)\b|সন্ধ্যা|সন্ধে|মাগরিব/i, 19],
  [/\b(?:night|nighttime|tonight)\b|রাত/i, 22],
];
const DUSK_FALLS = /sun (?:sets|goes down|is setting|sinks)|night falls|darkness falls|gets dark|grows dark|getting dark|সন্ধ্যা নাম|সূর্য ডোব|সূর্য ডুব|অন্ধকার নাম|অন্ধকার হয়ে/i;
const DAY_BREAKS = /sun (?:rises|comes up|is rising)|(?:day|dawn) breaks|ভোর হ|সূর্য ওঠ|সূর্য উঠ|আলো ফোট/i;
const ALL_DAY = /time ?lapse|all day long|from morning (?:to|till|until) night|সারাদিন/i;
const CHANGE = /\b(?:to|till|until|into|turns?|becomes?|fades? into)\b|থেকে|গড়িয়ে|নামে|হয়ে/i;
const curve = (a: number, b: number): CurveKey[] => [{ t: 0, v: a }, { t: 1, v: b, ease: "inOut" }];

/** The hour a shot's words name, fixed or changing (null when they name none: the set's own light stays). */
export function hourFromWords(text: string): Keyed | null {
  const s = text ?? "";
  if (!s.trim()) return null;
  if (DUSK_FALLS.test(s)) return curve(17, 20);
  if (DAY_BREAKS.test(s)) return curve(5, 7.5);
  if (ALL_DAY.test(s)) return curve(8, 21);
  // the hour words in the order they are written
  const found: { at: number; h: number }[] = [];
  for (const [re, h] of HOUR_WORDS) { const m = new RegExp(re.source, "ig").exec(s); if (m && !found.some((f) => f.h === h)) found.push({ at: m.index, h }); }
  // "midnight" also contains "night": the one hour that is inside another is the more precise
  const hours = found.sort((a, b) => a.at - b.at).filter((f, i, l) => !(f.h === 22 && l.some((g) => g.h === 0.5)));
  if (!hours.length) return null;
  if (hours.length >= 2 && CHANGE.test(s)) { const a = hours[0].h, b = hours[hours.length - 1].h; return curve(b < a ? Math.max(0, b - 3) : a, b); }
  return hours[0].h;
}
/** a written hour: a number 0..24, "18", "17-20", [17, 20] or {from, to} */
function readHour(v: unknown): Keyed | null {
  if (v === undefined || v === null) return null;
  const pair = (a: unknown, b: unknown) => { const x = fin(a), y = fin(b); return x !== undefined && y !== undefined ? curve(clampN(x, 0, 24), clampN(y, 0, 24)) : null; };
  if (typeof v === "number" || (typeof v === "string" && /^\s*\d+(\.\d+)?\s*$/.test(v))) { const n = fin(v)!; return n >= 0 && n <= 24 ? n : null; }
  if (typeof v === "string") { const m = /^\s*(\d+(?:\.\d+)?)\s*(?:-|to|→)\s*(\d+(?:\.\d+)?)\s*$/.exec(v); return m ? pair(m[1], m[2]) : hourFromWords(v); }
  if (Array.isArray(v)) return v.length >= 2 ? pair(v[0], v[v.length - 1]) : readHour(v[0]);
  if (typeof v === "object") { const o = v as Record<string, unknown>; return pair(o.from ?? o.start, o.to ?? o.end) ?? readHour(o.hour ?? o.v); }
  return null;
}

// ───────────── the weather's strength ─────────────
const RAIN_BUILDS = /starts? (?:to )?rain|begins? to rain|rain (?:gets|grows) (?:heavier|harder)|storm (?:builds|gathers|grows)|বৃষ্টি শুরু|বৃষ্টি নাম|ঝড় ওঠ|ঝড় উঠ/i;
const RAIN_STOPS = /rain (?:stops|eases|lets up|clears)|storm (?:passes|ends|dies)|বৃষ্টি থাম|ঝড় থাম/i;
const HEAVY = /heavy rain|downpour|pouring|torrential|\bstorm|cyclone|thunder|blizzard|মুষলধারে|ঝড়|তুমুল|ঘূর্ণিঝড়|ঘন কুয়াশা|thick fog|dense fog/i;
const LIGHT = /drizzle|light rain|sprinkl|gentle rain|light snow|gentle snow|light mist|গুঁড়ি|ঝিরঝির|হালকা বৃষ্টি|হালকা কুয়াশা/i;
/** The strength a shot's words give its weather (null: the weather's own default strength). */
export function rainFromWords(text: string): Keyed | null {
  const s = text ?? "";
  if (RAIN_BUILDS.test(s)) return [{ t: 0, v: 0.15 }, { t: 1, v: 0.9, ease: "in" }];
  if (RAIN_STOPS.test(s)) return [{ t: 0, v: 0.8 }, { t: 1, v: 0.05, ease: "out" }];
  if (HEAVY.test(s)) return 0.95;
  if (LIGHT.test(s)) return 0.3;
  return null;
}
function readRain(v: unknown): Keyed | null {
  if (v === undefined || v === null) return null;
  const n = fin(v);
  if (n !== undefined) return clampN(n > 1 ? n / 100 : n, 0, 1);
  const pair = (a: unknown, b: unknown) => { const x = fin(a), y = fin(b); return x !== undefined && y !== undefined ? [{ t: 0, v: clampN(x, 0, 1) }, { t: 1, v: clampN(y, 0, 1), ease: "inOut" as const }] : null; };
  if (Array.isArray(v)) return v.length >= 2 ? pair(v[0], v[v.length - 1]) : readRain(v[0]);
  if (typeof v === "object") { const o = v as Record<string, unknown>; return pair(o.from ?? o.start, o.to ?? o.end); }
  if (typeof v === "string") return rainFromWords(v);
  return null;
}

// ───────────── writing and painting in the world ─────────────
const WRITE_CUE = /\b(?:writes?|wrote|writing|written|scribbl\w*|scrawl\w*|chalks?|graffiti|spray[- ]?paints?|types? out|carves?|carving|traces?)\b|লিখ|লেখে|লেখা|চক দিয়ে|খোদাই/i;
const PAINT_CUE = /alpana|alpona|আলপনা|rangoli|mehndi|mehendi|henna|মেহেদি|মেহেন্দি|rickshaw art|রিকশা পেইন্ট|রিকশা চিত্র|mural|দেয়ালচিত্র|\bpaints? (?:a |the |an )?(?:picture|wall|mural|flower|boat|panel|design)|ছবি আঁক|আঁকছে|আঁকে|আঁকল/i;
const QUOTED = /["“]([^"”]{1,60})["”]|‘([^’]{1,60})’/;
export const writesIn = (s: string) => WRITE_CUE.test(s ?? "");
export const paintsIn = (s: string) => PAINT_CUE.test(s ?? "");

type Surface = { id: string; what: string };
/** where writing goes and with what: a board takes chalk, a wall spray, paper a pen in the writer's hand */
function writeSurface(words: string, pieces: Surface[], by: string | undefined): { on: string; medium: Write["medium"] } {
  const piece = (re: RegExp) => pieces.find((p) => re.test(`${p.id} ${p.what}`));
  const board = piece(/blackboard|chalkboard|whiteboard|\bboard|বোর্ড/i);
  if (board) return { on: board.id, medium: /white ?board|marker/i.test(`${board.what} ${words}`) ? "marker" : "chalk" };
  // a board the words name that the set did not build: the writing still shows, on a board drawn over the picture
  if (/blackboard|chalkboard|whiteboard|বোর্ড|ব্ল্যাকবোর্ড/i.test(words)) return { on: "board", medium: /white ?board|marker/i.test(words) ? "marker" : "chalk" };
  if (/sand|বালু|বালি|beach|সৈকত/i.test(words)) return { on: "ground", medium: "sand" };
  if (/mirror|steam|fogg?ed|আয়না|কাচ/i.test(words)) { const m = piece(/mirror|window|glass/i); return { on: m?.id ?? "glass", medium: "steam" }; }
  if (/neon/i.test(words)) { const s = piece(/sign|neon/i); return { on: s?.id ?? "sign", medium: "neon" }; }
  if (/carv|খোদাই|knife|tree trunk/i.test(words)) { const tr = piece(/tree|trunk|bench|desk/i); return { on: tr?.id ?? "wall", medium: "carve" }; }
  if (/graffiti|spray|দেয়ালে/i.test(words)) { const w = piece(/wall|দেয়াল|shutter/i); return { on: w?.id ?? "wall", medium: "spray" }; }
  if (/banner|sign|placard|poster|ব্যানার|সাইনবোর্ড|পোস্টার/i.test(words)) { const s = piece(/banner|sign|poster/i); return { on: s?.id ?? "board", medium: "brush" }; }
  if (/typ(?:es|ing|ed)|keyboard|screen|laptop|computer/i.test(words)) { const s = piece(/laptop|computer|monitor|screen|tv/i); return { on: s?.id ?? "screen", medium: "print" }; }
  return { on: by ?? "paper", medium: "pen" };
}
function paintOf(words: string, pieces: Surface[], by: string | undefined, seed: number, i: number): Paint {
  const n = String(1 + ((seed + i * 7) % 9)).padStart(2, "0");
  const piece = (re: RegExp) => pieces.find((p) => re.test(`${p.id} ${p.what}`));
  const base = { id: `paint${i + 1}`, t: 0.1, d: 0.75 } as const;
  if (/mehndi|mehendi|henna|মেহেদি|মেহেন্দি/i.test(words)) return { ...base, on: "hand", image: `mehndi_paisley_${n}`, medium: "mehndi", order: "strokes", ...(by ? { by } : {}) };
  if (/alpana|alpona|আলপনা|rangoli/i.test(words)) return { ...base, on: "floor", image: `alpana_${n}`, medium: "rice_paste", order: "radial", ...(by ? { by } : {}) };
  if (/rickshaw|রিকশা/i.test(words)) { const r = piece(/rickshaw/i); return { ...base, on: r?.id ?? "panel", image: `rickshaw_peacock_${n}`, medium: "brush", order: "strokes", ...(by ? { by } : {}) }; }
  const w = piece(/wall|দেয়াল|canvas|easel|board/i);
  return { ...base, on: w?.id ?? "wall", image: `mural_${n}`, medium: "brush", order: "fill_regions", ...(by ? { by } : {}) };
}

/** The kit fields of one shot: what the Director wrote where the shot's words ask for it, else the code's own reading. */
export function shotKit(o: {
  index: number; scene: BriefScene | undefined; words: string; raw?: KitShotRaw; weather?: string | null;
  pieces: Surface[]; cast: Set<string>; doer?: string; seed: number; language: "bn" | "en";
  /** the people's own names, so "রাফি লিখছে" finds rafi */
  names?: { id: string; name?: string }[];
}): { timeOfDay?: Keyed; weatherIntensity?: Keyed; writes?: Write[]; paints?: Paint[] } {
  const out: { timeOfDay?: Keyed; weatherIntensity?: Keyed; writes?: Write[]; paints?: Paint[] } = {};
  const words = o.words ?? "";
  try {
    // the hour: only when the script names it; the Director's number wins over the code's reading of the words
    const fromWords = hourFromWords(words);
    if (fromWords !== null) out.timeOfDay = readHour(o.raw?.hour) ?? fromWords;
    // the weather's strength: only for a shot that has weather
    if (o.weather) { const w = readRain(o.raw?.rain) ?? rainFromWords(words); if (w !== null) out.weatherIntensity = w; }
    // who writes or paints: the person named nearest before the verb ("Rafi writes ..."), else the scene's doer
    const cue = Math.max(words.search(WRITE_CUE), words.search(PAINT_CUE));
    const low = words.toLowerCase();
    const named = cue > 0 ? [...o.cast].map((id) => ({ id, at: low.lastIndexOf(id, cue) })).concat((o.names ?? []).map((n) => ({ id: n.id, at: n.name ? low.lastIndexOf(n.name.toLowerCase(), cue) : -1 }))).filter((x) => x.at >= 0).sort((x, y) => y.at - x.at)[0]?.id : undefined;
    const by = named ?? (o.doer && o.cast.has(o.doer) ? o.doer : undefined);
    // writing: only when the shot's words say something is written
    if (writesIn(words)) {
      const own = (o.raw?.writes ?? []).filter((w) => w && typeof w.text === "string" && w.text.trim());
      const list: Write[] = own.slice(0, 2).map((w) => {
        const surf = writeSurface(`${words} ${w.on ?? ""}`, o.pieces, by);
        const on = (w.on ?? "").toLowerCase().replace(/[^a-z0-9_.-]/g, "");
        const known = on && (o.pieces.some((p) => p.id === on) || o.cast.has(on) || ["floor", "ground", "wall", "paper", "board", "screen", "sky", "hand", "glass", "sign"].includes(on));
        const medium = (WRITE_MEDIA as readonly string[]).includes(lower(w.medium)) ? (lower(w.medium) as Write["medium"]) : surf.medium;
        const writer = (w.by ?? "").toLowerCase();
        return { on: known ? on : surf.on, text: w.text!.replace(/\s+/g, " ").trim(), medium, t: clampN(fin(w.at) ?? 0.15, 0, 0.8), ...(o.cast.has(writer) ? { by: writer } : by ? { by } : {}) };
      });
      if (!list.length) {
        const m = QUOTED.exec(words);
        const text = (m?.[1] ?? m?.[2] ?? "").trim();
        if (text) { const surf = writeSurface(words, o.pieces, by); list.push({ on: surf.on, text, medium: surf.medium, t: 0.15, ...(by ? { by } : {}) }); }
      }
      // a write in the wrong script is dropped (an English word in a Bangla board is fine when the script quoted it)
      if (list.length) out.writes = list;
    }
    // painting: only when the shot's words say something is painted
    if (paintsIn(words)) {
      const own = (o.raw?.paints ?? []).find((p) => p && (p.image || p.on));
      const code = paintOf(`${words} ${own?.image ?? ""}`, o.pieces, by, o.seed, 0);
      if (own) {
        const medium = (PAINT_MEDIA as readonly string[]).includes(lower(own.medium)) ? (lower(own.medium) as Paint["medium"]) : code.medium;
        const image = lower(own.image).replace(/[^a-z0-9_]/g, "_").slice(0, 40);
        const on = lower(own.on).replace(/[^a-z0-9_.-]/g, "");
        out.paints = [{ ...code, ...(image ? { image: /alpana|rangoli|rickshaw|mehndi|henna|mural|wall/.test(image) ? image : code.image } : {}), ...(on ? { on } : {}), medium, t: clampN(fin(own.at) ?? 0.1, 0, 0.7) }];
      } else out.paints = [code];
    }
  } catch { /* a kit field that cannot be read is left out: the shot plays without it */ }
  return out;
}

// ───────────── sound ─────────────
// the six older moods (music.ts) and the six modern ones (moods2.ts: song form with a verse, a chorus and a drop)
const MOODS = ["comic", "tense", "sad", "warm", "heroic", "spooky", "lofi", "chill", "hype", "cinematic", "romantic", "upbeat_pop", "none"] as const;
/** The reel's sound plan: normal mix with the Supervisor's music mood (else the tone decides), or foley first when the user asked for no music. */
export function soundFor(t: SceneTimeline, ai?: string, register?: string): SoundPlan {
  if (/\b(?:no|without) music\b|গান ছাড়া|মিউজিক ছাড়া|বাজনা ছাড়া/i.test(t.direction ?? "")) return { mix: "foley_first", music: "none" };
  const m = lower(ai);
  if (!(MOODS as readonly string[]).includes(m)) return { mix: "normal" };
  // a mood that fights the reel's register is dropped and the tone decides: a bouncy comic tune under a tense duel
  // or a grave scene, or a sad or spooky one under a comic reel, plays against the picture
  const clash = (register === "tense" || register === "grave") ? m === "comic" || m === "upbeat_pop" || (register === "grave" && m === "hype") : register === "comic" ? m === "sad" || m === "cinematic" : register === "warm" ? m === "spooky" || m === "tense" || m === "hype" : false;
  return clash ? { mix: "normal" } : { mix: "normal", music: m };
}

// ───────────── voices ─────────────
/** a creature's voice colour from what it is (a ghost, a jinn, a robot ...) */
function creatureTimbre(words: string, female: boolean): string | undefined {
  if (/ghost|spirit|ভূত|পেত্নী|শাঁকচুন্নি|petni|bhoot/i.test(words)) return female ? "ghost_f" : "ghost_m";
  if (/jinn|djinn|জ্বিন|demon|দৈত্য|monster|রাক্ষস/i.test(words)) return "jinn";
  if (/giant|দানব/i.test(words)) return "giant";
  if (/robot|রোবট|android|\bai\b/i.test(words)) return "robot";
  if (/mouse|rat|bird|sparrow|kitten|insect|bee|ইঁদুর|পাখি|চড়ুই|মৌমাছি/i.test(words)) return "small_creature";
  if (/talking (?:pot|kettle|chair|clock|phone|object)|কেটলি|হাঁড়ি/i.test(words)) return "talking_object";
  return undefined;
}
/**
 * A voice preset for everybody who may speak: the Supervisor's choice where it is a real preset, else by age,
 * gender and role words; creatures get a timbre (a ghost's reversed echo, a jinn's depth). The voice system's own
 * casting (castVoices) is run once here so the reel's notes say when two people could not be told apart.
 */
export function castFor(t: SceneTimeline, brief: Brief, ai: { id?: string; voice?: string }[] = [], people: readonly PersonRaw[] = [], preset?: TonePreset): { cast: CastRecord[]; notes: string[]; source: "ai" | "code" } {
  const notes: string[] = [];
  const asked = new Map(ai.filter((v) => v && v.id && v.voice).map((v) => [v.id!.toLowerCase(), readPresetId(v.voice)]));
  let fromAi = 0;
  const cast: CastRecord[] = [];
  for (const c of t.characters ?? []) {
    const id = c.id.toLowerCase();
    const r = brief.roster.find((x) => x.id === c.id || x.id === id);
    const roleWord = readPresetId((r?.role ?? "").split(/[\s,]+/).find((w) => readPresetId(w)) ?? "");
    // a role word only stands when it agrees with the drawn person (a "father" drawn as a woman is not a father's voice)
    const female = c.gender === "female";
    const fits = (p?: string) => !!p && !(female && /man|father|boy|grandfather|kolkata_man/.test(p) && !/woman/.test(p)) && !(!female && /woman|mother|girl|grandmother/.test(p)) && !(c.age === "child" && !/boy|girl/.test(p));
    const pick = asked.get(id);
    // Phase 3: the composed body's age band (a teen is drawn as a teen, so is heard as one)
    const figAge = (c as { figure?: { age?: string } }).figure?.age;
    const teen = figAge === "teen" && c.age !== "child";
    const voice = teen && !(pick && /teen/.test(pick)) ? presetFor({ gender: c.gender, age: "teen" }) : fits(pick) ? pick! : fits(roleWord) && c.age !== "child" ? roleWord! : presetFor({ gender: c.gender, age: c.age });
    if (fits(pick)) fromAi++;
    // the person's role (tea seller, rickshaw puller, Baul ...) drives their idle, their props and signature action
    const role = roleFor(c, people.find((p) => (p.id ?? "").toLowerCase() === id), brief, preset);
    cast.push({ id, voice, ...(role ? { role } : {}), ...(c.age === "child" ? { minor: true } : {}) });
  }
  for (const x of t.things ?? []) {
    if (!x.voice) continue;
    const id = x.id.toLowerCase();
    const words = `${x.what} ${x.voice}`;
    const female = /\b(?:she|her|woman|girl|female)\b|মেয়ে|নারী|পেত্নী|শাঁকচুন্নি/i.test(words);
    const pick = asked.get(id);
    const timbre = creatureTimbre(words, female);
    cast.push({ id, voice: pick && PRESET_IDS.includes(pick) ? pick : presetFor({ gender: female ? "female" : "male", age: "adult" }), ...(timbre ? { timbre } : {}) });
  }
  try {
    const members: CastInput[] = cast.map((r) => { const c = (t.characters ?? []).find((x) => x.id.toLowerCase() === r.id); const fa = (c as { figure?: { age?: string } } | undefined)?.figure?.age; return { id: r.id, voice: r.voice, timbre: r.timbre, gender: c?.gender, age: c?.age, ...(c && fa ? { look: { gender: c.gender, age: fa } } : {}) }; });
    members.push({ id: "narrator", role: "narrator", gender: t.production?.narrator?.gender ?? (/Nabanita|Tanishaa|Aria|Sonia|Neerja/.test(t.voice?.voiceId ?? "") ? "female" : "male") });
    const done = castVoices(members, { lang: t.language === "en" ? "en" : "bn", country: worldOf(t).country });
    notes.push(...done.notes.slice(0, 6).map((n) => `voices: ${n}`));
  } catch { /* the casting is checked again when the lines are voiced */ }
  return { cast, notes, source: fromAi > 0 ? "ai" : "code" };
}

// ───────────── camera moves ─────────────
/** the move words the Cameraman is offered (06 §3.1); the rest of the kit's moves are kept for the director's own hand */
export const MOVE_GUIDE = "push | pull | creep (a slow push while a moment holds) | punch (a quick push in on a punch line) | crash:<id> (a fast comic zoom onto a face) | pan:<id> (swing to that person) | whip:<id> (a very fast pan to them) | rack:<id> (focus shifts to them) | crane_up | crane_down | orbit | handheld (unease) | dutch (a tilted frame: only for something wrong or scary)";
/** moves that the stages draw themselves (the rest are a post transform that may crop an edge caption, so they are rationed) */
const STAGE_MOVES = new Set<CamMoveKind>(["push", "pull", "creep", "punch", "crash", "pan", "whip", "rack", "truck", "crane", "orbit", "static"]);
const ZOOMS = new Set<CamMoveKind>(["push", "pull", "creep", "punch"]);
/** `format`: the reel's format (src/lib/formats), whose shot grammar the Cameraman is told */
export type CamStyle = { register: Register; preset: TonePreset; format?: string };
const uneasy = (s: CamStyle) => s.register === "tense" || s.preset === "spooky_comic" || s.preset === "adventure" || s.preset === "stylised";

/** the moves the code gives a reel nobody else moved: an opening wide held still or opening out, a small punch on the payoff close-up */
function codeMoves(ctx: CameraContext, camera: Framing[][], s: CamStyle): (string | undefined)[][] {
  let crashes = 0;
  return camera.map((list, i) => {
    const c = ctx[i];
    return list.map((f, k): string | undefined => {
      const last = k === list.length - 1;
      // an opening wide holds still (or opens out a touch): the place is read, never crept in on
      if (k === 0 && f.shot === "wide" && (c.newPlace || i === 0)) return i % 2 ? "pull@0.08" : undefined;
      // a punch only on the payoff's own close-up; a medium leans in gently
      if (last && c.beat === "payoff" && f.shot === "close") return s.register === "comic" ? "punch@0.15" : "creep";
      if (last && c.beat === "payoff" && f.shot === "medium") return "creep@0.05";
      // a crash zoom only onto a close the camera already has (a crash makes a close-up of whatever it lands on)
      if (c.beat === "turn" && (c.emotion === "shock" || c.emotion === "angry") && f.on && c.onStage.includes(f.on) && (f.shot === "close" || f.shot === "medium")) {
        if (s.register === "comic" && crashes < 2 && f.shot === "close") { crashes++; return `crash:${f.on}`; }
        return "push@0.1";
      }
      if (f.shot === "insert") return "creep";
      if (uneasy(s) && (c.emotion === "nervous" || c.emotion === "shock") && k === 0 && i % 3 === 1) return "handheld@1";
      return undefined;
    });
  });
}

/**
 * Camera moves on the framings: the Cameraman's own where they read and fit (`given[i][k]` lines up with
 * `camera[i][k]`), else the code's. The variety rules: at most two moving framings a shot and about half of all
 * framings; never the same move opening two shots in a row; a crash zoom at most twice a reel and never twice
 * running; a pan or whip only onto somebody on stage; tilts and pans with nobody to go to become a creep (they
 * would be a post move that can crop an edge caption); dutch and handheld only where the tone is uneasy (dutch
 * once a reel, held to 5°, handheld at most twice).
 */
export function directMoves(ctx: CameraContext, camera: Framing[][], given: (string | undefined)[][] | null, s: CamStyle): { camera: (Framing & { move?: string })[][]; source: "ai" | "code" } {
  const anyAi = !!given?.some((l) => l?.some((m) => parseMove(m)));
  const want = anyAi ? given! : codeMoves(ctx, camera, s);
  let total = 0, moving = 0, crashes = 0, dutch = 0, handheld = 0, shakes = 0;
  let prevFirst = "", prevCrash = -9;
  const allFramings = camera.reduce((n, l) => n + l.length, 0);
  const cap = Math.max(1, Math.ceil(allFramings * 0.5));
  const out = camera.map((list, i) => {
    const c = ctx[i];
    let inShot = 0;
    return list.map((f, k): Framing & { move?: string } => {
      total++;
      const raw = want[i]?.[k];
      let spec = parseMove(raw);
      if (!spec || spec.kind === "static") return { ...f };
      // a target must be on stage; a pan, truck or tilt with nobody to go to is a creep instead
      if (spec.to && !c.onStage.includes(spec.to.toLowerCase())) spec = { ...spec, to: undefined };
      if ((spec.kind === "pan" || spec.kind === "truck" || spec.kind === "tilt") && !spec.to) spec = { kind: "creep" };
      if ((spec.kind === "whip" || spec.kind === "rack" || spec.kind === "crash") && !spec.to) spec = spec.kind === "crash" ? { kind: "punch" } : { kind: "creep" };
      if (f.shot === "insert" && !ZOOMS.has(spec.kind)) spec = { kind: "creep" };
      // rationed: post-only moves and the loud ones
      if (spec.kind === "dutch") { if (!uneasy(s) || dutch >= 1) return { ...f }; dutch++; spec = { kind: "dutch", amount: Math.min(5, Math.abs(spec.amount ?? 4)) }; }
      if (spec.kind === "handheld") { if (!uneasy(s) || handheld >= 2) return { ...f }; handheld++; spec = { kind: "handheld", amount: Math.min(1.5, Math.abs(spec.amount ?? 1)) }; }
      if (spec.kind === "shake") { if (shakes >= 2) return { ...f }; shakes++; }
      if (!STAGE_MOVES.has(spec.kind) && spec.kind !== "dutch" && spec.kind !== "handheld" && spec.kind !== "shake") return { ...f };
      // a crash zoom makes a close-up of whatever it lands on: only from a close or a medium, never on a ride
      if (spec.kind === "crash" && (c.ride || (f.shot !== "close" && f.shot !== "medium"))) spec = { kind: "push", amount: 0.1 };
      if (spec.kind === "crash") { if (crashes >= 2 || i - prevCrash <= 1) spec = { kind: "push" }; else { crashes++; prevCrash = i; } }
      // an opening wide is read, not crept in on: it holds still (a pull, opening out, may stay)
      if (k === 0 && f.shot === "wide" && (c.newPlace || i === 0) && (spec.kind === "creep" || spec.kind === "push" || spec.kind === "punch")) return { ...f };
      // variety: two moving framings a shot at most, about half the reel, and never the same opening move twice running
      if (inShot >= 2 || moving >= cap) return { ...f };
      if (k === 0 && spec.kind === prevFirst) return { ...f };
      if (k === 0) prevFirst = spec.kind;
      inShot++; moving++;
      const word = `${spec.kind}${spec.dir ? `_${spec.dir}` : ""}${spec.to ? `:${spec.to.toLowerCase()}` : ""}${spec.amount !== undefined ? `@${+spec.amount.toFixed(2)}` : ""}`;
      return { ...f, move: word };
    }).map((f, k) => { if (k === 0 && !f.move) prevFirst = ""; return f; });
  });
  void total;
  return { camera: out, source: anyAi ? "ai" : "code" };
}

// ───────────── transitions ─────────────
export const TRANSITION_GUIDE = "cut (most shots) | dissolve (time passes, a memory) | dip (a jump in time, a new day, a fade through black) | whip (an energetic jump to another place) | smash (a hard cut on a punch line) | iris (a cartoon close on the very last shot) | page (a storybook turn) | glitch (something technological goes wrong)";
const SKIP = /\b(?:later|next day|next morning|the following|years? (?:later|pass)|months? later|meanwhile|one day)\b|পরদিন|পরের দিন|পরে|বছর পর|এদিকে|একদিন|সেদিন/i;
const MEMORY = /\b(?:flashback|remember(?:s|ed)?|memory|memories|dream(?:s|ed|ing)?|imagin(?:es|ed|ing))\b|স্মৃতি|মনে পড়|স্বপ্ন|কল্পনা/i;
const TECH = /glitch|hack|virus|crash(?:es|ed)? (?:the )?(?:computer|phone|app)|signal|wifi|wi-fi|network|static|হ্যাক|নেটওয়ার্ক/i;

/**
 * The way INTO each shot (index 0 has none): the Cameraman's word where it reads and fits, else the code's. Most
 * cuts stay plain: at most one shot in three gets a transition, never the same kind twice running; a smash cut is
 * for a punch line (at most two), glitch only where something technological fails, page only in a gentle reel,
 * iris only on the last shot; a dissolve or a dip where the words skip time or remember.
 */
export function directTransitions(ctx: CameraContext, given: (string | undefined)[] | null, s: CamStyle): { list: (string | undefined)[]; source: "ai" | "code" } {
  const n = ctx.length;
  const budget = Math.max(1, Math.floor(n / 3));
  const anyAi = !!given?.some((w) => { const r = readTransition(w); return !!r && r.kind !== "cut"; });
  let used = 0, smashes = 0, prev: TransitionKind | "" = "", placeChanges = 0;
  const list: (string | undefined)[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) { list.push(undefined); continue; }
    const c = ctx[i];
    const words = `${c.seen ?? ""} ${c.line ?? ""}`;
    if (c.newPlace) placeChanges++;
    let kind: TransitionKind | undefined;
    let sec: number | undefined;
    if (anyAi) {
      const r = readTransition(given?.[i]);
      if (r && r.kind !== "cut") { kind = r.kind; sec = r.sec; }
    } else {
      if (MEMORY.test(words)) kind = "dissolve";
      else if (SKIP.test(words)) kind = s.register === "comic" ? "dip" : "dissolve";
      else if (c.newPlace) kind = s.register === "comic" ? (placeChanges % 2 ? "whip" : undefined) : s.register === "warm" ? "dissolve" : s.register === "grave" ? "dip" : undefined;
      else if (c.beat === "payoff" && c.emotion === "shock" && s.register === "comic") kind = "smash";
      if (kind === "dissolve") sec = 0.5;
    }
    if (kind) {
      // the rules
      if (kind === "glitch" && !TECH.test(words)) kind = s.register === "tense" ? "smash" : undefined;
      if (kind === "page" && s.preset !== "gentle") kind = "dissolve";
      if (kind === "iris" && i !== n - 1) kind = undefined;
      if (kind === "smash" && smashes >= 2) kind = undefined;
      if (kind === "match" && !c.newPlace) kind = "dissolve";
      if (kind && kind === prev) kind = undefined;
      if (kind && used >= budget) kind = undefined;
    }
    if (kind) {
      used++; if (kind === "smash") smashes++;
      prev = kind;
      list.push(sec !== undefined && Number.isFinite(sec) ? `${kind}@${clampN(sec, 0.2, 1.2)}` : kind);
    } else { prev = ""; list.push(undefined); }
  }
  return { list, source: anyAi ? "ai" : "code" };
}

/** what the staging's tone says the camera and the cuts may do */
export function camStyleOf(st: Pick<Staging, "tone"> | undefined): CamStyle {
  const t = st?.tone;
  return { register: t?.register ?? "comic", preset: t?.preset ?? "comic" };
}
