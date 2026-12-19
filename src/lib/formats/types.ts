import type { CamMoveKind } from "../../remotion/stage/camera2";
import type { Intensity, Register, TypeTrack } from "../../remotion/stage/types";
import type { TransitionKind as Transition } from "../../remotion/transitions/plan";
import type { MusicMood } from "../sound/music";

/**
 * What a FORMAT is (MASTER §2.5, 06 §6, AUDIT-3): the whole-video template a reel is made in. A chat story, a music
 * video and a recipe are different things to watch even with the same cast and place, because each has its own
 * rhythm (shot lengths, where the cuts fall), its own grammar (which shot sizes and moves, which transitions), its own
 * sound (narrator over a bed, a song the cuts follow, no music at all) and its own way of putting words on screen.
 *
 * A format record is data, never code: the Director reads its guidance, the planner reads its beats and pacing, the
 * validators read what it allows. Every format is drawn in our own style with our own invented UI (a chat app, a news
 * channel, a video feed that look like no real product), no real brands, no real people (rules 12, 26).
 */

export const FORMAT_IDS = [
  "story", "tutorial", "music_video", "asmr", "heist", "trailer", "explainer", "news_report",
  "documentary", "comedy_sketch", "horror_short", "motivational", "recipe", "kobita",
] as const;
export type FormatId = (typeof FORMAT_IDS)[number];
export const isFormatId = (v: unknown): v is FormatId => typeof v === "string" && (FORMAT_IDS as readonly string[]).includes(v);

/** words in both languages the reels are made in */
export type Words = { bn: string; en: string };

/** the shot sizes the stage knows (schema.ts SHOT_SIZES) */
export type ShotSize = "wide" | "medium" | "close" | "insert" | "ots";

/** how words are put on screen */
export const CAPTION_STYLES = [
  /** burned-in lines at the bottom, the spoken word lit as it is said */
  "subtitle",
  /** a lyric line that fills colour word by word on the beat */
  "karaoke",
  /** words that fly in one by one on the speech (the A-5 type track) */
  "kinetic",
  /** full-frame title cards between shots */
  "title_card",
  /** a numbered step strip at the top (how-to) */
  "step_strip",
  /** a name and role bar (news, documentary) */
  "lower_third",
  /** a strip of words crawling along the bottom (news) */
  "ticker",
  /** small, soft and slow, but always legible (ASMR) */
  "soft",
  /** one big centred line (quotes, a poem's last line) */
  "quote",
] as const;
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

/** the abilities (10-abilities.md A1..A19) and the edit and frame layer (MASTER §1.9 A-1..A-9) a format may use */
export const ABILITY_IDS = [
  "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13", "A14", "A15", "A16", "A17", "A18", "A19",
  "A-1", "A-2", "A-3", "A-4", "A-5", "A-6", "A-7", "A-8", "A-9",
] as const;
export type AbilityId = (typeof ABILITY_IDS)[number];
/** a plain name per ability, for prompts and the check script */
export const ABILITY_NAMES: Record<AbilityId, string> = {
  A1: "crowds that act", A2: "several occupants of one body or place", A3: "scenes inside screens, split screens", A4: "the voice system",
  A5: "text written in the world", A6: "water with depth", A7: "change inside a shot", A8: "interactions, grapples, combat",
  A9: "seats and footholds", A10: "journeys and travel", A11: "diagrams, infographics and maps", A12: "reflections and shadows",
  A13: "first-person hands", A14: "tone dials", A15: "recurring characters", A16: "follow-cam and smaller gaps", A17: "a set that moves",
  A18: "dance routines and performers", A19: "soft objects in hands",
  "A-1": "replays and shot links", "A-2": "one continuous take", "A-3": "a mounted camera", "A-4": "an era per panel",
  "A-5": "kinetic type", "A-6": "the frame as a stage", "A-7": "beat-locked speech (line.flow)", "A-8": "sign speech", "A-9": "gravity as a direction",
};

