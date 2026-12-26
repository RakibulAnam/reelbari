import type { SetPlan } from "./catalog";
import type { Held, Mood, PoseName } from "./rig";
import type { CamView } from "./cam";
import type { Moment } from "../../lib/looks/direction/types";
import type { TemplateId } from "../schema";
import type { WorldBlock } from "../world/types";

/**
 * The staging of a video: the contract between whoever directs (the AI, or a person) and the stage engine.
 * A direction never draws anything. It says what each place is built from (catalog.ts), and for every scene
 * where each actor is, what pose they take, what they hold, what the set does, and how the camera frames it.
 * The engine owns the drawing, the proportions, the lighting and the motion, so those cannot go wrong.
 */
export type Light = { kind: "poly"; d: string; strength: number; color: string } | { kind: "spot"; x: number; y: number; r: number; strength: number; color: string };

/** All times `t` are 0..1 within the scene. */
/** a mark that pops up by somebody's head, the way comics show a feeling */
export const EMOTES = ["sweat", "anger", "question", "surprise", "love", "sleep", "music", "sparkle", "idea"] as const;
export type Emote = (typeof EMOTES)[number];
/** `hold` is one of the rig's own items, or the id of a designed thing (the fish, the marksheet): it is carried in the hand */
export type ActorKey = { t: number; at?: string; pose?: PoseName; mood?: Mood; /** with a mood: the feeling itself, finer than it (recipe/feel.ts), and how much of it shows, 0..1 (somebody who only looks on shows less) */ feel?: string; felt?: number; face?: 1 | -1; hold?: Held | string; look?: [number, number]; walk?: boolean; emote?: Emote | null } & ActorKeyV2;
/** angle (3D): eye level, low (looking up, for drama), high (looking down), side (a profile two-shot) */
export type CamKey = { t: number; size: "wide" | "medium" | "close" | "two" | "insert"; on?: string; cut?: boolean; push?: number; angle?: "eye" | "low" | "high" | "side" } & CamKeyV2;
/** something a piece does: a door opens (0..1) or is knocked on, a clock is set or runs to a value, a TV turns on */
export type SetKey = { t: number; piece: string; open?: number; knock?: number; value?: number; on?: number; /** which side of it is seen: a sheet turned over, a door from the side with no handle */ side?: number; over?: number; /** what is true of it from here on: torn, broken, wet, empty (prop/after.ts) */ after?: string };
/**
 * Something that HAPPENS, so a story is shown and not only said. The engine plays each one out physically:
 * the doer winds up and strikes on `t`, the object travels on an arc, the target reacts.
 *  - kick / throw: `who` sends `thing` (a designed object: a ball, a shoe, a paper plane) to `to`.
 *  - give: `who` hands `thing` to another person (`to`), who then holds it.
 *  - drop: `who` lets `thing` fall to the ground where they stand.
 *  - hit: `who` strikes `to` (a person or a piece) with a hand or with what they hold; no flying object.
 *  - fall: the piece or object `to` topples by itself (a stack of cans, a vase, a chair).
 * `to` is a person's id, a set piece's id, or "off" (it flies out of the picture). `result` says how it ends:
 * hit (it lands; the target is knocked: a piece topples or scatters, a person staggers), miss (it sails past and
 * out), catch (a person catches and holds it). `count` (1 to 5) is how many of a stacked target go down.
 */
export const ACTION_KINDS = ["kick", "throw", "give", "drop", "hit", "fall", "lift"] as const;
// lift: the piece or thing `to` rises off the ground and flies up and out of the top of the picture (a rickshaw
// takes off, a broom, a balloon), from `t` to the end of the scene, with everybody who sits or stands on one of
// its spots going up with it. A person with `who` and no `to` lifts by themself (they float or fly up).

/**
 * A visual effect: light, energy, smoke, steam or fire for a moment, drawn over the picture by the engine and
 * anchored to who or what it comes from and goes to. `from` / `to` are a person's id, a set piece's id or a
 * designed thing's id (or "sky" for above the picture). `d` is how long it lasts, as a share of the scene.
 *  - bolt: a crackling streak from `from` to `to` (a spell, a zap)     - beam: a steady ray from `from` to `to`
 *  - sparks: a shower of sparks around `from`                        - burst: a ring of light and sparks bursting at `from`
 *  - smoke: a puff or cloud of smoke at `from`                       - steam: a jet of steam rising from `from`
 *  - glow: `from` glows (a wand, a phone, runes on wheels)           - shield: a glowing dome in front of `from`
 *  - trail: a trail of sparks following `from` as it moves           - lightning: a lightning flash across the sky
 *  - fire: flames at `from`                                          - flash: the whole picture flashes `color`
 *  - runes: glowing letters swirl around `from`                      - stars: little stars circle `from` (dizzy)
 */
