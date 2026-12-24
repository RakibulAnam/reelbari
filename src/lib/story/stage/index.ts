import type { SceneTimeline } from "../../../remotion/schema";
import type { Layout } from "../../../remotion/stage/catalog";
import type { Action, ActorKey, Bind, LayKey, LightKey, Shot, ShotCue, Staging, Step, WearKey } from "../../../remotion/stage/types";
import { wornKindOf } from "../../../remotion/stage/worn";
import type { WorldBlock, WorldSupport } from "../../../remotion/world/types";
import { pieceId } from "../../studio/brief";
import { before, nowOf } from "../play";
import { GROUND } from "../repair";
import { clockOf, type Clock } from "../recut";
import type { Deed, Is, Mark, Rec, Rung, Told } from "../types";
import { MOOD, poseOf } from "./face";
import { apart, BACK, half, HIGH, homes, isMob, metres, middle, pieceAt, px, ROW, TOP, seatsOf, teamOf, words } from "./spots";
import { deepOf, groundOf, isBoat, machineWords, terrainOf, type Terrain } from "./world";

export type Compiled = { staging: Staging; /** by number of the deed */ rungs: Record<number, Rung>; notes: string[] };
/** a set of the reel: a place at an hour */
export type SetAt = { place: string; time?: string };
export type Order = { rec: Rec; /** one per set of t.staging, same order */ sets: readonly SetAt[]; layouts: readonly Layout[]; /** scenes to be staged one rung lower: states only */ low?: ReadonlySet<number> };

/** which sets the reel needs, and in which each scene plays */
export function setsOf(told: Told, rec: Rec, t: SceneTimeline): { sets: SetAt[]; of: number[] } {
  const C = clockOf(t, rec), sets: SetAt[] = [], of = t.scenes.map((_, i) => { const m = C.from(i), place = rec.beats.filter((b) => b.s <= m.s).pop()?.place ?? rec.places[0].id, time = nowOf(told.time, m), k = sets.findIndex((s) => s.place === place && s.time === time); return k >= 0 ? k : sets.push({ place, ...(time ? { time } : {}) }) - 1; });
  return { sets, of };
}

/** where a body is */
type Loc = { /** stage row, when it is not the front one */ row?: number; kind: "floor" | "seat" | "high" | "hang" | "under" | "in" | "on" | "off" | "swim"; x: number; at: string; /** seat, piece, machine or person */ of?: string };
type Man = { who: string; loc: Loc; is: Is; face: 1 | -1; /** what goes on till something else is done: thumbs on a phone, a bowl held over the head */ act?: string };
/** what goes on from one scene to the next inside a place */
type Memory = { set: number; men: Map<string, Man>; seats: Map<string, string>; home: Map<string, number>; /** more than four on the floor stand in two rows */ back: Set<string>; cars: Map<string, number>; crew: Map<string, string[]>; /** who has been in the picture here: the stage goes on showing them until it is told */ seen: Set<string>; tr: Terrain; side: Map<string, 1 | -1> };
const POCKET = /pocket|jacket|coat|bag\b/;
const PHONE = /phone|mobile|tablet/;
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

/** The only writer of people, hands, holds, supports and deeds (STORY 5). Reads no words. A scene that cannot be staged is staged as its states. */
export function compile(told: Told, t: SceneTimeline, o: Order): Compiled {
  const { rec } = o, C = clockOf(t, rec), { of } = setsOf(told, rec, t), rungs: Record<number, Rung> = {}, notes: string[] = [], shots: Shot[] = [], places = new Map<string, Memory>();
  t.scenes.forEach((_, i) => {
    const place = o.sets[of[i]]?.place ?? rec.places[0].id, had = places.get(place) ?? fresh(told, rec, place, of[i]), keep = (m: Memory): Memory => ({ ...m, men: new Map([...m.men].map(([w, x]) => [w, { ...x }])), seats: new Map(m.seats), cars: new Map(m.cars), crew: new Map([...m.crew].map(([k, v]) => [k, [...v]])), side: new Map(m.side), seen: new Set(m.seen) });
    const go = (low: boolean) => { const mem = keep(had), one = new Scene(told, t, o, C, i, of[i], place, mem, low), shot = one.make(); places.set(place, mem); Object.assign(rungs, one.rungs); return shot; };
    const low = !!o.low?.has(i); try { shots.push(go(low)); } catch (e) { notes.push(`scene ${i + 1}: staged as it ends (${e instanceof Error ? e.message : e})`); try { shots.push(go(true)); } catch { shots.push({ set: of[i], cam: [{ t: 0, size: "wide" }], actors: {}, say: t.scenes[i].narrated ? null : t.scenes[i].speaker } as Shot); } }
  });
  return { staging: { ...(t.staging as Staging), shots }, rungs, notes };
}

function fresh(told: Told, rec: Rec, place: string, set: number): Memory {
  const tr = terrainOf(told, place, rec.places.find((p) => p.id === place)?.has ?? []), who = rec.cast.flatMap((c) => (isMob(c.id, rec) ? [] : teamOf(c.id, rec) ?? [c.id])), here = who.filter((w) => (told.is[w] ?? told.is[groupOf(w, rec)] ?? []).some((s) => s.v.place === place && s.v.pose !== "gone"));
  const loose = here.filter((w) => (told.is[w] ?? told.is[groupOf(w, rec)]).some((s) => s.v.place === place && !/^(?:gone|hang|ride|fly)$/.test(s.v.pose)));
  const busy = (w: string) => told.deeds.filter((d) => d.who === w || d.to === w).length * 2 + (w === groupOf(w, rec) ? 1 : 0) + rec.sentences.filter((s) => s.says === w).length * 3, sits = (w: string) => (told.is[w] ?? []).some((s) => s.v.place === place && /sit|lie/.test(s.v.pose) && !!s.v.of), feet = loose.filter((w) => !sits(w)).sort((a, b) => busy(b) - busy(a)), front = feet.slice(0, feet.length > 4 ? 3 : 4), back = feet.slice(front.length);
  const fore = homes(told, place, [...loose.filter(sits), ...front], tr.vehicles.some((v) => !isBoat(v)) ? [-1.2, 0.1] : undefined);
  // the second row looks through the gaps of the first
  const rear = new Map<string, number>(); for (const w of back) rear.set(w, gapIn([...fore.values()], [...rear.values()]));
  return { set, men: new Map(), seats: new Map(), back: new Set(back), home: new Map([...rear, ...fore]), cars: new Map(tr.vehicles.map((v, k) => [v, isBoat(v) ? (tr.high ? -0.78 : 0) : 0.62 - k * 1.2])), crew: new Map(), seen: new Set(), tr, side: new Map() };
}
/** the place in the second row that is farthest from those in front and from its own neighbours */
function gapIn(front: readonly number[], row: readonly number[]): number { let best = 0, room = -1; for (let x = -1.4; x <= 1.41; x += 0.1) { const d = Math.min(9, ...front.map((y) => Math.abs(y - x) * 1.1), ...row.map((y) => Math.abs(y - x))); if (d > room + 0.01) { room = d; best = x; } } return best; }
const groupOf = (w: string, rec: Rec) => rec.cast.find((c) => teamOf(c.id, rec)?.includes(w))?.id ?? w;

