import type { Recipe } from "../recipe";
import { acting, bodyOf } from "./styles/figure/late";
import { figureAt, poseNow } from "./styles/figure";

/** Somebody's back for the near layer of a set-up over their shoulder: the outlines of the very body, head at (0, 0), its radius 1. The hair and the ears make it them. */
export function backOf(r: Recipe, sec: number): { d: string[] } | null {
  try {
    const px = 700, f = figureAt(poseNow(r, px / bodyOf(r).H, { ...acting("idle", "stand"), seen: { yaw: 142, pitch: 0.01 } } as never, { sec: Math.floor(sec * 4) / 4 })), h = f.head, at = (x: number, y: number) => `${((x - h.x) / h.r).toFixed(3)} ${((y - h.y) / h.r).toFixed(3)}`;
    return { d: f.groups.filter((g) => !/^leg|^skirt/.test(g.name)).map((g) => g.line.map((l) => `M${l.map(([x, y]) => at(x, y)).join("L")}Z`).join("")) };
  } catch { return null; }
}