export const VFX_KINDS = ["bolt", "beam", "sparks", "burst", "smoke", "steam", "glow", "shield", "trail", "lightning", "fire", "flash", "runes", "stars"] as const;
export type VfxKind = (typeof VFX_KINDS)[number];
export type Vfx = { t: number; d?: number; kind: VfxKind; from?: string; to?: string; color?: string };
/** the weather of a scene, drawn over the whole picture: falling rain or snow, drifting fog, dust or leaves */
export const WEATHERS = ["rain", "storm", "snow", "fog", "wind", "dust", "leaves", "overcast"] as const;
export type Weather = (typeof WEATHERS)[number];
export type ActionKind = (typeof ACTION_KINDS)[number];
export type Action = { t: number; kind: ActionKind; who?: string; thing?: string; to?: string; result?: "hit" | "miss" | "catch"; count?: number; /** where a blow lands (absent: the chest) */ part?: "head" | "chest" | "belly" | "leg" };
export type Shot = {
  /** what happens in this scene, in order */
  actions?: Action[];
  /** which of the staging's sets this scene plays in */
  set?: number;
  cam: CamKey[];
  actors?: Record<string, ActorKey[]>;
  setKeys?: SetKey[];
  /** who says this scene's line (null = the narrator) */
  say?: string | null;
  /** a sound written on screen ("ঠক ঠক!") at a piece */
  fx?: { t: number; text: string; at: string }[];
  /** moments something hits: the picture shakes for a few frames */
  shakes?: number[];
  /** light, energy, smoke and fire, in order (at most 6) */
  vfx?: Vfx[];
  /** the weather in this scene (none when absent) */
  weather?: Weather;
  /** words shown on screen as a title card (the script's "Text on Screen"), from `t` to the end of the scene */
  title?: { t: number; text: string; fx?: TextFx[] };
} & ShotV2;
export type Staging = { sets: SetPlan[]; shots: Shot[] } & StagingV2;

// ═════════════════════════════ STAGING CONTRACT v2 ═════════════════════════════
// Every field below is optional and additive (MASTER T4): a staging written before v2 has none of them and plays
// exactly as before. Most fields are RESERVED: the validator (contract.ts) accepts and cleans them now so the
// director can write them and later renderers are written against the final shape, but nothing draws them yet.
// Four mechanisms already WORK in play.ts: seeds keyed on `seedKey` (seed.ts), curves (curves.ts), the set
// transform as the scene root (setmotion.ts), per-view visibility (views.ts), and tone resolved to defaults (tone.ts).
// MASTER §1.7 and §1.9 are the design; the § next to each type says where.

/** a point or direction in 3D (x right, y up, z towards the camera) */
export type Vec3 = [number, number, number];

// ───────────── curves (A7, §1.7.11): any number can change within a shot ─────────────
export const EASES = ["linear", "in", "out", "inOut", "hold", "back"] as const;
export type Ease = (typeof EASES)[number];
/** one key of a curve: at shot time `t` (0..1) the value is `v`; `ease` shapes the way IN to this key */
export type CurveKey = { t: number; v: number; ease?: Ease };
/** a number that is either fixed, or a curve over the shot */
export type Keyed = number | CurveKey[];
/**
 * A curve on something in the shot. `target` is "shot" (the shot's own numbers: timeOfDay, weatherIntensity,
 * waterLevel, push), an actor id (scale, dx, dy, alpha, rot, age, depth), a set piece id (any parameter the piece
 * has: open, value, fill, burn ...), "set" (roll, pitch, heave, sink, shake: sugar over setMotion) or "ui.<atom>"
 * (HUD bars, Phase 5). `step` holds each value until the next key (a counter, a light switched).
 */
export type Curve = { target: string; param: string; keys: CurveKey[]; step?: boolean };

// ───────────── eras (§1.7.1, §1.9.4): an era per shot, up to six per reel ─────────────
export const ERA_BRIDGES = ["time_skip", "date_card", "portal", "memory", "match_cut"] as const;
export type EraBridge = (typeof ERA_BRIDGES)[number];
/** one change of era inside a shot: up to four named pieces dissolve between `from_t` and `to_t` while the grade blends */
export type EraChange = { to: string; year?: number; from_t: number; to_t: number; swap: string[]; grade?: "blend" | "cut" };
/** shots `shots[0]`..`shots[1]` (inclusive, by index) play in `era`; `in_shot` is a list (≤ 6), a lone object is a list of one */
export type EraSpan = { shots: [number, number]; era: string; year?: number; in_shot?: EraChange[] };
export type EraTrack = { list: string[]; default: string; track: EraSpan[]; bridges?: Record<string, EraBridge>; hold?: string[] };

