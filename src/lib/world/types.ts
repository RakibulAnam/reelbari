/**
 * Where and when a story plays, as facts (pure, shared by server and browser). A country says what is drawn and said
 * there; it never says who somebody is: job, wealth and character never follow from country, skin or name.
 *   { country: "gb", region: "Cornwall", setting: "coast", year: 1987, means: "modest", season: "autumn", signLang: "en", kind: "real", from: "script" }
 */
export type StoryWorld = {
  /** two letters ("bd", "us", "gb" ...), or "xx" = nowhere named */
  country: string; region?: string; setting: "city" | "suburb" | "town" | "village" | "coast" | "wild" | "none"; year: number; /** the household's, not the country's */ means: "poor" | "modest" | "middle" | "rich";
  season?: "spring" | "summer" | "autumn" | "winter" | "dry" | "wet"; /** words drawn on things */ signLang: "bn" | "en" | "none"; kind: "real" | "imaginary"; from: "script" | "user" | "words" | "default";
};
/** one record per country; an unfinished one (`drawn: false`) looks neutral, never like another country */
export type Country = {
  id: string; name: string; money: { sign: string; one: string; many: string } | null; side: "left" | "right" | "any"; help: string; units: "metric" | "us" | "uk" | "asWritten";
  school: { year: string; food: string; uniform: "yes" | "no" | "some" }; home: string[]; street: string[]; spelling: "gb" | "us"; voice: string; names: { m: string[]; f: string[] }; drawn: boolean; review?: "pending";
};
