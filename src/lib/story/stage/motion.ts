import { depthIn } from "../rules";
import type { ActorKey, Shot } from "../../../remotion/stage/types";
import { readTravel, type Region, type Travel } from "../../../remotion/stage/travel";
import { before, nowOf } from "../play";
import type { Is, Mark, Rec, Told } from "../types";
import { groupOf, type Scene } from "./scene";
import { isMob, pieceAt, ROW, words } from "./spots";
import { VEHICLE } from "../repair";
import { isBoat } from "./world";
import { pieceId } from "../../studio/brief";

/**
 * MOTION IS A STATE. Whoever runs, walks or rides goes on doing it, over sentence and cut and while they speak, until the
 * record gives them something else to do or to be. While it lasts the picture goes along with them: the ground passes, all
 * who run are in it, and the one behind comes nearer or falls back as it was told.
 */
export type Going = { who: string; by: "run" | "walk" | "ride"; a: Mark; b: Mark; /** who they are after */ after?: string; /** the machine */ on?: string; deed: number; /** the end of the story ends it, not a deed */ open?: true };
/** what can be done on the way without stopping */
const ON_THE_WAY = /^(?:look|laugh|cry|shout|point|wave|nod|hold|carry|jump|wear|call|eat|drink|other)$/;
/** hands on the one who ran: the chase is over for both */
const CAUGHT = /^(?:catch|hold|hug|pull|hit|push|bump|touch|take|kick|lift|bite)$/;

