import { openAir } from "../studio/mount";
import type { SceneTimeline } from "../../remotion/schema";
import type { Caller, Source } from "../studio/ask";
import { carryOver, type Carried, type Prior } from "./edit";
import { aboutAll } from "./about";
import { align } from "./now";
import { known, play } from "./play";
import { recut } from "./recut";
import { repair } from "./repair";
import { wordsOf } from "./sentences";
import { sentencesOf, sexAge } from "./sentences";
import { castOf } from "./stage/order";
import type { Rec, Told } from "./types";
import { rewriteRecord, writeRecord, type Written } from "./write";
export { carriersOf, filmStory, filmStoryLater, stagedBy, stageStory, stageStoryLater } from "./check/loop";

/** The story of a reel, end to end: text -> record -> reel (types.ts has the picture of it). Nothing here blocks a reel. */
export type Story = { rec: Rec; told: Told; timeline: SceneTimeline; source: Source | "code"; notes: string[] };
const said = (t: SceneTimeline) => t.scenes.map((s) => wordsOf(s.voiceover).join(" ")).filter(Boolean).join(" ");

/** the record stored with a reel, when its words are still the same: an edited reel keeps its cut */
export function keptRecord(t: SceneTimeline): Rec | null {
  const r = t.story as Rec | undefined; if (r?.v !== 1 || /* (next time a model may read it) */ byCode(r) || !r.sentences?.length || r.sentences.some((s) => s.scene >= t.scenes.length)) return null;
  return r.sentences.every((s) => { if (s.from < 0) return true; const w = t.scenes[s.scene].voiceover.trim().split(/\s+/).slice(s.from, s.to + 1).join(" "); return wordsOf(w).join(" ") === wordsOf(s.text).join(" "); }) ? r : null;
}
const namesOf = (t: SceneTimeline): Record<string, string> => Object.fromEntries((t.characters ?? []).map((c) => [c.id, c.name ?? c.id]));
/** Where somebody acts the words, no card with a word or a number hides them; a board that shows something of its own (a chart, steps, a comparison) stays. */
function bare(t: SceneTimeline, rec: Rec): SceneTimeline {
  const cast = new Set(rec.cast.map((c) => c.id)), acts = new Set(rec.beats.flatMap((b) => (b.deeds.some((d) => cast.has(d.who)) ? [rec.sentences[b.s - 1]?.scene] : [])));
  return t.scenes.some((s, i) => s.visual && acts.has(i)) ? { ...t, scenes: t.scenes.map((s, i): typeof s => (acts.has(i) && s.visual && /^(?:text|number)$/.test(s.visual.kind) ? { ...s, visual: null, kpi: null } : s)) } : t;
}
/** the people only the record knows are the man, woman or child it says they are */
function peopled(rec: Rec, t: SceneTimeline): SceneTimeline {
  const had = new Set((t.characters ?? []).map((c) => c.id)), out = castOf(rec, t, play(rec));
  return { ...out, characters: (out.characters ?? []).map((c) => (had.has(c.id) ? c : { ...c, ...sexAge({ id: c.id, name: c.name, what: rec.cast.find((x) => x.id === c.id)?.what }, rec.sentences) })) };
}
/** What got its full name in the record has it in the reel too. A drawing of the other meaning (a blackboard for a surfer's board) goes: it is drawn anew. */
function renamed(t: SceneTimeline, means: Record<string, string> | undefined): SceneTimeline {
  if (!means || !Object.keys(means).length || !t.things?.length) return t;
  return { ...t, things: t.things.flatMap((x) => { const to = means[x.id]; return !to ? [x] : (x.what ?? "").toLowerCase().includes(to.split("-")[0]) ? [{ ...x, id: to }] : []; }) };
}
/** a harbour quay has no walls and no ceiling, whatever the record says */
const outdoors = <T extends { rec: Rec }>(f: T): T => { for (const p of f.rec.places) if (p.in && (openAir(p.what || p.id) || /* (a tree grows in no room) */ p.has.some((h) => /(?:^|-)(?:tree|palm|banyan)$/.test(h) && !/christmas|paper|toy/.test(h)))) p.in = false; return f; };
/** written by the rules alone, without a model */
export const byCode = (r: Rec): boolean => r.by === "rules";
/** The record of this text, its reel cut where the record changes. Without a model the rules write it. The spoken words are the same before and after. */
export async function tellStory(call: Caller | null, t: SceneTimeline, source: string | undefined, kept: Rec | null, until: number): Promise<Story> {
  if (kept && !(kept as Prior).ask) return { rec: kept, told: play(kept), timeline: castOf(kept, t, play(kept)), source: "code", notes: [] };
  const carried = t.story ? carryOver(t, t.story as Prior) : null; if (carried) return again(call, t, carried, until);
  const w = await writeRecord(call, t, sentencesOf(t, source), until), fixed = outdoors(repair(w.rec, [...(t.things ?? []).map((x) => x.id)], namesOf(t))); t = renamed(t, fixed.means); if (w.said) fixed.notes.push(`${align(fixed.rec, w.said).n} states made as they were said`); fixed.rec = aboutAll(known(fixed.rec));
  // (nobody read the story: the words-reader of the studio stages it, in the draft's own scenes; the record is only there to measure with)
  if (byCode(fixed.rec)) return { rec: fixed.rec, told: play(fixed.rec), timeline: t, source: w.source, notes: [...(w.why ? [w.why] : []), ...fixed.notes] };
  const cut = recut(t, fixed.rec), notes = [...(w.why ? [w.why] : []), ...fixed.notes];
  const same = said(t) === said(cut.timeline), timeline = same ? cut.timeline : t, rec = same ? cut.rec : fixed.rec; if (!same) notes.push("the cut would have changed the words: the draft's scenes were kept");
  return { rec, told: play(rec), timeline: bare(peopled(rec, timeline), rec), source: w.source, notes };
}

