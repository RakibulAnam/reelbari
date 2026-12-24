import { gameIn, tellContests, type ContestShot } from "../../remotion/sports/contest";
import type { SceneTimeline } from "../../remotion/schema";
import type { Shot, Staging } from "../../remotion/stage/types";
import { projectionOf } from "../../remotion/stage/styles/registry";
import type { Formation, WorldBlock } from "../../remotion/world/types";
import { secondsOf } from "./shots/facts";

/**
 * Games and crowds from the script into `shot.world` (new reels). A contest is told once a reel, so it is read from all scenes
 * together; a shot that shows one carries nothing of the older sport plans (a ball on a path, a bat in a hand, steps for a stand):
 * the game brings its own ball, tools, goal and players, and two balls in a picture are one too many.
 */
type AnyShot = Shot & { world?: WorldBlock; [k: string]: unknown };
const B = (s: string) => new RegExp(s.normalize("NFC"), "iu");
/** what is seen; the narrator only where a scene says nothing of that ("one kick decides it" is no kick), a character's words never */
const wordsOf = (t: SceneTimeline, i: number): string => { const s = t.scenes[i]; return (s?.shot?.trim() ? s.shot : s && (s.narrated || !s.speaker) ? s.voiceover ?? "" : "").normalize("NFC"); };
const told = new WeakMap<object, (ContestShot | null)[]>();
export function contestsOf(t: SceneTimeline): (ContestShot | null)[] {
  let c = told.get(t.scenes); if (c) return c;
  try { const sec = secondsOf(t); c = tellContests(t.scenes.map((_, i) => ({ words: wordsOf(t, i), dur: sec[i] ?? 5 })), (t.characters ?? []).map((x) => ({ id: x.id, name: x.name ?? x.id })), { title: `${t.title ?? ""} . ${t.scenes.map((s) => s.voiceover ?? "").join(" . ")}`, seed: 1 }); } catch { c = t.scenes.map(() => null); }
  told.set(t.scenes, c); return c;
}
const KIT = B("\\b(?:foot|basket|volley|hand|base|tennis|cricket|rugby)? ?-?ball|\\bbat\\b|cricketbat|\\bstumps?\\b|\\bwickets?\\b|\\bracket|\\bshuttle|\\bgoal ?posts?\\b|\\bhoop\\b|\\bpuck\\b|(?:^|\\s)(?:ফুটবল|বল|ব্যাট|স্টাম্প|উইকেট|র‍?্যাকেট)(?:\\s|$)");
/** what a game brings itself: a room keeps its clock and its bench, and has no second hoop */
const OWN = B("\\b(?:hoops?|back ?boards?|basket(?:ball)?s?|goals?|goal ?posts?|nets?|stumps?|wickets?|boxing ring|ping ?pong|table tennis)\\b|(?:^|\\s)(?:গোলপোস্ট|স্টাম্প|উইকেট|বাস্কেট)(?:\\s|$)");
const PLAN = ["combat", "paths", "curves", "subject", "surfaces", "steps", "binds", "lays", "contacts", "sport", "show", "screenKit", "overlay", "fx"] as const;

