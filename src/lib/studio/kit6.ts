import { ThingSchema, type SceneTimeline, type Thing } from "../../remotion/schema";
import type { Staging, Shot } from "../../remotion/stage/types";
import { computeTimelineMeta } from "../../remotion/meta";
import { kitCreatureOf } from "../../remotion/creature/stagewire";
import { creatureFor } from "../../remotion/creature/plan";
import { SWARM_KINDS } from "../../remotion/creature/swarm";
// (the packs' data modules only: their art parts pull in the place renderers, which a server process cannot load)
import { ALL_PACKS, matchPack, packMenu } from "../../remotion/packs/registry";
import { matchRegion } from "../../remotion/packs/regiondata";
import type { Pack, RegionOverlay } from "../../remotion/packs/types";
import { applyPatch, fightCtxFor, planFight, type FightAsk, type PatchHint, type ShotPatch } from "../../remotion/combat";
import { planSport, readSportBeat, type SportCtx } from "../../remotion/sports";
import { minorsOf } from "../../remotion/stage/contract";
import { FLOOR } from "../../remotion/stage/catalog";
import { hash32 } from "../../remotion/stage/seed";
import type { Brief, BriefPlace, BriefScene } from "./brief";
import type { PlaceRecipeRaw } from "./supervisor";
import { libraryThing } from "./things";
import { batsOfGame } from "./contests";

/**
 * The studio's Phase 6–7 kit (MASTER items 34–37): what the roles get from the creature kit, the era and region
 * packs, the fight planner and the sports planners. Everything is decided in code from the script's own words, with
 * the Supervisor's answer taken where it named something real; nothing here asks a model, so a reel never waits on
 * it, and nothing throws (the worst case is the reel as it was).
 *
 *   reelPackOf          the pack and region the script is set in ("1920s Dhaka", "চা বাগান", "Sylhet hills")
 *   withPackRecipe      a place's recipe moved to that pack's own recipe when the words fit it
 *   (things.ts kitCreatureThing: a living thing the creature kit knows (a goat, কাক, a sheet ghost) is drawn by it)
 *   creaturePiecesOf    an animal the script puts in a place (a cow tied to the post) stands there as a kit creature
 *   swarmsAndHerds      flocks, bees, fireflies and herds the words name, as shot fields, within a reel budget
 *   fightsAndSports     a planned fight (capped by the tone) for every shot with combat, and the sports beats
 */

// ───────────── packs ─────────────
export type ReelPack = { pack?: Pack; region?: RegionOverlay; score: number };
/** a pack needs this much of the script's words to win (a single short word is not enough) */
const PACK_MIN = 7;

/** The pack and region a reel is set in, from its title, logline, places and what its scenes show. */
export function reelPackOf(t: Pick<SceneTimeline, "title" | "scenes"> & { direction?: string | null; production?: SceneTimeline["production"] }, brief?: Pick<Brief, "logline" | "places" | "scenes"> | null): ReelPack {
  try {
    // (the analysis' own reading of the idea says the era even when the title and places do not: "a Mughal-era story")
    const prod = t.production as { understood?: string; places?: { name?: string; look?: string }[] } | null | undefined;
    const words = [t.title ?? "", t.direction ?? "", prod?.understood ?? "", ...(prod?.places ?? []).map((p) => `${p?.name ?? ""} ${p?.look ?? ""}`), brief?.logline ?? "", ...(brief?.places ?? []).map((p) => p.name), ...(brief?.scenes ?? []).map((s) => s.seen ?? ""), ...t.scenes.slice(0, 8).map((s) => s.voiceover ?? "")].join(" \n ").slice(0, 4000);
    const m = matchPack(words);
    const region = matchRegion(words);
    return { ...(m.pack && m.score >= PACK_MIN ? { pack: m.pack } : {}), ...(region ? { region } : {}), score: m.score };
  } catch { return { score: 0 }; }
}

