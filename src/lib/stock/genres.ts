/**
 * The story kinds on the form, and the one place a chosen kind is written down: a story made without a script keeps
 * "গল্পের ধরন: হরর, রহস্য" as its project's prompt. The user reads it on the script page, and "another one" and the
 * reel count read it back, so no other column has to say where a draft came from. Pure: used in the browser too.
 */
/** the kinds a user can choose, in the order they are offered; what each needs is in src/lib/director/craft.ts */
export const GENRES = ["comedy", "romance", "horror", "drama", "mystery", "action", "family", "folktale", "fantasy", "life-lesson"] as const;
export type Genre = (typeof GENRES)[number];
export const GENRE_LABEL: Record<Genre, { bn: string; en: string }> = {
  comedy: { bn: "হাসির", en: "Comedy" }, romance: { bn: "প্রেমের", en: "Romance" }, horror: { bn: "ভয়ের", en: "Horror" }, drama: { bn: "আবেগের", en: "Drama" }, mystery: { bn: "রহস্য", en: "Mystery" },
  action: { bn: "অ্যাকশন", en: "Action" }, family: { bn: "পরিবারের", en: "Family" }, folktale: { bn: "রূপকথা", en: "Folktale" }, fantasy: { bn: "কল্পনার", en: "Fantasy" }, "life-lesson": { bn: "জীবনের শিক্ষা", en: "Life lesson" },
};
/** The lengths a story without a script comes in (what the stock is written for). */
export const STORY_SECONDS = [30, 70] as const;
export type StorySeconds = (typeof STORY_SECONDS)[number];

const HEAD = { bn: "গল্পের ধরন: ", en: "Kind of story: " }, ANY = { bn: "যেকোনো", en: "any" };
const LEN = { bn: (s: number) => ` (${s === 70 ? "৭০" : "৩০"} সেকেন্ড)`, en: (s: number) => ` (${s} seconds)` };
export const genrePrompt = (genres: readonly Genre[], seconds: StorySeconds, lang: "bn" | "en"): string =>
  `${HEAD[lang]}${genres.length ? genres.map((g) => GENRE_LABEL[g][lang]).join(", ") : ANY[lang]}${LEN[lang](seconds)}`;
/** What was chosen, or null when the prompt is a user's own text. */
export function readGenrePrompt(prompt: string | null | undefined): { genres: Genre[]; seconds: StorySeconds; lang: "bn" | "en" } | null {
  for (const lang of ["bn", "en"] as const) for (const seconds of STORY_SECONDS) {
    const p = prompt ?? "", tail = LEN[lang](seconds);
    if (!p.startsWith(HEAD[lang]) || !p.endsWith(tail)) continue;
    const words = p.slice(HEAD[lang].length, -tail.length).split(", ");
    const genres = GENRES.filter((g) => words.includes(GENRE_LABEL[g][lang])).sort((a, b) => words.indexOf(GENRE_LABEL[a][lang]) - words.indexOf(GENRE_LABEL[b][lang]));
    return genres.length === words.length || words[0] === ANY[lang] ? { genres, seconds, lang } : null;
  }
  return null;
}
