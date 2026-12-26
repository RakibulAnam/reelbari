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
import { realWeather } from "../studio/ledger";
import { DOC_DOS, DOC_ITEM_KINDS, DOC_REACTS, ScriptDocSchema, type DocItem, type DocReact, type DocSection, type SceneAct, type SceneReact, type ScriptDoc } from "@/remotion/schema";
import type { Weather } from "@/remotion/stage/types";
import type { Budget } from "./plan";
import { countWords, SPOKEN_WPS, wpsOf } from "./plan";
import { headlineFrom } from "./brief";
import { EFFECT_RULES } from "../studio/lightwords";
import { FIXED_SOUNDS, recipeFromWords } from "./soundwords";

export { recipeFromWords } from "./soundwords";
/** The faces a line can be said with, in the words the script uses (the stage's own nine). */
export const DOC_MOODS = ["neutral", "happy", "sleepy", "shock", "nervous", "stern", "deadpan", "sad", "angry"] as const;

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
      kind: { type: "string", description: `one of ${DOC_ITEM_KINDS.join(" | ")}: visual = what the camera sees; action = what somebody physically does; line = somebody speaks; react = how somebody silent takes it; sfx = a sound; text = words shown on screen` },
      who: { type: "string", description: "action, react, line: the cast id who does it or says it (a line may be \"narrator\")" },
      do: { type: "string", description: `action: one of ${DOC_DOS.join(" | ")}. react: one of ${DOC_REACTS.join(" | ")}` },
      thing: { type: "string", description: "action: the object it is done with, in 1 to 3 plain words, when there is one" },
      to: { type: "string", description: "action: towards whom (a cast id) or what, when there is one" },
      present: { type: "array", items: { type: "string" }, description: "visual: the cast ids who are in the picture, at most 3" },
      mood: { type: "string", description: `line: the speaker's face, one of ${DOC_MOODS.join(" | ")}` },
      effect: { type: "string", description: "visual, action: only when a shadow, a reflection or the light itself is part of the story; written as the format says" },
      how: { type: "string", description: "line only: how it is said, in a few words (whispering, shouting over the rain)" },
      text: { type: "string", description: "the visual, the action, the exact spoken words, the sound, or the words on screen" },
      sound: { type: "string", description: `sfx only: the sound that plays, one of: ${[...soundNames, ...Object.keys(FIXED_SOUNDS)].join(" | ")}` },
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
        items: { type: "object", properties: { start: { type: "number" }, end: { type: "number" }, name: { type: "string" }, place: { type: "string", description: "where it happens: a SET's name when sets are given, else 1 to 4 plain words" }, items: { type: "array", items: item } }, required: ["start", "end", "name", "items"] },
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
- ${shape.sections[0]} to ${shape.sections[1]} SECTIONS. Each has a time range in seconds (start, end: the first starts at 0, each starts where the one before ended, the last ends at ${seconds}) and a short name for what it does in the story ("The Hook", "The Ambush", "The Twist", "The Payoff"), in ${lang}. A section is as long as what happens in it: a punchline section can be 4 seconds, a fight 15. place = where it happens; the same place keeps the same words.
- Inside a section, ITEMS in the order they happen:
  visual: what the camera SEES: the place, the light, who is there, how it is framed ("Wide shot", "Close-up on his hands"). Every section starts with one. Concrete and drawable: name the people, the objects, the weather, where things are. present = the cast ids of everybody in the picture (at most 3).
  action: ONE thing ONE person physically does that the viewer must see ("He pulls a bamboo wand from his backpack"). Real verbs, real objects. Several actions are several items. EVERY action says who does it (who = the cast id; for an object that moves by itself, its plain name), what (do = one of ${DOC_DOS.join(", ")}), with which object (thing) and towards whom or what (to) when there is one. The animators draw it from these, not from the sentence.
  ${EFFECT_RULES}
  line: somebody SPEAKS. who = the cast id (or "narrator" for a voice-over), mood = the face (${DOC_MOODS.join(", ")}; moods CHANGE through the story), how = how it is said in a few words, text = the exact words, in ${lang}. Short, punchy, in character: a line is said in one breath.
  react: how somebody SILENT takes it: who, do = one of ${DOC_REACTS.join(", ")}, text = the same in a few words. Where it helps, 0 to 3 in a reel.
  sfx: a sound the viewer hears ("A crisp whoosh and sizzle"). sound = the name of the designed or standard sound that fits.
  text: words shown on screen (a title card, a sign, a phone notification). Rarely.
