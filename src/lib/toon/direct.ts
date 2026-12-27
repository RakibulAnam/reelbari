import { firstJsonObject } from "../json";
import { TIME_SCALE, type Caller, type Msg } from "../studio/ask";
import type { Character, SceneTimeline } from "../../remotion/schema";
import { makePen } from "../../remotion/toon/pen";
import { readToon, reelOf, timedShots, wordsOf, type ToonPlan, type ToonShot } from "../../remotion/toon/plan";
import { GUIDE } from "./guide";
import { isObj as obj, objs as list, tidyCast, tidyDraw, tidyPlace, tidyShot } from "./tidy";

/**
 * THE TOON DIRECTOR: one cheap model reads the whole script and writes the film's plan (guide.ts), one shot for each line.
 * What a machine can see is wrong with it (a line without a shot, somebody unknown, a thing nobody can draw, a face cut by the
 * edge) is asked for again, only those parts, at most twice. What is still wrong after that is put right or left out here, so a
 * reel always comes back; without any AI it is a plain one.
 */
export type Line = { scene: string; from: number; to: number; of: number; text: string; speaker?: string; /** what is seen as it begins, though nobody says it */ before?: string };
/**
 * A scene in which nothing is said is dead air in a film that shows one picture a line: it goes, and what happens in it is told to the
 * director with the line that follows (or, at the end, the one before). A story without any words stays as it is.
 */
