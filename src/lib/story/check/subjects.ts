import type { SceneTimeline } from "../../../remotion/schema";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import { isMob, teamOf } from "../stage/spots";
import type { EyeSays } from "./eye";
import { picOf } from "./eye";
import { freeOfAll } from "./cover";
import { newsOf } from "../../studio/shots/feels";
import type { Fault, Look, Rec, Seen, Told } from "../types";

/**
 * WHAT A SENTENCE IS ABOUT IS IN THE PICTURE WHILE IT IS SAID. Whoever does the deed, or the thing it is about, is seen for the greater
 * part of the sentence, not hidden and large enough; and no picture stands with nobody and nothing of the story in it. Asked of the
 * record and of the frames as they are drawn (measure.ts). Where it does not hold, the sentence gets another picture: wide and with air first.
 */
export type Subject = { s: number; scene: number; /** seconds of the reel */ a: number; b: number; /** any of these is right */ ids: string[]; thing: boolean; /** a feeling is the news: the face has to be read */ face?: true; /** a stretch with nobody in it */ empty?: true; /** it is there, and somebody stands before it */ hid?: true; /** the last picture does not hold them whole */ end?: true };
/** the picture's share it needs (a phone is 6.5 cm wide), and how much of the sentence it is seen */
const LARGE = 0.14, HALF = 0.5, EMPTY = 0.7, GAP = 1.5, /** a face is read on a body this high, for so many looks running (four a second) */ READ = 0.27, RUN = 3;
const LOOKS: ReadonlySet<string> = new Set(["look", "search", "point", "follow"]);

/** where each scene begins in the finished film: at its first look, which is an eighth of a second in */
export const startsOf = (t: SceneTimeline, rec: Rec, seen: Seen): number[] => { const C = clockOf(t, rec); let a = 0; return t.scenes.map((_, i) => { const l = seen.looks.find((x) => x.scene === i), s = l ? l.t - 0.13 : a; a = s + C.sec(i); return s; }); };

/** the stage has that crowd as people drawn one by one */
const crowded = (t: SceneTimeline, id: string): boolean => (t.staging as Staging).shots.some((s) => (s as { world?: { formations?: { id: string }[] } }).world?.formations?.some((f) => f.id === id));
export function subjectsOf(told: Told, rec: Rec, t: SceneTimeline, starts: readonly number[]): Subject[] {
  const C = clockOf(t, rec), when = (s: number, k: number) => { const q = C.at({ s, k }); return starts[q.scene] + q.u * C.sec(q.scene); }, cast = new Set(rec.cast.map((c) => c.id)), all = (id: string): string[] => (/* (a crowd is somebody, where the stage has one) */ isMob(id, rec) ? (crowded(t, id) ? [id] : []) : teamOf(id, rec) ?? [id]);
  return rec.sentences.flatMap((s): Subject[] => {
    const deeds = told.deeds.filter((d) => d.at.s === s.n && !d.made), d = deeds.find((x) => x.key) ?? deeds[0], place = rec.beats.find((b) => b.s === s.n)?.place, here = (id: string) => { const v = nowOf(told.is[id], { s: s.n, k: 0.6 }); return !!v && v.pose !== "gone" && v.place === place; };
    let id: string | undefined;
    if (s.says) id = s.says; else if (d) id = LOOKS.has(d.do) && d.to && d.to !== d.who && (cast.has(d.to) ? here(d.to) : rec.things[d.to] !== undefined) ? d.to : /* (who drives something away is seen by what they drive) */ d.do === "drive" && [d.with, d.to].find((x) => x && !cast.has(x) && rec.things[x] !== undefined) || d.who;
    else {
      // nobody does anything in it: what the camera was told it names, whoever begins to feel something, or whoever is somewhere else or otherwise from now on
      const must = told.see.find((m) => m.s === s.n && !m.says && (m.who.length || m.things?.length)), said = s.text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u), named = [...rec.cast.map((c) => c.id).filter(here), ...Object.keys(rec.things).filter((x) => rec.things[x] !== "gone")].find((x) => said.includes(x.split("-").pop()!));
      id = named ?? Object.keys(rec.beats.find((b) => b.s === s.n)?.feel ?? {}).find(here) ?? Object.keys(told.is).find((w) => here(w) && told.is[w].some((q) => q.a.s === s.n && s.n > 1)) ?? Object.keys(told.lies).find((x) => told.lies[x].some((q) => q.a.s === s.n)) ?? must?.who[0] ?? must?.things?.[0];
    }
    if (!id) return []; const ids = cast.has(id) ? all(id) : [id], a = when(s.n, 0); return ids.length ? [{ s: s.n, scene: s.scene, a, b: Math.max(a + 0.3, when(s.n, 0.999)), ids, thing: !cast.has(id) }] : [];
  });
}

