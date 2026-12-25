import { pieceId } from "../brief";
import type { SceneTimeline } from "../../../remotion/schema";
import type { CamView, Carrier, MoveKind, SetupId } from "../../../remotion/stage/cam";
import type { Box3 } from "../../../remotion/stage/camera3";
import type { CamKey, Shot, Staging } from "../../../remotion/stage/types";
import { JOINS } from "../../../remotion/transitions/styles";
import type { DirectorProfile, Moment, Proposal, Wish } from "../../looks/direction/types";
import type { Ledger } from "../ledger";
import { AFTER, cutTimes, ticksOf, wordStarts, type Clock } from "./clock";
import { chance, stepCost, tooAlike, type Fingerprint, type Used } from "./cost";
import { factsOf, looksOf, type Facts, type Look } from "./facts";
import { boxesIn, camOf, projectCam, EMPTY_BOX, faultsAt, quickCam, restaged, sightOf, thingBox, type Fault, type Sight } from "./guards";
import { isStrict, momentsOf } from "./moments";
import { facingOf, pictured, type Pictured } from "./look";
import { mendReel } from "./edges";
import { feelMusts, FEELS, newsOf } from "./feels";
import { fewEmpty, namedIn, othersToo, speakersSeen, type Musts } from "./musts";
import { mendedHints, mendedLedger, mendedReel, why } from "./safe";
import { AIRY, candidatesOf, carrierIn, carries, hasNeeds, isEmpty, isFlat, type Cand } from "./setups";
import { tell } from "./tell";

export type Planned = {
  cam: CamKey[]; join?: Shot["join"];
  /** the parts the keys were made from, in order: goes into `shot.told`, retimeShots and the checks read it */
  told?: Moment[];
  /** what the style adds for itself (StyleOwn.plan): goes into `shot.own[style]` */
  own?: unknown;
};
export type Plan = { shots: Planned[]; notes: string[]; fallbacks: number; /** of how many keys */ keys: number; /** what this reel used, for the customer's next one (palette and place are the caller's) */ used: Pick<Fingerprint, "style" | "opening" | "ending" | "signatures" | "joke"> };

/** a proposal of the style in the row of choices: it stands for several parts at once */
type Page = { p: Proposal; from: number; to: number; first: Used; last: Used; /** its pictures, each with its share of the page */ parts: { c: Cand; w: number }[] };
type State = { c: Cand; side: 1 | -1 };
type Cell = { m: Moment; f: Facts; /** seconds of the reel */ a: number; b: number; /** the next part of the same place */ fresh: boolean; /** the last picture that starts in time to show a new place */ sets: boolean; bodies: Box3[]; vehicles: Box3[]; raised: string[]; /** who sits: they are never left out of a picture their seat is in */ seated: string[]; looks: Look[] };

const MOST = 10;
/** what it costs to open or to end like one of this customer's last reels */
const USED = 11;
/** how often a picture that is not good through the real lens is chosen again, before it is the plain wide */
const ROUNDS = 8;
/** how many of his next best set-ups are tried where a picture does not hold through the real lens */
/** pictures looked at for one reel before the search for better ones gets short: somebody waits for it */
const LOOKS = 260;
const TRIES = 12;
/** a thing in a hand is at most this share of the picture's height: the hands and the arm that hold it are in it too, and an arm that swings a little stays there */
const INSERT = 0.15;
/** a machine is held whole below this share (lensframe.ts) */
const WHOLE = 0.38;
/** the largest a body is drawn while nobody feels anything new: feet and hair are in it, with air */
const CALM = 0.6;
const r3 = (v: number) => Math.round(v * 1000) / 1000, r5 = (v: number) => Math.round(v * 1e5) / 1e5;
const uniq = (l: (string | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))];
/** the word an older reader has for a size */
const WORD: Record<Cand["size"], CamKey["size"]> = { est: "wide", scale: "wide", wide: "wide", two: "two", full: "medium", medium: "medium", close: "close", insert: "insert" };

export function clockOf(t: SceneTimeline, sh: Shot, i: number, sec: number, from: number, p: DirectorProfile, own?: Clock["ticks"]): Clock {
  return { sec, fps: t.fps || 30, words: wordStarts(t.scenes[i], sec), acts: [...(sh.actions ?? []), ...(sh.cues ?? [])].map((a) => a.t * sec), ticks: own?.length ? own : ticksOf(p, t.scenes[i], sh, sec, from), own: !!own?.length, after: AFTER[p.cutOn] };
}

