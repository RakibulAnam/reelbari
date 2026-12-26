import type { SceneTimeline } from "../schema";
import type { Quality } from "./quality";
import type { ShotFrame } from "./shotframe";
import type { artStyle } from "./styles/registry";

/* (apart from the words: the check of a finished film asks for pages on the server, where no component with hooks may be) */
type Style = ReturnType<typeof artStyle>;
/** What everything flat goes by: a planned set-up has all of it in picture px already (lensframe.ts), each point at the depth of its owner; the old crop as it is. */
export const flatOf = (q: ShotFrame): ShotFrame => (q.lens ? { ...q, ...(q.lens.pic as Pick<ShotFrame, "pl" | "faces" | "faceOf" | "toScreen" | "camActors">), v: { ...q.v, ...q.lens.pic.v }, still: q.lens.pic.still, crown: q.lens.pic.crown } : q);
/** the style's own page of this frame. A page that knows nothing of planned cameras (it takes three arguments) is not asked over one: it would put its own framing in the place of the planned one */
export function pageAt(style: Style, q: ShotFrame, dur: number, fps: number, own: unknown, level: Quality, look?: (f: number) => ShotFrame) {
  if (!style.page || (q.lens && style.page.at.length < 4)) return null; return style.page.at(q, dur, fps, own === undefined && !q.lens ? undefined : { cam: q.solved, own: own ?? null, q: level, ...(look ? { look } : {}) });
}
/** what the shot says to this style alone (shot.own), read by the style */
export const ownOf = (t: SceneTimeline, style: Style, shot: { own?: Partial<Record<string, unknown>> }): unknown => { try { return style.readOwn?.(shot.own?.[t.template]) ?? null; } catch { return null; } };