class Scene {
  rungs: Record<number, Rung> = {};
  /** the second of the change that is being staged */ private soon = 0;
  private keys: Record<string, ActorKey[]> = {}; private steps: Step[] = []; private acts: Action[] = []; private binds: Bind[] = []; private lays: LayKey[] = []; private wears: WearKey[] = []; private sups: WorldSupport[] = []; private cues: ShotCue[] = []; private fx: NonNullable<Shot["fx"]> = []; private shakes: number[] = []; private lights: LightKey[] = []; private cars: WorldSupport[] = [];
  private sec: number; private a: Mark; private b: Mark; private L: Layout;
  constructor(private told: Told, private t: SceneTimeline, private o: Order, private C: Clock, private i: number, private set: number, private place: string, private mem: Memory, private low: boolean) { this.sec = C.sec(i); this.a = C.from(i); this.b = C.to(i); this.L = o.layouts[set]; }

  // ───────────── time ─────────────
  /** second of this scene; before it 0 or less, after it its end */
  private at(m: Mark): number { const q = this.C.at(m); return q.scene < this.i ? -1 : q.scene > this.i ? this.sec + 1 : q.u * this.sec; }
  private T(s: number) { return r4(Math.max(0, Math.min(0.995, s / this.sec))); }
  private key(who: string, s: number, k: Omit<ActorKey, "t">) { const l = (this.keys[who] ??= []), t = this.T(s), same = l.find((x) => Math.abs(x.t - t) < 1e-4); if (same) Object.assign(same, k); else l.push({ t, ...k } as ActorKey); }
  private step(who: string, s: number, d: number, x: Omit<Step, "t" | "d" | "who">) { this.steps.push({ t: this.T(s), d: r4(Math.max(0.01, Math.min(1 - this.T(s), d / this.sec))), who, ...x }); }
  private sup(who: string, s: number, x: Partial<WorldSupport> & Pick<WorldSupport, "by" | "move">) { const t = this.T(s), k = this.sups.findIndex((q) => q.who === who && Math.abs(q.t - t) < 1e-4); if (k >= 0) this.sups.splice(k, 1); this.sups.push({ who, t, turn: { pitch: 0 }, ...x }); }

