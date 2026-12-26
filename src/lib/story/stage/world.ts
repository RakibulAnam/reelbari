import type { Shot } from "../../../remotion/stage/types";
import type { Force, WorldBlock } from "../../../remotion/world/types";
import { depthIn, fords, INTO_WATER } from "../rules";
import type { Rec, Told } from "../types";
import { pieceId } from "../../studio/brief";
import { before } from "../play";
import { adrift, deepDown, freeOf, isOther, mountFor, underfoot, type Mount } from "../../studio/mount";
import { VEHICLE } from "../repair"; import { fallen } from "../bridge";
import { crowdOf, glad } from "./crowd";
import type { Scene } from "./scene";
import { OF_SEA } from "../kinds"; import { HIGH, isAnimal, WATERY, words } from "./spots";
import { isCart, lowHere, onCart } from "./supports";

/** Water, high ground and vehicles of a place, from the record (STORY 5.5). */
export type Terrain = {
  /** somebody stands high in this place: how high, and where the edges of the gap are (metres across) */
  high?: { h: number; ids: string[]; far?: string; left?: [number, number]; right: [number, number] };
  /** a boat is used here: the ground is water */
  sea?: boolean;
  /** somebody is in the water of this place: it lies behind the people on foot */
  wade?: boolean;
  /** everybody here stands in it, up to there (rules.ts depthIn) */
  deep?: string;
  /** as deep as the script says the flood gets */
  rises?: string;
  /** that water came over land: brown, with a town behind it */
  mud?: boolean;
  /** ground that belongs to a piece of the set and is drawn by it (the steps of a staircase, moves.ts) */
  more?: NonNullable<WorldBlock["surfaces"]>;
  vehicles: string[];
  /** the place is on something that carries it: that is the floor, at height 0 (studio/mount.ts) */
  mount?: Mount;
  /** nothing holds them down here: they hang and drift */
  adrift?: "open" | "cabin" | "deep";
};
/** a vehicle in the words the machine builder reads (remotion/world/kits). A boat is asked for as an open one: under its roof nobody sees who sits in it */
/** a place on it for everybody who is on it in this story, the same machine all through */
const seatsFor = (S: Scene, car: string): string => { const n = S.o.rec.cast.reduce((k, c) => k + (S.told.is[c.id]?.some((q) => q.v.of === car && /^(?:on|in|undefined)$/.test(`${q.v.rel}`)) ? S.who(c.id).length : 0), 0); return n > 1 ? ` for ${Math.min(4, n)}` : ""; };
const DYE = /\b(?:red|blue|green|yellow|white|black|orange|pink|purple|brown|gr[ea]y)\b/i;
/** a blue bus is blue: the colour the story gives it stands before its name */ const dyed = (name: string, said: string | undefined) => { const c = DYE.exec((said ?? "").split(",")[0])?.[0].toLowerCase(); return c ? `${c} ${name.replace(DYE, "").trim()}` : name; };
/** a boat is what drives it: an engine, a sail, or, when nobody says so, the hands of whoever is in it */ const boatWords = (said: string): string => (/\bjet ?ski/.test(said) ? "jet ski" : /\b(?:motor|speed|engine|power|life|rescue|patrol|racing)[a-z]*\b/.test(said) ? "speedboat" : /\b(?:sail\w*|yacht|catamaran)\b/.test(said) ? "sailboat" : /\braft\b/.test(said) ? "raft" : "open wooden boat with a paddle");
export const machineWords = (id: string, what = ""): string => (/boat|canoe|raft|dinghy|kayak|yacht/.test(id) ? boatWords(`${id} ${what}`.replace(/-/g, " ").toLowerCase()) : /scoot|moped/.test(id) ? "red scooter" : /tuk-?tuk/.test(id) ? "cng" : /motor/.test(id) ? "motorbike" : /cycle|bike/.test(id) ? "bicycle" : /school-?bus/.test(id) ? "yellow school bus" : /(?:^|-)(?:truck|lorry)$/.test(id) && !/fire/.test(id) ? "blue truck" : id.replace(/-/g, " "));
export const isBoat = (id: string) => /boat|canoe|raft|dinghy|kayak|yacht|ship|ferry/.test(id);
/** floor heights: a story on roofs only needs the gap to be seen, a flooded one needs air between the water and the eaves */
const ROOF = 2.3, EAVE = 1.7;

