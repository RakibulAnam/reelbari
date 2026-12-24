import type { Scene, SceneTimeline } from "../../remotion/schema";
import { isThreeD } from "../../remotion/looks";
import { CONTRACT } from "../director/contract";
import { countryOf, homely, worldOf } from "../world";

/**
 * Voice casting: who says a line, what they sound like (a design brief for a designed voice) and how they say
 * it this time (an acting note). Pure, so the route, scripts and tests share it.
 * Permanent traits (age, accent, timbre) go in the design; emotion, speed and pauses go in the per-line style.
 * The analysis decides both: each character's and each speaking thing's `voice`, the narrator's voice, and
 * every line's `delivery`. Without them it falls back to the look and the mood.
 */
export type VoiceBrief = { key: string; gender: "male" | "female"; language: "bn" | "en"; design: string; style: string };

const NARRATORS: Record<string, { gender: "male" | "female"; design: string }> = {
  "bn-BD-PradeepNeural": { gender: "male", design: "A Bangladeshi male storyteller in his early thirties with a clear, warm baritone, speaking natural standard Bangladeshi Bangla like a confident short-video narrator: quick, steady, crisp consonants." },
  "bn-BD-NabanitaNeural": { gender: "female", design: "A Bangladeshi woman in her late twenties with a bright, warm voice, speaking natural standard Bangladeshi Bangla like a friendly short-video narrator: lively, clear and quick." },
  "bn-IN-BashkarNeural": { gender: "male", design: "A Bengali male narrator in his forties with a deep, calm, cinematic voice, speaking clear standard Bangla with gravity." },
  "bn-IN-TanishaaNeural": { gender: "female", design: "A Bengali female narrator in her thirties with a soft, expressive voice, speaking clear standard Bangla like a storyteller." },
  "en-US-GuyNeural": { gender: "male", design: "An American male narrator in his thirties, warm and punchy, like a viral explainer channel." },
  "en-US-AriaNeural": { gender: "female", design: "An American female narrator in her late twenties, bright and clear, like a friendly explainer channel." },
};

const MOOD_STYLE: Record<string, string> = {
  neutral: "natural and conversational",
  happy: "warm and cheerful",
  excited: "excited and upbeat, a little faster",
  worried: "worried and a bit anxious",
  sad: "sad and soft",
  angry: "firm and annoyed",
  shock: "shocked and surprised",
  scared: "scared, breathy, urgent",
  think: "thoughtful, as if working it out",
  sly: "playful and teasing",
  laugh: "laughing as they speak",
  pain: "pained, through gritted teeth",
};

const AGE_WORD: Record<string, string> = { child: "a child", young: "a young", adult: "an adult", old: "an elderly" };
/** A voice description says which gender it is, in English or Bangla. */
export const soundsFemale = (text: string) => /\b(woman|women|girl|female|lady|mother|bride|witch|queen|grandma|she|her)\b|মহিলা|মেয়ে|নারী|মা|বউ|দাদি|নানি|পেত্নী|শাকচুন্নি|ডাইনি/i.test(text);

/** Who says this line: the narrator, a character, or a designed thing that speaks. */
export function lineSpeaker(timeline: SceneTimeline, scene: Scene): { kind: "narrator" } | { kind: "character"; id: string } | { kind: "thing"; id: string } {
  const who = (scene.speaker || scene.cast[0]?.who || "").toLowerCase();
  const thing = (timeline.things ?? []).find((t) => t.id === who && t.voice);
  if (thing && scene.narrated !== true) return { kind: "thing", id: thing.id };
  if (!who || scene.narrated === true) return { kind: "narrator" };
  const c = CONTRACT[timeline.template];
  const designed = timeline.characters.some((ch) => ch.id === who);
  // styles where every line is spoken on screen, or the writer said this line is theirs
  if ((c?.spokenByCast || scene.narrated === false || isThreeD(timeline.template)) && (designed || c?.people === "builtin")) return { kind: "character", id: who };
  return { kind: "narrator" };
}

