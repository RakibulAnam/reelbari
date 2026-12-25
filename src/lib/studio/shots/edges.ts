import type { SceneTimeline } from "../../../remotion/schema";
import type { CamKey, Staging } from "../../../remotion/stage/types";
import type { CamView } from "../../../remotion/stage/cam";
import { projectionOf } from "../../../remotion/stage/styles/registry";
import type { Facts } from "./facts";
import { pictured, type Pictured } from "./look";
import { isFlat } from "./setups";

/**
 * WHERE THE EDGE CUTS A BODY. The first picture after a cut is read in a blink: an edge through a neck, a knee or half a face looks like
 * a mistake there. It cuts at the chest, the waist or the thigh, or not at all. When the reel is planned each picture's beginning is
 * looked at once more; one that cuts badly steps back a little, moves aside, takes in whom it cut in half or comes nearer.
 */
type Edge = { x0: number; y0: number; x1: number; y1: number };
/** the part of the picture a style shows (nakshi has its sewn border round it) */
export const windowOf = (style: string): Edge => (style === "nakshiKantha" ? { x0: 0, y0: 79, x1: 1080, y1: 1846 } : { x0: 0, y0: 0, x1: 1080, y1: 1920 });
export type BadCut = { who: string; /** how bad: 0..1 and more */ w: number; how: "side" | "head" | "neck" | "leg" | /** a crowd cut into a row of trousers */ "mob" };
export function cutsIn(p: Pictured, v: Pick<CamView, "share" | "near">, e: Edge): BadCut[] {
  const mob: BadCut[] = p.crowd && p.crowd.n > 2 && p.crowd.headless / p.crowd.n > 0.3 ? [{ who: "@crowd", w: 0.9, how: "mob" }] : [];
  return mob.concat(p.bodies.flatMap((b): BadCut[] => {
    const { x, y, r } = b.head; if (b.who === v.near?.who || r < 12 || b.inside < 0.03 || (b.walking && b.inside < 0.55)) return [];
    const side = Math.max(e.x0 - (x - r), x + r - e.x1) / (2 * r), top = y - r * 1.15, chin = y + r, [, , , foot] = b.box, low = b.foot ?? foot, hip = b.hip ?? (chin + low) / 2;
    if (top > e.y1 || chin < e.y0 || side >= 1) return [{ who: b.who, w: 1.3, how: "head" }]; if (side > 0.03) return [{ who: b.who, w: 0.8 + Math.min(0.5, side), how: "side" }];
    if (top < e.y0 - r * 0.36 && v.share < 0.8) return [{ who: b.who, w: 1, how: "head" }]; if (e.y1 < chin + r * 0.75) return [{ who: b.who, w: 1.2, how: "neck" }];
    const upright = !b.aboard && low - hip > r * 1.2 && hip - chin > r * 0.6; return upright && e.y1 > hip + (low - hip) * 0.36 && e.y1 < low - r * 0.08 ? [{ who: b.who, w: 0.9, how: "leg" }] : [];
  }));
}
/** a mended picture keeps the one that was planned: when the voices move the cuts it is mended anew from that, so there and back is the same reel */
type Mended = CamKey & { planned?: { lens: CamView; /** which mended lens it belongs to: one that somebody has changed since is a plan of its own */ of: number } };
const markOf = (l: CamView): number => { const { skip: _s, ...v } = l; void _s; let h = 7; for (const c of JSON.stringify(v)) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return h; };
export function asPlanned(key: CamKey): CamKey { const { planned: p, ...k } = key as Mended; return p && k.lens && markOf(k.lens) === p.of ? { ...k, lens: { ...p.lens, ...(k.lens.skip ? { skip: true } : {}) } } : k; }
const heavy = (l: readonly BadCut[]) => l.reduce((a, x) => a + x.w, 0);

