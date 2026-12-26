import { close, during, has, hasThing, hook, isStrict, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";
import { headPhrase } from "../../../story/sense";

/**
 * The camera on the bracket. It was there before anybody came: every place has two or three fixed SPOTS (metres; x to the
 * right, y up, z towards us, the middle of the acting floor is 0), it notices people a little late, waits in the empty place
 * after they left, and only once in a while leaves its bracket: behind a car, and then it stops dead.
 *
 *   { spots: [{ t: 0, d: 0.4, name: "corner", eye: [2.1, 3.3, 5.6], turn: 0.3, wait: 0.5 }] }
 */
export type Spot = { t: number; d: number; name: "corner" | "far-corner" | "kerb" | "lane" | "door" | "roof" | "behind" | "plan" | "shoulder" | "slab"; /** where it hangs */ eye: [number, number, number]; /** seconds it hangs back behind whoever walks, before it turns after them */ turn: number; /** seconds the place is empty: before they come (+) or after they left (-) */ wait?: number; /** rides behind them, and stops dead at this share of the shot */ stop?: number; /** pictures a second, for a real recording camera */ fps?: number; stamp?: string; /** seconds of the shot the stamp comes in, and how long it stands */ at?: number; for?: number; /** the side of the picture something of the place stands close to the lens on */ edge?: 1 | -1 };
export type RetroOwn = {
  spots: Spot[];
  /** the name of a place one has just come into; `low`: at the foot of the picture, because somebody speaks at its head */ area?: { name: string; time?: string; low?: boolean };
  /** three marks lock on to somebody: whom it is about to happen to. Seconds of the shot */ lock?: { who: string; at: number; for: number }[];
  /** a thing that is in a hand for the first time in this reel: light round it. Shares of the shot */ item?: { thing: string; t: number; d: number };
};
const r2 = (v: number) => Math.round(v * 100) / 100;
/** what a place is called on the plate; the first that fits */
const NAMES: [RegExp, string, string][] = [[/kitchen/, "রান্নাঘর", "Kitchen"], [/bed/, "শোবার ঘর", "Bedroom"], [/bath/, "গোসলখানা", "Bathroom"], [/living|sitting|home_hall/, "বসার ঘর", "Living room"], [/roof/, "ছাদ", "Rooftop"], [/village_yard|courtyard|uthan/, "উঠান", "The yard"], [/village/, "গ্রাম", "The village"], [/market|bazaar|square/, "বাজার", "Market"], [/lane|alley/, "গলি", "Back lane"], [/road/, "রাস্তা", "The road"], [/street/, "শহরের রাস্তা", "City street"], [/river|ghat/, "নদীর ঘাট", "Riverside"], [/beach|shore/, "সমুদ্রের ধার", "The shore"], [/wood|forest|jungle/, "জঙ্গল", "The woods"], [/school|class/, "স্কুল", "School"], [/clinic|hospital/, "হাসপাতাল", "Hospital"], [/station/, "স্টেশন", "Station"], [/airport/, "বিমানবন্দর", "Airport"], [/office/, "অফিস", "Office"], [/gym|stadium|court_ball|arena/, "খেলার মাঠ", "The court"], [/court/, "আদালত", "Courtroom"], [/bank/, "ব্যাংক", "The bank"], [/cell|jail|prison/, "হাজত", "The cell"], [/cafe|diner|tea/, "চায়ের দোকান", "Café"], [/shop|store/, "দোকান", "Shop"], [/ship|boat/, "জাহাজ", "The ship"], [/park|meadow|field/, "মাঠ", "The field"], [/party|wedding/, "বিয়েবাড়ি", "The party"], [/garage/, "গ্যারেজ", "Garage"]];
/** what the story itself calls the place of this shot: the first part of its description */
const toldPlace = (s: Sc): string | undefined => { const rec = (s.c.t as { story?: { sentences?: { n: number; scene: number }[]; beats?: { s: number; place: string }[]; places?: { id: string; what: string }[] } }).story, n = rec?.sentences?.find((q) => q.scene === s.f.i)?.n, id = rec?.beats?.find((b) => b.s === n)?.place, what = rec?.places?.find((p) => p.id === id)?.what; return what ? headPhrase(what).replace(/^(?:an?|the|his|her|their|my|outside|inside|in front of)\s+(?:(?:an?|the)\s+)?/i, "") : undefined; };
const MORE: [RegExp, string, string][] = [[/moon|lunar/i, "চাঁদ", "The moon"], [/mars\b/i, "মঙ্গল গ্রহ", "Mars"], [/tomb|vault|crypt|chamber/i, "গোপন কক্ষ", "The hidden chamber"], [/cave|cavern|tunnel/i, "গুহা", "The cave"], [/palace|castle/i, "রাজপ্রাসাদ", "The palace"], [/(?:space ?(?:ship|station|craft)|rocket)/i, "মহাকাশযান", "The spaceship"], [/space|orbit/i, "মহাকাশ", "Space"], [/hill|mountain|cliff/i, "পাহাড়", "The hills"], [/desert|dune/i, "মরুভূমি", "The desert"], [/under ?water|sea ?(?:bed|floor)|reef/i, "সাগরের তলা", "Under the sea"], [/\bsea\b|ocean/i, "সমুদ্র", "The sea"], [/building|tower|flats|block/i, "দালানের সামনে", "The building"], [/fair\b|carnival/i, "মেলা", "The fair"], [/garage|workshop/i, "গ্যারেজ", "The garage"], [/museum/i, "জাদুঘর", "The museum"], [/library/i, "লাইব্রেরি", "The library"], [/bakery/i, "বেকারি", "The bakery"], [/snow|ice|glacier/i, "বরফের দেশ", "The snow"]];
function areaOf(s: Sc): RetroOwn["area"] {
  const set = s.f.shot.set ?? 0, before = s.c.staging.shots.slice(0, s.f.i).some((x) => (x.set ?? 0) === set); if (before) return undefined;
  const rec = (s.c.staging.sets?.[set] as { recipe?: { id?: string; time?: unknown } } | undefined)?.recipe, own = toldPlace(s), bn = s.c.t.language === "bn", short = own && own.split(/\s+/).length < 5 && !/[^\x20-\x7e]/.test(own) ? own[0].toUpperCase() + own.slice(1) : "", row = own ? MORE.find(([re]) => re.test(own)) ?? NAMES.find(([re]) => re.test(own.toLowerCase().replace(/\s+/g, "_"))) : undefined, /* (the story's own words for the place; a name read off the set only where it has none) */ hit: [RegExp, string, string] | undefined = own ? (!bn && short ? [/^/, "", short] : row) : rec?.id ? NAMES.find(([re]) => re.test(rec.id!)) : undefined; if (!hit || !rec) return undefined; const h = typeof rec!.time === "number" ? rec!.time : null;
  // (a street, a field, a river are what the engine takes when nothing is said: their name stands there only if the story has the word)
  const vague: [RegExp, RegExp][] = [[/road|street|lane|alley/, /street|road|lane|alley|avenue|sidewalk|city|town|রাস্তা|গলি|শহর|পথ/i], [/river|ghat/, /river|ghat|bank|নদী|ঘাট/i], [/park|meadow|field/, /park|field|meadow|মাঠ|পার্ক/i], [/wood|forest|jungle/, /wood|forest|jungle|tree|জঙ্গল|বন/i], [/village|yard/, /village|yard|farm|গ্রাম|উঠান|বাড়ি|সাইকেল/i], [/gym|stadium|arena/, /ball|match|game|final|court|খেলা|ম্যাচ/i]], words = s.c.t.scenes.map((x) => x.voiceover ?? "").join(" ");
  if (!own && vague.some(([re, said]) => re.test(rec!.id!) && !said.test(words))) return undefined;
  // (a part of the day and no more: the clock of a plan is a guess)
  const part = h === null ? null : h < 4 || h >= 20 ? ["রাত", "Night"] : h < 6 ? ["ভোর", "Before dawn"] : h < 11 ? ["সকাল", "Morning"] : h < 15 ? ["দুপুর", "Midday"] : h < 18 ? ["বিকেল", "Afternoon"] : ["সন্ধ্যা", "Evening"];
  return { name: bn ? hit[1] : hit[2], ...(part ? { time: part[bn ? 0 : 1] } : {}), ...(s.f.say ? { low: true } : {}) };
}
/** whom the marks lock on to: the one it is about to happen to, never in a scene that hurts */
function locksOf(s: Sc, pics: readonly Pic[]): NonNullable<RetroOwn["lock"]> {
  if (s.grave || s.real) return []; const out: NonNullable<RetroOwn["lock"]> = [], people = new Set((s.c.t.characters ?? []).map((c) => c.id)), hot = s.is === "fight" || s.is === "chase" || s.is === "sport";
  for (const p of pics) { const m = p.m; if (!m || p.v.share > 0.8 || p.v.share < 0.2 || out.length > (s.is === "fight" ? 1 : 0)) continue; const acts = m.purpose === "turn" || m.purpose === "deed" || m.purpose === "contact", who = acts ? (hot ? m.to ?? m.who : m.to) : undefined, sec = p.d * s.sec; if (!who || !people.has(who) || !p.v.frame.includes(who) || out.some((l) => l.who === who) || sec < 0.9 || !hot && !m.joke && s.rnd(`lock${p.t}`) > 0.6) continue; out.push({ who, at: r2(p.t * s.sec + 0.1), for: r2(Math.min(1.25, sec - 0.2)) }); }
  return out;
}
function itemOf(s: Sc, pics: readonly Pic[]): RetroOwn["item"] {
  if (s.grave || s.real) return undefined; const seen = JSON.stringify(s.c.staging.shots.slice(0, s.f.i).map((x) => [x.actors, x.actions, x.lays])), held = new Set(Object.values(s.f.holds)); for (const p of pics) { const id = p.m?.thing ?? [...held][0]; if (!id || !held.has(id) || seen.includes(`"${id}"`) || p.d * s.sec < 0.9) continue; return { thing: id, t: r2(p.t + 0.15 / s.sec), d: r2(Math.min(p.d, 1.7 / s.sec)) }; } return undefined;
}
function spotOf(s: Sc, p: Pic): Spot {
  // one bracket for a place, on the same side as long as the story comes back to it
  const left = ((s.f.shot.set ?? 0) + Math.floor(s.c.seed)) % 2 ? -1 : 1, sec = p.d * s.sec, v = p.v, base = { t: p.t, d: p.d, turn: 0.3 }, back = Math.abs(v.yaw) > 110, spot = (name: Spot["name"], eye: Spot["eye"], more: Partial<Spot> = {}): Spot => ({ ...base, name, eye: [r2(eye[0]), eye[1], eye[2]], ...more });
  const empty = v.by === "emptyPlace" ? { wait: r2(p.n === p.of - 1 && s.ending ? -sec : sec) } : {};
  if (p.id === "car-behind") return back ? spot("behind", [0.6 * left, 1.6, 6.5], { turn: 0, stop: r2(p.t + p.d * 0.86) }) : v.pitch >= 18 ? spot("far-corner", [5.2 * left, 3.4, 7.5], { turn: 0.45 }) : spot("kerb", [-1.4 * left, 0.3, 4.6]);
  if (p.id === "drain-then-roof") return p.n === 0 ? spot("kerb", [0.5 * left, 0.28, 4.3], s.stage === "before" ? { wait: r2(Math.min(0.8, sec * 0.5)) } : {}) : spot("roof", [1.2 * left, 7.5, 8]);
  if (p.id === "second-camera") return spot("far-corner", [-4.2 * left, 3, 6.4], { fps: 15, stamp: "CAM 02", at: r2(p.t * s.sec), for: r2(sec) });
  if (v.pitch >= 55) return spot("plan", [0, 7.6, 0.6], { turn: 0 }); if (back) return spot("behind", [0.8 * left, v.pitch > 12 ? 5.2 : 1.9, v.pitch > 12 ? 8 : 3.3]); if (v.pitch >= 18) return spot("corner", [1.9 * left, 3.3, 5.6], empty); if (v.pitch <= -8) return spot("kerb", [0.5 * left, 0.28, 4.3], empty);
  if (v.near?.kind === "shoulder") return spot("shoulder", [0.5 * left, 1.68, 2.75], { turn: 0 }); if (v.near?.kind === "door") return spot("door", [0, 1.35, 6.3], empty); if (v.share >= 0.75) return spot("slab", [0.35 * left, 1.5, 1.55], { turn: 0 }); if (v.share <= 0.24 && Math.abs(v.yaw) < 15) return spot("lane", [0, 1.55, 10.5], { turn: 0, ...empty });
  return spot(v.yaw < 0 ? "far-corner" : "corner", [r2((v.yaw < 0 ? -2.6 : 2.2) * left), 1.6, 5], empty);
}
const corner = { yaw: 20, pitch: 30, fov: 46, spot: "corner" };
export const own = styleOwn({
  id: "retro3d", projection: "lens", cutOn: "movement", lens: 42, lean: -0.24, face: 0.36,
  // it cuts when somebody starts to move, or when they have just stopped
  ticks: (s) => (s.f.shot.actions ?? []).flatMap((a) => [{ at: a.t * s.sec, kind: "hit" as const, strong: true }, { at: a.t * s.sec + 0.5, kind: "pose" as const }]),
  pages: [
    { id: "car-behind", on: during("chase"), love: 3, cells: [1, 3], step: 0.8, looks: [{ yaw: -34, pitch: -6, fov: 50, share: 0.26, who: "all", move: { kind: "track", amount: 0.2 } }, { yaw: 158, pitch: 6, fov: 48, share: 0.3, who: "all", move: { kind: "track", amount: 0.2 } }, { yaw: 24, pitch: 20, fov: 46, share: 0.2, who: "all" }] },
    { id: "drain-then-roof", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 2], looks: [{ yaw: 8, pitch: 6, fov: 50, share: 0.3, who: "ab" }, { yaw: 26, pitch: 42, fov: 42, share: 0.15, who: "all" }] },
    { id: "face-over-water", on: (s, p) => s.is === "flood" && s.stage !== "before" && mid(s, p), love: 2.2, looks: [{ yaw: 22, pitch: 5, fov: 38, share: 0.46, who: "a" }, { yaw: -38, pitch: 16, fov: 44, share: 0.3, who: "ab" }] },
    { id: "nobody-there", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1, looks: [{ yaw: 150, pitch: 8, share: 0.36, who: "ab" }, { ...corner, share: 0.26, who: "all" }] },
    { id: "gantry", on: during("space"), love: 2.5, looks: [{ yaw: 10, pitch: -14, fov: 50, share: 0.3, who: "a" }, { yaw: 24, pitch: 34, share: 0.16, who: "all" }, { yaw: 150, pitch: 4, share: 0.28, who: "a" }] },
    { id: "glass-tank", on: during("water"), love: 2.5, looks: [{ yaw: 0, pitch: 0, fov: 36, share: 0.2, who: "all" }, { yaw: 24, pitch: 26, share: 0.28, who: "a" }, { yaw: -40, pitch: -6, share: 0.36, who: "a" }] },
// the deciding deed is large and free: the camera goes round to the side nobody stands on, never behind a back
    { id: "free-side", on: during("sport"), love: 2.4, step: 0.8, looks: [{ yaw: 56, pitch: -4, fov: 42, share: 0.6, who: "a" }, { yaw: -34, pitch: -12, fov: 48, share: 0.52, who: "a" }, { yaw: 74, pitch: 6, fov: 40, share: 0.62, who: "a" }] },
    { id: "under-the-hoop", on: during("sport"), love: 2.3, step: 0.8, looks: [{ yaw: -58, pitch: 2, fov: 42, share: 0.58, who: "a" }, { yaw: 148, pitch: 5, fov: 44, share: 0.54, who: "a" }, { yaw: -40, pitch: -8, fov: 46, share: 0.62, who: "a" }] },
    { id: "referee-camera", on: during("sport"), love: 2.5, looks: [{ ...corner, share: 0.24, who: "all" }, { yaw: 52, pitch: -8, fov: 48, share: 0.4, who: "a" }] },
    { id: "round-and-again", on: during("fight"), love: 2.5, cells: [1, 3], step: 0.8, looks: [{ yaw: 24, pitch: 2, share: 0.34, who: "ab" }, { yaw: -30, pitch: -12, fov: 50, share: 0.36, who: "ab" }, { ...corner, share: 0.24, who: "ab" }] },
    { id: "it-waits", on: during("fear"), love: 1.1, looks: [{ yaw: 0, pitch: 0, fov: 36, share: 0.26, who: "ab" }, { yaw: 156, pitch: 6, share: 0.38, who: "a" }, { ...corner, share: 0.3, who: "ab" }] },
    // a small deed of two hands: he leans in over it, close, and then lets the room stand round it again
    { id: "over-the-hands", on: (s, p) => mid(s, p) && !isStrict(p[0].m) && has(p.slice(0, 1), "thing", "deed", "contact", "result") && hasThing(s, p.slice(0, 1)) && s.is !== "sport" && !s.f.moving && /* (three or four times in a reel) */ s.rnd("over-the-hands") < 0.55, love: 1.3, looks: [{ yaw: 24, pitch: 22, fov: 34, share: 0.2, who: "th", by: "hands" }, { yaw: -26, pitch: 3, fov: 40, share: 0.46, who: "a" }] },
    { id: "then-the-hands", on: (s, p) => mid(s, p) && !isStrict(p[1].m) && has(p.slice(1), "thing", "deed", "contact", "result", "look") && hasThing(s, p.slice(1)) && s.is !== "sport" && !s.f.moving && s.rnd("then-the-hands") < 0.6, love: 1.5, cells: [2, 2], looks: [{ yaw: 28, pitch: 10, fov: 40, share: 0.42, who: "ab" }, { yaw: -20, pitch: 24, fov: 34, share: 0.2, who: "th", by: "hands" }] },
    { id: "second-camera", on: (s, p) => mid(s, p) && !s.grave && has(p, "result", "deed") && !s.f.moving && /* (once or twice in a reel, or it is no second camera) */ s.f.i % 5 === 3, love: 0.65, looks: [{ yaw: 14, pitch: -10, fov: 48, share: 0.38, who: "a" }, { yaw: -24, pitch: 30, fov: 46, share: 0.22, who: "all", spot: "corner" }] },
    { id: "corner-and-shoulder", on: (s, p) => plainTalk(s, p) && people(s, p) > 1, love: 0.75, looks: [{ ...corner, share: 0.26, who: "ab" }, { yaw: 40, pitch: 2, fov: 40, share: 0.5, who: "a" }] },
    { id: "empty-corner", on: (s, p) => hook(s, p) && only(p, "hook"), love: 0.85, looks: [{ ...corner, share: 0.3, who: "ab" }, { yaw: 8, pitch: -10, fov: 50, share: 0.42, who: "ab" }] },
    { id: "long-lane", on: (s, p) => hook(s, p), love: 0.8, looks: [{ yaw: 0, pitch: 0, fov: 34, share: 0.24, who: "all" }, { yaw: 34, pitch: 4, share: 0.4, who: "a" }] },
    { id: "big-small-thing", on: (s, p) => hook(s, p) && hasThing(s, p), love: 0.9, looks: [{ yaw: 4, pitch: -6, fov: 56, share: 0.3, who: "th", by: "thing" }, { ...corner, share: 0.26, who: "ab" }] },
    { id: "empty-again", on: close, love: 0.8, looks: [{ yaw: -44, pitch: -9, fov: 48, share: 0.4, who: "ab" }, { ...corner, share: 0.28, who: "ab" }] },
    { id: "leave-them", on: close, love: 0.8, looks: [{ yaw: -56, pitch: -9, fov: 48, share: 0.34, who: "ab" }, { yaw: 150, pitch: 20, fov: 42, share: 0.18, who: "all", move: { kind: "crane", amount: 1.5 } }] },
  ],
  draw: (s, pics): RetroOwn => {
    const area = areaOf(s), lock = locksOf(s, pics), item = itemOf(s, pics), side = ((s.f.shot.set ?? 0) + Math.floor(s.c.seed)) % 2 ? -1 : 1;
    // something of the place stands before every fixed lens that is not right at a face, and never twice running
    let had = false; const spots = pics.map((p) => { const q = spotOf(s, p), on = !had && !q.stamp && s.rnd(`edge${p.t}`) < (p.m?.newPlace ? 1 : 0.4) && p.v.share < 0.75 && /^(?:corner|far-corner|door|kerb)$/.test(q.name) && p.d * s.sec > 0.8; had = on; return on ? { ...q, edge: ((q.name === "far-corner" ? -side : side) as 1 | -1) } : q; });
    return { spots, ...(area ? { area } : {}), ...(lock.length ? { lock } : {}), ...(item ? { item } : {}) };
  },
});
