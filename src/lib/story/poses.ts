/**
 * HOW A BODY IS, AS THE SENTENCE SAYS IT. A record often has the deed right and the body wrong: a "sleeping" snake that stands, a rescued
 * child that "stands on" its rescuer, somebody weightless who swims in a floor, a jump into a river that runs through a hall. Each rule
 * here is about a kind of state and holds for every body; the words it knows, English and Bangla, are in rules.ts. Twice is once.
 */
import { armsOut, arrivesIn, asleepIn, boardIn, claspsIn, clapsIn, driftsIn, inLine, mudIn, paddlesIn, ridesWave, rousedIn, turnsAway } from "./rules"; import { ANIMAL } from "./repair";
import { metres, px, ROW } from "./stage/spots"; import { METRE, roomAt } from "../../remotion/stage/room"; import { isPuddle } from "./stage/supports"; import type { Scene } from "./stage/scene"; import type { ActorKey, Shot } from "../../remotion/stage/types";
import type { Deed, Is, Rec, RecPlace, Told } from "./types";

const said = (d: Deed) => `${d.how ?? ""}`, plain = (id: string) => id.replace(/-/g, " ");
const WET = /(?:^|-)(?:river|sea|ocean|lake|pond|canal|water|waters|stream|lagoon|bay|pool|sea-water|river-water)$/, WATERS = /\b(?:rivers?|seas?|oceans?|lakes?|ponds?|canals?|streams?|lagoon|bay|pool|underwater|water\w*|beach|shore|coast|harbou?r|ghat)\b/;
const SPACE = /\b(?:rocket|space\w*|orbit\w*|shuttle|capsule|cosmos|cosmic|satellite|starship|weightless|zero gravity)\b/, LANDED = /\b(?:moon|mars|planet|lunar|earth|launch ?pad|museum|school|classroom)\b/;
/** ground that stands above the water that rises round it */ const ABOVE = /(?:^|-)(?:hill|hilltop|hillside|mountain|cliff|roof|rooftop|roof-top|tower|terrace|treetop)$/;
const rest = (is: Is | undefined): Is => ({ pose: "lie", ...(is?.rel && is.of ? { rel: is.rel, of: is.of } : {}) });

