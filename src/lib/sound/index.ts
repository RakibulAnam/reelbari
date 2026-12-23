/**
 * The sound kit (MASTER item 11, §1.7.10, §2.7; 07 §6; 12 §3). Pure modules, safe anywhere on the server:
 *  - dsp.ts      filters, noise, loudness (BS.1770), reverb, WAV in and out
 *  - voices.ts   synthesis models (tone, noise burst, pluck, bell, FM, membrane, flute, pad)
 *  - sfx.ts      the procedural SFX library (impacts by strength, footsteps by surface, doors, tea, phones, comic, stings)
 *  - textures.ts / beds.ts   ambience layers and loopable beds per place and time of day
 *  - music.ts    six moods on a song form (intro, A, B, outro) with markers for the edit
 *  - styles/     what each art style adds: a mood, effects, and what it plays instead of a common sound. The effects are
 *                merged into SFX (sfx.ts), the moods into MOODS here; plan.ts uses them for new reels (gen 2) only
 *  - recorded.ts the recorded tier: manifest, licence receipts, resolve-with-fallback, catalogue records
 *  - plan.ts     a reel's mix plan; render.ts one ref to samples; files.ts write a mix's files to a folder
 * bank.ts (server-only: Supabase / demo storage) is imported directly, not from here, so scripts can use this index.
 * The older AI-designed cue synthesiser (synth.ts, store.ts) is separate and unchanged.
 */
import { MOODS as COMMON_MOODS, type MoodDef } from "./music";
import { STYLE_SOUNDS } from "./styles";

export * from "./dsp";
export { SFX, SFX_IDS, SURFACES, STING_KINDS, isCommonSfx, isSfx, renderSfx, sfxPeakDb, type SfxDef, type SfxOpts, type Surface } from "./sfx";
export { TEXTURES, isTexture, texture, type TextureId } from "./textures";
export { BEDS, BED_IDS, BED_LUFS, BED_SECONDS, bedFor, bedTime, isBed, renderBed, type BedDef, type BedId, type BedTime } from "./beds";
export { MUSIC_LUFS, MUSIC_MOODS, SECTION_KINDS, isMood, renderMusic, sectionAt, snapToMarker, songForm, type MoodDef, type MusicMood, type Section, type SectionKind, type SongForm } from "./music";
export * from "./recorded";
export { STYLE_SOUNDS, styleMood, styleSound, styleSoundProblems, type OwnMood, type StyleSound } from "./styles";
/** the six common moods and the styles' own, by id */
export const MOODS: Record<string, MoodDef> = { ...Object.fromEntries(Object.values(STYLE_SOUNDS).flatMap((s) => (s.mood ? [[s.mood.id, s.mood.def]] : []))), ...COMMON_MOODS };
export { musicFor, ownSounds, planReelSound, speechSpans, type PlanOpts } from "./plan";
export { renderRef, type Rendered } from "./render";
export { fillMix, loadManifestFile, writeMixFiles, type BankOpts } from "./files";
export { MODERN_MOODS, MOODS2, NEAREST_OLD, asSongForm, isModernMood, modernMoodOf, renderMusic2, songForm2, type ModernMood, type SongForm2 } from "./moods2";
