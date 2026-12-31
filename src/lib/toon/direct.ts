import { firstJsonObject } from "../json";
import { TIME_SCALE, type Caller, type Msg } from "../studio/ask";
import type { Character, SceneTimeline } from "../../remotion/schema";
import { makePen } from "../../remotion/toon/pen";
import { readToon, reelOf, timedShots, wordsOf, type ToonPlan, type ToonShot } from "../../remotion/toon/plan";
import { GUIDE } from "./guide";
import type { Kit, KitPlan } from "./kit/make";
import type { Drawing } from "./kit/shape";
import { isObj as obj, objs as list, tidyCast, onlyBoxes, tidyDraw, tidyPlace, tidyShot } from "./tidy";

/**
 * THE TOON DIRECTOR: one cheap model reads the whole script and writes the film's plan (guide.ts), one shot for each line.
 * What a machine can see is wrong with it (a line without a shot, somebody unknown, a thing nobody can draw, a face cut by the
 * edge) is asked for again, only those parts, at most twice. What is still wrong after that is put right or left out here, so a
 * reel always comes back; without any AI it is a plain one.
 */
export type Line = { scene: string; from: number; to: number; of: number; text: string; speaker?: string; /** what is seen as it begins, though nobody says it */ before?: string; /** nobody speaks: `text` is what happens, for so many seconds */ silent?: number; /** the one picture of several that tell the same doing */ part?: [n: number, of: number]; /** words the machine writes on the screen in this shot */ card?: string };
/** A picture stands for so long at most, and at least, when nobody speaks: longer is dull, shorter is not seen. */
const LONGEST = 4.2, SHORTEST = 1.3;
/** What happens in a scene without words, picture by picture: a sentence each, a long one as several pictures, very short ones together. */
export function picturesOfSilence(what: string, sec: number): { text: string; part?: [number, number] }[] {
  let all = (what.match(/[^.!?।]+[.!?।]*["”’')]*\s*/g) ?? [what]).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x)); if (!all.length) all = [what.trim() || "(it goes on)"];
  const most = Math.max(1, Math.floor(sec / SHORTEST)); for (let i = 0; i < all.length - 1; ) if (wordsOf(all[i]).length < 3) all.splice(i, 2, `${all[i]} ${all[i + 1]}`); else i++; // ("Music starts." is no picture of its own)
  while (all.length > most) { let b = 0; all.forEach((x, i) => { if (i + 1 < all.length && x.length + all[i + 1].length < all[b].length + all[b + 1].length) b = i; }); all.splice(b, 2, `${all[b]} ${all[b + 1]}`); }
  const n = Math.max(1, Math.ceil(sec / all.length / LONGEST - 0.05)); return all.flatMap((text) => Array.from({ length: n }, (_, i) => ({ text, ...(n > 1 ? { part: [i + 1, n] as [number, number] } : {}) })));
}
const SHORT = 58, PART = 52;
/** The script line by line, one for each shot: a sentence, or a long one's parts between its commas. No word is changed or lost. */
export function linesOf(t: SceneTimeline): Line[] {
  const out: Line[] = [];
  for (const s of t.scenes) {
    const w = wordsOf(s.voiceover), of = w.length, speaker = s.speaker && !s.narrated ? s.speaker : undefined, first = out.length;
    if (!of) { const sec = Math.max(2, s.durationSec), all = picturesOfSilence(s.shot || s.subtext || s.headline, sec); all.forEach((p, i) => out.push({ scene: s.id, from: i, to: i + 1, of: all.length, text: p.text, silent: Math.round((sec / all.length) * 10) / 10, ...(p.part ? { part: p.part } : {}) })); if (s.onscreen) out[out.length - 1].card = s.onscreen; continue; }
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
    // (what the writer saw while it is said, and what stands on the screen)
    if (s.shot && out[first]) out[first].before = s.shot.slice(0, 300); if (s.onscreen && out[first]) out[out.length - 1].card = s.onscreen;
  }
  return out;
}

type Raw = { story?: string; mood?: string; cast?: ToonPlan["cast"]; places?: ToonPlan["places"] | { id?: string }[]; draw?: Record<string, unknown>; shots?: (Partial<ToonShot> & { n?: number })[] };
type Draft = { mood?: string; cast: ToonPlan["cast"]; places: ToonPlan["places"]; draw: Record<string, unknown>; shots: Map<number, Partial<ToonShot>> };
const low = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
/** People are called by their ids; a director who writes the name instead ("rafi" for boy) is put right here, not by a second long answer. */
export function byIds(raw: unknown, t: Pick<SceneTimeline, "characters">): unknown {
  const ids = new Set((t.characters ?? []).map((c) => low(c.id))), alias = new Map((t.characters ?? []).filter((c) => low(c.name) && !ids.has(low(c.name))).map((c) => [low(c.name), c.id])); if (!alias.size) return raw;
  const walk = (v: unknown, key: string): unknown => (typeof v === "string" ? (/^(id|to|look|on|by)$/.test(key) ? alias.get(low(v)) ?? v : v) : Array.isArray(v) ? v.map((x) => walk(x, key)) : obj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)])) : v);
  return walk(raw, "");
}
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
const KIND = /\b(?:crow|bird|cat|dog|cow|goat|tiger|lion|hen|rooster|parrot|duck|owl|sparrow|chick|fox|monkey|mouse|rabbit|horse|elephant|squirrel|deer|buffalo|sheep|donkey|bear|pig|frog|turtle|crocodile|pigeon|eagle|myna|heron)\b/i;