export function posed(rec0: Rec): Rec {
  const rec: Rec = structuredClone(rec0), cast = new Set(rec.cast.map((c) => c.id)), text = (s: number) => rec.sentences.find((q) => q.n === s)?.text ?? "";
  const placeOf = (id: string) => rec.places.find((p) => p.id === id), before = (id: string, b: number, k: number): Is | undefined => { let is: Is | undefined = rec.start[id]; rec.beats.slice(0, b + 1).forEach((q, i) => q.deeds.forEach((d, j) => { if (i === b && j >= k) return; const t = d.then?.[id]; if (t && typeof t !== "string") is = t; if (d.who === id && d.end) is = d.end; })); return is; };

  // 0. A WINDOW, A BALCONY of a house the story also sees from outside is no place of its own: who is at it is seen there from the street
  for (const p of [...rec.places]) {
    const q = rec.places.find((x) => x !== p && !x.in && x.has.includes(p.id)); if (!q || !/(?:^|-)(?:window|balcony|roof|ladder|door|gate)$/.test(p.id)) continue; const at = (is: Is | undefined): Is | undefined => (is && !is.of && /^(?:stand|sit|kneel|crouch)$/.test(is.pose) ? { ...is, rel: "at", of: p.id } : is), first = rec.beats[0]?.place === p.id;
    for (const b of rec.beats) if (b.place === p.id) { b.place = q.id; for (const d of b.deeds) { if (d.end) d.end = at(d.end); for (const [w, v] of Object.entries(d.then ?? {})) if (typeof v !== "string") d.then![w] = at(v)!; if (first && d.who in rec.start && b === rec.beats[0]) rec.start[d.who] = at(rec.start[d.who])!; } }
    rec.places = rec.places.filter((x) => x !== p);
  }

  // 0b. WHOEVER THE FIRST SENTENCE OF A SCENE IS ABOUT is there from its first picture, unless the sentence tells of them coming
  for (const [i, b] of rec.beats.entries()) {
    if (i && rec.beats[i - 1].place === b.place) continue; const n = rec.beats.findIndex((q, k) => k >= i && q.deeds.some((d) => !d.made && cast.has(d.who))), f = n < 0 ? undefined : rec.beats[n]; if (!f || rec.beats.slice(i, n + 1).some((q) => q.place !== b.place)) continue;
    const k = f.deeds.findIndex((d) => !d.made && cast.has(d.who)), d = f.deeds[k], who = d.who, made = rec.beats.slice(i, n + 1).flatMap((q) => q.deeds).find((q) => q.made && q.who === who && q.do === "come");
    if (/^(?:come|enter|arrive|return|follow|leave)$/.test(d.do) || /^(?:go|run|walk|fly|drive|ride)$/.test(d.do) && !!d.to || arrivesIn(said(d)) || rec.sentences.some((q) => q.n === f.s && d.word && arrivesIn(d.word))) continue;
    const next = rec.beats.slice(n).flatMap((q) => q.deeds).find((q) => q.who === who && q.end && q.end.pose !== "gone")?.end, there: Is = d.end && d.end.pose !== "gone" ? d.end : { pose: next?.pose === "float" ? "float" : "stand" };
    // (gone at their own word though nobody says they go: the record put them out of a picture that is about them)
    if (d.end?.pose === "gone" && !d.move?.by?.match(/^(?:feet|legs)$/) && !/^(?:vanish|die|hide|disappear)/.test(d.do) && !/\b(?:away|off|out|leaves?|left|gone|vanish\w*|disappear\w*)\b/.test(said(d).replace(/\blifts? off\b/, ""))) d.end = { ...there };
    if (d.end?.pose === "gone") continue; const was = made ? { pose: "gone" } : before(who, n, k);
    if (was?.pose !== "gone") continue; if (!i) { rec.start[who] = /^(?:ride|climb|hang|lie)$/.test(there.pose) && !/^(?:lie|sleep|hang|ride|other)$/.test(d.do) ? { pose: "stand" } : { ...there }; for (const q of rec.beats.slice(0, n + 1)) q.deeds = q.deeds.filter((x) => x !== made); }
    else if (made) { made.do = there.pose === "lie" ? "lie" : there.pose === "sit" ? "sit" : "stand"; made.end ??= { ...there }; }
  }

  // (to fall asleep is no fall: nobody and nothing goes over)
  for (const b of rec.beats) for (const d of b.deeds) if (d.do === "fall" && asleepIn(said(d)) && d.end?.pose !== "gone") { const bed = d.end?.of ?? d.to, sat = bed && !cast.has(bed) && !/(?:^|-)(?:bed|sofa|mat|blanket|hammock|floor|ground|grass|bench|couch|hay|straw|pillow|carpet|rug)$/.test(bed); d.do = "lie"; delete d.move; if (sat) { d.end = { pose: "sit", rel: "beside", of: bed }; d.do = "sit"; } }

  // 1. ASLEEP is down with closed eyes, for every kind of body, until a word wakes it or it does something itself
  for (const c of rec.cast) {
    const byName = asleepIn(`${plain(c.id)} ${c.what}`), mine = rec.beats.flatMap((b, i) => b.deeds.map((d) => ({ b, i, d })).filter((x) => x.d.who === c.id)), told = rec.beats.flatMap((b, i) => b.deeds.map((d) => ({ b, i, d }))).find((x) => x.d.to === c.id && x.d.who !== c.id && asleepIn(said(x.d)));
    if (!byName && !told) continue; let sleeps = byName, place: Is | undefined = rec.start[c.id]?.of ? rec.start[c.id] : undefined;
    // (the first place the story gives it is where it lies: nobody walks in asleep)
    place ??= mine.map((x) => x.d.end).find((e) => e?.of && e.pose !== "gone"); if (byName && rec.start[c.id]?.pose !== "gone") rec.start[c.id] = rest(place);
    for (const [i, b] of rec.beats.entries()) for (const d of b.deeds) {
      if (d === told?.d && !byName) { const own = mine.find((x) => x.i < i); sleeps = !own; if (sleeps && rec.start[c.id]?.pose !== "gone") rec.start[c.id] = rest(place ?? rec.start[c.id]); }
      if (d.who !== c.id || !sleeps) continue; const up = rousedIn(said(d)) || rousedIn(d.word);
      if (d.made || asleepIn(said(d))) { if (d.end?.pose !== "gone") { d.do = d.made ? "lie" : d.do; d.end = rest(d.end?.of ? d.end : place); } continue; }
      if (!up && /^(?:other|lie|look)$/.test(d.do) && /^(?:is|lies|rests|stays|breathes)\b/.test(said(d))) { d.end = rest(d.end?.of ? d.end : place); continue; }
      sleeps = false; if (!up) continue; /* (whoever opens their eyes lies there with open eyes: getting up is the next deed. An animal's eyes are no lid of a thing) */ delete d.after; if (/^(?:other|open|look)$/.test(d.do) && !/\b(?:up|rises?|rose|stands?|jumps?|leaps?)\b/.test(said(d).replace(/\bwakes? up\b/, ""))) d.end = rest(d.end?.of ? d.end : place);
    }
  }

  // (whoever is only taken up in the story is not up there before it)
  for (const c of rec.cast) { const is = rec.start[c.id], by = is?.rel === "on" && is.of && cast.has(is.of) ? is.of : undefined, up = by && rec.beats.flatMap((b) => b.deeds).find((d) => d.who === by && d.to === c.id || d.who === c.id); if (up && up.who === by && /^(?:lift|take)$/.test(up.do) && !ANIMAL.test(plain(c.id))) rec.start[c.id] = { pose: is!.pose === "ride" ? "stand" : is!.pose }; }

  // 2. CARRIED: whoever is taken into the arms is on whoever took them until they are down again, and nobody stands on a person's chest
  for (const b of rec.beats) {
    for (const d of b.deeds) {
      const x = d.to; if (!x || x === d.who || !cast.has(x) || !cast.has(d.who) || !/^(?:pull|lift|carry|hold|take|hug|catch|reach|other)$/.test(d.do) || !claspsIn(said(d)) && !(d.do === "carry")) continue;
      if (!d.then?.[x] && !b.deeds.some((q) => q !== d && q.who === d.who && q.then?.[x])) d.then = { ...d.then, [x]: { pose: "ride", rel: "on", of: d.who } };
    }
    // (a made state that has them stand on a person is that same being carried)
    b.deeds = b.deeds.filter((d) => !(d.made && d.end?.rel === "on" && d.end.of && cast.has(d.end.of) && d.end.pose === "stand" && b.deeds.some((q) => q.who === d.end!.of && q.then?.[d.who])));
    for (const d of b.deeds) if (d.end?.pose === "stand" && d.end.rel === "on" && d.end.of && cast.has(d.end.of) && !ANIMAL.test(plain(d.who)) && !/\b(?:shoulders?|back|head)\b/.test(said(d))) d.end = { ...d.end, pose: "ride" };
  }
  // (lifted up, they stay up while they reach, take or look; whatever they do to the one who lifted them, they do from the ground)
  for (const [i, b] of rec.beats.entries()) for (const [k, d] of b.deeds.entries()) {
    const was = before(d.who, i, k); if (!d.end || !cast.has(d.who) || was?.rel !== "on" || !was.of || !cast.has(was.of) || was.pose !== "ride" || !/^(?:hang|stand|float|fly)$/.test(d.end.pose) || d.end.of && d.end.of !== was.of) continue;
    const up = /^(?:reach|take|catch|look|hold|touch|laugh|wave|point|shout|cry)$/.test(d.do) && d.to !== was.of && /* (on a ladder the one who carries goes on carrying) */ !rec.beats.slice(0, i + 1).some((q, n) => q.deeds.some((x, m) => (n < i || m < k) && x.who === was.of && /\b(?:down|sets?|puts?|lowers?)\b/.test(said(x))));
    if (up) d.end = { ...was }; else if (d.end.rel === "above" || d.end.pose !== "stand") d.end = { pose: "stand", rel: "beside", of: was.of };
  }
  // (a carried pose without its carrier in the same place is no pose at all)
  for (const [i, b] of rec.beats.entries()) for (const d of b.deeds) {
    const lone = (is: Is, who: string) => { if (is.pose !== "ride" || is.rel !== "on" || !is.of || !cast.has(is.of) || is.of === who) return false; const c = before(is.of, i, b.deeds.length); return !c || c.pose === "gone"; };
    if (d.end && lone(d.end, d.who)) d.end = { pose: "stand" }; for (const [w, v] of Object.entries(d.then ?? {})) if (typeof v !== "string" && lone(v, w)) d.then![w] = { pose: "stand" };
  }

  // (who has climbed down stands beside the ladder, not on its rungs)
  for (const b of rec.beats) for (const d of b.deeds) if (d.end?.pose === "stand" && d.end.of && /(?:^|-)ladder$/.test(d.end.of) && /\b(?:climbs?|climbed|comes?|came|goes|went|steps?|gets?) (?:back )?down\b/.test(said(d))) d.end = { ...d.end, rel: "beside" };

  // 3. WEIGHTLESS: who floats where there is no water, aboard what flies among the stars, is held down by nothing there
  for (const p of rec.places) {
    const t = `${plain(p.id)} ${p.what}`.toLowerCase(), wet = WATERS.test(`${t} ${plain(p.has.join(" "))}`); if (wet || LANDED.test(t) || !SPACE.test(`${t} ${Object.keys(rec.things).map(plain).join(" ")} ${rec.sentences.map((s) => s.text).join(" ").toLowerCase()}`)) continue;
    const floats = rec.beats.some((b) => b.place === p.id && b.deeds.some((d) => (cast.has(d.who) || d.who in rec.things) && (d.end?.pose === "float" || driftsIn(said(d)) || driftsIn(d.word) && d.do === "other"))); if (!floats || /\bweightless\b/.test(p.what)) continue;
    p.what = p.in || !/\b(?:outside|space ?walk|void|open space)\b/.test(t) ? `weightless inside of a spaceship: ${p.what}` : `weightless in outer space: ${p.what}`;
  }
  for (const [i, b] of rec.beats.entries()) if (/^weightless\b/.test(placeOf(b.place)?.what ?? "")) for (const d of b.deeds) {
    // (nobody stands about there, and what leaves a hand hangs in the air until somebody has it again)
    if (cast.has(d.who) && d.end?.pose === "stand" && !d.end.of && !ANIMAL.test(plain(d.who))) d.end = { pose: "float" };
    if (!cast.has(d.who) && d.who in rec.things && driftsIn(`${said(d)} ${d.word}`)) { d.then = { ...d.then, [d.who]: "in air" }; delete d.end; delete d.to; }
    if (d.made && /^(?:hold|throw)$/.test(d.do) && d.with && b.deeds.some((q) => q.who === d.with && driftsIn(`${said(q)} ${q.word}`))) { b.deeds = b.deeds.filter((q) => q !== d); continue; } /* (it leaves by itself) */
    const got = [d.to, d.with].find((t) => t && !cast.has(t) && t in rec.things); if (got && cast.has(d.who) && /^(?:take|catch|grab|eat|drink|bite)$/.test(d.do) && !d.then?.[got] && rec.beats.slice(0, i + 1).some((q) => q.deeds.some((x) => x.then?.[got] === "in air"))) d.then = { ...d.then, [got]: `in ${d.who} hand` };
  }

  // 4. INTO THE WATER needs water, and its own place: the river does not run through the hall
  for (const b of rec.beats) {
    const p = placeOf(b.place); if (!p || !(p.in || INSIDE.test(p.what) || INSIDE.test(p.id)) || /\b(?:pool|bath\w*|aquarium)\b/.test(p.what)) continue;
    const d = b.deeds.find((q) => cast.has(q.who) && /^(?:jump|fall|slip|swim|other|run|go)$/.test(q.do) && (WET.test(q.to ?? "") || WET.test(q.end?.of ?? "")) && (/^(?:swim|float)$/.test(q.end?.pose ?? "") || /^(?:jump|fall|slip)$/.test(q.do))); if (!d) continue;
    const w = [d.to, d.end?.of].find((x) => WET.test(x ?? ""))!, had = rec.places.find((q) => q !== p && !q.in && WATERS.test(`${plain(q.id)} ${q.what}`)), out = rec.places.find((q) => q !== p && !q.in && !INSIDE.test(q.what)), id = had?.id ?? (WET.test(w) && !rec.places.some((q) => q.id === `${w}-bank`) ? `${w}-bank` : w);
    const near: RecPlace = had ?? { id, what: `bank of a wide ${plain(w)} below rocks${out ? `, ${out.what.split(/ with | and |,/)[0]} behind` : ""}`, in: false, has: [] }; if (!had) rec.places.push(near);
    p.has = p.has.filter((h) => h !== w); b.place = near.id; 
    for (const q of b.deeds) { if (q.to && q.to !== w && !cast.has(q.to) && p.has.includes(q.to)) delete q.to; if (q.end?.of && q.end.of !== w && !cast.has(q.end.of) && !near.has.includes(q.end.of)) q.end = { pose: q.end.pose }; }
  }

  // 5. INTO THE MUD: there is mud, and they lie in it
  for (const b of rec.beats) for (const d of [...b.deeds]) {
    if (!cast.has(d.who) || !/^(?:fall|slip|drop|jump|sit|lie|other)$/.test(d.do) || !(mudIn(said(d)) || d.to && mudIn(plain(d.to))) || !/\b(?:in|into|onto|on|face down)\b/.test(said(d) || "in")) continue; const p = placeOf(b.place)!; if (p.in) continue;
    const id = [d.to, ...p.has].find((h) => h && /(?:^|-)mud(?:-patch|-puddle)?$/.test(h)) ?? "mud-puddle", spot = "mud-puddle"; p.has = [...new Set([...p.has.filter((h) => h !== id), spot])]; delete rec.things[id]; d.to = spot; if (/^(?:fall|slip|drop|lie|sit)$/.test(d.do)) d.end = { pose: d.do === "sit" ? "sit" : "lie", rel: "on", of: spot };
    // (what code put before the fall for the same body, lying and getting up again, is that fall told twice)
    b.deeds = b.deeds.filter((q) => !(q.made && q.who === d.who && /^(?:lie|stand|sit)$/.test(q.do)));
  }

  for (const [i, b] of rec.beats.entries()) for (const [k, d] of b.deeds.entries()) { const was = before(d.who, i, k); if (d.end && !d.end.of && was?.of === "mud-puddle" && was.pose === d.end.pose) d.end = { ...was }; } /* (they laugh where they sit) */

  // 6. THE FLOOD is in the fields: a hill or a roof stands out of it, and whoever is up there is dry
  for (const [i, b] of rec.beats.entries()) {
    const f = b.world?.some((w) => w.what === "flood"), p = placeOf(b.place); if (!f || !p || !ABOVE.test(p.id) || b.deeds.some((d) => cast.has(d.who) && d.end && d.end.pose !== "gone")) continue;
    const later = rec.beats.slice(i + 1).some((q) => q.place === p.id && q.deeds.some((d) => cast.has(d.who))); if (!later) continue; let low = rec.places.find((q) => q.id === "flooded-fields"); if (!low) rec.places.push((low = { id: "flooded-fields", what: "wide green fields by the river", in: false, has: [] })); b.place = low.id; for (const d of b.deeds) if (d.to === p.id) delete d.to;
  }

  // 7. HANDS THAT CLAP are empty: what was in them is put down first
  for (const [i, b] of rec.beats.entries()) for (const [k, d] of b.deeds.entries()) {
    if (!cast.has(d.who) || !(clapsIn(said(d)) || /^(?:hands)$/.test(d.move?.by ?? "") && d.move?.path === "join" && clapsIn(text(b.s)))) continue;
    const held = new Set(Object.entries(rec.things).filter(([, v]) => new RegExp(`^in ${d.who} hands?$`).test(v)).map(([t]) => t)); rec.beats.slice(0, i + 1).forEach((q, n) => q.deeds.forEach((x, m) => { if (n === i && m >= k) return; for (const [t, v] of Object.entries(x.then ?? {})) if (typeof v === "string") { if (new RegExp(`^in ${d.who} hands?$`).test(v)) held.add(t); else held.delete(t); } }));
    if (held.size) d.then = { ...d.then, ...Object.fromEntries([...held].filter((t) => !(t in (d.then ?? {}))).map((t) => [t, "on ground"])) };
  }
  // 8. WHO TURNS AWAY shows the other side: a turn, not a movement of a hand or of a head on the spot
  for (const b of rec.beats) for (const d of b.deeds) if (cast.has(d.who) && turnsAway(said(d)) && /^(?:other|turn|look)$/.test(d.do)) { d.do = "turn"; delete d.move; if (!d.to || !cast.has(d.to)) { const o = rec.cast.find((c) => c.id !== d.who && before(c.id, rec.beats.indexOf(b), b.deeds.indexOf(d))?.pose !== "gone"); if (o) d.to = o.id; } }
  // 9. ON A BOARD ON THE WATER they are out at sea, not on the sand: on their belly while they paddle, up on it from the wave on
  for (const c of rec.cast) {
    const id = c.id, board = Object.keys(rec.things).find((t) => boardIn(plain(t)) && !/\b(?:black|white|chess|skate|snow|notice|key|card|sign)/.test(plain(t))) ?? rec.places.flatMap((p) => p.has).find((h) => /^(?:surf|paddle|body)-?board$/.test(h)); if (!board && !boardIn(`${plain(id)} ${c.what}`)) continue;
    const words = (b: Rec["beats"][number], d: Deed) => `${said(d)} ${d.word ?? ""}`; let out = false, up = false;
    for (const b of rec.beats) {
      const p = placeOf(b.place), wet = !!p && !p.in && (WATERS.test(`${plain(p.id)} ${p.what}`) || p.has.some((h) => WET.test(h) || /wave/.test(h))); if (!wet) { out = false; continue; }
      const mine = b.deeds.filter((d) => d.who === id), goes = mine.find((d) => (d.do === "row" || paddlesIn(words(b, d))) && (d.to === board || boardIn(words(b, d)) || !board)), rides = mine.find((d) => ridesWave(words(b, d)) || d.do === "ride" && (d.to === board || /wave/.test(d.to ?? "")));
      if (!goes && !rides && mine.some((d) => /^(?:go|come|run|sit|lie|leave)$/.test(d.do) && !/wave|foam|water|sea/.test(`${d.to ?? ""} ${said(d)}`))) { out = false; continue; }
      const over = out && b.deeds.some((d) => /wave/.test(d.who) && (d.to === id || new RegExp(`\\b${plain(id)}\\b`).test(said(d)))); if (!goes && !rides && !over && !(out && mine.length)) continue;
      if (!rec.places.some((q) => q.id === "surf")) rec.places.push({ id: "surf", what: "open sea with big waves", in: false, has: [] }); const came = !out; out = true; if (rides || over) up = true; b.place = "surf";
      for (const d of mine) { if (d === goes || d === rides) { d.do = d === goes ? "swim" : "other"; delete d.to; delete d.move; } if (board && d.with === board) delete d.with; if (d.to === board) delete d.to; if (d === goes && !rides) up = false; if (d === goes || d === rides || d.end) d.end = { pose: up ? "float" : "swim", rel: "on", of: "surf" }; }
      if (mine.length && !mine[0].end) mine[0].end = { pose: up && mine[0] === rides ? "float" : "swim", rel: "on", of: "surf" }; /* (the people ashore look on from the shore, not in the water) */ b.deeds = b.deeds.filter((d) => d.who === id || !cast.has(d.who) || d.do !== "look");
      if (came && !mine.some((d) => d.made)) b.deeds.unshift({ who: id, do: "swim", how: "is out on the board", word: text(b.s).split(/\s+/)[0], made: true, end: { pose: up && !goes ? "float" : "swim", rel: "on", of: "surf" } } as Deed);
      if (came && board && board in rec.things) { const d = b.deeds.find((q) => q.who === id)!; if (d) d.then = { ...d.then, [board]: "gone" }; } /* (it is under them now, drawn with the water) */
      if (over && !mine.length) b.deeds.push({ who: id, do: "other", how: "rides along the wave", word: b.deeds[0].word, made: true, end: { pose: "float", rel: "on", of: "surf" } } as Deed);
    }
  }
  return JSON.stringify(rec) === JSON.stringify(rec0) ? rec0 : rec;
}
const INSIDE = /\b(?:vault|hall|room|temple|cave|chamber|cellar|corridor|palace|tomb|kitchen|house|crypt|dungeon|tunnel|inside)\b/;

