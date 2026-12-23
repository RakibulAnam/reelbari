import { z } from "zod";
import type { SceneTimeline } from "../../remotion/schema";
import { ACTS, HOLDS, MOODS, type Mood } from "../../remotion/stage/rig";
import { EMOTES, STEP_KINDS, VFX_KINDS } from "../../remotion/stage/types";
import { arr, ask, bool, num, str, type Caller, type Source } from "./ask";
import type { Brief, BriefScene } from "./brief";
import type { BuiltPiece } from "./builds";
import { cuesIn, effectsFromWords, maskNames } from "./effects";
import { beatsFromWords, DRIVER_WORDS, FALL_WORDS, mention, ownWords, sitsIn, STANDS, type Beat } from "./beats";
import { KitShotSchema, type KitShotRaw } from "./kit";
import { KIT2_PROMPT, Kit2ShotSchema, type Kit2ShotRaw } from "./kit2";
import { STAFF } from "./staff";
import { KIT3_PROMPT, Kit3ActorSchema, Kit3ShotSchema, type Kit3ShotRaw } from "./kit3";
import { KIT4_PROMPT, Kit4ShotSchema, type Kit4ShotRaw } from "./kit4";
import { KIT5_PROMPT, Kit5ShotSchema, formatDirectorLines, type Kit5ShotRaw } from "./kit5";
import { readFormatId } from "../formats";

/**
 * The Director: blocks the actors for one run of scenes that play in the same built set: where each person
 * is, what they do, what the set does. No camera (the Cameraman's), no sets, no designing. One call per run,
 * all runs at once. The answer is put right in code (only the people the brief lists are on stage, never more
 * than two unless the line needs a third, nobody still), and the stage's own validator checks every spot.
 */
export type ShotOut = { set: number; say: string | null; camera: Record<string, unknown>[]; actors: Record<string, unknown>[]; pieces: Record<string, unknown>[]; fx: Record<string, unknown>[]; actions?: Record<string, unknown>[]; vfx?: Record<string, unknown>[]; weather?: string; title?: { t: number; text: string };
  /** the kit fields the Director wrote for this shot (hour, rain, writes, paints), read and checked by kit.ts */
  kit?: KitShotRaw;
  /** the Phase 2 fields the Director wrote (water, crowd, ride, rock, sit, lighting, paths), read and checked by kit2.ts */
  kit2?: Kit2ShotRaw;
  /** the Phase 3 fields the Director wrote (binds, combat), read and checked by kit3.ts */
  kit3?: Kit3ShotRaw;
  /** the Phase 4 fields the Director wrote (prop states, events, a follow, a replay, first-person hands), checked by kit4.ts */
  kit4?: Kit4ShotRaw;
  /** the Phase 5 fields the Director wrote (overlays, type, panels, feeds, a show, CCTV, a comic page, the camera's body, a dance), checked by kit5.ts */
  kit5?: Kit5ShotRaw };
export type RunContext = {
  set: number;
  /** scene indexes of the run, in order */
  scenes: number[];
  pieces: BuiltPiece[];
  /** spot names this set really offers (from the engine's layout when it knows the pieces, else by the contract) */
  spots: { name: string; kind: string }[];
  /** pieces to switch on as the run starts (a TV, a lamp at night) */
  practicals: string[];
  /** the cast's ids and names (and the designed things'), taken out of the words before effects are read from them */
  names?: string[];
  /** id -> the names the script calls them by, for reading who does what in the words */
  aliases?: Record<string, string[]>;
  /** small designed things that can be held (ids) */
  things?: string[];
};

const EXAMPLE = {
  shots: [
    { n: 1, actors: [{ who: "rafi", at: 0, spot: "bed.lie", act: "phone", mood: "happy" }, { who: "rafi", at: 0.6, act: "startled", mood: "shock", emote: "surprise" }], pieces: [{ at: 0.55, piece: "door", knock: 1 }], fx: [{ at: 0.55, text: "ঠক ঠক!", on: "door" }] },
    { n: 2, actors: [{ who: "ma", at: 0, spot: "door.outside" }, { who: "ma", at: 0.15, spot: "door.in", act: "handsHips", mood: "stern" }, { who: "rafi", at: 0.05, act: "hide", mood: "nervous", emote: "sweat" }], pieces: [{ at: 0.1, piece: "door", open: 1 }], fx: [] },
  ],
};

