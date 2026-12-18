import { ERA_BRIDGES, type EraBridge, type EraChange, type EraSpan, type EraTrack } from "./types";

/**
 * Eras per shot (MASTER §1.7.1, §1.9.4): a reel may cross up to six eras (a 1978 memory, the Y2K years, now). The
 * track maps shot ranges to an era and a year; one shot may change era inside itself (`in_shot`, a list of up to
 * six changes, each dissolving up to four named pieces while the grade blends). The era filter, the signature and
 * the tone locks all read the era PER SHOT, so a war71 shot keeps its caps inside a comic time-travel reel.
 */

/** an era key as the catalogue writes them: lower case, digits and underscores ("nostalgia", "war71", "y2k") */
const ERA_ID = /^[a-z][a-z0-9_]{1,23}$/;
export const TIMELESS = "timeless";

const num = (v: unknown): number | undefined => { const n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && Number.isFinite(n) ? n : undefined; };
const id = (v: unknown): string | undefined => { if (typeof v !== "string") return undefined; const s = v.trim().toLowerCase().replace(/[\s-]+/g, "_"); return ERA_ID.test(s) ? s : undefined; };
const year = (v: unknown) => { const n = num(v); return n !== undefined && n >= -3000 && n <= 2200 ? Math.round(n) : undefined; };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * Reads an era track the way a director may write it: v2's single era ("nostalgia"), a list, or the full
 * {list, default, track, bridges, hold}. Spans are clamped to the reel's shots; an unknown or extra era is dropped
 * with a note. Never throws; returns undefined when there is nothing to keep.
 */
export function readEras(raw: unknown, shotCount: number, notes: string[] = []): EraTrack | undefined {
  if (raw == null || raw === "") return undefined;
  const o: Record<string, unknown> = typeof raw === "string" ? { list: [raw] } : Array.isArray(raw) ? { list: raw } : typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const last = Math.max(0, shotCount - 1);
  const track: EraSpan[] = [];
  for (const s of Array.isArray(o.track) ? o.track.slice(0, 24) : []) {
    if (!s || typeof s !== "object") continue;
    const r = s as Record<string, unknown>;
    const era = id(r.era);
    if (!era) { notes.push(`eras: a span with no usable era "${String(r.era)}" was left out`); continue; }
    const sh = Array.isArray(r.shots) ? r.shots : [r.shots, r.shots];
    const a = num(sh[0]), b = num(sh[1] ?? sh[0]);
    if (a === undefined) { notes.push(`eras: the ${era} span names no shots`); continue; }
    const lo = Math.max(0, Math.min(last, Math.round(Math.min(a, b ?? a)))), hi = Math.max(0, Math.min(last, Math.round(Math.max(a, b ?? a))));
    // in_shot is a list; a v3 single object is a list of one (T4)
    const rawIn = Array.isArray(r.in_shot) ? r.in_shot : r.in_shot && typeof r.in_shot === "object" ? [r.in_shot] : [];
    const inShot: EraChange[] = [];
    for (const c of rawIn) {
      if (!c || typeof c !== "object") continue;
      const q = c as Record<string, unknown>;
      const to = id(q.to);
      if (!to) continue;
      const f0 = clamp01(num(q.from_t) ?? 0.4), f1 = clamp01(Math.max(f0, num(q.to_t) ?? f0 + 0.2));
      const swap = (Array.isArray(q.swap) ? q.swap : []).filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim().slice(0, 32));
      if (swap.length > 4) notes.push(`eras: an era change swaps at most 4 pieces; ${swap.length - 4} left out`);
      inShot.push({ to, ...(year(q.year) !== undefined ? { year: year(q.year) } : {}), from_t: f0, to_t: f1, swap: swap.slice(0, 4), ...(q.grade === "cut" ? { grade: "cut" as const } : { grade: "blend" as const }) });
    }
    if (inShot.length > 6) notes.push(`eras: at most 6 era changes in one shot; ${inShot.length - 6} left out`);
    inShot.sort((x, y) => x.from_t - y.from_t);
    // a change starts only after the one before it has finished
    const kept = inShot.slice(0, 6).filter((c, i, all) => i === 0 || c.from_t >= all[i - 1].to_t);
    track.push({ shots: [lo, hi], era, ...(year(r.year) !== undefined ? { year: year(r.year) } : {}), ...(kept.length ? { in_shot: kept } : {}) });
  }
  const named = [...(Array.isArray(o.list) ? o.list : []), o.default, o.era, ...track.flatMap((s) => [s.era, ...(s.in_shot ?? []).map((c) => c.to)])].map(id).filter((x): x is string => !!x);
  const list = [...new Set(named)];
  if (list.length > 6) {
    notes.push(`eras: a reel crosses at most 6 eras; ${list.slice(6).join(", ")} left out`);
    const keep = new Set(list.slice(0, 6));
    for (let i = track.length - 1; i >= 0; i--) {
      if (!keep.has(track[i].era)) track.splice(i, 1);
      else if (track[i].in_shot) track[i] = { ...track[i], in_shot: track[i].in_shot!.filter((c) => keep.has(c.to)) };
    }
    list.length = 6;
  }
  if (!list.length) return undefined;
  const def = id(o.default) && list.includes(id(o.default)!) ? id(o.default)! : id(o.era) && list.includes(id(o.era)!) ? id(o.era)! : list[0];
  const bridges: Record<string, EraBridge> = {};
  if (o.bridges && typeof o.bridges === "object") {
    for (const [k, v] of Object.entries(o.bridges as Record<string, unknown>).slice(0, 12)) {
      const m = /^\s*(\d+)\s*>\s*(\d+)\s*$/.exec(k);
      if (!m || !(ERA_BRIDGES as readonly string[]).includes(String(v))) { notes.push(`eras: bridge "${k}: ${String(v)}" was left out`); continue; }
      const a = Number(m[1]), b = Number(m[2]);
      if (b !== a + 1 || b > last) continue;
      bridges[`${a}>${b}`] = v as EraBridge;
    }
  }
  const hold = (Array.isArray(o.hold) ? o.hold : []).map(id).filter((x): x is string => !!x && list.includes(x)).slice(0, 2);
  return { list, default: def, track, ...(Object.keys(bridges).length ? { bridges } : {}), ...(hold.length ? { hold } : {}) };
}

