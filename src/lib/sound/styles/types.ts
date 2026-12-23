import type { MoodDef } from "../music";
import type { SfxDef } from "../sfx";

/**
 * What a style brings to the sound of its new reels (gen 2; an old reel never hears any of it).
 *
 * Example:
 *   { mood: { id: "smallband", def: { bpm: 100, ... } },
 *     sfx: [{ id: "clay_pat", name: { en: "clay pat" }, family: "body", tags: ["clay"], says: "a soft pat", render: (o, r) => ... }],
 *     replace: { "music:comic": "smallband", step: "clay_pat", "sting:boing": "none" } }
 *
 * A style file imports its voices from ../voices, ../textures and ../dsp, never anything but types from ../sfx or
 * ../music: those two read the style files themselves.
 */
export type StyleSound = {
  /** the style's own music. Its scale has seven notes; the id has at most 24 characters, a-z, 0-9 and _ */
  mood?: { id: string; def: MoodDef };
  /** the music of a reel whose staging names none, instead of the one its tone would choose; own or common */
  default?: string;
  /** effects of its own; an id no other effect has (start it with the style's name) */
  sfx: readonly SfxDef[];
  /**
   * common sound → what this style plays for it: an effect ("whoosh"), one variant of it ("step:wood", which wins over
   * "step"), or a mood ("music:comic"). "none", or an id nobody has, is silence.
   */
  replace?: Partial<Record<string, string>>;
};
