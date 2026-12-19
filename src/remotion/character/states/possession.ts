import type { Pose } from "../../stage/rig";
import { noise } from "../../stage/seed";
import type { CastRecord, Staging } from "../../stage/types";
import { NORMAL_LIMITS, clampPose, limitsFor, type LimitProfile, type ToneLike } from "./limits";

/**
 * Possession (A2, MASTER §6 item 25): a spirit inhabits a body. The contract already carries it (`controlledBy` on an
 * actor key, `ghostShow` for how the spirit shows while inside: contract.ts validates both, safety/minor.ts and
 * safety/sacred.ts strip it from children and places of worship). This file is the player logic:
 *
 *  - the entry beat (the host jerks), the time inside, the exit beat (the host slumps, the spirit peels away);
 *  - what the spirit changes in the host: glowing eyes, no blinking, a posture (limp, stiff, hunched, swaying), a
 *    float above the ground, the horror limit profile (limits.ts) for joint ranges, all capped by the tone;
 *  - the VOICE: while possessed, the host's lines go through the spirit's voice chain (lib/voice EFFECTS ids:
 *    ghost_f, ghost_m, jinn), blended in over the entry. In a body swap (comedy) each voice stays with its mind.
 *
 * The host keeps face, costume and identity markers (rule 8): nothing here changes the look. Pure numbers and
 * closed form over the shot's own time, so any frame plays the same; nothing throws on bad input.
 */

/** the spirits and controllers the kit knows; each is a TYPE (folk canon describes them, our own designs) */
export const SPIRIT_KINDS = ["shakchunni", "petni", "mechho", "gechho", "jinn", "bhoot", "hypnotised", "swap"] as const;
export type SpiritKind = (typeof SPIRIT_KINDS)[number];
export type Posture = "limp" | "stiff" | "hunch" | "sway" | "normal";

export type ControllerProfile = {
  /** the lib/voice effect chain the host's lines go through (null: the controller's own voice, a body swap) */
  voice: string | null;
  /** eye glow colour; none for a hypnotised or swapped body (a spiral or nothing) */
  eye: string | null;
  posture: Posture;
  /** how high the possessed body floats at full horror, as a share of the profile's float */
  float: number;
  /** a spirit (horror limits may apply) or a comic controller (never horror) */
  spirit: boolean;
  /** what a renderer shows of the spirit while inside, when the key gives no ghostShow */
  show: "none" | "double" | "shadow" | "eyes";
};
export const CONTROLLERS: Record<SpiritKind, ControllerProfile> = {
  shakchunni: { voice: "ghost_f", eye: "#9ff7c8", posture: "sway", float: 0.6, spirit: true, show: "double" },
  petni: { voice: "ghost_f", eye: "#d9f6ff", posture: "limp", float: 1, spirit: true, show: "double" },
  mechho: { voice: "ghost_m", eye: "#bfe9ff", posture: "hunch", float: 0.3, spirit: true, show: "eyes" },
  gechho: { voice: "ghost_m", eye: "#c9ff8a", posture: "stiff", float: 0.8, spirit: true, show: "shadow" },
  jinn: { voice: "jinn", eye: "#ffb347", posture: "stiff", float: 0.9, spirit: true, show: "eyes" },
  bhoot: { voice: "ghost_m", eye: "#e8fbff", posture: "limp", float: 0.7, spirit: true, show: "double" },
  hypnotised: { voice: null, eye: null, posture: "stiff", float: 0, spirit: false, show: "none" },
  swap: { voice: null, eye: null, posture: "normal", float: 0, spirit: false, show: "none" },
};

const ALIAS: [RegExp, SpiritKind][] = [
  [/shak|sankh|শাকচুন্নি|শাঁকচুন্নি/i, "shakchunni"], [/petn|petni|পেত্নী|পেত্নি/i, "petni"], [/mech|machh|মেছো/i, "mechho"],
  [/gech|tree_?ghost|গেছো/i, "gechho"], [/jinn|djinn|genie|জিন|জ্বীন/i, "jinn"], [/hypno|trance|সম্মোহ/i, "hypnotised"],
  [/swap|switch/i, "swap"], [/bhoot|bhut|ghost|spirit|ভূত|প্রেত/i, "bhoot"],
];
/**
 * What kind of controller an id is: from its cast record (role or canon, "folk.shakchunni"), else from its own id
 * ("petni2"), else a generic bhoot. A controller who is plainly a person (no spirit word anywhere) is `hypnotised`
 * when the host is not, so a stage hypnotist works without saying so.
 */
