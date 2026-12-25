import { gameFromShape, namedGame, playOf } from "../../../remotion/sports/contest";
import type { ActorKey, Shot } from "../../../remotion/stage/types";
import { bodyOf } from "../../../remotion/recipe/body";
import { projectionOf } from "../../../remotion/stage/styles/registry";
import { arenaOf, GAMES, type Game } from "../../../remotion/world/arena";
import type { Arena, Play1, WorldBlock } from "../../../remotion/world/types";
import { minorsOf } from "../../../remotion/stage/contract";
import { against, apart, kitWord } from "../../../remotion/sports/dress";
import type { BriefPlace } from "../../studio/brief";
import type { Rec, Told } from "../types";
import type { Memory, Scene } from "./scene";
import { BACK, isMob, px, ROW, words } from "./spots";

/**
 * GAMES AND FIGHTS FROM THE RECORD (STORY 5.6). The record says who has the ball, who is passed, who shoots and what the ball does; here that
 * becomes a field with posts and moments (world/arena.ts plays them, metre by metre). As long as a game is on it holds its players; whoever is
 * no part of it, the coach, a father on the bench, is on the stage like in any other scene. No row reads the script's words: only ids and our own English.
 */
type D = Told["deeds"][number]; type XZ = [number, number];
type Plan = { g: Game; /** the thing that is played with, and the piece it has to go into */ ball?: string; goal?: string; side: Map<string, "a" | "b">; role: Map<string, string>; star?: string; /** first and last scene of it here */ from: number; to: number; /** those who are passed, in the order of the story */ passed: string[] };
/** what goes on from one scene to the next */
type Live = { /** out of the race already */ left?: string[]; at: Record<string, XZ>; has?: string; up?: boolean; n: number; done?: string; shot?: boolean; /** the stroke did not touch the ball */ miss?: boolean; /** they have come together after it */ met?: boolean; /** who took it */ by?: string; /** the ball is going round the ring */ rim?: boolean; /** where the shot goes */ aim?: Play1["to"] };
type Now = { arena: Arena; play: Play1[]; /** the players, and the second from which the stage has them again */ held: Map<string, number>; end: Live };
type Mem = Memory & { game?: Live };

const BALL = /ball|shuttle|puck|frisbee|\bdisc\b|coconut|marble/, FIELD = /\b(?:court|pitch|stadium|gym|gymnasium|field|ground|arena|goals?|hoop|net|wickets?|stumps|crease|ring|match|final|finals|game|contest|tournament|team|teams|track|league|fair)\b/;
const INTO = /hoop|ring|basket|bucket|\bpot\b|hole|goal|gate|\bnet\b|tyre|tire|target|stack|tower|pins|cans/, BLOW = /^(?:hit|kick)$/, RING = /boxing|boxer|wrestl|karate|kung|judo|\bmma\b|duel|fight/;
const PIECES: Record<string, RegExp> = { swimming: /wall|edge|side|lanes?|ropes?|block|pool|water|line/, running: /line|tape|block|track|lanes?|ropes?/, basketball: /hoop|basket(?!ball)|backboard|\brim\b/, football: /goal|\bnet\b|post|spot|penalty|\blines?\b|centre|corner/, hockey: /goal|\bnet\b/, handball: /goal|\bnet\b/, cricket: /wicket|stump|bails?\b|crease|pitch|\bend\b/, boxing: /\bring\b|rope|canvas/ };
/** marks on the ground are no things: "the line" is painted there, nobody hangs it up */
const MARKS = "\\b(?:(?:side|base|centre|center|middle|end|back|finish|mid|half)[ -]?)?lines?\\b|^(?:(?:the|other|own|far|near|opposite|opposing|enemy|opponents?|defenders?|raiders?|left|right)[ -]?)*(?:court|half|side|territory|field|pitch|ground|mat|canvas|touchline|boundary|lanes?|road|street|gallery|galleries|stands?|crowd|audience|coach|trainer|referee|umpire|whistle)$";
const pieceRe = (g: Game, goal?: string) => (PIECES[g.id] ? PIECES[g.id] : g.goal === "over" ? /\bnet\b|table|corner|baseline|sideline/ : goal ? new RegExp(`^${goal}$`) : /^$/);
const plans = new WeakMap<Told, Map<string, Plan | null>>();
const placeOf = (rec: Rec, s: number) => rec.beats.filter((b) => b.s <= s).pop()?.place ?? rec.places[0]?.id;

/** a stroke with a bat or a racket, at the ball or, as the record has it, at the other player */
const stroke = (d: D) => /^(?:hit|kick|throw)$/.test(d.do) && TOOLS.test(words(d.with ?? ""));
/** "eyes closed, the bat swung round": a stroke the record has no word of its own for */
const swings = (d: D) => d.do === "other" && /\b(?:bat|racket|paddle|stick)\b.*\bsw[iu]ng|\bsw[iu]ng\w*\b.*\b(?:bat|racket|paddle|stick)\b/.test(d.how ?? "");
const named1 = (text: string) => namedGame(text)?.goal === "first";
/** the game a place is for, by its name, its pieces and what is thrown at what */
function gameAt(told: Told, rec: Rec, place: string): { g: Game; ball?: string; goal?: string; ds: D[] } | null {
  const p = rec.places.find((x) => x.id === place), ds = told.deeds.filter((d) => placeOf(rec, d.at.s) === place), men = new Set(rec.cast.map((c) => c.id)), ball = [...ds.flatMap((d) => [d.with, d.to, d.who]), ...Object.keys(rec.things), ...(p?.has ?? [])].find((x): x is string => !!x && !men.has(x) && BALL.test(words(x)));
  const text = words([place, p?.what ?? "", ...(p?.has ?? []), ball ?? "", ...Object.keys(rec.things), ...rec.cast.flatMap((c) => [c.id, c.what])].join(" ")), aims = ds.find((d) => /^(?:throw|kick|shoot|hit)$/.test(d.do) && d.to && !men.has(d.to) && d.to !== ball && INTO.test(words(d.to))), /* (or it is said only where the ball ends up) */ lands = ball ? ds.flatMap((d) => (d.who === ball ? [d.end?.of, d.to] : [])).concat((told.lies[ball] ?? []).filter((l) => l.v.rel === "in").map((l) => l.v.of)).find((x): x is string => !!x && !men.has(x) && x !== ball && INTO.test(words(x))) : undefined, aim = aims?.to ?? lands, foot = ds.some((d) => d.do === "kick" && (d.to === ball || d.with === ball));
  if (ball && (FIELD.test(text) || aim) && ds.some((d) => /^(?:shoot|dribble|throw|kick|hit|catch)$/.test(d.do) && (d.with === ball || d.to === ball || d.do === "shoot" || d.do === "dribble" || TOOLS.test(words(d.with ?? ""))) && /* (somebody plays here: a place the ball only lands in is no field) */ men.has(d.who))) {
    const g = namedGame(text) ?? (/hoop|basketball|backboard/.test(text) ? GAMES.basketball : /\bbat\b|wicket|stumps/.test(text) ? GAMES.cricket : /goal|pitch/.test(text) ? GAMES.football : null) ?? (aim ? gameFromShape(`a game: players ${foot || aims?.do === "kick" ? "kick" : "throw"} the ${words(ball)} ${/target|stack|tower|pins|cans/.test(aim) ? "and knock down the" : "into the"} ${words(aim)}`) : null);
    if (g && (g.ball || g.goal === "down")) return { g: g.ball && namedGame(text) === null && aim ? { ...g, ball: { ...g.ball, what: /coconut|frisbee|marble/.exec(ball)?.[0] ?? g.ball.what } } : g, ball, goal: aim, ds };
  }
  // (over a net everybody has a racket: the ball need not be named)
  const net = namedGame(text); if (net?.goal === "over" && ds.some((d) => stroke(d) && men.has(d.who))) return { g: net, ball, ds };
  // (a raid: one goes over, touches somebody and has to come back)
  const raid = namedGame(text); if (raid?.goal === "touch" && ds.some((d) => d.do === "touch" && men.has(d.who) && !!d.to && men.has(d.to) && d.to !== d.who)) return { g: raid, ds };
  // (a race: two and more who run or swim it, and the place or the words say that it is one)
  const wet = /\bpool\b|swimming/.test(text), fast = new Set(ds.filter((d) => men.has(d.who) && (d.do === "swim" || (wet ? d.end?.pose === "swim" : d.do === "run"))).flatMap((d) => [d.who])); if (fast.size && (wet ? ds.some((d) => d.do === "swim" || wins(d)) : (named1(text) || /\brac(?:e|ing)\b|running track|race ?track|finish(?:ing)?[ -](?:line|tape)|\bsprint/.test(text))) && fast.size + rec.cast.filter((c) => !fast.has(c.id) && /runner|swimmer|racer|sprinter|athlete/.test(words(`${c.id} ${c.what}`))).length > 1) return { g: wet ? GAMES.swimming : GAMES.running, ds };
  const blows = ds.filter((d) => BLOW.test(d.do) && men.has(d.who) && !!d.to && men.has(d.to) && d.to !== d.who); if (!blows.length || !(blows.length > 1 || RING.test(text) || /punch|fist|boxing/.test(blows.map((d) => d.how ?? "").join(" ")))) return null;
  return { g: /boxing|boxer/.test(text) && p && /ring|canvas/.test(text) ? { ...GAMES.boxing, /* (wide enough that a lens near the two is not outside the ropes) */ /* (the smallest ring there is, sixteen feet, round the two of them: so its ropes are behind them and not behind the seats) */ uprights: GAMES.boxing.uprights.map((u) => ({ ...u, w: 4.9 })) } : { ...GAMES.boxing, id: "fight", uprights: [] }, ds };
}
/** the pieces of a place that the game itself draws, at their true size: the set does not order them */
/** a game two people sit over: a low table with its board between them, whatever else stands there */
const BOARD = /\b(?:carrom|chess|ludo|draughts|checkers|dominoe?s|backgammon|cards)\b/, BOARDS = /\b(?:carrom|chess|ludo|draughts|checkers|backgammon)(?: ?board)?\b|\bcard table\b|^(?:(?:the|a|low|small|wooden|round) )*table$|^board$/;
const BOARDLY = /\b(?:board|table)\b/, atBoard = (v: { pose: string; of?: string; place?: string }, place: string) => v.place === place && (v.pose === "sit" || v.pose === "stand" && !!v.of && (BOARDLY.test(words(v.of)) || BOARD.test(words(v.of))));
function boardAt(told: Told, rec: Rec, place: string): string | undefined {
  const p = rec.places.find((q) => q.id === place); if (!p) return undefined; const text = words([p.what, ...p.has, ...Object.entries(rec.things).map(([a, b]) => `${a} ${b}`)].join(" ")), what = BOARD.exec(text)?.[0] ?? (/\bboard\b/.test(text) ? (/\bstriker\b/.test(text) ? "carrom" : /\bpawns?\b|\bknight\b|\bbishop\b/.test(text) ? "chess" : /\bdice\b/.test(text) ? "ludo" : undefined) : undefined); if (!what) return undefined;
  return Object.entries(told.is).filter(([w, l]) => !isMob(w, rec) && l.some((q) => atBoard(q.v, place))).length > 1 ? what : undefined;
}
export function ofGame(told: Told, rec: Rec, place: string): RegExp | undefined { const q = gameAt(told, rec, place); if (!q) return boardAt(told, rec, place) ? BOARDS : venueOf(told, rec, place) === "pool" ? /\b(?:wall|edge|side|lanes?|pool|water|ropes?)\b/ : undefined; const re = `${pieceRe(q.g, q.goal).source}|${MARKS}`; return q.ball ? new RegExp(`${re}|${BALL.source}`) : new RegExp(re); }

