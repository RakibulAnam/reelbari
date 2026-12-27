import type { SceneTimeline } from "../../../remotion/schema";
import type { CamView, Purpose } from "../../../remotion/stage/cam";
import type { ActorKey, CamKey, Shot, Staging } from "../../../remotion/stage/types";
import { clockOf } from "../../story/recut";
import { play } from "../../story/play";
import type { Rec, Told } from "../../story/types";
import { wordStarts } from "./clock";
import { factsOf, isLocked } from "./facts";
import { facingOf, pictured, type Pictured } from "./look";

/**
 * ONE PHRASE, ONE PICTURE (docs/CLAY_DIRECTION.md). The narration is cut at its commas and joints, about a second and a half each, and every
 * phrase gets a picture of its own: the thing or the hands, who does it, the face, where they are, and round again, never the same twice
 * running. The camera stands where the face looks, holds still or creeps, and changes by a hard cut. What is chosen is looked at through the
 * real lens; a face that is cut off or turned away is tried from elsewhere.
 */
type Kind = "thing" | "person" | "face" | "two" | "wide";
const MIN = 0.85, MAX = 2.3, TAG = "ph-", W = 1080, H = 1920;
const JOINT = /^(?:and|but|then|until|so|because|who|while|when|as|before|after|with|এবং|আর|কিন্তু|তারপর|তখন|যখন|কারণ)$/i, /** a picture never changes between such a word and the next */ LEANS = /^(?:can|cannot|will|had|has|is|are|was|were|not|very|so|old|big|small|little|new|red|white|black|blue|green|yellow|brown|golden|an?|the|of|to|in|on|at|his|her|its|their|my|your|and|but|or|with|from|এক|একটা|তার)$/i, STOP = /[,;:.!?।…—]["”'’)]*$/;
export const isPhrased = (cam: readonly CamKey[] | undefined): boolean => !!cam?.some((k) => k.lens?.setup.startsWith(TAG));

/** the words at which a new picture begins; the first is 0 */
export function phrasesOf(words: readonly string[], at: readonly number[], end: number): number[] {
  // first where the voice itself stops, then what is still long is parted at its best joint, as evenly as it goes
  const n = words.length, bare = (w: string) => w.replace(/[^\p{L}\p{M}]/gu, ""), stops = [0, ...words.flatMap((w, i) => (i + 1 < n && STOP.test(w) ? [i + 1] : []))], runs: number[] = [];
  for (const [j, i] of stops.entries()) { const z = stops[j + 1] === undefined ? end : at[stops[j + 1]], full = i > 0 && /[.!?।…]["”'’)]*$/.test(words[i - 1]); /* (too short to be seen: it stays with what it belongs to) */ if (i && at[i] - at[runs[runs.length - 1]] < MIN && !(full && z - at[i] < MIN)) continue; if (i && z - at[i] < MIN * 0.7 && !full) continue; if (i && end - at[i] < MIN * 0.8) continue; runs.push(i); }
  const out: number[] = []; for (const [j, i] of runs.entries()) {
    const to = runs[j + 1] ?? n, z = runs[j + 1] === undefined ? end : at[to], parts = Math.max(1, Math.min(Math.ceil((z - at[i]) / MAX - 0.12), Math.floor((to - i) / 2), /* (the breath after the last word is no word) */ Math.max(1, Math.ceil((to < n || n < 1 ? at[to - 1] + 0.45 - at[i] : at[n - 1] + 0.45 - at[i]) / MAX - 0.12)))); out.push(i);
    for (let k = 1; k < parts; k++) { const from = out[out.length - 1], goal = at[from] + (z - at[from]) / (parts - k + 1); let best = -1, cost = 1e9; for (let w = from + 2; w < to - 1; w++) { if (at[w] - at[from] < MIN || z - at[w] < MIN) continue; const c = Math.abs(at[w] - goal) + (LEANS.test(bare(words[w - 1])) ? 1.6 : 0) + (/^(?:না|নয়|নেই|কি|ও|আছেন?|থাকেন?)$/.test(bare(words[w])) ? 2 : 0) - (JOINT.test(bare(words[w])) ? 0.5 : 0); if (c < cost) { cost = c; best = w; } } if (best > 0) out.push(best); }
  }
  return out;
}

const LENS: Record<Kind, { size: CamKey["size"]; fov: number; share: number; pitch: number; at?: [number, number]; why: Purpose }> = {
  thing: { size: "insert", fov: 26, share: 0.52, pitch: 14, why: "thing" }, person: { size: "medium", fov: 28, share: 0.9, pitch: 0, at: [0.5, 0.36], why: "deed" }, face: { size: "close", fov: 25, share: 1.5, pitch: -1, at: [0.5, 0.43], why: "turn" },
  two: { size: "two", fov: 30, share: 0.46, pitch: 2, why: "contact" }, wide: { size: "wide", fov: 34, share: 0.34, pitch: 8, why: "place" },
};
/** what the pictures of a reel are of (counted in 20 films) */
const SHARES: Record<Kind, number> = { face: 0.36, thing: 0.24, person: 0.2, two: 0.11, wide: 0.09 };
/** how good a face stands in the picture, 0 bad .. 1 */
function faceIn(p: Pictured | null, who: string, kind: Kind): number {
  const b = p?.bodies.find((x) => x.who === who); if (!b) return 0; const { x, y, r } = b.head, cx = Math.abs(x / W - 0.5), cy = y / H; if (kind === "wide") return b.inside > 0.9 ? 1 : b.inside * 0.8;
  /* (nobody else pushes into a picture of one: a beard before the face, half a head at the edge) */ const alone = kind !== "face" && kind !== "person" ? 1 : p!.bodies.reduce((m, o) => { if (o.who === who) return m; const h = o.head, m0 = h.r > r * 1.05 && x > o.box[0] - r * 0.3 && x < o.box[2] + r * 0.3 && y > o.box[1] && y < o.box[3] || /* (or stands so near, just outside, that a hand of theirs swings in) */ h.r > r * 1.3 && o.box[2] > -h.r * 0.6 && o.box[0] < W + h.r * 0.6 ? 0.5 : 1; /* (an arm of somebody nearer goes across it) */ if (m0 < 1) return Math.min(m, m0); const d = Math.hypot(h.x - x, h.y - y), seen = h.x + h.r > 0 && h.x - h.r < W && h.y + h.r > 0 && h.y - h.r < H * 0.9; return !seen ? m : Math.min(m, h.r > r * 0.8 && d < (h.r + r) * 1.15 ? 0.45 : h.r > r * 0.8 && (h.x - h.r < 0 || h.x + h.r > W || h.y - h.r < 0) ? 0.65 : 1); }, 1); const whole = x - r * 0.85 > 0 && x + r * 0.85 < W && y - r > 30 && y + r < H * 0.86 ? 1 : 0.25; return alone * whole * (b.face ? 1 : 0.35) * (1 - Math.min(0.6, cx * 1.3)) * (cy < 0.14 || cy > 0.66 ? 0.5 : 1);
}

/** two who are looked at together stand beside each other in the picture, not one before the other: 1, down to 0.2 where one head covers the other */
function beside(p: Pictured | null, a: string, b: string): number {
  const x = p?.bodies.find((q) => q.who === a)?.head, y = p?.bodies.find((q) => q.who === b)?.head; if (!x || !y) return 0.2;
  return Math.max(0.2, Math.min(1, (Math.hypot(x.x - y.x, (x.y - y.y) * 0.6) / Math.max(1, x.r + y.r) - 0.5) / 0.55));
}

type Told1 = Told["deeds"];
const COMES = /\b(?:walks?|comes?|enters?|runs?|steps?|goes|arrives?|rushes|strolls?|crawls?|flies|rides?|marches|limps?|sneaks?)\b/;
/** Whoever is simply there when the story turns to them is there with the cut: they walk in only where the story says that they come. What they do can then begin on its word. */
function there(keys: readonly ActorKey[], who: string, deeds: { d: Told1[number]; s: number }[], from: readonly number[], sec: number): ActorKey[] {
  // (who sits, lies or stands somewhere in the very first words is there already: nobody walks to their seat first)
  const k0 = keys[0], k1 = keys[1]; if (k0 && k1?.walk && k1.at && k0.t === 0 && k1.t * sec < 0.3 && /^off|^@-|^@1[1-9]\d\d,/.test(`${k0.at ?? ""}`)) { const own = deeds.filter((q) => q.d.who === who && q.s < 2.5); if (own.length && /^(?:sit|lie|sleep|stand|wait|other)$/.test(own[0].d.do) && !COMES.test(own[0].d.how ?? "")) { const { walk: _w0, ...be } = k1; void _w0; keys = [{ ...k0, ...be, t: 0, by: "cut" } as ActorKey, ...keys.slice(2)]; } }
  const l = keys.map((k) => ({ ...k })), n = l.findIndex((k, j) => j > 0 && k.walk && k.at?.startsWith("@") && /^off/.test(`${l.slice(0, j).filter((q) => q.at).at(-1)?.at ?? ""}`)); if (n < 0) return l;
  const s = l[n].t * sec, own = deeds.filter((q) => q.d.who === who && q.s > s - 1.2 && q.s < s + 2.5); if (!own.length) return l;
  // (who comes, comes from the first word of that picture on, not at its end: the picture is of them)
  if (own.some((q) => /^(?:come|go|run|follow|ride|climb|fly|chase|leave)$/.test(q.d.do) || COMES.test(q.d.how ?? ""))) { const c = from.filter((x) => x <= s + 0.05).at(-1) ?? 0, d = s - c - 0.05; return d < 0.25 || d > 2.6 ? l : l.map((k, j) => (j === n || j === n - 1 && j > 0 && k.t * sec > c ? { ...k, t: Math.max(j === n ? 0.0002 : 0.0001, Math.round((k.t - d / sec) * 1e5) / 1e5) } : k)).sort((x, y) => x.t - y.t); }
  const cut = from.filter((c) => c <= s + 0.05).at(-1) ?? 0, next = l.findIndex((k, j) => j > n && k.walk && k.at?.startsWith("@") && k.t * sec < s + 3), spot = next > 0 ? l[next].at : l[n].at, face = next > 0 ? l[next].face ?? l[n].face : l[n].face, t = Math.round((cut / sec) * 1e5) / 1e5;
  if (next > 0) { const { at: _a, walk: _w, pose, ...more } = l[next]; void _a; void _w; l[next] = { ...more, ...(pose && pose !== "stand" ? { pose } : {}) } as ActorKey; }
  const { walk: _v, ...first } = l[n]; void _v; const kept = l.filter((k, j) => j !== n && !(j > 0 && j < n && /^off/.test(`${k.at ?? ""}`) && k.t >= t - 0.02)), one = { ...first, t, at: spot, face, by: "cut" } as ActorKey; return [...kept.filter((k) => k.t < t || k.t === 0 && t > 0), one, ...kept.filter((k) => k.t >= t && !(k.t === 0 && t > 0))].filter((k) => !(k !== one && k.t >= t && !k.walk && (k.t === t || (k.t - t) * sec < 1.4) && /^off/.test(`${k.at ?? ""}`)));
}
/** What stands on the step somebody sits on stands beside them, not behind their back. */
const beside1 = (lays: NonNullable<Shot["lays"]>, actors: NonNullable<Shot["actors"]>): NonNullable<Shot["lays"]> => lays.map((l) => (l.at && !l.at.startsWith("@") && !l.at.includes(".") && Math.abs(l.dx ?? 0) < 60 && Object.values(actors).some((ks) => ks.some((k) => k.at === `${l.at}.sit`)) ? { ...l, dx: 150 } : l));
/** A thing that is simply there from some word on is there with the cut before it: nothing pops up in the middle of a picture. What a hand puts down, or what falls, comes when it comes. */
function placedAtCut(lays: NonNullable<Shot["lays"]>, actors: NonNullable<Shot["actors"]>, from: readonly number[], sec: number): NonNullable<Shot["lays"]> {
  const first = new Set<string>(); return lays.map((l) => {
    if (first.has(l.thing)) return l; first.add(l.thing); const s = l.t * sec; if (!l.at || s <= 0.02 || (l.lift ?? 0) > 0 && l.at.startsWith("@") && /* (what only hangs there, a light far off, is no falling thing) */ lays.some((q) => q.thing === l.thing && (q.at !== l.at || Math.abs((q.lift ?? 0) - (l.lift ?? 0)) > 40)) || Object.values(actors).some((ks) => ks.some((k) => k.hold === l.thing && k.t <= l.t + 0.01))) return l;
    const cut = from.filter((c) => c <= s + 0.02).at(-1) ?? 0; return s - cut < ((l.lift ?? 0) > 0 && l.at.startsWith("@") ? 2.6 : 1.4) ? { ...l, t: Math.round((cut / sec) * 1e5) / 1e5 } : l;
  });
}
/** Lifted here and put down there within a second of a cut: nobody can follow that, so it lies where it goes from the cut on, and no hand has it in between. */
function putAtOnce(sh: Shot, from: readonly number[], sec: number): Shot {
  const lays = sh.lays ?? []; let actors = sh.actors, out = lays; for (const to of lays) {
    const id = to.thing, s = to.t * sec, cut = from.filter((c) => c <= s + 0.02).at(-1) ?? 0; if (!to.at || to.at.startsWith("@") || s - cut > 1) continue;
    const was = out.filter((l) => l.thing === id && l.t * sec <= cut + 0.02).at(-1); if (!was?.at || was === to || was.at === to.at) continue;
    /* (it stays in the hand for a while: then the hand has it) */ if (Object.values(actors ?? {}).some((ks) => ks.some((k) => k.hold === id && k.t * sec > s + 0.6))) continue; const t = Math.round((cut / sec) * 1e5) / 1e5, between = (x: number) => x * sec >= cut - 0.02 && x * sec <= s + 0.02;
    out = out.filter((l) => l.thing !== id || l !== was && !between(l.t) || l.t * sec < cut - 0.02).concat({ ...to, t }).sort((a, b) => a.t - b.t); actors = Object.fromEntries(Object.entries(actors ?? {}).map(([w, ks]) => [w, ks.map((k) => { if (k.hold !== id || !(k.t * sec >= cut - 0.02 && k.t * sec <= s + 0.6)) return k; const { hold: _h, ...rest } = k; void _h; return rest as typeof k; })]));
  }
  return out === lays ? sh : { ...sh, lays: out, ...(actors ? { actors } : {}) };
}
/** What the story says lies there is there: when a scene has lost a thing that its neighbour has in the same spot, it lies in that spot here too. */
function stillThere(sets: Staging["sets"], shots: readonly Shot[], told: Told, C: ReturnType<typeof clockOf>, drawn: ReadonlySet<string>): Shot[] {
  return shots.map((sh, i) => { const add: NonNullable<Shot["lays"]> = []; for (const id of drawn) {
    if (sh.lays?.some((l) => l.thing === id) || Object.values(sh.actors ?? {}).some((ks) => ks.some((k) => k.hold === id))) continue;
    const on = (told.lies[id] ?? []).find((l) => { const a = C.at(l.a), b = C.at(l.b); return (a.scene < i || a.scene === i && a.u < 0.9) && (b.scene > i || b.scene === i && b.u > 0.6) && !(b.scene === i && a.scene === i && b.u - a.u < 0.3); }); if (!on) continue;
    const near = [shots[i + 1], shots[i - 1]].flatMap((x) => x?.lays ?? []).find((l) => l.thing === id && l.at && !l.at.startsWith("@") && !l.at.includes(".") && l.at === on.v.of && sets[sh.set ?? 0]?.pieces.some((p) => p.id === l.at)); if (!near) continue; const a = C.at(on.a); add.push({ ...near, t: a.scene === i ? Math.round(a.u * 1e5) / 1e5 : 0 });
  }
    /* (and what is gone is gone from the cut at which the story finds it so, though the place stays the same) */ for (const id of drawn) { const l = (sh.lays ?? []).filter((x) => x.thing === id); if (!l.at(-1)?.at || !told.lies[id]?.length) continue; const ends = told.lies[id].map((x) => ({ a: C.at(x.a), b: C.at(x.b) })).filter((x) => x.b.scene === i && x.b.u > 0.02 && x.b.u < 0.97).at(-1); if (!ends || l.at(-1)!.t > ends.b.u || Object.values(sh.actors ?? {}).some((ks) => ks.some((k) => k.hold === id && k.t >= ends.b.u - 0.02))) continue;
      if (told.lies[id].some((x) => { const p = C.at(x.a), q = C.at(x.b); return (p.scene < i || p.scene === i && p.u <= ends.b.u + 0.02) && (q.scene > i || q.scene === i && q.u > ends.b.u + 0.02); })) continue; const later = [...told.lies[id].map((x) => C.at(x.a)), ...told.holds.filter((h) => h.v.thing === id).map((h) => C.at(h.a))].some((m) => m.scene === i && m.u >= ends.b.u - 0.02); if (!later) add.push({ t: Math.round(ends.b.u * 1e5) / 1e5, thing: id, at: null } as NonNullable<Shot["lays"]>[number]); }
    return add.length ? { ...sh, lays: [...(sh.lays ?? []), ...add].sort((x, y) => x.t - y.t) } : sh; });
}
export function phrased(t: SceneTimeline): SceneTimeline {
  const st0 = t.staging as Staging | undefined, rec = t.story as (Rec & { told?: Told }) | undefined, told = rec ? rec.told ?? play(rec) : undefined; if (!st0 || !rec || !told) return t;
  const C = clockOf(t, rec), cutting = (i: number, sec: number) => { const sc = t.scenes[i], words = sc.voiceover.trim().split(/\s+/).filter(Boolean), at = words.length ? wordStarts(sc, sec) : [0], cuts = words.length ? phrasesOf(words, at, sec) : sec > 2.6 ? [0, 1] : [0]; return { words, at, cuts, from: cuts.map((w, k) => (words.length ? (k ? Math.max(0, at[w] - 0.06) : 0) : (k * sec) / cuts.length)) }; };
  // (who and what is there with each cut is settled for the whole reel first: the camera then looks at the reel as it will be)
  const facts0 = factsOf(t, st0), st: Staging = { ...st0, shots: stillThere(st0.sets, st0.shots as Shot[], told, C, new Set((t.things ?? []).map((x) => x.id))).map((sh0, i) => { const f = facts0[i]; if (!f || isLocked(sh0 as Shot)) return sh0; const { from } = cutting(i, f.sec), sh = putAtOnce(sh0 as Shot, from, f.sec), deeds = told.deeds.filter((d) => C.at(d.at).scene === i).map((d) => ({ d, s: C.at(d.at).u * f.sec })), actors = sh.actors ?? {}; return { ...sh, actors: Object.fromEntries(Object.entries(actors).map(([w, l]) => [w, there(l, w, deeds, from, f.sec)])), ...(sh.lays?.length ? { lays: beside1(placedAtCut(sh.lays, actors, from, f.sec), actors) } : {}) } as typeof sh; }) };
  const facts = factsOf(t, st), human = new Set((t.characters ?? []).map((c) => c.id)), drawn = new Set((t.things ?? []).map((x) => x.id)); const all: Kind[] = []; let kinds: Kind[] = [], lastWho = "", side = 1, reel = 0; const seenPlace = new Set<number>(), shown = new Map<string, number>();
  const shots = st.shots.map((sh0, i): Shot => {
    const sh = sh0 as Shot, f = facts[i]; if (!f || isLocked(sh)) return sh;
    const { words, cuts, from } = cutting(i, f.sec), alive = new Set([...human, ...Object.keys(sh.actors ?? {})]), deeds = told.deeds.filter((d) => C.at(d.at).scene === i).map((d) => ({ d, s: C.at(d.at).u * f.sec }));
    const lays = (id: string, s: number) => { const l = (sh.lays ?? []).filter((x) => x.thing === id && x.t * f.sec <= s + 0.15).at(-1); return !!l?.at && (!l.at.includes(".") || /\.(?:back|shoulder|head)$/.test(l.at) && !/stick|pole|yoke|rod\b|staff|bamboo/.test(id)); };
    const slung = (id: string, s: number) => /\.(?:back|shoulder)$/.test((sh.lays ?? []).filter((x) => x.thing === id && x.t * f.sec <= s + 0.15).at(-1)?.at ?? "");
    const held = (id: string, s: number) => Object.entries(sh.actors ?? {}).some(([, ks]) => ks.filter((k) => k.t * f.sec <= s + 0.15 && k.hold !== undefined).at(-1)?.hold === id);
    /* (people spread over the whole place are no picture from afar: those who stand together with whoever it is about) */ const nearest = (l: readonly string[], w: string, s: number): string[] => { const x = (q: string) => +(/^@(-?\d+)/.exec((sh.actors?.[q] ?? []).filter((y) => y.at && y.t * f.sec <= s + 0.05).at(-1)?.at ?? "")?.[1] ?? 540), by = [...l].sort((p, q) => Math.abs(x(p) - x(w)) - Math.abs(x(q) - x(w))), near = by.filter((q) => Math.abs(x(q) - x(w)) < 430); return (near.length > 1 ? near : by.slice(0, 2)).slice(0, 5); };
    const cam = cuts.map((word, k): CamKey => {
      const a = from[k], b = from[k + 1] ?? f.sec, mid = (a + b) / 2, share = mid / f.sec, now = deeds.filter((q) => q.s >= a - 0.25 && q.s < b - 0.1).map((q) => q.d), next = deeds.find((q) => q.s >= a - 0.25)?.d, d = now[0] ?? next ?? deeds.at(-1)?.d;
      const here = f.here.filter((w) => { const l = (sh.actors?.[w] ?? []).filter((x) => x.t * f.sec <= mid && x.at).at(-1); return l ? !/^off/.test(l.at!) : f.at0.includes(w); }), first = reel === 0, /* (of a group whoever stands in front of the others: children are children1, children2 on the stage) */ oneOf = (w: string) => (here.includes(w) ? w : here.find((q) => q.startsWith(w) && /^\d+$/.test(q.slice(w.length)))), doer = now.map((x) => oneOf(x.who)).find((w) => !!w) ?? (d ? oneOf(d.who) : undefined) ?? (here.includes(lastWho) ? lastWho : here[0]);
      // (whoever hears or gets it is looked at after whoever did it)
      const other = here.find((w) => w !== doer), who = kinds.at(-1) === "face" && lastWho === doer && other && human.has(other) ? other : doer, isHere = (x: string | undefined): x is string => !!x && drawn.has(x) && !alive.has(x) && (lays(x, mid) || held(x, mid)) && /* (and is there when the picture begins, not only at its end) */ (lays(x, a + Math.min(0.5, (b - a) * 0.3)) || held(x, a + Math.min(0.5, (b - a) * 0.3))), named = told.see.filter((q) => { const m = C.at(q.a), z = C.at(q.b); return m.scene === i && m.u * f.sec < b && (z.scene > i || z.u * f.sec > a); }).flatMap((q) => q.things ?? []), /* (what the story has just brought in is looked at first of all) */ fresh = named.concat(now.flatMap((x) => [x.with, x.to]).filter((x): x is string => !!x)).find((x) => !shown.has(x) && isHere(x)), /* (nothing happens and the plan says what is looked at: that) */ told1 = now.length && !(i === st.shots.length - 1 && k === cuts.length - 1) ? undefined : named.find((x) => isHere(x) && lays(x, mid)), thing = fresh ?? told1 ?? [...now, ...(d ? [d] : [])].flatMap((x) => [x.with, x.to, drawn.has(x.who) && !alive.has(x.who) ? x.who : undefined]).concat(named).find(isHere);
      const want: Kind[] = []; const push = (...l: Kind[]) => { for (const x of l) if (!want.includes(x)) want.push(x); };
      /* (the reel opens on what its first words are about: the thing when something happens to it or with it, else whoever they name, whole enough to be known) */ if (first) push(...(thing && (!who || now.some((x) => x.who === thing || x.with === thing || x.to === thing)) ? ["thing" as const] : who ? [human.has(who) ? "face" as const : "person" as const] : ["wide" as const])); /* (what somebody puts down is seen where it then is) */ if (!first && thing && now.some((x) => /^(?:put|hang|plant|place|set)$/.test(x.do) && x.with === thing) && lays(thing, mid) && kinds.at(-1) !== "thing") push("thing"); if (!who && thing) push("thing"); if (!seenPlace.has(sh.set ?? 0) && k + (reel ? 0 : -1) >= 0 && !first) push("wide");
      /* (somebody falls, comes or goes: that is the picture, not the thing they have with them) */ const goes = now.find((x) => human.has(x.who) || alive.has(x.who) ? here.includes(x.who) && /^(?:fall|come|go|run|jump|climb|fly|leave)$/.test(x.do) : false); if (goes && !first && !kinds.slice(-2).includes("wide")) push("wide"); /* (and when several more are there at once, they are the picture) */ const came = Object.entries(sh.actors ?? {}).filter(([w, l]) => human.has(w) && l.some((x, j) => j > 0 && x.at && !/^off/.test(x.at) && x.t * f.sec >= a - 0.9 && x.t * f.sec < b - 0.9 && /^off/.test(`${l.slice(0, j).filter((y) => y.at).at(-1)?.at ?? ""}`))).length > 1; if (came && !first) push("wide"); if ((fresh || told1) && !first) push("thing"); if (now.length && thing && kinds.at(-1) !== "thing") push("thing"); if (now.some((x) => x.to && human.has(x.to) && here.includes(x.to))) push("two");
      const news = Object.entries(told.feel).some(([w, l]) => w === who && l.some((q) => { const m = C.at(q.a); return m.scene === i && m.u * f.sec >= a - 0.4 && m.u * f.sec < b; })); if (news) push("face"); /* (then whatever the reel has had least of, by the shares it should have) */ const last = kinds.at(-1), owed = (x: Kind) => SHARES[x] - (all.filter((y) => y === x).length + 0.4) / (all.length + 1); push(...(Object.keys(SHARES) as Kind[]).sort((x, y) => owed(y) - owed(x)));
      const order = want.filter((x) => (x !== last || came && x === "wide" || x === "thing" && !!fresh && kinds.length > 0 || x === "thing" && !!told1 && i === st.shots.length - 1 && k === cuts.length - 1 || /* (nobody is there but the thing: then it is seen again, from elsewhere) */ x === "thing" && !who) && (x !== "wide" || came || !!goes && !kinds.slice(-2).includes("wide") || !kinds.slice(-5).includes("wide")) && (x !== "thing" || !!thing && /* (a reel ends on somebody, or on what the story leaves behind, not on what a hand holds) */ !(who && i === st.shots.length - 1 && k === cuts.length - 1 && held(thing, mid))) && (x !== "two" || here.length > 1) && (!!who || x !== "face" && x !== "person")), list = order.length ? order : ([who ? "person" : thing ? "thing" : "wide"] as Kind[]), heads = who ? (() => { try { return facingOf(t, st, i, share, [who]); } catch { return {}; } })() : {}, turn = who ? heads[who] ?? 0 : 0;
      /* (a thing seen before is seen from elsewhere: down into it, from the ground, a little further off; and after three times only when something happens to it) */ const nth = thing ? shown.get(thing) ?? 0 : 0; if (thing && thing !== told1 && nth > 2 && !now.some((x) => x.who === thing || x.with === thing)) { const at = list.indexOf("thing"); if (at >= 0 && list.length > 1) list.splice(at, 1); }
      const from1 = [{ pitch: 14, share: 0.52 }, { pitch: 46, share: 0.6 }, { pitch: 5, share: 0.4 }, { pitch: 26, share: 0.72 }][nth % 4];
      const key = (kind: Kind, yaw: number, more: Partial<CamView> = {}): CamKey => { const L = LENS[kind], frame = kind === "thing" ? [thing!] : kind === "two" ? [who!, other!].filter(Boolean) : kind === "wide" ? (who && here.length > 2 ? nearest(here, who, mid) : here.slice(0, 5)) : who ? [who] : [], small = who && !human.has(who); return { t: Math.round((a / f.sec) * 1e5) / 1e5, size: L.size, ...(frame[0] ? { on: frame[0] } : {}), cut: true, lens: { setup: `${TAG}${kind}`, why: L.why, must: true, ...(words.length ? { cue: { word } } : {}), frame, yaw: Math.round(yaw), pitch: kind === "thing" ? from1.pitch : L.pitch, fov: L.fov, share: small && kind !== "wide" ? Math.min(L.share, 0.62) : /* (a small thing in a hand is seen with the hand and who holds it, never so near that nobody can tell what it is) */ kind === "thing" && held(thing!, mid) ? 0.15 : kind === "thing" && slung(thing!, mid) ? 0.22 : kind === "thing" ? from1.share : /* (several who come in at once are the picture, not the yard round them) */ kind === "wide" && came ? 0.52 : kind === "wide" && seenPlace.has(sh.set ?? 0) && who && human.has(who) ? 0.46 : L.share, ...(L.at ? { at: L.at } : {}), move: b - a > 1.1 ? { kind: "creep", amount: kind === "wide" ? 0.03 : 0.05 } : { kind: "hold", amount: 0 }, ...more } }; };
      let best: { k: CamKey; kind: Kind; v: number } | null = null; const clampY = (y: number) => Math.max(-62, Math.min(62, y));
      for (const [n, kind] of list.slice(0, 5).entries()) {
        const base = kind === "thing" ? [(22 + 14 * (nth % 3)) * side, -(22 + 14 * (nth % 3)) * side, 0] : kind === "wide" ? [16 * side, -16 * side] : kind === "two" ? [18 * side, -18 * side, 0, 42 * side, -42 * side] : [clampY(turn + 20 * side), clampY(turn - 20 * side), clampY(turn), clampY(turn + 44 * side), clampY(turn - 44 * side)];
        for (const yaw of base) {
          let c = key(kind, yaw), v = 0.7;
          if (kind === "thing" || who) try {
            const fps = t.fps || 30, look = (k1: CamKey, x: number) => pictured(t, st, i, b < f.sec - 0.01 ? [k1, { ...k1, t: Math.round((b / f.sec) * 1e5) / 1e5 }] : [k1], 0, Math.round(x * fps), alive), good = (k1: CamKey) => Math.min(...[a + Math.min(0.2, (b - a) * 0.2), mid, b - Math.min(0.2, (b - a) * 0.2)].map((x) => { const p = look(k1, x); if (kind === "thing") { const q = p?.things.find((y) => y.id === thing); return q && q.x > W * 0.12 && q.x < W * 0.88 && q.y > H * 0.12 && q.y < H * 0.86 ? (q.hid ? 0.2 : 0.8) : 0; } return kind === "two" && other ? Math.min(faceIn(p, who!, "person"), faceIn(p, other, "person") + 0.2) * beside(p, who!, other) : faceIn(p, who!, kind); }));
            v = good(c);
            // (who leans or steps aside is brought back to where a face belongs)
            if (v < 0.85 && (kind === "face" || kind === "person")) { const h = look(c, mid)?.bodies.find((x) => x.who === who)?.head, at0 = LENS[kind].at!; if (h) { const c1 = key(kind, yaw, { at: [Math.max(0.05, Math.min(0.95, at0[0] - (h.x / W - 0.5))), Math.max(0.15, Math.min(0.7, at0[1] - (h.y / H - at0[1])))] }), v1 = good(c1); if (v1 > v) { c = c1; v = v1; } } }
          } catch { v = 0.1; }
          v -= n * 0.07; if (!best || v > best.v) best = { k: c, kind, v }; if (v > 0.72 - n * 0.07) break;
        }
        if (best && best.v > 0.6) break;
      }
      /* (nobody is there to be seen from near, not yet or no more: then where they are is the picture, or the thing) */ const lost = !!best && best.v < 0.25 && best.kind !== "wide", got = best && !lost ? best : isHere(thing) && last !== "thing" && !list.slice(0, 5).includes("thing") ? { k: key("thing", 22 * side), kind: "thing" as Kind, v: 0 } : { k: key("wide", 0), kind: "wide" as Kind, v: 0 }; if (got.kind === "thing" && thing) shown.set(thing, nth + 1); all.push(got.kind); kinds = [...kinds, got.kind].slice(-6); if (got.kind === "wide") seenPlace.add(sh.set ?? 0); if (who && got.kind !== "thing") lastWho = who; side = -side as 1 | -1; reel++; return got.k;
    });
    /* (nor any trick of the trade: a sign that tips, a table that turns) */ /* (and a new place comes by a cut: no door slides over it, no black) */ const { told: _t, own: _o, join: _j, ...rest } = sh as Shot & { told?: unknown; own?: unknown }; void _t; void _o; void _j; return { ...rest, cam } as Shot;
  });
  return { ...t, staging: { ...st, shots } } as SceneTimeline;
}

/** once the voice is there each picture begins at its own word again */
export function rephrased(sc: SceneTimeline["scenes"][number], cam: readonly CamKey[], sec: number): CamKey[] {
  const at = wordStarts(sc, sec); return cam.map((k, n) => { const w = k.lens?.cue?.word; return !n ? { ...k, t: 0 } : w === undefined || at[w] === undefined ? k : { ...k, t: Math.round((Math.max(0, at[w] - 0.06) / sec) * 1e5) / 1e5 }; });
}