const WRITTEN = /(?:লেখা|লিখেছে|লিখে\s|written|it (?:says|reads|said)|wrote)[^"“]{0,20}["“]/i;
/** the drawings of the kit this film was given, by name (with their shapes once they are drawn) */
type Own = Record<string, Drawing>;
const fromKit = (v: unknown): v is Drawing => obj(v) && typeof v.type === "string";
/** which of them the plan really uses */
const usedOf = (kit: Own, p: { cast: unknown; places: unknown; shots: unknown }) => { const s = JSON.stringify([p.cast, p.places, p.shots]); return Object.keys(kit).filter((k) => s.includes(JSON.stringify(k))); };
/** what a machine can see is wrong with it; `n`: the lines it is about */
function wrong(d: Draft, lines: Line[], t: SceneTimeline, pen: ReturnType<typeof makePen>, kit: Own = {}): string[] {
  const w: string[] = [], ids = new Set(d.cast.map((c) => c.id)), miss = lines.map((_, i) => i + 1).filter((n) => !d.shots.has(n));
  if (miss.length) w.push(`shots are missing for the lines ${miss.join(", ")}`);
  if (!Object.keys(d.places).length) w.push(`"places" is empty`);
  const gone = [...new Set(lines.map((l) => l.speaker).filter((s): s is string => !!s && !ids.has(s)))]; if (gone.length) w.push(`these people speak and are not in the cast: ${gone.join(", ")}. Whoever of them is in it under another id gets this id everywhere, in the cast and in the shots; never add a second one of him`);
  for (const c of d.cast) if (!c.kind && !kit[c.id] && (Number(c.height ?? 1.6) < 0.8 || KIND.test(c.id))) w.push(`"${c.id}" is written as a person; if it is an animal give it "kind"`);
  for (const c of d.cast) if (c.kind && c.kind !== "person" && !pen.beast(String(c.kind)) && kit[String(c.kind)]?.type !== "creature") w.push(`"${c.id}" is of the kind "${c.kind}", which nobody can draw: take the most alike one from the list, or leave "kind" out if it is a person`);
  const lost = new Set<string>();
  for (const [n, s] of d.shots) {
    const l = lines[n - 1]; if (!l) continue; const who = list(s.who), own = new Set(list(s.things).map((x) => x.id).filter(Boolean));
    for (const x of who) if (!ids.has(String(x.id))) w.push(`shot ${n}: "${x.id}" is not in the cast`);
    if (l.speaker && who.length && !who.some((x) => x.id === l.speaker)) w.push(`shot ${n}: ${l.speaker} speaks this line and is not in the picture`);
    if (WRITTEN.test(l.text) && !list(s.things).some((x) => x.text) && !s.pop) w.push(`shot ${n}: something written is told here and the viewer cannot read it: camera on the paper (letter, phone, book), with the words as its "text"`);
    if (!d.places[String(s.place)]) w.push(`shot ${n}: the place "${s.place}" is not in "places"`);
    for (const x of [...(Array.isArray(s.things) ? s.things : []).map((y) => (obj(y) ? y.what : y)), ...who.flatMap((q) => list(q.do).map((b) => b.hold).concat(list(q.do).flatMap((b) => [b.worn, b.mouth]))).filter((y) => !own.has(y))]) if (typeof x === "string" && x && x !== "none" && !pen.knows(x) && !d.draw[x] && !kit[x]) lost.add(x);
  }
  if (lost.size) w.push(`these things are not in the list and you did not draw them under "draw": ${[...lost].slice(0, 12).join(", ")}`);
  const poor = Object.keys(d.draw).filter((k) => !pen.draws(k) && onlyBoxes(d.draw[k])); if (poor.length) w.push(`nobody will know what these drawings are, they are only a box or a line or two: ${poor.join(", ")}. Draw each again under "draw" with 5 to 12 shapes in its true outline, or use a thing from the list`);
  // who got up from the chair does not sit there again in the next picture
  { const sits = (b: unknown) => /^(chair|sit|lie|sleep)$/.test(String((b as { pose?: string } | undefined)?.pose ?? "")), last = new Map<string, boolean>(); lines.forEach((l, i) => { const s = d.shots.get(i + 1); for (const x of list(s?.who)) { const b = list(x.do), id = `${x.id}|${s!.place}`; if (last.get(id) === false && b.length && sits(b[0])) w.push(`shot ${i + 1}: ${x.id} sits or lies already as it begins, and stood on his feet at the end of his last shot`); let p: unknown = b[0]; for (const q of b) if ((q as { pose?: string }).pose) p = q; if (b.length) last.set(id, sits(p)); } }); }
  // what was drawn for this story and is seen nowhere
  { const used = usedOf(kit, { cast: d.cast, places: d.places, shots: [...d.shots.values()] }), idle = Object.keys(kit).filter((k) => !used.includes(k)); if (idle.length) w.push(`drawn for this story and not used in any shot: ${idle.join(", ")}`); }
  // the same people from as near again and again: a film that stands still
  { const same = (n: number) => { const s = d.shots.get(n), k = obj(s?.cam) ? s.cam : {}; return s ? `${[...(Array.isArray(k.on) ? k.on : [])].sort().join()}|${k.size}|${s.place}` : `${n}`; }; let run = 1; lines.forEach((_, i) => { run = i && same(i + 1) === same(i) ? run + 1 : 1; if (run === 3) w.push(`shots ${i - 1}, ${i} and ${i + 1} look alike (same people, same size): show one of them alone and near, or from far, in shot ${i}`); }); }
  // drawn on nothing: which faces are tiny, cut or covered
  const plan = finish(d, lines, t, kit), at = timedShots(t, plan), num = new Map(plan.shots.map((s, i) => [`${s.scene}|${s.from}`, i + 1]));
  lines.forEach((l, i) => { const s = d.shots.get(i + 1), q = d.shots.get(i); if (s && q && l.part && l.part[0] > 1 && JSON.stringify([s.cam, s.who]) === JSON.stringify([q.cam, q.who])) w.push(`shot ${i + 1} is the same picture as shot ${i}: another size, another place of the people, more happening`); });
  pen.setup(reelOf(plan, at)).forEach((f, i) => { const s = at[i].shot, n = num.get(`${s.scene}|${s.from}`); for (const x of f) if (!/was NOT drawn/.test(x)) w.push(`shot ${n}: ${x}`); });
  return w;
}

