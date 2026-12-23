/**
 * Fuzzes the stage contract: stagings with wrong types, nulls, huge numbers and oversized lists (what a bad AI
 * answer or a hand-made edit can save) must be cleaned so the stage's readers never throw, and lists must be held
 * to their budgets.   npx tsx scripts/check-fuzz.ts
 */
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { ensureStaging, plainStaging } from "../src/remotion/stage/direct";
import { castAt, playScene } from "../src/remotion/stage/play";
import { contactsFor } from "../src/remotion/stage/contact";
import { V1_BUDGET, cleanStagingV1 } from "../src/remotion/stage/v1clean";
import type { SceneTimeline } from "../src/remotion/schema";

let fails = 0;
const ok = (cond: unknown, what: string) => { if (!cond) { fails++; console.error("FAIL", what); } };

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const styles = ["lightShadow", "rubberHose", "notebookDoodle", "retro3d"] as const;
type Mut = [string, (st: Record<string, any>) => void];
const muts: Mut[] = [
  ["sets:[{}]", (st) => { st.sets = [{}]; }],
  ["sets:[null]", (st) => { st.sets = [null]; }],
  ["sets:'x'", (st) => { st.sets = "x"; }],
  ["pieces junk", (st) => { st.sets[0].pieces = [null, 1, { id: 3 }, { id: "a", kind: "door", x: 1e308 }]; }],
  ["actors:{a:'x'}", (st) => { st.shots[0].actors = { a: "x" }; }],
  ["actors null key", (st) => { st.shots[0].actors = { a: [null, { t: "x" }] }; }],
  ["fx:{}", (st) => { st.shots[0].fx = {}; }],
  ["fx:1e308", (st) => { st.shots[0].fx = 1e308; }],
  ["cam:{}", (st) => { st.shots[0].cam = {}; }],
  ["cam bad size", (st) => { st.shots[0].cam = [{ t: 0, size: "giant" }]; }],
  ["shakes junk", (st) => { st.shots[0].shakes = ["a", null, 0.5]; }],
  ["vfx:'x'", (st) => { st.shots[0].vfx = "x"; }],
  ["actions:{}", (st) => { st.shots[0].actions = { kind: "kick" }; }],
  ["setKeys:1", (st) => { st.shots[0].setKeys = 1; }],
  ["title:'x'", (st) => { st.shots[0].title = "x"; }],
  ["shot null", (st) => { st.shots[0] = null; }],
  ["set index 99", (st) => { st.shots[0].set = 99; }],
  ["huge numbers", (st) => { st.shots[0].cam = [{ t: 1e308, size: "wide", push: -1e308 }]; }],
  ["200 actors", (st) => { st.shots[0].actors = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`x${i}`, [{ t: 0, at: "center" }]])); }],
  ["mood zzz", (st) => { for (const sh of st.shots) for (const ks of Object.values(sh.actors ?? {}) as any[]) for (const k of ks) k.mood = "zzz"; }],
  ["mood toString", (st) => { for (const sh of st.shots) for (const ks of Object.values(sh.actors ?? {}) as any[]) for (const k of ks) k.mood = "toString"; }],
  ["pose toString", (st) => { for (const sh of st.shots) for (const ks of Object.values(sh.actors ?? {}) as any[]) for (const k of ks) k.pose = "toString"; }],
  ["pose __proto__", (st) => { for (const sh of st.shots) for (const ks of Object.values(sh.actors ?? {}) as any[]) for (const k of ks) k.pose = "__proto__"; }],
  ["pose constructor", (st) => { for (const sh of st.shots) for (const ks of Object.values(sh.actors ?? {}) as any[]) for (const k of ks) k.pose = "constructor"; }],
  ["5000 pieces", (st) => { st.sets[0].pieces = Array.from({ length: 5000 }, (_, i) => ({ id: `p${i}`, kind: "plant", x: i % 100 })); }],
];

for (const style of styles) {
  const base = clone(SAMPLE_TIMELINES[style]) as SceneTimeline;
  const valid = plainStaging(base);
  // a valid staging is returned as the same object (it plays exactly as before)
  ok(cleanStagingV1(valid) === valid, `${style}: a valid staging is left as it is`);
  for (const [name, mut] of muts) {
    const st = clone(valid) as unknown as Record<string, any>;
    mut(st);
    const t = { ...base, staging: st } as SceneTimeline;
    try {
      const staged = ensureStaging(t);
      const s = staged.staging as any;
      if (s) {
        for (const sh of s.shots) {
          ok(Object.keys(sh.actors ?? {}).length <= V1_BUDGET.actors, `${style} ${name}: actors within budget`);
          ok(Array.isArray(sh.cam) && sh.cam.length > 0, `${style} ${name}: cam is a list`);
        }
        for (const set of s.sets ?? []) ok(Array.isArray(set.pieces) && set.pieces.length <= V1_BUDGET.pieces, `${style} ${name}: pieces within budget`);
      }
      staged.scenes.forEach((sc, i) => {
        for (const f of [0, 30, 89]) playScene(staged, sc, i, f, 90, i * 90);
        castAt(staged, i, 0.5);
      });
      contactsFor((staged.staging ?? null) as never, staged, 30);
    } catch (e) {
      ok(false, `${style} ${name}: ${e instanceof Error ? e.message : e}`);
    }
  }
  // the stage's own readers hold too when a staging reaches them uncleaned (an old stored timeline)
  for (const bad of ["toString", "__proto__", "constructor", "zzz"]) {
    const st = clone(valid) as unknown as Record<string, any>;
    for (const sh of st.shots) for (const ks of Object.values(sh.actors ?? {}) as any[]) for (const k of ks) { k.pose = bad; k.mood = bad; }
    const t = { ...base, staging: st } as SceneTimeline;
    try { t.scenes.forEach((sc, i) => { for (const f of [0, 30, 89]) playScene(t, sc, i, f, 90, i * 90); castAt(t, i, 0.5); }); }
    catch (e) { ok(false, `${style} uncleaned ${bad}: ${e instanceof Error ? e.message : e}`); }
  }
  const cleaned = cleanStagingV1({ ...valid, shots: valid.shots.map((sh) => ({ ...sh, actors: Object.fromEntries(Object.entries(sh.actors ?? {}).map(([w, ks]) => [w, ks.map((k) => ({ ...k, mood: "zzz", pose: "toString" }))])) })) } as unknown) as any;
  ok(cleaned.shots.every((sh: any) => Object.values(sh.actors ?? {}).every((ks: any) => ks.every((k: any) => k.mood === undefined && k.pose === undefined))), `${style}: an unknown mood and an inherited pose name are dropped by the contract`);
}
console.log(fails ? `${fails} failure(s)` : `all ok (${styles.length * muts.length} junk stagings)`);
process.exit(fails ? 1 : 0);