  // ───────────── places ─────────────
  /** how high the opening of a drawn piece is (the ring of a hoop, the rim of a bin), else most of the way up; px */
  private mouth(id: string): number { const x = this.t.things?.find((q) => q.id === id || q.id === pieceId(id)), ring = x?.parts?.find((p) => p.shape === "ring"); return Math.round(Math.min(1400, (x?.height ?? 1) * 520 * (ring ? (100 - ring.y) / 100 : 0.75))); }
  private who(id: string): string[] { return isMob(id, this.o.rec) ? [] : teamOf(id, this.o.rec) ?? [id]; }
  private isOne(id: string | undefined): id is string { return !!id && this.o.rec.cast.some((c) => c.id === id); }
  private x(who: string | undefined): number | undefined { if (!who) return undefined; const p = this.who(who)[0]; return this.mem.men.get(p)?.loc.x ?? this.mem.cars.get(who) ?? middle(this.L, who) ?? (this.mem.tr.high?.ids.includes(who) ? 0.9 : undefined); }
  private floor(x: number, sits: boolean, row = ROW): string { return `@${px(x, row)},${row}${sits ? ":g" : ""}`; }
  /** the seat somebody has, or the next free one of the piece; a neighbour's seat is left to them */
  private seat(who: string, piece: string, kind: "sit" | "lie"): Loc | null {
    const p = pieceAt(this.L, piece); if (!p) return null; const l = seatsOf(this.L, p.id, kind), had = this.mem.seats.get(who), mine = l.find((s) => s.at === had) ?? l.find((s) => ![...this.mem.seats].some(([w, at]) => at === s.at && w !== who)); if (!mine) return null; this.mem.seats.set(who, mine.at); return { kind: "seat", x: mine.x, at: mine.at, of: p.id };
  }
  /** the last place asked for had nobody's room left */ private tight = false;
  /** a free place on the floor near `want`, clear of everybody who stays where they are */
  private free(who: string, want: number, pose: string, range: [number, number], others: string[], row = ROW, beside?: string): number {
    const taken = others.filter((w) => w !== who).flatMap((w) => { const m = this.mem.men.get(w); return m && m.loc.kind !== "off" && m.loc.kind !== "seat" && m.loc.kind !== "hang" && m.loc.kind !== "on" && (m.loc.kind !== "floor" || (m.loc.row ?? ROW) === row) ? [{ x: m.loc.x, h: half(m.is.pose) }] : []; }).concat(row === ROW ? [...this.mem.cars].filter(([id]) => !isBoat(id) && id !== beside && !this.crewed(id)).map(([, x]) => ({ x, h: 0.75 })) : []), h = half(pose), ok = (x: number) => x >= range[0] && x <= range[1] && taken.every((q) => Math.abs(q.x - x) >= q.h + h + 0.06);
    for (let d = 0; d < 2.6; d += 0.06) { if (ok(want - d)) return want - d; if (ok(want + d)) return want + d; } this.tight = true; return Math.max(range[0], Math.min(range[1], want));
  }
  /** where the back row cannot stand: a piece of furniture is there */
  private solid(): number[] { return this.L.placed.filter((p) => p.kind !== "thing" && p.def.row === "back").map((p) => metres(p.x + p.w / 2, BACK)); }
  /** a machine that is on its way with somebody is not in the way of anybody */
  private crewed(id: string) { return !Object.values(this.told.is).some((l) => l.some((x) => x.v.of === id && x.v.place === this.place && this.at(x.b) > 0)) && !this.lying(id); }
  private locate(who: string, is: Is, from: Loc | undefined, others: string[], deed?: Deed): Loc {
    const { tr } = this.mem, sits = is.pose === "sit", home = this.mem.home.get(who) ?? 0, group = groupOf(who, this.o.rec), of = is.of === group ? undefined : is.of;
    if (is.pose === "gone") { const s = this.mem.side.get(who) ?? ((from?.x ?? home) > 0 ? 1 : -1); return { kind: "off", x: s * 2.6, at: s > 0 ? "offRight" : "offLeft" }; }
    if (is.pose !== "sit" && is.pose !== "lie") this.mem.seats.delete(who);
    // whoever has somebody on their shoulders stays under them
    if (from && is.pose === "stand" && [...this.mem.men.values()].some((m) => m.loc.kind === "on" && this.who(m.loc.of!).includes(who))) return from;
    if (of && this.mem.cars.has(of) && (is.rel === "on" || is.rel === "in")) return { kind: "in", x: this.mem.cars.get(of)!, at: this.floor(this.mem.cars.get(of)!, false), of };
    if (tr.high) {
      const hi = tr.high, edge = hi.right[0]; if (is.pose === "hang") return { kind: "hang", x: edge + 0.14, at: this.floor(edge + 0.14, false, TOP), of: "farroof" };
      const boat = this.isOne(of) ? this.mem.men.get(this.who(of)[0]) : undefined, up = !hi.left ? (of ? hi.ids.includes(of) : false) || from?.kind === "high" || (boat?.loc.kind === "high") || !tr.sea : true;
      if (up) {
        // which of the two roofs: the far one once they have been brought there
        const far = !hi.left || of === hi.far || from?.kind === "hang" || (from?.kind === "high" && from.x > 0) || (boat !== undefined && boat.loc.x > 0 && deed?.do !== "follow"), r: [number, number] = far ? [edge + 0.3, 1.62] : [-1.62, hi.left![1] - 0.28], byEdge = is.pose === "kneel" || /edge/.test(of ?? "");
        const want = byEdge ? (far ? edge + 0.42 : hi.left![1] - 0.3) : from?.kind === "high" && from.x > 0 === far ? from.x : boat ? boat.loc.x + (far ? 0.62 : -0.62) : far ? edge + 0.5 : -0.78; this.tight = false; let x = this.free(who, want, is.pose, r, others);
        // (a roof is short: with nobody's room left they take the end that is furthest from the others, never the others' own spot)
        if (this.tight) { this.tight = false; const near = others.filter((w) => w !== who).flatMap((w) => { const m = this.mem.men.get(w); return m?.loc.kind === "high" ? [m.loc.x] : []; }), room = (q: number) => Math.min(9, ...near.map((y) => Math.abs(y - q))); x = [x, r[0], r[1]].sort((p, q) => room(q) - room(p))[0]; }
        return { kind: "high", x, at: this.floor(x, sits, TOP), of: hi.left ? "ground" : "farroof" };
      }
    }
    if (is.pose === "float" || is.pose === "swim") return { kind: "swim", x: from && from.kind !== "off" ? from.x : 0.1, at: this.floor(home, false) };
    if (this.isOne(of) && is.rel === "on") { const l = [...this.who(of)], lift = [...this.mem.men.values()].filter((m) => m.who !== who && !l.includes(m.who) && m.loc.kind !== "off" && /^(?:sit|lie|kneel)$/.test(m.is.pose)).map((m) => m.loc.x), x0 = Math.max(-0.7, Math.min(0.7, from?.x ?? 0));
      // (they are lifted where there is room for three)
      const by0 = (w: string) => this.mem.men.get(w)?.loc.x ?? 0; if (l.length === 2 && by0(l[0]) > by0(l[1])) l.reverse(); const c = l.length < 2 ? x0 : [x0, x0 - 0.3, x0 + 0.3, x0 - 0.6, x0 + 0.6, x0 - 0.9, x0 + 0.9, x0 - 1.2, x0 + 1.2].filter((x) => Math.abs(x) <= 0.95).sort((a, b) => Math.min(1.1, ...lift.map((x) => Math.abs(x - b))) - Math.min(1.1, ...lift.map((x) => Math.abs(x - a))))[0] ?? x0;
       if (l.length > 1) { // whoever only looks on steps back out of the way
        const lookers = [...this.mem.men.values()].filter((m) => m.who !== who && !l.includes(m.who) && m.loc.kind === "floor" && m.is.pose === "stand"), seats = [...this.mem.men.values()].filter((m) => m.loc.kind === "seat").map((m) => m.loc.x), rear: number[] = [];
        for (const _ of lookers) { void _; rear.push(gapIn([c - 0.29, c + 0.29, ...seats, ...this.solid()], rear)); } rear.sort((a, b) => a - b); // (in the order they stand in: nobody walks through anybody)
        for (const [k, m] of [...lookers].sort((a, b) => a.loc.x - b.loc.x).entries()) { const x = rear[k], near = Math.abs(m.loc.x - x) < 0.12 && m.loc.row === BACK; m.loc = { kind: "floor", x, at: this.floor(x, false, BACK), row: BACK }; if (!near && this.keys[m.who]) this.key(m.who, Math.max(0.05, this.soon - 1), { at: m.loc.at, walk: true }); }
      }
      l.forEach((w, k) => { const m = this.mem.men.get(w); if (!m || l.length < 2) return; const x = c + (k ? 0.29 : -0.29); m.loc = { kind: "floor", x, at: this.floor(x, false) }; /* (and there they stay) */ for (const q of this.keys[w] ?? []) if (q.t > this.T(Math.max(0.05, this.soon - 0.7)) && q.at) { delete (q as Partial<ActorKey>).at; delete q.walk; delete q.by; } if (this.keys[w]) this.key(w, Math.max(0.05, this.soon - 0.7), { at: m.loc.at, face: k ? -1 : 1, walk: true }); }); const x = l.length > 1 ? c : this.x(of) ?? 0; return { kind: "on", x, at: this.floor(x, false), of }; }
    if ((sits || is.pose === "lie") && of) { const s = this.isOne(of) ? this.mem.men.get(of)?.loc.of : of, q = s ? this.seat(who, s, sits ? "sit" : "lie") : null; if (q) return q; }
    if (sits && from?.kind === "seat") return from;
    const p = pieceAt(this.L, of), range: [number, number] = [-1.3, 1.3];
    if (p && is.rel === "under") { const x = middle(this.L, p.id)!; return { kind: "under", x, at: this.floor(x, false), of: p.id }; }
    let want = from && from.kind === "floor" ? from.x : home;
    if (p) { const m = middle(this.L, p.id)!, w = metres(p.x + p.w, BACK) - metres(p.x, BACK), s = m > 0.25 ? -1 : m < -0.25 ? 1 : from && from.x < m ? -1 : 1; want = is.rel === "on" ? m : m + s * (w / 2 + 0.25); if (from?.kind === "floor" && Math.abs(from.x - m) < w / 2 + 0.7 && is.rel !== "on") want = from.x; }
    else if (of && this.mem.cars.has(of)) { const c = this.mem.cars.get(of)!; want = c + ((from && from.kind !== "off" ? from.x : home) < c ? -0.46 : 0.46); }
    else if (this.isOne(of)) { const m = this.mem.men.get(this.who(of)[0]), g = half(is.pose) + half(m?.is.pose ?? "stand") + 0.22; if (m && m.loc.kind !== "off") { const s = (from && from.kind === "floor" ? from.x : home) < m.loc.x ? -1 : 1; if (Math.abs(want - m.loc.x) > g + 0.35 || Math.abs(want - m.loc.x) < g) want = m.loc.x + s * g; } }
    want = Math.max(range[0], Math.min(range[1], want)); this.tight = false; let row = this.mem.back.has(who) && !this.isOne(of) ? BACK : ROW, x = this.free(who, want, is.pose, range, others, row, of);
    // (no room left in this row: the other one)
    if (this.tight && !sits) { this.tight = false; const o = row === ROW ? BACK : ROW, x2 = this.free(who, want, is.pose, range, others, o, of); if (!this.tight) { x = x2; row = o; } }
    return { kind: "floor", x, at: this.floor(x, sits, row), ...(row !== ROW ? { row } : {}) };
  }

