import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "../../remotion/meta";
import type { SceneTimeline } from "../../remotion/schema";
import { beatSeconds, doingSeconds, DOING, type FilmBeat } from "./film";

/**
 * What the owner of a film changes by hand on the script page: who says a line, its words, what is seen, what stands on the screen, and
 * what is left out. No AI and no cost. Pure: the page shows the change at once, the server makes the same one on the stored draft.
 */
export type Row = {
  id: string;
  /** "" = nobody speaks, "narrator", or the id of who does */ who: string;
  say: string; see: string; screen: string;
  /** the place and the sound of a beat, "(The kitchen) (sound: a bell)": kept as it is */ aside: string;
};
export type Left = NonNullable<SceneTimeline["left"]>[number];
export const NARRATOR_ID = "narrator", MOST_ROWS = 40, SAY_MAX = 300, SEE_MAX = 380, SCREEN_MAX = 80;

const tidy = (t: string, most: number) => t.replace(/\s+/g, " ").trim().slice(0, most).trim();
export const cleanRow = (r: Row): Row => { const say = tidy(r.say, SAY_MAX); return { id: r.id, who: say ? r.who || NARRATOR_ID : "", say, see: tidy(r.see, SEE_MAX), screen: tidy(r.screen, SCREEN_MAX), aside: tidy(r.aside, 200) }; };
export const isEmpty = (r: Row): boolean => !r.say.trim() && !r.see.trim() && !r.screen.trim();

export function rowsOf(t: SceneTimeline): Row[] {
  return t.scenes.map((s) => {
    const shot = s.shot ?? "", aside = shot.match(/^(?:\s*\([^)]*\))+/)?.[0] ?? "";
    return cleanRow({ id: s.id, who: s.voiceover.trim() ? (s.narrated || !s.speaker ? NARRATOR_ID : s.speaker) : "", say: s.voiceover, see: shot.slice(aside.length), screen: s.onscreen ?? "", aside });
  });
}
export const sameRows = (a: Row[], b: Row[]): boolean => a.length === b.length && a.every((r, i) => (["id", "who", "say", "see", "screen", "aside"] as const).every((k) => r[k] === b[i][k]));

/** the place and the sound of a row, for the page */
export const placeOf = (r: Row): string => [...r.aside.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).filter((x) => !/^sound: /.test(x)).join(", ");
export const soundOf = (r: Row): string => r.aside.match(/\(sound: ([^)]*)\)/)?.[1] ?? "";

