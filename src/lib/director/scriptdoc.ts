/**
 * The script as a timed shot list: the one format every reel is written in, read in and made from.
 *
 *   0:08 – 0:20 | The Alley Ambush
 *   * Visual: The rickshaw screeches to a halt in a narrow, neon-lit alley…
 *   * Rival Wizard: "Hand over the Golden Rickshaw Bell, Rian."
 *   * Action: Rian leaps out of the rickshaw, spinning his bamboo wand.
 *   * SFX: A stray cat hisses.
 *
 * The writer writes it (for a one-line idea, a pasted script or a pasted storyboard), the code repairs it (times
 * that add up, speakers that exist, a length that fits), and the engine's scenes are worked out from it here, in
 * code: one scene per spoken line, a silent scene for a section where nobody speaks, every section's own seconds.
 */
import { DOC_ITEM_KINDS, ScriptDocSchema, type DocItem, type DocSection, type ScriptDoc } from "@/remotion/schema";
import type { Budget } from "./plan";
import { countWords, SPOKEN_WPS } from "./plan";
import type { Storyboard } from "./storyboard";

// ───────────── what the writer is asked for ─────────────

/** How many sections a reel of this length has, and the most spoken lines it can hold. */
export function docShape(seconds: number): { sections: [number, number]; lines: number } {
  if (seconds <= 20) return { sections: [3, 4], lines: 5 };
  if (seconds <= 35) return { sections: [4, 5], lines: 8 };
  if (seconds <= 50) return { sections: [4, 6], lines: 10 };
  return { sections: [5, 6], lines: 12 };
}

/** The JSON the writer returns (structured output). Sounds the analysis designed are named from its list. */
export function docJsonSchema(seconds: number, soundNames: string[]): Record<string, unknown> {
  const shape = docShape(seconds);
  const item = {
    type: "object",
    properties: {
      kind: { type: "string", description: `one of ${DOC_ITEM_KINDS.join(" | ")}: "visual = what the camera sees; action = what somebody physically does; line = somebody speaks; sfx = a sound; text = words shown on screen` },
      who: { type: "string", description: "line only: the cast id who speaks, or \"narrator\"" },
      how: { type: "string", description: "line only: how it is said, in a few words (whispering, shouting over the rain)" },
      text: { type: "string", description: "the visual, the action, the exact spoken words, the sound, or the words on screen" },
      ...(soundNames.length ? { sound: { type: "string", description: `sfx only: the designed sound that plays, one of: ${soundNames.join(" | ")}` } } : {}),
    },
    required: ["kind", "text"],
  };
  return {
    type: "object",
    properties: {
      title: { type: "string" },
      format: { type: "string", description: `e.g. "${seconds}-second vertical reel (9:16)"` },
      sections: {
        // counts live in the prompt and the code: limits inside a schema make it too large for the provider to serve
        type: "array", description: `${shape.sections[0]} to ${shape.sections[1]} sections`,
        items: { type: "object", properties: { start: { type: "number" }, end: { type: "number" }, name: { type: "string" }, items: { type: "array", items: item } }, required: ["start", "end", "name", "items"] },
      },
      notes: { type: "array", items: { type: "object", properties: { label: { type: "string" }, text: { type: "string" } }, required: ["label", "text"] } },
    },
    required: ["title", "format", "sections", "notes"],
  };
}

/** The format, the way the writer is told it. */
export function docFormatRules(seconds: number, budget: Budget, lang: string): string {
  const shape = docShape(seconds);
  return `THE SCRIPT FORMAT. You write the reel as a TIMED SHOT LIST, the way a director writes a reel, never as a list of lines:
- ${shape.sections[0]} to ${shape.sections[1]} SECTIONS. Each has a time range in seconds (start, end: the first starts at 0, each starts where the one before ended, the last ends at ${seconds}) and a short name for what it does in the story ("The Hook", "The Ambush", "The Twist", "The Payoff"), in ${lang}. A section is as long as what happens in it: a punchline section can be 4 seconds, a fight 15.
- Inside a section, ITEMS in the order they happen:
  visual: what the camera SEES: the place, the light, who is there, how it is framed ("Wide shot", "Close-up on his hands"). Every section starts with one. Concrete and drawable: name the people, the objects, the weather, where things are.
  action: ONE thing somebody physically does that the viewer must see ("He pulls a bamboo wand from his backpack", "The cans topple"). Real verbs, real objects. Several actions are several items.
  line: somebody SPEAKS. who = the cast id (or "narrator" for a voice-over), how = how it is said in a few words, text = the exact words, in ${lang}. Short, punchy, in character: a line is said in one breath.
  sfx: a sound the viewer hears ("A crisp whoosh and sizzle"). ${"Name the designed sound in `sound` when one fits."}
  text: words shown on screen (a title card, a sign, a phone notification). Rarely.
- SPOKEN WORDS for the whole reel: at most ${budget.words} (aim ${budget.aimWords}); at most ${shape.lines} lines. Talking takes ${SPOKEN_WPS} words a second, and the action needs time too: a section with a fight or a chase has few words, and a section may have none.
- The story is SHOWN: what happens is an action the viewer sees, not something a line reports. A narrator line only bridges what cannot be shown.
- notes: 1 to 3 production notes for the whole reel ({ label: "Lighting" | "Pacing" | "Look" | "Sound", text }).`;
}