export function directorSystem(): string {
  return `${STAFF.director.opening}
You block the actors for a run of scenes that all play in ONE set that is already built: where each person is, what they do with body and face, what the set does. A stage engine draws and animates it from your blocking.
You do NOT decide: the camera, the set, who is in a scene (given as "seen"), costumes, colours.

"shots": exactly one per scene, in order. A shot is { n, actors, pieces, fx }:
- actors: only what CHANGES in this scene: { who, at, spot, act, mood, hold, emote }. "at" is when, 0 (start) to 1. Everything carries over to the next scene; give each person a spot the first time they are seen. Somebody seated stays seated until you give them a new spot: when they get up, get off, or walk away, give the spot they go to (a piece's ".front", or "left"/"center"/"right"). The puller or driver of a vehicle takes its ".driver" spot, the passengers its ".seat".
  spot: one of the set's spots listed in the brief (a seat, a bed, behind a counter, in a doorway, in front of a piece), or the open floor: left | center | right, or out of frame: offLeft | offRight.
  act: ${ACTS.join(" | ")}. The engine picks the standing, seated or lying version from the spot.
  mood: ${MOODS.join(" | ")}.
  hold: ${HOLDS.join(" | ")} | none, or the id of a listed thing they carry. An object the story is about is HELD and shown.
  emote: a comic mark by the head for a beat: ${EMOTES.join(" | ")}.
- pieces: what the set does: { at, piece, open (0..1), knock (1), on (0 or 1) }. A door opens before anyone comes through it.
- fx: at most one written sound { at, text, on: piece id }, max 2 words, in the script's language (an English reel: English words like "BOOM!", "DING!"; a Bangla reel: Bangla words).
- actions: what PHYSICALLY happens: { at, kind: kick | throw | give | drop | hit | fall | lift, who, thing, to, result: hit | miss | catch, count }. The engine plays it out: the wind-up, the strike on "at", the thing flying, the target going down. A person who falls down is { kind: "fall", who: that person } and lies flat for a moment before getting up. Something that takes off and flies up out of the picture (a rickshaw, a broom, a balloon) is { kind: "lift", to: its piece or thing id }: everybody sitting on it goes up with it; a person who floats up is { kind: "lift", who }. Every item listed under HAPPENS for a scene is written as an action, with "at" between 0.3 and 0.6 so there is time to see it coming and time to react.
- steps: ONLY for an action no "act" and no "kind" above covers, done with the hands on something (a jar unscrewed, a drawer searched): 2 to 6 small steps in order, { at, for (how long, 0.05 to 0.4), who, do: ${STEP_KINDS.join(" | ")}, target: a piece id, a thing id, "<person>.hand | shoulder | head | pocket", or "self.mouth | front" }.
- hour: ONLY when THE SHOT or the line names the time of day or its change: an hour 0 to 24 (dawn 6, noon 13, sunset 18, night 22), or { from, to } when it changes during the scene ("the sun goes down": { from: 17, to: 20 }).
- rain: ONLY when it rains, storms, snows or is foggy: how strong, 0 to 1, or { from, to } when it builds or stops.
- writes: ONLY when somebody writes, or words appear written, in this scene: [{ at, on: a piece id or the writer's id (paper in the hand), text: the exact words written (at most 6 words, in the script's language), medium: pen | chalk | marker | spray | brush | neon | sand | steam | carve | print, by: who writes }].
- paints: ONLY when somebody paints or draws alpana, mehndi, a mural or rickshaw art: [{ at, on: floor | wall | hand | a piece id, image: alpana | mehndi | mural | rickshaw, medium: brush | chalk | rice_paste | mehndi | spray | ink | crayon, by }].
${KIT2_PROMPT}
${KIT3_PROMPT}
${KIT4_PROMPT}
  (replay.of counts in the numbered list of scenes below.)
${KIT5_PROMPT}
  (feed.scene counts in the numbered list of scenes below. The reel's FORMAT, when one is given, says which of these it uses.)
- vfx: light, energy, smoke, steam, fire and magic, drawn over the picture: { at, kind, from, to, color } with kind ${VFX_KINDS.join(" | ")}. from / to: a person's id, a piece id, a thing id, or "sky". A spell or blast sent at somebody is a bolt (or beam) from the one who sends it to its target; sent back, it is a second bolt the other way. Whatever THE SHOT says glows, sparks, steams, smokes, burns, shields or bursts gets its vfx at that moment, on who or what it is. color: a hex colour when the shot names one ("emerald" #2ecc71, "marigold" #f5a623). At most 4 per shot.

RULES
- SHOW IT. If the story says something happens, it happens ON SCREEN as an action. The line is what people say around it. A scene with HAPPENS and no action is wrong.
- WHO IS ON STAGE. The people listed as "seen" play the scene in the front (left | center | right, or a piece's spot), at most 3, a spot apart, facing each other. The people "watching from the back row" are placed and made to react by the engine: write NOTHING for them (no actors entries), unless one of them steps forward or speaks. Whoever kicks or throws stands on the open floor on the far side from the target; nobody stands between them.
- THE FRONT ROW REACTS. After an action, and on every punch word, each "seen" person changes act and mood, a beat apart and NOT the same as each other. Keep each scene to at most 6 actors entries: short answers are better than long ones.
- EVERY LINE IS ILLUSTRATED: what does the viewer SEE that makes this line clear or funny? If the line is about a piece or a thing, somebody is using it or holding it.
- THE REACTION LANDS JUST BEFORE THE WORD: put the change of act, mood or emote at 0 to 0.1; a second change on the punch word (0.5 to 0.7) is the laugh.
- NOTHING IS STILL: in every scene somebody changes act or mood, or moves, or the set does something.
- A HIT SHAKES THE FRAME: a knock, a slam, a fall, a shout is written as an fx sound at that moment.
- PEOPLE USE THE SET: they lie in the bed, sit on the bench, stand behind the counter, ride the rickshaw. Entrances are real: through a doorway (start at <id>.outside, open it, move to <id>.in) or walking in from offLeft / offRight.
- The last scene ends on the face that reacts.

Example (set: bed with spots bed.lie, bed.front; door with spots door.in, door.outside, door.front. Scene 1 seen: rafi. Scene 2 seen: ma, rafi):
${JSON.stringify(EXAMPLE)}

Return ONLY JSON: { "shots": [ ... ] }`;
}

