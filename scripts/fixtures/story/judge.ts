/** Compares what the film shows (measure.ts) with what the text tells (the facts), fact by fact. Pure. */
import type { Any } from "./run";
import type { Fact, Look, Seen, SeenBody, SeenDeed, Story } from "./types";

const nfc = (s: string) => s.normalize("NFC").toLowerCase();
/** one name of a pattern in some text: whole words in Latin letters; in Bangla the word may carry an ending, a very short one may not */
export const has = (text: string, one: string): boolean => { const a = nfc(text), b = nfc(one); if (/^[\x00-\x7f]+$/.test(b)) return new RegExp(`(?:^|[^a-z])${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:s|es)?(?:[^a-z]|$)`).test(a); return a.split(/[\s,।.;:]+/).some((w) => w === b || ([...b].length > 2 && w.startsWith(b))); };
export const any = (text: string, pattern: string): boolean => pattern.split("|").some((p) => p.trim() && has(text, p.trim()));

// ───────────── which seconds a sentence has ─────────────
export type Span = { a: number; b: number; heard: boolean };
const tokens = (s: string) => nfc(s).replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
/** Every sentence of the text on the clock of the film: its words are looked up, in order, among the words that are said; one nobody says lies between its neighbours. */
export function spans(s: Story, t: Any, sceneAt: number[], sec: number): Span[] {
  const said: { w: string; a: number; b: number }[] = [];
  t.scenes.forEach((sc: Any, i: number) => { const line: string = sc.voiceover?.trim() ?? ""; if (!line) return; const w = line.split(/\s+/), had: Any[] = sc.words?.length === w.length ? sc.words : [], len = sceneAt[i + 1] - sceneAt[i]; w.forEach((x, k) => { const q = tokens(x).join(""); if (q) said.push({ w: q, a: sceneAt[i] + (had[k]?.start ?? (k / w.length) * len), b: sceneAt[i] + (had[k]?.end ?? ((k + 1) / w.length) * len) }); }); });
  const mine = s.sentences.flatMap((x, n) => tokens(x.replace(/^[^:：]{1,24}[:：]\s/, "")).map((w) => ({ w, n }))), N = mine.length, M = said.length, L = Array.from({ length: N + 1 }, () => new Uint16Array(M + 1)), same = (a: string, b: string) => a === b || (a.length > 4 && b.length > 4 && (a.startsWith(b.slice(0, 4)) && Math.abs(a.length - b.length) < 3));
  for (let i = N - 1; i >= 0; i--) for (let j = M - 1; j >= 0; j--) L[i][j] = same(mine[i].w, said[j].w) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const got = s.sentences.map(() => ({ a: Infinity, b: -Infinity, n: 0 })); for (let i = 0, j = 0; i < N && j < M; ) { if (same(mine[i].w, said[j].w) && L[i][j] === L[i + 1][j + 1] + 1) { const g = got[mine[i].n]; g.a = Math.min(g.a, said[j].a); g.b = Math.max(g.b, said[j].b); g.n++; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  const count = s.sentences.map((_, n) => mine.filter((m) => m.n === n).length), out: (Span | null)[] = got.map((g, n) => (g.n && g.n >= Math.min(2, count[n]) && g.n / Math.max(1, count[n]) >= 0.34 ? { a: g.a, b: g.b, heard: true } : null));
  for (let n = 0; n < out.length; n++) if (!out[n]) { let m = n; while (m < out.length && !out[m]) m++; const a = n ? out[n - 1]!.b : 0, b = m < out.length ? out[m]!.a : sec, k = m - n; for (let x = n; x < m; x++) out[x] = { a: a + ((b - a) * (x - n)) / k, b: a + ((b - a) * (x - n + 1)) / k, heard: false }; n = m; }
  return out as Span[];
}

// ───────────── who is who ─────────────
export const GROUND = /^(?:floor|ground|road|street|grass|snow|sand|beach|canvas|ring|field|yard|courtyard|sheet|mat)$/, WET = /^(?:water|lake|flood|sea|river)$/, BODY = /^(?:shoulders?|neck|back|head|chest|lap|arms?)$/;
/** one place or thing under several names: a part that is there only with the whole (a deck is on a ship), and two words for one thing. Nothing that looks different on the picture belongs here */
const ALIKE: readonly string[][] = [["boat", "ship", "trawler", "ferry", "launch"], ["road", "highway", "street"], ["glass", "tumbler", "cup", "mug"], ["sugar", "jaggery", "gur"], ["tap", "tubewell", "kol", "kolpar", "handpump"], ["mud", "kadha", "kada"], ["hay", "straw", "khor"], ["wheel", "tyre", "tire", "spare"], ["wrench", "spanner"]], PARTS: Record<string, string> = { boat: "deck|stern|bow", ship: "deck|stern|bow", trawler: "deck|stern|bow", bridge: "planks|plank|railing", highway: "verge", road: "verge" };
const alike = (names: string): string => { const l = names.split("|"); return [...new Set([...l, ...l.flatMap((n) => [...(ALIKE.find((g) => g.includes(n)) ?? []), ...(PARTS[n]?.split("|") ?? [])])])].join("|"); };
type Who = { ids: Set<string>; known: boolean };
export function cast(s: Story, t: Any) {
  const chars = (t.characters ?? []) as Any[], things = (t.things ?? []) as Any[], memo = new Map<string, Who>();
  const look = (ref: string): Who => {
    const had = memo.get(ref); if (had) return had; const names = (s.cast[ref]?.aka ?? s.things[ref]?.aka ?? ref).split("|"); let ids: string[] = [];
    // the first name that fits decides: "leo" before "boy"
    for (const n of names) { ids = chars.filter((c) => has(`${c.id.replace(/[-_\d]+/g, " ")} ${c.name}`, n)).map((c) => c.id); if (ids.length) break; ids = things.filter((c) => has(`${c.id.replace(/[-_\d]+/g, " ")} ${c.what ?? ""}`.slice(0, 60), n)).map((c) => c.id); if (ids.length) break; }
    if (!ids.length && s.cast[ref]) for (const n of names) { ids = chars.filter((c) => has(`${c.recipe?.says ?? ""} ${c.look ?? ""}`, n) && !Object.keys(s.cast).some((o) => o !== ref && s.cast[o].aka.split("|").slice(0, 2).some((x) => has(`${c.id} ${c.name}`, x)))).map((c) => c.id); if (ids.length) break; }
    const r = { ids: new Set(ids), known: ids.length > 0 }; memo.set(ref, r); return r;
  };
  return { look, /** a text of the staging (an id with its names) means one of these */ means: (text: string, pattern: string): boolean => pattern.split("|").some((p) => { const names = s.cast[p]?.aka ?? alike(s.things[p]?.aka ?? p), w = look(p); return any(text.replace(/[-_]+/g, " "), names) || [...w.ids].some((id) => text.split(" ")[0] === id) || /* (an id runs its words together: secondchair) */ names.split("|").some((n) => /^[a-z]{4,}$/.test(n) && text.split(" ")[0].endsWith(n)); }) };
}

export const LIKE: Record<string, string[]> = {
  go: ["go", "come", "leave", "run", "follow", "ride", "drive", "row", "climb"], come: ["come", "go", "run"], leave: ["leave", "go", "run", "ride", "drive"], follow: ["follow", "run", "go", "come"], run: ["run"],
  take: ["take", "hold", "pull", "catch"], hold: ["hold", "take", "carry"], catch: ["catch", "take", "hold"], reach: ["reach", "touch", "hold", "give", "take", "push"], touch: ["touch", "reach", "hold", "push", "pull", "take", "wipe"], put: ["put", "drop", "give"], give: ["give"], drop: ["drop", "throw"], throw: ["throw"], lift: ["lift", "carry"], carry: ["carry", "lift", "hold"], pull: ["pull"], push: ["push"],
  hit: ["hit", "kick", "push"], fall: ["fall", "slip"], slip: ["slip", "fall"], hug: ["hug"], laugh: ["laugh"], cry: ["cry"], shout: ["shout"], look: ["look", "search", "turn"], search: ["search", "look", "reach"], turn: ["turn", "go", "look"], play: ["play"], eat: ["eat"], drink: ["drink"], open: ["open"], close: ["close"], wipe: ["wipe"], work: ["wipe", "work", "push", "pull"], write: ["write"], read: ["read"], jump: ["jump"], ride: ["ride", "drive"], drive: ["drive", "ride"], row: ["row"],
};
export const POSES: Record<string, string[]> = { stand: ["stand"], sit: ["sit", "ride"], ride: ["ride"], lie: ["lie"], kneel: ["kneel", "crouch"], crouch: ["crouch", "kneel"], swim: ["swim", "float"], float: ["float", "swim"], climb: ["climb"], crawl: ["crawl"], hang: ["hang"], fly: ["fly", "float"] };
const MOOD: Record<string, RegExp> = { calm: /neutral|happy|deadpan/, happy: /happy/, laugh: /happy/, sad: /sad/, cry: /sad/, angry: /angry|stern/, afraid: /nervous|shock/, shock: /shock/, worried: /nervous|sad/, tired: /sleepy/, proud: /happy/, shy: /nervous|happy/, love: /happy/ };

/** a hand of the one at the body of the other, in the picture and in the room */
const touching = (p: SeenBody, q: SeenBody): boolean => { const tall = q.box[3] - q.box[1], wide = q.box[2] - q.box[0]; return p.pose === "ride" || p.touches === q.who || Math.abs(p.at[2] - q.at[2]) < 1.3 && p.hands.some(([x, y]) => x > q.box[0] - Math.max(0.02, wide * 0.12) && x < q.box[2] + Math.max(0.02, wide * 0.12) && y > q.box[1] - tall * 0.06 && y < q.box[3] + tall * 0.06); };
export type Verdict = { fact: Fact; ok: boolean; why: string; /** the second to look at */ t: number };
export const factText = (f: Fact): string => `${f.not ? "not " : ""}${f.who ?? f.lies ?? f.open ?? ""} ${f.is ? `${f.is.pose}${f.is.of ? ` ${f.is.rel} ${f.is.of}` : ""}` : f.deed ? `does ${f.deed}${f.to ? ` to ${f.to}` : ""}${f.with ? ` with ${f.with}` : ""}` : f.holds ? `holds ${f.holds}${f.at ? ` at the ${f.at}` : ""}` : f.wears ? `wears ${f.wears}` : f.lies ? `lies ${f.rel} ${f.of}` : f.world ? `world ${f.world}` : f.feel ? `feels ${f.feel}` : f.count ? `count ${f.count}` : f.says ? "says it" : f.open ? "open" : "here"}`.trim();

export function judge(s: Story, t: Any, seen: Seen, sceneAt: number[]): Verdict[] {
  const when = spans(s, t, sceneAt, seen.sec), who = cast(s, t), step = 0.26;
  const between = (a: number, b: number): Look[] => { const l = seen.looks.filter((x) => x.t >= a && x.t <= b); return l.length ? l : [...seen.looks].sort((p, q) => Math.abs(p.t - (a + b) / 2) - Math.abs(q.t - (a + b) / 2)).slice(0, 1); };
  const shown = (b: SeenBody) => b.inside >= 0.35;
  const bodies = (l: Look, ref: string): SeenBody[] => { if (ref === "someone") return l.bodies.filter((b) => !b.thing && shown(b)); const w = who.look(ref); return l.bodies.filter((b) => w.ids.has(b.who) && shown(b)); };
  const isRel = (l: Look, b: SeenBody, rel: string, of: string): boolean => {
    const rels = rel.split("|"), ons = of.split("|"), on = b.on ?? "", way = rels.some((r) => r === "on" || r === "in" || r === "at");
    // (in a doorway is between its posts)
    if (rels.some((r) => /^(?:in|at|on)$/.test(r)) && l.lies.some((z) => /doorway|gate/.test(z.thing) && who.means(z.thing, of) && Math.abs(z.at[0] - b.at[0]) < (z.half ?? 0.3) && Math.abs(z.at[2] - b.at[2]) < 0.5)) return true;
    if (rels.includes("above") && b.pose === "fly" && b.at[1] > 1.2) return true;
    if (rels.includes("under") && /tree|palm|banyan/.test(of) && l.lies.some((z) => who.means(z.thing, of) && Math.abs(z.at[0] - b.at[0]) < (z.half ?? 0.3) + 0.35)) return true; /* (under a tree is on the ground beside its trunk) */
    if (b.rel && who.means(on, of) && (rels.includes(b.rel) || (way && (b.rel === "on" || b.rel === "in")) || (rels.includes("at") && b.rel !== "under"))) return true;
    if (way && ons.some((x) => GROUND.test(x)) && /ground/.test(on)) return true;
    if (rels.some((r) => /^(?:in|at|on)$/.test(r)) && ons.some((x) => WET.test(x)) && l.world.includes("flood")) return true;
    if (way && ons.some((x) => BODY.test(x)) && b.pose === "ride" && l.bodies.some((q) => q !== b && on.split(" ")[0] === q.who)) return true;
    if (!rels.some((r) => /beside|behind|before|at/.test(r)) && !(rels.includes("under") && b.rel !== "on")) return false;
    // near it: another body, or a piece of the set
    const near = (at: readonly number[], half: number, deep = 1.8) => Math.abs(at[0] - b.at[0]) < half + b.half + 0.75 && Math.abs(at[2] - b.at[2]) < deep;
    if (ons.some((x) => bodies(l, x).some((q) => q !== b && near(q.at, q.half)))) return true;
    return l.lies.some((x) => x.seen && who.means(x.thing, of) && (rels.includes("under") ? Math.abs(x.at[0] - b.at[0]) < (x.half ?? 0.4) + 0.2 : near(x.at, x.half ?? 0.2, /* (what is in the wall is as far off as the wall) */ x.piece && /\b(?:door|doorway|window|gate|board|mirror)\b/.test(x.thing) ? 2.9 : 1.8) || (/* (in front of something at the back of the set) */ !!x.piece && rels.some((r) => /before|beside/.test(r)) && b.at[2] > x.at[2] - 0.3 && b.at[2] - x.at[2] < 4.5 && Math.abs(x.at[0] - b.at[0]) < (x.half ?? 0.2) + b.half)));
  };
  /** in how many of these looks it is so */
  const share = (l: Look[], f: (x: Look) => boolean) => l.filter(f).length / Math.max(1, l.length);

  return s.facts.map((f): Verdict => {
    const { a, b } = when[f.s - 1], next = when[f.s]?.a ?? seen.sec, late = between(Math.max(a, b - Math.max(0.7, (b - a) * 0.4)), Math.max(b, Math.min(b + 1, next + 0.6)) + step / 2), all = between(a - 0.3, Math.max(b, Math.min(b + 1, next + 0.6)) + step / 2), mid = late.filter((x) => x.t <= b + 0.1)[Math.floor(late.filter((x) => x.t <= b + 0.1).length * 0.6)]?.t ?? b;
    const say = (ok: boolean, why: string, t0 = mid): Verdict => ({ fact: f, ok: f.not ? !ok : ok, why, t: t0 }), seenAt = (l: Look[], g: (x: Look) => boolean) => l.find(g)?.t ?? mid;
    // (what must NOT be so may pass for a moment; what must be so has to be seen for a moment)
    // (whoever has just sat down as the sentence ends, and stays so, was seen to)
    const enough = (l: Look[], g: (x: Look) => boolean) => { if (f.not) return share(l, g) > 0.5; if (l.filter(g).length >= Math.min(2, l.length)) return true; const z = l.at(-1), after = z && g(z) ? seen.looks.find((x) => x.t > z.t + 0.01) : undefined; return !!after && g(after); };
    if (f.world) { const g = (x: Look) => f.world!.split("|").some((w) => (w === "calm" ? !x.world.some((y) => !/^(?:light|dark|crowd)$/.test(y)) : x.world.includes(w as never))), ok = f.not ? share(late, g) > 0.5 : share(all, g) >= 0.34; return say(ok, `world: ${[...new Set(late.flatMap((x) => x.world))].join(" ") || "nothing"}`, seenAt(late, g)); }
    if (f.count) { const g = (x: Look) => x.bodies.filter((q) => !q.thing && shown(q)).length === f.count; return say(share(all, g) > 0.5, `people in the picture: ${[...new Set(all.map((x) => x.bodies.filter((q) => !q.thing && shown(q)).length))].join(", ")}`); }
    if (f.open) { const g = (x: Look) => x.open.some((o) => who.means(o, f.open!)); return say(enough(late, g), "open pieces"); }
    if (f.lies) {
      const g = (x: Look) => x.lies.some((y) => y.seen && who.means(y.thing, f.lies!) && (GROUND.test(f.of!.split("|").find((o) => GROUND.test(o)) ?? "") && /ground/.test(y.of) && !y.piece ? true : who.means(y.of, f.of!) || x.lies.some((z) => z !== y && who.means(z.thing, f.of!) && Math.abs(z.at[0] - y.at[0]) < (z.half ?? 0.3) + 0.4 && !y.piece && /* (on the floor beside the table is not on the table) */ (!/ground/.test(y.of) || /beside|before|behind|under|at/.test(f.rel ?? "on"))))) || (f.of!.split("|").some((o) => WET.test(o)) && x.world.includes("flood") && x.lies.some((y) => y.seen && who.means(y.thing, f.lies!) && !y.piece)) || x.bodies.some((q) => q.thing && shown(q) && who.means(`${q.who} ${q.name}`, f.lies!) && isRel(x, q, f.rel ?? "on", f.of!));
      // (what lay there in the pictures of the sentence before, and is seen nowhere else since, was seen lying there: no camera shows one cup all the time)
      const before2 = seen.looks.filter((x) => x.t >= (when[f.s - 2]?.a ?? a) - 0.1 && x.t <= Math.max(...late.map((q) => q.t))), moved = late.some((x) => !g(x) && (x.lies.some((y) => y.seen && !y.piece && who.means(y.thing, f.lies!)) || x.bodies.some((q) => shown(q) && q.holds.some((h) => who.means(h, f.lies!)))));
      return say(enough(late, g) || !f.not && !moved && before2.filter(g).length >= 3, `lying there: ${[...new Set(late.flatMap((x) => x.lies.filter((y) => y.seen && who.means(y.thing, f.lies!)).map((y) => `${y.thing.slice(0, 24)} ${y.rel} ${y.of.slice(0, 24)}`)))].join("; ") || "not in the picture"}`, seenAt(late, g));
    }
    const ref = f.who!, w = who.look(ref), here = (x: Look) => bodies(x, ref).length > 0 || /* (a thing: it lies there, is a piece of the set, or is in a hand) */ (ref !== "someone" && !s.cast[ref] && (x.lies.some((l) => l.seen && who.means(l.thing, ref)) || x.bodies.some((b) => shown(b) && b.holds.some((h) => who.means(h, ref)))));
    if (f.here) return say(share(late, here) > (f.not ? 0.5 : 0.3), share(late, here) > 0 ? "in the picture" : w.known ? "not in the picture" : "not in the cast", seenAt(late, here));
    if (f.is?.pose === "gone") return say(share(late, here) === 0, share(late, here) ? "in the picture" : w.known ? "not in the picture" : "not in the cast", seenAt(late, here));
    if (f.says) { const line = seen.lines.filter((x) => w.ids.has(x.who) && x.b > a - 0.5 && x.a < b + 0.5), k = line.length ? Math.max(...line.map((x) => x.share)) : share(all, (x) => bodies(x, ref).some((q) => q.face)); return say(k >= 0.6, `face seen for ${Math.round(k * 100)} % of the line`); }
    const none = ref !== "someone" && !w.known && !seen.deeds.some((d) => who.means(d.name, ref)) ? "not in the cast" : !all.some(here) ? "not in the picture" : "";
    const how = () => { const q = late.flatMap((x) => bodies(x, ref)); return none || [...new Set(q.map((y) => `${y.pose}${y.act && y.act !== y.pose ? ` (${y.act})` : ""} ${y.rel ?? ""} ${(y.on ?? "").slice(0, 28)}`))].slice(0, 3).join(" / "); };
    if (f.is) {
      const want = f.is.pose.split("|").filter(Boolean).flatMap((p) => POSES[p] ?? [p]), g = (x: Look) => bodies(x, ref).some((q) => (!want.length || want.includes(q.pose) || /* (under a table a crouch is on hands and knees; who stands on a ladder holds on to it; a machine is ridden sitting) */ want.includes("crouch") && q.pose === "crawl" && q.rel === "under" || want.includes("stand") && q.pose === "float" && q.rel === "in" || want.includes("stand") && q.pose === "climb" && /ladder/.test(q.on ?? "") || want.includes("ride") && q.pose === "sit" && !!q.on && !/ground|floor/.test(q.on)) && (!f.is!.of || isRel(x, q, f.is!.rel ?? "on", f.is!.of)));
      return say(enough(late, g), how(), seenAt(late, g));
    }
    if (f.holds) {
      const g = (x: Look) => bodies(x, ref).some((q) => (q.holds.some((h) => who.means(h, f.holds!)) || x.bodies.some((o) => o !== q && o.pose === "ride" && (o.on ?? "").split(" ")[0] === q.who && who.means(`${o.who} ${o.name}`, f.holds!)) || (f.wears && q.wears.some((h) => who.means(h, f.wears!)))) && (f.at !== "head" || !q.head || q.hands.some((h) => h[1] < q.head![1])));
      return say(enough(late, g), none || `holds ${[...new Set(late.flatMap((x) => bodies(x, ref).flatMap((q) => q.holds.map((h) => h.slice(0, 24)))))].join(", ") || "nothing"}`, seenAt(late, g));
    }
    if (f.wears) { const g = (x: Look) => bodies(x, ref).some((q) => q.wears.some((h) => who.means(h, f.wears!))); return say(enough(all, g), none || `wears ${[...new Set(late.flatMap((x) => bodies(x, ref).flatMap((q) => q.wears)))].join(", ").slice(0, 90)}`, seenAt(all, g)); }
    if (f.feel) { const g = (x: Look) => bodies(x, ref).some((q) => q.face && f.feel!.split("|").some((m) => MOOD[m]?.test(q.mood ?? "") || (m === "laugh" && /laugh/.test(q.act ?? "")) || (m === "cry" && /cry/.test(q.act ?? "")))); return say(enough(late, g), none || `mood ${[...new Set(late.flatMap((x) => bodies(x, ref).map((q) => q.mood)))].join(", ")}`, seenAt(late, g)); }
    // a deed: done by them, at about its words, on the right thing, and in the picture while it is done
    const kinds = new Set(f.deed!.split("|").flatMap((d) => LIKE[d] ?? (d === "climb" ? ["climb", "go", "run"] : [d]))), wild = f.deed!.split("|").includes("other"), lo = a - 0.8, hi = Math.max(b, Math.min(b + 0.9, next + 0.4));
    const doer = (d: SeenDeed) => (ref === "someone" ? /^[^@]/.test(d.who) : w.ids.has(d.who) || (!w.known && who.means(d.name, ref))), /* (something in the hand goes to the mouth: that is eating or drinking) */ mouth = (d: SeenDeed) => /^self mouth/.test(d.to ?? "") && (!!d.with || seen.looks.some((l) => l.t >= d.a - 0.3 && l.t <= d.b + 0.3 && l.bodies.some((q) => q.who === d.who && q.holds.length))), mine = seen.deeds.filter((d) => doer(d) && d.b > lo && d.a < hi && (kinds.has(d.do) || ((kinds.has("eat") || kinds.has("drink")) && mouth(d)) || (wild && !/^(?:look|call|go|come|leave|turn)$/.test(d.do))));
    let at = mid; const right = (d: SeenDeed): boolean => {
      // (up some stairs is walked: a climb when they stand on them)
      if (/^(?:go|run)$/.test(d.do) && f.deed!.split("|").every((x) => x === "climb") && !between(d.b - 0.2, d.b + 0.9).some((l) => bodies(l, ref).some((q) => q.rel === "on" && !!q.on && !/ground|floor/.test(q.on) && (!f.to || isRel(l, q, "on", f.to))))) return false;
      const on = `${d.to ?? ""}`, body = (l: Look) => l.bodies.find((q) => q.who === d.who), look = between(Math.max(lo, d.a), Math.min(hi, d.b) + step / 2);
      /** they end up at it */
      const beside = (): boolean => /^(?:go|come|run|follow|climb)$/.test(d.do) && between(d.b, d.b + 0.8).some((l) => bodies(l, ref).some((q) => isRel(l, q, "at|beside|before|on|in", f.to!)));
      if (f.to && !who.means(on, f.to) && !beside() && !(/^(?:point|wave|shout|call|laugh)$/.test(d.do) && !d.to && seen.deeds.some((x) => x.do === "look" && x.who === d.who && x.b > lo && x.a < hi && who.means(x.to ?? "", f.to!))) && !(f.to.split("|").some((x) => BODY.test(x) || /^(?:face|mouth|belly|stomach|chest|self|forehead)$/.test(x)) && /^self/.test(on) && any(on, f.to.replace("forehead", "head|face|forehead").replace("belly", "belly|front").replace("chest", "chest|front"))) && !(f.to.split("|").some((x) => GROUND.test(x)) && /ground|floor|foot/.test(on))) return false;
      if (f.with && !who.means(d.with ?? "", f.with) && !who.means(on, f.with) && !look.some((l) => body(l)?.holds.some((h) => who.means(h, f.with!)))) return false;
      // up in the arms or on the back: a hand that only touches does not carry
      if (d.do === "hold" && f.deed!.split("|").every((x) => /^(?:lift|carry)$/.test(x)) && f.to && f.to.split("|").some((x) => !!s.cast[x]) && !look.some((l) => l.bodies.some((q) => q.pose === "ride" && (q.on ?? "").split(" ")[0] === d.who))) return false;
      // seen: most of the doer in the picture (a piece of the set has no body: it counts when it stands in the picture)
      const vis = look.filter((l) => { const q = body(l); return q ? q.inside >= 0.5 : l.lies.some((x) => x.seen && x.thing.split(" ")[0] === d.who); }); if (vis.length < (d.do === "leave" ? 1 : Math.max(1, look.length * 0.4))) return false;
      // who comes or goes is seen to: another place in the room, or in or out of the picture
      if (/^(?:go|come|leave|run|follow)$/.test(d.do) && !/travel|support/.test(d.from)) {
        const way = between(Math.max(lo, d.a - 0.3), d.b + 0.6), sc = vis[0].scene, seq = way.filter((l) => l.scene === sc), at0 = seq.map((l) => l.bodies.find((q) => q.who === d.who && shown(q))), xs = at0.filter((q): q is SeenBody => !!q);
        if (!(at0.some((q) => !q) || Math.max(...xs.map((q) => q.at[0])) - Math.min(...xs.map((q) => q.at[0])) > 0.35 || Math.max(...xs.map((q) => q.at[2])) - Math.min(...xs.map((q) => q.at[2])) > 0.35)) return false;
      }
      
      // between two people: both are there, and near enough to touch
      const other = f.to && [...f.to.split("|")].map((x) => who.look(x)).find((x) => x.known); if (other && !/^(?:look|point|wave|call|throw|go|come|run|follow)$/.test(d.do)) { const l0 = vis.find((l) => { const p = body(l), q = l.bodies.find((x) => other.ids.has(x.who)); /* (it is in the other one's hand afterwards) */ if (d.do === "give" && f.with && between(d.a, d.b + 1.2).some((z) => z.bodies.some((x) => other.ids.has(x.who) && x.inside > 0.35 && x.holds.some((h) => who.means(h, f.with!))))) return true; return !q || !p ? !(t.characters ?? []).some((c: Any) => other.ids.has(c.id)) : touching(p, q) || touching(q, p); }); if (l0) at = l0.t; return !!l0; }
      at = vis[vis.length >> 1].t; return true;
    };
    const hit = mine.find(right); if (hit) return say(true, `${hit.do}${hit.to ? ` ${hit.to.slice(0, 24)}` : ""} (${hit.from})`, at);
    // some deeds are a state one can see: who sits down is seen sitting; who falls is seen lying
    const as: Record<string, string[]> = { sit: ["sit"], stand: ["stand"], lie: ["lie"], kneel: ["kneel", "crouch"], fall: ["lie"], slip: ["lie"], hang: ["hang"], climb: ["climb"], ride: ["ride"], hide: [], swim: ["swim"] }, poses = f.deed!.split("|").flatMap((d) => as[d] ?? []), g = (x: Look) => bodies(x, ref).some((q) => poses.includes(q.pose) || (f.deed!.includes("hide") && (/under|behind/.test(q.rel ?? "") || /hide/i.test(q.act ?? ""))) || (f.deed!.includes("hold") && f.with && q.holds.some((h) => who.means(h, f.with!))) || (f.deed!.includes("laugh") && /laugh/.test(q.act ?? "")) || (/cry/.test(f.deed!) && /cry/.test(q.act ?? "")));
    if (all.filter(g).length >= 2) return say(true, "seen as a state", seenAt(all, g));
    const did = [...new Set(seen.deeds.filter((d) => doer(d) && d.b > lo && d.a < hi).map((d) => `${d.do}${d.to ? ` ${d.to.slice(0, 18)}` : ""}${d.with ? ` with ${d.with.slice(0, 14)}` : ""}`))].slice(0, 6).join(", "); return say(false, none || `does ${did || "nothing"}`, (a + b) / 2);
  });
}

/** the kinds of deed that stand or fall together, by the first verb of the fact */
const GROUPS: Record<string, RegExp> = {
  "deed: going": /^(?:go|come|leave|run|follow|jump|climb|crawl|swim|fall|slip|ride|row|drive|fly)$/, "deed: craft": /^(?:cut|write|read|cook|work|play|eat|drink|wipe|blow|wash|dig|pour)$/, "deed: with a thing": /^(?:take|put|give|hold|lift|carry|throw|catch|kick|hit|bump|drop|open|close|wear|takeoff|push|pull|shoot|dribble)$/, "deed: face or voice": /^(?:laugh|cry|shout|call)$/,
};
export const kindOf = (f: Fact): string => { if (f.deed) { const d = f.deed.split("|")[0]; return Object.keys(GROUPS).find((k) => GROUPS[k].test(d)) ?? "deed: body"; } return f.is ? (f.is.pose === "gone" ? "here or gone" : f.is.of ? "state at a place" : "state") : f.holds ? "holds" : f.wears ? "wears" : f.lies ? "a thing lies there" : f.world ? "world" : f.feel ? "feeling" : f.count ? "count" : f.says ? "speaker" : f.open ? "open" : "here or gone"; };
type Sum = Record<string, { right: number; all: number; n: number }>;
/** right of all for every kind of story, every kind of fact and both languages */
export function byKind(done: { s: Story; v: Verdict[] }[]): Record<"story" | "fact" | "language", Sum> {
  const out: Record<"story" | "fact" | "language", Sum> = { story: {}, fact: {}, language: {} }, add = (of: keyof typeof out, k: string, v: Verdict[]) => { const m = (out[of][k] ??= { right: 0, all: 0, n: 0 }); m.all += v.length; m.right += v.filter((x) => x.ok).length; m.n++; };
  for (const { s, v } of done) { for (const k of s.kind) add("story", k, v); add("language", s.lang === "bn" ? "Bangla" : "English", v); for (const x of v) add("fact", kindOf(x.fact), [x]); }
  return out;
}