// ───────────── where it is played ─────────────
/** ground of its own: whatever is played there, it stays the street, the beach or the garden of the story */
const OPEN = /\b(?:street|road|lane|alley|path|(?:court|back|school)? ?yard|courtyard|garden|park|beach|sandy?|roof|rooftop|village|field|meadow|farm|playground|river|outdoors?|outside|hill|mountain|forest|square|fair|market)\b/, INSIDE = /\b(?:gym|gymnasium|hall|dojo|indoors?|inside|arena)\b/, ROOM = /\b(?:room|office|house|home|flat|school|shop|stall)\b/, BIG = /stadium|\bfinal\b|\bcup\b|stands?\b|crowd|league|championship/;
const HALLS = /^(?:basketball|badminton|volleyball|table_tennis|handball|boxing|wrestling)$/, GRASS = /^(?:football|cricket|hockey|baseball)$/;
export type Venue = "hall" | "pool" | "track" | "stadium" | "grass";
/** The place a game needs, by the game and the place's own name. The record's `in` is a guess ("a school gym" is outdoors every second time). undefined: the place stays as it is */
export function venueOf(told: Told, rec: Rec, place: string): Venue | undefined {
  const p = rec.places.find((x) => x.id === place); if (!p) return undefined; const own = words(`${place} ${p.what}`).toLowerCase(), q = gameAt(told, rec, place)?.g, g = q && q.id !== "fight" && q.id !== "unknown" ? q.id : namedGame(words(`${own} ${p.has.join(" ")}`))?.id, played = q ?? (g ? GAMES[g] : undefined); if (!played) return undefined;
  if (INSIDE.test(own) && !OPEN.test(own) && g !== "swimming") return "hall"; if (g === "swimming") return /\bpool\b|lane/.test(own) ? "pool" : undefined; if (OPEN.test(own) || ROOM.test(own) || !g) return undefined;
  return HALLS.test(g) ? "hall" : g === "running" ? "track" : GRASS.test(g) ? (BIG.test(`${own} ${rec.cast.some((c) => isMob(c.id, rec)) ? "crowd" : ""}`) ? "stadium" : "grass") : undefined;
}
/** the order for the set of a place where a game is played: a hall is a hall, a pool a pool. The game itself draws its lines, its ring, its hoop */
export function atGame(told: Told, rec: Rec, place: string, b: BriefPlace): BriefPlace {
  const v = venueOf(told, rec, place); if (!v) { /* (a club room with a table for the game is a room, whatever the record's `in` says) */ const p = rec.places.find((x) => x.id === place), own = words(`${place} ${p?.what ?? ""}`).toLowerCase(), g = gameAt(told, rec, place)?.g.id; return g && HALLS.test(g) && /\b(?:room|office|house|home|flat|shop)\b/.test(own) && !OPEN.test(own) ? { ...b, indoor: true, backdrop: "none" } : b; } const raced = v === "pool" && !!gameAt(told, rec, place), name = v === "hall" ? "gym hall" : raced ? /* (the race brings its own water: a sea in the set would drown it) */ "stadium, tiles" : v === "pool" ? "swimming pool" : v === "track" ? "running track" : v === "stadium" ? "stadium" : "grass field";
  return { ...b, name, detail: name, kind: v === "hall" ? "gym" : v === "grass" ? "field" : "other", indoor: v === "hall", backdrop: v === "hall" ? "none" : raced ? "city" : "field" };
}
/** "ball" is the ball of the game: a leather ball at cricket, no football (its name for whoever makes the thing) */
export function ballOf(told: Told, rec: Rec, id: string): string {
  const own = words(id); if (!/^(?:the )?ball$/.test(own)) return own; for (const p of rec.places) { const q = gameAt(told, rec, p.id); if (q?.ball === id && /^(?:cricket|tennis|volleyball|basketball|football|handball|baseball)$/.test(q.g.id)) return /ball$/.test(q.g.id) ? q.g.id : `${q.g.id} ball`; } return own;
}
const inside = (S: Scene): boolean => venueOf(S.told, S.o.rec, S.place) === "hall" || !!S.o.rec.places.find((p) => p.id === S.place)?.in;

function planOf(S: Scene): Plan | null {
  let m = plans.get(S.told); if (!m) plans.set(S.told, (m = new Map())); const had = m.get(S.place); if (had !== undefined) return had; const { rec } = S.o, q = gameAt(S.told, rec, S.place); m.set(S.place, null); if (!q) return null; const { g, ball, goal, ds } = q;
  const men = rec.cast.filter((c) => !isMob(c.id, rec) && !c.living), ids = new Set(men.map((c) => c.id)), one = (id: string) => S.who(id)[0], about = (id: string) => words(`${id} ${men.find((c) => c.id === id)?.what ?? ""}`), side: Plan["side"] = new Map(), role: Plan["role"] = new Map(), put = (id: string, r: string, s: "a" | "b") => { for (const w of S.who(id)) if (!role.has(w)) { role.set(w, r); side.set(w, s); } };
  /* (two balls of one game are one: whoever throws has it) */ const isBall = (x?: string) => !!x && (x === ball || !!ball && !ids.has(x) && x in rec.things && BALL.test(words(x))), sceneOf = (d: D) => S.C.at(d.at).scene, kids = minorsOf(S.t.characters, undefined);
  let mine: D[] = []; if (g.goal === "down") {
    mine = ds.filter((d) => ids.has(d.who) && (BLOW.test(d.do) && !!d.to && ids.has(d.to) || dodges(d) || /^(?:push|bend)$/.test(d.do) && (!d.to || ids.has(d.to)))); const blows = mine.filter((d) => BLOW.test(d.do)); if (blows.some((d) => S.who(d.who).some((a) => kids.has(a)) !== S.who(d.to!).some((b) => kids.has(b)))) return null; const first = blows[0]; put(first.who, "striker", "a"); put(first.to!, "keeper", "b"); for (const d of blows) for (const w of [d.who, d.to!]) put(w, "back", side.get(one(w === d.who ? d.to! : d.who)) === "b" ? "a" : "b");
  } else if (g.goal !== "first") {
    mine = ds.filter((d) => isBall(d.who) || swings(d) && ids.has(d.who) || (isBall(d.with) || isBall(d.to)) && /^(?:shoot|dribble|throw|kick|hit|catch|take|give|carry|run|go)$/.test(d.do) || /^(?:shoot|dribble)$/.test(d.do) || /^(?:hit|kick)$/.test(d.do) && ids.has(d.who) && (!d.to || !ids.has(d.to) || TOOLS.test(words(d.with ?? ""))) || g.goal === "touch" && ids.has(d.who) && /^(?:touch|run|turn|go|pull|push|catch|hold|fall)$/.test(d.do)); const holds = S.told.holds.filter((h) => isBall(h.v.thing)).map((h) => h.v.who), hits = mine.filter((d) => ids.has(d.who) && /^(?:shoot|kick|throw|hit)$/.test(d.do));
    const bowls = (id: string) => /bowler|pitcher/.test(about(id)), star = g.goal === "touch" ? ds.find((d) => d.do === "touch" && ids.has(d.who) && !!d.to && ids.has(d.to))?.who : g.goal === "past" ? (hits.find((d) => d.do === "hit")?.who ?? men.find((c) => /bat(?:ter|sman)?\b/.test(about(c.id)) || S.told.holds.some((h) => h.v.who === c.id && /\bbat\b/.test(words(h.v.thing))))?.id) : g.goal === "over" ? hits.find((d) => ids.has(d.who))?.who : [...hits].reverse().find((d) => !d.to || !ids.has(d.to))?.who ?? hits.at(-1)?.who ?? holds.find((w) => ids.has(w)); if (!star || !ids.has(star)) return null; put(star, "striker", "a");
    if (g.goal === "touch") { /* whoever is touched stands in the middle of the others of the other side; the rest of the names look on */
      const hit = ds.find((d) => d.do === "touch" && d.who === star)!.to!, line = [...S.who(hit), ...men.filter((c) => c.id !== star && c.id !== hit && (/defend|opponent|rival|other (?:team|side)|raid(?:ed)|anti/.test(about(c.id)) || ds.some((d) => d.who === c.id && S.isOne(d.to ?? "") && S.who(d.to!)[0] === one(star) && d.do !== "shout"))).flatMap((c) => S.who(c.id))]; ["back4", "back3", "back5", "back", "back2"].forEach((q, i) => { const w = line[i]; if (w && !role.has(w)) { role.set(w, q); side.set(w, "b"); } });
    } else {
    const foes = /defender|defence|opponent|rival|enemy|\bguard\b|other (?:team|side|player)|marker/;
    for (const c of men) { const t = about(c.id); if (/coach|trainer|referee|umpire|teacher|father|\bdad\b|mother|\bmom\b|\bmum\b|fan\b|parent|brother in|commentat|judge/.test(t) && !hits.some((d) => d.who === c.id)) continue; if (/goal ?-?(?:keeper|ie)|\bkeeper\b|goalie/.test(t)) put(c.id, "keeper", "b"); else if (bowls(c.id) || g.goal === "past" && hits.some((d) => d.who === c.id && d.do === "throw")) put(c.id, "bowler", "b"); else if (foes.test(t) || ds.some((d) => /^(?:dribble|turn|run)$/.test(d.do) && d.who === star && d.to === c.id && !/team ?mate/.test(t))) put(c.id, "back", "b"); else if (g.goal === "over" && c.id !== star && (hits.some((d) => d.who === c.id) || /player/.test(t))) put(c.id, "keeper", "b"); else if (/team|mate|captain|player|striker|forward|fielder/.test(t) || holds.includes(c.id) || hits.some((d) => d.who === c.id || d.to === c.id)) put(c.id, g.goal === "past" ? "fielder" : "mate", g.goal === "past" ? "b" : "a"); }
    }
  }
  if (g.goal === "first") {
    const wet = g.id === "swimming", go = (d: D) => ids.has(d.who) && (d.do === "swim" || d.do === "run" || wet && (d.do === "jump" || d.end?.pose === "swim")); mine = ds.filter((d) => go(d) || wins(d) && ids.has(d.who)); const in1 = [...new Set([...mine.filter(go).flatMap((d) => S.who(d.who)), ...men.filter((c) => /runner|swimmer|racer|sprinter|athlete/.test(about(c.id))).flatMap((c) => S.who(c.id))])], first = one(ds.find((d) => wins(d) && ids.has(d.who))?.who ?? mine.filter(go).at(-1)?.who ?? ""); role.clear(); side.clear();
    [first, ...in1.filter((w) => w !== first)].slice(0, 5).forEach((w, i) => { if (w) { role.set(w, `r${i + 1}`); side.set(w, i ? "b" : "a"); } });
  }
  if (!mine.length) return null; const star = [...role].find(([, r]) => r === "striker" || r === "r1")?.[0], here = S.t.scenes.map((_, i) => i).filter((i) => placeOf(rec, S.C.from(i).s) === S.place), n = mine.map(sceneOf), first = Math.min(...n), to = Math.max(...n);
  // (they are at their posts before it begins, unless the story has them sit, lie or hug first)
  const calm = (i: number) => !ds.some((d) => sceneOf(d) === i && S.who(d.who).some((w) => role.has(w)) && /^(?:sit|lie|kneel|hug|cry|give|put|wear|come|leave|open|eat|drink)$/.test(d.do)); let from = first; if (g.goal !== "down") for (const i of [...here].filter((i) => i < first).reverse()) if (calm(i)) from = i; else break;
  /* (whoever has swum or run stays where the race left them until they go) */ const last = g.goal === "first" ? Math.max(...here) : to;
  const passed = [...new Set(ds.filter((d) => star && S.who(d.who)[0] === star && d.to && side.get(one(d.to)) === "b" && /^(?:dribble|turn|run|go|jump|follow|push)$/.test(d.do)).map((d) => one(d.to!)))];
  const out: Plan = { g, ball, goal, side, role, star, from, to: last, passed }; m.set(S.place, out); return out;
}

