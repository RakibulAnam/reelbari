import type { SceneTimeline } from "../../../remotion/schema";
import type { Layout } from "../../../remotion/stage/catalog";
import type { Action, ActorKey, Bind, LayKey, LightKey, Shot, ShotCue, Step, WearKey } from "../../../remotion/stage/types";
import { wornKindOf } from "../../../remotion/stage/worn";
import type { WorldSupport } from "../../../remotion/world/types";
import { pieceId } from "../../studio/brief";
import { before, nowOf } from "../play";
import { GROUND } from "../repair";
import type { Clock } from "../recut";
import type { Deed, Is, Mark, Rec, Rung, Told } from "../types";
import { beastAct, beastEnd } from "./beasts";
import { contestAct, contestEnd, contestOf } from "./contest";
import { feelsOf, moodKey, poseOf } from "./face";
import { handsAct, handsEnd, handsGoesOn, handsThings } from "./hands";
import type { Order } from "./index"; import { WOUND } from "./order";
import { blownOff, crewed, locate, move, movesAct, place1, support } from "./moves";
import { soundOf } from "./sound";
import { layFor } from "./lays"; import { lonely } from "../lonely";
import { carriedOnes, danceOn, holdX, isUp } from "./supports";
import { apart, BACK, half, HIGH, isMob, metres, middle, pieceAt, px, ROW, TOP, seatsOf, teamOf } from "./spots";
import { looksUnder } from "../rules"; import { HALTS, byTheEar, lying, strokes, vehicles, outToPush } from "./vehicles";
import { isBoat, worldOf, type Terrain } from "./world";

/** where a body is */
export const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
export type Loc = { /** at something in the wall: nobody stands before them */ wall?: boolean; /** stage row, when it is not the front one */ row?: number; kind: "floor" | "seat" | "high" | "hang" | "under" | "in" | "on" | "off" | "swim" | /** flying */ "air" | /** on a ladder, a rope, a trunk, under a limb */ "hold"; x: number; at: string; /** seat, piece, machine or person */ of?: string; /** hunched beside others under a piece */ huddle?: boolean; /** an animal on top of a thing: how high that is, metres */ up?: number; /** in its opening, not on it */ inside?: true };
export type Man = { who: string; loc: Loc; is: Is; face: 1 | -1; /** what goes on till something else is done: thumbs on a phone, a bowl held over the head */ act?: string };
/** what goes on from one scene to the next inside a place */
export type Memory = { set: number; men: Map<string, Man>; seats: Map<string, string>; home: Map<string, number>; /** more than four on the floor stand in two rows */ back: Set<string>; cars: Map<string, number>; crew: Map<string, string[]>; /** who has been in the picture here: the stage goes on showing them until it is told */ seen: Set<string>; tr: Terrain; side: Map<string, 1 | -1> };
const POCKET = /pocket|jacket|coat|bag\b/;
const PHONE = /(?<!micro|mega|gramo|head|ear)phone|mobile|tablet/;
/** the place in the second row that is farthest from those in front and from its own neighbours */
export function gapIn(front: readonly number[], row: readonly number[]): number { let best = 0, room = -1; for (let x = -1.4; x <= 1.41; x += 0.1) { const d = Math.min(9, ...front.map((y) => Math.abs(y - x) * 1.1), ...row.map((y) => Math.abs(y - x))); if (d > room + 0.01) { room = d; best = x; } } return best; }
export const groupOf = (w: string, rec: Rec) => rec.cast.find((c) => teamOf(c.id, rec)?.includes(w))?.id ?? w;

/** The writer of one shot: what the rows of moves.ts, hands.ts, vehicles.ts, contest.ts and world.ts write with. Seconds are seconds of the scene, x is metres across. */
export class Scene {
  rungs: Record<number, Rung> = {}; notes: string[] = [];
  /** the second of the change that is being staged */ soon = 0;
  keys: Record<string, ActorKey[]> = {}; steps: Step[] = []; acts: Action[] = []; binds: Bind[] = []; lays: LayKey[] = []; /** a cloth that lies over somebody from then on */ drapes: { t: number; thing: string; at: string; lift: number; who: string }[] = []; wears: WearKey[] = []; sups: WorldSupport[] = []; cues: ShotCue[] = []; fx: NonNullable<Shot["fx"]> = []; shakes: number[] = []; lights: LightKey[] = []; cars: WorldSupport[] = [];
  sec: number; a: Mark; b: Mark; L: Layout;
  constructor(public told: Told, public t: SceneTimeline, public o: Order, public C: Clock, public i: number, public set: number, public place: string, public mem: Memory, public low: boolean) { this.sec = C.sec(i); this.a = C.from(i); this.b = C.to(i); this.L = o.layouts[set]; }

  // ───────────── time ─────────────
  /** second of this scene; before it 0 or less, after it its end */
  at(m: Mark): number { const q = this.C.at(m); return q.scene < this.i ? -1 : q.scene > this.i ? this.sec + 1 : q.u * this.sec; }
  T(s: number) { return r4(Math.max(0, Math.min(0.995, s / this.sec))); }
  key(who: string, s: number, k: Omit<ActorKey, "t">) { const l = (this.keys[who] ??= []), t = this.T(s), same = l.find((x) => Math.abs(x.t - t) < 1e-4); if (same) Object.assign(same, k); else l.push({ t, ...k } as ActorKey); }
  step(who: string, s: number, d: number, x: Omit<Step, "t" | "d" | "who">) { this.steps.push({ t: this.T(s), d: r4(Math.max(0.01, Math.min(1 - this.T(s), d / this.sec))), who, ...x }); }
  sup(who: string, s: number, x: Partial<WorldSupport> & Pick<WorldSupport, "by" | "move">) { const t = this.T(s), k = this.sups.findIndex((q) => q.who === who && Math.abs(q.t - t) < 1e-4); if (k >= 0) this.sups.splice(k, 1); this.sups.push({ who, t, turn: { pitch: 0 }, ...x }); }

