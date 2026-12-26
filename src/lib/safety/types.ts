import type { SceneTimeline } from "../../remotion/schema";
import { sceneDurationInFrames } from "../../remotion/meta";
import type { Staging } from "../../remotion/stage/types";

/**
 * The shared shape of every safety validator (MASTER §3.3, rules 1–58). Each rule group is a pure function over
 * (timeline, staging): it never mutates what it is given, never throws, and returns
 *  - `ok`: false only when something is still wrong after the repairs (a human or the writer must look at it);
 *  - `notes`: plain-language lines the studio shows with the reel;
 *  - `repairs`: what it changed, one entry per change, so a test or an audit log can see exactly what happened;
 *  - `timeline` / `staging`: the repaired reel, or the very same objects when nothing was changed.
 * Repairs are always the cheapest safe one (T3): dim or recolour a flash, swap a real brand for a made-up one,
 * drop the one action that breaks a rule. A rule that has no safe repair refuses (`ok: false`) instead.
 */
export type SafetyInput = { timeline: SceneTimeline; staging?: Staging | null };
export type Repair = { rule: string; where: string; what: string };
export type SafetyResult = { ok: boolean; notes: string[]; repairs: Repair[]; timeline: SceneTimeline; staging: Staging | undefined };
export type SafetyCheck = (input: SafetyInput) => SafetyResult;

/** A working copy a validator may change freely, plus the bookkeeping every validator needs. */
export type Draft = {
  tl: SceneTimeline;
  st: Staging | undefined;
  notes: string[];
  repairs: Repair[];
  /** set when something is still wrong after the repairs */
  bad: boolean;
  fix: (rule: string, where: string, what: string) => void;
  warn: (rule: string, where: string, what: string) => void;
  note: (rule: string, where: string, what: string) => void;
};

const clone = <T>(v: T): T => {
  if (v == null) return v;
  try { return structuredClone(v); } catch { return JSON.parse(JSON.stringify(v)) as T; }
};

/**
 * Runs one validator body on a copy of the reel. When the body changed nothing, the caller gets back the very
 * objects it passed in (so a reel with nothing to repair stays byte-identical); a body that throws (a bug of
 * ours, or a shape we never imagined) is reported as a note and the reel is returned untouched.
 */
export function runCheck(name: string, input: SafetyInput, body: (d: Draft) => void): SafetyResult {
  const tl0 = input?.timeline;
  const st0 = (input?.staging ?? (tl0 && typeof tl0 === "object" ? (tl0.staging as Staging | undefined) : undefined)) || undefined;
  if (!tl0 || typeof tl0 !== "object" || !Array.isArray(tl0.scenes)) return { ok: true, notes: [], repairs: [], timeline: tl0, staging: st0 };
  const d: Draft = {
    tl: clone(tl0), st: clone(st0), notes: [], repairs: [], bad: false,
    fix(rule, where, what) { this.repairs.push({ rule, where, what }); this.notes.push(`safety (${rule}) ${where}: ${what}`); },
    warn(rule, where, what) { this.bad = true; this.notes.push(`safety (${rule}) ${where}: ${what}`); },
    note(rule, where, what) { this.notes.push(`safety (${rule}) ${where}: ${what}`); },
  };
  // keep the timeline's own staging in step with the working copy
  if (d.st && tl0.staging === st0) d.tl.staging = d.st;
  try { body(d); } catch (err) {
    return { ok: true, notes: [`safety (${name}): the check failed and was skipped (${err instanceof Error ? err.message : String(err)})`], repairs: [], timeline: tl0, staging: st0 };
  }
  if (!d.repairs.length) return { ok: !d.bad, notes: d.notes, repairs: [], timeline: tl0, staging: st0 };
  if (d.st && tl0.staging === st0) d.tl.staging = d.st;
  return { ok: !d.bad, notes: d.notes, repairs: d.repairs, timeline: d.tl, staging: d.st };
}

// ───────────── small readers every validator shares ─────────────
export const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
export const arr = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
export const str = (v: unknown): string => (typeof v === "string" ? v : "");
/** the analysis behind the script, read loosely: a script may have none, or an older shape */
export const prodOf = (tl: SceneTimeline): Record<string, unknown> => (isObj(tl?.production) ? (tl.production as Record<string, unknown>) : {});

/** how long scene `i` plays, in seconds (the same rule the player uses: voiceover plus breathing room, or its set length) */
export function sceneSec(tl: SceneTimeline, i: number): number {
  const sc = tl.scenes[i];
  if (!sc) return 5;
  try { return sceneDurationInFrames(sc, tl.fps ?? 30) / (tl.fps ?? 30); } catch { return Math.max(2, Number(sc.durationSec) || 5); }
}

/** the people in shot `i`: who has keys in it, who speaks it, who acts in it */
export function peopleIn(st: Staging | undefined, i: number): Set<string> {
  const sh = st?.shots?.[i];
  const out = new Set<string>();
  if (!isObj(sh)) return out;
  for (const k of Object.keys(isObj(sh.actors) ? sh.actors : {})) out.add(k.toLowerCase());
  if (typeof sh.say === "string" && sh.say) out.add(sh.say.toLowerCase());
  for (const a of arr<Record<string, unknown>>(sh.actions)) { if (typeof a?.who === "string") out.add(a.who.toLowerCase()); }
  return out;
}