export function directorUser(t: SceneTimeline, brief: Brief, run: RunContext): string {
  const place = brief.places[brief.scenes[run.scenes[0]].place];
  const seen = new Set(run.scenes.flatMap((i) => brief.scenes[i].present));
  const cast = [...seen].map((id) => {
    const c = (t.characters ?? []).find((x) => x.id === id);
    const r = brief.roster.find((x) => x.id === id);
    const kit = (t.things ?? []).find((x) => x.id === id)?.creature;
    // a kit creature (a goat, a crow, a sheet ghost) walks, flies or swims to a spot like anyone, and its mouth moves with its lines
    return c ? `${id} (${c.name || id}: ${c.age === "child" ? "a CHILD" : c.age} ${c.gender}${r?.role ? `, ${r.role}` : ""})` : kit ? `${id} (a creature, ${kit.words}: ${r?.role ?? ""}; it walks, runs, flies or swims to a spot like anyone (walk: true), it has no acts and holds nothing)` : `${id} (a creature: ${r?.role ?? ""}; it stands or floats, it has no acts and holds nothing)`;
  }).join("; ");
  const carried = (t.things ?? []).filter((x) => !seen.has(x.id) && !run.pieces.some((p) => p.order.id === x.id.replace(/-/g, "")) && ((x.height ?? 1) <= 0.7 || (brief.carried ?? []).some((c) => c.id === x.id))).map((x) => `${x.id} (${x.what})`).join("; ");
  const pieces = run.pieces.map((p) => { const own = run.spots.filter((s) => s.name.startsWith(`${p.order.id}.`)); return `- ${p.order.id}: ${p.order.what} (${p.order.use})${own.length ? `. Spots: ${own.map((s) => `${s.name} (${s.kind})`).join(", ")}` : ". On the wall, no spots"}`; }).join("\n");
  const scenes = run.scenes.map((i, n) => {
    const s = brief.scenes[i], sc = t.scenes[i];
    return `${n + 1}. [${(sc.audioDurationSec ?? sc.durationSec ?? 4).toFixed(1)} s] ${s.narrated || !s.speaker ? (s.line ? "NARRATION" : "SILENT SHOT") : `${s.speaker} speaks`} | seen: ${s.present.join(", ") || "nobody"}${s.seen ? ` | THE SHOT (stage exactly this: every pose, move and thing it names): ${s.seen}` : ""}${s.watchers?.length ? ` | watching from the back row: ${s.watchers.join(", ")}` : ""}${s.happens?.length ? ` | HAPPENS: ${s.happens.map((h) => `${h.who ?? ""} ${h.kind}${h.thing ? ` ${h.thing}` : ""}${h.to ? ` -> ${h.to}` : ""} (${h.result ?? "hit"}${h.count ? `, ${h.count} go down` : ""})`).join("; ")}` : ""}${s.reacts?.length ? ` | reactions: ${s.reacts.map((r) => `${r.who} ${r.how}`).join(", ")}` : ""} | mood ${s.emotion}, ${s.beat}${s.event !== "none" ? `, event: ${s.event}` : ""}${s.focus ? `, about: ${s.focus}` : ""} | "${s.line}"`;
  }).join("\n");
  // the reel's format (src/lib/formats): its beats, pacing, shot grammar and words on screen guide the blocking
  const fmt = formatDirectorLines(readFormatId((brief as { reelFormat?: unknown }).reelFormat), "en");
  return `Story: ${brief.logline}
Tone: ${brief.tone || "light"}${fmt ? `\n${fmt}` : ""}
THE SET: ${place.name} (${place.indoor ? "indoors" : "outdoors"}, ${place.time}).
${pieces || "- no pieces: an open place"}
Open floor: left, center, right. Out of frame: offLeft, offRight.
Cast in these scenes: ${cast || "nobody"}${carried ? `\nThings that can be held: ${carried}` : ""}

The scenes (${run.scenes.length}, so ${run.scenes.length} shots):
${scenes}

Block them. Return the JSON now.`;
}

export const BlockingSchema = z.object({
  shots: arr(z.object({
    n: num,
    actors: arr(z.object({ who: str(24), at: num, spot: str(40), act: str(16), mood: str(12), hold: str(24), face: str(8), walk: bool, emote: str(10), ...Kit3ActorSchema }), 12),
    pieces: arr(z.object({ at: num, piece: str(24), open: num, knock: num, value: num, on: num, over: num }), 6),
    fx: arr(z.object({ at: num, text: str(16), on: str(24) }), 2),
    actions: arr(z.object({ at: num, kind: str(10), who: str(24), thing: str(40), to: str(40), result: str(8), count: num }), 4),
    vfx: arr(z.object({ at: num, kind: str(12), from: str(40), to: str(40), color: str(12) }), 4),
    steps: arr(z.object({ at: num, for: num, who: str(24), do: str(12), target: str(40) }), 8),
    ...KitShotSchema,
    ...Kit2ShotSchema,
    ...Kit3ShotSchema,
    ...Kit4ShotSchema,
    ...Kit5ShotSchema,
  }), 12),
});
export type BlockingRaw = z.infer<typeof BlockingSchema>;