  // ───────────── places ─────────────
  /** how high the opening of a drawn piece is (the ring of a hoop, the rim of a bin), else most of the way up; px */
  mouth(id: string): number { const x = this.t.things?.find((q) => q.id === id || q.id === pieceId(id)), ring = x?.parts?.find((p) => p.shape === "ring"); return Math.round(Math.min(1400, (x?.height ?? 1) * 520 * (ring ? (100 - ring.y) / 100 : 0.75))); }
  who(id: string): string[] { return isMob(id, this.o.rec) ? [] : teamOf(id, this.o.rec) ?? [id]; }
  isOne(id: string | undefined): id is string { return !!id && this.o.rec.cast.some((c) => c.id === id); }
  x(who: string | undefined): number | undefined { if (!who) return undefined; const p = this.who(who)[0]; return this.mem.men.get(p)?.loc.x ?? this.mem.cars.get(who) ?? holdX(this, who) ?? middle(this.L, who) ?? (this.mem.tr.high?.ids.includes(who) ? 0.9 : undefined); }
  floor(x: number, sits: boolean, row = ROW): string { return `@${px(x, row)},${row}${sits ? ":g" : ""}`; }
  /** the seat somebody has, or the next free one of the piece; a neighbour's seat is left to them */
  seat(who: string, piece: string, kind: "sit" | "lie"): Loc | null {
    const p = pieceAt(this.L, piece); if (!p) return null; const l = seatsOf(this.L, p.id, kind), had = this.mem.seats.get(who), mine = l.find((s) => s.at === had) ?? l.find((s) => ![...this.mem.seats].some(([w, at]) => at === s.at && w !== who)); if (!mine) return null; this.mem.seats.set(who, mine.at); return { kind: "seat", x: mine.x, at: mine.at, of: p.id };
  }
  /** the last place asked for had nobody's room left */ tight = false;
  /** a free place on the floor near `want`, clear of everybody who stays where they are */
  free(who: string, want: number, pose: string, range: [number, number], others: string[], row = ROW, beside?: string): number {
    const taken = others.filter((w) => w !== who).flatMap((w) => { const m = this.mem.men.get(w); return m && (m.loc.kind === "hold" || isUp(m.loc) || m.loc.wall && row === ROW) ? /* (nobody stands before whoever is up on something) */ [{ x: m.loc.x, h: m.is.pose === "lie" ? 0.8 : 0.5 }] : m && m.loc.kind !== "off" && m.loc.kind !== "seat" && m.loc.kind !== "hang" && m.loc.kind !== "on" && (m.loc.kind !== "floor" || (m.loc.row ?? ROW) === row) ? [{ x: m.loc.x, h: half(m.is.pose) }] : []; }).concat(row === ROW ? [...this.mem.cars].filter(([id]) => !isBoat(id) && id !== beside && !this.crewed(id)).map(([, x]) => ({ x, h: 0.75 })) : []), h = half(pose), ok = (x: number) => x >= range[0] && x <= range[1] && taken.every((q) => Math.abs(q.x - x) >= q.h + h + 0.06);
    // (nor before a piece with something on it or in it that the story shows, as long as there is other room)
    if (row === ROW) { const show = this.L.placed.filter((p) => p.id !== (beside ? pieceId(beside) : "") && Object.values(this.told.lies).some((l) => l.some((q) => pieceId(q.v.of) === p.id && this.at(q.b) > 0 && this.at(q.a) <= this.sec))).map((p) => ({ x: /^(?:clay|retro3d)$/.test(this.t.template) ? metres(p.x + p.w / 2, BACK) * 1.25 : metres(p.x + p.w / 2, ROW), h: Math.min(0.42, (metres(p.x + p.w, BACK) - metres(p.x, BACK)) * 0.45) })), clear = (x: number) => ok(x) && show.every((q) => Math.abs(q.x - x) >= q.h + h * 0.6); if (show.length) for (let d = 0; d < 1.5; d += 0.06) { if (clear(want - d)) return want - d; if (clear(want + d)) return want + d; } }
    for (let d = 0; d < 2.6; d += 0.06) { if (ok(want - d)) return want - d; if (ok(want + d)) return want + d; } this.tight = true; return Math.max(range[0], Math.min(range[1], want));
  }
  /** where the back row cannot stand: a piece of furniture is there */
  solid(): number[] { return this.L.placed.filter((p) => p.kind !== "thing" && p.def.row === "back").map((p) => metres(p.x + p.w / 2, BACK)); }
  // ───────────── the builders' rows ─────────────
  locate(who: string, is: Is, from: Loc | undefined, others: string[], deed?: Deed): Loc { return locate(this, who, is, from, others, deed); }
  support(who: string, loc: Loc, is: Is, s: number) { support(this, who, loc, is, s); }
  place1(who: string, car: string) { return place1(this, who, car); }
  /** from here to there, the way the deed says */ move(who: string, is: Is, s: number, others: string[], deed?: Deed) { move(this, who, is, s, others, deed); }
  crewed(id: string) { return crewed(this, id); }
  lying(id: string) { return lying(this, id); }

