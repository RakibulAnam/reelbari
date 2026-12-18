import { SCREEN_DEVICES, SCREEN_ITEMS } from "../schema";
import { BACKDROPS, LIGHTS, PIECES, type SpotDef } from "../stage/catalog";
import { ACTS, HOLDS, MOODS, POSES } from "../stage/rig";
import { ACTION_KINDS, EMOTES, VFX_KINDS, WEATHERS } from "../stage/types";
import { ENGINE_LICENCE, STYLE_IDS, readRecord, type KitRecord } from "./record";

/**
 * The engine's own kit as catalogue records: every set piece, act, pose, held item, mood, emote, action, effect,
 * weather, light, backdrop and screen the code can already draw. The lists are imported from the files that own
 * them, so adding a piece to catalog.ts (or an act to rig.tsx) adds its record here without touching this file;
 * only the extra facts (Bangla name, tags, years, culture) live below, and a part with none is generic and timeless.
 *
 * Years are first-pass estimates for the era filter (when a thing became common in Bangladesh); the era packs of
 * Phase 2 may tighten them. They only ever keep a modern thing out of an older story; nothing here is drawn
 * differently because of them.
 */

/** Everything engine-drawn exists in all four styles: the 2D styles share the piece art (pieces.tsx) and the rig,
 *  and Toon World has its own builder for every piece (stage3d/world.ts). scripts/check-kit.ts verifies this. */
const ALL = [...STYLE_IDS];

type Extra = { bn?: string; tags?: string[]; years?: { from?: number; to?: number | null }; eras?: string[]; regions?: string[]; sockets?: string[]; states?: string[]; aliases?: string[]; priority?: "P0" | "P1" | "P2" };

// ───────────── set pieces (catalog.ts PIECES) ─────────────
const PIECE_EXTRA: Record<string, Extra> = {
  window: { bn: "জানালা", tags: ["opening", "sky"], states: ["day", "night"] },
  clock: { bn: "দেয়াল ঘড়ি", tags: ["time"], years: { from: 1800, to: null } },
  calendar: { bn: "ক্যালেন্ডার", tags: ["time", "date"], years: { from: 1850, to: null } },
  picture: { bn: "ছবির ফ্রেম", tags: ["decor"] },
  blackboard: { bn: "ব্ল্যাকবোর্ড", tags: ["school", "writing"], years: { from: 1850, to: null }, sockets: ["surface"] },
  sign: { bn: "সাইনবোর্ড", tags: ["shop", "office", "writing", "street"], sockets: ["surface"] },
  tv: { bn: "টিভি", tags: ["technology", "screen", "light_source"], years: { from: 1964, to: null }, sockets: ["screen"], states: ["off", "on"] },
  door: { bn: "দরজা", tags: ["opening", "entrance"], sockets: ["doorway"], states: ["closed", "open"] },
  bed: { bn: "খাট", tags: ["furniture", "sleep", "home"], sockets: ["surface"] },
  sofa: { bn: "সোফা", tags: ["furniture", "seat", "home"], years: { from: 1900, to: null } },
  desk: { bn: "পড়ার টেবিল", tags: ["furniture", "study", "office"], sockets: ["surface"] },
  table: { bn: "টেবিল", tags: ["furniture", "dining", "home"], sockets: ["surface"] },
  chair: { bn: "চেয়ার", tags: ["furniture", "seat"] },
  bench: { bn: "বেঞ্চ", tags: ["furniture", "seat", "school", "street"] },
  almirah: { bn: "স্টিলের আলমারি", tags: ["furniture", "storage", "home"], years: { from: 1950, to: null }, regions: ["bd", "in", "pk"], aliases: ["wardrobe"] },
  shelf: { bn: "বইয়ের তাক", tags: ["furniture", "storage", "study"] },
  fridge: { bn: "ফ্রিজ", tags: ["technology", "kitchen", "home"], years: { from: 1950, to: null }, states: ["closed", "open"] },
  counter: { bn: "কাউন্টার", tags: ["shop", "office", "work"], sockets: ["surface"] },
  stall: { bn: "চায়ের দোকান", tags: ["shop", "street", "food", "tea"], regions: ["bd", "in-wb"], aliases: ["tea stall", "tong"] },
  hut: { bn: "টিনের ঘর", tags: ["home", "village", "building"], regions: ["bd", "in-wb"], sockets: ["doorway"], states: ["closed", "open"] },
  building: { bn: "দালান", tags: ["building", "town", "office", "school"], years: { from: 1800, to: null }, sockets: ["doorway"], states: ["closed", "open"] },
  tree: { bn: "গাছ", tags: ["nature", "shade", "village"], sockets: ["perch"] },
  lamp: { bn: "ল্যাম্পপোস্ট", tags: ["street", "light_source", "night"], years: { from: 1850, to: null } },
  rickshaw: { bn: "রিকশা", tags: ["vehicle", "transport", "street", "passenger"], years: { from: 1938, to: null }, regions: ["bd", "in-wb"], sockets: ["seat_driver", "seat_passenger"], aliases: ["riksha", "pedicab", "রিক্সা"] },
  plant: { bn: "টবের গাছ", tags: ["decor", "nature"] },
  thing: { bn: "জিনিস", tags: ["designed", "anything"], priority: "P0" },
  rug: { bn: "কার্পেট", tags: ["decor", "floor", "home"] },
};
const spotKind = (s: SpotDef) => s.kind;
/** an id from an engine key: "handsHips" → "hands_hips", "sit:wave" → "sit_wave" (ids are lower case; the staging
 *  keeps writing the engine key, which is the record's `ref`) */