/** who sleeps when, for the last look at the bodies */ const SLEPT = new WeakMap<object, { w: string; a: number; to: number }[]>();
/** Closed eyes while they lie asleep, open ones from the word that wakes them. `S` is the writer of the shot (stage/scene.ts). */
export function sleepers(S: { o: { rec: Rec }; told: Told; sec: number; at(m: Told["deeds"][number]["at"]): number; who(id: string): string[]; key(who: string, s: number, k: never): void; keys: Record<string, unknown[]> }): void {
  for (const c of S.o.rec.cast) {
    const mine = S.told.deeds.filter((d) => d.who === c.id), by = asleepIn(`${plain(c.id)} ${c.what}`), first = by ? undefined : S.told.deeds.find((d) => asleepIn(said(d)) && (d.who === c.id ? /^(?:lie|sit)$/.test(d.end?.pose ?? "") : d.to === c.id)); if (!by && !first) continue;
    const there = first && first.who === c.id ? S.told.is[c.id]?.find((q) => S.at(q.b) > 0.05)?.v : undefined, from = first && first.who === c.id && /* (who lies there at the start sleeps already) */ S.o.rec.start[c.id]?.pose !== "lie" && !(there && there.pose === first.end?.pose && there.of === first.end.of && !S.told.deeds.some((q) => q.who === c.id && !q.made && S.at(q.at) < S.at(first.at) - 0.05 && S.at(q.at) > 0)) ? S.at(first.at) : -1, up = mine.find((d) => (!first || first.who !== c.id || S.at(d.at) > from) && (rousedIn(said(d)) || rousedIn(d.word) || !d.made && d.end && d.end.pose !== "lie" && !asleepIn(said(d)))), to = up ? S.at(up.at) : S.sec + 1;
    for (const l of S.told.is[c.id] ?? []) { const a = Math.max(0, S.at(l.a), from), b = Math.min(S.at(l.b), to); if (!(l.v.pose === "lie" || l.v.pose === "sit" && (first?.end?.pose === "sit" || l.v.rel === "in")) || b <= a + 0.05 || a >= S.sec) continue; for (const w of S.who(c.id)) if (S.keys[w]) { SLEPT.set(S, [...(SLEPT.get(S) ?? []), { w, a, to }]); S.key(w, a, { mood: "sleepy", emote: "sleep" } as never); /* (the eyes stay shut as long as the z's come: again and again) */ if (l.v.pose === "sit" || ANIMAL.test(plain(c.id)) || ANIMAL.test(c.what)) for (let q = a + 1.55, n = 0; q < Math.min(to, b, S.sec) - 0.2 && n < 12; q += 1.55, n++) S.key(w, q, { emote: "sleep" } as never); if (to > a && to < S.sec) S.key(w, to, { mood: "neutral", emote: null } as never); } }
  }
}