  mood(who: string, s: number) { const m = this.mark(s), f = nowOf(feelsOf(this.told, groupOf(who, this.o.rec)), m); return f ? moodKey(f) : undefined; }
  /** the mark of a second: only good enough to ask for a mood */
  mark(s: number): Mark { let best = this.a; for (const d of this.told.deeds) if (this.at(d.at) >= 0 && this.at(d.at) <= s + 0.02) best = d.at; return s >= this.sec - 0.05 ? this.b : best; }
  pose(who: string, act?: string): string { const m = this.mem.men.get(who)!; if (m.loc.huddle) return poseOf("sit", act ?? m.act ?? "cower", true); return poseOf(/* (who stands in a boat stands) */ m.loc.kind === "in" && m.is.pose === "stand" && !!m.loc.of && isBoat(m.loc.of) && !this.told.deeds.some((d) => d.do === "row" && this.who(d.who).includes(who)) ? "stand" : m.loc.kind === "in" || m.loc.kind === "on" ? "sit" : /* (who clings to a moving roof lies flat on it) */ m.is.pose === "hang" && this.mem.tr.mount && m.loc.kind === "floor" ? "lie" : m.is.pose, act ?? m.act ?? "", /:g$/.test(m.loc.at)); }
  turn(who: string, to: string | undefined, s: number) { const m = this.mem.men.get(who), x = this.x(to); if (!m || x === undefined || m.loc.kind === "in" || Math.abs(x - m.loc.x) < 0.05) return; const f = x > m.loc.x ? 1 : -1; if (f !== m.face) { m.face = f; this.key(who, s, { face: f }); } }
  enter(who: string, loc: Loc, is: Is, face: 1 | -1) { const act = this.goesOn(who, this.a); this.mem.men.set(who, { who, loc, is, face, ...(act ? { act } : {}) }); if (loc.kind === "off") this.mem.side.delete(who); this.key(who, 0, { at: loc.at, face, pose: this.pose(who), ...this.mood(who, 0) } as ActorKey); this.support(who, loc, is, 0); }
  goesOn(who: string, m: Mark): string | undefined { const act = handsGoesOn(this, who, m); /* (a bird or a cat on the head holds on by itself) */ return act === "holdUp" && this.told.holds.some((q) => q.v.at === "head" && this.who(q.v.who).includes(who) && !before(m, q.a) && this.alive(q.v.thing)) ? undefined : act; }

