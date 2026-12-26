import type { SceneTimeline } from "../../../remotion/schema";
import type { CamKey, Shot, Staging } from "../../../remotion/stage/types";
import { DIRECTORS } from "../../looks/direction";
import type { Moment, Proposal } from "../../looks/direction/types";
import { cutTimes } from "./clock";
import { newsOf } from "./feels";
import { asPlanned, mendReel } from "./edges";
import { factsOf, isLocked, secondsOf } from "./facts";
import { clockOf, faultsOf } from "./plan";
import { isPhrased, rephrased } from "./phrases";
import { why } from "./safe";
import { warp } from "../../story/stage/cues";

const r5 = (v: number) => Math.round(v * 1e5) / 1e5;
/** a stretch of the plan: one part with its key, or one of the style's own pages with all of its parts and keys */
type Run = { cells: number[]; keys: CamKey[]; page: boolean };
function runsOf(told: readonly Moment[], cam: readonly CamKey[]): Run[] | null {
  const out: Run[] = []; let k = 0;
  for (let c = 0; c < told.length; c++) {
    if (told[c].cue?.beat === undefined) { if (!cam[k]?.lens) return null; out.push({ cells: [c], keys: [cam[k++]], page: false }); continue; }
    const r: Run = { cells: [c], keys: [], page: true }; while (told[c + 1]?.cue?.beat === r.cells.length) r.cells.push(++c);
    do r.keys.push(cam[k++]); while (cam[k]?.lens?.cue?.beat === r.keys.length); if (r.keys.some((x) => !x?.lens)) return null; out.push(r);
  }
  return k === cam.length ? out : null;
}
/** the parts as they lie now: `told` keeps the times of the plan, the keys have those of the recorded reel */
export function toldNow(sh: Pick<Shot, "told" | "cam">): Moment[] {
  const told = sh.told ?? [], runs = runsOf(told, sh.cam); if (!runs) return [...told];
  const starts = runs.flatMap((r) => (r.page ? (() => { const a = r.keys[0].t, o = told[r.cells[0]].t0, z = told[r.cells.at(-1)!].t1; return r.cells.map((c) => ({ c, a, share: (told[c].t0 - o) / Math.max(1e-6, z - o) })); })() : [{ c: r.cells[0], a: r.keys[0].t, share: 0 }])), live = runs.filter((r) => !r.keys[0].lens!.skip);
  const endOf = (r: Run) => live[live.indexOf(r) + 1]?.keys[0].t ?? 1;
  return runs.flatMap((r) => { if (r.keys[0].lens!.skip) return []; const b = endOf(r), l = starts.filter((s) => r.cells.includes(s.c)); return l.map((s, n) => ({ ...told[s.c], t0: s.a + (b - s.a) * s.share, t1: l[n + 1] ? s.a + (b - s.a) * l[n + 1].share : b })); });
}

/**
 * Puts each cut back on its cue once the lengths are final: on its word, on its act, or on its share of the
 * scene, and then on the frame this director may cut on. Set-ups, their order and every length stay. A part that has
 * become too short is marked `skip` and returns when there is room again. Everything is worked out from `told`, which
 * never changes, so twice is the same as once. The style's own pages move with their cuts, and what the style adds for
 * itself is made again for the new times.
 */