  // ───────────── putting a body there ─────────────
  private support(who: string, loc: Loc, is: Is, s: number) {
    const had = this.sups.some((q) => q.who === who);
    // (the first hold of a body counts from the beginning of the scene: before it they stand on their feet)
    if (!had && s > 0.05 && loc.kind !== "off" && (loc.kind !== "floor" || is.pose === "crawl")) this.sup(who, 0, { by: "feet", move: "still", ...(this.mem.tr.high?.left ? { on: "ground" } : {}) });
    if (loc.kind === "hang") this.sup(who, s, { by: "hands", on: loc.of, move: "grip", effort: 2 });
    else if (loc.kind === "in") this.sup(who, s, { by: "seat", on: `${loc.of}.${this.place1(who, loc.of!)}`, move: "still", turn: { pitch: 0, yaw: 90 } });
    else if (loc.kind === "under") this.sup(who, s, { by: "hands+feet", on: `${loc.of}.under`, move: "crawl", turn: { pitch: 82 } });
    else if (loc.kind === "swim") this.sup(who, s, { by: "medium", move: is.pose === "swim" ? "kick" : "paddle", turn: { pitch: 10 } });
    else if (loc.kind === "high" && loc.of === "farroof") this.sup(who, s, { by: "feet", on: "farroof", move: "still" });
    else if (is.pose === "crawl" && loc.kind === "floor") this.sup(who, s, { by: "hands+feet", move: "crawl", turn: { pitch: 82 } });
    else if (had && loc.kind !== "off") this.sup(who, s, { by: "feet", move: "still", ...(loc.of === "ground" ? { on: "ground" } : {}) });
  }
  /** whoever got in first drives, and keeps that seat */
  private place1(who: string, car: string): string { const l = this.mem.crew.get(car) ?? this.mem.crew.set(car, []).get(car)!; if (!l.includes(who)) l.push(who); return l.indexOf(who) ? `seat${l.indexOf(who) + 1}` : "driver"; }
  private mood(who: string, s: number) { const m = this.mark(s), f = nowOf(this.told.feel[groupOf(who, this.o.rec)], m); return f ? MOOD[f] : undefined; }
  /** the mark of a second: only good enough to ask for a mood */
  private mark(s: number): Mark { let best = this.a; for (const d of this.told.deeds) if (this.at(d.at) >= 0 && this.at(d.at) <= s + 0.02) best = d.at; return s >= this.sec - 0.05 ? this.b : best; }
  private pose(who: string, act?: string): string { const m = this.mem.men.get(who)!; return poseOf(m.loc.kind === "in" || m.loc.kind === "on" ? "sit" : m.is.pose, act ?? m.act ?? "", /:g$/.test(m.loc.at)); }
  private turn(who: string, to: string | undefined, s: number) { const m = this.mem.men.get(who), x = this.x(to); if (!m || x === undefined || m.loc.kind === "in" || Math.abs(x - m.loc.x) < 0.05) return; const f = x > m.loc.x ? 1 : -1; if (f !== m.face) { m.face = f; this.key(who, s, { face: f }); } }
  private enter(who: string, loc: Loc, is: Is, face: 1 | -1) { const act = this.goesOn(who, this.a); this.mem.men.set(who, { who, loc, is, face, ...(act ? { act } : {}) }); if (loc.kind === "off") this.mem.side.delete(who); this.key(who, 0, { at: loc.at, face, pose: this.pose(who), ...(this.mood(who, 0) ? { mood: this.mood(who, 0) } : {}) } as ActorKey); this.support(who, loc, is, 0); }
  private goesOn(who: string, m: Mark): string | undefined { const h = this.told.holds.filter((q) => this.who(q.v.who).includes(who) && !before(m, q.a) && before(m, q.b)); return h.some((q) => q.v.at === "head" && !wornKindOf(words(q.v.thing))) ? "holdUp" : h.some((q) => PHONE.test(q.v.thing)) ? "phone" : undefined; }
  /** from here to there, the way the deed says */
  private move(who: string, is: Is, s: number, others: string[], deed?: Deed) {
    this.soon = s; const m = this.mem.men.get(who)!, was = m.loc, wasPose = m.is.pose, loc = this.locate(who, is, was, others, deed); m.loc = loc; m.is = is; const D = deed?.do, moved = loc.at !== was.at;
    if (loc.kind === "off" && was.kind === "off") return;
    if (loc.kind === "off") { const f = loc.x > 0 ? 1 : -1; if (was.kind === "in") return; m.face = f; const start = Math.max(0, Math.min(s, this.sec - 1.3)); this.key(who, start, { at: loc.at, face: f, pose: "stand", ...(D === "run" || D === "leave" && this.sec - start < 2 ? { by: "run" } : { walk: true }) } as ActorKey); this.support(who, loc, is, start); return; }
    if (moved && was.kind !== "seat" && loc.kind !== "seat" && Math.abs(loc.x - was.x) > 0.1) m.face = loc.x > was.x ? 1 : -1;
    // (to a saddle they walk first, and sit when they are there)
    if (loc.kind === "in" && was.kind === "floor" && Math.abs(loc.x - was.x) > 0.5 && s > 0.9) this.key(who, s - 0.85, { at: this.floor(loc.x + (was.x < loc.x ? -0.35 : 0.35), false), face: was.x < loc.x ? 1 : -1, pose: "stand", walk: true } as ActorKey);
    const by = D === "jump" ? "leap" : wasPose === "hang" || deed === undefined && was.kind === "hang" || loc.kind === "on" ? "pulled" : D === "climb" || (was.kind === "in" && loc.kind === "high") || (was.kind === "high" && loc.kind === "in") ? "climb" : D === "run" || D === "follow" ? "run" : was.kind === "hang" || loc.kind === "hang" ? "leap" : undefined;
    const walk = !by && moved && (was.kind === "floor" || was.kind === "off" || was.kind === "high") && loc.kind !== "in" && loc.kind !== "hang" && loc.kind !== "swim";
    this.key(who, s, { ...(moved ? { at: loc.at } : {}), pose: this.pose(who), ...(moved ? { face: m.face } : {}), ...(by && moved ? { by } : walk ? { walk: true } : {}) } as ActorKey); if (loc.kind === "on") { const k = this.keys[who].at(-1)!; k.pose = "stand"; this.key(who, Math.min(this.sec * 0.98, s + 0.95), { pose: this.pose(who) }); } this.support(who, loc, is, by === "pulled" ? s + 0.15 : s);
  }