/** A small finished example of the format (its story, names and lines are never to be copied). */
export const DOC_EXAMPLE: ScriptDoc = ScriptDocSchema.parse({
  title: "The Last Bus",
  format: "15-second vertical reel (9:16)",
  sections: [
    { start: 0, end: 4, name: "The Hook", items: [
      { kind: "visual", text: "Night. A rain-soaked bus stop under one flickering tube light. RAFI (22), soaked, clutches a paper bag of jilapi." },
      { kind: "action", text: "The last bus pulls away right in front of him." },
      { kind: "sfx", text: "A long bus horn fading into the rain." },
    ] },
    { start: 4, end: 10, name: "The Chase", items: [
      { kind: "visual", text: "Wide shot down the street. Puddles everywhere." },
      { kind: "action", text: "Rafi sprints after the bus, jilapi bag held high above the water." },
      { kind: "line", who: "rafi", how: "panting, shouting", text: "Mama, stop! I have jilapi for everyone!" },
      { kind: "action", text: "The bus brakes hard. The whole bus turns to look at him." },
    ] },
    { start: 10, end: 15, name: "The Payoff", items: [
      { kind: "visual", text: "Inside the bus. Every passenger holds out a hand." },
      { kind: "line", who: "conductor", how: "deadpan", text: "Fare is one jilapi each." },
      { kind: "action", text: "Rafi stares into his now-empty bag." },
    ] },
  ],
  notes: [{ label: "Pacing", text: "Let the rain and the horn carry the first four seconds; the joke lands on the empty bag." }],
});

// ───────────── repairs, in code ─────────────

