import type { SceneTimeline } from "../../remotion/schema";
import { MAX_REEL_SEC } from "../../remotion/meta";
import { hash32 } from "../../remotion/stage/seed";
import { wordsOf } from "./sentences";
import { startsOf } from "./stage/cues";
import type { Mark, Rec, Sentence } from "./types";

/**
 * Cuts the reel where the record changes. A scene is one picture in one place, so a scene that tells of two places becomes two, and
 * what the script only shows between two lines gets a silent scene of its own. No word is changed, dropped or moved; only a line of the
 * narrator's may be read over two scenes, split between two of its sentences.
 */
type Scene = SceneTimeline["scenes"][number];
const MOST = 20, /** a silent picture: its opening, and each thing that happens in it */ OPEN = 0.9, EACH = 1.05, SHORT = 2, LONG = 5, /** deeds in one silent picture */ FULL = 4;
const busy = (rec: Rec, s: Sentence) => { const b = rec.beats[s.n - 1], words = new Set((b?.deeds ?? []).filter((d) => !d.made).map((d) => `${d.word}|${d.do}`)); return words.size + (b?.world?.length ? 1 : 0); };
type Cut = { voice?: number; list: Sentence[] };

export function recut(t: SceneTimeline, rec: Rec): { timeline: SceneTimeline; rec: Rec } {
  const place = (s: Sentence) => rec.beats[s.n - 1]?.place, hour = (s: Sentence) => rec.beats[s.n - 1]?.time, cuts: Cut[] = [];
  for (const s of rec.sentences) {
    const last = cuts[cuts.length - 1], prev = last?.list[last.list.length - 1], goesOn = !!prev && place(prev) === place(s) && (!hour(s) || hour(s) === hour(prev));
    if (s.from >= 0) { if (last?.voice === s.scene && goesOn) last.list.push(s); else cuts.push({ voice: s.scene, list: [s] }); continue; }
    const n = last && last.voice === undefined ? last.list.reduce((k, x) => k + busy(rec, x), 0) : Infinity;
    if (last && last.voice === undefined && goesOn && n + busy(rec, s) <= FULL && last.list.length < 4) last.list.push(s); else cuts.push({ list: [s] });
  }
  // a silent scene the writer made up tells nothing the words do not tell again: only the reel's opening keeps it, as a breath before the first word
  const told = new Set(cuts.map((c) => c.voice)), made = t.scenes.map((s, i) => ({ s, i })).filter(({ s, i }) => !told.has(i) && !wordsOf(s.voiceover ?? "").length), scenes: Scene[] = [], list: Sentence[] = [], id = (k: string) => `s_${hash32(`${t.scenes[0]?.id}|${k}`).toString(36)}`;
  const first = made.find(({ i }) => i === 0), quiet = cuts[0]?.voice === undefined;
  if (first && !quiet && cuts.length < MOST) scenes.push({ ...first.s, acts: [], durationSec: SHORT });
  const parts = new Map<number, number>(); for (const c of cuts) if (c.voice !== undefined) parts.set(c.voice, (parts.get(c.voice) ?? 0) + 1); const seen = new Map<number, number>();
  for (const c of cuts) {
    const scene = scenes.length;
    if (c.voice === undefined) {
      const near = t.scenes[c.list[0].scene] ?? t.scenes[0], deeds = c.list.reduce((n, s) => n + busy(rec, s), 0), text = c.list.map((s) => s.text).join(" ");
      const spare = made.find(({ i }) => i > 0 || quiet); if (spare) made.splice(made.indexOf(spare), 1);
      scenes.push({ ...(spare?.s ?? near), id: spare?.s.id ?? id(text), headline: text.slice(0, 118) || near.headline, subtext: "", voiceover: "", shot: text.slice(0, 600), speaker: "", narrated: false, cast: [], acts: [], actions: [], sounds: [], cards: [], props: [], shots: [], emphasis: [], delivery: "", onscreen: undefined, screen: null, visual: null, words: undefined, audioDurationSec: undefined, durationSec: Math.min(LONG, Math.max(SHORT, OPEN + EACH * deeds)) } as unknown as Scene);
      for (const s of c.list) list.push({ ...s, scene });
      continue;
    }
    const sc = t.scenes[c.voice], n = parts.get(c.voice)!, k = seen.get(c.voice) ?? 0; seen.set(c.voice, k + 1);
    if (n === 1) { scenes.push({ ...sc, acts: [] } as Scene); for (const s of c.list) list.push({ ...s, scene }); continue; }
    const all = sc.voiceover.trim().split(/\s+/), from = c.list[0].from, to = c.list[c.list.length - 1].to, share = (to - from + 1) / all.length;
    scenes.push({ ...sc, id: k ? id(`${sc.id}${k}`) : sc.id, voiceover: all.slice(from, to + 1).join(" "), acts: [], words: undefined, audioDurationSec: undefined, durationSec: Math.max(SHORT, Math.round(sc.durationSec * share * 10) / 10) } as unknown as Scene);
    for (const s of c.list) list.push({ ...s, scene, from: s.from - from, to: s.to - from });
  }
  // never longer than a reel may be: the silent pictures give first
  let over = scenes.reduce((n, s) => n + s.durationSec, 0) - MAX_REEL_SEC; for (const s of [...scenes].filter((x) => !x.voiceover).sort((a, b) => b.durationSec - a.durationSec)) { if (over <= 0) break; const cut = Math.min(over, s.durationSec - SHORT); s.durationSec = Math.round((s.durationSec - cut) * 10) / 10; over -= cut; }
  while (scenes.length > MOST) { const i = scenes.findIndex((s, k) => k > 0 && !s.voiceover && !scenes[k - 1].voiceover); const at = i > 0 ? i : scenes.findIndex((s) => !s.voiceover); if (at < 0) break; const into = at > 0 ? at - 1 : 0; scenes.splice(at, 1); for (const s of list) { if (s.scene === at) { s.scene = into; } else if (s.scene > at) s.scene--; } }
  return { timeline: { ...t, scenes }, rec: { ...rec, sentences: list.map((s, k) => ({ ...s, n: k + 1 })) } };
}