/** the packs as lines for the Supervisor's prompt */
export function packLines(): string {
  try { return packMenu().map((p) => `${p.id} (${p.en} / ${p.bn}; ${p.era}; places ${p.places.join(", ")}${p.review === "reviewer sign-off pending" ? "; reviewer sign-off pending" : ""})`).join("; "); } catch { return ""; }
}

const PACK_RECIPES = new Map(ALL_PACKS.flatMap((p) => p.places.map((r) => [r.id, { r, p }] as const)));
const lower = (s: string) => s.toLowerCase();

/**
 * A set's recipe with packs in play. The Supervisor's pack recipe wins when it fits indoors or outdoors; else the
 * reel's pack recipe whose words the place's name or scenes say; else, when the reel is plainly in a pack's world
 * (a strong match), the pack's first recipe that fits. `pack` and `region` ride along for the render (packs/stage.ts).
 * A reel with no pack gets the recipe it had.
 */
export function withPackRecipe<R extends { id: string; [k: string]: string | number }>(base: R, place: BriefPlace, scenes: BriefScene[], ai: PlaceRecipeRaw | undefined, reel: ReelPack): R {
  try {
    const fits = (r: { outdoor: boolean; group: string }) => (place.indoor ? !r.outdoor || r.group === "vehicle" : r.outdoor);
    // (a writer who said which place it is has said it: a retired judge's bedroom is no court)
    const said = lower(place.detail ? `${place.name} ${place.detail}` : `${place.name} ${scenes.map((s) => s.seen ?? "").join(" ")}`);
    const told = ai?.recipe ? PACK_RECIPES.get(ai.recipe.trim().toLowerCase().replace(/[\s-]+/g, "_")) : undefined;
    // (the Supervisor's recipe from another pack loses to the reel's own world: "a royal court" in a Mughal story is
    // the darbar, never a modern courtroom)
    let pick = told && fits(told.r) && !(reel.pack && told.p.id !== reel.pack.id && reel.pack.places.some(fits)) ? told : undefined;
    if (!pick && reel.pack) {
      const own = reel.pack.places.filter(fits);
      pick = own.map((r) => ({ r, p: reel.pack!, s: r.words.reduce((n, w) => n + (said.includes(lower(w)) ? w.length : 0), 0) })).sort((a, b) => b.s - a.s).find((x) => x.s > 0)
        ?? (reel.score >= PACK_MIN * 2 && own[0] && !place.detail ? { r: own[0], p: reel.pack } : undefined);
    }
    const regionAsked = ai?.region?.trim() ? matchRegion(ai.region) : undefined;
    const region = regionAsked ?? reel.region;
    // (the render installs the packs when it reads the recipe: packs/stage.ts)
    if (!pick && !region) return base;
    const out: R = { ...base };
    if (pick) Object.assign(out, { id: pick.r.id, pack: pick.p.id });
    // a region bends an outdoor place (hills, coast, char, mango orchards); a room has no view of it
    if (region && !place.indoor) Object.assign(out, { region: region.id });
    return out;
  } catch { return base; }
}

// ───────────── creatures ─────────────
/** decor pieces that are animals (a cow tied to the post, a cat on the wall) become kit creatures standing in the set */
export function creaturePiecesOf(brief: Brief, known: readonly Thing[], seed: number): Thing[] {
  const out: Thing[] = [];
  try {
    const have = new Set(known.map((x) => x.id.toLowerCase()));
    for (const o of brief.places.flatMap((p) => p.pieces)) {
      if (o.use !== "decor" || have.has(o.id.toLowerCase()) || out.some((x) => x.id === o.id)) continue;
      const hit = kitCreatureOf({ id: o.id, what: o.what }, hash32(`${seed}|${o.id}`));
      // only a piece that IS an animal ("a goat", "কালো ছাগল"), not one that merely mentions one ("a cow-shaped bank")
      if (!hit || /shaped|statue|toy|picture|poster|painting|doll|মূর্তি|পুতুল|ছবি/i.test(o.what)) continue;
      const parsed = ThingSchema.safeParse({ id: o.id, what: o.what, height: hit.height, motion: "still", parts: [], creature: hit.creature });
      if (parsed.success) out.push(parsed.data);
    }
  } catch { /* none */ }
  return out.slice(0, 4);
}

