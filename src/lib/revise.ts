import "server-only";
import { chat, directStage, extractJson, generateTimeline, work } from "./llm";
import { rewriteDraft } from "./drafting";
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
    // a quick classification: one model, one short try (the reading by words is the fallback)
    const res = await chat("art", {
      messages: [
        { role: "system", content: `A user watched an animated reel and asked for a change. Decide what must be made again. Return ONLY JSON {"scope":"script"|"direction"|"look"}.\n- "script": the WORDS or the story change (a line, the ending, funnier, shorter, a different joke, add or remove narration, another character speaks).\n- "direction": the words stay; what people DO, the action, timing or camera changes (more movement, show the kick, closer shots, he should fall).\n- "look": the words stay; how somebody or the place LOOKS changes (older, fatter, a beard, other clothes, night, a village, another colour).\nIf the request mixes them, choose "script".` },
        { role: "user", content: `The reel: "${t.title}". The request: "${feedback.slice(0, 500)}"` },
      ],
      temperature: 0, max_tokens: 40,
    }, { timeoutMs: 15_000, step: 0 });
    const s = (extractJson(res.choices[0]?.message?.content ?? "") as { scope?: string } | null)?.scope;
    if (s === "script" || s === "direction" || s === "look") return s;
  } catch { /* fall through to the reading by words */ }
  return quick ? "script" : "direction";
}

/**
 * Which lines of a reel the feedback names (0-based): "the last line", "the ending", "the first line", "the hook",
 * "line 3", "scene 2", or a quoted bit of a line. Unnamed lines of a script the user wrote are not the writer's.
 */
export function namedLines(feedback: string, t: SceneTimeline): Set<number> {
  const n = t.scenes.length, out = new Set<number>();
  const f = feedback.toLowerCase();
  if (/\b(last|final|closing)\s+(line|scene|sentence|bit)|\bending\b|\bend\b|শেষ\s*(লাইন|দৃশ্য|কথা)|শেষটা/.test(f)) out.add(n - 1);
  if (/\b(first|opening)\s+(line|scene|sentence)|\bhook\b|\bintro\b|প্রথম\s*(লাইন|দৃশ্য)/.test(f)) out.add(0);
  for (const m of f.matchAll(/\b(?:line|scene|part)\s*(\d{1,2})\b/g)) { const i = Number(m[1]) - 1; if (i >= 0 && i < n) out.add(i); }
  for (const m of feedback.matchAll(/["“'‘]([^"”'’]{6,})["”'’]/g)) {
    const q = m[1].toLowerCase().trim();
    t.scenes.forEach((s, i) => { if (s.voiceover.toLowerCase().includes(q)) out.add(i); });
  }
  // every line, or the whole script
  if (/\b(all|every|each)\s+(the\s+)?(lines|scenes)|\bwhole\s+(script|story)|\brewrite\s+(it|everything)|সব\s*(লাইন|দৃশ্য)/.test(f)) for (let i = 0; i < n; i++) out.add(i);
  return out;
}

/** A user's own script: every line the feedback did not name keeps its words and its shot, whatever the writer did. */
export function keepTheirLines(prev: SceneTimeline, written: SceneTimeline, feedback: string): SceneTimeline {
  if (!prev.production?.keepWords || written.scenes.length !== prev.scenes.length) return written;
  const named = namedLines(feedback, prev);
  let restored = 0;
  const scenes = written.scenes.map((s, i) => {
    if (named.has(i)) return s;
    const p = prev.scenes[i];
    if (s.voiceover === p.voiceover && s.shot === p.shot) return s;
    restored++;
    return { ...s, voiceover: p.voiceover, shot: p.shot, speaker: p.speaker, narrated: p.narrated, emphasis: p.emphasis, headline: p.headline };
  });
  if (restored) console.info(`[revise] the user's own script: ${restored} line(s) the feedback did not name were put back as they were`);
  return { ...written, scenes };
}

/** the most time a script-scope revision's rewrite may take (the studio needs the rest of the route's budget) */
const REWRITE_BUDGET_MS = 110_000;

/** `onStep`: told when the script is being written again ("write") and when the reel is being staged ("stage"). */
export async function reviseReel(prev: SceneTimeline, prompt: string, feedback: string, onTrial: boolean, onStep: (step: "write" | "stage", scope: Scope) => Promise<void> | void = () => undefined, /** whose reel it is */ page?: string): Promise<{ timeline: SceneTimeline; scope: Scope }> {
  const scope = await scopeOf(feedback, prev);
  const by = { note: feedback, ...(page ? { page } : {}) } as const;
  if (scope === "script") {
    await onStep("write", scope);
    // the rewrite gets its own share of the caller's time, so the studio after it still has time to stage the reel
    const { timeline: rewritten } = prev.left ? await rewriteDraft(prompt, prev, onTrial, feedback, page ?? "") : await work({ budgetMs: REWRITE_BUDGET_MS }, () => generateTimeline(rewriteInput(prompt, prev, onTrial, feedback)));
    // (the new writer copies what it was not asked to touch)
    const written = prev.left ? rewritten : keepTheirLines(prev, rewritten, feedback);
    // a line that did not change keeps its recorded voice; the people keep their looks
    const before = new Map(prev.scenes.map((s) => [`${s.speaker ?? ""}|${s.voiceover.trim()}`, s]));
    const scenes = written.scenes.map((s) => { const same = before.get(`${s.speaker ?? ""}|${s.voiceover.trim()}`); return same?.audioUrl ? { ...s, audioUrl: same.audioUrl, audioDurationSec: same.audioDurationSec, words: same.words } : s; });
    await onStep("stage", scope);
    const looks = new Map((prev.characters ?? []).map((c) => [c.id, c]));
    const carried = SceneTimelineSchema.parse({ ...written, scenes, /* (the film as it was: its director changes only what the wish touches) */ toon: prev.toon, characters: [...(written.characters ?? []).map((c) => (looks.has(c.id) ? { ...c, ...looks.get(c.id)! } : c)), /* (whom only the record added: a defender, a team) */ ...(prev.characters ?? []).filter((c) => !(written.characters ?? []).some((x) => x.id === c.id) && ((prev.story as { cast?: { id: string }[] } | undefined)?.cast ?? []).some((x) => x.id === c.id))].slice(0, 6), builds: prev.builds, story: prev.story, staging: undefined, gen: undefined });
    return { timeline: (await directStage(carried, { ...by, reuse: true })).timeline, scope };
  }
  await onStep("stage", scope);
  // the words stay: the same scenes and voices, staged again
  // a change of action or camera keeps the place as it was (the brief is reused); a change of look designs it again
  const base = SceneTimelineSchema.parse({ ...prev, staging: undefined, gen: undefined, ...(scope === "direction" ? { story: prev.story ? { ...(prev.story as object), ask: feedback } : undefined } : { brief: undefined }) });
  return { timeline: (await directStage(base, { ...by, reuse: scope === "direction" })).timeline, scope };
}