/** Writes the contests over a staging whose world blocks are made already. Pure: returns new shots. */
export function playContests(st: Staging, t: SceneTimeline): Staging {
  const all = contestsOf(t), kit = new Set((t.things ?? []).filter((x) => KIT.test(`${x.id.replace(/[-_]/g, " ")} ${x.what ?? ""}`)).map((x) => x.id)), people = new Set((t.characters ?? []).map((c) => c.id));
  // what stands about in a place (a tree, a bench) is not on the pitch, and a hall has no second hoop. The set itself is cleared, not a copy of it: another set is another place to every planner after this one, and the shot after the game would open on an empty room
  const sets = [...st.sets], done = new Map<number, number>(), pieceIs = (p: unknown): string => { const x = p as { id: string; kind?: string; thing?: string }; return `${x.id} ${x.kind ?? ""} ${x.thing ?? ""} ${(t.things ?? []).find((y) => y.id === (x.thing ?? x.id))?.what ?? ""}`.replace(/[-_]/g, " "); };
  const clear = (n: number): number => {
    const q = sets[n], was = done.get(n); if (was !== undefined) return was; if (!q?.pieces?.length) return n; const room = q.place === "room", left = room ? q.pieces.filter((p) => !OWN.test(pieceIs(p))) : [], gone = q.pieces.filter((p) => !left.includes(p)).map((p) => p.id);
    // (nor does anything stand in the middle, before the goal: it goes to the side where there is more room)
    const xs = left.map((p) => p.x ?? 50), pieces = left.map((p, k) => { const x = p.x ?? 50; if (x < 24 || x > 76) return p; const free = (at: number) => Math.min(99, ...xs.filter((_, m) => m !== k).map((v) => Math.abs(v - at))), to = free(88) >= free(12) ? 88 : 12; xs[k] = to; return { ...p, x: to }; });
    const { aim, ...rest } = q as typeof q & { aim?: string }, next = { ...rest, ...(aim && !gone.includes(aim) ? { aim } : {}), pieces } as typeof q;
    // a shot without a game may still need what goes (somebody leans on that tree): then the game has a set of its own
    const needed = st.shots.some((x, k) => !all[k] && (x.set ?? 0) === n && gone.some((id) => { const w = JSON.stringify([x.actors, x.actions, (x as AnyShot).steps, (x as AnyShot).events]); return w.includes(`"${id}"`) || w.includes(`"${id}.`); }));
    let to = n; if (needed) to = sets.push(next) - 1; else sets[n] = next; done.set(n, to); return to;
  };
  const deep = /^(?:lens|cards)$/.test(projectionOf(t.template));
  const shots = st.shots.map((s0, i) => {
    const c0 = all[i], c = c0 && deep && sets[s0.set ?? 0]?.place === "room" ? inHall(c0) : c0, s = { ...s0 } as AnyShot, words = wordsOf(t, i); if (s.world?.formations) s.world = { ...s.world, formations: s.world.formations.map((f) => crowdSays(f, words, t)) };
    if (!c || s.travel) return s as Shot;
    for (const k of PLAN) delete s[k];
    const cast = [...new Set(c.arena.posts.map((p) => p.role.split(":")[1]).filter((w): w is string => !!w && people.has(w)))], mine = new Set(cast);
    if (s.actions) s.actions = s.actions.filter((a) => { const x = a as unknown as Record<string, unknown>; return !mine.has(String(x.who ?? "")) && !Object.values(x).some((v) => typeof v === "string" && (kit.has(v) || mine.has(v))); });
    if (Array.isArray(s.props)) (s as { props?: unknown }).props = (s.props as { id?: string; thing?: string }[]).filter((p) => !kit.has(p.thing ?? "") && !kit.has(p.id ?? ""));
    // the cast of the game is in the picture, held by its posts; whatever it had in its hands stays outside the lines
    s.actors = Object.fromEntries([...Object.entries(s.actors ?? {}).filter(([w]) => !kit.has(w) && !mine.has(w)), ...cast.map((w) => { const had = s.actors?.[w]?.[0]; return [w, [{ t: 0, at: "center", pose: "stand", face: 1, mood: (had as { mood?: string } | undefined)?.mood ?? "neutral" }]]; })]) as Shot["actors"];
    // (people the old plan had put on steps it built for them sit in the stands of the game)
    const more = (s.crowds ?? []).filter((q) => (q as { kind?: string }).kind !== "vehicles").map((q): Formation => { const x = q as { id: string; pool?: string; kind: string; count: number }; return { id: x.id, of: x.pool || x.kind, n: x.count, shape: "tiers", area: [-7, -9, 7, -3], faces: "camera", does: [], vary: 2 }; }); delete s.crowds;
    if (!s.world?.formations && more.length) s.world = { ...(s.world ?? {}), formations: more.slice(0, 1) };
    s.set = clear(s.set ?? 0); delete s.setKeys;
    s.world = { ...(s.world ?? {}), arena: c.shows[0] >= 4 ? together(c.arena, cast) : c.arena, play: c.play, ...(s.world?.formations ? { formations: s.world.formations.map((f) => inStands(f, c)) } : {}) };
    if (s.world.supports) { const left = s.world.supports.filter((q) => !mine.has(q.who)); if (left.length) s.world.supports = left; else delete s.world.supports; }
    return s as Shot;
  });
  return { ...st, sets, shots };
}
/** a hall ends at its back wall, a good two metres behind the middle of the stage: a game played in it comes so far towards us that its goal or net stands before that wall */
function inHall(c: ContestShot): ContestShot {
  const a = c.arena, by = Math.min(8, Math.max(0, -1.9 - Math.min(...a.posts.map((p) => p.at[1]), ...a.uprights.map((u) => u.at[1])))); if (by < 0.05) return c; const z = (v: number) => +(v + by).toFixed(3);
  return { ...c, arena: { ...a, lines: a.lines.map((l) => ({ ...l, at: l.d === "circle" || l.d === "arc" ? [l.at[0], z(l.at[1]), ...l.at.slice(2)] : [l.at[0], z(l.at[1]), l.at[2], z(l.at[3])] })), uprights: a.uprights.map((u) => ({ ...u, at: [u.at[0], z(u.at[1])] as [number, number] })), posts: a.posts.map((p) => ({ ...p, at: [p.at[0], z(p.at[1])] as [number, number] })) }, play: c.play.map((p) => (Array.isArray(p.to) ? { ...p, to: [p.to[0], p.to[1], z(p.to[2])] as [number, number, number] } : p)) };
}
/** when it is over the two it was about stand together, however far apart their posts were: one can say something to the other */
function together(a: ContestShot["arena"], cast: string[]): ContestShot["arena"] {
  if (cast.length < 2) return a; const at = a.posts.find((p) => p.role.endsWith(`:${cast[0]}`))?.at ?? [0, 0]; let n = 0;
  return { ...a, posts: a.posts.map((p) => { const w = p.role.split(":")[1]; if (!w) return p; if (w === cast[0]) return { ...p, faces: `talk:${cast[1]}` }; n++; const { keeps: _k, zone: _z, ...rest } = p; void _k; void _z; return { ...rest, faces: `talk:${cast[0]}`, at: [at[0] + (n % 2 ? 1.25 : -1.25), at[1] - 0.25 - Math.floor(n / 2) * 0.8] as [number, number] }; }) };
}
/** who watches a game sits behind the far end of it, not on the pitch; they jump up where it is decided */
function inStands(f: Formation, c: ContestShot): Formation {
  const a = c.arena, half = Math.min(a.area[0] / 2, 12) + 1, z = [...a.posts.map((p) => p.at[1]), ...a.uprights.map((u) => u.at[1])], far = Math.min(...z, -4) - 4, end = c.play.find((p) => p.phase === "result");
  return { ...f, shape: "tiers", n: Math.max(f.n, 24), area: [-half, far - 6, half, far], faces: "camera", does: end && !f.does.some((d) => d.t > 0) ? [...f.does, { t: Math.min(0.98, end.t + 0.02), act: "cheer", from: a.uprights.length ? "goal" : "front" }] : f.does };
}

