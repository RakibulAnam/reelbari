import { songForm, snapToMarker, type MusicMood, type SongForm } from "../sound/music";
import type { ShotV2, SoundPlan } from "../../remotion/stage/types";
import { FORMATS, FORMAT_LIST } from "./records";
import { ABILITY_NAMES, isFormatId, type AbilityId, type BeatSlot, type FormatId, type FormatRecord } from "./types";

/**
 * What a format tells the rest of the engine (MASTER §2.5, 06 §6–7):
 *  - formatGuide / formatMenu: the Director's brief, in the reel's language;
 *  - beatPlan: the format's beat slots laid on the reel's length, cut into shots of the format's length, and (for a
 *    song-led format) snapped to the song form: on a downbeat when one is near, else on a beat;
 *  - beatCuts: the cut grid a music video follows;
 *  - formatSound: the contract's sound plan for the format (an ASMR reel has no music and puts foley first);
 *  - formatNotes: which of a shot's fields the format does not use (said, never removed: the validators decide).
 * All pure; nothing throws. An unknown format id reads as `story`.
 */

const fmt = (id: unknown): FormatRecord => (isFormatId(id) ? FORMATS[id] : FORMATS.story);
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const r2 = (v: number) => Math.round(v * 100) / 100;

/** One line per format, for a Director prompt that must choose one. */
export function formatMenu(lang: "bn" | "en" = "en"): string {
  return FORMAT_LIST.map((f) => `- ${f.id}: ${f.name[lang]}. ${f.logline[lang]}`).join("\n");
}

/** The full brief for one format: beats, pacing, sound, captions, abilities and the rules it must watch. */
export function formatGuide(id: unknown, lang: "bn" | "en" = "en"): string {
  const f = fmt(id);
  const beats = f.beats.map((b) => `${b.label[lang]} (${Math.round(b.share * 100)}%${b.repeat ? ", ×n" : ""}${b.screen ? `, screen ${b.screen}` : ""}${b.panels ? `, panels ${b.panels}` : ""})`).join(" → ");
  const music = f.sound.music === "none" ? "no music" : f.sound.music === "song" ? `a song the cuts follow (${f.sound.mood ?? "warm"})` : `a ${f.sound.music} bed under the voice`;
  const lines = [
    `FORMAT ${f.id}: ${f.name[lang]}. ${f.guide[lang]}`,
    `Beats: ${beats}.`,
    `Shots: ${f.pacing.avgShot[0]}–${f.pacing.avgShot[1]} s each, hook within ${f.pacing.hookSec} s, never hold one framing past ${f.pacing.maxHoldSec} s; cut on the ${f.pacing.cutOn}. Reel ${f.pacing.reelSec[0]}–${f.pacing.reelSec[2]} s, best ${f.pacing.reelSec[1]} s.`,
    `Camera: sizes ${f.grammar.sizes.join(", ")}; moves ${f.grammar.moves.join(", ")}; transitions ${f.grammar.transitions.join(", ")}; POV ${f.grammar.povs.join(", ")}.`,
    `Never: ${f.grammar.avoid.join("; ")}.`,
    `Sound: ${music}; mix ${f.sound.mix}; voice ${f.sound.voice}${f.sound.stings.length ? `; stings ${f.sound.stings.join(", ")}` : "; no stings"}; foley ${f.sound.foley.join(", ")}.`,
    `Words on screen: ${f.captions.style}${f.captions.also.length ? ` (also ${f.captions.also.join(", ")})` : ""}, ${f.captions.position}, font ${f.captions.font}${f.captions.type ? `; type track ${JSON.stringify(f.captions.type)}` : ""}.`,
    `Abilities: ${f.abilities.core.map((a) => `${a} ${ABILITY_NAMES[a]}`).join(", ")} make the format; also allowed ${f.abilities.allowed.filter((a) => !f.abilities.core.includes(a)).join(", ")}.`,
    f.screens.length ? `Screens (our own invented UI, never a real app or channel): ${f.screens.join(", ")}.` : "No screens.",
    `Rules: ${f.rules.map((r) => `(${r.n}) ${r.say}`).join("; ")}.`,
  ];
  return lines.join("\n");
}

