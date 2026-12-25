import type { SceneTimeline } from "../../remotion/schema";
import { firstJsonObject } from "../json";
import { slug, type Caller } from "../studio/ask";
import { STAFF } from "../studio/staff";
import { storyPurse } from "../cost";
import { TIME_SCALE } from "../studio/ask";
import { askAgain, patch, type Carried } from "./edit";
import { LOOK_AGAIN, SYSTEM } from "./prompt";
import { byRules } from "./rules";
import { wordsOf } from "./sentences";
import { DO, FEEL, POSE, REL, WORLD, type Beat, type Deed, type DeedPart, type Do, type Feel, type Is, type Pose, type Rec, type Rel, type Sentence, type World } from "./types";

/**
 * The one call that reads the story. A cheap model writes what is seen, sentence by sentence; this file asks, reads the answer
 * leniently and joins the parts of a long script. It never fails: a late or broken answer is asked for once more without
 * thinking, and after that the rules (rules.ts) write a poorer record that is never wrong.
 */
/** One call up to `whole` sentences; a longer script goes out in parts of at most `part` at once. `think`: the first try may think; `again`: each part reads its own record against the script once more. */
export type Plan = { whole: number; part: number; think: boolean; again: boolean };
export const PLAN: Plan = { whole: 14, part: 9, think: false, again: true };
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : v && typeof v === "object" ? [v] : []) as T[];
const s0 = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
/** an id as the record has it: small letters, digits and "-" */
export const rid = (v: unknown) => slug(s0(v), 40);
const POSES: Record<string, Pose> = { standing: "stand", sitting: "sit", lying: "lie", laying: "lie", kneeling: "kneel", squat: "crouch", crouching: "crouch", hanging: "hang", riding: "ride", flying: "fly", swimming: "swim", floating: "float", crawling: "crawl", off: "gone", away: "gone", walk: "stand", run: "stand", lean: "stand" };
const RELS: Record<string, Rel> = { near: "beside", by: "beside", with: "beside", inside: "in", into: "in", onto: "on", atop: "on", below: "under", underneath: "under", over: "above", "in-front-of": "before", front: "before", facing: "before", next: "beside", around: "beside", from: "on", against: "beside" };
/** "sit on sofa" */
export function isOf(v: unknown): Is | undefined {
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; return isOf(`${s0(o.pose)} ${s0(o.rel)} ${s0(o.of)}`); }
  const w = s0(v).toLowerCase().replace(/in front of/, "before").replace(/next to/, "beside").replace(/\b(?:the|a|an)\b/g, " ").split(/\s+/).filter(Boolean); if (!w.length) return undefined;
  const pose = (POSE as readonly string[]).includes(w[0]) ? (w[0] as Pose) : POSES[w[0]] ?? "stand", k = w.findIndex((x, i) => i > 0 && ((REL as readonly string[]).includes(x) || x in RELS)); if (k < 0 || pose === "gone") return { pose };
  const rel = (REL as readonly string[]).includes(w[k]) ? (w[k] as Rel) : RELS[w[k]], of = rid(w.slice(k + 1).join("-")); return of ? { pose, rel, of } : { pose };
}
const DOS: Record<string, Do> = { walk: "go", move: "go", enter: "come", arrive: "come", exit: "leave", chase: "follow", grab: "take", pick: "take", catch_: "catch", grip: "hold", show: "hold", offer: "give", hand: "give", drag: "pull", say: "call", speak: "call", talk: "call", tell: "call", ask: "call", scream: "shout", yell: "shout", cheer: "shout", smile: "laugh", weep: "cry", sleep: "lie", wake: "sit", paddle: "row", fly: "go", land: "stand", spin: "turn", embrace: "hug", kiss: "hug", strike: "hit", knock: "hit", place: "put", lay: "put", set: "put", pour: "work", dig: "work", plant: "work", clean: "wipe", wash: "wipe" };
export function deedOf(d: Record<string, unknown>): Deed | null {
  const who = rid(d.who); if (!who) return null; const raw = s0(d.do).toLowerCase().replace(/[^a-z]/g, ""), known = (DO as readonly string[]).includes(raw), do_: Do = known ? (raw as Do) : DOS[raw] ?? "other";
  const then = d.then && typeof d.then === "object" && !Array.isArray(d.then) ? Object.fromEntries(Object.entries(d.then as Record<string, unknown>).map(([k, v]) => [rid(k), /^\s*(?:in|on|under|beside|at|above|behind|before)\b/i.test(s0(v)) ? s0(v).toLowerCase() : isOf(v) ?? s0(v)] as const).filter(([k, v]) => k && v)) : undefined, end = isOf(d.end);
  const part = /^(?:head|hand|hands|foot|back|mouth)$/.test(s0(d.part)) ? (s0(d.part) as DeedPart) : undefined;
  return { who, do: do_, ...(s0(d.how) ? { how: s0(d.how).slice(0, 90) } : do_ === "other" && raw ? { how: s0(d.do) } : {}), ...(rid(d.to) ? { to: rid(d.to) } : {}), ...(rid(d.with) ? { with: rid(d.with) } : {}), ...(part ? { part } : {}), word: s0(d.word), ...(end ? { end } : {}), ...(then && Object.keys(then).length ? { then } : {}), ...(d.key === true ? { key: true as const } : {}) };
}
const FEELS: Record<string, Feel> = { scared: "afraid", fear: "afraid", surprised: "shock", shocked: "shock", excited: "happy", joy: "happy", glad: "happy", relieved: "happy", nervous: "worried", anxious: "worried", laughing: "laugh", crying: "cry", exhausted: "tired", embarrassed: "shy", hopeful: "happy", determined: "proud" };
const feelOf = (v: unknown): Feel | undefined => { const w = s0(v).toLowerCase(); return (FEEL as readonly string[]).includes(w) ? (w as Feel) : FEELS[w]; };
/** the model's answer as a record; null when there is nothing in it */
export function recordOf(raw: unknown, sentences: Sentence[], /** places that are there already */ known: readonly Rec["places"][number][] = []): Rec | null {
  const o = raw as Record<string, unknown> | null; if (!o || typeof o !== "object") return null; const beats0 = list<Record<string, unknown>>(o.beats); if (!beats0.length) return null;
  const places = list<Record<string, unknown>>(o.places).map((p) => ({ id: rid(p.id), what: s0(p.what) || s0(p.id), in: p.in === true || p.in === "true", ...(s0(p.time) ? { time: s0(p.time).toLowerCase() } : {}), has: (Array.isArray(p.has) ? p.has : []).map(rid).filter(Boolean) })).filter((p) => p.id);
  for (const k of known) if (!places.some((p) => p.id === k.id)) places.push({ ...k });
  if (!places.length) places.push({ id: "place", what: "a plain place", in: false, has: [] });
  const cast = list<Record<string, unknown>>(o.cast).map((c) => ({ id: rid(c.id), what: s0(c.what), ...(Number(c.n) > 1 ? { n: Math.round(Number(c.n)) } : {}) })).filter((c) => c.id);
  const start: Rec["start"] = {}, things: Rec["things"] = {};
  if (o.start && !Array.isArray(o.start) && typeof o.start === "object") for (const [k, v] of Object.entries(o.start)) { const i = isOf(v); if (rid(k) && i) start[rid(k)] = i; }
  for (const x of Array.isArray(o.start) ? list<Record<string, unknown>>(o.start) : []) { const i = isOf(x.is); if (rid(x.who) && i) start[rid(x.who)] = i; }
  for (const x of list<Record<string, unknown>>(o.things)) if (rid(x.id)) things[rid(x.id)] = s0(x.is).toLowerCase() || "in place";
  let place = places[0].id; const byS = new Map<number, Beat>();
  for (const b of beats0) {
    const s = Math.round(Number(b.s)); if (!sentences[s - 1]) continue; const p = rid(b.place); if (places.some((x) => x.id === p)) place = p;
    const feel = b.feel && typeof b.feel === "object" && !Array.isArray(b.feel) ? Object.fromEntries(Object.entries(b.feel).map(([k, v]) => [rid(k), feelOf(v)] as const).filter((x): x is [string, Feel] => !!x[0] && !!x[1])) : {};
    const world = list<Record<string, unknown>>(b.world).map((w) => ({ what: s0(w.what).toLowerCase() as World, ...(s0(w.how) ? { how: s0(w.how).toLowerCase() } : {}), ...(s0(w.word) ? { word: s0(w.word) } : {}) })).filter((w) => (WORLD as readonly string[]).includes(w.what));
    const beat: Beat = { s, place, ...(s0(b.time) ? { time: s0(b.time).toLowerCase() } : {}), deeds: list<Record<string, unknown>>(b.deeds).map(deedOf).filter((d): d is Deed => !!d), ...(Object.keys(feel).length ? { feel } : {}), ...(world.length ? { world } : {}) }, had = byS.get(s);
    if (had) { had.deeds.push(...beat.deeds); Object.assign(had, { feel: { ...had.feel, ...beat.feel }, ...(beat.world ? { world: [...(had.world ?? []), ...beat.world] } : {}) }); } else byS.set(s, beat);
  }
  return byS.size ? { v: 1, by: "ai", sentences, places, cast, start, things, beats: [...byS.values()].sort((a, b) => a.s - b.s) } : null;
}
/** Said twice, before and behind the script: a model whose thinking cannot be switched off (some routes, the local proxy) then leaves it: 1,000 tokens and 6 to 13 s for nine sentences instead of 9,000 and 40 s, measured */
const DIRECT = '\n\nAnswer directly. Do not reason, plan or draft before the answer: the first character you produce is "{".', ATONCE = 'Write the record. JSON only. Do not think first. Your very first character is "{".';
/** the user message: who there is, then the script, numbered */
export function askFor(t: SceneTimeline, sentences: Sentence[], part?: { from: number; to: number }, think = true): string {
  const p = t.production, sheet = new Map((p?.cast ?? []).map((c) => [c.id, c.role])), people = (t.characters ?? []).map((c) => `${c.id} (${[c.name && c.name.toLowerCase() !== c.id ? c.name : "", `${c.age ?? "adult"} ${c.gender === "female" ? "woman" : "man"}`.replace("child woman", "girl").replace("child man", "boy"), sheet.get(c.id) ?? ""].filter(Boolean).join(", ")})`), things = (t.things ?? []).map((x) => `${x.id} (${(x.what ?? "").slice(0, 60)})`);
  const lines = sentences.map((s) => `${s.n}. [${s.says ? `${s.says} says` : s.picture ? "picture" : "narrator"}] ${s.text}${s.seen ? `\n   (in the picture meanwhile: ${s.seen.replace(/\s+/g, " ")})` : ""}`);
  return [people.length ? `Cast (use these ids): ${people.join(", ")}` : 'FORMAT: explainer. Nobody is cast yet: cast one person, id "me", an ordinary viewer, who ACTS every sentence with body and real things (rule 8). No beat without a deed of "me"; things never do deeds by themselves.', ...(things.length ? [`Things already drawn (use these ids): ${things.join(", ")}`] : []), ...lines, ...(sentences.some((s) => s.seen) ? ['What stands behind "in the picture meanwhile" is not spoken: it happens while that sentence is said. Write it as deeds of that sentence, "word" = the word of the sentence they fit best.'] : []), ...(part ? [`Write beats ONLY for sentences ${part.from} to ${part.to}. "start" and "things" say how everybody and everything is just before sentence ${part.from}.`] : []), think ? "Write the record. JSON only." : ATONCE].join("\n");
}
const SHORT = 2000, LOOK = 1500;
async function once(call: Caller, user: string, think: boolean, sentences: Sentence[], until: number, purse: ReturnType<typeof storyPurse>, known?: Rec["places"], /** what was answered before, for a second look at it */ had?: string): Promise<{ rec: Rec; text: string }> {
  const most = think ? STAFF.story.maxTokens : had ? LOOK : SHORT; if (!purse.may((SYSTEM.length + user.length + (had?.length ?? 0) * 1.4) / 3.4, most)) throw new Error("the record has cost its share");
  const ms = Math.min((think ? STAFF.story.timeoutMs : 12_000) * TIME_SCALE, until - Date.now()); if (ms < 2500) throw new Error("no time left");
  const ac = new AbortController(); let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const text = await Promise.race([call("story", { messages: [{ role: "system", content: think ? SYSTEM : SYSTEM + DIRECT }, { role: "user", content: user }, ...(had ? [{ role: "assistant" as const, content: had }, { role: "user" as const, content: LOOK_AGAIN }] : [])], temperature: STAFF.story.temperature, maxTokens: most, timeoutMs: ms, ...(think ? {} : { think: false as const }), signal: ac.signal }), new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error(`no answer in ${Math.round(ms / 1000)} s`)), ms + 250); })]);
    if (!think) purse.back(most - text.length / 2.5); const raw = firstJsonObject(text) as Record<string, unknown> | null, rec = recordOf(raw, sentences, known); if (!rec && !(had && raw)) throw new Error("no record in the answer"); return { rec: rec ?? recordOf({ ...raw, beats: [{ s: 1 }] }, sentences, known)!, text, ...(rec ? {} : { none: true }) };
  } finally { clearTimeout(timer); ac.abort(); }
}
const wordsIn = (v: string) => v.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => [...w].length > 3);
/** how alike two places are: words of their names and descriptions that begin alike ("roof", "rooftops") */
const alike = (p: Rec["places"][number], q: Rec["places"][number]): number => { const hit = (x: string[], y: string[]) => x.filter((w) => y.some((v) => v.startsWith(w) || w.startsWith(v))).length, n = hit(wordsIn(p.id), wordsIn(q.id)); return p.in !== q.in ? 0 : n * 3 + hit(wordsIn(p.what), wordsIn(q.what)); };
/** The later part in the first one's words: the halves are written apart, and the same roof has two names in them. A place that is another one keeps its own. */
function sameNames(a: Rec, b: Rec): Rec {
  const to = new Map<string, string>(), used = new Set<string>(); for (const p of b.places) { if (a.places.some((q) => q.id === p.id)) { used.add(p.id); continue; } const best = a.places.filter((q) => !used.has(q.id) && !b.places.some((x) => x.id === q.id)).map((q) => ({ q, n: alike(p, q) })).sort((x, y) => y.n - x.n)[0]; if (best && best.n >= 2) { to.set(p.id, best.q.id); used.add(best.q.id); } }
  if (!to.size) return b; const id = (v: string) => to.get(v) ?? v, is = <T extends Is | string>(v: T): T => (typeof v === "object" && v.of !== undefined && to.has(v.of) ? { ...v, of: id(v.of) } : v);
  return { ...b, places: b.places.map((p) => ({ ...p, id: id(p.id) })), start: Object.fromEntries(Object.entries(b.start).map(([w, v]) => [w, is(v)])), beats: b.beats.map((x) => ({ ...x, place: id(x.place), deeds: x.deeds.map((d) => ({ ...d, ...(d.to !== undefined ? { to: id(d.to) } : {}), ...(d.end ? { end: is(d.end) } : {}), ...(d.then ? { then: Object.fromEntries(Object.entries(d.then).map(([w, v]) => [w, is(v)])) } : {}) })) })) };
}
/** two parts of one story: the first is right about people, the second about things the first never named */
function join(a: Rec, b0: Rec): Rec {
  const b = sameNames(a, b0), places = [...a.places]; for (const p of b.places) { const had = places.find((q) => q.id === p.id); if (had) had.has = [...new Set([...had.has, ...p.has])]; else places.push(p); }
  return { ...a, places, cast: [...a.cast, ...b.cast.filter((c) => !a.cast.some((x) => x.id === c.id))], start: { ...Object.fromEntries(Object.entries(b.start).filter(([k]) => !a.cast.some((x) => x.id === k))), ...a.start }, things: { ...b.things, ...a.things }, beats: [...a.beats, ...b.beats.filter((x) => !a.beats.some((y) => y.s === x.s))].sort((x, y) => x.s - y.s) };
}
/** the record after the second look: a beat written again replaces its old one unless it forgot what the first had in it */
function second(a: Rec, b: Rec): Rec {
  // (a corrected beat that names no place reads as the first one: it stays where it was)
  const beats = a.beats.map((x) => { const y0 = b.beats.find((q) => q.s === x.s && q.deeds.length + Object.keys(q.feel ?? {}).length + (q.world?.length ?? 0) > 0); if (!y0) return x; const y = { ...y0, place: y0.place === a.places[0]?.id ? x.place : y0.place }; const lost = x.deeds.filter((d) => d.key && !y.deeds.some((q) => q.who === d.who || q.do === d.do)); return { ...y, deeds: [...y.deeds, ...lost], ...(y.feel || x.feel ? { feel: { ...x.feel, ...y.feel } } : {}), ...(y.world ?? x.world ? { world: y.world ?? x.world } : {}) }; });
  for (const y of b.beats) if (!beats.some((x) => x.s === y.s) && y.deeds.length) beats.push(y);
  return { ...a, places: [...a.places, ...b.places.filter((p) => !a.places.some((q) => q.id === p.id) && beats.some((x) => x.place === p.id))], cast: [...a.cast, ...b.cast.filter((c) => !a.cast.some((x) => x.id === c.id))], start: { ...a.start, ...b.start }, things: { ...a.things, ...b.things }, beats: beats.sort((x, y) => x.s - y.s) };
}
/** An explainer is acted, whoever wrote it: a scene in which nobody does anything gets what the rules read in its sentences, and somebody who thinks it over where they read nothing */
export function acted(rec: Rec, t: SceneTimeline, sentences: Sentence[]): Rec {
  if (t.characters?.length) return rec;
  const me = rec.cast.find((c) => !c.living)?.id ?? "me", cast = rec.cast.some((c) => c.id === me) ? rec.cast : [...rec.cast, { id: me, what: "an ordinary viewer" }], by = rec.by === "rules" ? rec : byRules(t, sentences), things = { ...rec.things }; let is: Is = rec.start[me] ?? { pose: "stand" };
  const does = (b?: Beat) => !!b?.deeds.some((d) => d.who === me), beats = rec.beats.map((b): Beat => {
    if (does(b)) { is = b.deeds.filter((d) => d.who === me && d.end).pop()?.end ?? is; return b; }
    const read = (by.beats.find((x) => x.s === b.s)?.deeds ?? []).filter((d) => d.who === "me"), scene = sentences[b.s - 1]?.scene, first = rec.beats.find((x) => sentences[x.s - 1]?.scene === scene) === b;
    for (const d of read) if (d.with && !things[d.with]) things[d.with] = "in place";
    if (read.length) { is = read[read.length - 1].end ?? is; return { ...b, deeds: [...b.deeds.map((d) => ({ ...d, key: undefined })), ...read.map((d) => ({ ...d, who: me }))] }; }
    if (!first || rec.beats.some((x) => sentences[x.s - 1]?.scene === scene && does(x))) return b;
    return { ...b, deeds: [...b.deeds, { who: me, do: is.pose === "lie" ? "turn" : "look", word: wordsOf(sentences[b.s - 1].text)[0] ?? "", end: is.pose === "gone" ? { pose: "stand" } : is, made: true }] };
  });
  return { ...rec, cast, things, start: { ...rec.start, [me]: rec.start[me] ?? { pose: "stand" } }, beats };
}
export type Written = { rec: Rec; source: "ai" | "retry" | "fallback"; seconds: number; why?: string };
export async function writeRecord(call: Caller | null, t: SceneTimeline, sentences: Sentence[], until = Infinity, plan: Plan = PLAN): Promise<Written> {
  const t0 = Date.now(), done = (rec: Rec, source: Written["source"], why?: string): Written => { const seconds = Math.round((Date.now() - t0) / 100) / 10; call?.report?.({ name: "story", role: "story", source, seconds, calls: source === "ai" ? 1 : 2, ...(why ? { why } : {}) }); return { rec: acted(rec, t, sentences), source, seconds, ...(why ? { why } : {}) }; };
  if (!call || !sentences.length) return done(byRules(t, sentences), "fallback", "no AI provider");
  const n = sentences.length, whys: string[] = [], purse = storyPurse(), k = n <= plan.whole ? 1 : Math.ceil(n / plan.part), size = Math.ceil(n / k), parts = Array.from({ length: k }, (_, i) => ({ from: i * size + 1, to: Math.min(n, (i + 1) * size) })); let missed = 0, rules: Rec | undefined;
  const got = await Promise.all(parts.map(async (p) => {
    const mine = (r: Rec): Rec => ({ ...r, beats: r.beats.filter((b) => b.s >= p.from && b.s <= p.to) });
    for (let i = 0; i < 3; i++) try {
      const think = plan.think && !i, user = askFor(t, sentences, k > 1 ? p : undefined, think), a = await once(call, user, think, sentences, until, purse), first = mine(a.rec); if (!first.beats.length) throw new Error("no beats of its own"); if (!plan.again) return first;
      try { return second(first, mine((await once(call, user, false, sentences, until, purse, first.places, a.text)).rec)); } catch (e) { console.info(`[story] no second look: ${e instanceof Error ? e.message : e}`); return first; }
    } catch (e) { whys.push(e instanceof Error ? e.message : String(e)); }
    missed++; rules ??= byRules(t, sentences); return mine(rules);
  }));
  // a part the rules had to write plays where the model has those scenes, not in a second set of the same place
  if (rules && missed < k) { const theirs = new Map<string, string>(), of = new Map(rules.beats.map((b) => [b.s, b.place])), ai = got.filter((g) => g.by !== "rules"); for (const g of ai) for (const b of g.beats) { const r = of.get(b.s); if (r && !theirs.has(r)) theirs.set(r, b.place); } got.forEach((g, i) => { if (g.by === "rules") got[i] = { ...g, places: g.places.filter((p) => g.beats.some((b) => b.place === p.id) && !theirs.has(p.id)), beats: g.beats.map((b) => ({ ...b, place: theirs.get(b.place) ?? b.place })) }; }); got.sort((a, b) => Number(a.by === "rules") - Number(b.by === "rules")); }
  const rec = got.reduce(join); return missed === k ? done(rec, "fallback", whys.join("; ")) : done({ ...rec, by: missed ? "mixed" : "ai" }, whys.length ? "retry" : "ai", whys.join("; ") || undefined);
}

