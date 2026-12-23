import type { Pose } from "../../stage/rig";
import type { Staging } from "../../stage/types";

/**
 * Persistent body states (A16c, MASTER §2.2 and §6 item 25): things that happen to a character and STAY until the
 * story removes them. Somebody falls in the pond in scene 2 and is still dripping in scene 3; a torn sleeve, a
 * bandage, a cartoon black eye, mud to the knees, haldi on the cheeks, being tired, limping, carrying an umbrella
 * from shot to shot. The timeline is the source of truth: a state is set on an actor key and carried through every
 * later shot until a key removes it (or its `for` shots run out).
 *
 * The director writes it on any actor key, in whichever form comes naturally (all lenient, never throws):
 *   state: "wet"                     add one          state: ["muddy", "torn_sleeve"]   add several
 *   state: "-wet"  or "dry"          remove one       state: "clear"                     remove all
 *   state: "holding:umbrella"        carry a thing    state: { add: ["bandaged:head"], remove: ["wet"], for: 2 }
 * Also read: `states` as a synonym. Standing deep in water (`depth` ≥ 0.35 on a key) makes a person wet.
 * Old timelines have no `state` and get empty sets everywhere, so nothing changes for them.
 *
 * Respect: a black eye and a bandage are cartoon marks (a purple ring, a white wrap with a cross), never a wound;
 * nothing here can draw blood (rule 15). An injured child is shown only as a bandage or tired, never a black eye or
 * a limp from being struck (rule 22): `trackStates` drops those for minors, with a note.
 */

export const BODY_STATES = ["wet", "muddy", "torn", "bandaged", "black_eye", "tired", "limp", "holud", "stained", "holding"] as const;
export type BodyState = (typeof BODY_STATES)[number];
export const BANDAGE_SPOTS = ["head", "arm", "leg", "hand"] as const;
export type BandageSpot = (typeof BANDAGE_SPOTS)[number];

/** the states of one body at one moment */
export type StateSet = {
  /** 0..1: soaked .. damp (a shot after the soaking it is still 1; renderers may fade it with `dryAt`) */
  wet?: number;
  muddy?: number;
  /** which sleeve or trouser leg is torn */
  torn?: "sleeve" | "leg";
  bandaged?: BandageSpot;
  black_eye?: boolean;
  tired?: boolean;
  limp?: boolean;
  /** haldi on the cheeks and arms (gaye holud) */
  holud?: boolean;
  /** tea or paint on the hands */
  stained?: boolean;
  /** a thing carried from shot to shot (a designed thing's id or a rig item) */
  holding?: string;
};

const ALIASES: Record<string, string> = {
  soaked: "wet", drenched: "wet", dripping: "wet", ভেজা: "wet", mud: "muddy", dirty: "muddy", কাদা: "muddy",
  torn_sleeve: "torn:sleeve", torn_shirt: "torn:sleeve", ripped: "torn:sleeve", torn_pants: "torn:leg", torn_leg: "torn:leg", ছেঁড়া: "torn:sleeve",
  bandage: "bandaged", bandaged_head: "bandaged:head", bandaged_arm: "bandaged:arm", bandaged_leg: "bandaged:leg", bandaged_hand: "bandaged:hand", ব্যান্ডেজ: "bandaged",
  blackeye: "black_eye", "black-eye": "black_eye", shiner: "black_eye", bruised: "black_eye",
  exhausted: "tired", sleepy: "tired", ক্লান্ত: "tired", injured: "limp", hurt_leg: "limp", limping: "limp", খোঁড়া: "limp",
  haldi: "holud", holud_smeared: "holud", turmeric: "holud", হলুদ: "holud", stain: "stained", hold: "holding", carrying: "holding",
};
/** a removal by its opposite word */
const OPPOSITES: Record<string, BodyState> = { dry: "wet", clean: "muddy", washed: "muddy", mended: "torn", healed: "bandaged", rested: "tired", empty_handed: "holding" };

type Token = { state: BodyState; arg?: string };
/** one written state ("torn_sleeve", "bandaged:head", "holding:umbrella") as a state and its argument */
export function readToken(raw: unknown): Token | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim().toLowerCase().replace(/\s+/g, "_").slice(0, 48);
  if (!s) return null;
  s = ALIASES[s] ?? s;
  const [head, ...rest] = s.split(":");
  const name = ALIASES[head]?.split(":")[0] ?? head;
  if (!(BODY_STATES as readonly string[]).includes(name)) return null;
  const arg = rest.join(":").replace(/[^a-z0-9_ঀ-৿.-]/g, "").slice(0, 32) || ALIASES[head]?.split(":")[1];
  return { state: name as BodyState, ...(arg ? { arg } : {}) };
}

