import type { SceneTimeline } from "../../remotion/schema";
import { firstJsonObject } from "../json";
import { slug, type Caller } from "../studio/ask";
import { almost, arrived, share } from "./partial";
import { STAFF } from "../studio/staff";
import { storyPurse } from "../cost";
import { TIME_SCALE } from "../studio/ask";
import { askAgain, patch, type Carried } from "./edit";
import { mend, planOf, recordNow, tidy, type Said } from "./now";
import { LOOK, SYSTEM } from "./prompt";
import { afterOf, moveOf } from "./move";
import { rename } from "./repair";
import { byRules } from "./rules";
import { animalSaid, toViewer, wordsOf } from "./sentences";
import { DO, FEEL, POSE, REL, WORLD, type Beat, type Deed, type DeedPart, type Do, type Feel, type Is, type Pose, type Rec, type Rel, type Sentence, type World } from "./types";

/**
 * The one call that reads the story. A cheap model writes what is seen, sentence by sentence; this file asks, reads the answer
 * leniently and joins the parts of a long script. It never fails: a late or broken answer is asked for once more without
 * thinking, and after that the rules (rules.ts) write a poorer record that is never wrong.
 */
/** One call up to `whole` sentences; a longer script goes out in parts of at most `part` at once. `think`: the first try may think; `again`: a small second look at what each part wrote. */
export type Plan = { whole: number; part: number; think: boolean; again: boolean };
export const PLAN: Plan = { whole: 14, part: 9, think: false, again: false };
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : v && typeof v === "object" ? [v] : []) as T[];
const s0 = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
/** an id as the record has it: small letters, digits and "-" */
export const rid = (v: unknown) => slug(s0(v), 40);
const POSES: Record<string, Pose> = { standing: "stand", sitting: "sit", lying: "lie", laying: "lie", kneeling: "kneel", squat: "crouch", crouching: "crouch", hanging: "hang", riding: "ride", flying: "fly", swimming: "swim", floating: "float", crawling: "crawl", off: "gone", away: "gone", walk: "stand", run: "stand", lean: "stand" };
const RELS: Record<string, Rel> = { near: "beside", by: "beside", with: "beside", inside: "in", into: "in", onto: "on", atop: "on", below: "under", underneath: "under", over: "above", "in-front-of": "before", front: "before", facing: "before", next: "beside", around: "beside", from: "on", against: "beside" };
/** "sit on sofa" */
export function isOf(v: unknown): Is | undefined {
  if (v && typeof v === "object") { const o = v as Record<string, unknown>; return isOf(`${s0(o.pose)} ${s0(o.rel)} ${s0(o.of)}`); }
  const w = s0(v).toLowerCase().replace(/\b(?:apart|away|far) from\b.*$/, "").replace(/in front of/g, "before").replace(/\bnext to\b/g, "beside").replace(/\bon top of\b/g, "on").replace(/\b(on|in|at)\s+(?:the\s+)?(?:front|back|middle|foot|bottom|other side) of\b/g, "$1").replace(/\b(?:the|a|an|his|her|their)\b/g, " ").split(/\s+/).filter(Boolean); if (!w.length) return undefined;
  const pose = (POSE as readonly string[]).includes(w[0]) ? (w[0] as Pose) : POSES[w[0]] ?? "stand", k = w.findIndex((x, i) => i > 0 && ((REL as readonly string[]).includes(x) || x in RELS)); if (k < 0 || pose === "gone") return { pose };
  // ("sit beside mina on sofa", "lie on floor in hall": one of them is what they are on; where two are told, on and in say more than beside, and the first more than the second)
  const isRel = (x: string) => (REL as readonly string[]).includes(x) || x in RELS && x !== "with" && x !== "by", at = w.flatMap((x, i) => (i === k || i > k + 1 && isRel(x) ? [i] : [])), all = at.map((i, n) => ({ rel: (REL as readonly string[]).includes(w[i]) ? (w[i] as Rel) : RELS[w[i]], of: rid(w.slice(i + 1, at[n + 1] ?? w.length).join("-")) })).filter((x) => x.of), { rel, of } = (pose === "stand" ? undefined : all.find((x) => /^(?:on|in|under)$/.test(x.rel))) ?? all[0] ?? { rel: "on" as Rel, of: "" }; return of ? { pose, rel, of } : { pose };
}
const DOS: Record<string, Do> = { walk: "go", move: "go", enter: "come", arrive: "come", exit: "leave", chase: "follow", grab: "take", pick: "take", catch_: "catch", grip: "hold", show: "hold", offer: "give", hand: "give", drag: "pull", say: "call", speak: "call", talk: "call", tell: "call", ask: "call", scream: "shout", yell: "shout", cheer: "shout", smile: "laugh", weep: "cry", sleep: "lie", wake: "sit", paddle: "row", fly: "go", land: "stand", spin: "turn", embrace: "hug", kiss: "hug", strike: "hit", knock: "hit", place: "put", lay: "put", set: "put", pour: "work", dig: "work", plant: "work", clean: "wipe", wash: "wipe" };
export function deedOf(d: Record<string, unknown>): Deed | null {
  const who = rid(d.who); if (!who) return null; const raw = s0(d.do).toLowerCase().replace(/[^a-z]/g, ""), known = (DO as readonly string[]).includes(raw), do_: Do = known ? (raw as Do) : DOS[raw] ?? "other";
  const then = d.then && typeof d.then === "object" && !Array.isArray(d.then) ? Object.fromEntries(Object.entries(d.then as Record<string, unknown>).map(([k, v]) => [rid(k), /^\s*(?:in|on|under|beside|at|above|behind|before)\b/i.test(s0(v)) ? s0(v).toLowerCase() : isOf(v) ?? s0(v)] as const).filter(([k, v]) => k && v)) : undefined, end = isOf(d.end);
  const part = /^(?:head|hand|hands|foot|back|mouth)$/.test(s0(d.part)) ? (s0(d.part) as DeedPart) : undefined, move = moveOf(d.move), after = afterOf(d.after);
  return { who, do: do_, ...(s0(d.how) ? { how: s0(d.how).slice(0, 90) } : do_ === "other" && raw ? { how: s0(d.do) } : {}), ...(rid(d.to) ? { to: rid(d.to) } : {}), ...(rid(d.with) ? { with: rid(d.with) } : {}), ...(part ? { part } : {}), ...(move ? { move } : {}), ...(after ? { after } : {}), word: s0(d.word), ...(end ? { end } : {}), ...(then && Object.keys(then).length ? { then } : {}), ...(d.key === true ? { key: true as const } : {}) };
}
const FEELS: Record<string, Feel> = { scared: "afraid", fear: "afraid", surprised: "shock", shocked: "shock", excited: "happy", joy: "happy", glad: "happy", relieved: "relief", disgusted: "disgust", ashamed: "shame", guilty: "shame", mischievous: "mischief", sly: "mischief", loving: "love", nervous: "worried", anxious: "worried", laughing: "laugh", crying: "cry", exhausted: "tired", embarrassed: "shy", hopeful: "happy", determined: "proud" };
const feelOf = (v: unknown): Feel | undefined => { const w = s0(v).toLowerCase().split(/[,;@]/)[0].trim(); return (FEEL as readonly string[]).includes(w) ? (w as Feel) : FEELS[w]; };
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
    // ("laugh, afraid@froze": the second one begins at that word)
    const turns = b.feel && typeof b.feel === "object" && !Array.isArray(b.feel) ? Object.entries(b.feel).flatMap(([k, v]) => s0(v).split(/[,;]/).slice(1).flatMap((x) => { const [m, word] = x.split("@").map((q) => q.trim()), f = feelOf(m); return rid(k) && f && word && sentences[s - 1].text.normalize("NFC").includes(word.normalize("NFC")) ? [{ who: rid(k), v: f, word }] : []; })) : [];
    const world = list<Record<string, unknown>>(b.world).map((w) => ({ what: ((x) => (WORLD as readonly string[]).find((k) => k === x) ?? /* ("sky turns dark, clouds gather") */ (WORLD as readonly string[]).find((k) => new RegExp(`\\b${k}`).test(x)) ?? x)(s0(w.what).toLowerCase()) as World, ...(s0(w.how) ? { how: s0(w.how).toLowerCase() } : {}), ...(s0(w.word) ? { word: s0(w.word) } : {}) })).filter((w) => (WORLD as readonly string[]).includes(w.what));
    const beat: Beat = { s, place, ...(s0(b.time) ? { time: s0(b.time).toLowerCase() } : {}), ...(rid(b.about) ? { about: rid(b.about) } : {}), deeds: list<Record<string, unknown>>(b.deeds).map(deedOf).filter((d): d is Deed => !!d), ...(Object.keys(feel).length ? { feel } : {}), ...(turns.length ? { turns } : {}), ...(world.length ? { world } : {}) }, had = byS.get(s);
    if (had) { had.deeds.push(...beat.deeds); Object.assign(had, { feel: { ...had.feel, ...beat.feel }, ...(turns.length ? { turns: [...(had.turns ?? []), ...turns] } : {}), ...(beat.world ? { world: [...(had.world ?? []), ...beat.world] } : {}) }); } else byS.set(s, beat);
  }
  return byS.size ? { v: 1, by: "ai", sentences, places, cast, start, things, beats: [...byS.values()].sort((a, b) => a.s - b.s) } : null;
}
/** Said twice, before and behind the script: a model whose thinking cannot be switched off (some routes, the local proxy) then leaves it: 1,000 tokens and 6 to 13 s for nine sentences instead of 9,000 and 40 s, measured */
const DIRECT = '\n\nAnswer directly. Do not reason, plan or draft before the answer: the first character you produce is "{".', ATONCE = 'Write the record. JSON only. Do not think first. Your very first character is "{".';
/** Nobody has a name in it, and yet it tells what happens: a dog digs, a farmer ploughs, a ball rolls. Whoever it tells of does it, no viewer in their stead */
export const isTale = (t: SceneTimeline, sentences: Sentence[]): boolean => !t.characters?.length && !sentences.some((s) => toViewer(s.text)) && (sentences.length <= 2 || byRules(t, sentences).cast.some((c) => c.id !== "me"));
const TALE = 'Nobody is cast yet: cast exactly those the sentences tell of, people and animals, each with an id of their own ("dog", "farmer", "boy1", "boy2"; several of a kind: one with "n"), and THEY do the deeds, never somebody in their stead. No "me", no viewer, nobody who only looks on. What falls, rolls, flies or lies by itself is a thing: if the sentences tell of things alone, cast nobody and let the things do the deeds.';
/** the user message: who there is, then the script, numbered */
export function askFor(t: SceneTimeline, sentences: Sentence[], part?: { from: number; to: number }, think = true): string {
  const p = t.production, sheet = new Map((p?.cast ?? []).map((c) => [c.id, c.role])), text = sentences.map((s) => s.text).join(" "), people = (t.characters ?? []).map((c) => `${c.id} (${[c.name && c.name.toLowerCase() !== c.id ? c.name : "", animalSaid(text, c.id) ? "an animal" : `${c.age ?? "adult"} ${c.gender === "female" ? "woman" : "man"}`.replace("child woman", "girl").replace("child man", "boy"), sheet.get(c.id) ?? ""].filter(Boolean).join(", ")})`), things = (t.things ?? []).map((x) => `${x.id} (${(x.what ?? "").slice(0, 60)})`);
  const lines = sentences.map((s) => `${s.n}. [${s.says ? `${s.says} says${/* (typed without a break the teller goes on in the same breath) */ sentences[s.n - 2]?.says === s.says ? ", or the narrator goes on: then it happens" : ""}` : s.picture ? "picture" : "narrator"}] ${s.text}${s.seen ? `\n   (in the picture meanwhile: ${s.seen.replace(/\s+/g, " ")})` : ""}`);
  return [people.length ? `Cast (use these ids): ${people.join(", ")}` : isTale(t, sentences) ? TALE : 'Nobody is cast yet. If the script TELLS what somebody, an animal or a thing does or how it lies there, cast them and nobody else, never "me". Only if it explains or advises: cast one person, id "me", an ordinary viewer, who ACTS every sentence with body and real things (rule 5): no beat without a deed of "me", and things never do deeds by themselves.', ...(things.length ? [`Things already drawn (use these ids): ${things.join(", ")}`] : []), ...lines, ...(sentences.some((s) => s.seen) ? ['What stands behind "in the picture meanwhile" is not spoken: it happens while that sentence is said. Write it as deeds of that sentence, "word" = the word of the sentence they fit best.'] : []), ...(part ? [`Write beats ONLY for sentences ${part.from} to ${part.to}. "start" and "things" say how everybody and everything is just before sentence ${part.from}.`] : []), think ? "Write the record. JSON only." : ATONCE].join("\n");
}
const MOST = 3000, MOST_LOOK = 700;
type Ask = { call: Caller; until: number; purse: ReturnType<typeof storyPurse> };
/** one question, within its time and its share of the money */
async function ask({ call, until, purse }: Ask, system: string, user: string, most: number, seconds: number, think = false, more: { onText?: (soFar: string) => void; signal?: AbortSignal; step?: number } = {}): Promise<string> {
  if (!purse.may((system.length + user.length) / 3.4, most)) throw new Error("the record has cost its share");
  const ms = Math.min(seconds * 1000 * TIME_SCALE, until - Date.now()); if (ms < 2500) throw new Error("no time left");
  let soFar = ""; const ac = new AbortController(), stop = () => ac.abort(); more.signal?.addEventListener("abort", stop, { once: true }); let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const text = await Promise.race([call("story", { messages: [{ role: "system", content: system }, { role: "user", content: user }], temperature: STAFF.story.temperature, maxTokens: most, timeoutMs: ms, ...(think ? {} : { think: false as const }), signal: ac.signal, ...(more.onText ? { onText: (x: string) => { soFar = x; if (!ac.signal.aborted) more.onText!(x); } } : {}), ...(more.step ? { step: more.step } : {}) }), new Promise<never>((_, no) => { ac.signal.addEventListener("abort", () => no(new Error("no longer needed")), { once: true }); timer = setTimeout(() => no(new Error(`no answer in ${Math.round(ms / 1000)} s`)), ms + 250); })]);
    soFar = text; return text;
  } finally { if (!think && soFar) purse.back(most - soFar.length / 2.5); clearTimeout(timer); more.signal?.removeEventListener("abort", stop); ac.abort(); }
}
type Raw = Record<string, unknown>;
async function read(a: Ask, user: string, think: boolean): Promise<Raw> {
  const text = await ask(a, think ? SYSTEM : SYSTEM + DIRECT, user, think ? STAFF.story.maxTokens : MOST, think ? STAFF.story.timeoutMs / 1000 : READ, think);
  return rawOf(text);
}
/** an answer as a record: whole, or every sentence of it that can be read */
function rawOf(text: string): Raw {
  let raw: Raw | null = null; try { raw = firstJsonObject(text) as Raw; } catch { /* cut off or broken: what is whole in it is taken */ }
  if (!raw || !Array.isArray(raw.beats) || !raw.beats.length) { const got = arrived(text); raw = got.beats.length ? { ...got.head, beats: got.beats } : null; }
  if (!raw) throw new Error("no record in the answer"); return tidy(raw);
}
/** What one reading of the story may take: the answer by then (READ), with the small second look (LOOKS) behind it. An answer that is late takes the look's time too: a sentence that is there is worth more than one looked at twice. */
const READ = 14, LOOKS = 7, BESIDE = 4;
const nOf = (b: Raw) => Math.round(Number(b.s));
/**
 * The record of `own`, read while it is written. When the pace says that the answer will be late, the sentences it will not reach are
 * asked for beside it, once its places, people and things are there for all to use. When the time is up, whatever is whole counts.
 */