export function spiritKindOf(controller: string, cast?: readonly CastRecord[] | null): SpiritKind {
  const rec = Array.isArray(cast) ? cast.find((c) => c && c.id === controller) : undefined;
  for (const text of [rec?.canon, rec?.role, controller]) {
    if (typeof text !== "string" || !text) continue;
    if ((SPIRIT_KINDS as readonly string[]).includes(text)) return text as SpiritKind;
    for (const [re, k] of ALIAS) if (re.test(text)) return k;
  }
  return rec?.role ? "hypnotised" : "bhoot";
}

/** one actor key's possession fields at its shot time (contract ActorKey) */
export type PossessionKey = { t: number; controlledBy?: string | null; ghostShow?: string; limits?: unknown };

export type PossessionCtx = {
  /** the shot's tone (stage/tone.ts toneAt) */
  tone?: ToneLike | null;
  /** the host is a child: never possessed (rule 22, 35); returns null */
  minor?: boolean;
  /** the shot is in a place of worship: never possessed (rule 4); returns null */
  sacred?: boolean;
  cast?: readonly CastRecord[] | null;
  /** seconds the shot lasts (the entry and exit beats are timed in seconds, not shares of the shot) */
  sec?: number;
  /** the reel seed, for the shiver */
  seed?: number;
};

export type PossessionNow = {
  host: string;
  controller: string;
  kind: SpiritKind;
  phase: "entering" | "in" | "leaving";
  /** 0..1 how fully the spirit is in (ramps over the entry, falls over the exit) */
  amount: number;
  /** 0..1 the entry jolt (peaks a few frames into the entry): a renderer may add a flash or a trail */
  jerk: number;
  /** 0..1 the exit slump */
  slump: number;
  eye: { color: string; strength: number } | null;
  /** rig pixels above the spot */
  float: number;
  posture: Posture;
  show: "none" | "double" | "shadow" | "eyes";
  /** the double exposure lags the host by this many frames, so it peels off on fast moves */
  lagFrames: number;
  /** blinking is off while a spirit is in */
  blink: boolean;
  limits: LimitProfile;
  /** the voice: whose mind speaks, which chain, how much of it (0..1), and whether the chain switched on */
  voice: { mind: string; chain: string | null; blend: number; switched: boolean };
};

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ENTRY_SEC = 0.6, EXIT_SEC = 0.8;

/**
 * The possession state of `host` at shot time `t` (0..1), from its keys in this shot. The newest key at or before
 * `t` that names `controlledBy` decides who is in; `null` hands the body back (the exit beat plays from that key).
 * Returns null when nobody is in (and no exit is still playing), and always for a child or a place of worship.
 */
