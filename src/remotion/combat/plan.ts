import type { SceneTimeline } from "../schema";
import { grappleRefused, minorsOf } from "../stage/contract";
import { eraAt } from "../stage/eras";
import { REGISTER_MAX, toneAt } from "../stage/tone";
import { GRAPPLE_KINDS, type CombatBeat, type GrappleKind, type Intensity, type Register, type Staging } from "../stage/types";
import { HOLD_FRAMES, LANDS, MOVES, isStrike, moveOfWord, resultOfWord, strikeFor, weaponOf, weaponThing, type HoldMove, type Move, type Result, type Strike, type Weapon } from "./moves";
import { PatchBuilder, clamp, draw, fin, ident, ids, pickOf, r3, type Lang, type ShotPatch } from "./patch";

/**
 * COMBAT BY INTENSITY (MASTER item 37, A8, §1.7.3, §1.7.8): a fight written as a few words of intent becomes a
 * choreography the stages already play. The planner is pure: the same ask, tone and seed give the same fight.
 *
 *   planFight({ fighters: ["mango", "tiger"], intensity: "action", weapon: "stick", winner: "mango" }, ctx)
 *
 * INTENSITY is the reel's tone, never more (rule 29): the asked level is capped by the shot's tone (people's cap,
 * the register's ceiling, a child on screen, a locked era), so "epic" in a comic reel is slapstick.
 *   0 playful    no blow reaches a body: swings that miss, ducks, blocks, a chase, laughter (kids' pillow play)
 *   1 slapstick  bonks with stars and sound words, comic pratfalls, a shove; a wooden sword never lands
 *   2 action     impacts with no injury, knockdowns, the screen shakes, a whip pan, a punch-in on the last blow
 *   3 epic       the decisive blow is decisive and implied: slow motion on the big hit (an instant replay is
 *                suggested), a blade's blow is a cut-away on its active frame
 *
 * RESPECT (§3.3): no fight in a place of worship (rules 4–8); real people never fight (rule 26); an adult never
 * strikes a child (rule 22): the blow becomes a scolding finger and a flinch; children only play (a pillow fight,
 * no blow lands); a woman is never the comic target of a landing blow (she dodges, he sprawls); grapples are checked
 * by the contract's own grappleRefused. Never graphic: no blood or wound vfx exist here at all.
 *
 * OUTPUT (patch.ts ShotPatch): `hit` and `fall` actions (action.ts: wind-up, strike, stagger, contact bus), the
 * fight's `combat` beats (grapple.ts plays shoves, throws, slams, tackles, pins; strikes keep their slot there),
 * actor keys (stance, block, dodge, threat poses), at most two `dx` curves (dodges and lunges), camera keys with
 * moves (camera2.ts: two-shot, whip, punch, crash), shakes, comic marks for blocks and dodges (comic.tsx),
 * vfx (stars, sparks, bolt), props to hold (lathi, sword, wand, pillow), camera hints and, at epic, an instant
 * replay shot in slow motion.
 */

export const LEVELS = ["playful", "slapstick", "action", "epic"] as const;
export type Level = (typeof LEVELS)[number];
const LEVEL_ALIAS: Record<string, Intensity> = { playful: 0, play: 0, gentle: 0, none: 0, slapstick: 1, comic: 1, comedy: 1, cartoon: 1, action: 2, fight: 2, impact: 2, epic: 3, decisive: 3, stylised: 3, stylized: 3, heroic: 3 };
export function levelOf(v: unknown, d: Intensity = 1): Intensity {
  if (typeof v === "number" && Number.isFinite(v)) return clamp(Math.round(v), 0, 3) as Intensity;
  return typeof v === "string" ? LEVEL_ALIAS[v.trim().toLowerCase()] ?? d : d;
}