// ───────────── tone as two axes (§1.7.8) ─────────────
export const REGISTERS = ["warm", "comic", "tense", "heroic", "grave"] as const;
export type Register = (typeof REGISTERS)[number];
/** 0 none · 1 slapstick · 2 impact, no injury · 3 decisive, implied */
export type Intensity = 0 | 1 | 2 | 3;
export const TONE_PRESETS = ["gentle", "comic", "adventure", "stylised", "solemn", "spooky_comic", "heroic_solemn"] as const;
export type TonePreset = (typeof TONE_PRESETS)[number];
/** per-target ceilings on intensity, set by locks (an era, a sacred place, a minor) */
export type ToneCap = { people: Intensity; creatures: Intensity; objects: Intensity };
/** `shots` keys are shot indexes as strings; a shot may lower intensity or turn register, never raise intensity */
export type Tone = { preset: TonePreset; register: Register; intensity: Intensity; cap: ToneCap; tags?: string[]; shots?: Record<string, { register?: Register; intensity?: Intensity }> };

// ───────────── sound (§1.7.10) ─────────────
export const SOUND_TIERS = ["procedural", "recorded", "owned_music"] as const;
export type SoundTier = (typeof SOUND_TIERS)[number];
export type SoundPlan = { mix: "normal" | "foley_first"; music?: string; tier?: { contact?: SoundTier; beds?: SoundTier; fallback?: "procedural" | "procedural_flagged" | "silent" } };

/** who is who in the reel, beyond their looks (A4, A15, A16h); the performer tier is NOT here: it is chosen by projected height (T14) */
export type CastRecord = { id: string; role?: string; voice?: string; timbre?: string; dialect?: string; minor?: boolean; canon?: string };

// ───────────── shot links and seeds (A-1, §1.9.1) ─────────────
export const LINK_KINDS = ["repeat", "variant", "branch"] as const;
export const LINK_VARY = ["cam", "time", "actors", "props"] as const;
/** a shot that is the same moment again (repeat), the same layout rewritten (variant) or another continuation (branch) of shot `of` (a shot id) */
export type ShotLink = { kind: (typeof LINK_KINDS)[number]; of: string; vary: (typeof LINK_VARY)[number][] };

// ───────────── bridges and stitched takes (A-2, §1.9.2) ─────────────
export const BRIDGE_KINDS = ["cut", "stitch", ...ERA_BRIDGES] as const;
export const STITCH_VIA = ["whip", "pass_behind", "dark", "door", "push_through"] as const;
/** how this shot is entered from the one before; a `stitch` continues the camera of the take `run` across the seam */
export type Bridge = { kind: (typeof BRIDGE_KINDS)[number]; via?: (typeof STITCH_VIA)[number]; run?: string };

// ───────────── camera as a body (A-3, §1.9.3), views (A2), water (A6) ─────────────
export const MOUNT_PRESETS = ["gopro", "dash", "object", "set", "free"] as const;
/** the camera rides `to` (an actor socket "skier.head", a prop, a carrier, or "free"), offset in the mount's frame */
export type CamMount = { to: string; offset?: Vec3; preset?: (typeof MOUNT_PRESETS)[number] };
export type CamKeyV2 = {
  mount?: CamMount;
  /** "prev_end": carry position, heading and speed over from where the previous shot's camera ended (a stitched take) */
  from?: "prev_end";
  /** a named point of view (GOPRO, DASH, TOP, FP ...): presets of `mount` and the shot axes */
  pov?: string;
  /** the view this camera key films: "main" (default), or a named view (cctv, phone, mirror, replay ...) */
  view?: string;
  /** where the camera sits against the water line */
  waterline?: "above" | "split" | "below";
  /** a camera move from the move list (06); travel moves for journeys (A10) */
  move?: string;
  /** the planned set-up with its true angle and lens (cam.ts). `size`, `on`, `angle`, `cut` and `push` are still
   *  written beside it for a reader that does not know it: est and scale as "wide", full as "medium", the rest by their own word */
  lens?: CamView;
};

