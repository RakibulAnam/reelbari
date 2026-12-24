import type { SceneTimeline } from "../../../remotion/schema";
import type { Purpose } from "../../../remotion/stage/cam";
import type { Staging } from "../../../remotion/stage/types";
import { worldIn } from "../../../remotion/world";
import type { Moment, Temper } from "../../looks/direction/types";
import type { Ev, Ledger } from "../ledger";
import { factsOf, type Facts } from "./facts";
import { doerAt, mustWins, type Musts } from "./musts";
import { mendedHints, mendedLedger, mendedReel, why } from "./safe";

/** a real catastrophe: no gag in it, no face on the wave */
const DISASTER = /\b(?:tsunami|flood(?:s|ed|ing)?|earthquake|cyclone|hurricane|landslide|shipwreck|famine)\b|সুনামি|বন্যা|ভূমিকম্প|ঘূর্ণিঝড়|জলোচ্ছ্বাস|দুর্ভিক্ষ|লঞ্চডুবি/i;
/** how hot a moment is says which temper of the director it gets: 0 tender, 1 light, 2 tense, 3 action */
export const temperOf = (m: Pick<Moment, "heat">): Temper => (["tender", "comic", "tense", "action"] as const)[m.heat];

/** a piece of a scene that must be seen in one go, in seconds; rank: who wins where two meet */
type Win = { a: number; b: number; purpose: Purpose; who?: string; to?: string; thing?: string; must: boolean; frame?: string[]; cue?: Moment["cue"]; rank: number; joke?: boolean; heat?: Moment["heat"] };
const SHORT = 0.7;
/** words that point at something that moves: "there it goes!" */
const POINTS = new RegExp(/\b(?:there|here) (?:it|he|she|they) (?:goes?|comes?|is|are)\b|\b(?:look|watch|see)(?: at)? (?:it|that|them|him|her)\b|\bit(?:'s| is) (?:moving|flying|going up|lifting|leaving|taking off)\b|(?:ওই|ঐ|এই) ?(?:যে|তো|দেখ)\S*|দেখো|দেখুন|(?:চলে|উড়ে|ছুটে) (?:গেল|যাচ্ছে|যায়)/.source.normalize("NFC"), "i");
const r3 = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000;
const uniq = (l: (string | undefined)[]): string[] => [...new Set(l.filter((x): x is string => !!x))];

function heatOf(t: SceneTimeline, staging: Staging, f: Facts): Moment["heat"] {
  const tone = staging.tone, reg = tone?.shots?.[String(f.i)]?.register ?? tone?.register, mood = t.brief?.scenes?.[f.i]?.emotion, sh = f.shot, acts = t.scenes[f.i]?.acts ?? [];
  if (sh.combat || f.moving && (sh.travel?.with?.length ?? 0) > 0 || (sh.actions ?? []).some((a) => a.kind === "hit" || a.kind === "kick") || acts.some((a) => a.do === "run" || a.do === "hit" || a.do === "kick" || a.do === "jump")) return 3;
  if (reg === "grave" || mood === "sad" || acts.some((a) => a.do === "hug")) return 0;
  if (reg === "tense" || mood === "nervous" || mood === "shock" || mood === "angry" || sh.weather === "storm") return 2;
  return 1;
}

/**
 * What the story asks to be seen, the same for every style: the moments of a scene lie end to end and fill it, times are
 * shares of the scene. hints: what fights, rides and shadow acts need seen (they no longer write the camera).
 *
 * A must with `frame` is one of the strict ones: a hand-over, a blow, a fall, a boarding, both vehicles of a chase,
 * somebody new who comes in. All in `frame` are in the picture, in ONE shot, from t0 to t1. A must without `frame` (the
 * hook, a new place, a reaction, the turn, the end) may be shown by any carrier the director counts.
 *
 * musts: what the story record wants seen, for each scene. With them the deeds come from there and from nowhere else.
 */
export function momentsOf(t: SceneTimeline, staging: Staging, ledger: Ledger, hints: readonly Moment[] = [], musts?: Musts): Moment[] {
  const whole = (l: Moment[]): Moment[] => { if (l.some((m) => !(m.t0 >= 0 && m.t1 >= m.t0 && m.t1 <= 1))) throw new Error("a moment without a time"); return l; };
  try { return whole(readMoments(t, staging, ledger, hints, musts)); } catch (e) { console.warn(`[shots] the reel is mended before its moments are read: ${why(e)}`); }
  // it never throws: what is broken is left out, and if even that does not help each scene is one moment
  const m = mendedReel(t, staging);
  try { return whole(readMoments(m.t, m.staging, mendedLedger(ledger), mendedHints(hints), musts)); } catch (e) { console.warn(`[shots] one moment a scene: ${why(e)}`); }
  return m.staging.shots.map((_, i): Moment => ({ id: `m${i}.0`, t0: 0, t1: 1, purpose: i ? "deed" : "hook", must: !i, heat: 1, scene: i, newPlace: !i }));
}
function readMoments(t: SceneTimeline, staging: Staging, ledger: Ledger, hints: readonly Moment[], musts?: Musts): Moment[] {
  const led = !!musts?.some((l) => l.length);
  const facts = factsOf(t, staging), people = new Set((t.characters ?? []).map((c) => c.id)), comic = staging.tone ? staging.tone.register === "comic" : (t.script?.genres ?? []).some((g) => /comed|comic|funny/i.test(g));
  const words = t.scenes.map((s) => `${s.voiceover} ${s.shot ?? ""}`).join(" "), real = (led ? staging.shots.some((s) => worldIn(s)?.forces?.some((x) => /^(?:flow|quake|shake|spread)$/.test(x.kind) && x.power >= 2)) : DISASTER.test(words)) && !comic, met = new Set<string>(); let turned = false, flown = -1;
  const beats = t.scenes.map((_, i) => t.brief?.scenes?.[i]?.beat), turnAt = beats.includes("turn") ? beats.indexOf("turn") : beats.includes("payoff") && facts.length > 1 ? beats.lastIndexOf("payoff") : facts.length > 2 ? Math.round((facts.length - 1) * 0.72) : -1;
  return facts.flatMap((f): Moment[] => {
    const { sec, shot: sh, i } = f, heat = heatOf(t, staging, f), sc = t.scenes[i], last = i === facts.length - 1, cast = f.here.filter((w) => people.has(w)), W: Win[] = [], events = led ? [] : ledger.scenes?.[i]?.events ?? [], doer = (s: number) => f.say ?? doerAt(musts?.[i], f, s) ?? cast[0];
    if (led) for (const w of mustWins(musts![i] ?? [], f)) { const a = Math.max(0, w.a), b = Math.min(sec, w.b); if (b - a > 0.2) W.push({ ...w, a, b }); }
    const add = (w: Win) => { const a = Math.max(0, w.a), b = Math.min(sec, w.b); if (b - a > 0.2) W.push({ ...w, a, b }); };
    // ── what must be seen whole ──
    if (!led) (sh.actions ?? []).forEach((ac, act) => {
      const at = ac.t * sec, both = uniq([ac.who, ac.to && f.here.includes(ac.to) ? ac.to : undefined]), cue = { act };
      if (ac.kind === "give") add({ a: at - 0.45, b: at + 0.65, purpose: "thing", who: ac.who, to: ac.to, thing: ac.thing, must: true, frame: uniq([ac.who, ac.to, ac.thing]), cue, rank: 5 });
      else if (ac.kind === "lift") { flown = sh.set ?? 0; add({ a: at - 0.4, b: Math.max(at + 1.6, sec), purpose: "scale", who: ac.who ?? ac.to, must: true, ...(both.length ? { frame: both } : {}), cue, rank: 5, heat: 3 }); }
      else if (ac.kind === "drop") add({ a: at - 0.4, b: at + 0.75, purpose: "contact", who: ac.who, thing: ac.thing, must: true, frame: uniq([ac.who, ac.thing]), cue, rank: 4 });
      else if (both.length) add({ a: at - 0.55, b: at + 0.75, purpose: "contact", who: ac.who ?? ac.to, ...(ac.to ? { to: ac.to } : {}), thing: ac.thing, must: true, frame: both, cue, rank: 5 });
    });
    if (sh.combat) { const c = sh.combat, a = c.t * sec, b = Math.min(sec, (c.t + c.d) * sec); add({ a: a - 0.3, b, purpose: "contact", who: c.fighters[0], to: c.fighters[1], must: true, frame: uniq(c.fighters.filter((x) => f.here.includes(x))), rank: 4, heat: 3 }); }
    // somebody gets on or off: until the last foot is where it belongs
    const climbs = Object.entries(sh.actors ?? {}).flatMap(([who, ks]) => { const l = [...ks].sort((a, b) => a.t - b.t); return l.flatMap((k, n) => (k.by === "climb" && k.at ? [{ who, a: l[n - 1]?.at ? Math.max(l[n - 1].t, k.t - 0.25) : k.t - 0.1, b: k.t }] : [])); });
    const on = events.filter((e): e is Extract<Ev, { do: "board" | "alight" }> => e.do === "board" || e.do === "alight");
    if (climbs.length && f.vehicles.length) for (const who of uniq(climbs.map((c) => c.who))) { const mine = climbs.filter((c) => c.who === who), ev = on.find((e) => e.who === who), v = ev && f.vehicles.includes(ev.v) ? ev.v : f.aboard[who] ?? f.vehicles[0]; add({ a: Math.min(...mine.map((c) => c.a)) * sec - 0.2, b: Math.max(...mine.map((c) => c.b)) * sec + 0.3, purpose: "contact", who, must: true, frame: uniq([who, v]), rank: 6 }); }
    else for (const e of on) if (f.here.includes(e.who) && f.vehicles.length) add({ a: sec * 0.1, b: sec * 0.6, purpose: "contact", who: e.who, must: true, frame: uniq([e.who, f.vehicles.includes(e.v) ? e.v : f.vehicles[0]]), rank: 6 });
    // arms round each other
    const hug = led ? undefined : (sc?.acts ?? []).find((a) => a.do === "hug" && f.here.includes(a.who));
    if (hug) { const st = (sh.steps ?? []).filter((s) => (s.who === hug.who || s.who === hug.to) && s.target && f.here.includes(s.target.split(".")[0])), a = st.length ? Math.min(...st.map((s) => s.t)) * sec : sec * 0.35, b = st.length ? Math.max(...st.map((s) => s.t + s.d)) * sec : sec * 0.8, to = hug.to && f.here.includes(hug.to) ? hug.to : cast.find((w) => w !== hug.who); const z = last ? Math.max(1.6, sec - 1.5) : sec, a1 = Math.min(a - 0.2, z - 1.2); if (to) add({ a: a1, b: Math.min(z, Math.max(a + 1, b + 0.2)), purpose: "contact", who: hug.who, to, must: true, frame: uniq([hug.who, to]), rank: 5, heat: 0 }); }
    // the first look at somebody new; `off` to the stage is a way in
    for (const e of f.enters) if (people.has(e.who) && i > 0) { const fresh = !met.has(e.who), a = e.t * sec; add({ a: a - 0.05, b: a + (fresh ? 1.5 : 1.1), purpose: "deed", who: e.who, must: fresh, ...(fresh && !led ? { frame: [e.who] } : {}), rank: fresh ? 4 : 2 }); }
    if (!led && i > 0 && f.say && people.has(f.say) && !met.has(f.say) && !f.enters.some((e) => e.who === f.say)) add({ a: 0, b: Math.min(1.5, sec * 0.5), purpose: "talk", who: f.say, must: true, frame: [f.say], rank: 3 });
    // both vehicles of a chase, once in every scene of it
    if (f.moving && f.vehicles.length > 1) add({ a: sec * 0.35, b: sec * 0.35 + Math.min(2, sec * 0.4), purpose: "ride", who: sh.travel?.driver, must: true, frame: [...f.vehicles], rank: 4, heat: 3 });
    // what leaves the ground, and what the words point at while it moves, is held in the picture from its first moment to its last
    { const points = !led && POINTS.test(sc?.voiceover ?? ""), what = f.machines.filter((m) => m.leaves || m.goes && points).map((m) => m.id), rides = points && f.moving ? f.vehicles : [], who = f.say ?? cast[0], held = uniq([...what, ...rides]).slice(0, 3);
      if (held.length) { const parts = what.length && sec > 3.6 ? [[0, sec / 2], [sec / 2, sec]] : [[0, Math.min(sec, 3.6)]]; for (const [a, b] of parts) add({ a, b, purpose: what.length ? "scale" : "ride", who, must: true, frame: uniq([...held, ...(what.length ? [who] : [])]), rank: 5, heat: 3 }); } }
    // something huge, or very many: small people and it in one picture
    const w = worldIn(sh), wave = w?.forces?.find((x) => x.power >= 2 && x.size >= 4);
    if (wave) add({ a: wave.t * sec - 0.4, b: Math.min(sec, (wave.t + Math.min(wave.d, 0.5)) * sec + 0.4), purpose: "scale", who: f.say ?? cast[0], must: true, rank: 4, heat: 3 });
    // what somebody looks or points at
    for (const s of (sh.steps ?? []).filter((x) => x.do === "look" && x.target && !x.target.startsWith("self")).slice(0, 1)) add({ a: s.t * sec, b: s.t * sec + 1.1, purpose: "look", who: s.who, ...(f.here.includes(s.target!.split(".")[0]) ? { to: s.target!.split(".")[0] } : {}), thing: f.thing === s.target ? s.target : undefined, must: false, rank: 1 });
    // hints of the planners that used to write the camera
    for (const h of hints) if (h.scene === i) add({ a: h.t0 * sec, b: h.t1 * sec, purpose: h.purpose, who: h.who, to: h.to, thing: h.thing, must: h.must, frame: h.frame, cue: h.cue, rank: h.must ? 5 : 2, heat: h.heat, joke: h.joke });
    // the reel's own bones: the hook, the turn, the answer in somebody's face, the end
    const acted = Math.max(0, ...W.filter((x) => x.rank >= 4).map((x) => x.b)), silent = cast.find((x) => x !== f.say), focus = t.brief?.scenes?.[i]?.focus, re = (sc?.reacts ?? []).filter((r) => f.here.includes(r.who));
    const joke = !real && (comic || heat === 1) && (re.some((r) => r.do === "laugh" || r.do === "facepalm" || r.do === "jeer") || comic && (beats[i] === "turn" || beats[i] === "payoff"));
    if (i === 0 && sec > 1.8) add({ a: 0, b: sec - 2.8 < 0.95 ? sec : Math.min(2.8, Math.max(1.9, sec * 0.6)), purpose: "hook", who: doer(0) ?? f.here[0], thing: f.thing, must: true, rank: 3 });
    if (last) add({ a: sec - Math.min(1.7, sec * 0.4), b: sec, purpose: "close-out", who: doer(sec), must: true, rank: 3, joke: joke && !re.length });
    if (i === turnAt && !turned && f.here.length) { turned = true; const a = Math.max(sec * 0.5, acted + 0.05), b = last ? sec - Math.min(1.7, sec * 0.4) : sec; if (b - a > 0.8) add({ a, b: Math.min(b, a + 2.2), purpose: "turn", who: focus && f.here.includes(focus) ? focus : doer((a + b) / 2), must: true, rank: 3, joke }); }
    if (re.length && !last) { const b = sec, a = Math.max(sec - 1.5, Math.min(acted, sec - 0.9)); add({ a, b, purpose: "listen", who: re[0].who, ...(f.say && f.say !== re[0].who ? { to: f.say } : {}), must: true, rank: 3, joke }); }
    // ── end to end ──
    // the strongest take their place first; a weaker one gets what is left of its own time, or nothing: then the stronger one shows it
    const strict = (q: Win) => q.must && !!q.frame?.length, row: Win[] = [];
    for (const x of [...W].sort((p, q) => q.rank - p.rank || p.a - q.a)) {
      const hit = row.filter((p) => p.a < x.b - 0.04 && p.b > x.a + 0.04).sort((p, q) => p.a - q.a); if (!hit.length) { row.push(x); continue; }
      const p = hit[0], all = uniq([...(p.frame ?? []), ...(x.frame ?? [])]);
      // two that cannot be parted are one picture, unless that is too long to hold or too many to frame
      if (hit.length === 1 && strict(p) && strict(x) && Math.max(p.b, x.b) - Math.min(p.a, x.a) <= 4.2 && all.length <= 5) { const nb = row.filter((q) => q !== p); p.a = Math.max(Math.min(p.a, x.a), ...nb.filter((q) => q.b <= p.a + 0.04).map((q) => q.b)); p.b = Math.min(Math.max(p.b, x.b), ...nb.filter((q) => q.a >= p.b - 0.04).map((q) => q.a)); p.frame = all; p.thing ??= x.thing; continue; }
      let from1 = x.a; const free: [number, number][] = []; for (const h of hit) { if (h.a > from1) free.push([from1, h.a]); from1 = Math.max(from1, h.b); } if (x.b > from1) free.push([from1, x.b]);
      const best = x.purpose === "close-out" || x.purpose === "listen" ? free.at(-1) : [...free].sort((q, r) => r[1] - r[0] - (q[1] - q[0]))[0];
      if (best && best[1] - best[0] >= (x.must ? 0.55 : SHORT)) row.push({ ...x, a: best[0], b: best[1] }); else if (strict(x) && all.length <= 6) p.frame = all;
    }
    row.sort((p, q) => p.a - q.a);
    const fill = (a: number, b: number): Win[] => {
      const lead = doer((a + b) / 2), pair = f.say ? silent : cast.find((w) => w !== lead), base = { must: false, rank: 0 } as const, out: Win[] = []; let x = a;
      if (a < 0.05 && f.newPlace && i > 0) { const d = b - a > 3 ? Math.min(2.2, (b - a) * 0.5) : b - a; out.push({ a, b: a + d, purpose: f.moving ? "ride" : "place", who: lead, ...base, must: true }); x = a + d; }
      if (b - x > 0.05) out.push({ a: x, b, purpose: f.say ? "talk" : f.moving ? "ride" : cast.length > 3 || f.crowd && !cast.length ? "crowd" : f.here.length ? "deed" : "place", who: lead ?? f.here[0], ...(pair ? { to: pair } : {}), thing: f.thing, ...base });
      return out;
    };
    const tiles: Win[] = []; let x = 0;
    for (const q of row) { if (q.a - x >= SHORT + 0.15) tiles.push(...fill(x, q.a)); else if (q.a > x) { const p = tiles.at(-1); if (p && !(p.must && p.frame)) p.b = q.a; else q.a = x; } tiles.push(q); x = q.b; }
    if (sec - x >= SHORT + 0.15) tiles.push(...fill(x, sec)); else if (tiles.length) tiles.at(-1)!.b = sec; else tiles.push(...fill(0, sec));
    for (const w0 of cast) met.add(w0);
    const up = flown === (sh.set ?? 0) && !(sh.actions ?? []).some((a) => a.kind === "lift");
    return tiles.map((q, n): Moment => ({ id: `m${i}.${n}`, t0: r3(q.a / sec), t1: r3(q.b / sec), purpose: up && (q.purpose === "deed" || q.purpose === "place") ? "scale" : q.purpose, ...(q.who ? { who: q.who } : {}), ...(q.to ? { to: q.to } : {}), ...(q.thing ?? f.thing ? { thing: q.thing ?? f.thing } : {}), must: q.must, heat: q.heat ?? heat, scene: i, newPlace: f.newPlace && n === 0, ...(q.joke ? { joke: true } : {}), ...(q.frame?.length ? { frame: q.frame } : {}), ...(q.cue ? { cue: q.cue } : {}), ...(real ? { real: true } : {}) }));
  });
}
/** a must that has to show the very people and things of its `frame`, in one shot */
export const isStrict = (m: Pick<Moment, "must" | "frame">): boolean => m.must && !!m.frame?.length;
