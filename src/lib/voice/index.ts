import { worldOf } from "../world";
import "server-only";
import type { Scene, SceneTimeline } from "../../remotion/schema";
import { voiceForScene } from "../director";
import { env } from "../env";
import { synthesize, type TtsResult } from "../tts";
import { lineSpeaker, soundsFemale, voiceBrief } from "./casting";
import { castVoices, type CastInput, type CastVoice } from "./cast";
import { deleteVoice, designVoice, geminiSpeak, geminiSpeakParts, VoiceDayLimit, VoicesFull } from "./gemini";
import { reelVoicesOf } from "./own";
import { sweepVoices } from "./release";
import { splitLines } from "./together";
import { voiceLine } from "./line";
import { readPresetId } from "./presets";
import { getVoiceRef, setVoiceRef, voiceKey } from "./store";

export { voiceBrief } from "./casting";
export { castVoices, clashes, distinct, resolveBase, soloVoice, DISTINCT, VARIANTS, type CastInput, type CastVoice } from "./cast";
export { BASE_VOICES, VOICE_PRESETS, PRESET_IDS, getPreset, presetFor, readPresetId, type BaseVoice, type Timbre, type VoicePreset, type SupplierId } from "./presets";
export { EFFECTS, EFFECT_IDS, buildGraph, readEffects } from "./chains";
export { supplierOrder } from "./config";
export { mixLines, speakTogether, voiceLine, type VoicedLine } from "./line";
export { speakerSignal } from "./wav";
import { possessedVoice, possessionAt, type PossessionKey } from "../../remotion/character/states/possession";
import { minorsOf } from "../../remotion/stage/contract";
import { toneAt } from "../../remotion/stage/tone";
import { eraAt } from "../../remotion/stage/eras";
import type { Staging } from "../../remotion/stage/types";

type RawCast = { id?: unknown; voice?: unknown; timbre?: unknown; role?: unknown; canon?: unknown };

/** The staging's cast records (MASTER §1.7, cast `voice` = a preset id), read leniently. */
function stagingCast(timeline: SceneTimeline): RawCast[] {
  const st = timeline.staging as { cast?: unknown } | undefined;
  return Array.isArray(st?.cast) ? (st.cast.filter((c) => c && typeof c === "object") as RawCast[]) : [];
}

const reelCasts = new Map<string, { voices: Record<string, CastVoice>; notes: string[] }>();

/**
 * The reel's voices when its staging names voice presets.
 * Everyone who speaks is cast together, so no two sound alike (V6).
 */
export function reelVoices(timeline: SceneTimeline): { voices: Record<string, CastVoice>; notes: string[] } | null {
  const records = stagingCast(timeline);
  if (!records.some((r) => readPresetId(r.voice))) return null;
  const byId = new Map(records.map((r) => [String(r.id ?? "").trim().toLowerCase(), r]));
  const members: CastInput[] = [];
  for (const c of timeline.characters ?? []) {
    const r = byId.get(c.id.toLowerCase());
    // a composed body's age band (a teen drawn as a teen) is the voice's too
    const fa = (c as { figure?: { age?: string } }).figure?.age;
    members.push({ id: c.id, gender: c.gender, age: c.age, voice: r?.voice, timbre: r?.timbre, role: r?.role, canon: r?.canon, ...(fa ? { look: { gender: c.gender, age: fa } } : {}) });
  }
  for (const t of timeline.things ?? []) {
    if (!t.voice) continue;
    const r = byId.get(t.id.toLowerCase());
    members.push({ id: t.id, gender: soundsFemale(`${t.voice} ${t.what}`) ? "female" : "male", age: "adult", voice: r?.voice, timbre: r?.timbre, canon: r?.canon });
  }
  const n = byId.get("narrator");
  const nGender = timeline.production?.narrator?.gender ?? (/Nabanita|Tanishaa|Aria|Sonia|Neerja/.test(timeline.voice.voiceId) ? "female" : "male");
  members.push({ id: "narrator", role: "narrator", gender: nGender, voice: n?.voice, timbre: n?.timbre, canon: n?.canon });
  // any other cast record (a speaking extra) joins too
  for (const [id, r] of byId) if (id && !members.some((m) => m.id.toLowerCase() === id)) members.push({ id, voice: r.voice, timbre: r.timbre, role: r.role, canon: r.canon });
  const key = JSON.stringify([timeline.language, members]);
  const hit = reelCasts.get(key);
  if (hit) return hit;
  const cast = castVoices(members, { lang: timeline.language === "en" ? "en" : "bn", country: worldOf(timeline).country });
  if (cast.notes.length) console.info("[voice] casting:", cast.notes.join("; "));
  reelCasts.set(key, cast);
  if (reelCasts.size > 50) reelCasts.delete(reelCasts.keys().next().value as string);
  return cast;
}