/** The clock between the record and the reel: where in which scene a moment is, and which moment a scene is at. */
export type Clock = { /** the scene and the share 0..1 of it */ at: (m: Mark) => { scene: number; u: number }; /** the word a moment falls on (its number in the scene), and the seconds after it begins */ word: (m: Mark) => { word: number; dt: number } | undefined; from: (scene: number) => Mark; to: (scene: number) => Mark; sec: (scene: number) => number };
export function clockOf(t: SceneTimeline, rec: Rec): Clock {
  const by = t.scenes.map((_, i) => rec.sentences.filter((s) => s.scene === i)), sec = (i: number) => Math.max(0.5, t.scenes[i].audioDurationSec ? Math.max(t.scenes[i].durationSec, t.scenes[i].audioDurationSec!) : t.scenes[i].durationSec);
  const starts = t.scenes.map((s, i) => startsOf(s, sec(i)));
  const span = (s: Sentence): [number, number] => {
    const i = s.scene, D = sec(i), all = by[i], voiced = all.filter((x) => x.from >= 0);
    if (s.from >= 0) { const next = voiced[voiced.indexOf(s) + 1]; return [starts[i][s.from] ?? 0, next ? starts[i][next.from] ?? D : Math.max(D - 0.35, (starts[i][s.to] ?? 0) + 0.3)]; }
    const only = all.filter((x) => x.from < 0), w = only.map((x) => Math.max(0.5, busy(rec, x))), sum = w.reduce((a, b) => a + b, 0), k = only.indexOf(s), a = w.slice(0, k).reduce((p, q) => p + q, 0) / sum, b = a + w[k] / sum, t0 = 0.35, t1 = D - 0.45; return [t0 + (t1 - t0) * a, t0 + (t1 - t0) * b];
  };
  const wordTime = (s: Sentence, k: number) => { const n = s.to - s.from + 1, [a, b] = span(s), w = s.from + Math.min(n - 1, Math.floor(k * n + 1e-6)), t0 = starts[s.scene][w] ?? a, t1 = w < s.to ? starts[s.scene][w + 1] ?? b : b; return { w, t: t0 + (t1 - t0) * Math.max(0, Math.min(1, k * n - (w - s.from))) , t0 }; };
  const N = rec.sentences.length, seconds = (m: Mark): { scene: number; x: number } => { const s = rec.sentences[Math.min(N, m.s) - 1], [a, b] = span(s); if (m.k >= 1) return { scene: s.scene, x: s.scene !== rec.sentences[m.s]?.scene ? sec(s.scene) : b }; return { scene: s.scene, x: s.from >= 0 ? wordTime(s, m.k).t : a + (b - a) * m.k }; };
  return {
    sec, at: (m) => { const q = seconds(m); return { scene: q.scene, u: Math.max(0, Math.min(1, q.x / sec(q.scene))) }; },
    word: (m) => { const s = rec.sentences[Math.min(N, m.s) - 1]; if (s.from < 0 || m.k >= 1) return undefined; const q = wordTime(s, m.k); return { word: q.w, dt: Math.round((q.t - q.t0) * 100) / 100 }; },
    // (a scene nobody tells is the breath before the next word)
    from: (i) => { const s = by[i][0]; if (s) return { s: s.n, k: 0 }; const n = rec.sentences.find((x) => x.scene > i); return n ? { s: n.n, k: 0 } : { s: N, k: 1 }; },
    to: (i) => { const s = by[i][by[i].length - 1]; if (s) return { s: s.n, k: 1 }; const n = rec.sentences.find((x) => x.scene > i); return n ? { s: n.n, k: 0 } : { s: N, k: 1 }; },
  };
}
