import { phrased } from "./shots/phrases";
import { blueprintOn, tellPlan, type PlanStory } from "../blueprint/direct";
import { fitsHead } from "../story/apart";
import { ThingSchema, type SceneTimeline, type Screen, type Thing } from "../../remotion/schema";
import { putOnGear } from "./gear"; import { alike } from "../story/same";
import { readLedger } from "./ledger";
import { realWeather } from "./ledger";
import { insideSaid } from "./ledger-stage";
import { layoutSet, type SetPlan } from "../../remotion/stage/catalog";
import type { Build } from "../../remotion/stage/design";
import { plainStaging } from "../../remotion/stage/direct";
import { mergeCamera, toStaging } from "../../remotion/stage/fromdirection";
import { fliesByName } from "../../remotion/stage/airborne";
import { TIME_SCALE, type Caller, type RoleReport, type Source } from "./ask";
import { STAFF, worldCaller } from "./staff";
import { worldOf } from "../world";
import { chooseLook, resolveLook } from "./art";
import { blockRun, repairRun, type RunContext, type ShotOut } from "./blocking";
import { cuesIn, liftsIn } from "./effects";
import { boards, KNOWN, pieceId, runsOf, seedBrief, settle, type Brief } from "./brief";
import { buildPiece, type BuiltPiece } from "./builds";
import { cameraContext, plainCamera, wishReel } from "./camera";
import type { Wish } from "../looks/direction/types";
import { heightOf } from "../../remotion/stage/look";
import { readable } from "./readable";
import { formFor, frontWindows, lowered } from "./forms";
import { contestsOf } from "./contests";
import { OWN_PIECES, TREE } from "../story/stage/needs";
import { sized } from "../story/stage/props";
import { briefOf, clockTime } from "../story/stage/order";
import { behindLens } from "../story/bridge"; import { byCode, filmStoryLater, keptRecord, stageStoryLater, tellStory } from "../story";
import { fromRecord, type Held } from "../story/check/rescue";
import { film, onceEach, shownByWorld, tellWorld, type Hint } from "./finish";
import { camStyleOf, castFor, reelSeed, shotKit, soundFor, toneFor, type KitReelRaw } from "./kit";
import type { Staging } from "../../remotion/stage/types";
import { creaturesOutOfTheCast, designCast, livingThings, peopleOutOfTheThings, type Cast } from "./casting";
import { designScreenKits, designScreens, needsScreen } from "./screens";
import { clockIn, isDayInLife, kit5Budget, shotKit5 } from "./kit5";
import { formatFor, formatNotes, formatSound, readFormatId, type FormatId } from "../formats";
import { tallIn, besideThePitch, chairOf, designSet, lightFor, planSet, repairPlacement } from "./sets";
import { superviseScript } from "./supervisor";
import { stageActs, type ToldStep } from "./acts";
import { hash32 } from "../../remotion/stage/seed";
import { addDetails } from "./details";
import { beastOf, trueBodies } from "./beasts";
import { designThings, kitCreatureThing, libraryProp, withStandIns } from "./things";
import { namedWhole } from "../../remotion/prop/kinds";
import { creaturePiecesOf, fightsAndSports, kit6Budget, reelPackOf, swarmsAndHerds, wildOffPieces } from "./kit6";
import { W4, kit4Budget, shotKit4 } from "./kit4";
import { shotKit2 } from "./kit2";
import { checkStaging3, shotKit3, type Kit3Budget, type PersonRaw } from "./kit3";
import { CharacterSchema, type Character } from "../../remotion/schema";
import { applyCanon, checkCanonUse, readSeries } from "../canon";

/** a modern music mood the idea names in words (English or Bangla), else nothing */
const NAMED_MUSIC: [RegExp, string][] = [
  [/\blo-?fi\b|লো-?ফাই|লোফাই/i, "lofi"], [/\bchill(?:hop| music| beats?)\b|চিল মিউজিক/i, "chill"], [/\b(?:hype|edm|trap) (?:music|beat|track)\b|হাইপ মিউজিক/i, "hype"],
  [/\b(?:cinematic|epic) (?:music|score|soundtrack)\b|সিনেমাটিক (?:মিউজিক|সুর)/i, "cinematic"], [/\bromantic (?:music|song|tune)\b|রোমান্টিক (?:গান|সুর|মিউজিক)/i, "romantic"],
  [/\b(?:upbeat|pop) (?:music|song|track)\b|পপ (?:গান|মিউজিক)/i, "upbeat_pop"],
];
const namedMusic = (text: string): string | undefined => NAMED_MUSIC.find(([re]) => re.test(text))?.[1];

/**
 * The studio: turns an approved script into a staged reel. Small roles share one production brief, each with
 * a short prompt, a repair pass in code and a deterministic fallback, so a cheap model cannot sink a reel:
 *
 *   L0 (code)      seedBrief: what the script itself says
 *   L1 (parallel)  Script Supervisor | Art Director
 *   L2 (parallel)  Casting x people | Set Builder x pieces | Set Designer x places | Creature designer x things
 *                  then code: lighting, the set plans, the engine's layout
 *   L3 (parallel)  Director x runs of scenes in one set  -> the stage validator (toStaging)
 *   L4             Cameraman                              -> the stage validator again
 *
 * The Phase 1 kit (kit.ts) rides on the same roles: the Supervisor also names the tone, the music and a voice
 * preset per person; the Director an hour, the rain's strength, words written and pictures painted; the Cameraman
 * moves and transitions. Each is put right in code, with a fallback read from the script's own words.
 *
 * It never throws and never reports failure because a provider was down or answered junk: the worst case is
 * every role's fallback, which is still a complete staging. `sources` says who did each job.
 */

/**
 * `ok` false only when even the plain staging failed. `degraded` true when a model was there to ask but no role's
 * work came from it (every role fell back to code): the reel still plays, and the caller should log or say so.
 */
export type StudioResult = { timeline: SceneTimeline; notes: string[]; ok: boolean; degraded: boolean; sources: Record<string, Source | "code">; seconds: number };
export type StudioOptions = {
  /** the user's own text, letter by letter, as they typed or pasted it: the story record is written from it (default: the draft's lines) */
  source?: string;
  /** whose reel it is (an account id), for what their last reels used; found from the session when left out */
  page?: string;
  /** a new version of a reel that was already made: keep the cast's looks and the pieces already built, where they still fit */
  reuse?: boolean; /** the whole studio's time limit; roles still running at the limit fall back (default 70 s) */ budgetMs?: number;
  /** an absolute time (ms since epoch) the studio must be done by, whatever budgetMs says: the caller's own deadline */
  until?: number;
  /** the user's series document (src/lib/canon), when they have one: its characters keep their locked look and voice */
  series?: unknown;
  /** the leading people of this customer's last reels: nobody new may look just like one of them */
  known?: readonly import("../../remotion/recipe").Recipe[];
  /** where the page's freshness memory is kept (default: the app's store); scripts and checks pass memoryStore() */
  freshness?: import("../freshness/memory").LookStore };

const CALLS = new RegExp("ফোন|মোবাইল|রিসিভার|\\b(?:phone|mobile|call(?:s|ed|ing)?|dials?|texts?|texting|selfie|scroll\\w*|video|online|app)\\b|কল (?:দে|করে|আস)|ভিডিও|সেলফি|মেসেজ".normalize("NFC"), "i");
const FLOOR_SPOTS = new Set(["left", "center", "right", "offLeft", "offRight"]);
/** the most shots one Director call blocks */
const RUN_SHOTS = 6;

/**
 * Each layer's share of the studio's time. The roles that decide what a viewer sees (the Director and the Cameraman)
 * keep their own minimum whatever happens before them; the brief and the designers (whose code fallbacks are cheap
 * and whose kits are deterministic) shrink first when the time is short. Ends are ms since epoch.
 */
export function layerDeadlines(start: number, deadline: number): { l1: number; l2: number; director: number; camera: number; briefTries: number } {
  const T = Math.max(0, deadline - start);
  const camMin = STAFF.camera.timeoutMs * TIME_SCALE + 2000;
  const dirMin = STAFF.director.timeoutMs * TIME_SCALE + 2000;
  const l2Min = 0.5 * STAFF.casting.timeoutMs * TIME_SCALE;
  const l1Min = STAFF.brief.timeoutMs * TIME_SCALE;
  let l1: number, l2: number, director: number;
  if (T - camMin - dirMin >= 0.3 * T) {
    // enough time: the Director and the Cameraman keep their whole minimum; the brief gets at most 30 %
    director = deadline - camMin;
    l2 = director - dirMin;
    l1 = Math.max(start, Math.min(start + 0.3 * T, l2 - l2Min));
  } else {
    // too little for every minimum (a short route deadline, a slow stand-in provider): each layer keeps a share in
    // proportion to its minimum, so no layer is left with nothing
    const sum = l1Min + l2Min + dirMin + camMin, f = T / sum;
    l1 = start + l1Min * f; l2 = l1 + l2Min * f; director = l2 + dirMin * f;
  }
  // a supervisor with less than two of its own time limits gets two tries, not three
  const briefTries = l1 - start < 2 * STAFF.brief.timeoutMs * TIME_SCALE ? 2 : 3;
  return { l1, l2, director, camera: deadline, briefTries };
}