/**
 * The device or delivery a line is heard through, read from what the scene shows and says (V3): a line said into a
 * phone, whispered, shouted, thought, or heard on the radio or a TV. Only a character's line: the narrator is never
 * put through a device. At most two, and only words that clearly say so; anything else is the plain voice.
 */
const LINE_FX: [RegExp, string][] = [
  [/\b(?:on the phone|over the phone|phone call|calls? (?:him|her|them|home)|into the phone|on a call)\b|ফোনে|ফোন করে|মোবাইলে/i, "phone"],
  [/\b(?:whispers?|whispering|under (?:his|her) breath)\b|ফিসফিস|কানে কানে/i, "whisper"],
  [/\b(?:shouts?|shouting|yells?|yelling|screams?|screaming)\b|চিৎকার|চেঁচিয়ে|চেঁচা/i, "shout"],
  [/\b(?:thinks? to (?:himself|herself)|inner voice|in (?:his|her) head|thought bubble)\b|মনে মনে/i, "inner"],
  [/\b(?:megaphone|loudspeaker|microphone|on the mic)\b|মাইকে|মাইক/i, "megaphone"],
  [/\bradio\b|রেডিও/i, "radio"],
  [/\b(?:on tv|on the tv|television|news anchor)\b|টিভিতে/i, "tv"],
  [/\b(?:echo(?:es|ing)?|in a cave|down the well)\b|গুহা|প্রতিধ্বনি/i, "echo"],
];
export function lineEffects(scene: Scene, narrator: boolean): string[] {
  if (narrator) return [];
  const words = [scene.shot, scene.subtext].filter((x) => typeof x === "string").join(" ");
  const out: string[] = [];
  for (const [re, fx] of LINE_FX) if (re.test(words) && !out.includes(fx)) out.push(fx);
  // a whisper and a shout cancel out; thinking is never also through a device
  const clean = out.includes("whisper") && out.includes("shout") ? out.filter((x) => x !== "shout") : out;
  return (clean.includes("inner") ? ["inner"] : clean).slice(0, 2);
}

const designing = new Map<string, Promise<string>>();

async function wavDuration(buf: Buffer): Promise<number> {
  const { parseBuffer } = await import("music-metadata");
  const meta = await parseBuffer(buf, { mimeType: "audio/wav", size: buf.length }, { duration: true });
  return meta.format.duration ?? buf.length / 48000; // 24 kHz mono 16-bit
}

/**
 * Whether the speaker of a scene is possessed while the line is said (the scene's shot carries `controlledBy` on
 * them), and whose voice and which effect chain the line then takes (character/states possessedVoice). Null when
 * nobody controls them, or on any error: the line is then the speaker's own.
 */