/** effects that are magic, not weather or cooking: kept only in a story that has magic in it */
const SPELL_KINDS = new Set(["bolt", "beam", "shield", "runes"]);
const MAGIC_WORDS = /\b(?:magic\w*|spells?|wands?|wizards?|witch\w*|sorcer\w*|enchant\w*|curses?|jinn|djinn|genie|ghosts?|spirits?|superhero\w*|super ?powers?|magical powers?|lasers?|aliens?|sci-?fi|fantasy|jadu)\b|জাদু|যাদু|মন্ত্র|জাদুকর|ডাইনি|জ্বীন|জিন|ভূত|অভিশাপ|তন্ত্র|অলৌকিক|সুপারহিরো/i;
const ACT_FOR: Record<Mood, string> = { happy: "cheer", sad: "slump", angry: "handsHips", shock: "startled", nervous: "think", stern: "armsCrossed", deadpan: "shrug", sleepy: "slump", neutral: "point" };
/** the same feeling is not the same gesture every time: the shots of a reel walk round these, the first one the biggest */
const ACTS_FOR: Partial<Record<Mood, string[]>> = { happy: ["cheer", "laugh", "handsHips", "clap", "stand"], shock: ["startled", "hide", "stop", "leanIn"], sad: ["slump", "think", "slump", "facepalm"], angry: ["handsHips", "point", "armsCrossed"], nervous: ["think", "hide", "shrug"] };
/** a line said low: the body stays quiet too */
const SOFTLY = /ফিসফিস|আস্তে|নরম|মৃদু|আদর|শান্ত|চুপ|\b(?:whisper\w*|soft\w*|gentl[ey]\w*|quiet\w*|murmur\w*|tender\w*)\b/i;
const actFor = (m: Mood, n: number, quiet: boolean): string => { const l = ACTS_FOR[m]; if (!l) return ACT_FOR[m] ?? "point"; return quiet ? (m === "sad" ? "slump" : m === "nervous" ? "think" : "idle") : l[n % l.length].replace("stand", "idle"); };
const OFF = (spot: string | undefined) => !!spot && /^off/i.test(spot);
/** the most people a shot keeps on stage (a 9:16 frame holds four side by side with room) */
export const STAGE_MAX = 4;
/** words just after a name that say they have gone ("the boy has left", "খোকা চলে গেছে") */
const GONE = /^\S*\s*(?:has |had |is )?(?:gone|left|already gone)\b|^\S*\s*(?:চলে )?(?:গেছে|গেল|গিয়েছে)/i;
/** who a scene is about: its speaker, and whoever on stage its line or its shot names ("gull" names a seagull) */
export function subjectsOf(s: Pick<BriefScene, "line" | "seen" | "speaker">, present: string[]): string[] {
  const text = `${s.line ?? ""} ${s.seen ?? ""}`.toLowerCase();
  const words = text.split(/[^\p{L}\p{M}]+/u).filter((w) => w.length >= 4);
  const named = (who: string) => { const id = who.toLowerCase().replace(/[-_]+/g, " ").trim(), flat = id.replace(/ /g, ""); return (id.length >= 3 && text.includes(id)) || words.some((w) => flat.endsWith(w) || flat.endsWith(w.replace(/s$/, ""))); };
  return present.filter((w) => w === s.speaker || named(w));
}

/**
 * The blocking of one run, safe to stage, whoever wrote it (pass no shots for the code's own blocking):
 * one shot per scene; only the people the brief lists act; the stage never holds more than two people unless
 * the brief lists a third; everybody seen has a place; every scene has something happening in it.
 */
