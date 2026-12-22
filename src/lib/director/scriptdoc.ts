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
import type { Weather } from "@/remotion/stage/types";
import type { Budget } from "./plan";
import { countWords, SPOKEN_WPS } from "./plan";
import { headlineFrom } from "./brief";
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
/**
 * Format text a cheap model leaves inside its strings: every string of one GLM story ended in its section's number and
 * name ("jackpot! 1: The Hook"). The tail is taken off when it names a section of this very script.
 */
export function dropLabelTail(text: string, names: string[]): string {
  let t = text;
  for (const name of names) {
    if (name.trim().length < 3) continue;
    const esc = name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    t = t.replace(new RegExp(String.raw`\s*(?:\b(?:section|scene|part)\s*)?(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s*[:.|–—-]\s*${esc}\s*[.|]?\s*$`, "iu"), "");
  }
  return t.trim();
}
/** A spoken line that still carries format text (JSON, field names, a section number): it must not be voiced. */
export const FORMAT_RESIDUE = /[{}<>|\\]|\[[^\]]*\]|"\s*:|\b(?:kind|who|how|sfx|visual|voiceover|section|scene)\s*\d*\s*[:=]|\b(?:\d{1,2}|one|two|three|four|five|six)\s*:\s*(?:The|A)\s+[A-Z]/i;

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
  const names = doc.sections.map((s) => stripMd(s.name));
  const tidy = (t: string) => dropLabelTail(stripMd(t), names);
  let sections: DocSection[] = doc.sections
    .map((s) => ({
      ...s,
      name: stripMd(s.name) || "",
      items: s.items.map((it) => ({ ...it, text: it.kind === "line" ? unquote(tidy(unquote(it.text))) : tidy(it.text), who: it.kind === "line" ? idOf(it.who ?? "") : "", how: it.kind === "line" ? stripMd(it.how ?? "").slice(0, 60) : "" })).filter((it) => it.text),
    }))
    .filter((s) => s.items.length);
  sections.sort((a, b) => a.start - b.start);
  sections = retime(sections, seconds);
  return { doc: { ...doc, title: stripMd(doc.title), sections, notes: (doc.notes ?? []).map((n) => ({ label: stripMd(n.label), text: stripMd(n.text) })).filter((n) => n.text) }, added };
}

/** Sections laid end to end from 0 to the reel's length, each keeping its own share. */
export function retime(sections: DocSection[], seconds: number): DocSection[] {
  // times: each section's own share kept, laid end to end from 0, stretched or squeezed to the reel's length
  const spans = sections.map((s) => {
    const own = s.end - s.start;
    const need = s.items.filter((i) => i.kind === "line").reduce((n, i) => n + countWords(i.text) / SPOKEN_WPS + 0.4, 0);
    return Math.max(own > 0 ? own : Math.max(3, need + 1.5), 2);
  });
  const total = spans.reduce((a, b) => a + b, 0) || 1;
  let at = 0;
  return sections.map((s, i) => {
    const len = Math.round(((spans[i] * seconds) / total) * 2) / 2;
    const start = at;
    at = i === sections.length - 1 ? seconds : Math.min(seconds, at + Math.max(2, len));
    return { ...s, start, end: at, name: s.name || `Part ${i + 1}` };
  });
}