function possessedLine(timeline: SceneTimeline, scene: Scene, who: string, effects: string[]): { voiceOf: string; effects: string[]; switched: boolean } | null {
  try {
    const st = timeline.staging as Staging | undefined;
    const i = timeline.scenes.indexOf(scene);
    const keys = st?.shots?.[i]?.actors?.[who];
    if (!Array.isArray(keys) || !keys.some((k) => k && typeof k.controlledBy === "string" && k.controlledBy)) return null;
    const minor = minorsOf(timeline.characters, st?.cast).has(who);
    const p = possessionAt(who, keys as unknown as PossessionKey[], 0.6, { tone: st?.tone ? toneAt(st.tone, i, eraAt(st.eras, i).era) : null, minor, cast: st?.cast, sec: scene.audioDurationSec ?? scene.durationSec ?? 4 });
    return possessedVoice(who, p, effects);
  } catch { return null; }
}

/**
 * The voice for one scene. Production: Gemini designed voice acting (characters keep their own voice, the
 * narrator keeps one voice through the reel), with Edge TTS as the fallback. Pro (OpenAI) voices stay as chosen.
 * `edgeOnly`: there is no time left for Gemini, or this speaker has no voice there.
 */
export async function voiceScene(timeline: SceneTimeline, scene: Scene, edgeOnly = false): Promise<TtsResult & { engine: "gemini" | "edge" | "openai" | "preset"; ref: string }> {
  const text = scene.voiceover.trim();
  if (timeline.voice.provider === "openai") {
    try {
      const r = await synthesize(text, "openai", timeline.voice.voiceId);
      return { ...r, engine: "openai", ref: `openai:${timeline.voice.voiceId}` };
    } catch (err) {
      // a Pro voice that fails still gets the line voiced: the free Edge voice of the same language
      console.warn("[voice] OpenAI failed, using Edge:", err instanceof Error ? err.message : err);
      const edgeVoice = /[\u0980-\u09FF]/.test(text) ? "bn-BD-NabanitaNeural" : "en-US-AriaNeural";
      const r = await synthesize(text, "edge", edgeVoice);
      return { ...r, engine: "edge", ref: `edge:${edgeVoice}` };
    }
  }
  // voice presets (System 11): only when the staging's cast names them
  const reel = reelVoices(timeline);
  if (reel) {
    const sp = lineSpeaker(timeline, scene);
    const who = sp.kind === "narrator" ? "narrator" : sp.id.toLowerCase();
    // Phase 3 (A2): a possessed speaker's line is heard in the spirit's voice chain once the spirit is in
    const held = sp.kind === "narrator" ? null : possessedLine(timeline, scene, who, lineEffects(scene, false));
    const v = (held?.switched ? reel.voices[held.voiceOf] : undefined) ?? reel.voices[who] ?? reel.voices.narrator;
    if (v) {
      const r = await voiceLine(text, v, { lang: timeline.language === "en" ? "en" : "bn", effects: held?.switched ? held.effects : lineEffects(scene, sp.kind === "narrator") });
      const engine = r.supplier === "edge" || r.supplier === "none" ? "edge" : r.supplier === "gemini" ? "gemini" : "preset";
      return { audio: r.audio, durationSec: r.durationSec, words: r.words, mime: r.mime, engine, ref: `preset:${r.ref}` };
    }
  }
  if (!edgeOnly && env.gemini().apiKey && !reelVoicesOf().failed.has(voiceBrief(timeline, scene).key)) {
    // the Gemini step as a whole is held to 25 s (design included), so Edge always gets a turn inside one route try
    // …and when the 25 s run out, its requests are cancelled too, so no Gemini audio is still being made (and paid
    // for) in the background after Edge has voiced the line
    let geminiTimer: ReturnType<typeof setTimeout> | undefined;
    const stepCtrl = new AbortController();
    try {
      return await Promise.race([geminiStep(timeline, scene, text, stepCtrl.signal), new Promise<never>((_, rej) => { geminiTimer = setTimeout(() => { stepCtrl.abort(); rej(new Error("Gemini did not answer in 25 s")); }, 25_000); })]);
    } catch (err) {
      stepCtrl.abort();
      // the day's requests are gone: the reel waits for its voices (making.ts) instead of changing to another voice
      if (err instanceof VoiceDayLimit) throw err;
      console.warn("[voice] Gemini failed, using Edge:", err instanceof Error ? err.message : err);
    } finally { clearTimeout(geminiTimer); }
  }
  const edgeVoice = voiceForScene(timeline, scene);
  const r = await synthesize(text, "edge", edgeVoice);
  return { ...r, engine: "edge", ref: `edge:${edgeVoice}` };
}