/** one shot of a beat plan */
export type PlannedBeat = {
  role: string;
  label: string;
  /** seconds from the start of the reel */
  t0: number;
  t1: number;
  size: BeatSlot["sizes"][number];
  move: BeatSlot["moves"][number];
  transitionIn: BeatSlot["transitionIn"];
  /** the first shot of a beat slot (a section of the format: on a song, it lands on a downbeat) */
  slotStart: boolean;
  screen?: BeatSlot["screen"];
  panels?: BeatSlot["panels"];
};
export type BeatPlan = { format: FormatId; seconds: number; beats: PlannedBeat[]; cuts: number[]; form?: SongForm };

/**
 * The format's beats on a reel `seconds` long. Each slot takes its share; a repeatable slot is cut into shots of the
 * format's typical length (alternating its sizes and moves so no two neighbours look the same). A song-led format
 * (cut on the beat) gets a song form for the length, and every cut snaps to the nearest bar line within half a bar.
 */
export function beatPlan(id: unknown, seconds: unknown, opts: { mood?: MusicMood; lang?: "bn" | "en" } = {}): BeatPlan {
  const f = fmt(id);
  const lang = opts.lang === "en" ? "en" : "bn";
  const total = Math.max(4, Math.min(300, fin(seconds, f.pacing.reelSec[1])));
  const avg = (f.pacing.avgShot[0] + f.pacing.avgShot[1]) / 2;
  const form = f.pacing.cutOn === "beat" || f.sound.music === "song" ? songForm(opts.mood ?? f.sound.mood ?? "warm", total) : undefined;
  const sum = f.beats.reduce((a, b) => a + b.share, 0) || 1;
  // a short reel drops optional slots first
  const slots = total < f.pacing.reelSec[0] ? f.beats.filter((b) => !b.optional) : f.beats;
  const slotSum = slots.reduce((a, b) => a + b.share, 0) || sum;
  const beats: PlannedBeat[] = [];
  let t = 0;
  for (const s of slots) {
    const len = (s.share / slotSum) * total;
    const n = s.repeat ? Math.max(1, Math.round(len / avg)) : 1;
    for (let k = 0; k < n; k++) {
      const t0 = t + (len * k) / n, t1 = t + (len * (k + 1)) / n;
      beats.push({ role: s.role, label: s.label[lang], slotStart: k === 0, t0, t1, size: s.sizes[k % s.sizes.length], move: s.moves[k % s.moves.length], transitionIn: k === 0 ? s.transitionIn : "cut", ...(s.screen ? { screen: s.screen } : {}), ...(s.panels ? { panels: s.panels } : {}) });
    }
    t += len;
  }
  // snap inner cuts to the song (song-led formats): a slot's start to a bar line, other cuts to a bar line within
  // half a beat or else the nearest beat, keeping every shot at least one beat long
  if (form) {
    const beatSec = form.barSec / form.beatsPerBar;
    const beatGrid = { ...form, markers: Array.from({ length: form.bars * form.beatsPerBar }, (_, k) => +(k * beatSec).toFixed(4)) };
    for (let i = 1; i < beats.length; i++) {
      // a slot's first shot (a new section of the reel) takes a bar line up to half a bar away
      const onBar = snapToMarker(form, beats[i].t0, "bar", beats[i].slotStart ? form.barSec / 2 : beatSec / 2);
      const snapped = onBar !== beats[i].t0 ? onBar : snapToMarker(beatGrid, beats[i].t0, "bar", beatSec);
      // a shot is at least a beat and most of the format's shortest shot
      const lo = beats[i - 1].t0 + Math.max(beatSec * 0.99, f.pacing.avgShot[0] * 0.9);
      // too close to the shot before: the first beat after it
      const at = snapped >= lo ? snapped : Math.ceil((lo - 1e-6) / beatSec) * beatSec;
      if (at > total - beatSec * 0.99) {
        // no room left for this shot on the grid: the shot before runs on (a very short reel of a long format)
        beats.splice(i, 1);
        i--;
        continue;
      }
      beats[i - 1].t1 = at;
      beats[i].t0 = at;
    }
  }
  for (const b of beats) { b.t0 = r2(b.t0); b.t1 = r2(b.t1); }
  if (beats.length) beats[beats.length - 1].t1 = r2(total);
  return { format: f.id, seconds: r2(total), beats, cuts: beats.slice(1).map((b) => b.t0), ...(form ? { form } : {}) };
}

