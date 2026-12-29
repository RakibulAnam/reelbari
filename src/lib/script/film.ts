import { countWords, wpsOf } from "../director/plan";
import { SceneTimelineSchema, type Language, type SceneTimeline } from "../../remotion/schema";

/**
 * THE FILM: the one form every pasted text is turned into, whatever it looked like. Its beats are what is said and what happens, in
 * order, in the user's own words; voices, captions, pictures and length all come from here, never from the text again
 * (docs/script-study/design-engine.md, not in the repository).
 */
export type FilmPerson = { id: string; name: string; /** "person", or which animal or thing, in English */ kind?: string; gender: "male" | "female"; age?: "child" | "young" | "adult" | "old"; build?: "slim" | "average" | "stout"; look?: string; voice?: string };
export type FilmBeat = {
  /** the numbers of the pieces of the text it is made of (cut.ts) */ p?: number[];
  /** who says it; absent with `say`: the narrator */ who?: string; say?: string; how?: string;
  /** what is seen, though nobody says it, one doing each */ see?: string[];
  /** words that are read on the screen */ screen?: string;
  /** where or when it is, as a heading of the text says it ("5 minutes later") */ place?: string; sound?: string;
  /** seconds the text itself gives a beat in which nobody speaks */ sec?: number;
};
/** Why a piece of the text is not in the film: the user sees every one of them. */
export type LeftOut = { p: number; text: string; why: "label" | "time" | "chat" | "version" | "unsure" | "too long" | "you"; /** the beat it stood before */ at?: number; /** what it was as a beat */ beat?: { who: string; say: string; see: string; screen: string; aside: string } };
export type Film = { v: 1; kind?: "script" | "story" | "idea" | "letter"; title: string; lang: Language; /** the seconds the text says it lasts */ stated?: number; cast: FilmPerson[]; narrator?: { gender: "male" | "female"; voice: string }; mood?: { genre: string; tone: string }; beats: FilmBeat[]; /** what the user wishes for the whole film */ wishes?: string[]; /** whose words are said: the user's, his made shorter, or a writer's; absent: the user's */ words?: "theirs" | "shortened" | "ours"; left?: LeftOut[] };

/** a doing nobody tells takes so long to be seen, and a picture without words is never shorter than two seconds */
export const DOING = 1.8;
const LEAST = 2, LONGEST = 15;
/** "He smiles, then pulls a full box from behind the couch" takes longer to be seen than "He smiles" */
export const doingSeconds = (t: string): number => Math.min(3.2, Math.max(DOING, countWords(t) * 0.22));
export const saySeconds = (say: string): number => Math.max(LEAST, countWords(say) / wpsOf(say) + 0.26);
/** The one place that says how long a beat plays: the page, the server and the film agree. */
export const beatSeconds = (b: FilmBeat): number => (b.say ? saySeconds(b.say) : Math.min(LONGEST, Math.max(LEAST, b.sec ?? (b.see?.length ? b.see.reduce((n, t) => n + doingSeconds(t), 0) : DOING))));
export const filmSeconds = (f: Film): number => f.beats.reduce((n, b) => n + beatSeconds(b), 0);

/** a film has at most so many scenes (schema.ts) */
const MOST_BEATS = 40;
export type Fit = { film: Film; /** seconds as it was written, and as it is now */ full: number; now: number; /** the beats that had to go, as their owner wrote them */ dropped: string[]; /** nothing had to go */ fits: boolean; /** what is left is still the story */ canCut: boolean };
const beatText = (f: Film, b: FilmBeat) => (b.say ? `${b.who ? `${f.cast.find((c) => c.id === b.who)?.name || b.who}: ` : ""}${b.say}` : [...(b.see ?? []), b.screen ?? ""].filter(Boolean).join(" "));
/** the place and the sound of a beat, as they stand before what is seen */
const asideOf = (b: FilmBeat): string => [b.place, b.sound && `sound: ${b.sound}`].filter(Boolean).map((x) => `(${x!.replace(/[.!?।()[\]]+/g, " ").replace(/\s+/g, " ").trim()})`).join(" ");
/** a beat that has to go, kept whole: its owner can put it back */
export const goneBeat = (f: Film, b: FilmBeat): LeftOut => ({ p: b.p?.[0] ?? 0, text: beatText(f, b), why: "too long", beat: { who: b.say ? b.who || "narrator" : "", say: b.say ?? "", see: (b.see ?? []).join(" "), screen: b.screen ?? "", aside: asideOf(b) } });
/**
 * A film against the longest reel its owner can have. Silences are made shorter first, down to what a doing needs to be seen; then whole
 * beats go from the middle, the smallest that is enough, never the first or the last. The owner is shown them and has to agree.
 */
