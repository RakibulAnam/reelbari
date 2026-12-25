import { computeTimelineMeta } from "../meta";
import type { SceneTimeline } from "../schema";
import { contactsFor } from "../stage/contact";
import type { Staging } from "../stage/types";
import { LEVELS, bankUrl, contactRef, dbToGain, duckGain, mergeSpans, readMix, type SoundContact, type SoundMix, type Span } from "./mix";

/**
 * A reel's sound as a list of files with a start, a length and a level: what the SoundLayer plays in the player, and
 * what the server mixes into the one audio file of a video made on the customer's device (src/lib/render/audio.ts).
 * One list, so what people hear in the preview is what they get in the file. Pure.
 */
export type SoundClip = { key: string; name: string; url: string; /** reel frame it starts on */ from: number; /** the most frames it may play */ frames: number; loop?: boolean; /** a level, or the level at a frame counted from `from` */ gain: number | ((f: number) => number) };

const fin = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp01 = (v: number) => Math.min(1, Math.max(0, fin(v, 0)));

export type LayerOpts = { timeline?: SceneTimeline; contacts?: readonly SoundContact[]; speech?: readonly Span[]; volume?: number };

/** The planned sound layer (beds, music, planned hits, contact sounds). `mix` must have been through readMix. */
export function layerClips(mix: SoundMix, { timeline, contacts, speech: speechIn, volume = 1 }: LayerOpts = {}): SoundClip[] {
  const master = clamp01(volume);
  if (!mix.enabled || master <= 0) return [];
  const speech = speechIn ? mergeSpans(speechIn) : mix.speech, fps = mix.fps, out: SoundClip[] = [];
  const fade = Math.max(1, Math.round(LEVELS.bedFadeSec * fps));
  const bedDb = mix.mix === "foley_first" ? LEVELS.foleyBedDb : LEVELS.bedDb;
  mix.beds.filter((b) => b.url).forEach((b, i) => {
    // each bed starts half a fade early and ends half a fade late, so neighbours overlap by one fade
    const from = Math.max(0, b.from - (i > 0 ? Math.round(fade / 2) : 0));
    const dur = Math.max(1, Math.min(mix.totalFrames, b.to + Math.round(fade / 2)) - from);
    const g = dbToGain(bedDb + fin(b.gainDb)) * master;
    out.push({ key: `bed${i}`, name: `Bed: ${b.ref.id}`, url: b.url!, from, frames: dur, loop: true, gain: (f) => {
      const fadeIn = i > 0 ? Math.min(1, f / fade) : Math.min(1, f / Math.max(1, Math.round(fps * 0.3)));
      return clamp01(g * Math.min(fadeIn, Math.min(1, (dur - f) / fade)) * duckGain(from + f, speech, LEVELS.bedDuckDb, fps));
    } });
  });
  if (mix.music?.url) {
    const m = mix.music, from = Math.max(0, Math.round(fin(m.from)));
    out.push({ key: "music", name: `Music: ${m.ref.mood}`, url: m.url!, from, frames: Math.max(1, mix.totalFrames - from), gain: (f) => {
      const abs = Math.round(fin(m.from)) + f;
      const fadeIn = Math.min(1, f / Math.max(1, Math.round(LEVELS.musicFadeInSec * fps)));
      const tail = Math.min(1, (mix.totalFrames - abs) / Math.max(1, Math.round(0.5 * fps)));
      return clamp01(dbToGain(LEVELS.musicDb + fin(m.gainDb)) * master * fadeIn * tail * duckGain(abs, speech, LEVELS.musicDuckDb, fps));
    } });
  }
  mix.hits.filter((h) => h.url && h.frame >= 0 && h.frame < mix.totalFrames).forEach((h, i) => {
    const from = Math.round(h.frame), g = clamp01(dbToGain(LEVELS.hitDb + fin(h.gainDb)) * master);
    out.push({ key: `hit${i}`, name: `Sound: ${h.ref.id}`, url: h.url!, from, frames: Math.max(1, mix.totalFrames - from), gain: g });
  });
  contactHits(mix, timeline, contacts).forEach((s, i) => {
    const g = clamp01(s.gain * master);
    out.push({ key: `c${i}`, name: "Contact", url: s.url, from: s.frame, frames: Math.max(1, Math.min(mix.totalFrames - s.frame, fps * 6)), gain: g });
  });
  return out;
}