// ───────────── the field ─────────────
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** how far off the target the deed is done, and how long one way past somebody is */
const farOf = (g: Game) => (g.id === "basketball" ? 3 : g.id === "football" ? 9 : g.from), strideOf = (g: Game) => (g.id === "basketball" ? 0.85 : 1.7);
/** a hall ends at its back wall: there the game comes so far towards us that its goal stands before that wall (a drawn page lays its floor flatter instead) */
const shiftOf = (S: Scene, g: Game) => (g.goal === "down" ? 0 : inside(S) && /^(?:lens|cards)$/.test(projectionOf(S.t.template)) && g.goal === "into" ? farOf(g) - 0.95 : g.goal === "into" ? 0.4 : 0);
/** Over a net, from end to end. Between walls the far one would stand behind the wall: the net comes into the middle of the room, and both ends a step nearer to it */
function netIn(S: Scene, g: Game, cast: Record<string, string>, alone = false): Arena {
  const p = S.o.rec.places.find((q) => q.id === S.place), walls = inside(S) || !!p && ROOM.test(words(`${p.id} ${p.what}`)); if (!walls) return arenaOf(g, cast, { from: g.from, alone }); const a = arenaOf(g, cast, { from: Math.min(g.from, 2.3), alone }), net = a.uprights[0]?.at[1] ?? 0, by = -0.05 - net, z = (v: number) => r3(v + by), flat = (l: Arena["lines"][number]) => l.d === "circle" || l.d === "arc";
  return { ...a, posts: a.posts.map((q) => ({ ...q, at: [q.at[0], z(q.at[1])] as XZ })), uprights: a.uprights.map((u) => ({ ...u, at: [u.at[0], z(u.at[1])] as XZ })), lines: a.lines.map((l) => ({ ...l, at: flat(l) ? [l.at[0], z(l.at[1]), ...l.at.slice(2)] : [l.at[0], z(l.at[1]), l.at[2], z(l.at[3])] })) };
}
function fieldOf(S: Scene, p: Plan): Arena { if (p.g.goal === "over") return { ...netIn(S, p.g, {}, true), posts: [] }; const by = shiftOf(S, p.g), a = arenaOf(p.g, {}, { alone: true, from: farOf(p.g) }), z = (v: number) => r3(v + by); return { ...a, posts: [], /* (nobody chalks lines round a bucket) */ lines: (p.g.id === "unknown" ? [] : a.lines).map((l) => ({ ...l, at: l.d === "circle" || l.d === "arc" ? [l.at[0], z(l.at[1]), ...l.at.slice(2)] : [l.at[0], z(l.at[1]), l.at[2], z(l.at[3])] })), uprights: a.uprights.map((u) => ({ ...u, at: [u.at[0], u.what === "ring" ? 1.17 : z(u.at[1])] as XZ })) }; }
/** the stage's own name for a spot of the field: always on the front row, the game puts them where they really are */
const spotAt = ([x, z]: XZ): { x: number; at: string } => { void z; return { x, at: `@${Math.round(Math.max(40, Math.min(1040, px(x))))},${ROW}` }; };
/** metres a person is tall on the front row, where the keys of all players are (a row farther back would draw them smaller) */
const TALL = 1.828, tallOf = (S: Scene, w: string): number | undefined => { const r = (S.t.characters ?? []).find((c) => c.id === w)?.recipe; if (!r) return undefined; try { return r3(bodyOf(r as never).H * TALL); } catch { return undefined; } };

/** Something low that is thrown into (a bucket, a basket on the ground): it stands between the players, who are seen from the side; from behind, their backs would hide it. */
const lowAt = (S: Scene, p: Plan): XZ | undefined => { const u = p.g.id === "unknown" && p.g.via === "hand" && p.g.goal === "into" && !p.passed.length ? fieldOf(S, p).uprights[0] : undefined; return u && (u.h ?? 1) < 1.3 ? u.at : undefined; };
/** who stands where when it begins: the one with the ball farthest off, whoever is to be passed on the way, the others round the goal */
function posts(S: Scene, p: Plan): Record<string, XZ> {
  const by = shiftOf(S, p.g), step = strideOf(p.g), out: Record<string, XZ> = {}, n = p.passed.length, back = [...p.role].filter(([w, r]) => r === "back" && !p.passed.includes(w)).map(([w]) => w), mates = [...p.role].filter(([, r]) => r === "mate" || r === "fielder").map(([w]) => w), k = p.g.id === "football" ? 1.7 : 1;
  if (p.star) out[p.star] = [n ? -0.35 * k : 0, by + 0.35 + (n ? (n + 0.55) * step : 0)];
  p.passed.forEach((w, i) => { out[w] = [(i % 2 ? 0.36 : -0.34) * k, by + 0.35 + (n - i - 0.35) * step]; });
  back.forEach((w, i) => { out[w] = [(i % 2 ? -1.15 : 1.1) * k, by - 1 - 0.5 * i]; }); /* (whoever tries too stands beside, not at the edge) */ const tries = new Set(S.told.deeds.filter((d) => /^(?:throw|kick|shoot)$/.test(d.do) && d.to === p.goal && !!p.goal).flatMap((d) => S.who(d.who))); mates.forEach((w, i) => { out[w] = tries.has(w) ? [(i % 2 ? 1 : -1) * (0.95 + 0.7 * (i >> 1)), by + 0.35] : [(i % 2 ? 2 : -2) * k, by + 0.2 + 0.7 * Math.floor(i / 2)]; });
  for (const [w, r] of p.role) if (r === "keeper") out[w] = [0, by - farOf(p.g) + 0.5];
  const low = lowAt(S, p); if (low) { let k = 0; for (const w of [p.star, ...mates]) if (w && out[w]) { out[w] = [low[0] + (k % 2 ? 1.2 : -1.2) - (k > 1 ? (k % 2 ? -0.7 : 0.7) : 0), low[1] + 0.12 - 0.3 * (k >> 1)]; k++; } return out; }
  // whoever defends and is not passed stands before the one who has the ball at the beginning
  const first = S.told.holds.filter((h) => BALL.test(words(h.v.thing))).map((h) => S.who(h.v.who)[0]).find((w) => out[w]) ?? p.star, o = first ? out[first] : undefined; const t = p.star && first !== p.star ? out[p.star] : undefined; if (o && back[0] && !n) out[back[0]] = t ? /* (between the one who has it and the one who waits for it) */ [(o[0] + t[0]) / 2, Math.min(o[1], t[1]) - 0.6] : [o[0] * 0.8 + 0.12, o[1] - 0.95]; return out;
}

