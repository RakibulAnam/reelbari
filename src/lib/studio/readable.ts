import { SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";

type Path = readonly PropertyKey[];
type Issue = { code: string; path: Path; origin?: string; maximum?: unknown; minimum?: unknown };
type Box = Record<PropertyKey, unknown>;

/**
 * The staged reel as the renderer will read it. Whatever the studio made that the schema would refuse is brought inside
 * it here (a list too long is cut, a number is brought to its limit, a text is shortened, anything else is left out), so
 * one over-rich piece can never stop a whole video. Returns the reel unchanged when it reads, null when nothing helps.
 */
export function readable(t: SceneTimeline): { timeline: SceneTimeline; mended: string[] } | null {
  const mended: string[] = [];
  let now = t;
  for (let round = 0; round < 6; round++) {
    const r = SceneTimelineSchema.safeParse(now);
    if (r.success) return { timeline: now, mended };
    if (now === t) now = structuredClone(t);
    // the last ones first, so that taking a member out of a list moves none of those still to be mended
    for (const x of [...(r.error.issues as unknown as Issue[])].reverse()) if (mend(now as unknown as Box, x)) mended.push(`${x.path.map(String).join(".")} (${x.code})`);
  }
  return SceneTimelineSchema.safeParse(now).success ? { timeline: now, mended } : null;
}

function mend(root: Box, x: Issue): boolean {
  if (!x.path.length) return false;
  let at: Box = root;
  for (const k of x.path.slice(0, -1)) { const next = at[k]; if (!next || typeof next !== "object") return false; at = next as Box; }
  const k = x.path[x.path.length - 1], v = at[k];
  if (x.code === "too_big" || x.code === "too_small") {
    const edge = Number(x.code === "too_big" ? x.maximum : x.minimum);
    if (typeof v === "number" && Number.isFinite(edge)) { at[k] = edge; return true; }
    if (x.code === "too_big" && (Array.isArray(v) || typeof v === "string")) { at[k] = v.slice(0, edge); return true; }
  }
  if (Array.isArray(at)) at.splice(Number(k), 1); else delete at[k];
  return true;
}