/** swimming, or standing in a lake or a river */
export const inWater = (v: { pose: string; rel?: string; of?: string }): boolean => /^(?:swim|float)$/.test(v.pose) || v.rel === "in" && !!v.of && WATERY.test(words(v.of)) && !/bank|side|shore/.test(v.of);
/** ... and by the part of the body: grown-ups in the drawn styles have half the legs */
const PARTS: Record<string, [number, number]> = { ankle: [0.1, 0.08], knee: [0.46, 0.3], waist: [0.95, 0.62], chest: [1.22, 0.82], neck: [1.42, 1.02] };
const deepAt = (S: Scene, part: string): number => PARTS[part][/^(?:clay|rubberHose|notebookDoodle|nakshiKantha)$/.test(S.t.template) ? 1 : 0];
/** what the script says while the story is in this place */
export const saidIn = (rec: Rec, place: string): string => { /* (a blueprint has said what the place is like: its words are not read again) */ if (rec.told) return ""; let at = rec.beats[0]?.place ?? ""; const of = new Map(rec.beats.map((b) => [b.s, b.place])); return rec.sentences.filter((s) => (at = of.get(s.n) ?? at) === place).map((s) => `${s.text} ${s.seen ?? ""}`).join(" "); };
/** where a sentence plays: where the last one to move is when it ends (a gull may still stand in the place before) */
const sceneAt = (told: Told, n: number): string | undefined => Object.values(told.is).flat().filter((q) => !before({ s: n, k: 1 }, q.a) && !before(q.b, { s: n, k: 1 })).reduce<Told["is"][string][number] | undefined>((b, q) => (!b || before(b.a, q.a) ? q : b), undefined)?.v.place;
/** what drives or sails, a tuk-tuk too */
const RIDE = new RegExp(`${VEHICLE.source}|tuk ?tuk`);
export function terrainOf(told: Told, p: { id: string; what: string; in: boolean; has: readonly string[] }, said = ""): Terrain {
  const place = p.id, has = p.has, /* (a cart that somebody of the story pulls is seen whole, from the side, with who pulls it) */ drawn = told.deeds.some((d) => d.do === "pull" && d.to && /(?:^|-)(?:cart|wagon|carriage|van)$/.test(d.to)), mount = drawn ? undefined : mountFor(told, p), /* (over the rail of a deck there is a drop: that is drawn as an edge) */ over = mount?.part === "deck" && Object.values(told.is).some((l) => l.some(({ v }) => v.place === place && v.pose === "hang" && HIGH.test(v.of ?? ""))); if (mount && !over) return { mount: mount.over === "water" && [...has, p.what].some((h) => isOther(h, mount)) ? { ...mount, what: `${mount.what} +ship` } : mount, /* (what drives, lands or is ridden on a deck is there; never what the deck belongs to) */ vehicles: mount.part !== "deck" ? [] : [...new Set([...Object.values(told.is).flatMap((l) => l.filter(({ v }) => v.place === place && !!v.of && /^(?:in|on)$/.test(`${v.rel}`)).map(({ v }) => v.of!)), ...told.deeds.filter((d) => sceneAt(told, d.at.s) === place).map((d) => d.who), ...has])].filter((id) => /(?:^|-)(?:tram|bus|car|van|truck|lorry|taxi|jeep|scooter|bi?cycle|bike|motor-?bike|rickshaw|cng|cart)$/.test(id)) };
  const edge = Object.values(told.is).some((l) => l.some(({ v }) => v.place === p.id && v.pose === "stand" && /^(?:at|beside)$/.test(v.rel ?? "") && WATERY.test(words(v.of ?? "")))), free = !p.in && !edge && deepDown(`${p.id}, ${p.what}`) ? "deep" as const : adrift(`${p.id}, ${p.what}`, p.in); if (free) return { adrift: free, vehicles: [] };
  const used = new Set<string>(), sea0 = told.world.some((w) => w.v.what === "flood" && w.v.place === place), ofs = Object.values(told.is).flatMap((l) => l.filter((s) => s.v.place === place && s.v.of).map((s) => s.v)), near = new Set([...ofs.map((v) => v.of!), ...told.deeds.map((d) => d.to ?? ""), ...told.deeds.map((d) => d.with ?? "")]);
  for (const d of told.deeds) if (!(d.who in told.is) && !has.includes(d.who) && RIDE.test(d.who.replace(/-/g, " ")) && !ofs.some((v) => v.of === d.who) && (sceneAt(told, d.at.s) ?? place) === place) used.add(d.who);
  for (const d of told.deeds) near.add(d.who); for (const id of [...has, ...ofs.map((v) => v.of!)]) if (RIDE.test(id.replace(/-/g, " ")) && near.has(id) && /* (its load is a piece, and the cart with it) */ !(isCart(id) && has.some((h) => onCart(told, has, h)))) used.add(id);
  /* (a launch field, a bus stop is a place) */ for (const id of used) if (/-(?:field|pad|site|stop|stand|station|yard|park|track|road|lane)$/.test(id) || /* (what sails or drives outside is in no room, unless somebody is in it there) */ p.in && !has.includes(id) && !ofs.some((v) => v.of === id)) used.delete(id);
  const drives = (id: string) => told.deeds.some((d) => /^(?:drive|ride)$/.test(d.do) && d.who in told.is && [d.to, d.with, d.end?.of].includes(id)), /* (whoever is driven goes ahead of what only stands there) */ vehicles = [...used].sort((a, b) => +drives(b) - +drives(a)), sea = (sea0 || WATERY.test(place) || /* ("a small boat on rough water") */ !p.in && WATERY.test(p.what) || has.some((h) => WATERY.test(h))) && vehicles.some(isBoat), /* (animals alone up there make no gap between two roofs: they sit on the piece) */ people = Object.entries(told.is).some(([w, l]) => !isAnimal(w.replace(/\d$/, "")) && l.some(({ v }) => v.place === place && !!v.of && HIGH.test(v.of))), highs = [...new Set([...(HIGH.test(place) ? [place] : []), ...ofs.filter((v) => people && HIGH.test(v.of!) && !lowHere(told, place, v.of!) && (v.rel === "on" || v.pose === "hang" || v.pose === "fly")).map((v) => v.of!)])], hangs = ofs.some((v) => v.pose === "hang" && HIGH.test(v.of!)), leaps = ofs.some((v) => v.pose === "fly") && told.deeds.some((d) => d.do === "jump"), far = highs.find((id) => /next|other|second|far|opposite/.test(id));
  const high = !highs.length || (!far && HIGH.test(place) && !hangs && !leaps && !sea) ? undefined : far || leaps && !sea ? { h: ROOF, ids: highs, ...(far ? { far } : {}), left: [-9, -0.42] as [number, number], right: [0.36, 9] as [number, number] } : { h: sea ? EAVE : ROOF, ids: highs, right: [0.42, 9] as [number, number] };
  const wade = !sea && !high && (/* (an animal goes through it with somebody on its back) */ WATERY.test(`${words(place)} ${p.what}`) && told.deeds.some((d) => fords(d.how) && Object.values(told.is).some((l) => l.some(({ v }) => v.rel === "on" && v.of === d.who && v.place === place))) || told.deeds.some((d) => d.do === "jump" && OF_SEA.test(words(d.who)) && /\b(?:sea|ocean|lake|river|shore|beach|coast|quay|harbou?r)/.test(`${words(place)} ${p.what} ${p.has.join(" ")}`)) || Object.entries(told.is).some(([w, l]) => l.some(({ v }) => v.place === place && (inWater(v) || /* (it leaps out of the water: there is water) */ v.pose === "fly" && OF_SEA.test(words(w))))));
  if (wade && !sea0 && WATERY.test(`${words(place)} ${p.what}`) && Object.values(told.is).every((l) => l.every(({ v }) => v.place !== place || v.pose === "gone" || v.pose === "fly" || /^(?:swim|float)$/.test(v.pose)))) return { sea: true, vehicles };
  // (with somebody on the bank the water lies behind them; else it is where they all stand)
  const deep = sea || high ? undefined : depthIn(`${p.what}. ${said}`) ?? (/\b(?:flooded|water-?logged|submerged)\b/.test(p.what) ? "knee" : /* (they stand, splash, play in the river itself) */ INTO_WATER.test(said) && /^(?:river|pond|lake|canal|stream|sea|water)$/.test(words(place)) && Object.values(told.is).some((l) => l.some(({ v }) => v.place === place && v.pose === "stand" && (!v.of || v.of === place))) ? "waist" : undefined), ashore = Object.values(told.is).some((l) => l.some(({ v }) => v.place === place && /\b(?:banks?|shore|beach|boat|bridge|jetty|pier|roof)\b/.test(words(v.of ?? "")) && v.pose !== "gone"));
  if (deep && !ashore && !sea0) return { deep, vehicles };
  return { ...(deep && sea0 ? { rises: deep } : {}), ...(high ? { high } : {}), ...(wade ? { wade } : {}), ...(sea ? { sea } : {}), ...(sea0 && !/\b(?:sea|ocean|lake)\b/.test(p.what) ? { mud: true } : {}), vehicles };
}
/** knee, waist and chest deep, metres */
const DEEP: [number, number][] = [[0.1, 0.035], [0.5, 0.15], [1, 0.42], [2, 0.5], [3, 0.95]];
export const deepOf = (level: number) => DEEP.find(([l]) => level <= l)?.[1] ?? 0.95;
/** the solid ground of a place that has more than a floor. "ground" is not drawn: it carries whoever crosses the gap */
export function groundOf(tr: Terrain): Pick<WorldBlock, "surfaces" | "place" | "medium"> {
  const surfaces: NonNullable<WorldBlock["surfaces"]> = [], flat = (id: string, from: number, to: number, h: number) => surfaces.push({ id, kind: "flat", mat: "tiles", grip: 0.8, from: [from, h], to: [to, h], edges: "drop" });
  if (tr.high) { if (tr.high.left) flat("nearroof", ...tr.high.left, tr.high.h); flat("farroof", ...tr.high.right, tr.high.h); }
  surfaces.push(...(tr.more ?? []));
  if (tr.adrift) return { ...(surfaces.length ? { surfaces } : {}), ...freeOf(tr.adrift) };
  if (!tr.sea) return surfaces.length ? { surfaces } : {};
  surfaces.push({ id: "ground", kind: "waves", mat: tr.mud ? "mud" : "water", grip: 0.2, A: 0.1, L: 9 });
  return { surfaces, place: { shell: "open", ground: "water", horizon: { kind: tr.mud ? "city" : "sea", at: 0.45 }, marks: [], fill: [] }, medium: { base: { kind: "air", g: 9.8, vt: 50, tempo: 1, see: 200 }, parts: [{ kind: "water", region: "below", y: 0 }] } };
}
export { WATERY };