// ───────────── one scene of it ─────────────
const TOOLS = /\bbat\b|racke?t|racquet|paddle|hockey stick|boxing glove|^(?:.* )?gloves?$/;
const NOW = new WeakMap<Scene, Now | "field">();
/** the whole game of a scene, before its deeds are staged one by one (roles, whose ball it is); it may write on `S` */
export function contestOf(S: Scene, deeds: Told["deeds"]): void {
  if (S.low) return; const p = planOf(S); if (!p) return; const mem = S.mem as Mem;
  if (p.g.goal === "down") return fight(S, p, deeds);
  aside(S, p); if (S.i < p.from || S.i > p.to) { if (S.i > p.to) after(S, p, deeds); NOW.set(S, "field"); return; }
  const live: Live = mem.game ?? { at: posts(S, p), n: 0 };
  // over in an earlier picture: nobody plays any more, those who did come together (they stood a whole pitch apart)
  if (live.done && live.n > 0 && (p.g.goal === "past" || p.g.goal === "over")) { meet(S, p, live); after(S, p, deeds); NOW.set(S, "field"); return; }
  const now = p.g.goal === "into" ? into(S, p, live, deeds) : p.g.goal === "over" ? across(S, p, live, deeds) : p.g.goal === "first" ? race(S, p, live, deeds) : rally(S, p, live, deeds); /* (between the word of the kick and the word of the save lie four seconds; no ball is that long on its way: both move towards each other) */ { const k = now.play.findIndex((x) => x.phase === "contact"), e = now.play.findIndex((x) => x.phase === "result"), gap = e > k && k >= 0 ? (now.play[e].t - now.play[k].t) * S.sec : 0; if (p.g.goal === "into" && gap > 2 && !now.play.some((x) => x.phase === "rim" || x.phase === "jump")) { const more = Math.min(0.9, (gap - 2) / 2); now.play = now.play.map((x, i) => (i === k ? { ...x, t: x.t + S.T(more) } : i === e ? { ...x, t: now.play[k].t + S.T(more + 2) } : x)); } }
  // (whoever has kicked runs on to the side the ball does not go to: what decides it is seen past them)
  if (p.g.goal === "into" && p.g.via === "foot") { const k = now.play.find((x) => x.phase === "contact" && x.who && Array.isArray(x.to)), B = k?.to as number[] | undefined, w = k?.who, from = w ? now.end.at[w] : undefined, after = k ? k.t + S.T(0.62) : 1; if (B && w && from && Math.abs(B[0] - from[0]) > 0.4 && after < 0.95 && !now.play.some((x) => x.phase === "move" && x.who === w && x.t > k!.t)) { const to: XZ = [r3(from[0] - Math.sign(B[0] - from[0]) * 1.5), r3(from[1] - 0.5)]; now.play = [...now.play, { phase: "move" as const, t: after, via: p.g.via, who: w, to: [to[0], 0, to[1]] as [number, number, number], d: r3(S.T(0.9)) }].sort((x, y) => x.t - y.t); now.end.at[w] = to; } }
  NOW.set(S, now); mem.game = now.end;
  for (const [w, free] of now.held) { const m = S.mem.men.get(w), q = spotAt(now.end.at[w] ?? [0, 1]); void free; if (m) { m.loc = { kind: "floor", x: q.x, at: q.at }; m.is = { pose: "stand" }; } }
}
/** whoever is no player stands beside the field, not on it */
function aside(S: Scene, p: Plan) {
  for (const m of S.mem.men.values()) { if (p.role.has(m.who) || m.loc.kind !== "floor") continue; const left = m.loc.x < 0.02 ? -1 : 1, x = (Math.abs(m.loc.x) > 1.2 ? Math.abs(m.loc.x) : 1.32) * left; if (Math.abs(x - m.loc.x) < 0.02) continue; m.loc = { ...m.loc, x, at: S.floor(x, false, m.loc.row ?? ROW) }; m.face = left < 0 ? 1 : -1; const k0 = S.keys[m.who]?.find((q) => q.t === 0); if (k0) { k0.at = m.loc.at; k0.face = m.face; } }
}
/** those who played stand within a few steps of each other, whoever won in front */
function meet(S: Scene, p: Plan, live: Live) {
  if (live.met) return; live.met = true; const xs = [-0.62, 0.62, 1.7, -1.7, 2.4]; let k = 0;
  for (const w of p.role.keys()) { const m = S.mem.men.get(w); if (!m || k >= xs.length) continue; const x = xs[k++]; m.loc = { kind: "floor", x, at: S.floor(x, false) }; m.is = { pose: "stand" }; m.face = x < 0 ? 1 : -1; const k0 = S.keys[w]?.find((q) => q.t === 0); if (k0) { k0.at = m.loc.at; k0.pose = "stand"; k0.face = m.face; } }
}
/** the game is over: the winner stands where there is room, away from whoever sits, and those of the other side are out of the way */
function after(S: Scene, p: Plan, deeds: D[]) {
  const seats = [...S.mem.men.values()].filter((m) => m.loc.kind === "seat").map((m) => m.loc.x), busy = new Set(deeds.flatMap((d) => [d.who, d.to ?? "", ...Object.keys(d.then ?? {})]).flatMap((w) => (w && S.isOne(w) ? S.who(w) : []))), mid = seats.length ? seats.reduce((a, b) => a + b, 0) / seats.length : 0;
  // (the freest spot at the side, a shoulder's width from everybody who is there already)
  const clear = (me: string) => { const xs = [...S.mem.men.values()].filter((o) => o.who !== me && o.loc.kind !== "off").map((o) => o.loc.x); return [-1.75, 1.75, -2.5, 2.5, -1.1, 1.1, -3.3, 3.3, 4.1].find((x) => xs.every((v) => Math.abs(v - x) > 0.85)) ?? 4.1; };
  const put = (m: { who: string; loc: { kind: string; x: number; at: string }; face: 1 | -1 }, x: number, row: number) => { m.loc = { ...m.loc, x, at: S.floor(x, false, row) }; const k0 = S.keys[m.who]?.find((q) => q.t === 0); if (k0) k0.at = m.loc.at; };
  for (const [w, side] of p.side) { const m = S.mem.men.get(w); if (!m || m.loc.kind !== "floor") continue; if (w === p.star) { if (seats.some((x) => Math.abs(x - m.loc.x) < 1.1)) put(m, mid > 0 ? -0.45 : 0.45, ROW); } else if (side === "b" && !busy.has(w)) put(m, clear(w), BACK); }
  for (const m of S.mem.men.values()) if (!p.role.has(m.who) && m.loc.kind === "floor" && !busy.has(m.who)) put(m, clear(m.who), BACK);
}
const tall = (S: Scene, posts: Arena["posts"]): Arena["posts"] => posts.map((q) => { const h = tallOf(S, q.role.split(":")[1] ?? ""); return h ? { ...q, h } : q; });
const ends = (S: Scene, p: Plan, live: Live, play: Play1[], held: Map<string, number>, posts: Arena["posts"]): Now => ({ arena: { ...fieldOf(S, p), posts: tall(S, posts) }, play: play.sort((a, b) => a.t - b.t).slice(0, 40), held, end: live });
const RIM = /rim|ring|round|around|circle|spin|edge|roll|bounce|balance|teeter|stop/, WIDE = /\bmiss|wide|over the|off target|outside|\b(?:past|beside|next to|short of) (?:the |a )?(?:\w+ )?(?:hoop|rim|ring|goal|post|basket|bucket|barrel|target)\b/, POST = /post|crossbar|\bbar\b|woodwork/;