- SPOKEN WORDS for the whole reel: at most ${budget.words} (aim ${budget.aimWords}); at most ${shape.lines} lines. Talking takes ${budget.wps ?? SPOKEN_WPS} words a second, and the action needs time too: a section with a fight or a chase has few words, and a section may have none.
- The story is SHOWN: what happens is an action the viewer sees, not something a line reports. A narrator line only bridges what cannot be shown.
- notes: 1 to 3 production notes for the whole reel ({ label: "Lighting" | "Pacing" | "Look" | "Sound", text }).`;
}

/** A small finished example of the format (its story, names and lines are never to be copied). */
export const DOC_EXAMPLE: ScriptDoc = ScriptDocSchema.parse({
  title: "The Last Bus",
  format: "15-second vertical reel (9:16)",
  sections: [
    { start: 0, end: 4, name: "The Hook", place: "bus stop", items: [
      { kind: "visual", present: ["rafi"], text: "Night. A rain-soaked bus stop under one flickering tube light. RAFI (22), soaked, clutches a paper bag of jilapi." },
      { kind: "action", who: "bus", do: "exit", text: "The last bus pulls away right in front of him." },
      { kind: "sfx", sound: "car horn", text: "A long bus horn fading into the rain." },
    ] },
    { start: 4, end: 10, name: "The Chase", place: "road", items: [
      { kind: "visual", present: ["rafi"], text: "Wide shot down the street. Puddles everywhere." },
      { kind: "action", who: "rafi", do: "run", thing: "jilapi bag", to: "bus", text: "Rafi sprints after the bus, jilapi bag held high above the water." },
      { kind: "line", who: "rafi", mood: "nervous", how: "panting, shouting", text: "Mama, stop! I have jilapi for everyone!" },
      { kind: "action", who: "conductor", do: "look", to: "rafi", text: "The bus brakes hard. The conductor leans out and looks at him." },
    ] },
    { start: 10, end: 15, name: "The Payoff", place: "inside the bus", items: [
      { kind: "visual", present: ["rafi", "conductor"], text: "Inside the bus. The conductor holds out an open hand." },
      { kind: "line", who: "conductor", mood: "deadpan", how: "deadpan", text: "Fare is one jilapi each." },
      { kind: "action", who: "rafi", do: "look", thing: "jilapi bag", text: "Rafi stares into his now-empty bag." },
      { kind: "react", who: "conductor", do: "laugh", text: "The conductor laughs with his mouth full." },
    ] },
  ],
  notes: [{ label: "Pacing", text: "Let the rain and the horn carry the first four seconds; the joke lands on the empty bag." }],
});

/** The same for an English reel: a model copies the names and the food it is shown, whatever it is told. */
export const DOC_EXAMPLE_EN: ScriptDoc = ScriptDocSchema.parse(JSON.parse(JSON.stringify(DOC_EXAMPLE)
  .replace(/Mama, stop! I have jilapi for everyone!/g, "Wait, stop! I have doughnuts for everyone!").replace(/one jilapi each/g, "one doughnut each")
  .replace(/jilapi bag/g, "doughnut bag").replace(/paper bag of jilapi/g, "paper bag of doughnuts").replace(/RAFI/g, "THEO").replace(/Rafi/g, "Theo").replace(/"rafi"/g, '"theo"').replace(/conductor/g, "driver")));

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

const BANGLA = /[\u0980-\u09FF]/;
/** a reaction written with no words of its own still reads as a sentence on the script page */
const REACT_TEXT: Record<DocReact, [string, string]> = {
  laugh: ["laughs out loud", "হেসে ওঠে"], shock: ["freezes in shock", "চমকে ওঠে"], cheer: ["cheers", "আনন্দে লাফিয়ে ওঠে"], facepalm: ["buries a face in one hand", "কপালে হাত দেয়"], jeer: ["jeers", "টিটকারি দেয়"],
  clap: ["claps", "হাততালি দেয়"], worry: ["looks worried", "চিন্তায় পড়ে যায়"], cry: ["starts to cry", "কেঁদে ফেলে"], angry: ["gets angry", "রেগে যায়"],
};
/** The raw script with every reaction given its words (the format keeps no item without text). */
function withReactText(raw: unknown, nameOf: (who: string) => string): unknown {
  const o = raw as { sections?: unknown };
  if (!o || typeof o !== "object" || !Array.isArray(o.sections)) return raw;
  const said = (o.sections as { items?: { kind?: unknown; text?: unknown }[] }[]).flatMap((s) => (Array.isArray(s?.items) ? s.items : [])).map((i) => (i && i.kind === "line" ? String(i.text ?? "") : "")).join(" ");
  const bn = BANGLA.test(said);
  return { ...o, sections: (o.sections as { items?: unknown }[]).map((s) => (s && Array.isArray(s.items) ? { ...s, items: (s.items as Record<string, unknown>[]).map((i) => {
    if (!i || typeof i !== "object" || i.kind !== "react" || (typeof i.text === "string" && i.text.trim())) return i;
    const words = REACT_TEXT[String(i.do ?? "").trim().toLowerCase() as DocReact];
    return words ? { ...i, text: `${nameOf(String(i.who ?? ""))} ${words[bn ? 1 : 0]}${bn ? "।" : "."}`.trim() } : i;
  }) } : s)) };
}
export const slugId = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "").slice(0, 20);

/**
 * The writer's (or the reader's) script made consistent: items of known kinds with their markdown taken off,
 * speakers that are cast ids (a speaker the cast does not have yet is returned in `added`), sections in order whose
 * times start at 0, follow on, and end at the reel's length.
 */
export function repairDoc(raw: unknown, seconds: number, cast: CastRef[]): { doc: ScriptDoc; added: { id: string; name: string }[] } {
  const key = (v: string) => v.trim().toLowerCase();
  const doc = ScriptDocSchema.parse(withReactText(raw, (w) => cast.find((c) => key(c.id) === key(w))?.name ?? w) ?? {});
  const added: { id: string; name: string }[] = [];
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
  // who does something: a cast member by id or name, else the words as written (a bus that drives off is nobody's
  // new cast member, so nobody is added here)
  const doerOf = (who: string): string => {
    const w = stripMd(who).replace(/\(.*?\)/g, "").trim();
    if (!w || NARRATOR.test(w)) return "";
    const all = [...cast, ...added], parts = key(w).split(/[\s_-]+/);
    return (all.find((c) => key(c.id) === key(w) || (c.name && key(c.name) === key(w))) ?? all.find((c) => parts.includes(key(c.id)) || (c.name && parts.includes(key(c.name)))))?.id ?? key(w).slice(0, 24);
  };
  // an action that forgot its doer but opens with a cast member's name ("রাফি ফাইলটা ফেলে দেয়") has one
  const opens = (text: string): string => {
    const t = key(text);
    return [...cast, ...added].filter((c) => [c.name ?? "", c.id].some((n) => n.length > 1 && t.startsWith(key(n)) && !/^[\p{L}\p{M}\p{N}]/u.test(t.slice(key(n).length)))).sort((a, b) => (b.name ?? b.id).length - (a.name ?? a.id).length)[0]?.id ?? "";
  };
  // the speakers first: somebody who acts in section 1 and speaks in section 3 is one person
  for (const s of doc.sections) for (const it of s.items) if (it.kind === "line") it.who = idOf(it.who ?? "");
  const names = doc.sections.map((s) => stripMd(s.name));
  const tidy = (t: string) => dropLabelTail(stripMd(t), names);
  let sections: DocSection[] = doc.sections
    .map((s) => ({
      ...s,
      name: stripMd(s.name) || "",
      items: s.items.map((it) => {
        const text = it.kind === "line" ? unquote(tidy(unquote(it.text))) : tidy(it.text), does = it.kind === "action" || it.kind === "react";
        return {
          ...it, text, who: it.kind === "line" ? it.who : does ? doerOf(it.who ?? "") || opens(text) : "", how: it.kind === "line" ? stripMd(it.how ?? "").slice(0, 60) : "",
          do: does ? it.do : undefined, thing: does ? it.thing : undefined, to: does && it.to ? doerOf(it.to) || undefined : undefined, mood: it.kind === "line" ? it.mood?.toLowerCase() : undefined,
          present: it.kind === "visual" && it.present ? [...new Set(it.present.map(doerOf).filter(Boolean))] : undefined,
        };
      }).filter((it) => it.text),
    }))
    .filter((s) => s.items.length);
  sections.sort((a, b) => a.start - b.start);
  sections = retime(sections, seconds);
  return { doc: { ...doc, title: stripMd(doc.title), sections, notes: (doc.notes ?? []).map((n) => ({ label: stripMd(n.label), text: stripMd(n.text) })).filter((n) => n.text) }, added };
}

/** Sections laid end to end from 0 to the reel's length, each keeping its own share. */
export function retime(sections: DocSection[], seconds: number): DocSection[] {
  // times: each section's own share kept, laid end to end from 0, stretched or squeezed to the reel's length
  const wps = wpsOf(sections.flatMap((s) => s.items.filter((i) => i.kind === "line").map((i) => i.text)).join(" "));
  const spans = sections.map((s) => {
    const own = s.end - s.start;
    const need = s.items.filter((i) => i.kind === "line").reduce((n, i) => n + countWords(i.text) / wps + 0.4, 0);
    return Math.max(own > 0 ? own : Math.max(3, need + 1.5), 2);
  });
  const total = spans.reduce((a, b) => a + b, 0) || 1;
  let at = 0;
  return sections.map((s, i) => {
    const len = Math.round(((spans[i] * seconds) / total) * 2) / 2;
    const start = at;
    at = i === sections.length - 1 ? seconds : Math.min(seconds, at + Math.max(2, len));
    return { ...s, start, end: at, name: s.name || partName(i, sections.some((x) => x.items.some((it) => it.kind === "line" && BANGLA.test(it.text)))) };
  });
}
const bnDigits = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
const partName = (i: number, bn: boolean) => (bn ? `অংশ ${bnDigits(i + 1)}` : `Part ${i + 1}`);

/** the writer's stock section names, and what a Bangla script page calls them */
const NAMES_BN: [RegExp, string][] = [
  [/hook|opening|\bstart|intro|beginning/i, "শুরু"], [/twist|\bturn|reveal|surprise/i, "মোড় ঘোরে"], [/payoff|punch ?line|ending|\bend\b|finale|conclusion|resolution|aftermath/i, "শেষ কথা"],
  [/chase|escape|\brun/i, "ছুটোছুটি"], [/trouble|problem|conflict|crisis|clash|fight|ambush/i, "ঝামেলা"], [/build|rising|escalat|tension|stakes/i, "উত্তেজনা"], [/set ?-?up|scene/i, "পরিস্থিতি"], [/plan|decision|choice/i, "সিদ্ধান্ত"],
];
/** Section names in the reel's own language: a Bangla reel never shows "The Hook" (also a pasted script's own page). */
export function nameSections(doc: ScriptDoc, lang: "bn" | "en"): void {
  if (lang !== "bn") return;
  const used = new Set<string>();
  doc.sections.forEach((s, i) => {
    if (!BANGLA.test(s.name)) { const hit = NAMES_BN.find(([re, bn]) => re.test(s.name) && !used.has(bn))?.[1]; s.name = hit ?? partName(i, true); }
    used.add(s.name);
  });
}
/** a section name that only says which part it is: fine on the script page, never shown on screen */
const PLAIN_NAME = new RegExp(`^(?:(?:অংশ|Part)\\s*[\\d০-৯]+|${NAMES_BN.map(([, bn]) => bn).join("|")})$`);

export const WHO_DOES = "These actions do not say who does what";
/** a Bangla reel whose script page would be half English */
export const IN_BANGLA = "The script page is read in Bangla, but these parts are in English";
const mostlyLatin = (t: string) => (t.match(/[A-Za-z]/g) ?? []).length > (t.match(/[ঀ-৿]/g) ?? []).length;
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
  // who does it is asked for once, by the writer: a guess here would be drawn as if the script had said it
  const acts = doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "action" || i.kind === "react"));
  const nobody = acts.filter((i) => !i.who || !i.do);
  if (nobody.length) out.push(`${WHO_DOES}: ${nobody.slice(0, 4).map((i) => `"${i.text.slice(0, 60)}"`).join(", ")}. Every action and react has \`who\` (a cast id, or the plain name of an object that moves by itself) and \`do\` (one of ${DOC_DOS.join(", ")}; a react: ${DOC_REACTS.join(", ")}), and \`thing\` and \`to\` when there is one.`);
  const stray = keepWords ? [] : lines.filter((l) => FORMAT_RESIDUE.test(l.text));
  if (stray.length) out.push(`These spoken lines contain formatting text that would be read aloud: ${stray.slice(0, 3).map((l) => `"${l.text.slice(0, 60)}"`).join(", ")}. A line's text is only the words the person says.`);
  if (lang === "bn") {
    const seen = doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "visual" || i.kind === "action" || i.kind === "react").map((i) => i.text)).filter(mostlyLatin);
    if (seen.length) out.push(`${IN_BANGLA}: ${seen.slice(0, 3).map((x) => `"${x.slice(0, 50)}"`).join(", ")}. Write EVERY visual, action, reaction, sound and note, and every line's how, in Bangla; only keys, ids and words from a list stay in English.`);
    const latin = lines.filter((l) => { const b = (l.text.match(/[ঀ-৿]/g) ?? []).length, a = (l.text.match(/[A-Za-z]/g) ?? []).length; return a > b; });
    if (latin.length && !keepWords) out.push(`These lines are not in Bangla script: ${latin.slice(0, 3).map((l) => `"${l.text.slice(0, 40)}"`).join(", ")}. Write every line in Bangla.`);
  }
  if (lang === "en" && !keepWords) {
    // an English reel is voiced by an English voice: a line in Bangla script cannot be read by it
    const bangla = lines.filter((l) => { const b = (l.text.match(/[ঀ-৿]/g) ?? []).length, a = (l.text.match(/[A-Za-z]/g) ?? []).length; return b > a; });
    if (bangla.length) out.push(`The reel is in ENGLISH, but these lines are in Bangla script: ${bangla.slice(0, 3).map((l) => `"${l.text.slice(0, 40)}"`).join(", ")}. Write every spoken line, the title, the section names and the visuals in English (Latin letters); ${doc.world && doc.world.country !== "bd" ? "" : "Bangladeshi "}names and places may stay, written in English letters.`);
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
  /** what people do here and how they take it, as the script says it (never worked out from words) */
  acts: SceneAct[]; reacts: SceneReact[];
  /** what shadows, glasses and lamps do here, as the script's data says it (absent: it says nothing) */
  effects?: string[];
  /** who is in the picture, the speaker first, each with the face the script gives them (absent: the script does not say) */
  cast?: { who: string; mood: string; pose: string }[];
  /** everybody who can be seen in this shot, when the script says who is in its pictures (absent: it does not say).
   *  Whoever is not in it has left, is somewhere else, or is only heard. */
  present?: string[];
  /** the living things (an animal, a ghost) in the picture */
  props?: { id: string; kind: "custom"; thing: string; at: string }[];
  /** where it happens, in the script's words: a set's name, or a few plain words ("" = not said) */
  set: string;
};
/** the script's faces in the words an actor's mood is kept in (vocab.ts MOODS) */
const FACE: Record<string, string> = { sleepy: "sad", nervous: "worried", stern: "angry", deadpan: "neutral" };