const part = (b: readonly number[], /** of it, where the page of a style has an edge of its own */ seen?: number) => { const w = Math.max(0, Math.min(1, b[2]) - Math.max(0, b[0])), h = Math.max(0, Math.min(1, b[3]) - Math.max(0, b[1])); const of = (w * h) / Math.max(1e-6, (b[2] - b[0]) * (b[3] - b[1])), k = seen !== undefined && of > 0 ? Math.min(1, seen / of) : 1; return { big: Math.max(w, h) * Math.sqrt(k), in: of * k }; };
/** nothing that a picture is about stands at its very foot or under its upper edge */
const placed = (b: readonly number[]): boolean => { const m = (Math.max(0, b[1]) + Math.min(1, b[3])) / 2; return m > 0.16 && m < 0.86; };
/** the whole of it, or nearly: a side that fills the picture and is cut off all round shows nobody what it is. Of what is far longer than a picture is wide, a good part and its whole height */
const whole = (b: readonly number[], some = 0.72, seen?: number): boolean => { const p = part(b, seen), up = (Math.min(1, b[3]) - Math.max(0, b[1])) / Math.max(1e-6, b[3] - b[1]), long = (b[2] - b[0]) * 1080 > (b[3] - b[1]) * 1920 * 2.4; return p.big >= LARGE && placed(b) && (p.in >= some || long && up > 0.9 && p.in > 0.6 && p.big > 0.6); };
/** how much of them is free: a beast is asked for among the things */
const freeIn = (l: Look, b: Look["bodies"][number]): number => (b.clear !== undefined ? freeOfAll(b) : picOf(l, b.who)?.clear ?? 1);
/** the head is in the picture, whichever way it looks */
export const headIn = (b: Look["bodies"][number]): boolean => { if (!b.head) return b.inside >= 0.6; const [x, y, r] = b.head; return x - r * 0.5 > 0 && x + r * 0.5 < 1 && y - r * 0.28 > 0 && y + r * 0.28 < 1; };
export const highOf = (b: Look["bodies"][number]) => Math.max(b.box[3] - b.box[1], (b.box[2] - b.box[0]) * 0.8 * (1080 / 1920));
/** what machine carries them, as it is drawn in this picture */
const under3 = (l: Look, b: Look["bodies"][number]) => (b.pose === "sit" || b.pose === "ride" || b.on) && !b.thing ? l.pics?.filter((q) => q.how === "machine" && q.box[0] < b.box[2] && q.box[2] > b.box[0] && q.box[1] < b.box[3] && q.box[3] > b.box[1]).find((q) => !!b.on && b.on.toLowerCase().split(/[ .-]/).some((w) => w.length > 2 && q.id.toLowerCase().split("-").includes(w))) : undefined;
/** somebody is seen: head and most of them, large enough; in a vehicle the vehicle is whole round them, or they are so near that the face is the picture */
const personIn = (l: Look, b: Look["bodies"][number]): boolean => { const p = part(b.box, b.inside), m = under3(l, b); if (freeOfAll(b) < 0.6 || !headIn(b)) return false; return m ? whole(m.box) && highOf(b) >= 0.06 || highOf(b) >= 0.17 && placed(b.box) : p.big >= LARGE && placed(b.box) && (b.inside >= 0.45 || p.big > 0.45 && b.inside > 0.2); };
/** one wall takes most of the picture */
export const WALL = 0.5; export const walled = (l: Look): boolean => (l.flat?.share ?? 0) >= WALL && !(l.bodies.some((b) => !b.thing && b.inside > 0.8 && highOf(b) > 0.4 && (b.brow ?? 1) > 0.9 && (b.clear ?? 1) > 0.9));
/** is it in this picture so that a viewer sees it; undefined: it is not on the stage at all, which no camera can cure */
export function shows(l: Look, ids: readonly string[]): boolean | undefined {
  const wall = walled(l); let on = false; for (const id of ids) {
    const m = l.mobs?.find((x) => x.id === id); if (m) { on = true; if (m.seen >= 0.4 && m.high >= 0.09 && !wall) return true; continue; }
    const b = l.bodies.find((x) => x.who === id); if (b) { on = true; if (wall) continue; if (b.thing ? whole(b.box, 0.72, b.inside) && (picOf(l, id)?.clear ?? 1) >= 0.5 : personIn(l, b)) return true; continue; }
    const q = picOf(l, id); if (q) { on = true; if (wall) continue; if (whole(q.box, 0.66, q.inside) && q.clear >= 0.5) return true; /* (or whoever is on it, with a face) */ if (q.how === "machine" && l.bodies.some((x) => under3(l, x) === q && reads(l, x.who))) return true; }
  } return on ? false : undefined;
}
/** the side of something fills the picture, cut off all round, and nobody's face is in it */
const plate = (l: Look): boolean => (l.pics ?? []).some((q) => { if (q.how !== "machine" && q.how !== "piece" && q.how !== "body" || /* (a deck is what they stand on) */ q.id === "underfoot") return false; const p = part(q.box), area = p.in * Math.max(0, q.box[2] - q.box[0]) * Math.max(0, q.box[3] - q.box[1]); return area > 0.42 && p.in < 0.6; }) && !l.bodies.some((b) => !b.thing && headIn(b) && placed(b.box) && freeOfAll(b) >= 0.5 && highOf(b) >= 0.2);
/** their face can be read in it */
const reads = (l: Look, who: string): boolean => { const b = l.bodies.find((x) => x.who === who); if (!b?.head || !b.face || freeOfAll(b) < 0.5) return false; const [x, y, r] = b.head, ry = r * (1080 / 1920); return x - r * 0.8 > 0 && x + r * 0.8 < 1 && y - ry > 0 && y + ry < 1 && Math.max(b.box[3] - b.box[1], (b.box[2] - b.box[0]) * 0.8 * (1080 / 1920)) >= READ; };
/** a head from behind fills the picture */
const back = (l: Look): boolean => l.bodies.some((b) => !b.thing && !b.face && b.head && b.head[2] > 0.2 && b.inside > 0.2) && !l.bodies.some((b) => !b.thing && reads(l, b.who));
/** somebody or something of the story is in it */
export const lives = (l: Look, things: readonly string[]): boolean => !walled(l) && !plate(l) && !back(l) && ((l.mobs ?? []).some((m) => m.seen >= 0.3 && m.high >= 0.07) || l.bodies.some((b) => { const p = part(b.box, b.inside); return p.big > 0.07 && b.inside > 0.3 && (b.thing || headIn(b)) && /* (somebody small at the very foot of a house is a picture of the house) */ (placed(b.box) || p.big > 0.25) && freeIn(l, b) >= 0.3; }) || things.some((id) => { const q = picOf(l, id); if (!q) return false; const p = part(q.box, q.inside); return p.big > 0.07 && p.in > 0.3 && q.clear >= 0.3; }));
/** what counts as the story in the picture of a sentence: the things told in it (a thing counts while it is told, not because it lies there); and whether it is about nothing but the place */
export function aboutOf(told: Told, rec: Rec, subs: readonly Subject[]): Map<number, { things: string[]; place: boolean }> {
  const things = Object.keys(rec.things).filter((x) => rec.things[x] !== "gone"); return new Map(rec.sentences.map((q) => { const deeds = told.deeds.filter((d) => d.at.s === q.n && !d.made), said = q.text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u), ids = [...deeds.flatMap((d) => [d.who, d.to ?? "", d.with ?? ""]), ...subs.filter((x) => x.s === q.n).flatMap((x) => x.ids)]; return [q.n, { things: things.filter((x) => ids.includes(x) || said.includes(x.split("-").pop()!)), place: !deeds.length && !subs.some((x) => x.s === q.n) }]; }));
}
/** who has something to do in a sentence */
const busy = (told: Told, s: number): string[] => told.deeds.filter((d) => d.at.s === s).flatMap((d) => [d.who, d.to ?? "", d.with ?? ""]);
/** who stands before it in this picture, and has nothing to do with it */
function coverers(l: Look, id: string, mine: readonly string[]): string[] {
  const b = l.bodies.find((x) => x.who === id), p = picOf(l, id), at = b?.at ?? p?.at, box = b?.box ?? p?.box; if (!box || !at || part(box).in < 0.4) return [];
  return l.bodies.filter((x) => { const m = (x.box[2] - x.box[0]) * 0.12, w = Math.min(box[2], x.box[2] - m) - Math.max(box[0], x.box[0] + m), h = Math.min(box[3], x.box[3]) - Math.max(box[1], x.box[1]); return x.who !== id && /* (a beast is somebody too) */ (!x.thing || x.h > 0.5) && !mine.includes(x.who) && !under3(l, x) && x.at[2] > at[2] + 0.05 && w > 0 && h > 0 && w * h > 0.25 * (box[2] - box[0]) * (box[3] - box[1]); }).map((x) => x.who);
}
/** the sentences that are about somebody or something */
export const subjectsIn = (told: Told, rec: Rec, t: SceneTimeline, seen: Seen): Subject[] => subjectsOf(told, rec, t, startsOf(t, rec, seen));
/** who the staging has there at a second of a scene: whoever the lens leaves out is there all the same */
export const staged = (t: SceneTimeline, scene: number, u: number): string[] => { const sh = (t.staging as Staging).shots[scene] as { actors?: Record<string, { t: number; at?: string }[]>; lays?: { thing: string; t: number; at?: string | null }[] } | undefined; return [...Object.entries(sh?.actors ?? {}).filter(([, l]) => { const k = l.filter((x) => x.at && x.t <= u + 1e-6).at(-1); return !!k && !/^off/.test(k.at!); }).map(([w]) => w), ...[...new Set((sh?.lays ?? []).map((l) => l.thing))].filter((x) => !!sh!.lays!.filter((l) => l.thing === x && l.t <= u + 1e-6).at(-1)?.at)]; };
/** whole: nothing of them is over a side, the head is free, and they are not under water to the eyes; the feet may be under the picture where it is a near one */
export function wholeIn(l: Look, ids: readonly string[]): string | null {
  for (const id of ids) {
    const m = l.mobs?.find((x) => x.id === id); if (m) return m.seen >= 0.4 ? null : `${id} is mostly out of it`;
    const b = l.bodies.find((x) => x.who === id); if (b) { if (b.box[0] < -0.03 || b.box[2] > 1.03) return `${id} is cut at the side`; if (freeIn(l, b) < 0.6) return `${id} stands behind ${b.behind ?? "something"}`; if (!b.thing && !headIn(b)) return `the head of ${id} is out of it`; if ((b.sunk ?? 0) > 0.8) return `${id} is under water`; if (b.inside < 0.45) return `${id} is mostly out of it`; if (highOf(b) < 0.08) return `${id} is a dot`; return null; }
    const p = picOf(l, id); if (p) { const w = Math.max(0, Math.min(1, p.box[2]) - Math.max(0, p.box[0])) / Math.max(1e-6, p.box[2] - p.box[0]), h = Math.max(0, Math.min(1, p.box[3]) - Math.max(0, p.box[1])) / Math.max(1e-6, p.box[3] - p.box[1]); return w * h < 0.8 ? `${id} is cut off` : p.clear < 0.5 ? `${id} is hidden` : null; }
  }
  return "it is not there";
}
/** the last second of the film: who its last sentence is about, and what is wrong with their picture */
export function notWhole(told: Told, rec: Rec, t: SceneTimeline, seen: Seen, subs: readonly Subject[]): { ids: string[]; why: string } | null {
  const z4 = seen.looks.slice(-4), end = subs[subs.length - 1]; if (!z4.length || !end || end.s !== rec.sentences[rec.sentences.length - 1]?.n) return null; const all = [...new Set([...end.ids, ...told.deeds.filter((d) => d.at.s === end.s && !d.made && d.key).map((d) => d.who)])], sees = (l: Look, w: string) => l.bodies.some((b) => b.who === w) || !!l.mobs?.some((m) => m.id === w) || !!picOf(l, w);
  const why = z4.map((z) => { const ids = all.filter((w) => sees(z, w)); return !ids.length ? (all.some((w) => staged(t, z.scene, 0.99).includes(w)) ? "it is out of the picture" : "it is not on the stage") : walled(z) ? "a wall" : wholeIn(z, ids); }).filter((x): x is string => !!x); return why.length > 1 ? { ids: all, why: why[why.length - 1] } : null;
}
/** what is not seen: a sentence whose subject is there and is not shown, and every stretch of a picture with nobody in it */
export function unseen(told: Told, rec: Rec, t: SceneTimeline, seen: Seen): Subject[] {
  const C = clockOf(t, rec), starts = startsOf(t, rec, seen), there = (l: Look, ids: readonly string[]) => { const w = staged(t, l.scene, (l.t - starts[l.scene]) / C.sec(l.scene)); return ids.some((x) => w.includes(x)); }, subs = subjectsOf(told, rec, t, starts), out: Subject[] = [], about = aboutOf(told, rec, subs), of = (l: Look) => about.get((subs.findLast((q) => q.scene === l.scene && q.a <= l.t + 0.01) ?? subs.find((q) => q.scene === l.scene))?.s ?? 0)?.things ?? Object.keys(rec.things);
  for (const q of subs) { const l = seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01), v = l.map((x) => shows(x, q.ids) ?? (there(x, q.ids) ? false : undefined)); if (!l.length || v.filter((x) => x !== undefined).length < l.length * HALF) continue; if (v.filter(Boolean).length < Math.max(1, l.length * HALF)) { out.push(q); continue; }
    // seen before and after, and in between something else for so long that nobody knows any more who it is about: nobody and nothing of this sentence is in it
    const mine = [...new Set([...q.ids, ...told.deeds.filter((d) => d.at.s === q.s).flatMap((d) => [d.who, d.to ?? "", d.with ?? ""])])].filter((w) => rec.things[w] !== undefined || rec.cast.some((c) => c.id === w)); let run: Look[] = []; const gap = () => { const f = run[0], z = run.at(-1); if (f && z && z.t - f.t + 0.25 > GAP && there(f, q.ids)) out.push({ ...q, a: f.t - 0.13, b: z.t + 0.13 }); run = []; };
    for (const x of l) if (mine.some((w) => shows(x, [w]))) gap(); else run.push(x); gap(); }
  // what is given, shown or done to somebody is as much the picture as whoever does it: nobody stands before it
  for (const q of subs) { const d = told.deeds.filter((x) => x.at.s === q.s && !x.made), k = d.find((x) => x.key) ?? d[0]; if (!k || out.some((x) => x.s === q.s && !x.face)) continue; const l = seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01); for (const id of new Set([...q.ids, k.to ?? "", k.with ?? ""])) { if (!id || !rec.cast.some((c) => c.id === id) && rec.things[id] === undefined) continue; if (l.filter((x) => coverers(x, id, busy(told, q.s)).length).length > l.length * HALF) { out.push({ ...q, ids: [id], thing: !rec.cast.some((c) => c.id === id), hid: true }); break; } } }
  for (const n of newsOf(t, t.staging as Staging, t.scenes.map((_, i) => C.sec(i)))) for (const who of n.who) { const a = starts[n.scene] + n.on, b = Math.min(starts[n.scene] + n.until, a + (n.on < 0.6 ? 3 : 2.2)), l = seen.looks.filter((x) => x.scene === n.scene && x.t >= a - 0.01 && x.t <= b + 0.01); if (l.length < 2 || !l.some((x) => x.bodies.some((q) => q.who === who))) continue; let most = 0, now = 0; for (const x of l) { now = reads(x, who) ? now + 1 : 0; most = Math.max(most, now); } if (most < Math.min(RUN, l.length)) out.push({ s: rec.sentences.find((q) => q.scene === n.scene)?.n ?? 0, scene: n.scene, a, b: Math.max(b, a + 1.1), ids: [who], thing: false, face: true }); }
  const z = notWhole(told, rec, t, seen, subs), z0 = seen.looks[seen.looks.length - 1]; if (z && z.why !== "it is not on the stage") out.push({ s: subs[subs.length - 1].s, scene: z0.scene, a: z0.t - 1.4, b: z0.t + 0.13, ids: z.ids, thing: rec.things[z.ids[0]] !== undefined, end: true });
  let run: Look[] = []; const flush = () => { const f = run[0], z = run.at(-1); if (f && z && z.t - f.t + 0.25 > (run.every(walled) ? 0.3 : EMPTY)) { const by = subs.map((q) => ({ q, k: Math.min(q.b, z.t + 0.25) - Math.max(q.a, f.t) })).filter((x) => x.k > 0).sort((p, q) => q.k - p.k)[0]?.q, /* (whom no picture shows as it is staged is not asked for again: then whoever else is there) */ lost = new Set(out.filter((q) => !q.face && !q.empty && !q.end && q.scene === f.scene && q.a < z.t && q.b > f.t).flatMap((q) => q.ids)), near = (w: string) => [f, z].some((x) => x.bodies.some((b) => b.who === w) || !!picOf(x, w)) || staged(t, f.scene, (f.t - starts[f.scene]) / C.sec(f.scene)).includes(w), ids = (by?.ids ?? []).filter((w) => near(w) && !lost.has(w)), some = ids.length ? ids : [...new Set([...run.flatMap((x) => x.bodies.filter((b) => !b.thing).map((b) => b.who)), ...staged(t, f.scene, (f.t - starts[f.scene]) / C.sec(f.scene)).filter((w) => rec.things[w] === undefined || of(f).includes(w)), ...(f.mobs ?? []).map((m) => m.id)])].slice(0, 2); const rest = some.filter((w) => !lost.has(w)); if (some.length) out.push({ s: by?.s ?? 0, scene: f.scene, a: f.t - 0.13, b: z.t + 0.13, ids: rest.length ? rest : some, thing: false, empty: true }); } run = []; };
  for (const l of seen.looks) { if (run.length && run[0].scene !== l.scene) flush(); if (lives(l, of(l))) flush(); else run.push(l); } flush(); return out;
}