const snake = (k: string) => k.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase().replace(/[^a-z0-9_]+/g, "_");

function pieceRecords(notes: string[]): KitRecord[] {
  return Object.entries(PIECES).map(([key, def]) => {
    const x = PIECE_EXTRA[key] ?? {};
    // where it may stand becomes a tag, so "what fits a room?" is a tag query
    const where = def.where === "any" ? ["room", "outdoor"] : [def.where];
    return readRecord({
      id: `piece.${key}`, kind: "piece", ref: key, name: { en: key, bn: x.bn },
      aliases: x.aliases, family: def.row, tags: [...where, def.row, ...(def.tall ? ["tall"] : []), ...(x.tags ?? [])],
      eras: x.eras, years: x.years, culture: { regions: x.regions },
      size: { px: { w: def.w } }, footprint: def.row === "wall" ? "wall" : "ground",
      spots: Object.fromEntries(Object.entries(def.spots ?? {}).map(([n, s]) => [n, { kind: spotKind(s) }])),
      sockets: x.sockets, states: x.states, params: def.can ?? [],
      styles: ALL, licence: ENGINE_LICENCE("src/remotion/stage/pieces.tsx"), priority: x.priority ?? "P0", says: def.says,
    }, notes);
  }).filter((r): r is KitRecord => !!r);
}

// ───────────── the rig (rig.tsx): acts, poses, held items, moods ─────────────
const ACT_TAGS: Record<string, string[]> = {
  idle: ["calm"], phone: ["technology", "screen"], read: ["study"], startled: ["fear", "surprise"], hide: ["fear", "stealth"],
  frozen: ["fear", "surprise"], slump: ["sad", "tired"], sleep: ["tired", "night"], handsHips: ["confident", "stern"],
  armsCrossed: ["stern", "waiting"], point: ["gesture"], shrug: ["gesture", "comic"], facepalm: ["comic", "regret"],
  leanIn: ["curious", "talk"], wave: ["greeting", "gesture"], think: ["thought"], cheer: ["happy", "win"], give: ["gesture", "kind"],
  drink: ["food", "tea"], cry: ["sad"], fingerUp: ["idea", "talk"], stop: ["gesture", "stern"], throw: ["action"], swing: ["action"],
  laugh: ["happy", "comic"], beg: ["sad", "comic"], clap: ["happy", "applause"], run: ["action", "chase"], holdUp: ["win", "show"], tiptoe: ["stealth", "comic"],
};
const TECH_SINCE_2000 = { from: 2000, to: null };
const HOLD_EXTRA: Record<string, Extra> = {
  phone: { bn: "মোবাইল ফোন", tags: ["technology", "screen"], years: TECH_SINCE_2000, sockets: ["grip", "screen"] },
  book: { bn: "বই", tags: ["study"], sockets: ["grip"] }, bookUpside: { bn: "উল্টো বই", tags: ["study", "comic"], sockets: ["grip"] },
  cup: { bn: "কাপ", tags: ["food", "tea"], sockets: ["grip"] }, money: { bn: "টাকা", tags: ["money", "shop"], sockets: ["grip"] },
  bag: { bn: "ব্যাগ", tags: ["travel", "school"], sockets: ["grip"] },
};
const MOOD_BN: Record<string, string> = { neutral: "স্বাভাবিক", happy: "খুশি", sleepy: "ঘুমঘুম", shock: "চমকে যাওয়া", nervous: "নার্ভাস", stern: "কড়া", deadpan: "ভাবলেশহীন", sad: "দুঃখী", angry: "রাগী" };