/** a section that moves on in time or says the rain is over: the place's earlier rain does not carry into it */
const CLEARED = /\b(?:rain (?:has )?(?:stopped|stops|cleared|is over)|after the rain|sun(?:ny|shine|lit)?\b(?! ?set)|clear (?:sky|skies|day|morning)|next (?:morning|day)|the (?:morning|day) after|following (?:morning|day))\b|বৃষ্টি থেমে|বৃষ্টি থামল|রোদ|পরদিন|পরের দিন|পরদিন সকাল/i;

/** The longest a shot is held before the picture cuts: a reel cuts every few seconds. */
const SHOT_SEC = 4;
/** The most shots a reel is cut into (the timeline holds this many scenes). */
export const MAX_SHOTS = 20;

/** The weather a piece of a script names, in English or Bangla (null = none named). */
export function weatherOf(text: string): Weather | null {
  return realWeather(text).is as Weather | null;
}

/** a line that comes from somewhere the picture does not show: through a speaker, a door, a phone, from above */
const FROM_AWAY = /স্পিকার|মাইকে|ফোনে|দরজায় মুখ|দরজায় মুখ|ওপাশ|আড়াল থেকে|আড়াল থেকে|ভেতর থেকে|বাইরে থেকে|ওপর থেকে|উপর থেকে|নিচ থেকে|দূর থেকে|\b(?:off[- ]?screen|unseen|voice only|over the (?:phone|speaker|radio)|through the (?:door|wall|phone)|from (?:above|below|behind|inside|outside|the other side))\b/i;

