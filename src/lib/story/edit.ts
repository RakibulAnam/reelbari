import type { SceneTimeline } from "../../remotion/schema";
import { before, nowOf, play } from "./play";
import { own, speakerOf, stops, wordsOf } from "./sentences";
import type { Beat, Is, Rec, Sentence } from "./types";

/**
 * A reel somebody changed keeps the record of everything that did not change. A line with new words is read again, alone, with the
 * state just before it and what follows; everything else stays as the customer saw it.
 */
/** the stored record, and what the customer asked to be done differently while the words stay */
export type Prior = Rec & { ask?: string };
export type Carried = { rec: Rec; /** the sentences to be read again */ open: number[]; ask?: string };
const key = (s: string) => wordsOf(s).join(" ").toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu, "").replace(/\s+/g, " ").trim();

export function carryOver(t: SceneTimeline, prior: Prior): Carried | null {
  if (prior.v !== 1 || prior.by === "rules" || !prior.sentences?.length) return null;
  const had = new Map<number, Sentence[]>(); for (const s of prior.sentences) had.set(s.scene, [...(had.get(s.scene) ?? []), s]);
  const free = new Set(had.keys()), left = new Set(prior.sentences.map((s) => s.n)), out: { s: Sentence; was?: number }[] = []; let at = 0;
  t.scenes.forEach((sc, i) => {
    const said = key(sc.voiceover ?? ""), who = speakerOf(t, i), shown = key(sc.shot ?? "");
    // a scene that is as it was brings its sentences along, the nearest one first
    const same = [...free].filter((k) => { const l = had.get(k)!, v = l.filter((s) => s.from >= 0); return said ? v.length > 0 && key(v.map((s) => s.text).join(" ")) === said && v[0].says === who : !v.length && shown.length > 0 && shown.includes(key(l[0].text)); }).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    if (same !== undefined) { free.delete(same); at = same + 1; for (const s of had.get(same)!) { left.delete(s.n); out.push({ s: { ...s, scene: i }, was: s.n }); } return; }
    const words = wordsOf(sc.voiceover ?? ""), mine: Sentence[] = words.length ? own(t, i, words, who) : stops(sc.shot ?? "").slice(0, 3).map((text) => ({ n: 0, text, picture: true, scene: i, from: -1, to: -1 }));
    for (const s of mine) { const was = prior.sentences.find((q) => left.has(q.n) && q.says === s.says && !!q.picture === !!s.picture && key(q.text) === key(s.text))?.n; if (was) left.delete(was); out.push({ s, ...(was ? { was } : {}) }); }
  });
  const open = out.flatMap((x, k) => (x.was ? [] : [k + 1])); if (!out.length || open.length > 0.6 * out.length) return null;
  let place = prior.beats[0]?.place ?? prior.places[0].id;
  const beats = out.map(({ was }, k): Beat => { const b = was ? prior.beats.find((x) => x.s === was) : undefined; if (b) { place = b.place; return { ...structuredClone(b), s: k + 1 }; } return { s: k + 1, place, deeds: [] }; });
  const { ask, ...rec } = prior; return { rec: { ...rec, sentences: out.map(({ s }, k) => ({ ...s, n: k + 1 })), beats }, open, ...(ask?.trim() && !open.length ? { ask: ask.trim() } : {}) };
}

const say = (i: Is | undefined) => (i ? [i.pose, i.rel, i.of].filter(Boolean).join(" ") : "");
const plain = (b: Beat) => JSON.stringify({ ...b, deeds: b.deeds.map(({ made: _made, ...d }) => { void _made; return { ...d, ...(d.end ? { end: say(d.end) } : {}), ...(d.then ? { then: Object.fromEntries(Object.entries(d.then).map(([k, v]) => [k, typeof v === "string" ? v : say(v)])) } : {}) }; }) });
/** what the model is told besides the script: names, how things are just before, and what is recorded already */
export function askAgain(c: Carried): string {
  const { rec, open } = c, told = play(rec), head = [`Places (use these ids): ${rec.places.map((p) => `${p.id} (${p.what}${p.has.length ? `; there: ${p.has.join(", ")}` : ""})`).join(", ")}`, `Seen besides the cast: ${rec.cast.map((x) => x.id).join(", ")}. Things: ${Object.keys(rec.things).join(", ") || "none"}`];
  if (!open.length) return [...head, "The film is already recorded:", ...rec.beats.map(plain), "Somebody watched it and asks for a change in what people do (below). Write again ONLY the beats this change touches, whole, with the same sentence numbers; a changed state must still fit the beats after it. Beats you leave out stay as they are.", `They ask: ${(c.ask ?? "").replace(/\s+/g, " ").slice(0, 600)}`].join("\n");
  const lines = open.flatMap((n, k) => {
    if (open[k - 1] === n - 1) return []; const m = { s: n, k: 0 }, end = open.slice(k).find((x, i, l) => l[i + 1] !== x + 1)!, next = rec.beats[end];
    return [`Just before sentence ${n}: ${[...rec.cast.map((x) => `${x.id} ${say(nowOf(told.is[x.id], m))}`), ...told.holds.filter((h) => before(h.a, m) && !before(h.b, m)).map((h) => `${h.v.thing} in ${h.v.who} ${h.v.at}`)].join("; ")}.`, ...(next ? [`After it, already recorded: ${plain(next)}`] : [])];
  });
  return [...head, ...lines, `Write beats ONLY for sentence${open.length > 1 ? "s" : ""} ${open.join(", ")}: the others are recorded already and stay.`].join("\n");
}
/** the new beats in their places */
export function patch(rec: Rec, got: Rec, only: readonly number[]): Rec {
  const places = [...rec.places]; for (const p of got.places) { const old = places.find((q) => q.id === p.id); if (old) old.has = [...new Set([...old.has, ...p.has])]; else if (got.beats.some((b) => b.place === p.id)) places.push(p); }
  const fresh = got.beats.filter((b) => !only.length || only.includes(b.s));
  return { ...rec, by: rec.by, places, cast: [...rec.cast, ...got.cast.filter((c) => !rec.cast.some((x) => x.id === c.id))], start: { ...Object.fromEntries(got.cast.filter((c) => !rec.cast.some((x) => x.id === c.id)).map((c) => [c.id, { pose: "gone" as const }])), ...rec.start }, things: { ...got.things, ...rec.things }, beats: rec.beats.map((b) => fresh.find((x) => x.s === b.s) ?? b) };
}