/** on it or in it, not beside it */
const aboard = (v: (Is & { place?: string }) | undefined, car: string) => !!v && v.of === car && /^(?:on|in|undefined)$/.test(`${v.rel}`) && /^(?:ride|sit|stand)$/.test(v.pose) && !(v.pose === "stand" && !v.rel);
/** who is on the way from when to when, by the record alone */
export function goings(told: Told, rec: Rec): Going[] {
  const last: Mark = { s: rec.sentences.length, k: 1 }, one = (id: string | undefined) => !!id && rec.cast.some((c) => c.id === id), out: Going[] = [], place = (id: string | undefined) => !!id && rec.places.some((p) => p.id === id);
  const deeds = [...told.deeds].sort((p, q) => (before(p.at, q.at) ? -1 : 1)), runsAt = (id: string, m: Mark) => out.some((g) => g.who === id && g.by === "run" && !before(m, g.a) && before(m, g.b));
  for (const d of deeds) {
    for (const g of out) if (g.open && (g.who === d.who && !(d.do === "run" || d.do === "follow" || g.by !== "run" && d.do === "go" || ON_THE_WAY.test(d.do) || g.by === "ride" && /^(?:ride|drive|row|go)$/.test(d.do)) || CAUGHT.test(d.do) && one(d.to) && d.to === g.who && out.some((h) => h.who === d.who && h.after === g.who))) { g.b = d.at; delete g.open; }
    const mine = out.find((g) => g.open && g.who === d.who), start = (g: Omit<Going, "a" | "b" | "who" | "deed">) => { if (mine && mine.by === g.by) { if (g.after) mine.after = g.after; return; } if (mine) { mine.b = d.at; delete mine.open; } out.push({ who: d.who, ...g, a: d.at, b: last, deed: d.n, open: true }); };
    const rides = /^(?:run|follow|go|come)$/.test(d.do) ? [d.with, nowOf(told.is[d.who], d.at)?.of].find((x) => !!x && !one(x) && VEHICLE.test(words(x)) && (aboard(nowOf(told.is[d.who], d.at), x) || aboard(d.end, x))) : undefined; if (rides) start({ by: "ride", on: rides, ...(one(d.to) ? { after: d.to } : {}) });
    else if (d.do === "run" || d.do === "follow") { const to = one(d.to) ? d.to! : undefined, flees = to ? runsAt(to, d.at) : false; if (to ? flees : d.do === "run" && (!d.to || place(d.to))) start({ by: "run", ...(to ? { after: to } : {}) }); else if (mine) { mine.b = d.at; delete mine.open; } }
    else if (d.do === "go" && (!d.to || place(d.to)) && !/* (who wades is in the water of this place, not on a road that runs past) */ depthIn(rec.places.find((p) => p.id === rec.beats.find((b) => b.s === d.at.s)?.place)?.what ?? "")) start({ by: "walk" });
    else if (/^(?:ride|drive|row)$/.test(d.do)) { const now = nowOf(told.is[d.who], d.at), on = now?.of ?? d.with; if (on && !one(on) && (aboard(now, on) || aboard(d.end, on))) start({ by: "ride", on }); }
  }
  /* a new pose, another place or being gone ends it as well; and whoever ran after somebody who is no longer there to run after */ for (const g of out) for (const s of told.is[g.who] ?? []) { if (!before(g.a, s.a) || !before(s.a, g.b)) continue; if (g.by === "ride" ? aboard(s.v, g.on!) : /^(?:stand|fly)$/.test(s.v.pose) && !(s.v.rel === "on" || s.v.rel === "in" || s.v.rel === "under")) continue; if (g.by === "run" && s.v.pose === "stand" && place(s.v.of)) continue; g.b = s.a; delete g.open; break; }
  for (const g of out) { const prey = g.after ? out.filter((q) => q.who === g.after && !before(g.a, q.a)).pop() : undefined; if (prey && before(prey.b, g.b)) { g.b = prey.b; delete g.open; } }
  /* (nobody gets off while it rolls: with the first who steps down it stands, till it is told to drive on) */ for (const g of out) if (g.by === "ride") for (const c of rec.cast) for (const s of told.is[c.id] ?? []) if (c.id !== g.who && aboard(s.v, g.on!) && before(g.a, s.b) && before(s.b, g.b) && !aboard(nowOf(told.is[c.id], { s: s.b.s, k: s.b.k + 0.01 }), g.on!)) { g.b = s.b; delete g.open; }
  /* (nor does anybody get on: it has come alongside, and stands till it is told to go on) */ for (const g of out) if (g.by === "ride") for (const c of rec.cast) for (const s of told.is[c.id] ?? []) if (c.id !== g.who && aboard(s.v, g.on!) && before(g.a, s.a) && before(s.a, g.b)) { g.b = { s: s.a.s, k: 0 }; delete g.open; }
  /* (over the gap and away: whoever ran after them stops at the edge) */ for (const g of out) if (g.after) { const d = deeds.find((x) => x.who === g.after && x.do === "jump" && place(x.to) && before(g.a, x.at) && before(x.at, g.b) && !deeds.some((y) => y.who === g.who && y.do === "jump" && y.to === x.to && before(x.at, y.at))); if (d) { g.b = { s: d.at.s, k: Math.min(1, d.at.k + 0.5) }; delete g.open; } }
  /* (two who set out together on foot stop together) */ for (const g of out) if (g.by === "walk" && g.open) { const q = out.find((x) => x !== g && x.by === "walk" && !x.open && x.a.s === g.a.s && before(g.a, x.b)); if (q) { g.b = q.b; delete g.open; } }
  /* (somebody alone who says something has stopped to say it; in a chase it is shouted running, and two on their way talk as they go) */ for (const g of out) if (/* (or to listen to somebody who stands there) */ g.by !== "ride") for (const s of rec.sentences) if (s.says && rec.cast.some((c) => c.id === s.says) && s.n > g.a.s && s.n <= g.b.s && !out.some((q) => q !== g && q.by === g.by && !before(q.b, { s: s.n, k: 0 }) && q.a.s <= s.n)) { g.b = { s: s.n, k: 0 }; delete g.open; break; }
  return out.filter((g) => before(g.a, g.b));
}

/** what kind of country a place is, by its own id, words and things; inside a house nobody runs far */
const COUNTRY: [Region, RegExp][] = [["roofs", /\b(?:roofs?|rooftops?|terrace)\b/], ["forest", /\b(?:forest|jungle|woods?|grove|mangroves?)\b/], ["beach", /\b(?:beach|seaside|shore|coast)\b/], ["field", /\b(?:fields?|paddy|meadow|park|farm|playground|hill|desert)\b/], ["highway", /\b(?:highway|motorway)\b/], ["village", /\b(?:village|yard|path|garden)\b/], ["river", /\b(?:river|bank|lake|canal)\b/], ["city", /\b(?:streets?|roads?|city|town|alleys?|lanes?|market|bazaar|square|bridge|pavement|sidewalk|station)\b/]];
export function countryOf(rec: Rec, place: string): Region | undefined { const p = rec.places.find((x) => x.id === place); if (!p || p.in) return undefined; const own = words(p.id).toLowerCase(), all = `${own} ${p.what}`.toLowerCase(); return (/^(?:road|path|lane|way|place|outside)$/.test(own) ? undefined : COUNTRY.find(([, rx]) => rx.test(own))?.[0]) ?? COUNTRY.find(([, rx]) => rx.test(all))?.[0]; }
const lightOf = (S: Scene) => { const own = (S.t.staging?.sets?.[S.set] as { light?: string } | undefined)?.light; if (own) return own === "night" || own === "evening" ? own : own === "dusk" || own === "sunset" ? "evening" : "day"; const t = `${nowOf(S.told.time, S.a) ?? ""} ${S.o.rec.places.find((p) => p.id === S.place)?.what ?? ""}`; return /night|midnight|dark/.test(t) ? "night" : /evening|dusk|sunset|dawn/.test(t) ? "evening" : "day"; };

