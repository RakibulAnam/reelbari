/**
 * THE STORY RECORD: what happens in a reel, sentence by sentence, and the only truth about it. Everything downstream
 * (sets, people, camera, the final check) obeys it; nobody after it reads the script's words again.
 *
 *   text -> sentences.ts -> write.ts (one AI call) or rules.ts -> repair.ts -> Rec -> play.ts -> Told -> stage/ -> check/
 *
 * Everything is in English ids; only `word`, `text` and `line` are in the script's language. FROZEN: other jobs build on
 * these names. A change goes through whoever owns this file.
 *
 * Examples
 *   Deed  { who: "rana", do: "climb", to: "mango-tree", word: "climbed", end: { pose: "sit", rel: "on", of: "branch" }, key: true }
 *   Span  { a: { s: 4, k: 0.3 }, b: { s: 6, k: 0 }, v: { pose: "sit", rel: "on", of: "branch", place: "yard" } }
 *   Must  { s: 4, deed: 7, who: ["nani", "rana"], what: "nani pull rana", a: { s: 4, k: 0.2 }, b: { s: 4, k: 0.6 }, strict: true }
 */
import type { After } from "../../remotion/prop/after";
export const POSE = ["stand", "sit", "lie", "kneel", "crouch", "crawl", "hang", "climb", "swim", "float", "ride", "fly", "gone"] as const;
export const REL = ["on", "in", "under", "above", "beside", "behind", "before", "at"] as const;
export const DO = [/* going */ "go", "come", "leave", "run", "follow", "jump", "climb", "crawl", "swim", "fall", "slip", "ride", "row", "drive",
  /* body */ "sit", "stand", "lie", "kneel", "bend", "turn", "look", "search", "point", "wave", "nod", "hide", "dance",
  /* hands */ "reach", "touch", "take", "put", "give", "hold", "lift", "pull", "push", "carry", "throw", "catch", "kick", "hit", "bump", "drop", "open", "close",
  "wear", "takeoff", "wipe", "blow", "cut", "write", "read", "cook", "work", "play", "eat", "drink", "call", "hug",
  /* games */ "shoot", "dribble", /* face */ "laugh", "cry", "shout", "other"] as const;
export const FEEL = ["calm", "happy", "laugh", "sad", "cry", "angry", "afraid", "shock", "worried", "tired", "proud", "shy", "love", "relief", "disgust", "mischief", "shame"] as const;
export const WORLD = ["calm", "rain", "storm", "fog", "snow", "wind", "flood", "fire", "smoke", "quake", "dark", "light", "burst", "crowd"] as const;
export type Pose = (typeof POSE)[number];
export type Rel = (typeof REL)[number];
export type Do = (typeof DO)[number];
export type Feel = (typeof FEEL)[number];
export type World = (typeof WORLD)[number];

/** how somebody is; on the wire "sit on sofa" */
export type Is = { pose: Pose; rel?: Rel; of?: string; /** a long way off from everybody else (a blueprint says it) */ far?: true };
export type DeedPart = "head" | "hand" | "hands" | "foot" | "back" | "mouth";
/** the parts a movement is put together from (move.ts) */
export type Limb = "hand" | "hands" | "foot" | "head" | "mouth" | "body";
export type Path = "press" | "hold" | "rub" | "tap" | "strike" | "pull" | "push" | "tear" | "join" | "turn" | "tilt" | "scoop" | "shake" | "wave" | "lift" | "lower" | "point" | "strum" | "blow";
/** `at`: "own head" | "omar knee" | a thing | up | down | ahead | aside; `n`: how often. On the wire "hand tap own head x3" */
export type Move = { by: Limb; path: Path; at?: string; force?: "soft" | "hard"; n?: number };
export type { After } from "../../remotion/prop/after";
export type Deed = {
  who: string; do: Do; how?: string; to?: string; with?: string; part?: DeedPart;
  /** how the body does it, in general parts */ move?: Move; /** what is true of the thing afterwards */ after?: After;
  /** the word of the sentence at which it happens, letter by letter */ word: string;
  /** what is true of the doer when it is over */ end?: Is;
  /** what it changes for others: a person's state, or where a thing is ("in mina hand", "on roof") */ then?: Record<string, Is | string>;
  key?: true; /** added by code */ made?: true;
};
export type Beat = { s: number; place: string; time?: string; /** the one id the picture of this sentence must show, also when nobody does anything: of the cast, the things, or a place and what it `has`. It is always there (about.ts) */ about?: string; deeds: Deed[]; feel?: Record<string, Feel>; /** a feeling that begins at a word of the sentence, and towards whom or what */ turns?: { who: string; v: Feel; word: string; about?: string }[]; world?: { what: World; how?: string; word?: string }[] };
export type Sentence = {
  n: number; text: string; /** cast id of whoever says it */ says?: string;
  /** a direction: nobody reads it aloud */ picture?: true;
  /** what the writer of an idea has in the picture while this is said (the scene's shot text), when it is not the words again */ seen?: string;
  scene: number; /** word numbers in that scene's voiceover, `to` included; -1 for a silent picture */ from: number; to: number;
};
export type RecPlace = { id: string; what: string; in: boolean; time?: string; has: string[] };
export type RecCast = { id: string; what: string; n?: number; living?: true; sex?: "male" | "female"; age?: "child" | "young" | "adult" | "old" };
export type Rec = {
  v: 1; by: "ai" | "rules" | "mixed"; sentences: Sentence[]; places: RecPlace[]; cast: RecCast[];
  /** of a blueprint (lib/blueprint/direct.ts): the story as it is played, handed back by play() */ told?: Told;
  start: Record<string, Is>; /** "in lucia hand", "on table" */ things: Record<string, string>; beats: Beat[];
};

