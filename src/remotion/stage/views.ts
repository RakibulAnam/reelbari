import type { ActorKey, CamKey } from "./types";

/**
 * Views (A2, A3, A12): one shot can be seen through more than one camera: the main picture, a CCTV feed, a phone
 * screen, a mirror, a replay. An actor may be seen only in some of them (`visibleIn`: a ghost that shows only in
 * the mirror) and look different in others (`lookIn`: in the mirror it is a shadow). The player resolves this for
 * the main camera now; feeds and mirrors pass their own view name through the same functions when they land, so
 * no renderer ever needs a special case per view.
 */

/** the main camera's picture; "eye" is the older name for it */
export const MAIN_VIEW = "main";
const isMain = (v: string) => v === "main" || v === "eye";

/** the view a camera key films */
export function viewOf(cam: Pick<CamKey, "view"> | null | undefined): string {
  return typeof cam?.view === "string" && cam.view ? cam.view : MAIN_VIEW;
}

/** Is an actor with this `visibleIn` seen in `view`? No list means everywhere; an empty list means nowhere. */
export function seenIn(visibleIn: readonly string[] | undefined | null, view: string): boolean {
  if (!Array.isArray(visibleIn)) return true;
  return visibleIn.some((v) => v === view || (isMain(v) && isMain(view)));
}

/** The variant an actor is drawn as in `view` (undefined: as themself). */
export function lookFor(lookIn: Record<string, string> | undefined | null, view: string): string | undefined {
  if (!lookIn || typeof lookIn !== "object") return undefined;
  const v = lookIn[view] ?? (isMain(view) ? lookIn.main ?? lookIn.eye : undefined);
  return typeof v === "string" && v ? v : undefined;
}

export type ViewState = {
  /** drawn in this view at all */
  visible: boolean;
  /** drawn as this variant (a shadow, a double, only eyes) */
  variant?: string;
  /** somebody else moves this body (possession) */
  controlledBy?: string;
  ghostShow?: ActorKey["ghostShow"];
};

/**
 * An actor's view state at global frame g, from every key up to it: like a mood, each view field holds from the
 * key that sets it until another key changes it. Keys must carry their frame `f` and be sorted by it.
 */
export function viewStateAt(keys: readonly (ActorKey & { f: number })[], g: number, view: string): ViewState {
  let visibleIn: string[] | undefined, lookIn: Record<string, string> | undefined, controlledBy: string | null | undefined, ghostShow: ActorKey["ghostShow"];
  for (const k of keys) {
    if (k.f > g) break;
    if (k.visibleIn !== undefined) visibleIn = Array.isArray(k.visibleIn) ? k.visibleIn : undefined;
    if (k.lookIn !== undefined) lookIn = k.lookIn && typeof k.lookIn === "object" ? k.lookIn : undefined;
    if (k.controlledBy !== undefined) controlledBy = k.controlledBy;
    if (k.ghostShow !== undefined) ghostShow = k.ghostShow;
  }
  const variant = lookFor(lookIn, view) ?? (ghostShow && ghostShow !== "none" ? ghostShow : undefined);
  return { visible: seenIn(visibleIn, view), ...(variant ? { variant } : {}), ...(controlledBy ? { controlledBy } : {}), ...(ghostShow ? { ghostShow } : {}) };
}