/** Only what the customer changed is read again; when nobody answers, a changed line is written by the rules and a wish stays unheard. */
export async function rewriteRecord(call: Caller | null, t: SceneTimeline, c: Carried, until = Infinity): Promise<Written> {
  const t0 = Date.now(), whys: string[] = [], purse = storyPurse(), { sentences } = c.rec, user = `${askFor(t, sentences, undefined, false).replace(/\n[^\n]*$/, "")}\n${askAgain(c)}\n${ATONCE}`;
  const done = (rec: Rec, source: Written["source"]): Written => { const seconds = Math.round((Date.now() - t0) / 100) / 10, why = whys.join("; "); call?.report?.({ name: "story", role: "story", source, seconds, calls: whys.length + 1, ...(why ? { why } : {}) }); return { rec, source, seconds, ...(why ? { why } : {}) }; };
  if (call) for (let i = 0; i < 2; i++) try { return done(patch(c.rec, (await once(call, user, false, sentences, until, purse, c.rec.places)).rec, c.open), i ? "retry" : "ai"); } catch (e) { whys.push(e instanceof Error ? e.message : String(e)); } else whys.push("no AI provider");
  return done(c.open.length ? { ...patch(c.rec, byRules(t, sentences), c.open), by: "mixed" } : c.rec, "fallback");
}