const stripMd = (t: string) => t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,!?)])/g, "$1$2").replace(/__([^_]+)__/g, "$1").replace(/`/g, "").replace(/\s+/g, " ").trim();
const unquote = (t: string) => t.replace(/^[\s"“”'‘’«»]+|[\s"“”'‘’«»]+$/g, "").trim();
const NARRATOR = /^(?:narrator|narration|vo|v\.o\.?|voice ?over|voice-over|ন্যারেটর|বর্ণনাকারী|কথক)$/i;
export type CastRef = { id: string; name?: string };
export const slugId = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 20);

/**
 * The writer's (or the reader's) script made consistent: items of known kinds with their markdown taken off,
 * speakers that are cast ids (a speaker the cast does not have yet is returned in `added`), sections in order whose
 * times start at 0, follow on, and end at the reel's length.
 */
export function repairDoc(raw: unknown, seconds: number, cast: CastRef[]): { doc: ScriptDoc; added: { id: string; name: string }[] } {
  const doc = ScriptDocSchema.parse(raw ?? {});
  const added: { id: string; name: string }[] = [];
  const key = (v: string) => v.trim().toLowerCase();
  const idOf = (who: string): string => {
    const w = stripMd(who).replace(/\(.*?\)/g, "").trim();
    if (!w || NARRATOR.test(w)) return "narrator";
    const hit = cast.find((c) => key(c.id) === key(w) || (c.name && key(c.name) === key(w))) ?? cast.find((c) => c.name && (key(c.name).includes(key(w)) || key(w).includes(key(c.name))));
    if (hit) return hit.id;
    const known = added.find((a) => key(a.name) === key(w));
    if (known) return known.id;
    let id = slugId(w) || `person${added.length + 1}`;
    while (cast.some((c) => c.id === id) || added.some((a) => a.id === id)) id += "2";
    added.push({ id, name: w.slice(0, 24) });
    return id;
  };
  let sections: DocSection[] = doc.sections
    .map((s) => ({
      ...s,
      name: stripMd(s.name) || "",
      items: s.items.map((it) => ({ ...it, text: it.kind === "line" ? unquote(stripMd(it.text)) : stripMd(it.text), who: it.kind === "line" ? idOf(it.who ?? "") : "", how: it.kind === "line" ? stripMd(it.how ?? "").slice(0, 60) : "" })).filter((it) => it.text),
    }))
    .filter((s) => s.items.length);
  sections.sort((a, b) => a.start - b.start);
  // times: each section's own share kept, laid end to end from 0, stretched or squeezed to the reel's length
  const spans = sections.map((s) => {
    const own = s.end - s.start;
    const need = s.items.filter((i) => i.kind === "line").reduce((n, i) => n + countWords(i.text) / SPOKEN_WPS + 0.4, 0);
    return Math.max(own > 0 ? own : Math.max(3, need + 1.5), 2);
  });
  const total = spans.reduce((a, b) => a + b, 0) || 1;
  let at = 0;
  sections = sections.map((s, i) => {
    const len = Math.round(((spans[i] * seconds) / total) * 2) / 2;
    const start = at;
    at = i === sections.length - 1 ? seconds : Math.min(seconds, at + Math.max(2, len));
    return { ...s, start, end: at, name: s.name || `Part ${i + 1}` };
  });
  return { doc: { ...doc, title: stripMd(doc.title), sections, notes: (doc.notes ?? []).map((n) => ({ label: stripMd(n.label), text: stripMd(n.text) })).filter((n) => n.text) }, added };
}

/** What only a writer can put right in a script: told back to it once, in plain words. */
export function docProblems(doc: ScriptDoc, budget: Budget, lang: "bn" | "en", keepWords: boolean): string[] {
  const out: string[] = [];
  const lines = doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line"));
  const words = lines.reduce((n, l) => n + countWords(l.text), 0);
  const shape = docShape(budget.seconds);
  if (!keepWords && words > budget.words) out.push(`The script has ${words} spoken words; a ${budget.seconds}-second reel holds at most ${budget.words} (aim ${budget.aimWords}). Cut lines to what must be said and let the actions carry the rest.`);
  if (lines.length > shape.lines + 2) out.push(`The script has ${lines.length} spoken lines; a ${budget.seconds}-second reel has room for ${shape.lines}. Merge or cut lines.`);
  doc.sections.forEach((s, i) => { if (!s.items.some((x) => x.kind === "visual")) out.push(`Section ${i + 1} ("${s.name}") has no visual: start it with what the camera sees.`); });
  if (!keepWords && !doc.sections.some((s) => s.items.some((x) => x.kind === "action"))) out.push("Nothing physically happens: the story must be SHOWN. Write the actions the viewer sees.");
  if (lang === "bn") {
    const latin = lines.filter((l) => { const b = (l.text.match(/[ঀ-৿]/g) ?? []).length, a = (l.text.match(/[A-Za-z]/g) ?? []).length; return a > b; });
    if (latin.length && !keepWords) out.push(`These lines are not in Bangla script: ${latin.slice(0, 3).map((l) => `"${l.text.slice(0, 40)}"`).join(", ")}. Write every line in Bangla.`);
  }
  return out;
}

/** Cuts a script over its spoken words down to the budget, in place: longest middle lines first. */
export function trimDoc(doc: ScriptDoc, budget: Budget): void {
  const lines = () => doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line"));
  const words = () => lines().reduce((n, l) => n + countWords(l.text), 0);
  while (words() > budget.words && lines().length > 2) {
    const all = lines();
    const cut = all.slice(1, -1).sort((x, y) => countWords(y.text) - countWords(x.text))[0];
    for (const s of doc.sections) s.items = s.items.filter((i) => i !== cut);
  }
}

// ───────────── a pasted storyboard, read straight into the format ─────────────

/** The user's storyboard as a script, word for word (used when the writer's version lost their lines). */
export function docFromStoryboard(sb: Storyboard, seconds: number, cast: CastRef[]): { doc: ScriptDoc; added: { id: string; name: string }[] } {
  const sections = sb.beats.map((b) => {
    const items: DocItem[] = [];
    const visual = b.visual;
    if (visual) items.push({ kind: "visual", text: visual, who: "", how: "", sound: "" });
    for (const l of b.lines) items.push({ kind: "line", who: l.narration ? "narrator" : l.label, how: "", text: l.text, sound: "" });
    for (const x of b.sfx) items.push({ kind: "sfx", text: x, who: "", how: "", sound: "" });
    if (b.onscreen) items.push({ kind: "text", text: b.onscreen, who: "", how: "", sound: "" });
    return { start: b.start ?? 0, end: b.end ?? 0, name: b.title, items };
  });
  return repairDoc({ title: sb.title, format: `${seconds}-second vertical reel`, sections, notes: sb.notes ? [{ label: "Notes", text: sb.notes.slice(0, 300) }] : [] }, seconds, cast);
}

/** How much of the user's spoken words a script kept (0..1): a writer's version below 0.85 lost their lines. */
export function keptLines(doc: ScriptDoc, theirs: string[]): number {
  const toks = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const mine = new Set(doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line").flatMap((i) => toks(i.text))));
  const all = theirs.flatMap(toks);
  return all.length ? all.filter((w) => mine.has(w)).length / all.length : 1;
}

// ───────────── from the script to the engine's scenes ─────────────

export type DerivedScene = {
  headline: string; subtext: string; voiceover: string; speaker: string; narrated: boolean; delivery: string;
  durationSec: number; shot: string; sounds: { name: string; at: number; layers: unknown[] }[];
};

/**
 * The engine's scenes, worked out from the script in code: one scene per spoken line, with what is seen and done
 * up to that line as its shot; a section where nobody speaks is one silent scene. Every section keeps its seconds:
 * a line gets the time it takes to say, and the rest of the section goes to the scenes with the most to show.
 */
export function scenesFromDoc(doc: ScriptDoc, sounds: Map<string, unknown[]>, maxScenes = 12): DerivedScene[] {
  const out: DerivedScene[] = [];
  for (const s of doc.sections) {
    const dur = Math.max(2, s.end - s.start);
    const visual = s.items.filter((i) => i.kind === "visual").map((i) => i.text).join(" ");
    // split at each line: what comes before it (and after the last line) belongs to its scene
    type Part = { said: DocItem | null; seen: string[]; sfx: DocItem[]; text: string[] };
    const parts: Part[] = [];
    let cur: Part = { said: null, seen: [], sfx: [], text: [] };
    for (const it of s.items) {
      if (it.kind === "line") { cur.said = it; parts.push(cur); cur = { said: null, seen: [], sfx: [], text: [] }; continue; }
      if (it.kind === "action") cur.seen.push(it.text);
      else if (it.kind === "sfx") cur.sfx.push(it);
      else if (it.kind === "text") cur.text.push(it.text);
    }
    if (!parts.length) parts.push(cur);
    else if (cur.seen.length || cur.sfx.length || cur.text.length) {
      const last = parts[parts.length - 1];
      last.seen.push(...cur.seen); last.sfx.push(...cur.sfx); last.text.push(...cur.text);
    }
    const talk = parts.map((p) => (p.said ? countWords(p.said.text) / SPOKEN_WPS + 0.5 : 0));
    const weight = parts.map((p) => 1 + p.seen.join(" ").length / 60);
    const spare = Math.max(0, dur - talk.reduce((a, b) => a + b, 0));
    const wsum = weight.reduce((a, b) => a + b, 0) || 1;
    parts.forEach((p, k) => {
      const shot = [k === 0 ? visual : `(${s.name}) ${visual.split(/(?<=[.!?])\s/)[0] ?? ""}`, ...p.seen, ...p.text.map((t) => `On screen: "${t}"`)].filter(Boolean).join(" ");
      const said = p.said;
      out.push({
        headline: parts.length > 1 ? `${s.name} ${k + 1}` : s.name,
        subtext: (p.seen[0] ?? visual).slice(0, 200),
        voiceover: said?.text ?? "",
        speaker: said && said.who !== "narrator" ? said.who ?? "" : "",
        narrated: Boolean(said && said.who === "narrator"),
        delivery: said?.how ?? "",
        durationSec: Math.round(Math.min(15, Math.max(2, talk[k] + (spare * weight[k]) / wsum)) * 10) / 10,
        shot: shot.slice(0, 600),
        sounds: p.sfx.slice(0, 3).map((x, j) => ({ name: (x.sound || x.text).slice(0, 60), at: Math.min(0.85, 0.1 + j * 0.35), layers: (x.sound && sounds.get(x.sound)) || recipeFromWords(x.text) })),
      });
    });
  }
  // more scenes than the engine holds: neighbours without words share one first, then two lines of the same voice
  while (out.length > maxScenes) {
    let best = -1;
    for (let i = 0; i < out.length - 1 && best < 0; i++) if (!out[i].voiceover || !out[i + 1].voiceover) best = i;
    for (let i = 0; i < out.length - 1 && best < 0; i++) if (out[i].speaker === out[i + 1].speaker && out[i].narrated === out[i + 1].narrated) best = i;
    if (best < 0) best = out.reduce((m, _, i, l) => (i < l.length - 1 && l[i].durationSec + l[i + 1].durationSec < l[m].durationSec + l[m + 1].durationSec ? i : m), 0);
    const a = out[best], b = out[best + 1];
    const said = a.voiceover && b.voiceover ? `${a.voiceover} ${b.voiceover}` : a.voiceover || b.voiceover;
    const from = a.voiceover ? a : b;
    out.splice(best, 2, { ...from, headline: a.headline, voiceover: said, durationSec: Math.min(15, a.durationSec + b.durationSec), shot: `${a.shot} ${b.shot}`.slice(0, 600), sounds: [...a.sounds, ...b.sounds].slice(0, 3) });
  }
  return out;
}

/** A sound recipe from its description, for a sound the analysis did not design (synthesised on the server). */
export function recipeFromWords(text: string): unknown[] {
  const t = text.toLowerCase();
  const L = (o: Record<string, unknown>) => ({ source: "noise", from: 220, to: 220, filter: "none", cutoff: 1200, attack: 0.01, decay: 0.4, wobble: 0, depth: 0, repeat: 1, gap: 0.3, volume: 0.7, delay: 0, ...o });
  if (/heart ?beat|thump|thud|boom|bass/.test(t)) return [L({ source: "sine", from: 70, to: 40, decay: 0.35, repeat: /heart/.test(t) ? 2 : 1, gap: 0.28, volume: 0.9 })];
  if (/chime|ding|ting|bell|notification|ring/.test(t)) return [L({ source: "triangle", from: 1320, to: 1320, decay: 0.9, volume: 0.6 }), L({ source: "sine", from: 1980, to: 1980, decay: 0.7, volume: 0.35, delay: 0.08 })];
  if (/whoosh|swoosh|swish|wind|zip/.test(t)) return [L({ filter: "bandpass", cutoff: 1400, attack: 0.12, decay: 0.45, volume: 0.6 })];
  if (/sizzle|hiss|steam|spray|rain/.test(t)) return [L({ filter: "highpass", cutoff: 4200, attack: 0.05, decay: 1.2, wobble: 9, depth: 0.4, volume: 0.45 })];
  if (/crunch|crack|shatter|snap|break|smash|crash|glass/.test(t)) return [L({ filter: "highpass", cutoff: 2600, decay: 0.22, repeat: 3, gap: 0.05, volume: 0.8 })];
  if (/whine|rising|tension|siren|whistle|kettle/.test(t)) return [L({ source: "sine", from: 600, to: 1800, attack: 0.3, decay: 1.4, volume: 0.45 })];
  if (/horn|honk|beep/.test(t)) return [L({ source: "square", from: 420, to: 420, filter: "lowpass", cutoff: 1600, attack: 0.02, decay: 0.6, volume: 0.45 })];
  if (/laugh|cheer|crowd|applause|clap/.test(t)) return [L({ filter: "bandpass", cutoff: 1800, attack: 0.1, decay: 1.2, wobble: 7, depth: 0.6, volume: 0.5 })];
  if (/tabla|drum|knock|bang|punch|hit|slap/.test(t)) return [L({ source: "sine", from: 180, to: 90, decay: 0.18, repeat: /tabla|drum/.test(t) ? 4 : 1, gap: 0.18, volume: 0.85 })];
  if (/flute|bansuri|melody|music|swell/.test(t)) return [L({ source: "triangle", from: 880, to: 1175, attack: 0.25, decay: 1.6, wobble: 5, depth: 0.15, volume: 0.4 })];
  return [L({ filter: "lowpass", cutoff: 900, decay: 0.3, volume: 0.6 })];
}

/** The script as plain text in the user's format (for a rewrite request and for logs). */
export function docText(doc: ScriptDoc): string {
  const ts = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  const label: Record<string, string> = { visual: "Visual", action: "Action", sfx: "SFX", text: "Text on Screen" };
  return [
    `Title: ${doc.title}`, doc.format ? `Format: ${doc.format}` : "", "",
    ...doc.sections.flatMap((s) => [`${ts(s.start)} – ${ts(s.end)} | ${s.name}`, ...s.items.map((i) => (i.kind === "line" ? `* ${i.who}${i.how ? ` (${i.how})` : ""}: "${i.text}"` : `* ${label[i.kind]}: ${i.text}`)), ""]),
    ...((doc.notes ?? []).length ? ["Production Notes:", ...(doc.notes ?? []).map((n) => `* ${n.label}: ${n.text}`)] : []),
  ].filter((l, i, a) => l || a[i - 1]).join("\n");
}