/**
 * Who can be seen at each item of the script, from what the script says: the people its last picture names, with
 * whoever has done something since, without whoever has gone out, and without whoever only comes in later. Somebody a
 * tighter picture leaves out while the scene stays in the place ("close up: his hands") is still in the room, unless
 * they are never seen there again or have to come in first. A speaker the picture does not name is only heard:
 * always, when the script is known to list everybody (`exact`), else when the words say where the voice comes from.
 */
export function seenAt(doc: ScriptDoc, exact: boolean): (section: number, item: number) => { present?: string[]; heard: boolean } {
  const secs = doc.sections.map((s) => {
    let named: string[] | undefined; const gone = new Set<string>(), came = new Set<string>();
    const first = new Map<string, string>(); s.items.forEach((i) => { if (i.kind === "action" && i.who && i.do && !first.has(i.who)) first.set(i.who, i.do); });
    const did = new Set<string>();
    return s.items.map((i) => {
      if (i.kind === "visual" && i.present?.length) { named = i.present; gone.clear(); came.clear(); }
      if (i.kind === "action" && i.who) { did.add(i.who); came.add(i.who); gone.delete(i.who); }
      const now = named && [...new Set([...named.filter((w) => first.get(w) !== "enter" || did.has(w)), ...came])].filter((w) => !gone.has(w));
      // whoever goes out is still seen going; from the next item on they are not there
      if (i.kind === "action" && i.do === "exit" && i.who) { gone.add(i.who); came.delete(i.who); }
      return now;
    });
  });
  const firstDo = (k: number, w: string) => doc.sections[k].items.find((i) => i.kind === "action" && i.who === w && i.do)?.do;
  // the room as it was left: who is in it although this section's picture does not name them
  const kept: string[][] = [];
  doc.sections.forEach((s, k) => {
    const last = secs[k - 1]?.at(-1), prev = k && doc.sections[k - 1].place === s.place && last ? [...last, ...kept[k - 1]] : [];
    const out = new Set(k ? doc.sections[k - 1].items.filter((i) => i.kind === "action" && i.do === "exit").map((i) => i.who) : []);
    kept[k] = prev.filter((w, n, l) => {
      if (out.has(w) || l.indexOf(w) !== n || secs[k][0]?.includes(w)) return false;
      for (let j = k; j < doc.sections.length && doc.sections[j].place === s.place; j++) if (secs[j].some((x) => x?.includes(w))) return firstDo(j, w) !== "enter";
      return false;
    });
  });
  return (k, n) => {
    const it = doc.sections[k]?.items[n], now = secs[k]?.[n]; if (!now) return { heard: false };
    const all = [...new Set([...now, ...(kept[k] ?? [])])], who = it?.kind === "line" && it.who !== "narrator" ? it.who ?? "" : "";
    const heard = !!who && !all.includes(who) && (exact || FROM_AWAY.test(it!.how ?? ""));
    return { present: who && !heard && !all.includes(who) ? [who, ...all] : all, heard };
  };
}