  make(): Shot {
    const { told } = this, rec = this.o.rec, sc = this.t.scenes[this.i], same = this.mem.set === this.set && this.mem.men.size > 0; this.mem.set = this.set;
    // ── the states of this scene, each at its second
    type Ev = { who: string; s: number; is: Is; deed?: Told["deeds"][number] };
    const open: { who: string; is: Is }[] = [], evs: Ev[] = [];
    for (const c of rec.cast) for (const who of this.who(c.id)) {
      const l = told.is[c.id] ?? [], here = (p: string) => p === this.place; let first: Is | undefined;
      for (const s of l) { const u = this.at(s.a), e = this.at(s.b); if (e <= 0 && !(s === l[l.length - 1])) continue; const v: Is = here(s.v.place) ? { pose: s.v.pose, rel: s.v.rel, of: s.v.of } : { pose: "gone" }; if (u <= 0.02 || !before(this.a, s.a)) first = v; else if (u <= this.sec) { const deed = told.deeds.find((d) => d.at.s === s.a.s && Math.abs(d.at.k - s.a.k) < 1e-6 && (d.who === c.id || d.to === c.id || !!d.then && c.id in d.then)); evs.push({ who, s: u, is: v, ...(deed ? { deed } : {}) }); } }
      if (first) open.push({ who, is: first });
    }
    // a leap is on the way to somewhere: only a jump that ends the scene in the air is a hop
    const real = evs.filter((e) => e.is.pose !== "fly" || !evs.some((q) => q.who === e.who && q !== e && q.s > e.s && q.s < e.s + 2.5)).map((e) => { if (e.is.pose !== "fly") { const f = evs.find((q) => q.who === e.who && q.is.pose === "fly" && q.s < e.s && e.s < q.s + 2.5); return f && f.deed?.do === "jump" && (e.is.pose === "stand" || e.is.pose === "hang") ? { ...e, s: f.s, deed: f.deed } : e; } return e; });
    // (whoever runs or walks at the very beginning of a place comes into the picture doing it)
    if (!same) for (const p of open) { const d = told.deeds.find((q) => this.C.at(q.at).scene === this.i && this.who(q.who).includes(p.who)); if (d && /^(?:run|follow|come|go)$/.test(d.do) && p.is.pose === "stand" && !real.some((e) => e.who === p.who && e.s < this.at(d.at) + 0.1)) { real.push({ who: p.who, s: Math.max(0.05, this.at(d.at) - 0.9), is: p.is, deed: d }); p.is = { pose: "gone" }; this.mem.side.set(p.who, -1); } }
    // ── who is where when it begins: first those with a fixed place, then those beside them
    for (const { who } of open) if (!same) this.mem.men.delete(who);
    // (somebody who comes in this scene is not in the picture before)
    const rank = (i: Is) => (i.pose === "gone" ? 0 : i.of && !this.isOne(i.of) ? 1 : !i.of ? 2 : 3), all = open.sort((p, q) => rank(p.is) - rank(q.is));
    for (const { who, is } of all) { const m = this.mem.men.get(who), stay = m && m.is.pose === is.pose && m.is.rel === is.rel && m.is.of === is.of && m.loc.kind !== "off"; const i0: Is = is.pose === "fly" ? { pose: "stand" } : is, loc = stay ? m.loc : this.locate(who, i0, m?.loc.kind === "off" ? undefined : m?.loc, all.map((q) => q.who)); this.mem.men.set(who, { who, loc, is: i0, face: m?.face ?? 1 }); }
    const on = () => [...this.mem.men.values()].filter((m) => m.loc.kind !== "off").map((m) => m.who), say = !sc.narrated && sc.speaker ? sc.speaker : null;
    const near = (w: string) => { const me = this.mem.men.get(w)!; if (say && say !== w && this.mem.men.get(say)?.loc.kind !== "off") return say; return on().filter((x) => x !== w).sort((p, q) => Math.abs(this.mem.men.get(p)!.loc.x - me.loc.x) - Math.abs(this.mem.men.get(q)!.loc.x - me.loc.x))[0]; };
    if (!same) for (const row of [ROW, BACK]) { const loose = [...this.mem.men.values()].filter((m) => m.loc.kind === "floor" && (m.loc.row ?? ROW) === row), x = apart(loose.map((m) => ({ who: m.who, x: m.loc.x, half: half(m.is.pose) })), [-1.3, 1.3]); for (const m of loose) { m.loc.x = x.get(m.who)!; m.loc.at = this.floor(m.loc.x, m.is.pose === "sit", row); } }
    if (!same) { const rear: number[] = [], fore = [...this.mem.men.values()].filter((m) => m.loc.kind === "seat" || m.loc.kind === "floor" && (m.loc.row ?? ROW) === ROW).map((m) => m.loc.x); for (const m of this.mem.men.values()) if (m.loc.kind === "floor" && m.loc.row === BACK) { m.loc.x = gapIn([...fore, ...this.solid()], rear); rear.push(m.loc.x); m.loc.at = this.floor(m.loc.x, m.is.pose === "sit", BACK); } }
    for (const { who } of all) { const m = this.mem.men.get(who)!, comes = real.some((e) => e.who === who); if (m.loc.kind === "off") { if (comes || this.mem.seen.has(who)) this.enter(who, { ...m.loc }, m.is, m.loc.x > 0 ? -1 : 1); continue; } this.mem.seen.add(who); const o = near(who), x = this.x(o); this.enter(who, m.loc, m.is, x === undefined || same ? m.face : x > m.loc.x ? 1 : -1); }
    if (same) for (const w of on()) this.turn(w, near(w), 0);
    // ── deeds and changes in the order they happen
    const deeds = told.deeds.filter((d) => this.C.at(d.at).scene === this.i), line = [...real.map((e) => ({ s: e.s, e, d: undefined as Told["deeds"][number] | undefined })), ...deeds.map((d) => ({ s: this.at(d.at), e: undefined as Ev | undefined, d }))].sort((p, q) => p.s - q.s || (p.e ? -1 : 1));
    this.vehicles(deeds);
    for (const { s, e, d } of line) { if (e) this.move(e.who, e.is, Math.max(0.05, s), on(), e.deed); else if (d) { const w = this.C.word(d.at); this.cues.push({ t: this.T(s), ...(w ?? {}), s: d.at.s, deed: d.n }); this.rungs[d.n] = this.low ? "d" : "c"; if (!this.low) for (const who of this.who(d.who)) this.act(who, d, s); else if (d.do === "laugh" || d.do === "cry") for (const who of this.who(d.who)) this.key(who, s, { pose: this.pose(who, d.do) }); } }
    for (const who of Object.keys(this.keys)) for (const f of told.feel[groupOf(who, rec)] ?? []) { const s = this.at(f.a); if (s > 0.02 && s < this.sec) this.key(who, s, { mood: MOOD[f.v] }); }
    this.things(); return this.shot(say);
  }