/** ball games with a goal, a hoop, a hole: run with it, past whoever is in the way, pass, shoot, and what the ball does then */
function into(S: Scene, p: Plan, was: Live, deeds: D[]): Now {
  const { g } = p, by = shiftOf(S, g), step = strideOf(g), via: Play1["via"] = g.via, live: Live = { ...was, at: { ...was.at } }, play: Play1[] = [], sec = S.sec, add = (s: number, x: Omit<Play1, "t" | "via"> & { via?: Play1["via"]; dur?: number }) => { const { dur, ...y } = x; play.push({ t: S.T(Math.max(0, s)), via, ...y, ...(dur !== undefined ? { d: Math.min(1, dur / sec) } : {}) }); };
  const held = new Map([...p.role.keys()].filter((w) => S.mem.men.has(w)).map((w) => [w, 1e9])), one = (id?: string) => (id ? S.who(id)[0] : undefined), isP = (w?: string): w is string => !!w && p.role.has(w), star = p.star!, start = { ...live.at }; const isB = (d: D) => d.who === p.ball || !S.isOne(d.who) && BALL.test(words(d.who)), holds0 = one(S.told.holds.find((h) => h.v.thing === p.ball)?.v.who); live.has ??= holds0 && p.side.get(holds0) !== "b" ? holds0 : one(S.told.deeds.find((d) => /^(?:kick|hit|throw|shoot|dribble)$/.test(d.do) && isP(one(d.who)) && p.side.get(one(d.who)!) === "a")?.who) ?? star; if (!isP(live.has)) live.has = star;
  /** whom the ball reaches next, when that is one of their own side: then it was a pass */ const gets = (d: D): string | undefined => { const x = S.told.deeds.find((q) => q.n > d.n && isB(q)), w = x && one(x.to); return isP(w) && w !== one(d.who) && p.side.get(w) === p.side.get(one(d.who)!) ? w : undefined; };
  /** it touches the ring or the edge now and goes in after that */ const drops = (d: D): boolean => { const x = S.told.deeds.find((q) => q.n > d.n && (isB(q) || /^(?:kick|throw|shoot)$/.test(q.do))); return !!x && isB(x) && /^(?:drop|fall|go|slip|come)$/.test(x.do) && !!p.goal && (x.to === p.goal || x.end?.of === p.goal) && x.end?.rel !== "beside"; };
  // up already when the scene before ended in the air
  const air = (w: string) => (S.told.is[w] ?? []).some((x) => x.v.pose === "fly" && S.at(x.a) <= sec && S.at(x.b) > 0.3); if (live.up) add(0, { phase: "jump", who: live.has, result: "up" });
  const kick = g.via === "foot", go = (w: string, s: number, to: XZ, dur: number, spin = false) => { add(s, { phase: "move", who: w, to: [r3(to[0]), 0, r3(to[1])], dur, ...(spin ? { result: "spin" } : {}) }); live.at[w] = to; };
  const low = lowAt(S, p), spot: XZ = low ? live.at[star] ?? [low[0] - 1.2, low[1] + 0.12] : [0, by + 0.35]; let shot: number | undefined, rim: number | undefined, end: number | undefined, ran = -1;
  /** (into a wide goal it goes to one side, so that whoever keeps it has to dive) */ const said = words(deeds.map((d) => d.how ?? "").join(" ")), flank = /\bright\b/.test(said) ? 1 : -1, W = fieldOf(S, p).uprights[0]?.w ?? 0, aim: Play1["to"] = g.uprights[0]?.what === "goal" && W > 3 ? [r3(flank * W * 0.27), 0.75, r3(by - farOf(g))] : "goal"; live.aim ??= aim;
  const shoot = (s: number, who: string) => { if (live.shot) return; if (!live.up && !kick && g.id === "basketball" && s > 0.35) add(Math.max(0, s - 0.45), { phase: "jump", who }); add(s, { phase: "contact", who, to: live.aim!, peak: g.peak }); shot = s; live.shot = true; live.by = who; live.up = false; live.has = undefined; };
  // a shot that belongs to a jump waits for what is said in the air: it leaves the hands just before the ball gets there
  const later = (d: D) => S.told.deeds.some((x) => x.at.s > d.at.s && x.who === p.ball && S.C.at(x.at).scene > S.i) && S.t.scenes.slice(S.i + 1).some((sc, k) => !sc.narrated && sc.speaker && one(sc.speaker) === live.has && S.i + 1 + k < p.to);
  /** (what comes of it is told in the next picture: the ball leaves late in this one, and is on its way over the cut) */ const flies = !deeds.some((d) => d.who === p.ball || !S.isOne(d.who) && BALL.test(words(d.who))) && S.told.deeds.some((d) => S.C.at(d.at).scene === S.i + 1 && (d.who === p.ball || !S.isOne(d.who) && BALL.test(words(d.who))));
  for (const d of deeds) {
    const s0 = Math.max(0.05, Math.min(sec - 0.1, S.at(d.at))), s = flies && !later(d) && /^(?:shoot|kick|throw)$/.test(d.do) && !isP(one(d.to)) && sec - s0 < 2 && sec - s0 > 0.45 ? sec - 0.45 : s0, who = one(d.who), to = one(d.to), how = words(`${d.how ?? ""} ${d.to ?? ""}`);
    if (d.who === p.ball || !isP(who) && BALL.test(words(d.who)) && !S.isOne(d.who)) {
      const to1 = one(d.to); if (isP(to1) && p.side.get(to1) === "a") continue; const inside = d.end?.rel === "in" || /\b(?:in|into|through|down)\b/.test(how) || S.told.lies[p.ball!]?.some((l) => l.v.rel === "in" && Math.abs(S.at(l.a) - S.at(d.at)) < 0.1), falls = /^(?:drop|fall|go|jump|come|leave|slip)$/.test(d.do) && !/round|around/.test(how), res = drops(d) && (POST.test(how) || RIM.test(how) || d.do === "bump") ? undefined : (POST.test(how) || d.do === "bump" || /bounces? (?:off|out|away)/.test(how)) && !inside ? "post" : WIDE.test(how) && !/\b(?:into|in|through) the (?:net|hoop|goal|basket|bucket)\b/.test(how) ? "wide" : inside || falls ? "goal" : undefined;
      if (live.has && !live.done) shoot(Math.max(0.05, Math.min(s, 0.45), s - 0.85), live.has); if (end !== undefined || live.done) continue;
      if (!res && /hoop|basket/.test(g.uprights[0]?.what ?? "") && (drops(d) || RIM.test(`${how} ${d.do}`))) { rim ??= was.rim ? 0 : Math.max(shot === undefined ? 0 : s, (shot ?? 0) + 0.65); live.rim = true; continue; } if (res) { end = Math.min(sec - 0.25, Math.max(s, rim !== undefined ? rim + 0.8 : (shot ?? -1) + 0.65)); add(end, { phase: "result", who: live.by ?? star, result: res }); live.done = res; } continue;
    }
    if (!isP(who)) continue;
    if (/^(?:catch|take)$/.test(d.do) && live.shot && !live.done && p.side.get(who) === "b") { end = Math.max(s, (shot ?? -1) + 0.55); /* (kept hold of, or only pushed away) */ const has = d.do === "catch" && (S.told.holds.some((h) => BALL.test(words(h.v.thing)) && S.who(h.v.who)[0] === who) || /hands?/.test(d.part ?? "")); live.done = has ? "caught" : "saved"; add(end, { phase: "result", who, result: live.done }); continue; }
    if (/^(?:throw|kick|shoot|give|hit)$/.test(d.do) && (d.with && BALL.test(words(d.with)) || d.to && (BALL.test(words(d.to)) || d.to === p.goal) || d.do === "shoot" || !d.with && !d.to)) {
      if (live.shot && who !== live.by && (live.done || d.do !== "give")) {
        // another one tries: what came of the first is over, and the ball is with the next
        if (!live.done) add(Math.max((shot ?? 0) + 0.6, s - 1.4), { phase: "result", who: live.by ?? star, result: "post" }); add(Math.max((shot ?? 0) + 0.8, s - 0.9), { phase: "ready", who }); live.shot = false; live.done = undefined; live.has = who; end = rim = shot = undefined;
      }
      if (live.shot) continue; const mate = isP(to) && to !== who && p.side.get(to) === p.side.get(who) ? to : gets(d); if (mate) { const to = mate; live.has = to; add(s, { phase: "contact", who, to, peak: kick ? 0.1 : 0.35 }); add(s + 0.6, { phase: "take", who: to }); continue; }
      if (later(d)) { live.up = true; continue; } shoot(s, who); continue;
    }
    if (d.do === "jump" && who === live.has) { if (!live.up) { add(Math.max(0, s - 0.1), { phase: "jump", who }); live.up = true; } continue; }
    // on the way: past somebody, round somebody, or only nearer to the goal
    if (/^(?:dribble|run|go|turn|follow|other|jump|push)$/.test(d.do) && who === live.has && !live.up && !live.shot) {
      const spin = d.do === "turn" || /spin|whirl|pirouette|twist/.test(d.how ?? ""), foe = isP(to) && p.side.get(to) === "b" ? live.at[to] : undefined; if (!foe && !/^(?:dribble|run|go|follow)$/.test(d.do)) continue; const s0 = Math.max(ran, s - 0.35);
      if (foe) { const q = p.passed.indexOf(to!) % 2 ? -1 : 1, k = g.id === "football" ? 1.3 : 1, past: XZ = [foe[0] + q * 0.66 * k, foe[1]], on: XZ = [foe[0] + q * 0.5 * k, Math.max(spot[1] + 0.1, foe[1] - 0.52 * step)]; go(who, s0, past, 0.62); go(who, s0 + 0.62, on, 0.5, spin); ran = s0 + 1.15; /* (whoever is passed reaches for the ball, too late) */ add(s0 + 0.15, { phase: "move", who: to!, to: [r3(foe[0] + q * 0.12), 0, r3(foe[1] + 0.1)], dur: 0.4 }); const wide: XZ = [foe[0] - q * 1.05 * k, foe[1] + 0.05]; /* (and is left behind at the side, out of the way between her and us) */ go(to!, s0 + 0.6, wide, 0.7); }
      else { const at = live.at[who], /* (up to whoever is in the way, not through them) */ wall = Math.max(-99, ...[...p.side].filter(([w, q]) => q === "b" && p.role.get(w) !== "keeper" && live.at[w] && live.at[w][1] < at[1] && Math.abs(live.at[w][0] - at[0]) < 0.7).map(([w]) => live.at[w][1] + 0.62)), z = Math.min(at[1], Math.max(spot[1], wall, at[1] - 1.5 * step)), left = Math.max(0.7, Math.min(1.6, sec - s0 - 0.1)); go(who, s0, [at[0] * 0.4, z], left); ran = s0 + left; }
    }
  }
  if (live.has && !live.up && air(live.has) && !deeds.some((d) => d.do === "jump")) { add(0, { phase: "jump", who: live.has, result: "up" }); live.up = true; }
  // (it is on the ring in the next picture: it gets there in this one)
  if (shot !== undefined && rim === undefined && end === undefined && sec - shot > 0.8 && /hoop|basket/.test(g.uprights[0]?.what ?? "") && S.told.deeds.some((d) => d.at.s > 0 && S.C.at(d.at).scene === S.i + 1 && !S.isOne(d.who) && BALL.test(words(d.who)) && d.end?.rel !== "in" && (d.do === "bump" && drops(d) || RIM.test(words(`${d.how ?? ""} ${d.do}`))))) { rim = shot + 0.65; live.rim = true; }
  if (rim !== undefined) add(rim, { phase: "rim", who: star }); if (live.shot && shot === undefined && rim === undefined) { if (was.done) add(0, { phase: "after", result: was.done }); else add(0, { phase: "travel", who: star, to: live.aim!, peak: g.peak }); }
  // the shot is taken from where shots are taken from: the last steps go there
  const up = play.find((x) => x.phase === "jump" || x.phase === "contact" && x.who === star), at = live.at[star]; if (up && up.t > 0.05 && Math.hypot(at[0] - spot[0], at[1] - spot[1]) > 0.15 && ran < up.t * sec - 0.25) { /* (at once after the last one, so that they stand there when they jump) */ const s0 = ran > 0 ? ran : Math.max(0, up.t * sec - 0.9); go(star, s0, spot, Math.min(0.55, up.t * sec - s0 - 0.03)); }
  if (!play.length) add(0, { phase: "ready", who: live.has ?? star, ...(live.has && live.has !== star && !low ? { to: star } : {}) }); live.n = was.n + 1;
  return ends(S, p, live, play, held, [...held.keys()].map((w) => ({ role: `${w === (was.has ?? live.has ?? star) && w !== star ? "mate" : p.role.get(w)}:${w}`, side: p.side.get(w), at: start[w] ?? [1.8, by], /* (whoever says something with the ball in the air says it to us, the goal behind them) */ faces: w === star ? (was.up && !S.t.scenes[S.i].narrated && one(S.t.scenes[S.i].speaker ?? undefined) === w && shot === undefined ? "camera" : "goal") : "ball", ...(p.role.get(w) === "keeper" ? { keeps: "line" as const } : {}) })));
}

/** The ball is dead: whoever goes on to something that is no part of the game (runs to somebody, hugs, weeps) is the stage's again from that word on. Whoever stands far out in the field stays there until the next picture. */
function letGo(S: Scene, p: Plan, live: Live, deeds: D[], play: Play1[], held: Map<string, number>): Map<string, number> {
  if (!live.done) return held; const over = play.find((x) => x.phase === "result"), t0 = over ? over.t * S.sec + 0.4 : 0;
  for (const w of held.keys()) {
    const at = live.at[w], far = !!at && Math.abs(at[1]) > 4; if (over && far && p.g.goal !== "past") continue;
    const next = deeds.find((d) => S.who(d.who).includes(w) && S.at(d.at) >= t0 - 0.6 && /* (whoever has won a race cheers where they are) */ (p.g.goal !== "first" || /^(?:go|come|run|leave|climb|hug|sit|lie|kneel|take|give)$/.test(d.do) && !wins(d)) && !/^(?:kick|throw|shoot|catch|dribble|hold)$/.test(d.do) && !(d.do === "hit" && (!d.to || !S.isOne(d.to)))); if (!next) continue;
    const s = Math.max(t0, S.at(next.at), 0.05); if (s > S.sec - 0.4) continue; held.set(w, s); /* (from the far end of the pitch they are here when the picture turns to them) */ if (far) live.at[w] = [0.75, 1]; play.push({ phase: "free", t: S.T(s), who: w, via: p.g.via });
  }
  return held;
}
/** what the game itself draws in this shot (its ball, bats, rackets; gloves belong on hands and are never held): nobody else may put it into a hand or on the ground */
export const gameDraws = (shot: Pick<Shot, "world">, thing: string): boolean => !!shot.world?.arena?.posts?.length && (TOOLS.test(words(thing)) || !!shot.world.arena.ball && BALL.test(words(thing)));

