import type { ActorKey, Shot } from "../../../remotion/stage/types";
import { readTravel, type Region, type Travel } from "../../../remotion/stage/travel";
import { before, nowOf } from "../play";
import type { Mark } from "../types";
import { groupOf, type Scene } from "./scene";
import { isMob, pieceAt, ROW, WATERY, words } from "./spots"; import { solid } from "./moves"; import { bodiesEnd } from "../poses";
import { isBoat } from "./world";
import { pieceId } from "../../studio/brief";
import { aboard, CAUGHT, countryOf, goings, type Going } from "../goings"; export { goings, type Going };
const lightOf = (S: Scene) => { const own = (S.t.staging?.sets?.[S.set] as { light?: string } | undefined)?.light; if (own) return own === "night" || own === "evening" ? own : own === "dusk" || own === "sunset" ? "evening" : "day"; const t = `${nowOf(S.told.time, S.a) ?? ""} ${S.o.rec.places.find((p) => p.id === S.place)?.what ?? ""}`; return /night|midnight|dark/.test(t) ? "night" : /evening|dusk|sunset|dawn/.test(t) ? "evening" : "day"; };
/** For two sentences after a chase, and while somebody hangs over an edge, whoever has no feeling of their own keeps the tension: out of breath, looking back. */
function tension(S: Scene, shot: Shot): Shot {
  const { rec } = S.o, ran = goings(S.told, rec).filter((g) => g.by === "run" && before(g.a, S.b) && !before({ s: g.b.s + 2, k: 1 }, S.a)), hunts = ran.filter((g) => g.after), hangs = rec.cast.some((c) => nowOf(S.told.is[c.id], S.a)?.pose === "hang" || nowOf(S.told.is[c.id], S.b)?.pose === "hang"); if (!hunts.length && !hangs || !shot.actors) return shot;
  const here = Object.keys(shot.actors), preyHere = hunts.some((g) => here.includes(S.who(g.after!)[0])), actors = { ...shot.actors };
  for (const w of here) { const id = groupOf(w, rec), l = actors[w], k0 = l[0]; if (isMob(w, rec) || !k0 || k0.t !== 0 || k0.mood || nowOf(S.told.feel[id], S.a) || /lie|sleep/.test(`${k0.pose ?? ""}`)) continue; const hunter = hunts.some((g) => g.who === id), prey = hunts.some((g) => g.after === id); if (hunter || prey || hangs) actors[w] = [{ ...k0, mood: hunter && preyHere ? "angry" : "nervous" } as ActorKey, ...l.slice(1)]; }
  return { ...shot, actors };
}
/** the last thing said about a shot: is it one of those the picture travels through? */
export function motionEnd(S: Scene, shot0: Shot): Shot { /* (what drives here is the machine itself, never its drawing on top of it; and a stage of solid things has real water, no drawing of a pond for them to vanish behind) */ const own = new Set([...S.mem.cars.keys()].map((c) => S.drawn(c) ?? c)), lays = shot0.lays?.filter((l) => !own.has(l.thing) && !(S.mem.tr.wade && solid(S) && WATERY.test(words(l.thing)))).map((l) => (S.mem.tr.wade && WATERY.test(words(l.thing)) ? /* (on a page who swims is seen on the blue) */ { ...l, hung: true } : l)), shot = lays && (S.mem.tr.wade || lays.length !== shot0.lays!.length) ? { ...shot0, lays } : shot0; /* (a cook drew the cake nearer: who is up on it is where it is) */ for (const m of S.mem.men.values()) { const l = m.loc.up ? shot.lays?.find((q) => q.at === m.loc.of && !!q.dx && (S.told.is[m.who] ?? S.told.is[m.who.replace(/\d$/, "")])?.some((v) => !!v.v.of && S.drawn(v.v.of) === q.thing)) : undefined; if (l) for (const q of shot.world?.supports ?? []) if (q.who === m.who && q.path) q.path = q.path.map((k) => (k.at[1] > 0.05 ? { ...k, at: [k.at[0] + l.dx! / 357, k.at[1], k.at[2]] as typeof k.at } : k)); }
  bodiesEnd(S, shot); const out = travels(S, shot); return out !== shot || S.low || shot.travel || shot.combat || shot.routine || shot.world?.arena ? out : tension(S, shot); }
function travels(S: Scene, shot: Shot): Shot {
  if (S.low || shot.travel || shot.combat || shot.routine || shot.world?.arena) return shot; const { rec } = S.o, region = countryOf(rec, S.place); if (!region) return shot;
  const now = goings(S.told, rec).map((g) => ({ ...g, s0: S.at(g.a), s1: S.at(g.b) })).filter((g) => g.s0 <= S.sec * 0.8 && g.s1 > S.sec * 0.55 && nowOf(S.told.is[g.who], S.b)?.place === S.place); if (!now.some((g) => g.s0 <= S.sec * 0.4)) return shot;
  const by = now.some((g) => g.by === "ride") ? "ride" : now.some((g) => g.by === "run") ? "run" : "walk", go = now.filter((g) => g.by === by || by === "ride" && g.by === "run"), names = (id: string) => S.who(id), stop = Math.min(...go.map((g) => (g.s1 >= S.sec ? S.sec : g.s1))), mine = new Set(go.flatMap((g) => names(g.who)));
  /* (a walk ends where the text says what lies there: on a road that goes by nothing lies anywhere) */ if (by === "walk" && S.told.see.some((m) => / lies$/.test(m.what) && S.C.at(m.a).scene === S.i)) return shot;
  // whoever does or says something here without going along keeps the picture where it is; so does a deed at a thing of the place
  const here = S.told.deeds.filter((d) => S.C.at(d.at).scene === S.i), sc = S.t.scenes[S.i], says = !sc.narrated && sc.speaker ? names(sc.speaker) : [], rider = (w: string) => by === "ride" && go.some((g) => g.on && aboard(nowOf(S.told.is[groupOf(w, rec)], S.a), g.on!));
  const person = (id: string | undefined) => !id || rec.cast.some((c) => c.id === id); if (here.some((d) => names(d.who).some((w) => !mine.has(w) && !rider(w)) || !person(d.to) && !!pieceAt(S.L, d.to!)) || says.some((w) => !mine.has(w) && !rider(w))) return shot;
  /* (a set of clay stays where it is: who walks there walks through it, and the camera cuts) */ if (by === "walk" && S.t.template === "clay") return shot;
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
