import { freeOfAll } from "./cover";
import type { SceneTimeline } from "../../../remotion/schema";
import { pieceId } from "../../studio/brief";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import { isMob, teamOf } from "../stage/spots";
import { ANIMAL, wordAt } from "../repair";
import type { Deed, Do, Limb, Look, Mark, Rec, Seen, SeenBody, SeenPic, Told } from "../types";
import { LIKE } from "./compare";

/**
 * WHAT AN EYE ASKS OF A PICTURE. For every key deed of the record, and for everything the record says lies or sits somewhere: is the
 * doer in the picture, the part of the body that does it, and the thing it is done to or with, large enough on a phone and not covered;
 * does "in, on, under" hold; does what should move get somewhere; does a changed thing look changed. Asked of the RECORD and of the
 * played frames alone (measure.ts). Which row staged it, and what that row says it did, is never read here: a step called "cut" is no cut.
 */
export type EyeKind = "doer" | "limb" | "thing" | "small" | "covered" | "reach" | "pose" | "relation" | "still" | "unchanged" | "water" | "face" | "twice" | "record";
export type EyeWhy = { kind: EyeKind; text: string; /** who or what has to come into the picture, or larger */ who?: string };
export type EyeSays = { s: number; deed?: number; scene: number; t: number; right: boolean; what: string; why: EyeWhy[]; /** all it is about */ who: string[]; /** a camera alone may cure it */ lens: boolean };

/** picture shares: 1080 wide, 1920 high; a phone shows it about 6.5 cm wide */
const ASPECT = 1920 / 1080, SMALL = 0.07, /** a key, a needle: long enough and still a line */ THIN = 0.04, BODY_HIGH = 0.16, SEEN = 0.6, CLEAR = 0.5;
/** a hand is at the head within so many halves of a head from its middle */
const AT = 1.55;
/** how long it has to be seen, looks out of four a second */
const LONG = 2;
const HAND: ReadonlySet<Do> = new Set(["reach", "touch", "take", "put", "give", "hold", "lift", "pull", "push", "carry", "throw", "catch", "hit", "drop", "open", "close", "wear", "takeoff", "wipe", "cut", "write", "cook", "work", "play", "wave", "point", "hug", "call", "read"]);
const MOUTH: ReadonlySet<Do> = new Set(["eat", "drink", "blow", "shout"]);
/** what a face does is seen on a face that is large: its half, in picture widths */
const FACE = 0.085;
/** parts of a body are no things that lie about; the ground is under everybody */
const PART = /^(?:.*-)?(?:finger|thumb|hand|palm|fist|arm|elbow|shoulder|back|chest|belly|stomach|lap|knee|leg|foot|feet|toe|heel|head|forehead|face|cheek|chin|nose|nostril|ear|eye|eyebrow|lip|mouth|tongue|teeth|tooth|neck|throat|hair|wrist|breath|sweat|tear)s?$/, GROUND = /^(?:.*-)?(?:ground|floor|street|road|lane|path|earth|grass|sand|soil|yard|courtyard|field|footpath|pavement|court|pitch|platform|deck)(?:-.*)?$/;
const LOOSE = /^(?:.*-)?(?:finger|thumb|hand|palm|fist|arm|elbow|shoulder|knee|leg|foot|feet|toe|head|forehead|face|cheek|chin|nose|nostril|ear|eye|lip|mouth|tongue|body)s?$/;
/** the part of a body somebody's hand goes to, by where it is */
const AT_HEAD = /\b(?:head|forehead|face|cheek|chin|nose|ear|eye|eyes|mouth|lips?|hair|neck|throat|brow|temple)s?\b/;
/** deeds that take somebody from one place to another */
const WAY: ReadonlySet<Do> = new Set(["go", "come", "leave", "run", "follow", "crawl", "swim", "ride", "row", "drive", "climb", "jump", "fall", "slip"]);
/** deeds after which the thing is somewhere else */
const MOVES: ReadonlySet<Do> = new Set(["take", "put", "give", "lift", "pull", "push", "throw", "catch", "kick", "drop"]);
/** deeds that are a shape of the body */
const SHAPE: Partial<Record<Do, RegExp>> = { crawl: /crawl/, swim: /swim|float/, climb: /climb|hang/, lie: /lie/, sit: /sit|ride/, kneel: /kneel|crouch/, ride: /ride|sit/, row: /ride|sit|stand/ };
/** deeds that are nothing without a thing */
const NEEDS: ReadonlySet<Do> = new Set(["drop", "throw", "put", "give", "cut", "wear", "takeoff", "write", "eat", "drink"]);
/** deeds at which the hand need not be at the thing: it is only looked at or aimed at */
const FAR: ReadonlySet<Do> = new Set(["look", "wave", "point", "search", "follow", "shout", "call", "throw", "go", "come", "run", "leave", "turn", "kick", "shoot", "nod", "laugh", "cry", "hide", "dance", "drop"]);

type Box = readonly [number, number, number, number];
const inPic = (p: readonly [number, number] | undefined, m = 0.01) => !!p && p[0] > m && p[0] < 1 - m && p[1] > m && p[1] < 1 - m;
const share = (b: Box) => { const a = Math.max(1e-6, (b[2] - b[0]) * (b[3] - b[1])); return (Math.max(0, Math.min(1, b[2]) - Math.max(0, b[0])) * Math.max(0, Math.min(1, b[3]) - Math.max(0, b[1]))) / a; };
/** the larger side of it, in picture widths */
const large = (b: Box) => Math.max(b[2] - b[0], (b[3] - b[1]) * ASPECT);
/** from a point to a box, in picture widths */
const off = (p: readonly [number, number], b: Box) => Math.hypot(Math.max(b[0] - p[0], 0, p[0] - b[2]), Math.max(b[1] - p[1], 0, p[1] - b[3]) * ASPECT);
/** from a box to a box, in picture widths */
const apart = (a: Box, b: Box) => Math.hypot(Math.max(a[0] - b[2], b[0] - a[2], 0), Math.max(a[1] - b[3], b[1] - a[3], 0) * ASPECT);
const mid = (b: Box): [number, number] => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
/** the same name, however far either was cut: a story's id is longer than a drawn thing's */
const same = (a: string, b: string) => { const p = pieceId(a), q = pieceId(b); return p === q || (p.length > 9 && q.startsWith(p)) || (q.length > 9 && p.startsWith(q)); };
/** the thing of that name in this picture; the nearest to a hand when there are several */
export function picOf(l: Look, id: string): SeenPic | undefined {
  const all = l.pics ?? [], own = all.filter((p) => same(p.id, id)); if (own.length) return own.sort((a, b) => share(b.box) - share(a.box))[0];
  const word = id.toLowerCase().split("-").filter((w) => w.length > 2), named = all.filter((p) => { const n = ` ${p.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")} `; return word.length > 0 && n.includes(` ${word.at(-1)} `); }); return named.sort((a, b) => share(b.box) - share(a.box))[0];
}
/** the part of the body a deed is done with */
export const limbOf = (d: Deed): Limb => d.move?.by ?? (d.part === "back" ? "body" : d.part ? d.part : d.do === "kick" ? "foot" : MOUTH.has(d.do) ? "mouth" : HAND.has(d.do) ? "hand" : /^(?:look|nod|laugh|cry|search)$/.test(d.do) ? "head" : "body");
const pointsOf = (b: SeenBody, limb: Limb): [number, number][] => (limb === "hand" || limb === "hands" ? b.hands : limb === "foot" ? b.feet ?? [] : limb === "mouth" ? (b.mouth ? [b.mouth] : []) : b.head ? [[b.head[0], b.head[1]]] : []);