const sentences = (t: string) => (t.match(/[^.!?।]+[.!?।]*/g) ?? [t]).map((x) => x.trim()).filter(Boolean);

/**
 * The engine's scenes, worked out from the script in code. A scene is a SHOT: the picture between two cuts. Each
 * section is cut at its moments (what is seen, each thing somebody does, each line said) into shots of about four
 * seconds, so a long section with a fight in it is several shots and never one long held picture. A shot says at
 * most one line (one voice); sounds and on-screen words go with the moment they follow. Every section keeps its
 * seconds: a line gets the time it takes to say, and the rest goes to the shots with the most to show.
 */
export function scenesFromDoc(doc: ScriptDoc, sounds: Map<string, unknown[]>, maxScenes = MAX_SHOTS, people?: Set<string>, alive?: Set<string>, exact = false): DerivedScene[] {
  let target = SHOT_SEC;
  let out = cut(doc, sounds, target, people, alive, exact);
  // a long reel with many moments: longer shots before any are merged
  while (out.length > maxScenes && target < 12) { target += 1; out = cut(doc, sounds, target, people, alive, exact); }
  // still too many: neighbours without words share one first, then two lines of the same voice
  while (out.length > maxScenes) {
    let best = -1;
    for (let i = 0; i < out.length - 1 && best < 0; i++) if (!out[i].voiceover || !out[i + 1].voiceover) best = i;
    for (let i = 0; i < out.length - 1 && best < 0; i++) if (out[i].speaker === out[i + 1].speaker && out[i].narrated === out[i + 1].narrated) best = i;
    if (best < 0) best = out.reduce((m, _, i, l) => (i < l.length - 1 && l[i].durationSec + l[i + 1].durationSec < l[m].durationSec + l[m + 1].durationSec ? i : m), 0);
    const a = out[best], b = out[best + 1];
    const said = a.voiceover && b.voiceover ? `${a.voiceover} ${b.voiceover}` : a.voiceover || b.voiceover;
    const from = a.voiceover ? a : b;
    out.splice(best, 2, { ...from, headline: a.headline, voiceover: said, durationSec: Math.min(15, a.durationSec + b.durationSec), shot: `${a.shot} ${b.shot}`.slice(0, 600), sounds: [...a.sounds, ...b.sounds].slice(0, 3), onscreen: a.onscreen || b.onscreen, weather: a.weather ?? b.weather, acts: [...a.acts, ...b.acts], reacts: [...a.reacts, ...b.reacts], ...(a.effects || b.effects ? { effects: [...(a.effects ?? []), ...(b.effects ?? [])].slice(0, 4) } : {}), cast: a.cast || b.cast ? [...(from.cast ?? []), ...(from === a ? b : a).cast ?? []].filter((c, i, l) => l.findIndex((x) => x.who === c.who) === i).slice(0, 3) : undefined, ...(a.present || b.present ? { present: [...new Set([...(a.present ?? []), ...(b.present ?? [])])] } : {}), props: a.props || b.props ? [...(a.props ?? []), ...(b.props ?? [])].filter((p, i, l) => l.findIndex((x) => x.thing === p.thing) === i).slice(0, 3) : undefined });
  }
  return out;
}

