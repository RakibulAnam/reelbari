/**
 * The reels most checks run on (showcase/: four short Bangla stories; stories/: one for each kind of scene, ride and style; kite-reel), planned by the studio with no AI and stored whole,
 * so that a check moves only when the drawing does.
 *   npx tsx scripts/fixtures/reels.ts        (plans them again: only when a change of the staging itself has to be measured)
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
import { SceneTimelineSchema, type SceneTimeline } from "../../src/remotion/schema";
import type { Staging } from "../../src/remotion/stage/types";

const HERE = new URL("./", import.meta.url), DIR = new URL("showcase/", HERE), read = (u: URL) => SceneTimelineSchema.parse(JSON.parse(nodeFs.readFileSync(u, "utf8")));
/** the four Bangla ones, by file name */
export const fixtures = (): { name: string; timeline: SceneTimeline }[] => nodeFs.readdirSync(DIR).filter((f) => f.endsWith(".timeline.json")).sort().map((name) => ({ name, timeline: read(new URL(name, DIR)) }));
/** one of stories/, by its name */
export const story = (name: string): SceneTimeline => read(new URL(`stories/${name}.timeline.json`, HERE));
export const STORIES = ["clay-kitchen-sit", "clay-motorbike-rain", "light-station-hug", "retro-bicycle", "comic-office-drop", "kantha-boat", "hose-rickshaw-chase", "doodle-class-sit"] as const;

type Act = { who: string; do: string; to?: string; thing?: string };
/** what is seen, scene by scene, and what is done in it where the words alone could be read in two ways */
const SEEN: Record<string, [string, Act[]?][]> = {
  "showcase/fish-bargain": [
    ["Day, a fish market. Byapari stands behind his fish stall, Kreta points at the hilsa fish on it."],
    ["The fish market. Byapari leans over his stall and laughs. Kreta thinks."],
    ["The fish market. Kreta shrugs, Byapari laughs."],
    ["The fish market. Byapari stands with his hands on his hips, proud. Kreta is shocked."],
  ],
  "showcase/gym-coin": [
    ["Day, a gym. Boy tries to lift the dumbbell and falls to the floor. Trainer stands behind him.", [{ who: "boy", do: "fall" }]],
    ["The gym. Trainer folds his arms and looks at Boy."],
    ["The gym. Boy points at the dumbbell on the floor. Trainer laughs."],
  ],
  "showcase/picnic-football": [
    ["Day, a picnic in a park. A crate of tin cans stands on the grass. Tarek throws the ball at the crate of cans and misses. Tanvir, Sabbir, Hasan, Fahim and Ronny watch him.", [{ who: "tarek", do: "throw", thing: "football" }]],
    ["The picnic in the park. Ronny throws the ball at the crate of cans and hits it. The others cheer.", [{ who: "ronny", do: "throw", thing: "football", to: "cancrate" }]],
    ["The picnic in the park. Ronny drinks from a can and shrugs."],
  ],
  "showcase/tea-sleep": [["A steaming cup of tea on a saucer."], ["The brain switch, with the tea cup beside it."], ["The cup of tea."]],
  "kite-reel": [],
  // (these were written with their pictures in them)
  ...Object.fromEntries(STORIES.map((s) => [`stories/${s}`, []])),
};

if (process.argv[1]?.endsWith("fixtures/reels.ts")) void (async () => {
  process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `reel-fixtures-${process.pid}.json`);
  const { runStudio } = await import("../../src/lib/studio"), { ensureStaging } = await import("../../src/remotion/stage/direct");
  for (const [name, seen] of Object.entries(SEEN)) {
    const file = new URL(`${name}.timeline.json`, HERE), t = read(file), scenes = t.scenes.map((s, i) => (seen[i] ? { ...s, shot: seen[i][0], ...(seen[i][1] ? { acts: seen[i][1] } : {}) } : s));
    const { timeline } = await runStudio(SceneTimelineSchema.parse({ ...t, scenes, staging: undefined, builds: undefined, brief: undefined, gen: undefined }), null, { budgetMs: 60_000 }), made: SceneTimeline = ensureStaging(timeline);
    nodeFs.writeFileSync(file, `${JSON.stringify(made)}\n`);
    const st = made.staging as unknown as Staging;
    console.log(name, `${st.shots.length} shots`, st.sets.map((q) => (q as { recipe?: { id?: string } }).recipe?.id ?? q.place).join(" "), JSON.stringify(st.shots.map((q) => [...(q.actions ?? []).map((a) => a.kind), ...(q.travel ? ["ride"] : [])])));
  }
  process.exit(0);
})();