export function possessionAt(host: string, keys: readonly PossessionKey[] | null | undefined, t: number, ctx: PossessionCtx = {}): PossessionNow | null {
  if (!Array.isArray(keys) || !keys.length || ctx.minor || ctx.sacred) return null;
  const sec = typeof ctx.sec === "number" && ctx.sec > 0 ? ctx.sec : 4;
  const sorted = keys.filter((k) => k && Number.isFinite(k.t)).slice().sort((a, b) => a.t - b.t);
  let controller: string | null = null, since = 0, prev: string | null = null, leftAt = -1, show: string | undefined, want: unknown;
  for (const k of sorted) {
    if (k.t > t) break;
    if (k.ghostShow !== undefined) show = k.ghostShow;
    if (k.limits !== undefined) want = k.limits;
    if (k.controlledBy === undefined) continue;
    const next = typeof k.controlledBy === "string" && k.controlledBy && k.controlledBy !== host ? k.controlledBy : null;
    if (next === controller) continue;
    if (next === null) { prev = controller; leftAt = k.t; } else { since = k.t; leftAt = -1; }
    controller = next;
  }
  // after the exit key the spirit is still leaving for EXIT_SEC
  const leaving = !controller && prev && leftAt >= 0 && (t - leftAt) * sec < EXIT_SEC;
  const who = controller ?? (leaving ? prev : null);
  if (!who) return null;
  const kind = spiritKindOf(who, ctx.cast);
  const prof = CONTROLLERS[kind];
  const inSec = (t - since) * sec, outSec = leaving ? (t - leftAt) * sec : 0;
  const amount = leaving ? clamp01(1 - outSec / EXIT_SEC) : clamp01(inSec / ENTRY_SEC);
  const phase: PossessionNow["phase"] = leaving ? "leaving" : inSec < ENTRY_SEC ? "entering" : "in";
  const jerk = phase === "entering" ? Math.sin(Math.PI * clamp01(inSec / 0.25)) * (inSec < 0.25 ? 1 : 0) : 0;
  const slump = leaving ? Math.sin(Math.PI * 0.5 * clamp01(outSec / EXIT_SEC)) : 0;
  // a comic controller never takes horror limits, whatever was asked
  const limits = prof.spirit ? limitsFor({ want, body: "possessed", tone: ctx.tone }) : limitsFor({ want: want === "cartoon_stretch" ? want : undefined, body: "person", tone: ctx.tone });
  const glowCap = prof.spirit ? Math.max(0.35, limits.glow) : 0;
  const eye = prof.eye && glowCap > 0 ? { color: prof.eye, strength: glowCap * amount } : null;
  const showOk = (v: unknown): v is PossessionNow["show"] => v === "none" || v === "double" || v === "shadow" || v === "eyes";
  const mind = kind === "swap" ? who : prof.voice ? host : who;
  return {
    host, controller: who, kind, phase, amount, jerk, slump, eye,
    float: Math.round(limits.float * prof.float * amount), posture: prof.posture,
    show: showOk(show) ? show : prof.show, lagFrames: 2 + Math.round(amount),
    blink: !(prof.spirit && amount > 0.5), limits,
    voice: { mind, chain: prof.voice, blend: prof.voice ? amount : 0, switched: !!prof.voice && amount >= 0.5 },
  };
}

/**
 * The host's pose with the spirit in it: the posture blended in by `amount`, the entry jolt, the exit slump, a slow
 * seeded shiver and the float, then kept inside the limit profile. `sec` is the time into the shot in seconds.
 */
export function possessedPose(base: Pose, p: PossessionNow | null, sec: number, seed = 0): Pose {
  if (!p) return base;
  const a = p.amount, lim = p.limits;
  const m = (x: number, y: number) => x + (y - x) * a;
  let pose: Pose = { ...base, armN: [...base.armN] as [number, number], armF: [...base.armF] as [number, number], legN: [...base.legN] as [number, number], legF: [...base.legF] as [number, number] };
  const wob = noise(seed, `possess.${p.host}`, sec * 0.7);
  switch (p.posture) {
    case "limp": pose = { ...pose, lean: m(pose.lean, 10), head: m(pose.head, 26 + wob * 6), armN: [m(pose.armN[0], 4), m(pose.armN[1], 6)], armF: [m(pose.armF[0], -2), m(pose.armF[1], 2)] }; break;
    case "stiff": pose = { ...pose, lean: m(pose.lean, -3), head: m(pose.head, -4), armN: [m(pose.armN[0], 2), m(pose.armN[1], 2)], armF: [m(pose.armF[0], -2), m(pose.armF[1], -2)] }; break;
    case "hunch": pose = { ...pose, lean: m(pose.lean, 22), head: m(pose.head, -18), armN: [m(pose.armN[0], 40), m(pose.armN[1], 70)], armF: [m(pose.armF[0], 34), m(pose.armF[1], 64)] }; break;
    case "sway": pose = { ...pose, lean: m(pose.lean, wob * 8), head: m(pose.head, 18 + wob * 14), armN: [m(pose.armN[0], 70), m(pose.armN[1], 86)] }; break;
    default: break;
  }
  // horror: the head keeps turning past where a person's would stop, slowly (only within the profile)
  if (lim.name === "horror") pose.head += a * Math.max(0, lim.headTurn - 45) * 0.5 * (0.6 + 0.4 * Math.sin(sec * 0.9));
  if (lim.name === "horror" && lim.kneeBack > 20) { pose.legN = [pose.legN[0], pose.legN[0] + lim.kneeBack * 0.4 * a]; }
  if (p.jerk > 0) { pose.lean -= 14 * p.jerk; pose.head -= 20 * p.jerk; pose.armN = [pose.armN[0] + 40 * p.jerk, pose.armN[1] + 50 * p.jerk]; pose.armF = [pose.armF[0] + 36 * p.jerk, pose.armF[1] + 44 * p.jerk]; }
  if (p.slump > 0) { pose.lean += 16 * p.slump; pose.head += 20 * p.slump; pose.hip -= 10 * p.slump; }
  pose.hip += p.float + lim.jitter * noise(seed, `shiver.${p.host}`, sec * 6) * a;
  return clampPose(pose, lim);
}