/** whoever hides in or behind a piece that stands there, and is sent out at the side of the picture instead: the picture is left with nobody */
export function fled(told: Told, rec: Rec, t: SceneTimeline): { who: string; s: number; scene: number; from: number; piece: string }[] {
  const st = t.staging as Staging, C = clockOf(t, rec); return told.deeds.flatMap((d) => { if (d.do !== "hide" || !d.to || d.made) return []; const { scene, u } = C.at(d.at), l = st.shots[scene]?.actors?.[d.who] ?? [], p = st.sets[st.shots[scene]?.set ?? 0]?.pieces.find((q) => q.id === d.to || q.id.startsWith(`${d.to}-`)), n = l.findLastIndex((k) => !!k.at && !/^off$/.test(k.at)); return p && n > 0 && /^off/.test(l[n].at!) && Math.abs(l[n].t - u) < 0.4 ? [{ who: d.who, s: d.at.s, scene, from: l[n].t, piece: p.id }] : []; });
}
/** they stay in the picture, half behind what they hide in */
export const homed = (told: Told, rec: Rec, t: SceneTimeline): SceneTimeline => { const l = fled(told, rec, t); if (!l.length) return t; const st = t.staging as Staging; return { ...t, staging: { ...st, shots: st.shots.map((sh, i) => { const mine = l.filter((q) => q.scene === i); return !mine.length ? sh : { ...sh, actors: Object.fromEntries(Object.entries(sh.actors ?? {}).map(([w, ks]) => { const q = mine.find((x) => x.who === w); return [w, !q ? ks : ks.filter((k) => k.t <= q.from || !/^off/.test(k.at ?? "")).map((k) => (k.t === q.from && k.at ? { ...k, at: `${q.piece}.hide` } : k))]; })) }; }) } } as SceneTimeline; };