const sentences = (t: string) => (t.match(/[^.!?।]+[.!?।]*["”’')]*\s*/g) ?? []).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
const beatOf = (r: Row): FilmBeat => (r.say ? { say: r.say } : { sec: sentences(r.see).reduce((n, x) => n + doingSeconds(x), 0) || DOING });
export const rowSeconds = (r: Row): number => Math.round(beatSeconds(beatOf(r)) * 10) / 10;
/** How long the film is with these rows; a row nobody touched keeps the seconds it has. */
export function rowsSeconds(t: SceneTimeline, rows: Row[]): number {
  const was = new Map(rowsOf(t).map((r, i) => [r.id, { r, sec: t.scenes[i].durationSec }]));
  return rows.reduce((n, r) => { const o = was.get(r.id); return n + (o && o.r.say === r.say && o.r.see === r.see ? o.sec : rowSeconds(r)); }, 0);
}

/** the longest film this account can have made now; a draft may pass it while its owner works, a reel may not */
export const longest = (credits: number): number => (credits > 0 ? MAX_REEL_SEC : TRIAL_MAX_SEC);
export const tooLongNow = (seconds: number, limit: number): boolean => Math.round(seconds) > limit + 1;

export type Speaker = { id: string; name: string };
export function speakersOf(t: SceneTimeline): Speaker[] {
  return [...t.characters.map((c) => ({ id: c.id, name: c.name || c.id })), ...(t.things ?? []).map((x) => ({ id: x.id, name: x.what.match(/\(([^)]+)\)/)?.[1] || x.what.split(/[(:,]/)[0].trim() || x.id }))];
}

/** Everything a row says and shows, in one line: how it stands in the list of what was left out. */
export const rowText = (r: Row, people: Speaker[]): string => (r.say ? `${r.who && r.who !== NARRATOR_ID ? `${people.find((p) => p.id === r.who)?.name ?? r.who}: ` : ""}${r.say}` : [r.see, r.screen].filter(Boolean).join(" "));

/** The same words, now said by somebody, or by nobody: then they are what is seen. */
export function saidByNow(r: Row, who: string): Row {
  if (!who) return r.say ? { ...r, who: "", say: "", see: [r.see, r.say].filter(Boolean).join(" ") } : r;
  if (r.say) return { ...r, who };
  return r.see ? { ...r, who, say: r.see, see: "" } : { ...r, who, say: r.screen, screen: "" };
}

export type Edited = { rows: Row[]; left: Left[] };
export function takeOut(e: Edited, id: string, people: Speaker[]): Edited {
  const at = e.rows.findIndex((r) => r.id === id); if (at < 0 || e.rows.length < 2) return e; const r = e.rows[at];
  // (the list is in the order of the film, so that pieces which stood side by side come back in their order)
  const gone: Left = { text: rowText(r, people).slice(0, 400), why: "you", at, beat: { who: r.who, say: r.say, see: r.see, screen: r.screen, aside: r.aside } }, after = e.left.findIndex((l) => l.at != null && l.at > at), k = after < 0 ? e.left.length : after;
  return { rows: e.rows.filter((x) => x !== r), left: [...e.left.slice(0, k), gone, ...e.left.slice(k)].map((l) => (l !== gone && l.at != null && l.at > at ? { ...l, at: l.at - 1 } : l)) };
}
/** A piece that was left out, in the film again, where it stood; `id` is its new row. */
export function putBack(e: Edited, k: number, people: Speaker[]): Edited & { id: string } {
  const l = e.left[k]; if (!l || e.rows.length >= MOST_ROWS) return { ...e, id: "" };
  let n = 1; while (e.rows.some((r) => r.id === `r${n}`)) n++;
  const id = `r${n}`, named = l.text.match(/^\s*([^:：]{1,30})\s*[:：]\s*(.+)$/s), who = named && people.find((p) => p.name.toLowerCase() === named[1].trim().toLowerCase());
  const row = cleanRow(l.beat ? { id, ...l.beat, aside: l.beat.aside ?? "" } : { id, who: who ? who.id : NARRATOR_ID, say: who ? named![2] : l.text, see: "", screen: "", aside: "" }), at = Math.min(l.at ?? e.rows.length, e.rows.length);
  return { id, rows: [...e.rows.slice(0, at), row, ...e.rows.slice(at)], left: e.left.map((x, i) => (x.at != null && (x.at > at || (x.at === at && i > k)) ? { ...x, at: x.at + 1 } : x)).filter((_, i) => i !== k) };
}

/** The draft with these rows. A scene whose row is unchanged is the very same scene; who is in the film does not change. */
export function withRows(t: SceneTimeline, e: Edited): SceneTimeline {
  const was = new Map(rowsOf(t).map((r, i) => [r.id, { r, s: t.scenes[i] }])), speak = new Set<string>();
  const scenes = e.rows.map((raw) => {
    const r = cleanRow(raw), o = was.get(r.id); if (r.say) speak.add(r.who); if (o && sameRows([o.r], [r])) return o.s;
    const voiced = r.say && r.who !== NARRATOR_ID, shot = [r.aside, r.see].filter(Boolean).join(" "), { delivery, shot: _s, onscreen: _o, ...base } = o?.s ?? t.scenes[0];
    return { ...base, id: r.id, headline: (r.say || r.see || r.screen).split(/\s+/).slice(0, 6).join(" ").slice(0, 110) || "…", voiceover: r.say, speaker: voiced ? r.who : "", narrated: !!r.say && !voiced,
      durationSec: o && o.r.say === r.say && o.r.see === r.see ? o.s.durationSec : rowSeconds(r), ...(o && r.say && r.who === o.r.who && delivery ? { delivery } : {}), ...(shot ? { shot } : {}), ...(r.screen ? { onscreen: r.screen } : {}) };
  });
  const things = t.things?.map((x) => (speak.has(x.id) && !x.voice ? { ...x, voice: `a ${/,\s*female/.test(x.what) ? "female" : "male"} voice that suits a ${x.what.split(/[(:,]/)[0].trim()}` } : x));
  const production = t.production && speak.has(NARRATOR_ID) && !t.production.narrator ? { ...t.production, narrator: { gender: "female" as const, voice: "" } as NonNullable<typeof t.production.narrator> } : t.production;
  return { ...t, scenes, left: e.left.slice(0, 60), ...(things ? { things } : {}), ...(production ? { production } : {}) };
}

const letters = (t: string) => t.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
/** Every line stands in the pasted text as it is said: only then does the page say so. */
export const allTheirs = (rows: Row[], pasted: string): boolean => { const all = letters(pasted); return rows.some((r) => r.say) && rows.every((r) => !r.say || all.includes(letters(r.say))); };