  make(): Shot {
    const { told } = this, rec = this.o.rec, sc = this.t.scenes[this.i], same = this.mem.set === this.set && this.mem.men.size > 0; this.mem.set = this.set;
    // ── the states of this scene, each at its second
    type Ev = { who: string; s: number; is: Is; deed?: Told["deeds"][number] };
    const open: { who: string; is: Is }[] = [], evs: Ev[] = [];
    for (const c of rec.cast) for (const who of this.who(c.id)) {
      const l = told.is[c.id] ?? [], here = (p: string) => p === this.place; let first: Is | undefined;
      for (const s of l) { const u = this.at(s.a), e = this.at(s.b); if (e <= 0 && !(s === l[l.length - 1])) continue; const v: Is = here(s.v.place) ? { pose: s.v.pose, rel: s.v.rel, of: s.v.of, ...(s.v.far ? { far: true as const } : {}) } : { pose: "gone" }; if (u <= 0.02 || !before(this.a, s.a)) first = v; else if (u <= this.sec) { /* (whoever leaves sets off at the word, and is gone at the end of the sentence) */ const goes = v.pose === "gone" && s.a.k === 1 ? told.deeds.filter((d) => d.at.s === s.a.s && (d.who === c.id && d.end?.pose === "gone" || !!d.then && (d.then[c.id] as Is | undefined)?.pose === "gone") && this.C.at(d.at).scene === this.i).pop() : undefined; if (goes) { evs.push({ who, s: this.at(goes.at), is: v, deed: goes }); continue; } const deed = told.deeds.find((d) => d.at.s === s.a.s && Math.abs(d.at.k - s.a.k) < 1e-6 && (d.who === c.id || d.to === c.id || !!d.then && c.id in d.then)); evs.push({ who, s: u, is: v, ...(deed ? { deed } : {}) }); } }
      if (first) open.push({ who, is: first });
    }
    // a leap is on the way to somewhere: only a jump that ends the scene in the air is a hop
    const real = evs.filter((e) => e.is.pose !== "fly" || !evs.some((q) => q.who === e.who && q !== e && q.s > e.s && q.s < e.s + 2.5)).map((e) => { if (e.is.pose !== "fly") { const f = evs.find((q) => q.who === e.who && q.is.pose === "fly" && q.s < e.s && e.s < q.s + 2.5); return f && f.deed?.do === "jump" && (e.is.pose === "stand" || e.is.pose === "hang") ? { ...e, s: f.s, deed: f.deed } : e; } return e; });
    // (an arrival no word speaks of, made because nobody said where they were: they are there when the place opens, and nobody waits for them)
    if (!same) for (const p of open) { const e = real.find((q) => q.who === p.who), d = e?.deed; const up = real.find((q) => q.who === p.who && /^(?:ride|sit)$/.test(q.is.pose) && this.mem.cars.has(q.is.of ?? "") && HALTS.test(q.deed?.how ?? "")); if (up && /^(?:gone|stand)$/.test(p.is.pose) && !p.is.of) { p.is = up.is; for (const q of real.filter((x) => x.who === p.who && x.s <= up.s)) real.splice(real.indexOf(q), 1); } else if (p.is.pose === "gone" && e && d?.made && d.do === "come" && e.s < 1.6 && e.is.pose !== "gone" && !told.deeds.some((q) => q !== d && q.at.s === d.at.s && q.who === d.who && /^(?:go|run|come|crawl|ride|follow|jump|other)$/.test(q.do))) { p.is = e.is; real.splice(real.indexOf(e), 1); } }
    // (who does something in this sentence is there to do it, whatever the record says of them before and after: in at the side for it, and off again if they are gone then)
    for (const p of open) if (p.is.pose === "gone") for (const d of told.deeds) { const s = this.at(d.at); if (this.C.at(d.at).scene !== this.i || !this.who(d.who).includes(p.who) || s > this.sec - 0.4 || /^(?:run|come|leave|takeoff|jump|call|say|sing|other|think)$/.test(d.do) && !(d.do === "other" && this.alive(p.who)) || evs.some((e) => e.who === p.who && e.s < s + 0.6 && e.is.pose !== "gone") || this.mem.cars.has(p.who)) continue; real.push({ who: p.who, s: Math.max(0.05, s - 0.9), is: { pose: "stand" }, deed: d }); /* (and off again after the last thing they do here) */ const z = Math.max(s, ...told.deeds.filter((q) => this.C.at(q.at).scene === this.i && this.who(q.who).includes(p.who)).map((q) => this.at(q.at))); if (z + 2.4 < this.sec && !evs.some((e) => e.who === p.who && e.s > s)) real.push({ who: p.who, s: z + 1.2, is: { pose: "gone" }, deed: d }); break; }
    // (whoever runs or walks at the very beginning of a place comes into the picture doing it)
    if (!same) for (const p of open) { const d = told.deeds.find((q) => this.C.at(q.at).scene === this.i && this.who(q.who).includes(p.who)); if (d && !d.made && /^(?:run|follow|come|go)$/.test(d.do) && p.is.pose === "stand" && !real.some((e) => e.who === p.who && e.s < this.at(d.at) + 0.1)) { real.push({ who: p.who, s: Math.max(0.05, this.at(d.at) - 0.9), is: p.is, deed: d }); p.is = { pose: "gone" }; this.mem.side.set(p.who, -1); } }
    // ── who is where when it begins: first those with a fixed place, then those beside them
    for (const { who } of open) if (!same) this.mem.men.delete(who);
    // (somebody who comes in this scene is not in the picture before)
    const rank = (i: Is) => (i.pose === "gone" ? 0 : i.of && !this.isOne(i.of) ? 1 : !i.of ? 2 : 3), all = open.sort((p, q) => rank(p.is) - rank(q.is));
    for (const { who, is } of all) { const m = this.mem.men.get(who), stay = m && m.is.pose === is.pose && m.is.rel === is.rel && m.is.of === is.of && m.loc.kind !== "off"; const i0: Is = is, loc = stay ? m.loc : this.locate(who, i0, m?.loc.kind === "off" ? undefined : m?.loc, all.map((q) => q.who)); this.mem.men.set(who, { who, loc, is: i0, face: m?.face ?? 1 }); }
    const on = () => [...this.mem.men.values()].filter((m) => m.loc.kind !== "off").map((m) => m.who), say = !sc.narrated && sc.speaker ? sc.speaker : null;
    const near = (w: string) => { const me = this.mem.men.get(w)!; if (say && say !== w && this.mem.men.get(say)?.loc.kind !== "off") return say; return on().filter((x) => x !== w).sort((p, q) => Math.abs(this.mem.men.get(p)!.loc.x - me.loc.x) - Math.abs(this.mem.men.get(q)!.loc.x - me.loc.x))[0]; };
    if (!same) for (const row of [ROW, BACK]) { const loose = [...this.mem.men.values()].filter((m) => m.loc.kind === "floor" && (m.loc.row ?? ROW) === row), x = apart(loose.map((m) => ({ who: m.who, x: m.loc.x, half: half(m.is.pose) })), [-1.3, 1.3]); for (const m of loose) { m.loc.x = x.get(m.who)!; m.loc.at = this.floor(m.loc.x, m.is.pose === "sit", row); } }
    if (!same) { const rear: number[] = [], fore = [...this.mem.men.values()].filter((m) => m.loc.kind === "seat" || m.loc.kind === "floor" && (m.loc.row ?? ROW) === ROW).map((m) => m.loc.x); for (const m of this.mem.men.values()) if (m.loc.kind === "floor" && m.loc.row === BACK && !m.loc.wall) { m.loc.x = gapIn([...fore, ...this.solid()], rear); rear.push(m.loc.x); m.loc.at = this.floor(m.loc.x, m.is.pose === "sit", BACK); } }
    for (const { who } of all) { const m = this.mem.men.get(who)!, comes = real.some((e) => e.who === who); if (m.loc.kind === "off") { if (comes || this.mem.seen.has(who)) this.enter(who, { ...m.loc }, m.is, m.loc.x > 0 ? -1 : 1); continue; } this.mem.seen.add(who); const o = near(who), x = this.x(o); this.enter(who, m.loc, m.is, x === undefined || same ? m.face : x > m.loc.x ? 1 : -1); }
    if (same) for (const w of on()) this.turn(w, near(w), 0);
    // ── deeds and changes in the order they happen
    const deeds = told.deeds.filter((d) => this.C.at(d.at).scene === this.i), line = [...real.map((e) => ({ s: e.s, e, d: undefined as Told["deeds"][number] | undefined })), ...deeds.map((d) => ({ s: this.at(d.at), e: undefined as Ev | undefined, d }))].sort((p, q) => p.s - q.s || (p.e ? -1 : 1));
    vehicles(this, deeds); contestOf(this, deeds);
    for (const { s, e, d } of line) { if (e) this.move(e.who, e.is, Math.max(0.05, s), on(), e.deed); else if (d) { const w = this.C.word(d.at); this.cues.push({ t: this.T(s), ...(w ?? {}), s: d.at.s, deed: d.n }); const low = this.low || !!this.o.lowDeeds?.has(d.n); this.rungs[d.n] = low ? "d" : "c"; if (!low || /* (an animal that is here for this deed alone does it, or is not seen at all) */ this.who(d.who).every((w) => this.alive(w) && this.mem.men.get(w)?.is.pose === "gone")) for (const who of this.who(d.who)) try { this.act(who, d, s); } catch (e) { /* (a broken row costs its own deed: what is true after it is staged all the same) */ this.rungs[d.n] = "d"; this.notes.push(`${who} ${d.do}: ${e instanceof Error ? e.message : e}`); } else if (d.do === "laugh" || d.do === "cry") for (const who of this.who(d.who)) this.key(who, s, { pose: this.pose(who, d.do) }); } }
    for (const who of Object.keys(this.keys)) for (const f of feelsOf(told, groupOf(who, rec))) { const s = this.at(f.a); if (s > 0.02 && s < this.sec) this.key(who, s, moodKey(f.v)); }
    this.things(); blownOff(this); beastEnd(this); strokes(this); outToPush(this); carriedOnes(this); handsEnd(this, say); byTheEar(this); lonely(this); const shot = this.shot(say), full = { ...shot, ...soundOf(this, shot) }; const end = { ...full, ...contestEnd(this, full) } as Shot;
    // (the field brings its own goal: the one the story names does not lie about on the floor as well)
    const goals = new Set((end.world?.arena?.uprights ?? []).map((u) => u.what as string)); return goals.size && end.lays?.length ? { ...end, lays: end.lays.filter((l) => !l.thing.split(/[-_ ]/).some((w) => goals.has(w))) } : end;
  }

