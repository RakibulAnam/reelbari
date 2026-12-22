import "server-only";
import { HttpError } from "../auth";
import { AnalysisSchema, settlePlan, type Analysis } from "../director/analysis";
import { nameSections, repairDoc } from "../director/scriptdoc";
import { recipeFromWords, FIXED_SOUNDS } from "../director/soundwords";
import type { Mode } from "../director/plan";
import { checkHarm } from "../guard";
import { timelineFromDoc } from "../llm";
import { applySafety } from "../safety";
import { hash32 } from "../../remotion/stage/seed";
import { ThingSchema, type SceneTimeline, type TemplateId, type Thing } from "../../remotion/schema";
import { stockDocRaw, tidyStock, type StockCharacter, type StockScript } from "./format";

/** The stage's own place for each kind the scripts use; the script's kind stays in the detail, where the set team reads it. */
const STAGE_PLACE: Record<string, string> = { gym: "stage", hospital: "office", classroom: "classroom", office: "office", restaurant: "shop", kitchen: "home", bedroom: "home", living: "home", rooftop: "rooftop", river: "ghat", field: "field", market: "market", street: "street", shop: "shop", village: "village", park: "park", other: "stage" };
const TONE: Record<string, string> = { comic: "funny, played straight", tense: "tense, held back", sad: "quiet and sad", warm: "warm", heroic: "brave, driving", spooky: "quiet, uneasy", romantic: "tender", cinematic: "big, serious" };
const SKIN = ["#c98a5e", "#e0b28a", "#a8724a", "#d9a273", "#b97f55", "#e8bf98"], TOP = ["#e2453c", "#2f8a5a", "#f2b430", "#3f6fb5", "#8a4fb0", "#1fa3a3"], BOTTOM = ["#2a3a7a", "#4a4038", "#2f4a3c", "#5a3550", "#33363f", "#6a5a3a"];

/** the clothes as the script says them; the colours, which it does not say, differ within a story and from story to story */
const person = (s: StockScript, c: StockCharacter, i: number) => {
  const h = hash32(s.id), at = (list: readonly string[]) => list[(h + i) % list.length];
  return {
    id: c.id, name: c.name, gender: c.gender, age: c.age, hair: c.hair, top: c.top, bottom: c.bottom, extras: c.extras ?? [], voice: c.voice ?? "",
    skin: SKIN[(h + i * 5) % SKIN.length], topColor: at(TOP), bottomColor: at(BOTTOM), hairColor: c.age === "old" || c.hair === "grey" ? "#c8c4bc" : c.hair === "hijab" || c.hair === "turban" || c.hair === "cap" ? TOP[(h + i + 3) % TOP.length] : "#1f1612",
    build: (["average", "slim", "average", "stout"] as const)[(h + i) % 4],
  };
};

/** What the analysis would have said, read straight off the script: nothing here is guessed by a model. */
function reportOf(s: StockScript, template: TemplateId): Analysis {
  const people = s.characters.filter((c) => c.kind !== "creature"), creatures = s.characters.filter((c) => c.kind === "creature");
  const lines = s.sections.flatMap((x) => x.items.filter((i) => i.kind === "line"));
  const things: Thing[] = [
    ...creatures.map((c) => ThingSchema.parse({ id: c.id, what: (c.look ?? c.name).slice(0, 120), look: c.look, height: c.age === "child" ? 0.6 : 0.9, motion: "walk", voice: c.voice || "a clear character voice", parts: [] })),
    // drawn when the reel is made, as in a live draft: from the prop library when it has them, else by the designer.
    // (The library is not loaded here: it brings React's client side, which an API route does not have.)
    ...(s.props ?? []).map((p) => ThingSchema.parse({ id: p.id, what: p.what, motion: "still", parts: [] })),
  ];
  const used = [...new Set(s.sections.flatMap((x) => x.items.filter((i) => i.kind === "sfx").map((i) => i.text ?? "")))];
  const narrated = lines.some((l) => l.who === "narrator"), h = hash32(s.id);
  const a = AnalysisSchema.parse({
    usable: true, question: "", title: s.title,
    plan: { mode: s.mode, why: "a ready script", narrator: narrated, speakers: [...new Set(lines.map((l) => l.who).filter((w) => w !== "narrator"))] },
    room: { engine: "none", premise: s.logline, twist: lines.at(-1)?.text ?? "" },
    production: {
      understood: s.logline, input: "idea", keepWords: false, genre: s.genres, tone: TONE[s.music] ?? "", logline: s.logline, format: "story", people: "cast", beats: s.sections.map((x) => x.name), ending: lines.at(-1)?.text ?? "",
      cast: s.characters.map((c) => ({ id: c.id, role: (c.trait ?? "").slice(0, 80), personality: c.trait ?? "", delivery: c.voice ?? "" })),
      places: s.places.map((p) => ({ name: p.kind, look: `${p.detail ?? ""} (${p.time})` })), music: s.music,
      narrator: narrated ? { gender: h % 2 ? "female" : "male", voice: "a calm Bangladeshi storyteller, plain and warm" } : null,
    },
    characters: people.map((c, i) => person(s, c, i)),
    things: things,
    sets: s.places.map((p) => ({ name: p.id, kind: STAGE_PLACE[p.kind] ?? "stage", time: p.time === "evening" ? "golden" : p.time, detail: `${p.kind}: ${p.detail ?? ""}`.slice(0, 120) })),
    sounds: used.map((name) => ({ name: FIXED_SOUNDS[name as keyof typeof FIXED_SOUNDS] ?? name, layers: recipeFromWords(name) })),
  });
  return settlePlan(a, s.logline, s.seconds, template, s.mode as Mode, "idea");
}

/**
 * A ready script as a draft: its cast, clothes, objects, places, sections, faces and sounds go straight into the
 * timeline, with no analysis and no writer. The safety checks run on it as on any other script (and again on the
 * finished reel). `voiceId`: the narrator's fallback voice, by the gender the report chose.
 */
export function fromStock(raw: StockScript, template: TemplateId, narrator: (gender: "male" | "female") => string): SceneTimeline {
  const s = tidyStock(raw);
  const harm = checkHarm([s.title, s.logline, ...s.sections.flatMap((x) => x.items.map((i) => i.text ?? ""))].join(" "));
  if (!harm.ok) throw new HttpError(422, harm.reason);
  const analysis = reportOf(s, template);
  const { doc } = repairDoc(stockDocRaw(s), s.seconds, s.characters.map((c) => ({ id: c.id, name: c.name })));
  nameSections(doc, "bn");
  const made = timelineFromDoc(doc, analysis, { topic: s.logline, template, aspectRatio: "9:16", language: "bn", voiceProvider: "edge", voiceId: narrator(analysis.production.narrator?.gender === "male" ? "male" : "female"), targetSeconds: s.seconds });
  const safe = applySafety({ ...made, writer: "ai" });
  if (!safe.ok) console.warn(`[stock] ${s.id}: safety notes: ${safe.notes.join(" | ").slice(0, 300)}`);
  return safe.timeline;
}
