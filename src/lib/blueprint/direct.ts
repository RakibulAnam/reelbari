import { CharacterSchema, type SceneTimeline } from "../../remotion/schema";
import { AFTER, type After } from "../../remotion/prop/after";
import { wornKindOf } from "../../remotion/stage/worn";
import { recut } from "../story/recut";
import { ANIMAL, wordAt } from "../story/repair";
import { sexAge, wordsOf } from "../story/sentences";
import { castOf } from "../story/stage/order";
import { FEEL, POSE, REL, type Beat, type Deed, type Feel, type Hold, type HoldAt, type Is, type Mark, type Must, type Pose, type Rec, type Rel, type Sentence, type Span, type Told, type World } from "../story/types";
import { TIME_SCALE, type Caller } from "../studio/ask";
import { firstJsonObject } from "../json";
import { slug } from "../studio/ask"; import { matchProp } from "../../remotion/prop"; import { namedWhole } from "../../remotion/prop/kinds";
import { check, complete, patch, soft, type Action, type Plan, type Scene } from "./check";
import { askAgain, askFor, SYSTEM } from "./prompt";

/**
 * THE DIRECT PATH: a blueprint (docs/BLUEPRINT.md) becomes the played story the stage builds from, as it is written. Nothing here
 * reads the script to find out what it meant and nothing is mended: `Told` comes from the states of the blueprint alone. The record
 * beside it is only what the stage looks names up in; it carries the played story with it (play.ts hands that back).
 *   the script -> planFor (AI, checked, corrected once) -> storyFrom -> stage
 * On only with BLUEPRINT=on. When no usable plan comes, the caller goes the old way.
 */
export type PlanStory = { rec: Rec; told: Told; timeline: SceneTimeline; source: "ai"; notes: string[]; /** what each thing looks like, for whoever draws it */ looks: Record<string, string>; plan: Plan };
export const blueprintOn = (): boolean => process.env.BLUEPRINT === "on";

