import type { SceneTimeline } from "../../remotion/schema";
import type { SeriesDoc, Text2 } from "./types";

/**
 * Which of a user's series a reel belongs to, if any (A15): the series whose characters this script's cast uses, by
 * id or by name (English or Bangla). Most matches wins; a tie goes to the most recently updated (the list comes
 * newest first). No match, no series: a reel never borrows a canon it did not name. Pure; never throws.
 */
export function pickSeries(list: readonly SeriesDoc[] | null | undefined, t: Pick<SceneTimeline, "characters"> | null | undefined): SeriesDoc | null {
  try {
    const cast = (t?.characters ?? []).map((c) => ({ id: c.id.toLowerCase(), name: (c.name ?? "").trim().toLowerCase() }));
    if (!cast.length || !Array.isArray(list)) return null;
    const names = (n: Text2 | undefined) => (n && typeof n === "object" ? Object.values(n) : typeof n === "string" ? [n] : []).filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase()).filter(Boolean);
    let best: SeriesDoc | null = null, most = 0;
    for (const s of list) {
      const hits = cast.filter((c) => (s.characters ?? []).some((k: SeriesDoc["characters"][number]) => k.id === c.id || (!!c.name && names(k.name).includes(c.name)))).length;
      if (hits > most) { most = hits; best = s; }
    }
    return best;
  } catch { return null; }
}
