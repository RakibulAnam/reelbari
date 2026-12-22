import { MOODS, POSES, SceneTimelineSchema, type Scene, type SceneTimeline } from "../../remotion/schema";
import { MAX_REEL_SEC } from "../../remotion/meta";
import { isThreeD } from "../../remotion/looks";
import { WRITING } from "../looks";
import { speakNumbers } from "./numbers";
import { repair } from "./repair";
import { lineSpeaker, soundsFemale } from "../voice/casting";

/**
 * The director: a deterministic pass over every timeline, whoever wrote it (an AI model, the offline
 * generator, or a person). It enforces the house rules the renderer depends on, so output quality
 * comes from the system rather than from how well a particular model follows instructions.
 */

/** Spoken words per second used for pacing (Edge TTS Bangla and English both land near this). */
export const WORDS_PER_SECOND = 2.4;

/** Styles where every line is acted by people (Sketchbook is not: a page without cast is an explainer page). */
const STORY = new Set(Object.entries(WRITING).filter(([, w]) => w.acted).map(([id]) => id));
/** Templates whose picture needs a little longer than the words alone. */
const MIN_SCENE_SEC: Record<string, number> = { "spotlightStage": 4.5, "3DChatStory": 3, "clayPop": 3.5 };

const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** Only the words to say out loud: no stage directions, emojis or hashtags. */
export function cleanSpoken(text: string): string {
  // markdown first: a line written *"in italics"* or **bold** is still a line (an asterisked stage direction like
  // *sighs* beside words is not spoken)
  let t = text.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/__([^_]+)__/g, "$1");
  const bare = t.replace(/\*[^*]*\*/g, " ").replace(/[\s"“”'‘’]+/g, "");
  t = bare ? t : t.replace(/\*([^*]*)\*/g, "$1");
  return t
    .replace(/\[[^\]]*\]|\*[^*]*\*/g, " ")
    .replace(/\p{Extended_Pictographic}|️/gu, "")
    .replace(/#[\p{L}\p{N}_]+/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

type Mood = (typeof MOODS)[number];
type PoseName = (typeof POSES)[number];

/** A mood that fits the line, used when the writer left the same face on two lines in a row. */
function moodFor(line: string, i: number): Mood {
  if (/[?？]/.test(line)) return "think";
  if (/!|দারুণ|অবাক|wow|amazing/i.test(line)) return "excited";
  if (/ভয়|বিপদ|সাবধান|ক্ষতি|প্রতারণা|scared|danger|careful|scam/i.test(line)) return "worried";
  if (/(?<=\s|^)না(?=[\s।,!?]|$)|নেই|never|can't|don't/i.test(line)) return "sad";
  return (["happy", "neutral", "sly"] as const)[i % 3];
}
function poseFor(line: string, i: number): PoseName {
  if (/[?？]/.test(line)) return "think";
  if (/!/.test(line)) return "armsup";
  return (["point", "shrug", "wave", "hips"] as const)[i % 4];
}

/** Scene length that fits its narration (audio, once recorded, can only make it longer). */
export function sceneSeconds(scene: Pick<Scene, "voiceover" | "durationSec" | "chat">, template: string): number {
  const n = words(scene.voiceover).length;
  const min = MIN_SCENE_SEC[template] ?? 2.5;
  const messages = scene.chat?.messages.length ?? 0;
  const spoken = n ? n / WORDS_PER_SECOND + 0.6 : scene.durationSec;
  return Math.round(Math.min(12, Math.max(min, spoken + messages * 0.6)) * 10) / 10;
}

export function direct(timeline: SceneTimeline): SceneTimeline {
  const lang = timeline.language;
  // an explainer with nobody on screen keeps its scenes empty of people (one narrator)
  const story = STORY.has(timeline.template) && timeline.production?.people !== "none";
  let prev: Scene | null = null;
  const scenes = timeline.scenes.map((s, i) => {
    // the user's own script stays as they typed it, digits and all (they become words when the line is voiced)
    const voiceover = timeline.production?.keepWords ? s.voiceover : speakNumbers(cleanSpoken(s.voiceover), lang);
    const next: Scene = { ...s, voiceover };
    // narration changed → any recorded audio no longer matches it
    if (voiceover !== s.voiceover) Object.assign(next, { audioUrl: null, audioDurationSec: null, words: null });
    // a scene cut from a timed script keeps its own length (silent shots included); it is never shorter than its line
    next.durationSec = s.shot ? Math.max(Math.min(15, s.durationSec), Math.min(15, sceneSeconds({ ...next, durationSec: 0 }, timeline.template))) : sceneSeconds(next, timeline.template);

    // one highlighted word per headline, so captions and on-screen text have a focus
    if (next.emphasis.length === 0) {
      const w = words(next.headline).filter((x) => x.length > 2);
      if (w.length >= 2) next.emphasis = [w.reduce((a, b) => (b.length > a.length ? b : a)).replace(/[,।.!?…]/g, "")];
    }

    if (story) {
      // same characters throughout; a new face and gesture on every line
      if (next.cast.length === 0 && prev?.cast.length) next.cast = prev.cast.map((c) => ({ ...c }));
      // The speaker gets a face and gesture that fit their line. Listeners keep theirs: a listener
      // acting out someone else's line reads as wrong.
      if (next.cast.length) {
        const speaker = next.speaker || next.cast[0].who;
        const prevById = new Map((prev?.cast ?? []).map((c) => [c.who, c]));
        next.cast = next.cast.map((c) => {
          if (c.who !== speaker) return c;
          const before = prevById.get(c.who);
          const line = next.voiceover || next.headline;
          return {
            ...c,
            mood: c.mood === "neutral" || c.mood === before?.mood ? moodFor(line, i) : c.mood,
            pose: c.pose === "idle" || c.pose === before?.pose ? poseFor(line, i) : c.pose,
          };
        });
      }
    }
    // the data styles draw their own charts: give them the visual in their own fields
    if (next.visual) Object.assign(next, nativeFields(next));
    prev = next;
    return next;
  });
  return SceneTimelineSchema.parse({ ...timeline, scenes });
}

/** A scene's explainer visual in the fields the older data styles read (kpi, data, compare, rank, year, locations). */
function nativeFields(s: Scene): Partial<Scene> {
  const v = s.visual!;
  const out: Partial<Scene> = {};
  const value = v.value ?? v.items[0]?.value;
  if (!s.kpi && typeof value === "number" && ["number", "progress", "rank", "scale"].includes(v.kind)) out.kpi = { label: v.items[0]?.label || v.title || s.headline, value, prefix: v.prefix, suffix: v.unit ? ` ${v.unit}` : "" } as Scene["kpi"];
  if (!s.data.length && ["bars", "donut", "rank"].includes(v.kind)) out.data = v.items.filter((it) => typeof it.value === "number").slice(0, 7).map((it) => ({ label: it.label.slice(0, 10), value: it.value }));
  if (!s.data.length && v.kind === "line") out.data = v.points.slice(-7).map((p) => ({ label: p.x.slice(0, 10), value: p.y }));
  if (!s.compare && v.kind === "versus" && v.rounds.length) out.compare = { leftName: v.left, rightName: v.right, stats: v.rounds.map((r) => ({ label: r.unit ? `${r.label} (${r.unit})` : r.label, left: r.left, right: r.right })) } as Scene["compare"];
  if (!s.year && v.kind === "timeline" && v.items[0]) out.year = v.items[0].label.slice(0, 16);
  return out;
}

export type Review = { seconds: number; issues: string[] };

/** The checks a director would make before rendering. Empty `issues` means ready. */
export function review(timeline: SceneTimeline): Review {
  const issues: string[] = [];
  // a timed script is judged as a script: its sections, its lines, its length (its scenes are worked out from it)
  const doc = timeline.script;
  if (doc?.sections.length) {
    const seconds = doc.sections[doc.sections.length - 1].end;
    doc.sections.forEach((sec, i) => {
      if (!sec.items.some((x) => x.kind === "visual")) issues.push(`Section ${i + 1} ("${sec.name}") does not say what is seen.`);
      for (const l of sec.items.filter((x) => x.kind === "line")) {
        const secs = words(l.text).length / WORDS_PER_SECOND;
        if (secs > 7) issues.push(`A line in "${sec.name}" runs about ${Math.round(secs)} seconds. Shorter lines land harder.`);
        // their own script stays as they typed it: the digits are read as words when the line is voiced
        if (!timeline.production?.keepWords && /[0-9০-৯]/.test(l.text)) issues.push(`A line in "${sec.name}" has numbers as digits. The voice reads them better as words.`);
      }
    });
    if (!doc.sections.some((x) => x.items.some((i) => i.kind === "action"))) issues.push("Nothing physically happens. A reel is watched: write what the people do.");
    return { seconds: Math.round(seconds), issues };
  }
  const n = timeline.scenes.length;
  const seconds = timeline.scenes.reduce((sum, s) => sum + sceneSeconds(s, timeline.template), 0);
  const hookWords = words(timeline.scenes[0]?.voiceover ?? "").length;
  if (hookWords > 16) issues.push(`The first line is ${hookWords} words. Under 16 words grabs viewers faster.`);
  // how many scenes a reel has follows from its length (plan.ts), not from its style: a 15-second reel has three
  if (n < 2) issues.push("One scene is not a story yet: a reel needs a hook and a payoff.");
  timeline.scenes.forEach((s, i) => {
    const secs = words(s.voiceover).length / WORDS_PER_SECOND;
    if (secs > 8) issues.push(`Scene ${i + 1}'s line runs about ${Math.round(secs)} seconds. Splitting it lets the picture change more often.`);
    if (words(s.headline).length > 8) issues.push(`Scene ${i + 1}'s headline is longer than 8 words.`);
    if (!timeline.production?.keepWords && /[0-9০-৯]/.test(s.voiceover)) issues.push(`Scene ${i + 1}'s line has numbers written as digits. The voice reads them better as words.`);
  });
  if (isThreeD(timeline.template)) {
    const designed = new Set(timeline.characters.map((c) => c.id));
    const used = new Set(timeline.scenes.flatMap((s) => s.cast.map((c) => c.who)));
    for (const id of used) if (!designed.has(id)) issues.push(`"${id}" appears in a scene but has no design yet.`);
    timeline.scenes.forEach((s, i) => {
      if (!s.place) issues.push(`Scene ${i + 1} has no place set.`);
      if (!s.actions.length) issues.push(`Scene ${i + 1} has no action written for the characters.`);
    });
  }
  for (const p of repair(timeline).problems) if (!p.fixed) issues.push(p.text);
  if (seconds < 10) issues.push(`About ${Math.round(seconds)} seconds is too short to tell a story.`);
  if (seconds > MAX_REEL_SEC) issues.push(`About ${Math.round(seconds)} seconds is long for a reel. 15 to 60 seconds works best.`);
  return { seconds: Math.round(seconds), issues };
}

/** Women and girls in the cast, for picking a matching voice. */
const FEMALE_CAST = new Set(["mitu", "ma", "dadi", "tuni", "shapla"]);
/** Edge voice pairs: the same accent in the other gender. */
const VOICE_PAIRS: Record<string, string> = {
  "bn-BD-PradeepNeural": "bn-BD-NabanitaNeural",
  "bn-BD-NabanitaNeural": "bn-BD-PradeepNeural",
  "bn-IN-BashkarNeural": "bn-IN-TanishaaNeural",
  "bn-IN-TanishaaNeural": "bn-IN-BashkarNeural",
  "en-US-GuyNeural": "en-US-AriaNeural",
  "en-US-AriaNeural": "en-US-GuyNeural",
};
/** Edge voices: another voice of the same gender, for a second speaker. */
const SAME_GENDER_ALT: Record<string, string> = {
  "bn-BD-PradeepNeural": "bn-IN-BashkarNeural",
  "bn-IN-BashkarNeural": "bn-BD-PradeepNeural",
  "bn-BD-NabanitaNeural": "bn-IN-TanishaaNeural",
  "bn-IN-TanishaaNeural": "bn-BD-NabanitaNeural",
  "en-US-GuyNeural": "en-GB-RyanNeural",
  "en-US-AriaNeural": "en-GB-SoniaNeural",
};
const FEMALE_VOICES = new Set(["bn-BD-NabanitaNeural", "bn-IN-TanishaaNeural", "en-US-AriaNeural", "en-GB-SoniaNeural", "en-IN-NeerjaNeural"]);

/**
 * The Edge voice for one scene (the fallback when Gemini voice acting is off or fails). Edge has two voices per
 * gender and language, so: the narrator keeps the chosen voice; a character or a speaking thing gets their
 * gender's voice, and same-gender speakers alternate so two people never sound the same. When the narrator
 * shares a gender with the first speaker, that speaker takes the other voice.
 */
export function voiceForScene(timeline: SceneTimeline, scene: Scene): string {
  const v = voiceForSceneByRole(timeline, scene);
  // an English voice cannot read Bangla script (Edge returns nothing and the line would be silent): a line written
  // in Bangla is read by the Bangla voice of the same gender
  const bn = (scene.voiceover.match(/[\u0980-\u09FF]/g) ?? []).length, latin = (scene.voiceover.match(/[A-Za-z]/g) ?? []).length;
  if (bn > latin && !v.startsWith("bn-")) return FEMALE_VOICES.has(v) ? "bn-BD-NabanitaNeural" : "bn-BD-PradeepNeural";
  return v;
}

function voiceForSceneByRole(timeline: SceneTimeline, scene: Scene): string {
  const chosen = timeline.voice.voiceId;
  if (timeline.voice.provider !== "edge") return chosen;
  const sp = lineSpeaker(timeline, scene);
  if (sp.kind === "narrator") return chosen;
  const speakers = [
    ...timeline.characters.map((c) => ({ id: c.id, female: c.gender === "female" })),
    ...(timeline.things ?? []).filter((t) => t.voice).map((t) => ({ id: t.id, female: soundsFemale(`${t.voice} ${t.what}`) })),
  ];
  const me = speakers.find((x) => x.id === sp.id) ?? { id: sp.id, female: FEMALE_CAST.has(sp.id) };
  const base = me.female === FEMALE_VOICES.has(chosen) ? chosen : VOICE_PAIRS[chosen] ?? chosen;
  const same = speakers.filter((x) => x.female === me.female);
  const k = Math.max(0, same.findIndex((x) => x.id === me.id));
  // Street Debate: the one who asks (characters[0]) takes the alternate, as before
  const narrated = timeline.scenes.some((s) => lineSpeaker(timeline, s).kind === "narrator");
  const shift = narrated && me.female === FEMALE_VOICES.has(chosen) ? 1 : 0;
  return (k + shift) % 2 === 1 ? SAME_GENDER_ALT[base] ?? base : base;
}