export type FightPerson = { minor?: boolean; female?: boolean; real?: boolean };
export type FightCtx = {
  /** the shot's length in frames (default 90) and fps (default 30) */
  len?: number; fps?: number;
  seed?: number | string;
  /** the shot's tone (tone.ts toneAt): register and how much may be shown to people */
  tone?: { register?: Register; intensity?: Intensity; cap?: { people?: Intensity } };
  /** who is who: children, women (for the comic-target rule), real people (never fight) */
  people?: Record<string, FightPerson>;
  /** "worship", "mosque", "temple", "mazar"...: a sacred place refuses any fight */
  place?: string;
  /** an id other shots may link to (the epic replay links to it) */
  shotId?: string;
  lang?: Lang;
};
export type FightBeatAsk = { by?: string; move?: string; result?: string; grapple?: { kind?: string } };
export type FightAsk = {
  fighters: string[];
  intensity?: Level | Intensity | string;
  /** one weapon for both, or one per fighter */
  weapon?: string | Record<string, string>;
  /** the beats as written, or how many to make up (default by intensity, ≤ 8) */
  beats?: FightBeatAsk[] | number;
  winner?: string;
  /** span in the shot (0..1) */
  t?: number; d?: number;
  rhythm?: "even" | "build" | "stop";
  /** where the fighters stand ([a, b] spots, default the back row's two middle spots); false: leave them be */
  spots?: [string, string] | false;
  /** allow a made-up fight to include a shove or a throw (default true for fists) */
  grapples?: boolean;
};

const SACRED = /^(worship|mosque|masjid|temple|mandir|church|pagoda|gurdwara|mazar|dargah|eidgah|akhra|shrine|puja|jamaat|ijtema)/;
const DEFAULT_BEATS: Record<Intensity, number> = { 0: 3, 1: 4, 2: 5, 3: 6 };

/** the beat as planned: who, at what, which move, what happened, and the shot frames it lives in */
export type PlannedBeat = { by: string; on: string; move: Move; result: Result | "threat"; s: number; active: number; e: number; grapple?: GrappleKind; note?: string };
export type FightPlan = ShotPatch & { level: Intensity; beats: PlannedBeat[]; refused?: string };

/**
 * The context of a shot of a real reel: its length, tone (with the era and child locks), seed, and who is a child
 * or a woman. A convenience for callers that hold a timeline; planFight works with any FightCtx.
 */
export function fightCtxFor(tl: SceneTimeline, index: number, sceneFrames?: readonly number[]): FightCtx {
  try {
    const st = tl.staging as Staging | undefined;
    const minors = minorsOf(tl.characters, st?.cast);
    const shot = st?.shots?.[index];
    const onScreen = Object.keys(shot?.actors ?? {});
    const tone = toneAt(st?.tone, index, eraAt(st?.eras, index).era, onScreen.some((w) => minors.has(w)));
    const people: Record<string, FightPerson> = {};
    for (const c of tl.characters ?? []) people[c.id] = { ...(minors.has(c.id) ? { minor: true } : {}), ...(c.gender === "female" ? { female: true } : {}) };
    for (const m of minors) people[m] = { ...(people[m] ?? {}), minor: true };
    return { len: sceneFrames?.[index] ?? 90, fps: tl.fps || 30, seed: `${st?.seed ?? 0}:${shot?.seedKey ?? index}`, tone: { register: tone.register, intensity: tone.intensity, cap: { people: tone.cap.people } }, people, ...(shot?.id ? { shotId: shot.id } : {}), lang: tl.language === "en" ? "en" : "bn" };
  } catch {
    return {};
  }
}

/** the level the shot may show: the ask, capped by the tone's people cap and its register's ceiling */
export function cappedLevel(ask: unknown, tone: FightCtx["tone"]): Intensity {
  const want = levelOf(ask, 1);
  const reg: Register = tone?.register && tone.register in REGISTER_MAX ? tone.register : "comic";
  const cap = Math.min(fin(tone?.intensity, 1), fin(tone?.cap?.people, fin(tone?.intensity, 1)), REGISTER_MAX[reg]);
  return clamp(Math.min(want, cap), 0, 3) as Intensity;
}