  // ───────────── deeds (STORY 5.4) ─────────────
  private act(who: string, d: Told["deeds"][number], s: number) {
    const m = this.mem.men.get(who); if (!m || m.loc.kind === "off" && !["come"].includes(d.do)) return; const { sec } = this, to = d.to && this.isOne(d.to) ? this.who(d.to)[0] : undefined, thing = this.drawn(d.with) ?? (to ? undefined : this.drawn(d.to)), until = Math.min(sec, s + 2.4), pose = (act: string, end = until) => { this.key(who, s, { pose: this.pose(who, act) }); if (end < sec - 0.3) this.key(who, end, { pose: this.pose(who) }); };
    const full = () => { this.rungs[d.n] = "a"; }, pre = Math.max(0, s - 0.35); if (d.to && d.do !== "leave") this.turn(who, d.to, Math.max(0, s - 0.3));
    switch (d.do) {
      case "laugh": case "cry": pose(d.do, sec); this.key(who, s, { mood: d.do === "laugh" ? "happy" : "sad" }); return full();
      case "wave": case "point": case "read": case "eat": case "drink": pose(d.do === "eat" ? "drink" : d.do); return full();
      case "play": case "call": if (/phone|mobile|tablet/.test(d.with ?? "")) { m.act = "phone"; this.key(who, s, { pose: this.pose(who) }); } return full();
      case "hide": pose("hide", sec); return full();
      case "shout": if (m.loc.kind !== "hang" && to) this.turn(who, to, s); return full();
      case "look": { const x = this.x(d.to); if (x !== undefined) { this.step(who, s, 1.2, { do: "look", target: to ?? pieceId(d.to!) }); } return full(); }
      case "search": { const l: [number, number][] = [[m.face * 150, -60], [m.face * -130, -40], [m.face * 60, -150]]; l.forEach((p, k) => { const a = s + k * 0.85; if (a < sec - 0.4) this.step(who, a, 0.7, { do: "reach", part: k % 2 ? "grasper2" : "grasper", path: [p] }); }); this.key(who, s, { look: [m.face, 1] }); if (s + 1 < sec) this.key(who, s + 1, { look: [-m.face, 1] }); return full(); }
      case "turn": { if (!d.to || this.x(d.to) === undefined) { const o = [...this.mem.men.values()].find((q) => q.who !== who && q.loc.kind !== "off"); if (o) this.turn(who, o.who, s); } return full(); }
      case "bump": this.fx.push({ t: this.T(s), text: this.t.language === "bn" ? "ঠক!" : "BONK!", at: d.to ? pieceId(d.to) : "center" }); this.shakes.push(this.T(s)); this.key(who, s, { mood: "shock", emote: "surprise" }); this.step(who, s + 0.25, Math.min(1.6, sec - s - 0.25), { do: "reach", part: "grasper", target: "self.head" }); return full();
      case "wipe": case "touch": this.step(who, pre, Math.min(sec - pre, 1.8), { do: d.do === "wipe" ? "wipe" : "reach", part: "grasper", target: to && to !== who ? `${to}.${d.part === "head" ? "head" : "hand"}` : !d.to || this.isOne(d.to) || d.part === "head" ? "self.head" : pieceId(d.to) }); return full();
      case "reach": case "catch": if (to) { this.step(who, pre, d.do === "catch" ? 1.4 : 1.2, { do: d.do === "catch" ? "grip" : "reach", part: "grasper", target: `${to}.hand` }); return full(); } if (thing) this.step(who, pre, 0.6, { do: "reach", part: "grasper", target: thing }); return;
      case "hold": case "carry": if (to && !d.with) { this.step(who, pre, 1.4, { do: "grip", part: "grasper", target: `${to}.hand` }); return full(); } if (to && thing) { this.step(who, pre, Math.min(sec - pre, 2.6), { do: "reach", part: "graspers", target: `${to}.hand`, with: thing }); return full(); } if (d.part === "head" && thing) { m.act = "holdUp"; this.key(who, s, { pose: this.pose(who) }); return full(); } return;
      case "pull": case "lift": case "push": if (!to) { if (d.to) this.step(who, pre, 1, { do: d.do === "push" ? "push" : "pull", part: "graspers", target: thing ?? pieceId(d.to) }); return; }
        if (this.mem.men.get(to)?.loc.kind === "on") { const g = this.who(d.who); if (g[0] === who) this.binds.push({ kind: "carry_person", who: g, on: to, t: this.T(s), d: /* (past the end: nobody is set down in the last picture) */ r4(1.4 - this.T(s)), grapple: g.length > 1 || d.part === "back" || /shoulder/.test(`${d.how}`) ? "shoulder_ride" : "cradle_carry" }); return full(); }
        this.step(who, Math.max(0, s - 0.5), 1.1, { do: "grip", part: "graspers", target: `${to}.hand` }); this.step(who, s, 0.9, { do: "pull", part: "graspers", target: `${to}.hand` }); return full();
      case "give": if (to && thing) { this.acts.push({ t: this.T(s), kind: "give", who, thing, to }); this.turn(to, who, pre); return full(); } return;
      case "throw": case "shoot": case "kick": if (thing) { const at = d.to && d.to !== d.with ? to ?? pieceId(d.to) : "off", goal = !to && at !== "off" ? pieceAt(this.L, d.to!) : undefined;
        // what it is thrown at stands on, unless the story has it fall: the thing gets there, stays a moment, and comes down when the words say so (or soon)
        if (goal && !this.told.deeds.some((q) => q.who === d.to && /^(?:fall|break|drop)$/.test(q.do))) { const land = s + 0.45, down = this.told.deeds.find((q) => q.who === d.with && q.do === "drop" && this.at(q.at) > land), e = down ? this.at(down.at) : land + 0.5; this.acts.push({ t: this.T(s), kind: d.do === "kick" ? "kick" : "throw", who, thing, to: at, result: "miss" }); const up = d.do === "kick" ? 60 : this.mouth(d.to!), spot = `@${Math.round(goal.x + goal.w / 2)},${ROW}`, put = (q: number, lift: number) => { if (q < sec) this.lays.push({ t: this.T(q), thing, at: spot, ...(lift > 0 ? { lift: Math.round(lift) } : {}) }); }; put(land, up); /* (it falls: a frame at a time, faster and faster) */ for (let k = 1; k <= 12; k++) put(e + k / 30, up * (1 - (k / 12) ** 2)); return full(); }
        this.acts.push({ t: this.T(s), kind: d.do === "kick" ? "kick" : "throw", who, thing, to: at, result: to ? "catch" : "hit" }); return full(); } return;
      case "drop": if (thing && who !== d.with) { this.acts.push({ t: this.T(s), kind: "drop", who, thing }); return full(); } return;
      case "hit": if (d.to) { this.acts.push({ t: this.T(s), kind: "hit", who, to: to ?? pieceId(d.to) }); return full(); } return;
      case "take": case "put": { const at = d.do === "put" ? d.to : d.with ?? d.to; if (at && !this.isOne(at)) this.step(who, pre, 0.6, { do: "reach", part: "grasper", target: /jacket|coat|pocket|bag/.test(at) ? "self.chest" : pieceId(at) }); return full(); }
      case "open": case "close": if (d.to) { this.step(who, pre, 0.8, { do: d.do, part: "grasper", target: pieceId(d.to) }); this.rungs[d.n] = "a"; } return;
      case "blow": case "write": case "cook": case "work": case "cut": this.step(who, s, Math.min(sec - s, 2.2), { do: "wipe", part: "graspers", ...(d.to && !to ? { target: pieceId(d.to) } : {}) }); return;
      case "go": case "run": case "crawl": case "swim": case "follow": if (!evAt(this.keys[who], this.T(s)) && m.loc.kind === "floor") { const way = m.loc.x > 0.35 ? -1 : m.loc.x < -0.35 ? 1 : m.face, x = this.free(who, m.loc.x + way * 1.1, m.is.pose, [-1.3, 1.3], [...this.mem.men.keys()]); m.loc = { kind: "floor", x, at: this.floor(x, false) }; m.face = way as 1 | -1; this.key(who, s, { at: m.loc.at, face: m.face, pose: this.pose(who), ...(d.do === "run" ? { by: "run" } : { walk: true }) } as ActorKey); if (m.act === "holdUp") this.step(who, s, Math.min(sec - s, 3), { do: "reach", part: "graspers", path: [[20, -200]] }); } return full();
      case "jump": if (!evAt(this.keys[who], this.T(s))) this.step(who, s, 0.7, { do: "jump" }); return full();
      case "dance": pose("cheer", sec); return full();
      case "slip": this.key(who, s, { mood: "shock", emote: "sweat" }); return full();
      case "nod": case "bend": this.step(who, s, 0.7, { do: "lean", amount: 0.4 }); return full();
      case "other": { const to0 = d.to ?? undefined; if (to0 && this.x(to0) !== undefined) this.step(who, pre, 0.9, { do: "reach", part: "grasper", target: to ? `${to}.hand` : pieceId(to0) }); return; }
      default: return full();
    }
  }
  /** the id a thing is drawn by, if the reel has a drawing of it */
  private drawn(id: string | undefined): string | undefined { return id && PHONE.test(id) ? "phone" : id && !this.mem.cars.has(id) ? this.t.things?.find((x) => x.id === id || pieceId(x.id) === pieceId(id))?.id : undefined; }