// ───────────── actors: views, water, per-actor numbers ─────────────
export const GHOST_SHOWS = ["none", "double", "shadow", "eyes"] as const;
export type ActorKeyV2 = {
  /** the views this actor is seen in (absent: every view); "main" is the camera's own picture */
  visibleIn?: string[];
  /** in a named view the actor is drawn as a variant (a ghost is only a shadow in the mirror) */
  lookIn?: Record<string, string>;
  /** a body moved by somebody else (possession, A2); null hands it back */
  controlledBy?: string | null;
  ghostShow?: (typeof GHOST_SHOWS)[number];
  /** how deep in water (0 dry .. 1 under); swim and float are pose families (A6) */
  depth?: number;
  swim?: boolean;
  float?: boolean;
  /** a size multiplier and an age in years: keyable through curves (A7) */
  scale?: number;
  age?: number;
  /** a surface the actor uses instead of a spot: "frame.right" (A-6), a set or carrier surface (A9) */
  on?: string;
  /** how a move to a new spot is made: at a run, backwards (still facing where they were), climbing, in one leap, or
   *  pulled up by somebody's hand; absent, a plain walk (or a step, without `walk`) */
  by?: (typeof MOVES_BY)[number];
};
export const MOVES_BY = ["run", "back", "climb", "leap", "pulled", "cut"] as const;

// ───────────── the place moves (A17, §1.7.2) ─────────────
export const SET_EVENTS = ["capsize", "upend", "quake", "breach", "lights_fail"] as const;
export type SetMotionKey = { t: number; roll?: number; pitch?: number; heave?: number; shake?: number; sink?: number; ease?: Ease };
export type SetMotion = {
  /** world: the camera stays level and the set tilts; set: the camera is bolted to the set and the world tilts */
  frame: "world" | "set";
  pivot: "keel" | "centre" | { x: number; y: number };
  /** a periodic swell: seconds per cycle, degrees of roll and pitch */
  rock?: { period: number; roll: number; pitch: number };
  keys: SetMotionKey[];
  loose?: "slide" | "topple" | "float" | "fixed";
  actors?: "brace" | "stagger" | "slide";
  events?: { t: number; kind: (typeof SET_EVENTS)[number]; opening?: string }[];
};

// ───────────── grapples, binds and combat (A8, §1.7.3) ─────────────
export const GRAPPLE_KINDS = ["shoulder_ride", "piggyback", "hug_lift", "cradle_carry", "fireman_carry", "drag", "lift", "carry", "throw", "slam", "tackle", "pin", "ankle_hold", "chain_tackle"] as const;
export type GrappleKind = (typeof GRAPPLE_KINDS)[number];
export const GRIPS = ["waist", "thigh", "shoulder", "ankle", "back", "under_arms"] as const;
export const CARRIED_POSES = ["limp", "struggle", "stiff", "flail_comic", "cheer"] as const;
export type Grapple = { kind: GrappleKind; grip?: (typeof GRIPS)[number][]; lift?: number; arc?: string; land?: string; pose?: (typeof CARRIED_POSES)[number] };
export const BIND_KINDS = ["carry_person", "carry", "tug", "push", "pull", "hold", "lift", "lean", "ride", "lead"] as const;
/** bodies acting on one thing together: `who` (≤ 6) on `on` (a person, a piece, "price.line@0.6", "bridge.progress") */
export type Bind = { kind: (typeof BIND_KINDS)[number]; who: string[]; on: string; t: number; d: number; grapple?: GrappleKind; win?: string; value?: number };
export type CombatBeat = { by: string; move: string; result?: string; grapple?: Grapple };
export type Combat = { fighters: string[]; t: number; d: number; weapon?: string; beats: CombatBeat[] };

// ───────────── routines (A18, §1.7.4) ─────────────
export const ROUTINE_SHAPES = ["v", "line", "rows2", "circle", "wedge", "diamond", "column", "slots"] as const;
export const ROUTINE_TRANSITIONS = ["slide", "weave", "swap_pairs", "spiral", "burst"] as const;
export type RoutineFormation = { bar: number; shape: (typeof ROUTINE_SHAPES)[number]; lead?: string; transition?: (typeof ROUTINE_TRANSITIONS)[number]; slots?: [number, number][] };
export type RoutineMove = { bar: number; beat: number; who: "all" | "odd" | "even" | string[]; move: string; others?: "hold" | "continue"; stagger?: number; mirror?: "all" | "odd" | "even" };
export type Routine = { performers: string[]; grid: { bpm: number; beatsPerBar: number; startBar: number; song?: string }; formations: RoutineFormation[]; moves: RoutineMove[] };