function rigRecords(notes: string[]): KitRecord[] {
  const rig = ENGINE_LICENCE("src/remotion/stage/rig.tsx");
  const acts = ACTS.map((a) => readRecord({
    id: `act.${snake(a)}`, kind: "act", ref: a, name: a, tags: ["body", ...(ACT_TAGS[a] ?? [])],
    years: a === "phone" ? TECH_SINCE_2000 : undefined, styles: ALL, licence: rig, priority: "P0",
    says: `act "${a}": the rig's pose for it, standing, sitting or lying`,
  }, notes));
  const poses = Object.keys(POSES).map((p) => {
    const base = /^lie/.test(p) ? "lie" : /^sit/.test(p) ? "sit" : "stand";
    return readRecord({
      id: `pose.${snake(p)}`, kind: "pose", ref: p, name: p, tags: ["body", base, ...(/phone/i.test(p) ? ["technology"] : [])],
      years: /phone/i.test(p) ? TECH_SINCE_2000 : undefined, styles: ALL, licence: rig, priority: "P0", says: `pose "${p}" (${base})`,
    }, notes);
  });
  const holds = HOLDS.map((h) => {
    const x = HOLD_EXTRA[h] ?? {};
    return readRecord({
      id: `hold.${snake(h)}`, kind: "hold", ref: h, name: { en: h, bn: x.bn }, tags: ["held", ...(x.tags ?? [])], years: x.years,
      footprint: "hand", sockets: x.sockets, styles: ALL, licence: rig, priority: "P0", says: `held item "${h}"`,
    }, notes);
  });
  const moods = MOODS.map((m) => readRecord({
    id: `mood.${m}`, kind: "mood", ref: m, name: { en: m, bn: MOOD_BN[m] }, tags: ["face"], footprint: "body",
    styles: ALL, licence: rig, priority: "P0", says: `face mood "${m}"`,
  }, notes));
  return [...acts, ...poses, ...holds, ...moods].filter((r): r is KitRecord => !!r);
}

// ───────────── marks, actions, effects, weather, light, backdrops (types.ts, catalog.ts, vfx.tsx) ─────────────
const VFX_TAGS: Record<string, string[]> = {
  bolt: ["magic", "energy"], beam: ["magic", "energy", "scifi"], sparks: ["energy", "impact"], burst: ["impact", "magic"],
  smoke: ["nature", "fire"], steam: ["kitchen", "heat"], glow: ["magic", "light_source"], shield: ["magic", "scifi"], trail: ["magic", "motion"],
  lightning: ["weather", "nature", "storm"], fire: ["nature", "danger", "heat"], flash: ["impact", "light_source"], runes: ["magic", "writing"], stars: ["comic", "dizzy"],
};
const WEATHER_BN: Record<string, string> = { rain: "বৃষ্টি", storm: "ঝড়", snow: "তুষার", fog: "কুয়াশা", wind: "বাতাস", dust: "ধুলো", leaves: "ঝরা পাতা" };
const BACKDROP_EXTRA: Record<string, Extra> = {
  village: { bn: "গ্রাম", tags: ["village", "rural"] }, city: { bn: "শহর", tags: ["city", "urban"], years: { from: 1900, to: null } },
  field: { bn: "মাঠ", tags: ["rural", "nature"] }, river: { bn: "নদী", tags: ["water", "nature", "rural"] },
  market: { bn: "বাজার", tags: ["shop", "street", "crowd"] }, none: { tags: ["plain"] },
};