/** what the script may call somebody by their job: the role's last word ("rickshaw puller" -> puller, "the teacher") */
// (a Bangla name is short in letters: রনি, তুলি)
const roleWord = (role: string | undefined): string[] => { const w = (role ?? "").split(/[,(;]/)[0].trim().split(/\s+/).pop() ?? ""; return w.length >= 4 || (/[\u0980-\u09FF]/.test(w) && w.length >= 3) ? [w] : []; };

export async function runStudio(input: SceneTimeline, call: Caller | null, opts: StudioOptions = {}): Promise<StudioResult> {
  const r = await makeStaging(input, call, opts), fit = readable(r.timeline);
  if (!fit) { console.error("[studio] the staged reel cannot be read and could not be mended"); return { ...r, ok: false, degraded: true, notes: [...r.notes, "the staging could not be read"] }; }
  if (fit.mended.length) console.warn(`[studio] mended before the render: ${fit.mended.slice(0, 8).join("; ")}`);
  return fit.mended.length ? { ...r, timeline: fit.timeline, notes: [...r.notes, ...fit.mended.slice(0, 8).map((m) => `brought inside what the renderer reads: ${m}`)] } : r;
}
async function makeStaging(input: SceneTimeline, call0: Caller | null, opts: StudioOptions = {}): Promise<StudioResult> {
  const start = Date.now();
  const budget = (opts.budgetMs ?? 130_000) * TIME_SCALE;
  // never past the caller's deadline (a route's work() budget), so the code fallbacks still run before the route's limit
  const deadline = Math.min(start + budget, opts.until ?? Infinity);
  const ends = layerDeadlines(start, deadline);
  // every call the studio makes is cancelled when the studio stops waiting (it returned, or a bug threw): none keeps
  // running for nobody and holding a provider slot the next reel needs
  const quit = new AbortController();
  /** when each role worked, in seconds from the start: what the user waits for, in the log */
  const times: string[] = [];
  const plainCall: Caller | null = call0 ? Object.assign((role: Parameters<Caller>[0], req: Parameters<Caller>[1]) => call0(role, { ...req, signal: req.signal ? AbortSignal.any([req.signal, quit.signal]) : quit.signal }), { report: (r: RoleReport) => { times.push(`${r.name} ${Math.round((Date.now() - start) / 1000 - r.seconds)}-${Math.round((Date.now() - start) / 1000)}`); call0.report?.(r); } }) : null;
  const sources: Record<string, Source | "code"> = {};
  // the engine's mark, stored beside the staging (schema.ts)
  if (input.gen !== 2) input = { ...input, gen: 2 };
  if (input.gaps) input = { ...input, gaps: undefined }; // (what the version before could not show is asked again)
  // every role is told once where the story plays; a Bangla reel at home gets its caller, and its prompts, back as they are
  const call: Caller | null = plainCall && worldCaller(plainCall, input);
  const country = worldOf(input).country;
  // the record and what has been made for it so far: whatever breaks below, the reel is staged from these (story/check/rescue.ts)
  let telling: ReturnType<typeof tellStory> | null = null, held0: Held | null = null;
  try {
    // L0
    // a person the writer listed as a thing joins the cast; then anybody in the cast who is not human leaves it
    const t1 = creaturesOutOfTheCast(peopleOutOfTheThings(input));
    // a gull, a crow or a butterfly the writer set walking flies in (it would stomp across a sea set otherwise)
    const t00: SceneTimeline = (t1.things ?? []).some((x) => (x.motion === "walk" || x.motion === "hop") && fliesByName(x))
      ? { ...t1, things: (t1.things ?? []).map((x) => ((x.motion === "walk" || x.motion === "hop") && fliesByName(x) ? { ...x, motion: "fly" as const } : x)) } : t1;
    const seed = seedBrief(t00);

    // L1: what happens where, and the look
    // A new version that keeps the words (the user asked for different action or camera) keeps the PLACE too: the
    // same brief, the same look, the same pieces. Only the blocking and the camera are made again.
    const prior = opts.reuse && input.brief ? { ...(input.brief as Brief), style: input.template } : undefined; // a stored brief may name a retired style
    const same = !!prior && Array.isArray(prior.scenes) && prior.scenes.length === t00.scenes.length && !!prior.look && Array.isArray(prior.places) && prior.places.length > 0;
    // the story record is written beside them (lib/story): from here on it alone says who is where and does what
    // (whoever explains something shows it with their own hands: the record casts them)
    const tells = (t00.characters ?? []).length > 0 || /* (an animal alone in its story was cast and is a creature by now) */ !!input.characters?.length || seed.people === "none", kept = tells && opts.reuse ? keptRecord(input) : null;
    const [sup, art, read] = await Promise.all([
      same ? Promise.resolve({ brief: prior!, source: "code" as const, kit: {} as KitReelRaw }) : superviseScript(call, t00, seed, ends.l1, ends.briefTries),
      same ? Promise.resolve(null) : chooseLook(call, t00, seed, ends.l1),
      !tells ? Promise.resolve(null) : (telling = blueprintOn() && !kept ? tellPlan(call, t00, ends.l2).then((x) => x ?? tellStory(call, t00, opts.source, kept, ends.l2)) : tellStory(call, t00, opts.source, kept, ends.l2)),
    ]);
    if (read) { sources.story = read.source; console.info(`[studio] story record: ${read.source}, ${read.rec.sentences.length} sentences, ${read.told.deeds.length} deeds${read.notes.length ? `; ${read.notes.join("; ")}` : ""}`); }
    // a record nobody but the rules wrote is too poor to stage from: riders, waves, ropes and hand-overs are read by the ledger then, as ever
    const story = read && !byCode(read.rec) ? read : null, t0 = story?.timeline ?? t00;
    sources.brief = sup.source; if (art) sources.art = art.source;
    const told0 = story ? briefOf(story.told, story.rec, t0, sup.brief) : null; if (told0) sup.brief = "looks" in story! ? { ...told0.brief, carried: told0.brief.carried?.map((c) => ({ ...c, what: (story as PlanStory).looks[c.id] ?? c.what })) } : told0.brief;
    const look = art ? resolveLook(sup.brief, art.art) : prior!.look!;
    // Phase 3: the Supervisor's description of each person (looks, job, era, culture, age) for the look kit and roles
    const persons: PersonRaw[] = ("people" in sup.kit && Array.isArray(sup.kit.people) ? sup.kit.people : []) as PersonRaw[];
    const settled: Brief = told0 ? { ...sup.brief, look } : settle({ ...sup.brief, look }, t0);
    const none = settled.people === "none";
    // an explainer with nobody in it is the board and a clean page: one place, at most one piece that is the subject
    // itself, never furniture for nobody to use
    const brief: Brief = !none || !settled.places.length ? settled : (() => {
      const first = settled.places[0];
      const subject = settled.places.flatMap((pl) => pl.pieces).find((o) => o.use === "decor");
      return { ...settled, places: [{ ...first, pieces: subject ? [subject] : [] }], scenes: settled.scenes.map((sc) => ({ ...sc, place: 0 })) };
    })();
    // Phase 5: the reel's FORMAT (src/lib/formats): the Supervisor's word when it named one the formats know, else
    // read from the idea itself (title, logline, the user's direction, the lines). A plain story is the default.
    const idea = [t0.title, brief.logline, t0.direction ?? "", ...t0.scenes.map((sc) => `${sc.voiceover ?? ""} ${sc.shot ?? sc.subtext ?? ""}`)].join(" \n ");
    const reelFormat: FormatId = readFormatId((brief as { reelFormat?: unknown }).reelFormat) ?? readFormatId(sup.kit.format) ?? formatFor(idea, { lang: t0.language }).id;
    (brief as Brief & { reelFormat?: FormatId }).reelFormat = reelFormat;
    sources.format = readFormatId(sup.kit.format) ? sup.source : "code";
    // what somebody holds is a thing: it joins the story's own, to be drawn by the creature and prop designer
    const held = (brief.carried ?? []).filter((c) => !(t0.things ?? []).some((x) => x.id === c.id)).map((c) => ThingSchema.parse({ id: c.id, what: c.what, height: 0.22, motion: "still", parts: [] }));
    // what gets kicked at, thrown at or knocked down is a thing too, not furniture: a thing's parts fly apart one by one
    // (a stack of cans, a pile of boxes), where a built piece can only tip over whole
    const people0 = new Set((t0.characters ?? []).map((c) => c.id));
    const struck = new Set(brief.scenes.flatMap((sc) => (sc.happens ?? []).filter((h) => (h.kind === "kick" || h.kind === "throw" || h.kind === "hit") && h.to && !people0.has(h.to)).map((h) => pieceId(h.to!))));
    const knocked = brief.places.flatMap((pl) => pl.pieces).filter((o, i, l) => struck.has(o.id) && o.use === "decor" && o.size !== "large" && l.findIndex((x) => x.id === o.id) === i)
      .filter((o) => ![...(t0.things ?? []), ...held].some((x) => pieceId(x.id) === o.id))
      .map((o) => ThingSchema.parse({ id: o.id, what: o.what, height: o.size === "small" ? 0.3 : 0.42, motion: "still", parts: [] }));
    // Phase 4: a small object the script names that the prop library has (a hurricane lantern, a kolshi, a tin trunk)
    // is a library thing, not a built piece: drawn from the prop system with its own seed, states and sockets
    const fromLibrary = brief.places.flatMap((pl) => pl.pieces).filter((o, i, l) => !(story && formFor(o.id)) /* (what is carried on or in it is known there: forms.ts) */ && o.use === "decor" && o.size !== "large" && l.findIndex((x) => x.id === o.id) === i)
      .filter((o) => !(story && OWN_PIECES[o.what]) && ![...(t0.things ?? []), ...held, ...knocked].some((x) => pieceId(x.id) === o.id) && (!!libraryProp({ id: o.id, what: o.what }, true) || namedWhole(o.what)))
      .map((o) => ThingSchema.parse({ id: o.id, what: o.what, motion: "still", parts: [] }));
    // Phase 6: an animal the script puts in a place (a cow tied to the post, a cat on the wall) is a kit creature
    // standing in the set, never a box-built piece
    const fromKit = creaturePiecesOf(brief, [...(t0.things ?? []), ...held, ...knocked, ...fromLibrary], reelSeed(t0));
    const extra = [...held, ...knocked, ...fromLibrary, ...fromKit];
    // the era and region pack the script is set in (a tea garden, a 1920s city, Sylhet's hills), for sets and looks
    const reel = reelPackOf(t0, brief);
    if (reel.pack || reel.region) sources.pack = "code";
    const t: SceneTimeline = extra.length ? { ...t0, things: [...(t0.things ?? []), ...extra] } : t0;
    // a designed thing placed in a set is found by its piece id (letters and digits only)
    const thingOf = new Map((t.things ?? []).filter((x) => !(story && formFor(x.id) && brief.places.some((pl) => pl.pieces.some((o) => o.id === pieceId(x.id))))) /* (a sink, a shelf is furniture) */.map((x) => [pieceId(x.id), x.id]));
    // what something is aimed at must be standing there: a target that is a designed thing is placed in its scene's set
    brief.scenes.forEach((sc, n) => (sc.happens ?? []).forEach((h) => {
      const id = h.to ? pieceId(h.to) : "", pl = brief.places[sc.place];
      if (!id || !pl || !thingOf.has(id) || (t.characters ?? []).some((c) => c.id === h.to) || /* (a thing the record says the place of is laid there by the stage) */ story && (thingOf.get(id)! in story.told.lies || story.told.holds.some((q) => q.v.thing === thingOf.get(id)))) return;
      const there = pl.pieces.find((x) => x.id === id);
      if (there) { if (!there.usedBy.includes(n)) there.usedBy.push(n); }
      else pl.pieces.unshift({ id, what: (t.things ?? []).find((x) => x.id === thingOf.get(id))?.what ?? id, use: "decor", size: "small", usedBy: [n] });
    }));
    const thingIds = new Set(thingOf.keys());
    const alive = new Set(brief.scenes.flatMap((s) => s.present).filter((w) => (t.things ?? []).some((x) => x.id === w)));
    // who of them has a face: whoever speaks or feels, a ghost, a robot. An animal has its own kind's body, and a thing that only acts is a thing
    const faces = new Set(livingThings(t, brief).map((x) => x.id)), beasts = new Set((t.things ?? []).filter((x) => faces.has(x.id) && !!beastOf(x)).map((x) => x.id));
    // L2: everybody designs at once
    const orders = new Map<string, Promise<BuiltPiece>>();
    for (const pl of brief.places) for (const o of pl.pieces) {
      if (orders.has(o.id)) continue;
      // an object already designed as a thing stands in the set as it is
      const had = opts.reuse ? (t.builds ?? []).find((b) => b.id === o.id) : undefined;
      orders.set(o.id, thingIds.has(o.id) ? Promise.resolve({ order: o, source: "ai" as const }) : story && o.what === TREE ? /* (the kit's tree has the limb and the trunk people use) */ Promise.resolve({ order: o, kit: "tree", source: "ai" as const }) : OWN_PIECES[o.what] ? Promise.resolve({ order: o, build: OWN_PIECES[o.what](o.id), source: "ai" as const }) : had ? Promise.resolve({ order: o, build: had, source: "ai" as const }) : buildPiece(call, t.template, o, pl, look, brief.logline, ends.l2, t.language));
    }
    const placedThings = [...orders.keys()].flatMap((id) => (thingOf.has(id) ? [thingOf.get(id)!] : []));
    // (a kit creature is drawn by the creature kit: nobody designs it)
    const kitMade = new Set((t.things ?? []).filter((x) => x.creature).map((x) => x.id));
    const toDesign = [...alive, ...extra.map((x) => x.id), ...placedThings, ...(t.things ?? []).filter((x) => x.parts.length < 8).map((x) => x.id)].filter((id) => !kitMade.has(id) && !beasts.has(id));
    // a reel of animals only still has a cast to design
    const recipeZoo = !(t.characters ?? []).length && [...faces].some((id) => !beasts.has(id) || (t.things ?? []).some((x) => x.id === id && !!x.voice)) && !(opts.reuse && (t.things ?? []).some((x) => x.recipe));
    const keepCast: Cast = { characters: t.characters ?? [], sheet: [], delivery: {} };
    const [cast, built, placements, things] = await Promise.all([
      (none && !recipeZoo) || (!(t.characters ?? []).length && !recipeZoo) || (opts.reuse && (t.characters ?? []).every((c) => c.look2)) ? Promise.resolve({ cast: keepCast, sources: [] as Source[] }) : designCast(call, t, brief, look, /* (who the people are is the last thing to save time on: they always get their call) */ Math.max(ends.l2, Math.min(deadline - 15_000, Date.now() + 50_000)), persons, opts.known),
      Promise.all([...orders.values()]),
      Promise.all(brief.places.map((_, i) => designSet(call, brief, i, ends.l2))),
      toDesign.length ? designThings(call, t, toDesign, faces, look, ends.l2) : Promise.resolve({ things: withStandIns(t.things ?? [], faces, look.accent), sources: {} as Record<string, Source> }),
    ]);
    cast.cast.characters.forEach((c, i) => { if (cast.sources[i]) sources[`casting:${c.id}`] = cast.sources[i]; });
    for (const b of built) if (!thingIds.has(b.order.id)) sources[`build:${b.order.id}`] = b.source;
    placements.forEach((p, i) => { sources[`sets:${brief.places[i].id}`] = p.source; });
    for (const [id, s] of Object.entries(things.sources)) sources[`creature:${id}`] = s;

    // code: the sets the engine plays in
    const byId = new Map(built.map((b) => [b.order.id, b]));
    const sets = brief.places.map((pl, i) => {
      const mine = pl.pieces.flatMap((o) => (byId.get(o.id) ? [{ ...byId.get(o.id)!, order: o }] : []));
      const here = brief.scenes.filter((s) => s.place === i);
      const placement = repairPlacement(placements[i].raw, pl, mine);
      return { ...planSet(pl, look, i, placement, mine, here, thingOf, ("recipes" in sup.kit ? sup.kit.recipes : undefined)?.[i], reel, country), look: placement.look, practicals: lightFor(pl, here, mine).practicals };
    });
    const plans: SetPlan[] = sets.map((s) => s.plan);
    // two pieces stand well apart: people go round them, under them and sit down on them
    if (story) for (const p of plans) { const l = p.pieces.filter((q) => q.x !== undefined); if (l.length === 2 && /* (a table and the chair that belongs to it stay together) */ !l.some((q) => l.some((o) => chairOf(q.id, o.id, l.map((x) => x.id))))) { l.sort((a, b) => a.x - b.x); l[0].x = 18; l[1].x = 80; } }
    // (what hangs on the wall and is reached from a chair, a ladder, a bed hangs over it)
    if (story) for (const b of story.rec.beats) for (const d of b.deeds) { const up = d.to ? pieceId(d.to) : "", on = d.end?.rel === "on" && d.end.of ? pieceId(d.end.of) : ""; for (const p of plans) { const a = p.pieces.find((q) => q.id === up), c = p.pieces.find((q) => q.id === on); if (a && c && a !== c && a.x !== undefined && c.x !== undefined && sets.some((q) => q.builds.some((x) => x.id === a.id && x.hangs !== undefined))) a.x = Math.max(20, Math.min(80, c.x + (c.x < 50 ? 14 : -14))); } }
    const smallest = Math.min(1, ...cast.cast.characters.map((c) => heightOf(c)).filter((h) => h >= 0.55));
    const builds: Build[] = frontWindows(story ? plans as never : [], [...new Map(sets.flatMap((s) => s.builds).map((b) => [b.id, story ? lowered(b, smallest, Object.values(story.rec.start).some((q) => /^(?:sit|kneel|crouch)$/.test(q.pose ?? "") && !!q.of && pieceId(q.of) === b.id) && !sets.some((s) => s.plan.pieces.some((q) => /(?:chair|stool|bench|sofa)$/.test(q.id)))) : b])).values()], story ? /\b(?:car|bus|truck|tram|train|van|jeep|taxi)\b/.test(story.rec.beats.flatMap((b) => b.deeds.map((d) => `${d.end?.of ?? ""}`)).join(" ").replace(/-/g, " ")) : false, story && brief.places.some((q) => !q.indoor && tallIn(`${q.name} ${q.detail ?? ""}`)) ? 4 : 0);
    // a creature that acts beside people is kept near their size, so it never fills the frame or hides them
    // (a kit creature keeps its species' own size against people, a crow small and an elephant big, within reason)
    // (a living thing the writer already drew from parts, a crow on the fence, is still the creature kit's when the
    // kit has it: its parts stay for anything that only knows parts)
    const kitTitle = hash32(t.title ?? "");
    const withKit = (x: Thing): Thing => (!x.creature && (alive.has(x.id) || brief.roster.some((r) => r.id === x.id && r.kind === "creature")) ? kitCreatureThing(x, kitTitle)?.thing ?? x : x);
    const allThings: Thing[] = trueBodies(things.things.map(withKit).map((x) => (x.creature ? { ...x, height: Math.max(0.12, Math.min(1.3, x.height ?? 1)) } : faces.has(x.id) ? { ...x, height: Math.max(0.35, Math.min(1.1, x.height ?? 1)) } : x)).map((x) => (cast.cast.recipes?.[x.id] ? { ...x, recipe: cast.cast.recipes[x.id], height: Math.max(0.15, Math.min(1.5, cast.cast.recipes[x.id].height)) } : x)), (id) => faces.has(id), faces, t);
    const production = t.production ? { ...t.production, cast: t.production.cast.map((c) => (c.delivery?.trim() || !cast.cast.delivery[c.id] ? c : { ...c, delivery: cast.cast.delivery[c.id] })) } : t.production;
    const staged: SceneTimeline = { ...t, characters: cast.cast.characters, things: story ? fitsHead(story.rec, sized(allThings, t.scenes.map((q) => q.voiceover))) : allThings, builds, production };
    const heights = Object.fromEntries((staged.things ?? []).map((x) => [x.id, x.height ?? 1]));
    if (story) plans.forEach((p, i) => besideThePitch(p, brief.places[i]));
    const layouts = plans.map((p) => layoutSet(p, heights, builds));
    if (story && told0) held0 = { told: story.told, rec: story.rec, t: { ...staged, story: story.rec, staging: { sets: plans, shots: [], seed: reelSeed(staged) } as unknown as Staging } as SceneTimeline, order: { rec: story.rec, sets: told0.sets, layouts } };

    const reelKit = () => {
    // the Phase 1 kit, reel-wide: tone, seed, sound and voices. A new version keeps what the reel already had.
    const had = opts.reuse ? (input.staging as Staging | undefined) : undefined;
    const tone = had?.tone ? { tone: had.tone, source: "code" as const } : toneFor(brief, staged, sup.kit.tone);
    const seedN = reelSeed(staged, had?.seed);
    // the music: the Supervisor's mood, else the format's own (a music video plays a song, an ASMR reel none), else the tone
    const fs = formatSound(reelFormat);
    // …but music the idea names outright ("lo-fi music", "লো-ফাই") is what the user asked for, whatever the Supervisor said
    // (the analysis keeps the user's own music words in production.music: "lo-fi beats with soft piano")
    const prod = (t0 as { production?: { understood?: string | null; music?: string | null } }).production;
    const asked = namedMusic(`${prod?.music ?? ""} \n ${idea} \n ${prod?.understood ?? ""}`);
    const sound = had?.sound ?? (asked ? soundFor(staged, asked, tone.tone.register) : sup.kit.music || reelFormat === "story" ? soundFor(staged, sup.kit.music, tone.tone.register) : fs.mix === "foley_first" ? fs : soundFor(staged, fs.music, tone.tone.register));
    const voices = had?.cast?.length ? { cast: had.cast, notes: [] as string[], source: "code" as const } : castFor(staged, brief, sup.kit.voices, persons, tone.tone.preset);
    // the user's series: its characters keep their locked look and voice (a canon look replaces the composed one)
    const series = opts.series ? readSeries(opts.series) : null;
    if (series && !had?.cast?.length) {
      try {
        const ap = applyCanon((staged.characters ?? []) as unknown as Record<string, unknown>[], voices.cast, series, seedN);
        const chars: Character[] = ap.characters.map((ch, i) => {
          const canon = typeof ch.id === "string" && ap.exempt[ch.id.toLowerCase()];
          const parsed = CharacterSchema.safeParse(canon ? { ...ch, figure: undefined } : ch);
          return parsed.success ? parsed.data : (staged.characters ?? [])[i];
        });
        (staged as { characters: Character[] }).characters = chars;
        voices.cast = ap.cast;
        voices.notes.push(...ap.notes);
      } catch (e) { console.warn(`[studio] series canon skipped: ${e instanceof Error ? e.message : e}`); }
    }
    sources.tone = tone.source; sources.voices = voices.source;
    return { had, tone, seedN, voices, series, sound };
    };
    if (story && told0) {
      const kit = reelKit(), order = { rec: story.rec, sets: told0.sets, layouts }, plans1 = plans.map((p, i): SetPlan => { const h = clockTime(told0.sets[i]?.time), q = p as SetPlan & { recipe?: { time?: number } }; return h !== undefined && q.recipe ? ({ ...q, recipe: { ...q.recipe, time: h } } as SetPlan) : p; });
      const bare = { ...staged, scenes: staged.scenes.map((sc) => (sc.screen ? { ...sc, screen: null } : sc)), story: story.rec, staging: { sets: plans1, shots: [], seed: kit.seedN, tone: kit.tone.tone, sound: kit.sound, cast: kit.voices.cast } as unknown as Staging } as SceneTimeline;
      held0 = { told: story.told, rec: story.rec, t: bare, order };
      const done = await stageStoryLater(story.told, bare, order), notes = [...story.notes.map((n) => `story: ${n}`), ...done.notes, ...kit.voices.notes];
      const sheet: Brief = { ...brief, cast: cast.cast.sheet, sets: sets.map((s, i) => ({ place: brief.places[i].id, look: s.look, pieces: s.plan.pieces.map((p) => p.id) })), blocking: (done.timeline.staging as Staging).shots.map((s) => ({ present: Object.keys(s.actors ?? {}) })), sources: sources as Brief["sources"] };
      const fresh = await (await import("../freshness")).freshen({ timeline: done.timeline, staging: done.timeline.staging as Staging, notes, brief: sheet, reuse: opts.reuse, ...(opts.page ? { page: opts.page } : {}), ...(opts.freshness ? { store: opts.freshness } : {}) });
      // (the hour of a story is told: freshness may choose colours, never the time of day)
      const planOf = (i: number) => plans1[i] as { light?: (typeof plans1)[number]["light"]; recipe?: object } | undefined; /* (a carrier's own set stands behind the planned ones and has no plan) */
      const lit = { ...fresh.staging, sets: fresh.staging.sets.map((s, i) => ({ ...s, ...(planOf(i) ? { light: planOf(i)!.light } : {}), ...(planOf(i)?.recipe ? { recipe: planOf(i)!.recipe } : {}) })) } as Staging;
      // (what the place asks people to wear, a mask under the sea, a suit on the moon: the ledger knows it, the record seldom says it)
      const geared = ((x: SceneTimeline): Staging => { try { return putOnGear(lit, x, readLedger(x)); } catch { return lit; } })({ ...done.timeline, staging: lit } as SceneTimeline);
      const shot = await filmStoryLater(story.told, alike({ ...done.timeline, staging: geared, brief: sheet } as SceneTimeline, story.rec), order, { recent: fresh.recent, seed: kit.seedN });
      if (shot.planned && shot.used && fresh.keep) await Promise.resolve(fresh.keep(shot.timeline.staging as Staging, shot.used)).catch((e) => console.warn(`[studio] not remembered: ${e instanceof Error ? e.message : e}`));
      const seconds = (Date.now() - start) / 1000, ai = Object.values(sources).some((s) => s === "ai" || s === "retry"), degraded = !!call && !ai;
      if (times.length) console.info(`[studio] who worked when (s): ${times.join(", ")}`);
      console.info(`[studio] ${t.template}: ${plans.length} set(s) [${plans.map((p) => p.pieces.map((x) => x.id).join("+") || "open").join(" | ")}], ${lit.shots.length} shots from the story record in ${seconds.toFixed(1)} s`);
      const cutBy = t.template === "clay" ? phrased(shot.timeline) : shot.timeline;
      return { timeline: behindLens(onceEach(cutBy)), notes: [...(degraded ? ["the studio's AI roles all fell back to code: this staging was made without a model"] : []), ...fresh.notes, ...shot.notes], ok: true, degraded, sources, seconds };
    }

    // L3: the director blocks each run of scenes in one set
    const people = new Set([...cast.cast.characters.map((c) => c.id), ...alive]);
    // who the words may name: a name is never read as an effect (a boy called Bolt fires no bolt)
    const castAliases: Record<string, string[]> = Object.fromEntries([...cast.cast.characters.map((c) => [c.id, [c.name ?? "", ...roleWord(brief.roster.find((r) => r.id === c.id)?.role)].filter(Boolean)] as const), ...[...alive].map((id) => [id, [id.replace(/[-_]+/g, " "), ...(allThings.find((x) => x.id === id)?.what ? [allThings.find((x) => x.id === id)!.what.split(/[,.]/)[0]] : [])]] as const)]);
    const holdable = allThings.filter((x) => !alive.has(x.id) && !x.creature && ((x.height ?? 1) <= 0.7 || (brief.carried ?? []).some((c) => c.id === x.id))).map((x) => x.id);
    const castNames = [...cast.cast.characters.flatMap((c) => [c.id, c.name ?? ""]), ...allThings.filter((x) => alive.has(x.id) || x.voice).map((x) => x.id), ...brief.roster.map((r) => r.id)].filter(Boolean);
    // a long run in one set is blocked in parts of at most RUN_SHOTS shots, all at once; each part carries on from
    // where the one before left everybody
    const runs: (RunContext & { cont: boolean })[] = runsOf(brief).flatMap((r) => {
      const all = Array.from({ length: r.to - r.from + 1 }, (_, n) => r.from + n);
      const parts = Math.ceil(all.length / RUN_SHOTS), size = Math.ceil(all.length / parts);
      return Array.from({ length: parts }, (_, k) => ({
        set: r.place, scenes: all.slice(k * size, (k + 1) * size), pieces: sets[r.place].pieces, cont: k > 0,
        spots: Object.entries(layouts[r.place].spots).filter(([n]) => !FLOOR_SPOTS.has(n)).map(([name, s]) => ({ name, kind: s.kind })),
        practicals: k > 0 ? [] : sets[r.place].practicals.filter((id) => layouts[r.place].placed.some((p) => p.id === id)),
        names: castNames, aliases: castAliases, things: holdable,
      }));
    });
    // the Screen Designer works beside the Director: what is on a screen the story cuts to
    const screening = designScreens(call, t, brief.scenes.map((sc) => sc.seen ?? ""), ends.director);
    // and, beside it, whole made-up apps a scene shows (a chat, a call, a feed, a news channel, a payment): screen kits
    const kitting = designScreenKits(call, t, brief.scenes.map((sc) => sc.seen ?? ""), ends.director);
    const blocked = await Promise.all(runs.map((run) => (none ? Promise.resolve({ shots: repairRun([], brief, run, people, alive, t.language), source: "code" as const }) : blockRun(call, staged, brief, run, people, alive, ends.director))));
    const screened = await screening;
    if (screened.screens.size) sources.screens = screened.source as Source;
    const kitted5 = await kitting;
    if (kitted5.kits.size) sources.screenKits = kitted5.source as Source;
    blocked.forEach((b, i) => { sources[`director:${runs[i].scenes[0] + 1}-${runs[i].scenes[runs[i].scenes.length - 1] + 1}`] = b.source; });
    // the director's own small steps, by scene: played when no rule fits a scripted action (acts.ts)
    const steps = new Map<number, ToldStep[]>();
    blocked.forEach((b, i) => ("raw" in b ? b.raw : []).forEach((s, k) => { const at = runs[i].scenes[(s.n ?? k + 1) - 1]; if (at !== undefined && s.steps?.length) steps.set(at, s.steps as ToldStep[]); }));
    // put right in order, so who is where carries across the parts of a run
    let carry = new Map<string, string>();
    const blockedShots: ShotOut[] = blocked.flatMap((b, i) => {
      if (!runs[i].cont) carry = new Map();
      return none ? b.shots : repairRun("raw" in b ? b.raw : [], brief, runs[i], people, alive, t.language, carry);
    });
    // the weather the script names carries on through its place until it names another; indoors there is none;
    // the script's on-screen words are a title card in their shot
    // something takes off where the script says it does: a lift the Director put in a shot whose words do not say so
    // is moved to the later shot that does (once off the ground it stays up, so an early take-off empties the scene)
    const saysLift = brief.scenes.map((sc) => liftsIn(sc.seen ?? ""));
    blockedShots.forEach((sh, i) => {
      const lifts = (sh.actions ?? []).filter((a) => a.kind === "lift");
      const later = saysLift.findIndex((v, k) => v && k > i && blockedShots[k]?.set === sh.set);
      if (!lifts.length || saysLift[i] || later < 0) return;
      sh.actions = (sh.actions ?? []).filter((a) => a.kind !== "lift");
      const there = blockedShots[later];
      for (const l of lifts) if (!(there.actions ?? []).some((a) => a.kind === "lift" && a.to === l.to && a.who === l.who)) there.actions = [...(there.actions ?? []), { ...l, at: 0.3 }];
    });
    const weatherOf = new Map<number, string>();
    // the script's own words for it, when nobody filled the field in: what is seen, or what the narrator tells
    const wordsSay = (i: number) => { const x = staged.scenes[i], w = realWeather(`${x?.shot ?? ""} ${x?.narrated ? x.voiceover : ""}`, (staged.characters ?? []).map((c) => c.name ?? "")); return w.over ? "clear" : w.is; };
    const shots: ShotOut[] = blockedShots.map((sh, i) => {
      const sc = staged.scenes[i], place = brief.places[brief.scenes[i]?.place ?? 0];
      // a weather the words of its place do not have (a simile, a name, a guess) is none
      const spoken = sc?.weather && sc.weather !== "clear" ? staged.scenes.filter((_, k) => (brief.scenes[k]?.place ?? 0) === (brief.scenes[i]?.place ?? 0)).map((x) => `${x.shot ?? ""} ${x.voiceover}`).join("\n") : "";
      const named = spoken && !realWeather(spoken, (staged.characters ?? []).map((c) => c.name ?? "")).is ? null : (sc?.weather ?? wordsSay(i));
      // "clear": the script moved on (the next morning, the sun out), so the place's rain stops here
      if (named === "clear") weatherOf.delete(brief.scenes[i]?.place ?? 0);
      const open = place && (!place.indoor || !!sc?.shot && !insideSaid(staged, i));
      if (named === "clear") { /* over */ } else if (named && open) weatherOf.set(brief.scenes[i]?.place ?? 0, named);
      const weather = place && named !== "clear" ? (open && named) || weatherOf.get(brief.scenes[i]?.place ?? 0) : undefined;
      const title = sc?.onscreen?.trim() ? { t: 0.15, text: sc.onscreen.trim() } : undefined;
      // no phone in a hand when nothing near in the story has one
      const calls = CALLS.test(staged.scenes.slice(Math.max(0, i - 2), i + 3).map((x) => `${x.shot ?? ""} ${x.voiceover ?? ""} ${(x.acts ?? []).map((a) => `${a.thing ?? ""} ${a.text ?? ""}`).join(" ")}`).join(" ")), actors = calls ? sh.actors : sh.actors.map((a) => (a.act === "phone" ? { ...a, act: "idle" as typeof a.act } : a));
      return { ...sh, actors, ...(weather ? { weather } : {}), ...(title ? { title } : {}) };
    });
    const { tone, seedN, voices, series, sound } = reelKit();
    // and per shot: the hour, the rain's strength, writing and painting, only where the shot's words ask for them
    // Phase 2 per shot: water, crowds, a ride, a moving set, surfaces, the shot's light, props on paths (kit2.ts),
    // with a reel-wide budget so no reel becomes a crowd or a ride in every shot
    const budget2 = { crowds: 0, rides: 0, water: 0 };
    // Phase 3 per shot: binds, a fight, states, a role's signature, possession (kit3.ts), with a reel-wide budget
    const budget3: Kit3Budget = { binds: 0, fights: 0, states: 0, does: new Set() };
    const roles3 = new Map(voices.cast.filter((r) => r.role).map((r) => [r.id, r.role!]));
    const minors3 = new Set([...(staged.characters ?? []).filter((c) => c.age === "child").map((c) => c.id), ...voices.cast.filter((r) => r.minor).map((r) => r.id)]);
    const peopleIds = new Set((staged.characters ?? []).map((c) => c.id));
    // Phase 4 per shot: prop states, events, a follow, a replay, first-person hands (kit4.ts), with a reel-wide budget
    const budget4 = kit4Budget();
    const howTo = W4.howTo.test(`${brief.logline} ${(t as { title?: string }).title ?? ""}`);
    const libIds = new Set(allThings.filter((x) => x.prop).map((x) => pieceId(x.id)));
    // Phase 5 per shot: overlays, type, panels, a dance (contract fields), and feeds, a show, CCTV, a comic page, the
    // camera's body (put on the staged shot after the validator), with a reel-wide budget
    const budget5 = kit5Budget();
    const names5 = new Map((staged.characters ?? []).map((c) => [c.id, c.name || c.id]));
    // a day in the life: the idea says so, or the lines keep the time (three or more scenes name a clock)
    const dayInLife = isDayInLife(`${idea} \n ${(t0 as { production?: { understood?: string | null } }).production?.understood ?? ""}`) || staged.scenes.filter((sc) => clockIn(`${sc.voiceover ?? ""} ${sc.onscreen ?? ""}`)).length >= 3;
    const post5: Record<string, unknown>[] = [];
    const rides: unknown[] = [];
    const kitted = shots.map((sh, i) => {
      const { kit, kit2, kit3, kit4, kit5, ...rest } = sh;
      const bs = brief.scenes[i], sc = staged.scenes[i];
      // what is SEEN, and a narrator's words (a line somebody speaks may mention last night without it being night)
      const words = [bs?.seen, bs?.narrated || !bs?.speaker ? sc?.voiceover : ""].filter(Boolean).join(" \n ");
      const doer = bs ? (bs.present.includes(bs.speaker) ? bs.speaker : bs.present[0]) : undefined;
      const extra = shotKit({ index: i, scene: bs, words, raw: kit, weather: rest.weather ?? null, pieces: (sets[rest.set]?.pieces ?? []).map((p) => ({ id: p.order.id, what: p.order.what })), cast: people, names: (staged.characters ?? []).map((c) => ({ id: c.id, name: c.name })), doer, seed: seedN, language: t.language === "en" ? "en" : "bn" });
      const set = plans[rest.set] as (SetPlan & { recipe?: { id?: string; crowd?: string } }) | undefined;
      const phase2 = shotKit2({ index: i, words, raw: kit2, scene: bs, place: brief.places[bs?.place ?? 0], recipe: set?.recipe?.id, crowdMod: set?.recipe?.crowd, light: set?.light, weather: rest.weather ?? null, pieces: (sets[rest.set]?.pieces ?? []).map((p) => ({ id: p.order.id, what: p.order.what, use: p.order.use })), names: names5, set: rest.set, before: i ? { travel: rides[i - 1], set: shots[i - 1].set, seen: brief.scenes[i - 1]?.seen ?? "" } : undefined, budget: budget2 }); rides[i] = phase2.travel;
      const p3 = shotKit3({ index: i, words, raw: kit3, scene: bs, people: peopleIds, alive, minors: minors3, tone: tone.tone.preset, roles: roles3, actors: rest.actors, budget: budget3 });
      const phase3 = { ...(p3.binds ? { binds: p3.binds } : {}), ...(p3.combat ? { combat: p3.combat } : {}), ...(p3.actors.length ? { actors: [...rest.actors, ...p3.actors] } : {}) };
      const p4 = shotKit4({ index: i, words, raw: kit4, scene: bs, pieces: (sets[rest.set]?.pieces ?? []).map((p) => ({ id: p.order.id, what: p.order.what, lib: libIds.has(p.order.id) })), people: peopleIds, minors: minors3, paths: ((phase2 as { paths?: { id?: string }[] }).paths ?? []).map((x) => String(x?.id ?? "")).filter(Boolean), earlier: shots.slice(0, i).map((x, j) => ({ words: brief.scenes[j]?.seen ?? "", acts: (x.actions ?? []).map((a) => String(a.kind ?? "")) })), howTo, tone: tone.tone.preset, budget: budget4 });
      const had4 = { ...rest, ...extra, ...phase2, ...phase3 } as Record<string, unknown>;
      const curves4 = p4.curves?.length ? { curves: [...(Array.isArray(had4.curves) ? had4.curves : []), ...p4.curves] } : {};
      const events4 = p4.events?.length ? { events: [...(Array.isArray(had4.events) ? had4.events : []), ...p4.events] } : {};
      // a first-person shot is the maker's hands: no dance, split screen or feed on top of it
      const p5 = p4.fp ? { v2: {}, post: {}, notes: [] } : shotKit5({ index: i, words, said: sc?.voiceover ?? "", onscreen: sc?.onscreen ?? undefined, raw: kit5, present: bs?.present ?? [], speaker: bs && !bs.narrated && bs.speaker ? bs.speaker : null, cast: peopleIds, names: names5, minors: minors3, format: reelFormat, lang: t.language === "en" ? "en" : "bn", shotCount: shots.length, dayInLife, budget: budget5, sets: shots.map((x) => x.set), pieces: (sets[rest.set]?.pieces ?? []).map((p) => p.order.id) });
      post5[i] = p5.post;
      // a caption that says what the shot's title card already says would put the same words on screen twice
      const titled = String((had4.title as { text?: unknown } | undefined)?.text ?? "").replace(/[\s।.!?]+/g, "");
      // and a scene with its own explainer board (scene.visual) already explains: a chart or a map overlay would sit
      // in the same upper half of the frame, one over the other
      const board = !!(sc as { visual?: unknown } | undefined)?.visual;
      const ov5 = (p5.v2 as { overlay?: unknown[] }).overlay?.filter((o) => {
        const kind = (o as { kind?: unknown })?.kind;
        if (board && (kind === "chart" || kind === "map")) { p5.notes.push(`scene ${i + 1}: a ${kind} overlay was left out; the scene's explainer board shows it`); return false; }
        return !(titled && kind === "caption" && String((o as { text?: unknown }).text ?? "").replace(/[\s।.!?]+/g, "") === titled);
      });
      if (ov5 && !ov5.length) delete (p5.v2 as { overlay?: unknown }).overlay;
      const v25 = ov5?.length ? { ...p5.v2, overlay: [...(Array.isArray(had4.overlay) ? (had4.overlay as unknown[]) : []), ...ov5] } : p5.v2;
      return { ...had4, ...curves4, ...events4, ...(p4.subject ? { subject: p4.subject } : {}), ...(p4.fp ? { fp: p4.fp } : {}), ...(p4.replay ? { replay4: p4.replay } : {}), ...v25 };
    });
    // a replay links to the shot it replays: that shot gets an id, the replay a link and its mode (edit layer, A-1)
    kitted.forEach((sh, i) => {
      const r = (sh as { replay4?: { of: number; mode: string } }).replay4;
      delete (sh as { replay4?: unknown }).replay4;
      const src = r ? (kitted[r.of] as Record<string, unknown> | undefined) : undefined;
      if (!r || !src || r.of >= i) return;
      const id = typeof src.id === "string" && src.id ? src.id : `shot${r.of + 1}`;
      src.id = id;
      Object.assign(sh, { link: { kind: "repeat", of: id }, replay: { mode: r.mode } });
    });
    const direction = { sets: [], shots: kitted as unknown as Record<string, unknown>[], seed: seedN, tone: tone.tone, sound, cast: voices.cast };
    const first = toStaging(direction, staged, plans);
    // a script that says what people do is staged from those actions (acts.ts), before the camera looks at it
    const played = stageActs(first.staging, staged, { dry: true, steps }); first.staging = played.staging;

    // L4: the camera, on the blocking as the stage will really play it
    const ctx = cameraContext(first.staging, brief);
    // late: too little of the real deadline is left for one camera call worth making
    const left = deadline - Date.now();
    const late = left < STAFF.camera.timeoutMs * TIME_SCALE * 0.5;
    const style = { ...camStyleOf(first.staging), format: reelFormat };
    // (a story whose every picture is played from its own actions is framed by them, whatever the Cameraman says: nobody waits for that call)
    const framedByActs = played.framed === shots.length;
    const cam = none || late || framedByActs || !ctx.some((c) => c.onStage.length) ? { source: (late && !none ? "fallback" : "code") as Source | "code" }
      // the reel is filmed at the very end by its style's own director: the Cameraman only says what he would love to see
      : await wishReel(call, ctx, brief.logline, deadline, style);
    const hints: Hint[] = [], wishes: Wish[] = [...((cam as { wishes?: Wish[] }).wishes ?? [])];
    sources.camera = cam.source;
    if (late && !none) console.warn(`[studio] ${Math.round((Date.now() - start) / 1000)} s gone, ${Math.max(0, Math.round(left / 1000))} s left to the deadline: the camera was set by rule`);
    // once something has taken off, the shots of its place look up at it, wide and from below: a close framing
    // would show the empty street where it stood
    const aloft = new Set<number>();
    shots.forEach((sh, i) => { if ((sh.actions ?? []).some((a) => a.kind === "lift")) for (let k = i; k < shots.length && shots[k].set === sh.set; k++) aloft.add(k); });
    const framed = (plainCamera(ctx) as unknown as Record<string, unknown>[][]).map((c, i) => (aloft.has(i) ? [{ at: 0, shot: "wide", angle: "low" }] : c));
    const final = toStaging(mergeCamera(direction, framed), staged, plans);
    const acted0 = stageActs(final.staging, staged, { steps }); hints.push(...(acted0.hints ?? [])); wishes.push(...(acted0.wishes ?? []));
    // the pictures, the parts that move on their own and the marks the words speak of (details.ts)
    const detailed = addDetails(acted0.staging, { ...staged, things: acted0.things }, brief.scenes.map((sc) => sc.seen ?? "")), acted = { ...acted0, staging: detailed.staging, things: detailed.things }; final.notes.push(...detailed.notes);
    final.staging = acted.staging; final.notes.push(...acted.gaps.map((g) => `scene ${g.scene + 1}: ${g.who} ${g.do}: ${g.why}; a close-up stands in`));
    // Phase 5 fields the stage validator has no key for, put on the staged shots the same way: feeds, a show, a CCTV
    // console, a comic page, the camera's body or point of view (their own readers check them at render), and the
    // screen kit a scene holds (it replaces that scene's plain screen close-up below)
    post5.forEach((p, i) => { const sh = final.staging.shots[i] as unknown as Record<string, unknown> | undefined; if (sh && p && Object.keys(p).length) Object.assign(sh, p); });
    // A reel is not a slideshow of one app: at most two shots in a row hold the same kit (a third would repeat the
    // same screen), and a kit's shot drops its kinetic type, which would only show blurred behind the phone.
    let runKit = "", run = 0;
    final.staging.shots.forEach((_, i) => {
      const k = kitted5.kits.get(i);
      const sh = final.staging.shots[i] as unknown as Record<string, unknown> | undefined;
      if (!k || !sh || sh.fp || sh.feed || sh.cctv || sh.show || sh.comic || sh.panels) { runKit = ""; run = 0; return; }
      // a reel set before screens existed (a Mughal court, a 1920s city) never cuts to an app or a phone
      if (reel.pack && reel.pack.years.to < 1950) { final.notes.push(`scene ${i + 1}: no ${k.kit.kit} screen in a reel set in ${reel.pack.name.en}`); runKit = ""; run = 0; return; }
      // a CCTV screen is better as the console of live tiles (feed/cctv.tsx), each watching the stage itself, than
      // as a kit's drawn stand-in corridors: the cameras show this place, its people and its pieces
      if (k.kit.kit === "cctv") {
        // one console is enough in a row: after one (or two in the reel), this shot is one camera's own footage
        const prev = final.staging.shots[i - 1] as unknown as Record<string, unknown> | undefined;
        const grids = final.staging.shots.filter((x) => (x as unknown as Record<string, unknown>).cctv).length;
        if (prev?.cctv || grids >= 2) { sh.rig = { pov: "cctv" }; runKit = ""; run = 0; return; }
        const pcs = (sets[(sh as { set?: number }).set ?? 0]?.pieces ?? []).map((p) => p.order.id);
        const here = (sh as { set?: number }).set ?? 0;
        const hm = clockIn(`${brief.scenes[i]?.seen ?? ""} ${staged.scenes[i]?.voiceover ?? ""}`);
        sh.cctv = { tiles: Array.from({ length: 4 }, (_, j) => ({ set: here, size: j % 2 ? "wide" : "medium", ...(j < pcs.length ? { on: pcs[j], size: "insert" } : {}) })), clock: hm ? `${hm}:07` : "23:41:07" };
        if ((sh.rig as { pov?: unknown } | undefined)?.pov === "cctv") delete sh.rig;
        delete sh.type;
        runKit = ""; run = 0;
        return;
      }
      run = k.kit.kit === runKit ? run + 1 : 1; runKit = k.kit.kit;
      if (run > 2) { final.notes.push(`scene ${i + 1}: a third ${k.kit.kit} screen in a row was left out; the scene plays on the stage`); runKit = ""; run = 0; return; }
      if (staged.scenes.some((s) => s.acts?.length)) return; // a script that says what people do is acted, not shown on a screen
      sh.screenKit = { kit: k.kit, presentation: k.presentation, from: k.from, to: k.to };
      if (k.from <= 0.05 && k.to >= 0.95) delete sh.type;
    });
    // Phases 6–7, on the finished blocking and camera: a fight planned by intensity (capped by the tone), sports beats
    // from their planners, and the flocks, swarms and herds the words show (fields the stage validator has no key for)
    const budget6 = kit6Budget();
    final.notes.push(...fightsAndSports(final.staging, staged, brief, allThings, budget6, hints, contestsOf(staged).map(Boolean)));
    final.notes.push(...wildOffPieces(final.staging, allThings));
    final.staging.shots.forEach((sh, i) => {
      const bs = brief.scenes[i], pl6 = brief.places[bs?.place ?? 0], setL = plans[sh.set ?? 0]?.light;
      const words = `${bs?.seen ?? ""} \n ${staged.scenes[i]?.voiceover ?? ""}`;
      const sw = swarmsAndHerds(words, { indoor: !!pl6?.indoor, night: setL === "night" || setL === "evening", seed: seedN + i, budget: budget6 });
      if (sw.swarms || sw.herds) Object.assign(sh, sw);
    });
    for (const [i, sh] of final.staging.shots.entries()) for (const n of formatNotes(reelFormat, sh)) final.notes.push(`scene ${i + 1}: ${n}`);
    final.notes.push(...voices.notes);
    // Phase 3: possession checked once more on the finished reel (rule 35), and a series' canon rules
    const p3 = checkStaging3(final.staging, staged);
    final.staging = p3.staging; final.notes.push(...p3.notes);
    if (series) final.notes.push(...checkCanonUse(final.staging, series, staged.scenes.map((sc) => sc.voiceover)));

    const sheet: Brief = {
      ...brief, cast: cast.cast.sheet,
      sets: sets.map((s, i) => ({ place: brief.places[i].id, look: s.look, pieces: s.plan.pieces.map((p) => p.id) })),
      blocking: ctx.map((c) => ({ present: c.onStage })), sources: sources as Brief["sources"],
    };
    const seconds = (Date.now() - start) / 1000;
    const count = (k: string) => Object.values(sources).filter((s) => s === k).length;
    if (times.length) console.info(`[studio] who worked when (s): ${times.join(", ")}`);
    console.info(`[studio] ${t.template}: ${plans.length} set(s) [${plans.map((p) => p.pieces.map((x) => x.id).join("+") || "open").join(" | ")}], ${final.staging.shots.length} shots, ${final.notes.length} note(s) in ${seconds.toFixed(1)} s (ai ${count("ai")}, retry ${count("retry")}, fallback ${count("fallback")})`);
    // a scene that holds a screen kit shows the app itself: the plain close-up of the same screen would say it twice
    const kitShot = (i: number) => !!(final.staging.shots[i] as { screenKit?: unknown } | undefined)?.screenKit;
    // …and a shot that IS a screen already (a CCTV console, a comic page, split panels, a feed, a broadcast, a camera
    // point of view such as CCTV footage) would be
    // covered by a close-up drawn over the whole frame; a close-up with nothing on it (no words, no icon) says nothing
    const fullScreen = (i: number) => { const sh = final.staging.shots[i] as unknown as Record<string, unknown> | undefined; return !!(sh && (sh.cctv || sh.comic || sh.panels || sh.feed || sh.show || (sh.rig as { pov?: unknown } | undefined)?.pov)); };
    const blank = (sc: Screen) => sc.items.every((it) => (it.kind === "text" || it.kind === "title" || it.kind === "notification") && !it.label.trim() && !it.icon);
    const scenesOut = staged.scenes.map((sc, i) => (screened.screens.has(i) && !kitShot(i) && !fullScreen(i) && !blank(screened.screens.get(i)!) ? { ...sc, screen: screened.screens.get(i)! } : sc.screen ? { ...sc, screen: null } : sc));
    // freshness (src/lib/freshness): steer the light and opening framing away from this page's recent reels, and remember this one
    const fresh = await (await import("../freshness")).freshen({ timeline: staged, staging: final.staging, notes: final.notes, brief, reuse: opts.reuse, ...(opts.page ? { page: opts.page } : {}), ...(opts.freshness ? { store: opts.freshness } : {}) });
    ({ staging: final.staging, notes: final.notes } = fresh);
    const whole = (staging: Staging): SceneTimeline => ({ ...staged, ...(acted.things.length ? { things: acted.things } : {}), ...(acted.gaps.length ? { gaps: acted.gaps } : {}), scenes: scenesOut, staging, brief: sheet });
    // the world round the people (sea bed, moon, smoke as air), before anything asks what the pictures show
    const world = tellWorld(whole(final.staging), ("world" in sup.kit ? sup.kit.world : undefined) as Parameters<typeof tellWorld>[1]);
    final.staging = world.timeline.staging as Staging;
    // coverage: what the script asks to SEE that the reel does not show is said out loud, never swapped in silence
    const missing: string[] = [];
    brief.scenes.forEach((sc, i) => {
      const seen = sc.seen ?? "";
      if (!seen) return;
      if (needsScreen(seen) && !scenesOut[i].screen && !kitShot(i) && !fullScreen(i)) missing.push(`scene ${i + 1}: a screen close-up was asked for and is not shown`);
      const acts = new Set((final.staging.shots[i]?.actions ?? []).map((a) => a.kind));
      if (/\b(?:collapses?|falls? (?:down|over|onto)|faints?|trips?)\b|আছাড়|পড়ে গেল/i.test(seen) && !acts.has("fall")) missing.push(`scene ${i + 1}: somebody falls in the script and does not on screen`);
      if (/\b(?:drops?|slips? (?:from|out of))\b/i.test(seen) && !acts.has("drop")) missing.push(`scene ${i + 1}: something is dropped in the script and not on screen`);
      const drawn = new Set<string>([...(final.staging.shots[i]?.vfx ?? []).map((v) => v.kind), ...(final.staging.shots[i] ? shownByWorld(final.staging.shots[i]) : [])]);
      const lost = cuesIn(seen, castNames).filter((c) => !drawn.has(c.kind) && !(c.aimed && drawn.has("sparks"))).map((c) => c.kind);
      if (lost.length) missing.push(`scene ${i + 1}: the script shows ${lost.join(", ")} and the picture does not`);
      const setHere = final.staging.sets[final.staging.shots[i]?.set ?? 0];
      for (const [id, k] of Object.entries(KNOWN)) if (k.use === "vehicle" && !(final.staging.shots[i] as { travel?: { told?: boolean } } | undefined)?.travel?.told && boards(`${seen} ${sc.line ?? ""}`, k.words) && !(setHere?.pieces ?? []).some((p) => k.words.test(`${p.id} ${(p as { build?: string }).build ?? ""} ${(p as { what?: string }).what ?? ""}`))) missing.push(`scene ${i + 1}: somebody gets into the ${id} in the script and there is no ${id} in the shot`);
      if (liftsIn(seen) && !acts.has("lift")) missing.push(`scene ${i + 1}: something takes off in the script and stays on the ground`);
      missing.push(...heldAndShared(i, `${seen} ${sc.line ?? ""}`, final.staging.shots as unknown as ShotLike[], allThings));
    });
    missing.push(...namedOffStage(brief.scenes.map((sc) => sc.seen ?? ""), staged.characters ?? []));
    // a story with a cast where nobody is on stage in any shot is the worst failure a reel can have: said out loud
    const empty = final.staging.shots.filter((sh) => !Object.keys((sh as { actors?: Record<string, unknown> }).actors ?? {}).length).length;
    if (!none && empty === final.staging.shots.length && final.staging.shots.length) missing.push(`nobody is on stage in any of the ${empty} shots, although the story has a cast`);
    if (missing.length) console.warn(`[studio] not shown: ${missing.join("; ")}`);
    // the safety validators (src/lib/safety) run last on the finished reel: safe repairs applied, the rest noted
    // …and the camera comes after them: from here on nobody writes a camera key
    const safe = film(world.timeline, { hints, wishes, recent: fresh.recent, seed: seedN });
    if (!safe.planned) console.warn("[studio] no camera could be planned: the reel is seen by its plain one");
    if (safe.planned && safe.used && fresh.keep) await fresh.keep(safe.timeline.staging as Staging, safe.used);
    // every role fell back although a model was there to ask: said, so the caller can log it and warn
    // …and when the roles a viewer sees (every Director run and the Cameraman) fell back although the brief answered:
    // the blocking and framing are code-made, said in the reel's notes and to the caller
    const ai = (s: Source | "code" | undefined) => s === "ai" || s === "retry";
    const allDown = !!call && !Object.values(sources).some(ai);
    const dirKeys = Object.keys(sources).filter((k) => k.startsWith("director:"));
    const staffDown = !!call && !none && dirKeys.length > 0 && !dirKeys.some((k) => ai(sources[k])) && !ai(sources.camera);
    const degraded = allDown || staffDown;
    const said = allDown ? ["the studio's AI roles all fell back to code: this staging was made without a model"] : staffDown ? ["the Director and the Cameraman fell back to code: the blocking and framing of this staging were made without a model"] : [];
    return { timeline: onceEach(read && !story ? { ...safe.timeline, story: read.rec } : safe.timeline), notes: [...said, ...final.notes, ...missing, ...safe.notes], ok: true, degraded, sources, seconds };
  } catch (err) {
    // a bug of ours, not a provider's: the reel still plays, on the plain staging
    console.error(`[studio] failed: ${err instanceof Error ? err.stack ?? err.message : err}`);
    // the record outlives whatever broke: who is where and does what is staged from it
    try {
      const read = held0 ? null : await (telling as ReturnType<typeof tellStory> | null), h: Held | null = held0 ?? (read ? { told: read.told, rec: read.rec, t: read.timeline } : null), made = h && fromRecord(h, { seed: reelSeed(input) });
      if (made) { console.warn("[studio] staged from the story record all the same"); return { timeline: made.timeline, notes: ["the studio failed: the reel was staged from its story record", ...made.notes], ok: true, degraded: true, sources: { ...sources, studio: "fallback" }, seconds: (Date.now() - start) / 1000 }; }
    } catch (e) { console.error(`[studio] nor from its record: ${e instanceof Error ? e.message : e}`); }
    const seconds = (Date.now() - start) / 1000;
    try {
      const plain: SceneTimeline = { ...input, staging: plainStaging(input) }, shot = film(tellWorld(plain).timeline, { seed: reelSeed(input) });
      return { timeline: shot.planned ? shot.timeline : plain, notes: ["the studio failed: a plain staging was used"], ok: true, degraded: true, sources: { ...sources, studio: "fallback" }, seconds };
    }
    catch { return { timeline: input, notes: ["the studio failed"], ok: false, degraded: true, sources: { ...sources, studio: "fallback" }, seconds }; }
  } finally { quit.abort(); }
}

type ShotLike = { set?: number; actors?: Record<string, { t?: number; at?: string; hold?: unknown }[]> };

const SHARED = /\b(?:shar(?:e|es|ed|ing)|together under|under (?:one|the same|a single|the))\b/i;
const IN_HAND = /\b(?:hold(?:s|ing)?|carr(?:y|ies|ying)|hands?|gives?|gave|tilts?|grabs?|shar(?:e|es|ed|ing)|under (?:one|the same|a single|the))\b/i;

/**
 * Fidelity of held and shared things: a designed thing the script puts in somebody's hand (or over two people's
 * heads) that nobody holds in the shot, and a shared one whose sharers stand at opposite sides, are said out loud.
 */
export function heldAndShared(i: number, text: string, shots: readonly ShotLike[], things: readonly Thing[]): string[] {
  if (!text.trim() || !IN_HAND.test(text)) return [];
  const out: string[] = [];
  const shot = shots[i];
  const actors = Object.entries(shot?.actors ?? {});
  // where each person ends up standing in this shot: a shot that does not move them keeps them where the last shot
  // in the same set left them
  const at = new Map<string, string>();
  for (let j = 0; j <= i; j++) {
    if (j > 0 && shots[j]?.set !== shots[j - 1]?.set) at.clear();
    for (const [who, keys] of Object.entries(shots[j]?.actors ?? {})) for (const k of keys) if (k.at) at.set(who, k.at);
  }
  for (const th of things) {
    if (th.creature) continue;
    const word = th.id.replace(/[_-]+/g, " ").toLowerCase();
    if (!word || !new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?\\b`, "i").test(text)) continue;
    const holders = actors.filter(([, keys]) => keys.some((k) => typeof k.hold === "string" && k.hold.toLowerCase() === th.id.toLowerCase()));
    if (!holders.length) { out.push(`scene ${i + 1}: the script has the ${word} in hand and nobody holds it`); continue; }
    if (!SHARED.test(text) || actors.length < 2) continue;
    const where = new Set(actors.map(([who]) => at.get(who) ?? "").filter(Boolean));
    if (where.size > 1 && (where.has("left") && where.has("right") || [...where].some((w) => w.startsWith("off")) || !where.has("center"))) out.push(`scene ${i + 1}: the ${word} is shared in the script and the people under it stand apart`);
  }
  return out;
}

/** A person the script NAMES in a screenplay's capitals (MISS RUMANA) who is not in the cast: on screen nobody plays them. */
export function namedOffStage(seen: readonly string[], cast: readonly { id: string; name?: string }[]): string[] {
  const known = cast.flatMap((c) => [c.id, c.name ?? ""]).map((x) => x.toLowerCase()).filter(Boolean);
  const named = new Set<string>();
  for (const text of seen) for (const m of text.matchAll(/\b([A-Z][A-Z'’.]{2,}(?:\s+[A-Z][A-Z'’.]{1,})*)\b/g)) {
    const name = m[1].trim();
    const words = name.toLowerCase().split(/\s+/);
    if (/^(?:POV|CCTV|TV|OK|SMS|ATM|USA|UK|BBC|CNN|NASA|FIFA|EXT|INT|CUT|FADE|CLOSE|WIDE|SFX|VO|OS)$/.test(name)) continue;
    if (words.some((w) => known.some((k) => k === w || k.includes(w) || w.includes(k)))) continue;
    named.add(name);
  }
  return [...named].slice(0, 4).map((n) => `${n} is named in the script but not on stage (not in the cast)`);
}

export { STAFF } from "./staff";
export type { Caller, Source, StudioRole } from "./ask";
export type { Brief } from "./brief";
