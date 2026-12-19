/**
 * The fight VOCABULARY (MASTER A8, item 37): what a fighter can do with what they hold, and how long each move takes.
 * Frame data is the fighting-game kind (startup = the wind-up you can read, active = the contact window, recovery =
 * getting back on guard), in frames at 30 fps; the planner turns them into shot times. Poses are only the rig's own
 * (rig.tsx POSES), so a fight never asks the stage for a pose it does not have.
 *
 * Weapons are "weapon-lite" (rule 15: weapon detail by intensity, no realistic blood): fists, a bamboo lathi, a
 * wooden or toon sword, a spell from a wand, a pillow. A blade never lands on a body below intensity 3, and at 3 the
 * blow is implied (the camera cuts away on the active frame). No gore, no blood, ever: impacts are stars, sparks,
 * dust and sound words.
 */

export const WEAPONS = ["fist", "stick", "sword", "magic", "pillow"] as const;
export type Weapon = (typeof WEAPONS)[number];
const WEAPON_ALIAS: Record<string, Weapon> = {
  fist: "fist", fists: "fist", hand: "fist", hands: "fist", boxing: "fist", punch: "fist", unarmed: "fist", kungfu: "fist", karate: "fist",
  stick: "stick", lathi: "stick", lati: "stick", danda: "stick", staff: "stick", club: "stick", bamboo: "stick", bat: "stick", baton: "stick", "লাঠি": "stick",
  sword: "sword", talowar: "sword", katana: "sword", sabre: "sword", saber: "sword", blade: "sword", wooden_sword: "sword", toy_sword: "sword", "তলোয়ার": "sword",
  magic: "magic", spell: "magic", power: "magic", wand: "magic", jadu: "magic", superpower: "magic", blast: "magic", "জাদু": "magic",
  pillow: "pillow", balish: "pillow", cushion: "pillow", "বালিশ": "pillow",
};
export const weaponOf = (v: unknown): Weapon | undefined => (typeof v === "string" ? WEAPON_ALIAS[v.trim().toLowerCase().replace(/[\s-]+/g, "_")] : undefined);

/** the designed prop a weapon is drawn as (prop library words), by intensity; fists hold nothing */
export function weaponThing(w: Weapon, level: number): string | null {
  switch (w) {
    case "stick": return "lathi";
    case "sword": return level >= 2 ? "sword" : "wooden sword";
    case "magic": return "magic wand";
    case "pillow": return "pillow";
    default: return null;
  }
}

export const STRIKES = ["jab", "punch", "kick", "swing", "thrust", "overhead", "slash", "blast", "bonk"] as const;
export type Strike = (typeof STRIKES)[number];
/** grapple-family beats: grapple.ts plays them (shove, hold and wrestle need no grapple kind) */
export const HOLDS = ["shove", "hold", "wrestle", "throw", "slam", "tackle", "pin", "ankle_hold"] as const;
export type HoldMove = (typeof HOLDS)[number];
export type Move = Strike | HoldMove;

export type MoveData = {
  /** frames: wind-up, contact window, back on guard */
  startup: number; active: number; recovery: number;
  /** rig poses: the wind-up and the strike */
  wind: string; strike: string;
  /** which weapons may use it */
  with: readonly Weapon[];
  /** the comic mark it makes when it is blocked (comic.tsx kinds) */
  blocked: "bonk" | "clash";
};
export const MOVES: Record<Strike, MoveData> = {
  jab: { startup: 5, active: 2, recovery: 6, wind: "stop", strike: "give", with: ["fist"], blocked: "bonk" },
  punch: { startup: 8, active: 3, recovery: 10, wind: "swing", strike: "give", with: ["fist"], blocked: "bonk" },
  kick: { startup: 9, active: 3, recovery: 12, wind: "kickBack", strike: "kick", with: ["fist"], blocked: "bonk" },
  swing: { startup: 10, active: 3, recovery: 12, wind: "swing", strike: "give", with: ["stick", "pillow"], blocked: "clash" },
  thrust: { startup: 7, active: 3, recovery: 10, wind: "throw", strike: "point", with: ["stick", "sword"], blocked: "clash" },
  overhead: { startup: 12, active: 3, recovery: 14, wind: "holdUp", strike: "give", with: ["stick", "sword"], blocked: "clash" },
  slash: { startup: 8, active: 3, recovery: 10, wind: "swing", strike: "point", with: ["sword"], blocked: "clash" },
  blast: { startup: 12, active: 4, recovery: 14, wind: "holdUp", strike: "point", with: ["magic"], blocked: "clash" },
  bonk: { startup: 8, active: 2, recovery: 10, wind: "swing", strike: "give", with: ["pillow"], blocked: "bonk" },
};
/** a grapple beat's frames: grapple.ts gives each beat its slot; this is how long a slot should at least be */
export const HOLD_FRAMES = 24;

const MOVE_ALIAS: Record<string, Move> = {
  jab: "jab", poke: "jab", punch: "punch", hook: "punch", cross: "punch", uppercut: "punch", hit: "punch", strike: "punch", slap: "jab", ghushi: "punch", "ঘুষি": "punch",
  kick: "kick", lathi_kick: "kick", "লাথি": "kick",
  swing: "swing", whack: "swing", thrust: "thrust", stab: "thrust", lunge: "thrust", overhead: "overhead", chop: "overhead", smash: "overhead",
  slash: "slash", cut: "slash", blast: "blast", spell: "blast", zap: "blast", beam: "blast", fireball: "blast", draw_fire: "blast",
  bonk: "bonk", pillow: "bonk", bop: "bonk",
  shove: "shove", push: "shove", grab: "hold", hold: "hold", lockup: "hold", clinch: "hold", wrestle: "wrestle",
  throw: "throw", slam: "slam", tackle: "tackle", chain_tackle: "tackle", pin: "pin", ankle_hold: "ankle_hold", grapple: "throw",
};
export const moveOfWord = (v: unknown): Move | undefined => (typeof v === "string" ? MOVE_ALIAS[v.trim().toLowerCase().replace(/[\s-]+/g, "_")] : undefined);
export const isStrike = (m: Move): m is Strike => (STRIKES as readonly string[]).includes(m);

/** a strike the weapon can make: the asked one if it fits, else the weapon's own nearest */
export function strikeFor(m: Strike, w: Weapon): Strike {
  if (MOVES[m].with.includes(w)) return m;
  const own: Record<Weapon, Strike> = { fist: "punch", stick: "swing", sword: "slash", magic: "blast", pillow: "bonk" };
  return own[w];
}

export const RESULTS = ["hit", "block", "parry", "dodge", "whiff", "clash", "disarm", "knockdown", "knockout_comic"] as const;
export type Result = (typeof RESULTS)[number];
const RESULT_ALIAS: Record<string, Result> = {
  hit: "hit", land: "hit", lands: "hit", connect: "hit", block: "block", guard: "block", blocked: "block", parry: "parry", deflect: "parry",
  dodge: "dodge", duck: "dodge", evade: "dodge", sidestep: "dodge", whiff: "whiff", miss: "whiff", clash: "clash", disarm: "disarm",
  knockdown: "knockdown", down: "knockdown", ko: "knockdown", knockout: "knockdown", fall: "knockdown", knockout_comic: "knockout_comic", dizzy: "knockout_comic",
};
export const resultOfWord = (v: unknown): Result | undefined => (typeof v === "string" ? RESULT_ALIAS[v.trim().toLowerCase().replace(/[\s-]+/g, "_")] : undefined);
/** results where the blow reaches the body */
export const LANDS = new Set<Result>(["hit", "knockdown", "knockout_comic"]);