function markRecords(notes: string[]): KitRecord[] {
  const types = ENGINE_LICENCE("src/remotion/stage/types.ts");
  const out = [
    ...EMOTES.map((e) => readRecord({ id: `emote.${e}`, kind: "emote", ref: e, name: e, tags: ["mark", "comic"], footprint: "overlay", styles: ALL, licence: ENGINE_LICENCE("src/remotion/stage/emote.tsx"), priority: "P0", says: `a "${e}" mark by somebody's head` }, notes)),
    ...ACTION_KINDS.map((a) => readRecord({ id: `action.${a}`, kind: "action", ref: a, name: a, tags: ["physical", "event"], styles: ALL, licence: ENGINE_LICENCE("src/remotion/stage/action.ts"), priority: "P0", says: `action "${a}": played out physically (wind-up, arc, reaction)` }, notes)),
    ...VFX_KINDS.map((v) => readRecord({ id: `vfx.${v}`, kind: "vfx", ref: v, name: v, tags: ["effect", ...(VFX_TAGS[v] ?? [])], footprint: "overlay", styles: ALL, licence: ENGINE_LICENCE("src/remotion/stage/vfx.tsx"), priority: "P0", says: `effect "${v}"` }, notes)),
    ...WEATHERS.map((w) => readRecord({ id: `weather.${w}`, kind: "weather", ref: w, name: { en: w, bn: WEATHER_BN[w] }, tags: ["weather", "nature"], footprint: "sky", styles: ALL, licence: ENGINE_LICENCE("src/remotion/stage/vfx.tsx"), priority: "P0", says: `weather "${w}" over the whole picture` }, notes)),
    ...LIGHTS.map((l) => readRecord({ id: `light.${l}`, kind: "light", ref: l, name: l, tags: ["light", ...(l === "night" || l === "lit" ? ["night"] : [l])], styles: ALL, licence: types, priority: "P0", says: `set light "${l}"` }, notes)),
    ...BACKDROPS.map((b) => { const x = BACKDROP_EXTRA[b] ?? {}; return readRecord({ id: `backdrop.${b}`, kind: "backdrop", ref: b, name: { en: b, bn: x.bn }, tags: ["outdoor", ...(x.tags ?? [])], years: x.years, footprint: "sky", styles: ALL, licence: ENGINE_LICENCE("src/remotion/stage/Stage.tsx"), priority: "P0", says: `outdoor backdrop "${b}"` }, notes); }),
  ];
  return out.filter((r): r is KitRecord => !!r);
}

// ───────────── screen close-ups (src/remotion/screen, devices and items from schema.ts) ─────────────
const DEVICE_EXTRA: Record<string, Extra> = {
  phone: { bn: "মোবাইল", tags: ["handheld"], years: { from: 2007, to: null } },
  laptop: { bn: "ল্যাপটপ", tags: ["computer", "work", "study"], years: { from: 1995, to: null } },
  monitor: { bn: "কম্পিউটার", tags: ["computer", "work", "office"], years: { from: 1985, to: null } },
  tv: { bn: "টিভি", tags: ["home", "news"], years: { from: 1964, to: null } },
  watch: { bn: "স্মার্টওয়াচ", tags: ["handheld", "wrist"], years: { from: 2015, to: null } },
  sign: { bn: "ডিজিটাল সাইন", tags: ["street", "shop"], years: { from: 1995, to: null } },
};
const ITEM_YEARS: Record<string, number> = { wifi: 2000, signal: 1995, battery: 1995, notification: 2009, message: 1995, progress: 1985, button: 1985, icon: 1985 };

function screenRecords(notes: string[]): KitRecord[] {
  const lic = ENGINE_LICENCE("src/remotion/screen/ScreenLayer.tsx");
  const devices = SCREEN_DEVICES.map((d) => {
    const x = DEVICE_EXTRA[d] ?? {};
    return readRecord({ id: `screen.${d}`, kind: "screen", ref: d, name: { en: d, bn: x.bn }, tags: ["technology", "screen", ...(x.tags ?? [])], years: x.years ?? { from: 1985, to: null }, footprint: "screen", sockets: ["screen"], styles: ALL, licence: lic, priority: "P0", says: `close-up of a ${d} screen filling the frame` }, notes);
  });
  const items = SCREEN_ITEMS.map((i) => readRecord({ id: `screen_item.${i}`, kind: "screen_item", ref: i, name: i, tags: ["technology", "screen", "ui"], years: { from: ITEM_YEARS[i] ?? 1980, to: null }, footprint: "screen", styles: ALL, licence: lic, priority: "P0", says: `screen item "${i}"` }, notes));
  return [...devices, ...items].filter((r): r is KitRecord => !!r);
}

/** Every engine-drawn part as a record. `notes` collects anything the reader had to repair (should stay empty). */
export function engineRecords(notes: string[] = []): KitRecord[] {
  return [...pieceRecords(notes), ...rigRecords(notes), ...markRecords(notes), ...screenRecords(notes)];
}
