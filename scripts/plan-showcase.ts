/**
 * Plans the seven sample reels (the ones on the public pages) with the studio of today: src/remotion/looks/plans/<style>.json,
 * read by src/remotion/samples.ts. The stories stay in looks/<style>.sample.ts; what is to be seen in each scene is written
 * here, because a sample scene also lends its shape to a script without a designer (lib/llm.ts), which must not borrow it.
 *   npx tsx scripts/plan-showcase.ts [style...] [--ai] [--seed n]     (--ai: the studio's roles answer through LLM_BASE_URL)
 * Look at them afterwards; render-showcase.ts makes the films and posters.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runStudio } from "../src/lib/studio";
import { SAMPLE_STORIES } from "../src/remotion/samples";
import { isThreeD } from "../src/remotion/looks";
import { SceneTimelineSchema, type TemplateId, STAGE_STYLES, type StageStyle } from "../src/remotion/schema";

const SEEN: Record<StageStyle, string[]> = {
  clay: [
    "Night, a village kitchen with a clay stove. Dadi bends over the round clay rice pot on the floor and looks into it, thinking.",
    "The village kitchen at night. Dadi points up with one finger, angry. Nati stands by the door, scared.",
    "The village kitchen at night. Nati shrugs, worried. Dadi stands with her hands on her hips and looks at him.",
    "The village kitchen at night. The fat orange cat sits beside the rice pot, very pleased. Dadi stares at the cat, shocked. Nati laughs.",
  ],
  retro3d: [
    "Three at night, a bedroom. An old television stands on a small table by the wall. Rafi stands before the television and looks at it, worried.",
    "The bedroom at night. Rafi stands beside the old television and points at it, shocked.",
    "The bedroom at night. Nana stands beside Rafi, his hands on his hips, and scolds him. Rafi looks down. The old television stands behind them.",
    "The bedroom at night. Nana lifts his hand and waves to us. Rafi waves too, nervous.",
  ],
  lightShadow: [
    "Midnight, a river ghat under the moon. Meye walks up to Majhi. Majhi stands on the bank with a lantern.",
    "The river ghat at midnight. Meye points to the far side. Majhi thinks.",
    "The river ghat at midnight. Majhi points at Meye, shocked.",
    "The river ghat at midnight. Close on Meye, she smiles. Majhi puts his hand over his face.",
  ],
  nakshiKantha: [
    "Morning in a village yard with a mango tree. Dadi stands and holds the folded quilt in her hands, happy.",
    "The village yard. Putul looks at the folded quilt in Dadi's hands, worried.",
    "The village yard. The red bird stands on the grass. Dadi laughs and points at the red bird. Putul looks at the bird, surprised.",
    "The village yard. The red bird flies up. Putul cheers with both arms up. Dadi smiles.",
  ],
  rubberHose: [
    "Morning, a tea stall by a village road. Motaleb stands at his tea stall and proudly holds up the red kettle.",
    "The tea stall. Rumi runs up to Motaleb and lifts her hand, happy. Motaleb is worried.",
    "The tea stall. Motaleb points at the goat beside the stall. Rumi looks at the goat, shocked.",
    "The tea stall. Close on the goat, very sure of himself. Motaleb stares at the goat, shocked.",
  ],
  halftoneComic: [
    "Night, a narrow old lane. Goni walks along the lane and holds a big red wall clock in his hands.",
    "The narrow lane at night. Tuni stands before Goni, points at him and shouts. Goni holds the big red wall clock, shocked.",
    "Day, a city street. Goni rides away on a bicycle, laughing.",
    "Night, the narrow old lane, on foot. Goni stands and holds the big red wall clock, sad. Tuni stands beside him and laughs.",
  ],
  notebookDoodle: [
    "A sunny park. Raju lies on the grass and laughs. Mina stands beside him with a book.",
    "Night, Mina's room. Mina sits at her desk and reads a book, alone.",
    "Night, Raju's room. Raju sits at his desk and holds his head, alone, a pile of books on the desk.",
    "Day, a classroom. Mina sits at a school desk and writes, happy.",
    "A sunny park. Mina and Raju stand together and smile. Mina holds a book.",
  ],
};

/** what is in whose hands, said once more so that nobody reads past it */
const HOLDS: Partial<Record<TemplateId, Record<number, object[]>>> = { halftoneComic: Object.fromEntries([0, 1, 3].map((i) => [i, [{ who: "goni", do: "hold", thing: "ghori" }]])) };

const arg = (n: string) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const only = process.argv.slice(2).filter((a) => (STAGE_STYLES as readonly string[]).includes(a)) as StageStyle[], ai = process.argv.includes("--ai"), out = arg("--out") ?? "src/remotion/looks/plans";

/** (llm.ts is marked server-only, which outside Next is an empty module) */
const req = createRequire(import.meta.url), mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;

(async () => {
  for (const id of only.length ? only : STAGE_STYLES) {
    const story = SAMPLE_STORIES[id], asked = SceneTimelineSchema.parse({ ...story, staging: undefined, gen: undefined, scenes: story.scenes.map((s, i) => ({ ...s, shot: SEEN[id][i], ...(HOLDS[id]?.[i] ? { acts: HOLDS[id]![i] } : {}) })) });
    const { timeline: made, notes } = ai ? await (await import("../src/lib/llm")).directStage(asked, { reuse: false }) : await runStudio(asked, null, { budgetMs: 30_000 }); if (process.argv.includes("--notes")) console.log(notes);
    // (in a 3D room a feed cannot lie on the room's own TV yet, feed/place.ts: it would hang in the air before somebody's face, and the TV is there anyway)
    if (isThreeD(id)) for (const shot of (made.staging?.shots ?? []) as { feed?: unknown }[]) delete shot.feed;
    const { gen, characters, things, builds, staging } = made, file = `${out}/${id}.json`, had = existsSync(file) ? readFileSync(file, "utf8").length : 0;
    writeFileSync(file, `${JSON.stringify({ gen, characters, things, builds, staging })}\n`);
    console.log(`${id}: ${staging?.shots.length} shots, ${had} -> ${readFileSync(file, "utf8").length} bytes${made.gaps?.length ? `, cannot be shown: ${JSON.stringify(made.gaps)}` : ""}`);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