/**
 * What was just run through stays in the body: for two sentences after a chase, and while somebody hangs over an edge, whoever
 * has no feeling of their own in the record keeps the tension (out of breath, looking back), and no hands on the hips.
 */
function tension(S: Scene, shot: Shot): Shot {
  const { rec } = S.o, ran = goings(S.told, rec).filter((g) => g.by === "run" && before(g.a, S.b) && !before({ s: g.b.s + 2, k: 1 }, S.a)), hunts = ran.filter((g) => g.after), hangs = rec.cast.some((c) => nowOf(S.told.is[c.id], S.a)?.pose === "hang" || nowOf(S.told.is[c.id], S.b)?.pose === "hang"); if (!hunts.length && !hangs || !shot.actors) return shot;
  const here = Object.keys(shot.actors), preyHere = hunts.some((g) => here.includes(S.who(g.after!)[0])), actors = { ...shot.actors };
  for (const w of here) { const id = groupOf(w, rec), l = actors[w], k0 = l[0]; if (isMob(w, rec) || !k0 || k0.t !== 0 || k0.mood || nowOf(S.told.feel[id], S.a) || /lie|sleep/.test(`${k0.pose ?? ""}`)) continue; const hunter = hunts.some((g) => g.who === id), prey = hunts.some((g) => g.after === id); if (hunter || prey || hangs) actors[w] = [{ ...k0, mood: hunter && preyHere ? "angry" : "nervous" } as ActorKey, ...l.slice(1)]; }
  return { ...shot, actors };
}
/** the last thing said about a shot: is it one of those the picture travels through? */
export function motionEnd(S: Scene, shot: Shot): Shot { const out = travels(S, shot); return out !== shot || S.low || shot.travel || shot.combat || shot.routine || shot.world?.arena ? out : tension(S, shot); }
function travels(S: Scene, shot: Shot): Shot {
  if (S.low || shot.travel || shot.combat || shot.routine || shot.world?.arena) return shot; const { rec } = S.o, region = countryOf(rec, S.place); if (!region) return shot;
  const now = goings(S.told, rec).map((g) => ({ ...g, s0: S.at(g.a), s1: S.at(g.b) })).filter((g) => g.s0 <= S.sec * 0.8 && g.s1 > S.sec * 0.55 && nowOf(S.told.is[g.who], S.b)?.place === S.place); if (!now.some((g) => g.s0 <= S.sec * 0.4)) return shot;
  const by = now.some((g) => g.by === "ride") ? "ride" : now.some((g) => g.by === "run") ? "run" : "walk", go = now.filter((g) => g.by === by || by === "ride" && g.by === "run"), names = (id: string) => S.who(id), stop = Math.min(...go.map((g) => (g.s1 >= S.sec ? S.sec : g.s1))), mine = new Set(go.flatMap((g) => names(g.who)));
  /* (a walk ends where the text says what lies there: on a road that goes by nothing lies anywhere) */ if (by === "walk" && S.told.see.some((m) => / lies$/.test(m.what) && S.C.at(m.a).scene === S.i)) return shot;
  // whoever does or says something here without going along keeps the picture where it is; so does a deed at a thing of the place
  const here = S.told.deeds.filter((d) => S.C.at(d.at).scene === S.i), sc = S.t.scenes[S.i], says = !sc.narrated && sc.speaker ? names(sc.speaker) : [], rider = (w: string) => by === "ride" && go.some((g) => g.on && aboard(nowOf(S.told.is[groupOf(w, rec)], S.a), g.on!));
  const person = (id: string | undefined) => !id || rec.cast.some((c) => c.id === id); if (here.some((d) => names(d.who).some((w) => !mine.has(w) && !rider(w)) || !person(d.to) && !!pieceAt(S.L, d.to!)) || says.some((w) => !mine.has(w) && !rider(w))) return shot;
  if (region === "roofs" && here.some((d) => /^(?:jump|climb|slip|fall)$/.test(d.do))) return shot;
  if ([...mine].some((w) => (nowOf(S.told.is[groupOf(w, rec)], S.b)?.pose ?? "gone") === "gone" && stop >= S.sec * 0.85)) return shot;
  return by === "ride" ? onWheels(S, shot, go, region, stop) : onFoot(S, shot, go, [...mine].filter((w) => !isMob(w, rec)), by, region, stop);
}
type Now = Going & { s0: number; s1: number };
/** a ride goes on: its people on it, the country going by, wheels and pedals turning. A second one may be in it, and whoever runs before them or after them on foot */
function onWheels(S: Scene, shot: Shot, go: Now[], region: Region, stop: number): Shot {
  const { rec } = S.o, cars = [...new Set(go.flatMap((g) => g.on ?? []))], foot = go.filter((g) => !g.on), feet = [...new Set(foot.flatMap((g) => S.who(g.who)))], id = (car: string) => pieceId(car).replace(/[^a-z]/g, "") || "ride", rides = (car: string, m: Mark) => rec.cast.flatMap((c) => (isMob(c.id, rec) ? [] : aboard(nowOf(S.told.is[c.id], m), car) ? S.who(c.id) : []));
  if (!cars.length || cars.length > 2 || cars.length + feet.length > 3 || cars.length > 1 && cars.some(isBoat) !== cars.every(isBoat)) return shot; const crews = new Map(cars.map((c) => [c, rides(c, S.a)])), crew = [...crews.values()].flat(), end = cars.flatMap((c) => rides(c, S.b)), all = [...crew, ...feet];
  // (getting on, getting off and who stands by the road are the set's business)
  // (somebody who is not with them is somewhere here to be come to, to be called or left: that needs the place itself)
  if (rec.cast.some((c) => !isMob(c.id, rec) && !S.who(c.id).some((w) => all.includes(w)) && (nowOf(S.told.is[c.id], S.b)?.pose ?? "gone") !== "gone")) return shot;
  // (whoever steps down in this scene, or is on something else for a while, needs the set as well)
  if (crew.some((w) => S.told.is[groupOf(w, rec)]?.some((q) => S.at(q.a) <= S.sec - 0.05 && S.at(q.b) > 0.05 && !cars.some((c) => aboard(q.v, c))))) return shot;
  if ([...crews.values()].some((l) => !l.length || l.length > 3) || crew.join() !== end.join() || [...S.mem.men.values()].some((m) => m.loc.kind !== "off" && !all.includes(m.who))) return shot;
  // who is after whom: those who flee are in front
  const units = [...cars.map((c) => ({ who: crews.get(c)!, car: c as string | undefined })), ...feet.map((w) => ({ who: [w], car: undefined }))], flees = (u: (typeof units)[number]) => go.some((g) => g.after && S.who(g.after).some((w) => u.who.includes(w))); units.sort((a, b) => Number(flees(b)) - Number(flees(a)) || Number(!!b.car) - Number(!!a.car));
  const spread = units.length > 1 ? 560 / (units.length - 1) : 0, chase = go.some((g) => g.after), at = new Map(units.map((u, k) => [u, units.length > 1 ? 820 - k * spread : 540])), size = units.length > 1 ? 0.8 : undefined;
  const make = (car: string, cx: number): Travel | undefined => { const boat = isBoat(car), t = [car, ...words(car).split(" ").reverse()].map((w) => readTravel({ carrier: w, told: true, id: id(car), cx, ...(size ? { size } : {}), through: [boat ? "river" : region === "river" || region === "roofs" ? "city" : region], speed: boat ? 170 : /car|bus|train|motor|scooter/.test(car) ? 760 : 430, dir: 1, light: lightOf(S), traffic: chase ? 0.1 : 0.25 })).find((x) => x && x.carrier !== "feet"); return t && t.view !== "window" ? t : undefined; };
  const T1 = stop < S.sec - 0.1 ? S.T(stop) : 1, actors: Record<string, ActorKey[]> = {}, fleet: Travel[] = [], off = (w: string) => (shot.actors?.[w] ?? [{ t: 0 } as ActorKey]).map((k) => { const { walk: _w, by: _b, at: _a, ...more } = k as ActorKey & Record<string, unknown>; return { ...more } as ActorKey & Record<string, unknown>; });
  for (const u of units) if (u.car) {
    const car = u.car, v = make(car, Math.round(at.get(u)!)); if (!v) return shot; const drives = go.find((g) => g.on === car && u.who.includes(S.who(g.who)[0])), first = S.mem.crew.get(car)?.find((w) => u.who.includes(w)) ?? (drives ? S.who(drives.who)[0] : u.who[0]), driver = u.who.length > 1 || !/bus|train|launch/.test(car) ? first : undefined;
    if (driver) v.driver = driver; v.riders = u.who.filter((w) => w !== driver); fleet.push(v);
    for (const w of u.who) actors[w] = off(w).map((q) => { if (q.t === 0) { q.at = `@540,1500:on.${id(car)}.${w === driver ? "drive" : "ride"}`; q.face = 1; if (chase && !q.mood) q.mood = flees(u) ? "nervous" : "angry"; } return q as ActorKey; });
  }
  const [travel, ...more2] = fleet; if (more2.length) travel.with = more2; if (T1 < 1) travel.speedKeys = [{ t: 0, v: 1 }, { t: Math.max(0, T1 - 0.25), v: 1 }, { t: T1, v: 0 }, { t: 1, v: 0 }];
  for (const u of units) if (!u.car) { const [w] = u.who, x = Math.round(at.get(u)! + (flees(u) ? 60 : -60)), m = S.mem.men.get(w); actors[w] = off(w).filter((q) => q.t === 0 || Object.keys(q).length > 1).map((q) => { delete q.face; if (q.t === 0) { Object.assign(q, { at: `@${x},${ROW}`, face: 1, pose: "stand", mood: q.mood ?? (chase ? (flees(u) ? "nervous" : "angry") : "happy") }); } else delete q.pose; return q as ActorKey; }); (travel.gait ??= {})[w] = "run"; if (chase) (travel.drift ??= {})[w] = flees(u) ? -70 : 70; if (m) { m.loc = { kind: "floor", x: (x - 540) / 358, at: `@${x},${ROW}` }; m.face = 1; m.is = { pose: "stand" }; S.mem.seen.add(w); } }
  const { world: _w, lays, crowds: _c, steps, binds: _b, ...more } = shot as Shot & { crowds?: unknown }, worn = lays?.filter((l) => all.some((w) => l.at?.startsWith(`${w}.`))) ?? []; return { ...more, ...(worn.length ? { lays: worn } : {}), ...(steps && !feet.length ? { steps } : {}), ...(feet.length ? {} : _b ? { binds: _b } : {}), actors, travel } as Shot;
}
function onFoot(S: Scene, shot: Shot, go: Now[], who: string[], by: "run" | "walk", region: Region, stop: number): Shot {
  const { rec } = S.o, first = (id: string) => S.who(id)[0], chase = go.find((g) => g.after && go.some((q) => q.who === g.after)), dir = 1; if (!who.length || who.length > 4) return shot;
  // where each is across the picture, from the front of it backwards
  const at = new Map<string, [number, number]>();
  if (chase) {
    const prey = go.find((q) => q.who === chase.after)!, all = goings(S.told, rec).filter((g) => g.who === chase.who && g.after === chase.after), a = all[0]?.a ?? chase.a, caught = S.told.deeds.some((d) => d.who === chase.who && d.to === chase.after && CAUGHT.test(d.do) && before(a, d.at)), away = !caught && S.told.is[chase.after!]?.some((s) => s.v.pose === "gone" && before(a, s.a));
    // (the way between them runs evenly from the first picture of the chase to its end)
    const len = (m: Mark) => m.s + m.k, share = (m: Mark) => Math.max(0, Math.min(1, (len(m) - len(a)) / Math.max(0.5, len(prey.b) - len(a)))) ** 0.5, [wide, near] = away ? [360, 620] : [620, caught ? 300 : 340], gap = (m: Mark) => wide + (near - wide) * share(m), g0 = gap(S.a) + /* (they come running into the picture) */ (S.at(a) >= -0.05 ? 90 : 0), g1 = gap(S.b), back = [...new Set(go.filter((g) => g.after === chase.after).flatMap((g) => S.who(g.who)))];
    at.set(first(prey.who), [525 + g0 / 2, (g1 - g0) / 2]); back.forEach((w, k) => at.set(w, [525 - g0 / 2 - k * 190, -(g1 - g0) / 2]));
  }
  const rest = who.filter((w) => !at.has(w)), step = rest.length > 2 ? 270 : 360; rest.forEach((w, k) => at.set(w, at.size && chase ? [900 - k * 200, 0] : [540 + ((rest.length - 1) / 2 - k) * step, 0]));
  // whoever stood there and does not come along stays behind: those who run start clear of them, and the picture leaves them
  const left = [...S.mem.men.values()].filter((m) => !who.includes(m.who) && m.loc.kind !== "off" && shot.actors?.[m.who]).map((m) => m.who), rear = Math.max(-1e4, ...left.map((w) => 540 + S.mem.men.get(w)!.loc.x * 358 + 210)), ahead = Math.min(...[...at.values()].map(([x]) => x));
  if (rear > ahead) for (const [w, [x, d]] of at) at.set(w, [x + Math.min(420, rear - ahead), d - Math.min(420, rear - ahead)]);
  const T1 = stop < S.sec - 0.1 ? S.T(stop) : 1, actors: Record<string, ActorKey[]> = {};
  for (const w of who) {
    const [x, d] = at.get(w)!, l = shot.actors?.[w] ?? [], m = S.mem.men.get(w), prey = chase && first(chase.after!) === w; const keep = l.flatMap((k): ActorKey[] => { const { at: _a, walk: _w, by: _b, face: _f, pose, look: _l, ...more } = k as ActorKey & Record<string, unknown>; const late = T1 < 1 && k.t >= T1 && pose !== undefined && !/sit|lie/.test(pose); return Object.keys(more).length > 1 || late ? [{ ...more, ...(late ? { pose } : {}) } as ActorKey] : []; });
    const head = keep.filter((k) => k.t <= 0).reduce((p, k) => ({ ...p, ...k }), {} as Partial<ActorKey>); actors[w] = [{ mood: chase ? (prey ? "nervous" : "angry") : "happy", ...head, t: 0, at: `@${Math.round(x)},${ROW}`, face: dir, pose: "stand" } as ActorKey, ...keep.filter((k) => k.t > 0)];
    if (m) { m.loc = { kind: "floor", x: (x + d - 540) / 358, at: `@${Math.round(x + d)},${ROW}` }; m.face = dir; m.is = { pose: "stand" }; S.mem.seen.add(w); }
  }
  for (const w of left) { const k0 = shot.actors![w].find((k) => k.t === 0); const p = /^@(-?\d+),(\d+)/.exec(`${k0?.at ?? ""}`), near = p ? who.map((q) => at.get(q)![0]).find((x) => Math.abs(x - +p[1]) < 215) : undefined; actors[w] = [{ ...k0, t: 0, ...(p && near !== undefined ? { at: `@${Math.round(near - 235)},${p[2]}` } : {}) } as ActorKey]; S.mem.men.get(w)!.loc = { kind: "off", x: -2.6, at: "offLeft" }; }
  const drift = Object.fromEntries(who.map((w) => [w, Math.round(at.get(w)![1])]).filter(([, v]) => v)), keys = T1 < 1 ? [{ t: 0, v: 1 }, { t: Math.max(0, T1 - 0.12), v: 1 }, { t: Math.min(1, T1 + 0.04), v: 0 }, { t: 1, v: 0 }] : undefined;
  const travel = readTravel({ carrier: "feet", told: true, through: [region], speed: by === "run" ? 720 : 300, dir, light: lightOf(S), traffic: 0, gait: Object.fromEntries(who.map((w) => [w, by])), drift, ...(left.length ? { roadside: left } : {}), ...(keys ? { speedKeys: keys } : {}) }) as Travel;
  const { world: _w, binds: _b, crowds: _c, lays, steps, ...more } = shot as Shot & { crowds?: unknown }, /* (what is on their head, back or shoulder goes along) */ worn = lays?.filter((l) => who.some((w) => l.at?.startsWith(`${w}.`))) ?? [], ours = steps?.filter((s) => who.includes(s.who) && s.do !== "jump" && (!s.target || s.target.startsWith("self.") || who.some((w) => s.target!.startsWith(w)))) ?? [];
  // the one in front looks back over the shoulder once
  if (chase && S.sec > 2) ours.push({ t: S.T(S.sec * 0.45), d: S.T(0.8), who: first(chase.after!), do: "look", target: first(chase.who) });
  return { ...more, actors, travel, ...(worn.length ? { lays: worn } : {}), ...(ours.length ? { steps: ours.sort((p, q) => p.t - q.t) } : {}) } as Shot;
}