export function repairRun(raw: BlockingRaw["shots"], brief: Brief, run: RunContext, cast: Set<string>, alive: Set<string>, language: "bn" | "en" = "bn", carry?: Map<string, string>): ShotOut[] {
  // (a name is no magic: a boy called Bolt, a girl called Jinn)
  const names = [...(run.names ?? []), ...cast];
  const storyMagic = MAGIC_WORDS.test(maskNames([brief.logline, brief.genre, ...(brief.scenes ?? []).map((x) => x.seen)].filter((x) => typeof x === "string").join(" "), names));
  // a run cut into several calls carries on where the call before it left everybody
  const stage = carry ?? new Map<string, string>();
  // who holds each designed thing now: one thing is in one hand (an umbrella handed over leaves the giver's hand)
  const holder = new Map<string, string>();
  const continued = stage.size > 0;
  const numbered = raw.length > 0 && raw.every((s) => s.n !== undefined) && new Set(raw.map((s) => Math.round(s.n!))).size === raw.length;
  const door = run.pieces.find((p) => p.order.use === "doorway")?.order.id;
  const has = (name: string) => run.spots.some((s) => s.name === name);
  /** where somebody goes when nobody said: on the piece the line is about when it takes people, else an open side */
  const home = (who: string, s: BriefScene, sceneIdx: number, start?: string): string => {
    const taken = new Set(stage.values());
    // where the words have them as the shot starts (on the seat they climb down from, at the handlebars they pedal)
    if (start && has(start) && !taken.has(start)) return start;
    // a seat, a bed or a ride only when the shot's own words seat somebody, and never for one the words keep on their
    // feet: a scene about a bench is not everybody sitting down; whoever pulls or drives sits at the front
    const words = ownWords(s.seen ?? "");
    const seated = sitsIn(words) && !(STANDS.test(words) && !/\b(?:sits?|sitting|seated|lies?|lying)\b|বসে|শুয়ে/i.test(words));
    const drives = DRIVER_WORDS.test(`${who} ${(run.aliases?.[who] ?? []).join(" ")}`);
    if (!alive.has(who)) for (const p of run.pieces) {
      if (!(s.focus === p.order.id || p.order.usedBy.includes(sceneIdx))) continue;
      // lying or sitting on it, riding it (a passenger in the seat, the puller at the front), or standing behind it
      const rank = (n: string) => (drives && n.endsWith(".driver") ? -1 : seated && n.endsWith(".lie") ? 0 : seated && n.endsWith(".seat") ? 1 : seated && /\.sit\d*$/.test(n) ? 2 : n.endsWith(".behind") ? 3 : seated && n.endsWith(".driver") ? 4 : 9);
      const own = run.spots.map((sp) => sp.name).filter((n) => n.startsWith(`${p.order.id}.`) && rank(n) < 9 && !taken.has(n)).sort((x, y) => rank(x) - rank(y))[0];
      // a ride takes its passengers too: when the words seat people on a vehicle, the second rider sits beside the first
      const ride = seated && (p.order.use === "vehicle" || /rickshaw|van|cart|boat|cycle|bike/i.test(p.order.id)) && /\.(?:seat\d*|sit\d*)$/.test(own ?? "");
      if (own && (who === (s.present[0] ?? who) || rank(own) < 0 || ride)) return own;
    }
    // onlookers keep to the back row
    if ((s.watchers ?? []).includes(who)) { const back = ["backLeft", "backRight", "backCenter", "backFarLeft", "backFarRight"].find((n) => has(n) && !taken.has(n)); if (back) return back; }
    return ["left", "right", "center"].find((n) => !taken.has(n)) ?? ["backLeft", "backRight", "backCenter", "backFarLeft", "backFarRight"].find((n) => has(n) && !taken.has(n)) ?? "center";
  };
  return run.scenes.map((sceneIdx, j) => {
    const s = brief.scenes[sceneIdx];
    const given = numbered ? raw.find((x) => Math.round(x.n!) === j + 1) : raw[j];
    // somebody the shot's own words name is in it, even when the brief forgot to list them (the child she gives the
    // umbrella to), unless the words say they have gone
    const said = `${ownWords(s.seen ?? "")} ${s.line ?? ""}`;
    const namedIn = [...cast].filter((w) => {
      if (s.present.includes(w) || (s.watchers ?? []).includes(w)) return false;
      const i = mention(said, [w, w.replace(/[-_]+/g, " "), ...(run.aliases?.[w] ?? [])]);
      return i < Infinity && !GONE.test(said.slice(i, i + 40));
    });
    // a rickshaw or a boat in the shot's words is pulled or rowed by the cast's own puller or boatman (a ride with an
    // empty saddle rolls along by itself)
    if (/rickshaw|রিকশা|রিক্সা|\bboats?\b|নৌকা|\bvan\b|ভ্যান/i.test(said)) for (const w of cast) {
      if (s.present.includes(w) || namedIn.includes(w) || alive.has(w)) continue;
      if (DRIVER_WORDS.test(`${w} ${(run.aliases?.[w] ?? []).join(" ")}`)) namedIn.push(w);
    }
    const watchers = (s.watchers ?? []).filter((w) => cast.has(w) && !s.present.includes(w));
    const present = [...s.present.filter((w) => cast.has(w)), ...namedIn, ...watchers];
    // a 9:16 frame holds four people side by side with room; more than that and bodies cover each other
    const limit = Math.max(2, Math.min(STAGE_MAX, present.length));
    const subjects = new Set(subjectsOf(s, present));
    const actors: Record<string, unknown>[] = [];
    const before = new Map(stage);
    const placed = new Set(stage.keys());
    // the script's verbs for this shot, read in code (beats.ts): what each person does, as blocking
    const beats: Beat[] = beatsFromWords(s.seen ?? "", { present, aliases: run.aliases ?? {}, pieces: run.pieces.map((p) => ({ id: p.order.id, what: p.order.what })), spots: run.spots, things: run.things, alive, at: new Map(stage) });
    // where a beat needs somebody to start: on the seat of what they climb down from or stand up off, at the driver's
    // spot of what they pedal, on the seat of a ride they are already riding when first seen
    const startOf = new Map<string, string>();
    for (const b of beats) {
      if (startOf.has(b.who) || stage.has(b.who)) continue;
      const k = b.keys.find((x) => x.who === b.who);
      if (b.kind === "climbOff") { const veh = String(k?.spot ?? "").split(".")[0]; const seat = run.spots.find((x) => x.name === `${veh}.seat` || (x.name.startsWith(`${veh}.`) && x.kind === "sit" && !x.name.endsWith(".driver")))?.name; if (seat) startOf.set(b.who, seat); }
      else if ((b.kind === "ride" || b.kind === "sitDown") && typeof k?.spot === "string") { startOf.set(b.who, k.spot); delete k.spot; delete k.walk; }
    }
    for (const a of [...(given?.actors ?? [])].sort((x, y) => (x.at ?? 0) - (y.at ?? 0))) {
      const who = (a.who ?? "").toLowerCase();
      if (!cast.has(who)) continue;
      const leaving = OFF(a.spot);
      // somebody the brief does not list in this scene may only leave
      if (!present.includes(who)) { if (stage.has(who) && leaving) { actors.push({ who, at: a.at ?? 0, spot: a.spot }); stage.delete(who); } continue; }
      if (actors.filter((x) => x.who === who).length >= 4) continue;
      const key: Record<string, unknown> = { ...a, who };
      if (!stage.has(who) && !a.spot) key.spot = home(who, s, sceneIdx, startOf.get(who));
      if (typeof key.spot === "string") { if (leaving) stage.delete(who); else { stage.set(who, key.spot); placed.add(who); } }
      // a creature has no acts, holds nothing, plays no job and keeps no body state (Phase 3 fields are for people)
      if (alive.has(who)) { delete key.act; delete key.hold; delete key.do; delete key.state; delete key.age; }
      // a body is only taken over by somebody in the cast (a ghost the story designed); rule 35 is checked later
      if (typeof key.controlledBy === "string" && !cast.has(key.controlledBy.toLowerCase())) delete key.controlledBy;
      actors.push(key);
    }
    // everybody seen is somewhere; a new arrival walks in when the scene is an entrance
    for (const who of present) {
      if (placed.has(who)) continue;
      const spot = home(who, s, sceneIdx, startOf.get(who));
      const arrives = (s.event === "enter" || j > 0 || continued) && !before.has(who) && !alive.has(who);
      if (arrives && door && has(`${door}.outside`) && has(`${door}.in`)) actors.push({ who, at: 0, spot: `${door}.outside` }, { who, at: 0.12, spot: `${door}.in` });
      else if (arrives) actors.push({ who, at: 0, spot: spot === "left" ? "offLeft" : "offRight" }, { who, at: 0.08, spot });
      else actors.push({ who, at: 0, spot });
      stage.set(who, arrives && door && has(`${door}.in`) ? `${door}.in` : spot);
    }
    // every scripted beat is performed: what the Director left out of a person's blocking is put in from the words
    // (a move where the words move them, an act where they act); a creature only moves
    const wrote = new Map<string, Record<string, unknown>[]>();
    for (const a of given?.actors ?? []) { const w = (a.who ?? "").toLowerCase(); wrote.set(w, [...(wrote.get(w) ?? []), a as Record<string, unknown>]); }
    for (const b of beats) {
      const mine = wrote.get(b.who) ?? [];
      for (const k0 of b.keys) {
        const who = String(k0.who);
        if (!present.includes(who)) continue;
        const k: Record<string, unknown> = { ...k0 };
        if (alive.has(who)) { delete k.act; delete k.hold; delete k.do; }
        const theirs = who === b.who ? mine : wrote.get(who) ?? [];
        const moves = typeof k.spot === "string";
        // the Director already moved them (or set what this beat sets): theirs stands
        if (moves && theirs.some((a) => typeof a.spot === "string" && Number(a.at ?? 0) > 0.02 && a.spot !== stage.get(who))) delete k.spot, delete k.walk;
        if (k.act && theirs.some((a) => a.act && Number(a.at ?? 0) >= Number(k.at ?? 0) - 0.2)) delete k.act;
        if (k.hold && theirs.some((a) => a.hold)) delete k.hold;
        if (k.do && theirs.some((a) => a.do)) delete k.do;
        if (Object.keys(k).filter((x) => x !== "who" && x !== "at").length === 0) continue;
        if (typeof k.spot === "string") { if (k.spot === stage.get(who)) { delete k.spot; delete k.walk; if (Object.keys(k).length <= 2) continue; } else if (OFF(k.spot)) stage.delete(who); else stage.set(who, k.spot); }
        actors.push(k);
      }
    }
    // a seat the words contradict ("both kids hold the seat back", "stands in the rain") is taken away: they stand,
    // whether the seat was given in this shot or carried over from the last
    if (STANDS.test(ownWords(s.seen ?? "")) && !sitsIn(s.seen ?? "")) for (const who of present) {
      const cur = stage.get(who) ?? "";
      if (alive.has(who) || !/\.(?:seat|sit\d*|lie)$/.test(cur)) continue;
      const free = ["left", "right", "center"].find((n) => ![...stage.values()].includes(n));
      if (!free) continue;
      const mine = actors.find((a) => a.who === who && a.spot === cur && Number(a.at ?? 0) <= 0.02);
      if (mine) mine.spot = free; else actors.push({ who, at: 0, spot: free });
      stage.set(who, free);
    }
    // one thing, one hand: whoever takes a designed thing takes it from whoever had it
    for (const a of [...actors].sort((x, y) => Number(x.at ?? 0) - Number(y.at ?? 0))) {
      const th = typeof a.hold === "string" ? a.hold.toLowerCase() : "";
      if (!th || th === "none" || th === "null" || !(run.things ?? []).includes(th)) continue;
      const had = holder.get(th);
      if (had && had !== a.who && stage.has(had)) actors.push({ who: had, at: Math.max(0, Number(a.at ?? 0) - 0.02), hold: "none" });
      holder.set(th, String(a.who));
    }
    // the stage is never crowded: whoever the line is not about steps out
    const on = () => [...stage].filter(([, sp]) => !OFF(sp) && !sp.endsWith(".outside")).map(([w]) => w);
    for (const who of on().filter((w) => !present.includes(w))) {
      if (on().length <= limit) break;
      actors.push({ who, at: 0, spot: /right/i.test(stage.get(who) ?? "") ? "offRight" : "offLeft" });
      stage.delete(who);
    }
    // still too many: whoever the shot is not about (not the speaker, not named, given nothing to do) steps out,
    // a watcher first; the rest keep the stage
    const busy = (w: string) => subjects.has(w) || actors.some((a) => a.who === w && Number(a.at ?? 0) > 0.02 && (a.act || a.do || a.hold || typeof a.spot === "string"));
    for (const who of [...watchers, ...on().filter((w) => !watchers.includes(w))].filter((w) => !busy(w))) {
      if (on().length <= STAGE_MAX) break;
      if (!stage.has(who)) continue;
      for (let k = actors.length - 1; k >= 0; k--) if (actors[k].who === who) actors.splice(k, 1);
      // somebody already on stage walks off; somebody who was only about to be placed is simply not brought on
      if (before.has(who)) actors.push({ who, at: 0, spot: /right/i.test(stage.get(who) ?? "") ? "offRight" : "offLeft" });
      stage.delete(who);
    }
    // nothing is still: the one the line belongs to reacts as it starts, the listener on the punch word
    const lead = present.includes(s.speaker) ? s.speaker : present[0];
    const moves = actors.some((a) => present.includes(a.who as string) && (a.act || a.mood || a.emote));
    if (lead && !moves) {
      actors.push({ who: lead, at: 0.05, mood: s.emotion, ...(alive.has(lead) ? {} : { act: actFor(s.emotion, run.scenes[j] ?? j, SOFTLY.test(`${s.seen ?? ""}`)) }) });
      const other = present.find((w) => w !== lead);
      if (other) actors.push({ who: other, at: 0.55, mood: s.emotion === "angry" || s.emotion === "stern" ? "nervous" : s.emotion === "happy" ? "happy" : /* (nobody gasps, or smiles, at a sad or a plain sentence of the narrator) */ s.emotion === "sad" ? "sad" : s.narrated && s.emotion === "neutral" ? "neutral" : "shock", ...(alive.has(other) ? {} : { act: "leanIn" }) });
    }
    const pieces: Record<string, unknown>[] = (given?.pieces ?? []).filter((p) => p.piece && run.pieces.some((x) => x.order.id === p.piece!.toLowerCase())).map((p) => ({ ...p, piece: p.piece!.toLowerCase() }));
    // a written sound is in the reel's own language: a Bangla word never lands in an English reel, or the other way
    const ownTongue = (w: string) => (language === "bn" ? /[\u0980-\u09FF]/.test(w) : !/[\u0980-\u09FF]/.test(w));
    const fx: Record<string, unknown>[] = (given?.fx ?? []).filter((x) => x.text && x.on && ownTongue(x.text)).slice(0, 1).map((x) => ({ ...x, on: x.on!.toLowerCase() }));
    if (s.event === "knock" && door && !pieces.some((p) => p.knock)) { pieces.push({ at: 0.12, piece: door, knock: 1 }); if (!fx.length) fx.push({ at: 0.12, text: language === "bn" ? "ঠক ঠক!" : "KNOCK!", on: door }); }
    if (j === 0) for (const id of run.practicals) if (!pieces.some((p) => p.piece === id && p.on !== undefined)) pieces.push({ at: 0, piece: id, on: 1 });
    // what happens is played: the director's own actions, or else what the brief says happens here
    const want = (s.happens ?? []);
    // a fall the Director made up is not played: somebody falls only where the words say so
    const falls = FALL_WORDS.test(`${s.seen ?? ""} ${s.line ?? ""}`) || want.some((h) => h.kind === "fall");
    const written = (given?.actions ?? []).filter((x) => x.kind && (x.who || x.kind === "fall" || (x.kind === "lift" && x.to)) && (x.kind !== "fall" || falls));
    const actions: Record<string, unknown>[] = written.length >= want.length && written.length ? written.map((x) => ({ ...x, at: x.at ?? 0.45 })) : want.map((h, k) => ({ ...h, at: Math.min(0.75, 0.38 + k * 0.22) }));
    // and everybody takes it: each in their own way, a beat apart, unless the director already had them react after it
    const firstAt = actions.length ? Number(actions[0].at ?? 0.45) : -1;
    if (firstAt >= 0) {
      const HOW: Record<string, [string, string, string?]> = { laugh: ["laugh", "happy"], shock: ["startled", "shock", "surprise"], cheer: ["cheer", "happy"], facepalm: ["facepalm", "sad"], jeer: ["point", "happy"], clap: ["clap", "happy"], worry: ["think", "nervous", "sweat"], cry: ["cry", "sad"], angry: ["handsHips", "angry", "anger"] };
      const order = ["shock", "laugh", "cheer", "facepalm", "clap", "jeer"];
      const doers = new Set(actions.map((x) => String(x.who ?? "")));
      on().filter((w) => !doers.has(w) && !alive.has(w)).forEach((who, k) => {
        if (actors.some((x) => x.who === who && Number(x.at ?? 0) > firstAt && (x.act || x.mood))) return;
        const how = (s.reacts ?? []).find((r) => r.who === who)?.how ?? order[k % order.length];
        const [act, mood, emote] = HOW[how] ?? HOW.shock;
        actors.push({ who, at: Math.min(0.95, firstAt + 0.14 + k * 0.03), act, mood, ...(emote && k < 2 ? { emote } : {}) });
      });
    }
    // light, energy, smoke and magic: the director's own, or else what the shot's words name
    const known = new Set([...cast, ...run.pieces.map((p) => p.order.id), "sky"]);
    let vfx: Record<string, unknown>[] = (given?.vfx ?? []).filter((v) => v.kind && (VFX_KINDS as readonly string[]).includes(v.kind) && (!v.from || known.has(v.from.toLowerCase()) || cast.has(v.from))).map((v) => ({ ...v, from: v.from?.toLowerCase(), to: v.to?.toLowerCase(), at: v.at ?? 0.4 }));
    const words = s.seen ?? "";
    // spell light (a bolt, a beam, a shield, runes) only in a story with magic in it, or where the shot's words name
    // that very effect: a director once put a glowing shield round a girl on her father's shoulders in a rain story
    const spelled = storyMagic || MAGIC_WORDS.test(maskNames(words, names)), named = new Set(cuesIn(words, names).map((c) => c.kind));
    vfx = vfx.filter((v) => !SPELL_KINDS.has(String(v.kind)) || spelled || named.has(v.kind as never));
    if (words) {
      const doer = present.includes(s.speaker) ? s.speaker : present[0];
      const read = effectsFromWords(words, doer, present.find((w) => w !== doer), run.pieces.map((p) => ({ id: p.order.id, what: p.order.what })), names);
      // the code's own reading is gated like the Director's: spell light only in a story or a shot with magic in it
      if (!vfx.length) vfx = read.vfx.filter((v) => !SPELL_KINDS.has(v.kind) || spelled);
      if (read.lift && !actions.some((a) => a.kind === "lift")) actions.push({ kind: "lift", at: 0.3, ...read.lift });
    }
    actors.sort((x, y) => Number(x.at ?? 0) - Number(y.at ?? 0));
    // the one the line is about is seen from the start of it: a subject kept off stage until late in its own beat (a
    // gull that only arrives at 0.7 of "the gull carried a warning through the storm") comes in at once
    for (const who of subjectsOf(s, present)) {
      const spots = actors.filter((a) => a.who === who && typeof a.spot === "string");
      const first = spots[0];
      if (!first || !OFF(first.spot as string) || Number(first.at ?? 0) > 0.1) continue;
      const enter = spots.find((a) => !OFF(a.spot as string));
      if (enter && Number(enter.at ?? 0) > 0.2) enter.at = Math.max(0.08, Number(first.at ?? 0) + 0.06);
    }
    actors.sort((x, y) => Number(x.at ?? 0) - Number(y.at ?? 0));
    // the kit fields are carried as written: kit.ts keeps them only where the shot's words ask for them
    const kit: KitShotRaw = given ? { hour: given.hour, rain: given.rain, writes: given.writes, paints: given.paints } : {};
    const hasKit = kit.hour !== undefined || kit.rain !== undefined || !!kit.writes?.length || !!kit.paints?.length;
    // the Phase 2 fields too: kit2.ts keeps them only where the shot's words ask for them
    const kit2: Kit2ShotRaw = {};
    if (given) for (const k of Object.keys(Kit2ShotSchema) as (keyof Kit2ShotRaw)[]) { const v = (given as Record<string, unknown>)[k]; if (v !== undefined) kit2[k] = v; }
    // and the Phase 3 fields: kit3.ts keeps binds and a fight only where the shot's words show them
    const kit3: Kit3ShotRaw = given ? { binds: (given as Record<string, unknown>).binds, combat: (given as Record<string, unknown>).combat } : {};
    const hasKit3 = kit3.binds !== undefined || kit3.combat !== undefined;
    // and the Phase 4 fields: kit4.ts keeps them only where the shot's words show them; a replay's scene number is
    // made the reel's own (the Director counts in this run's list)
    const g4 = (given ?? {}) as Record<string, unknown>;
    const kit4: Kit4ShotRaw = {};
    for (const k of Object.keys(Kit4ShotSchema) as (keyof Kit4ShotRaw)[]) if (g4[k] !== undefined && g4[k] !== null) kit4[k] = g4[k];
    if (kit4.replay && typeof kit4.replay === "object") { const of = Number((kit4.replay as { of?: unknown }).of); kit4.replay = { ...(kit4.replay as object), of: Number.isFinite(of) && run.scenes[Math.round(of) - 1] !== undefined ? run.scenes[Math.round(of) - 1] + 1 : undefined }; }
    // and the Phase 5 fields: kit5.ts keeps them only where the shot's words or the reel's format call for them; a
    // feed's scene number is made the reel's own, like a replay's
    const kit5: Kit5ShotRaw = {};
    for (const k of Object.keys(Kit5ShotSchema) as (keyof Kit5ShotRaw)[]) if (g4[k] !== undefined && g4[k] !== null) kit5[k] = g4[k];
    const own = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && run.scenes[Math.round(n) - 1] !== undefined ? run.scenes[Math.round(n) - 1] + 1 : undefined; };
    if (kit5.feed && typeof kit5.feed === "object") kit5.feed = { ...(kit5.feed as object), scene: own((kit5.feed as { scene?: unknown }).scene) };
    const tiles = kit5.cctv && typeof kit5.cctv === "object" ? (kit5.cctv as { tiles?: unknown }).tiles : undefined;
    if (Array.isArray(tiles)) kit5.cctv = { ...(kit5.cctv as object), tiles: tiles.map((x) => (x && typeof x === "object" && "scene" in x ? { ...x, scene: own((x as { scene?: unknown }).scene) } : x)) };
    return { set: run.set, say: s.narrated || !s.speaker ? null : s.speaker, camera: [], actors, pieces, fx, ...(actions.length ? { actions } : {}), ...(vfx.length ? { vfx } : {}), ...(hasKit ? { kit } : {}), ...(Object.keys(kit2).length ? { kit2 } : {}), ...(hasKit3 ? { kit3 } : {}), ...(Object.keys(kit4).length ? { kit4 } : {}), ...(Object.keys(kit5).length ? { kit5 } : {}) };
  });
}