export function eye(told: Told, seen: Seen, t: SceneTimeline, rec: Rec): EyeSays[] {
  const C = clockOf(t, rec), start: number[] = []; t.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  const when = (m: Mark) => { const q = C.at(m); return { scene: q.scene, t: start[q.scene] + q.u * C.sec(q.scene) }; }, cast = new Set(rec.cast.map((c) => c.id)), out: EyeSays[] = [];
  const inScene = new Map<number, Look[]>(); for (const l of seen.looks) inScene.set(l.scene, [...(inScene.get(l.scene) ?? []), l]);
  /** ids of somebody in the picture: one of a pair, or themselves */ const bodies = (id: string): string[] => teamOf(id, rec) ?? [id], find = (l: Look, id: string) => l.bodies.find((b) => bodies(id).includes(b.who) || pieceId(b.who) === pieceId(id));
  /** a place whose name is a thing (a well, a tower) has to be drawn like any thing */
  const sets = JSON.stringify((t.staging as { sets?: unknown } | undefined)?.sets ?? []).toLowerCase(), drawnPlace = (id: string) => id.toLowerCase().split("-").some((w) => w.length > 2 && sets.includes(w));
  /** it is of the place itself, no thing of its own: water, a street, a room */ const ground = (id: string) => GROUND.test(id) || BEHIND.test(id) || rec.places.some((p) => same(p.id, id) && (WET.test(id.replace(/-/g, " ")) || drawnPlace(p.id))), wet = (id: string) => WET.test(id.replace(/-/g, " "));

  const people = new Map(((t.characters ?? []) as { id: string; recipe?: { plan?: string } }[]).map((c) => [c.id, c])), asPerson = (id: string): boolean => { const c = people.get(id); return c?.recipe?.plan === "biped"; };
  /** a body without arms and knees: a snake, a cat, a bird go their own way */ const creature = (id: string) => { const q = people.get(id)?.recipe?.plan; return q ? q !== "biped" : seen.looks.some((l) => find(l, id)?.thing); };
  /** drawn among the others without a sheet of its own: with arms and legs */ const upright = (id: string) => bodies(id).some(asPerson) || (!people.has(id) && !creature(id) && seen.looks.some((l) => find(l, id)));
  /** the one is in or on the other from the start: they are one thing to the eye */ const holdsIt = (a: string, b: string) => { const at = /^(?:in|on|of) (\S+)/.exec(rec.things[a] ?? "")?.[1]; return !!at && same(at, b); };
  const bodyWhy = (l: Look, id: string, main: boolean): EyeWhy[] => {
    const b = find(l, id); if (!b || b.inside < 0.05) return [{ kind: "doer", text: `${id} is not in the picture`, who: id }];
    if (b.inside < (main ? SEEN : 0.4)) return [{ kind: "doer", text: `only ${Math.round(b.inside * 100)} % of ${id} is in the picture`, who: id }];
    if (freeOfAll(b) < CLEAR || (main && b.wet && (b.sunk ?? 0) > 0.8)) return [{ kind: "covered", text: `${id} is behind ${b.behind ?? "the water"}`, who: id }];
    if ((b.box[3] - b.box[1]) < (b.thing ? 0.05 : /lie|crawl|swim|float/.test(b.pose) ? 0.05 : /sit|kneel|crouch|ride/.test(b.pose) ? BODY_HIGH * 0.65 : BODY_HIGH) && large(b.box) < 0.3) return [{ kind: "small", text: `${id} is too small to see`, who: id }]; return [];
  };
  const thingWhy = (l: Look, id: string): EyeWhy[] => {
    if (cast.has(id)) return bodyWhy(l, id, false); if (wet(id) && !(rec.things[id] !== undefined && picOf(l, id))) return l.world.includes("flood") || l.water !== undefined || l.bodies.some((b) => /^(?:boat|ship|raft|canoe|nouka)\b/.test(b.on ?? "")) ? [] : [{ kind: "water", text: `there is no ${id} in the picture`, who: id }];
    const p = picOf(l, id), inner = /^in (\S+)/.exec(rec.things[id] ?? "")?.[1]; if (!p && inner && wet(id)) return thingWhy(l, inner); if (!p && l.bodies.some((b) => b.inside > 0.4 && (b.on ?? "").toLowerCase().split(/[ .]/).includes(pieceId(id).toLowerCase()))) return []; if (!p && l.bodies.some((b) => b.inside > 0.5 && b.wears.some((x) => id.split("-").some((k) => k.length > 3 && x.toLowerCase().includes(k.replace(/s$/, "")))))) return []; if (!p) return ground(id) ? [] : [{ kind: "thing", text: `${id} is not in the picture`, who: id }];
    const big = large(p.box), s = share(p.box); if (s < 0.05) return [{ kind: "thing", text: `${id} is outside the picture`, who: id }]; if (s < 0.55 && large([Math.max(0, p.box[0]), Math.max(0, p.box[1]), Math.min(1, p.box[2]), Math.min(1, p.box[3])]) < 0.25) return [{ kind: "thing", text: `only ${Math.round(s * 100)} % of ${id} is in the picture`, who: id }];
    if (p.clear < 0.34) return [{ kind: "covered", text: `${id} is covered`, who: id }]; if (big < SMALL || (big < 0.12 && Math.min(p.box[2] - p.box[0], (p.box[3] - p.box[1]) * ASPECT) < THIN)) return [{ kind: "small", text: `${id} is ${Math.round(big * 100)} % of the picture wide`, who: id }]; return [];
  };
  /** "in", "on", "under" as the picture has it; the piece's own box is what an eye goes by */
  const relWhy = (l: Look, id: string, rel: string, of0: string): EyeWhy[] => {
    /* ("father-shoulders" is the father) */ const owner = PART.test(of0) ? rec.cast.find((c) => of0.startsWith(`${c.id}-`))?.id : undefined, of = owner ?? of0;
    const me: { box: Box; at?: readonly number[]; on?: string; rel?: string } | undefined = cast.has(id) ? find(l, id) : picOf(l, id); if (!me) return [];
    const say = (text: string): EyeWhy[] => [{ kind: "relation", text }];
    if (wet(of)) { if (!/^(?:in|under)$/.test(rel)) return []; const b = find(l, id); if (!b) return []; return (b.sunk ?? 0) < 0.08 && !/swim|float|ride/.test(b.pose) ? say(`${id} is not in the water`) : []; }
    const who = cast.has(of) ? find(l, of) : undefined, p = who ? { box: who.box as Box, at: who.at } : picOf(l, of); if (p && p === (me as unknown)) return []; if (!p) return ground(of) || (me.on ?? "").toLowerCase().split(/[ .]/).includes(pieceId(of).toLowerCase()) ? [] : [{ kind: "thing", text: `${of} is not in the picture`, who: of }];
    const [mx] = mid(me.box), w = Math.max(0.06, p.box[2] - p.box[0]), h = Math.max(0.03, p.box[3] - p.box[1]), over = mx > p.box[0] - w * 0.25 && mx < p.box[2] + w * 0.25, foot = me.box[3], sits = same(me.on ?? "", of) || (me.on ?? "").toLowerCase().split(/[ .]/).includes(pieceId(of).toLowerCase());
    if (rel === "on" || rel === "above") { if (!over) return say(`${id} is beside ${of}, not ${rel} it`); if (rel === "on" && !who && !cast.has(id) && h < (me.box[3] - me.box[1]) * 0.6 && me.box[1] < p.box[3] && me.box[3] > p.box[1]) return []; /* (a shirt on a rope hangs from it) */ if (rel === "on" && !sits && foot > p.box[3] - h * 0.02 && !who) return say(`${id} stands before ${of}, not on it`); if (rel === "on" && !who && !SLOPE.test(of) && !/lie/.test((me as { pose?: string }).pose ?? "") && h > 2.5 * (me.box[3] - me.box[1]) && foot > p.box[1] + h * 0.75) return say(`${id} is at the foot of ${of}, not on it`); if (rel === "above" && foot > p.box[1] + h * 0.4) return say(`${id} is not above ${of}`); return []; }
    if (rel === "under") return !over || (me.box[1] < p.box[1] + h * 0.12 && !sits) ? say(`${id} is not under ${of}`) : [];
    if (rel === "in") return (!cast.has(id) && !who && (p as SeenPic).how === "machine" && (me as SeenPic).how === "loose" && (me.at?.[1] ?? 1) < 0.2) || (!over && !sits) || (!who && !cast.has(id) && !sits && foot < p.box[1] + h * 0.02) || (!who && !cast.has(id) && !sits && (me.box[1] + me.box[3]) / 2 > p.box[3] + h * 0.1) ? say(`${id} is not in ${of}`) : [];
    if (rel === "behind") return me.at && p.at && me.at[2] > p.at[2] + 0.1 ? say(`${id} is before ${of}, not behind it`) : []; return [];
  };
  /** where the record says the part goes that is no thing: the own head, the ground, somebody's shoulder */
  const placeWhy = (l: Look, d: Deed, limb: Limb): EyeWhy[] => {
    const b = find(l, d.who), at = d.move?.at ?? "", low = GROUND.test(d.to ?? "") || at === "down"; if (!b?.head) return []; const r = Math.max(0.02, b.head[2]), pts = pointsOf(b, limb), own = /^own /.test(at) || (!!d.to && (same(d.to, d.who) || (PART.test(d.to) && !d.to.includes("-")))), where = AT_HEAD.test(at) || !d.to || !own || same(d.to, d.who) ? at : `own ${d.to}`;
    if (own && (limb === "hand" || limb === "hands") && AT_HEAD.test(where)) { const near = Math.min(...pts.map((p) => Math.hypot(p[0] - b.head![0], (p[1] - b.head![1]) * ASPECT))); const over = d.with ? picOf(l, d.with) : undefined; return near > r * AT && !(over && large(over.box) > r * 2 && off([b.head[0], b.head[1]], over.box) < r) ? [{ kind: "reach", text: `the hand is not at the ${where.replace("own ", "")}` }] : []; }
    if (own && /^hands?$/.test(limb) && /\b(?:knee|leg|calf|calves|ankle|shin|foot|feet|heel|toe)s?\b/.test(at) && !pts.some((p) => p[1] > b.box[1] + (b.box[3] - b.box[1]) * 0.62)) return [{ kind: "reach", text: `the hand is not at the ${at.replace("own ", "")}` }];
    if (limb === "head" && low && (b.box[3] - b.head[1]) * ASPECT > r * 2.6) return [{ kind: "reach", text: `the head of ${d.who} is not down there` }];
    const near2 = (o0: SeenBody) => Math.min(...pts.map((p) => off(p, o0.box))) > (b.box[3] - b.box[1]) * ASPECT * 0.08;
    if (limb === "head" && d.to && cast.has(d.to) && !same(d.to, d.who) && /^(?:touch|hold|put|push|hit|bump|hug)$/.test(d.do)) { const o1 = find(l, d.to); if (o1 && near2(o1)) return [{ kind: "reach", text: `the head of ${d.who} is not at ${d.to}` }]; }
    const other = Object.keys(told.is).find((id) => id !== d.who && at.startsWith(`${id} `)), o = other ? find(l, other) : undefined; if (o?.head && AT_HEAD.test(at.slice(other!.length))) { const near = Math.min(...pts.map((p) => Math.hypot(p[0] - o.head![0], (p[1] - o.head![1]) * ASPECT))); if (near > Math.max(0.02, o.head[2]) * 1.8) return [{ kind: "reach", text: `the ${limb} is not at the ${at}` }]; }
    return [];
  };
  const reachWhy = (l: Look, d: Deed, limb: Limb, to: string, far: boolean): EyeWhy[] => {
    const b = find(l, d.who); if (!b) return []; const pts = pointsOf(b, limb), other = cast.has(to) ? find(l, to) : undefined, p = other ? { box: other.box as Box, how: "body", who: undefined } : picOf(l, to); if (!p || !pts.length) return [];
    if (p.how === "held" && p.who === b.who && limb !== "mouth") return []; const tool = d.with && d.with !== to ? picOf(l, d.with) : undefined, near = Math.min(...pts.map((q) => off(q, p.box)), ...(tool?.how === "held" && tool.who === b.who ? [apart(tool.box, p.box)] : [])), tall = (b.box[3] - b.box[1]) * ASPECT, held = d.with ? 0.12 : /* (an arm goes round somebody: the palm is behind them) */ other ? 0.08 : 0; return near > (far ? 9 : (limb === "mouth" ? (d.do === "blow" ? 0.2 : 0.035) : 0.09 + held) * tall + 0.015) ? [{ kind: "reach", text: `the ${limb} is ${Math.round((near / tall) * 170)} cm from ${to}`, who: to }] : [];
  };

  for (const d of told.deeds) {
    if (!d.key || isMob(d.who, rec) || /* (whoever tells it looks at it: the sentence is about the thing) */ (d.who === "me" && /^(?:look|point)$/.test(d.do))) continue; const at = when(d.at), all = inScene.get(at.scene) ?? [], l = all.filter((x) => x.t > at.t - 0.35 && x.t < at.t + (/^(?:sit|lie|kneel|stand|hang)$/.test(d.do) ? 1.6 : 2.1)); if (!l.length) continue;
    const limb = limbOf(d), own = !!d.to && same(d.to, d.who), to = own || PART.test(d.to ?? "") ? undefined : d.to, face = limb === "mouth" || limb === "head", asks = [...new Set([to, d.with].filter((x): x is string => !!x && !same(x, d.who) && !PART.test(x) && !GROUND.test(x)))], end = d.end ?? nowOf(told.is[d.who], { ...d.at, k: Math.min(1, d.at.k + 0.2) }), far = FAR.has(d.do), what = [d.who, d.do === "other" ? d.word : d.do, d.to, d.with && d.with !== d.to ? `with ${d.with}` : ""].filter(Boolean).join(" ");
    const loser = /^(?:take|catch)$/.test(d.do) ? told.holds.find((h) => (h.v.thing === to || h.v.thing === d.with) && h.v.who !== d.who && cast.has(h.v.who) && h.b.s === d.at.s && Math.abs(h.b.k - d.at.k) < 0.05)?.v.who : undefined;
    const live = cast.has(d.who), one = (x: Look): EyeWhy[] => {
      const why = live ? bodyWhy(x, d.who, true) : thingWhy(x, d.who); if (why.length) return [...why, ...asks.flatMap((id) => thingWhy(x, id))]; const b = find(x, d.who);
      if (live && b && !b.thing) { const pts = pointsOf(b, limb); if (limb !== "body" && pts.length && !pts.some((p) => inPic(p))) why.push({ kind: "limb", text: `the ${limb} of ${d.who} is outside the picture`, who: d.who }); }
      if (live && b?.head && !b.thing) { why.push(...placeWhy(x, d, limb)); if (face && !asks.length && !WAY.has(d.do) && !/^(?:look|search|kneel|lie|bend)$/.test(d.do) && !/^(?:down|up)$/.test(d.move?.at ?? "") && (b.head[2] < FACE || !b.face)) why.push({ kind: "face", text: `the face of ${d.who} is too small for it`, who: d.who }); }
      for (const id of asks) { const w = thingWhy(x, id); why.push(...w); if (!w.length && live && limb !== "body" && limb !== "head" && !(id === d.with && to && to !== d.with)) why.push(...reachWhy(x, d, limb, id, far)); }
      // the tool is at the thing, and whoever loses it is there to lose it
      if (to && d.with && !same(to, d.with) && !holdsIt(d.with, to) && !holdsIt(to, d.with) && !cast.has(to) && !cast.has(d.with) && !far && b) { const p = picOf(x, to), q = picOf(x, d.with); if (p && q) { const gap = apart(p.box, q.box); if (gap > (b.box[3] - b.box[1]) * ASPECT * 0.12) why.push({ kind: "reach", text: `${d.with} is nowhere near ${to}`, who: to }); } }
      if (loser && x.t < at.t + 1) why.push(...bodyWhy(x, loser, false));
      if (live && end && end.pose !== "gone" && b && !b.thing) { if (/^(?:sit|lie|kneel|crawl|hang|swim|crouch|climb)$/.test(end.pose) && !(end.pose === "crawl" && creature(d.who)) && (!LIKE[end.pose]?.test(b.pose) || (end.pose === "climb" && b.pose === "stand" && /^(?:ground|center|floor)?\b/.test(b.on ?? "") && /^(?:ground|center|$)/.test(b.on ?? "")))) why.push({ kind: "pose", text: `${d.who} should ${end.pose} and is seen to ${b.pose}` }); if (end.rel && end.of && /^(?:in|on|under|above|behind)$/.test(end.rel) && !same(end.of, d.who) && !GROUND.test(end.of)) why.push(...relWhy(x, d.who, end.rel, end.of)); }
      return why;
    };
    const looks = l.map((x) => ({ x, why: one(x) })), good = looks.filter((x) => !x.why.length), why: EyeWhy[] = good.length >= Math.min(LONG, l.length) ? [] : [...(looks.filter((x) => x.why.length).sort((a, b) => a.why.length - b.why.length || Math.abs(a.x.t - at.t - 0.5) - Math.abs(b.x.t - at.t - 0.5))[0]?.why ?? [])];
    // whoever does it is there for most of it, not for the first step only; and feet that go into water go into water
    if (live && !why.length && d.do !== "leave" && l.length > 3 && l.filter((x) => (find(x, d.who)?.inside ?? 0) < 0.4).length > l.length * 0.55) why.push({ kind: "doer", text: `${d.who} is out of the picture before it is done`, who: d.who });
    if (live && limb === "foot" && WET.test(d.how ?? "") && !l.some((x) => (find(x, d.who)?.sunk ?? 0) > 0.02)) why.push({ kind: "water", text: `the feet of ${d.who} are not in the water` });
    // what happens in it: from before the word to after it
    const span = all.filter((x) => x.t > at.t - 1.1 && x.t < at.t + 2.6);
    if (WAY.has(d.do)) { const p = span.flatMap((x) => { const b = find(x, d.who) ?? picOf(x, d.who); return b?.at ? [{ at: b.at, on: "on" in b ? b.on : undefined, x: mid(b.box) }] : []; }), a = p[0]; const gone = p.length ? Math.max(...p.map((q) => Math.hypot(q.at[0] - a.at[0], q.at[1] - a.at[1], q.at[2] - a.at[2]))) : 0, picture = p.length ? Math.max(...p.map((q) => Math.hypot(q.x[0] - a.x[0], (q.x[1] - a.x[1]) * ASPECT))) : 0; const road = !!t.staging && !!(t.staging as { shots: { travel?: unknown }[] }).shots[at.scene]?.travel; const down = !live && d.do === "fall" && /* (what stands on the ground tips over: how it leans is not measured) */ !(l.some((x) => picOf(x, d.who)?.how === "machine") && (p[0]?.at[1] ?? 0) < 0.2) ? Math.max(0, ...p.map((q, n) => Math.max(...p.slice(0, n + 1).map((o) => o.at[1])) - q.at[1])) : 1; const need = /^(?:run|follow)$/.test(d.do) ? 0.6 : 0.25; if (p.length && ((gone < need && picture < 0.06) || down < 0.25) && !road && d.do !== "leave") why.push({ kind: "still", text: `${d.who} ${down < 0.25 ? "is not seen to come down" : "stays where they are"}` }); }
    if (MOVES.has(d.do)) { const id = /^(?:put|give|throw|drop)$/.test(d.do) && d.with ? d.with : to && !cast.has(to) ? to : d.with; if (id && !cast.has(id)) { const p = span.flatMap((x) => { const q = picOf(x, id); return q ? [q] : []; }); if (p.length > 2) { const a = p[0], far0 = Math.max(...p.map((q) => Math.hypot(mid(q.box)[0] - mid(a.box)[0], (mid(q.box)[1] - mid(a.box)[1]) * ASPECT))); if (far0 < 0.05 && !p.some((q) => q.how !== a.how || q.who !== a.who)) why.push({ kind: "still", text: `${id} stays where it is` }); } } }
    if (live && /^(?:fall|slip)$/.test(d.do) && !why.length) { const p = all.filter((x) => x.t > at.t - 1.1 && x.t < at.t + 1.6).flatMap((x) => find(x, d.who) ?? []); if (p.length > 2 && p.every((b) => (b.pose === "lie") === (p[0].pose === "lie") && (b.pose === "stand") === (p[0].pose === "stand") && Math.abs(b.at[1] - p[0].at[1]) < 0.25)) why.push({ kind: "still", text: `${d.who} is not seen to come down` }); }
    // what somebody let go of comes to rest on something: it does not stay in the air
    for (const id of asks) { if (cast.has(id) || /^(?:throw|kick|blow|shoot|hang)$/.test(d.do)) continue; const p = all.filter((x) => x.t > at.t + 0.4 && x.t < at.t + 3).flatMap((x) => { const q = (x.pics ?? []).find((o) => o.how === "loose" && same(o.id, id)); return q?.at && share(q.box) > 0.4 ? [{ q, x }] : []; }), up = p.filter(({ q, x }) => q.at![1] > 0.45 && !(x.pics ?? []).some((o) => o.id !== q.id && o.how !== "held" && !same(o.id, id) && o.box[0] < mid(q.box)[0] && o.box[2] > mid(q.box)[0] && o.box[1] < q.box[3] + 0.03 && o.box[3] > q.box[1] - 0.02) && !x.lies.some((k) => same(k.thing, id) && k.of)); if (up.length >= 3 && up.length > p.length * 0.6 && Math.max(...up.map((o) => o.q.at![1])) - Math.min(...up.map((o) => o.q.at![1])) < 0.1) why.push({ kind: "relation", text: `${id} hangs in the air` }); }
    // "down" and "up" of a thing are seen as down and up
    for (const [id, v] of Object.entries(d.then ?? {})) { const way = typeof v === "string" && !cast.has(id) ? /(?:^|[ ,])(down|up)(?:$|[ ,])/.exec(v)?.[1] : undefined; if (!way) continue; const p = span.flatMap((x) => { const q = picOf(x, id); return q?.at ? [q.at[1]] : []; }); if (p.length > 2 && (way === "down" ? p.at(-1)! - p[0] : p[0] - p.at(-1)!) > 0.3) why.push({ kind: "relation", text: `${id} goes ${way === "down" ? "up" : "down"}, not ${way}` }); }
    // whoever climbs comes higher
    if (live && end?.pose === "climb" && !why.length) { const p = span.flatMap((x) => find(x, d.who) ?? []); if (p.length > 3 && Math.max(...p.map((b, n) => b.at[1] - Math.min(...p.slice(0, n + 1).map((o) => o.at[1])))) < 0.2) why.push({ kind: "pose", text: `${d.who} never comes up` }); }
    // what the record has on somebody's shoulder, head or back is not in front of the belly
    for (const id of asks) { const m = /^on (\S+) (shoulder|shoulders|head|back)$/.exec(rec.things[id] ?? "") ?? (id === d.with && d.part === "back" && /shoulder/.test(d.how ?? "") ? ["", d.who, "shoulder"] : null); if (!m || !same(m[1], d.who) || !/^(?:carry|hold|go|come|run|leave)$/.test(d.do)) continue; const p = l.flatMap((x) => { const b = find(x, d.who), q = picOf(x, id); return b?.head && q ? [(mid(q.box)[1] - b.head[1]) / Math.max(0.01, b.box[3] - b.box[1])] : []; }); if (p.length > 1 && p.filter((v) => v < (m[2] === "back" ? 0.5 : 0.22)).length < LONG) why.push({ kind: "relation", text: `${id} is not on the ${m[2]} of ${d.who}` }); }
    // a beak or a muzzle that goes for a thing gets there
    if (live && limb === "head" && to && !cast.has(to) && d.move?.path === "tap" && same(d.move.at ?? "", to)) { const p = l.flatMap((x) => { const b = find(x, d.who), q = picOf(x, to); return b?.mouth && q ? [off(b.mouth, q.box) / Math.max(0.02, (b.box[3] - b.box[1]) * ASPECT)] : []; }); if (p.length && Math.min(...p) > 0.15) why.push({ kind: "reach", text: `the head of ${d.who} never comes to ${to}`, who: to }); }
    // an animal of the story drawn as a person
    for (const id of new Set(told.deeds.filter((x) => x === d || (!x.made && x.at.s === d.at.s && Math.abs(x.at.k - d.at.k) < 0.05)).map((x) => x.who))) if (cast.has(id) && (ANIMAL.test(id.replace(/-/g, " ")) || BEAST.test(id)) && upright(id)) why.push({ kind: "doer", text: `${id} is drawn as a person` }); else if (cast.has(id) && WHEELS.test(id) && upright(id)) why.push({ kind: "doer", text: `${id} is a person here, no vehicle is drawn` });
    // what goes on somebody's head, back or shoulder is there in the end
    for (const h of told.holds) { if (MOUTH.has(d.do) || told.deeds.some((x) => x.made && x.do === "wear" && x.with === h.v.thing && x.who === h.v.who && !!d.to && same(d.to, h.v.thing) && !/^(?:wear|carry|put)$/.test(d.do)) || ((h.a.s !== d.at.s || Math.abs(h.a.k - d.at.k) > 0.02) && !(h.v.thing === d.with && h.v.who === d.who && h.a.s === d.at.s && h.a.k < d.at.k)) || !/^(?:head|back|neck|eyes)$/.test(h.v.at)) continue; const p = span.filter((x) => x.t > at.t + 0.3).flatMap((x) => { const b = find(x, h.v.who), q = picOf(x, h.v.thing); return b?.head && q ? [(h.v.at === "head" ? off([b.head[0], b.head[1] - b.head[2] / ASPECT], q.box) + Math.max(0, mid(q.box)[1] - b.head[1]) * ASPECT : Math.hypot(mid(q.box)[0] - b.head[0], (mid(q.box)[1] - b.head[1]) * ASPECT)) / Math.max(0.02, b.head[2])] : []; }); if (p.length > 1 && p.filter((v) => v < (h.v.at === "back" ? 4 : 1.5)).length < Math.max(LONG, p.length / 3)) why.push({ kind: "relation", text: `${h.v.thing} never comes to the ${h.v.at} of ${h.v.who}` }); }
    // where the thing is in the end, when the sentence says so
    const said = rec.sentences.find((x) => x.n === d.at.s)?.text ?? ""; for (const [id, v] of Object.entries(d.then ?? {})) { const m = typeof v === "string" ? /^(in|on|under|above) (\S+?),?(?: (\S+))?(?: |$)/.exec(v) : null; if (!m || GROUND.test(m[3] ?? "") || (rec.places.some((p) => same(p.id, m[2])) && !l.some((x) => picOf(x, m[2]))) || cast.has(id) || cast.has(m[2]) || cast.has(m[2].replace(/['’]s$/, "")) || same(id, m[2]) || !names(said, m[2]) || GROUND.test(m[2]) || HEAP.test(m[2])) continue; const l2 = all.filter((x) => x.t > at.t && x.t < at.t + 3 && picOf(x, id)); if (l2.length > 1 && !l2.some((x) => !relWhy(x, id, m[1], m[2]).length)) why.push({ kind: "relation", text: `${id} is not ${m[1]} ${m[2]} in the end` }); }
    // (how far the played hand stays from what it is at)
    if (to && !far) { const g = l.flatMap((x) => { const b = find(x, d.who); return b?.gap !== undefined && b.touches && same(b.touches, to) ? [b.gap] : []; }); if (g.length && Math.min(...g) > 0.3 && !why.some((x) => x.kind === "reach")) why.push({ kind: "reach", text: `the hand stays ${Math.round(Math.min(...g) * 100)} cm from ${to}` }); }
    // a body that lies there where the story has it stand, or stands where it should sit, whatever the hands do
    if (live && end) { const wrong = l.filter((x) => { const b = find(x, d.who), v = nowOf(told.is[d.who], d.at)?.pose; return !!b && !b.thing && !b.moving && (end.pose === "stand" ? /^(?:lie|sit|kneel|crawl)$/.test(b.pose) && (!v || v === "stand") : end.pose === "sit" ? b.pose === "lie" : false); }); if (wrong.length >= LONG && !why.some((x) => x.kind === "pose")) why.push({ kind: "pose", text: `${d.who} should ${end.pose} and is seen to ${find(wrong[0], d.who)!.pose}` }); }
    // the same thing drawn twice under two names ("radio" and "radio-hugged-to-chest"): one lies there while the other is held
    for (const id of asks) { if (cast.has(id)) continue; const word = id.toLowerCase().split("-"), two = l.filter((x) => { const p = picOf(x, id), q = p && (x.pics ?? []).find((o) => o.id !== p.id && !same(o.id, p.id) && o.how !== "piece" && p.how !== "piece" && share(o.box) > 0.5 && word.every((w) => o.id.toLowerCase().split("-").includes(w)) && o.id.split("-").length > word.length + 1); return !!q && share(p!.box) > 0.5; }); if (two.length > 2) why.push({ kind: "twice", text: `${id} is there twice, under two names` }); }
    // a part of a body is no thing: a hand of its own on the ground or in somebody's hand
    { const n = new Map<string, number>(); for (const x of l) for (const q of x.pics ?? []) if ((q.how === "loose" && LOOSE.test(q.id) || q.how === "held" && /^(?:hand|arm|fist)-/.test(q.id)) && share(q.box) > 0.5 && large(q.box) > 0.03) n.set(q.id, (n.get(q.id) ?? 0) + 1); for (const [id, k] of n) if (k > 2) why.push({ kind: "twice", text: `${id} is there as a thing of its own` }); }
    // a window or a door is part of a house: nobody has it in the hand
    { const n = new Map<string, number>(); for (const x of all) for (const q of x.pics ?? []) if (q.how === "held" && FIXED.test(q.id) && large(q.box) > 0.15) n.set(q.id, (n.get(q.id) ?? 0) + 1); for (const [id, k] of n) if (k > 2 && [d.to, d.with, ...told.deeds.filter((x) => x.who === d.who && x.at.s === d.at.s).map((x) => x.to)].some((x) => x && same(x, id))) why.push({ kind: "relation", text: `${id} is in a hand, not in its wall` }); }
    // where it says they end: under it is under it, on something high is on top of it, on somebody is not on the ground beside them
    for (const y of told.deeds.filter((x) => x === d || (!x.made && x.do === d.do && x.at.s === d.at.s && Math.abs(x.at.k - d.at.k) < 0.05))) { const e = y.end, of = e?.of; if (!e || !of || !cast.has(y.who)) continue; const late = l.slice(Math.floor(l.length / 2)), p = late.flatMap((x) => { const b = find(x, y.who), q = picOf(x, of), o = find(x, of); return b ? [{ b, q, o }] : []; }); if (p.length < 2) continue;
      if (e.rel === "under") { const s = p.flatMap(({ b, q }) => (q ? [mid(b.box)[0] > q.box[0] - 0.03 && mid(b.box)[0] < q.box[2] + 0.03] : [])); if (s.length > 1 && !s.some(Boolean)) why.push({ kind: "relation", text: `${y.who} is beside ${of}, not under it`, who: y.who }); }
      if (e.rel === "on" && !cast.has(of)) { const s = p.flatMap(({ b, q }) => (q && q.how === "piece" && (q.box[3] - q.box[1]) * ASPECT > (q.box[2] - q.box[0]) ? [(b.box[3] - q.box[1]) / (q.box[3] - q.box[1])] : [])); if (s.length > 1 && Math.min(...s) > 0.5 && /^(?:cupboard|wardrobe|almirah|shelf|fridge|wall|roof|tower|closet)$/.test(of.split("-").at(-1)!)) why.push({ kind: "relation", text: `${y.who} is not on top of ${of}`, who: y.who }); }
      if (e.rel === "on" && cast.has(of)) { const s = p.flatMap(({ b, o }) => (o ? [b.at[1] < 0.1 && !/ride/.test(b.pose) && /ground/.test(b.on ?? "ground") && Math.min(b.box[2], o.box[2]) - Math.max(b.box[0], o.box[0]) < 0 ? 1 : 0] : [])); if (s.length > 1 && s.every((v) => v === 1)) why.push({ kind: "relation", text: `${y.who} never comes onto ${of}`, who: y.who }); } }
    // what is put down, thrown or handed over was in the hand before
    if (live && /^(?:put|throw|drop|hang)$/.test(d.do) && d.with && same((/^in (\S+) hands?$/.exec(rec.things[d.with] ?? "") ?? [])[1] ?? "", d.who) && all.some((x) => picOf(x, d.with!)) && !all.some((x) => x.t < at.t + 1.5 && (x.pics ?? []).some((q) => q.how === "held" && same(q.id, d.with!)))) why.push({ kind: "relation", text: `${d.with} is never seen in the hand of ${d.who}` });
    // what is read is held up to be read, the light is not taken instead of it
    if (live && d.do === "read" && to) { const n = l.filter((x) => (x.pics ?? []).some((q) => q.how === "held" && !same(q.id, to))).length, m = l.filter((x) => picOf(x, to)?.how === "held").length; if (n > l.length / 2 && m < l.length / 2) why.push({ kind: "thing", text: `${d.who} puts ${to} away for something else` }); }
    // several do it together: they are all there for most of it
    if (live) { const with0 = told.deeds.filter((x) => x !== d && !x.made && x.do === d.do && x.who !== d.who && cast.has(x.who) && !isMob(x.who, rec) && x.at.s === d.at.s && Math.abs(x.at.k - d.at.k) < 0.2).map((x) => x.who); for (const id of new Set(with0)) if (l.filter((x) => (find(x, id)?.inside ?? 0) > 0.4).length < l.length * 0.5) why.push({ kind: "doer", text: `${id} does it too and is not in the picture`, who: id }); }
    // what is eaten fits the mouth
    if (live && d.do === "eat" && to) { const p = l.flatMap((x) => { const b = find(x, d.who), q = picOf(x, to); return b && q?.how === "held" ? [large(q.box) / Math.max(0.02, large(b.box))] : []; }); if (p.length > 1 && Math.min(...p) > 0.6) why.push({ kind: "thing", text: `${to} is as large as ${d.who}` }); }
    // the record itself has nothing an eye could look for
    if (own && d.with && same(d.with, d.who)) why.push({ kind: "record", text: `${d.who} does it to and with ${d.who}: the thing is missing in the record` });
    else if (NEEDS.has(d.do) && !asks.some((x) => !cast.has(x)) && !d.move?.at && !(d.do === "eat" && GROUND.test(d.to ?? ""))) why.push({ kind: "record", text: `the record does not say what ${d.who} ${d.do}s` });
    else if (NEEDS.has(d.do) && !asks.some((x) => !cast.has(x)) && /^(?:ahead|aside|up|down)$/.test(d.move?.at ?? "")) why.push({ kind: "record", text: `the record does not say what ${d.who} ${d.do}s` });
    else if (d.do === "other" && d.move && !d.move.at && !asks.length && /^(?:hand|hands|mouth)$/.test(limb) && /^(?:press|hold|rub|tap|strike|pull|push|tear|turn|scoop|strum)$/.test(d.move.path)) why.push({ kind: "record", text: `the record does not say where the ${limb} of ${d.who} goes` });
    else if (d.do === "other" && !d.move && !asks.length && (!end || end.pose === "stand")) why.push({ kind: "record", text: `the record does not say how "${d.word}" is done` });
    // hands at work: the limb goes to and fro
    if (live && !creature(d.who) && (limb === "hand" || limb === "hands") && !/^(?:hold|carry|hug|read|call|point|give|take|put)$/.test(d.do)) { const b = l.flatMap((x) => { const q = find(x, d.who); return q?.hands.length ? [q] : []; }); if (b.length > 2) { const rel = b.map((q) => q.hands.map((h): [number, number] => [(h[0] - mid(q.box)[0]) / Math.max(0.01, q.box[3] - q.box[1]), (h[1] - q.box[3]) / Math.max(0.01, q.box[3] - q.box[1])])), go = Math.max(...[0, 1].map((n) => Math.max(...rel.map((r) => (r[n] && rel[0][n] ? Math.hypot((r[n][0] - rel[0][n][0]) / ASPECT, r[n][1] - rel[0][n][1]) : 0))))); if (go < 0.02) why.push({ kind: "still", text: `the hands of ${d.who} do nothing` }); } }
    // the body has to have the shape of it at least for a moment, and whoever jumps over a thing has to come over it
    const shape = live ? SHAPE[d.do] : undefined; if (shape && !why.length && !(d.do === "crawl" && creature(d.who)) && !(d.do === "climb" && to && l.some((x) => (find(x, d.who)?.on ?? "").toLowerCase().split(/[ .]/).includes(pieceId(to).toLowerCase()))) && !span.some((x) => shape.test(find(x, d.who)?.pose ?? ""))) why.push({ kind: "pose", text: `${d.who} never ${d.do}s` });
    if (d.do === "jump" && to && !cast.has(to) && !why.length && !(end?.rel === "on" && same(end.of ?? "", to))) { const p = span.filter((x) => x.t > at.t - 0.35 && x.t < at.t + 1.6).flatMap((x) => { const b = find(x, d.who), q = picOf(x, to); return b && q && share(q.box) > 0.3 ? [mid(b.box)[0] - mid(q.box)[0]] : []; }); const y = span.filter((x) => x.t > at.t - 0.8 && x.t < at.t + 1.8).flatMap((x) => find(x, d.who)?.at[1] ?? []), /* (who stood on it jumps off it) */ off = y.length > 1 && y[0] - Math.min(...y) > 0.3; if (!off && (!p.length || !(Math.min(...p) < 0.03 && Math.max(...p) > -0.03))) why.push({ kind: "relation", text: `${d.who} never comes over ${to}` }); }
    // the whole body does it: it is not the same picture before and after
    if (live && limb === "body" && /^(?:other|dance|turn|work|play)$/.test(d.do) && !why.length) { const b = l.flatMap((x) => find(x, d.who) ?? []).filter((q) => q.head), f = b.map((q) => { const tall = Math.max(0.01, q.box[3] - q.box[1]); return [(q.head![0] - mid(q.box)[0]) / tall / ASPECT, (q.box[3] - q.head![1]) / tall, ...(q.feet ?? []).flatMap((p) => [(p[0] - mid(q.box)[0]) / tall / ASPECT, (p[1] - q.box[3]) / tall])]; }); if (f.length > 2 && Math.max(...f[0].map((_, n) => Math.max(...f.map((v) => v[n])) - Math.min(...f.map((v) => v[n])))) < 0.12) why.push({ kind: "still", text: `the body of ${d.who} does nothing` }); }
    // a face, however large, on which nothing happens: no style draws what a tongue, a lip or a nostril does; a head has to go somewhere
    if (live && face && !asks.length && d.do === "other" && !creature(d.who)) { const h = l.flatMap((x) => find(x, d.who) ?? []).filter((q) => q.head).map((q) => { const tall = Math.max(0.01, q.box[3] - q.box[1]); return [(q.head![0] - mid(q.box)[0]) / tall / ASPECT, (q.box[3] - q.head![1]) / tall]; }); if (limb === "mouth" || (h.length > 2 && Math.max(...[0, 1].map((n) => Math.max(...h.map((v) => v[n])) - Math.min(...h.map((v) => v[n])))) < 0.04)) why.push({ kind: "still", text: `nothing is seen to happen on the face of ${d.who}` }); }
    if (d.after && !/^(?:closed|clean|full)$/.test(d.after)) { const id = !live && !cast.has(d.who) ? d.who : to ?? d.with; if (id && !cast.has(id)) { const p = all.filter((x) => x.t > at.t - 0.2 && x.t < at.t + 3).flatMap((x) => picOf(x, id) ?? []), open = d.after === "open" && all.some((x) => x.t > at.t && x.open.some((o) => o.toLowerCase().includes(pieceId(id)))); if (p.length && !open && !p.some((q) => q.changed)) why.push({ kind: "unchanged", text: `${id} should be ${d.after} and looks as before` }); } }
    out.push({ s: d.at.s, deed: d.n, scene: at.scene, t: at.t, right: !why.length, what, why, who: [d.who, ...asks], lens: why.length > 0 && why.every((x) => /^(?:doer|limb|thing|small|covered)$/.test(x.kind)) });
  }
  // what lies or sits there while nobody does anything: the sentence is about that
  const busy = new Set(out.map((x) => x.s));
  for (const [id, list] of [...Object.entries(told.lies).map(([k, l]) => [k, l.map((x) => ({ a: x.a, b: x.b, rel: x.v.rel as string | undefined, of: x.v.of as string | undefined, pose: undefined as string | undefined }))] as const), ...Object.entries(told.is).map(([k, l]) => [k, l.map((x) => ({ a: x.a, b: x.b, rel: x.v.rel as string | undefined, of: x.v.of, pose: x.v.pose as string | undefined }))] as const)]) for (const v of list) {
    if (v.pose === "gone" || isMob(id, rec)) continue; const s = v.a.s; if (busy.has(s)) continue; const sen = rec.sentences.find((x) => x.n === s); if (!sen || !names(sen.text, id)) continue;
    const a = when(v.a), z = when(v.b), l = (inScene.get(a.scene) ?? []).filter((x) => x.t > a.t + 0.4 && x.t < Math.max(a.t + 1.6, Math.min(z.t, a.t + 4))); if (!l.length) continue;
    const one = (x: Look): EyeWhy[] => { const w = cast.has(id) ? bodyWhy(x, id, true) : thingWhy(x, id); if (w.length) return w; const b = cast.has(id) ? find(x, id) : undefined; return [...(b && v.pose && /^(?:sit|lie|kneel|hang|swim|crouch)$/.test(v.pose) && !b.thing && !LIKE[v.pose as SeenBody["pose"]]?.test(b.pose) ? [{ kind: "pose" as const, text: `${id} should ${v.pose} and is seen to ${b.pose}` }] : []), ...(v.rel && v.of && /^(?:in|on|under|above|behind)$/.test(v.rel) ? [...(wet(v.of) ? thingWhy(x, v.of) : []), ...relWhy(x, id, v.rel, v.of)] : [])]; };
    /* it should lie there, and somebody has it in the hand whom no sentence gave it to */ const taken = cast.has(id) || !v.rel || told.deeds.some((d) => d.at.s === s && !d.made && HAND.has(d.do) && (d.with === id || d.to === id)) ? [] : (inScene.get(a.scene) ?? []).filter((x) => x.t > a.t && x.t < a.t + 4 && picOf(x, id)?.how === "held");
    const looks = l.map((x) => one(x)), good = looks.filter((w) => !w.length).length, why: EyeWhy[] = taken.length >= LONG && !/^in \S+ (?:hand|hands|arms)/.test(rec.things[id] ?? "") ? [{ kind: "relation", text: `${id} is in a hand, not ${v.rel} ${v.of ?? "its place"}` }] : good >= Math.min(LONG, l.length) ? [] : looks.filter((w) => w.length).sort((p, q) => p.length - q.length)[0] ?? [];
    out.push({ s, scene: a.scene, t: a.t + 0.6, right: !why.length, what: `${id} ${v.pose ?? ""} ${v.rel ?? ""} ${v.of ?? ""}`.replace(/ +/g, " ").trim(), why, who: [id, ...(v.of && !ground(v.of) ? [v.of] : [])], lens: why.length > 0 && why.every((x) => /^(?:doer|thing|small|covered)$/.test(x.kind)) });
  }
  return out;
}
/** the sentence speaks of it: its last word stands there, or the sentence is in another script than the id */
const names = (text: string, id: string) => /[^\u0000-\u024f\s\p{P}]/u.test(text) || wordAt(text, id.split("-").at(-1)!) >= 0;
/** more beasts than repair.ts knows */
const BEAST = /^(?:.*-)?(?:ox|oxen|bull|buffalo|camel|deer|wolf|pig|boar|puppies|kittens|seal|whale|dolphin|crocodile|lizard|eagle|hawk|swan|bee|ant|spider|butterfly)s?$/;
/** what stands in its wall or in the ground */
const FIXED = /^(?:.*-)?(?:window|door|gate|wall|stairs?|tree|well|bed)$/;
/** somebody of the cast with the name of a vehicle */
const WHEELS = /^(?:.*-)?(?:rickshaw|taxi|bus|truck|lorry|car|van|train|tram|boat|ship|bicycle|motorbike|plane|helicopter)$/;
/** what every place has at its back */
const BEHIND = /^(?:.*-)?(?:sky|air|room|house|home|outside|inside|indoors|outdoors|horizon|distance|place|scene|shore|bank|beach|side|top|edge)$/;
/** made of the things themselves: there is nothing else to be in */
const HEAP = /^(?:.*-)?(?:pile|heap|stack|row|bundle|bunch|line|circle)$/;
/** what one is on at the foot of it too */
const SLOPE = /stair|step|ladder|hill|slope|ramp|slide|mountain|bridge|rope/;
const WET = /\b(?:water|river|sea|lake|pond|pool|canal|flood|ocean|stream|waves?)\b/;
