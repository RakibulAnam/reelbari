/** The words of the story record (STORY.md 3), kept here until src/lib/story/types.ts exists: then import them from there. */
export const POSE = ["stand", "sit", "lie", "kneel", "crouch", "crawl", "hang", "climb", "swim", "float", "ride", "fly", "gone"] as const;
export const REL = ["on", "in", "under", "above", "beside", "behind", "before", "at"] as const;
export const DO = [/* going */ "go", "come", "leave", "run", "follow", "jump", "climb", "crawl", "swim", "fall", "slip", "ride", "row", "drive",
  /* body */ "sit", "stand", "lie", "kneel", "bend", "turn", "look", "search", "point", "wave", "nod", "hide", "dance",
  /* hands */ "reach", "touch", "take", "put", "give", "hold", "lift", "pull", "push", "carry", "throw", "catch", "kick", "hit", "bump", "drop", "open", "close",
  "wear", "takeoff", "wipe", "blow", "cut", "write", "read", "cook", "work", "play", "eat", "drink", "call", "hug",
  /* games */ "shoot", "dribble", /* face */ "laugh", "cry", "shout", "other"] as const;
export const FEEL = ["calm", "happy", "laugh", "sad", "cry", "angry", "afraid", "shock", "worried", "tired", "proud", "shy", "love"] as const;
export const WORLD = ["calm", "rain", "storm", "fog", "snow", "wind", "flood", "fire", "smoke", "quake", "dark", "light", "burst", "crowd"] as const;
export type Pose = (typeof POSE)[number]; export type Rel = (typeof REL)[number]; export type Do = (typeof DO)[number]; export type Feel = (typeof FEEL)[number]; export type World = (typeof WORLD)[number];
export type Is = { pose: Pose; rel?: Rel; of?: string };

/**
 * One thing a viewer WITHOUT sound could see, written from the text alone. `a|b` = either is right.
 * is, holds, wears, lies, world, feel, count, not: true at the END of sentence s. deed, says: happens DURING it.
 */
export type Fact = {
  s: number; who?: string;
  is?: { pose: string; rel?: string; of?: string }; deed?: string; to?: string; with?: string; part?: string;
  holds?: string; at?: string; wears?: string; lies?: string; rel?: string; of?: string; open?: string;
  world?: string; feel?: string; count?: number; says?: true; here?: true;
  /** the opposite must be so */ not?: true; strict?: true;
};
export type Named = { what?: string; /** names the script, the cast list and the props may use for it, as a pattern */ aka: string };
export type Story = { id: string; lang: "bn" | "en"; kind: string[]; tags: string[]; style: string; /** what the user typed, letter by letter */ text: string;
  /** the text cut by hand; each one stands in `text` word for word, in this order */ sentences: string[];
  cast: Record<string, Named>; things: Record<string, Named>; facts: Fact[] };

/** What the finished film shows, played and measured (STORY.md 7). Seconds of the reel; places in body heights of a grown-up. */
export type SeenBody = {
  who: string; name: string; thing?: true;
  /** the pose as drawn */ pose: Pose; act?: string; /** what carries them: "chair", "ground", "hands on edge" */ on?: string; rel?: Rel;
  /** the room: middle, feet, half width, height */ at: [number, number, number]; half: number; h: number;
  /** the picture, 0..1 each way */ box: [number, number, number, number]; head?: [number, number, number]; hands: [number, number][];
  /** share of the body inside the picture */ inside: number; /** the face is in the picture and turned to it */ face: boolean;
  holds: string[]; wears: string[]; mood?: string; /** on the way somewhere */ moving?: true; /** in water over the waist */ wet?: true; /** whom or what a hand really rests on now */ touches?: string;
};
export type SeenDeed = { who: string; name: string; do: Do; to?: string; with?: string; part?: string; a: number; b: number; /** where it was read: step, action, key, support, travel */ from: string };
export type Look = { /** everybody on the stage, in the picture or not */ stood: string[]; /** whose seat is in the picture without them */ miss: string[]; t: number; scene: number; set: number; bodies: SeenBody[]; lies: { thing: string; rel: Rel; of: string; seen: boolean; at: [number, number, number]; /** a piece of the set */ piece?: true; half?: number }[]; world: World[]; open: string[] };
export type Fault = { code: "C5" | "C8" | "C9" | "C11" | "C12"; t: number; who: string[]; why: string };
export type Seen = { sec: number; looks: Look[]; deeds: SeenDeed[]; faults: Fault[]; lines: { who: string; a: number; b: number; share: number }[] };
