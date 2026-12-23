/**
 * A reel and its versions.
 *
 * The credit is charged when the video is GENERATED (that is when the money is spent: script, cast, sets,
 * direction, voices). The user may then ask for changes in their own words, twice: each request makes a new
 * version. All versions (at most three) can be watched and downloaded. The user says which one to keep; 24 hours
 * after the newest version was made, the others are deleted (if they chose none, the newest is kept). A number is
 * never given twice: videos are found by it, and the two changes do not start over when versions are deleted.
 */
export const MAX_VERSIONS = 3, MAX_REGENERATIONS = MAX_VERSIONS - 1, KEEP_HOURS = 24;

export type ReelVersion = {
  n: number;
  timeline: unknown;
  /** what the user asked to change to get this version (null for the first) */
  feedback: string | null;
  /** what was made again: "script" (lines changed), "direction", "look", or "all" */
  scope?: string;
  created_at: string;
  /** the job that made it: one that starts again after a restart does not make a second version */
  job?: string;
  /** its finished render, once downloaded */
  render_id?: string | null;
};
export type ReelCharge = { type: "credit" | "trial"; at: string };
export type Versioned = { versions?: ReelVersion[]; keep?: number | null; charge?: ReelCharge | null; /** how many versions were ever made, the deleted ones too */ versions_made?: number };

/** How many versions this reel has ever had: the next one gets the number after it. */
export const versionsMade = (v: Versioned) => Math.max(1, v.versions_made ?? 0, ...(v.versions ?? []).map((x) => x.n));

/** The timeline a video of version `n` is made from; null when that version was deleted (never another one's). */
export function timelineOf(p: { timeline: unknown; versions?: Pick<ReelVersion, "n" | "timeline">[] | null }, n: number | null | undefined): unknown {
  if (n == null || !p.versions?.length) return p.timeline;
  return p.versions.find((v) => v.n === n)?.timeline ?? null;
}
export const VERSION_GONE = "That version is no longer here.";
export const NOT_MADE = "This is still a script. Make the reel first.";
export const REEL_BUSY = "This reel is being made right now. Delete it when it is finished.";

/** when the versions that are not kept will be deleted (ISO), or null while there is only one */
export function deleteAt(v: Versioned): string | null {
  const list = v.versions ?? [];
  if (list.length < 2) return null;
  const newest = Math.max(...list.map((x) => Date.parse(x.created_at)));
  return new Date(newest + KEEP_HOURS * 3600_000).toISOString();
}

/** After the deadline only the kept version remains. Returns what to keep and what was dropped (to delete files). */
export function settle<T extends Versioned>(v: T, now = Date.now()): { next: T; dropped: ReelVersion[] } {
  const list = v.versions ?? [], at = deleteAt(v);
  if (!at || Date.parse(at) > now) return { next: v, dropped: [] };
  const keepN = list.some((x) => x.n === v.keep) ? v.keep! : Math.max(...list.map((x) => x.n));
  return { next: { ...v, versions: list.filter((x) => x.n === keepN), keep: keepN, versions_made: versionsMade(v) }, dropped: list.filter((x) => x.n !== keepN) };
}

/** what the page shows: no timelines, just the facts about each version */
export function versionsView(v: Versioned) {
  const list = v.versions ?? [];
  return {
    versions: list.map((x) => ({ n: x.n, feedback: x.feedback, scope: x.scope ?? null, created_at: x.created_at, render_id: x.render_id ?? null })),
    keep: v.keep ?? null,
    regenerationsLeft: Math.max(0, MAX_VERSIONS - versionsMade(v)),
    deleteAt: deleteAt(v),
    paid: !!v.charge,
    chargeType: v.charge?.type ?? null,
  };
}
export type VersionsView = ReturnType<typeof versionsView>;