export function fitFilm(f: Film, limit: number): Fit {
  const full = filmSeconds(f), over = (b: FilmBeat[]) => filmSeconds({ ...f, beats: b }) - limit - 1, least = (b: FilmBeat) => Math.max(LEAST, 1.2 * Math.max(1, b.see?.length ?? 1));
  let beats = f.beats.slice(); const out: FilmBeat[] = [];
  if (over(beats) > 0) { const room = beats.reduce((n, b) => n + (b.say ? 0 : Math.max(0, beatSeconds(b) - least(b))), 0), k = room ? Math.min(1, over(beats) / room) : 0; beats = beats.map((b) => (b.say ? b : { ...b, sec: beatSeconds(b) - Math.max(0, beatSeconds(b) - least(b)) * k })); }
  while ((over(beats) > 0.05 || beats.length > MOST_BEATS) && beats.length > 2) {
    const need = over(beats), mid = beats.slice(1, -1).sort((a, b) => beatSeconds(a) - beatSeconds(b)), go = mid.find((b) => beatSeconds(b) >= need) ?? mid[mid.length - 1];
    out.push(go); beats.splice(beats.indexOf(go), 1);
  }
  const gone = f.beats.filter((b) => out.some((o) => o === b || (o.p === b.p && o.see === b.see && !b.say))), now = filmSeconds({ ...f, beats });
  return { film: { ...f, beats, left: [...(f.left ?? []), ...gone.map((b) => goneBeat(f, b))] }, full, now, dropped: gone.map((b) => beatText(f, b)), fits: !gone.length, canCut: now <= limit + 1.1 && full <= limit * 2.2 };
}

const HUMAN = /\b(person|human|people|m[ae]n|wom[ae]n|boy|girl|child|kid|baby|teen\w*|lady|guy|mother|father|mom|dad|grand\w+|uncle|aunt\w*|brother|sister|son|daughter|wife|husband|bride|groom|friend|neighbou?r|teacher|student|pupil|boss|manager|worker|clerk|driver|puller|shopkeeper|seller|vendor|owner|customer|passenger|farmer|fisherman|tailor|barber|cook|chef|waiter|doctor|nurse|patient|police\w*|soldier|guard|thief|robber|judge|lawyer|king|queen|prince\w*|minister|servant|beggar|imam|priest|singer|dancer|actor|player|host|reporter|narrator|speaker|villager)\b/i, BEAST = /\b(dog|cat|cow|goat|bird|hen|chicken|rooster|duck|crow|parrot|lion|tiger|fox|monkey|mouse|rat|elephant|horse|fish|frog|snake|ant|bee|robot|ghost|statue|doll|toy|phone|car)\b/i;
/** the AI names a human being by his trade as well ("shopkeeper"): he is a person too, unlike a police dog */
const isPerson = (p: FilmPerson) => !p.kind || (HUMAN.test(p.kind) && !BEAST.test(p.kind));
/** at most so many people have a place in the timeline's list of characters; whoever comes after them is kept among the things, with a voice of his own */
const MOST_PEOPLE = 6;
/** The film as the timeline that is voiced, directed and played: a scene for every beat. */
export function filmTimeline(f: Film, base: Partial<SceneTimeline> = {}): SceneTimeline {
  const known = new Set(f.cast.map((p) => p.id)), people = f.cast.filter(isPerson).slice(0, MOST_PEOPLE), others = f.cast.filter((p) => !people.includes(p));
  return SceneTimelineSchema.parse({
    ...base, title: f.title, language: f.lang, template: "toon", aspectRatio: "9:16",
    characters: people.map((p) => ({ id: p.id, name: p.name.slice(0, 24), gender: p.gender, age: p.age ?? "adult", build: p.build ?? "average", ...(p.look ? { look: p.look } : {}), ...(p.voice ? { voice: p.voice } : {}) })),
    things: others.map((p) => ({ id: p.id, what: [`${p.kind ?? "person"}${p.name ? ` (${p.name})` : ""}, ${p.gender}`, p.look].filter(Boolean).join(": ").slice(0, 118), motion: "still", voice: p.voice ?? "", feels: true })),
    ...(f.wishes?.length ? { direction: f.wishes.join(" ").slice(0, 600) } : {}),
    left: (f.left ?? []).filter((l) => l.why !== "label" && l.why !== "time").map((l) => {
      // where it stood: after the last beat made of an earlier piece of the text
      const at = l.at ?? (l.p > 0 && f.beats.some((b) => b.p) ? f.beats.reduce((n, b, i) => (b.p && b.p[0] < l.p ? i + 1 : n), 0) : undefined);
      return { text: l.text.slice(0, 400), why: l.why, ...(at != null ? { at } : {}), ...(l.beat ? { beat: l.beat } : {}) };
    }),
    scenes: f.beats.map((b, i) => {
      const who = b.say && b.who && known.has(b.who) ? b.who : "", aside = asideOf(b), see = [aside, ...(b.see ?? [])].filter(Boolean).join(" ");
      return { id: `b${i + 1}`, headline: (b.say || b.see?.join(" ") || b.screen || "").split(/\s+/).slice(0, 6).join(" ").slice(0, 110) || `${i + 1}`, subtext: "", voiceover: b.say ?? "", durationSec: Math.round(beatSeconds(b) * 10) / 10, speaker: who, narrated: !!b.say && !who, ...(b.how ? { delivery: b.how.slice(0, 200) } : {}), ...(see ? { shot: see.slice(0, 600) } : {}), ...(b.screen ? { onscreen: b.screen.slice(0, 80) } : {}) };
    }),
  });
}