export type StateDelta = { add: Token[]; remove: BodyState[]; clear: boolean; for?: number };
/** Reads a key's `state` (or `states`) in any of the written forms above. Unknown words are skipped with a note. */
export function readDelta(raw: unknown, notes: string[] = []): StateDelta | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const d: StateDelta = { add: [], remove: [], clear: false };
  const one = (v: unknown, into: "add" | "remove") => {
    if (typeof v !== "string") return;
    const s = v.trim().toLowerCase();
    if (s === "clear" || s === "none" || s === "reset") { d.clear = true; return; }
    if (s.startsWith("-") || s.startsWith("!")) { const t = readToken(s.slice(1)); if (t) d.remove.push(t.state); else notes.push(`state: unknown "${v}"`); return; }
    if (OPPOSITES[s]) { d.remove.push(OPPOSITES[s]); return; }
    const t = readToken(s);
    if (!t) { notes.push(`state: unknown "${v}"`); return; }
    if (into === "add") d.add.push(t); else d.remove.push(t.state);
  };
  if (typeof raw === "string") raw.split(/[,+]/).forEach((s) => one(s, "add"));
  else if (Array.isArray(raw)) raw.slice(0, 8).forEach((s) => one(s, "add"));
  else if (typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const lst = (v: unknown) => (Array.isArray(v) ? v.slice(0, 8) : v === undefined ? [] : [v]);
    lst(o.add).forEach((s) => one(s, "add"));
    lst(o.remove).forEach((s) => one(s, "remove"));
    if (o.clear === true) d.clear = true;
    const f = typeof o.for === "number" && Number.isFinite(o.for) ? Math.round(o.for) : undefined;
    if (f !== undefined && f >= 1) d.for = Math.min(f, 50);
  } else return null;
  return d.add.length || d.remove.length || d.clear ? d : null;
}

/** applies a delta to a set; `until` collects the shot index a timed state ends after */
function apply(set: StateSet, d: StateDelta, shot: number, until: Record<string, number>): StateSet {
  let out: StateSet = d.clear ? {} : { ...set };
  if (d.clear) for (const k of Object.keys(until)) delete until[k];
  for (const r of d.remove) { const { [r]: _x, ...rest } = out; void _x; out = rest; delete until[r]; }
  for (const { state, arg } of d.add) {
    switch (state) {
      case "wet": out.wet = 1; break;
      case "muddy": out.muddy = Math.min(1, (out.muddy ?? 0) + 0.6); break;
      case "torn": out.torn = arg === "leg" ? "leg" : "sleeve"; break;
      case "bandaged": out.bandaged = (BANDAGE_SPOTS as readonly string[]).includes(arg ?? "") ? (arg as BandageSpot) : "head"; break;
      case "holding": if (arg) out.holding = arg; break;
      default: out[state] = true;
    }
    if (d.for) until[state] = shot + d.for - 1;
  }
  return out;
}

type Change = { t: number; set: StateSet };
/** the states of every actor through the reel: at the start of each shot, and each change inside it */
export type StateTrack = { shots: Record<string, { start: StateSet; changes: Change[] }>[]; notes: string[] };

const MINOR_BLOCKED: BodyState[] = ["black_eye", "limp"];

/**
 * Walks the timeline once and records every actor's states. A linked shot (`link.of`: a replay or a branch)
 * starts from the states its source shot started with (MASTER §1.9.1: a branch restores persistent states), then
 * the timeline continues from wherever the linked shot ends. `minors` are ids of children (contract minorsOf).
 */