type Moment = { kind: "visual" | "action" | "line"; text: string; item: DocItem; sfx: DocItem[]; text2: string[]; reacts: DocItem[] };

function cut(doc: ScriptDoc, sounds: Map<string, unknown[]>, target: number, people?: Set<string>, alive?: Set<string>, exact = false): DerivedScene[] {
  // the last face the script gave each person: a listener keeps theirs until they speak again
  const faces = new Map<string, string>(), visible = seenAt(doc, exact);
  const out: DerivedScene[] = [], wps = wpsOf(doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line").map((i) => i.text)).join(" "));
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
    const orphan: { sfx: DocItem[]; text: string[]; reacts: DocItem[] } = { sfx: [], text: [], reacts: [] };
    for (const it of s.items) {
      // a reaction belongs to the moment it answers: it is shown with it, never as a shot of its own
      if (it.kind === "react") { (moments[moments.length - 1]?.reacts ?? orphan.reacts).push(it); continue; }
      if (it.kind === "sfx" || it.kind === "text") {
        const last = moments[moments.length - 1];
        if (it.kind === "sfx") (last ? last.sfx : orphan.sfx).push(it); else (last ? last.text2 : orphan.text).push(it.text);
        continue;
      }
      if (it.kind === "line") { moments.push({ kind: "line", text: it.text, item: it, sfx: [], text2: [], reacts: [] }); continue; }
      // a camera note ("Wide shot from below.") is not a moment of its own: it goes with the sentence after it
      const parts = sentences(it.text).reduce<string[]>((a, x) => { const l = a.length - 1; if (l >= 0 && (countWords(a[l]) <= 4 || /\b(?:shot|camera|angle|cut to|close[- ]?up)\b|শট|ক্যামেরা/i.test(a[l]) && countWords(a[l]) <= 8)) a[l] = `${a[l]} ${x}`; else a.push(x); return a; }, []);
      for (const p of parts) moments.push({ kind: it.kind === "visual" ? "visual" : "action", text: p, item: it, sfx: [], text2: [], reacts: [] });
    }
    if (!moments.length) moments.push({ kind: "visual", text: s.name, item: { kind: "visual", text: s.name, who: "", how: "", sound: "" }, sfx: [], text2: [], reacts: [] });
    moments[0].sfx.unshift(...orphan.sfx); moments[0].text2.unshift(...orphan.text); moments[0].reacts.unshift(...orphan.reacts);
    const talkOf = (m: Moment) => (m.kind === "line" ? countWords(m.text) / wps + 0.5 : 0);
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
      const reacts = g.flatMap((m) => m.reacts);
      const seen = [...g.filter((m) => m.kind !== "line").map((m) => m.text), ...reacts.map((x) => x.text)];
      // one action item can be several sentences, each a moment: it is one act, in the shot its first sentence is in
      const acts = [...new Set(g.filter((m) => m.kind === "action").map((m) => m.item))].filter((it) => it.who && it.do && moments.find((m) => m.item === it) === g.find((m) => m.item === it));
      if (said?.mood && said.who) faces.set(said.who, FACE[said.mood] ?? said.mood);
      // who is in the picture: whoever speaks and does something here, then whom the picture says is there
      const seenBy = s.items.slice(0, Math.max(0, s.items.indexOf(g[0].item)) + 1).filter((i) => i.kind === "visual" && i.present).at(-1)?.present ?? s.items.find((i) => i.kind === "visual" && i.present)?.present ?? [];
      // everybody in the picture during this shot; a voice from elsewhere brings nobody into it
      const at = g.map((m) => visible(doc.sections.indexOf(s), s.items.indexOf(m.item))), afar = at.some((x) => x.heard);
      const present = at.some((x) => x.present) ? [...new Set(at.flatMap((x) => x.present ?? []))] : undefined;
      const named = [...new Set([afar ? "" : said?.who ?? "", ...acts.map((x) => x.who ?? ""), ...reacts.map((x) => x.who ?? ""), ...acts.map((x) => x.to ?? ""), ...seenBy.filter((w) => !present || present.includes(w))])];
      const inShot = named.filter((w) => people?.has(w)).slice(0, 3), beasts = named.filter((w) => alive?.has(w)).slice(0, 3);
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
        headline: nameFits && !PLAIN_NAME.test(s.name) ? s.name : headlineFrom(said?.text || firstLine || s.name, 5) || s.name,
        subtext: (withLine ?? seen[0] ?? said?.text ?? setting).slice(0, 200),
        voiceover: said?.text ?? "",
        speaker: said && said.who !== "narrator" ? said.who ?? "" : "",
        narrated: Boolean(said && said.who === "narrator"),
        delivery: said?.how ?? "",
        durationSec: Math.round(Math.min(15, Math.max(2, talk[k] + (spare * weight[k]) / wsum)) * 10) / 10,
        shot: shot.slice(0, 600),
        sounds: sfx.slice(0, 3).map((x, j) => ({ name: (x.sound || x.text).slice(0, 60), at: Math.min(0.85, 0.1 + j * 0.35), layers: (x.sound && (sounds.get(x.sound) || (Object.hasOwn(FIXED_SOUNDS, x.sound) && recipeFromWords(x.sound)))) || recipeFromWords(x.text) })),
        onscreen,
        weather,
        acts: acts.map((x) => ({ who: x.who!, do: x.do as SceneAct["do"], thing: x.thing, to: x.to, text: x.text })),
        reacts: reacts.filter((x) => x.who && x.do).map((x) => ({ who: x.who!, do: x.do as SceneReact["do"], text: x.text })),
        ...(inShot.length ? { cast: inShot.map((who) => ({ who, mood: faces.get(who) ?? "neutral", pose: "idle" })) } : {}),
        ...(present ? { present } : {}),
        ...(g.some((m) => m.item.effect) ? { effects: [...new Set(g.flatMap((m) => (m.item.effect ? [m.item.effect] : [])))].slice(0, 4) } : {}),
        ...(beasts.length ? { props: beasts.map((thing, j) => ({ id: thing, kind: "custom" as const, thing, at: ["right", "left", "center"][j] })) } : {}),
        set: s.place ?? "",
      });
    });
  }
  return out;
}