  // ───────────── deeds (STORY 5.4) ─────────────
  act(who: string, d: Told["deeds"][number], s: number) {
    if (contestAct(this, who, d, s) || beastAct(this, who, d, s) || movesAct(this, who, d, s) || handsAct(this, who, d, s)) return; const m = this.mem.men.get(who); if (!m || m.loc.kind === "off" && !["come"].includes(d.do)) return; const { sec } = this, to = d.to && this.isOne(d.to) ? this.who(d.to)[0] : undefined, thing = this.drawn(d.with) ?? (to ? undefined : this.drawn(d.to)), until = Math.min(sec, s + 2.4), pose = (act: string, end = until) => { this.key(who, s, { pose: this.pose(who, act) }); if (end < sec - 0.3) this.key(who, end, { pose: this.pose(who) }); };
    const full = () => { this.rungs[d.n] = "a"; }, pre = Math.max(0, s - 0.35); if (d.to && d.do !== "leave") this.turn(who, d.to, Math.max(0, s - 0.3));
    switch (d.do) {
      case "play": case "call": if (/phone|mobile|tablet/.test(d.with ?? "")) { m.act = "phone"; this.key(who, s, { pose: this.pose(who) }); } return full();
      case "hide": pose("hide", sec); return full();
      case "shout": if (m.loc.kind !== "hang" && to) this.turn(who, to, s); return full();
      case "look": { const x = this.x(d.to); if (x !== undefined) { this.step(who, s, 1.2, { do: "look", target: to ?? pieceId(d.to!) }); } return full(); }
      case "search": if (looksUnder(d.how) && d.to) { this.step(who, s + 0.2, Math.min(2, sec - s - 0.2), { do: "lean", amount: this.x(d.to) === undefined ? 0.4 : 1 }); this.step(who, s + 0.2, Math.min(2, sec - s - 0.2), { do: "look", target: d.to }); return full(); } else { const l: [number, number][] = [[m.face * 150, -60], [m.face * -130, -40], [m.face * 60, -150]]; l.forEach((p, k) => { const a = s + k * 0.85; if (a < sec - 0.4) this.step(who, a, 0.7, { do: "reach", part: k % 2 ? "grasper2" : "grasper", path: [p] }); }); this.key(who, s, { look: [m.face, 1] }); if (s + 1 < sec) this.key(who, s + 1, { look: [-m.face, 1] }); return full(); }
      case "turn": { if (!d.to || this.x(d.to) === undefined) { const o = [...this.mem.men.values()].find((q) => q.who !== who && q.loc.kind !== "off"); if (o) this.turn(who, o.who, s); } return full(); }
      case "reach": case "catch": if (to) { this.step(who, pre, d.do === "catch" ? 1.4 : 1.2, { do: d.do === "catch" ? "grip" : "reach", part: "grasper", target: `${to}.hand` }); return full(); } if (thing) this.step(who, pre, 0.6, { do: "reach", part: "grasper", target: thing }); return;
      case "hold": case "carry": if (d.part === "head" && thing) { m.act = "holdUp"; this.key(who, s, { pose: this.pose(who) }); return full(); } return;
      case "pull": case "lift": case "push": if (!to) { /* (who leans on a car already pushes it) */ if (d.to && !this.steps.some((q) => q.who === who && q.do === "push" && q.target === "ahead" && q.t <= this.T(s) + 1e-3)) this.step(who, pre, 1, { do: d.do === "push" ? "push" : "pull", part: "graspers", target: thing ?? pieceId(d.to) }); return; }
        if (this.mem.men.get(to)?.loc.kind === "on") { const g = this.who(d.who); const had = this.binds.find((q) => q.kind === "carry_person" && q.on === to && Math.abs(q.t - this.T(s)) < 0.15); /* (two who lift one lift together) */ if (had) { had.who = [...new Set([...(had.who ?? []), ...g])].slice(0, 3); had.grapple = "shoulder_ride"; } else if (g[0] === who) this.binds.push({ kind: "carry_person", who: g, on: to, t: this.T(s), d: /* (past the end: nobody is set down in the last picture) */ r4(1.4 - this.T(s)), grapple: g.length > 1 || d.part === "back" || /shoulder/.test(`${d.how}`) ? "shoulder_ride" : /* (who rides on somebody is on the back) */ this.mem.men.get(to)?.is.pose === "ride" ? "piggyback" : "cradle_carry" }); return full(); }
        this.step(who, Math.max(0, s - 0.5), 1.1, { do: "grip", part: "graspers", target: `${to}.hand` }); this.step(who, s, 0.9, { do: "pull", part: "graspers", target: `${to}.hand` }); return full();
      case "throw": case "shoot": case "kick": if (thing) { const at = d.to && d.to !== d.with ? to ?? (pieceAt(this.L, d.to) || this.drawn(d.to) || this.mem.cars.has(d.to) ? pieceId(d.to) : /* (into a river, up into the sky: away from them) */ "off") : "off", goal = !to && at !== "off" ? pieceAt(this.L, d.to!) : undefined;
        // what it is thrown at stands on, unless the story has it fall: the thing gets there, stays a moment, and comes down when the words say so (or soon)
        if (goal && !this.told.deeds.some((q) => q.who === d.to && /^(?:fall|break|drop)$/.test(q.do))) { const land = s + 0.45, down = this.told.deeds.find((q) => q.who === d.with && q.do === "drop" && this.at(q.at) > land), e = down ? this.at(down.at) : land + 0.5; this.acts.push({ t: this.T(s), kind: d.do === "kick" ? "kick" : "throw", who, thing, to: at, result: "miss" }); const up = d.do === "kick" ? 60 : this.mouth(d.to!), spot = `@${Math.round(goal.x + goal.w / 2)},${ROW}`, put = (q: number, lift: number) => { if (q < sec) this.lays.push({ t: this.T(q), thing, at: spot, ...(lift > 0 ? { lift: Math.round(lift) } : {}) }); }; put(land, up); /* (it falls: a frame at a time, faster and faster) */ for (let k = 1; k <= 12; k++) put(e + k / 30, up * (1 - (k / 12) ** 2)); return full(); }
        this.acts.push({ t: this.T(s), kind: d.do === "kick" ? "kick" : "throw", who, thing, to: at, result: to ? "catch" : "hit" }); return full(); } return;
      case "drop": if (thing && who !== d.with) { this.acts.push({ t: this.T(s), kind: "drop", who, thing }); return full(); } return;
      case "hit": if (d.to) { this.acts.push({ t: this.T(s), kind: "hit", who, to: to ?? pieceId(d.to) }); return full(); } return;
      case "go": case "run": case "crawl": case "swim": case "follow": if (!evAt(this.keys[who], this.T(s)) && m.loc.kind === "floor") { const way = m.loc.x > 0.35 ? -1 : m.loc.x < -0.35 ? 1 : m.face, x = this.free(who, m.loc.x + way * 1.1, m.is.pose, [-1.3, 1.3], [...this.mem.men.keys()]); m.loc = { kind: "floor", x, at: this.floor(x, false) }; m.face = way as 1 | -1; this.key(who, s, { at: m.loc.at, face: m.face, pose: this.pose(who), ...(d.do === "run" ? { by: "run" } : { walk: true }) } as ActorKey); if (m.act === "holdUp") this.step(who, s, Math.min(sec - s, 3), { do: "reach", part: "graspers", path: [[20, -200]] }); } return full();
      case "jump": if (!evAt(this.keys[who], this.T(s))) this.step(who, s, 0.7, { do: "jump" }); return full();
      case "dance": danceOn(this, who, s); return full();
      case "slip": this.key(who, s, { mood: "shock", emote: "sweat" }); return full();
      case "bend": this.step(who, s, 0.7, { do: "lean", amount: 0.4 }); return full();
      /* (these are states: move() has staged them) */ case "come": case "leave": case "climb": case "fall": case "ride": case "row": case "drive": case "sit": case "stand": case "lie": case "kneel": return full();
      default: return;
    }
  }
  /** the id a thing is drawn by, if the reel has a drawing of it */
  drawn(id: string | undefined): string | undefined { return id && PHONE.test(id) ? "phone" : id && !this.mem.cars.has(id) ? this.t.things?.find((x) => x.id === id || pieceId(x.id) === pieceId(id))?.id : undefined; }

