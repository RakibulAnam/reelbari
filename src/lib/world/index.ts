/**
 * Where a story plays. The language of a reel says nothing about its country: an English reel plays nowhere in particular
 * until its words, its writer or the user name a place.
 *   worldOf(timeline)            the story's world (pure; the same answer in the browser and on the server)
 *   worldLine(world)             the world as one line for a model that writes, casts or builds
 *   homely(world)                whether Bangladeshi clothes, rooms and things belong in it
 *   truePlace(recipeId, world)   the place to draw when a Bangladeshi one was picked for another country
 */
import { countryOf } from "./countries";
import type { StoryWorld } from "./types";
import { countryIn, imaginary, seasonIn, settingIn, yearIn } from "./words";
export type { Country, StoryWorld } from "./types";
export { COUNTRIES, countryOf } from "./countries";
export { countryIn } from "./words";

type Told = {
  language: string; staging?: unknown; gen?: number | null; title?: string | null;
  script?: { world?: StoryWorld; title?: string; sections?: { place?: string | null; items?: { text?: string }[] }[] } | null;
  scenes?: { voiceover?: string; shot?: string | null; place?: { detail?: string | null } | null }[] | null;
};
/** every word the story is told with, for a reel that carries no world of its own yet */
const wordsOf = (t: Told): string => [t.title, t.script?.title, ...(t.script?.sections ?? []).flatMap((s) => [s.place, ...(s.items ?? []).map((i) => i.text)]), ...(t.scenes ?? []).flatMap((s) => [s.voiceover, s.shot, s.place?.detail])].filter(Boolean).join("\n");

/** somebody there, a journey, money sent home: the country is talked about, the story stays at home */
const TALKED = /থাক|গেছে|গেল|গিয়|গিয়|যাব|যাবে|যেতে|যাচ্ছ|যাওয়|যাওয়|থেকে|ফেরত|চাকরি|পাঠা|ভিসা|টিকিট|স্বপ্ন|প্রবাসী|খেলা|ম্যাচ/u;
/**
 * A Bangla story plays in Bangladesh, whoever has a brother in Dubai: another country counts only where the words set
 * the scene in it (a heading, a place's name, or an opening like "নিউ ইয়র্কে এক সন্ধ্যা।").
 */
function abroadBn(text: string, t: Told): string {
  const rows = text.split("\n").map((r) => r.trim()).filter(Boolean), opening = (rows[0] ?? "").split(/(?<=[।!?])/u)[0] ?? "";
  const heads = rows.filter((r) => /^(?:দৃশ্য|সিন|scene|স্থান|location|setting)(?![\u0980-\u09ff])/iu.test(r)), places = [...(t.script?.sections ?? []).map((s) => s.place), ...(t.scenes ?? []).map((s) => s.place?.detail)].filter((x): x is string => !!x);
  return [...heads, ...places, opening].filter((r) => !TALKED.test(r)).join("\n");
}

/**
 * The story's world. Order: the script's own, what its words name, the user, the default (bn = "bd", en = "xx", nowhere
 * named). An English reel that was staged before there were worlds stays "bd", so it does not change.
 */
export function worldOf(t: Told, words?: string, user?: Partial<StoryWorld>): StoryWorld {
  const had = t.script?.world;
  if (had) return had;
  const bn = t.language === "bn", old = !!t.staging && t.gen !== 2 || t.gen === 1;
  const text = old ? "" : `${words ?? ""}\n${wordsOf(t)}`, named = text.trim() ? countryIn(bn ? abroadBn(text, t) : text) : null, season = seasonIn(text);
  const base: StoryWorld = { country: bn || old ? "bd" : "xx", setting: settingIn(text), year: yearIn(text) ?? 2026, means: "modest", ...(season ? { season } : {}), signLang: bn ? "bn" : "en", kind: imaginary(text) ? "imaginary" : "real", from: user?.country ? "user" : "default", ...user };
  if (!named) return base;
  return { ...base, country: named.country, ...(named.place ? { region: named.place } : {}), signLang: user?.signLang ?? (bn && named.country === "bd" ? "bn" : "en"), from: "words" };
}

/** Bangladeshi clothes, rooms, signs and names belong here. */
export const homely = (w: StoryWorld): boolean => w.country === "bd";

/** The world as an instruction. Empty for a Bangladeshi story: what is asked for there stays word for word as it was. */
export function worldLine(w: StoryWorld): string {
  if (homely(w)) return "";
  const c = countryOf(w.country), named = c.id !== "xx", names = c.names.m.length ? ` Names for people the script leaves unnamed: ${c.names.f.slice(0, 8).join(", ")}, ${c.names.m.slice(0, 8).join(", ")}.` : "";
  const facts = named
    ? `It plays in ${c.name}${w.region ? ` (${w.region})` : ""}, ${w.year}.${c.money ? ` Money is ${c.money.many} (${c.money.sign}).` : ""} Traffic drives on the ${c.side}. The number for help is ${c.help}. ${c.drawn ? `School years are "${c.school.year}". Homes: ${c.home.join(", ")}. Streets: ${c.street.join(", ")}. ` : ""}${c.spelling === "gb" ? "British" : "American"} spelling.`
    : `The script names no country, so nothing may name one: no flag, no country's money, no landmark. Everyday modern rooms, streets and clothes.`;
  return `THE STORY'S WORLD. ${facts} It does not play in Bangladesh: no lungi, sari, panjabi, rickshaw, tea stall, taka or Bangla writing unless the script itself asks for it. Every word that can be read in the picture is English. People have every skin tone, face and body; what somebody does, owns or is like never follows from their country, their skin or their name.${names}`;
}

/** the Bangladeshi places and what stands in for them elsewhere: a room or an open place with nothing of any country in it (place/words.ts bareId) */
const ELSEWHERE: Record<string, string> = Object.fromEntries(([
  ["bare_open_grass_hills", "village_yard village_path banyan_spot ghat"], ["bare_open_road_city", "dhaka_street old_dhaka_lane bazaar tea_stall rickshaw_ride cng_ride"],
  ["bare_room_planks_wall", "tea_stall_inside bedroom_village kitchen_village wedding_hall"], ["bare_open_tiles_sky", "mosque_yard"], ["bare_cabin_planks_wall", "launch_cabin"], ["bare_open_water_hills", "nouka"],
] as const).flatMap(([bare, ids]) => ids.split(" ").map((id) => [id, bare])));
/** The recipe to draw in this world: a Bangladeshi place never stands in for one somewhere else. */
export const truePlace = (recipeId: string, w: StoryWorld): string => (homely(w) ? recipeId : (ELSEWHERE[recipeId] ?? recipeId));
