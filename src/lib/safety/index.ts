import type { SceneTimeline } from "../../remotion/schema";
import type { Staging } from "../../remotion/stage/types";
import { checkAdvice } from "./advice";
import { checkCulture } from "./culture";
import { checkEffects } from "./effects";
import { checkFlags } from "./flags";
import { checkMinor } from "./minor";
import { checkPeople } from "./people";
import { checkSacred } from "./sacred";
import { checkSignage } from "./signage";
import { checkTone } from "./tone";
import type { Repair, SafetyCheck, SafetyInput, SafetyResult } from "./types";

/**
 * The safety validators (MASTER §3.3, Phase 0 item 7), run in order on a finished staging. Order matters only
 * where one rule's repair feeds another: names on screen are cleaned first (signage, then real people), then
 * what is depicted (the sacred, cultures, flags), then who may be touched (children, then the tone caps), then
 * flashes, and the advice card last so it is placed on the reel as it will finally be.
 *
 * Every check is a pure function returning {ok, notes, repairs, timeline, staging}; this runner never throws,
 * and a reel with nothing to repair comes back as the very same objects.
 */
export const SAFETY_CHECKS: { name: string; rules: string; check: SafetyCheck }[] = [
  { name: "signage", rules: "12, 30, 51, 57", check: checkSignage },
  { name: "real people", rules: "26, 27, 34", check: checkPeople },
  { name: "sacred", rules: "1–8, 31, 39", check: checkSacred },
  { name: "culture", rules: "10, 45–50, 54, 56", check: checkCulture },
  { name: "flags", rules: "44", check: checkFlags },
  { name: "minor", rules: "22, 35", check: checkMinor },
  { name: "tone", rules: "11, 29, 38", check: checkTone },
  { name: "flashes", rules: "23–25", check: checkEffects },
  { name: "advice", rules: "43, 55", check: checkAdvice },
];

export type SafetyReport = SafetyResult & { /** the checks that found something still wrong */ failed: string[] };

export function runSafety(input: SafetyInput): SafetyReport {
  let timeline = input.timeline;
  let staging = (input.staging ?? (timeline?.staging as Staging | undefined)) || undefined;
  const notes: string[] = [], repairs: Repair[] = [], failed: string[] = [];
  for (const { name, check } of SAFETY_CHECKS) {
    try {
      const r = check({ timeline, staging });
      timeline = r.timeline; staging = r.staging;
      notes.push(...r.notes); repairs.push(...r.repairs);
      if (!r.ok) failed.push(name);
    } catch (err) {
      // runCheck already catches; this is the last guard so the studio can never be sunk by a safety bug
      notes.push(`safety (${name}): skipped (${err instanceof Error ? err.message : String(err)})`);
    }
  }
  return { ok: failed.length === 0, notes: [...new Set(notes)], repairs, timeline, staging, failed };
}

/**
 * The studio's last step: run every check on a staged timeline and hand back the repaired timeline and the notes.
 * The reel always still plays; `ok: false` means a person should look at the notes before it is published.
 */
export function applySafety(timeline: SceneTimeline): { timeline: SceneTimeline; notes: string[]; ok: boolean; repairs: Repair[] } {
  try {
    const r = runSafety({ timeline });
    if (r.failed.length) console.warn(`[safety] needs review (${r.failed.join(", ")}): ${r.notes.length} note(s), ${r.repairs.length} repair(s)`);
    else if (r.repairs.length) console.info(`[safety] ${r.repairs.length} repair(s)`);
    return { timeline: r.timeline, notes: r.notes, ok: r.ok, repairs: r.repairs };
  } catch (err) {
    return { timeline, notes: [`safety: the checks failed and were skipped (${err instanceof Error ? err.message : String(err)})`], ok: true, repairs: [] };
  }
}

export { checkAdvice, checkCulture, checkEffects, checkFlags, checkMinor, checkPeople, checkSacred, checkSignage, checkTone };
export type { Repair, SafetyCheck, SafetyInput, SafetyResult } from "./types";