async function readAll(a: Ask, user: string, own: Sentence[], step: number): Promise<{ raw: Raw; lack: Sentence[]; beside: number }> {
  const t0 = Date.now(), sec = 1000 * TIME_SCALE, end = Math.min((READ + LOOKS) * sec, a.until - t0), texts: string[] = [""], quit = new AbortController(); let first = 0, split = false, ended = false, on = 1, finish: () => void = () => undefined; const over = new Promise<void>((r) => { finish = r; }), whys: string[] = [];
  const merged = (): Raw => {
    let main: Raw | null = null; try { main = rawOf(texts[0]); } catch { /* not yet */ }
    const head = main ?? arrived(texts[0]).head ?? {}, beats = [...list<Raw>(main?.beats)], extra: Raw[] = texts.slice(1).flatMap((x) => { try { return [rawOf(x)]; } catch { return []; } });
    for (const x of extra) for (const b of list<Raw>(x.beats)) if (!beats.some((y) => nOf(y) === nOf(b))) beats.push(b);
    const cast = [...list<Raw>(head.cast)]; for (const x of extra) for (const c of list<Raw>(x.cast)) if (!cast.some((y) => rid(y.id) === rid(c.id))) cast.push(c);
    return tidy({ ...head, cast, things: { ...Object.assign({}, ...extra.map((x) => x.things)), ...((head.things ?? {}) as Raw) }, beats: beats.filter((b) => own.some((s) => s.n === nOf(b))).sort((x, y) => nOf(x) - nOf(y)) });
  }, skipped = (raw: Raw) => own.filter((s) => !list<Raw>(raw.beats).some((b) => nOf(b) === s.n)),
    // (an answer that is over and left out a sentence or two found nothing to see in them)
    lacking = (raw: Raw) => { const l = skipped(raw); return ended && l.length <= own.length / 5 ? [] : l; };
  const one = (text: string, k: number, most: number) => ask(a, SYSTEM + DIRECT, text, most, (end - (Date.now() - t0)) / sec, false, { signal: quit.signal, step, onText: (x) => { texts[k] = x; heard(k); } }).then((x) => { texts[k] = x; if (!k) { try { ended = list<Raw>((firstJsonObject(x) as Raw)?.beats).length > 0; } catch { /* cut off or broken */ } if (!list<Raw>(merged().beats).length) whys.push("no record in the answer"); if (lacking(merged()).length) beside(0, 1, 0); } }, (e) => { whys.push(e instanceof Error ? e.message : String(e)); }).finally(() => { if (!--on || !lacking(merged()).length) finish(); });
  /** what the first answer will not reach by then, or has left out, is asked for beside it */
  function beside(by: number, pace: number, wait: number) {
    const got = arrived(texts[0]), left = by - (Date.now() - t0), todo = own.filter((s) => !got.beats.some((b) => nOf(b) === s.n)); if (split || !got.beats.length && !got.head || !todo.length) return; split = true;
    const rest = wait ? share(todo, pace, left, wait, BESIDE).rest : [todo]; if (!rest.length) { split = false; return; }
    for (const g of rest) { const at = texts.push("") - 1; on++; void one(`${user.replace(/\n[^\n]*$/, "")}\nThe record is begun, and other sentences are being written by others: ${got.headText}}\nUse exactly these ids for places, people and things. Write ONLY {"beats":[...]} and only for sentence${g.length > 1 ? "s" : ""} ${g.map((s) => s.n).join(", ")}.\n${ATONCE}`, at, 200 * g.length + 200); }
  }
  function heard(k: number) {
    const now = Date.now(); if (!k && !first) first = now; const got = arrived(texts[k]); if (got.beats.length && !lacking(merged()).length) return finish();
    if (!k && got.head && now - first >= 700) beside(READ * sec * 0.93, texts[0].length / (now - first), first - t0);
  }
  const timer = setTimeout(finish, Math.max(0, end)); void one(user, 0, Math.min(MOST, 800 + 220 * own.length)); await over; clearTimeout(timer); quit.abort();
  // (time is up: a sentence whose deeds are all written is told, though how everybody is after it did not come any more)
  const last = ended ? null : almost(texts[0]), raw = merged(); if (last && own.some((s) => s.n === nOf(last)) && skipped(raw).some((s) => s.n === nOf(last))) raw.beats = [...list<Raw>(raw.beats), last].sort((x, y) => nOf(x) - nOf(y));
  if (!list<Raw>(raw.beats).length) throw new Error(whys[0] ?? `no answer in ${Math.round(end / 1000)} s`); return { raw, lack: lacking(raw), beside: texts.length - 1 };
}
/** the small second look; when it does not answer in time it changes nothing */
async function looked(a: Ask, raw: Raw, sentences: Sentence[], names: Record<string, string>, seconds = LOOKS): Promise<Raw> {
  const p = planOf(raw, sentences, names);
  try { return mend(raw, sentences, await ask(a, LOOK, `${p.text}${p.doubts.length ? `\n\nLook here first:\n${p.doubts.join("\n")}` : ""}\n\nWrite the corrections now, lines only. Do not think first.`, MOST_LOOK, seconds)).o; } catch (e) { console.info(`[story] no second look: ${e instanceof Error ? e.message : e}`); return raw; }
}
const wordsIn = (v: string) => v.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => [...w].length > 3);
/** how alike two places are: words of their names and descriptions that begin alike ("roof", "rooftops") */
const alike = (p: Rec["places"][number], q: Rec["places"][number]): number => { const hit = (x: string[], y: string[]) => x.filter((w) => y.some((v) => v.startsWith(w) || w.startsWith(v))).length, n = hit(wordsIn(p.id), wordsIn(q.id)); return p.in !== q.in ? 0 : n * 3 + hit(wordsIn(p.what), wordsIn(q.what)); };
/** One class is "children" in the first part and "classmates" in the next: somebody only the later part has is the one of the first whose name shares a word, a group also the one that is described alike */
function samePeople(a: Rec, b0: Rec, said: Said): Rec {
  const b = structuredClone(b0), mob = (c: Rec["cast"][number]) => (c.n ?? 1) > 1, shares = (x: string, y: string) => wordsIn(x).some((w) => wordsIn(y).some((v) => v.startsWith(w) || w.startsWith(v)));
  for (const c of b0.cast) { if (a.cast.some((x) => x.id === c.id)) continue; const like = a.cast.filter((x) => mob(x) === mob(c) && !b.cast.some((y) => y.id === x.id) && (shares(x.id, c.id) || mob(c) && shares(`${x.id} ${x.what}`, `${c.id} ${c.what}`))); if (like.length !== 1) continue;
    rename(b, c.id, like[0].id); for (const q of b.beats) { const rows = said[q.s]; if (!rows) continue; if (rows[c.id]) { rows[like[0].id] = rows[c.id]; delete rows[c.id]; } for (const n of Object.values(rows)) if (n.is?.of === c.id) n.is = { ...n.is, of: like[0].id }; } }
  return b;
}
/** The later part in the first one's words: the halves are written apart, and the same roof has two names in them. A place that is another one keeps its own. */
function sameNames(a: Rec, b0: Rec, said: Said): Rec {
  const b = samePeople(a, b0, said);
  const to = new Map<string, string>(), used = new Set<string>(); for (const p of b.places) { if (a.places.some((q) => q.id === p.id)) { used.add(p.id); continue; } const best = a.places.filter((q) => !used.has(q.id) && !b.places.some((x) => x.id === q.id)).map((q) => ({ q, n: alike(p, q) })).sort((x, y) => y.n - x.n)[0]; if (best && best.n >= 2) { to.set(p.id, best.q.id); used.add(best.q.id); } }
  if (!to.size) return b; for (const x of b.beats) for (const n of Object.values(said[x.s] ?? {})) if (n.is?.of && to.has(n.is.of)) n.is = { ...n.is, of: to.get(n.is.of)! };
  const id = (v: string) => to.get(v) ?? v, is = <T extends Is | string>(v: T): T => (typeof v === "object" && v.of !== undefined && to.has(v.of) ? { ...v, of: id(v.of) } : v);
  return { ...b, places: b.places.map((p) => ({ ...p, id: id(p.id) })), start: Object.fromEntries(Object.entries(b.start).map(([w, v]) => [w, is(v)])), beats: b.beats.map((x) => ({ ...x, place: id(x.place), deeds: x.deeds.map((d) => ({ ...d, ...(d.to !== undefined ? { to: id(d.to) } : {}), ...(d.end ? { end: is(d.end) } : {}), ...(d.then ? { then: Object.fromEntries(Object.entries(d.then).map(([w, v]) => [w, is(v)])) } : {}) })) })) };
}
/** two parts of one story: the first is right about people, the second about things the first never named */
function join(a: Rec, b0: Rec, said: Said): Rec {
  const b = sameNames(a, b0, said), places = [...a.places]; for (const p of b.places) { const had = places.find((q) => q.id === p.id); if (had) had.has = [...new Set([...had.has, ...p.has])]; else places.push(p); }
  return { ...a, places, cast: [...a.cast, ...b.cast.filter((c) => !a.cast.some((x) => x.id === c.id))], start: { ...Object.fromEntries(Object.entries(b.start).filter(([k]) => !a.cast.some((x) => x.id === k))), ...a.start }, things: { ...b.things, ...a.things }, beats: [...a.beats, ...b.beats.filter((x) => !a.beats.some((y) => y.s === x.s))].sort((x, y) => x.s - y.s) };
}
/** An explainer is acted, whoever wrote it: a scene in which nobody does anything gets what the rules read in its sentences, and somebody who thinks it over where they read nothing */
export function acted(rec: Rec, t: SceneTimeline, sentences: Sentence[]): Rec {
  if (t.characters?.length || isTale(t, sentences) || /* (it tells of an animal, or of people nobody had cast: they act, and nobody shows it) */ rec.by !== "rules" && !rec.cast.some((c) => c.id === "me") && rec.beats.filter((b) => b.deeds.length).length > rec.beats.length / 2) return rec;
  const does0 = (id: string) => rec.beats.filter((b) => b.deeds.some((d) => d.who === id)).length, me = rec.cast.some((c) => c.id === "me") ? "me" : rec.cast.filter((c) => !c.living && !/child|baby|kid|patient|girl|boy/.test(`${c.id} ${c.what}`)).sort((a, b) => does0(b.id) - does0(a.id))[0]?.id ?? "me", cast = rec.cast.some((c) => c.id === me) ? rec.cast : [...rec.cast, { id: me, what: "an ordinary viewer" }], by = rec.by === "rules" ? rec : byRules(t, sentences), things = { ...rec.things }; let is: Is = rec.start[me] ?? { pose: "stand" };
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
export type Written = { /** how everybody is after each sentence, in the answer's own words (now.ts align) */ said?: Said; rec: Rec; source: "ai" | "retry" | "fallback"; seconds: number; why?: string };
export async function writeRecord(call: Caller | null, t: SceneTimeline, sentences: Sentence[], until = Infinity, plan: Plan = PLAN): Promise<Written> {
  const t0 = Date.now(), done = (rec: Rec, source: Written["source"], why?: string): Written => { const seconds = Math.round((Date.now() - t0) / 100) / 10; call?.report?.({ name: "story", role: "story", source, seconds, calls: source === "ai" ? 1 : 2, ...(why ? { why } : {}) }); return { rec: acted(rec, t, sentences), source, seconds, ...(why ? { why } : {}) }; };
  if (!call || !sentences.length) return done(byRules(t, sentences), "fallback", "no AI provider");
  const n = sentences.length, whys: string[] = [], notes: string[] = [], a: Ask = { call, until, purse: storyPurse() }, said: Said = {}, names = Object.fromEntries((t.characters ?? []).map((c) => [c.id, c.name ?? c.id])), k = n <= plan.whole ? 1 : Math.ceil(n / plan.part), size = Math.ceil(n / k), parts = Array.from({ length: k }, (_, i) => ({ from: i * size + 1, to: Math.min(n, (i + 1) * size) })); let missed = 0, rules: Rec | undefined;
  const only = (r: Rec, of: Sentence[]): Rec => ({ ...r, beats: r.beats.filter((b) => of.some((s) => s.n === b.s)) });
  const got = (await Promise.all(parts.map(async (p): Promise<Rec[]> => {
    const own = sentences.filter((s) => s.n >= p.from && s.n <= p.to), acts = (o: Raw) => list<Raw>(o.beats).filter((b) => list<Raw>(b.deeds).some((d) => rid(d.who) === "me")).length >= 0.6 * own.length;
    for (let i = 0; i < 3; i++) try {
      const at = Date.now(), think = plan.think && !i, user = askFor(t, sentences, k > 1 ? p : undefined, think), whole = think ? { raw: await read(a, user, think), lack: [] as Sentence[], beside: 0 } : await readAll(a, user, own, i); let { raw, lack } = whole; raw.beats = list<Raw>(raw.beats).filter((b) => own.some((s) => s.n === nOf(b))); if (!(raw.beats as Raw[]).length) throw new Error("no beats of its own");
      const spare = () => READ + LOOKS - (Date.now() - at) / 1000 / TIME_SCALE;
      // (an explainer in which nobody does anything is asked for once more)
      if (!t.characters?.length && !isTale(t, sentences) && !acts(raw) && spare() > 9) { const more = await read(a, `${user} "me" does what every sentence says.`, false).catch(() => null); if (more && acts(more)) { raw = { ...more, beats: list<Raw>(more.beats).filter((b) => own.some((s) => s.n === nOf(b))) }; lack = own.filter((s) => !list<Raw>(raw.beats).some((b) => nOf(b) === s.n)); } }
      if (whole.beside) notes.push(`${whole.beside} part${whole.beside > 1 ? "s" : ""} written beside it`); if (lack.length) { whys.push(`sentence ${lack.map((s) => s.n).join(", ")} did not arrive`); missed += lack.length; }
      const has = own.filter((s) => !lack.includes(s)), mineSaid: Said = {}, rec = recordNow(plan.again ? await looked(a, raw, has, names, think ? LOOKS : Math.min(LOOKS, Math.max(0, spare()))) : raw, sentences, [], mineSaid); if (!rec) throw new Error("no record in the answer"); Object.assign(said, mineSaid);
      return [only(rec, has), ...(lack.length ? [only((rules ??= byRules(t, sentences)), lack)] : [])];
    } catch (e) { whys.push(e instanceof Error ? e.message : String(e)); }
    missed += own.length; return [only((rules ??= byRules(t, sentences)), own)];
  }))).flat();
  // a sentence the rules had to write plays where the model has the scene it stands in, not in a second set of the same place
  if (rules && missed < n) { const of = new Map(rules.beats.map((b) => [b.s, b.place])), ai = got.filter((g) => g.by !== "rules").flatMap((g) => g.beats), near = (s: number, place: string) => ai.filter((b) => of.get(b.s) === place).sort((x, y) => Math.abs(x.s - s) - Math.abs(y.s - s) || x.s - y.s)[0]?.place; got.forEach((g, i) => { if (g.by !== "rules") return; const beats = g.beats.map((b) => ({ ...b, place: near(b.s, b.place) ?? b.place })); got[i] = { ...g, places: g.places.filter((p) => beats.some((b) => b.place === p.id)), beats }; }); got.sort((a, b) => Number(a.by === "rules") - Number(b.by === "rules")); }
  const rec = got.reduce((x, y) => join(x, y, said)); return missed === n ? done(rec, "fallback", whys.join("; ")) : { ...done({ ...rec, by: missed ? "mixed" : "ai" }, whys.length ? "retry" : "ai", [...whys, ...notes].join("; ") || undefined), said };
}

/** Only what the customer changed is read again; when nobody answers, a changed line is written by the rules and a wish stays unheard. */
export async function rewriteRecord(call: Caller | null, t: SceneTimeline, c: Carried, until = Infinity): Promise<Written> {
  const t0 = Date.now(), whys: string[] = [], said: Said = {}, { sentences } = c.rec, user = `${askFor(t, sentences, undefined, false).replace(/\n[^\n]*$/, "")}\n${askAgain(c)}\n${ATONCE}`;
  const done = (rec: Rec, source: Written["source"]): Written => { const seconds = Math.round((Date.now() - t0) / 100) / 10, why = whys.join("; "); call?.report?.({ name: "story", role: "story", source, seconds, calls: whys.length + 1, ...(why ? { why } : {}) }); return { rec, source, seconds, ...(why ? { why } : {}) }; };
  const purse = storyPurse(); if (call) for (let i = 0; i < 2; i++) try { const got = recordNow(await read({ call, until, purse }, user, false), sentences, c.rec.places, said); if (!got) throw new Error("no record in the answer"); for (const s of Object.keys(said)) if (!(c.open.length ? c.open.includes(+s) : got.beats.some((b) => b.s === +s))) delete said[+s]; return { ...done(patch(c.rec, got, c.open), i ? "retry" : "ai"), said }; } catch (e) { whys.push(e instanceof Error ? e.message : String(e)); } else whys.push("no AI provider");
  return done(c.open.length ? { ...patch(c.rec, byRules(t, sentences), c.open), by: "mixed" } : c.rec, "fallback");
}