/** who may be left out of a picture, and who may take a step for it */
export type May = { go: (who: string) => boolean; /** how far, room units: 0 not at all, a hand's breadth for whoever is busy at something */ move: (who: string, stands: boolean) => number };
type Try = { cost: number; lens: CamView };
/** the same picture a little otherwise, the smallest change first */
export function others(v: CamView, seen: Pictured, bad: readonly BadCut[], may: May, flat: boolean): Try[] {
  const out: Try[] = [], me = seen.bodies.find((b) => b.who === v.frame[0]), at0: [number, number] | undefined = v.at ?? (me ? [me.head.x / 1080, me.head.y / 1920] : undefined), sides = bad.filter((b) => b.how !== "leg" && b.how !== "mob" && !v.frame.includes(b.who)).map((b) => b.who).slice(0, 3), round = (n: number) => Math.round(n * 1000) / 1000;
  const aside: { d: number; at?: [number, number] }[] = [{ d: 0 }]; if (at0) for (const [dx, dy] of [[0.08, 0], [-0.08, 0], [0.16, 0], [-0.16, 0], [0, -0.06], [0, 0.06], [0, -0.13], [0.26, 0], [-0.26, 0]]) aside.push({ d: Math.abs(dx) * 5 + Math.abs(dy) * 7, at: [round(Math.max(0.14, Math.min(0.86, at0[0] + dx))), round(Math.max(0.12, Math.min(0.66, at0[1] + dy)))] });
  // who stands at the very edge of a drawn stage takes a step in: that stage has nothing beside it to step back to
  const stands = (who: string) => { const b = seen.bodies.find((x) => x.who === who); return !!b && (b.foot ?? 0) - (b.hip ?? 0) > b.head.r * 1.2; }, half = bad.filter((b) => b.how === "side" && may.move(b.who, stands(b.who)) > 0), step = (over: number): CamView | null => { const cos = flat ? 1 : Math.cos((v.yaw * Math.PI) / 180); if (!half.length || Math.abs(cos) < 0.4) return null; const s = { ...(v.stage?.who ?? {}) }; for (const b of half) { const h = seen.bodies.find((x) => x.who === b.who)?.head; if (!h) continue; const px = h.x < 540 ? h.r * over - h.x : 1080 - h.r * over - h.x, u = (px / h.r) * 0.5 / cos, most = may.move(b.who, stands(b.who)); if (Math.abs(u) > most) continue; s[b.who] = { ...(s[b.who] ?? {}), dx: round((s[b.who]?.dx ?? 0) + u) }; } return { ...v, stage: { ...(v.stage ?? {}), who: s } }; };
  const leg = bad.some((b) => b.how === "leg"), who: { c: number; v: CamView }[] = [{ c: 0, v }]; if (sides.length) who.push({ c: 0.9, v: { ...v, frame: [...v.frame, ...sides] } }); if (sides.length) {
    // (room for everybody who is in it anyway, or else the one taken in pushes the next one over the edge; a drawn page seen askew is seen straight)
    const all = [...new Set([...v.frame, ...sides, ...seen.bodies.filter((b) => b.inside > 0.4).map((b) => b.who)])]; if (all.length > v.frame.length + sides.length) who.push({ c: 1.1, v: { ...v, frame: all } });
    if (flat && v.yaw) who.push({ c: 1.2, v: { ...v, yaw: 0 } }, { c: 1.3, v: { ...v, yaw: 0, frame: all } });
  }
  if (sides.length && sides.every(may.go)) who.push({ c: 1.5, v: { ...v, stage: { ...(v.stage ?? { who: {} }), drop: [...(v.stage?.drop ?? []), ...sides] } } });
  for (const [c, over] of flat ? [[0.3, 1.35], [0.5, 1.9]] : [[0.7, 1.35], [1, 1.9]]) { const s = step(over); if (s) who.push({ c, v: s }); }
  // (from the floor the feet sink under the picture: a little higher they are in it)
  if (leg && v.pitch < 0) who.push({ c: 0.5, v: { ...v, pitch: round(v.pitch / 2) } }, { c: 0.9, v: { ...v, pitch: 0 } });
  // (from high up the people at the back stand at the top of the picture without their heads: lower down the whole row is in it)
  if (bad.some((b) => b.how === "mob") && v.pitch > 3) who.push({ c: 0.3, v: { ...v, pitch: round(v.pitch / 2) } }, { c: 0.6, v: { ...v, pitch: 0 } });
  // (a picture of a thing stays where the thing is: only the people beside it give way)
  // (a body further down the picture is cut at the thigh instead of the knee)
  if (leg && at0) for (const dy of [0.12, 0.18]) if (at0[1] + dy <= 0.62) aside.push({ d: dy * 5, at: [round(at0[0]), round(at0[1] + dy)] });
  const still = v.why === "thing";
  for (const q of who) for (const k of still ? [1] : leg ? [1, 0.9, 0.8, 1.16, 0.7, 1.35, 1.6] : [1, 0.9, 0.8, 0.7, 0.6]) for (const a of still ? aside.slice(0, 1) : aside) { if (q.c === 0 && k === 1 && !a.d) continue; const share = v.share * k; if (k < 1 && share < 0.28 || k > 1 && share > 1.1) continue; out.push({ cost: q.c + (k < 1 ? (1 - k) * 4 : (k - 1) * 3) + a.d, lens: { ...q.v, share: round(share), ...(a.at ? { at: a.at } : {}) } }); }
  return out.sort((a, b) => a.cost - b.cost);
}
/** does the other picture still show what this one shows: whoever it is about, their faces, large enough; nobody new left out */
export function holds(a: Pictured, b: Pictured, v: CamView, keep: readonly string[], drop: readonly string[], told = false): boolean {
  // (who is left out for the edge's sake stood at the edge: a seat is never emptied, and where the story says who is there (`told`) nobody whose place is in the picture is taken out of it)
  if (b.gone.some((g) => !a.gone.some((x) => x.who === g.who) && (g.seat || told && g.mid || !drop.includes(g.who)))) return false;
  return [...new Set([...v.frame, ...keep])].every((w) => { const p = a.bodies.find((x) => x.who === w), q = b.bodies.find((x) => x.who === w); if (!p) return true; if (!q) return false; /* (half a face at the edge showed nothing that could be lost: whole is better, however much smaller) */ if (!p.face && p.inside < 0.45 && q.face && q.inside > 0.7) return true; const first = w === v.frame[0] || keep.includes(w); /* (whoever only stands by may have somebody before them for a moment, and whoever is walking out may be further out) */ return (q.inside >= Math.min(0.72, p.inside - (p.inside < 0.7 ? 0.16 : 0.06)) || q.tall > p.tall * 1.1 && q.inside > 0.42) && (q.face || !p.face || !first) && q.head.r >= Math.min(42, p.head.r * 0.9) && q.head.r >= p.head.r * 0.46; });
}
/**
 * One shot's pictures, each mended where its first moment cuts badly. `look`: the picture of key k at a share of the shot (null: it cannot
 * be drawn here); `spend`: how many pictures may still be looked at; `keep`: who speaks or acts in that stretch
 */
