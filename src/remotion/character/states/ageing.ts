import type { Look, Mark } from "../../stage/design";
import { curveAt } from "../../stage/curves";
import type { Staging } from "../../stage/types";

/**
 * Ageing (A7, MASTER §6 item 25): a character grows from a child to a grown-up to an old person, inside one shot (a
 * curve on the actor's `age`) or across scenes (each shot may set an age; it carries forward until another shot
 * changes it). Age is a number of years; everything the body does with it is continuous (height, head size, grey
 * hair, stoop, wrinkles) except a few discrete swaps (a child's frock to a grown-up's clothes, a beard), which
 * happen at a moment the renderer hides with a blink or a poof (`hide`).
 *
 * The face, skin and signature items never change with age (A15: a canon character's locked identity survives
 * ageing), so the audience always knows it is the same person. Pure numbers; never throws.
 */

export const AGE_STAGES = ["child", "teen", "young", "adult", "old"] as const;
export type AgeStage = (typeof AGE_STAGES)[number];
/** where each stage starts, in years */
const STAGE_FROM: Record<AgeStage, number> = { child: 0, teen: 13, young: 18, adult: 30, old: 55 };
/** the years a character's menu age stands for, when nobody gave a number (schema Character.age) */
export const BASE_YEARS: Record<string, number> = { child: 9, teen: 15, young: 23, adult: 38, old: 70 };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fin = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function stageOf(years: number): AgeStage {
  const y = fin(years) ?? 30;
  return y >= STAGE_FROM.old ? "old" : y >= STAGE_FROM.adult ? "adult" : y >= STAGE_FROM.young ? "young" : y >= STAGE_FROM.teen ? "teen" : "child";
}

/** A character's age in years before any key changes it: a cast age, a designed look's height, else the menu age. */
export function baseYearsOf(char: { age?: unknown; look2?: { height?: unknown } | null } | null | undefined, castYears?: unknown): number {
  const n = fin(castYears);
  if (n !== undefined) return clamp(n, 0, 110);
  const menu = typeof char?.age === "string" ? BASE_YEARS[char.age] : undefined;
  if (menu !== undefined) return menu;
  const h = fin(char?.look2?.height);
  // a designed look that is small is a child (the look has no age of its own)
  if (h !== undefined && h < 0.85) return clamp(Math.round(4 + (h - 0.55) * 40), 3, 14);
  return 30;
}

export type AgeBody = {
  years: number;
  stage: AgeStage;
  /** the figure's height against an average grown-up (look.height multiplies by this ratio, see agedLook) */
  height: number;
  /** the head against the body: a child's is big */
  headK: number;
  /** 0..1 hair gone grey (rig.tsx ActorDraw.grey takes it as it is) */
  grey: number;
  /** 0..1 back stooped (stage/alive.ts stoopPose) */
  stoop: number;
  /** 0..1 lines on the face */
  wrinkles: number;
  /** the voice preset family this age speaks with (lib/voice presets) */
  voiceAge: "child" | "teen" | "young" | "adult" | "old";
};

/**
 * What an age does to a body, continuously. Height grows from 0.55 (age 3) to 1 (18) and settles back a little
 * after 70; grey starts at 45, stoop at 55, wrinkles at 40. Matches stage/alive.ts ageLook for grey and stoop.
 */
export function ageBody(years0: unknown): AgeBody {
  const y = clamp(fin(years0) ?? 30, 0, 120);
  const grow = y < 18 ? 0.55 + 0.45 * Math.pow(clamp((y - 3) / 15, 0, 1), 0.85) : 1;
  const height = grow - 0.05 * smooth(70, 95, y);
  return {
    years: y, stage: stageOf(y), height,
    headK: height < 1 ? 1 + (1 - height) * 0.85 : 1,
    grey: clamp((y - 45) / 30, 0, 1), stoop: clamp((y - 55) / 30, 0, 1), wrinkles: clamp((y - 40) / 40, 0, 1),
    voiceAge: y < 12 ? "child" : y < 18 ? "teen" : y < 30 ? "young" : y < 60 ? "adult" : "old",
  };
}

/** a colour gone `k` of the way to silver */
function greyed(hex: string, k: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex) || k <= 0) return hex;
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v + (214 - v) * clamp(k, 0, 1)).toString(16).padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
}
/** a mark is hair-coloured when it is dark and not the skin (a beard or a moustache greys with the hair) */
const darkish = (hex: string) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return false; const n = parseInt(hex.slice(1), 16); return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 95; };

/**
 * A designed look at another age: height scaled by the ratio of the two ages' heights, hair (and dark face hair)
 * greyed. Skin, face marks' shapes, clothes and extras stay: identity is kept. `locked` (from a canon record) may
 * name "height" or "hair" to keep those too. Returns the same object when nothing changes.
 */