  // ───────────── things ─────────────
  things() {
    if (handsThings(this)) return;
    const { told } = this, rec = this.o.rec, ids = new Set([...told.holds.map((h) => h.v.thing), ...Object.keys(told.lies)]);
    /* (what others lie on or in comes first) */ const under = new Set(Object.values(told.lies).flat().map((l) => l.v.of));
    for (const id of [...ids].sort((a, b) => Number(under.has(b)) - Number(under.has(a)))) {
      if (this.mem.cars.has(id) || GROUND.test(id) || HIGH.test(id)) continue; const thing = this.drawn(id), kind = wornKindOf(id.replace(/-/g, " ")) ?? (/* (a cloth on a head is wound round it) */ /(?:^|-)(?:lungi|sari|saree|towel|cloth|shawl|handkerchief|napkin|shirt)$/.test(id) && told.holds.some((h) => h.v.thing === id && h.v.at === "head") ? "scarf" as const : undefined);
      const spans = [...told.holds.filter((h) => h.v.thing === id).map((h) => ({ a: h.a, b: h.b, hold: h.v, lie: undefined as { rel: string; of: string } | undefined })), ...(told.lies[id] ?? []).map((l) => ({ a: l.a, b: l.b, hold: undefined as Told["holds"][number]["v"] | undefined, lie: l.v as { rel: string; of: string } }))].map((q) => ({ ...q, s: this.at(q.a), e: this.at(q.b) })).filter((q) => (q.e > 0 || q.e < 0 && q.b.s === rec.sentences.length) && q.s <= this.sec).sort((p, q) => p.s - q.s);
      if (WOUND.test(id) && !thing) for (const q of spans) { const who = q.hold && this.who(q.hold.who)[0], on = `${rec.things[id]} ${rec.cast.find((c) => c.id === q.hold?.who)?.what ?? ""}`; if (who && this.keys[who]) this.key(who, Math.max(0, q.s), { state: `bandaged:${/knee|leg|foot|ankle|shin/.test(on) ? "leg" : /arm|elbow|wrist|shoulder/.test(on) ? "arm" : /hand|finger/.test(on) ? "hand" : "head"}` } as never); }
      let holder: string | undefined, lay = false;
      if (thing && this.alive(id)) { this.animal(thing, spans); continue; }
      for (const q of spans) {
        if (q.lie && this.mem.cars.has(q.lie.of)) { const driver = Object.entries(told.is).find(([, l]) => l.some((x) => x.v.of === q.lie!.of && this.at(x.b) > 0 && this.at(x.a) <= this.sec))?.[0]; if (driver && /^(?:on|in)$/.test(q.lie.rel) && !told.deeds.some((d) => d.who === id)) q.hold = { thing: id, who: driver, at: "hand" }; }
        // (what goes into a pocket is seen in the hand that puts it there)
        const putter = q.lie && POCKET.test(q.lie.of) ? told.deeds.find((d) => d.with === id && d.at.s === q.a.s)?.who : undefined; if (putter) q.hold = { thing: id, who: putter, at: "hand" }; else if (q.hold?.at === "pocket" && q.s > 0.02 && before(this.a, q.a)) q.hold = { ...q.hold, at: "hand" };
        const s = q.s <= 0.02 || !before(this.a, q.a) ? 0 : q.s, given = this.acts.find((x) => x.thing === thing && Math.abs(x.t - this.T(s)) < 0.01);
        if (q.hold) {
          const who = this.who(q.hold.who)[0], here = who && this.mem.men.get(who); if (kind && /^(?:head|eyes|neck|back|foot)$/.test(q.hold.at)) { if (here && thing && this.lays.some((l) => l.thing === thing && l.at)) this.lays.push({ t: this.T(s), thing, at: null }); /* (on them now, so in no hand or beak) */ if (here && thing && this.keys[who]?.filter((k) => k.hold !== undefined && k.t <= this.T(s)).at(-1)?.hold === thing) this.key(who, s, { hold: null as never }); if (here) this.wears.push({ t: this.T(s), who, kind, on: true, ...(q.hold.at === "head" ? { slot: "crown" as const } : {}), /* (not drawn on its own, its name still says what it is) */ thing: thing ?? pieceId(id) }); continue; }
          if (thing && here && q.hold.at === "mouth" && !this.alive(who) && this.keys[who]) { if (holder) this.key(holder, s, { hold: null as never }); holder = undefined; this.lays.push({ t: this.T(s), thing, at: `${who}.mouth`, /* (a long thing is held across, between the teeth) */ ...(/(?:^|-)(?:torch|flashlight|pencil|pens?|rose|flower|stick|knife|rope|brush|candle|whistle|bone|key|needle|pipe)$/.test(q.hold.thing) ? { turn: 90 } : {}) }); lay = true; continue; }
          if (thing && here && q.hold.at === "wrist" && this.keys[who]) { if (holder) this.key(holder, s, { hold: null as never }); holder = undefined; this.lays.push({ t: this.T(s), thing, at: `${who}.arm` }); lay = true; continue; }
          if (lay && thing) { this.lays.push({ t: this.T(s), thing, at: null }); lay = false; } if (holder && holder !== who && !given) this.key(holder, s, { hold: null as never }); holder = undefined;
          if (!thing || !here || !this.keys[who] || q.hold.at === "pocket" || q.hold.at === "back" || q.hold.at === "foot") continue; holder = who; if (!given) this.key(who, s, { hold: thing });
        } else if (q.lie && thing) { const l0 = layFor(this, thing, q.lie.rel, q.lie.of); /* (what was worn and lies there now has come off) */ const wore = this.wears.filter((x) => x.thing === thing && x.on !== false).pop(); if (wore && s > 0.02) this.wears.push({ ...wore, t: this.T(s), on: false });
          if (holder) { if (!given) this.key(holder, s, { hold: null as never }); holder = undefined; } const place = rec.places.find((p) => p.has.includes(id) || p.has.includes(q.lie!.of))?.id ?? /* (a thing no place names is where the story first touches it, not where the reel begins) */ rec.beats.find((b) => b.s >= q.a.s && b.s <= q.b.s && b.deeds.some((d) => [d.who, d.to, d.with].includes(id)))?.place ?? rec.beats.find((b) => b.s === q.a.s)?.place; if (place !== this.place || given && given.kind !== "give" && given.to !== undefined) continue;
          const of = q.lie.of, man = this.isOne(of) ? this.mem.men.get(of) : undefined, hi = !!this.mem.tr.high && (this.mem.tr.high.ids.includes(of) || HIGH.test(of)) || man?.loc.kind === "high"; if (pieceAt(this.L, of)?.id === pieceId(id) || !l0 && !hi) continue;
          this.lays.push({ t: this.T(s), ...(hi ? { thing, at: `@${px(man ? man.loc.x + (man.loc.x > 0.9 ? -0.34 : 0.34) : 1.5, TOP)},${TOP}`, lift: Math.round(this.mem.tr.high!.h * 357) } : l0!) }); lay = true;
        }
      }
    }
  }