// flocks, swarms and herds the words name
const SWARM_WORDS: [RegExp, (typeof SWARM_KINDS)[number]][] = [
  [/\bfireflies\b|জোনাকি/i, "fireflies"], [/\bbees\b|swarm of bees|মৌমাছি|মৌচাক/i, "bees"], [/\bmosquito(es)?\b|মশা(?!ল)/i, "mosquitoes"],
  [/\bbutterfl(y|ies)\b|প্রজাপতি/i, "butterflies"], [/\bbats\b|বাদুড়/i, "bats"], [/\bcrows\b|flock of crows|কাকের (ঝাঁক|দল)|কাকগুলো/i, "crows"],
  [/\bflock\b|\bbirds (fly|flew|take off|scatter)|পাখির ঝাঁক|পাখিরা উড়/i, "birds"], [/\bshoal\b|school of fish|মাছের ঝাঁক/i, "fish"],
];
const HERD_WORDS: [RegExp, string][] = [
  [/\bherd of (cows|cattle)\b|cows (go|going|walk|come) home|গরুর পাল|গরুগুলো/i, "cow"], [/\bherd of goats\b|goats walk|ছাগলের পাল|ছাগলগুলো/i, "goat"],
  [/\bducks? (in a line|waddle|walk)\b|ducklings|হাঁসের (সারি|ছানা|দল)|হাঁসগুলো/i, "duck"], [/\bbuffalo(es)? (walk|herd)|মহিষের পাল/i, "buffalo"],
];
export type Budget6 = { swarms: number; herds: number; fights: number; sports: number };
export const kit6Budget = (): Budget6 => ({ swarms: 0, herds: 0, fights: 0, sports: 0 });
const MAX6 = { swarms: 3, herds: 2, fights: 4, sports: 4 };

/** the flock or swarm and the herd a shot's words show (each once per shot, within the reel's budget) */
export function swarmsAndHerds(words: string, o: { indoor: boolean; night: boolean; seed: number; budget: Budget6 }): Pick<Shot, "swarms" | "herds"> {
  const out: Pick<Shot, "swarms" | "herds"> = {};
  try {
    const sw = SWARM_WORDS.find(([re, kind]) => re.test(words) && !(kind === "fireflies" && !o.night && !/জোনাকি|fireflies/i.test(words)) && !(kind === "bats" && batsOfGame(words)));
    if (sw && o.budget.swarms < MAX6.swarms && !(o.indoor && ["birds", "crows", "bats", "fish"].includes(sw[1]))) {
      o.budget.swarms++;
      const high = ["birds", "crows", "bats"].includes(sw[1]);
      out.swarms = [{ kind: sw[1], seed: o.seed, area: high ? { x: 0, y: 120, w: 1080, h: 520 } : { x: 140, y: 620, w: 800, h: 600 }, ...(high ? { path: [{ x: -200, y: 420 }, { x: 540, y: 300 }, { x: 1300, y: 380 }], dur: 6 } : {}) }];
    }
    const hd = o.indoor ? undefined : HERD_WORDS.find(([re]) => re.test(words));
    if (hd && o.budget.herds < MAX6.herds) {
      o.budget.herds++;
      // across the set between the back row and the front, left to right, quick enough to cross in a short shot
      out.herds = [{ species: hd[1], count: hd[1] === "duck" ? 5 : 4, seed: o.seed, speed: hd[1] === "duck" ? 120 : 95, path: [{ x: -120, y: FLOOR + 262 }, { x: 540, y: FLOOR + 276 }, { x: 1220, y: FLOOR + 266 }], ...(hd[1] === "duck" ? { young: true, lane: 0 } : {}) }];
    }
  } catch { /* none */ }
  return out;
}

