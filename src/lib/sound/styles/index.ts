import type { TemplateId } from "../../../remotion/schema";
import type { MoodDef } from "../music";
import type { SfxDef } from "../sfx";
import { sound as clay } from "./clay";
import { sound as halftoneComic } from "./halftoneComic";
import { sound as lightShadow } from "./lightShadow";
import { sound as nakshiKantha } from "./nakshiKantha";
import { sound as notebookDoodle } from "./notebookDoodle";
import { sound as retro3d } from "./retro3d";
import { sound as rubberHose } from "./rubberHose";
import type { StyleSound } from "./types";

export type { StyleSound } from "./types";
export type OwnMood = { id: string; def: MoodDef };
type All = Readonly<Record<string, StyleSound>>;

/** every style's own sounds, one file each */
export const STYLE_SOUNDS: Record<TemplateId, StyleSound> = { clay, lightShadow, nakshiKantha, rubberHose, halftoneComic, retro3d, notebookDoodle };

export const styleSound = (template: unknown, from: All = STYLE_SOUNDS): StyleSound | undefined => (typeof template === "string" && Object.hasOwn(from, template) ? from[template] : undefined);
/** a style's mood by its id, whichever style has it */
export const styleMood = (id: unknown, from: All = STYLE_SOUNDS): OwnMood | undefined => Object.values(from).find((s) => s.mood && s.mood.id === id)?.mood;
/** all the styles' effects. A common id is never overwritten (an old reel plays it); of two alike the first counts */
export function styleSfx(common: (id: string) => boolean, from: All = STYLE_SOUNDS): Record<string, SfxDef> {
  const out: Record<string, SfxDef> = {};
  for (const s of Object.values(from)) for (const d of s.sfx) if (!common(d.id) && !Object.hasOwn(out, d.id)) out[d.id] = d;
  return out;
}

const ID = /^[a-z][a-z0-9_]{1,39}$/, GRID = /^[xo.]{16}$/;
/** What is wrong with the styles' sounds, in words, for the checks. `common`: the effects and moods everybody has. */
export function styleSoundProblems(common: { sfx: (id: string) => boolean; mood: (id: string) => boolean }, from: All = STYLE_SOUNDS): string[] {
  const out: string[] = [], owner = new Map<string, string>();
  const effects = new Set(Object.values(from).flatMap((s) => s.sfx.map((d) => d.id)));
  for (const [style, s] of Object.entries(from)) {
    const take = (id: string, taken: boolean) => {
      if (!ID.test(id) || id === "none") out.push(`${style}/${id}: not a usable id`);
      if (taken || owner.has(id)) out.push(`${style}/${id}: ${taken ? "a common sound" : owner.get(id)} has the same id`);
      owner.set(id, style);
    };
    s.sfx.forEach((d) => take(d.id, common.sfx(d.id)));
    const moodOk = (id: string) => common.mood(id) || id === s.mood?.id;
    if (s.mood) {
      const { id, def: d } = s.mood;
      take(id, common.mood(id));
      if (id.length > 24) out.push(`${style}/${id}: longer than the 24 characters a staging keeps`);
      if (d.scale.length !== 7 || !d.A.length || !d.B.length || !(d.bpm >= 40 && d.bpm <= 200)) out.push(`${style}/${id}: needs a scale of 7 notes, chords for A and B, and 40 to 200 bpm`);
      for (const g of [d.kick, d.snare, d.hat, d.bassSteps, d.comp, d.leadSteps, ...(d.tabla ? [d.tabla] : [])]) if (!GRID.test(g)) out.push(`${style}/${id}: "${g}" is not 16 steps of x, o and .`);
    }
    if (s.default !== undefined && s.default !== "none" && !moodOk(s.default)) out.push(`${style}: no mood is called ${s.default}`);
    for (const [k, v] of Object.entries(s.replace ?? {})) {
      const music = k.startsWith("music:");
      if (music ? !common.mood(k.slice(6)) : !common.sfx(k.split(":")[0])) out.push(`${style}: it replaces ${k}, which nobody plays`);
      if (v !== "none" && !(music ? moodOk(v ?? "") : common.sfx(v ?? "") || effects.has(v ?? ""))) out.push(`${style}: ${k} becomes ${v}, which does not exist`);
    }
  }
  return out;
}