/** Moments are parts of the shot; a director who counted in seconds is understood too. */
function inParts(s: Partial<ToonShot>, l: Line): Partial<ToonShot> {
  const who = list(s.who), late = Math.max(0, ...who.flatMap((w) => list(w.do).map((b) => (typeof b.at === "number" ? b.at : 0)))); if (late <= 1) return s;
  const sec = Math.max(l.silent ?? wordsOf(l.text).length / 2.45, late * 1.15); return { ...s, who: who.map((w) => ({ ...w, do: list(w.do).map((b) => (typeof b.at === "number" ? { ...b, at: Math.round((b.at / sec) * 100) / 100 } : b)) })) };
}
/** The draft as a plan that can be drawn: whatever is still missing or unknown is filled in from what is there. */
/** (only "stand" is ever put right: who walks, runs or dances is left alone, so those words are not asked for here) */
const RISES = /\b(stands?|stood|standing|gets? up|got up|rises?|rose|jumps?|leaps?)\b|দাঁড়|দাঁড়|উঠ|ওঠ|লাফ/i;
/** Who sat down stays seated until a line tells of him that he gets up: directors let people bob up and down between the lines. */
export function keepSeated(shots: ToonShot[], lines: Line[]): ToonShot[] {
  const seats = new Map<string, string>(), isSeat = (y: unknown) => /^(chair|stool|bench|sofa|couch|bed)$/.test(String(obj(y) ? y.what : y));
  return shots.map((s, i) => {
    const chairs = (Array.isArray(s.things) ? s.things : []).filter(isSeat).flatMap((y) => (obj(y) ? [String(y.id ?? y.what), String(y.what)] : [String(y)])), was = new Map(seats);
    return { ...s, who: list(s.who).map((w) => {
      const key = `${w.id}|${s.place}`; let on = typeof w.on === "string" ? w.on : undefined; if (!list(w.do).length) return w;
      const rises = RISES.test(lines[i]?.text ?? ""), acts = list(w.do).map((b0) => { let b = b0; const had = seats.get(key), pose = String(b.pose ?? "");
        if (had && pose === "stand" && !rises && chairs.includes(had)) { b = { ...b, pose: "chair", on: had }; delete (b as { x?: number }).x; }
        else if (typeof b.on === "string") on = b.on;
        if (/^(chair|sit)$/.test(String(b.pose ?? ""))) { const c = typeof b.on === "string" && b.on !== "none" ? b.on : on ?? had; if (c && chairs.includes(c)) seats.set(key, c); } else if (b.pose) seats.delete(key);
        return b; });
      // (told to rise, and shown standing from the first moment on: the rising itself is what one wants to see)
      const sat = was.get(key), b0 = acts[0]; if (rises && sat && b0.pose === "stand" && chairs.includes(sat)) return { ...w, do: [{ ...b0, pose: "chair", on: sat, arms: undefined, at: 0 }, { ...b0, on: "none", at: 0.3 }, ...acts.slice(1).map((b) => (typeof b.at === "number" ? { ...b, at: Math.max(0.5, b.at) } : b))] };
      return { ...w, do: acts }; }) } as ToonShot;
  });
}
/** What is done without a word has to be seen: whoever the sentence begins with is in the camera's view, also when the director looked at somebody else's face. */
export function seeWhoActs(shots: ToonShot[], lines: Line[], t: Pick<SceneTimeline, "characters" | "things">): ToonShot[] {
  const names = [...(t.characters ?? []).map((c) => ({ id: c.id, words: [c.name, c.id] })), ...(t.things ?? []).map((c) => ({ id: c.id, words: [c.what.split(/[(:,]/)[0], c.what.match(/\(([^)]+)\)/)?.[1] ?? "", c.id] }))].map((x) => ({ id: x.id, words: x.words.map((w) => w.trim().toLowerCase()).filter((w) => w.length > 1) }));
  return shots.map((s, i) => {
    const l = lines[i]; if (!l?.silent || !obj(s.cam) || !Array.isArray(s.cam.on) || !s.cam.on.length) return s;
    const text = ` ${l.text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")} `, first = names.map((n) => ({ id: n.id, at: Math.min(...n.words.map((w) => { const k = text.indexOf(` ${w}`); return k < 0 ? 1e9 : k; })) })).filter((n) => n.at < 1e9).sort((a, b) => a.at - b.at)[0];
    return !first || s.cam.on.includes(first.id) || !list(s.who).some((w) => w.id === first.id) ? s : ({ ...s, cam: { ...s.cam, on: [...s.cam.on, first.id] } } as ToonShot);
  });
}
function finish(d: Draft, lines: Line[], t: SceneTimeline, kit: Own = {}): ToonPlan {
  const cast = [...d.cast]; (t.characters ?? []).forEach((c, i) => { if (!cast.some((x) => x.id === c.id) && (lines.some((l) => l.speaker === c.id) || !d.cast.length)) cast.push(person(c, i)); });
  const ids = new Set(cast.map((c) => c.id)), places: ToonPlan["places"] = Object.keys(d.places).length ? d.places : { village: { backdrop: "village", ground: "earth", pieces: [{ what: "house", x: 0.9 }, { what: "tree", x: -1.4 }] } }, first = Object.keys(places)[0];
  let place = first, time = "day";
  // a box that means nothing is worse than nothing: it is left out, and a drawing of a thing the pen draws itself is not needed
  const pen = makePen(), box = new Set(Object.keys(d.draw).filter((k) => !pen.knows(k) && onlyBoxes(d.draw[k]))), draw = Object.fromEntries(Object.entries(d.draw).filter(([k]) => !pen.draws(k) && !box.has(k) && !kit[k]));
  const shots = lines.map((l, i): ToonShot => {
    const raw = d.shots.get(i + 1), s = raw && inParts(raw, l), where = { scene: l.scene, from: l.from, to: l.to, of: l.of };
    if (s) { place = places[String(s.place)] ? String(s.place) : place; time = typeof s.time === "string" ? s.time : time; const who = list(s.who).filter((x) => ids.has(String(x.id))).slice(0, 8); return { ...s, ...where, place, time, who, things: (Array.isArray(s.things) ? s.things : []).filter((x) => !box.has(String(obj(x) ? x.what : x))).slice(0, 14) }; }
    const a = l.speaker && ids.has(l.speaker) ? l.speaker : cast.length ? cast[i % Math.min(2, cast.length)].id : undefined, b = cast.find((c) => c.id !== a)?.id;
    return { ...where, place, time, cam: { on: a ? [a] : [], size: ["medium", "close", "full"][i % 3], move: "push" }, who: [...(a ? [{ id: a, x: -0.45, do: [{ arms: "point", feel: "happy" }, { at: 0.5, arms: "shrug", feel: "proud" }] }] : []), ...(b && i % 3 !== 1 ? [{ id: b, x: 0.55, do: [{ feel: "calm" }, { at: 0.5, feel: "shock" }] }] : [])] };
  });
  for (const k of usedOf(kit, { cast, places, shots })) draw[k] = kit[k];
  return { v: 1, ...(d.mood ? { mood: d.mood } : {}), cast, places, draw, shots: seeWhoActs(keepSeated(shots, lines), lines, t) };
}

