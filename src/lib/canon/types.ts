import type { Garment } from "../../remotion/stage/look";
import type { Look } from "../../remotion/stage/design";
import type { TonePreset } from "../../remotion/stage/types";

/**
 * Canon (A15, MASTER §6 item 26): characters, places and running jokes that stay the same from reel to reel, so a
 * page's series keeps its people recognisable. Three tiers:
 *  - folk: a public-folklore TYPE (a court wit, a tailorbird, a fish-loving ghost) drawn in OUR OWN design, composed
 *    from parameterised parts with a seed, never copied from any broadcast cartoon, film, channel or game;
 *  - page_mascot: a page's own recurring character (a narrator grandmother, a cheeky uncle);
 *  - series: the cast of one series document (a family across five episodes).
 * A record says what is LOCKED (the same in every reel: face, build, signature costume and prop, voice,
 * catchphrase), what is VARIABLE (a few approved outfits, moods, places) and its RULES (freshness exemptions, no
 * modern technology for folk figures, a tone ceiling).
 */

export const CANON_TIERS = ["folk", "page_mascot", "series"] as const;
export type CanonTier = (typeof CANON_TIERS)[number];
/** fields a record may lock; the freshness engine excludes exempt ones from "this looks like last week's reel" */
export const LOCK_FIELDS = ["face", "costume", "voice", "build", "height", "hair", "signature", "catchphrase", "walk", "dialect"] as const;
export type LockField = (typeof LOCK_FIELDS)[number];
export const CANON_KINDS = ["person", "ghost", "creature"] as const;
export type CanonKind = (typeof CANON_KINDS)[number];

/** words in both languages; either may be missing */
export type Text2 = { bn?: string; en?: string };

/** a creature canon's look, until the creature system (Phase 6) gives it a full recipe */
export type CreatureLook = { plan: "bird" | "q4" | "fish" | "snake"; size: number; body: string; accent?: string; says: string };

export type CanonVoice = { preset: string; effects?: string[]; timbre?: { pitchSt?: number; formant?: number; rate?: number } };

export type CanonCharacter = {
  id: string;
  name: Text2;
  tier: CanonTier;
  kind: CanonKind;
  /** the folk type it was composed from (folk.ts FOLK_TYPES id), if any */
  type?: string;
  /** the composition seed: the same seed and type always compose the same look */
  seed?: number;
  /** age in years (ageing a canon character keeps its locked fields, A7) */
  years?: number;
  minor?: boolean;
  /** the locked look of a person or a ghost (stage/design.ts Look) */
  look?: Look;
  creature?: CreatureLook;
  voice?: CanonVoice;
  catchphrase?: Text2;
  dialect?: string;
  walk?: string;
  /** the signature prop or costume piece, in words ("a brass paan box", "a red-white gamchha") */
  signature?: string;
  /** VARIABLE: up to five approved outfits (the face and build stay) */
  outfits?: { top: Garment; bottom?: Garment }[];
  moods?: string[];
  places?: string[];
  locked: LockField[];
  rules: { exemptFreshness: LockField[]; noModernTech?: boolean; toneMax?: TonePreset; gentle?: boolean };
  relations?: { id: string; as: string }[];
};

export type CanonPlace = { id: string; name: Text2; recipe?: string; era?: string; notes?: string };
export const JOKE_KINDS = ["catchphrase", "gag", "callback"] as const;
export type RunningJoke = { id: string; kind: (typeof JOKE_KINDS)[number]; text: Text2; who?: string };
export type Episode = { n: number; title?: string; reel?: string; summary?: string };

/** A series document: what a series keeps between its reels. Saved per user (store.ts). */
export type SeriesDoc = {
  v: 1;
  id: string;
  title: Text2;
  lang: "bn" | "en";
  /** the art style the series is drawn in (schema TemplateId), if fixed */
  style?: string;
  tone?: TonePreset;
  characters: CanonCharacter[];
  places: CanonPlace[];
  jokes: RunningJoke[];
  episodes: Episode[];
  createdAt: string;
  updatedAt: string;
};