/** The camera of the whole reel, one entry a shot. After it nothing writes `sh.cam`. fallbacks: shots that ended as plain `wide-front`. Same input and seed, same plan. */
export function shoot(t: SceneTimeline, staging: Staging, o: Order): Plan {
  try { return planReel(t, staging, o); } catch (e) { const said = why(e), m = mendedReel(t, staging), had = Array.isArray(staging?.shots) ? staging.shots : [], keep = (i: number): Planned => ({ cam: Array.isArray(had[i]?.cam) && had[i].cam.length ? had[i].cam : [{ t: 0, size: "wide" }] });
    // it never throws: a broken reel is mended and planned; if that fails too every shot keeps the camera it has, and it is said
    try { const p = planReel(m.t, m.staging, { ...o, ledger: mendedLedger(o.ledger), hints: mendedHints(o.hints) }); return { ...p, shots: had.map((_, i) => p.shots[i] ?? keep(i)), notes: [`the reel was mended before it was planned: ${said}`, ...p.notes] }; }
    catch (e2) { return { shots: had.map((_, i) => keep(i)), notes: [`no plan, the camera is as it was: ${said}; ${why(e2)}`], fallbacks: had.length, keys: 0, used: { style: o.profile.id, opening: "", ending: "", signatures: [], joke: o.profile.telling.joke } }; } }
}
type Order = { profile: DirectorProfile; ledger: Ledger; wishes?: Wish[]; seed: number; hints?: readonly Moment[]; recent?: Fingerprint[]; /** scenes that are only seen from afar, whatever the director would like (a safety rule) */ far?: readonly number[]; /** what the story record wants seen, for each scene (musts.ts) */ musts?: Musts };
function planReel(t: SceneTimeline, staging: Staging, o: Order): Plan {
  const { profile: p, seed } = o, facts = factsOf(t, staging), secs = facts.map((f) => f.sec), flat = isFlat(p.projection), notes: string[] = [], people = new Set((t.characters ?? []).map((c) => c.id));
  // (a vehicle cannot be taken out of the picture: without its people it would drive about empty, so there somebody is always seen)
  const asIs: Musts = o.musts?.some((l) => l.length) ? facts.map((f) => o.musts![f.i] ?? []) : [], led = asIs.length > 0;
  // (a feeling that is news is a must like a deed: the record tells it by the actors' own keys)
  const hot = led ? newsOf(t, staging, secs) : [], felt = led ? feelMusts(hot, asIs, secs, (i) => facts[i].newPlace, (i, w) => facts[i].here.includes(w) && !facts[i].locked) : [], musts: Musts = led ? asIs.map((l, i) => [...l, ...felt[i]]) : [], told0 = tell(momentsOf(t, staging, o.ledger, o.hints, musts), p, secs);
  const told = (led ? speakersSeen(fewEmpty(othersToo(told0, musts, facts, people, p), musts, facts, (i) => (facts[i].locked ? [] : looksOf(t, staging, i)), p), musts, facts) : told0).map((m) => (isEmpty(m.by) && (facts[m.scene].vehicles.length || facts[m.scene].borne.length) ? { ...m, by: "person" as const } : m));
  // ── when: every part finds its word or its act, and the frame this director may cut on ──
  // (who cuts on a movement, a pose, the light or the beat does not wait for a word)
  const near = p.cutOn === "word" || p.cutOn === "hit" || p.cutOn === "stroke" ? 0.45 : 0.2;
  const live: Moment[][] = facts.map((f) => {
    const mine = told.filter((m) => m.scene === f.i), words = wordStarts(t.scenes[f.i], f.sec);
    for (const m of mine) if (m.t0 > 0 && m.cue?.act === undefined && words.length > 2) { const at = m.t0 * f.sec - AFTER[p.cutOn]; let w = 0; words.forEach((x, k) => { if (Math.abs(x - at) < Math.abs(words[w] - at)) w = k; }); if (w && Math.abs(words[w] - at) < (isEmpty(m.by) ? 0.05 : near)) m.cue = { word: w }; }
    return mine;
  });
  // nobody cuts to a place that everybody has just left: the picture before it stands until the scene is over
  if (led) facts.forEach((f, i) => { if (f.locked || f.vehicles.length) return; const looks = looksOf(t, staging, i), l = live[i]; for (let k = l.length - 1; k > 0; k--) { const m = l[k], mine = looks.filter((q) => q.t >= m.t0 - 0.02 && q.t <= m.t1 + 0.02); if (isEmpty(m.by) || isStrict(m) || !mine.length || mine.filter((q) => q.bodies.some((b) => people.has(b.who))).length >= mine.length * 0.5) continue; const b = l[k - 1]; /* of the two, whoever speaks stays */ if (f.say && m.who === f.say && b.who !== f.say && !isStrict(b)) { m.t0 = b.t0; l.splice(k - 1, 1); } else { b.t1 = m.t1; l.splice(k, 1); } } });
  // a saved shot holds twelve keys, and a page of the style may bring more than one: ten parts at most, the least of them goes first
  for (const l of live) while (l.length > MOST) { let w = -1; l.forEach((m, k) => { if (k && !isStrict(m) && m.purpose !== "close-out" && (w < 0 || +m.must < +l[w].must || m.must === l[w].must && m.t1 - m.t0 < l[w].t1 - l[w].t0)) w = k; }); w = w < 0 ? l.length - 1 : w; l[w - 1].t1 = l[w].t1; l.splice(w, 1); }
  const context = (i: number) => ({ t, staging, scene: i, seed, seconds: secs[i] });
  const asked = facts.map((f) => { if (f.locked || !p.own) return null; try { return p.own.propose({ ...context(f.i), moments: live[f.i] }); } catch (e) { notes.push(`scene ${f.i + 1}: the style's own pages were left out: ${e instanceof Error ? e.message : e}`); return null; } });
  // (a part there is no room for as planned is no part of the plan; `skip` is for what a recording makes too short)
  const times = facts.map((f) => { const c = clockOf(t, f.shot, f.i, f.sec, f.from, p, asked[f.i]?.ticks); for (;;) { const l = cutTimes(live[f.i], c); if (!l.some((x) => x.skip)) return l; live[f.i] = live[f.i].filter((_, k) => !l[k].skip); } });
  const cells: Cell[] = facts.flatMap((f) => { if (f.locked) return []; const looks = looksOf(t, staging, f.i), ms = live[f.i];
    return ms.map((_, k): Cell => { const a = times[f.i][k].at, b = times[f.i][k + 1]?.at ?? f.sec, prev = facts[f.i - 1]; return { m: ms[k], f, a: f.from + a, b: f.from + b, fresh: k === 0 && (f.i === 0 || f.newPlace || !!prev?.locked), sets: f.newPlace && a < 3.2 && (times[f.i][k + 1]?.at ?? 9) >= 3.2, looks, ...turnedTo(f, a, b, boxesIn(looks, a / f.sec, b / f.sec)) }; }); });
  function turnedTo<B extends { bodies: Box3[] }>(f: Facts, a: number, b: number, l: B): B { if (!led || !l.bodies.length) return l; try { const h = facingOf(t, staging, f.i, (a + b) / 2 / f.sec, l.bodies.slice(0, 6).map((x) => x.who)); return { ...l, bodies: l.bodies.map((x) => (h[x.who] === undefined ? x : { ...x, heading: h[x.who] })) }; } catch { return l; } }
  if (!cells.length) return { shots: staging.shots.map((s) => ({ cam: s.cam })), notes, fallbacks: 0, keys: 0, used: { style: p.id, opening: "", ending: "", signatures: [], joke: p.telling.joke } };

  // ── what can be chosen ──
  const cands = candidatesOf(p), states: State[] = cands.flatMap((c) => (c.yaw ? ([1, -1] as const).map((side) => ({ c, side })) : [{ c, side: 1 as const }])), last = cells.length - 1;
  /** while the world carries somebody (they swim, climb, surf, fall, are in a flood) every picture has a person in it, whatever the set-up would show */
  const seen = (q: Cell, frame: string[]): string[] => { if (!q.f.borne.length || frame.some((w) => people.has(w))) return frame; const here = q.bodies.map((b) => b.who), w = [q.m.who, q.f.say, ...q.f.borne].find((x) => x && q.f.borne.includes(x) && here.includes(x)); return w ? [...frame, w] : frame; };
  const frameOf = (q: Cell, c: Cand, by: Carrier | undefined): string[] => {
    const m = q.m, here = q.bodies.map((b) => b.who), who = m.who && here.includes(m.who) ? m.who : f0(q), at = (l: (string | undefined)[]) => uniq(l).filter((w) => here.includes(w) || q.f.vehicles.includes(w) || q.f.machines.some((x) => x.id === w));
    if (aboardNear(q, c)) return uniq((isStrict(m) ? m.frame! : [who, m.to, q.f.carried[who ?? ""]]).filter((w) => here.includes(w ?? "")));
    if (isStrict(m)) return uniq([...m.frame!.filter((w) => w === m.thing || at([w]).length), ...here.filter((w) => m.frame!.includes(q.f.aboard[w])), ...(!led && ["est", "wide", "scale"].includes(c.size) ? here.slice(0, 7) : [])]);
    if (isEmpty(by)) return []; if (c.size === "insert") return m.thing ? [m.thing] : at([who]);
    // on a vehicle a wide or a two holds the vehicle as well; a mounted camera only its riders
    const ride = (w?: string) => (w ? q.f.aboard[w] : undefined);
    if (c.size === "est" || c.size === "wide" || c.size === "scale" || c.angle === "top") { const all = at([who, ...q.f.vehicles, ...here]).slice(0, 9); return !led || c.size !== "wide" || c.angle === "top" || q.f.vehicles.length || ["place", "crowd", "scale", "ride"].includes(m.purpose) ? all : company(q, c, all); }
    if (c.size === "two") { const to = m.to && here.includes(m.to) ? m.to : nearest(q, who); return at(ride(who) ? [who, ride(who), ...here.filter((w) => ride(w) === ride(who))] : [who, to]); }
    if (c.id === "ride-mount") return at([who, ...here.filter((w) => ride(w) && ride(w) === ride(who))]).slice(0, 3);
    // (whoever is carried is seen with the one who carries them, or a child hangs in the air)
    return at([who, who ? q.f.carried[who] : undefined]);
  };
  /** Whoever speaks or acts on a boat or a cart is looked at, not the boat: held whole it is all a phone shows. The ride itself keeps its own wide pictures. */
  const aboardNear = (q: Cell, c: Cand): boolean => { const who = isStrict(q.m) ? q.m.frame![0] : q.m.who ?? q.f.say; return led && !!who && !!q.f.aboard[who] && c.size !== "est" && c.size !== "scale" && c.size !== "insert" && c.size !== "close" && c.angle !== "top" && (isStrict(q.m) || !!q.f.say && ["talk", "turn", "listen", "look", "hook", "result", "deed"].includes(q.m.purpose)) && !(isStrict(q.m) && q.m.frame!.some((w) => q.f.vehicles.includes(w))); };
  /** below these the lens holds the whole vehicle (stage/lensframe.ts): a real lens and a drawn row each have their own */
  const rideShare = (): number => r3((/^(?:lens|cards)$/.test(p.projection) ? 0.7 : 0.5) + 0.2 * p.faces.share);
  /** a wide picture holds as many of them as leave the one it is about large enough to read, whoever stands nearest first: three people along a whole wall are three dots */
  const company = (q: Cell, c: Cand, all: string[]): string[] => {
    const me = q.bodies.find((b) => b.who === all[0]); if (!me || all.length < 2) return all; const least = Math.max(0.24, c.share[0] * 0.92), core = uniq([all[0], q.f.carried[all[0]]]), near = all.filter((w) => !core.includes(w)).map((w) => q.bodies.find((b) => b.who === w)).filter((b): b is Box3 => !!b).sort((a, b) => Math.abs(a.at[0] - me.at[0]) - Math.abs(b.at[0] - me.at[0]));
    let l = core; for (const b of near) { const next = [...l, b.who], cam = quickCam({ setup: c.id, why: q.m.purpose, frame: next, yaw: c.yaw, pitch: c.pitch, fov: c.fov, share: c.share[1] }, boxes(q, next), !!q.f.say); if ((projectCam(cam, me.at).k * Math.max(me.h, me.half * 1.6)) / 1920 < least) break; l = next; }
    return l;
  };
  const f0 = (q: Cell) => (q.f.say && q.bodies.some((b) => b.who === q.f.say) ? q.f.say : q.bodies.find((b) => people.has(b.who))?.who ?? q.bodies[0]?.who);
  const nearest = (q: Cell, who?: string) => { const me = q.bodies.find((b) => b.who === who); return me && q.bodies.filter((b) => b !== me).sort((a, b) => Math.abs(a.at[0] - me.at[0]) - Math.abs(b.at[0] - me.at[0]))[0]?.who; };
  /** what the camera is framed on */
  const boxes = (q: Cell, frame: readonly string[], bodies: readonly Box3[] = q.bodies): Box3[] => boxesOf(t, q.f, frame, bodies, q.vehicles, (q.a - q.f.from) / q.f.sec);
  // (in a told story a near picture is for the face at a moment of feeling: plain telling is seen from head to foot)
  const calm = (q: Cell, c: Cand): boolean => led && !c.own && /^(?:medium|close)$/.test(c.size) && !hot.some((n) => n.scene === q.f.i && n.on < q.m.t1 * q.f.sec + 0.1 && n.until > q.m.t0 * q.f.sec - 0.1);
  const viewOf = (q: Cell, s: State, by: Carrier | undefined, frame: string[]): CamView => ({ setup: s.c.id, why: q.m.purpose, ...(by ? { by } : {}), ...(q.m.cue ? { cue: q.m.cue } : {}), ...(q.m.must ? { must: true } : {}), frame, yaw: s.c.yaw * s.side, pitch: s.c.pitch, fov: Math.round(s.c.fov), share: aboardNear(q, s.c) ? rideShare() : isStrict(q.m) && frame.some((w) => q.f.machines.some((x) => x.id === w)) ? Math.min(WHOLE, s.c.share[1]) : s.c.size === "insert" ? Math.min(INSERT, s.c.share[1]) : calm(q, s.c) ? Math.min(CALM, s.c.share[1]) : s.c.share[1] });
  type Geo = { sight: Sight; faults: string[]; used: Used; head: number };
  const geos = new Map<string, Geo>();
  const geo = (k: number, s: State): Geo => { const key = `${k}|${s.c.id}|${s.side}`, had = geos.get(key); if (had) return had;
    const q = cells[k], by0 = carrierIn(s.c, q.m.by, !!q.m.thing, p.telling.shows), by = isEmpty(by0) && q.f.borne.length ? "person" as const : by0, frame = seen(q, frameOf(q, s.c, by)), v = viewOf(q, s, by, frame), sight = sightOf(quickCam(v, boxes(q, frame), !!q.f.say), isEmpty(by) ? [] : q.bodies, v.share), who = frame[0], x: Record<string, number> = {}; for (const w of frame) if (sight.heads[w]) x[w] = sight.heads[w].x;
    const g: Geo = { sight, faults: faultsAt(v, sight, { speaker: q.f.say, raised: q.raised, people }), used: { c: s.c, side: s.side, ...(who ? { subject: who } : {}), x }, head: q.f.say && sight.heads[q.f.say] ? sight.heads[q.f.say].r * 2 : 0 }; geos.set(key, g); return g; };

  // ── what it costs ──
  const price = new Map<string, number>(), extra = new Map<string, number>(), banned = new Set<string>(), recent = (o.recent ?? []).filter((r) => r.style === p.id), lately = (l: (r: Fingerprint) => SetupId[]) => new Set(recent.flatMap(l));
  const oldOpen = lately((r) => [r.opening]), oldEnd = lately((r) => [r.ending]), worn = (id: SetupId): number => { const n = recent.slice(-4).filter((r) => r.signatures.includes(id)).length; return n > 2 ? 30 : n > 1 ? 3 : n * 0.8; }, wishes = o.wishes ?? [], NO = 1e6;
  const own = (k: number, s: State): number => {
    const q = cells[k], { m, f } = q, c = s.c, d = q.b - q.a, first = k === 0, end = k === last && m.purpose === "close-out", strict = isStrict(m), here = q.bodies.length, only = c.own && Object.keys(c.serves).every((x) => x === "hook" || x === "close-out");
    if (banned.has(`${m.id}|${c.id}|${s.side}`) || !hasNeeds(c, f, here) || o.far?.includes(f.i) && !["est", "wide", "scale"].includes(c.size)) return NO;
    const opening = first && p.openings.includes(c.id), ending = end && p.endings.includes(c.id); if (only && !(first && c.serves.hook || end && c.serves["close-out"])) return NO;
    if (c.max === 1 && c.serves["close-out"] && !end && p.endings.includes(c.id) && !c.serves[m.purpose]) return NO;
    const rides = f.vehicles.length > 0 && Object.keys(f.aboard).some((w) => q.bodies.some((b) => b.who === w)); if (rides && !c.needs?.includes("vehicle") && !["est", "insert", "close", "scale"].includes(c.size) && !c.own && !(strict && c.size === "wide") && !(c.size === "wide" && !f.moving)) return NO;
    if (c.id.startsWith("track-") && !(f.moving && !Object.keys(f.aboard).length) && !walked(q, m.who ?? f0(q) ?? "")) return NO; // one walks beside somebody who walks
    if (!here && !["est", "wide", "scale", "insert"].includes(c.size)) return NO;
    // straight from above there is no face, and from behind there is none for long
    if (led && c.angle === "top" && (strict || f.say || !["place", "crowd", "scale", "ride"].includes(m.purpose))) return NO;
    if (strict) { const n = m.frame!.filter((w) => people.has(w) || f.vehicles.includes(w)).length; if (c.size === "insert" || c.size === "close" || c.size === "medium" && !(led && n === 1 && m.purpose === "turn" && c.id !== "ots" && c.id !== "ride-mount" && c.sig?.view.near?.kind !== "shoulder") || n > 1 && c.size === "full" || n > 2 && c.size === "two" || c.angle === "behind" || c.id === "wide-through") return NO; }
    // nobody who is spoken of is left with an arm cut off, and nothing is shown in a hand that is empty
    if ((c.size === "close" || c.size === "medium") && q.raised.includes(m.who ?? "") || c.size === "insert" && (!m.thing || !carries(c, m.by) && m.purpose !== "thing" && m.purpose !== "hook")) return NO;
    if (c.size === "insert" && !Object.values(f.holds).includes(m.thing!) && !f.shot.lays?.some((l) => l.thing === m.thing)) return NO;
    // a thing is looked at from the side its holder faces, or their own arm and back are before it
    let round = 0; if (c.size === "insert" && c.yaw) { const has = holderOf(f, m.thing!, (q.a - f.from) / f.sec), him = q.bodies.find((b) => b.who === has); if (him && him.heading && Math.sign(him.heading) !== s.side) round = 3; }
    let serve = c.serves[m.purpose] ?? 0.2; if (opening || ending) serve = Math.max(serve, 0.95);
    if (m.must && serve < 0.6) return 1e5 * (1 - serve);
    let cost = round + (1 - serve) * 3 + (d < c.min ? (c.min - d) * 1.5 : 0) + (price.get(`s:${c.size}`) ?? 0) + (price.get(`a:${c.angle}`) ?? 0) + (extra.get(`${m.id}|${c.id}`) ?? 0) + chance(`${seed}|${m.id}|${c.id}|${s.side}`) * (first || end ? 1.4 : 0.5);
    cost -= (p.idioms[m.purpose]?.find(([id]) => id === c.id)?.[1] ?? 0) * 1.6; if (c.own) cost -= flat ? 1.1 : 0.45;
    if (first) cost += opening ? (oldOpen.has(c.id) ? USED : 0) : 14; if (end) cost += ending ? (oldEnd.has(c.id) ? USED : 0) : 12; if (c.own) cost += worn(c.id);
    if (!carries(c, m.by)) cost += strict ? NO : c.own && carrierIn(c, m.by, !!m.thing, p.telling.shows) !== "person" || opening && c.own ? 0.6 : isEmpty(m.by) ? 9 : 5; // what is shown first is the heart of how he tells
    if ((m.purpose === "talk" || m.purpose === "turn" || m.purpose === "listen") && serve < 0.45 && !isEmpty(m.by)) cost += 3;
    if (q.sets && !c.own && !["est", "wide", "scale", "two"].includes(c.size)) cost += 6; // the last chance to see where we are
    if (m.newPlace && !first && (m.purpose === "place" || m.purpose === "ride") && !["est", "wide", "scale"].includes(c.size) && c.angle !== "top") cost += 5;
    for (const w of wishes) if (w.n === f.i + 1) { if (w.seeing === m.purpose && (!w.who || w.who === m.who)) cost -= 0.4; if (w.feel && p.feel[w.feel]?.includes(c.id)) cost -= 1.5; }
    // what the lens really sees: a face behind somebody, somebody cut in half, a speaker too small to act
    if (!isEmpty(m.by)) { const g = geo(k, s); for (const x of g.faults) cost += x.startsWith("head cut") || x.startsWith("not in") ? 5 : x.startsWith("face hidden") ? (x.endsWith(`: ${f.say}`) || x.endsWith(`: ${m.who}`) ? 3 : 1.6) : x.startsWith("an arm") ? 6 : 0.9;
      if (f.say && (m.purpose === "talk" || m.purpose === "turn") && g.head) cost += Math.max(0, 1 - g.head / p.faces.px) * (led ? 5 : 1.4); if (m.purpose === "talk" && f.say && !g.sight.heads[f.say]) cost += 1.5;
      // a face is worth seeing from its own side
      const me = q.bodies.find((b) => b.who === (m.who ?? f.say)); if (me && c.angle !== "behind" && c.angle !== "top" && Math.abs(me.heading - c.yaw * s.side) > 82 && (m.purpose === "talk" || m.purpose === "turn" || m.purpose === "listen")) cost += 0.8;
      // (a drawn page and a drum turn their people only a little; a row of cards and a cloth never turn them away)
      const eye = p.projection === "lens" ? c.yaw * s.side : /^(?:drum|page)$/.test(p.projection) ? Math.max(-36, Math.min(36, c.yaw * s.side * 0.6)) : undefined, who = strict ? m.frame![0] : f.say ?? m.who, him = q.bodies.find((b) => b.who === who);
      if (led && him && eye !== undefined && c.size !== "insert" && !["place", "crowd", "scale", "ride"].includes(m.purpose)) { const turn = Math.abs(((him.heading - eye + 540) % 360) - 180); cost += turn > 94 ? (strict || f.say ? 7 : 3) : turn > 84 ? 1.5 : 0; }
      // who acts is large enough that hands and face can be read; the air round them is the director's
      if (led && !["place", "crowd", "scale", "ride"].includes(m.purpose) && c.size !== "insert") { const z = g.used.subject ? g.sight.rects[g.used.subject] : undefined, tall = z ? Math.max(z.b - z.t, (z.r - z.l) * 0.8) / 1920 : 0; const blow = strict && m.purpose === "contact" && (f.shot.world?.arena?.uprights ?? []).every((u) => u.what === "ring") && !!f.shot.world?.arena; cost += Math.max(0, (blow ? 0.56 : strict ? 0.33 : 0.28) - tall) * (strict ? 45 : 18); }
      if (led) { for (const w of q.seated) if (g.sight.cut.includes(w) && !g.used.x[w]) cost += 2; if (c.angle === "behind") cost += (f.say ? 5 : 0) + (strict ? 5 : 0) + Math.max(0, d - 1.5) * 2; } }
    return cost;
  };
  // ── the style's own pages stand in the same row ──
  const pages: Page[] = facts.flatMap((f) => (asked[f.i]?.proposals ?? []).flatMap((x): Page[] => {
    const at = x.covers.map((id) => cells.findIndex((q) => q.m.id === id)); if (!x.keys.length || !at.length || at.some((n, k) => n < 0 || n !== at[0] + k)) return [];
    const views = x.keys.map((k) => k.lens); if (views.some((v) => !v || p.never.includes(v.setup) || v.move && p.never.includes(v.move.kind)) || p.never.includes(x.id)) { notes.push(`scene ${f.i + 1}: ${x.id} was left out: it uses what this style never does`); return []; }
    // whoever speaks is seen for the greater part of the line, whatever the page would rather show
    if (f.say) { const inPage = at.map((n) => cells[n]), ends = inPage.at(-1)!.b - f.from, away = x.keys.reduce((a, k, j) => a + (views[j]!.frame.includes(f.say!) || views[j]!.by && views[j]!.by !== "person" && !isEmpty(views[j]!.by) ? 0 : Math.max(0, (x.keys[j + 1] ? x.keys[j + 1].t * f.sec : ends) - k.t * f.sec)), 0), rest = cells.reduce((a, q) => a + (q.f === f && !inPage.includes(q) && isEmpty(q.m.by) ? q.b - q.a : 0), 0); if (away > 0 && away + rest > 0.42 * f.sec) { notes.push(`scene ${f.i + 1}: ${x.id} was left out: ${f.say} speaks and would be hidden too long`); return []; } }
    // nobody is taken off their seat for a page
    if (led && views.some((v) => v!.stage?.drop?.some((w) => at.some((n) => cells[n].seated.includes(w))))) return [];
    // a lorry in two round windows is no lorry: what is that large has a whole picture
    if (at.some((n) => cells[n].m.frame?.some((w) => f.machines.some((q) => q.id === w)))) return [];
    // what has to be seen whole is whole in one of its pictures too
    if (at.some((n) => isStrict(cells[n].m) && !views.some((v) => cells[n].m.frame!.filter((w) => people.has(w) || f.vehicles.includes(w)).every((w) => v!.frame.includes(w))))) return [];
    const use = (v: CamView): Used => { const base = cands.find((c) => c.id === v.setup), share = v.share, c: Cand = base ?? { id: x.id, size: share < 0.24 ? "est" : share < 0.36 ? "wide" : share < 0.44 ? "two" : "full", angle: "front", yaw: Math.abs(v.yaw), pitch: v.pitch, fov: v.fov, share: [share, share], serves: {}, min: 1, own: true, page: true, max: 2 }; return { c, side: v.yaw < 0 ? -1 : 1, ...(v.frame[0] ? { subject: v.frame[0] } : {}), x: {} }; };
    const q0 = cells[at[0]], len = cells[at.at(-1)!].b - q0.a, cut = x.keys.map((k) => Math.max(0, Math.min(1, (f.from + k.t * f.sec - q0.a) / Math.max(1e-6, len))));
    return [{ p: x, from: at[0], to: at.at(-1)!, first: use(views[0]!), last: use(views.at(-1)!), parts: views.map((v, n) => ({ c: use(v!).c, w: Math.max(0, (cut[n + 1] ?? 1) - (n ? cut[n] : 0)) })) }];
  }));
  const pageCost = (g: Page): number => { if (banned.has(`page|${g.p.id}|${cells[g.from].m.id}`) || o.far?.includes(cells[g.from].f.i)) return NO; let c = -g.p.love * 2.2 - 0.6 + chance(`${seed}|${g.p.id}|${g.from}`) * 0.5 + (extra.get(`page|${g.p.id}`) ?? 0); for (let k = g.from; k <= g.to; k++) { const m = cells[k].m; c += 0.15 + (m.must && !g.p.by.some((b) => p.telling.shows.includes(b)) ? 3 : 0); } if (g.from === 0) c += oldOpen.has(g.p.id) ? USED : p.openings.includes(g.p.id) ? 0 : 5; if (g.to === last) c += oldEnd.has(g.p.id) ? USED : p.endings.includes(g.p.id) ? 0 : 5; c += worn(g.p.id); return c + g.parts.reduce((a, q) => a + (price.get(`s:${q.c.size}`) ?? 0) * q.w, 0); };

  type Pick = { k: number; to: number; s?: State; g?: Page; used: Used };
  const total = cells.reduce((a, q) => a + q.b - q.a, 0), N = states.length;
  const search = (): Pick[] => {
    // the best way through the whole reel, not scene by scene; row k holds the best cost of everything that ends with part k
    type Node = { cost: number; prev: number }; const rows: Node[][] = [], nodes = (k: number, j: number): Used => (j < N ? geo(k, states[j]).used : pages[j - N].last), steps = new Map<string, number>();
    const step = (k: number, r: number, j: number, u: Used): number => { const key = `${k}|${r}|${j}`, had = steps.get(key); if (had !== undefined) return had; const v = stepCost(nodes(k - 1, r), u, cells[k].fresh, flat); steps.set(key, v); return v; };
    for (let k = 0; k < cells.length; k++) rows.push(Array.from({ length: N + pages.length }, (_, j): Node => {
      const g = j >= N ? pages[j - N] : undefined; if (g && g.to !== k) return { cost: Infinity, prev: -1 }; const start = g ? g.from : k, mine = g ? pageCost(g) : own(k, states[j]); if (mine >= NO) return { cost: Infinity, prev: -1 };
      if (!start) return { cost: mine, prev: -1 }; const u = g ? g.first : geo(k, states[j]).used, before = rows[start - 1]; let best = Infinity, prev = -1;
      for (let r = 0; r < before.length; r++) { if (before[r].cost >= best) continue; const c = before[r].cost + step(start, r, j, u); if (c < best) { best = c; prev = r; } }
      return { cost: best + mine, prev };
    }));
    let j = 0; rows[last].forEach((n, x) => { if (n.cost < rows[last][j].cost) j = x; }); const out: Pick[] = [];
    for (let k = last; k >= 0; ) { const g = j >= N ? pages[j - N] : undefined, start = g ? g.from : k, n = rows[k][j]; out.unshift(g ? { k: start, to: k, g, used: g.first } : { k, to: k, s: states[j], used: geo(k, states[j]).used }); if (n.prev < 0 && start > 0) { /* nothing goes here: the plain wide */ j = Math.max(0, states.findIndex((s) => s.c.id === "wide-front")); } else j = n.prev; k = start - 1; }
    return out;
  };
  /** the plan with the director's shares: what is used too much gets dearer, what is used too little cheaper, and it is made again */
  const settle = (passes: number): Pick[] => {
    let best: Pick[] = [], bestErr = Infinity;
    for (let n = 0; n < passes; n++) {
      const path = search(); let err = 0; const held = (u: Pick) => cells[u.to].b - cells[u.k].a;
      for (const [tag, want] of [["s", p.sizes], ["a", p.angles]] as const) { const all = Object.values(want).reduce((a, b) => a + (b ?? 0), 0), got = new Map<string, number>(); for (const u of path) for (const { c, w } of tag === "s" && u.g ? /* half a page is its opening picture (what one remembers of it), half is each picture by its length */ u.g.parts.map((q, n) => ({ c: q.c, w: q.w / 2 + (n ? 0 : 0.5) })) : [{ c: u.used.c, w: 1 }]) { const key = tag === "s" ? c.size : c.angle; got.set(key, (got.get(key) ?? 0) + (held(u) * w) / total); }
        for (const key of new Set([...Object.keys(want), ...got.keys()])) { const g = got.get(key) ?? 0, w = ((want as Record<string, number>)[key] ?? 0) / all; err += Math.abs(g - w); price.set(`${tag}:${key}`, (price.get(`${tag}:${key}`) ?? 0) + (g - w) * 2); } }
      // the same picture a third time within twenty seconds, and a signature more often than he wants it
      const seen = new Map<string, number[]>(); path.forEach((u, x) => { const id = u.g?.p.id ?? u.used.c.id, l = seen.get(id) ?? []; const near = l.filter((y) => cells[u.k].a - cells[path[y].to].b < 20).length, over = l.length >= (u.g ? 2 : u.used.c.max); if (near >= 2 || over) { err += over ? 0.5 : 0.25; const key = u.g ? `page|${id}` : `${cells[u.k].m.id}|${id}`; extra.set(key, (extra.get(key) ?? 0) + (over ? 3 : 1.2)); } if (x && !cells[u.k].fresh && tooAlike(path[x - 1].g?.last ?? path[x - 1].used, u.used)) err += 0.4; seen.set(id, [...l, x]); });
      if (err < bestErr - 1e-9) { bestErr = err; best = path; }
    }
    return best;
  };

  /** never the opening AND the ending of his last reel together */
  const twice = (l: Pick[]): Pick[] => { const r = recent.at(-1), id = (u: Pick) => u.g?.p.id ?? u.used.c.id, z = l.at(-1)!; if (!r || id(l[0]) !== r.opening || id(z) !== r.ending) return l; if (z.g) banned.add(`page|${z.g.p.id}|${cells[z.k].m.id}`); else for (const side of [1, -1]) banned.add(`${cells[z.k].m.id}|${z.used.c.id}|${side}`); return settle(4); };

  // ── choose, look through the lens, mend, and choose again where nothing helps ──
  type Shotted = { v: CamView; faults: string[] }; let path = twice(settle(12)), views: (Shotted | null)[] = []; const plain = new Set<number>();
  const talks: number[] = [];
  const frameIt = (u: Pick, n: number): Shotted => {
    const k = u.k, q = cells[k], s = u.s!, by0 = carrierIn(s.c, q.m.by, !!q.m.thing, p.telling.shows), by = isEmpty(by0) && q.f.borne.length ? "person" as const : by0, frame = seen(q, frameOf(q, s.c, by)), v0 = dressed(viewOf(q, s, by, frame), q, s, n), others = q.bodies.map((b) => b.who);
    if (isEmpty(by)) return { v: { ...v0, frame: [], ...(others.length && !q.f.borne.length ? { stage: { who: {}, drop: others } } : {}) }, faults: [] };
    const test = (v: CamView): string[] => { const bodies = restaged(q.bodies, v.stage), sight = sightOf(camOf(v, boxes(q, v.frame, bodies), { bubble: !!q.f.say, projection: p.projection, t: ((q.a + q.b) / 2 - q.f.from) / q.f.sec }), bodies, v.share); return faultsAt(v, sight, { speaker: q.f.say, raised: q.raised, people }); };
    /** the middle of where they stand is in this picture: taken out of it, their place would be seen empty */
    const inIt = (v: CamView, w: string): boolean => { const all = restaged(q.bodies, { who: v.stage?.who ?? {} }), b = all.find((x) => x.who === w); if (!b) return false; const c = camOf(v, boxes(q, v.frame, all), { bubble: !!q.f.say, projection: p.projection, t: ((q.a + q.b) / 2 - q.f.from) / q.f.sec }), h = projectCam(c, [b.at[0], b.at[1] + b.h * 0.5, b.at[2]]); return h.z > 0.8 && h.x > -40 && h.x < 1120; };
    let v = v0;
    if (v.near?.kind === "shoulder" && v.near.who) { // only the edge of the listener: just as far in as an ear and a shoulder
      const w = v.near.who, cam = camOf(v, boxes(q, v.frame, restaged(q.bodies, v.stage)), { bubble: !!q.f.say, projection: p.projection, t: 0.5 }), start = v.stage!.who[w], left1 = v.near.edge === "l"; let put: { dx: number; dz: number } | undefined;
      // (they are near the lens, where a small step is a long way on the picture, so it is found by halving)
      for (const dz of [3.4, 2.4, 4.2, 1.5]) {
        const xAt = (dx: number) => { const him = restaged(q.bodies, { who: { [w]: { ...start, dx, dz } } }).find((b) => b.who === w); if (!him) return null; const h = projectCam(cam, him.head); return h.z > 0.8 ? { x: h.x, r: him.headR * h.k } : null; };
        let lo = -1.9, hi = 1.9; for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2, h = xAt(mid); if (!h) { if (left1) lo = mid; else hi = mid; continue; } if (h.x < (left1 ? h.r * 0.1 : 1080 - h.r * 0.1)) lo = mid; else hi = mid; }
        const dx = r3((lo + hi) / 2), h = xAt(dx); if (h && Math.abs(h.x - (left1 ? 0 : 1080)) <= h.r * 0.6) { put = { dx, dz }; break; }
      }
      if (put) v = { ...v, stage: { ...v.stage!, who: { ...v.stage!.who, [w]: { ...start, ...put } } } };
      // no way to put them at the edge: then this one is a picture of the speaker alone
      else { const { near: _n, ...bare } = v; void _n; v = { ...bare, stage: { who: {}, ...(q.f.borne.includes(w) || led && inIt(bare, w) ? {} : { drop: [w] }) } }; }
    }
    let bad = test(v); if (!bad.length) return { v, faults: bad };
    // somebody at the edge who is not part of it is left out of this one picture; never one who speaks or is spoken of
    const edgy = () => bad.filter((x) => x.startsWith("cut by")).length;
    // (first the picture is moved a little aside, or a little nearer or further off: then nobody has to go)
    if (led && edgy()) { const x0 = v.at?.[0] ?? 0.5, y0 = v.at?.[1] ?? p.place.face[1], one = v.frame.length === 1; for (const w of [...(one ? [0.38, 0.62, 0.3, 0.7].map((x) => ({ ...v, at: [x, y0] as [number, number] })) : []), ...[14, -14, 26, -26].map((d) => ({ ...v, yaw: v.yaw + (flat ? 0 : d) })), ...[1.2, 0.84].map((k) => ({ ...v, share: r3(Math.min(v.share * k, 0.95)) })), ...(one ? [0.36, 0.64].map((x) => ({ ...v, at: [x, y0] as [number, number], share: r3(Math.min(v.share * 1.2, 0.95)) })) : [])]) { const b = test(w); if (b.length < bad.length) { v = w; bad = b; if (!edgy()) break; } } void x0; }
    const cut = bad.filter((x) => x.startsWith("cut by")).map((x) => x.slice("cut by the edge: ".length)).filter((w) => !v.frame.includes(w) && w !== q.f.say && !q.f.borne.includes(w) && !(isStrict(q.m) && q.m.frame!.includes(w)) && !(led && (q.seated.includes(w) || inIt(v, w))));
    if (cut.length) { const w = { ...v, stage: { ...(v.stage ?? { who: {} }), drop: uniq([...(v.stage?.drop ?? []), ...cut]) } }, b = test(w); if (b.length < bad.length) { v = w; bad = b; } }
    const hid = () => bad.find((x) => x.startsWith("face hidden"))?.slice(13);
    if (hid()) { const y = v.yaw, tries: CamView[] = [...[12, -12].map((d) => ({ ...v, yaw: y + d })), ...(Object.keys(u.used.x).length < 2 && y ? [{ ...v, yaw: -y }] : []), ...(y ? [{ ...v, yaw: y / 2 }] : [])];
      // or one of the two stands a little nearer or further along, for this picture only
      const w = hid()!, me = q.bodies.find((b) => b.who === w); if (me && !q.f.aboard[w]) for (const [dx, dz] of [[0, 1.6], [me.at[0] < 0 ? -0.9 : 0.9, 0.8], [me.at[0] < 0 ? 0.9 : -0.9, 1.6]]) tries.push({ ...v, stage: { ...(v.stage ?? {}), who: { ...(v.stage?.who ?? {}), [w]: { dx, dz } } } });
      for (const w2 of tries) { const b = test(w2); if (b.length < bad.length && roomFor(q, w2)) { v = w2; bad = b; if (!b.length) break; } } }
    // a head that is cut gets air a step at a time; what does not help in the end is not kept
    if (bad.some((x) => x.startsWith("head cut"))) for (let n = 1, share = v.share; n <= 5; n++) { share = r3(share * 0.88); const w = { ...v, share }, b = test(w); if (b.length < bad.length) { v = w; bad = b; } if (!bad.some((x) => x.startsWith("head cut"))) break; }
    return { v, faults: bad };
  };
  const u0 = (q: Cell): number => cells.indexOf(q);
  /** nobody is brought nearer to another one than they may stand */
  const roomFor = (q: Cell, v: CamView): boolean => { const l = restaged(q.bodies, v.stage); return Object.keys(v.stage?.who ?? {}).every((w) => { const a = l.find((b) => b.who === w); return !a || l.every((b) => b === a || Math.hypot(b.at[0] - a.at[0], (b.at[2] - a.at[2]) * 1.2) >= Math.min(1.5, a.half + b.half)); }); };
  /** what the director adds to the bare set-up: where the face goes, what is near the lens, who steps out of the row */
  const dressed = (v: CamView, q: Cell, s: State, n: number): CamView => {
    const g = s.c.sig?.view, out: CamView = { ...v, ...(g?.near ? { near: { ...g.near } } : {}), ...(g?.roll ? { roll: g.roll } : {}), ...(g?.move ? { move: { ...g.move } } : {}), ...(g?.spot ? { spot: g.spot } : {}) }, who = v.frame[0], other = q.m.to && q.m.to !== who && q.bodies.some((b) => b.who === q.m.to) ? q.m.to : nearest(q, who), me = q.bodies.find((b) => b.who === who), him = q.bodies.find((b) => b.who === other);
    if (v.frame.length === 1 && me) { const looks = Math.sign(me.heading - v.yaw) || 1; out.at = [r3(p.place.face[0] - looks * (s.c.size === "insert" ? 0 : 0.05)), p.place.face[1]];
      // whoever sits, kneels or crawls would leave half the picture to the floor: they come lower in it, and as near as somebody who stands
      if (led && s.c.size !== "insert" && s.c.size !== "close" && !q.f.borne.includes(me.who)) { const low = me.half * 1.7 > me.h; if (low && v.share < 0.6) out.share = r3(Math.min(0.6, v.share * 1.5)); const z = geo(u0(q), s).sight.rects[me.who], tall = z ? ((z.b - z.t) / 1920) * (low ? 1.4 : 1) : v.share; out.at[1] = r3(Math.max(p.place.face[1], Math.min(0.54, 0.6 - tall / 2))); } }
    const over = s.c.id === "ots" || out.near?.kind === "shoulder";
    if (over && me && him && who && !q.f.aboard[who] && !/* (nobody in the air or the water is a shoulder at the edge) */ q.f.borne.includes(him.who)) { // the one who listens comes to the lens, only their shoulder at the edge; the one who speaks stays back and whole
      const edge = him.at[0] < me.at[0] ? "l" as const : "r" as const; out.near = { kind: "shoulder", who: other, edge }; out.stage = { who: { [other!]: { dz: 3.4, dx: edge === "l" ? -0.5 : 0.5, turn: edge === "l" ? 25 : -25 } } };
    } else if (out.near?.kind === "shoulder") delete out.near;
    // every so often two who talk stand one behind the other, so both a face and air fit into a tall picture
    if ((q.m.purpose === "talk" || q.m.purpose === "listen") && !isEmpty(v.by)) { const turn = talks.indexOf(q.a); if (turn < 0) talks.push(q.a); const at = turn < 0 ? talks.length - 1 : turn;
      if (!flat && !over && s.c.size === "two" && him && me && !q.f.aboard[who!] && p.blocking.depth > 0 && at % p.faces.every === 0 && Math.abs(him.at[2] - me.at[2]) < 1.5) out.stage = { who: { [other!]: { dz: -r3(Math.min(3.8, p.blocking.depth * 3.2)) } } }; }
    // something soft or dark at the lens, in as many pictures as he likes it
    if (!out.near && !flat && p.place.near && AIRY.includes(s.c.size) && s.c.angle !== "top" && s.c.angle !== "high" && !isStrict(q.m) && chance(`${seed}|near|${q.m.id}|${n}`) < p.place.near * 0.8) out.near = { kind: q.f.crowd ? "crowd" : q.f.indoor ? (q.f.door && s.c.id === "wide-through" ? "door" : "thing") : "leaves", edge: q.f.indoor && !q.f.door ? "b" : chance(`${seed}|edge|${q.m.id}`) < 0.5 ? "l" : "r" };
    return out;
  };
  const looked = new Map<string, Pictured | null>();
  let fallbacks = 0; const said: string[] = [];
  const through = (rounds: number): void => { let mended = 0; fallbacks = 0; said.length = 0;
  for (let round = 0; round < rounds; round++) {
    talks.length = 0; views = path.map((u, n) => (u.g ? null : frameIt(u, n))); const bad = path.flatMap((u, n) => (views[n]?.faults.length && !plain.has(u.k) ? [n] : [])); if (!bad.length) break; if (round === rounds - 1) { mended = bad.length; break; }
    for (const n of bad) { const u = path[n]; banned.add(`${cells[u.k].m.id}|${u.s!.c.id}|${u.s!.side}`); } path = twice(settle(round ? 2 : 4));
  }
  // the last resort is the plain wide from the front, and it is said
  if (mended) path.forEach((u, n) => { if (!views[n]?.faults.length) return; const c = candidatesOf(p).find((x) => x.id === "wide-front"); if (!c) return; const s: State = { c, side: 1 }, before = views[n]!, w = frameIt({ ...u, s, used: geo(u.k, s).used }, n); if (w.faults.length < before.faults.length) { views[n] = w; path[n] = { ...u, s, used: geo(u.k, s).used }; fallbacks++; said.push(`scene ${cells[u.k].f.i + 1}: the plain wide, because ${before.v.setup} had: ${before.faults.join(", ")}`); } else said.push(`scene ${cells[u.k].f.i + 1}: ${before.v.setup}: ${before.faults.join(", ")}`); });
  };

  // ── the moves: each has a reason, at most half of the pictures move, never the same way twice running ──
  const move = (): void => { const wantMove = Object.values(p.moves).reduce((a, b) => a + (b ?? 0), 0) || 1, moved = new Map<MoveKind, number>(); let sofar = 0, moving = 0, count = 0, lastMove: MoveKind = "hold";
  path.forEach((u, n) => {
    const w = views[n]; if (!w) { lastMove = "hold"; return; } const q = cells[u.k], d = q.b - q.a, v = w.v, walks = q.looks.length > 1 && v.frame.length > 0 && walked(q, v.frame[0]); count++; sofar += d;
    const can: MoveKind[] = v.move ? [] : [...(d >= 1.6 && ["talk", "listen", "turn", "result", "look"].includes(v.why) ? ["creep"] as const : []), ...(d >= 1.2 && ["turn", "hook", "thing", "result"].includes(v.why) ? ["push"] as const : []), ...(walks || q.f.moving ? ["track", "lead"] as const : []), ...(q.f.moving && u.used.c.id !== "ride-map" ? ["mount"] as const : []), ...(d >= 1.2 && (v.why === "close-out" || v.why === "place" || v.why === "scale") ? ["pull", "crane"] as const : []), ...(d >= 1.5 && ["place", "look", "crowd", "ride", "scale"].includes(v.why) ? ["pan"] as const : []), ...(d >= 2 && v.frame.length === 2 && !flat ? ["arc"] as const : []), ...(v.why === "hook" && q.m.heat === 1 ? ["crash"] as const : [])];
    const best = can.filter((x) => p.moves[x] && !p.never.includes(x) && x !== lastMove).map((x) => ({ x, lack: (p.moves[x]! / wantMove) * (sofar + 4) - (moved.get(x) ?? 0) })).sort((a, b) => b.lack - a.lack)[0];
    // (a hand-over or a blow is seen from where one stands; only a walker is followed)
    if (best && best.lack > 0 && moving < count / 2 && (!isStrict(q.m) || best.x === "track")) { const sp = p.speed[best.x]; v.move = { kind: best.x, amount: r3(best.x === "creep" ? Math.min(0.08, (sp ?? 0.012) * d) : best.x === "push" ? Math.min(0.2, sp ?? 0.12) : best.x === "pull" ? Math.min(0.3, sp && sp < 0.5 ? sp : 0.15) : best.x === "arc" ? Math.min(24, (sp ?? 6) * d) : best.x === "crane" ? Math.min(1.5, (sp ?? 0.3) * d) : sp ?? 0.2) }; }
    if (v.move && (p.never.includes(v.move.kind) || v.move.kind === lastMove && !u.used.c.own)) delete v.move; const kind = v.move?.kind ?? "hold"; if (kind !== "hold") { moving++; moved.set(kind, (moved.get(kind) ?? 0) + d); } lastMove = kind;
  }); };
  function walked(q: Cell, who: string): boolean { const xs = q.looks.filter((l) => l.t * q.f.sec + q.f.from >= q.a - 0.1 && l.t * q.f.sec + q.f.from <= q.b + 0.1).flatMap((l) => l.bodies.filter((b) => b.who === who).map((b) => b.at[0])); return xs.length > 1 && Math.max(...xs) - Math.min(...xs) > 1.2; }

  // ── written down: one key a part ──
  const written = (): Planned[] => facts.map((f): Planned => {
    if (f.locked) return { cam: f.shot.cam }; const mine = path.map((u, n) => ({ u, n })).filter(({ u }) => cells[u.k].f === f), keys: CamKey[] = [], list = live[f.i].map((m) => ({ ...m }));
    const key = (v: CamView, c: Cand, at: number, on?: string): CamKey => ({ t: r5(at / f.sec), size: WORD[c.size], ...(on && c.size !== "wide" && c.size !== "est" && c.size !== "scale" ? { on } : {}), ...(c.angle === "low" ? { angle: "low" as const } : c.angle === "high" || c.angle === "top" ? { angle: "high" as const } : c.angle === "profile" ? { angle: "side" as const } : {}), ...(at > 0.001 ? { cut: true } : {}), ...(v.move?.kind === "creep" || v.move?.kind === "push" ? { push: Math.min(0.08, v.move.amount) } : {}), lens: v });
    list.forEach((m, k) => {
      const at = times[f.i][k].at, hit = mine.find(({ u }) => cells[u.k].m.id === m.id);
      if (hit?.u.g) { const g = hit.u.g; g.p.keys.forEach((x, j) => keys.push({ ...x, t: j ? r5(Math.max(x.t, at / f.sec)) : r5(at / f.sec), ...(j || at > 0.001 ? { cut: x.cut ?? true } : {}), lens: { ...x.lens!, cue: { ...m.cue, beat: j } } })); for (let z = g.from; z <= g.to; z++) { const c = list.find((y) => y.id === cells[z].m.id)!; c.cue = { ...c.cue, beat: z - g.from }; } return; }
      if (hit) { const w = views[hit.n]!; m.by = w.v.by; keys.push(key(w.v, hit.u.used.c, at, hit.u.used.subject)); }
    });
    // the way in, only his own, only into another place, and never in the middle of what is tender or grave
    const j = f.i ? joinInto(f) : undefined; let mineOwn: unknown;
    if (p.own) try { mineOwn = p.own.plan({ ...context(f.i), moments: list, chosen: keys }); } catch (e) { notes.push(`scene ${f.i + 1}: the style's own plan failed: ${e instanceof Error ? e.message : e}`); }
    const kept = mine.filter(({ u }) => u.g && u.g.p.own !== undefined).map(({ u }) => ({ id: u.g!.p.id, own: u.g!.p.own }));
    return { cam: keys.slice(0, 12), ...(j ? { join: j } : {}), told: list, ...(mineOwn !== undefined ? { own: mineOwn } : kept.length ? { own: { pages: kept } } : {}) };
  });
  function joinInto(f: Facts): Shot["join"] {
    const heat = live[f.i][0]?.heat ?? 1, all = Object.entries(p.joins).filter(([id]) => id !== "hard" && !p.never.includes(id)), defs = JOINS[p.id] ?? [], ok = all.filter(([id]) => { const need = defs.find((d) => d.id === id)?.needs; return !need || (need === "newPlace") === f.newPlace; }); if (!ok.length) return undefined;
    // a new place takes one of them nearly always; inside a place only who loves them much, and not over something tender
    const share = all.reduce((a, [, n]) => a + (n ?? 0), 0) / 100, roll = chance(`${seed}|join|${f.i}`); if (roll > (f.newPlace ? Math.min(0.95, share * 3) : heat === 0 ? 0 : share * 0.55)) return undefined;
    let x = chance(`${seed}|which|${f.i}`) * ok.reduce((a, [, n]) => a + (n ?? 0), 0); for (const [id, n] of ok) { x -= n ?? 0; if (x <= 0) return { id }; } return { id: ok[0][0] };
  }
  // ── and what was chosen is looked at once as it will be drawn; where it does not hold, his next best picture that does takes its place ──
  through(ROUNDS); move(); let shots = written();
  if (led) {
    // (a page of the style cannot be mended, only left out: the row is chosen again without it)
    for (let n = 0; n < 5; n++) { const out = path.filter((u) => u.g && heavy(verdict(u, shots[cells[u.k].f.i].cam)) >= 5); if (!out.length) break; for (const u of out) banned.add(`page|${u.g!.p.id}|${cells[u.k].m.id}`); path = twice(settle(3)); through(4); }
    for (let n = 0; n < 2; n++) { let any = false; path.forEach((u, x) => { if (!u.g && mendOne(u, x)) any = true; }); if (!any) break; }
    move(); shots = written(); for (const u of path) for (const x of verdict(u, shots[cells[u.k].f.i].cam)) said.push(`scene ${cells[u.k].f.i + 1}: ${x.why}`);
  }
  notes.push(...said);
  type Bad = { w: number; why: string };
  function heavy(l: readonly Bad[]): number { return l.reduce((a, x) => a + x.w, 0); }
  /** one picture alone, from its first second to its last */
  function alone(u: Pick, v: CamView): CamKey[] { const q = cells[u.k], a = (q.a - q.f.from) / q.f.sec, z = (cells[u.to].b - q.f.from) / q.f.sec, k: CamKey = { t: a, size: "wide", lens: v }; return z < 0.999 ? [k, { ...k, t: z }] : [k]; }
  function mendOne(u: Pick, n: number): boolean {
    const now = views[n]!, wrong = verdict(u, alone(u, now.v)), first = heavy(wrong) + now.faults.length * 2; if (first < 1.6) return false; const small = !now.faults.length && wrong.every((x) => x.why.includes(" small in "));
    const k = u.k, prev = path[n - 1]?.g?.last ?? path[n - 1]?.used, after = path[n + 1], cost = (s: State): number => { const c = own(k, s); if (c >= 9e4) return NO; const used = geo(k, s).used; return c + (prev ? stepCost(prev, used, cells[k].fresh, flat) : 0) + (after ? stepCost(used, after.used, cells[after.k].fresh, flat) : 0); };
    const row = states.map((s) => ({ s, c: cost(s) })).filter((x) => x.c < NO).sort((a, b) => a.c - b.c).slice(0, small ? TRIES / 2 : /* (a cut deed or a speaker nobody sees is worth a longer search) */ looked.size > LOOKS ? 3 : wrong.some((x) => x.w >= 7) ? TRIES * 3 : TRIES), here = u.s ? cost(u.s) : 0; let best = { score: first * 1.6 + Math.min(here, 60), u, w: now }, changed = false;
    for (const x of row) {
      if (x.c >= best.score) break; const nu: Pick = { ...u, s: x.s, used: geo(k, x.s).used }, w = frameIt(nu, n), l = [w], v0 = verdict(nu, alone(nu, w.v)), faceless = v0.some((y) => /cannot be read|without a face/.test(y.why));
      // (who speaks or acts may turn a little to the lens for this one picture, as an actor would)
      const f = cells[k].f, who = isStrict(cells[k].m) ? w.v.frame[0] : f.say; if (faceless && who && w.v.frame.includes(who) && !f.aboard[who] && !w.v.stage?.who[who]) for (const turn of [32, -32]) l.push({ v: { ...w.v, stage: { ...(w.v.stage ?? {}), who: { ...(w.v.stage?.who ?? {}), [who]: { turn } } } }, faults: w.faults });
      // (of two, whoever feels it comes a step nearer to us than the other one, or we look from their side)
      if (v0.some((y) => y.why.includes(" is nearer than "))) { const me = w.v.frame[0], had = w.v.stage?.who[me] ?? {}, sits = cells[k].seated.includes(me) || !!f.aboard[me] || f.borne.includes(me); if (!sits) for (const dz of [1.1, 2]) { const v = { ...w.v, stage: { ...(w.v.stage ?? {}), who: { ...(w.v.stage?.who ?? {}), [me]: { ...had, dz } } } }; if (roomFor(cells[k], v)) l.push({ v, faults: w.faults }); } if (!flat) for (const d of [24, -24]) l.push({ v: { ...w.v, yaw: w.v.yaw + d }, faults: w.faults }); l.push({ v: { ...w.v, frame: [me], share: Math.max(w.v.share, 0.5) }, faults: w.faults }); }
      // (a long lens from the floor cannot hold a group: the same picture from level, or with a wider lens, can)
      if (v0.some((y) => y.w >= 9)) { if (w.v.pitch < 0) l.push({ v: { ...w.v, pitch: 0 }, faults: w.faults }); if (w.v.fov < 34) l.push({ v: { ...w.v, fov: 34 }, faults: w.faults }); }
      for (const y of l) { const bad = heavy(y === w ? v0 : verdict(nu, alone(nu, y.v))) + y.faults.length * 2, score = bad * 1.6 + x.c + (y === w ? 0 : 0.4); if (score < best.score - 1e-6) { best = { score, u: nu, w: y }; changed = true; } if (bad < 0.5) break; }
    }
    if (changed) { path[n] = best.u; views[n] = best.w; } return changed;
  }
  function verdict(u: Pick, cam: readonly CamKey[]): Bad[] {
    const q0 = cells[u.k], f = q0.f, bad: Bad[] = [], add = (w: number, why: string) => { if (!bad.some((x) => x.why === why)) bad.push({ w, why }); }, a = (q0.a - f.from) / f.sec, z = (cells[u.to].b - f.from) / f.sec, dur = Math.round(f.sec * (t.fps || 30));
    const at = (s: number) => { const g = Math.max(0, Math.min(dur - 1, Math.round(s * dur))), k = cam.reduce((m, x, j) => (x.t * dur <= g + 1e-6 ? j : m), 0), v = cam[k]?.lens; return v && !isEmpty(v.by) ? { v, seen: lookAt(f, cam, k, g) } : null; };
    const must = musts[f.i] ?? [], step = Math.min((z - a) / 2.2, 0.35 / f.sec), many = Math.max(3, Math.min(5, Math.round((z - a) * f.sec / 0.8))), looks = Array.from({ length: many }, (_, n) => a + step + ((z - a - 2 * step) * n) / (many - 1)), line = must.filter((m) => m.says), strictIn = must.some((m) => m.strict && (m.at ?? m.t0) >= a && (m.at ?? m.t0) < z);
    let away = 0, said1 = 0; for (const s of looks) { const q = at(s); if (!q?.seen) continue; const { v, seen: g } = q, faces = v.share < 5 && v.why !== "thing";
      for (const x of g.gone) if (x.seat) add(7, `${x.who} is gone from the seat in ${v.setup}`); else add(1.5, `${x.who} is gone in ${v.setup}`);
      if (faces && !g.bodies.some((b) => b.inside > 0.3)) add(7, `nobody is in ${v.setup}`);
      else if (faces && !["place", "crowd", "scale", "ride"].includes(v.why) && !strictIn) { const tall = Math.max(0, ...g.bodies.map((b) => b.tall)); if (tall < 0.22) add(2 + (0.22 - tall) * 25, `everybody is small in ${v.setup}`); }
      // whom a picture is about is in it, and a near one shows their face, not the back of a head
      const lead = v.frame[0]; if (faces && lead && people.has(lead) && f.here.includes(lead)) { const b = g.bodies.find((x) => x.who === lead); if (!b || b.inside < 0.3) add(6, `${lead} is not in ${v.setup}`); else if (!b.face && b.tall > 0.55) add(4, `${lead} is near without a face in ${v.setup}`); }
      for (const m of line) if (s >= m.t0 && s <= m.t1 && /* (a picture meant for the listener may be without them; one meant for them may not get out of it by leaving them out) */ (v.frame.includes(m.who[0]) || q0.m.who === m.who[0])) { said1++; const b = g.bodies.find((x) => x.who === m.who[0]); if (!b?.face) away += 1; else if (b.head.r * 2 < 84) away += 0.5; } }
    if (said1 && away / said1 > 0.3) add(1.5 + (6 * away) / said1 * Math.min(1.5, (z - a) * f.sec / 1.5), `the speaker cannot be read in ${at((a + z) / 2)?.v.setup}`);
    for (const m of must) { const c = m.at ?? (m.t0 + m.t1) / 2; if (m.says || !m.strict || c < a || c >= z) continue; const q = at(c); if (!q?.seen) { add(9, `${m.what} is not shown`); continue; }
      const l = m.who.filter((w) => f.here.includes(w)).map((w) => q.seen!.bodies.find((b) => b.who === w)), d = l[0]; if (!l.length) continue;
      if (l.some((b) => !b || b.inside < 0.62) || !d || d.head.y - d.head.r < 40 || d.head.x < d.head.r * 0.9 || d.head.x > 1080 - d.head.r * 0.9) add(9, `${m.what} is cut in ${q.v.setup}`);
      else { if (!d.face) add(4, `${m.what} without a face in ${q.v.setup}`); for (const b of l.slice(1)) if (b && !b.face) add(2, `${b.who} is hidden in ${q.v.setup}`); if (d.tall < 0.3) add(1 + (0.3 - d.tall) * 30, `${m.what} is small in ${q.v.setup}`); if (FEELS.test(m.what)) for (const b of q.seen.bodies) if (!m.who.includes(b.who) && b.inside > 0.3 && b.head.x > 0 && b.head.x < 1080 && b.head.y > 0 && b.head.r > d.head.r * 1.04) add(3.5, `${b.who} is nearer than who feels it in ${q.v.setup}`); } }
    return bad;
  }
  function lookAt(f: Facts, cam: readonly CamKey[], k: number, g: number): Pictured | null {
    const id = `${f.i}|${g}|${cam[k + 1]?.t ?? 1}|${JSON.stringify(cam[k])}`; if (looked.has(id)) return looked.get(id)!; let q: Pictured | null = null; try { q = pictured(t, staging, f.i, cam, k, g, people); } catch { /* it cannot be drawn here (no body kit): then the boxes have the last word */ } looked.set(id, q); return q;
  }
  // what the story names in this place is in the wide pictures too: the cup on the table, the window somebody stands at
  if (led) shots.forEach((x, n) => { const f = facts[n]; if (!f || f.vehicles.length || f.moving || f.borne.length) return; const more = namedIn(musts[f.i]).filter((w) => !Object.values(f.holds).includes(w)).map((w) => (t.things?.some((q) => q.id === w) ? w : pieceId(w))).filter((w) => t.things?.some((q) => q.id === w) || (staging.sets ?? []).some((z) => z.pieces.some((q) => q.id === w))); if (more.length) for (const k of x.cam) if (k.lens?.frame?.some((w) => people.has(w)) && (/* (in a game the stand is in the far picture only: the player is what counts) */ (f.shot as { world?: { arena?: unknown } }).world?.arena ? k.lens.setup.startsWith("est") : /^(?:est|wide|two)$/.test(k.size)) && !k.lens.near) k.lens = { ...k.lens, frame: uniq([...k.lens.frame, ...more]) }; });
  // while its own words are said, what lies there (or the animal that sits on it) has a picture to itself: the piece and what is on it, nobody before it
  const shown = new Set<string>(), known = new Set<string>(); if (led) shots.forEach((x, n) => { const f = facts[n], tr = f ? ((staging.shots ?? [])[f.i] as { travel?: unknown } | undefined)?.travel : undefined; if (!f || tr) return; const ms = musts[f.i] ?? [], real = (w: string) => (t.things?.some((q) => q.id === w) ? w : (staging.sets ?? []).some((z) => z.pieces.some((q) => q.id === pieceId(w))) ? pieceId(w) : undefined), beast = (w: string) => !people.has(w) && !!t.things?.some((q) => q.id === w), engine = (w: string) => f.machines.some((q) => q.id === w);
    const mine0 = ms.filter((m) => !m.says && !shown.has(m.what) && (!m.strict && / lies$/.test(m.what) || !m.strict && / is at /.test(m.what) && m.who.some(beast)) || m.strict && m.who.length > 0 && m.who.every(beast) && !m.things?.some((w) => people.has(w)) && ms.some((q) => / is at /.test(q.what) && q.who[0] === m.who[0])).map((m) => { shown.add(m.what); return { at: m.at ?? 0, ids: [...m.who.filter(beast), ...(m.strict ? ms.filter((q) => / is at /.test(q.what) && q.who[0] === m.who[0]).slice(-1).flatMap((q) => q.things ?? []) : m.things ?? [])].map(real).filter((w): w is string => !!w && !Object.values(f.holds).includes(w)) }; }).filter((m) => m.ids.some((w) => t.things?.some((q) => q.id === w)));
    // whatever comes into the story for the first time (a lorry that stops, a boat, a butterfly) is seen whole once: a machine together with whoever is there, what is too small beside a person by itself
    const framed = (w: string) => x.cam.some((k, m) => k.lens?.frame?.includes(w) && ((x.cam[m + 1]?.t ?? 1) - k.t) * f.sec > 0.8 && (engine(w) ? (f.machines.find((q) => q.id === w)!.stops ?? 0) < (x.cam[m + 1]?.t ?? 1) - 0.5 / f.sec : (k.lens.share * (t.things?.find((q) => q.id === w)?.height ?? 1)) / (k.lens.frame.some((o) => people.has(o)) ? 1.5 : 1) > 0.09));
    const told1 = !t.scenes[f.i]?.voiceover?.trim() ? [] : uniq([...f.machines.map((q) => q.id), ...f.here.filter(beast)]).filter((w) => !known.has(w) && !f.vehicles.includes(w) && !Object.values(f.holds).includes(w)).flatMap((w) => { known.add(w); if (framed(w) || mine0.some((m) => m.ids.includes(w))) return []; const m = ms.find((q) => !q.says && (q.who.includes(w) || q.things?.includes(w)) && (q.at ?? 0) > 0.02), stops = f.machines.find((q) => q.id === w)?.stops, last1 = 1 - 1.3 / f.sec; return [{ at: Math.max(0, Math.min(last1, Math.max(m?.at ?? 0.35, stops ?? 0))), ids: [w] }]; });
    const mine = [...mine0, ...told1].map((m) => { const s0 = Math.max(0, ...m.ids.map((w) => f.machines.find((q) => q.id === w)?.stops ?? 0)); return s0 > m.at ? { ...m, at: Math.min(s0, Math.max(0, 1 - 1.3 / f.sec)) } : m; }).sort((a, b) => a.at - b.at);
    for (let last = -1; mine.length; ) { const m0 = mine.shift()!; if (m0.at < last) continue; mine.unshift(m0); // (one picture for all that is told within its time)
    const face = ms.filter((m) => FEELS.test(m.what)), a0 = Math.max(0, mine[0].at - 0.25 / f.sec), /* (a face with the news on it is not taken away for a thing) */ a = face.reduce((q, m) => (q > m.t0 - 0.9 / f.sec && q < m.t1 ? m.t1 : q), a0), same = mine.filter((m) => m.at - mine[0].at < 2.6 / f.sec), ids = uniq(same.flatMap((m) => m.ids)).slice(0, 4), next = ms.filter((m) => m.strict && !m.says && !m.who.every(beast) && !/ look /.test(m.what) && (m.at ?? m.t0) > a + 0.3 / f.sec).reduce((q, m) => Math.min(q, FEELS.test(m.what) ? m.t0 + 0.1 / f.sec : m.at ?? m.t0), 1), z0 = Math.min(next - 0.1 / f.sec, a + 3.4 / f.sec), /* (nobody does anything any more: it stays till the scene ends) */ z = next === 1 && (1 - z0) * f.sec < 3 && !mine[same.length] ? 1 : z0; mine.splice(0, same.length); if ((z - a) * f.sec < 0.9) continue; last = z;
    const was = [...x.cam].reverse().find((k) => k.t <= z)!, first = x.cam.find((k) => k.lens); if (!first?.lens || !was) continue; const { near: _n, move: _m, at: _a, must: _u, stage: _s, cue: _c, spot: _p, roll: _r, ...v } = first.lens; void _n; void _p; void _r; void _m; void _a; void _u; void _s; void _c;
    const own = { t: a, size: "medium", cut: true, lens: { ...v, setup: "lies-there", why: "thing", ...(ids.every(engine) ? { frame: uniq([f.say ?? musts[f.i]?.find((m) => m.who.some((w) => people.has(w) && f.here.includes(w)))?.who.find((w) => people.has(w)) ?? "", ...ids]).filter(Boolean), share: 0.34, pitch: 4 } : { frame: ids, share: 0.4, stage: { who: {}, drop: f.here.filter((w) => people.has(w) && !f.borne.includes(w)) }, pitch: Math.max(6, v.pitch ?? 0), ...(f.here.includes(ids[0]) && !p.never.includes("track") && ((f.shot as { world?: { supports?: { who: string; move?: string }[] } }).world?.supports ?? []).some((q) => q.who === ids[0] && /^(?:crawl|walk|run|glide|swim|fly)$/.test(q.move ?? "")) ? { move: { kind: "track" as const, amount: 0.2 } } : {}) }) } } as unknown as CamKey, tail = 1 - z > 0.7 / f.sec ? [{ ...was, t: z, cut: true } as CamKey] : []; x.cam = [...x.cam.filter((k) => k.t < a - 0.6 / f.sec || k.t === 0 && a > 0), own, ...tail.filter((k) => !x.cam.some((q) => q.t > z && q.t - z < 0.7 / f.sec)), ...x.cam.filter((k) => k.t > z)]; } });
  // (and at least one picture of the scene is far enough back to have it: a sentence about shoes on the step is not told by a face alone)
  if (led) shots.forEach((x, n) => { const f = facts[n]; if (!f || f.vehicles.length || f.moving || f.borne.length || /* (nor is a player's picture stepped back for the stand) */ (f.shot as { world?: { arena?: unknown } }).world?.arena) return; const lies = (musts[f.i] ?? []).filter((m) => !m.strict && !m.says && m.things?.length && (/ lies$/.test(m.what) || / is at /.test(m.what))); if (!lies.length) return;
    const ids = uniq(lies.flatMap((m) => m.things!)).map((w) => (t.things?.some((q) => q.id === w) ? w : pieceId(w))).filter((w) => !Object.values(f.holds).includes(w) && (t.things?.some((q) => q.id === w) || (staging.sets ?? []).some((z) => z.pieces.some((q) => q.id === w)))).slice(0, 3); if (!ids.length || x.cam.some((k) => ids.every((w) => k.lens?.frame?.includes(w)))) return;
    const at = lies[0].at ?? 0, from = (m: number) => (m ? x.cam[m].t : 0), to = (m: number) => x.cam[m + 1]?.t ?? 1, ok = x.cam.map((_, m) => m).filter((m) => { const k = x.cam[m]; return !!k.lens?.frame?.some((w) => people.has(w)) && !(musts[f.i] ?? []).some((q) => q.strict && !q.says && (q.at ?? (q.t0 + q.t1) / 2) >= from(m) && (q.at ?? (q.t0 + q.t1) / 2) < to(m)); }); const all = ok.length ? ok : x.cam.map((_, m) => m).filter((m) => !!x.cam[m].lens?.frame), m = all.find((q) => at >= from(q) && at < to(q)) ?? all.sort((a, b) => to(b) - from(b) - (to(a) - from(a)))[0]; if (m === undefined) return;
    const { near: _n, move: _m, at: _a, ...v } = x.cam[m].lens!, { on: _o, push: _p, ...bare } = x.cam[m]; void _n; void _m; void _a; void _o; void _p; x.cam[m] = { ...bare, size: "wide", lens: { ...v, frame: uniq([...v.frame!, ...ids]), share: 0.42 } } as CamKey; });
  // a chase is two people: every scene of it opens on both, and nobody runs alone in two pictures one after the other
  { let alone = false; shots.forEach((x, n) => { const f = facts[n], tr = f ? ((staging.shots ?? [])[f.i] as { travel?: { told?: boolean; gait?: Record<string, string>; drift?: Record<string, number> } } | undefined)?.travel : undefined, both = tr?.told && tr.drift ? Object.keys(tr.gait ?? {}) : []; if (both.length < 2) { alone = false; return; } x.cam.forEach((k, m) => { const l = k.lens?.frame?.filter((w) => both.includes(w)) ?? []; if (l.length >= 2 || !l.length || !k.lens) { alone = false; return; } if (m && !alone) { alone = true; return; } const { at: _a, stage, ...v } = k.lens; void _a; const { on: _o, ...bare } = k; void _o; x.cam[m] = { ...bare, size: "two", lens: { ...v, frame: uniq([...v.frame!, ...both]), share: Math.min(v.share ?? 0.44, 0.44), ...(stage?.drop?.some((w) => !both.includes(w)) ? { stage: { ...stage, drop: stage.drop.filter((w) => !both.includes(w)) } } : {}) } } as CamKey; alone = false; }); }); }
  // who drives off is let go: the last picture stays with whoever is left standing there, and the machine leaves it
  shots.forEach((x, n) => {
    const f = facts[n], sh = f ? ((staging.shots ?? [])[f.i] as { actors?: Record<string, { t: number; at?: string }[]>; world?: { supports?: { who: string; by?: string; on?: string; move?: string; effort?: number; path?: { at: number[] }[] }[] } } | undefined) : undefined, sup = sh?.world?.supports ?? [], off = sup.filter((q) => q.by === "none" && q.move === "glide" && q.effort && Math.abs(q.path?.at(-1)?.at[0] ?? 0) > 5 && Math.abs(q.path?.[0]?.at[0] ?? 9) < 2).map((q) => q.who); if (!off.length || x.cam.length < 2) return;
    const riders = sup.filter((q) => q.by === "seat" && off.some((o) => q.on?.startsWith(`${o}.`))).map((q) => q.who), stay = Object.keys(sh!.actors ?? {}).filter((w) => people.has(w) && !riders.includes(w) && !(sh!.actors![w] ?? []).some((k) => /^off/.test(k.at ?? ""))), last = x.cam.at(-1)!; if (!stay.length || !last.lens || !last.lens.frame?.some((w) => riders.includes(w))) return;
    const { on: _o, push: _p, angle: _a, ...bare } = last, { near: _n, move: _m, stage: _s, at: _t, ...v } = last.lens; void _o; void _p; void _a; void _n; void _m; void _s; void _t; x.cam[x.cam.length - 1] = { ...bare, size: "wide", lens: { ...v, frame: stay.slice(0, 2), share: 0.42 } } as CamKey;
  });
  // who carries somebody is seen with them on the back, in every picture there is of either
  shots.forEach((x, n) => { const f = facts[n], pairs = !f ? [] : (((staging.shots ?? [])[f.i] as { binds?: { kind?: string; who?: string[]; on?: string }[] } | undefined)?.binds ?? []).filter((b) => b.kind === "carry_person" && b.on).map((b) => [...(b.who ?? []), b.on!]); for (const k of x.cam) for (const l of pairs) if (k.lens?.frame?.some((w) => l.includes(w)) && k.size !== "close" && k.size !== "insert") { const drop = k.lens.stage?.drop?.filter((w) => !l.includes(w)); k.lens = { ...k.lens, frame: uniq([...k.lens.frame, ...l]), ...(k.lens.stage ? { stage: { ...k.lens.stage, drop: drop?.length ? drop : undefined } } : {}) }; } });
  // and the first moment of every picture once more: an edge through a neck, a knee or half a face is mended (edges.ts)
  mendReel(t, staging, facts, shots, (f, a, z) => (musts[f.i] ?? []).filter((m) => (m.at ?? m.t1) >= a - 0.02 && (m.at ?? m.t0) < z).flatMap((m) => m.who), (l) => faultsOf(t, staging, l, p), led);
  const firstPick = path[0], lastPick = path.at(-1)!, idOf = (u: Pick) => u.g?.p.id ?? u.used.c.id;
  return { shots, notes, fallbacks, keys: path.length, used: { style: p.id, opening: idOf(firstPick), ending: idOf(lastPick), signatures: uniq(path.filter((u) => u.g || u.used.c.own).map(idOf)), joke: p.telling.joke } };
}