/** over a net: every stroke of the story is on its word and by its own player; in between the two play on, there and back, and the last one is not reached */
function across(S: Scene, p: Plan, was: Live, deeds: D[]): Now {
  const { g } = p, sec = S.sec, star = p.star!, foe = [...p.role].find(([, r]) => r === "keeper")?.[0], arena = netIn(S, g, { striker: star, ...(foe ? { keeper: foe } : {}) }), live: Live = { ...was, at: { ...was.at }, n: was.n + 1 }, play: Play1[] = [], roleOf = (w: string) => (w === star ? "striker" : "keeper"), other = (r: string) => (r === "striker" ? "keeper" : "striker");
  const told = deeds.filter((d) => /^(?:hit|throw|kick|shoot)$/.test(d.do) && S.who(d.who).some((w) => w === star || w === foe)).map((d) => ({ s: Math.min(sec - 0.2, Math.max(0.3, S.at(d.at))), by: roleOf(S.who(d.who)[0]) })), late = S.told.deeds.some((d) => S.C.at(d.at).scene > S.i && /^(?:hit|throw|kick|shoot)$/.test(d.do) && S.who(d.who).some((w) => w === star || w === foe));
  const touch = (s: number, by: string) => { play.push({ phase: live.shot ? "contact" : "serve", t: S.T(s), who: by, to: other(by), via: g.via, peak: g.peak }); live.shot = true; live.has = by; }; let from = was.shot && !was.done ? 0 : undefined, last = was.has;
  if (was.shot && !was.done && last && told[0]?.s > 0.4) play.push({ phase: "travel", t: 0, who: last, to: other(last), via: g.via, peak: g.peak });
  for (const h of told) { if (live.done) break; if (from !== undefined && last) { const odd = last !== h.by, gap = h.s - from; let n = Math.max(1, Math.round(gap / 1.05)); if (n % 2 !== (odd ? 1 : 0)) n += n > 1 ? -1 : 1; if (n > 0 && gap / n > 0.45) for (let k = 1; k < n; k++) touch(from + (gap * k) / n, k % 2 ? other(last) : last); } touch(h.s, h.by); from = h.s; last = h.by; }
  // (whoever is meant to get the last one does not: it comes down in the corner behind them)
  if (told.length && !late && !live.done) { const e = play[play.length - 1], far = arena.posts.find((q) => q.role.startsWith(other(last!)))?.at ?? [0, 0], net = arena.uprights[0]?.at[1] ?? 0, z = far[1] + (far[1] > net ? 0.4 : -0.4); e.to = [r3(-Math.sign(far[0] || 1) * g.area[0] * 0.36), 0.03, r3(z)]; const s = Math.min(sec - 0.1, e.t * sec + 1); play.push({ phase: "result", t: S.T(s), who: last, via: g.via, result: "point" }); live.done = "point"; }
  if (!play.length) play.push(was.done ? { phase: "after", t: 0, via: g.via, result: was.done } : { phase: "ready", t: 0, who: "striker", via: g.via });
  for (const x of arena.posts) { const w = x.role.split(":")[1]; if (w) live.at[w] = x.at; } return { arena: { ...arena, posts: tall(S, arena.posts) }, play: play.sort((a, b) => a.t - b.t).slice(0, 40), held: letGo(S, p, live, deeds, play, new Map([star, ...(foe ? [foe] : [])].map((w) => [w, 1e9]))), end: live };
}

/** who is first: a hand on the wall, the breast on the tape, or it is said */
const wins = (d: D): boolean => d.do === "touch" && (!d.to || /wall|edge|line|tape|rope|post/.test(words(d.to))) || /\bfirst\b|\bwins?\b|\bfinish/.test(d.how ?? "") || d.do !== "look" && d.do !== "point" && /finish|tape/.test(words(d.to ?? ""));
/** a race: they wait at the start, go on the word, and one of them is first on its word */
function race(S: Scene, p: Plan, was: Live, deeds: D[]): Now {
  const left = was.left ?? [], cast = Object.fromEntries([...p.role].filter(([w]) => !left.includes(w)).map(([w, r]) => [r, w])), a0 = arenaOf(p.g, cast, { n: Math.max(4, p.role.size) }), live: Live = { ...was, at: { ...was.at }, n: was.n + 1 }, men = new Set([...p.role.keys()].filter((w) => !left.includes(w))), go = live.shot ? undefined : deeds.find((d) => S.who(d.who).some((w) => men.has(w)) && /^(?:run|swim|jump|go)$/.test(d.do)), end = live.done ? undefined : deeds.find((d) => wins(d) && S.who(d.who)[0] === p.star), s0 = go ? Math.max(0.1, S.at(go.at)) : 0;
  const play: Play1[] = live.done ? [{ phase: "after", t: 0, via: "body", result: live.done }] : [live.shot ? { phase: "travel", t: 0, who: "r1", via: "body" } : { phase: "serve", t: go ? S.T(s0) : 1, who: "r1", via: "body" }]; if (go) live.shot = true;
  if (end && live.shot) { play.push({ phase: "result", t: S.T(Math.min(S.sec - 0.2, Math.max(s0 + 2, S.at(end.at)))), who: "r1", via: "body", result: "first" }); live.done = "first"; }
  const held = new Map([...men].map((w) => [w, 1e9])); for (const x of a0.posts) { const w = x.role.split(":")[1]; if (w) live.at[w] = [x.at[0], -1.2]; } letGo(S, p, live, deeds, play, held); live.left = [...left, ...play.flatMap((x) => (x.phase === "free" && x.who ? [x.who] : []))]; return { arena: { ...a0, posts: tall(S, a0.posts) }, play: play.sort((x, y) => x.t - y.t), held, end: live };
}
/** a stroke and an answer: over a net, past a wicket, a raid, a race. The game's own clock, bent so that each blow is on its word */
function rally(S: Scene, p: Plan, was: Live, deeds: D[]): Now {
  const { g } = p, sec = S.sec, cast = Object.fromEntries([...p.role].map(([w, r]) => [r, w])), arena0 = arenaOf(g, cast, { from: g.from }), live: Live = { ...was, at: { ...was.at }, n: was.n + 1 }, men = new Set(p.role.keys()), named = arena0.posts.map((x) => x.role.split(":")[1]).filter((w): w is string => !!w), hitS = deeds.filter((d) => (/^(?:hit|kick|throw|shoot|touch|run|push)$/.test(d.do) || swings(d)) && S.who(d.who).some((w) => men.has(w)));
  const star = p.star!, isStar = (d: D) => S.who(d.who).includes(star), blow = hitS.find((d) => isStar(d) && (g.goal === "touch" ? d.do === "touch" : g.goal !== "past" || d.do !== "run")), bowl = hitS.find((d) => !isStar(d) && /^(?:throw|shoot|kick)$/.test(d.do)), ball = deeds.filter((d) => d.who === p.ball), catcher = deeds.find((d) => d.do === "catch" && !isStar(d) && S.who(d.who).some((w) => men.has(w)));
  const said = (l: D[]) => words(l.map((d) => (d.who === p.ball ? `${d.how ?? ""} ${d.to ?? ""} ${d.end?.of ?? ""}` : /* (where the batter stands says nothing about the ball) */ `${d.how ?? ""} ${d.to ?? ""}`)).join(" ")), how = said([...ball, ...(blow ? [blow] : [])]), /* the stroke misses, and the next picture tells that the wicket falls: the ball is on its way over the cut */ past = !!blow && !live.shot && !ball.length && g.goal === "past" && /stump|wicket|bowled/.test(said(S.told.deeds.filter((d) => d.who === p.ball && S.C.at(d.at).scene === S.i + 1))), lies = words((S.told.lies[p.ball ?? ""] ?? []).filter((l) => S.at(l.b) > 0).map((l) => l.v.of).join(" ")), back = g.goal === "touch" && (!!blow || !!live.shot) ? (deeds.some((d) => !isStar(d) && /^(?:pull|hold|catch)$/.test(d.do) && !!d.to && S.isOne(d.to) && S.who(d.to)[0] === star) ? "caught" : deeds.some((d) => isStar(d) && /^(?:run|go|turn|jump)$/.test(d.do) && (!blow || d.n > blow.n)) ? "touch" : undefined) : undefined, res = live.done || /* (where the ball will lie at the end of the reel decides nothing before anybody has played it) */ g.goal === "past" && !blow && !bowl && !live.shot && !ball.length && !catcher ? undefined : g.goal === "touch" ? back : catcher ? "caught" : g.goal === "past" ? (/stump|wicket|bowled/.test(how) ? "bowled" : /six|sky|stand|gallery|crowd|roof|road|street|over|out of|far/.test(`${how} ${lies}`) || ball.some((d) => /^(?:leave|go)$/.test(d.do) || d.end?.pose === "gone") ? "six" : /four|boundary|rope|fence|hedge/.test(how) ? "four" : undefined) : ball.length || g.goal === "over" && deeds.some((d) => stroke(d) && !S.told.deeds.some((x) => x.n > d.n && stroke(x))) || deeds.some((d) => /win|score|point/.test(d.how ?? "")) ? (WIDE.test(how) || /\bout\b/.test(how) ? "out" : g.goal === "first" ? "first" : "point") : undefined;
  let play: Play1[]; const lo = live.shot ? 2 : 0, hi = res ? 3 : blow ? 1 : 0; if (live.done) play = [{ phase: "after", t: 0, via: g.via, result: live.done }]; else if (past) { play = [{ phase: "ready", t: 0, who: "striker", via: g.via }, { phase: "serve", t: S.T(Math.max(0.1, sec - 1.05)), who: "bowler", to: "striker", via: "hand" }, /* (he swings on the word, and the cut falls as the bat goes past the ball) */ { phase: "contact", t: S.T(sec - 0.14), who: "striker", to: [0.02, 0.45, 1.24], via: g.via, result: "miss" }]; live.shot = true; live.miss = true; }
  else if (live.miss && res === "bowled") { const s = Math.min(sec - 0.3, Math.max(0.4, S.at(ball[0]?.at ?? deeds[0].at) + 0.25)); play = [{ phase: "contact", t: 0, who: "striker", to: [0.02, 0.45, 1.24], via: g.via, result: "miss" }, { phase: "result", t: S.T(s), who: "bowler", via: "hand", result: "bowled" }]; live.done = res; } else if (!blow && bowl && !live.shot) play = [{ phase: "serve", t: S.T(Math.max(S.at(bowl.at), sec - 0.85)), who: "bowler", to: "striker", via: "hand" }]; else if (!blow && !res) play = [{ phase: "ready", t: 0, who: "striker", via: g.via }];
  else { play = playOf(g, arena0, lo, Math.max(1, hi), res, Math.max(1.6, sec), 1); const hit = play.find((x) => x.phase === "contact"), at = blow ? Math.max(0.5, S.at(blow.at)) / sec : undefined, T = play.map((x) => x.t); if (g.goal !== "first") {
      // (the ball is on its way for nine tenths of a second, whatever the bowler's word is; what comes of the stroke is on its own word)
      const end = play.find((x) => x.phase === "result"), told = ball.map((d) => S.at(d.at)).filter((x) => x > 0).at(-1), serve = play.find((x) => x.phase === "serve"), u = at ?? (hit ? hit.t : told !== undefined ? told / sec : end?.t), by = hit ? (u ?? hit.t) - hit.t : (u ?? end?.t ?? 0) - (end?.t ?? 0);
      play = play.map((x, k) => ({ ...x, t: Math.max(0, Math.min(0.97, T[k] + by)) })); if (serve && u !== undefined && (hit || res === "bowled")) { const i = play.findIndex((x) => x.phase === "serve"); play[i] = { ...play[i], t: Math.max(0, u - 0.9 / sec) }; }
      if (hit && end) { const i = play.findIndex((x) => x.phase === "result"), t0 = play.find((x) => x.phase === "contact")!.t; play[i] = { ...play[i], t: Math.min(0.97, Math.max(t0 + 0.7 / sec, told !== undefined ? told / sec : 0, play[i].t)) }; }
      // (bowled is a stroke that found nothing: the bat goes past the ball first)
      if (blow && res === "bowled" && g.via === "bat" && !hit) { const k = play.findIndex((x) => x.phase === "result"); if (k >= 0) play.splice(k, 0, { phase: "contact", t: Math.max(0, play[k].t - 0.16 / sec), who: "striker", to: [0.02, 0.45, 1.24], via: g.via, result: "miss" }); }
      // (whoever the story names catches it, on its word; an unnamed fielder only when nobody is named)
      const by1 = res === "caught" && catcher ? p.role.get(S.who(catcher.who)[0]) : undefined; if (by1) { const c = play.find((x) => x.phase === "contact"), s = Math.min(0.97 * sec, S.at(catcher!.at)); play = play.map((x) => (x.phase === "contact" ? { ...x, to: by1 } : x.phase === "result" ? { ...x, who: by1, t: S.T(Math.max(s, (c ? c.t * sec : 0) + 0.9)) } : x)); }
    } live.shot = !!blow || live.shot; if (res) live.done = res; }
  const held = new Map(named.map((w) => [w, 1e9])); for (const x of arena0.posts) { const w = x.role.split(":")[1]; if (w) live.at[w] = x.at; } letGo(S, p, live, deeds, play, held); return { arena: { ...arena0, posts: tall(S, arena0.posts) }, play: play.sort((a, b) => a.t - b.t), held, end: live };
}