// ───────────── overlays the cast can touch (A11, §1.7.5, §1.9.6) ─────────────
export const OVERLAY_KINDS = ["label", "arrow", "flow", "callout", "chart", "xray", "cutaway", "scale_zoom", "icon", "caption", "lower_third", "map"] as const;
export const CHART_KINDS = ["line", "bar", "pie", "candlestick"] as const;
export type OverlayItem = {
  id: string; kind: (typeof OVERLAY_KINDS)[number];
  /** overlay: drawn over the picture; stage: drawn in the set's depth order, with sockets the cast can use */
  layer: "overlay" | "stage";
  chart?: (typeof CHART_KINDS)[number]; data?: string; anchor?: string; illustrative?: boolean; sockets?: string[];
  icon?: string; text?: string; on?: string; along?: string; t?: number; d?: number;
};

export const HANDOFF_TARGETS = ["prop", "weather", "creature", "crowd", "text", "icon"] as const;
export const LENS_STATES = ["crack", "fog", "smear", "wet", "lick"] as const;
export type ShotEvent =
  | { t: number; kind: "handoff"; from: string; to: { kind: (typeof HANDOFF_TARGETS)[number]; preset?: string; over?: string; id?: string }; style: "pop_out" | "drop" | "morph" }
  | { t: number; kind: "transform_set"; to: string; from?: string; style: "spread" | "dissolve" | "fold" | "stretch" | "slide"; origin?: string; d: number }
  | { t: number; kind: "erode"; region: string; into: string; d: number }
  | { t: number; kind: "collapse" | "morph" | "grow" | "timelapse"; on: string; to?: string; d: number }
  | { t: number; kind: "cam_detach"; arc: string; land?: string }
  | { t: number; kind: "cam_contact"; by?: string; lens: (typeof LENS_STATES)[number] };

// ───────────── crowds (A1, §1.7.6) ─────────────
export const CROWD_KINDS = ["people", "vehicles", "animals"] as const;
export const POSTURES = ["stand", "sit_ground", "sit_chair", "sit_bench", "squat", "kneel_rows", "mixed_seated"] as const;
export const CROWD_STATES = ["idle", "walk", "cheer", "gather", "flee", "seated", "seated_cheer", "seated_sway", "rise", "sit_down", "row", "ascend", "descend", "jam", "creep", "honk", "stream", "relay"] as const;
export const FORMATIONS = ["cluster", "rows", "lanes", "line", "ring", "scatter"] as const;
export type CrowdKey = { t: number; state: (typeof CROWD_STATES)[number]; speed?: number; ripple?: { from: string; ms: number } };
export type Crowd = {
  id: string; kind: (typeof CROWD_KINDS)[number]; pool: string; count: number;
  posture?: (typeof POSTURES)[number];
  /** where: "on(surfaceId)" rides a set or carrier surface and inherits its motion, incl. setMotion */
  region?: string; formation?: (typeof FORMATIONS)[number]; lanes?: number; nav?: string; queue?: "per_flight";
  keys: CrowdKey[];
};

// ───────────── made in the world: paints and text effects (A5, §1.7.7) ─────────────
export const PAINT_MEDIA = ["brush", "chalk", "rice_paste", "mehndi", "spray", "ink", "crayon"] as const;
export const PAINT_ORDERS = ["strokes", "radial", "scan", "fill_regions", "dots"] as const;
export const PAINT_THEN = ["dry", "drip", "smudge", "wash_away"] as const;
export type Paint = { id: string; on: string; image: string; medium: (typeof PAINT_MEDIA)[number]; order: (typeof PAINT_ORDERS)[number]; by?: string; t: number; d: number; then?: (typeof PAINT_THEN)[number] };
export const TEXT_FX = ["scramble", "glitch", "melt", "shuffle", "redact", "counter", "flicker"] as const;
/** an effect on written words, played on grapheme clusters (T7); glitch at most 2 per second */
export type TextFx = { t: number; kind: (typeof TEXT_FX)[number]; rate?: number; d?: number };
export const WRITE_MEDIA = ["pen", "print", "chalk", "brush", "spray", "neon", "carve", "sand", "steam", "marker"] as const;
export type Write = { on: string; text: string; medium: (typeof WRITE_MEDIA)[number]; t: number; d?: number; by?: string; then?: (typeof PAINT_THEN)[number]; fx?: TextFx[] };

