import type { SceneTimeline } from "../../remotion/schema";
import { FLOOR, W } from "../../remotion/stage/catalog";
import { carrierExt } from "../../remotion/stage/frame2d";
import { RIDE_BIG, carrierAnchor, readTravel, type Travel } from "../../remotion/stage/travel";
import type { CamKey, Shot } from "../../remotion/stage/types";
import { aboardOf, ridesOn, roleOn, type Ev, type Ledger, type Role, type State, type Vehicle } from "./ledger";

/**
 * What the story's memory (ledger.ts) makes of a picture: which vehicles are in it and how big, who sits where, and
 * where the others stand. The acts (acts.ts) are then played on top of this, and nothing here is ever a guess of the AI.
 */
export type RidePlan = { travel: Travel; moving: boolean; /** where somebody is when the picture opens */ at: (who: string) => string; seat: (who: string, v: string, role: Role) => string; /** whoever is on one of its vehicles, listed in the picture or not */ crew: string[]; /** the same standing place as the picture before */ goesOn: boolean; /** a place on the road that is theirs */ foot: (who: string) => string; aboard: (who: string) => boolean; /** getting on and off in this picture */ moves: Extract<Ev, { do: "board" | "alight" }>[]; /** where the front vehicle's chain and wheel are */ chain: number };
type Hint = { travel?: Travel; light?: string; room?: boolean; words: string };

/** how large a vehicle is drawn (a lorry is not drawn by the engine: it stays 1) */
const bigOf = (k: string) => (RIDE_BIG as Record<string, number | undefined>)[k];

const CARRIAGE = /কামরা|(?:ট্রেন|বাস|লঞ্চ)ের ভে?তর|\b(?:carriage|compartment|cabin)\b|\binside (?:a|the) (?:train|bus|launch)\b/i;
const INSIDE = /home|house|room|office|shop|hospital|kitchen|bed|class|bank|court|studio|gym|theat|stage|restaurant|roof|mosque|library/i;
const FIELD = /গ্রাম|মাঠ|ধানখেত|খেতের|মেঠো|কাঁচা রাস্তা|\bvillage|\bpaddy|\bcountryside|\bdirt road/i, TOWN = /শহর|ঢাকা|বাজার|গলি|মোড়|\bcity\b|\btown\b|\bstreet\b|\bmarket\b|\bdhaka\b/i, ROAD = /মহাসড়ক|হাইওয়ে|\bhighway\b/i;
const regionOf = (words: string, v: Vehicle): Travel["through"] => (/^(?:boat|launch)$/.test(v.kind) ? ["river"] : ROAD.test(words) ? ["highway"] : FIELD.test(words) ? ["village"] : TOWN.test(words) ? ["city"] : readTravel(v.kind)!.through);

/** where the floor row of the acts is (acts.ts ROW), and the row on the road in front of the vehicles it stands for there */
const ROW = FLOOR + 370, ROAD_ROW = FLOOR + 462;
/** the acts' own floor spots of a picture with a vehicle, moved down to the road in front of it */
export const onRoad = (at: string) => at.replace(/^@(-?\d+),(\d+)(:g)?$/, (_, x, y, g) => `@${x},${ROAD_ROW + Math.round((Number(y) - ROW) * 0.5)}${g ?? ""}`);