/** a reel the customer changed: the scenes stay, only the changed sentences are read; one that now tells of two places is cut there */
/** A sentence nobody asked to change stays as the customer saw it: a record that is put right a second time may come out a little different. */
function kept(c: Carried, asked: Rec, rec: Rec): number {
  let n = 0; for (const [i, b] of rec.beats.entries()) { const old = c.rec.beats.find((x) => x.s === b.s), now = asked.beats.find((x) => x.s === b.s); if (!old || c.open.includes(b.s) || JSON.stringify(old) !== JSON.stringify(now) || !rec.places.some((p) => p.id === old.place)) continue; rec.beats[i] = structuredClone(old); n++; } return n;
}
async function again(call: Caller | null, t: SceneTimeline, c: Carried, until: number): Promise<Story> {
  const w: Pick<Written, "rec" | "why" | "said"> & { source: Story["source"] } = c.open.length || c.ask ? await rewriteRecord(call, t, c, until) : { rec: c.rec, source: "code" }, fixed = outdoors(repair(w.rec, (t.things ?? []).map((x) => x.id), namesOf(t))), aligned = w.said ? align(fixed.rec, w.said).n : 0, asIs = kept(c, w.rec, (fixed.rec = aboutAll(fixed.rec))), places = t.scenes.map((_, i) => new Set(fixed.rec.sentences.filter((s) => s.scene === i).map((s) => fixed.rec.beats[s.n - 1]?.place)).size);
  t = renamed(t, fixed.means);
  const cut = places.some((n) => n > 1) ? recut(t, fixed.rec) : { timeline: t, rec: fixed.rec }, fine = said(t) === said(cut.timeline), timeline = fine ? cut.timeline : t, rec = fine ? cut.rec : fixed.rec;
  return { rec, told: play(rec), timeline: bare(peopled(rec, timeline), rec), source: w.source, notes: [`an edited reel: ${c.open.length ? `sentences ${c.open.join(", ")} read again` : c.ask ? "the wish read into it" : "nothing to read again"}`, ...(w.why ? [w.why] : []), ...fixed.notes, ...(aligned ? [`${aligned} states made as they were said`] : []), `${asIs} sentences as they were`] };
}