const HUMAN = /\b(?:human|person|people|man|men|woman|women|boy|girl|child|children|baby|astronaut|king|queen)\b/i;
/** The sentences as they are spoken, whole: never cut at an "and" */
export function lines(t: SceneTimeline): Sentence[] {
  const out: Sentence[] = []; t.scenes.forEach((sc, scene) => {
    const w = sc.voiceover.trim().split(/\s+/).filter(Boolean); let from = 0; w.forEach((x, i) => { const end = i === w.length - 1 || /[.!?।…]["”'’)]*$/.test(x) && !/^(?:mr|mrs|ms|dr|st|no|vs)\.$/i.test(x); if (!end) return; out.push({ n: out.length + 1, text: w.slice(from, i + 1).join(" "), ...(!sc.narrated && sc.speaker ? { says: sc.speaker } : {}), scene, from, to: i }); from = i + 1; }); });
  return out;
}
/** A sentence the draft cut between two scenes is told in one: its rest is read in the scene it began in. No word is changed or moved past another; nothing is voiced yet. */
export function healed(t: SceneTimeline): SceneTimeline {
  const scenes = t.scenes.map((s) => ({ ...s })), size = (x: string) => Math.max(1, wordsOf(x).length);
  for (let i = 1; i < scenes.length; i++) {
    let j = i - 1; while (j >= 0 && !scenes[j].voiceover.trim()) j--; const a = scenes[j], b = scenes[i]; if (j < 0 || !b.voiceover.trim() || a.narrated !== b.narrated || a.speaker !== b.speaker || /[.!?।…:]["”'’)]*$/.test(a.voiceover.trim())) continue;
    const m = /^([\s\S]*?[.!?।…]["”'’)]*)(?:\s+|$)([\s\S]*)$/.exec(b.voiceover.trim()), rest = m ? m[1] : b.voiceover.trim(), left = m ? m[2] : "", k = size(rest) / size(b.voiceover), d = b.durationSec * k, fresh = { words: undefined, audioUrl: undefined, audioDurationSec: undefined };
    Object.assign(a, fresh, { voiceover: `${a.voiceover.trim()} ${rest}`, durationSec: Math.round((a.durationSec + d) * 10) / 10 }); Object.assign(b, fresh, { voiceover: left, durationSec: Math.max(1.5, Math.round((b.durationSec - d) * 10) / 10) });
  }
  const kept = scenes.filter((s, i) => s.voiceover.trim() || scenes.slice(0, i).some((q) => q.voiceover.trim()) && !t.scenes[i].voiceover.trim()); return { ...t, scenes: kept as SceneTimeline["scenes"] };
}

/** The plan for these sentences: asked for, checked, and corrected once with only what changes. */
export async function planFor(call: Caller, script: string[], until: number): Promise<{ plan: Plan; gaps: string[] } | null> {
  const user = askFor(script), ask = (messages: { role: "system" | "user" | "assistant"; content: string }[]) => call("story", { messages, temperature: 0.2, maxTokens: 8000, timeoutMs: /* (the local stand-in for the AI is several times slower) */ 50_000 * TIME_SCALE, think: false });
  const read = (x: string) => { try { const plan = firstJsonObject(x) as Plan; return Array.isArray(plan?.scenes) && plan.scenes.length ? { plan, gaps: check(plan, script) } : null; } catch { return null; } }, head = [{ role: "system" as const, content: SYSTEM }, { role: "user" as const, content: user }];
  const whole = (p: Plan) => script.every((_, i) => p.scenes.some((s) => Number(s.n) === i + 1));
  const a = await ask(head), one = read(a); let best = one && whole(one.plan) ? one : null;
  if (!best) { const b = read(await ask(head)); best = b && whole(b.plan) ? b : null; }
  else if (best.gaps.length && until - Date.now() > 15_000) try { const q = firstJsonObject(await ask([...head, { role: "assistant", content: a }, { role: "user", content: askAgain(best.gaps) }])) as Partial<Plan>, plan = patch(best.plan, q), gaps = check(plan, script); if (whole(plan) && gaps.length <= best.gaps.length) best = { plan, gaps }; } catch { /* the first one stands */ }
  return best && { plan: complete(best.plan, script), gaps: best.gaps.filter((g) => !soft(g)) };
}

// ───────────── the words of a state ─────────────
const RELS: Record<string, Rel> = { inside: "in", into: "in", onto: "on", against: "beside", near: "beside", by: "beside", around: "on", over: "above", from: "on", between: "beside" };
/** what other things may stand on or lie in as on a piece of the set */
const FURNITURE = /\b(?:tables?|desk|shel(?:f|ves)|beds?|chairs?|bench|stool|sofa|counter|cupboard|wardrobe|chest|trunk|crate|cart|wagon|boat|ship|raft|car|truck|van|bus|rickshaw|bicycle|horse|tree|wall|door|window|gate|stairs?|ladder|altar|throne|stage|stove|oven|well|rug|mat|carpet|scale|platform|bridge|roof|house|hut)\b/i;
const GROUND = /^(?:floor|ground|earth|desert|beach|road|street|path|lane|grass|sand|dust|snow|pavement|yard|field|scene|place|room|here)$/;
type Where = { rel?: Rel; of?: string; far?: true; mine?: string };
/** "stand far behind me; soaked" -> behind me, far, soaked. Only names of the plan count as a place */
function whereOf(state: string, ids: ReadonlySet<string>, here: string): Where {
  const [head] = state.split(";"), m = /\b(far\s+)?(on|in|under|above|beside|behind|before|at|inside|into|onto|against|near|by|around|over|from|between)\s+(.+)$/.exec(head.trim()); if (!m) return {};
  const rel = (RELS[m[2]] ?? m[2]) as Rel, rest = m[3].replace(/\b(?:the|a|an)\s+/g, "").trim(), w = rest.split(/\s+/), id = [w.join("-"), w[0], w[w.length - 1]].find((x) => ids.has(x));
  if (!id || id === here) return { ...(m[1] ? { far: true } : {}), ...(!id && !GROUND.test(w[0]) && /^[a-z][a-z-]+$/.test(w[0]) ? { rel, of: w[0] } : {}) };
  return { rel: (REL as readonly string[]).includes(rel) ? rel : "at", of: id, ...(m[1] ? { far: true } : {}), ...(w.length > 1 && w[0] === id ? { mine: w.slice(1).join(" ") } : {}) };
}
const AIR: Record<string, World> = { rain: "rain", rainy: "rain", storm: "storm", stormy: "storm", fog: "fog", foggy: "fog", mist: "fog", snow: "snow", snowy: "snow", wind: "wind", windy: "wind", sandstorm: "wind", dust: "smoke", smoke: "smoke", smoky: "smoke", fire: "fire", flood: "flood", dark: "dark" };
const TIME: Record<string, string> = { dusk: "evening", dawn: "dawn", night: "night", day: "day" };
/** how a thing is, in the words its drawing knows */
const HOW: [RegExp, After][] = [[/\b(?:half|in two)\b/, "half"], [/\b(?:torn|ripped)\b/, "torn"], [/\b(?:broken|smashed|cracked|shattered|wrecked|crushed|in pieces)\b/, "broken"], [/\b(?:burnt out|went out|unlit|lamp out|\bout)$/, "out"], [/\b(?:burning|lit|glowing|on fire)\b/, "lit"], [/\b(?:closed|shut)\b/, "closed"], [/\bopen\b/, "open"], [/\bempty\b/, "empty"], [/\bfull\b/, "full"], [/\b(?:wet|soaked)\b/, "wet"], [/\bdirty\b/, "dirty"], [/\bfolded\b/, "folded"], [/\bcut\b/, "cut"], [/\blid off\b/, "bare"]];
const howOf = (state: string | undefined): After | undefined => { const h = (state ?? "").split(";").slice(1).join(" ").trim(); return h ? HOW.find(([r]) => r.test(h))?.[1] : undefined; };

/** The names of the plan as the stage knows names: one plain English word or two, the thing itself in it ("talwar", a sword, is "sword") */
function named(p: Plan): Plan {
  const used = new Set([...p.people.map((x) => x.id), ...p.places.flatMap((x) => [x.id, ...(x.has ?? [])])]), to = new Map<string, string>();
  for (const x of p.things) { const kind = slug(x.kind, 24), own = x.id.split("-"), kinds = kind.split("-"); let id = own.some((w) => kinds.some((k) => k === w || k === `${w}s` || `${k}s` === w)) ? slug(x.id, 32) : kind || slug(x.id, 32); for (let n = 2; used.has(id); n++) id = `${kind}-${n}`; used.add(id); if (id !== x.id) to.set(x.id, id); }
  if (!to.size) return p;
  const w = (v: string) => v.replace(/[a-z0-9][a-z0-9-]*/g, (x) => to.get(x) ?? x), key = (o?: Record<string, string>, val = true) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [to.get(k) ?? k, val ? w(v) : v])) : o);
  return { ...p, things: p.things.map((x) => ({ ...x, id: to.get(x.id) ?? x.id })), scenes: p.scenes.map((s) => ({ ...s, start: key(s.start), end: key(s.end)!, see: key(s.see, false), actions: (s.actions ?? []).map((a) => ({ ...a, who: to.get(a.who) ?? a.who, ...(a.to ? { to: w(a.to) } : {}), ...(a.with ? { with: w(a.with) } : {}) })) })) };
}

/** One sentence of the record for each scene of the plan: a sentence that goes to several places is cut at the word of each */
function cutBy(plan: Plan, said: Sentence[]): { sentences: Sentence[]; scenes: Scene[] } {
  const sentences: Sentence[] = [], scenes: Scene[] = [];
  for (const s of said) {
    const parts = plan.scenes.filter((x) => Number(x.n) === s.n), all = wordsOf(s.text), n = all.length;
    let from = 0; parts.forEach((x, k) => {
      const next = parts[k + 1], hits = next ? [...(next.actions ?? []).map((a) => a.word ?? ""), ...Object.keys(next.names ?? {})].map((w) => (w ? wordAt(s.text, w) : -1)).filter((i) => i > from) : [], to = !next ? n : Math.min(n - (parts.length - 1 - k), Math.max(from + 1, hits.length ? Math.min(...hits) : Math.round((n * (k + 1)) / parts.length)));
      sentences.push({ ...s, n: sentences.length + 1, text: parts.length === 1 ? s.text : all.slice(from, to).join(" "), ...(s.from >= 0 ? { from: s.from + (parts.length === 1 ? 0 : from), to: parts.length === 1 ? s.to : s.from + to - 1 } : {}) }); scenes.push(x); from = to;
    });
  }
  return { sentences, scenes };
}

/** what the air of a place is, and no thing in it */
const AIRY: [RegExp, string][] = [[/^(?:fire|flames?|blaze)$/, "fire"], [/^(?:smoke|smoke cloud)$/, "smoke"], [/^(?:flood|flood water|floodwater)$/, "flood"], [/^(?:rain|raindrops?)$/, "rain"], [/^(?:fog|mist)$/, "fog"], [/^(?:snow|snowflakes?)$/, "snow"]];
/** a "place" that is one piece of another place: nobody walks about in a haystack */
const PIECE = /\b(?:hay ?(?:stack|pile)|heap|bed|bench|table|chair|sofa|desk|stool|tree|ladder|well|door|window|gate|goal|net|spot|stairs?|staircase|cupboard|wardrobe|box|cage|stands?)$/;
function placed(p: Plan): Plan {
  // ("a hand lit a lamp" is the hand of somebody, not one more person: whoever has that thing next, else the first one there is)
  for (const h of p.people.filter((x) => /^(?:hands?|fingers?|arm|voice|shadow)$/.test(x.id) || /\b(?:hand|arm|voice|shadow) only\b|^(?:an? )?(?:adult |human )?hand\b/i.test(x.look ?? ""))) {
    const rest = p.people.filter((x) => x !== h), has = p.things.filter((x) => p.scenes.some((s) => (s.end[x.id] ?? "").includes(` ${h.id}`))).map((x) => x.id), whose = rest.find((x) => p.scenes.some((s) => has.some((t) => (s.end[t] ?? "").includes(` ${x.id}`)))) ?? rest[0]; if (!whose) continue;
    const w = (v: string) => v.replace(new RegExp(`(?<![\\w-])${h.id}(?![\\w-])`, "g"), whose.id), st = (o?: Record<string, string>) => { if (!o) return o; const { [h.id]: own, ...more } = o, l = Object.fromEntries(Object.entries(more).map(([k, v]) => [k, w(v)])); if (own && own !== "gone" && (l[whose.id] ?? "gone") === "gone") l[whose.id] = w(own); return l; };
    p = { ...p, people: rest, scenes: p.scenes.map((s) => ({ ...s, start: st(s.start), end: st(s.end)!, see: st(s.see), feel: st(s.feel), actions: (s.actions ?? []).map((a) => ({ ...a, who: a.who === h.id ? whose.id : a.who, ...(a.to ? { to: w(a.to) } : {}) })) })) };
  }
  // fire, smoke and flood are what the place is like; the plan's own word for the air stands beside them
  const airy = new Map(p.things.flatMap((x) => { if (/^(?:water|water drops?|drops?(?: of water)?|dust|air|light|sound|shadow of .*)$/.test(x.kind.toLowerCase().trim())) return [[x.id, "none"] as const]; const a = AIRY.find(([r]) => r.test(x.kind.toLowerCase().trim()))?.[1]; return a ? [[x.id, a] as const] : []; })), out = (st?: Record<string, string>) => (st ? Object.fromEntries(Object.entries(st).filter(([k]) => !airy.has(k))) : st);
  let scenes = p.scenes.map((s) => { const a = [...airy].find(([id, k]) => (s.end[id] ?? "gone") !== "gone" && (k === "fire" || k === "flood"))?.[1] ?? [...airy].find(([id, k]) => k !== "none" && (s.end[id] ?? "gone") !== "gone" && !AIR[s.air ?? ""])?.[1]; return airy.size ? { ...s, ...(a ? { air: a } : {}), start: out(s.start), end: out(s.end)!, actions: (s.actions ?? []).filter((x) => !airy.has(x.who)).map((x) => ({ ...x, ...(x.with && airy.has(x.with) ? { with: undefined } : {}), ...(x.to && airy.has(x.to) ? { to: undefined } : {}) })), see: out(s.see) } : s; });
  // (a tree that speaks is still a tree of the place)
  const trees = p.people.filter((x) => /^(?:(?:old|big|talking|magic) )*(?:tree|plant|flower|bush)\b/.test(x.kind.toLowerCase())); if (trees.length) p = { ...p, people: p.people.filter((x) => !trees.includes(x)), places: p.places.map((b) => { const mine = trees.filter((x) => scenes.some((s) => s.place === b.id && [s.end[x.id], s.start?.[x.id]].some((v) => v && v !== "gone")) && !/plant|flower/.test(x.kind)); return mine.length ? { ...b, has: [...new Set([...(b.has ?? []).filter((h) => !mine.some((x) => h === x.id || /tree$/.test(h) && /tree/.test(x.id))), ...mine.map((x) => x.id)])] } : b; }), things: [...p.things, ...trees.filter((x) => /plant|flower/.test(x.kind)).map((x) => ({ id: x.id, kind: x.kind, look: x.look }))] };
  const things = p.things.filter((x) => !airy.has(x.id)), small = p.places.filter((x) => PIECE.test(x.kind.toLowerCase()) && !/room|yard|shop|house|floor/.test(x.kind)), big = p.places.filter((x) => !small.includes(x)); if (!small.length || !big.length) return { ...p, things, scenes };
  const host = new Map(small.map((x) => { const i = scenes.findIndex((s) => s.place === x.id), near = [...scenes.slice(0, Math.max(0, i))].reverse().concat(scenes.slice(i + 1)).find((s) => big.some((b) => b.id === s.place)); return [x.id, near?.place ?? big[0].id]; })); scenes = scenes.map((s) => ({ ...s, place: host.get(s.place) ?? s.place }));
  return { ...p, things: things.filter((x) => !small.some((q) => q.id === x.id)), scenes, places: big.map((b) => ({ ...b, has: [...new Set([...(b.has ?? []), ...small.filter((x) => host.get(x.id) === b.id && !things.some((q) => q.kind === x.kind)).flatMap((x) => [x.id, ...(x.has ?? [])])])] })) };
}

export function storyFrom(plan0: Plan, t0: SceneTimeline): PlanStory | null {
  const plan = placed(named(plan0)), notes: string[] = [], { sentences, scenes } = cutBy(plan, lines(t0)); if (!scenes.length || sentences.length !== scenes.length) return null;
  const last: Mark = { s: sentences.length, k: 1 }, people = new Map(plan.people.map((x) => [x.id, x])), things = new Map(plan.things.map((x) => [x.id, x])), has = new Set(plan.places.flatMap((x) => x.has ?? [])), places = new Set(plan.places.map((x) => x.id)), ids = new Set([...people.keys(), ...things.keys(), ...has]);
  const human = (id: string) => HUMAN.test(people.get(id)?.kind ?? "") && !ANIMAL.test(people.get(id)!.kind);
  // ── how somebody is, and where a thing is
  const isOf = (id: string, state: string, here: string): Is => {
    const v = state.trim(); if (v === "gone") return { pose: "gone" };
    const by = /^carried by ([\w-]+)/.exec(v)?.[1]; if (by && people.has(by)) return /shoulder/.test(v) || (people.get(by)!.count ?? 1) > 1 ? { pose: "ride", rel: "on", of: by } : { pose: "lie", rel: "in", of: by };
    const pose = ((POSE as readonly string[]).includes(v.split(/[\s;]/)[0]) ? v.split(/[\s;]/)[0] : "stand") as Pose, w = whereOf(v, ids, here), of = w.of === id ? undefined : w.of;
    // (on somebody's back or shoulder: along with them)
    if (of && people.has(of) && w.rel === "on") return { pose: pose === "ride" || !human(id) ? (pose === "stand" ? "sit" : pose) : "ride", rel: "on", of };
    return { pose, ...(w.far && pose === "stand" ? { far: true as const } : of ? { rel: w.rel ?? "at", of } : {}) };
  };
  const UP = /^(?:air|mid-?air|sky|ceiling)$/;
  type Spot = { hold?: Omit<Hold, "thing">; lie?: { rel: Rel; of: string } } | null;
  const spotOf = (id: string, state: string, here: string, all: Record<string, string> = {}, deep = 0): Spot => {
    /* (what hangs on a stick somebody carries is carried by them) */ const by = /^(?:carried|held) by ([\w-]+)/.exec(state.trim())?.[1]; if (by && people.has(by)) return { hold: { who: by, at: /shoulder|back/.test(state) ? "back" : "hand" } };
    if (deep < 3) { const o = whereOf(state.trim(), ids, here).of; if (o && o !== id && things.has(o) && !/^gone/.test(state)) { const q = spotOf(o, all[o] ?? "gone", here, all, deep + 1); if (q?.hold) return { hold: { who: q.hold.who, at: "hand" } };
      // (what lies in, on or under a small thing is where that is: a pot or a stick is no furniture and nobody builds one)
      if (!FURNITURE.test(`${o} ${things.get(o)!.kind}`)) { if (q) return q; const who = scenes.flatMap((x) => x.actions ?? []).filter((x) => x.with === o && people.has(x.who) && /^(?:carry|hold|take|lift|pull)$/.test(x.verb)).map((x) => x.who).find((w) => (all[w] ?? "gone") !== "gone"); return who ? { hold: { who, at: "hand" } } : { lie: { rel: "on", of: "ground" } }; } } }
    const v = state.trim(); if (v === "gone") return null; const worn = /^worn by ([\w-]+)/.exec(v)?.[1], w: Where = worn ? { rel: "on", of: worn } : whereOf(v, ids, here), text = `${id} ${things.get(id)?.kind ?? ""}`;
    if (w.of && people.has(w.of)) {
      const part = w.mine ?? "", at: HoldAt | undefined = /\bhands\b|arms|lap/.test(part) ? "hands" : /hand|arm\b/.test(part) ? "hand" : /head|hair/.test(part) ? "head" : /neck/.test(part) ? "neck" : /back|shoulder|body/.test(part) ? "back" : /mouth|beak|teeth/.test(part) ? "mouth" : /feet|foot/.test(part) ? "foot" : /pocket/.test(part) ? "pocket" : /eyes|face|nose/.test(part) ? "eyes" : undefined;
      if (at) return { hold: { who: w.of, at } };
      if (worn || w.rel === "on") return { hold: { who: w.of, at: /shoe|boot|sandal|slipper/.test(text) ? "foot" : /scarf|necklace|garland|medal|tie\b/.test(text) ? "neck" : /glass|mask|goggle/.test(text) ? "eyes" : /glove/.test(text) ? "hands" : wornKindOf(text) || /hat|cap|crown|helmet|turban/.test(text) ? "head" : /bag|sack|cloak|cape|blanket|quiver|shield|basket/.test(text) ? "back" : "hand" } };
      if (w.rel === "in") return { hold: { who: w.of, at: "hands" } };
    }
    if (w.of && UP.test(w.of) && !/lamp|light/.test(text)) return { lie: { rel: "above", of: "ground" } }; if (/^(?:fl(?:y|ying)|float(?:ing)?|falling)\b.*\bair\b/.test(v)) return { lie: { rel: "above", of: "ground" } };
    return { lie: { rel: w.rel ?? "on", of: w.of && !GROUND.test(w.of) ? w.of : "ground" } };
  };
  const asText = (q: Spot) => (!q ? "gone" : q.hold ? `${q.hold.at === "hand" || q.hold.at === "hands" ? "in" : "on"} ${q.hold.who} ${q.hold.at}` : `${q.lie!.rel} ${q.lie!.of}`);

  // ── the played story, out of the states alone
  const is: Told["is"] = {}, holds: Told["holds"] = [], lies: Told["lies"] = {}, feel: Told["feel"] = {}, world: Told["world"] = [], time: Told["time"] = [], deeds: Told["deeds"] = [], see: Must[] = [], beats: Beat[] = [];
  const less = (a: Mark, b: Mark) => a.s < b.s || (a.s === b.s && a.k < b.k - 1e-9), eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const open = <T>(l: Span<T>[], a: Mark, v: T) => { const e = l[l.length - 1]; if (e) { if (eq(e.v, v)) return; if (!less(e.a, a)) { e.v = v; const p = l[l.length - 2]; if (p && eq(p.v, v)) { l.pop(); p.b = last; } return; } e.b = a; } l.push({ a, b: last, v }); };
  const now = new Map<string, Spot>(), live = new Map<string, Span<unknown>>();
  const move = (id: string, a: Mark, q: Spot) => { if (eq(now.get(id) ?? null, q)) return; now.set(id, q); const e = live.get(id); if (e) { if (less(e.a, a)) e.b = a; else { const h = holds.indexOf(e as never); if (h >= 0) holds.splice(h, 1); else lies[id] = (lies[id] ?? []).filter((x) => x !== e); } live.delete(id); } if (lies[id] && !lies[id].length) delete lies[id]; if (!q) return; if (q.hold) { const s = { a, b: last, v: { thing: id, ...q.hold } }; holds.push(s); live.set(id, s); } else { const s = { a, b: last, v: q.lie! }; (lies[id] ??= []).push(s); live.set(id, s); } };
  const firstStart = scenes[0].start ?? {}, start: Rec["start"] = {}, first: Rec["things"] = {}; for (const id of people.keys()) { const v = isOf(id, firstStart[id] ?? "gone", scenes[0].place); start[id] = v; is[id] = [{ a: { s: 1, k: 0 }, b: last, v: { ...v, place: scenes[0].place } }]; } for (const id of things.keys()) { const q = spotOf(id, firstStart[id] ?? "gone", scenes[0].place, firstStart); first[id] = asText(q); move(id, { s: 1, k: 0 }, q); }

  let air = "", hour = ""; const how = new Map<string, After | undefined>(); for (const id of [...things.keys(), ...has]) how.set(id, howOf(firstStart[id]));
  scenes.forEach((sc, i) => {
    const s = i + 1, text = sentences[i].text, n = Math.max(1, wordsOf(text).length), at0: Mark = { s, k: 0 }, here = sc.place, before = i ? scenes[i - 1] : null, mine: Deed[] = [];
    const h = TIME[sc.time ?? ""] ?? "day"; if (h !== hour) { hour = h; open(time, at0, h); }
    // (how it is as the sentence begins: a jump between two scenes is no movement)
    const from: Record<string, string> = { ...(before?.end ?? {}), ...(sc.start ?? {}) };
    for (const id of people.keys()) { const v = isOf(id, from[id] ?? "gone", here), was = is[id].at(-1)!.v; if (i && (sc.start || was.place !== here)) open(is[id], at0, { ...v, place: v.pose === "gone" ? was.place : here }); }
    if (i) for (const id of things.keys()) if (sc.start || before!.place !== here) move(id, at0, spotOf(id, from[id] ?? "gone", here, from));
    // the deeds, each at its word, one after the other
    let k0 = -1; const acts = (sc.actions ?? []).filter((a) => ids.has(a.who) || places.has(a.who)), marks = acts.map((a) => { const w = a.word ? wordAt(text, a.word) : -1, k = Math.min(0.94, Math.max(w < 0 ? k0 + 0.12 : w / n, k0 + 0.07, 0)); k0 = k; return { s, k }; });
    const lastOf = (f: (a: Action) => boolean) => { for (let j = acts.length - 1; j >= 0; j--) if (f(acts[j])) return j; return -1; }, one = (v?: string) => { const x = String(v ?? "").split("+")[0].trim().replace(/^far /, ""); return x && ids.has(x) ? x : undefined; };
    const turn = new Map<string, number>(); for (const id of ids) { const own = lastOf((a) => a.who === id), done = lastOf((a) => one(a.with) === id || one(a.to) === id); turn.set(id, things.has(id) || has.has(id) ? Math.max(own, done) : own >= 0 ? own : done); }
    const keyId = Object.keys(sc.see ?? {})[0], keyAt = Math.max(0, acts.findIndex((a) => a.who === keyId));
    acts.forEach((a, j) => {
      const at = marks[j], to = one(a.to), tool = one(a.with), who = a.who, me = people.has(who), end = me && turn.get(who) === j ? isOf(who, sc.end[who] ?? "gone", here) : undefined, then: Record<string, Is | string> = {}; let after: After | undefined;
      const was = me ? is[who].at(-1)!.v : undefined, gone = end?.pose === "gone";
      // (on the way: who comes is there from that word, who sits down before they stand up again sits)
      if (me && was!.pose === "gone" && !gone) open(is[who], at, { ...(end ?? { pose: "stand" }), place: here });
      else if (me && !end && /^(?:sit|lie|kneel|stand|crawl|swim)$/.test(a.verb)) open(is[who], at, { pose: a.verb as Pose, ...(to && has.has(to) ? { rel: "on" as const, of: to } : {}), place: here });
      else if (me && !end && a.verb === "climb" && to) open(is[who], at, { pose: "climb", rel: "on", of: to, place: here });
      else if (end) open(is[who], gone ? { s, k: 0.98 } : at, { ...end, place: gone ? was!.place : here });
      for (const id of people.keys()) if (id !== who && turn.get(id) === j && !acts.some((b) => b.who === id)) { const v = isOf(id, sc.end[id] ?? "gone", here), w = is[id].at(-1)!.v; if (!eq({ ...v, place: w.place }, w)) { open(is[id], v.pose === "gone" ? { s, k: 0.98 } : at, { ...v, place: v.pose === "gone" ? w.place : here }); then[id] = v; } }
      for (const id of things.keys()) {
        const uses = tool === id || to === id && !tool || who === id; if (turn.get(id) !== j) { /* (in the hand meanwhile) */ if (uses && me && /^(?:take|takeoff|lift|catch|hold|carry|pull)$/.test(a.verb)) { move(id, at, { hold: { who, at: "hand" } }); then[id] = `in ${who} hand`; } continue; }
        const q = spotOf(id, sc.end[id] ?? "gone", here, sc.end); if (eq(now.get(id) ?? null, q)) continue;
        if (!q && me && a.verb === "eat") { move(id, at, { hold: { who, at: "hand" } }); move(id, { s, k: Math.min(0.99, at.k + 0.45) }, null); } else move(id, !q && gone ? { s, k: 0.98 } : at, q); then[id] = asText(q);
      }
      for (const id of [tool, to, who]) { if (!id || people.has(id) || turn.get(id) !== j) continue; const h1 = howOf(sc.end[id]); if (h1 && h1 !== how.get(id)) { after ??= h1; } how.set(id, h1 ?? how.get(id)); }
      const d: Deed = { who, do: (!me && /\b(?:sinks?|sinking|sank|goes under|falls?|tumbles?|topples?)\b/.test(a.does) ? "fall" : a.verb) as Deed["do"], how: a.does, ...(to && to !== who ? { to } : {}), ...(tool && tool !== who ? { with: tool } : {}), word: a.word ?? "", ...(end ? { end } : {}), ...(Object.keys(then).length ? { then } : {}), ...(after && (AFTER as readonly string[]).includes(after) ? { after } : {}), ...(j === keyAt ? { key: true as const } : {}) };
      mine.push(d); deeds.push({ ...d, n: deeds.length, at });
      const others = [to, ...Object.keys(then)].filter((x): x is string => !!x && people.has(x) && x !== who), with2 = [tool, to, me ? undefined : who].filter((x): x is string => !!x && !people.has(x));
      see.push({ s, deed: deeds.length - 1, who: [...new Set([...(me ? [who] : []), ...others])], ...(with2.length ? { things: [...new Set(with2)] } : {}), what: a.does, a: at, b: { s, k: Math.min(1, at.k + 0.45) }, strict: j === keyAt });
    });
    // whatever else is different when the sentence is over
    const close = marks.at(-1) ?? { s, k: 0.4 };
    for (const id of people.keys()) { const v = isOf(id, sc.end[id] ?? "gone", here), w = is[id].at(-1)!.v; if (!eq({ ...v, place: w.place }, w)) open(is[id], close, { ...v, place: v.pose === "gone" ? w.place : here }); }
    for (const id of things.keys()) move(id, close, spotOf(id, sc.end[id] ?? "gone", here, sc.end));
    // the air and the light of the place
    const w = AIR[sc.air ?? ""] ?? "", inside = !!plan.places.find((x) => x.id === here)?.inside, a1 = before && before.place === here && w && w !== air ? close : at0, key = `${here}|${w}`;
    if (key !== `${before?.place}|${air}`) { for (const x of world) if (!less(x.b, last)) x.b = a1; if (w && !(w === "dark" && !inside)) world.push({ a: a1, b: last, v: { what: w, ...(sc.air === "sandstorm" ? { how: "sand" } : {}), place: here } }); } air = w;
    for (const [id, f] of Object.entries(sc.feel ?? {})) if (people.has(id) && (FEEL as readonly string[]).includes(f)) open((feel[id] ??= []), at0, f as Feel);
    if (sentences[i].says) see.push({ s, who: [sentences[i].says!], what: `${sentences[i].says} says it`, a: at0, b: { s, k: 1 }, strict: true, says: true });
    // (what must be noticed is in the picture, also when nobody does anything)
    Object.keys(sc.see ?? {}).filter((id) => ids.has(id) && !acts.some((a) => a.who === id) && (has.has(id) || (sc.end[id] ?? "gone") !== "gone")).slice(0, 2).forEach((id) => see.push({ s, who: people.has(id) ? [id] : [], ...(people.has(id) ? {} : { things: [id] }), what: sc.see![id], a: at0, b: { s, k: 1 }, strict: !acts.length }));
    const about = Object.keys(sc.see ?? {}).find((id) => ids.has(id)) ?? acts[0]?.who ?? [...people.keys()][0];
    beats.push({ s, place: here, time: h, ...(about ? { about } : {}), deeds: mine, ...(sc.feel ? { feel: Object.fromEntries(Object.entries(sc.feel).filter(([id, f]) => people.has(id) && (FEEL as readonly string[]).includes(f))) as Record<string, Feel> } : {}) });
  });
  see.sort((p, q) => (less(p.a, q.a) ? -1 : less(q.a, p.a) ? 1 : 0));

  const told: Told = { is, holds, lies, feel, world, time, deeds, see };
  const rec: Rec & { told: Told } = {
    v: 1, by: "ai", sentences, start, things: first, beats, told,
    places: plan.places.map((x) => ({ id: x.id, what: [x.kind, x.look, x.around && !x.inside ? `with ${x.around}` : ""].filter(Boolean).join(", ").slice(0, 160), in: !!x.inside, time: TIME[scenes.find((q) => q.place === x.id)?.time ?? ""] ?? "day", has: (x.has ?? []).filter((q) => q !== x.id) })),
    cast: plan.people.map((x) => ({ id: x.id, what: human(x.id) ? (x.look ?? x.kind).slice(0, 90) : `${x.kind}, ${(x.look ?? "").slice(0, 70)}`, ...((x.count ?? 1) > 1 ? { n: x.count } : {}), ...sexed(x.kind === "human" ? (x.look ?? x.id) : x.id, x.look ?? "", sentences) })),
  };
  const cut = recut(peopled(t0, plan, rec, human), rec), done = { ...cut.rec, told } as Rec & { told: Told };
  return { rec: done, told, timeline: castOf(done, cut.timeline, told), source: "ai", notes, plan, looks: Object.fromEntries(plan.things.map((x) => [x.id, lookOf(x)])) };
}
/** What the drawers are told: the plain name where the prop kit knows the thing (with its colour), else everything the plan says of it */
function lookOf(x: Plan["things"][number]): string {
  const kind = /saucer/.test(x.kind) ? "small plate" : x.kind, many = (x.count ?? 1) > 1 ? `${x.count} ` : "", colour = /\b(?:red|blue|green|yellow|white|black|brown|gr[ea]y|orange|pink|purple|golden|gold|silver)\b/.exec(x.look ?? "")?.[0];
  return namedWhole(kind) || matchProp(kind).id ? `${many}${colour && !kind.includes(colour) ? `${colour} ` : ""}${kind}` : `${many}${kind}, ${x.look ?? ""}`.slice(0, 118);
}
const sexed = (id: string, what: string, l: Sentence[]): Pick<Rec["cast"][number], "sex" | "age"> => { const q = sexAge({ id, what }, l); return { ...(q.gender ? { sex: q.gender } : {}), ...(q.age ? { age: q.age } : {}) }; };

/** The reel with the people of the plan, and nobody else; a voice somebody had in the draft stays theirs */
function peopled(t: SceneTimeline, plan: Plan, rec: Rec, human: (id: string) => boolean): SceneTimeline {
  const speaks = new Set(rec.sentences.flatMap((s) => (s.says ? [s.says] : []))), characters = plan.people.filter((x) => human(x.id) && (x.count ?? 1) < 2).flatMap((x) => {
    const had = (t.characters ?? []).find((c) => c.id === x.id), c = rec.cast.find((q) => q.id === x.id)!, p = CharacterSchema.safeParse({ ...(had ? { voice: had.voice } : {}), id: x.id, name: had?.name || x.id.replace(/-/g, " ").slice(0, 24), gender: c.sex ?? had?.gender ?? "male", age: c.age ?? "adult", look: `${x.look ?? ""}. Wears ${x.wears ?? "everyday clothes"}` }); return p.success ? [p.data] : []; });
  const more = (t.characters ?? []).filter((c) => speaks.has(c.id) && !characters.some((x) => x.id === c.id));
  const cast = plan.people.map((x) => ({ id: x.id, role: `${x.look || x.kind}. Wears ${x.wears ?? "everyday clothes"}`, personality: "", delivery: t.production?.cast.find((c) => c.id === x.id)?.delivery ?? "" }));
  return { ...t, characters: [...characters, ...more], things: [], ...(t.production ? { production: { ...t.production, cast } as typeof t.production } : {}), scenes: t.scenes.map((s) => ({ ...s, cast: [], acts: [], visual: null, kpi: null })) as SceneTimeline["scenes"] };
}

/** The story of a reel by its blueprint; null when none came that can be used, and the reel goes the old way */
export async function tellPlan(call: Caller | null, t: SceneTimeline, until: number): Promise<PlanStory | null> {
  if (!call) return null;
  t = healed(t);
  try { const l = lines(t), got = await planFor(call, l.map((s) => `${s.says ? `[${s.says} says] ` : ""}${s.text}`), until); if (!got) return null; const s = storyFrom(got.plan, t); if (s) s.notes.push(...got.gaps.map((g) => `blueprint: ${g}`)); return s; }
  catch (e) { console.warn(`[blueprint] not used: ${e instanceof Error ? e.message : e}`); return null; }
}