export async function blockRun(call: Caller | null, t: SceneTimeline, brief: Brief, run: RunContext, cast: Set<string>, alive: Set<string>, deadline?: number): Promise<{ shots: ShotOut[]; raw: BlockingRaw["shots"]; source: Source | "code" }> {
  // nobody is seen in this run: there is nobody to block
  if (!run.scenes.some((i) => brief.scenes[i].present.length)) return { shots: repairRun([], brief, run, cast, alive, t.language), raw: [], source: "code" };
  // the director's own answer is kept, so a run cut into several calls can be put right in order (who is where carries on)
  let kept: BlockingRaw["shots"] = [];
  const { value, source } = await ask(call, "director", {
    system: directorSystem(), user: directorUser(t, brief, run), schema: BlockingSchema,
    // a blocking that moves nobody is no blocking
    repair: (raw) => { if (!raw.shots.some((s) => s.actors.some((a) => cast.has((a.who ?? "").toLowerCase())))) return null; kept = raw.shots; return repairRun(raw.shots, brief, run, cast, alive, t.language); },
    fallback: () => { kept = []; return repairRun([], brief, run, cast, alive, t.language); },
    maxTokens: STAFF.director.maxTokens, temperature: STAFF.director.temperature, timeoutMs: STAFF.director.timeoutMs, deadline, label: `director (scenes ${run.scenes[0] + 1}-${run.scenes[run.scenes.length - 1] + 1})`,
  });
  return { shots: value, raw: kept, source };
}