// ───────────── soft objects in hands (A19, §1.7.9) ─────────────
export const CLOTH_ACTIONS = ["sari_wrap", "tie_tie", "fold", "knead", "roll", "knot", "wring", "hang", "tear"] as const;
export const COVER_BEATS = ["smear", "morph", "loop", "cutaway", "occlude", "sprite_seq", "baked_seq"] as const;
export type ClothAction = {
  action: (typeof CLOTH_ACTIONS)[number]; by: string; on?: string; t: number; d: number;
  /** what hides the hard middle of the action: a smear frame (2D default), a shape-key morph (3D), a loop, a cutaway ... */
  cover: (typeof COVER_BEATS)[number];
  loopFrames?: number; spriteSeq?: { angle: "front" | "3q" | "side"; frames: number };
  /** the cloth or prop state it ends in (folded, on_hanger, on_line, torn, draped ...) */
  result?: string; sfx?: string[];
};

// ───────────── panels with their own era (A-4), kinetic type (A-5), the frame (A-6) ─────────────
export const PANEL_LAYOUTS = ["split_v", "split_h", "grid3", "pip"] as const;
/** a panel is a sub-shot with the full per-shot context: era, year, grade and tone register */
export type PanelItem = { set?: number; era?: string; year?: number; grade?: string; tone?: { register?: Register; intensity?: Intensity }; on?: string };
export type Panels = { layout: (typeof PANEL_LAYOUTS)[number]; merge?: { t: number; style: "dissolve" | "slide" | "wipe" }; items: PanelItem[] };
export const TYPE_ENTRANCES = ["pop", "fly_in", "type_on", "drop"] as const;
export const TYPE_EXITS = ["particles", "fall", "fade"] as const;
/** words that arrive one by one; counts as one overlay and zero curves; `layout` is stack | cascade | orbit | path:<id> | on:<surface> */
export type TypeTrack = { source: string; unit: "word" | "grapheme_cluster"; layout: string; entrance: (typeof TYPE_ENTRANCES)[number]; emphasis?: "stress" | "beat"; exit: (typeof TYPE_EXITS)[number] };
export const FRAME_SURFACES = ["left", "right", "top", "bottom"] as const;
export type FramePlan = { surfaces: (typeof FRAME_SURFACES)[number][] };

// ───────────── lines: beat-locked speech (A-7) and sign (A-8) ─────────────
export type LineFlow = { grid: "song"; bars?: [number, number]; syllablesPerBeat: number; swing: number; anchor: "downbeat" | "upbeat" };
export type SayMode = { mode: "speech" | "sign"; lang?: string; gloss?: string[]; d?: number };
/** a sign line is silent, has its own length `say.d` (seconds) and must carry a caption */
export type Line = { who: string; text?: string; t?: number; flow?: LineFlow; say?: SayMode; caption?: string; face?: { brows?: string; mouth?: string } };

// ───────────── gravity (A-9), water (A6) ─────────────
/** a direction, keyable; "set_down" makes the room the world (roll past ±30° in set frame needs it) */
export type Gravity = { dir: Vec3 | "set_down"; magnitude?: number; keys?: { t: number; dir: Vec3 }[] };
/** the water line of the shot: `level` 0 (floor) .. 1 (top of the set), keyable */
export type WaterPlan = { level: Keyed; flow?: number; color?: string;
  /** Phase 2 (A6): what the water is and where it lies on the floor (waterplan.ts reads them; left out, it is guessed from the set) */
  kind?: "river" | "pond" | "flood" | "sea" | "bath"; place?: "all" | "front" | "back" | "left" | "right" | "pool";
  /** Phase 2 (A6): a richer plan: up to 4 regions (one open waterline, plus small vessels) */
  regions?: { id?: string; kind?: string; place?: string; level?: number; flow?: number; colour?: string; x?: number; y?: number; w?: number; h?: number; bank?: number; shelf?: number }[];
  /** Phase 2 (A6): what floats on it (a slipper, a pot, a paper boat...), at most 6 */
  floats?: { kind: string; x?: number; y?: number; size?: number; state?: "bob" | "drift" | "sink"; sinkAt?: number }[] };

// ───────────── steps: the small moves an acted beat is made of ─────────────
export const STEP_KINDS = ["reach", "grip", "move", "turn", "press", "release", "lean", "kneel", "climb", "look", "hold", "wipe", "pull", "push", "tear", "open", "close", "jump", /* a deed put together from parts (story/stage/parts.ts): what the hand, the foot, the head or the body does there, `n` times */ "strike", "tap", "tilt", "scoop", "shake", "wave", "join", "strum", "lift", "lower"] as const;
export type StepKind = (typeof STEP_KINDS)[number];
/** the part of the body that does it: a role every body plan has (src/remotion/recipe/joints.ts), never a bone */
export const STEP_PARTS = ["head", "mouth", "grasper", "grasper2", "graspers", "foot", "seat", "back"] as const;
export type StepPart = (typeof STEP_PARTS)[number];
/**
 * One small step: who does what, from `t`, for `d` (both 0..1 of the shot). A row of them builds an action nobody drew
 * beforehand (reach the drawer, grip the handle, pull, look, take the letter, close). The named actions stay as they
 * are; steps are for what they do not cover. Played by steps.ts on the pose itself, so every art style shows them.
 */