/** sentence, and 0..1 inside it */
export type Mark = { s: number; k: number };
/** from this word to that word */
export type Span<T> = { a: Mark; b: Mark; v: T };
export type HoldAt = "hand" | "hands" | "head" | "back" | "neck" | "eyes" | "pocket" | "mouth" | /** a watch, a bangle: worn round the arm */ "wrist" | /** a shoe, a sandal: worn */ "foot";
export type Hold = { thing: string; who: string; at: HoldAt };
/** the record played: THE truth. Never stored, always played again (pure, under 5 ms) */
export type Told = {
  /** no gaps: everybody has a state from the first word to the last, "gone" included */
  is: Record<string, Span<Is & { place: string }>[]>;
  holds: Span<Hold>[];
  lies: Record<string, Span<{ rel: Rel; of: string }>[]>;
  feel: Record<string, Span<Feel>[]>;
  world: Span<{ what: World; how?: string; level?: number; /** the place it is in */ place?: string }>[];
  time: Span<string>[];
  deeds: (Deed & { n: number; at: Mark })[];
  see: Must[];
};
/** what a viewer without sound must see: one for each key deed, each changed state and each speaker */
export type Must = { s: number; deed?: number; who: string[]; what: string; a: Mark; b: Mark; strict: boolean; /** things that must be seen with them */ things?: string[]; /** the line this person speaks: seen for at least 60 % of it */ says?: true };
/** a Must on the clock of its scene, as the camera takes it: shares 0..1 of the scene, contact at `at` */
export type SceneMust = { scene: number; t0: number; t1: number; at?: number; who: string[]; things?: string[]; what: string; strict: boolean; says?: true; deed?: number; /** the word it belongs to */ word?: number };

// ───────────── what the finished film shows (check/measure.ts) ─────────────
/** One thing a viewer without sound could see, written from the text alone. `a|b`: either is right. State facts hold at the END of sentence s; deed and says happen DURING it. */
export type Fact = {
  s: number; who?: string;
  is?: { pose: string; rel?: string; of?: string }; deed?: string; to?: string; with?: string; part?: string;
  holds?: string; at?: string; wears?: string; lies?: string; rel?: string; of?: string; open?: string;
  world?: string; feel?: string; count?: number; says?: true; here?: true;
  /** the opposite must be so */ not?: true; strict?: true;
};
/** seconds of the reel; the room in metres, the picture in 0..1 each way */
export type SeenBody = {
  who: string; name: string; thing?: true; pose: Pose; act?: string; /** what carries them */ on?: string; rel?: Rel;
  at: [number, number, number]; half: number; h: number;
  box: [number, number, number, number]; head?: [number, number, number]; hands: [number, number][];
  /** share of the body in the picture */ inside: number; face: boolean;
  holds: string[]; wears: string[]; mood?: string; moving?: true; wet?: true; touches?: string;
  /** share of the body with nothing before it (set pieces, machines, people), and what is before it */ clear?: number; behind?: string; /** the same of the head alone */ brow?: number;
  /** how far the hand still is from what it is at, metres */ gap?: number;
  /** feet and mouth in the picture, 0..1 */ feet?: [number, number][]; mouth?: [number, number];
  /** how much of the body is under the water line, 0..1 */ sunk?: number;
};
/** a thing, a piece of the set or a machine as it is drawn: its box in the picture, 0..1 each way */
export type SeenPic = { id: string; name: string; box: [number, number, number, number]; how: "held" | "loose" | "piece" | "body" | "machine"; who?: string; /** share with nothing before it */ clear: number; /** share of it in the picture, where a page of the style has cut it */ inside?: number; at?: [number, number, number]; /** it is drawn another way than it began */ changed?: string; open?: number };
export type SeenDeed = { who: string; name: string; do: Do; to?: string; with?: string; part?: string; a: number; b: number; from: string };
export type SeenThing = { thing: string; rel: Rel; of: string; seen: boolean; at: [number, number, number]; piece?: true; half?: number };
export type Look = { t: number; scene: number; set: number; stood: string[]; miss: string[]; bodies: SeenBody[]; lies: SeenThing[]; world: World[]; open: string[]; /** what the things are in the picture (eye.ts) */ pics?: SeenPic[]; water?: number; /** the one solid that takes most of the picture, nearer than anybody one can see (flat.ts) */ flat?: { id: string; share: number }; /** a crowd: the share of it that is in the picture, and how high somebody in it is there */ mobs?: { id: string; seen: number; high: number }[] };
export type FaultCode = "C1" | "C2" | "C3" | "C4" | "C5" | "C6" | "C7" | "C8" | "C9" | "C10" | "C11" | "C12" | "C13" | "C14";
export type Fault = { code: FaultCode; t: number; who: string[]; why: string; scene?: number; s?: number; deed?: number; /** C6: the thing */ thing?: string; /** C7: what of the world */ what?: World; /** C10, C14: for how long */ d?: number };
export type Seen = { sec: number; looks: Look[]; deeds: SeenDeed[]; faults: Fault[]; lines: { who: string; a: number; b: number; share: number }[] };
/** how a deed was staged: a full, b without the preparation, c contact only, d the result as a state, e the state before with the right face */
export type Rung = "a" | "b" | "c" | "d" | "e";
