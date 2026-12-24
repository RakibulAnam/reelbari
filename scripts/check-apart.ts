/**
 * Seven directors, not seven coats of paint (DESIGN 5.7): for every pair of styles on the same script and the same staging
 * the pictures, the cuts, who and what carries them, and the hook, the turn and the ending differ. And inside one style
 * five scripts do not open, end or decorate the same way.
 *   npx tsx scripts/check-apart.ts      SHOW=1 prints every pair
 */
import type { SceneTimeline, TemplateId } from "../src/remotion/schema";
import { DIRECTORS } from "../src/lib/looks/direction";
import { candidatesOf, momentsOf, RANK, type Cand, type Fingerprint } from "../src/lib/studio/shots";
import { readLedger } from "../src/lib/studio/ledger";
import { planOf, savedOf, SCRIPTS, shownOf, STYLES, type Shown } from "./check-direction";

/** DESIGN 5.4: whose device it is; the others have it in `never`. Carriers and lenses that only one may use stand below it */
const OWNER: Record<string, TemplateId> = { hose_iris: "rubberHose", hose_pass: "rubberHose", comic_panels: "halftoneComic", comic_impact: "halftoneComic", doodle_turn: "notebookDoodle", doodle_tear: "notebookDoodle", doodle_rubout: "notebookDoodle", doodle_fold: "notebookDoodle", kantha_unroll: "nakshiKantha", kantha_sewover: "nakshiKantha", kantha_turncloth: "nakshiKantha", kantha_pullthread: "nakshiKantha", light_match: "lightShadow", light_lampdown: "lightShadow", retro_door: "retro3d", retro_steps: "retro3d", clay_turntable: "clay", clay_squash: "clay", clay_pass: "clay" };
const CARRIER: Record<string, TemplateId> = { light: "lightShadow", shadow: "lightShadow", panel: "halftoneComic", border: "nakshiKantha", note: "notebookDoodle" };
type Film = { reel: SceneTimeline; shown: Shown[]; cands: readonly Cand[] };
const at = (f: Film, s: number) => f.shown.find((q) => q.a <= s && q.b > s) ?? f.shown.at(-1)!, cand = (f: Film, q: Shown) => f.cands.find((c) => c.id === q.v.setup);
/** the same camera? People the same: only 25 degrees round, two sizes or another page make it another one */
function sameCamera(a: Film, p: Shown, b: Film, q: Shown): boolean {
  const c = cand(a, p), d = cand(b, q); if (!c || !d) return p.v.setup === q.v.setup; if (c.page !== d.page && (c.page || d.page)) return false; if (c.page && d.page && c.id !== d.id) return false;
  return Math.abs(p.v.yaw - q.v.yaw) < 25 && Math.abs(p.v.pitch - q.v.pitch) < 15 && Math.abs(RANK[c.size] - RANK[d.size]) < 2;
}
/** WHAT is on the picture, without the angle: what carries it, who is in it, near or far, and the thing only this director shows */
const what = (f: Film, q: Shown) => { const c = cand(f, q); return [q.v.by ?? "person", q.v.stage?.drop?.length && !q.v.frame.length ? "nobody" : [...q.v.frame].sort().join("+"), c ? (RANK[c.size] > 3 ? "near" : RANK[c.size] < 0.5 ? "far" : "whole") : "", c ? (c.own ? c.id : "") : q.v.setup /* a page of the style's own */].join("|"); };