/** a line as the director reads it: who says it, or what happens and for how long */
const told = (l: Line) => (l.silent ? `HAPPENS (${l.silent} s, nobody speaks): ${l.text}${l.part ? ` [picture ${l.part[0]} of ${l.part[1]}]` : ""}` : `${l.speaker ? `[${l.speaker}] ` : ""}${l.text}`);
const people = (t: SceneTimeline) => (t.characters ?? []).map((c) => `- ${c.id}: ${c.name || c.id}, ${c.gender}, ${c.age}${c.look ? `; ${c.look.slice(0, 220)}` : ""}`).concat((t.things ?? []).filter((x) => x.voice || t.scenes.some((s) => s.speaker === x.id)).map((x) => `- ${x.id}: ${x.what.slice(0, 160)}`));
export async function directToon(t: SceneTimeline, call: Caller | null, opts: { /** the client's wish for a new version */ note?: string; /** the plan that is changed by it */ before?: unknown; until?: number; /** the growing kit: what the story needs and the pen cannot draw */ kit?: Kit } = {}): Promise<{ plan: ToonPlan; notes: string[]; ok: boolean }> {
  const lines = linesOf(t), pen = makePen(), notes: string[] = [], until = opts.until ?? Date.now() + 200_000, blank = (): Draft => ({ cast: [], places: {}, draw: {}, shots: new Map() });
  let d = blank(), ok = false; const before = readToon(opts.before);
  const cast = people(t), story = `${t.title ? `The title: ${t.title}\n` : ""}${cast.length ? `PEOPLE:\n${cast.join("\n")}\n\n` : ""}The story, line by line:\n${lines.map((l, i) => `${i + 1}. ${told(l)}${l.before ? ` (seen as it begins: ${l.before})` : ""}${l.card ? ` (written on the screen by the machine, not by you: "${l.card}")` : ""}`).join("\n")}${t.direction ? `\n\nThe client's own wishes for the picture: ${t.direction}` : ""}`;
  // a film that is changed brings its drawings of the kit along; they are never shown to the director as shapes
  const own: Own = {}, ofBefore: Record<string, unknown> = {}; for (const [k, v] of Object.entries(before?.draw ?? {})) if (fromKit(v)) own[k] = v; else ofBefore[k] = v;
  let extra: KitPlan | null = null; if (opts.kit && call) { extra = await opts.kit.prepare(story, { until, ...(opts.note ? { wish: opts.note.slice(0, 500) } : {}) }); if (extra) for (const n of extra.needs) own[n.name] ??= { type: n.type, name: n.name }; }
  const drawn = Object.keys(own).filter((k) => !extra?.needs.some((n) => n.name === k)), KIT = [extra?.brief, drawn.length ? `DRAWN FOR THIS FILM BEFORE, use them by name as your plan does: ${drawn.map((k) => `${k} (${own[k].type})`).join(", ")}` : ""].filter(Boolean).join("\n"), withKit = KIT ? `\n\n${KIT}` : "";
  /** the artist worked while the director did: now the drawings are there, and what could not be drawn is forgotten */
  const arrive = async () => { if (!extra) return; const got = await extra.drawings.catch(() => ({}) as Own); for (const n of extra.needs) if (got[n.name]) own[n.name] = got[n.name]; else if (!own[n.name]?.shapes && !own[n.name]?.frames) delete own[n.name]; };
  // measured: 22 pictures take 14,000 to 17,000 tokens with the thinking, 32 pictures 28,000; cut off, the whole answer is lost
  const room = Math.min(40_000, Math.max(24_000, lines.length * 1100));
  const ask = async (user: string, step: number): Promise<unknown> => { const ms = Math.min(100_000 * TIME_SCALE * Math.max(1, lines.length / 22), until - Date.now()); if (!call || ms < 8000) return null; const messages: Msg[] = [{ role: "system", content: GUIDE }, { role: "user", content: user }]; return firstJsonObject(await call("director", { messages, temperature: 0.6, maxTokens: room, timeoutMs: ms, step, /* measured on one story: without thinking the plans are thinner and now and then unreadable; it costs $0.002 more */ think: "medium" })); };
  const PARTS = `Answer with ONE JSON object that holds ONLY what is new or changed, whole objects: {"cast":[..],"places":{..},"draw":{..},"shots":[..]}, each shot with its "n". Leave out what stays.`;
  const asText = () => JSON.stringify({ mood: d.mood, cast: d.cast, places: d.places, draw: d.draw, shots: [...d.shots].sort((a, b) => a[0] - b[0]).map(([n, s]) => ({ n, ...s })) });
  // a change to a film whose words are the same: only what the wish touches is written again
  const same = !!before && !!opts.note && before.shots.length === lines.length && before.shots.every((s, i) => s.from === lines[i].from && s.to === lines[i].to && s.of === lines[i].of) /* (the scenes may have new names) */;
  if (same) { d = { mood: before!.mood, cast: [...before!.cast], places: { ...before!.places }, draw: { ...ofBefore }, shots: new Map(before!.shots.map(({ scene: _s, from: _f, to: _t, of: _o, ...s }, i) => { void _s; void _f; void _t; void _o; return [i + 1, s]; })) }; }
  let step = 0; // (a thin answer is asked for once more; a model that fails, or is thin twice, hands over to the next)
  for (let k = 0; k < 3 && !ok; k++) try {
    const raw = await ask(same ? `${story}\n\nYour plan, as it was filmed:\n${asText()}\n\nThe client saw the film and asks for this change: "${opts.note!.slice(0, 500)}"\nChange everything the wish touches and nothing else.${withKit}\n\n${PARTS}` : `${story}${opts.note ? `\n\nThe client saw an earlier film of this story and asked: "${opts.note.slice(0, 500)}". Do it wherever it concerns the picture.${before ? ` These were its people and places; keep them just as they are, except where the wish is about them: ${JSON.stringify({ cast: before.cast, places: before.places, draw: ofBefore })}` : ""}` : ""}${withKit}\n\nThe JSON:`, step);
    if (raw === null) break; if (!same) d = blank(); ok = take(d, byIds(raw, t), !same) && d.shots.size >= lines.length * 0.4; if (!ok) { notes.push("the plan was too short, asked again"); if (k) step++; }
  } catch (e) { step++; notes.push(`the director failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`); }
  await arrive();
  // the first time it always reads its own film back (what the pen will really show, line by line) and does again what the line says and nobody sees
  for (let k = 0; ok && k < 2; k++) {
    const w = wrong(d, lines, t, pen, own); if (!w.length && k) break; if (w.length) notes.push(`asked again: ${w.slice(0, 6).join(" | ")}`);
    const film = k ? "" : `\n\nThis is what the finished film shows, line by line:\n${lines.map((l, i) => { let s = ""; try { s = pen.tell(i); } catch { /* (a broken shot is among what is wrong) */ } return `${i + 1}. ${l.silent ? "HAPPENS" : "SAID"}: ${l.text}\n   SEEN: ${s}`; }).join("\n")}\n\nCheck it as a viewer who has the sound off. For every line: which action, which thing and which people does it name, and are they really in SEEN? An action that is told (climbs, falls, gives, breaks, takes out, eats, writes) must be seen happening, and its result after it (up in the tree, the thing in the hand). What was seen in one shot must agree with the next one: where somebody is, what they hold, wear or have done. A feeling, a name or a thought needs only the right face. Do again ONLY the shots that fail, and put first in your answer "check":[{"n":3,"missing":"nobody is seen up in the tree"}] with one entry for each of them ("check":[] and "shots":[] when all is seen).`;
    const had: Draft = { mood: d.mood, cast: [...d.cast], places: { ...d.places }, draw: { ...d.draw }, shots: new Map(d.shots) };
    try {
      const raw = await ask(`${story}\n\nYour plan so far:\n${asText()}${withKit}${film}${w.length ? `\n\nThis is wrong with it, mend it too:\n- ${w.slice(0, 24).join("\n- ")}` : ""}\n\n${PARTS}`, 0);
      if (raw === null) break; const seen = obj(raw) ? list(raw.check).map((c) => `${c.n}: ${String(c.missing ?? "").slice(0, 90)}`) : []; if (seen.length) notes.push(`not seen, done again: ${seen.slice(0, 8).join(" | ")}`);
      if (!take(d, byIds(raw, t), false)) break; if (wrong(d, lines, t, pen, own).length > w.length) { d = had; notes.push("the mending made it worse, left out"); break; }
    } catch (e) { notes.push(`mending failed: ${e instanceof Error ? e.message.slice(0, 120) : e}`); d = had; break; }
  }
  if (ok) { const left = wrong(d, lines, t, pen, own); if (left.length) notes.push(`left as it is: ${left.slice(0, 8).join(" | ")}`); }
  const plan = finish(d, lines, t, own);
  if (extra) { notes.push(...extra.notes); const looks: { name: string; colors: Record<string, string> }[] = [], walk = (v: unknown) => { if (Array.isArray(v)) v.forEach(walk); else if (obj(v)) { const n = String(v.what ?? v.kind ?? ""); if (own[n] && obj(v.colors)) looks.push({ name: n, colors: v.colors as Record<string, string> }); Object.values(v).forEach(walk); } }; walk([plan.cast, plan.places, plan.shots]);
    await opts.kit!.filmed(usedOf(own, plan), looks).catch((e) => notes.push(`the kit was not told: ${e instanceof Error ? e.message.slice(0, 80) : e}`)); }
  return { plan, notes, ok };
}