/** out of the way of a blow, whatever the record calls it */
const dodges = (d: D) => d.do === "bend" || /^(?:other|go|jump|turn)$/.test(d.do) && /\bduck|dodg|evade|steps? (?:to the side|aside|back)|leans? (?:back|away|aside)|sidestep/.test(d.how ?? "");
/** Two who fight: at arm's length with their guard up, a step in with the blow, and what it does to the other. They stand where the stage has them. */
function fight(S: Scene, p: Plan, deeds: D[]) {
  const men = [...p.role.keys()].filter((w) => { const m = S.mem.men.get(w); return m && m.loc.kind === "floor"; }), struck = (d: D) => S.told.deeds.some((b) => BLOW.test(b.do) && !!b.to && S.isOne(b.to) && b.n < d.n && S.who(b.to)[0] === S.who(d.who)[0]), /* (one step to the side right after a blow is out of its way) */ aways = (d: D) => /^(?:go|jump|turn)$/.test(d.do) && S.told.deeds.some((b) => b.n === d.n - 1 && BLOW.test(b.do) && !!b.to && S.who(b.to)[0] === S.who(d.who)[0] && b.at.s === d.at.s), dodging = (d: D) => (dodges(d) && struck(d)) || aways(d), mine = deeds.filter((d) => S.who(d.who).some((w) => men.includes(w)) && (BLOW.test(d.do) && !!d.to && S.isOne(d.to) || dodging(d) || d.do === "push" && S.isOne(d.to))), blows = mine.filter((d) => BLOW.test(d.do)); if (men.length < 2 || !mine.length || S.i < p.from || S.i > p.to) { /* (the ring is there between the rounds too) */ if (p.g.uprights.length) NOW.set(S, "field"); return; }
  const sec = S.sec, play: Play1[] = [], held = new Map<string, number>(), at: Record<string, XZ> = {}, add = (s: number, x: Omit<Play1, "t" | "via"> & { via?: Play1["via"]; dur?: number }) => { const { dur, ...y } = x; play.push({ t: S.T(Math.max(0, s)), via: "hand", ...y, ...(dur !== undefined ? { d: Math.min(1, dur / sec) } : {}) }); };
  const REACH = 1.25, floor = men.map((w) => S.mem.men.get(w)!), mid = floor.reduce((a, m) => a + m.loc.x, 0) / men.length, order = [...floor].sort((a, b) => a.loc.x - b.loc.x), c = Math.max(-0.5, Math.min(0.5, mid)); order.forEach((m, k) => { at[m.who] = [r3(c + (k - (order.length - 1) / 2) * REACH), 1.17]; });
  const start = { ...at }, done = new Map<string, number>(), down = new Map<string, number>(), falls = (w: string) => Object.entries(S.told.is).filter(([id]) => S.who(id).includes(w)).flatMap(([, l]) => l).filter((x) => /^(?:lie|sit|kneel|stand)$/.test(x.v.pose)).map((x) => ({ s: S.at(x.a), pose: x.v.pose }));
  for (const d of mine) {
    const who = S.who(d.who)[0], to = d.to ? S.who(d.to)[0] : undefined, dodge = BLOW.test(d.do) ? mine.find((x) => dodging(x) && S.who(x.who)[0] === to && S.at(x.at) > S.at(d.at) - 0.7 && S.at(x.at) < S.at(d.at) + 2.6 && !blows.some((b) => b !== d && S.at(b.at) > S.at(d.at) && S.at(b.at) < S.at(x.at))) : undefined, s = Math.max(0.35, Math.min(sec - 0.3, S.at((dodge ?? d).at) + (dodge ? 0.05 : 0))); done.set(who, Math.max(done.get(who) ?? 0, s + 0.65));
    if (dodging(d)) { if (aways(d)) { const foe0 = men.find((w) => w !== who)!, x = at[who][0] + Math.sign(at[who][0] - at[foe0][0] || 1) * 0.4; add(Math.max(0, s - 0.12), { phase: "move", who, to: [r3(x), 0, 1.45], dur: 0.3 }); at[who] = [r3(x), 1.45]; done.set(who, s + 0.5); continue; } add(s, { phase: "duck", who, dur: 0.55 }); const foe = men.find((w) => w !== who)!; if (!blows.some((b) => S.who(b.who)[0] === foe && S.at(b.at) > S.at(d.at) - 2.6 && S.at(b.at) < S.at(d.at) + 0.9)) { add(s + 0.05, { phase: "contact", who: foe, to: who, result: "miss", part: "head" }); done.set(foe, Math.max(done.get(foe) ?? 0, s + 0.7)); } continue; }
    if (!to || !men.includes(to)) continue; const gap = at[to][0] - at[who][0]; if (Math.abs(gap) > REACH + 0.25) { const x = at[to][0] - Math.sign(gap) * REACH; add(Math.max(0, s - 0.9), { phase: "move", who, to: [r3(x), 0, 1.17], dur: 0.6 }); at[who] = [x, 1.17]; }
    const part = (d as { at?: unknown; how?: string }).how ?? "", miss = !!dodge || /miss|swing.*air|over (?:him|her|them)/.test(part);
    add(s, { phase: "contact", who, to, via: d.do === "kick" ? "foot" : "hand", part: /belly|stomach|body|rib/.test(part) ? "belly" : /leg|knee|shin/.test(part) ? "leg" : d.do === "push" || /chest/.test(part) ? "chest" : d.do === "kick" ? "belly" : "head", ...(miss ? { result: "miss" } : /block|parr/.test(part) ? { result: "block" } : {}) }); done.set(to, Math.max(done.get(to) ?? 0, s + 0.65));
    if (!miss) { const x = falls(to).find((q) => q.pose !== "stand" && q.s >= s - 0.15 && q.s < s + 5 && !blows.some((b) => S.at(b.at) > s + 0.1 && S.at(b.at) < q.s)); if (x) { const f = Math.max(s + 0.12, x.s); add(f, { phase: "fall", who: to, to: who, result: x.pose, dur: 0.6 }); down.set(to, f); const up = falls(to).find((q) => q.pose === "stand" && q.s > f + 0.8); if (up) add(up.s, { phase: "rise", who: to, dur: 0.9 }); done.set(to, 1e9); } }
  }
  // whoever goes on to something else is the stage's again, once their part is over; whoever is down stays down
  for (const w of men) { const next = deeds.find((d) => S.who(d.who).includes(w) && !mine.includes(d) && S.at(d.at) > (done.get(w) ?? 0) - 0.3), /* (until then the guard stays up: nobody lets the arms hang in a ring) */ free = down.has(w) ? 1e9 : next ? Math.max(done.get(w) ?? 0, 0.1, S.at(next.at) - 0.35) : 1e9; held.set(w, free); if (free < sec) add(free, { phase: "free", who: w }); const m = S.mem.men.get(w)!, x = at[w][0], k0 = S.keys[w]?.find((q) => q.t === 0); m.loc = { kind: "floor", x, at: S.floor(x, false) }; if (k0) k0.at = m.loc.at; }
  NOW.set(S, ends(S, p, { at, n: 0 }, play, held, men.map((w) => ({ role: `${p.role.get(w) === "back" ? `back${men.indexOf(w)}` : p.role.get(w)}:${w}`, side: p.side.get(w), at: start[w], faces: "ball" }))));
}