const IN_WORDS = /\b(?:room|office|kitchen|bedroom|classroom|hospital|shop|gym|restaurant|cabin|carriage|indoors|inside the (?:house|home|building))\b|(?<![\u0980-\u09ff])(?:ঘরে|ঘর(?=[\s।,]|$)|ঘরের|রান্নাঘর|বসার ঘর|শোবার ঘর|অফিস|ক্লাস|হাসপাতাল|দোকান|কামরা|কেবিন|জিম|রেস্তোরাঁ)/i;
const OUT_WORDS = /\b(?:road|street|lane|path|highway|bridge|field|river|bank|station|platform|stand|village|market|yard|outside|morning road)\b|রাস্তা|সড়ক|গলি|পথ|মাঠ|নদী|সেতু|ব্রিজ|স্টেশন|প্ল্যাটফর্ম|স্ট্যান্ড|বাজার|উঠান|বাইরে|মহাসড়ক/i;
/** The script itself says this picture is inside. A room somebody only guessed does not take a rickshaw off its road. */
export function insideSaid(t: Pick<SceneTimeline, "scenes">, i: number): boolean {
  const sc = t.scenes[i]; if (sc.place && INSIDE.test(`${sc.place.kind}`)) return true;
  for (let k = i; k >= 0; k--) { if (k < i && t.scenes[k].place?.kind !== sc.place?.kind) break; const w = (t.scenes[k].shot ?? "").normalize("NFC"); if (OUT_WORDS.test(w)) return false; if (IN_WORDS.test(w)) return true; }
  return false;
}
/** the pictures of the reel with a vehicle in them; null: a picture with none */
export function ridePlans(t: Pick<SceneTimeline, "scenes">, ledger: Ledger, hints: Hint[]): (RidePlan | null)[] {
  if (!ledger.rides) return t.scenes.map(() => null);
  const drove = new Map<string, string>(); let stood = "", /** the place of the picture before, when that had a vehicle in it */ last = ""; let road: { key: string; through: Travel["through"] } | null = null, line: string[] = [], passed = "";
  return t.scenes.map((sc, i): RidePlan | null => {
    const s = ledger.scenes[i]; for (const st of s ? [s.start, s.end] : []) for (const v of Object.values(st.vehicles)) if (v.driver) drove.set(v.id, v.driver); const place = `${sc.place?.kind ?? ""}|${sc.place?.detail ?? ""}`; if (!s) return null;
    // a boat that floats into an office, a railway carriage seen from inside: the room is the picture, and what rides there is one of its things
    if (hints[i]?.room || CARRIAGE.test(`${sc.place?.detail ?? ""}`)) { last = ""; stood = ""; return null; }
    const moving = s.moving.length > 0, all: State["vehicles"] = moving ? s.start.vehicles : { ...s.start.vehicles, ...Object.fromEntries(Object.entries(s.end.vehicles).filter(([k]) => !s.start.vehicles[k])) };
    const used = (id: string) => (s.events.some((e) => "v" in e && e.v === id) ? 4 : 0) + (all[id].broken ? 2 : 0) + (aboardOf(all[id]).length || aboardOf(s.end.vehicles[id] ?? all[id]).length ? 3 : 0);
    // what only stands about in a room is a thing of the room, not of the road
    const ids = moving ? s.moving.slice(0, 2) : s.parked.filter((id) => !(INSIDE.test(sc.place?.kind ?? "") && !used(id))).sort((a, b) => used(b) - used(a)).slice(0, 2); if (!ids.length || !moving && place !== last && !ids.some(used)) { last = ""; stood = ""; return null; } last = place;
    // what stands here stands in the order it came: the one that was in front is on the right, and nothing changes sides at a cut
    if (!moving) ids.sort((a, b) => line.indexOf(a) - line.indexOf(b)); line = moving ? [...ids].reverse() : [...ids];
    const vs = ids.map((id) => all[id]), hint = hints[i], ai = hint?.travel?.carrier === vs[0].kind ? hint.travel : undefined;
    if (road?.key !== place) road = { key: place, through: ai?.through ?? regionOf(hint?.words ?? "", vs[0]) }; const through = /^(?:boat|launch)$/.test(vs[0].kind) ? (["river"] as Travel["through"]) : road.through;
    const present = [...new Set([...(sc.present ?? (sc.cast ?? []).map((c) => c.who)), ...(sc.acts ?? []).flatMap((a) => [a.who]), ...(sc.present?.length || sc.narrated || !sc.speaker ? [] : [sc.speaker]), ...s.events.flatMap((e) => ("who" in e ? [e.who, ...("to" in e ? [e.to] : [])] : []))])], on = (st: State, w: string) => ids.some((id) => st.vehicles[id] && aboardOf(st.vehicles[id]).includes(w)), feet = moving ? [] : present.filter((w) => !on(s.start, w) || !on(s.end, w));
    /* (the one left empty stands behind, from the picture its rider gets off in) */ const free = vs.findIndex((v) => !aboardOf(s.end.vehicles[v.id] ?? v).length && !v.broken), back = moving ? -1 : free >= 0 ? free : vs.length - 1;
    // as big as the picture has room for: every vehicle whole, and people beside them
    const base = readTravel(vs[0].kind); if (!base) return null;
    const one = (v: Vehicle, size: number, cx?: number): Travel => ({ ...readTravel(v.kind)!, told: true, id: v.id, through, speed: base.speed, traffic: 0, ...(size !== 1 ? { size } : {}), ...(cx === undefined ? {} : { cx: Math.round(cx) }), ...(v.driver ? { driver: v.driver } : drove.has(v.id) ? { fit: drove.get(v.id) } : {}), ...(aboardOf(v).length ? { riders: aboardOf(v) } : {}) });
    const reach = (v: Vehicle, size: number) => { const e = carrierExt({ ...one(v, 1, 0), told: undefined, big: (bigOf(v.kind) ?? 1) * size })!; return { l: -e.l, r: e.r }; };
    const wide = vs.reduce((n, v) => { const r = reach(v, 1); return n + r.l + r.r; }, 0), two = vs.length > 1, air = moving ? 26 : -0.16 * wide, /* (two that stand overlap a little, the empty one behind the other) */ size = Math.max(0.6, Math.min(moving ? 1 : 0.94, Math.floor(((W - 50 - (moving ? air * (vs.length - 1) : 0)) / (two && !moving ? wide * 0.84 : wide)) * 100) / 100));
    const cxs: number[] = []; let edge = W - 20;
    if (moving && vs.length === 1) cxs.push(wide > W ? W / 2 : W / 2 - (reach(vs[0], size).r - reach(vs[0], size).l) / 2 + 10);
    // the one in front on the right, its follower behind it; those that stand have the free side of the road for people
    else if (moving) for (const v of vs) { const r = reach(v, size); cxs.push(edge - r.r); edge -= r.l + r.r + air; }
    else { let x = 20; for (const v of vs) { const r = reach(v, size); cxs.push(x + r.l); x += r.l + r.r + air * size; } }
    // whoever stays behind on the road is passed once, and again only when they do or say something
    const gone = `${ids[0]}|${s.roadside.join()}`, by = moving ? s.roadside.filter((w) => gone !== passed || sc.speaker === w && !sc.narrated || sc.acts?.some((a) => a.who === w)) : []; passed = moving ? gone : "";
    const light = hint?.light === "night" || hint?.light === "lit" ? "night" : hint?.light === "evening" ? "evening" : ai?.light ?? "day";
    // Whoever is passed and says something is not left behind in the middle of their line: when the vehicle stands in the next picture it
    // brakes for them just past them (about 300 px, however long the line is), else it rolls slowly until they have nearly finished.
    const calls = !!sc.speaker && !sc.narrated && by.includes(sc.speaker), waits = calls && !!ledger.scenes[i + 1] && !ledger.scenes[i + 1].moving.includes(ids[0]), way = Math.max(400, base.speed * Math.max(2, sc.durationSec ?? 4));
    const v0 = Math.max(0.1, Math.min(0.9, (waits ? 300 : 220) / way / (waits ? 0.29 : 0.9))), passing = waits ? [{ t: 0, v: v0 }, { t: 0.2, v: v0 * 0.8 }, { t: 0.5, v: 0 }, { t: 1, v: 0 }] : calls ? [{ t: 0, v: v0 }, { t: 0.8, v: v0 }, { t: 1, v: 1 }] : [{ t: 0, v: 0.3 }, { t: 0.5, v: 0.8 }, { t: 1, v: 1 }];
    const [head, ...rest] = vs.map((v, k): Travel => ({ ...one(v, size, cxs[k]), ...(two && !moving && k === back ? { lane: 46 } : {}) })), travel: Travel = { ...head, light, ...(rest.length ? { with: rest.map((v) => ({ ...v, light })) } : {}), ...(moving ? (s.halt ? { speedKeys: [{ t: 0, v: 1 }, { t: 0.45, v: 1 }, { t: 0.8, v: 0 }, { t: 1, v: 0 }] } : {}) : { stands: true, speedKeys: [{ t: 0, v: 0 }] }), ...(by.length ? { roadside: by, speedKeys: passing } : {}) } as Travel;
    const fleet = new Map(ids.map((id, k) => [id, { ...(k ? travel.with![k - 1] : travel), with: undefined, big: (bigOf(vs[k].kind) ?? 1) * size }]));
    const seat = (who: string, v: string, role: Role) => { const f = fleet.get(v)!, a = carrierAnchor(f), st = s.end.vehicles[v]?.riders.includes(who) ? s.end.vehicles[v] : all[v], n = Math.max(0, st.riders.indexOf(who)), q = role === "drive" ? a.seats.find((x) => x.ride) : a.seats.filter((x) => !x.ride)[n], p = q ?? a.seats[0]; return `@${Math.round(p.x)},${Math.round(p.y)}:on.${v}.${role}`; };
    // on foot they stand in front of the vehicles, from the right, clear of each other and of whoever sits up there
    const taken = moving ? [] : ids.flatMap((id) => [s.start, s.end].flatMap((st) => (st.vehicles[id] ? aboardOf(st.vehicles[id]).map((w) => Number(/^@(-?\d+)/.exec(seat(w, id, roleOn(st.vehicles[id], w)))![1])) : [])));
    const slot = new Map<string, number>(), foot = (who: string) => { if (!slot.has(who)) { /* whoever gets off stands beside their own seat, not on the far side of the others */ const was = moving ? undefined : ridesOn(s.start, who) ?? Object.values(s.start.vehicles).find((v) => ids.includes(v.id) && !v.driver && drove.get(v.id) === who), own = was && Number(/^@(-?\d+)/.exec(seat(who, was.id, was.driver ? roleOn(was, who) : "drive"))![1]), others = own === undefined ? [] : taken.filter((q) => q !== own); if (own !== undefined) for (const room of [200, 150, 110, 80]) { const x = Array.from({ length: 34 }, (_, k) => own + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 20).find((x) => x > 130 && x < W - 110 && ![...slot.values()].some((q) => Math.abs(q - x) < 215) && !others.some((q) => Math.abs(q - x) < room)); if (x !== undefined) { slot.set(who, Math.round(x)); return `@${slot.get(who)},${ROW}`; } } let x = W - 120; for (const room of [200, 150, 90, 0]) { x = W - 120; while (x > 110 && ([...slot.values()].some((q) => Math.abs(q - x) < 215) || taken.some((q) => Math.abs(q - x) < room))) x -= 20; if (x > 110) break; } slot.set(who, Math.max(110, x)); } return `@${slot.get(who)},${ROW}`; };
    if (!moving) feet.forEach(foot);
    const crew = [...new Set(ids.flatMap((id) => [s.start, s.end].flatMap((st) => (st.vehicles[id] ? aboardOf(st.vehicles[id]) : []))))], key = moving ? "" : `${place}|${[...ids].sort().join()}`, goesOn = !!key && key === stood; stood = key;
    const aboard = (who: string) => on(s.start, who);
    return { travel, moving, crew, goesOn, seat, foot, aboard, chain: Math.round(cxs[0] + 60 * size), moves: moving ? [] : s.events.filter((e): e is RidePlan["moves"][number] => (e.do === "board" || e.do === "alight") && ids.includes(e.v)),
      at: (who) => { if (moving && s.roadside.includes(who) && !by.includes(who)) return "off"; const v = ridesOn(s.start, who); return v && ids.includes(v.id) ? seat(who, v.id, roleOn(v, who)) : moving ? `@${W - 120},${FLOOR + 262}` : foot(who); } };
  });
}