void (async () => {
  const bad: string[] = []; let checks = 0; const ok = (y: boolean, x: string) => { checks++; if (!y) bad.push(x); };
  // ── every device has one owner, and no two directors open a purpose in the same way ──
  for (const id of STYLES) { const p = DIRECTORS[id]; for (const [d, o] of Object.entries(OWNER)) ok(o === id ? !p.never.includes(d) : p.never.includes(d) && !p.joins[d], `${id}: ${d} belongs to ${o}`);
    for (const [c, o] of Object.entries(CARRIER)) if (o !== id) ok(!p.telling.shows.includes(c as never) && !Object.values(p.telling.reveal).flat().includes(c as never), `${id}: shows by ${c}, which is ${o}'s`);
    ok(p.never.includes("iris") || id === "rubberHose", `${id}: may use an iris`); ok(!/^spot|corner/.test(String(p.signatures.find((g) => g.view.spot === "corner" && id !== "retro3d")?.id ?? "")), `${id}: a fixed corner camera`); }
  const uniqueOf = <T,>(l: T[]) => new Set(l.map((x) => JSON.stringify(x))).size;
  ok(uniqueOf(STYLES.map((s) => DIRECTORS[s].telling.joke)) === 7, "two directors have the same joke"); ok(uniqueOf(STYLES.map((s) => DIRECTORS[s].cutOn)) >= 6, "too many cut on the same thing");
  // (what comes first for one purpose may be shared by two of the seven at most, and never the whole order)
  for (const q of ["hook", "place", "turn"] as const) for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) ok(JSON.stringify(DIRECTORS[STYLES[i]].telling.reveal[q]) !== JSON.stringify(DIRECTORS[STYLES[j]].telling.reveal[q]), `${STYLES[i]} and ${STYLES[j]} tell the ${q} in the same order`);
  // ── every pair on every script ──
  const rows: Record<string, { cam: number[]; cuts: number[]; free: [number, number][]; what: number[]; first: number[] }> = {};
  for (const s of SCRIPTS) {
    const films = new Map<TemplateId, Film>(); let ms: ReturnType<typeof momentsOf> = [], secs: number[] = [], froms: number[] = [];
    for (const id of STYLES) { const { t, staging, plan } = await planOf(s, id), reel = savedOf(t, staging, plan); films.set(id, { reel, shown: shownOf(reel), cands: candidatesOf(DIRECTORS[id]) }); if (!ms.length) { ms = momentsOf(t, staging, readLedger(t)); secs = t.scenes.map((_, i) => (films.get(id)!.shown.filter((q) => q.scene === i).at(-1)?.b ?? 0) - (films.get(id)!.shown.find((q) => q.scene === i)?.a ?? 0)); froms = t.scenes.map((_, i) => films.get(id)!.shown.find((q) => q.scene === i)?.a ?? 0); } }
    for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) {
      const A = STYLES[j], B = STYLES[i], a = films.get(A)!, b = films.get(B)!, tag = `${s.name}: ${A} and ${B}`, end = a.shown.at(-1)!.b, n = Math.floor(end * 10); let cam = 0, other = 0;
      for (let k = 0; k < n; k++) { const p = at(a, k / 10), q = at(b, k / 10); if (!sameCamera(a, p, b, q)) cam++; if (what(a, p) !== what(b, q)) other++; }
      const inside = (f: Film) => f.shown.filter((q, x) => x && f.shown[x - 1].scene === q.scene).map((q) => q.a), ca = inside(a), cb = inside(b), hit = ca.filter((x) => cb.some((y) => Math.abs(x - y) <= 6 / 30)).length, share = hit / Math.max(1, Math.min(ca.length, cb.length));
      // (a cut that a hand-over or a blow asks of everybody is not counted against the pair: the window is the story's)
      const forced = ms.filter((m) => m.must && m.frame?.length).flatMap((m) => [froms[m.scene] + m.t0 * secs[m.scene], froms[m.scene] + m.t1 * secs[m.scene]]), free = (l: number[]) => l.filter((x) => !forced.some((y) => Math.abs(x - y) < 0.4)), fa = free(ca), fb = free(cb), fhit = fa.filter((x) => fb.some((y) => Math.abs(x - y) <= 6 / 30)).length, least = Math.min(fa.length, fb.length);
      const first = [...new Set(a.shown.map((q) => q.scene))].filter((x) => { const p = a.shown.find((q) => q.scene === x), q = b.shown.find((y) => y.scene === x); return p && q && (!sameCamera(a, p, b, q) || what(a, p) !== what(b, q)); }).length / new Set(a.shown.map((q) => q.scene)).size;
      ok(cam / n >= 0.45, `${tag}: another camera only ${Math.round((cam / n) * 100)}% of the time`); ok(fhit <= Math.ceil(0.6 * Math.min(fa.length, fb.length)), `${tag}: ${fhit} of ${Math.min(fa.length, fb.length)} free cuts inside scenes fall together`); ok(first >= 0.5, `${tag}: only ${Math.round(first * 100)}% of the scenes begin with another picture`); ok(other / n >= 0.4, `${tag}: the same people by the same means ${Math.round((1 - other / n) * 100)}% of the time`);
      ok(what(a, a.shown[0]) !== what(b, b.shown[0]), `${tag}: the hook shows the same: ${what(a, a.shown[0])}`); ok(what(a, a.shown.at(-1)!) !== what(b, b.shown.at(-1)!), `${tag}: the end shows the same: ${what(a, a.shown.at(-1)!)}`);
      const turn = ms.find((m) => m.purpose === "turn"); if (turn) { const l = (f: Film) => f.shown.filter((q) => q.scene === turn.scene && q.b > froms[turn.scene] + turn.t0 * secs[turn.scene] + 0.2 && q.a < froms[turn.scene] + turn.t1 * secs[turn.scene] - 0.2).map((q) => what(f, q)).join(" > "); ok(l(a) !== l(b), `${tag}: the turn shows the same: ${l(a)}`); }
      const r = (rows[`${A} / ${B}`] ??= { cam: [], cuts: [], free: [], what: [], first: [] }); r.cam.push(cam / n); r.cuts.push(share); r.free.push([fhit, least]); r.what.push(other / n); r.first.push(first);
    }
  }
  const pc = (x: number) => `${Math.round(x * 100)}%`.padStart(5), mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  if (process.env.SHOW) console.log("pair".padEnd(34) + "other camera (least)   other content (least)   cuts together (most)");
  const all = Object.entries(rows).sort((a, b) => mean(a[1].cam) - mean(b[1].cam)); for (const [k, r] of process.env.SHOW ? all : all.slice(0, 3)) console.log(`${k.padEnd(34)}${pc(mean(r.cam))} (${pc(Math.min(...r.cam))})         ${pc(mean(r.what))} (${pc(Math.min(...r.what))})         ${pc(mean(r.cuts))} (${pc(Math.max(...r.cuts))})`);
  // on one reel a pair has three or four free cuts, so there it is 60 % and the odd one; over all twelve it is 60 % sharp
  for (const [k, r] of all) { const n = r.free.reduce((a, x) => a + x[1], 0), h = r.free.reduce((a, x) => a + x[0], 0); ok(h <= 0.6 * n, `${k}: ${h} of ${n} free cuts fall together over all scripts`); }
  if (process.env.SHOW) console.log(`free cuts together, all pairs: ${pc(all.flatMap(([, r]) => r.free).reduce((a, x) => a + x[0], 0) / all.flatMap(([, r]) => r.free).reduce((a, x) => a + x[1], 0))}`);
  // ── one customer, one style, five reels running ──
  for (const id of STYLES) for (const start of [0, 5]) {
    const used: Fingerprint[] = []; for (const [k, s] of SCRIPTS.slice(start, start + 5).entries()) { const { plan } = await planOf(s, id, 11 + k, used.slice(-4)); used.push({ ...plan.used, palette: "", place: s.name }); }
    const open = new Set(used.map((u) => u.opening)), end = new Set(used.map((u) => u.ending)), sig = new Map<string, number>(); for (const u of used) for (const x of u.signatures) sig.set(x, (sig.get(x) ?? 0) + 1);
    if (process.env.SHOW) console.log(`${id}: ${used.map((u) => `${u.opening}..${u.ending}`).join("  ")}`);
    ok(open.size >= 4, `${id} from ${SCRIPTS[start].name}: ${open.size} openings in five reels (${[...open]})`); ok(end.size >= 4, `${id} from ${SCRIPTS[start].name}: ${end.size} endings in five reels (${[...end]})`); for (const [x, n] of sig) ok(n <= 3, `${id} from ${SCRIPTS[start].name}: ${x} in ${n} of five reels`); ok(used.every((u, k) => !k || u.opening !== used[k - 1].opening || u.ending !== used[k - 1].ending), `${id}: the same opening and ending twice running`);
  }
  if (bad.length) { console.log(`\n${bad.length} of ${checks} wrong:`); bad.slice(0, Number(process.env.MOST ?? 60)).forEach((x) => console.log(`  ${x}`)); process.exitCode = 1; } else console.log(`\nall ${checks} checks right`);
})();