  alive(id: string): boolean { const x = this.t.things?.find((q) => q.id === id || pieceId(q.id) === pieceId(id)); return !!x?.creature || !!x?.recipe || !!this.o.rec.cast.find((c) => c.id === id && c.living); }
  /** an animal stands where it lies or sits, and is in the arms of whoever has it: in a jacket nobody would see it */
  animal(id: string, spans: { s: number; e: number; hold?: Told["holds"][number]["v"]; lie?: { rel: string; of: string } }[]) {
    for (const q of spans) {
      const s = Math.max(0, q.s), who = q.hold ? this.who(q.hold.who)[0] : undefined; if (who) { if (this.mem.men.get(who) && this.keys[who]) { /* (on a head, a shoulder, an arm it sits by itself) */ const on = /^(?:head|shoulders?|arm|back)$/.exec(q.hold!.at)?.[0].replace(/s$/, ""); if (on) this.lays.push({ t: this.T(s), thing: id, at: `${who}.${on}` }); else { if (this.lays.some((l) => l.thing === id)) this.lays.push({ t: this.T(s), thing: id, at: null }); this.key(who, s, { hold: id }); } if (this.keys[id]) this.key(id, s, { at: "offRight", by: "cut" } as never); } continue; }
      const of = q.lie!.of, hi = this.mem.tr.high?.ids.includes(of) || !!this.mem.tr.high && /chimney/.test(of), man = this.isOne(of) ? this.mem.men.get(of) : undefined, x = man ? man.loc.x + 0.5 : hi ? 1.25 : middle(this.L, of) ?? 0.9; const top = q.lie && /^(?:on|in)$/.test(q.lie.rel) && !hi ? `${pieceAt(this.L, of)?.id}.top` : ""; this.key(id, s, { at: this.L.spots[top] ? top : this.floor(x, false, hi ? TOP - 40 : ROW), pose: /^(?:on|in|under)$/.test(q.lie!.rel) && of !== "ground" && !hi ? "lie" : "stand", face: -1 } as ActorKey); if (hi) this.sup(id, s, { by: "feet", on: "farroof", move: "still" });
    }
  }

