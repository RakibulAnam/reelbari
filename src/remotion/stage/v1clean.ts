import type { Staging } from "./types";
import { MOODS, POSES } from "./rig";

/**
 * The v1 half of the staging contract, checked before anything plays it (cleanStaging in contract.ts checks the
 * v2 fields). A staging comes from the AI or from a saved edit, so any field may have any type: a set that is not an
 * object, an actor whose keys are a string, `fx: {}`, numbers like 1e308. Each would crash the player or every
 * render attempt. Here every v1 field is coerced or dropped, and lists are held to a budget so one staging cannot
 * make frames ten times slower:
 *  - sets: objects, with a `pieces` list (at most MAX_PIECES pieces, each with a string id and kind and a finite x)
 *  - shots: objects; `set` an index into sets; `cam` a non-empty list of keys with a finite t and a known size;
 *    `actors` at most MAX_ACTORS people, each a list of key objects with a finite t; `setKeys`, `fx`, `shakes`,
 *    `vfx` and `actions` lists of the right element type; `title` an object with text
 *  - every number anywhere in the staging finite and within ±1e10 (so no product overflows to Infinity)
 * A staging that already follows the contract is returned as the same object, so it plays exactly as before.
 */
export const V1_BUDGET = { actors: 12, keysPerActor: 24, pieces: 40, sets: 12, cam: 12, setKeys: 12, fx: 8, shakes: 12, vfx: 6, actions: 8 } as const;

const SIZES = new Set(["wide", "medium", "close", "two", "insert"]);
/** a planned key (`lens`) that says a size only the planner knows: the word an older reader has for it */
const PLANNED: Record<string, string> = { est: "wide", scale: "wide", full: "medium" };
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const LIMIT = 1e10;

/** every number finite and within ±LIMIT, recursively (depth-limited) */
function clampNumbers(v: unknown, depth = 0): unknown {
  if (typeof v === "number") return Number.isFinite(v) ? Math.max(-LIMIT, Math.min(LIMIT, v)) : 0;
  if (depth > 14 || !v || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map((x) => clampNumbers(x, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) out[k] = clampNumbers(x, depth + 1);
  return out;
}

const DEFAULT_SET = { place: "room", light: "day", wall: "#e9dcc4", floor: "#b98a5a", backdrop: "none", pieces: [] };

function cleanSet(s: unknown): Record<string, unknown> {
  if (!isObj(s)) return { ...DEFAULT_SET };
  const out: Record<string, unknown> = { ...s };
  out.pieces = (Array.isArray(s.pieces) ? s.pieces : [])
    .filter((p): p is Record<string, unknown> => isObj(p) && typeof p.id === "string" && typeof p.kind === "string" && num(p.x))
    .slice(0, V1_BUDGET.pieces);
  // a field of the wrong type is dropped (the stage has a default for each); a missing one is left missing
  for (const k of ["place", "light", "wall", "floor", "backdrop", "aim"]) if (s[k] !== undefined && typeof s[k] !== "string") delete out[k];
  return out;
}

const keyList = (v: unknown, cap: number) => (Array.isArray(v) ? v.filter((k): k is Record<string, unknown> => isObj(k) && num(k.t)).slice(0, cap) : undefined);

function cleanShot(sh: unknown, sets: number): Record<string, unknown> {
  if (!isObj(sh)) return { cam: [{ t: 0, size: "medium" }] };
  const out: Record<string, unknown> = { ...sh };
  out.set = num(sh.set) && Number.isInteger(sh.set) && sh.set >= 0 && sh.set < sets ? sh.set : 0;
  if (sh.set === undefined) delete out.set;
  const cam = keyList(sh.cam, V1_BUDGET.cam)?.map((k) => (isObj(k.lens) && !SIZES.has(k.size as string) ? { ...k, size: PLANNED[k.size as string] ?? "wide" } : k)).filter((k) => typeof k.size === "string" && SIZES.has(k.size));
  out.cam = cam?.length ? cam : [{ t: 0, size: "medium" }];
  if (sh.actors !== undefined) {
    if (!isObj(sh.actors)) delete out.actors;
    else {
      const actors: Record<string, unknown> = {};
      for (const [who, ks] of Object.entries(sh.actors)) {
        if (Object.keys(actors).length >= V1_BUDGET.actors) break;
        const list = keyList(ks, V1_BUDGET.keysPerActor);
        if (!list) continue;
        actors[who] = list.map((k) => {
          let key = k;
          if (k.look !== undefined && !(Array.isArray(k.look) && k.look.length === 2 && k.look.every(num))) key = (({ look: _l, ...rest }) => rest)(key);
          // a mood or pose the engine does not know (or an inherited name such as "toString") is dropped: the
          // actor keeps the one before, where a lookup of it would throw and lose the whole shot
          if (key.mood !== undefined && !(typeof key.mood === "string" && (MOODS as readonly string[]).includes(key.mood))) key = (({ mood: _m, ...rest }) => rest)(key);
          if (key.feel !== undefined && !(typeof key.feel === "string" && key.feel.length < 20)) key = (({ feel: _f, ...rest }) => rest)(key);
          if (key.pose !== undefined && !(typeof key.pose === "string" && Object.hasOwn(POSES, key.pose))) key = (({ pose: _p, ...rest }) => rest)(key);
          return key;
        });
      }
      out.actors = actors;
    }
  }
  const list = (key: string, cap: number, ok: (x: unknown) => boolean) => {
    if (sh[key] === undefined) return;
    if (!Array.isArray(sh[key])) { delete out[key]; return; }
    out[key] = (sh[key] as unknown[]).filter(ok).slice(0, cap);
  };
  list("setKeys", V1_BUDGET.setKeys, (x) => isObj(x) && num(x.t) && typeof x.piece === "string");
  list("fx", V1_BUDGET.fx, (x) => isObj(x) && num(x.t) && typeof x.text === "string" && typeof x.at === "string");
  list("shakes", V1_BUDGET.shakes, num);
  list("vfx", V1_BUDGET.vfx, (x) => isObj(x) && num(x.t) && typeof x.kind === "string");
  list("actions", V1_BUDGET.actions, (x) => isObj(x) && num(x.t) && typeof x.kind === "string");
  if (sh.title !== undefined && !(isObj(sh.title) && typeof sh.title.text === "string" && num(sh.title.t))) delete out.title;
  if (sh.weather !== undefined && typeof sh.weather !== "string") delete out.weather;
  if (sh.say !== undefined && sh.say !== null && typeof sh.say !== "string") delete out.say;
  return out;
}

/** The staging with its v1 fields made safe to play; the same object when nothing needed changing. Not a staging
 *  at all (not an object, or no shots list) gives undefined, so the caller stages the reel plainly. */
export function cleanStagingV1<T = Staging>(st: unknown): T | undefined {
  if (!isObj(st) || !Array.isArray(st.shots)) return undefined;
  const clamped = clampNumbers(st) as Record<string, unknown>;
  const sets = (Array.isArray(clamped.sets) ? clamped.sets : []).slice(0, V1_BUDGET.sets).map(cleanSet);
  const shots = (clamped.shots as unknown[]).map((sh) => cleanShot(sh, sets.length));
  const out = { ...clamped, sets, shots };
  // the same object when nothing changed: a valid staging plays (and caches) exactly as before
  return (JSON.stringify(out) === JSON.stringify(st) ? st : out) as T;
}