async function geminiStep(timeline: SceneTimeline, scene: Scene, text: string, signal?: AbortSignal): Promise<TtsResult & { engine: "gemini"; ref: string }> {
  const brief = voiceBrief(timeline, scene);
  const voice = await designedVoice(brief);
  if (signal?.aborted) throw new Error("Gemini step cancelled");
  const audio = await geminiSpeak(text, voice, brief.style, { signal });
  return { audio, durationSec: await wavDuration(audio), words: null, mime: "audio/wav" as TtsResult["mime"], engine: "gemini", ref: `gemini:${voice}:${brief.style}` };
}

/** The designed voice of a brief: designed once for a reel, then used by every line of that speaker. */
async function designedVoice(brief: ReturnType<typeof voiceBrief>, ms?: number): Promise<string> {
  const key = voiceKey(brief.key), own = reelVoicesOf();
  let voice = await getVoiceRef(key);
  if (!voice) {
    // lines are voiced side by side: a character's voice is designed once, and the other lines wait for it
    let job = designing.get(key);
    if (!job) { job = designVoice(brief.design, brief.gender, brief.language, undefined, ms)
      // Google is full: what stopped reels left there is cleared once, and the voice is asked for once more
      .catch(async (e) => { if (!(e instanceof VoicesFull) || !(await sweepVoices(true).catch(() => 0))) throw e; return designVoice(brief.design, brief.gender, brief.language, undefined, ms); })
      // The safety filter refuses some descriptions (it dislikes words for young characters, and now and
      // then flags its own generated sample). Two plainer descriptions are tried, then a voice already
      // designed for this gender is reused, so a character never drops to a different voice engine.
      .catch(async (e) => {
        if (!/safety|blocked|flagged/i.test(String(e instanceof Error ? e.message : e))) throw e;
        const lang = brief.language === "bn" ? "natural standard Bangladeshi Bangla" : "clear English";
        for (const plain of [`A bright, lively ${brief.gender === "female" ? "woman's" : "man's"} voice with a quick, friendly delivery, speaking ${lang}.`, `A clear, warm adult ${brief.gender} voice, speaking ${lang}.`]) {
          try { return await designVoice(plain, brief.gender, brief.language); } catch { /* try the next */ }
        }
        const spare = own.good.get(`${brief.gender}|${brief.language}`);
        if (spare) return spare;
        throw e;
      })
      .then(async (v) => {
        // it came after its reel was finished: nobody will use it
        if (own.closed) { await deleteVoice(v).catch(() => undefined); return v; }
        await setVoiceRef(key, v); own.good.set(`${brief.gender}|${brief.language}`, v); return v; }).finally(() => designing.delete(key)); designing.set(key, job); }
    // the design is shared by every line of this voice, so one line's cancel does not stop it (it has its own limits)
    voice = await job;
  }
  return voice;
}

/** whether this reel is spoken by voices designed at Google */
const usesDesigned = (t: SceneTimeline) => !!env.gemini().apiKey && t.voice.provider !== "openai" && !reelVoices(t);

/**
 * A finished reel's voices are deleted. When one of its lines is recorded again its speaker gets a new voice, so all
 * the lines of that speaker are: returns the scenes that must be recorded again beside `todo`.
 */