export function agedLook(look: Look, years: number, baseYears: number, locked: readonly string[] = []): Look {
  if (!look || typeof look !== "object") return look;
  const now = ageBody(years), then = ageBody(baseYears);
  const ratio = then.height > 0 ? now.height / then.height : 1;
  const h = locked.includes("height") ? look.height : clamp((fin(look.height) ?? 1) * ratio, 0.55, 1.2);
  const g = locked.includes("hair") ? 0 : clamp(now.grey - then.grey, 0, 1);
  if (Math.abs(h - look.height) < 1e-3 && g <= 0) return look;
  const grey = (m: Mark): Mark => (g > 0 && darkish(m.color) ? { ...m, color: greyed(m.color, g) } : m);
  return { ...look, height: h, hair: (look.hair ?? []).map(grey), face: (look.face ?? []).map((m) => (Math.max(...m.size) <= 1.6 && m.at[1] > 0.2 ? grey(m) : m)) };
}

// ───────────── the age track: ages across the timeline ─────────────
/** one shot's age for one actor: where it starts, the curve inside the shot if any, where it ends */
export type AgeSpan = { from: number; to: number; keys?: { t: number; v: number }[]; step?: boolean };
export type AgeTrack = { shots: Record<string, AgeSpan>[] };

/**
 * Ages for every actor in every shot. An actor starts at `base[who]` (baseYearsOf); a shot's actor key `age` sets
 * it from that key on, a curve on (who, "age") moves it within the shot, and the age a shot ends on carries into the
 * next shots until another changes it. A linked shot (`link.of`, a replay or a branch) starts at the age its source
 * started at, not where the timeline had got to.
 */
export function ageTrack(staging: Pick<Staging, "shots"> | null | undefined, base: Record<string, number> = {}): AgeTrack {
  const shots = Array.isArray(staging?.shots) ? staging!.shots : [];
  const now: Record<string, number> = { ...base };
  const out: Record<string, AgeSpan>[] = [];
  const startOf: Record<number, Record<string, number>> = {};
  shots.forEach((sh, i) => {
    const link = sh?.link && typeof sh.link.of === "string" ? shots.findIndex((s) => s?.id === sh.link!.of) : -1;
    const start = link >= 0 && link < i && startOf[link] ? { ...now, ...startOf[link] } : { ...now };
    startOf[i] = { ...start };
    const spans: Record<string, AgeSpan> = {};
    const who = new Set<string>([...Object.keys(sh?.actors ?? {}), ...Object.keys(start)]);
    for (const w of who) {
      const keys = (sh?.actors?.[w] ?? []).filter((k) => k && fin(k.age) !== undefined && fin(k.t) !== undefined).map((k) => ({ t: clamp(k.t, 0, 1), v: clamp(k.age!, 0, 120) }));
      const curve = (Array.isArray(sh?.curves) ? sh!.curves : []).find((c) => c && c.target === w && c.param === "age" && Array.isArray(c.keys) && c.keys.length);
      const s0 = start[w];
      if (curve) {
        const ks = curve.keys.filter((k) => fin(k.t) !== undefined && fin(k.v) !== undefined).map((k) => ({ t: clamp(k.t, 0, 1), v: clamp(k.v, 0, 120) }));
        if (ks.length) { spans[w] = { from: ks[0].v, to: ks[ks.length - 1].v, keys: ks }; now[w] = spans[w].to; continue; }
      }
      if (keys.length) {
        const sorted = keys.sort((a, b) => a.t - b.t);
        // a key sets the age from its moment (a step): before it the shot keeps the carried age
        const ks = s0 !== undefined && sorted[0].t > 0 ? [{ t: 0, v: s0 }, ...sorted] : sorted;
        spans[w] = { from: ks[0].v, to: ks[ks.length - 1].v, ...(ks.length > 1 ? { keys: ks, step: true } : {}) };
        now[w] = spans[w].to;
        continue;
      }
      if (s0 !== undefined) spans[w] = { from: s0, to: s0 };
    }
    out.push(spans);
  });
  return { shots: out };
}

/** how close to a stage change (in shot time) a swap is hidden */
const HIDE_T = 0.025;
/**
 * The age of `who` at shot time t, and `hide`: true for a moment around each crossing from one stage to the next
 * inside the shot (the renderer blinks or covers it with a poof, and swaps the discrete parts there). Keys set by
 * actor keys hold (a step); a curve moves smoothly.
 */
export function ageAt(track: AgeTrack | null | undefined, shot: number, who: string, t: number): { years: number; hide: boolean; body: AgeBody } | null {
  const span = track?.shots?.[shot]?.[who];
  if (!span) return null;
  const tt = clamp(fin(t) ?? 0, 0, 1);
  const years = span.keys ? curveAt(span.keys, tt, span.from, !!span.step) : span.from;
  let hide = false;
  if (span.keys && span.keys.length > 1 && stageOf(span.from) !== stageOf(span.to)) {
    // sample the curve for stage crossings; a crossing within HIDE_T of now hides
    for (let i = 0; i < 64 && !hide; i++) {
      const a = i / 64, b = (i + 1) / 64;
      if (stageOf(curveAt(span.keys, a, span.from, !!span.step)) !== stageOf(curveAt(span.keys, b, span.from, !!span.step)) && Math.abs((a + b) / 2 - tt) <= HIDE_T) hide = true;
    }
  }
  return { years, hide, body: ageBody(years) };
}