// ───────────── fights and sports ─────────────
/** a sport by its own name (what a reel must say for its beats to be planned as that sport) */
const SPORT_NAMES: [string, RegExp][] = [
  ["kabaddi", /kabaddi|kabadi|কাবাডি|হাডুডু|ha-?du-?du/i], ["cricket", /\bcricket\b(?! (chirp|sing|song|nois|sound))|ক্রিকেট(?! ?পোকা)/i], ["football", /football|soccer|ফুটবল/i],
  ["boat_race", /boat race|nouka ?baich|নৌকা ?বাইচ|বাইচ/i], ["kite", /\bkite (fight|flying|battle)|ঘুড়ি (ওড়া|কাটা|উড়)|ঘুড়ির লড়াই|bho ?katta|ভো কাট্টা|shakrain|সাকরাইন/i],
  ["carrom", /carrom|carom|ক্যারাম|ক্যারম/i], ["badminton", /badminton|ব্যাডমিন্টন/i],
  ["race", /\b(running race|foot race|sprint|sports ?day|finish line|on your marks)\b|দৌড় প্রতিযোগিতা|ক্রীড়া প্রতিযোগিতা|দৌড়ের প্রতিযোগিতা/i],
];
/** the action words of a sport's own beat, for a shot whose words name no sport ("he tags two and runs back") */
const SPORT_ACTS: Record<string, RegExp> = {
  kabaddi: /\b(tags?|touch(es|ed)?|raid(s|ing|er)?)\b|ছুঁয়ে|ছোঁয়|ছুঁল|রেইড/i,
  football: /\b(shoots?|kicks? the ball|scores?|dribbles?|passes the ball)\b|শট|গোল|পাস দেয়/i,
  cricket: /\b(bats?|batting|bowls? (a|the) ball|bowled|hits? (a|the) (ball|six|four)|run out)\b|ব্যাট|বল করে|ছক্কা|রান আউট/i,
};
const FIGHT = /\b(duel|sword ?fight|battle|brawl|fist ?fight|fight(s|ing)?|punch(es|ed)?|pillow fight)\b|যুদ্ধ|লড়াই|মারামারি|তলোয়ার/i;
/** a match or a game is a sports beat, not a fight ("the kabaddi raider fights free") */
const SPORTY = /kabaddi|cricket|football|badminton|carrom|race|কাবাডি|ক্রিকেট|ফুটবল|ব্যাডমিন্টন|ক্যারম|দৌড়/i;
/** how hard a fight's words are, before the tone caps it */
function fightLevel(words: string): 0 | 1 | 2 | 3 {
  if (/pillow|play[- ]?fight|tickle|খুনসুটি|বালিশ/i.test(words)) return 0;
  if (/\b(duel|battle|war|epic|sword fight|showdown)\b|যুদ্ধ|তলোয়ার|লড়াই/i.test(words)) return 3;
  if (/\b(fight|punch|kick|brawl|attack|beat up)\b|মারামারি|ঘুষি|লাথি|মারল/i.test(words)) return 2;
  return 1;
}

/**
 * The fight planner and the sports planners over a staged reel, in place. A shot with `combat` (the Director's or
 * kit3's) is re-planned by intensity: the level its words ask for, capped by the shot's tone and locks, with the
 * respect rules (children, women, sacred places, real people) applied by the planner. A shot whose words are a sports
 * beat ("রান আউট", "the raider tags two and escapes", "she smashes the shuttle") gets that sport's planned beat:
 * moves, score bug, the big call, the crowd and camera. Props the plans need are added to the timeline's things from
 * the prop library. Budgets: four fights and four sports beats a reel. Returns notes.
 */