/** The last look at the bodies of a shot, when everything else has been written into it. */
export function bodiesEnd(S: Scene, shot: Shot): void {
  /* (the next scene begins where they are at last, not where the last reach brought them) */ for (const m of S.mem.men.values()) { const at = /^@(-?\d+),(\d+)$/.exec([...(shot.actors?.[m.who] ?? [])].sort((a, b) => a.t - b.t).filter((k) => k.at).pop()?.at ?? ""); if (m.loc.kind === "floor" && at && /^@/.test(m.loc.at) && m.loc.at !== at[0]) m.loc = { ...m.loc, at: at[0], x: metres(+at[1], +at[2]), row: +at[2] }; }
  /* (a step to a thing takes the pose of the end of the scene with it: nobody lies before the word that lays them down) */ for (const [w, l] of Object.entries(shot.actors ?? {})) for (const k of l) { if (k.pose !== "lie") continue; const s = k.t * S.sec, is = S.told.is[w] ?? [], now = is.find((q) => S.at(q.b) > s + 0.05), down = is.find((q) => q.v.pose === "lie" && S.at(q.b) > s); /* (on the way to a bed they are down just before the word) */ if (now?.v.pose === "stand" && down && S.at(down.a) > s + 2 && S.at(down.a) < S.sec) k.pose = "stand"; }
  /* (a sitting body is one that sits by then, not one that will: a start, a call before the word that sits them down is done standing) */ for (const [w, l] of Object.entries(shot.actors ?? {})) { let on = ""; for (const k of [...l].sort((a, b) => a.t - b.t)) { if (k.at) on = `${k.at}`; const g = /^ground:(\w+)$/.exec(`${k.pose ?? ""}`)?.[1]; if (!g || !/^@/.test(on) || /:g$/.test(on)) continue; const id = S.o.rec.cast.find((c) => S.who(c.id).includes(w))?.id ?? w, now = S.told.is[id]?.find((q) => S.at(q.b) > k.t * S.sec + 0.05)?.v.pose; if (now === "stand") k.pose = (g === "idle" ? "stand" : g) as never; } }
  /* (they go in a line: one behind the other, the first one first) */ for (const d of S.told.deeds) { const l = S.who(d.who).filter((w) => S.keys[w] && shot.actors?.[w]), s = S.at(d.at); if (l.length < 2 || d.end?.pose !== "gone" || s < 0 || s > S.sec - 0.8 || !inLine(`${d.how ?? ""}`)) continue; const by = /* (whoever is nearest the way out leads) */ ((x) => [...l].sort((a, b) => x(a) - x(b)))((w: string) => Number(/^@(-?\d+)/.exec([...shot.actors![w]].filter((k) => k.at?.startsWith("@") && k.t * S.sec <= s + 0.05).pop()?.at ?? "")?.[1] ?? 0)), t = Math.max(0.05, Math.min(s, S.sec - 2.2)); by.forEach((w, i) => { const keep = shot.actors![w].filter((k) => k.t * S.sec < t - 0.02 || !k.at), more = [{ t: S.T(t), at: `@${330 + i * 190},1560`, walk: true, face: -1, pose: "stand" }, ...(S.sec - t > 2.6 ? [{ t: S.T(t + 0.9), at: `@${90 + i * 190},1560`, walk: true, face: -1 }] : []), { t: S.T(S.sec - t > 2.6 ? t + 1.7 : t + 0.9), at: "offLeft", walk: true, face: -1 }] as ActorKey[]; shot.actors![w] = [...keep.filter((k) => !more.some((m) => Math.abs(m.t - k.t) < 0.004)), ...more].sort((a, b) => a.t - b.t); }); }
  /* (whoever is in the arms leaves with the one who carries them: by the same way at the same moment, and is not back where they were) */ for (const b of (shot.binds ?? []) as { kind: string; who?: string[]; on?: string; t: number; d?: number }[]) { const by = shot.actors?.[b.who?.[0] ?? ""], l = shot.actors?.[b.on ?? ""]; if (b.kind !== "carry_person" || !by || !l) continue;
    const out = by.filter((k) => /^off/.test(`${k.at ?? ""}`) && k.t > b.t && k.t <= b.t + (b.d ?? 1) + 1e-6); if (!out.length) continue; const t0 = Math.min(...out.map((k) => k.t)); for (const k of l) if (k.t >= t0 - 1e-6 && k.at && !/^off/.test(k.at)) delete k.at; l.push(...out.map((k) => ({ t: k.t, at: k.at, ...(k.walk ? { walk: k.walk } : {}), ...(k.face ? { face: k.face } : {}) }) as never)); l.sort((x, y) => x.t - y.t); }
  /* (both arms out at the word, until the next thing they do) */ for (const d of S.told.deeds) for (const w of S.who(d.who)) { const l = shot.actors?.[w], s = Math.max(0.05, S.at(d.at)); if (!l || !armsOut(said(d)) || d.end?.pose && d.end.pose !== "stand" || S.at(d.at) < -0.05 || s > S.sec - 0.3) continue;
    const e = Math.min(S.sec, ...S.told.deeds.filter((q) => q !== d && S.who(q.who).includes(w) && S.at(q.at) > s + 0.4).map((q) => S.at(q.at))); for (const k of l) if (k.pose && k.t * S.sec >= s - 0.02 && k.t * S.sec < e - 0.02) delete k.pose; l.push({ t: S.T(s), pose: "open" } as never); if (e < S.sec - 0.1) l.push({ t: S.T(e), pose: "stand" } as never); l.sort((x, y) => x.t - y.t);
    if (shot.steps) shot.steps = shot.steps.filter((q) => q.who !== w || !q.part?.startsWith("grasper") || q.t * S.sec < s - 0.02 || q.t * S.sec >= e - 0.02); }
  /* (nobody is afraid, angry or calls out in their sleep) */ for (const q of SLEPT.get(S) ?? []) for (const k of shot.actors?.[q.w] ?? []) { const s = k.t * S.sec; if (s < q.a - 0.02 || s >= q.to - 0.02) continue; if (k.mood) k.mood = "sleepy" as never; for (const f of ["feel", "felt"]) delete (k as Record<string, unknown>)[f]; if (k.emote) k.emote = "sleep" as never; if (/^ground:/.test(`${k.pose}`)) k.pose = "ground:idle" as never; }
  /* (a wave to ride is as high as a house) */ const rides = (shot.world?.supports ?? []).filter((q) => "board" in q); if (shot.world && rides.some((q) => q.by === "feet")) shot.world.surfaces = shot.world.surfaces?.map((q) => (q.id === "ground" ? { ...q, kind: "breaker", A: 2.4, L: 24, grip: 0.3, dir: 1 } : q));
  /* (without weight a thing that is let go of hangs in the air and drifts, it does not lie on the floor) */ if (S.mem.tr.adrift && shot.lays) shot.lays = shot.lays.flatMap((l) => {
    const m = /^@(-?\d+),(\d+)$/.exec(l.at ?? ""); if (!m || l.lift || !S.told.lies[l.thing]?.some((q) => /^(?:air|ground|floor)$/.test(q.v.of))) return [l]; const next = Math.min(1, ...shot.lays!.filter((q) => q.thing === l.thing && q.t > l.t + 1e-6).map((q) => q.t)), sec = (next - l.t) * S.sec, n = Math.max(1, Math.min(40, Math.round(sec / 0.12))), way = +m[1] > 540 ? 1 : -1;
    return Array.from({ length: n }, (_, i) => { const u = (i / n) * sec; return { ...l, t: Math.round((l.t + u / S.sec) * 1e5) / 1e5, at: `@${Math.round(+m[1] + way * Math.min(150, u * 45))},${m[2]}`, lift: Math.round(430 + 36 * Math.sin(u * 1.1)) }; });
  });
  /* (whoever is set down is not carried on: the carry ends where they get a place of their own) */ for (const b of (shot.binds ?? []) as { kind: string; on?: string; t: number; d: number }[]) if (b.kind === "carry_person" && b.on) { const down = (S.keys[b.on] ?? []).find((k) => k.t > b.t + 0.05 && k.at && (k as { by?: string }).by !== "pulled" && !String(k.at).startsWith("off") && S.sups.some((q) => q.who === b.on && q.by === "feet" && Math.abs((q.t ?? 0) - k.t) < 0.02)); if (down && b.t + b.d > down.t) b.d = Math.round((down.t - b.t) * 1e5) / 1e5; }
  /* (in the arms is before the chest, not on the back) */ for (const b of (shot.binds ?? []) as { kind: string; who?: string[]; on?: string; grapple?: string }[]) if (b.kind === "carry_person" && b.grapple === "piggyback" && S.told.deeds.some((d) => S.who(d.who)[0] === b.who?.[0] && !!d.to && S.who(d.to)[0] === b.on && /\b(?:chest|breast|arms?)\b/.test(said(d)))) b.grapple = "cradle_carry";
  /* (who falls into a puddle does not knock it over) */ if (shot.down) shot.down = shot.down.filter((q) => !isPuddle(q.piece));
  for (const q of rides) for (const k of shot.actors?.[q.who] ?? []) if (k.hold) k.hold = null;
}