/** Every contact that sounds: given, or read off the reel's own contact bus at the mix's frame rate. */
function contactHits(mix: SoundMix, timeline?: SceneTimeline, contacts?: readonly SoundContact[]): { frame: number; url: string; gain: number }[] {
  let list: readonly SoundContact[] = contacts ?? [];
  if (!contacts && timeline) {
    try { list = contactsFor((timeline.staging as Staging | undefined) ?? null, timeline, mix.fps); } catch { list = []; }
  }
  // the reel-frame of every designed scene cue (scene.sounds with a file), for the sound-word check below
  const cueFrames: number[] = [];
  if (timeline && Array.isArray(timeline.scenes)) {
    try {
      const meta = computeTimelineMeta(timeline, null);
      let start = 0;
      timeline.scenes.forEach((sc, i) => {
        const len = meta.sceneFrames[i] ?? 0;
        for (const cue of sc?.sounds ?? []) if (cue?.url) cueFrames.push(start + Math.round(fin(cue.at, 0.2) * len));
        start += len;
      });
    } catch { /* no cue frames: every contact sounds */ }
  }
  const near = Math.max(2, Math.round(mix.fps * 0.35));
  const out: { frame: number; url: string; gain: number }[] = [];
  const lastWalk = new Map<string, number>();
  let take = 0, lastFrame = -999;
  for (const c of list) {
    if (!c || !Number.isFinite(c.f) || c.f < 0 || c.f >= mix.totalFrames) continue;
    // two contacts on the same frame are one sound (the louder, which the bus sorts first)
    if (c.f === lastFrame) continue;
    // a sound word with a designed cue on it: the cue (MainVideo) is that sound
    if (c.source === "fx" && cueFrames.some((q) => Math.abs(q - c.f) <= near)) continue;
    // one walker's overlapping walk keys can put two footfalls a frame or two apart: that is one footfall
    const who = (c as { by?: unknown }).by;
    if (c.source === "walk" && typeof who === "string") {
      const prev = lastWalk.get(who);
      if (prev !== undefined && c.f - prev < Math.max(3, Math.round(mix.fps * 0.12))) continue;
      lastWalk.set(who, c.f);
    }
    lastFrame = c.f;
    const shot = Math.max(0, Math.round(fin(c.shot, 0)));
    const url = bankUrl(mix.bank, contactRef(c, mix.surfaces[shot] ?? "dirt", mix.registers[shot] ?? "comic", take++));
    if (!url) continue;
    // footsteps sit low; foley-first reels bring every contact forward
    const base = mix.mix === "foley_first" ? LEVELS.foleyHitDb : LEVELS.hitDb;
    // footsteps sit under everything; an angry walk's stomps are heavier, but still a walk, not a blow
    const stepDb = c.kind === "step" ? -8 : c.source === "walk" ? -5 : 0;
    out.push({ frame: Math.round(c.f), url, gain: Math.min(1, dbToGain(base + stepDb)) });
  }
  return out.slice(0, 400);
}

/**
 * The whole reel's sound: every line's voice, the story's own cues and the sound layer, by the same rules as MainVideo
 * (the layer only while it still fits the reel; a cue on top of an acted hit is left out).
 */
export function reelClips(timeline: SceneTimeline, maxDurationSec: number | null): { clips: SoundClip[]; frames: number; fps: number } {
  const meta = computeTimelineMeta(timeline, maxDurationSec), fps = timeline.fps || 30, clips: SoundClip[] = [];
  const read = readMix((timeline as { soundMix?: unknown }).soundMix);
  const mix = read.enabled && read.fps === timeline.fps && Math.abs(read.totalFrames - computeTimelineMeta(timeline, null).durationInFrames) <= 1 ? read : null;
  let acted: { shot: number; at: number }[] = [];
  if (mix) try { acted = contactsFor((timeline.staging as Staging | undefined) ?? null, timeline, fps).filter((c) => c.source === "action" || c.source === "set" || c.source === "shake"); } catch { /* every cue plays */ }
  let start = 0;
  timeline.scenes.forEach((sc, i) => {
    const len = meta.sceneFrames[i] ?? 0;
    if (sc.audioUrl) clips.push({ key: `voice${i}`, name: "Voice", url: sc.audioUrl, from: start, frames: len, gain: 1 });
    (sc.sounds ?? []).forEach((c, k) => {
      const at = Math.round((c.at ?? 0.2) * len);
      if (!c.url || acted.some((a) => a.shot === i && Math.abs(a.at - at) <= Math.round(fps * 0.35))) return;
      clips.push({ key: `cue${i}.${k}`, name: c.name ?? "Cue", url: c.url, from: start + at, frames: Math.max(1, len - at), gain: 0.8 });
    });
    start += len;
  });
  if (mix) clips.push(...layerClips(mix, { timeline }));
  return { clips: clips.filter((c) => c.from < meta.durationInFrames), frames: meta.durationInFrames, fps };
}

/** the most sounds that are on the page at once: a player hands out that many audio tags, and one more stops the whole reel */
export function soundsAtOnce(timeline: SceneTimeline, maxDurationSec: number | null): number {
  const { clips } = reelClips(timeline, maxDurationSec); return clips.reduce((most, c) => Math.max(most, clips.filter((q) => q.from <= c.from && q.from + q.frames >= c.from).length), 0);
}

/** The reel without its sound files: what a silent picture render draws. Nothing on screen reads these fields. */
export function withoutSound(timeline: SceneTimeline): SceneTimeline {
  const { soundMix: _mix, ...rest } = timeline as SceneTimeline & { soundMix?: unknown };
  void _mix;
  return { ...rest, scenes: timeline.scenes.map((s) => ({ ...s, audioUrl: null, sounds: (s.sounds ?? []).map((c) => ({ ...c, url: null })) })) } as SceneTimeline;
}
