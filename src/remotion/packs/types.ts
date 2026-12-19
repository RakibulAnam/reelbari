import type { ModernMood } from "../../lib/sound/moods2";
import type { MusicMood } from "../../lib/sound/music";
import type { CostumeRow } from "../character/look/costume";
import type { PartDef } from "../place/parts/kit";
import type { Recipe } from "../place/recipes";
import type { BasePalette, LayerName } from "../place/types";

/**
 * Era and region packs (MASTER items 35–36, §2.10, §3.1, §3.2; research 11 §1 and §9).
 *
 * A PACK is data, never a fixed scene: the nine columns of MASTER §3.1 (costume rows, places, props, palette and
 * grade, motions, music, ambience, title font, tone preset) plus the respect notes and the review status of §3.3.
 * Everything a pack holds is a PARAMETERISED part the existing systems already compose with seeds:
 *   - places are place-system recipes (grammars over art parts), so a garment floor in two reels is two floors;
 *   - costume rows are look-kit rows (lengths, cuts, colour ROLES), so one row dresses many different people;
 *   - props are variants of catalogue props (a builder, a tint, a label), so they vary by seed like any prop.
 * Installing a pack (install.ts) registers those records into the place, look and prop catalogues through their
 * public tables; nothing is drawn by the pack itself except the few new art parts it adds (parts.tsx).
 *
 * Names and designs are original: no channel's, film's, game's or real person's characters, logos or likenesses
 * (rule 36). Real rulers are generic (rules 26–27).
 */

/** Review state of a culture pack (MASTER §3.3 rules 49–50 "Community pack" status). */
export type ReviewStatus = "none" | "pending" | "reviewed" | "revoked";
export type PackReview = {
  /**
   * `none`     no named reviewer is required (a Bangla workplace, a European village, a generic future city);
   * `pending`  "reviewer sign-off pending": the pack WORKS, but MASTER requires a named cultural reviewer before
   *            the art is final (non-European world packs, rule 50; community-centred Bangla packs, rule 49);
   * `reviewed` a named reviewer signed it off on a date.
   */
  status: ReviewStatus;
  /** the named reviewer, once there is one (never invented) */
  reviewer?: string;
  date?: string;
  /** what the reviewer is asked to look at, in plain words */
  note: string;
};

/** A music hint: the procedural moods we already render plus the pack's colour in words (11 §6). */
export type MusicHint = {
  /** the nearest of the six classic moods (lib/sound/music.ts) */
  mood: MusicMood;
  /** a modern mood (lib/sound/moods2.ts) when the pack's present-day reels suit one */
  modern?: ModernMood;
  bpm: [number, number];
  /** the mode or scale in words ("Dorian", "maqam Hijaz", "raga Yaman"), for the music writer */
  scale: string;
  /** instruments as plain words; the procedural engine maps what it can, the rest is a brief for a human */
  instruments: string[];
  says: string;
};

/** The grade a pack's shots lean towards (11 §1.0 `base tint / shadow tint / overlay`). */
export type PackGrade = { tint: string; shadow: string; overlay: "none" | "grain" | "sepia" | "dust" | "haze" | "vhs" | "neon_bloom" | "mist" | "paper" };

/** A pack prop: a catalogue prop seen through the pack (a scroll is a letter builder with a rolled label and tint). */
export type PackProp = {
  id: string;
  name: { en: string; bn: string };
  /** words for it (English, Bangla, transliterations); matched like catalogue names */
  aka: string[];
  /** the catalogue prop it is built from (src/remotion/prop/catalog.ts id) */
  base: string;
  /** a fixed tint for its main part (otherwise the builder's seeded palette) */
  tint?: string;
  /** words painted on it where it has a text slot */
  text?: string;
  /** a default state in words ("lit", "open") */
  state?: string;
  says: string;
};

/** A costume row as a pack writes it: the look kit's row, plus the role words that pick it. */
export type PackCostume = CostumeRow & {
  /** words (English regex source, Bangla words) that make this row the one a role wears in this pack */
  roles?: { en?: string; bn?: string[] };
  /** an everyday row: ordinary people of the pack's place and time may wear it without a role word */
  everyday?: boolean;
};

export type PackKind = "bangla" | "world";

export type Pack = {
  id: string;
  kind: PackKind;
  name: { en: string; bn: string };
  /** the era key it belongs to (stage/eras.ts, kit/era.ts) and the years it spans */
  era: string;
  years: { from: number; to: number };
  priority: "P1" | "P2";
  /** the place system's culture for its recipes (`bd` draws Bangla signs, `global` plain words) */
  placeCulture: "bd" | "in_wb" | "global";
  /** the look kit's culture for its people (`bd`, `south_asia`, `europe`, `east_asia`, `arab`, `americas`, `global`) */
  lookCulture: string;
  /** words that name the pack in a script (English and Bangla) */
  words: string[];
  /** the pack's place recipes, registered into the place system */
  places: Recipe[];
  costumes: PackCostume[];
  props: PackProp[];
  /** five to eight swatches that say the pack at a glance, plus palette overrides its recipes use */
  palette: { swatches: string[]; pal?: Partial<Record<keyof BasePalette, string[]>> };
  grade: PackGrade;
  /** acting motions by name (11 §1 "Motions"); the motion library draws what it has, the rest are briefs */
  motions: string[];
  music: MusicHint;
  ambience: string[];
  /** title fonts by family name (OFL or Apache; verify each at download, MASTER §3.4) */
  font: { title: string[]; script?: string };
  /** the tone preset (MASTER §1.7.8): register and the most intensity the pack allows by default */
  tone: { preset: "gentle" | "comic" | "stylised" | "solemn" | "grave" | "heroic_solemn"; maxIntensity: number };
  /** plain-English respect rules for this pack (MASTER §3.3), enforced by the validators by rule number */
  respect: string[];
  /** MASTER rule numbers that apply */
  rules: number[];
  /** topics the safety pass treats as sensitive in this pack */
  sensitive?: string[];
  review: PackReview;
  /** era swaps inside the pack, in words (the post office's 1970s ledger becomes a 2020s token screen) */
  eraSwaps?: string[];
  says: string;
};

/** A slot a region overlay adds to a plan, run with the plan's own seed. */
export type OverlaySlot = {
  layer: LayerName;
  from: string[];
  n?: [number, number];
  p?: number;
  x?: [number, number];
  edges?: boolean;
  y?: number | [number, number];
  s?: [number, number];
  /** strip width (full-width parts) */
  w?: number;
  flip?: boolean;
  o?: Record<string, string | number | boolean>;
  /** only in outdoor plans (default true) */
  outdoorOnly?: boolean;
};

/** A region overlay (MASTER §3.2): data that bends any place towards a region and sets the people pool. */
export type RegionOverlay = {
  id: string;
  name: { en: string; bn: string };
  words: string[];
  /** far strips this region replaces generic far strips with (a treeline becomes tea hills in Sylhet) */
  far?: string[];
  /** parts it adds, by layer */
  add: OverlaySlot[];
  /** palette pulls: each key moves towards this colour by `k` (0..1) */
  tint?: Partial<Record<keyof BasePalette, string>>;
  tintK?: number;
  /** what the crowd and cast look like by default (archetype words the casting kit reads) */
  people: string[];
  /** a dialect hint for the voice system; dialect is never the joke (rule 9) */
  dialect?: string;
  respect: string[];
  review: PackReview;
  says: string;
};

/** Everything a pack adds that the art system needs: new art parts (registered once, shared by packs). */
export type PackParts = PartDef[];