/** How high the back of an animal is at a second of the scene: lying it is half as high. */
export const backAt = (S: Scene, of: string, s: number): number => { const h = S.t.things?.find((q) => q.id === S.drawn(of))?.height ?? 0.6, is = S.told.is[of]?.find((q) => S.at(q.b) > s + 0.02)?.v; return h * (/^(?:lie|sleep)$/.test(is?.pose ?? "") ? 0.42 : 0.74); };
/** One animal sits on another, or on the head of somebody who swims: it is up there and goes with it. */
export function onBack(S: Scene, who: string, of: string, s: number): boolean {
  const c = S.mem.men.get(of); if (!c || !S.alive(who) || !S.keys[who]) return false; const T = (q: number) => S.T(Math.min(S.sec, Math.max(0, q)));
  const swims = c.loc.kind === "swim" ? S.sups.filter((q) => q.who === of && q.by === "medium" && q.path?.length).at(-1) : undefined; if (!swims && !(S.alive(of) && c.loc.kind === "floor")) return false;
  const x0 = swims ? 0 : metres(+(/^@(-?\d+)/.exec(c.loc.at)?.[1] ?? 540), c.loc.row ?? ROW), z = (roomAt(540, c.loc.row ?? ROW)[2] + 30) / METRE + 0.02, l = swims?.path, way = l && l[l.length - 1].at[0] < l[0].at[0] ? -1 : 1;
  const at = (q: number): [number, number, number] => { if (!l) return [x0 - c.face * 0.08, backAt(S, of, q), z]; const t = T(q), a = [...l].reverse().find((k) => k.t <= t) ?? l[0], b = l.find((k) => k.t > t) ?? a, u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0; return [a.at[0] + (b.at[0] - a.at[0]) * u + way * 0.62, a.at[1] + 0.2, a.at[2]]; };
  const from = s > 0.1 ? Math.max(0, s - 0.8) : 0, p1 = at(s), path = s > 0.1 ? [{ t: T(from), at: [p1[0] - 1.6 * way, p1[1] + 1.1, p1[2]] as [number, number, number] }] : []; for (let q = s; q < S.sec; q += Math.max(0.3, (S.sec - s) / 12)) path.push({ t: T(q), at: at(q) }); path.push({ t: 1, at: at(S.sec - 0.05) });
  S.sups = S.sups.filter((q) => q.who !== who || (q.t ?? 0) < T(from) - 1e-6); if (from > 0.05 && !S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still" });
  S.sup(who, from, { by: "none", move: "glide", turn: { pitch: 0, yaw: 90 * c.face }, path: path.filter((q, i) => !i || q.t > path[i - 1].t)}); S.keys[who] = S.keys[who].filter((k) => k.t < T(from) - 1e-6 || !k.at); S.key(who, from, { at: `@${px(p1[0])},${ROW}`, by: "cut", face: c.face, pose: "stand" } as ActorKey); return true;
}
/** An animal jumps up onto somebody and stays there: it sits on that part of them, and whatever they do, it is with them. */
export function hopsOn(S: Scene, who: string, on: string, part: string, s: number, until: number, lies = false): void {
  const /* (where they stand at that second, not at the end of the scene) */ then = [...(S.keys[on] ?? [])].filter((k) => k.at && k.t * S.sec <= s + 0.02).sort((a, b) => a.t - b.t).at(-1), spot = /^@(-?\d+),(\d+)/.exec(`${then?.at}`), keys = S.keys[who], T = (q: number) => S.T(Math.min(S.sec, Math.max(0, q))); if (!keys) return; S.keys[who] = keys.filter((k) => k.t * S.sec < s - 0.02 || k.t * S.sec > until);
  const was = [...S.keys[who]].sort((a, b) => a.t - b.t).filter((k) => k.at).at(-1), at = /^@(-?\d+),(\d+)/.exec(`${was?.at}`), up = { head: 1.62, shoulder: 1.32, back: 1.15, lap: 0.5 }[part] ?? 1.2, land = Math.min(S.sec - 0.05, s + 0.55);
  if (s > 0.1 && at && spot) { const row = +at[2], x0 = metres(+at[1], row), z = (roomAt(540, +spot[2])[2] + 30) / METRE + 0.02, x1 = metres(+spot[1], +spot[2]), f = (x1 >= x0 ? 1 : -1) as 1 | -1, P = (q: number, u: number, y: number) => ({ t: T(q), at: [x0 + (x1 - x0) * u, y, z] as [number, number, number] });
    S.sups = S.sups.filter((q) => q.who !== who || (q.t ?? 0) * S.sec < s - 0.02); if (!S.sups.some((q) => q.who === who)) S.sup(who, 0, { by: "feet", move: "still" }); S.sup(who, s, { by: "none", move: "glide", turn: { pitch: 0, yaw: 90 * f }, path: [P(s, 0, 0), P(s + 0.3, 0.6, up + 0.25), P(land, 1, up)] }); S.key(who, s, { at: was!.at, by: "cut", face: f, pose: "stand" } as ActorKey); }
  const a = s > 0.1 && at ? land : s; S.sup(who, a, { by: "person", on: `${on}.${part === "head" ? "crown" : part}`, move: "still" }); S.key(who, a, { at: then?.at?.startsWith("@") ? then.at : "@540,1610", by: "cut", pose: lies ? "lie" : "sit" } as ActorKey); if (until < S.sec - 0.05) S.sup(who, until, { by: "feet", move: "still" });
}
