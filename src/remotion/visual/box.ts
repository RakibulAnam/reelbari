import type { SceneTimeline, Visual } from "../schema";

/**
 * How large an explainer's board is. With people in the scene it is as high as its rows need and hangs at the top; the camera
 * (stage/lensframe.ts) puts whoever is there below it. With nobody there it is the picture.
 */
export type BoardBox = { x: number; y: number; w: number; h: number };
/** a row of steps, and what stands round them */
const ROW = 122, MOST = 700, FULL = 960;
export function boardBox(v: Visual, people: boolean): BoardBox {
  const rows = Math.min(5, v.items.filter((it) => it.label).length), round = (v.title ? 120 : 0) + (v.source ? 70 : 0) + 60, words = v.kind === "text" || (v.kind !== "process" && !!v.items.length && v.items.every((it) => !it.value) && !(v.points ?? []).some((p) => !!p) && /^(?:bars|rank|line|donut|pictogram)$/.test(v.kind));
  const need = v.kind === "process" ? round + 40 + Math.max(1, rows) * ROW : words ? 330 + (v.source ? 40 : 0) : people ? MOST : FULL, h = Math.min(people ? MOST + 40 : FULL, need);
  return { x: 60, y: people ? 130 : 260, w: 960, h };
}
/** somebody is on the stage of this scene: what the script calls its cast may be empty where the story put them there */
export const peopled = (t: SceneTimeline, i: number): boolean => (t.scenes[i]?.cast.length ?? 0) > 0 || Object.values((t.staging?.shots[i] as { actors?: Record<string, { at?: string }[]> } | undefined)?.actors ?? {}).some((l) => l.some((k) => !!k.at && !/^off/.test(k.at)));