/**
 * The voice a possessed host speaks with: whose preset (the host's, or in a body swap the controller's mind) and the
 * effect chain to add. A line by somebody who is not possessed comes back unchanged.
 */
export function possessedVoice(speaker: string, p: PossessionNow | null, baseEffects: readonly string[] = []): { voiceOf: string; effects: string[]; switched: boolean } {
  if (!p || p.host !== speaker || !p.voice.switched) return { voiceOf: p && p.kind === "swap" && p.host === speaker ? p.voice.mind : speaker, effects: [...baseEffects], switched: false };
  const effects = p.voice.chain && !baseEffects.includes(p.voice.chain) ? [...baseEffects, p.voice.chain] : [...baseEffects];
  return { voiceOf: p.voice.mind, effects, switched: true };
}

/**
 * The shot-level rules of possession (rule 35), as repairs on a staging: one controller per host (a controller may
 * not itself be possessed), at most two possessed bodies per shot, never a child (`minors`), never in a shot listed
 * in `sacredShots`, and no spirit possession at all in a gentle or grave shot (`toneOf(i)` says; the body-swap and
 * hypnotised comedy controllers are still allowed there). Returns a new staging (or the same object when nothing
 * changed) and the notes.
 */
export function checkPossession(staging: Staging, opts: { minors?: Set<string>; sacredShots?: Set<number>; toneOf?: (shot: number) => ToneLike | null } = {}): { staging: Staging; notes: string[] } {
  const notes: string[] = [];
  if (!staging || !Array.isArray(staging.shots)) return { staging, notes };
  let changed = false;
  const shots = staging.shots.map((sh, i) => {
    if (!sh || !sh.actors || typeof sh.actors !== "object") return sh;
    const tone = opts.toneOf?.(i) ?? null;
    const calm = tone ? tone.register === "grave" || (tone.intensity ?? 1) === 0 : false;
    const hosts: string[] = [];
    let dirty = false;
    const actors: typeof sh.actors = {};
    // controllers that are themselves possessed in this shot cannot control anybody (one controller per host)
    const possessed = new Set(Object.entries(sh.actors).filter(([, ks]) => Array.isArray(ks) && ks.some((k) => k && typeof k.controlledBy === "string" && k.controlledBy)).map(([w]) => w));
    for (const [who, ks] of Object.entries(sh.actors)) {
      if (!Array.isArray(ks)) { actors[who] = ks; continue; }
      actors[who] = ks.map((k) => {
        if (!k || typeof k.controlledBy !== "string" || !k.controlledBy) return k;
        const by = k.controlledBy;
        const kind = spiritKindOf(by, staging.cast);
        let why = "";
        if (opts.minors?.has(who)) why = `${who} is a child and is never possessed (rule 35)`;
        else if (opts.sacredShots?.has(i)) why = "no possession in a place of worship (rule 4)";
        else if (possessed.has(by)) why = `${by} is possessed too; a host has one controller (rule 35)`;
        else if (calm && CONTROLLERS[kind].spirit) why = `a ${tone?.register === "grave" ? "grave" : "gentle"} shot has no spirit possession`;
        else if (!hosts.includes(who) && hosts.length >= 2) why = "at most two possessed bodies per shot (rule 35)";
        if (why) { dirty = true; notes.push(`scene ${i + 1}: ${why}; ${who} was left as themself`); const { controlledBy: _drop, ...rest } = k; void _drop; return rest; }
        if (!hosts.includes(who)) hosts.push(who);
        return k;
      });
    }
    if (!dirty) return sh;
    changed = true;
    return { ...sh, actors };
  });
  return { staging: changed ? { ...staging, shots } : staging, notes };
}

export { NORMAL_LIMITS };