/** Games from the record. Stages one deed of a game; false: it is not one of these. */
export function contestAct(S: Scene, who: string, d: D, s: number): boolean {
  const n = NOW.get(S); if (!n || n === "field") return false; const p = planOf(S); if (d.who === p?.ball || p?.ball && !S.isOne(d.who) && BALL.test(words(d.who))) { S.rungs[d.n] = "a"; return true; }
  const free = n.held.get(who); if (free === undefined || s >= free - 0.05) return false; S.rungs[d.n] = "a"; return true;
}

// ───────────── what they wear for it ─────────────
const topOf = (S: Scene, w: string) => (S.t.characters ?? []).find((c) => c.id === w)?.recipe?.garments.find((g) => g.slot === "top")?.color;
/** who wears what in this place while they are here: gloves on fists, a helmet and pads for the batter, the shirts of two sides apart */
function kitsOf(S: Scene, p: Plan): Map<string, string> {
  const out = new Map<string, string>(), id = p.g.id, team = p.g.goal === "into" && id !== "unknown" || /^(?:volleyball|kabaddi)$/.test(id), shod = /^(?:running|football|hockey|handball|basketball|volleyball|tennis|badminton|table_tennis|cricket|baseball)$/.test(id), sides = (s: "a" | "b") => [...p.side].filter(([, q]) => q === s).map(([w]) => w);
  const ours = (p.star && topOf(S, p.star)) || sides("a").map((w) => topOf(S, w)).find(Boolean), had = sides("b").map((w) => topOf(S, w)).find(Boolean), theirs = ours ? (had && apart(had, ours) > 130 ? had : against(ours)) : had; let k = 0;
  for (const [w, side] of p.side) { const role = p.role.get(w), row = id === "boxing" ? "boxing" : id === "swimming" ? "swimmer" : id === "cricket" && role === "striker" ? "batter" : p.g.goal === "into" && role === "keeper" && /^(?:football|hockey|handball)$/.test(id) ? "gloves" : shod ? "shoes" : team ? "none" : ""; if (!row) continue;
    const shirt = team ? (side === "a" ? ours : theirs) : undefined; out.set(w, kitWord(row, row === "boxing" || row === "swimmer" ? ["#c8382c", "#2f5fb8", "#3a8f5c"][k++ % 3] : row === "batter" ? "#23395d" : row === "gloves" ? "#f0b429" : "", shirt && shirt !== topOf(S, w) ? shirt : "")); }
  return out;
}
const KITS = new WeakMap<Told, Set<string>>();
/** on from the first frame here, off again in any other place */
function kitKeys(S: Scene, p: Plan | null): NonNullable<Shot["wears"]> {
  const on = p ? kitsOf(S, p) : new Map<string, string>(), dressed = KITS.get(S.told) ?? new Set<string>(); KITS.set(S.told, dressed); const out = [...on].filter(([w]) => S.keys[w]).map(([who, thing]) => ({ t: 0, who, kind: "kit", on: true, thing }));
  for (const w of on.keys()) dressed.add(w); return [...out, ...[...dressed].filter((w) => !on.has(w) && S.keys[w]).map((who) => ({ t: 0, who, kind: "kit", on: false }))];
}

/** Last of all: what the game holds is taken off the stage, and the field with its goal is there in every picture of the place. */
/** The first two who are at it have the board between them, face to face: low when they sit on the ground, a table when they stand */
function over(S: Scene, shot: Shot, board: string): Partial<Shot> {
  const roams = (w: string) => S.told.deeds.some((d) => S.C.at(d.at).scene === S.i && /^(?:go|run|jump|leave|enter|dance|fall)$/.test(d.do) && S.who(d.who).includes(w)), isAt = (k: ActorKey | undefined) => /^@/.test(k?.at ?? ""), two = S.o.rec.cast.filter((c) => isAt((shot.actors ?? {})[c.id]?.[0]) && !roams(c.id) && S.told.is[c.id]?.some((q) => atBoard(q.v, S.place) && S.at(q.a) < S.sec)).slice(0, 2).map((c) => c.id), actors = { ...shot.actors };
  two.forEach((w, i) => { const x = i ? 0.8 : -0.8, own = actors[w]; actors[w] = own.map((k) => ({ ...k, ...(isAt(k) ? { at: S.floor(x, /:g$/.test(k.at!)) } : {}), ...(k.face !== undefined ? { face: x < 0 ? 1 : -1 } : {}) })) as ActorKey[]; });
  const sit = two.some((w) => actors[w].some((k) => /:g$/.test(k.at ?? ""))), lays = shot.lays?.filter((l) => !BOARD.test(words(l.thing)) && !BOARDS.test(words(l.thing))), world = { ...(shot as { world?: WorldBlock }).world, arena: { area: [3, 3], lines: [], uprights: [{ what: `board:${board}`, at: [0, 1.17], h: sit ? 0.34 : 0.78, w: sit ? 0.74 : 0.86 }], sides: [], posts: [], goal: "none" } as Arena }; return { actors, ...(lays ? { lays } : {}), world } as Partial<Shot>;
}
export function contestEnd(S: Scene, shot: Shot): Partial<Shot> {
  const board = NOW.get(S) || planOf(S) ? undefined : boardAt(S.told, S.o.rec, S.place); if (board) return over(S, shot, board);
  const n = NOW.get(S), p = planOf(S), kit = kitKeys(S, p), wears: Partial<Shot> = kit.length ? { wears: [...kit, ...(shot.wears ?? [])] } : {}; if (!n || !p) return wears; const world = { ...(shot as { world?: WorldBlock }).world }, field = fieldOf(S, p), ball = p.ball ? S.drawn(p.ball) ?? p.ball : undefined;
  /** what the game stands there itself does not lie about as well */
  const twin = (id: string) => PIECES[p.g.id]?.test(words(id)) ?? false;
  /** the ball, the bat, the gloves are the game's own */
  const mine = (id: unknown) => typeof id === "string" && (id === ball || !!ball && BALL.test(words(id)) || TOOLS.test(words(id))), noBall = <T extends { hold?: unknown }>(k: T): T => { if (!mine(k.hold)) return k; const { hold: _h, ...rest } = k; void _h; return rest as T; }, live = (S.mem as Mem).game;
  const crowd = (f: NonNullable<WorldBlock["formations"]>[number]) => { const z = Math.min(0, ...field.uprights.map((u) => u.at[1])); return p.g.goal === "down" ? { ...f, area: (p.g.uprights.length ? (inside(S) ? [-3.4, -2.95, 3.4, -1.75] : [-4.6, -4.4, 4.6, -2.2]) : inside(S) ? f.area : [-4.2, -4.6, 4.2, -2.2]) as [number, number, number, number] } : inside(S) ? f : { ...f, area: [-6, r3(z - 7), 6, r3(z - 3)] as [number, number, number, number] }; };
  if (world.formations) world.formations = world.formations.map(crowd);
  /* (the pool is the game's own: no sea stands in the picture as well) */ if (p.g.id === "swimming") { delete world.medium; delete world.place; delete world.surfaces; world.supports = world.supports?.filter((q) => q.by !== "medium"); }
  /* (bails and pins fly, nothing blows up: no smoke and no dark sky over a match) */ const bang = p.g.goal !== "down" && !!p.ball && !!world.forces?.some((f) => f.kind === "burst") && world.forces.every((f) => f.kind === "burst"); if (bang) { delete world.forces; Object.assign(wears, { weather: undefined, weatherIntensity: undefined }); }
  /* (a rickshaw nobody sits in does not wait on the pitch while they play) */ const idle = world.assemblies?.filter((m) => !world.supports?.some((q) => q.who === m.id && (q.path?.length ?? 0) > 1) && !world.supports?.some((q) => q.who !== m.id && String(q.on).startsWith(m.id))) ?? []; if (n !== "field" && p.g.goal !== "down" && idle.length) { world.assemblies = world.assemblies!.filter((m) => !idle.includes(m)); world.supports = world.supports?.filter((q) => !idle.some((m) => m.id === q.who)); }
  if (n === "field") { const over = live?.done, /* (whoever caught it has it in the hand: it does not lie on the field as well) */ kept = over === "caught"; return { ...wears, world: { ...world, arena: { ...field, /* (the wicket at our end stands before whoever comes on to it afterwards) */ uprights: field.uprights.filter((u) => !(over && u.what === "stumps" && u.at[1] > 0.9)), ...(over && !kept ? {} : { ball: undefined }) }, ...(over ? { play: [{ phase: "after", t: 0, via: p.g.via, result: over }] } : {}) }, actors: Object.fromEntries(Object.entries(shot.actors ?? {}).map(([w, l]) => [w, kept ? l : l.map(noBall)])), ...(shot.lays ? { lays: shot.lays.filter((l) => l.thing !== ball && !twin(l.thing) && l.thing !== (p.goal ? S.drawn(p.goal) ?? p.goal : undefined)) } : {}) } as Partial<Shot>; }
  const free = (w: string | undefined, t: number) => { const f = w === undefined ? undefined : n.held.get(w); return f === undefined || t >= S.T(f) - 1e-4 && f < S.sec; };
  const actors = Object.fromEntries(Object.entries(shot.actors ?? {}).map(([w, l]) => { const f = n.held.get(w); if (f === undefined) return [w, l.map(noBall)]; const keys = l.map(noBall), first = keys[0], m = S.mem.men.get(w); const own: ActorKey[] = [{ t: 0, hold: null, at: f < S.sec ? first.at : m?.loc.kind === "floor" ? m.loc.at : first.at, pose: "stand", face: first.face ?? 1, ...(first.mood ? { mood: first.mood } : {}) } as ActorKey]; for (const k of keys.slice(1)) if (free(w, k.t)) own.push(k); else if (k.mood) own.push({ t: k.t, mood: k.mood } as ActorKey); return [w, own]; }));
  const steps = shot.steps?.filter((s) => free(s.who, s.t)), acts = shot.actions?.filter((a) => !mine(a.thing) && free(a.who, a.t)), goal = p.goal ? S.drawn(p.goal) ?? p.goal : undefined, lays = shot.lays?.filter((l) => !mine(l.thing) && !twin(l.thing) && l.thing !== goal), sups = world.supports?.filter((q) => free(q.who, q.t)); if (world.supports) world.supports = sups;
  return { ...wears, actors, steps: steps ?? [], actions: acts ?? [], lays: lays ?? [], binds: shot.binds?.filter((b) => free(String(b.on).split(".")[0], b.t)) ?? [], world: { ...world, arena: n.arena, play: n.play } } as Partial<Shot>;
}