/** Plans a fight. Never throws: junk in gives an empty patch with a note. */
export function planFight(ask: FightAsk, ctx: FightCtx = {}): FightPlan {
  const b = new PatchBuilder();
  const empty = (why: string): FightPlan => ({ ...b.note(why).done(), level: 0, beats: [], refused: why });
  try {
    const fighters = ids(ask?.fighters, 8);
    if (fighters.length < 2) return empty("a fight needs two fighters");
    const people = ctx.people ?? {};
    const P = (id: string): FightPerson => people[id] ?? {};
    if (ctx.place && SACRED.test(ctx.place.trim().toLowerCase())) return empty("no fighting in a place of worship (rules 4-8); the fight was left out");
    const real = fighters.find((f) => P(f).real);
    if (real) return empty(`${real} is a real person: real people are never drawn fighting (rule 26)`);
    if (fighters.length > 2) b.note(`a fight plays two fighters at a time; ${fighters.slice(2).join(", ")} watch`);
    const [A, B] = fighters;
    const len = Math.max(20, Math.round(fin(ctx.len, 90))), fps = Math.max(1, fin(ctx.fps, 30));
    const seed = ctx.seed ?? `${A}:${B}`;
    const register: Register = ctx.tone?.register ?? "comic";
    const comic = register === "comic";
    const kids = [A, B].filter((f) => P(f).minor);
    let level = cappedLevel(ask?.intensity, ctx.tone ?? { register: "comic", intensity: 1, cap: { people: 1 } });
    if (levelOf(ask?.intensity, 1) > level) b.note(`the tone shows at most ${["playful", "slapstick", "action", "epic"][level]} here`);
    if (kids.length) { if (level > 0) b.note("a child is in the fight: nobody lands a blow (rule 22)"); level = 0; }

    // ── weapons ──
    const wOf = (who: string): Weapon => {
      const w = typeof ask?.weapon === "object" && ask.weapon ? weaponOf((ask.weapon as Record<string, string>)[who]) : weaponOf(ask?.weapon);
      if (kids.length === 2 && w && w !== "pillow" && w !== "fist") { b.note("children play with pillows, not weapons"); return "pillow"; }
      return w ?? "fist";
    };
    const weapon: Record<string, Weapon> = { [A]: wOf(A), [B]: wOf(B) };
    for (const f of [A, B]) {
      const words = weaponThing(weapon[f], level);
      if (words) b.thing({ id: `${f}_${weapon[f]}`, words, for: f });
    }

    // ── the beats, as written or made up ──
    const winner = ident(ask?.winner) && fighters.includes(ask.winner!) ? ask.winner! : A;
    const loser = winner === A ? B : A;
    const written = Array.isArray(ask?.beats) ? ask.beats.filter((x) => x && typeof x === "object").slice(0, 8) : [];
    if (Array.isArray(ask?.beats) && ask.beats.length > 8) b.note("at most 8 beats in a fight (T8); the rest were left out");
    type Raw = { by: string; move: Move; result: Result; grapple?: GrappleKind };
    const raw: Raw[] = [];
    if (written.length) {
      for (const w of written) {
        const by = ident(w.by) && [A, B].includes(w.by!) ? w.by! : raw.length % 2 ? B : A;
        const gk = typeof w.grapple?.kind === "string" && (GRAPPLE_KINDS as readonly string[]).includes(w.grapple.kind) ? (w.grapple.kind as GrappleKind) : undefined;
        const move = moveOfWord(gk ?? w.move) ?? (weapon[by] === "fist" ? "punch" : strikeFor("swing", weapon[by]));
        raw.push({ by, move, result: resultOfWord(w.result) ?? (isStrike(move) ? "hit" : "hit"), ...(gk ? { grapple: gk } : {}) });
      }
    } else {
      const n = clamp(Math.round(fin(typeof ask?.beats === "number" ? ask.beats : NaN, DEFAULT_BEATS[level])), 2, 8);
      const pool: Result[] = level === 0 ? ["dodge", "block", "whiff"] : level === 1 ? ["block", "dodge", "hit", "whiff"] : ["block", "parry", "dodge", "hit", "clash", "hit"];
      const strikes = (w: Weapon) => (Object.keys(MOVES) as Strike[]).filter((m) => MOVES[m].with.includes(w));
      const holdAt = ask?.grapples !== false && level >= 1 && weapon[winner] === "fist" && n >= 3 ? n - 2 : -1;
      for (let i = 0; i < n; i++) {
        const last = i === n - 1;
        // momentum: the loser gets the early blows in, the winner turns it and ends it
        const by = last ? winner : i % 2 === 0 ? (draw(seed, `by${i}`) < 0.65 ? loser : winner) : (draw(seed, `by${i}`) < 0.65 ? winner : loser);
        if (i === holdAt) { raw.push({ by: winner, move: level >= 2 ? "throw" : "shove", result: "hit", ...(level >= 2 ? { grapple: "throw" as GrappleKind } : {}) }); continue; }
        const move = pickOf(strikes(weapon[by]), seed, `mv${i}`);
        const result: Result = last ? (level === 0 ? "dodge" : level === 1 && comic ? "knockout_comic" : "knockdown") : pickOf(pool, seed, `rs${i}`);
        raw.push({ by, move, result });
      }
    }

    // ── caps and respect, beat by beat ──
    const bladed = (w: Weapon) => w === "sword";
    const fixed = raw.map((r): Raw & { threat?: string } => {
      const on = r.by === A ? B : A;
      const out: Raw & { threat?: string } = { ...r };
      if (isStrike(r.move)) out.move = strikeFor(r.move, weapon[r.by]);
      // an adult never strikes a child: a scolding finger and a flinch, no contact
      if (P(on).minor && !P(r.by).minor) { out.threat = "an adult never strikes a child (rule 22): a scolding finger instead"; return out; }
      if (!isStrike(out.move)) {
        const gk: GrappleKind = out.grapple ?? (out.move === "shove" ? "throw" : out.move === "tackle" ? "tackle" : out.move === "pin" ? "pin" : out.move === "slam" ? "slam" : out.move === "ankle_hold" ? "ankle_hold" : "throw");
        const minors = new Set(Object.entries(people).filter(([, p]) => p.minor).map(([k]) => k));
        const why = (out.move === "shove" || out.move === "hold" || out.move === "wrestle") ? (level < 1 ? "a shove or a hold needs slapstick or more" : undefined) : grappleRefused(gk, r.by, on, { minors, peopleIntensity: level });
        if (why) out.threat = why;
        return out;
      }
      if (LANDS.has(out.result)) {
        if (level === 0) out.result = draw(seed, `z${raw.indexOf(r)}`) < 0.5 ? "dodge" : "block";
        else if (comic && P(on).female) { out.result = "dodge"; b.note(`${on} is never the comic target of a landing blow: she dodges`); }
        else if (bladed(weapon[r.by]) && level < 3) out.result = draw(seed, `bl${raw.indexOf(r)}`) < 0.5 ? "parry" : "clash";
        else if (out.result === "knockout_comic" && !(comic && level === 1)) out.result = "knockdown";
      }
      if ((out.result === "parry" || out.result === "clash" || out.result === "disarm") && (weapon[on] === "fist" || weapon[r.by] === "fist")) out.result = out.result === "disarm" && weapon[on] !== "fist" ? "disarm" : "block";
      if (out.result === "disarm" && level === 0) out.result = "whiff";
      return out;
    });

    // ── time: beats laid end to end over the span, by rhythm; a fight with a grapple keeps even slots (grapple.ts) ──
    const t0 = clamp(fin(ask?.t, 0.1), 0, 0.95), d = clamp(fin(ask?.d, 0.8), 0.05, 1 - t0);
    const f0 = Math.round(t0 * len), f1 = Math.round((t0 + d) * len);
    const hasHold = fixed.some((r) => !isStrike(r.move) && !r.threat);
    let rhythm = ask?.rhythm === "even" || ask?.rhythm === "stop" || ask?.rhythm === "build" ? ask.rhythm : level >= 2 ? "build" : "even";
    if (hasHold && rhythm === "build") { rhythm = "even"; b.note("a fight with a grapple keeps even beats (each grapple needs its slot)"); }
    const n = fixed.length;
    const weights = fixed.map((_, i) => (rhythm === "build" && n > 1 ? 1.35 - (0.7 * i) / (n - 1) : 1));
    const wsum = weights.reduce((a, x) => a + x, 0);
    const need = fixed.reduce((a, r) => a + (isStrike(r.move) ? MOVES[r.move].startup + MOVES[r.move].active + MOVES[r.move].recovery : HOLD_FRAMES), 0);
    if (need > f1 - f0) b.note(`${n} beats need about ${need} frames; the span has ${f1 - f0}, so they are quick`);
    const T = (f: number) => r3(f / len);
    const planned: PlannedBeat[] = [];
    let acc = f0;
    fixed.forEach((r, i) => {
      const s = Math.round(acc), e = Math.round(acc + ((f1 - f0) * weights[i]) / wsum);
      acc = e;
      const on = r.by === A ? B : A;
      const md = isStrike(r.move) ? MOVES[r.move] : null;
      const active = md ? Math.min(e - 2, s + Math.min(md.startup, Math.round((e - s) * 0.45))) : s + Math.round((e - s) * 0.45);
      planned.push({ by: r.by, on, move: r.move, result: r.threat ? "threat" : r.result, s, active, e, ...(r.grapple ? { grapple: r.grapple } : {}), ...(r.threat ? { note: r.threat } : {}) });
      if (r.threat) b.note(`beat ${i + 1}: ${r.threat}`);
    });

    // ── stance: both on guard, facing each other ──
    const spots = ask?.spots === false ? null : Array.isArray(ask?.spots) && ask.spots.length === 2 ? ask.spots : ["backLeft", "backRight"];
    const mood = level === 0 ? "happy" : level === 1 ? "angry" : "stern";
    const tStance = T(Math.max(0, f0 - 6));
    b.key(A, { t: tStance, ...(spots ? { at: spots[0] } : {}), face: 1, pose: "stop", mood, ...(weaponThing(weapon[A], level) ? { hold: `${A}_${weapon[A]}` } : {}) });
    b.key(B, { t: tStance, ...(spots ? { at: spots[1] } : {}), face: -1, pose: "stop", mood, ...(weaponThing(weapon[B], level) ? { hold: `${B}_${weapon[B]}` } : {}) });

    // ── each beat ──
    const dx: Record<string, { t: number; v: number }[]> = { [A]: [], [B]: [] };
    const dirOf = (who: string): 1 | -1 => (who === A ? 1 : -1);
    const combatBeats: CombatBeat[] = [];
    const marks = comic || register === "warm" || level <= 1;
    for (const [i, p] of planned.entries()) {
      const dir = dirOf(p.by);
      const last = i === planned.length - 1;
      combatBeats.push({ by: p.by, move: p.result === "threat" ? "threat" : isStrike(p.move) ? p.move : p.grapple ? "grapple" : p.move, ...(p.result !== "threat" ? { result: p.result } : {}), ...(p.grapple && p.result !== "threat" ? { grapple: { kind: p.grapple } } : {}) });
      if (p.result === "threat") {
        b.key(p.by, { t: T(p.s), pose: "fingerUp", mood: "stern" }).key(p.on, { t: T(p.s + 3), pose: "startled", mood: "nervous" }).key(p.by, { t: T(p.e - 2), pose: "handsHips" });
        continue;
      }
      if (!isStrike(p.move)) continue; // grapple.ts plays it from combat.beats
      const md = MOVES[p.move];
      const wind = Math.max(p.s, p.active - md.startup), back = Math.min(p.e, p.active + md.active + md.recovery);
      b.key(p.by, { t: T(wind), pose: md.wind }).key(p.by, { t: T(p.active), pose: md.strike }).key(p.by, { t: T(back), pose: "stop" });
      if (p.move === "blast") b.vfx({ t: T(p.active), d: 0.12, kind: level >= 2 ? "beam" : "bolt", from: p.by, to: p.on, ...(level <= 1 ? { color: "#9be7ff" } : {}) });
      switch (p.result) {
        case "hit": case "knockdown": case "knockout_comic": {
          const implied = weapon[p.by] === "sword" && level >= 3;
          if (implied) {
            // the blade's blow is never shown: the camera is on the one who struck, the other is down when we look back
            b.cam({ t: T(p.active - 2), size: "close", on: p.by, cut: true }).cam({ t: T(Math.min(len - 1, p.active + 16)), size: "two", cut: true });
            b.hint({ kind: "cutaway", t: T(p.active), on: p.by });
            b.action({ t: T(p.active + 4), kind: "fall", who: p.on });
            break;
          }
          b.action({ t: T(p.active), kind: "hit", who: p.by, to: p.on });
          if (p.result !== "hit") b.action({ t: T(p.active + 4), kind: "fall", who: p.on });
          if (p.result === "knockout_comic") b.vfx({ t: T(p.active + 10), d: 0.35, kind: "stars", from: p.on });
          if (level >= 2 || p.result !== "hit") b.shake(T(p.active));
          if (level >= 2) b.hint({ kind: "impact_frame", t: T(p.active), on: p.on, frames: level >= 3 && last ? 4 : 2 });
          break;
        }
        case "block":
          b.key(p.on, { t: T(p.active - 3), pose: "stop" });
          if (marks) b.mark({ t: T(p.active), kind: md.blocked, at: p.on, strength: 0.45 });
          if (weapon[p.on] !== "fist" && level >= 2) b.vfx({ t: T(p.active), d: 0.08, kind: "sparks", from: p.on });
          break;
        case "parry": case "clash": case "disarm":
          b.key(p.on, { t: T(p.active - 3), pose: "swing" }).key(p.on, { t: T(back), pose: "stop" });
          if (marks) b.mark({ t: T(p.active), kind: "clash", at: p.on, strength: 0.55 });
          if (level >= 1) b.vfx({ t: T(p.active), d: 0.1, kind: "sparks", from: p.on });
          if (p.result === "disarm") b.key(p.on, { t: T(p.active + 2), hold: null, pose: "startled" });
          break;
        case "dodge": {
          // a lean back out of reach and back again (the dodge curve), with a whoosh past
          b.key(p.on, { t: T(p.active - 4), pose: "startled" }).key(p.on, { t: T(back), pose: "stop" });
          dx[p.on].push({ t: T(p.active - 5), v: 0 }, { t: T(p.active), v: dir * 70 }, { t: T(back), v: 0 });
          if (marks) b.mark({ t: T(p.active), kind: "whoosh", at: p.on, strength: 0.4, dir: { x: dir, y: 0 } });
          break;
        }
        case "whiff":
          // the swing goes through air and carries the striker on a step
          dx[p.by].push({ t: T(wind), v: 0 }, { t: T(p.active + 2), v: dir * 60 }, { t: T(back), v: 0 });
          if (marks) b.mark({ t: T(p.active), kind: "whoosh", at: p.by, strength: 0.35, dir: { x: dir, y: 0 } });
          break;
      }
    }
    for (const f of [A, B]) {
      const ks = dx[f].filter((k, i, a) => i === 0 || k.t > a[i - 1].t);
      if (ks.length >= 2) b.curve({ target: f, param: "dx", keys: ks.map((k) => ({ t: k.t, v: k.v, ease: "inOut" as const })) });
    }

    // ── the end: the winner's beat, the loser's state ──
    const fin0 = planned[planned.length - 1];
    if (fin0) {
      const after = T(Math.min(len - 1, fin0.e + 2));
      b.key(winner, { t: after, pose: level === 0 ? "laugh" : level === 1 ? "cheer" : "handsHips", mood: level === 0 ? "happy" : "stern" });
      if (level === 0) b.key(loser, { t: after, pose: "laugh", mood: "happy" });
    }

    // ── the camera: a side two-shot, a whip once the fight turns, a push on the decisive blow ──
    b.cam({ t: T(Math.max(0, f0 - 6)), size: "two", angle: "side", ...(level >= 2 ? { move: "handheld@0.6" } : {}) });
    const turn = planned.findIndex((p, i) => i > 0 && p.by === winner && planned[i - 1].by !== winner);
    if (level >= 2 && turn > 0 && turn < planned.length - 1) {
      const p = planned[turn];
      b.cam({ t: T(Math.max(f0, p.s - 2)), size: "medium", on: p.by, move: `whip:${p.by}` });
      b.hint({ kind: "whip", t: T(p.s), on: p.by });
      b.cam({ t: T(p.e), size: "two", angle: "side" });
    }
    if (fin0 && level >= 1 && !(weapon[fin0.by] === "sword" && level >= 3 && LANDS.has(fin0.result as Result))) {
      b.cam({ t: T(Math.max(f0, fin0.active - 3)), size: "close", on: fin0.on, move: comic ? `crash:${fin0.on}` : `punch:${fin0.on}`, ...(level >= 3 ? { angle: "low" } : {}) });
      if (fin0.e + 10 < len) b.cam({ t: T(fin0.e + 8), size: "two" });
    }
    // epic: the big hit again, in slow motion (edit layer: a linked repeat of this shot)
    if (level >= 3 && fin0 && fin0.result !== "threat") {
      const t = T(fin0.active);
      b.hint({ kind: "slowmo", t, on: fin0.on, speed: 0.3 });
      if (ctx.shotId) {
        b.p.extra = [{ link: { kind: "repeat", of: ctx.shotId, vary: ["cam", "time"] }, replay: { mode: "slowmo", speed: 0.3, from: r3(Math.max(0, t - 0.12)), to: r3(Math.min(1, t + 0.1)), focus: t, badge: true }, time: { speed: 0.3 }, cam: [{ t: 0, size: "close", on: fin0.on, angle: "low", move: "creep" }] }];
      } else b.note("give the shot an id to get its slow-motion replay");
    }

    // the contract's own record of the fight (≤ 8 beats; non-grapple beats keep their slot in grapple.ts)
    b.p.combat = { fighters: [A, B], t: r3(t0), d: r3(d), beats: combatBeats, ...(weapon[A] === weapon[B] && weapon[A] !== "fist" ? { weapon: weapon[A] } : {}) };
    return { ...b.done(), level, beats: planned };
  } catch (e) {
    return empty(`the fight could not be planned (${e instanceof Error ? e.message : "bad input"})`);
  }
}

/** a plain-words summary of a planned fight, for notes and the studio ("mango punch → tiger block · …") */
export const fightWords = (p: FightPlan) => p.beats.map((x) => `${x.by} ${x.move} → ${x.on} ${x.result}`).join(" · ");
export type { HoldMove };