export function trackStates(staging: Pick<Staging, "shots"> | null | undefined, minors: Set<string> = new Set()): StateTrack {
  const notes: string[] = [];
  const shots = Array.isArray(staging?.shots) ? staging!.shots : [];
  const now: Record<string, StateSet> = {};
  const until: Record<string, Record<string, number>> = {};
  const startOf: Record<number, Record<string, StateSet>> = {};
  const out: StateTrack["shots"] = [];
  shots.forEach((sh, i) => {
    // timed states that ran out before this shot
    for (const [w, u] of Object.entries(until)) for (const [s, last] of Object.entries(u)) if (last < i && now[w]) { const { [s as BodyState]: _x, ...rest } = now[w]; void _x; now[w] = rest; delete u[s]; }
    const link = sh?.link && typeof sh.link.of === "string" ? shots.findIndex((s) => s?.id === sh.link!.of) : -1;
    if (link >= 0 && link < i && startOf[link]) for (const [w, s] of Object.entries(startOf[link])) now[w] = { ...s };
    startOf[i] = Object.fromEntries(Object.entries(now).map(([w, s]) => [w, { ...s }]));
    const rec: StateTrack["shots"][number] = {};
    const who = new Set([...Object.keys(now), ...Object.keys(sh?.actors ?? {})]);
    for (const w of who) {
      const start = { ...(now[w] ?? {}) };
      const changes: Change[] = [];
      const keys = Array.isArray(sh?.actors?.[w]) ? [...sh!.actors![w]].filter((k) => k && Number.isFinite(k.t)).sort((a, b) => a.t - b.t) : [];
      let cur = start;
      for (const k of keys) {
        const r = k as unknown as Record<string, unknown>;
        let d = readDelta(r.state ?? r.states, notes);
        // standing deep in water soaks you
        if (typeof r.depth === "number" && r.depth >= 0.35 && !cur.wet) d = { add: [...(d?.add ?? []), { state: "wet" }], remove: d?.remove ?? [], clear: d?.clear ?? false };
        if (!d) continue;
        if (minors.has(w)) {
          const kept = d.add.filter((a) => !MINOR_BLOCKED.includes(a.state));
          if (kept.length !== d.add.length) notes.push(`scene ${i + 1}: ${w} is a child; no black eye or limp from harm (rule 22)`);
          d = { ...d, add: kept };
        }
        cur = apply(cur, d, i, (until[w] ??= {}));
        changes.push({ t: Math.max(0, Math.min(1, k.t)), set: cur });
      }
      now[w] = cur;
      if (Object.keys(start).length || changes.length) rec[w] = { start, changes };
    }
    out.push(rec);
  });
  return { shots: out, notes };
}

/** The states of `who` at shot time t (an empty set when nothing was ever set). */
export function statesAt(track: StateTrack | null | undefined, shot: number, who: string, t: number): StateSet {
  const r = track?.shots?.[shot]?.[who];
  if (!r) return {};
  let s = r.start;
  for (const c of r.changes) { if (c.t > t) break; s = c.set; }
  return s;
}

/** the states somebody can SEE, as words for the body's recipe (recipe/body.ts draws them, in every style) */
export function bodyMarks(s: StateSet, eye?: { color: string; strength: number } | null): string[] {
  const out: string[] = [];
  if (s.wet) out.push("wet"); if (s.muddy) out.push(`muddy:${s.muddy > 0.8 ? 1 : 0.5}`); if (s.torn) out.push(`torn:${s.torn}`); if (s.bandaged) out.push(`bandaged:${s.bandaged}`);
  if (s.black_eye) out.push("black_eye"); if (s.holud) out.push("holud"); if (s.stained) out.push("stained"); if (eye && eye.strength > 0.3) out.push(`possessed:${eye.color}`);
  return out;
}

/** How wet a body still looks `shotsSince` shots after it was soaked: dripping, then damp, then dry-looking. */
export const dryAt = (shotsSince: number) => Math.max(0.25, 1 - Math.max(0, shotsSince) * 0.25);

/**
 * A pose with the body's states in it: tired droops the head and shoulders; a limp dips the hip on the hurt leg's
 * step (pass the walk phase 0..1 while walking) and slows nothing else; a bandaged arm is held in. Never changes a
 * pose for an empty set (the same object comes back).
 */
export function statePose(p: Pose, s: StateSet, walkPhase?: number): Pose {
  if (!s || (!s.tired && !s.limp && s.bandaged !== "arm")) return p;
  let out: Pose = { ...p, armN: [...p.armN] as [number, number], armF: [...p.armF] as [number, number], legN: [...p.legN] as [number, number], legF: [...p.legF] as [number, number] };
  if (s.tired) out = { ...out, lean: out.lean + 6, head: out.head + 10, hip: out.hip - 4, armN: [out.armN[0] * 0.8, out.armN[1] * 0.8], armF: [out.armF[0] * 0.8, out.armF[1] * 0.8] };
  if (s.limp && typeof walkPhase === "number" && Number.isFinite(walkPhase)) {
    // the weight comes off the hurt (far) leg fast: a dip and a lean on that half of the cycle
    const on = Math.max(0, Math.sin(walkPhase * Math.PI * 2));
    out = { ...out, hip: out.hip - 10 * on, lean: out.lean + 6 * on, legF: [out.legF[0] * 0.6, out.legF[1] * 0.6] };
  } else if (s.limp) out = { ...out, legF: [out.legF[0] - 6, out.legF[1] - 10], lean: out.lean - 2 };
  if (s.bandaged === "arm") out = { ...out, armF: [30, 112] };
  return out;
}