export async function sameSpeakers(timeline: SceneTimeline, todo: readonly Scene[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (!usesDesigned(timeline)) return out;
  const own = reelVoicesOf(), gone = new Set<string>();
  for (const s of todo) { const { key } = voiceBrief(timeline, s); if (!gone.has(key) && !own.failed.has(key) && !(await getVoiceRef(voiceKey(key)))) gone.add(key); }
  if (gone.size) for (const s of timeline.scenes) if (s.voiceover.trim() && gone.has(voiceBrief(timeline, s).key)) out.add(s.id);
  return out;
}

/**
 * The voices of a reel are designed before its first line is spoken: a new one can take 40 s, far longer than a line may wait, and
 * lines that gave up on it were read by another voice. Tried twice, until `end`; a speaker still without a voice is
 * read by the backup voice in every line, and at once, so a slow or full Google never uses up the time of the lines.
 */
export async function voicesReady(timeline: SceneTimeline, scenes: readonly Scene[], end = Date.now() + 90_000): Promise<void> {
  if (!usesDesigned(timeline)) return;
  const own = reelVoicesOf();
  const briefs = new Map(scenes.filter((s) => s.voiceover.trim()).map((s) => { const b = voiceBrief(timeline, s); return [b.key, b] as const; }));
  await Promise.all([...briefs.values()].map(async (b) => {
    for (const most of [70_000, 50_000]) {
      const ms = Math.min(most, end - Date.now());
      if (ms < 5000) break;
      let t: ReturnType<typeof setTimeout> | undefined;
      const work = designedVoice(b, ms);
      work.catch(() => undefined);
      try { await Promise.race([work, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error("no voice in time")), Math.max(0, end - Date.now())); })]); return; }
      catch (e) { if (e instanceof VoiceDayLimit) throw e; console.warn("[voice] a voice is not ready:", e instanceof Error ? e.message : e); if (e instanceof VoicesFull) break; }
      finally { clearTimeout(t); }
    }
    own.failed.add(b.key);
  }));
}

/**
 * Fewer requests: the lines of one voice are asked for together and the recording is cut between them. Only what could
 * be cut with certainty is returned; every other line is voiced on its own as always. Off until the owner has heard
 * it (VOICE_TOGETHER=1): one recording of several lines may act each of them less.
 */
export async function voiceTogether(timeline: SceneTimeline, scenes: readonly Scene[], end = Date.now() + 120_000): Promise<Map<string, Awaited<ReturnType<typeof voiceScene>>>> {
  const out = new Map<string, Awaited<ReturnType<typeof voiceScene>>>();
  if (process.env.VOICE_TOGETHER !== "1" || !usesDesigned(timeline)) return out;
  const { failed } = reelVoicesOf();
  const groups = new Map<string, { brief: ReturnType<typeof voiceBrief>; scene: Scene }[]>();
  for (const scene of scenes) { const brief = voiceBrief(timeline, scene); groups.set(brief.key, [...(groups.get(brief.key) ?? []), { brief, scene }]); }
  await Promise.all([...groups.values()].filter((g) => g.length > 1 && !failed.has(g[0].brief.key)).map(async (all) => {
    // a long recording drifts, and one bad cut would cost all of it: at most six lines at a time
    for (let i = 0; i < all.length; i += 6) {
      const g = all.slice(i, i + 6);
      const budgetMs = Math.min(60_000, end - Date.now());
      if (g.length < 2 || budgetMs < 15_000) continue;
      try {
        const voice = await designedVoice(g[0].brief), texts = g.map((x) => x.scene.voiceover.trim());
        const parts = splitLines(await geminiSpeakParts(g.map((x, k) => ({ text: texts[k], style: x.brief.style })), voice, { budgetMs }), texts);
        if (!parts) { console.warn(`[voice] ${g.length} lines came back in one piece that could not be cut: voiced one by one`); continue; }
        for (const [k, x] of g.entries()) out.set(x.scene.id, { audio: parts[k], durationSec: await wavDuration(parts[k]), words: null, mime: "audio/wav" as TtsResult["mime"], engine: "gemini", ref: `gemini:${voice}:${x.brief.style}` });
      } catch (e) { if (e instanceof VoiceDayLimit) throw e; console.warn("[voice] lines together failed, voiced one by one:", e instanceof Error ? e.message : e); }
    }
  }));
  return out;
}
