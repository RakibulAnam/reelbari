import type { Carrier, Purpose } from "../../../remotion/stage/cam";
import type { DirectorProfile, Moment } from "../../looks/direction/types";
import { isStrict, temperOf } from "./moments";
import { isEmpty } from "./setups";

/** what each side the picture may be on cuts to when one thing goes on for long: talk, and everything else */
const TURNS: Record<DirectorProfile["telling"]["withWhom"], { talk: Purpose[]; ride: Purpose[]; deed: Purpose[] }> = {
  doer: { talk: ["talk", "deed", "talk", "listen"], ride: ["ride", "talk", "deed", "ride"], deed: ["deed", "result", "deed", "look"] },
  watcher: { talk: ["talk", "listen", "place", "talk"], ride: ["ride", "look", "talk", "ride"], deed: ["look", "deed", "result", "place"] },
  narrator: { talk: ["talk", "result", "place", "talk"], ride: ["ride", "place", "talk", "ride"], deed: ["deed", "result", "place", "deed"] },
  crowd: { talk: ["talk", "listen", "deed", "talk"], ride: ["ride", "deed", "talk", "ride"], deed: ["deed", "deed", "result", "crowd"] },
  victim: { talk: ["listen", "talk", "look", "talk"], ride: ["ride", "listen", "ride", "look"], deed: ["deed", "result", "listen", "deed"] },
};
/** the longest one picture stands: a patient director longer than a quick one, but nobody so long that the eye goes looking for the next thing */
const longest = (q: { seconds: number; max: number }): number => Math.max(3.6, Math.min(q.max, 5, q.seconds * 1.15));
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** the most of a scene that nobody may be in the picture: whoever speaks is seen for the greater part of the line */
const HIDDEN = 0.32;
/** which carriers there is something for: a thing or hands only with a thing in the story */
const there = (m: Moment) => (c: Carrier) => (c === "thing" || c === "hands" ? !!m.thing : c === "reaction" ? !!m.who : true);

/**
 * The same moments as this director tells them: what is shown first and by what, how late the person comes, who is seen
 * while somebody talks, how often there is something new. Only the SHOWING is ordered anew: words, voices and the length
 * of the reel are never touched. A strict must (moments.ts isStrict) keeps its own time and shows its people.
 * The ids of one moment's parts are "m4.1", "m4.1b", "m4.1c". seconds: of each scene
 */
