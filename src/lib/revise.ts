import "server-only";
import { chat, directStage, extractJson, generateTimeline } from "./llm";
import { rewriteInput } from "./script";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";

/**
 * Makes a new version of a reel from what the user asked to change, and makes again ONLY what that touches:
 *  - "direction" (more action, different camera, somebody should fall, slower): the script and the voices are
 *    kept; the director and the cameraman work again, the cast's looks and the sets are reused;
 *  - "look" (make him older, a village instead of a city, night): the script and voices are kept; casting and
 *    sets are designed again with the note;
 *  - "script" (change the ending, funnier, shorter, a different line): the script is rewritten with the note,
 *    lines that did not change keep their recorded voice, and the reel is directed again with looks reused.
 * A request that cannot be read is treated as "script", the widest.
 */
export type Scope = "script" | "direction" | "look";

async function scopeOf(feedback: string, t: SceneTimeline): Promise<Scope> {
  const quick = /(dialog|line|script|story|ending|joke|funn|word|say|narrat|shorter|longer|লাইন|ডায়লগ|সংলাপ|গল্প|শেষ|মজা|হাসি|কথা|ছোট কর|বড় কর|ন্যারেট)/i.test(feedback);
  try {
    const res = await chat("art", {
      messages: [
        { role: "system", content: `A user watched an animated reel and asked for a change. Decide what must be made again. Return ONLY JSON {"scope":"script"|"direction"|"look"}.\n- "script": the WORDS or the story change (a line, the ending, funnier, shorter, a different joke, add or remove narration, another character speaks).\n- "direction": the words stay; what people DO, the action, timing or camera changes (more movement, show the kick, closer shots, he should fall).\n- "look": the words stay; how somebody or the place LOOKS changes (older, fatter, a beard, other clothes, night, a village, another colour).\nIf the request mixes them, choose "script".` },
        { role: "user", content: `The reel: "${t.title}". The request: "${feedback.slice(0, 500)}"` },
      ],
      temperature: 0, max_tokens: 40,
    });
    const s = (extractJson(res.choices[0]?.message?.content ?? "") as { scope?: string } | null)?.scope;
    if (s === "script" || s === "direction" || s === "look") return s;
  } catch { /* fall through to the reading by words */ }
  return quick ? "script" : "direction";
}

export async function reviseReel(prev: SceneTimeline, prompt: string, feedback: string, onTrial: boolean): Promise<{ timeline: SceneTimeline; scope: Scope }> {
  const scope = await scopeOf(feedback, prev);
  if (scope === "script") {
    const { timeline: written } = await generateTimeline(rewriteInput(prompt, prev, onTrial, feedback));
    // a line that did not change keeps its recorded voice; the people keep their looks
    const before = new Map(prev.scenes.map((s) => [`${s.speaker ?? ""}|${s.voiceover.trim()}`, s]));
    const scenes = written.scenes.map((s) => { const same = before.get(`${s.speaker ?? ""}|${s.voiceover.trim()}`); return same?.audioUrl ? { ...s, audioUrl: same.audioUrl, audioDurationSec: same.audioDurationSec, words: same.words } : s; });
    const looks = new Map((prev.characters ?? []).map((c) => [c.id, c]));
    const carried = SceneTimelineSchema.parse({ ...written, scenes, characters: (written.characters ?? []).map((c) => (looks.has(c.id) ? { ...c, ...looks.get(c.id)! } : c)), builds: prev.builds, staging: undefined });
    return { timeline: (await directStage(carried, { note: feedback, reuse: true })).timeline, scope };
  }
  // the words stay: the same scenes and voices, staged again
  // a change of action or camera keeps the place as it was (the brief is reused); a change of look designs it again
  const base = SceneTimelineSchema.parse({ ...prev, staging: undefined, ...(scope === "direction" ? {} : { brief: undefined }) });
  return { timeline: (await directStage(base, { note: feedback, reuse: scope === "direction" })).timeline, scope };
}