/** who has just been given it: after a hand-over it is in the other hand */
const givenTo = (f: Facts, thing: string, at: number): string | undefined => (f.shot.actions ?? []).filter((a) => a.kind === "give" && a.thing === thing && a.t <= at + 0.02).at(-1)?.to;
const holderOf = (f: Facts, thing: string, at: number): string | undefined => givenTo(f, thing, at) ?? Object.keys(f.holds).find((w) => f.holds[w] === thing);
export function boxesOf(t: SceneTimeline, f: Facts, frame: readonly string[], bodies: readonly Box3[], vehicles: readonly Box3[], at: number): Box3[] {
  const out = frame.flatMap((w): Box3[] => { const b = bodies.find((x) => x.who === w) ?? vehicles.find((x) => x.who === w), th = b ? undefined : t.things?.find((x) => x.id === w); return b ? [b] : th && frame.length === 1 ? [thingBox(w, (th.height ?? 0.2) * 5.4, bodies, f.holds, givenTo(f, w, at))] : [] /* between two whole bodies it needs no box */; });
  return out.length ? out : [EMPTY_BOX];
}
/** What the guards still find in a finished plan, for the checks: every planned key looked at again from the saved reel. */
export function faultsOf(t: SceneTimeline, staging: Staging, shots: readonly { cam: readonly CamKey[] }[], profile: DirectorProfile): Fault[] {
  const facts = factsOf(t, staging), people = new Set((t.characters ?? []).map((c) => c.id));
  return shots.flatMap((s, shot) => { const f = facts[shot]; if (!f || f.locked) return []; const looks = looksOf(t, staging, shot);
    return s.cam.flatMap((k, key): Fault[] => { const v = k.lens; if (!v || v.skip || isEmpty(v.by)) return []; const next = s.cam.slice(key + 1).find((x) => !x.lens?.skip)?.t ?? 1, { bodies, vehicles, raised } = boxesIn(looks, k.t, next), l = restaged(bodies, v.stage), frame = boxesOf(t, f, v.frame, l, vehicles, k.t);
      return faultsAt(v, sightOf(camOf(v, frame, { bubble: !!f.say, projection: profile.projection, t: (k.t + next) / 2 }), l, v.share), { speaker: f.say, raised, people }).map((what) => ({ shot, key, what })); }); });
}