function mendEdges(cam: readonly CamKey[], sec: number, style: string, look: (cam: readonly CamKey[], k: number, at: number) => Pictured | null, keep: (from: number, to: number) => string[], may: May, budget: { left: number }, flat: boolean, told: boolean): { cam: CamKey[] } {
  const out = [...cam], e = windowOf(style);
  out.forEach((key, k) => {
    const v = key.lens; if (!v || v.skip || !v.frame?.length || budget.left <= 0) return; const next = out.slice(k + 1).find((x) => !x.lens?.skip)?.t ?? 1, start = Math.min(next, key.t + 0.12 / sec), later = [Math.min(key.t + (next - key.t) * 0.5, key.t + 0.5 / sec), next - Math.min((next - key.t) * 0.1, 0.1 / sec)];
    // (half a second in as well: somebody turns or steps right after the cut, and is then half outside)
    const first0 = look(out, k, start), soon0 = look(out, k, later[0]); budget.left -= 2; if (!first0) return;
    const both = (a: Pictured, b: Pictured | null, l: CamView): BadCut[] => { const x = cutsIn(a, l, e); return [...x, ...(b ? cutsIn(b, l, e).filter((q) => q.how !== "leg" && !x.some((o) => o.who === q.who)) : [])]; };
    const bad0 = both(first0, soon0, v); if (!bad0.length) return; const at0 = cutsIn(first0, v, e), p0: Pictured = { ...first0, bodies: first0.bodies.map((b) => (bad0.some((q) => q.who === b.who) && !at0.some((q) => q.who === b.who) ? soon0?.bodies.find((q) => q.who === b.who) ?? b : b)).concat(/* (whoever only comes into it by then) */ (soon0?.bodies ?? []).filter((b) => bad0.some((q) => q.who === b.who) && !first0.bodies.some((q) => q.who === b.who))) }; const first = heavy(bad0), who = keep(key.t, next), was = [soon0, look(out, k, later[1])], own = new Set(who); budget.left--;
    let best: { score: number; lens: CamView } = { score: first, lens: v }, n = 0; const same = new Set<string>();
    for (const t of others(v, p0, bad0, { go: (w) => may.go(w) && !own.has(w), move: (w, up) => Math.min(may.move(w, up), own.has(w) ? 0.75 : 9) }, flat)) {
      if (t.cost * 0.22 >= best.score || n++ > 60 || budget.left <= 0) break; const alt = out.map((x, j) => (j === k ? { ...x, lens: t.lens } : x)), p = look(alt, k, start); budget.left--; if (!p) continue; const print = p.bodies.map((q) => `${q.who}${q.head.x | 0}.${q.head.y | 0}.${q.head.r | 0}`).join(); if (same.has(print)) continue; same.add(print); const drop = t.lens.stage?.drop ?? []; if (heavy(cutsIn(p, t.lens, e)) + t.cost * 0.22 >= best.score - 0.05 || !holds(first0, p, v, who, drop, told)) continue;
      const l = later.map((s) => look(alt, k, s)); budget.left -= 2; const score = heavy(both(p, l[0], t.lens)) + t.cost * 0.22; if (score >= best.score - 0.05) continue; if (l.some((q, j) => q && was[j] && !holds(was[j]!, q, v, who, drop, told))) continue; best = { score, lens: t.lens };
    }
    if (best.lens !== v) out[k] = { ...key, lens: best.lens, planned: { lens: v, of: markOf(best.lens) } } as Mended;
  });
  return { cam: out };
}
/** so many pictures may be looked at for the edges of one reel */
const EDGES = 1600;
/** All shots of a reel, in place. Done when it is planned, and once more when the voices have moved its cuts. `busy`: who does something in a stretch of a shot */
export function mendReel(t: SceneTimeline, staging: Staging, facts: readonly Facts[], shots: readonly { cam: CamKey[] }[], busy: (f: Facts, from: number, to: number) => readonly string[], /** what the planner's own eye finds wrong in these pictures */ eye: (shots: readonly { cam: readonly CamKey[] }[]) => readonly { shot: number; key: number }[], /** the story's record says who is there */ told: boolean): void {
  const old = shots.map((x) => ({ cam: x.cam }));
  const budget = { left: EDGES }, people = new Set((t.characters ?? []).map((c) => c.id)), flat = isFlat(projectionOf(t.template));
  shots.forEach((x, n) => {
    const f = facts[n]; if (!f || f.locked || !x.cam.some((k) => k.lens)) return; const sh = staging.shots[f.i] as { actors?: Record<string, { at?: string }[]>; binds?: { who?: string[]; on?: string }[] }, dur = Math.round(f.sec * (t.fps || 30));
    // (somebody on a seat cannot be left out: the seat would stand there empty. Nor can who is carried, or holds on to somebody, step aside alone)
    const seat = (w: string) => (sh.actors?.[w] ?? []).some((k) => !!k.at?.includes(".")), tied = (w: string) => !!f.aboard[w] || f.borne.includes(w) || (sh.binds ?? []).some((b) => b.on === w || b.who?.includes(w));
    const look = (cam: readonly CamKey[], k: number, at: number): Pictured | null => { try { return pictured(t, staging, f.i, cam, k, Math.max(0, Math.min(dur - 1, Math.round(at * dur))), people); } catch { return null; /* it cannot be drawn here (no body kit): the picture stays as it is */ } };
    // (it only makes a picture better: whatever goes wrong here, the plan stands)
    try { x.cam = mendEdges(x.cam, f.sec, t.template, look, (a, z) => [...new Set([...(f.say ? [f.say] : []), ...busy(f, a, z)])].filter((w) => people.has(w)), { go: (w) => !tied(w) && !seat(w) && w !== f.say, move: (w, stands) => (tied(w) ? 0 : !seat(w) ? 9 : stands ? 0.75 : 0) }, budget, flat, told).cam; } catch (err) { console.warn(`[shots] the edges of scene ${f.i + 1} stay as they are: ${err instanceof Error ? err.message : err}`); }
  });
  /** the mended picture, looked at once more: it cuts nobody and whoever it is about is in it */
  const helped = (n: number, m: number): boolean => { const f = facts[n], cam = shots[n].cam, l = cam[m].lens!, next = cam.slice(m + 1).find((k) => !k.lens?.skip)?.t ?? 1, dur = Math.round(f.sec * (t.fps || 30)), e = windowOf(t.template); try { return [0.05, 0.5].every((u) => { const q = pictured(t, staging, f.i, cam, m, Math.max(0, Math.min(dur - 1, Math.round((cam[m].t + (next - cam[m].t) * u) * dur))), people); return !!q && !cutsIn(q, l, e).length && l.frame.every((w) => !people.has(w) || q.bodies.some((b) => b.who === w && b.inside > 0.4)); }); } catch { return false; } };
  // a mend that the planner's eye likes less than the planned picture, and that did not help, is not taken: somebody was moved and is still in the way
  // (not where the story says who is there: that eye is the rougher one, and there it would throw good mends away)
  const count = (l: readonly { shot: number; key: number }[]) => { const m = new Map<string, number>(); for (const q of l) m.set(`${q.shot}.${q.key}`, (m.get(`${q.shot}.${q.key}`) ?? 0) + 1); return m; };
  if (!told && shots.some((x, n) => x.cam.some((k, m) => k !== old[n].cam[m]))) { const a = count(eye(old)), b = count(eye(shots)); shots.forEach((x, n) => { if (x.cam.length === old[n].cam.length) x.cam = x.cam.map((k, m) => ((b.get(`${n}.${m}`) ?? 0) > (a.get(`${n}.${m}`) ?? 0) && !helped(n, m) ? old[n].cam[m] : k)); }); }
}
