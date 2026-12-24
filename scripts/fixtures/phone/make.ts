/**
 * Writes the reels that check:phone and the device bench measure: one story of our own, told by all seven directors, staged by the
 * studio with no AI and stored whole, so that a number moves only when the drawing does.
 *   npx tsx scripts/fixtures/phone/make.ts        (only when a change of the staging itself has to be measured)
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `phone-fixtures-${process.pid}.json`);
import { SceneTimelineSchema, type SceneTimeline, type TemplateId } from "../../../src/remotion/schema";
import { ensureStaging } from "../../../src/remotion/stage/direct";

export const STYLES = ["clay", "retro3d", "lightShadow", "nakshiKantha", "rubberHose", "halftoneComic", "notebookDoodle"] as const;
type Row = [speaker: string, line: string, seen: string, acts?: { who: string; do: string; to?: string; thing?: string }[]];
/** a full street, a ride, a hand-over, a walk and a hug: what costs most, and one quiet scene to compare */
const STORY: Row[] = [
  ["tilda", "Forty melons, and not one of them is paid for!", "Afternoon, a busy market street with many people. Tilda stands behind Bruno. Ines holds a small tin box."],
  ["bruno", "The box is empty, but the scooter is fast.", "Bruno gives the tin box to Ines.", [{ who: "bruno", do: "give", to: "ines", thing: "box" }]],
  ["ines", "Hold on to me and do not look at the road.", "Street. Ines drives a motorbike, Bruno sits behind her."],
  ["tilda", "I only wanted to give them the receipt.", "Tilda walks along the market street.", [{ who: "tilda", do: "walk" }]],
  ["bruno", "You were right about the melons.", "Evening, a small kitchen. Bruno hugs Tilda, Ines stands beside them.", [{ who: "bruno", do: "hug", to: "tilda" }]],
];
function story(template: TemplateId): SceneTimeline {
  const t = SceneTimelineSchema.parse({
    title: "Forty melons", template, language: "en", theme: {},
    characters: [{ id: "tilda", name: "Tilda", gender: "female", age: "elder" }, { id: "bruno", name: "Bruno", gender: "male", age: "adult" }, { id: "ines", name: "Ines", gender: "female", age: "adult" }],
    things: [{ id: "box", what: "a small tin box", height: 0.25, motion: "still", parts: [] }],
    scenes: STORY.map(([speaker, voiceover, shot, acts], i) => ({ id: `s${i + 1}`, headline: "", subtext: "", voiceover, speaker, narrated: false, durationSec: 4, shot, ...(acts ? { acts } : {}) })),
  });
  return { ...t, gen: 2 };
}
export const fixture = (style: string) => new URL(`./${style}.json`, import.meta.url);

if (process.argv[1]?.endsWith("phone/make.ts")) void (async () => {
  const { runStudio } = await import("../../../src/lib/studio");
  for (const s of STYLES) {
    const r = await runStudio(story(s), null, { gen: 2, budgetMs: 60_000 }), t = ensureStaging(r.timeline);
    nodeFs.writeFileSync(fixture(s), JSON.stringify(t));
    console.log(s, `gen ${t.gen}`, `${t.staging?.shots.length} shots`, `${t.staging?.shots.reduce((n: number, q: { cam?: unknown[] }) => n + (q.cam?.length ?? 0), 0)} set-ups`, `${(JSON.stringify(t).length / 1024).toFixed(0)} KB`, r.notes.slice(0, 2).join(" / "));
  }
})();
