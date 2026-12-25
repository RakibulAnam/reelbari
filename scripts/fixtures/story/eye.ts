/** A made film against the eye of the check (src/lib/story/check/eye.ts), for scripts/check-eye.ts. */
import { compare } from "../../../src/lib/story/check/compare";
import { eye } from "../../../src/lib/story/check/eye";
import { measure } from "../../../src/lib/story/check/measure";
import { play } from "../../../src/lib/story/play";
import type { Rec } from "../../../src/lib/story/types";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
/** right when all the story tells is seen; `faults`: what the rest of the check has against it; `at`: the second it is about */
export function verdictOf(t: Any) {
  const rec = t.story as Rec | undefined; if (!rec) return { right: false, why: [{ kind: "record", text: "the story made no record: nothing of it is staged" }], says: [], faults: [], by: "none", at: 0.5, sec: t.scenes.reduce((n: number, x: Any) => n + (x.durationSec ?? 3), 0), ms: 0 };
  const told = play(rec), t0 = process.cpuUsage(), seen = measure(t, 4), t1 = process.cpuUsage(t0), says = eye(told, seen, t, rec), t2 = process.cpuUsage(t0), l = says.filter((x) => !x.right);
  return { right: says.length > 0 && !l.length, why: says.length ? l.flatMap((x) => x.why.map((w) => ({ kind: w.kind, text: w.text }))) : [{ kind: "writer", text: "the record has nothing to look for" }], says, faults: compare(told, seen, t, rec).map((f) => `${f.code} ${f.why}`), by: rec.by, at: (l[0] ?? says[0])?.t ?? seen.sec / 2, sec: seen.sec, ms: [(t1.user + t1.system) / 1000, (t2.user + t2.system - t1.user - t1.system) / 1000] };
}