export function withoutSilence(t: SceneTimeline): { timeline: SceneTimeline; seen: Record<string, string> } {
  const said = t.scenes.filter((s) => s.voiceover.trim()), seen: Record<string, string> = {}; if (!said.length || said.length === t.scenes.length) return { timeline: t, seen };
  let wait = ""; for (const s of t.scenes) { if (!s.voiceover.trim()) { wait = [wait, s.subtext || s.shot].filter(Boolean).join(" ").slice(0, 240); continue; } if (wait) seen[s.id] = wait; wait = ""; }
  return { timeline: { ...t, scenes: said }, seen };
}
const SHORT = 58, PART = 52;
/** The script line by line, one for each shot: a sentence, or a long one's parts between its commas. No word is changed or lost. */
export function linesOf(t: SceneTimeline, seen: Record<string, string> = {}): Line[] {
  const out: Line[] = [];
  for (const s of t.scenes) {
    const w = wordsOf(s.voiceover), of = w.length, speaker = s.speaker && !s.narrated ? s.speaker : undefined; if (!of) { out.push({ scene: s.id, from: 0, to: 0, of: 0, text: s.shot || s.subtext || s.headline }); continue; }
    const put = (from: number, to: number) => { if (to > from) out.push({ scene: s.id, from, to, of, text: w.slice(from, to).join(" "), ...(speaker ? { speaker } : {}) }); };
    const ends: number[] = []; w.forEach((x, i) => { if (i === of - 1 || /[।.!?…]["”'’)]*$/.test(x) && !/^(?:mr|mrs|ms|dr|st|no|vs|মো|ডা)\.$/i.test(x)) ends.push(i + 1); });
    // ("…," says Tom.: who said it is no picture of its own)
    for (let k = ends.length - 1; k > 0; k--) if (ends[k] - ends[k - 1] <= 4 && /["”’]$/.test(w[ends[k - 1] - 1]) && /^(?:says?|said|asks?|asked|shouts?|shouted|cries|cried|whispers?|whispered|বলে|বললো|বলল|বললেন)$/i.test(w[ends[k - 1]])) ends.splice(k - 1, 1);
    let a = 0;
    for (const b of ends) {
      // a word alone ("No!") belongs to what follows it
      if (b - a < 2 && b < of && w.slice(a, b).join(" ").length < 8) continue;
      if (w.slice(a, b).join(" ").length > SHORT) { let q = a; for (let k = a + 1; k < b; k++) if (/[,;:—–]["”'’]?$/.test(w[k - 1]) && (w.slice(q, k).join(" ").length > PART * 0.45) && w.slice(q, b).join(" ").length > PART) { put(q, k); q = k; } put(q, b); } else put(a, b);
      a = b;
    }
  }
  for (const [id, x] of Object.entries(seen)) { const l = out.find((q) => q.scene === id); if (l) l.before = x; }
  return out;
}

type Raw = { story?: string; mood?: string; cast?: ToonPlan["cast"]; places?: ToonPlan["places"] | { id?: string }[]; draw?: Record<string, unknown>; shots?: (Partial<ToonShot> & { n?: number })[] };
type Draft = { mood?: string; cast: ToonPlan["cast"]; places: ToonPlan["places"]; draw: Record<string, unknown>; shots: Map<number, Partial<ToonShot>> };
const low = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
/** what the model wrote goes into the draft, whole objects over the old ones */
function take(d: Draft, raw: unknown, whole: boolean): boolean {
  if (!obj(raw)) return false; const r = raw as Raw;
  if (typeof r.mood === "string") d.mood = low(r.mood);
  for (const c of list(r.cast)) { const id = low(c.id).slice(0, 24); if (!id) continue; const i = d.cast.findIndex((x) => x.id === id), next = { ...tidyCast(c), id }; if (i >= 0) d.cast[i] = next; else if (d.cast.length < 14) d.cast.push(next); }
  const places = Array.isArray(r.places) ? Object.fromEntries(list(r.places).map((p) => [String(p.id), p])) : obj(r.places) ? r.places : {};
  for (const [k, p] of Object.entries(places)) if (obj(p) && Object.keys(d.places).length < 14) d.places[k] = tidyPlace(p);
  if (obj(r.draw)) for (const [k, x] of Object.entries(r.draw)) if (obj(x) && Object.keys(d.draw).length < 24) { const q = tidyDraw(x); if (q) d.draw[k] = q; }
  const shots = list(r.shots); shots.forEach((s, i) => { const n = Math.round(Number(s.n ?? (whole ? i + 1 : NaN))); if (n > 0) d.shots.set(n, tidyShot(s)); });
  return shots.length > 0 || !whole;
}
/** Somebody the plan forgot, from what the script's own cast says of them */
function person(c: Character, i: number): ToonPlan["cast"][number] {
  const fem = c.gender === "female", kid = c.age === "child";
  return { id: c.id, height: kid ? 1.2 : fem ? 1.58 : 1.7, build: c.build === "stout" ? 1.35 : c.build === "slim" ? 0.82 : 1, skin: c.skin, hair: fem ? "braids" : "short", hairColor: c.age === "old" ? "#d8d4d0" : c.hairColor, face: ["round", "long", "square", "heart"][i % 4], ...(fem ? { fem: 1 } : {}), ...(c.age === "old" ? { old: 1 } : {}), wear: fem ? (kid ? "frock" : "saree") : kid ? "tshirt" : "shirt", top: c.topColor };
}
const KIND = /\b(?:crow|bird|cat|dog|cow|goat|tiger|lion|hen|rooster|parrot|duck|owl|sparrow|chick|fox|monkey|mouse|rabbit|horse|elephant)\b/i;

const WRITTEN = /(?:লেখা|লিখেছে|লিখে\s|written|it (?:says|reads|said)|wrote)[^"“]{0,20}["“]/i;
/** what a machine can see is wrong with it; `n`: the lines it is about */
function wrong(d: Draft, lines: Line[], t: SceneTimeline, pen: ReturnType<typeof makePen>): string[] {
  const w: string[] = [], ids = new Set(d.cast.map((c) => c.id)), miss = lines.map((_, i) => i + 1).filter((n) => !d.shots.has(n));
  if (miss.length) w.push(`shots are missing for the lines ${miss.join(", ")}`);
  if (!Object.keys(d.places).length) w.push(`"places" is empty`);
  const gone = [...new Set(lines.map((l) => l.speaker).filter((s): s is string => !!s && !ids.has(s)))]; if (gone.length) w.push(`these people speak and are not in the cast: ${gone.join(", ")}`);
  for (const c of d.cast) if (!c.kind && (Number(c.height ?? 1.6) < 0.8 || KIND.test(c.id))) w.push(`"${c.id}" is written as a person; if it is an animal give it "kind"`);
  const lost = new Set<string>();
  for (const [n, s] of d.shots) {
    const l = lines[n - 1]; if (!l) continue; const who = list(s.who), own = new Set(list(s.things).map((x) => x.id).filter(Boolean));
    for (const x of who) if (!ids.has(String(x.id))) w.push(`shot ${n}: "${x.id}" is not in the cast`);
    if (l.speaker && who.length && !who.some((x) => x.id === l.speaker)) w.push(`shot ${n}: ${l.speaker} speaks this line and is not in the picture`);
    if (WRITTEN.test(l.text) && !list(s.things).some((x) => x.text) && !s.pop) w.push(`shot ${n}: something written is told here and the viewer cannot read it: camera on the paper (letter, phone, book), with the words as its "text"`);
    if (!d.places[String(s.place)]) w.push(`shot ${n}: the place "${s.place}" is not in "places"`);
    for (const x of [...(Array.isArray(s.things) ? s.things : []).map((y) => (obj(y) ? y.what : y)), ...who.flatMap((q) => list(q.do).map((b) => b.hold).concat(list(q.do).flatMap((b) => [b.worn, b.mouth]))).filter((y) => !own.has(y))]) if (typeof x === "string" && x && x !== "none" && !pen.knows(x) && !d.draw[x]) lost.add(x);
  }
  if (lost.size) w.push(`these things are not in the list and you did not draw them under "draw": ${[...lost].slice(0, 12).join(", ")}`);
  // drawn on nothing: which faces are tiny, cut or covered
  const plan = finish(d, lines, t), at = timedShots(t, plan), num = new Map(plan.shots.map((s, i) => [`${s.scene}|${s.from}`, i + 1]));
  pen.setup(reelOf(plan, at)).forEach((f, i) => { const s = at[i].shot, n = num.get(`${s.scene}|${s.from}`); for (const x of f) if (!/was NOT drawn/.test(x)) w.push(`shot ${n}: ${x}`); });
  return w;
}

/** The draft as a plan that can be drawn: whatever is still missing or unknown is filled in from what is there. */
function finish(d: Draft, lines: Line[], t: SceneTimeline): ToonPlan {
  const cast = [...d.cast]; (t.characters ?? []).forEach((c, i) => { if (!cast.some((x) => x.id === c.id) && (lines.some((l) => l.speaker === c.id) || !d.cast.length)) cast.push(person(c, i)); });
  const ids = new Set(cast.map((c) => c.id)), places: ToonPlan["places"] = Object.keys(d.places).length ? d.places : { village: { backdrop: "village", ground: "earth", pieces: [{ what: "house", x: 0.9 }, { what: "tree", x: -1.4 }] } }, first = Object.keys(places)[0];
  let place = first, time = "day";
  const shots = lines.map((l, i): ToonShot => {
    const s = d.shots.get(i + 1), where = { scene: l.scene, from: l.from, to: l.to, of: l.of };
    if (s) { place = places[String(s.place)] ? String(s.place) : place; time = typeof s.time === "string" ? s.time : time; const who = list(s.who).filter((x) => ids.has(String(x.id))).slice(0, 8); return { ...s, ...where, place, time, who, things: (Array.isArray(s.things) ? s.things : []).slice(0, 14) }; }
    const a = l.speaker && ids.has(l.speaker) ? l.speaker : cast.length ? cast[i % Math.min(2, cast.length)].id : undefined, b = cast.find((c) => c.id !== a)?.id;
    return { ...where, place, time, cam: { on: a ? [a] : [], size: ["medium", "close", "full"][i % 3], move: "push" }, who: [...(a ? [{ id: a, x: -0.45, do: [{ arms: "point", feel: "happy" }, { at: 0.5, arms: "shrug", feel: "proud" }] }] : []), ...(b && i % 3 !== 1 ? [{ id: b, x: 0.55, do: [{ feel: "calm" }, { at: 0.5, feel: "shock" }] }] : [])] };
  });
  return { v: 1, ...(d.mood ? { mood: d.mood } : {}), cast, places, draw: d.draw, shots };
}

const people = (t: SceneTimeline) => (t.characters ?? []).map((c) => `- ${c.id}: ${c.name || c.id}, ${c.gender}, ${c.age}${c.look ? `; ${c.look.slice(0, 220)}` : ""}`).concat((t.things ?? []).filter((x) => x.voice || t.scenes.some((s) => s.speaker === x.id)).map((x) => `- ${x.id}: ${x.what.slice(0, 160)}`));
export async function directToon(t: SceneTimeline, call: Caller | null, opts: { /** the client's wish for a new version */ note?: string; /** the plan that is changed by it */ before?: unknown; until?: number; /** withoutSilence */ seen?: Record<string, string> } = {}): Promise<{ plan: ToonPlan; notes: string[]; ok: boolean }> {
  const lines = linesOf(t, opts.seen), pen = makePen(), notes: string[] = [], until = opts.until ?? Date.now() + 200_000, blank = (): Draft => ({ cast: [], places: {}, draw: {}, shots: new Map() });
  let d = blank(), ok = false; const before = readToon(opts.before);
  const cast = people(t), story = `${t.title ? `The title: ${t.title}\n` : ""}${cast.length ? `PEOPLE:\n${cast.join("\n")}\n\n` : ""}The story, line by line:\n${lines.map((l, i) => `${i + 1}. ${l.speaker ? `[${l.speaker}] ` : ""}${l.text}${l.before ? ` (seen as it begins: ${l.before})` : ""}`).join("\n")}${t.direction ? `\n\nThe client's own wishes for the picture: ${t.direction}` : ""}`;
  const ask = async (user: string, step: number): Promise<unknown> => { const ms = Math.min(100_000 * TIME_SCALE, until - Date.now()); if (!call || ms < 8000) return null; const messages: Msg[] = [{ role: "system", content: GUIDE }, { role: "user", content: user }]; return firstJsonObject(await call("director", { messages, temperature: 0.6, maxTokens: 24_000, timeoutMs: ms, step, /* measured on one story: without thinking the plans are thinner and now and then unreadable; it costs $0.002 more */ think: "medium" })); };
  const PARTS = `Answer with ONE JSON object that holds ONLY what is new or changed, whole objects: {"cast":[..],"places":{..},"draw":{..},"shots":[..]}, each shot with its "n". Leave out what stays.`;
  const asText = () => JSON.stringify({ mood: d.mood, cast: d.cast, places: d.places, draw: d.draw, shots: [...d.shots].sort((a, b) => a[0] - b[0]).map(([n, s]) => ({ n, ...s })) });
  // a change to a film whose words are the same: only what the wish touches is written again
  const same = !!before && !!opts.note && before.shots.length === lines.length && before.shots.every((s, i) => s.from === lines[i].from && s.to === lines[i].to && s.of === lines[i].of) /* (the scenes may have new names) */;
  if (same) { d = { mood: before!.mood, cast: [...before!.cast], places: { ...before!.places }, draw: { ...before!.draw }, shots: new Map(before!.shots.map(({ scene: _s, from: _f, to: _t, of: _o, ...s }, i) => { void _s; void _f; void _t; void _o; return [i + 1, s]; })) }; }
  let step = 0; // (a thin answer is asked for once more; a model that fails, or is thin twice, hands over to the next)
  for (let k = 0; k < 3 && !ok; k++) try {
    const raw = await ask(same ? `${story}\n\nYour plan, as it was filmed:\n${asText()}\n\nThe client saw the film and asks for this change: "${opts.note!.slice(0, 500)}"\nChange everything the wish touches and nothing else. ${PARTS}` : `${story}${opts.note ? `\n\nThe client saw an earlier film of this story and asked: "${opts.note.slice(0, 500)}". Do it wherever it concerns the picture.${before ? ` These were its people and places; keep them just as they are, except where the wish is about them: ${JSON.stringify({ cast: before.cast, places: before.places, draw: before.draw })}` : ""}` : ""}\n\nThe JSON:`, step);
    if (raw === null) break; if (!same) d = blank(); ok = take(d, raw, !same) && d.shots.size >= lines.length * 0.4; if (!ok) { notes.push("the plan was too short, asked again"); if (k) step++; }
  } catch (e) { step++; notes.push(`the director failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`); }
  // the first time it always reads its own film back (what the pen will really show, line by line) and does again what the line says and nobody sees
  for (let k = 0; ok && k < 2; k++) {
    const w = wrong(d, lines, t, pen); if (!w.length && k) break; if (w.length) notes.push(`asked again: ${w.slice(0, 6).join(" | ")}`);
    const film = k ? "" : `\n\nThis is what the finished film shows, line by line:\n${lines.map((l, i) => { let s = ""; try { s = pen.tell(i); } catch { /* (a broken shot is among what is wrong) */ } return `${i + 1}. SAID: ${l.text}\n   SEEN: ${s}`; }).join("\n")}\n\nCheck it as a viewer who has the sound off. For every line: which action, which thing and which people does it name, and are they really in SEEN? An action that is told (climbs, falls, gives, breaks, takes out, eats, writes) must be seen happening, and its result after it (up in the tree, the thing in the hand). What was seen in one shot must agree with the next one: where somebody is, what they hold, wear or have done. A feeling, a name or a thought needs only the right face. Do again ONLY the shots that fail, and put first in your answer "check":[{"n":3,"missing":"nobody is seen up in the tree"}] with one entry for each of them ("check":[] and "shots":[] when all is seen).`;
    const had: Draft = { mood: d.mood, cast: [...d.cast], places: { ...d.places }, draw: { ...d.draw }, shots: new Map(d.shots) };
    try {
      const raw = await ask(`${story}\n\nYour plan so far:\n${asText()}${film}${w.length ? `\n\nThis is wrong with it, mend it too:\n- ${w.slice(0, 24).join("\n- ")}` : ""}\n\n${PARTS}`, 0);
      if (raw === null) break; const seen = obj(raw) ? list(raw.check).map((c) => `${c.n}: ${String(c.missing ?? "").slice(0, 90)}`) : []; if (seen.length) notes.push(`not seen, done again: ${seen.slice(0, 8).join(" | ")}`);
      if (!take(d, raw, false)) break; if (wrong(d, lines, t, pen).length > w.length) { d = had; notes.push("the mending made it worse, left out"); break; }
    } catch (e) { notes.push(`mending failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`); d = had; break; }
  }
  if (ok) { const left = wrong(d, lines, t, pen); if (left.length) notes.push(`left as it is: ${left.slice(0, 8).join(" | ")}`); }
  return { plan: finish(d, lines, t), notes, ok };
}