// ───────────── what comes over a place: it begins on its word, grows, lasts, and ends when the story ends it ─────────────
type Now = { /** seconds of this scene; 0 or less: from before */ s: number; e: number; what: string; how: string; level: number };
const spans = (S: Scene, re: RegExp): Now[] => S.told.world.filter((x) => re.test(x.v.what) && (!x.v.place || x.v.place === S.place)).map((x) => ({ s: S.at(x.a), e: S.at(x.b), what: x.v.what, how: x.v.how ?? "", level: x.v.level ?? 1 })).filter((x) => x.e > 0.05 && x.s < S.sec - 0.05);
const homeOf = (S: Scene) => S.o.rec.places.find((p) => p.id === S.place), indoor = (S: Scene) => !!homeOf(S)?.in && !S.mem.tr.mount;
/** ground that is higher than everything and can give way: it stands behind the place */
const BULK: [RegExp, "dam" | "hill", number][] = [[/\b(?:dam|dyke|dike|levee|embankment)\b/, "dam", 4.4], [/\b(?:hill|hillside|mountain|mountainside|slope|volcano)\b/, "hill", 5.6]];
const bulkOf = (S: Scene) => { const p = homeOf(S); return !p || p.in || S.mem.tr.sea ? undefined : BULK.find(([re]) => re.test(words(`${p.has.join(" ")} ${p.what}`))); };
const SLIDE = /slide|mud|rocks?\b|avalanche|boulder|collaps|hill|earth/, SPREADS = /spread|grow|across|whole|every|roar|blaz|engulf|room|house|building|big|huge/;
/** a blow of joy is the crowd's, a hill comes down, a dam gives way, anything else goes up in a flash */
const kindOf = (S: Scene, x: Now): "joy" | "dam" | "slide" | "blast" => { const b = bulkOf(S)?.[1]; return glad(x.how) || (!b && spans(S, /^crowd$/).length > 0 && !/bomb|gas|smoke|fire|glass/.test(x.how)) ? "joy" : b === "dam" && !/slide/.test(x.how) ? "dam" : SLIDE.test(x.how) || b === "hill" ? "slide" : "blast"; };
const BURNS = /\b(?:building|house|tower|block|flats?|factory|mill|school|hotel|shop|storey|story)\b/i, MUDDY = { medium: "water" as const, surface: { mat: "mud" } };
/** where it burns: at the piece the record names, else behind the people's nearer shoulder, and there in every picture of the place */
const hearths = new WeakMap<object, Map<string, number>>();
function burnsAt(S: Scene, named: string | undefined): number {
  let m = hearths.get(S.told); if (!m) hearths.set(S.told, (m = new Map())); const had = m.get(S.place); if (had !== undefined) return had;
  const men = [...S.mem.men.values()].filter((q) => q.loc.kind !== "off").map((q) => q.loc.x), mid = men.length ? men.reduce((a, b) => a + b, 0) / men.length : 0, x = S.x(named) ?? mid + (mid > 0 ? -0.75 : 0.75), v = Math.max(-1.3, Math.min(1.3, x)); m.set(S.place, v); return v;
}
function forcesOf(S: Scene): Force[] {
  const out: Force[] = [], put = (id: string, x: { s: number; e: number }, f: Omit<Force, "id" | "t" | "d">) => { const t = S.T(x.s); out.push({ id, t, d: Math.max(0.01, S.T(Math.min(S.sec, x.e)) - t + (x.e >= S.sec ? 0.005 : 0)), ...f }); }, rel = S.mem.tr, out0 = !indoor(S), bulk = bulkOf(S);
  // fire: at the thing that burns, then beside it, then all over the back of the place
  const fires = spans(S, /^fire$/), has = homeOf(S)?.has ?? []; if (fires.length) {
    const named = [...has, ...S.L.placed.map((p) => p.id)].find((id) => fires.some((f) => words(id).split(" ").some((w) => w.length > 2 && f.how.includes(w)))), /* (a building that burns has the flames in its windows, floor over floor) */ house = out0 && BURNS.test(homeOf(S)?.what ?? ""), x0 = house ? S.x("window") ?? 0.4 : burnsAt(S, named), z = out0 ? -3.4 : -2.1, wide = fires.find((f) => SPREADS.test(f.how)), end = Math.max(...fires.map((f) => f.e)), size = out0 ? 1.4 : 0.85;
    put("fire", { s: fires[0].s, e: end }, { kind: "heat", from: [x0, 0, z], shape: "point", size: wide && wide.s <= 0 ? size * 1.5 : size, power: 2 }); if (house) [[-0.7, 2.3], [0.6, 3.6], [-0.5, 5]].forEach(([dx, y], k) => put(`fire${k + 5}`, { s: fires[0].s <= 0 ? 0 : fires[0].s + 0.3 * k, e: end }, { kind: "heat", from: [x0 + dx, y, -0.05], shape: "point", size: 0.8, power: 2 }));
    if (wide && !house) [-1.15, 1.2, -2.3].forEach((dx, k) => { const x = x0 + (x0 > 0 ? dx : -dx); put(`fire${k + 2}`, { s: wide.s <= 0 ? 0 : wide.s + 0.5 + k * 0.7, e: end }, { kind: "heat", from: [Math.max(-2.4, Math.min(2.4, x)), 0, z - 0.25 * k], shape: "point", size: size * (1.35 - 0.2 * k), power: 2 }); });
  }
  for (const q of spans(S, /^quake$/)) put("quake", q, { kind: "shake", from: "below", shape: "everywhere", size: 1, power: bulk?.[1] === "hill" ? 1 : 2 });
  for (const q of spans(S, /^(?:storm|wind)$/).slice(-1)) if (out0) put("gale", q, { kind: "wind", from: "left", shape: "everywhere", speed: 22, size: 6, power: rel.sea ? 1 : q.what === "storm" ? 3 : 2 });
  // water over land has a dirty nose when it comes; after that it stands there and rises (worldOf)
  const wet = spans(S, /^flood$/), came = wet[0]; if (came && came.s > 0 && !rel.sea && out0) put("flood", { s: came.s, e: S.sec }, { kind: "flow", from: bulk?.[1] === "dam" ? [0, 0, -9] : "left", shape: "front", speed: 5.5, size: deepOf(came.level) + 0.3, power: came.level > 1 ? 2 : 1, carries: { ...MUDDY, debris: ["plank", "crate", "barrel"] } });
  for (const x of spans(S, /^burst$/)) {
    const k = kindOf(S, x), now = x.s > 0;
    if (k === "slide") put("slide", { s: Math.max(0, x.s), e: S.sec }, { kind: "flow", from: [0, 0, -9], shape: "front", speed: now ? 5 : 1e5, size: 0.3, power: 1, carries: { debris: ["rock", "rock", "log"] } });
    if (now && (k === "slide" || k === "dam")) put("rumble", { s: x.s, e: x.s + 2.2 }, { kind: "shake", from: "below", shape: "everywhere", size: 1, power: 1 });
    if (now && k === "blast") put("blast", { s: x.s, e: x.s + 1.5 }, { kind: "burst", from: [0.9, 0.7, -3], shape: "point", size: 1.4, power: 2, carries: { debris: ["shard"] } });
  }
  return out.slice(0, 6);
}
/** the tunnel or the bridge the record brings over whoever is on top of something that goes: its near end is overhead at the word */
function overhead(S: Scene): NonNullable<WorldBlock["assemblies"]>[number]["parts"] {
  const m = S.mem.tr.mount!; if (!/^(?:roof|bed)$/.test(m.part) || m.still) return []; const V = 14, has = homeOf(S)?.has ?? [];
  return (["tunnel", "bridge"] as const).flatMap((id) => {
    const re = new RegExp(`\\b${id}`), d = S.told.deeds.find((q) => S.at(q.at) > -5 && S.at(q.at) <= S.sec && [q.who, q.to, q.with, q.how].some((v) => v && re.test(words(v)))), w = S.told.world.find((q) => re.test(q.v.how ?? "") && S.at(q.a) > -5 && S.at(q.a) <= S.sec), s = d ? S.at(d.at) : w ? S.at(w.a) : has.some((h) => re.test(words(h))) ? S.sec * 0.55 : undefined; if (s === undefined) return [];
    const at = (q: number) => 1.6 - (q - s - 0.35) * V, keys = [{ t: 0, v: at(0) }, { t: 1, v: at(S.sec) }]; return [{ id, solids: [], drive: { keys } }];
  }) as never;
}
/** the world of one shot: water, a crowd, machines, what comes over the place, and what carries whom */
export function worldOf(S: Scene): WorldBlock | undefined {
  // a candle burns from the moment somebody takes it in hand to light it; one that is blown out or falls was burning before
  for (const id of new Set([...Object.keys(S.told.lies), ...S.told.holds.map((h) => h.v.thing)])) { if (!/\b(?:candle|lantern|oil ?lamp|torch|match|diya)s?\b/.test(words(id))) continue; const d = S.told.deeds.find((q) => q.with === id || q.to === id); if (!d || !/^(?:take|hold|lift|touch|other|work|reach|open)$/.test(d.do)) continue; const s = S.at(d.at); if (s > 0) { S.lights.push({ t: 0, on: false, source: id }); if (s <= S.sec) S.lights.push({ t: S.T(s + 0.5), on: true, source: id }); } }
  const { tr } = S.mem, base = groundOf(tr), w: WorldBlock = { ...base }, parts = [...(base.medium?.parts ?? [])], more = (s: NonNullable<WorldBlock["surfaces"]>[number]) => { w.surfaces = [...(w.surfaces ?? []), s]; }; if (tr.high?.left) more({ id: "ground", kind: "flat", mat: "tiles", grip: 0.8, from: [-9, tr.high.h], to: [9, tr.high.h], edges: "drop" });
  // water only rises until the record says it is over; then it runs off
  const wet = spans(S, /^flood$/), stands = tr.deep ? deepAt(S, tr.deep) : 0; if (tr.deep && !wet.length) { parts.push({ kind: "water", region: "below", y: stands }); more({ id: "shallows", kind: "waves", mat: "water", grip: 0.2, A: 0.03, L: 5, from: [-1e4, 0], to: [1e4, 0] }); }
  if (wet.length && !tr.sea) {
    const keys: { t: number; v: number }[] = []; let v0 = 0; for (const x of wet) { const v = Math.max(v0, tr.rises && x.level >= 0.5 ? deepAt(S, tr.rises) : deepOf(x.level)); if (x.s <= 0.05) keys.splice(0, keys.length, { t: 0, v }); else { if (!keys.length) keys.push({ t: 0, v: -0.3 }); keys.push({ t: S.T(x.s + (v0 ? 0 : 0.5)), v: v0 || -0.3 }, { t: S.T(Math.min(S.sec, x.s + 2.4)), v }); } v0 = v; }
    const end = Math.max(...wet.map((x) => x.e)); if (end < S.sec) keys.push({ t: S.T(end), v: v0 }, { t: S.T(end + 2.5), v: -0.3 });
    parts.push({ kind: "water", region: "below", y: keys.length > 1 ? (keys.filter((k, i) => !i || k.t > keys[i - 1].t) as never) : keys[0].v }); more({ id: "flood", kind: "waves", mat: "mud", grip: 0.2, A: 0.05, L: 5, from: [-1e4, 0], to: [1e4, 0] });
  }
  // storm at sea: the waves are high
  if (tr.sea) { const g = w.surfaces?.find((s) => s.id === "ground"), q = spans(S, /^(?:storm|wind)$/); if (g && q.length) { const l = Math.min(1, q.reduce((a, x) => Math.max(a, (Math.min(S.sec, x.e) - Math.max(0, x.s)) / S.sec), 0) * 1.6); w.surfaces = w.surfaces!.map((s) => (s === g ? { ...s, A: 0.1 + 0.42 * l, L: 7 } : s)); } }
  const reek = spans(S, /^smoke$/); if (reek.length && indoor(S)) { const s = reek[0].s, e = Math.max(...reek.map((x) => x.e)), low = 1.5; parts.push({ kind: "smoke", region: "above", y: [{ t: 0, v: s > 0 ? 3.6 : low }, ...(s > 0 ? [{ t: S.T(s), v: 3.6 }, { t: S.T(s + 2.2), v: low }] : []), ...(e < S.sec ? [{ t: S.T(e), v: low }, { t: S.T(e + 2.5), v: 3.6 }] : [])] as never }); }
  if (parts.length) w.medium = { base: base.medium?.base ?? { kind: "air", g: 9.8, vt: 50, tempo: 1, see: 200 }, parts };
  /* (only the hill that gives way in this story is a wall behind them; any other is the land's own) */ const bulk = bulkOf(S); if (bulk && (bulk[1] === "dam" || S.told.world.some((x) => /^(?:burst|quake)$/.test(x.v.what) && x.v.place === S.place))) { const gone = S.told.world.filter((x) => x.v.what === "burst" && x.v.place === S.place && S.at(x.a) < S.sec)[0], s = gone ? S.at(gone.a) : 0; more({ id: bulk[1], kind: "wall", mat: bulk[1], grip: 0.5, from: [-16, 0], to: [16, bulk[2]], ...(gone ? { breaks: { t: Math.max(0, S.T(s)), x: s > 0 ? 0 : 0.001, r: 2.1 } } : {}) }); }
  const forces = forcesOf(S), crowd = crowdOf(S, indoor(S), spans(S, /^(?:crowd|burst)$/).filter((x) => x.what === "crowd" || kindOf(S, x) === "joy")); if (forces.length) w.forces = forces; if (crowd) w.formations = [crowd];
  if (S.cars.length) w.assemblies = S.cars.map((c) => ({ id: c.who, what: c.who === "tow-line" ? "tow line" : (isBoat(c.who) ? machineWords(c.who, `${S.t.things?.find((x) => x.id === c.who)?.what ?? ""}`) : dyed(machineWords(c.who), S.t.things?.find((x) => x.id === c.who)?.what)) + seatsFor(S, c.who), size: isBoat(c.who) && !/sail/.test(machineWords(c.who, `${S.t.things?.find((x) => x.id === c.who)?.what ?? ""}`)) ? [3.4, 1.1, 1.5] : [0, 0, 0], parts: [], seats: [] })) as WorldBlock["assemblies"];
  if (tr.mount) { const u = underfoot(tr.mount, overhead(S)); w.assemblies = [...(w.assemblies ?? []), ...u.assemblies]; S.cars.push(...u.supports); }
  const fell = fallen(S); if (fell) { w.assemblies = [fell.assembly, ...(w.assemblies ?? [])]; S.cars.push(fell.support); } const sups = [...S.cars, ...S.sups].sort((a, b) => a.t - b.t); if (sups.length) w.supports = sups; return Object.keys(w).length ? w : undefined;
}
/** furniture that comes down in this shot: when the record says so, else in a quake whatever is tall and nobody uses */
function fallenOf(S: Scene, quake?: number): NonNullable<Shot["down"]> {
  const back = S.L.placed.filter((p) => p.def.row === "back"), said = S.told.deeds.filter((d) => !/\bs(?:ink|ank|unk)/.test(d.how ?? "") && (d.do === "fall" || d.do === "other" && /\b(?:fall|fell|topple|tumble|collapse|tip|crash)/.test(d.how ?? ""))).flatMap((d) => { const id = pieceId(S.o.rec.cast.some((c) => c.id === d.who) ? d.to : d.who), p = back.find((q) => q.id === id); return p && !(p.build && p.build.size[1] < 40) ? [{ p, s: S.at(d.at) }] : []; }), used = new Set(Object.values(S.told.is).flatMap((l) => l.map((x) => pieceId(x.v.of))));
  const tall = quake === undefined || quake < 0 || said.length ? [] : back.filter((p) => p.def.tall && !used.has(p.id)).slice(0, 2).map((p, k) => ({ p, s: quake + 1 + k * 0.7 }));
  return [...said, ...tall].flatMap(({ p, s }) => (s < 0 || s > S.sec ? [] : [{ t: S.T(s), piece: p.id, to: p.x + p.w / 2 > 540 ? 1 as const : -1 as const }]));
}
/** the air of a shot: its weather with its beginning and end, a lid of cloud over every disaster, a floor that shakes what stands on it */
export function airOf(S: Scene): Partial<Shot> {
  const rank = ["storm", "snow", "rain", "fog", "wind"], falls = spans(S, /^(?:rain|storm|fog|snow|wind)$/).sort((a, b) => rank.indexOf(a.what) - rank.indexOf(b.what)), bad = spans(S, /^(?:flood|fire|smoke|quake|burst)$/).filter((x) => x.what !== "burst" || kindOf(S, x) !== "joy"), out: Partial<Shot> = {};
  // (a burst never ends by itself: the sky clears with the last of the others)
  // (in a room it rains behind the window: order.ts gives the set its weather)
  const q = indoor(S) ? falls.find((x) => /^(?:fog|wind)$/.test(x.what)) : falls[0], sky = q ?? bad[0]; if (sky && (q || !indoor(S))) { const e = Math.max(...(q ? falls.filter((x) => x.what === q.what) : bad).map((x) => x.e)); out.weather = q && q.what !== "wind" ? (q.what as Shot["weather"]) : "overcast"; if (sky.s > 0 || e < S.sec) out.weatherIntensity = [{ t: 0, v: sky.s > 0 ? 0 : 1 }, ...(sky.s > 0 ? [{ t: Math.max(0.001, S.T(sky.s - 0.3)), v: 0 }, { t: S.T(sky.s + 1.2), v: 1 }] : []), ...(e < S.sec ? [{ t: S.T(e), v: 1 }, { t: S.T(e + 1.6), v: 0 }] : [])] as Shot["weatherIntensity"]; } else out.weather = undefined;
  const shakes = spans(S, /^quake$/); if (shakes.length && bulkOf(S)?.[1] !== "hill") { const s = Math.max(0, shakes[0].s), e = Math.min(S.sec, Math.max(...shakes.map((x) => x.e))); out.setMotion = { frame: "world", pivot: "centre", keys: [], events: Array.from({ length: Math.max(1, Math.min(6, Math.ceil((e - s) / 1.8))) }, (_, k) => ({ t: S.T(s + k * 1.8), kind: "quake" as const })), loose: "fixed", actors: "stagger" }; }
  const down = fallenOf(S, shakes[0]?.s); if (down.length) out.down = down;
  return out;
}
