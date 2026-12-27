import type { SceneTimeline } from "../../remotion/schema";
import { computeTimelineMeta } from "../../remotion/meta";
import { contactsFor } from "../../remotion/stage/contact";
import { eraAt } from "../../remotion/stage/eras";
import { toneAt } from "../../remotion/stage/tone";
import type { SoundPlan, Staging } from "../../remotion/stage/types";
import { contactRef, mergeSpans, soundKey, type BedRef, type MixBed, type MixHit, type MusicRef, type SfxRef, type SoundMix, type SoundRef, type Span } from "../../remotion/sound/mix";
import { BED_SECONDS, bedFor, type BedId } from "./beds";
import { bpmOf, beatMap } from "../../remotion/stage/beatmap";
import { atTempo, isMood, songForm, type MusicMood } from "./music";
import { asSongForm, isModernMood, songForm2 } from "./moods2";
import { SFX, isSfx } from "./sfx";
import { toonSound } from "./toon";
import { styleSound, type StyleSound } from "./styles";
import { parseMove } from "../../remotion/stage/camera2";
import { transitionInto } from "../../remotion/transitions/plan";

/**
 * Plans a reel's sound (MASTER item 11): which bed plays under each run of shots, which music mood on which song
 * form, where speech is (to duck under), each shot's floor and register (for the contacts the layer sounds at render
 * time), and the palette of contact effects to pre-render. Pure: no files, no network. The bank (bank.ts /
 * files.ts) renders the refs and fills in the URLs; the SoundLayer plays the result.
 *
 * Back-compatible: a reel whose staging has no `sound` field gets a disabled mix (nothing new plays) unless the
 * caller passes `force: true`. The reel's own `sfx: false` switch turns off the contact effects.
 *
 * A reel also gets what its art style adds (./styles/<style>.ts): its own mood, the sounds of its joins and
 * the effects it plays instead of common ones.
 */

export type PlanOpts = {
  /** plan a mix even when the staging names no `sound` (the studio opting a reel in) */
  force?: boolean;
  /** the trial cap, as MainVideo gets it */
  maxDurationSec?: number | null;
  /** music for reels that do not name one: by default the tone decides */
  defaultMusic?: MusicMood | "none";
};

const REGISTER_MOOD: Record<string, MusicMood> = { warm: "warm", comic: "comic", tense: "tense", heroic: "heroic", grave: "sad" };
/** the older ToneNow.music names, and a few words a director may write, to our moods */
const MOOD_WORDS: Record<string, MusicMood> = { gentle: "warm", playful: "comic", suspense: "tense", triumph: "heroic", sombre: "sad", somber: "sad", horror: "spooky", scary: "spooky", happy: "warm", funny: "comic", romance: "warm", action: "heroic", emotional: "sad" };

/** the floor a bed's place has, for footsteps */
const SURFACE_OF: Record<BedId, string> = {
  village_day: "dirt", village_evening: "dirt", village_night: "dirt", dhaka_street: "tile", city_roof: "tile", market: "dirt", rain_tin: "wet", rain_light: "wet",
  storm: "wet", office: "tile", classroom: "tile", home: "tile", night_jungle: "grass", ghat: "wood", field: "grass", sea: "wet", room_tone: "wood",
};

const fin = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const str = (v: unknown) => (typeof v === "string" ? v : undefined);

/**
 * The music a reel plays: the staging's own word, else the tone's register over most of its shots. `own`:
 * the style may have a default of its own, and may play one mood for another.
 */