const SIDE: [string, RegExp][] = [["left", B("\\bfrom (?:the )?left|\\b(?:starts?|begins?) (?:on|at|in) the left|বাঁ ?দিক থেকে|বাম দিক থেকে")], ["right", B("\\bfrom (?:the )?right|\\b(?:starts?|begins?) (?:on|at|in) the right|ডান ?দিক থেকে")], ["back", B("\\bfrom (?:the )?(?:back|far end)|\\b(?:starts?|begins?) (?:at|in) the back|পেছন থেকে|পিছন থেকে")], ["front", B("\\bfrom (?:the )?front|\\b(?:starts?|begins?) (?:at|in) the front|সামনে থেকে")]];
const ODD = B("\\b(?:everyone|everybody|all(?: of them)?|the (?:whole )?(?:crowd|class|row|line))\\b[^.!?]{0,60}\\b(?:but|except(?: for)?) (?:one|a single|1)\\b|\\b(?:only )?one (?:\\w+ )?(?:man|woman|boy|girl|person|soldier|child|student|fan|of them)\\b[^.!?]{0,30}\\b(?:does not|doesn't|did not|stays?|sits?|stands? still|is still|refuses)|(?:শুধু|কেবল) একজন[^।!?]{0,40}(?:না|চুপ|বসে|দাঁড়িয়ে)|একজন (?:ছাড়া|বাদে)");
const GAP = "(?:(?:the )?(?:crowd|people|they) (?:parts?|opens?|makes? way|moves? aside)(?: for)?|(?:in|through|between|among) (?:the middle of )?the (?:crowd|people|heads|rows)(?: we see)?|ভিড়ের (?:মাঝে|মধ্যে|ভেতর)|(?:পথ|রাস্তা) (?:ছেড়ে|করে) দেয়)";
/** what the script says of a crowd beyond its number: where a wave starts, the one who does not join in, the face seen between them */
export function crowdSays(f: Formation, words: string, t: SceneTimeline): Formation {
  const out = { ...f }, from = SIDE.find(([, r]) => r.test(words))?.[0]; if (from && f.does.length) out.does = f.does.map((d) => ({ from, ...d }));
  if (!f.odd && ODD.test(words)) out.odd = [{ i: Math.floor(f.n * 0.4), act: /\bsits?\b|বসে/iu.test(ODD.exec(words)?.[0] ?? "") ? "sit" : "idle" }];
  if (!f.gap) { const near = (t.characters ?? []).find((c) => { const n = (c.name ?? "").normalize("NFC").split(/\s+/)[0]; return n.length > 1 && (B(`${n}[^.!?।]{0,50}${GAP}`).test(words) || B(`${GAP}[^.!?।]{0,50}${n}`).test(words)); }); if (near) out.gap = near.id; }
  return out;
}
/** "Rafi bats" is somebody at the wicket, not a swarm: true when the bats of the words are a game's */
export const batsOfGame = (words: string): boolean => !/\b(?:fruit|vampire|cave) bats\b|\bbats (?:fly|hang|flutter|swarm|pour|circle|come out)\b|বাদুড়/iu.test(words) && (/\bbats\b/i.test(words) && !!gameIn(words) || /\b(?:[A-Z][a-z]+|he|she|who|team|captain) bats\b/.test(words) || /\bbats (?:first|left|right|for|well|again|next)\b/i.test(words));