export type Step = {
  t: number; d: number; who: string; do: StepKind;
  /** what it is done to: a person ("mina", "mina.head"), a set piece ("cupboard.handle"), a thing, or a stage direction word */
  target?: string;
  /** what is in the grip or carried along by it (a thing's id) */
  with?: string;
  part?: StepPart;
  /** the way the part (or the thing) goes: stage px relative to where it starts, x along the stage, y down; none = straight to the target */
  path?: [number, number][];
  /** how far: a drawer's 0..1, a lean's or a turn's share of full */
  amount?: number;
  /** how often, for what is done again and again (a tap, a stir, a shake) */
  n?: number;
  ease?: Ease;
};

/** something worn that comes off, goes on or changes head from this moment on, for the rest of the reel */
export type WearKey = { t: number; who: string; /** a worn kind (worn.ts) */ kind: string; on: boolean; /** the thing it is in a hand or on the floor */ thing?: string; /** glasses, goggles: pushed up onto the hair */ slot?: "crown" };
/** the lights of the place at this moment: out or back on; a flame or a torch still lights its own circle */
export type LightKey = { t: number; on: boolean; /** how dark it gets (1: only shapes are left) */ k?: number; /** only this flame or torch goes out or is lit; the place stays as it is */ source?: string; /** it lights up in this person's pocket (a phone that rings) */ who?: string };
/** a thing lying somewhere from this moment on: on a piece, on the floor at a spot, or on the wall; null takes it away */
export type LayKey = { t: number; thing: string; at: string | null; /** a rope or a chain: it runs from there to this person, piece or vehicle */ line?: string; /** a blanket: it is over this person who lies there, and goes where they go */ over?: string; dx?: number; /** turned this far, degrees: it rolls, or has fallen over */ turn?: number; wall?: boolean; /** in the air, turning in the wind of a fan */ fly?: boolean; /** pushed under the piece it is at: on the floor between its legs */ under?: boolean; /** ringing: it shakes and lights up */ ring?: boolean; /** hung this high over the floor, px */ lift?: number; /** half under the thing that stands there: a corner of it shows */ below?: boolean; /** it hangs from the ceiling, over everybody */ hung?: boolean };

/** what a shadow does by itself: "follow" is what an honest shadow does */
export type ShadeDoes = "follow" | "still" | "wave" | "point" | "reach" | "walk" | "dance" | "grow" | "turn" | "beckon";
/** a shadow of the story from this moment on (shades.ts): how many somebody throws, what theirs does by itself, whose shape it has; without `who` it is nobody's and stands at x */
export type ShadeKey = { t: number; who?: string; n?: number; does?: ShadeDoes; /** it has the outline of this person */ like?: string; x?: number };
/** what a glass shows from this moment on: a thing or piece id, or "water"; "true" whoever stands before it, "nobody", "back" (it is turned round: its back is to us), or somebody's id */
export type GlassKey = { t: number; in: string; shows: string; age?: "older" | "younger"; mood?: Mood; does?: ShadeDoes };

