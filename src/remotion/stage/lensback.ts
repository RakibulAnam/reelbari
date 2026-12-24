import type { Recipe } from "../recipe";
import { acting, bodyOf } from "./styles/figure/late";
import { figureAt, poseNow } from "./styles/figure";

/** a back before the lens: outlines in paint order, each with the colour it has in the light. `f`: only a colour, no line round it */
export type Back = { d: string; c?: string }[];
/** Somebody's back for the near layer of a set-up over their shoulder: the very body, head at (0, 0), its radius 1. Their hair, ears and clothes make it them. */
export function backOf(r: Recipe, sec: number): { d: Back } | null {
  try {
    const px = 700, f = figureAt(poseNow(r, px / bodyOf(r).H, { ...acting("idle", "stand"), seen: { yaw: 142, pitch: 0.01 } } as never, { sec: Math.floor(sec * 4) / 4 })), h = f.head, at = (x: number, y: number) => `${((x - h.x) / h.r).toFixed(3)} ${((y - h.y) / h.r).toFixed(3)}`;
    const line = (l: readonly (readonly (readonly [number, number])[])[]) => l.map((q) => `M${q.map(([x, y]) => at(x, y)).join("L")}Z`).join("");
    return { d: f.groups.filter((g) => !/^leg|^skirt|^held/.test(g.name)).flatMap((g) => [{ d: line(g.line as never) }, ...g.regions.filter((q) => !q.mark && q.line.length).map((q) => ({ d: line(q.line as never), c: q.color }))]) };
  } catch { return null; }
}