  shot(say: string | null): Shot {
    for (const l of Object.values(this.keys)) l.sort((a, b) => a.t - b.t); const world = worldOf(this), by = <T extends { t: number }>(l: T[]) => l.sort((a, b) => a.t - b.t), some = <T,>(k: string, l: T[]) => (l.length ? { [k]: l } : {});
    for (const x of this.told.world) if ((x.v.what === "dark") && x.v.place === this.place) { const a = this.at(x.a), b = this.at(x.b); if (a <= this.sec && b > 0) { this.lights.push({ t: this.T(a), on: false }); if (b < this.sec) this.lights.push({ t: this.T(b), on: true }); } }
    return { set: this.set, cam: [{ t: 0, size: "wide" }], say, actors: this.keys, ...some("steps", by(this.steps).slice(0, 48)), ...some("actions", by(this.acts)), ...some("binds", this.binds), ...some("lays", by(this.lays)), ...some("wears", by(this.wears)), ...some("fx", this.fx), ...some("shakes", this.shakes), ...some("lights", by(this.lights)), ...some("cues", by(this.cues)), ...(world ? { world } : {}) } as Shot;
  }
}
export const evAt = (l: ActorKey[] | undefined, t: number) => (l ?? []).some((k) => Math.abs(k.t - t) < 0.003 && (k as { by?: string }).by);