/** The script as plain text in the user's format (for a rewrite request and for logs). */
export function docText(doc: ScriptDoc): string {
  const ts = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  const label: Record<string, string> = { visual: "Visual", action: "Action", sfx: "SFX", text: "Text on Screen", react: "Reaction" };
  // who does what with what stays on the page the model rewrites from, so a rewrite keeps it
  const did = (i: DocItem) => (i.who && i.do ? ` [${[i.who, i.do, i.thing, i.to ? `to ${i.to}` : ""].filter(Boolean).join(" ")}]` : i.present?.length ? ` [in the picture: ${i.present.join(", ")}]` : "");
  return [
    `Title: ${doc.title}`, doc.format ? `Format: ${doc.format}` : "", "",
    ...doc.sections.flatMap((s) => [`${ts(s.start)} – ${ts(s.end)} | ${s.name}${s.place ? ` | ${s.place}` : ""}`, ...s.items.map((i) => (i.kind === "line" ? `* ${i.who}${i.how || i.mood ? ` (${[i.mood, i.how].filter(Boolean).join("; ")})` : ""}: "${i.text}"` : `* ${label[i.kind]}${did(i)}${i.effect ? ` [effect: ${i.effect}]` : ""}: ${i.text}`)), ""]),
    ...((doc.notes ?? []).length ? ["Production Notes:", ...(doc.notes ?? []).map((n) => `* ${n.label}: ${n.text}`)] : []),
  ].filter((l, i, a) => l || a[i - 1]).join("\n");
}

