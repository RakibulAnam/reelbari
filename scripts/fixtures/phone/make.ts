/**
 * Writes the reels that check:phone and the device bench measure: four stories of our own, each told by all seven directors, staged by the
 * studio with no AI and stored whole, so that a number moves only when the drawing does.
 *   npx tsx scripts/fixtures/phone/make.ts [street|crowd|chase|flood]...       (only when a change of the staging itself has to be measured)
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `phone-fixtures-${process.pid}.json`);
import { SceneTimelineSchema, type SceneTimeline, type TemplateId } from "../../../src/remotion/schema";
import { ensureStaging } from "../../../src/remotion/stage/direct";

export const STYLES = ["clay", "retro3d", "lightShadow", "nakshiKantha", "rubberHose", "halftoneComic", "notebookDoodle"] as const;
type Row = [speaker: string, line: string, seen: string, acts?: { who: string; do: string; to?: string; thing?: string }[]];
type Tale = { title: string; people: [id: string, name: string, gender: "female" | "male", age: "elder" | "adult" | "young"][]; things: [id: string, what: string, height: number][]; rows: Row[] };
/**
 * What the budgets are measured on. street: a full street, a ride, a hand-over, a walk and a hug, and one quiet scene to compare. The other three
 * are what broke a budget before: a full gym that cheers, a chase on foot and on wheels, and a street under water.
 */
const TALES = {
  street: { title: "Forty melons", people: [["tilda", "Tilda", "female", "elder"], ["bruno", "Bruno", "male", "adult"], ["ines", "Ines", "female", "adult"]], things: [["box", "a small tin box", 0.25]], rows: [
    ["tilda", "Forty melons, and not one of them is paid for!", "Afternoon, a busy market street with many people. Tilda stands behind Bruno. Ines holds a small tin box."],
    ["bruno", "The box is empty, but the scooter is fast.", "Bruno gives the tin box to Ines.", [{ who: "bruno", do: "give", to: "ines", thing: "box" }]],
    ["ines", "Hold on to me and do not look at the road.", "Street. Ines drives a motorbike, Bruno sits behind her."],
    ["tilda", "I only wanted to give them the receipt.", "Tilda walks along the market street.", [{ who: "tilda", do: "walk" }]],
    ["bruno", "You were right about the melons.", "Evening, a small kitchen. Bruno hugs Tilda, Ines stands beside them.", [{ who: "bruno", do: "hug", to: "tilda" }]] ] },
  crowd: { title: "One basket", people: [["maya", "Maya", "female", "young"], ["otto", "Otto", "male", "adult"], ["lena", "Lena", "female", "young"]], things: [["ball", "a basketball", 0.24]], rows: [
    ["otto", "Ten seconds left, and nobody passes to Maya.", "A school gym, a basketball match. A big crowd in the stands watches. Maya, Lena and Otto stand on the court."],
    ["lena", "Take it! I trust you more than I trust me.", "Lena throws the ball to Maya. The crowd shouts.", [{ who: "lena", do: "throw", to: "maya", thing: "ball" }]],
    ["maya", "Please, just once, go in.", "Maya jumps and throws the ball. The whole crowd stands up.", [{ who: "maya", do: "jump" }]],
    ["otto", "It went in! It really went in!", "The crowd cheers and jumps. Otto and Lena cheer beside Maya.", [{ who: "otto", do: "jump" }]] ] },
  chase: { title: "The green bag", people: [["nora", "Nora", "female", "adult"], ["vik", "Vik", "male", "adult"], ["basil", "Basil", "male", "elder"]], things: [["bag", "a green bag", 0.35]], rows: [
    ["nora", "He took my bag! Stop him!", "Afternoon, a market street with many people. Vik runs away with a green bag, Nora runs after him.", [{ who: "vik", do: "run" }, { who: "nora", do: "run", to: "vik" }]],
    ["basil", "Get on, quick, and mind the eggs!", "Street. Basil drives a motorbike, Nora sits behind him."],
    ["vik", "You will never catch me!", "Vik runs along the street and looks back.", [{ who: "vik", do: "run" }]],
    ["nora", "Next time, steal something lighter.", "Vik falls. Nora takes the green bag from Vik.", [{ who: "vik", do: "fall" }]] ] },
  flood: { title: "Mill Street", people: [["sam", "Sam", "male", "adult"], ["ada", "Ada", "female", "elder"], ["pip", "Pip", "male", "young"]], things: [["cat", "a wet basket", 0.35]], rows: [
    ["ada", "The river is in my kitchen, and it did not knock.", "Heavy rain, a flood. The street is under water up to the waist. Ada stands in the water, Pip holds on to her."],
    ["sam", "Give me your hand. The water is still rising.", "Sam wades through the flood water to Ada.", [{ who: "sam", do: "walk", to: "ada" }]],
    ["pip", "The basket! It is floating away!", "The flood carries a basket away. Pip points at it.", [{ who: "pip", do: "point" }]],
    ["ada", "Then row, boy. The tea is still warm in there.", "Ada, Sam and Pip sit in a boat on the flooded street in the rain."] ] },
} satisfies Record<string, Tale>;
export type TaleId = keyof typeof TALES;
export const TALE_IDS = Object.keys(TALES) as TaleId[];
function story(template: TemplateId, id: TaleId): SceneTimeline {
  const tale: Tale = TALES[id], t = SceneTimelineSchema.parse({
    title: tale.title, template, language: "en", theme: {},
    characters: tale.people.map(([id, name, gender, age]) => ({ id, name, gender, age })),
    things: tale.things.map(([id, what, height]) => ({ id, what, height, motion: "still", parts: [] })),
    scenes: tale.rows.map(([speaker, voiceover, shot, acts], i) => ({ id: `s${i + 1}`, headline: "", subtext: "", voiceover, speaker, narrated: false, durationSec: 4, shot, ...(acts ? { acts } : {}) })),
  });
  return { ...t, gen: 2 };
}
/** a stored reel: the street goes by the style's name alone, the others as `<style>-<tale>` */
export const reelId = (style: string, tale: TaleId = "street"): string => (tale === "street" ? style : `${style}-${tale}`);
export const fixture = (id: string) => new URL(`./${id}.json`, import.meta.url);

if (process.argv[1]?.endsWith("phone/make.ts")) void (async () => {
  const { runStudio } = await import("../../../src/lib/studio"), ask = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  for (const id of TALE_IDS.filter((q) => !ask.length || ask.includes(q))) for (const s of STYLES) {
    const r = await runStudio(story(s, id), null, { budgetMs: 60_000 }), t = ensureStaging(r.timeline);
    nodeFs.writeFileSync(fixture(reelId(s, id)), JSON.stringify(t));
    console.log(reelId(s, id), `gen ${t.gen}`, `${t.staging?.shots.length} shots`, `${t.staging?.shots.reduce((n: number, q: { cam?: unknown[] }) => n + (q.cam?.length ?? 0), 0)} set-ups`, `${(JSON.stringify(t).length / 1024).toFixed(0)} KB`, r.notes.slice(0, 2).join(" / "));
  }
})();