/** What only a writer can put right in a script: told back to it once, in plain words. */
export function docProblems(doc: ScriptDoc, budget: Budget, lang: "bn" | "en", keepWords: boolean): string[] {
  const out: string[] = [];
  const lines = doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line"));
  const words = lines.reduce((n, l) => n + countWords(l.text), 0);
  const shape = docShape(budget.seconds);
  if (!keepWords && words > budget.words) out.push(`The script has ${words} spoken words; a ${budget.seconds}-second reel holds at most ${budget.words} (aim ${budget.aimWords}). Cut lines to what must be said and let the actions carry the rest.`);
  if (!keepWords && lines.length > shape.lines + 2) out.push(`The script has ${lines.length} spoken lines; a ${budget.seconds}-second reel has room for ${shape.lines}. Merge or cut lines.`);
  doc.sections.forEach((s, i) => { if (!s.items.some((x) => x.kind === "visual")) out.push(`Section ${i + 1} ("${s.name}") has no visual: start it with what the camera sees.`); });
  if (!keepWords && !doc.sections.some((s) => s.items.some((x) => x.kind === "action"))) out.push("Nothing physically happens: the story must be SHOWN. Write the actions the viewer sees.");
  const stray = keepWords ? [] : lines.filter((l) => FORMAT_RESIDUE.test(l.text));
  if (stray.length) out.push(`These spoken lines contain formatting text that would be read aloud: ${stray.slice(0, 3).map((l) => `"${l.text.slice(0, 60)}"`).join(", ")}. A line's text is only the words the person says.`);
  if (lang === "bn") {
    const latin = lines.filter((l) => { const b = (l.text.match(/[ঀ-৿]/g) ?? []).length, a = (l.text.match(/[A-Za-z]/g) ?? []).length; return a > b; });
    if (latin.length && !keepWords) out.push(`These lines are not in Bangla script: ${latin.slice(0, 3).map((l) => `"${l.text.slice(0, 40)}"`).join(", ")}. Write every line in Bangla.`);
  }
  if (lang === "en" && !keepWords) {
    // an English reel is voiced by an English voice: a line in Bangla script cannot be read by it
    const bangla = lines.filter((l) => { const b = (l.text.match(/[ঀ-৿]/g) ?? []).length, a = (l.text.match(/[A-Za-z]/g) ?? []).length; return b > a; });
    if (bangla.length) out.push(`The reel is in ENGLISH, but these lines are in Bangla script: ${bangla.slice(0, 3).map((l) => `"${l.text.slice(0, 40)}"`).join(", ")}. Write every spoken line, the title, the section names and the visuals in English (Latin letters); Bangladeshi names and places may stay, written in English letters.`);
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
  /** the script's "Text on Screen" in this shot ("" = none) */
  onscreen: string;
  /** the weather the script names for this section (null = it names none: the place's weather carries on;
   *  "clear" = it moves on to a new day or the rain stops, so the place's rain ends) */
  weather: Weather | "clear" | null;
};

/** a section that moves on in time or says the rain is over: the place's earlier rain does not carry into it */
const CLEARED = /\b(?:rain (?:has )?(?:stopped|stops|cleared|is over)|after the rain|sun(?:ny|shine|lit)?\b(?! ?set)|clear (?:sky|skies|day|morning)|next (?:morning|day)|the (?:morning|day) after|following (?:morning|day))\b|বৃষ্টি থেমে|বৃষ্টি থামল|রোদ|পরদিন|পরের দিন|পরদিন সকাল/i;
const BANGLA = /[\u0980-\u09FF]/;

/** The longest a shot is held before the picture cuts: a reel cuts every few seconds. */
const SHOT_SEC = 4;
/** The most shots a reel is cut into (the timeline holds this many scenes). */
export const MAX_SHOTS = 20;

/** The weather a piece of a script names, in English or Bangla (null = none named). */
export function weatherOf(text: string): Weather | null {
  const t = text.toLowerCase();
  if (/\b(?:storm|stormy|thunder\w*|lightning|monsoon|cyclone)\b|ঝড়|বজ্র|বিদ্যুৎ চমক|কালবৈশাখী/.test(t)) return "storm";
  if (/\b(?:rain\w*|drizzl\w*|downpour|pouring|wet street|puddles?|umbrella)\b|বৃষ্টি|ঝুম|বর্ষা/.test(t)) return "rain";
  if (/\b(?:snow\w*|blizzard|sleet)\b|তুষার/.test(t)) return "snow";
  if (/\b(?:fog\w*|mist\w*|haze|hazy)\b|কুয়াশা/.test(t)) return "fog";
  if (/\b(?:dust\w*|sandstorm)\b|ধুলো|ধুলা/.test(t)) return "dust";
  if (/\b(?:falling leaves|autumn leaves|leaves blow\w*)\b|ঝরা পাতা/.test(t)) return "leaves";
  if (/\b(?:windy|gust\w*|wind howls|blowing wind)\b|দমকা হাওয়া/.test(t)) return "wind";
  return null;
}

const sentences = (t: string) => (t.match(/[^.!?।]+[.!?।]*/g) ?? [t]).map((x) => x.trim()).filter(Boolean);

/**
 * The engine's scenes, worked out from the script in code. A scene is a SHOT: the picture between two cuts. Each
 * section is cut at its moments (what is seen, each thing somebody does, each line said) into shots of about four
 * seconds, so a long section with a fight in it is several shots and never one long held picture. A shot says at
 * most one line (one voice); sounds and on-screen words go with the moment they follow. Every section keeps its
 * seconds: a line gets the time it takes to say, and the rest goes to the shots with the most to show.
 */
export function scenesFromDoc(doc: ScriptDoc, sounds: Map<string, unknown[]>, maxScenes = MAX_SHOTS): DerivedScene[] {
  let target = SHOT_SEC;
  let out = cut(doc, sounds, target);
  // a long reel with many moments: longer shots before any are merged
  while (out.length > maxScenes && target < 12) { target += 1; out = cut(doc, sounds, target); }
  // still too many: neighbours without words share one first, then two lines of the same voice
  while (out.length > maxScenes) {
    let best = -1;
    for (let i = 0; i < out.length - 1 && best < 0; i++) if (!out[i].voiceover || !out[i + 1].voiceover) best = i;
    for (let i = 0; i < out.length - 1 && best < 0; i++) if (out[i].speaker === out[i + 1].speaker && out[i].narrated === out[i + 1].narrated) best = i;
    if (best < 0) best = out.reduce((m, _, i, l) => (i < l.length - 1 && l[i].durationSec + l[i + 1].durationSec < l[m].durationSec + l[m + 1].durationSec ? i : m), 0);
    const a = out[best], b = out[best + 1];
    const said = a.voiceover && b.voiceover ? `${a.voiceover} ${b.voiceover}` : a.voiceover || b.voiceover;
    const from = a.voiceover ? a : b;
    out.splice(best, 2, { ...from, headline: a.headline, voiceover: said, durationSec: Math.min(15, a.durationSec + b.durationSec), shot: `${a.shot} ${b.shot}`.slice(0, 600), sounds: [...a.sounds, ...b.sounds].slice(0, 3), onscreen: a.onscreen || b.onscreen, weather: a.weather ?? b.weather });
  }
  return out;
}

type Moment = { kind: "visual" | "action" | "line"; text: string; item: DocItem; sfx: DocItem[]; text2: string[] };

function cut(doc: ScriptDoc, sounds: Map<string, unknown[]>, target: number): DerivedScene[] {
  const out: DerivedScene[] = [];
  for (const s of doc.sections) {
    const dur = Math.max(2, s.end - s.start);
    const setting = s.items.filter((i) => i.kind === "visual").map((i) => i.text).join(" ");
    const told = s.items.filter((i) => i.kind !== "line").map((i) => i.text).join(" ") + " " + s.items.filter((i) => i.kind === "line").map((i) => `${i.how} ${i.text}`).join(" ");
    const stopped = /\b(?:rain (?:has )?(?:stopped|stops|cleared|is over)|after the rain)\b|বৃষ্টি থেমে|বৃষ্টি থামল/i.test(told);
    const weather: DerivedScene["weather"] = stopped ? "clear" : weatherOf(s.items.filter((i) => i.kind !== "line").map((i) => i.text).join(" ") + " " + s.items.filter((i) => i.kind === "line").map((i) => i.how).join(" ")) ?? (CLEARED.test(told) ? "clear" : null);
    // the section's name is the writer's label: it reaches the screen only when it is in the reel's own language
    const bnReel = BANGLA.test(doc.sections.flatMap((x) => x.items.filter((i) => i.kind === "line").map((i) => i.text)).join(" "));
    const nameFits = BANGLA.test(s.name) === bnReel;
    const firstLine = s.items.find((i) => i.kind === "line")?.text ?? "";
    // the moments, in order: a visual and an action can hold several sentences, each a moment of its own
    const moments: Moment[] = [];
    const orphan: { sfx: DocItem[]; text: string[] } = { sfx: [], text: [] };
    for (const it of s.items) {
      if (it.kind === "sfx" || it.kind === "text") {
        const last = moments[moments.length - 1];
        if (it.kind === "sfx") (last ? last.sfx : orphan.sfx).push(it); else (last ? last.text2 : orphan.text).push(it.text);
        continue;
      }
      if (it.kind === "line") { moments.push({ kind: "line", text: it.text, item: it, sfx: [], text2: [] }); continue; }
      // a camera note ("Wide shot from below.") is not a moment of its own: it goes with the sentence after it
      const parts = sentences(it.text).reduce<string[]>((a, x) => { const l = a.length - 1; if (l >= 0 && (countWords(a[l]) <= 4 || /\b(?:shot|camera|angle|cut to|close[- ]?up)\b|শট|ক্যামেরা/i.test(a[l]) && countWords(a[l]) <= 8)) a[l] = `${a[l]} ${x}`; else a.push(x); return a; }, []);
      for (const p of parts) moments.push({ kind: it.kind === "visual" ? "visual" : "action", text: p, item: it, sfx: [], text2: [] });
    }
    if (!moments.length) moments.push({ kind: "visual", text: s.name, item: { kind: "visual", text: s.name, who: "", how: "", sound: "" }, sfx: [], text2: [] });
    moments[0].sfx.unshift(...orphan.sfx); moments[0].text2.unshift(...orphan.text);
    const talkOf = (m: Moment) => (m.kind === "line" ? countWords(m.text) / SPOKEN_WPS + 0.5 : 0);
    const weightOf = (m: Moment) => (m.kind === "line" ? talkOf(m) : 1 + m.text.length / 90);
    const lines = moments.filter((m) => m.kind === "line").length;
    // how many shots: about one per `target` seconds, never fewer than its lines, never more than its moments
    const n = Math.max(1, lines, Math.min(moments.length, Math.round(dur / target)));
    // cut the moments into n groups of about equal weight; two lines never share a shot
    const total = moments.reduce((a, m) => a + weightOf(m), 0);
    const groups: Moment[][] = [];
    let cur: Moment[] = [], acc = 0;
    moments.forEach((m, k) => {
      const left = moments.length - k, need = n - groups.length - 1;
      const full = cur.length > 0 && (acc >= (total / n) * 0.85 || left <= need);
      const second = m.kind === "line" && cur.some((x) => x.kind === "line");
      // a line said while something is done stays with that doing: an action right before a line keeps it
      const keep = m.kind === "line" && cur.length > 0 && cur[cur.length - 1].kind === "action" && !cur.some((x) => x.kind === "line") && left > need;
      // …and an action right after a line, with no line of its own after it, is what that line shows: it stays too
      const after = m.kind === "action" && cur.length > 0 && cur[cur.length - 1].kind === "line" && moments[k + 1]?.kind !== "line" && left > need;
      if (cur.length && groups.length < n - 1 && (second || (full && !keep && !after))) { groups.push(cur); cur = []; acc = 0; }
      else if (second) { groups.push(cur); cur = []; acc = 0; }
      cur.push(m); acc += weightOf(m);
    });
    if (cur.length) groups.push(cur);
    const talk = groups.map((g) => g.reduce((a, m) => a + talkOf(m), 0));
    const weight = groups.map((g) => g.reduce((a, m) => a + (m.kind === "line" ? 0.4 : weightOf(m)), 0));
    const spare = Math.max(0, dur - talk.reduce((a, b) => a + b, 0));
    const wsum = weight.reduce((a, b) => a + b, 0) || 1;
    groups.forEach((g, k) => {
      const said = g.find((m) => m.kind === "line")?.item;
      const seen = g.filter((m) => m.kind !== "line").map((m) => m.text);
      const sfx = g.flatMap((m) => m.sfx);
      const onscreen = g.flatMap((m) => m.text2).join(" ").slice(0, 80);
      // a later shot of the section keeps the place in view: its first sentence, then what this shot shows
      const where = k === 0 || g[0].kind === "visual" ? "" : `(${s.name}: ${sentences(setting)[0] ?? ""})`;
      const heard = sfx.map((x) => x.text).filter(Boolean);
      const shot = [where, ...seen, ...(heard.length ? [`Heard: ${heard.join("; ")}`] : []), ...(onscreen ? [`On screen: "${onscreen}"`] : [])].filter(Boolean).join(" ");
      // what this shot shows: the doing that goes with its line, else its first picture, else the line itself (a
      // shot with only a line never repeats the section's setting sentence)
      const li = g.findIndex((m) => m.kind === "line");
      let run = li - 1;
      while (run > 0 && g[run - 1].kind === "action") run--;
      const withLine = li < 0 ? undefined : (g[li - 1]?.kind === "action" ? g[run] : g[li + 1]?.kind === "action" ? g[li + 1] : undefined)?.text;
      out.push({
        // never "Name 1", "Name 2": a headline can reach the screen; a label in another language is replaced by the line's words
        headline: nameFits ? s.name : headlineFrom(said?.text || firstLine || s.name, 5) || s.name,
        subtext: (withLine ?? seen[0] ?? said?.text ?? setting).slice(0, 200),
        voiceover: said?.text ?? "",
        speaker: said && said.who !== "narrator" ? said.who ?? "" : "",
        narrated: Boolean(said && said.who === "narrator"),
        delivery: said?.how ?? "",
        durationSec: Math.round(Math.min(15, Math.max(2, talk[k] + (spare * weight[k]) / wsum)) * 10) / 10,
        shot: shot.slice(0, 600),
        sounds: sfx.slice(0, 3).map((x, j) => ({ name: (x.sound || x.text).slice(0, 60), at: Math.min(0.85, 0.1 + j * 0.35), layers: (x.sound && sounds.get(x.sound)) || recipeFromWords(x.text) })),
        onscreen,
        weather,
      });
    });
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