type Cam = Shot["cam"][number];
/** where no side of a hut or a ship lets one see who is behind it: it is taken away for this picture */
const OPEN: readonly Way[] = [{ share: 0.44, open: true }, { share: 0.44, yaw: 0, pitch: 6, open: true }, { share: 0.46, yaw: 35, open: true }];
/** what hides them that is nobody and carries nobody of theirs */
function wallsBefore(l: Look, ids: readonly string[]): string[] {
  const me = l.bodies.filter((b) => ids.includes(b.who)), out = [...me.filter((b) => freeOfAll(b) < 0.6).map((b) => b.behind), ...(walled(l) || ids.some((id) => (picOf(l, id)?.clear ?? 1) < 0.5) ? [l.flat?.id] : [])]; return out.filter((x): x is string => !!x && x !== "place" && !ids.includes(x) && !l.bodies.some((b) => b.who === x || (b.on ?? "").split(".")[0] === x));
}
const OUT: Way = { share: 0.42, pitch: 4, out: true };
type Way = { share: number; yaw?: number; pitch?: number; /** with whoever the picture was about before */ too?: true; /** only this part of the sentence, 0..1 */ part?: readonly [number, number]; /** without whoever stands before it and has nothing to do in the sentence */ free?: true; /** without the walls that hide it, as a set is opened for the lens */ open?: true; /** they step out before what hides them, as far as a set-up may move anybody (lensframe.ts restage) */ out?: true };
/** wide and with air first; then from the side for what is covered, then nearer. A thing by itself is asked for by its own height */
const BODY: readonly Way[] = [{ share: 0.42, too: true }, { share: 0.48 }, { share: 0.46, yaw: -35 }, { share: 0.46, yaw: 35 }, { share: 0.46, pitch: 14 }, { share: 0.48, part: [0, 0.6] }, { share: 0.48, part: [0.4, 1] }, { share: 0.62 }, { share: 0.44, too: true, free: true }, { share: 0.5, free: true }];
const THING: readonly Way[] = [{ share: 0.24 }, /* (what is small lies by somebody: with them, or a boat round it makes it a dot) */ { share: 0.44, too: true }, { share: 0.36 }, { share: 0.24, yaw: 35 }, { share: 0.24, yaw: -35 }, { share: 0.24, pitch: 16 }, { share: 0.3, part: [0, 0.6] }, { share: 0.3, part: [0.4, 1] }, { share: 0.16 }, { share: 0.24, too: true, free: true }, { share: 0.24, free: true }];
const FACE: readonly Way[] = [{ share: 0.44, too: true }, { share: 0.5 }, { share: 0.5, yaw: 30 }, { share: 0.5, yaw: -30 }, { share: 0.56, yaw: 0, part: [0, 0.45] }, { share: 0.56, yaw: 0, part: [0.5, 1] }, { share: 0.62 }, /* (while somebody else speaks: a short look at them, before or after the greater part of the line) */ { share: 0.56, yaw: 0, part: [0.64, 1] }, { share: 0.56, yaw: 0, part: [0, 0.3] }];
/** the shot with one steady picture of it from `a` to `b`, seconds of the scene; whatever ran before and after goes on */
function pictureOf(sh: Shot, sec: number, a0: number, b0: number, ids: readonly string[], way: Way, q0?: boolean, goes = false, away: readonly string[] = []): Shot | null {
  const long = b0 - a0, p = way.part ?? [0, 1], a = Math.max(0, a0 + long * p[0]), b = Math.min(sec, Math.max(a0 + long * p[1], a + 1.1)), cam = sh.cam.filter((k) => !k.lens?.skip), n = cam.findLastIndex((k) => k.t * sec <= a + 0.02), was = cam[Math.max(0, n)]; if (!was?.lens) return null;
  const l0 = was.lens as { setup?: string; frame?: string[] }, start = a - was.t * sec < 0.7 || /* (a wall is away for the whole of their picture, not from its middle on) */ way.open && l0.setup === "subject" && l0.frame?.[0] === ids[0] ? was.t : a / sec, { move: _m, stage: _s, near: _n, at: _a, cue, spot: _p, roll: _r, by: _b, ...lens } = was.lens as Record<string, unknown> & { yaw: number; pitch: number; frame: string[] }; void _m; void _s; void _n; void _a; void _p; void _r; void _b;
  const { on: _o, push: _q, angle: _g, ...bare } = was as Cam & { on?: string; push?: number; angle?: string }; void _o; void _q; void _g; const next = cam.find((k) => k.t > start + 1e-6 && k.t * sec >= b - 0.05), hidden = cam.filter((k) => k.t <= b / sec + 1e-6 && k.t > start + 1e-6).at(-1) ?? was, tail = ((next?.t ?? 1) - b / sec) * sec > 0.75, end = tail ? b / sec : next?.t ?? 1;
  const mine = { ...bare, t: start, size: way.share > 0.5 ? "medium" : "wide", ...(start > 0 ? { cut: true } : {}), lens: { ...lens, ...(start === was.t && cue ? { cue } : {}), setup: "subject", why: q0 ? "turn" : "deed", by: "person", frame: way.too ? [...new Set([...ids, ...(lens.frame ?? [])])].filter((w) => !way.free || !away.includes(w)).slice(0, 4) : [...ids], share: way.share, ...((way.free || way.open) && away.length ? { stage: { who: {}, drop: [...away] } } : way.out ? { stage: { who: Object.fromEntries(ids.slice(0, 1).map((w) => [w, { dz: 9 }])) } } : {}), fov: Math.max(30, (lens.fov as number) ?? 32), yaw: (((way.yaw === undefined ? lens.yaw * 0.6 : way.yaw) + 540) % 360) - 180, pitch: way.pitch ?? Math.max(-4, Math.min(8, lens.pitch ?? 0)), must: true, ...(goes ? { move: { kind: "track", amount: 0 } } : {}) } } as unknown as Cam;
  return { ...sh, cam: [...cam.filter((k) => k.t < start - 1e-6), mine, ...(tail ? [{ ...hidden, t: end, cut: true } as Cam] : []), ...cam.filter((k) => k.t >= end - 1e-6 && k !== mine && k.t > start + 1e-6)] };
}
/** whoever runs, drives off or flies up is gone along with: a lens that stands still would step back until all of their way is in it, and they are a dot */
const travels = (seen: Seen, q: Subject): boolean => { const l = seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01).flatMap((x) => (x.bodies.find((b) => b.who === q.ids[0]) ?? picOf(x, q.ids[0]))?.at ?? []), at = (n: number) => l.filter((_, i) => i % 3 === n); return l.length > 5 && [0, 1, 2].some((n) => Math.max(...at(n)) - Math.min(...at(n)) > 0.7); };
/** a machine is asked for with whoever drives it: the lens goes along with them, and where they are is where it looks */
const riding = (seen: Seen, q: Subject): string[] => { if (!q.thing) return q.ids; for (const l of seen.looks) if (l.t >= q.a - 0.01 && l.t <= q.b + 0.01) { const m = picOf(l, q.ids[0]), b = m?.how === "machine" ? l.bodies.find((x) => under3(l, x) === m) : undefined; if (b) return [b.who, ...q.ids]; } return q.ids; };
/** what a picture can do wrong. How somebody stands and what is in their hand was so before one saw it: a lens is not turned away from it to hide it. (Who stands in whom does hang on the lens: a set-up may move them) */
const shot1 = (f: Fault): boolean => !/^C(?:2|4|6|11)$/.test(f.code);
/** pictures of a wall */
const blind = (s: Seen): number => s.looks.filter(walled).length;
/** what the sentence is about comes before the face of somebody who stands by */
const worth = (l: readonly Subject[]): number => l.reduce((a, q) => a + (q.face ? 1 : q.empty || q.end ? 2 : 3), 0);
export type Best = { timeline: SceneTimeline; seen: Seen; faults: Fault[]; says: EyeSays[] };
/** Sentence by sentence: the first other picture in which its subject is seen, no fault is new and no deed is lost. `again` measures the scenes that changed. */
export function* subjectsSeen(told: Told, first: Best, rec: Rec, again: (t: SceneTimeline, was: Seen, only: Set<number>, from: SceneTimeline) => { seen: Seen | null; faults: Fault[] }, says: (t: SceneTimeline, seen: Seen) => EyeSays[], weigh: (l: readonly Fault[]) => number, open: () => boolean): Generator<void, Best & { did: string[]; left: Subject[] }, void> {
  let best = first; const did: string[] = [], C = clockOf(first.timeline, rec), starts = startsOf(first.timeline, rec, first.seen), wrong = (l: readonly EyeSays[]) => l.reduce((a, q) => a + (q.right ? 0 : 1), 0); let left = unseen(told, rec, best.timeline, best.seen);
  /* (everything that is not seen gets its first three tries before anything gets its fourth: the tries are counted) */ const kind = (q: Subject) => (q.face ? 2 : q.hid ? 1 : 0), all = [...left].sort((a, b) => kind(a) - kind(b)); for (const round of [0, 1]) for (const q of all) {
    const still = () => left.find((x) => x.scene === q.scene && x.face === q.face && x.hid === q.hid && x.end === q.end && x.ids[0] === q.ids[0] && Math.abs(x.a - q.a) < 0.05); let now = still(); if (!now) continue;
    const mine = busy(told, q.s), before = [...new Set(best.seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01).flatMap((x) => q.ids.flatMap((id) => coverers(x, id, mine))))], shut = [...new Set(best.seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01).flatMap((x) => wallsBefore(x, q.ids)))].filter((w) => !q.ids.some((id) => { const v = nowOf(told.is[id], { s: q.s, k: 0.9 }); return v?.of === w && /^(?:in|on|under)$/.test(v.rel ?? ""); })), ways0 = q.face ? FACE : q.thing ? THING : BODY, /* (what the sentence itself names goes last) */ named = shut.some((w) => mine.includes(w)), ways = !shut.length ? ways0 : named ? [ways0[0], OUT, OPEN[0], ways0[1], OPEN[1], OPEN[2], ...ways0.slice(2)] : [OUT, OPEN[0], ways0[0], OPEN[1], ...ways0.slice(1), OPEN[2]];
    let walls = 0; const sorted = (q.hid ? [...ways.filter((x) => x.free), ...ways.filter((x) => !x.free)] : ways).filter((x) => !x.free || before.length);
    for (const way of round ? sorted.slice(3) : sorted.slice(0, 3)) {
      if (!open() || !now) break; if (walls > 1 && !way.open && !way.out) continue; const st = best.timeline.staging as Staging, sh = pictureOf(st.shots[q.scene], C.sec(q.scene), q.a - starts[q.scene], q.b - starts[q.scene], q.hid ? [...new Set([...q.ids, ...mine])].filter((w) => best.seen.looks.some((x) => x.scene === q.scene && (x.bodies.some((b) => b.who === w) || x.pics?.some((p) => p.id === w)))).slice(0, 3) : riding(best.seen, q), way, q.face, travels(best.seen, q), way.open ? shut : before); if (!sh || sh.cam.length > 12) break;
      const timeline = { ...best.timeline, staging: { ...st, shots: st.shots.map((x, i) => (i === q.scene ? sh : x)) } } as SceneTimeline, j = again(timeline, best.seen, new Set([q.scene]), best.timeline); yield; yield; if (!j.seen || weigh(j.faults.filter(shot1)) > weigh(best.faults.filter(shot1))) continue;
      /* (no picture is bought with a wall) */ if (blind(j.seen) > blind(best.seen)) continue; const l = unseen(told, rec, timeline, j.seen), /* (a second less of a wall is worth a picture, and a deed that is only half seen) */ opens = blind(best.seen) - blind(j.seen) >= 4 && worth(l) <= worth(left); if (worth(l) >= worth(left) && !opens) { /* (behind a wall in one picture after the other: no lens finds them) */ const mineL = j.seen.looks.filter((x) => x.t >= q.a && x.t <= q.b); if (mineL.length && mineL.every((x) => { const b = x.bodies.find((y) => y.who === q.ids[0]), p = b ? undefined : picOf(x, q.ids[0]); return !!b && b.inside > 0.5 && (b.clear ?? 1) < 0.3 || !!p && part(p.box).in > 0.4 && p.clear < 0.2; }) && !way.open && !way.out) walls++; continue; } const e = says(timeline, j.seen); if (wrong(e) > wrong(best.says) + (opens ? 1 : 0) + /* (a vehicle seen whole has a small driver: that is no deed lost) */ (q.thing || q.empty ? e.filter((x) => !x.right && x.why.length > 0 && x.why.every((y) => /too small to see/.test(y.text)) && !best.says.some((y) => !y.right && y.what === x.what && y.s === x.s)).length : 0)) continue; best = { timeline, seen: j.seen, faults: j.faults, says: e }; left = l; did.push(`sentence ${q.s}: ${q.face ? "the face of " : ""}${q.ids[0]} is seen`); now = still(); }
  }
  // (a picture that still is nothing but one solid, while whatever is told has no body to be missed: the solid is taken out of that picture)
  const shut = best.seen.looks.filter((x) => walled(x) && x.flat?.id && !Object.keys(told.is).includes(x.flat.id)); if (shut.length > 1 && open()) {
    const st = best.timeline.staging as Staging, scenes = new Set(shut.map((x) => x.scene)), shots = st.shots.map((sh, i) => { if (!scenes.has(i)) return sh; const sec = C.sec(i); return { ...sh, cam: sh.cam.map((k, n) => { const a = k.t * sec, b = (sh.cam[n + 1]?.t ?? 1) * sec, ids = [...new Set(shut.filter((x) => x.scene === i && x.t - starts[i] >= a - 0.01 && x.t - starts[i] < b).map((x) => x.flat!.id))], l = k.lens as (typeof k.lens & { stage?: { drop?: string[] } }) | undefined; return ids.length && l ? { ...k, lens: { ...l, stage: { ...l.stage, drop: [...new Set([...(l.stage?.drop ?? []), ...ids])] } } as typeof k.lens } : k; }) }; }) as Staging["shots"];
    const timeline = { ...best.timeline, staging: { ...st, shots } } as SceneTimeline, j = again(timeline, best.seen, scenes, best.timeline); yield; if (j.seen && blind(j.seen) < blind(best.seen) && weigh(j.faults.filter(shot1)) <= weigh(best.faults.filter(shot1))) { best = { timeline, seen: j.seen, faults: j.faults, says: says(timeline, j.seen) }; left = unseen(told, rec, timeline, j.seen); did.push(`a solid that filled the picture is out of it (${[...new Set(shut.map((x) => x.flat!.id))].join(", ")})`); }
  }
  return { ...best, did, left };
}