/** the words a reel is ABOUT (not drawn): its title, brief, direction and every scene's text, lower-cased, for topic checks */
export function reelText(tl: SceneTimeline): string {
  const p = prodOf(tl);
  const parts: unknown[] = [tl.title, tl.direction, p.understood, p.logline, p.audience, p.tone, ...arr(p.genre), ...arr(p.beats), p.hook, p.ending, ...arr<Record<string, unknown>>(p.places).map((x) => x?.name)];
  for (const sc of tl.scenes ?? []) parts.push(sc.headline, sc.subtext, sc.voiceover, sc.shot, sc.onscreen, sc.place?.kind, sc.place?.detail);
  for (const c of tl.characters ?? []) parts.push(c.name, c.look, c.voice);
  for (const t of tl.things ?? []) parts.push(t.id, t.what);
  return parts.filter((x): x is string => typeof x === "string" && !!x).join(" \n ").normalize("NFC").toLowerCase();
}

/**
 * A slot of text in the reel: where it is, whether it is SEEN (a sign, a title, a caption, a screen) or only
 * SPOKEN (a voiceover whose audio may already exist), and a way to change it. Spoken text is only changed while
 * it has no audio yet: rewriting a line after its voice was made would put the captions out of step with it.
 */
export type TextSlot = { where: string; scene: number | null; seen: boolean; canEdit: boolean; /** it is what somebody says, or its caption */ said?: boolean; get: () => string; set: (v: string) => void };

export function textSlots(d: Pick<Draft, "tl" | "st">): TextSlot[] {
  const out: TextSlot[] = [];
  const add = (where: string, scene: number | null, seen: boolean, o: Record<string, unknown> | undefined | null, k: string, canEdit = true, said = false) => {
    if (!o || typeof o[k] !== "string" || !(o[k] as string).trim()) return;
    out.push({ where, scene, seen, canEdit, said, get: () => str(o[k]), set: (v) => { o[k] = v; } });
  };
  const addList = (where: string, scene: number | null, list: unknown) => {
    if (!Array.isArray(list)) return;
    list.forEach((v, j) => { if (typeof v === "string" && v.trim()) out.push({ where: `${where} ${j + 1}`, scene, seen: true, canEdit: true, get: () => str(list[j]), set: (x) => { list[j] = x; } }); });
  };
  const { tl, st } = d;
  tl.scenes.forEach((sc0, i) => {
    const sc = sc0 as unknown as Record<string, unknown>;
    const w = `scene ${i + 1}`;
    const voiced = !!(sc.audioUrl || sc.words);
    add(`${w} headline`, i, true, sc, "headline");
    add(`${w} subtext`, i, true, sc, "subtext");
    add(`${w} on-screen text`, i, true, sc, "onscreen");
    addList(`${w} emphasis`, i, sc.emphasis);
    add(`${w} voiceover`, i, false, sc, "voiceover", !voiced, true);
    const chat = isObj(sc.chat) ? sc.chat : null;
    add(`${w} chat contact`, i, true, chat, "contact");
    arr<Record<string, unknown>>(chat?.messages).forEach((m, j) => add(`${w} chat message ${j + 1}`, i, true, m, "text"));
    const screen = isObj(sc.screen) ? sc.screen : null;
    arr<Record<string, unknown>>(screen?.items).forEach((m, j) => add(`${w} screen item ${j + 1}`, i, true, m, "label"));
    arr<Record<string, unknown>>(sc.cards).forEach((m, j) => add(`${w} card ${j + 1}`, i, true, m, "text"));
    const vis = isObj(sc.visual) ? sc.visual : null;
    add(`${w} visual title`, i, true, vis, "title");
    arr<Record<string, unknown>>(vis?.items).forEach((m, j) => { add(`${w} visual item ${j + 1}`, i, true, m, "label"); add(`${w} visual note ${j + 1}`, i, true, m, "note"); });
    const duel = isObj(sc.duel) ? sc.duel : null;
    for (const k of ["top", "bottom", "counter"]) add(`${w} lane ${k}`, i, true, duel, k);
  });
  for (const c of tl.characters ?? []) add(`character ${c.id} name`, null, true, c as unknown as Record<string, unknown>, "name");
  for (const t of tl.things ?? []) arr<Record<string, unknown>>(t.parts).forEach((p, j) => add(`thing ${t.id} part ${j + 1}`, null, true, p, "text"));
  arr<Record<string, unknown>>(st?.sets).forEach((s, k) => arr<Record<string, unknown>>(s?.pieces).forEach((p) => add(`set ${k + 1} ${str(p?.kind) || "piece"} "${str(p?.id)}"`, null, true, p, "label")));
  arr<Record<string, unknown>>(st?.shots).forEach((sh, i) => {
    if (!isObj(sh)) return;
    const w = `scene ${i + 1}`;
    arr<Record<string, unknown>>(sh.fx).forEach((f, j) => add(`${w} sound word ${j + 1}`, i, true, f, "text"));
    add(`${w} title`, i, true, isObj(sh.title) ? sh.title : null, "text");
    arr<Record<string, unknown>>(sh.writes).forEach((f, j) => add(`${w} writing ${j + 1}`, i, true, f, "text"));
    arr<Record<string, unknown>>(sh.overlay).forEach((f, j) => add(`${w} overlay ${j + 1}`, i, true, f, "text"));
    arr<Record<string, unknown>>(sh.lines).forEach((f, j) => { add(`${w} line ${j + 1} caption`, i, true, f, "caption", true, true); add(`${w} line ${j + 1}`, i, false, f, "text", !(tl.scenes[i]?.audioUrl), true); });
  });
  return out;
}