/**
 * The camera of the pictures with a vehicle: wide with the road round it, one vehicle whole, the people on it, the
 * one who follows, never the same way twice running. Something that happens between a vehicle and the road is seen wide.
 */
export function rideCams(shots: Shot[], plans: (RidePlan | null)[], t: Pick<SceneTimeline, "scenes">): void {
  let n = 0;
  shots.forEach((sh, i) => {
    const p = plans[i]; if (!p) return; const sc = t.scenes[i], on = Object.entries(sh.actors ?? {}).filter(([, ks]) => ks.length && ks[0].at !== "off").map(([w]) => w), say = sc.speaker && !sc.narrated && on.includes(sc.speaker) ? sc.speaker : undefined, wide: CamKey = { t: 0, size: "wide", push: 0.04 };
    const busy = p.moves.length > 0 || sh.actions?.some((a) => a.kind === "give"), who = say ?? on.find((w) => p.aboard(w)) ?? on[0], turn = n++;
    if (busy) { const last = Math.max(0, ...(sh.actions ?? []).map((a) => a.t), ...Object.values(sh.actors ?? {}).flat().filter((k) => k.by === "climb").map((k) => k.t + 0.2)); sh.cam = [wide, ...(last < 0.6 && say ? [{ t: Math.max(0.55, last + 0.12), size: p.aboard(say) ? "two" : "medium", on: say, cut: true, push: 0.04 } as CamKey] : [])]; return; }
    if (!who) { sh.cam = [wide]; return; }
    const pair = !!p.travel.with?.length && p.moving, driver = p.travel.with?.[0]?.driver;
    sh.cam = ([
      [wide, { t: 0.5, size: "two", on: who, cut: true, push: 0.05 }],
      [{ t: 0, size: "medium", on: who, push: 0.05 }, { t: 0.55, size: "wide", cut: true }],
      [{ t: 0, size: "two", on: pair && driver && on.includes(driver) ? driver : who, push: 0.04 }, { t: 0.5, size: "wide", cut: true }],
      [wide, { t: 0.45, size: "medium", on: who, cut: true, push: 0.04 }],
    ] as CamKey[][])[turn % 4];
  });
}