export function fightsAndSports(staging: Staging, tl: SceneTimeline, brief: Brief, things: Thing[], budget: Budget6, hints?: PatchHint[], /** shots of a contest that is played in its own field (contests.ts): nothing of the older plans goes there */ played?: readonly boolean[]): string[] {
  const notes: string[] = [];
  try {
    const timeline = { ...tl, staging } as SceneTimeline;
    let frames: number[] = [];
    try { frames = computeTimelineMeta(timeline, null).sceneFrames; } catch { frames = []; }
    const minors = minorsOf(tl.characters, staging.cast);
    const people = new Set((tl.characters ?? []).map((c) => c.id));
    const lang = tl.language === "en" ? "en" : "bn";
    const need = (p: ShotPatch) => {
      for (const n of p.things ?? []) {
        if (!n?.id || things.some((x) => x.id === n.id)) continue;
        const raw = ThingSchema.parse({ id: n.id, what: n.words, height: 0.22, motion: "still", parts: [] });
        const lib = libraryThing(raw, true) ?? libraryThing(raw);
        if (lib) things.push(lib); else notes.push(`a ${n.words} the beat needs is not in the prop library: it is left out`);
      }
    };
    // The sports the reel itself NAMES (a kabaddi match, a cricket game): a shot's beat is planned only for one of
    // them. Generic words are not a sport ("all four of them sit under the tree" is no cricket boundary, "races back
    // to his side" is the raid's return, never a running race, and "crickets" chirping at night are insects).
    const reelWords = [tl.title ?? "", tl.direction ?? "", brief.logline ?? "", ...brief.scenes.map((x) => x.seen ?? ""), ...tl.scenes.map((x) => x.voiceover ?? "")].join(" \n ");
    const named = new Map<string, number>();
    for (const [sp, re] of SPORT_NAMES) { const n = reelWords.match(new RegExp(re.source, "gi"))?.length ?? 0; if (n) named.set(sp, n); }
    const reelSport = [...named.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    staging.shots.forEach((shot, i) => {
      if (played?.[i]) return;
      const bs = brief.scenes[i], sc = tl.scenes[i];
      const words = `${bs?.seen ?? ""} \n ${sc?.voiceover ?? ""}`;
      const set = staging.sets[shot.set ?? 0] as { recipe?: { id?: string } | string } | undefined;
      const place = typeof set?.recipe === "string" ? set.recipe : set?.recipe?.id ?? "";
      if (shot.combat && budget.fights < MAX6.fights) {
        const ctx = { ...fightCtxFor(timeline, i, frames), place: /mosque|eidgah|temple|church|mazar|pagoda/.test(place) ? "worship" : place };
        const ask: FightAsk = { fighters: shot.combat.fighters, intensity: fightLevel(words), weapon: shot.combat.weapon, beats: shot.combat.beats.map((b) => ({ by: b.by, move: b.move, result: b.result, ...(b.grapple ? { grapple: { kind: b.grapple.kind } } : {}) })), t: shot.combat.t, d: shot.combat.d };
        const plan = planFight(ask, ctx);
        if (plan.refused) { delete (shot as { combat?: unknown }).combat; notes.push(`scene ${i + 1}: ${plan.refused}`); return; }
        budget.fights++;
        need(plan);
        staging.shots[i] = applyPatch(shot, plan, hints && { hints, scene: i });
        for (const n of plan.notes) notes.push(`scene ${i + 1}: fight: ${n}`);
        return;
      }
      // who is in the shot: the brief's people, then anyone the Director put on stage (a raid needs its defenders even
      // when the brief only named the raider)
      const present = [...new Set([...(bs?.present ?? []), ...Object.keys(shot.actors ?? {})])].filter((id) => people.has(id));
      // a fight the words show that nobody blocked (a duel, a sword fight, যুদ্ধ): planned from the words alone, the
      // first two people seen as the fighters, the weapon the words name; the planner keeps the respect rules
      if (!shot.combat && budget.fights < MAX6.fights && present.length >= 2 && FIGHT.test(words) && !SPORTY.test(words)) {
        const weapon = /sword|তলোয়ার|তরবারি/i.test(words) ? "sword" : /\bstick|lathi|লাঠি/i.test(words) ? "stick" : /pillow|বালিশ/i.test(words) ? "pillow" : /magic|spell|জাদু|মন্ত্র/i.test(words) ? "magic" : "fist";
        const plan = planFight({ fighters: present.slice(0, 2), intensity: fightLevel(words), weapon }, { ...fightCtxFor(timeline, i, frames), place: /mosque|eidgah|temple|church|mazar|pagoda/.test(place) ? "worship" : place });
        if (plan.refused) { notes.push(`scene ${i + 1}: ${plan.refused}`); return; }
        budget.fights++;
        need(plan);
        staging.shots[i] = applyPatch(shot, plan, hints && { hints, scene: i });
        notes.push(`scene ${i + 1}: a fight planned from the words (${["playful", "slapstick", "action", "epic"][plan.level]})`);
        return;
      }
      if (budget.sports >= MAX6.sports || shot.combat) return;
      if (!present.length) return;
      const half = Math.ceil(present.length / 2);
      const sctx: SportCtx = { len: frames[i] ?? 90, fps: tl.fps || 30, seed: `${staging.seed ?? 0}:${i}`, lang, minors: [...minors], teams: { a: { players: present.slice(0, half) }, b: { players: present.slice(half) } }, crowd: /\b(crowd|stadium|spectators|fans)\b|দর্শক|মাঠ ভর্তি/i.test(words) ? { pool: "village", count: 24 } : false };
      if (!reelSport) return;
      let read = readSportBeat(words, sctx);
      if (read && !named.has(read.sport)) {
        // another sport's word in this reel (running in a kabaddi match): this reel's sport when the words say its
        // action (a tag, a raid, a shot), else nothing
        read = SPORT_ACTS[reelSport]?.test(words) ? readSportBeat(words, sctx, reelSport as Parameters<typeof readSportBeat>[2]) : null;
      }
      if (!read) return;
      const plan = planSport(read, sctx);
      // a beat the planner could not stage (a raid with nobody to raid) leaves the shot as directed
      if (plan.sport === "none" || (!plan.actions?.length && !Object.keys(plan.actors ?? {}).length)) { if (plan.notes[0]) notes.push(`scene ${i + 1}: ${plan.sport}: ${plan.notes[0]}`); return; }
      budget.sports++;
      need(plan);
      staging.shots[i] = applyPatch(shot, plan, hints && { hints, scene: i });
      notes.push(`scene ${i + 1}: ${plan.sport} beat planned (${plan.kind})`);
      for (const n of plan.notes.slice(0, 3)) notes.push(`scene ${i + 1}: ${plan.sport}: ${n}`);
    });
  } catch (e) { notes.push(`fights and sports were left as directed (${e instanceof Error ? e.message : e})`); }
  return notes;
}

// ───────────── wild animals keep their distance ─────────────
/**
 * A wild animal (a tiger, a crocodile, a snake, a jackal) is never blocked onto a piece people use: a model once put
 * the Sundarbans tiger on the front of the boat beside a child. Its key on a piece's spot ("boat.front") moves to the
 * front of the floor at the side (the near bank, the edge of the yard): seen whole, apart from the people, never in
 * the boat (a back spot is behind the piece and reads as inside it). Farm animals and
 * pets may sit in a boat or a cart as the Director says. Returns notes; in place; never throws.
 */
export function wildOffPieces(staging: Staging, things: readonly Thing[]): string[] {
  const notes: string[] = [];
  try {
    const wild = new Set(things.filter((x) => { try { return !!x.creature && creatureFor(x.creature.words, { seed: x.creature.seed }).tags.some((g) => g === "wild" || g === "predator"); } catch { return false; } }).map((x) => x.id));
    if (!wild.size) return notes;
    staging.shots.forEach((sh, i) => {
      for (const id of wild) for (const k of sh.actors?.[id] ?? []) {
        const at = (k as { at?: unknown }).at;
        if (typeof at === "string" && at.includes(".") && !at.endsWith(".mouth")) { (k as { at?: string }).at = "right"; notes.push(`scene ${i + 1}: ${id} stays off ${at.split(".")[0]} (a wild animal keeps its distance)`); }
      }
    });
  } catch { /* as directed */ }
  return notes;
}