export type ShotV2 = {
  wears?: WearKey[];
  shades?: ShadeKey[];
  glass?: GlassKey[];
  lights?: LightKey[];
  /** furniture that has fallen over by itself: since when in this shot (t < 0: it lay there before), and to which side */
  down?: { t: number; piece: string; to: 1 | -1 }[];
  lays?: LayKey[];
  /** the shot's small steps, in time order, at most 24 (cleaned by contract.ts) */
  steps?: Step[];
  /** a name other shots can link to */
  id?: string;
  /** the ONLY seed source of this shot (default: the shot index as a string); a linked shot inherits its source's */
  seedKey?: string;
  link?: ShotLink;
  /** a replay's clock: 0.25 is slow motion */
  time?: { speed: number };
  bridge?: Bridge;
  /** hours 0..24 and 0..1: fixed or a curve over the shot */
  timeOfDay?: Keyed;
  weatherIntensity?: Keyed;
  water?: WaterPlan;
  curves?: Curve[];
  setMotion?: SetMotion;
  gravity?: Gravity;
  crowds?: Crowd[];
  binds?: Bind[];
  combat?: Combat;
  routine?: Routine;
  overlay?: OverlayItem[];
  events?: ShotEvent[];
  paints?: Paint[];
  writes?: Write[];
  cloth?: ClothAction[];
  panels?: Panels;
  type?: TypeTrack;
  frame?: FramePlan;
  lines?: Line[];
  /** Phase 2 (A10): the shot is a ride: the world scrolls past a carrier (travel.ts readTravel) */
  travel?: import("./travel").Travel;
  /** Phase 2 (A10 S4): props moving on paths: a ball bouncing, a kite, a paper boat (travel.ts readPropPath), at most 3 */
  paths?: import("./travel").PropPath[];
  /** Phase 2 (A1/A9): surfaces people sit, stand or climb on (surfaces.ts readSurfaces), at most 4 */
  surfaces?: import("./surfaces").SurfaceDecl[];
  /** Phase 2 (A12): a light the shot is lit by: window or jali shadows, a swinging bulb, a roof leak */
  lighting?: { gobo?: "window" | "blinds" | "bars" | "jali" | "leaves" | "fan" | "caustics"; horror?: "flicker" | "under" | "bulb" | "sodium" | "tube" | "emergency"; leak?: number; window?: "rain" | "storm" | "wind" | "snow" };
  /** Phase 4 (A16e): the camera keeps this actor, piece or path prop framed for the whole shot (subject.ts) */
  subject?: import("./subject").Subject;
  /** Phase 4 (A-1): how a linked repeat is shown (edit/contract.ts readEdit): a mode word and its numbers */
  replay?: ReplayPlan;
  /** Phase 4 (A13): the shot is seen through somebody's eyes: their hands do the work (src/remotion/fp readFpShot) */
  fp?: FpShotPlan;
  /** Phase 6 (item 34): flocks and swarms (boids, the same at any frame) and herds walking a path, drawn by the creature kit */
  swarms?: import("../creature/swarm").SwarmSpec[];
  herds?: import("../creature/herd").HerdSpec[];
  /** what surrounds, carries and hits the people (world/types.ts); an old field it replaces (`water`, `gravity`, `crowds`) is then gone */
  world?: WorldBlock;
  /** how the picture comes into this shot: "hard", or an id of transitions/styles/<id>.ts; d = frames */
  join?: { id: string; d?: number };
  /** what one style alone knows (its light plan, its pages, its notes): plain JSON, at most 4 KB, read by ArtStyle.readOwn */
  own?: Partial<Record<TemplateId, unknown>>;
  /** the moments the camera plan was made from, so it can be made again for other lengths */
  told?: Moment[];
  /** the deeds of the story record in this shot, each tied to its word, so they move with the voice (lib/story/stage/cues.ts) */
  cues?: ShotCue[];
};
/**
 * A deed of the record and where its contact lies: `t` is the share of the shot it has NOW, `word` the number of its word in the
 * scene's voiceover, `dt` how many seconds after the start of that word. When the voices are recorded every time of the shot is
 * bent so that each contact is on its word again, and `t` is written anew: doing it twice is doing it once. No `word`: the
 * scene has no voice, the deed keeps its share. `a`, `b`: where its preparation begins and its result has been seen.
 */
export type ShotCue = { t: number; word?: number; dt?: number; /** sentence and deed of the record */ s: number; deed?: number; a?: number; b?: number };
export const REPLAY_WORDS = ["plain", "replay", "instant", "slowmo", "rewind", "freeze"] as const;
export type ReplayPlan = { mode: (typeof REPLAY_WORDS)[number]; speed?: number; from?: number; to?: number; at?: number; badge?: boolean | string; marker?: "rewind" | "split" | "none"; focus?: number };
/** a first-person shot as the director wrote it: whose eyes, the hands' keys (≤ 24), a built-in tutorial, extra props */
export type FpShotPlan = { pov: "fp"; povWho?: string; tutorial?: string; hands?: { t: number; d: number; verb: string; hand: string; on?: string; with?: string; to?: string; text?: string; n?: number }[]; props?: { id: string; kind: string }[]; surface?: "table" | "floor" | "door" | "lap" };
export type StagingV2 = {
  /** the reel's seed (hash of page and reel); every seeded draw hashes it with the shot's seedKey */
  seed?: number;
  eras?: EraTrack;
  tone?: Tone;
  sound?: SoundPlan;
  cast?: CastRecord[];
};