/** "The farmer digs the soil" is told about the farmer, not said by them: their own name and no "I" or "we" */
export function toldAbout(text: string, name?: string): boolean {
  const l = text.normalize("NFC").toLowerCase(), n = (name ?? "").normalize("NFC").trim().toLowerCase();
  if (n.length < 2 || /(?:^|[^\p{L}\p{M}])(?:i|me|my|mine|we|us|our|আমি|আমার|আমাকে|আমারে|আমায়|আমরা|আমাদের|মোরা|মোর)(?![\p{L}\p{M}])/u.test(l)) return false;
  return new RegExp(`(?:^|[^\\p{L}\\p{M}])${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}${/[a-z]$/.test(n) ? "(?!\\p{L})" : ""}`, "u").test(l);
}

const REPORTS = /(?:বলল|বললো|বললেন|বললাম|বলেছিল|জিজ্ঞেস কর|শুধাল|জবাব দিল|উত্তর দিল|ভাবল|ভাবলাম|চেঁচিয়ে উঠল|চিৎকার কর)|(?<!\p{L})(?:said|asked|told|replied|shouted|whispered|answered|yelled|cried)(?!\p{L})/iu;
const TO_SOMEBODY = /(?<![\p{L}\p{M}])(?:you|your|you're|guys|friends|folks|listen|hey|তুমি|তোমার|তোমরা|তোমাদের|তোমাকে|তুই|তোর|তোরা|আপনি|আপনার|আপনারা|আপনাদের|আপনাকে|বন্ধুরা|ভাইয়েরা|দর্শক|শোনো|শোনেন|শুনুন)(?![\p{L}\p{M}])/iu;
/**
 * A pasted script without names before its lines is a story being told, also when it is told as "I": nobody in the picture
 * says it. Only somebody who talks TO somebody ("You won't believe this, friends") says it out loud. `whole`: the whole script.
 */
export function saidAloud(text: string, whole: string, names: readonly (string | undefined)[]): boolean {
  const n = (x: string) => x.normalize("NFC"); return TO_SOMEBODY.test(n(whole)) && !REPORTS.test(n(whole)) && !names.some((x) => toldAbout(text, x));
}
