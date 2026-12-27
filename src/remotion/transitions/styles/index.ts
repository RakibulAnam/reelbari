import type { TemplateId } from "../../schema";
import { joins as clay } from "./clay";
import { joins as halftoneComic } from "./halftoneComic";
import { joins as lightShadow } from "./lightShadow";
import { joins as nakshiKantha } from "./nakshiKantha";
import { joins as notebookDoodle } from "./notebookDoodle";
import { joins as retro3d } from "./retro3d";
import { joins as rubberHose } from "./rubberHose";
import type { JoinDef } from "./types";

export type { JoinDef } from "./types";
/** every style's own joins, one file each */
export const JOINS: Record<TemplateId, readonly JoinDef[]> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle, toon: [] };

/** Finds a join by its id, in one style or (no style given) in all of them. Undefined: nobody has it, so it is a hard cut. */
export function findJoin(id: string, style?: string, from: Readonly<Record<string, readonly JoinDef[]>> = JOINS): { style: string; def: JoinDef } | undefined {
  for (const s of style === undefined ? Object.keys(from) : Object.hasOwn(from, style) ? [style] : []) {
    const def = from[s].find((j) => j.id === id);
    if (def) return { style: s, def };
  }
  return undefined;
}

/** What is wrong with the joins, in words, for the checks (nothing at render time depends on it). */
export function joinProblems(from: Readonly<Record<string, readonly JoinDef[]>> = JOINS, isSound?: (id: string) => boolean): string[] {
  const out: string[] = [], owner = new Map<string, string>();
  for (const [style, list] of Object.entries(from)) for (const j of list) {
    const at = `${style}/${j.id}`;
    if (j.id === "hard" || !/^[a-z][\w-]{1,39}$/i.test(j.id)) out.push(`${at}: not a usable id`);
    if (owner.has(j.id)) out.push(`${at}: ${owner.get(j.id)} has the same id`);
    owner.set(j.id, style);
    if (j.frames.length !== 2 || !j.frames.every((n) => Number.isFinite(n) && n >= 0 && n <= 60) || j.frames[0] + j.frames[1] < 1) out.push(`${at}: frames must be two numbers from 0 to 60, not both 0`);
    if (j.overlap && !(j.frames[1] > 0)) out.push(`${at}: it holds the old picture over a coming half of no frames`);
    if (j.color !== undefined && !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(j.color)) out.push(`${at}: colour ${j.color}`);
    if (j.sound !== undefined && isSound && !isSound(j.sound)) out.push(`${at}: no sound is called ${j.sound}`);
  }
  return out;
}