export function retimeShots(t: SceneTimeline): SceneTimeline {
  // (a plan that cannot be read keeps its shares of each scene, which is never wrong, only less exact)
  try { return retimed(t); } catch (e) { console.warn(`[shots] the cuts stay on their shares: ${why(e)}`); return t; }
}
function retimed(t: SceneTimeline): SceneTimeline {
  const st = t.staging; if (!st) return t; const p = DIRECTORS[t.template]; if (!p) return t;
  const secs = secondsOf(t); let from = 0;
  const shots = (st.shots as Shot[]).map((x) => ({ ...x, cam: x.cam?.map(asPlanned) })).map((sh0, i): Shot => {
    // (first the deeds go back to their words, then the cuts go back to the deeds)
    const sec = secs[i], at0 = from, sh = sec && t.scenes[i] ? warp(sh0, t.scenes[i], sec) : sh0; from += sec ?? 0; if (sec && t.scenes[i] && isPhrased(sh.cam)) return { ...sh, cam: rephrased(t.scenes[i], sh.cam, sec) }; const told = sh.told; if (!sec || !told?.length || !t.scenes[i] || isLocked(sh)) return sh;
    const runs = runsOf(told, sh.cam); if (!runs) return sh; const seed = st.seed ?? 0, own = p.own, context = { t, staging: st, scene: i, seed, seconds: sec };
    // the style's own ticks and pages for the new lengths; its parts keep the ids they had
    let asked: ReturnType<NonNullable<typeof own>["propose"]> | null = null; const clean = told.map((m) => { const { beat, ...cue } = m.cue ?? {}; void beat; const { cue: c, ...rest } = m; void c; return { ...rest, ...(Object.keys(cue).length ? { cue } : {}) } as Moment; });
    if (own) try { asked = own.propose({ ...context, moments: clean }); } catch { asked = null; }
    const times = cutTimes(clean, clockOf(t, sh, i, sec, at0, p, asked?.ticks));
    const cam: CamKey[] = runs.flatMap((r, n): CamKey[] => {
      const first = r.cells.findIndex((c) => !times[c].skip), skip = first < 0, a = times[r.cells[skip ? 0 : first]].at / sec, next = runs.slice(n + 1).flatMap((x) => x.cells).find((c) => !times[c].skip), b = next === undefined ? 1 : times[next].at / sec;
      const page: Proposal | undefined = r.page ? asked?.proposals.find((x) => x.id === r.keys[0].lens!.setup && x.keys.length === r.keys.length || x.keys.length === r.keys.length && x.covers.length === r.cells.length && x.covers.every((id, z) => id === told[r.cells[z]].id)) : undefined;
      // the pictures inside a page keep apart, also when the voice is quicker than thought: too near to each other they share the page evenly
      const inner = r.keys.map((k, j) => { if (!j) return a; const own1 = page?.keys[j]?.t, was = Math.max(0, Math.min(1, (k.t - r.keys[0].t) / Math.max(1e-6, spanOf(sh.cam, r) - r.keys[0].t))); return own1 !== undefined ? Math.max(a, Math.min(b, own1)) : a + (b - a) * was; }), close = inner.some((x, j) => ((inner[j + 1] ?? b) - x) * sec < 0.5);
      return r.keys.map((k, j): CamKey => {
        const at = close && r.keys.length > 1 ? a + ((b - a) * j) / r.keys.length : inner[j];
        const { skip: _s, ...lens } = k.lens!; void _s; const { cut: _c, ...key } = k; void _c;
        return { ...key, t: r5(at), ...(at > 0.001 ? { cut: true } : {}), lens: { ...lens, ...(skip ? { skip: true } : {}) } };
      });
    });
    // a deed that a quick voice brings before its own picture opens pulls that picture forward, as far as the one before it can be read
    const shown = (l: readonly CamKey[]) => l.flatMap((k, n) => (k.lens?.skip ? [] : [n])), under = (l: readonly CamKey[], u: number) => shown(l).filter((n) => l[n].t <= u + 1e-6).at(-1) ?? 0;
    for (const c of sh0.cues ?? []) {
      const now = sh.cues?.find((x) => x.word === c.word && x.deed === c.deed && x.s === c.s), n = under(sh0.cam, c.t); if (!now || n === 0 || cam.length !== sh0.cam.length || cam[n]?.lens?.skip || cam[n].t <= now.t) continue;
      const before = shown(cam).filter((x) => x < n).at(-1), to = Math.max(before === undefined ? 0 : cam[before].t + SHORTEST / sec, now.t - 0.1 / sec); if (to <= now.t) cam[n] = { ...cam[n], t: r5(to) };
    }
    let mine = sh.own?.[t.template]; if (own) try { const v = own.plan({ ...context, moments: toldNow({ told, cam }), chosen: cam.filter((k) => !k.lens?.skip) }); if (v !== undefined) mine = v; } catch { /* as it was */ }
    return { ...sh, cam, ...(mine !== undefined ? { own: { ...sh.own, [t.template]: mine } } : {}) };
  });
  // the pictures begin elsewhere now, and whoever moves stands elsewhere then: their edges are looked at again
  const now = shots.map((s) => ({ ...s })), out = { ...t, staging: { ...st, shots: now } }, facts = factsOf(out, out.staging as Staging);
  const news = newsOf(out, out.staging as Staging, facts.map((f) => f.sec)); // (whoever has just been struck by something stays as large as they were)
  mendReel(out, out.staging as Staging, facts, now, (f, a, z) => [...news.filter((q) => q.scene === f.i && q.on < z * f.sec && q.on + 1.5 > a * f.sec).flatMap((q) => q.who), ...(f.shot.steps ?? []).filter((q) => q.t < z && q.t + q.d > a).flatMap((q) => [q.who, q.target?.split(".")[0] ?? ""]), ...(f.shot.actions ?? []).filter((q) => q.t >= a - 0.02 && q.t < z).map((q) => q.who ?? "")], (l) => faultsOf(out, out.staging as Staging, l, p), !!(t as { story?: unknown }).story);
  return out;
}
/** seconds a picture stands at the least */
const SHORTEST = 0.45;
/** where the page ends as the keys stand now */
function spanOf(cam: readonly CamKey[], r: Run): number { const k = cam.indexOf(r.keys.at(-1)!); return cam.slice(k + 1).find((x) => !x.lens?.skip)?.t ?? 1; }

/** Pictures that were put in or changed after the plan (the mending, story/check): the style's own page of such a shot is laid out again for the pictures it has now, or its panels would go on showing the old ones */
export function repaged(t: SceneTimeline, was: SceneTimeline): SceneTimeline {
  const st = t.staging as Staging | undefined, own = DIRECTORS[t.template]?.own, old = was.staging?.shots as Shot[] | undefined; if (!st || !own || !old) return t; const secs = secondsOf(t);
  return { ...t, staging: { ...st, shots: (st.shots as Shot[]).map((sh, i): Shot => {
    const told = sh.told, cam = sh.cam?.filter((k) => !k.lens?.skip); if (sh.cam === old[i]?.cam || !told?.length || !cam?.length || cam.some((k) => !k.lens) || isLocked(sh)) return sh;
    const now: Moment[] = runsOf(told, sh.cam) ? toldNow(sh) : cam.map((k, n) => { const m = [...told].reverse().find((x) => x.t0 <= k.t + 0.01) ?? told[0], { cue: _c, ...rest } = m; void _c; return { ...rest, id: `${m.id}.${n}`, t0: k.t, t1: cam[n + 1]?.t ?? 1 }; });
    try { const v = own.plan({ t, staging: st, scene: i, seed: st.seed ?? 0, seconds: secs[i], moments: now, chosen: cam }); return v === undefined ? sh : { ...sh, own: { ...sh.own, [t.template]: v } }; } catch { return sh; }
  }) } };
}