/** The acting note for this line: the writer's delivery, else the cast's way of talking, else the mood. */
function styleFor(timeline: SceneTimeline, scene: Scene, who: string | null): string {
  const pace = timeline.production?.pacing?.trim();
  if (scene.delivery?.trim()) return `${scene.delivery.trim()}${pace ? `; overall pacing: ${pace}` : ""}`;
  const castNote = who ? timeline.production?.cast.find((c) => c.id === who)?.delivery?.trim() : "";
  const mood = who ? scene.cast.find((c) => c.who === who)?.mood ?? "neutral" : "neutral";
  const base = MOOD_STYLE[mood] ?? MOOD_STYLE.neutral;
  return castNote ? `${base}; ${castNote}` : who ? `${base}, short-video pace` : "fast, steady, punchy storytelling pace, confident";
}

export function voiceBrief(timeline: SceneTimeline, scene: Scene): VoiceBrief {
  const language = timeline.language;
  // whose English it is: the story's country says it; a Bangladeshi story (and every reel from before there were worlds) as it was
  const world = language === "en" ? worldOf(timeline) : null, abroad = !!world && !homely(world), country = abroad ? countryOf(world.country) : null;
  const accent = country?.id === "gb" ? "natural British English" : country?.id === "us" ? "natural American English" : country && /^en-/.test(country.voice) ? `clear English with the accent of ${country.name}` : "clear English";
  const lang = language === "bn" ? "natural standard Bangladeshi Bangla" : accent, from = abroad ? (country && country.id !== "xx" ? ` from ${country.name}` : "") : " from Bangladesh";
  const speaker = lineSpeaker(timeline, scene);
  if (speaker.kind === "thing") {
    const t = (timeline.things ?? []).find((x) => x.id === speaker.id)!;
    const gender: "male" | "female" = soundsFemale(`${t.voice} ${t.what}`) ? "female" : "male";
    const design = `${t.voice.trim()}. Speaks ${lang}.`;
    return { key: `thing|${gender}|${language}|${design}`, gender, language, design, style: styleFor(timeline, scene, speaker.id) };
  }
  if (speaker.kind === "character") {
    const who = speaker.id;
    const d = timeline.characters.find((c) => c.id === who) ?? ({ id: who, name: who, gender: "male", age: "adult", voice: "" } as unknown as (typeof timeline.characters)[number]);
    const gender: "male" | "female" = d.gender === "female" ? "female" : "male";
    // the safety filter rejects some age words for children: describe the voice, not the person
    const person = d.age === "child" ? `a light, high cartoon sidekick ${d.gender === "female" ? "girl's" : "boy's"} voice` : `${AGE_WORD[d.age]} ${d.gender === "female" ? "woman" : "man"}`;
    const design = d.voice?.trim() ? `${d.voice.trim()}. Speaks ${lang}.` : `${person[0].toUpperCase()}${person.slice(1)}${from} with a natural, characterful voice, speaking ${lang} in a lively cartoon.`;
    return { key: `char|${gender}|${language}|${design}`, gender, language, design, style: styleFor(timeline, scene, who) };
  }
  // the narrator the analysis described, else the house narrator for the chosen voice
  const n = timeline.production?.narrator;
  if (n?.voice?.trim()) {
    const design = `${n.voice.trim()}. Speaks ${lang}.`;
    const gender: "male" | "female" = n.gender === "male" ? "male" : "female";
    return { key: `narr|${gender}|${language}|${design}`, gender, language, design, style: styleFor(timeline, scene, null) };
  }
  const h = NARRATORS[timeline.voice.voiceId] ?? NARRATORS[language === "bn" ? "bn-BD-PradeepNeural" : "en-US-GuyNeural"];
  const house = country?.id === "gb" ? h.design.replace(/^An American/, "A British") : h.design;
  return { key: `narr|${h.gender}|${language}|${house}`, gender: h.gender, language, design: house, style: styleFor(timeline, scene, null) };
}