/**
 * Cut times on a song's grid for a reel of `seconds`: every bar, every half bar or every beat (a chorus montage cuts
 * faster). Times are seconds from the reel's start; the first (0) is not a cut.
 */
export function beatCuts(seconds: unknown, mood: unknown = "comic", opts: { every?: "bar" | "half" | "beat"; from?: number; to?: number } = {}): { cuts: number[]; form: SongForm } {
  const total = Math.max(4, Math.min(300, fin(seconds, 30)));
  const form = songForm(typeof mood === "string" ? mood : "comic", total);
  const step = opts.every === "beat" ? form.barSec / form.beatsPerBar : opts.every === "half" ? form.barSec / 2 : form.barSec;
  // never past the song's last bar (the form is whole bars, a little shorter or longer than the reel)
  const from = Math.max(0, fin(opts.from, 0)), to = Math.min(total, form.bars * form.barSec, fin(opts.to, total));
  const cuts: number[] = [];
  for (let t = step; t < to - step * 0.25; t += step) if (t > from) cuts.push(r2(t));
  return { cuts, form };
}

/** The contract's sound plan for a format (what SoundPlan.mix and .music should say). */
export function formatSound(id: unknown): SoundPlan {
  const f = fmt(id);
  const music = f.sound.music === "none" ? "none" : f.sound.music === "song" ? (f.sound.mood ?? "warm") : f.sound.music;
  return { mix: f.sound.mix, music };
}

/** may this format use this ability? */
export const allows = (id: unknown, ability: AbilityId): boolean => fmt(id).abilities.allowed.includes(ability) || fmt(id).abilities.core.includes(ability);

/** the shot fields each ability writes (so a staged shot can be checked against its format) */
const FIELD_ABILITY: [keyof ShotV2, AbilityId][] = [
  ["crowds", "A1"], ["water", "A6"], ["events", "A7"], ["binds", "A8"], ["combat", "A8"], ["surfaces", "A9"], ["travel", "A10"],
  ["fp", "A13"], ["setMotion", "A17"], ["routine", "A18"], ["cloth", "A19"], ["writes", "A5"], ["paints", "A5"],
  ["link", "A-1"], ["replay", "A-1"], ["panels", "A-4"], ["type", "A-5"], ["frame", "A-6"], ["gravity", "A-9"],
];

/**
 * Notes for a staged shot's fields that its format does not use ("asmr: a crowd is not part of this format"). The
 * shot is not changed: a format is a guide, and the validators own budgets and safety.
 */
export function formatNotes(id: unknown, shot: unknown): string[] {
  const f = fmt(id);
  if (!shot || typeof shot !== "object") return [];
  const s = shot as Record<string, unknown>;
  const notes: string[] = [];
  for (const [field, ab] of FIELD_ABILITY) {
    if (s[field] == null) continue;
    if (!allows(f.id, ab)) notes.push(`${f.id}: ${String(field)} (${ab} ${ABILITY_NAMES[ab]}) is not part of this format`);
  }
  if (Array.isArray(s.lines) && s.lines.some((l) => l && typeof l === "object" && (l as { flow?: unknown }).flow) && !allows(f.id, "A-7")) notes.push(`${f.id}: a beat-locked line (A-7 line.flow) is not part of this format`);
  if (Array.isArray(s.overlay) && s.overlay.some((o) => o && typeof o === "object" && ["chart", "map", "flow", "xray"].includes(String((o as { kind?: unknown }).kind))) && !allows(f.id, "A11")) notes.push(`${f.id}: diagrams and maps (A11) are not part of this format`);
  return notes;
}