/** our own invented screen kits (no real app is copied): what a format may cut to */
export const FORMAT_SCREENS = [
  "chat_app", "video_feed", "news_channel", "plan_board", "countdown_clock", "recipe_card", "step_card",
  "title_card", "quote_card", "lyric_sheet", "diagram_board", "archive_frame", "map_board", "phone_camera",
] as const;
export type FormatScreen = (typeof FORMAT_SCREENS)[number];

/** where the cuts fall */
export type CutOn = "line" | "beat" | "step" | "breath" | "action";

/** one slot of the format's beat structure, filled by the Director */
export type BeatSlot = {
  /** the slot's job (hook, setup, verse, step ...) */
  role: string;
  /** share of the reel's length (the slots of a format add to 1) */
  share: number;
  label: Words;
  /** preferred shot sizes, camera moves and the way in, first is the default */
  sizes: ShotSize[];
  moves: CamMoveKind[];
  transitionIn: Transition;
  /** a screen kit this slot usually cuts to */
  screen?: FormatScreen;
  /** a panel layout this slot usually uses (A-4) */
  panels?: "split_v" | "split_h" | "grid3" | "pip";
  /** the slot may be repeated (steps, verses, crew members) */
  repeat?: boolean;
  /** the slot may be left out of a short reel */
  optional?: boolean;
};

export type FormatSound = {
  /** "song": a song form the edit follows (music.ts); a mood: a bed under speech; "none": no music at all */
  music: MusicMood | "song" | "none";
  /** the mood of the song or bed when the reel's tone names none */
  mood?: MusicMood;
  /** mixer mode of the contract (SoundPlan.mix): foley_first puts the small sounds in front */
  mix: "normal" | "foley_first";
  /** who speaks: a narrator, the cast, an anchor, a reciter, a whisper, or nobody */
  voice: "narrator" | "dialogue" | "anchor" | "reciter" | "whisper" | "lyrics" | "none";
  /** sting kinds the format uses (sound kit STING_KINDS and plain words) */
  stings: string[];
  /** the small sounds the format leans on */
  foley: string[];
};

export type FormatPacing = {
  /** typical shot length, seconds */
  avgShot: [number, number];
  /** the hook lands in the first this many seconds */
  hookSec: number;
  /** longest a shot may hold without a change of size, angle or move */
  maxHoldSec: number;
  /** reel length: shortest, best, longest (seconds) */
  reelSec: [number, number, number];
  cutOn: CutOn;
};

export type FormatCaptions = {
  style: CaptionStyle;
  /** extra styles used in places (title cards in a trailer, a lower third in a documentary) */
  also: CaptionStyle[];
  position: "lower" | "center" | "top";
  font: "hind" | "anek" | "baloo";
  /** the kinetic type track the format writes by default (A-5), if any */
  type?: Pick<TypeTrack, "unit" | "layout" | "entrance" | "exit"> & { emphasis?: TypeTrack["emphasis"] };
};

export type FormatRecord = {
  id: FormatId;
  name: Words;
  /** one line: what a viewer gets */
  logline: Words;
  /** MASTER priority of the format itself */
  pri: "P0" | "P1";
  grammar: {
    sizes: ShotSize[];
    moves: CamMoveKind[];
    transitions: Transition[];
    /** points of view the format uses (06 §2): third, fp, phone, vlog, cctv, found, memory ... */
    povs: string[];
    /** what the format never does, said plainly for the Director */
    avoid: string[];
  };
  pacing: FormatPacing;
  sound: FormatSound;
  captions: FormatCaptions;
  /** abilities the format may use; `core` are the ones that make it the format */
  abilities: { core: AbilityId[]; allowed: AbilityId[] };
  screens: FormatScreen[];
  tone: { register: Register; intensityMax: Intensity; horror?: boolean };
  beats: BeatSlot[];
  /** safety and respect rules (MASTER §3.3) the format must watch, by number, with a plain reminder */
  rules: { n: number | string; say: string }[];
  /** the Director's brief for the format, in both languages */
  guide: Words;
  /** words in an idea that point at this format, with a weight (formatFor reads them) */
  cues: { en: [RegExp, number][]; bn: [RegExp, number][] };
};