export function tell(m: readonly Moment[], p: DirectorProfile, seconds: readonly number[]): Moment[] {
  const T = p.telling, turns = TURNS[T.withWhom], out: Moment[] = []; const gone = new Map<number, number>(); let talks = 0;
  const list = m.map((x) => ({ ...x }));
  // a joke is given its time: the moment it lands in takes it from the one that follows (or, for who freezes before, the one before)
  list.forEach((x, k) => {
    if (!x.joke || x.real) return; const sec = seconds[x.scene] ?? 4, next = list[k + 1], h = p.holdAfterJoke / sec;
    if (next && next.scene === x.scene && !isStrict(next) && T.hold !== "before") { const give = Math.min(h, Math.max(0, next.t1 - next.t0 - 0.9 / sec)); x.t1 = next.t0 = r3(x.t1 + give); }
  });
  // whose side he is on: with the victim or the storyteller we meet the person first and the place second
  for (let k = 0; k + 1 < list.length; k++) {
    const a = list[k], b = list[k + 1], sec = seconds[a.scene] ?? 4;
    if (a.purpose !== "place" || !a.newPlace || b.scene !== a.scene || b.purpose !== "talk" || T.withWhom !== "victim" && T.withWhom !== "crowd") continue;
    const d = Math.min(1.9, (b.t1 - a.t0) * sec * 0.55) / sec, mid = r3(a.t0 + d), end = r3(Math.min(b.t1, Math.max(a.t1, mid + 1.2 / sec)));
    if (b.t1 - end > 0.2 / sec && (b.t1 - end) * sec < 0.9) continue;
    const place = { ...a, t0: mid, t1: end, newPlace: false }; list.splice(k, 2, { ...b, t0: a.t0, t1: mid, newPlace: false }, place, ...(b.t1 - end > 0.02 ? [{ ...b, id: `${b.id}z`, t0: end }] : [])); k += 1;
  }
  for (const x of list) {
    const sec = seconds[x.scene] ?? 4, d = (x.t1 - x.t0) * sec, plan = p.tempers[temperOf(x)], strict = isStrict(x), first = x.scene === 0 && x.t0 < 0.01;
    const line = plan.reveal?.[x.purpose] ?? T.reveal[x.purpose] ?? ["person"], told = line.filter((c) => there(x)(c) && (T.shows.includes(c) || !x.must || isEmpty(c)));
    if (strict) { out.push({ ...x, by: "person" }); continue; }
    const parts: Moment[] = [], put = (o: Partial<Moment>, a: number, b: number) => parts.push({ ...x, ...o, id: parts.length ? `${x.id}${"bcdefgh"[parts.length - 1]}` : x.id, t0: r3(x.t0 + a / sec), t1: r3(x.t0 + b / sec), newPlace: x.newPlace && !parts.length, must: x.must && (!parts.length || !!o.must) });
    let at = 0;
    // something else comes before the person: a light, a shadow, a shoe, the empty room. Not longer than he may keep them from us
    const lead = told[0] ?? "person", hide = Math.min(T.delay.max, d * Math.min(0.5, T.delay.share)), left = isEmpty(lead) ? HIDDEN * Math.min(1, T.delay.share * 2) * sec - (gone.get(x.scene) ?? 0) : 9, room = Math.min(left, first ? Math.min(1.3, Math.max(0.85, Math.min(d * 0.5, 0.45 + T.delay.max / 2))) : hide);
    // (in the hook something new comes within 1.3 s; who likes to keep us waiting takes all of it, who does not cuts sooner)
    // (what stands in for them for the whole moment is in `shows`; a light or an empty place alone never carries it to the end)
    // (a patient director does not take a short moment apart: then the person has all of it)
    if (lead !== "person" && d - room >= (first ? 0.85 : Math.max(0.85, Math.min(1.5, plan.min * 0.8))) && room >= 0.7 && (first || x.purpose !== "talk") && x.purpose !== "close-out") { if (isEmpty(lead)) gone.set(x.scene, (gone.get(x.scene) ?? 0) + room); put({ by: lead, must: x.must && T.shows.includes(lead) }, 0, room); at = room; }
    const rest = told.filter((c) => c !== lead), by: Carrier = at ? rest.find((c) => !isEmpty(c) && T.shows.includes(c)) ?? "person" : !isEmpty(lead) && T.shows.includes(lead) && (x.purpose === "listen" || x.purpose === "thing" || x.purpose === "result" || x.purpose === "turn" || d < 1.5) ? lead : "person";
    const cap = longest(plan), long = d - at, seq = x.purpose === "talk" ? turns.talk : x.purpose === "ride" ? turns.ride : x.purpose === "deed" || x.purpose === "crowd" ? turns.deed : null;
    const want = x.purpose === "talk" && temperOf(x) === "comic" ? p.talk : plan.seconds, change = Math.max(plan.change, 1), most = Math.max(want, change), fit = Math.max(1, Math.min(4, Math.round(long / most)));
    // never longer than he can hold it, and never a piece shorter than can be read
    const n = seq ? Math.min(Math.max(fit, long > cap ? Math.ceil(long / cap) : 1), Math.max(1, Math.floor(long / Math.max(0.95, Math.min(plan.min, 1.5))))) : long > cap + 0.3 ? 2 : 1;
    // while a line is said the first part is its speaker's more often than not, so an uneven share of time goes to them
    const from = seq === turns.talk ? talks++ : 0, w = Array.from({ length: n }, (_, k) => (n > 1 && seq?.[(k + (from % 2 && n < 4 ? 1 : 0)) % seq.length] === "talk" ? 1.25 : 1)), sum = w.reduce((a, b) => a + b, 0); let t = at;
    for (let k = 0; k < n; k++) {
      const pur = seq ? (n === 1 ? x.purpose : seq[(k + (from % 2 && n < 4 ? 1 : 0)) % seq.length]) : x.purpose, e = k === n - 1 ? d : t + (long * w[k]) / sum;
      const other = pur === "listen" && x.to ? { who: x.to, to: x.who } : {}, c = pur === x.purpose ? (k === 0 ? by : "person") : (T.reveal[pur] ?? ["person"]).filter((q) => there(x)(q) && !isEmpty(q))[0] ?? "person";
      put({ purpose: pur, ...other, by: c, ...(k === 0 && x.must ? { must: true } : {}) }, t, e); t = e;
    }
    // the parts of a listen, a look and a thing that nobody is there for fall back to the person
    out.push(...parts.map((q) => (q.purpose === "listen" && !q.to && x.purpose === "talk" ? { ...q, purpose: "talk" as const } : q)));
  }
  return leaned(calm(shown(ending(out, p, seconds), p, seconds), p, seconds), p, seconds);
}
/** Seconds by which each director cuts before (minus) or after the moment something new begins: one runs into it, one waits until it is over. Nobody else's rhythm is his. */
const LEAN: Record<DirectorProfile["cutOn"], number> = { stroke: -0.85, hit: -0.55, word: -0.25, beat: 0.05, movement: 0.42, pose: 0.65, light: 0.95 };
function leaned(l: Moment[], p: DirectorProfile, seconds: readonly number[]): Moment[] {
  for (let k = 1; k < l.length; k++) { const a = l[k - 1], b = l[k], sec = seconds[b.scene] ?? 4; if (a.scene !== b.scene || isStrict(a) || isStrict(b) || b.purpose === "close-out" && isEmpty(b.by)) continue; // (the empty end has its own time: ending)
    const at = Math.max(a.t0 + 0.95 / sec, Math.min(b.t1 - 0.95 / sec, isEmpty(a.by) ? Math.max(b.t0, a.t0 + HIDDEN) : 1, b.t0 + LEAN[p.cutOn] / sec)); if (at > a.t0 + 0.9 / sec && at < b.t1 - 0.9 / sec) a.t1 = b.t0 = r3(at); }
  return l;
}
/** the last second: the people, and then, when there is time, what he lets us keep (the light, the empty place, a border, a note) */
function ending(l: Moment[], p: DirectorProfile, seconds: readonly number[]): Moment[] {
  const m = l.at(-1), T = p.telling.delay, by = p.telling.reveal["close-out"]?.[0]; if (!m || m.purpose !== "close-out" || !by || by === "person") return l; const sec = seconds[m.scene] ?? 4, d = (m.t1 - m.t0) * sec;
  if (!isEmpty(by)) { m.by = by; return l; } if (d < 2.2) { const b = l.at(-2); if (!b || b.scene !== m.scene || isStrict(b) || (b.t1 - b.t0) * sec < 1.9) return l; }
  // the light goes and the place stays empty only after the last word; who hides more leaves it longer
  const mid = r3(1 - Math.max(0.95, Math.min(1.35, T.share * 2.6, sec * 0.38)) / sec), before = d < 2.2 ? [] : [{ ...m, t1: mid, by: "person" as const, purpose: "talk" as const }]; if (d < 2.2) l.at(-2)!.t1 = mid; return [...l.slice(0, -1), ...before, { ...m, id: `${m.id}y`, t0: mid, by }];
}
/** how soon he comes near a thing that has just changed hands: only who counts hands, things or drawings among what he shows */
function shown(l: readonly Moment[], p: DirectorProfile, seconds: readonly number[]): Moment[] {
  const by = (p.telling.reveal.thing ?? ["person"]).find((c) => c !== "person" && p.telling.shows.includes(c)); if (!by) return [...l];
  return l.flatMap((x, k): Moment[] => { const b = l[k - 1], sec = seconds[x.scene] ?? 4, d = (x.t1 - x.t0) * sec; if (!b || b.purpose !== "thing" || !isStrict(b) || !b.thing || !b.to || isStrict(x) || b.scene !== x.scene || d < 2 || x.purpose === "close-out" && d < 2.4) return [x];
    const mid = r3(x.t0 + Math.min(1.1, d * 0.45) / sec); return [{ ...x, id: `${b.id}g`, purpose: "thing", who: b.to, to: undefined, thing: b.thing, by, t1: mid, must: false, cue: undefined, joke: undefined, newPlace: false }, { ...x, t0: mid }]; });
}
/** what each purpose weighs when two short parts become one picture */
const WEIGHT: Partial<Record<Purpose, number>> = { hook: 9, "close-out": 8, turn: 7, scale: 6, contact: 6, thing: 5, listen: 4, ride: 3, place: 3, crowd: 3, look: 2, result: 2 };
/** A patient director does not cut because something could be shown: parts under his shortest shot become one, as long as he can hold it. What comes before the person stays a picture of its own. */
function calm(l: Moment[], p: DirectorProfile, seconds: readonly number[]): Moment[] {
  const out = [...l], sec = (m: Moment) => (m.t1 - m.t0) * (seconds[m.scene] ?? 4), lead = (m: Moment) => !!m.by && m.by !== "person" && m.purpose !== "listen" && (m.purpose !== "close-out" || isEmpty(m.by));
  for (;;) {
    let best = -1, bestD = Infinity;
    for (let k = 0; k + 1 < out.length; k++) { const a = out[k], b = out[k + 1]; if (a.scene !== b.scene || isStrict(a) || isStrict(b) || lead(a) || lead(b)) continue; const pa = p.tempers[temperOf(a)], pb = p.tempers[temperOf(b)], d = sec(a) + sec(b), least = Math.min(pa.min, pb.min), most = Math.min(Math.max(pa.max, pb.max), longest(pa)); if (Math.min(sec(a), sec(b)) < least * 0.9 && d <= most && d < bestD) { best = k; bestD = d; } }
    if (best < 0) return out; const a = out[best], b = out[best + 1], main = (WEIGHT[a.purpose] ?? 1) + (a.must ? 2 : 0) >= (WEIGHT[b.purpose] ?? 1) + (b.must ? 2 : 0) ? a : b; out.splice(best, 2, { ...main, t0: a.t0, t1: b.t1, newPlace: a.newPlace, must: a.must || b.must, ...(a.joke || b.joke ? { joke: true } : {}), ...(a.cue || main === b ? { cue: main === b && best && a.t0 === 0 ? undefined : a.cue } : {}) });
  }
}