export function musicFor(sound: SoundPlan | undefined, registers: readonly string[], preset?: string, fallback?: MusicMood | "none", own?: StyleSound): string {
  const known = (m: unknown): m is string => isMood(m) || isModernMood(m) || (!!own?.mood && m === own.mood.id);
  const named = sound?.music?.toLowerCase();
  if (own && sound?.mix !== "foley_first" && named !== "none" && named !== "off") {
    if (own.mood && named === own.mood.id) return named;
    const clear = !!named && (isMood(named) || !!MOOD_WORDS[named] || isModernMood(named));
    const m = !clear && !fallback && own.default ? own.default : musicFor(sound, registers, preset, fallback);
    const to = own.replace?.[`music:${m}`] ?? m;
    return known(to) ? to : "none";
  }
  if (sound?.mix === "foley_first") return "none";
  if (named === "none" || named === "off") return "none";
  if (isMood(named)) return named;
  if (named && MOOD_WORDS[named]) return MOOD_WORDS[named];
  // the modern moods (moods2.ts: lofi, chill, hype, cinematic, romantic, upbeat_pop), only by their exact names: a
  // loose word an older staging wrote ("epic", "romance") keeps the meaning it always had
  if (isModernMood(named)) return named;
  if (fallback) return fallback;
  if (preset === "spooky_comic") return "spooky";
  const count = new Map<string, number>();
  for (const r of registers) count.set(r, (count.get(r) ?? 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "comic";
  return REGISTER_MOOD[top] ?? "comic";
}

/** The effect a style plays for a common one (its variant first, then the effect); the ref itself when it says nothing. An id nobody has is silence. */
export function swapped(ref: SfxRef, own: StyleSound | undefined): SfxRef {
  const to = own?.replace?.[`${ref.id}:${ref.variant ?? ""}`] ?? own?.replace?.[ref.id];
  if (!to) return ref;
  const { variant, ...rest } = ref;
  return { ...rest, id: isSfx(to) ? to : "none", ...(variant && isSfx(to) && SFX[to].variants?.includes(variant) ? { variant } : {}) };
}

/**
 * A mix with `alias` (common file key → the style's own): the layer looks a contact's sound up by its common key, so
 * once the bank is filled that key simply points at the style's file. A sound that could not be made keeps the common one.
 */
export type PlannedMix = SoundMix & { alias?: Record<string, string> };
export function ownSounds(bank: Record<string, string>, mix: PlannedMix): Record<string, string> {
  if (!mix.alias) return bank;
  const out = { ...bank };
  for (const [common, own] of Object.entries(mix.alias)) if (bank[own]) out[common] = bank[own];
  return out;
}

/** the accent each register gives a smash cut or a crash zoom */
const STING_OF: Record<string, string> = { comic: "boing", warm: "chime", tense: "dun_dun", heroic: "brass_hit", grave: "low_bell" };
/** the noise of what comes over a place, on the frame it begins: water, a blast, flames, a quake, a gale, many who cheer */
const NOISE: Partial<Record<string, [string, number, number]>> = { flow: ["river", 1, -3], burst: ["impact", 1, -2], heat: ["sizzle", 0.7, -8], shake: ["thunder", 0.8, -5], wind: ["wind", 0.8, -6] };
export function worldHits(st: Staging | undefined, sceneFrames: readonly number[], total: number, seed: number): MixHit[] {
  const out: MixHit[] = []; let start = 0;
  (Array.isArray(st?.shots) ? st!.shots : []).forEach((shot, i) => {
    const len = sceneFrames[i] ?? 0, w = (shot as { world?: { forces?: { kind: string; t: number }[]; formations?: { does?: { t: number; act: string }[] }[] } } | undefined)?.world, had = new Set<string>();
    const add = (t: number, id: string, strength: number, gainDb: number, why: string) => { const f = Math.round(start + t * len); if (had.has(id) || out.length >= 8 || f < 0 || f >= total) return; had.add(id); const ref: SfxRef = { kind: "sfx", id, strength, seed: seed + i }; out.push({ frame: f, ref, key: soundKey(ref), gainDb, why }); };
    // (what was there before the cut has been heard)
    for (const f of w?.forces ?? []) { const n = NOISE[f.kind]; if (n && f.t > 0) add(f.t, n[0], n[1], n[2], `${f.kind} in shot ${i + 1}`); }
    for (const d of w?.formations?.[0]?.does ?? []) if (d.act === "cheer" && d.t > 0) add(d.t, "crowd_murmur", 1, -2, `cheering in shot ${i + 1}`);
    start += len;
  });
  return out;
}
/**
 * Stings follow the edit: the director's loud camera and cut choices get their sound, so a reel that moves gets
 * accents without anybody placing them. A whip (a cut or a move) is a whoosh, a page turn a swish, a crash zoom or a
 * smash cut a sting in the shot's register (a comic crash zoom is the serial's triple zoom). Rationed: at most one a
 * shot, two seconds apart, eight a reel. A reel with no moves and no transitions gets none.
 * A style's own join sounds what its JoinDef names, from its first frame, by the same ration.
 */
export function stingsFor(st: Staging | undefined, registers: readonly string[], sceneFrames: readonly number[], fps: number, total: number, seed: number, style?: string, own?: StyleSound): MixHit[] {
  const out: MixHit[] = [];
  if (!st || !Array.isArray(st.shots)) return out;
  let start = 0, last = -1e9;
  const add = (frame: number, common: SfxRef, why: string, gainDb = -6) => {
    const f = Math.round(frame), ref = swapped(common, own);
    if (!isSfx(ref.id) || f < 0 || f >= total || f - last < fps * 2 || out.length >= 8) return;
    last = f;
    out.push({ frame: f, ref, key: soundKey(ref), gainDb, why });
  };
  st.shots.forEach((shot, i) => {
    const len = sceneFrames[i] ?? 0;
    const reg = registers[i] ?? "comic";
    const before = out.length;
    try {
      const tr = transitionInto(st, i, fps, sceneFrames, style);
      if (tr?.join.sound) add(start - tr.outFrames, { kind: "sfx", id: tr.join.sound, strength: 0.6, seed: seed + i }, `${tr.join.id} into shot ${i + 1}`, -8);
    } catch { /* no transition: no sting */ }
    if (out.length === before) for (const k of Array.isArray(shot?.cam) ? shot.cam : []) {
      const mv = parseMove((k as { move?: unknown }).move);
      if (!mv) continue;
      const at = start + Math.max(0, Math.min(1, Number(k.t) || 0)) * len;
      if (mv.kind === "crash") add(at, reg === "comic" ? { kind: "sfx", id: "zoom_triple", strength: 0.7, seed: seed + i } : { kind: "sfx", id: "sting", variant: STING_OF[reg] ?? "dun_dun", strength: 0.7, seed: seed + i }, `crash zoom in shot ${i + 1}`);
      else if (mv.kind === "whip") add(at, { kind: "sfx", id: "whoosh", strength: 0.6, seed: seed + i }, `whip pan in shot ${i + 1}`, -8);
      if (out.length > before) break;
    }
    start += len;
  });
  return out;
}

/** Where people speak, in reel frames: each scene's word timings, or its whole voice when there are none. */
export function speechSpans(timeline: SceneTimeline, sceneFrames: readonly number[], fps: number): Span[] {
  const spans: Span[] = [];
  let start = 0;
  timeline.scenes.forEach((s, i) => {
    const len = sceneFrames[i] ?? 0;
    if (s.audioUrl) {
      const words = Array.isArray(s.words) ? s.words.filter((w) => w && Number.isFinite(w.start) && Number.isFinite(w.end) && w.end >= w.start) : [];
      if (words.length) for (const w of words) spans.push({ from: start + w.start * fps, to: Math.min(start + len, start + w.end * fps + 2) });
      else spans.push({ from: start, to: start + Math.min(len, fin(s.audioDurationSec, len / fps) * fps) });
    }
    start += len;
  });
  return mergeSpans(spans, Math.round(fps * 0.4));
}

/**
 * The plan. `refs` is every sound the mix needs rendered (unique by key): beds, the music, planned hits and the
 * contact palette. Never throws: a timeline it cannot read gives a disabled mix.
 */
export function planReelSound(timeline: SceneTimeline, opts: PlanOpts = {}): { mix: PlannedMix; refs: SoundRef[] } {
  const fps = fin(timeline?.fps, 30) || 30;
  const empty = (why?: string) => ({ mix: { version: 1 as const, enabled: false, mix: "normal" as const, fps, totalFrames: 1, beds: [], hits: [], speech: [], bank: {}, surfaces: [], registers: [], flags: why ? [why] : [] }, refs: [] });
  try {
    if (!timeline || !Array.isArray(timeline.scenes) || !timeline.scenes.length) return empty("no scenes");
    const st = (timeline.staging ?? undefined) as (Staging & { sound?: SoundPlan }) | undefined;
    const sound = st && typeof st === "object" && st.sound && typeof st.sound === "object" ? st.sound : undefined;
    if (!sound && !opts.force && !timeline.toon) return empty();
    const meta = computeTimelineMeta(timeline, opts.maxDurationSec ?? null);
    const total = meta.durationInFrames;
    const seed = (fin(st?.seed, 0) >>> 0) || 1;
    const shots = Array.isArray(st?.shots) ? st!.shots : [];
    const sets = Array.isArray(st?.sets) ? st!.sets : [];
    const own = styleSound(timeline.template), toon = toonSound(timeline, total, seed, isSfx);
    const firstPlace = timeline.scenes.find((s) => s.place)?.place;

    // ── per shot: register, bed, floor ──
    const registers: string[] = [];
    const bedIds: BedId[] = [];
    let prev: string[] = [];
    timeline.scenes.forEach((scene, i) => {
      const shot = shots[i] as (Staging["shots"][number] & { timeOfDay?: unknown }) | undefined;
      let register = "comic";
      try { register = toneAt(st?.tone, i, eraAt(st?.eras, i).era, false, prev as never[]).register; } catch { /* the comic default */ }
      registers.push(register); prev = [...prev, register];
      const set = sets[fin(shot?.set, 0)] ?? sets[0];
      const place = str(scene.place?.kind) ?? str(firstPlace?.kind) ?? (set ? (set.place === "room" ? "home" : set.backdrop === "city" ? "street" : set.backdrop === "river" ? "ghat" : set.backdrop === "market" ? "market" : set.backdrop === "field" ? "field" : "village") : "village");
      const time = typeof shot?.timeOfDay === "number" ? shot.timeOfDay : str(scene.place?.time) ?? str(firstPlace?.time) ?? set?.light ?? "day";
      const weather = str(shot?.weather) ?? str(scene.weather);
      bedIds.push(bedFor(place, time, weather));
    });
    const surfaces = bedIds.map((b) => SURFACE_OF[b] ?? "dirt");

    // ── beds: one per run of shots in the same place ──
    const beds: MixBed[] = [];
    let at = 0;
    bedIds.forEach((id, i) => {
      const len = meta.sceneFrames[i] ?? 0;
      const from = at, to = Math.min(total, at + len);
      at += len;
      if (from >= total) return;
      const last = beds[beds.length - 1];
      if (last && last.ref.id === id && last.to === from) { last.to = to; return; }
      // a bed is a loop: three takes per place are plenty, so files are shared between reels
      const ref: BedRef = { kind: "bed", id, seconds: BED_SECONDS, seed: 1 + (seed % 3) };
      beds.push({ from, to, ref, key: soundKey(ref), gainDb: 0 });
    });

    if (toon) beds.splice(0, beds.length, ...toon.beds);

    // ── music on its song form, fitted to the whole reel ──
    const mood = musicFor(toon?.mood ? ({ ...sound, music: toon.mood } as SoundPlan) : sound, registers, typeof st?.tone === "object" ? st?.tone?.preset : undefined, opts.defaultMusic, own);
    let music: SoundMix["music"];
    if (mood !== "none") {
      // the music is written for the reel's length rounded UP to 2 s (it fades with the reel), in one of three takes, so
      // reels of about the same length and mood share one file instead of each writing a new 3 MB track
      const ref: MusicRef = { kind: "music", mood, seconds: Math.max(2, Math.ceil(total / fps / 2) * 2), seed: 1 + (seed % 3) };
      // a new rubber hose reel bobs, steps and cuts on a beat of whole frames (stage/beatmap.ts): the band plays that very beat. (A modern
      // mood somebody asked for by name keeps its own.)
      const own1 = own?.mood?.id === mood ? own.mood : undefined; if (timeline.template === "rubberHose" && (own1 || isMood(mood))) ref.bpm = bpmOf(beatMap(timeline));
      const tuned = atTempo(mood, ref.bpm, own1);
      // a modern mood keeps its own form (verse, chorus, a drop), handed on in the old shape the edit reads
      const f = tuned ? songForm(mood, ref.seconds!, false, tuned) : isMood(mood) ? songForm(mood, ref.seconds!) : asSongForm(songForm2(mood, ref.seconds!));
      music = { from: 0, ref, key: soundKey(ref), gainDb: 0, form: { bpm: f.bpm, barSec: f.barSec, bars: f.bars, sections: f.sections.map((s) => ({ kind: s.kind, startSec: s.startSec, endSec: s.endSec })), markers: f.markers } };
    }

    // ── the contact palette: every contact the bus will report, plus a few general takes for anything new ──
    const palette: SfxRef[] = [];
    const flags: string[] = [];
    if (toon) { /* (its sounds are planned shot by shot, nothing is worked out from a stage) */ } else if (timeline.sfx !== false) {
      let contacts: ReturnType<typeof contactsFor> = [];
      try { contacts = contactsFor(st ?? null, timeline, fps); } catch { contacts = []; }
      contacts.forEach((c, k) => palette.push(contactRef(c, surfaces[c.shot] ?? "dirt", registers[c.shot] ?? "comic", k)));
      for (const s of [0, 1 / 3, 2 / 3, 1]) palette.push({ kind: "sfx", id: "impact", strength: s, seed: 1 });
      for (const surf of new Set(surfaces)) palette.push({ kind: "sfx", id: "step", variant: surf, strength: 0, seed: 1 });
    } else flags.push("sfx off: contacts are silent");
    const hits: MixHit[] = timeline.sfx === false ? [] : [...stingsFor(st, registers, meta.sceneFrames, fps, total, seed, timeline.template, own), ...worldHits(st, meta.sceneFrames, total, seed), ...(toon?.hits ?? [])];
    // the style's own takes beside the common ones, and which key stands for which
    const alias: Record<string, string> = {};
    if (own?.replace) for (const r of [...palette]) {
      const to = swapped(r, own);
      if (to === r) continue;
      palette.push(to); alias[soundKey(r)] = soundKey(to);
    }

    const refs = new Map<string, SoundRef>();
    for (const r of [...beds.map((b) => b.ref), ...(music ? [music.ref] : []), ...hits.map((h) => h.ref), ...palette]) refs.set(soundKey(r), r);
    return {
      mix: {
        version: 1, enabled: true, mix: sound?.mix === "foley_first" ? "foley_first" : "normal", fps, totalFrames: total,
        beds, ...(music ? { music } : {}), hits, speech: speechSpans(timeline, meta.sceneFrames, fps), bank: {}, surfaces, registers, flags, ...(Object.keys(alias).length ? { alias } : {}),
      },
      refs: [...refs.values()],
    };
  } catch (e) {
    return empty(`sound plan failed: ${e instanceof Error ? e.message : String(e)}`);
  }
}
