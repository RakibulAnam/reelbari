/**
 * The facts against the story RECORD (src/lib/story: what the writer understood), beside the facts against the picture (judge.ts).
 * So every miss has one of three causes: the record has it wrong (writer), the record has it and the picture does not (the job
 * that stages that kind of deed, or the camera), or this bench cannot see it (measure).
 */
import { any, BODY, cast, GROUND, LIKE, POSES, WET, type Verdict } from "./judge";
import type { Any } from "./run";
import type { Fact, Seen, Story } from "./types";

export const KINDS = ["writer", "moves", "hands", "world", "games", "camera", "measure"] as const;
export type Kind = (typeof KINDS)[number];
export type Scored = { inRecord: boolean; /** what the record says there */ what: string; /** only for a fact the picture has wrong */ kind?: Kind };
type Mark = { s: number; k: number };
type Row = Any;

const tokens = (s: string) => s.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
/** a moment of the record as one number: sentence 3, half way = 3.5 */
const num = (m: Mark) => m.s + m.k;
/** Which part of the record each sentence of the hand-cut text has: its words are looked up, in order, in the record's own sentences. */
export function parts(s: Story, rec: Row): { a: number; b: number; heard: boolean }[] {
  const said = (rec.sentences as Row[]).flatMap((x) => { const w = String(x.text).split(/\s+/).filter(Boolean); return w.flatMap((y, k) => { const q = tokens(y).join(""); return q ? [{ w: q, a: x.n + k / w.length, b: x.n + (k + 1) / w.length }] : []; }); });
  const mine = s.sentences.flatMap((x, n) => tokens(x.replace(/^[^:：]{1,24}[:：]\s/, "")).map((w) => ({ w, n }))), N = mine.length, M = said.length, L = Array.from({ length: N + 1 }, () => new Uint16Array(M + 1));
  for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) L[i][j] = mine[i].w === said[j].w ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const got = s.sentences.map(() => ({ a: Infinity, b: -Infinity, n: 0 })); for (let i = 0, j = 0; i < N && j < M; ) { if (mine[i].w === said[j].w && L[i][j] === L[i + 1][j + 1] + 1) { const g = got[mine[i].n]; g.a = Math.min(g.a, said[j].a); g.b = Math.max(g.b, said[j].b); g.n++; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  const end = rec.sentences.length + 1, out = got.map((g, n) => (g.n / Math.max(1, mine.filter((m) => m.n === n).length) >= 0.34 ? { a: g.a, b: g.b, heard: true } : null));
  return out.map((o, n) => { const next = out.slice(n + 1).find((x) => x)?.a ?? end, prev = out.slice(0, n).findLast((x) => x)?.b ?? 1; /* (a silent picture after a sentence belongs to it; one before the first belongs to the first) */ return o ? { a: n && prev > 1 ? o.a : 1, b: Math.max(o.b, next), heard: true } : { a: prev, b: Math.max(prev, next), heard: false }; });
}

const KIN: Record<string, string> = { happy: "joy", laugh: "joy", love: "joy", proud: "joy", calm: "calm", sad: "grief", cry: "grief", angry: "anger", afraid: "fear", shock: "fear", worried: "fear", shy: "fear", tired: "tired" };
const WORDS: Record<string, string[]> = { storm: ["storm"], wind: ["wind", "storm"], rain: ["rain", "storm"], flood: ["flood"], fire: ["fire"], smoke: ["smoke", "fire"], crowd: ["crowd"] };
/** what a deed is called when the writer only describes it ("bowls the ball overarm"): the record does say it */
const HOW: Record<string, RegExp> = { throw: /\b(?:bowl|throw|toss|hurl|fling|pitch)/, hit: /\b(?:hit|swing|strike|punch|smash|slap|jab|hook|knock)/, fall: /\b(?:fall|collapse|topple|drop|tumble)/, go: /\b(?:walk|step|stroll|head|wander)/, put: /\b(?:put|place|set|lay|tuck|hang)/, give: /\b(?:give|hand|offer|pass|pour)/, take: /\b(?:take|pick|grab|snatch|steal)/, open: /\bopen/, close: /\b(?:close|shut)/, wipe: /\b(?:wipe|wash|clean|scrub|rinse)/, look: /\b(?:look|stare|peek|gaze|watch|glance)/, laugh: /\b(?:laugh|giggle|grin)/, cry: /\b(?:cry|cries|weep|sob|tear)/, hold: /\b(?:hold|clutch|cling|grip)/, touch: /\b(?:touch|press|tap|pat|cover)/, push: /\bpush/, pull: /\b(?:pull|drag|tug)/, jump: /\b(?:jump|leap|hop)/, eat: /\b(?:eat|bite|chew|munch)/, drink: /\b(?:drink|sip)/, write: /\b(?:write|scribble)/, shout: /\b(?:shout|bark|yell|scream|meow)/, bend: /\b(?:bend|bow|lean)/, dig: /\bdig/ };
const GOING = /^(?:go|come|leave|run|follow|jump|climb|crawl|swim|fall|slip|ride|row|drive|sit|stand|lie|kneel|bend|turn|hide|dance)$/, GAME = /\b(?:ball|bat|hoop|goal|racket|wicket|stumps|boxing|ring|gloves?|net|pitch|shuttle)\b/;

export function score(s: Story, t: Any, seen: Seen, v: readonly Verdict[], told: Row, sec: (n: number) => { a: number; b: number }): Scored[] {
  const rec: Row = t.story, who = cast(s, t), at = parts(s, rec), beats = new Map<number, Row>(rec.beats.map((b: Row) => [b.s, b])), last = rec.sentences.length;
  const text = (id: string): string => { const c = (t.characters ?? []).find((x: Any) => x.id === id), x = (t.things ?? []).find((q: Any) => q.id === id); return `${id} ${id.replace(/[-_\d]+/g, " ")} ${c?.name ?? ""} ${x?.what ?? ""}`; }, fits = (id: string | undefined, ref: string) => !!id && who.means(text(id), ref);
  const people: string[] = rec.cast.map((c: Row) => c.id), named = Object.keys(s.cast), strangers = people.filter((p) => !named.some((n) => who.look(n).ids.has(p) || fits(p, n)));
  const spanAt = (l: Row[] | undefined, x: number): Row | undefined => l?.find((q) => num(q.a) <= x + 1e-6 && x < num(q.b) - 1e-6)?.v ?? (l?.length && num(l[l.length - 1].a) <= x ? l[l.length - 1].v : undefined);
  const placeAt = (x: number): string | undefined => beats.get(Math.min(last, Math.max(1, Math.floor(x + 1e-6))))?.place;
  // things named in the words of a game, or people who fight: the job of the games
  const sport = s.kind.some((k) => /sport|fight|game|match/.test(k)), gameish = (f: Fact, d?: Row) => /^(?:shoot|dribble)$/.test(d?.do ?? "") || sport && (GAME.test(`${f.with ?? ""} ${f.to ?? ""} ${f.holds ?? ""} ${f.lies ?? ""} ${d?.with ?? ""} ${d?.to ?? ""}`.replace(/\|/g, " ")) || /hit|kick|throw|catch|fall|lie/.test(`${f.deed ?? ""} ${f.is?.pose ?? ""}`));

  /** is it in the record, for these people? `d`: the deed that says so */
  const look = (f: Fact, ids: string[]): { ok: boolean; what: string; d?: Row } => {
    const w = at[f.s - 1], ends = [0.45, 0.25, 0.1, 0.01].map((k) => w.b - Math.min(1, w.b - w.a) * k), one = (g: (x: number) => boolean) => (f.not ? g(ends[3]) : ends.some(g)), ids1 = ids.length ? ids : [];
    const near = (told.deeds as Row[]).filter((d) => num(d.at) >= w.a - 0.09 && num(d.at) < w.b + 0.04), say = (d: Row) => [d.who, d.do === "other" ? d.how ?? "other" : d.do, d.to, d.with ? `with ${d.with}` : ""].filter(Boolean).join(" ");
    const isAt = (id: string, x: number): Row | undefined => spanAt(told.is[id], x), here = (id: string, x: number) => { const i = isAt(id, x); return !!i && i.pose !== "gone" && i.place === placeAt(x); };
    if (f.world) { const now = (x: number): string[] => [...(told.world as Row[]).filter((q) => num(q.a) <= x && x < num(q.b) && (!q.v.place || q.v.place === placeAt(x))).map((q) => q.v.what as string), .../* night by the clock is dark too */ (/night|midnight/.test(spanAt(told.time, x) ?? "") ? ["dark"] : [])], mob = (x: number) => rec.cast.some((c: Row) => (c.n ?? 0) >= 5 && here(c.id, x)); const ok = one((x) => f.world!.split("|").some((k) => (k === "calm" ? !now(x).some((y) => !/dark|light|crowd/.test(y)) : k === "light" ? !now(x).includes("dark") : k === "crowd" && mob(x) || (WORDS[k] ?? [k]).some((y) => now(x).includes(y))))); return { ok, what: `world ${[...new Set(ends.flatMap(now))].join(" ") || "nothing"}` }; }
    if (f.count) { const n = (x: number) => rec.cast.filter((c: Row) => here(c.id, x)).reduce((a: number, c: Row) => a + (c.n ?? 1), 0); return { ok: one((x) => n(x) === f.count), what: `${n(ends[3])} people` }; }
    if (f.open) { const l = (told.deeds as Row[]).filter((d) => num(d.at) < w.b && (/^(?:open|close)$/.test(d.do) && [d.to, d.with, d.who].some((x) => fits(x, f.open!)) || Object.entries(d.then ?? {}).some(([k, x]) => typeof x === "string" && /open|clos|shut/.test(x) && fits(k, f.open!)))).at(-1); return { ok: !!l && !/clos|shut/.test(`${l.do} ${JSON.stringify(l.then ?? {})}`), what: l ? say(l) : "never opened", d: l }; }
    if (f.lies) {
      const names = [...Object.keys(told.lies), ...Object.keys(rec.things)].filter((x, i, l) => l.indexOf(x) === i && fits(x, f.lies!)), ofs = f.of!.split("|"), on = (of: string | undefined, x: number) => !!of && (fits(of, f.of!) || ofs.some((o) => GROUND.test(o)) && /^(?:ground|floor)$/.test(of) || ofs.some((o) => WET.test(o)) && ((told.world as Row[]).some((q) => q.v.what === "flood" && num(q.a) <= x && x < num(q.b)) || WET.test(of)));
      const spot = (id: string, x: number) => { const l = (told.lies[id] ?? []).find((q: Row) => num(q.a) <= x && x < num(q.b))?.v; if (l) return l; const h = (told.holds as Row[]).find((q) => q.v.thing === id && num(q.a) <= x && x < num(q.b))?.v; return h ? { rel: "in", of: h.who, at: h.at } : undefined; };
      const ok = one((x) => names.some((id) => { const l = spot(id, x); return on(l?.of, x) || !!l?.at && ofs.some((o) => BODY.test(o) || /^(?:hands?|someone|pocket)$/.test(o)); }) || people.some((p) => fits(p, f.lies!) && on(isAt(p, x)?.of, x)));
      const l = names.map((id) => { const q = spot(id, ends[3]); return `${id} ${q?.rel ?? "?"} ${q?.of ?? "?"}`; }); return { ok, what: l.join("; ") || "no such thing in the record", d: near.filter((d) => [d.with, d.to, ...Object.keys(d.then ?? {})].some((x) => fits(x, f.lies!))).at(-1) };
    }
    // a thing or an animal the record keeps among the things: where it lies is how it is
    if (!ids1.length && (f.is || f.here) && f.is?.pose !== "gone") { const l = [...new Set([...Object.keys(told.lies), ...Object.keys(rec.things)])].filter((x) => fits(x, f.who!)), spot = (id: string, x: number) => (told.lies[id] ?? []).find((q: Row) => num(q.a) <= x && x < num(q.b))?.v ?? (told.holds as Row[]).filter((q) => q.v.thing === id && num(q.a) <= x && x < num(q.b)).map((q) => ({ rel: "on", of: q.v.who }))[0]; if (l.length) return { ok: one((x) => l.some((id) => { const q = spot(id, x); return !!q && (!f.is?.of || fits(q.of, f.is.of) || GROUND.test(q.of) && f.is.of.split("|").some((o) => GROUND.test(o))); })), what: l.map((id) => `${id} ${spot(id, ends[3])?.rel ?? "?"} ${spot(id, ends[3])?.of ?? "?"}`).join("; ") }; }
    if (!ids1.length && !f.deed) return { ok: false, what: `nobody called ${f.who} in the record` };
    const states = () => ids1.map((id) => { const i = isAt(id, ends[3]); return i ? `${id} ${i.pose}${i.of ? ` ${i.rel} ${i.of}` : ""}${i.pose !== "gone" && i.place !== placeAt(ends[3]) ? " elsewhere" : ""}` : `${id} ?`; }).slice(0, 3).join("; ");
    if (f.here) return { ok: one((x) => ids1.some((id) => here(id, x))), what: states() };
    if (f.is?.pose === "gone") return { ok: one((x) => !ids1.some((id) => here(id, x))), what: states() };
    if (f.says) { const l = (rec.sentences as Row[]).filter((x) => x.says && x.n + 1 > w.a + 0.02 && x.n < w.b - 0.02); return { ok: l.some((x) => ids1.includes(x.says)), what: `said by ${[...new Set(l.map((x) => x.says))].join(", ") || "the narrator"}` }; }
    if (f.is) {
      const want = f.is.pose.split("|").filter(Boolean).flatMap((p) => POSES[p] ?? [p]), rels = (f.is.rel ?? "on").split("|"), ofs = (f.is.of ?? "").split("|").filter(Boolean), by = rels.some((r) => /beside|behind|before|at/.test(r));
      const ok = one((x) => ids1.some((id) => { const i = isAt(id, x); if (!i || !here(id, x) || want.length && !want.includes(i.pose)) return false; if (!ofs.length) return true;
        const under = rels.includes("under"); if (fits(i.of, f.is!.of!) && (under === (i.rel === "under") || rels.includes("at") || by)) return true; if (!under && ofs.some((o) => GROUND.test(o)) && (!i.of || GROUND.test(i.of))) return true; if (ofs.some((o) => WET.test(o)) && (told.world as Row[]).some((q) => q.v.what === "flood" && num(q.a) <= x && x < num(q.b))) return true; if (ofs.some((o) => BODY.test(o)) && !!i.of && people.includes(i.of)) return true;
        // beside somebody: their last deed or the other's was with each other, here
        return by && people.some((p) => p !== id && fits(p, f.is!.of!) && here(p, x) && (told.deeds as Row[]).some((d) => num(d.at) < w.b && placeAt(num(d.at)) === placeAt(x) && (d.who === id && d.to === p || d.who === p && d.to === id))) || by && (told.deeds as Row[]).some((d) => d.who === id && num(d.at) < w.b && placeAt(num(d.at)) === placeAt(x) && fits(d.to, f.is!.of!)); }));
      return { ok, what: states(), d: near.filter((d) => ids1.includes(d.who) || Object.keys(d.then ?? {}).some((x) => ids1.includes(x))).at(-1) };
    }
    const heldAt = (id: string, x: number): Row[] => (told.holds as Row[]).filter((q) => q.v.who === id && num(q.a) <= x && x < num(q.b)).map((q) => q.v);
    if (f.holds) return { ok: one((x) => ids1.some((id) => heldAt(id, x).some((h) => (fits(h.thing, f.holds!) || !!f.wears && fits(h.thing, f.wears)) && (f.at !== "head" || h.at === "head" || near.some((d) => d.who === id && (d.part === "head" || /head|overhead/.test(d.how ?? ""))))) || people.some((p) => fits(p, f.holds!) && isAt(p, x)?.of === id))), what: ids1.map((id) => `${id} holds ${heldAt(id, ends[3]).map((h) => `${h.thing}${f.at ? ` in the ${h.at}` : ""}`).join(", ") || "nothing"}`).join("; ") };
    if (f.wears) { const dress = (id: string) => `${rec.cast.find((c: Row) => c.id === id)?.what ?? ""} ${JSON.stringify((t.characters ?? []).find((c: Any) => c.id === id)?.recipe?.says ?? "")} ${(t.characters ?? []).find((c: Any) => c.id === id)?.look ?? ""}`; return { ok: ids1.some((id) => ends.some((x) => heldAt(id, x).some((h) => fits(h.thing, f.wears!))) || any(dress(id), s.things[f.wears!]?.aka ?? f.wears!) || near.some((d) => d.who === id && d.do === "wear" && fits(d.with ?? d.to, f.wears!))), what: ids1.map((id) => `${id} has on ${heldAt(id, ends[3]).filter((h) => !/hand/.test(h.at)).map((h) => h.thing).join(", ") || "nothing named"}`).join("; ") }; }
    if (f.feel) { const kin = new Set(f.feel.split("|").map((m) => KIN[m] ?? m)), ok = one((x) => ids1.some((id) => kin.has(KIN[spanAt(told.feel[id], x) ?? ""] ?? ""))) || near.some((d) => ids1.includes(d.who) && kin.has(KIN[d.do] ?? "")); return { ok, what: ids1.map((id) => `${id} ${spanAt(told.feel[id], ends[3]) ?? "no feeling"}`).join("; ") }; }
    // a deed
    const names = f.deed!.split("|"), kinds = new Set(names.flatMap((d) => LIKE[d] ?? [d])), wild = names.includes("other"), thing = !ids1.length, mine = near.filter((d) => (thing ? [d.who, d.to, d.with, ...Object.keys(d.then ?? {})].some((x) => fits(x, f.who!)) : ids1.includes(d.who)));
    const target = (d: Row, want: string) => [d.to, d.with, d.end?.of, ...Object.keys(d.then ?? {})].some((x) => fits(x, want)) || any(`${d.how ?? ""} ${d.part ?? ""}`, want) || want.split("|").some((o) => GROUND.test(o)) && (!d.to || GROUND.test(d.to)) || want.split("|").some((o) => BODY.test(o) || /^(?:face|mouth|belly|stomach|forehead|self)$/.test(o)) && (d.to === d.who || !!d.to && any(d.to.replace(/-/g, " "), want));
    const right = (d: Row) => (kinds.has(d.do) || wild && !/^(?:look|call|go|come|leave|turn)$/.test(d.do) || names.some((n) => any(String(d.how ?? ""), n) || !!HOW[n]?.test(String(d.how ?? "").toLowerCase())) || thing && d.who !== f.who && Object.entries(d.then ?? {}).some(([k, x]) => fits(k, f.who!) && typeof x === "string")) && (!f.to || target(d, f.to)) && (!f.with || target(d, f.with) || heldAt(d.who, num(d.at) + 0.01).some((h) => fits(h.thing, f.with!)));
    const d = mine.find(right); if (d) return { ok: true, what: say(d), d };
    const as: Record<string, string[]> = { sit: ["sit"], stand: ["stand"], lie: ["lie"], kneel: ["kneel", "crouch"], fall: ["lie"], slip: ["lie"], hang: ["hang"], climb: ["climb"], ride: ["ride"], swim: ["swim"] }, poses = names.flatMap((n) => as[n] ?? []), state = ids1.find((id) => ends.some((x) => poses.includes(isAt(id, x)?.pose ?? "") || names.includes("hide") && /under|behind/.test(isAt(id, x)?.rel ?? "") || names.includes("hold") && !!f.with && heldAt(id, x).some((h) => fits(h.thing, f.with!)) || names.some((n) => /laugh|cry/.test(n) && spanAt(told.feel[id], x) === n)));
    return state ? { ok: true, what: `${state} is so already` } : { ok: false, what: mine.map(say).join(", ") || (thing ? `nobody and nothing called ${f.who} in the record` : `${f.who} does nothing there`) };
  };
  const idsOf = (f: Fact): string[] => (!f.who ? [] : f.who === "someone" ? people : [...new Set([...people.filter((p) => who.look(f.who!).ids.has(p) || fits(p, f.who!))])]);

  return v.map((x): Scored => {
    const f = x.fact, g: Fact = f, ids = idsOf(f), r = look(g, ids), ok = f.not ? !r.ok : r.ok; if (x.ok) return { inRecord: ok, what: r.what };
    // the record has a person there under a name the story's list does not know: the list is short, not the record
    if (!ok && !f.not && f.who && f.who !== "someone" && !ids.length) for (const p of strangers) { const q = look(g, [p]), same = v.filter((y) => y.fact.who === f.who && !y.fact.not); /* (one hit is chance: most of what is told of them must fit) */ if (q.ok && same.length > 1 && same.filter((y) => look(y.fact, [p]).ok).length > same.length / 2) return { inRecord: true, what: `${q.what} (called ${p})`, kind: "measure" }; }
    if (!ok) return { inRecord: false, what: at[f.s - 1].heard ? r.what : `the sentence is not in the record; ${r.what}`, kind: "writer" };
    if (f.says || f.here) return { inRecord: true, what: r.what, kind: "camera" };
    const w = sec(f.s), next = sec(f.s + 1)?.a ?? w.b + 1, span = seen.looks.filter((l) => l.t >= w.a - 0.3 && l.t <= Math.max(w.b, Math.min(w.b + 1, next + 0.6))), mine = (l: Seen["looks"][number]) => l.bodies.filter((b) => ids.includes(b.who)), one = !!f.who && f.who !== "someone" && !f.not && ids.length > 0;
    // it is on the stage and the camera looks elsewhere: they are never in the picture, the state is right whenever they are, or the deed is done while they are out of it
    if (one && span.some((l) => l.stood.some((q) => ids.includes(q)))) {
      const shown = span.filter((l) => mine(l).some((b) => b.inside >= 0.35)); if (!shown.length) return { inRecord: true, what: r.what, kind: "camera" };
      const want = f.is ? f.is.pose.split("|").filter(Boolean).flatMap((p) => POSES[p] ?? [p]) : [], fine = (b: Seen["looks"][number]["bodies"][number]) => (f.is ? (!want.length || want.includes(b.pose)) && (!f.is.of || who.means(b.on ?? "", f.is.of)) : !!f.holds && !f.at && b.holds.some((h) => who.means(h, f.holds!)));
      if ((f.is || f.holds) && shown.length < span.length && shown.every((l) => mine(l).some(fine))) return { inRecord: true, what: r.what, kind: "camera" };
      if (f.deed) { const kinds = new Set(f.deed.split("|").flatMap((d) => LIKE[d] ?? [d])), done = seen.deeds.find((d) => ids.includes(d.who) && kinds.has(d.do) && d.b > w.a - 0.8 && d.a < Math.max(w.b, Math.min(w.b + 0.9, next + 0.4)) && (!f.to || who.means(d.to ?? "", f.to)) && (!f.with || who.means(d.with ?? "", f.with))), l = done && seen.looks.filter((q) => q.t >= done.a && q.t <= Math.min(done.b, w.b + 0.9)); if (l?.length && l.filter((q) => mine(q).some((b) => b.inside >= 0.5)).length < 0.4 * l.length) return { inRecord: true, what: r.what, kind: "camera" }; }
    }
    // a deed of a thing: pieces of the set are the world's, props the hands'
    const thing = !!f.deed && !!f.who && f.who !== "someone" && !ids.length, piece = (rec.places as Row[]).some((p) => p.has.some((h: string) => fits(h, f.who ?? "-")));
    const kind: Kind = f.world || f.count ? "world" : gameish(f, r.d) ? "games" : thing ? (piece ? "world" : "hands") : f.lies || f.holds || f.wears || f.open || f.feel ? "hands" : f.is ? (ids.length ? "moves" : "hands") : GOING.test(r.d && r.d.do !== "other" ? r.d.do : f.deed!.split("|")[0]) ? "moves" : "hands"; return { inRecord: true, what: r.what, kind };
  });
}