export type EraNow = {
  era: string; year?: number;
  /** an era change under way inside the shot: where to, how far (0..1), the pieces dissolving, how the grade moves */
  to?: { era: string; year?: number; blend: number; swap: string[]; grade: "blend" | "cut" };
  /** how the reel enters this shot from the one before, when the eras say */
  bridge?: EraBridge;
};

/** The era of shot `index` at shot time `t`. With no track every shot is `timeless` (no era filter applies). */
export function eraAt(eras: EraTrack | undefined | null, index: number, t = 0): EraNow {
  if (!eras || typeof eras !== "object") return { era: TIMELESS };
  const span = (Array.isArray(eras.track) ? eras.track : []).find((s) => s && Array.isArray(s.shots) && index >= s.shots[0] && index <= s.shots[1]);
  let era = span?.era ?? eras.default ?? TIMELESS, yr = span?.year;
  let to: EraNow["to"];
  // changes that are over have happened; the one under way blends
  for (const c of Array.isArray(span?.in_shot) ? span!.in_shot : []) {
    if (!c || typeof c !== "object" || typeof c.to !== "string") continue;
    // a new era without a year of its own drops the old era's year
    if (t >= c.to_t) { era = c.to; yr = c.year; continue; }
    if (t >= c.from_t) to = { era: c.to, ...(c.year !== undefined ? { year: c.year } : {}), blend: c.to_t > c.from_t ? (t - c.from_t) / (c.to_t - c.from_t) : 1, swap: c.swap, grade: c.grade ?? "blend" };
    break;
  }
  const bridge = eras.bridges?.[`${index - 1}>${index}`];
  return { era, ...(yr !== undefined ? { year: yr } : {}), ...(to ? { to } : {}), ...(bridge ? { bridge } : {}) };
}