  // ───────────── vehicles ─────────────
  private vehicles(deeds: Told["deeds"]) {
    for (const [id, x] of this.mem.cars) {
      const ridden = Object.entries(this.told.is).flatMap(([who, l]) => l.filter((s) => s.v.of === id && s.v.place === this.place && /^(?:in|on)$/.test(s.v.rel ?? "on")).map((s) => ({ who, a: this.at(s.a), b: this.at(s.b), last: s.b.s === this.o.rec.sentences.length && s.b.k >= 1 }))), any = ridden.filter((r) => r.b > 0 && r.a <= this.sec), first = Math.min(...ridden.map((r) => r.a)), boat = isBoat(id);
      const drives = deeds.filter((d) => /^(?:ride|row|drive|go|leave|come|follow|run)$/.test(d.do) && any.some((r) => r.who === d.who)), arrive = boat && Number.isFinite(first) && first > 0 && first <= this.sec, unseen = boat && first > this.sec, over = !any.length && ridden.some((r) => r.b <= 0) && !boat && !this.lying(id); if (unseen || over) continue;
      const path: NonNullable<WorldSupport["path"]> = [], P = (s: number, m: number) => path.push({ t: this.T(s), at: [r4(m), 0, boat ? 0.2 : 0.4] }), out = drives.filter((d) => d.do !== "come").pop(), leaves = !!out && any.some((r) => { const next = r.who === out.who ? this.told.is[r.who].find((s) => this.at(s.a) > this.at(out.at) + 0.05 && s.v.of !== id) : null; return r.who === out.who && (r.last || !next || next.v.pose === "gone" || next.v.place !== this.place); });
      const side = boat && this.mem.tr.high ? -1 : 1; if (arrive) { P(0, -3.4); P(first, -3.2); P(Math.min(this.sec - 0.2, first + 2.6), x); } else P(0, x);
      let turns: { t: number; v: number }[] | undefined; if (leaves && !arrive) { const aboard = Math.max(0, ...ridden.filter((r) => r.a > 0.05 && r.a < this.sec).map((r) => r.a + 1)), s = Math.min(Math.max(this.at(out!.at) + 0.15, aboard), this.sec - 1.2); /* (a boat that goes back the way it came turns round first: whoever sits in it stays where they sit) */ if (side < 0) turns = [{ t: 0, v: 90 }, { t: this.T(Math.max(0, s - 0.5)), v: 90 }, { t: this.T(s + 0.5), v: -90 }]; P(s, x); P(this.sec, x + side * Math.min(4.2, 0.5 + (this.sec - s) * 1.5)); }
      const fell = deeds.find((d) => d.who === id && d.do === "fall") ?? (this.told.deeds.some((d) => d.who === id && d.do === "fall" && this.at(d.at) < 0) ? "before" : undefined), roll = fell === "before" ? 78 : fell ? [{ t: 0, v: 0 }, { t: this.T(this.at(fell.at)), v: 0 }, { t: this.T(this.at(fell.at) + 0.6), v: 78 }] : 0;
      this.cars.push({ who: id, t: 0, by: "none", move: path.length > 1 ? "glide" : "still", turn: { pitch: 0, yaw: (turns ?? 90) as never, ...(roll ? { roll: roll as never } : {}) }, path });
    }
  }
  private lying(id: string) { return (this.told.lies[id] ?? []).some((l) => this.at(l.b) > 0 && this.at(l.a) <= this.sec); }

  // ───────────── things ─────────────
  private things() {
    const { told } = this, rec = this.o.rec, ids = new Set([...told.holds.map((h) => h.v.thing), ...Object.keys(told.lies)]);
    for (const id of ids) {
      if (this.mem.cars.has(id) || GROUND.test(id) || HIGH.test(id)) continue; const thing = this.drawn(id), kind = wornKindOf(id.replace(/-/g, " ")) ?? undefined;
      const spans = [...told.holds.filter((h) => h.v.thing === id).map((h) => ({ a: h.a, b: h.b, hold: h.v, lie: undefined as { rel: string; of: string } | undefined })), ...(told.lies[id] ?? []).map((l) => ({ a: l.a, b: l.b, hold: undefined as Told["holds"][number]["v"] | undefined, lie: l.v as { rel: string; of: string } }))].map((q) => ({ ...q, s: this.at(q.a), e: this.at(q.b) })).filter((q) => (q.e > 0 || q.e < 0 && q.b.s === rec.sentences.length) && q.s <= this.sec).sort((p, q) => p.s - q.s);
      let holder: string | undefined, lay = false;
      if (thing && this.alive(id)) { this.animal(thing, spans); continue; }
      for (const q of spans) {
        if (q.lie && this.mem.cars.has(q.lie.of)) { const driver = Object.entries(told.is).find(([, l]) => l.some((x) => x.v.of === q.lie!.of && this.at(x.b) > 0 && this.at(x.a) <= this.sec))?.[0]; if (driver) q.hold = { thing: id, who: driver, at: "hand" }; else continue; }
        // (what goes into a pocket is seen in the hand that puts it there)
        const putter = q.lie && POCKET.test(q.lie.of) ? told.deeds.find((d) => d.with === id && d.at.s === q.a.s)?.who : undefined; if (putter) q.hold = { thing: id, who: putter, at: "hand" }; else if (q.hold?.at === "pocket" && q.s > 0.02) q.hold = { ...q.hold, at: "hand" };
        const s = q.s <= 0.02 || !before(this.a, q.a) ? 0 : q.s, given = this.acts.find((x) => x.thing === thing && Math.abs(x.t - this.T(s)) < 0.01);
        if (q.hold) {
          const who = this.who(q.hold.who)[0], here = who && this.mem.men.get(who); if (kind && /^(?:head|eyes|neck|back)$/.test(q.hold.at)) { if (here) this.wears.push({ t: this.T(s), who, kind, on: true, ...(q.hold.at === "head" ? { slot: "crown" as const } : {}), ...(thing ? { thing } : {}) }); continue; }
          if (lay && thing) { this.lays.push({ t: this.T(s), thing, at: null }); lay = false; } if (holder && holder !== who && !given) this.key(holder, s, { hold: null as never }); holder = undefined;
          if (!thing || !here || !this.keys[who] || q.hold.at === "pocket" || q.hold.at === "back") continue; holder = who; if (!given) this.key(who, s, { hold: thing });
        } else if (q.lie && thing) {
          if (holder) { if (!given) this.key(holder, s, { hold: null as never }); holder = undefined; } const place = rec.places.find((p) => p.has.includes(id) || p.has.includes(q.lie!.of))?.id ?? rec.beats.find((b) => b.s === q.a.s)?.place; if (place !== this.place || given && given.kind !== "give" && given.to !== undefined) continue;
          const of = q.lie.of, p = pieceAt(this.L, of), man = this.isOne(of) ? this.mem.men.get(of) : undefined, hi = !!this.mem.tr.high && (this.mem.tr.high.ids.includes(of) || HIGH.test(of)) || man?.loc.kind === "high"; if (p && p.id === pieceId(id)) continue; const x = man ? man.loc.x + (man.loc.x > 0.9 ? -0.34 : 0.34) : hi ? 1.5 : 0.3;
          this.lays.push({ t: this.T(s), thing, at: p ? p.id : `@${px(x, hi ? TOP : ROW)},${hi ? TOP : ROW}`, ...(q.lie.rel === "under" ? { under: true } : {}), ...(hi ? { lift: Math.round(this.mem.tr.high!.h * 357) } : {}) }); lay = true;
        }
      }
    }
  }

  private alive(id: string): boolean { const x = this.t.things?.find((q) => q.id === id || pieceId(q.id) === pieceId(id)); return !!x?.creature || !!x?.recipe || !!this.o.rec.cast.find((c) => c.id === id && c.living); }
  /** an animal stands where it lies or sits, and is in the arms of whoever has it: in a jacket nobody would see it */
  private animal(id: string, spans: { s: number; e: number; hold?: Told["holds"][number]["v"]; lie?: { rel: string; of: string } }[]) {
    for (const q of spans) {
      const s = Math.max(0, q.s), who = q.hold ? this.who(q.hold.who)[0] : undefined; if (who) { if (this.mem.men.get(who) && this.keys[who]) { this.key(who, s, { hold: id }); if (this.keys[id]) this.key(id, s, { at: "offRight", by: "cut" } as never); } continue; }
      const of = q.lie!.of, hi = this.mem.tr.high?.ids.includes(of) || !!this.mem.tr.high && /chimney/.test(of), man = this.isOne(of) ? this.mem.men.get(of) : undefined, x = man ? man.loc.x + 0.5 : hi ? 1.25 : middle(this.L, of) ?? 0.9; this.key(id, s, { at: this.floor(x, false, hi ? TOP - 40 : ROW), pose: "stand", face: -1 } as ActorKey); if (hi) this.sup(id, s, { by: "feet", on: "farroof", move: "still" });
    }
  }

  // ───────────── the shot ─────────────
  private world(): WorldBlock | undefined {
    const { tr } = this.mem, base = groundOf(tr), w: WorldBlock = { ...base }; if (tr.high?.left) w.surfaces = [...(w.surfaces ?? []), { id: "ground", kind: "flat", mat: "tiles", grip: 0.8, from: [-9, tr.high.h], to: [9, tr.high.h], edges: "drop" }];
    // water only rises until the record says it is over
    const wet = this.told.world.filter((x) => x.v.what === "flood" && x.v.place === this.place && this.at(x.b) > 0 && this.at(x.a) <= this.sec); if (wet.length && !tr.sea) { const keys: { t: number; v: number }[] = []; let v0 = 0; for (const x of wet) { const s = this.at(x.a), v = deepOf(x.v.level ?? 1); if (s <= 0.05) keys.push({ t: 0, v }); else { if (!keys.length) keys.push({ t: 0, v: -0.02 }); keys.push({ t: this.T(s), v: v0 || -0.02 }, { t: this.T(Math.min(this.sec, s + 1.8)), v }); } v0 = v; } w.medium = { base: { kind: "air", g: 9.8, vt: 50, tempo: 1, see: 200 }, parts: [{ kind: "water", region: "below", y: keys.length > 1 ? (keys as never) : keys[0].v }] }; }
    const mob = this.o.rec.cast.find((c) => isMob(c.id, this.o.rec) && this.told.is[c.id]?.some((s) => s.v.place === this.place && s.v.pose !== "gone")), cheer = this.told.world.find((x) => x.v.what === "crowd" && x.v.place === this.place && this.at(x.a) <= this.sec);
    if (mob || cheer) w.formations = [{ id: "crowd", of: "people", n: 26, shape: "tiers", area: [-3, -3.4, 3, -1.9], faces: 0, does: [{ t: 0, act: "watch" }, ...(cheer ? [{ t: this.T(Math.max(0, this.at(cheer.a))), act: "cheer" }] : [])], vary: 3 }];
    if (this.cars.length) w.assemblies = this.cars.map((c) => ({ id: c.who, what: machineWords(c.who), size: isBoat(c.who) ? [3.4, 1.1, 1.5] : [0, 0, 0], parts: [], seats: [] })) as WorldBlock["assemblies"];
    const sups = [...this.cars, ...this.sups].sort((a, b) => a.t - b.t); if (sups.length) w.supports = sups; return Object.keys(w).length ? w : undefined;
  }
  private shot(say: string | null): Shot {
    for (const l of Object.values(this.keys)) l.sort((a, b) => a.t - b.t); const world = this.world(), by = <T extends { t: number }>(l: T[]) => l.sort((a, b) => a.t - b.t), some = <T,>(k: string, l: T[]) => (l.length ? { [k]: l } : {}), rain = this.told.world.filter((x) => /^(?:rain|storm|fog|snow|wind)$/.test(x.v.what) && x.v.place === this.place && this.at(x.b) > 0 && this.at(x.a) <= this.sec).pop();
    for (const x of this.told.world) if ((x.v.what === "dark") && x.v.place === this.place) { const a = this.at(x.a), b = this.at(x.b); if (a <= this.sec && b > 0) { this.lights.push({ t: this.T(a), on: false }); if (b < this.sec) this.lights.push({ t: this.T(b), on: true }); } }
    return { set: this.set, cam: [{ t: 0, size: "wide" }], say, actors: this.keys, ...some("steps", by(this.steps).slice(0, 24)), ...some("actions", by(this.acts)), ...some("binds", this.binds), ...some("lays", by(this.lays)), ...some("wears", by(this.wears)), ...some("fx", this.fx), ...some("shakes", this.shakes), ...some("lights", by(this.lights)), ...some("cues", by(this.cues)), ...(rain ? { weather: rain.v.what } : {}), ...(world ? { world } : {}) } as Shot;
  }
}
const evAt = (l: ActorKey[] | undefined, t: number) => (l ?? []).some((k) => Math.abs(k.t - t) < 0.003 && (k as { by?: string }).by);
export { setsOf as placesFor };
