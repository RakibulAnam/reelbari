import { arenaOf, GAMES, type Game } from "../world/arena";
import { hash32 } from "../stage/seed";
import type { Arena, Play1 } from "../world/types";

/**
 * WORDS -> ONE CONTEST, TOLD ONCE. A script says a penalty over three or four scenes: he lines up, he shoots, it is in,
 * they celebrate. That is one contest with one strike and one goal, so each shot gets only the moments that are its own: what an
 * earlier shot has shown is never played again, unless the words ask for it (a replay, a second goal).
 *
 * A game with a name is a row of numbers (world/arena.ts GAMES). A game nobody knows is read from its own words into the same
 * numbers: what flies, what it has to go into, over or past, how high that is, how many play. An outcome the script does not
 * tell is not made up: the ball is then on its way when the picture ends.
 */
export type ContestScene = { /** what is seen, then what is said */ words: string; /** seconds, as planned */ dur: number };
export type ContestName = { id: string; name: string };
export type ContestShot = { arena: Arena; play: Play1[]; /** the number of the contest, and what this shot shows of it */ contest: number; shows: [number, number]; game: string; cast: Record<string, string> };
const B = (s: string) => new RegExp(s.normalize("NFC"), "iu");
const NAMED: [string, RegExp][] = [
  ["table_tennis", B("table ?tennis|ping ?pong|টেবিল টেনিস")], ["football", B("\\bfootball|\\bsoccer|\\bpenalty (?:kick|spot|area|box|shoot)|\\bfree ?kick|\\bcorner kick|goal ?keeper|goal ?posts?\\b|ফুটবল|পেনাল্টি|গোল ?কিপার|গোল ?রক্ষক|গোল ?পোস্ট|ফ্রি ?কিক")],
  ["cricket", B("\\bcricket(?! chirp)\\b|\\bwickets?\\b|\\bbatsman|\\bbatter\\b|\\bbowler\\b|\\bhits? (?:a|the ball for) (?:six|four)\\b|ক্রিকেট|উইকেট|ব্যাটসম্যান|ব্যাটার|বোলার|ছক্কা")], ["basketball", B("\\bbasket ?ball|\\bslam dunk|\\bfree throw|বাস্কেট ?বল")],
  ["volleyball", B("\\bvolley ?ball|ভলিবল")], ["badminton", B("\\bbadminton|\\bshuttle ?cock|ব্যাডমিন্টন")], ["tennis", B("\\btennis|টেনিস")], ["handball", B("\\bhandball|হ্যান্ডবল")], ["hockey", B("\\b(?:field )?hockey|হকি")], ["baseball", B("\\bbaseball|\\bsoftball|\\bhome run|বেসবল")],
  ["kabaddi", B("\\bkabaddi|\\bha-?du-?du|কাবাডি|হাডুডু|হা-ডু-ডু")], ["boxing", B("\\bboxing|\\bboxers?\\b|\\bknock ?out punch|বক্সিং|বক্সার")], ["wrestling", B("\\bwrestl\\w+|কুস্তি|মল্লযুদ্ধ")],
  ["swimming", B("\\bswimming (?:race|contest|final|competition)|\\bswim(?:ming)? (?:meet|gala)|সাঁতার\\S* (?:প্রতিযোগিতা|দৌড়|ফাইনাল)")], ["running", B("\\b(?:foot|running|sprint|relay|100[- ]?met(?:er|re)) ?race|\\bsprint(?:ers?)? final|\\b(?:run|win|wins|lose|loses|finish|start of) (?:the |a )?(?:\\w+ )?race\\b|\\bfinish(?:ing)? line|দৌড় ?প্রতিযোগিতা|দৌড়ের প্রতিযোগিতা|ফিনিশ(?:িং)? লাইন")],
];
const NUMBER: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, thirty: 30, এক: 1, দুই: 2, তিন: 3, চার: 4, পাঁচ: 5, ছয়: 6, সাত: 7, আট: 8, নয়: 9, দশ: 10 };
const NUM = `(\\d+(?:\\.\\d+)?|${Object.keys(NUMBER).map((k) => k.normalize("NFC")).join("|")})`, digits = (s: string) => s.normalize("NFC").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
const valued = (s?: string): number | undefined => (s === undefined ? undefined : NUMBER[s.toLowerCase()] ?? Object.entries(NUMBER).find(([k]) => k.normalize("NFC") === s)?.[1] ?? (Number.isFinite(Number(s)) ? Number(s) : undefined));
const METRES = "[- ]?(?:m|met(?:er|re)s?|মিটার)";

/** what flies, by its word: radius m, bounce, drag */
const FLYERS: [RegExp, { what: string; r: number; bounce: number; drag: number }][] = [
  [B("frisbee|flying disc|\\bdisc\\b|ফ্রিসবি|চাকতি"), { what: "disc", r: 0.13, bounce: 0.1, drag: 0.9 }], [B("coconuts?|নারকেল|নারিকেল"), { what: "coconut", r: 0.1, bounce: 0.25, drag: 0.2 }], [B("\\bstones?\\b|pebbles?|ঢিল|পাথর"), { what: "stone", r: 0.05, bounce: 0.2, drag: 0.1 }],
  [B("\\bpuck\\b"), { what: "puck", r: 0.04, bounce: 0.05, drag: 0.2 }], [B("\\bmarbles?\\b|মার্বেল"), { what: "marble", r: 0.012, bounce: 0.4, drag: 0.2 }], [B("\\barrows?\\b|\\bdarts?\\b|তীর"), { what: "arrow", r: 0.02, bounce: 0, drag: 0.1 }], [B("rings? (?:over|onto|at)|\\bquoits?\\b|রিং ছুঁড়"), { what: "ring", r: 0.1, bounce: 0.1, drag: 0.3 }],
  [B("\\bball\\b|বল(?:টা|টি|কে)?(?![ঀ-৿])"), { what: "ball", r: 0.1, bounce: 0.6, drag: 0.3 }],
];
/**
 * A game that has no name we know, from its shape. "A game where you kick a coconut through a hoop four metres up, three a side"
 * gives into / hoop 4 m / coconut / foot / two sides of three. Null: the words describe no game.
 */
export function gameFromShape(text: string): Game | null {
  const t = digits(text), plays = B("\\bgames?\\b|\\bplay(?:s|ed|ing|ers?)?\\b|\\bmatch\\b|\\bteams?\\b|\\bcontest|\\bcompet\\w+|\\btournament|\\bpoints?\\b|\\ba side\\b|খেল|দল|প্রতিযোগিতা|ম্যাচ|পয়েন্ট").test(t); if (!plays) return null;
  const fly = FLYERS.find(([r]) => r.test(t))?.[1], via: Play1["via"] = B("\\bkick|\\bwith (?:the|their|his|her) (?:foot|feet)|লাথি|পায়ে").test(t) ? "foot" : B("\\bwith (?:a|their|the|his|her|long|wooden|two)? ?(?:\\w+ )?(?:sticks?|bats?|clubs?|paddles?|mallets?|brooms?)|লাঠি দিয়ে|ব্যাট দিয়ে").test(t) ? "bat" : B("\\bracket|র‍?্যাকেট").test(t) ? "racket" : B("\\bhead(?:s|ing)? the ball|with (?:the|their) heads?|মাথা দিয়ে").test(t) ? "head" : "hand";
  const tall = valued(new RegExp(`${NUM}${METRES}(?: |-)?(?:up|high|tall|above|off the ground|উঁচু|ওপরে|উপরে)`, "iu").exec(t)?.[1] ?? new RegExp(`(?:height of|as high as) ${NUM}${METRES}`, "iu").exec(t)?.[1]), far = valued(new RegExp(`${NUM}${METRES}(?: |-)?(?:away|off\\b|from the|distance|দূরে|দূর থেকে)`, "iu").exec(t)?.[1]);
  const a = new RegExp(`${NUM}(?:${METRES})? (?:by|x|×|বাই) ${NUM}${METRES}`, "iu").exec(t), each = valued(new RegExp(`${NUM} (?:players? )?(?:a side|on each side|per side|in each team|per team|জন করে)`, "iu").exec(t)?.[1]) ?? 3, area: [number, number] = a ? [Math.min(valued(a[1])!, valued(a[2])!), Math.max(valued(a[1])!, valued(a[2])!)] : [Math.max(8, each * 3), Math.max(14, each * 5)];
  const row = (goal: Game["goal"], uprights: Game["uprights"], from: number, more: Partial<Game> = {}): Game => ({ id: "unknown", area, goal, via, uprights, lines: [{ d: "rect", at: [-area[0] / 2, 0, area[0] / 2, area[1]] }, { d: "line", at: [-area[0] / 2, area[1] / 2, area[0] / 2, area[1] / 2] }], from: Math.min(far ?? from, area[1] * 0.9), speed: 8, peak: 0.6, ...(fly ? { ball: fly } : {}), ...more });
  const ring = Array.from({ length: Math.min(4, Math.max(0, each - 1)) }, (_, i): [string, "a" | "b", number, number] => [i % 2 ? "mate" : "back", i % 2 ? "a" : "b", (i % 2 ? -1 : 1) * (1.8 + 0.7 * i), -1.2 - 0.9 * i]);
  if (B("\\b(?:first|race|fastest) (?:to|across|over|one)\\b|\\brac(?:e|es|ing)\\b|\\bfinish(?:ing)? line|দৌড় ?প্রতি|আগে পৌঁছ").test(t) && !fly) return row("first", [{ what: "tape", at: [0, 0], h: 1.1, w: 6 }], 0, { lines: [{ d: "lane", at: [-Math.max(2, each) * 0.8, 0, Math.max(2, each) * 0.8, area[1] * 2], n: Math.max(2, each) }], via: "body", speed: 6 });
  if (fly && B("\\b(?:knock|hit|topple|bring)\\w* (?:down |over )?(?:the |a |all )?(?:\\w+ )?(?:stack|tower|pile|pins?|cans|bottles|skittles|target)|\\bat (?:the|a) (?:\\w+ )?target|(?:স্তূপ|চাড়া|বোতল|লক্ষ্য)\\S* (?:ফেল|ভাঙ|লাগ)").test(t)) return row("into", [{ what: B("target").test(t) ? "target" : "stack", at: [0, 0], h: tall ?? 0.7, w: 0.6 }], 5, { via, others: ring, speed: 9, peak: 0.3 });
  if (fly && B("\\bover (?:the |a )?(?:\\w+ ){0,2}(?:net|rope|line|wall|fence|bar)\\b|(?:জাল|দড়ি|নেট)\\S* (?:ওপর|উপর)").test(t)) return row("over", [{ what: "net", at: [0, area[1] / 2], h: tall ?? 1.5, w: area[0] }], Math.min(3.4, area[1] * 0.28), { speed: 7, peak: 0.9 });
  const mouth = B("\\b(?:through|into|in|inside) (?:the |a |an |their |its )?(?:\\w+ ){0,3}(hoop|ring|basket|bucket|pot|hole|goal|gate|net|tyre|tire|window|circle|posts?)\\b").exec(t)?.[1] ?? (B("(?:রিং|চাকা|হুপ)\\S* (?:ভিতর|ভেতর|মধ্য)").test(t) ? "hoop" : B("ঝুড়ি|বালতি|হাঁড়ি|গর্ত").exec(t) ? (B("গর্ত").test(t) ? "hole" : "basket") : undefined);
  if (fly && mouth) { const m = mouth.toLowerCase(), hung = /hoop|ring|tyre|tire|circle|window|net/.test(m), low = /hole/.test(m), gate = /goal|gate|post/.test(m); return row("into", [{ what: low ? "hole" : gate ? "goal" : hung ? "hoop" : "basket", at: [0, hung ? 0.6 : 0], h: tall ?? (low ? 0.02 : gate ? 1.8 : hung ? 2.6 : 0.6), w: gate ? 2.6 : hung ? 0.7 : 0.55 }], low ? 4 : 5, { others: ring, peak: hung ? 0.9 : low ? 0.4 : 0.4, speed: 7, ...(gate ? { keeper: "keeper" } : {}) }); }
  if (!fly && B("\\b(?:touch|tag|catch)(?:es|ing)? (?:the |an? |all )?(?:\\w+ )?(?:others?|opponents?|players?|rivals?|defenders?|enemy)|\\bgame of (?:tag|chase)|ছোঁয়|ছুঁয়ে").test(t)) return row("touch", [], 4, { via: "hand", run: 1.4, others: [...ring, ["back", "b", -1.4, -3.2], ["back", "b", 0.4, -3.8]] });
  if (!fly && B("\\b(?:push|pull|throw|shove|pin|drag)\\w* (?:\\w+ ){0,3}(?:out of|down|over the line|to the ground)|\\btug of war|\\bstick fight(?:ing)? (?:game|contest)|দড়ি টানাটানি|লাঠি ?খেলা|বলী ?খেলা").test(t)) return row("down", [], area[1] / 2, { via: "body", lines: [{ d: "circle", at: [0, area[1] / 2, Math.min(4, area[0] / 2)] }] });
  return null;
}
/** a game by its name alone */
export const namedGame = (text: string): Game | null => { const t = text.normalize("NFC"), row = NAMED.find(([, r]) => r.test(t)); return row ? GAMES[row[0]] : null; };
/** the game some words are about: by its name, or else by its shape */
export function gameIn(text: string): Game | null { const t = text.normalize("NFC"); for (const [id, r] of NAMED) if (r.test(t)) return GAMES[id]; return gameFromShape(t); }

// ───────────── the moments of a contest, in the words of a scene ─────────────
const READY = 0, STRIKE = 1, TRAVEL = 2, RESULT = 3, AFTER = 4;
const SAID: [number, RegExp][] = [
  [READY, B("\\blin(?:es?|ed|ing) up\\b|\\b(?:holds?|bounces?|dribbles?|picks? up) the (?:\\w+ )?(?:ball|bat|shuttle\\w*|disc|coconut)\\b|\\bguards? (?:the|his|her)\\b|\\bgets? ready|\\b(?:places?|puts?|sets?) (?:the|a|his|her) \\w*ball\\b|\\bstands? (?:over|behind) the ball|\\bdeep breath|\\btakes? (?:his|her|their|guard|position|the mark)|\\bsteps? (?:up|back)\\b|\\bwaits? for the|\\bon your marks|\\bat the start|\\bface(?:s|d)? (?:each other|the (?:keeper|bowler))|\\bcrouch|প্রস্তুত|তৈরি হয়|দাঁড়ায়|বল বসায়|দম নেয়")],
  [STRIKE, B("\\bkick(?:s|ed|ing)?\\b(?! ?off)|\\bshoots?\\b|\\bstrik(?:es|ing)\\b|\\bhits? (?:it|the|a|his|her)|\\bsmash(?:es)?|\\bthrows?\\b|\\btoss(?:es)?\\b|\\bserves?\\b|\\bbowls?\\b(?! of)|\\bswings?\\b|\\bbats?\\b (?:it|the)|\\braids?\\b|\\btouch(?:es)? (?:a|an|one|two|the|him|her)|\\btags?\\b|\\bpunch(?:es)?\\b|\\bjab|\\bheads? (?:it|the ball)|\\bspikes?\\b|\\bsprints?\\b|\\btakes? (?:the|his|her|a) (?:shot|penalty|kick|free)|\\bgrabs?\\b|\\bthe race (?:starts|begins)|\\brac(?:e|es|ing) (?:off|down|to)|কিক|শট|লাথি মারে|মারে|ছোঁড়ে|ছুঁড়ে|বল করে|সার্ভ|স্ম্যাশ|দৌড় শুরু|ঘুষি|রেইড|ছুঁয়ে")],
  [TRAVEL, B("\\bthe \\w*(?:ball|shuttle\\w*|disc|coconut|stone) (?:flies|sails|curls|spins|soars|rises|rolls|goes|bends|dips|floats)|\\bin (?:the )?(?:air|flight)\\b|\\btowards? the (?:goal|hoop|basket|net)|বল(?:টা|টি)? (?:উড়ে|ভেসে|ঘুরে|ছুটে)")],
  [RESULT, B("\\bscor(?:es|ed)\\b|\\binto (?:the )?(?:\\w+ ){0,3}net\\b|\\bback of the net|\\b(?:it'?s|it is|what) a goal|\\bgoal!|\\bsav(?:es|ed) (?:it|the|his|her)|\\bgreat save|\\bblocks? (?:it|the)|\\bmiss(?:es|ed)\\b|\\bwide\\b|\\bover the bar|\\bhits? the (?:post|bar|crossbar)|\\b(?:is|he'?s|she'?s) out\\b|\\bbowled\\b|\\bfor (?:a )?(?:six|four)\\b|\\ba (?:huge |big |massive )?six\\b|\\bcaught\\b|\\bcatch(?:es)? (?:it|the ball)|\\bstumps? (?:fly|flies|shatter)|\\bthrough the (?:hoop|ring|net)|\\bgoes in\\b|\\bdrops in\\b|\\bwins?\\b|\\bwon\\b|\\bcross(?:es)? the (?:finish(?:ing)? )?line|\\bfalls? (?:down|to the (?:mat|canvas|ground|floor))|\\bknock(?:s|ed) (?:\\w+ )?(?:out|down)|\\blands? (?:in|out)|\\bescapes?\\b|\\btackled?\\b|\\btopples?|গোল(?! ?(?:কিপার|রক্ষক|পোস্ট))|সেভ|বাঁচিয়ে দেয়|মিস|আউট|ছক্কা|চার রান|বোল্ড|ক্যাচ|জিতে|জিতল|জয়ী|পড়ে যায়|জালে")],
  [AFTER, B("\\bcelebrat\\w+|\\bcheers?\\b|\\bcheering|\\bhugs?\\b|\\blift(?:s|ed)? (?:him|her|the (?:cup|trophy))|\\btrophy|\\bmedal|\\bgoes wild|\\broars?\\b|\\bsinks? to|\\bhead in (?:his|her)|\\bteam ?mates (?:run|jump|pile)|উল্লাস|উদযাপন|জড়িয়ে ধর|ট্রফি|কাঁধে তুলে")],
];
const AGAIN = B("\\breplay|\\bin slow motion|\\bonce more we see|রিপ্লে|স্লো মোশন"), ANOTHER = B("\\bagain\\b|\\banother\\b|\\bsecond\\b|\\bnext (?:ball|shot|penalty|kick|point|raid|round)|\\bthird\\b|\\bnow it is\\b|\\bthis time\\b|আবার|আরেক|দ্বিতীয়|পরের");
/** what came of it, the plain defeat before the plain win: "the keeper saves his shot at goal" is no goal */
const OUTCOME: [string, RegExp][] = [
  ["saved", B("\\bsav(?:es|ed)\\b|\\bgreat save|\\bblocks?\\b|সেভ|বাঁচিয়ে দেয়|আটকে দেয়|ঠেকিয়ে")], ["post", B("\\bhits? the (?:post|bar|crossbar|rim)|পোস্টে লাগ|বারে লাগ")], ["wide", B("\\bmiss(?:es|ed)?\\b|\\bwide\\b|\\bover the bar|মিস|বাইরে চলে")],
  ["bowled", B("\\bbowled\\b|\\bstumps? (?:fly|flies|shatter)|\\bhits the (?:stumps|wicket)|বোল্ড|স্টাম্প ভেঙে")], ["caught", B("\\bcaught\\b|\\bcatch(?:es)? (?:it|the ball)|\\btackled?\\b|ক্যাচ|ধরে ফেল")], ["six", B("\\bsix\\b|ছক্কা|ছয় মার")], ["four", B("\\bfour\\b|চার মার|চার রান")], ["down", B("\\bfalls? (?:down|to)|\\bknock(?:s|ed)|\\bpins?\\b|পড়ে যায়|নকআউট")],
  ["hit", B("\\btopples?|\\bknocks? (?:it|them|the)|\\bbullseye|\\bhits? the (?:target|stack|pins)")], ["goal", B("\\bscor(?:es|ed)\\b|\\bnet\\b|\\bgoal\\b|\\bthrough the|\\bgoes in\\b|\\bdrops in\\b|গোল|জালে")], ["win", B("\\bwins?\\b|\\bwon\\b|\\bcross(?:es)?\\b|\\bescapes?\\b|\\blands? in\\b|জিত|জয়ী")],
];
const IN_NET = B("\\b(?:into|in|through) (?:the )?(?:\\w+ ){0,5}(?:net|hoop|basket|goal)\\b|\\bdrops in\\b|\\bscor(?:es|ed)\\b|জালে|গোল হয়");
/** the outcome as this game calls it */
function outcomeOf(g: Game, words: string): string | undefined {
  let o = OUTCOME.find(([, r]) => r.test(words))?.[0]; if (!o) return undefined; if (o === "wide" && IN_NET.test(words)) o = "goal"; /* (the keeper is the one who missed) */ const won = /^(?:goal|win|hit|six|four|down)$/.test(o);
  if (g.goal === "into") return o === "saved" && !g.keeper ? "post" : o === "saved" || o === "post" || o === "wide" ? o : o === "caught" ? (g.keeper ? "saved" : "wide") : /stack|target/.test(g.uprights[0]?.what ?? "") ? "hit" : "goal";
  if (g.goal === "past") return /^(?:bowled|caught|six|four)$/.test(o) ? o : won ? "four" : "bowled"; if (g.goal === "over") return won ? "point" : "out"; if (g.goal === "touch") return won ? "touch" : "caught"; return g.goal === "down" ? "down" : "first";
}

// ───────────── who is who ─────────────
const nameRe = (n: string) => { const w = n.normalize("NFC").split(/\s+/).filter((x) => x.length > 1)[0] ?? n; return new RegExp(/[ঀ-৿]/.test(w) ? w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : `\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "giu"); };
const DOES_B = B("\\bkeeper\\b|\\bin goal\\b|\\bgoalie\\b|\\bsaves?\\b|\\bdives?\\b|\\bbowls?\\b|\\bbowler\\b|\\bbowling\\b|\\bcatch(?:es)?\\b|\\bdefend\\w*|\\bguards?\\b|গোল ?কিপার|গোল ?রক্ষক|সেভ|বল করে|বোলার|ঝাঁপ"), DOES_A = B(`${SAID[1][1].source}|\\bscor\\w+|\\bbatter|\\bbatsman|\\bstriker|\\bthe raider`);
/** who holds which post, from the clause their name stands in */
function castOf(g: Game, words: string, names: readonly ContestName[]): Record<string, string> {
  const here = names.map((n) => ({ n, at: words.search(nameRe(n.name)) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at).map((x) => x.n); if (!here.length) return {};
  if (g.goal === "first") return Object.fromEntries(here.slice(0, 5).map((n, i) => [`r${i + 1}`, n.id]));
  const points = new Map(here.map((n) => [n.id, 0])); for (const clause of words.split(/[.!?;,।\n]| and | but | while | এবং | কিন্তু | আর /u)) { const who = here.filter((n) => nameRe(n.name).test(clause)); if (who.length < 1) continue; const a = clause.search(DOES_A), b = clause.search(DOES_B); const first = who.sort((x, y) => clause.search(nameRe(x.name)) - clause.search(nameRe(y.name)))[0]; if (a >= 0 && (b < 0 || a <= b) && !(g.goal === "past" && b >= 0)) points.set(first.id, points.get(first.id)! + 2); else if (b >= 0) points.set(first.id, points.get(first.id)! - 3); }
  const order = [...here].sort((x, y) => points.get(y.id)! - points.get(x.id)!), low = order.at(-1)!, out: Record<string, string> = {}, two = g.goal === "past" ? "bowler" : g.goal === "touch" || (g.goal === "into" && !g.keeper && g.others?.some(([r]) => r === "back")) ? "back" : "keeper";
  if (points.get(order[0].id)! >= 0) out.striker = order[0].id; if (low !== order[0] ? points.get(low.id)! < 0 || g.goal === "down" || g.goal === "over" : points.get(low.id)! < 0) out[two] = low.id; const rest = order.filter((n) => !Object.values(out).includes(n.id)); if (rest[0] && g.others?.some(([r]) => r === "mate")) out.mate = rest[0].id; return out;
}

// ───────────── the moments as data ─────────────
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/** a contest's moments from `lo` to `hi` in one shot of `dur` seconds, times as shares of it */
export function playOf(g: Game, arena: Arena, lo: number, hi: number, result: string | undefined, dur: number, seed = 1): Play1[] {
  const D = g.goal === "over" ? 0 : g.from, side = seed % 2 ? 1 : -1, u = arena.uprights.find((q) => q.at[1] < 0.5 && /goal|hoop|basket|hole|stack|target/.test(q.what)), S = (sec: number) => r3(Math.max(0, Math.min(1, sec / dur))), out: Play1[] = [], win = /^(?:goal|win|point|touch|down|six|four|hit|first)$/.test(result ?? "");
  if (lo === AFTER) return [{ phase: "after", t: 0, via: g.via, ...(result ? { result } : {}) }];
  if (lo === READY) out.push({ phase: "ready", t: 0, who: "striker", via: g.via }); if (hi === READY) return out;
  const ends = hi >= RESULT && !!result, on = lo >= TRAVEL, z = u ? u.at[1] : -D;
  if (g.goal === "into") {
    const H = u?.h ?? 1, w2 = (u?.w ?? 1) / 2, goal = u?.what === "goal", wideX = side * (w2 + 0.8), to: [number, number, number] = !goal ? [result === "wide" ? 0.8 * side : result === "post" ? w2 : 0, H, z] : result === "wide" ? [wideX, H * 0.5, z - 0.6] : result === "post" ? [side * w2, H * 0.55, z] : result === "saved" ? [side * Math.min(1.35, w2 * 0.6), H * 0.42, z + 0.5] : [side * w2 * 0.68, H * 0.62, z];
    const F = Math.max(0.5, Math.hypot(to[0], to[2]) / g.speed), ts = on ? 0 : ends ? Math.min(Math.max(1.25, dur * 0.36), Math.max(0.4, dur - F - 0.8)) : Math.max(0.5, dur * 0.62);
    out.push({ phase: on ? "travel" : "contact", t: S(ts), who: "striker", to, via: g.via, peak: g.peak }); if (ends) out.push({ phase: "result", t: S(ts + (on ? F * 0.7 : F)), via: result === "saved" ? "hand" : g.via, who: result === "saved" && g.keeper ? "keeper" : "striker", result });
  } else if (g.goal === "past") {
    const F = 0.82, ts = on ? 0 : ends && result !== "caught" ? Math.min(Math.max(2.1, dur * 0.45), Math.max(1.2, dur - 1)) : Math.max(1.2, Math.min(2.1, dur * 0.5)), stumps = arena.uprights.find((q) => q.what === "stumps" && q.at[1] > 0), fielder = arena.posts.map((p) => p.role.split(":")).find(([r]) => /^fielder/.test(r));
    if (!on) out.push({ phase: "serve", t: S(ts - F), who: "bowler", to: result === "bowled" ? [0.02, 0.45, stumps?.at[1] ?? 1.2] : "striker", via: "hand" });
    if (result === "bowled") { if (on) out.push({ phase: "travel", t: 0, who: "bowler", to: [0.02, 0.45, stumps?.at[1] ?? 1.2], via: "hand" }); out.push({ phase: "result", t: S(on ? 0.5 : ts), who: "bowler", via: "hand", result }); return out; }
    const to: Play1["to"] = result === "six" ? [side * 9, 9, -44] : result === "caught" && fielder ? (fielder[1] ?? fielder[0]) : [side * 9, 0.04, -34]; out.push({ phase: on ? "travel" : "contact", t: S(ts), who: "striker", to, via: "bat", peak: result === "six" ? 5 : result === "caught" ? 6 : 1.2 });
    if (ends) out.push(result === "caught" && fielder ? { phase: "result", t: S(Math.min(dur - 0.5, ts + 1.3)), who: fielder[1] ?? fielder[0], via: "hand", result } : { phase: "result", t: S(Math.min(dur - 0.15, ts + 1.6)), who: "striker", via: "bat", result });
  } else if (g.goal === "over") {
    const near = arena.posts[0].at[1], farZ = arena.posts.find((p) => /^keeper/.test(p.role))?.at[1] ?? -10, F = Math.max(0.62, (near - farZ) / g.speed), last = ends ? dur - 0.9 : dur - 0.2, first = on ? 0 : lo === READY ? Math.min(1, dur * 0.25) : 0.45, a = win || !ends ? 0 : 1; let n = Math.max(1, Math.floor((last - first) / F)); if ((n - 1) % 2 !== a) n = Math.max(1, n - 1); if ((n - 1) % 2 !== a) n++;
    const step = Math.min(F * 1.15, (last - first) / n); for (let i = 0; i < n; i++) { const by = i % 2 ? "keeper" : "striker", end = i === n - 1 && ends; out.push({ phase: i || on ? "contact" : "serve", t: S(first + i * step), who: by, via: g.via, peak: end ? g.peak * 0.4 : g.peak, ...(end ? { to: [side * g.area[0] * 0.3, 0.03, by === "striker" ? farZ + 1.1 : near - 0.7] as [number, number, number] } : { to: by === "striker" ? "keeper" : "striker" }) }); }
    if (ends) out.push({ phase: "result", t: S(first + n * step), who: a ? "keeper" : "striker", via: g.via, result });
  } else if (g.goal === "touch") {
    const ts = on ? 0.05 : Math.min(Math.max(1.2, dur * 0.4), dur - 0.8), backs = arena.posts.map((p) => p.role.split(":")).filter(([r]) => /^back/.test(r)), q = backs[Math.floor(backs.length / 2)] ?? ["back"]; out.push({ phase: "contact", t: S(ts), who: "striker", to: q[1] ?? q[0], via: "hand" }); if (ends) out.push({ phase: "result", t: S(ts + 0.75), who: "striker", via: "hand", result });
  } else if (g.goal === "down") {
    const n = on ? 1 : Math.max(1, Math.min(4, Math.floor((dur - 1.4) / 0.85))), t0 = on ? 0.3 : lo === READY ? 1.1 : 0.6; for (let i = 0; i < n; i++) { const me = (n - 1 - i) % 2 === 0; out.push({ phase: "contact", t: S(t0 + i * 0.85), who: me ? "striker" : "keeper", to: me ? "keeper" : "striker", via: "hand" }); } if (ends) out.push({ phase: "result", t: S(t0 + (n - 1) * 0.85 + 0.03), who: "striker", to: "keeper", via: "hand", result });
  } else { if (lo === READY) out.push({ phase: "serve", t: S(Math.min(1.1, dur * 0.3)), who: "r1", via: "body" }); else out.push({ phase: "travel", t: 0, who: "r1", via: "body" }); if (ends) out.push({ phase: "result", t: S(Math.max(dur * 0.55, dur - 1.6)), who: "r1", via: "body", result: "first" }); }
  return out;
}

/** The contests of a reel, scene by scene; null where nothing of one is seen. The names are the cast's. Pure; never throws. */
export function tellContests(scenes: readonly ContestScene[], names: readonly ContestName[], o: { title?: string; seed?: number } = {}): (ContestShot | null)[] {
  const said = scenes.map((s) => (s.words ?? "").normalize("NFC")), whole = [o.title ?? "", ...said].join(" \n "), reel = gameIn(whole); if (!reel) return scenes.map(() => null);
  type Told = { game: Game; from: number[]; done: number; out?: string; cast: Record<string, string> }; const all: Told[] = [], plan: { c: number; lo: number; hi: number; again?: boolean }[] = []; let cur: Told | null = null;
  said.forEach((words, i) => {
    plan[i] = { c: -1, lo: 0, hi: 0 }; const mine = gameIn(words) ?? reel; let phases = SAID.filter(([, r]) => r.test(words)).map(([p]) => p); if (!phases.length) return;
    // a cheer or somebody who wins something is a contest only when one is on
    if (!cur && !phases.some((p) => p <= TRAVEL) && !phases.includes(RESULT)) return; if (phases.includes(RESULT) && !outcomeOf(mine, words)) phases = phases.filter((p) => p !== RESULT); if (!phases.length) return;
    const strikes = phases.includes(STRIKE), replay = AGAIN.test(words) && !!cur && cur.done >= STRIKE;
    if (!cur || cur.game.id !== mine.id || (!replay && cur.done >= RESULT && (strikes || phases.includes(READY)) && (ANOTHER.test(words) || phases.includes(READY)))) { cur = { game: mine, from: [], done: -1, cast: {} }; all.push(cur); }
    const lo0 = Math.min(...phases), hi0 = Math.max(...phases); let lo: number, hi: number;
    if (replay) { lo = STRIKE; hi = RESULT; } else if (cur.done >= RESULT) lo = hi = AFTER; else { lo = Math.max(cur.done + 1, Math.min(lo0, cur.done < STRIKE && hi0 >= TRAVEL ? STRIKE : lo0)); hi = Math.max(lo, hi0); if (hi === AFTER && lo < AFTER) hi = RESULT; }
    if (hi >= RESULT && !cur.out) cur.out = outcomeOf(mine, words); cur.from.push(i); if (!replay) cur.done = Math.max(cur.done, hi); cur.cast = { ...castOf(mine, words, names), ...cur.cast }; plan[i] = { c: all.indexOf(cur), lo, hi, ...(replay ? { again: true } : {}) };
  });
  // the cast of a contest is one, whoever's name falls in which of its scenes
  for (const c of all) { const words = c.from.map((i) => said[i]).join(" . "), cast = castOf(c.game, words, names); c.cast = Object.keys(cast).length ? cast : c.cast; if (c.game.goal === "down" && c.out && c.cast.keeper && c.cast.striker) { const n = names.find((q) => q.id === c.cast.striker); if (n && new RegExp(`${nameRe(n.name).source} (?:\\w+ )?falls`, "iu").test(words)) c.cast = { striker: c.cast.keeper, keeper: c.cast.striker }; } }
  const seed = (o.seed ?? 0) + (hash32(whole) % 97);
  return scenes.map((s, i) => { const p = plan[i], c = all[p.c]; if (!c) return null; const spot = B("penalty|পেনাল্টি").test(c.from.map((q) => said[q]).join(" ")), g = c.game.id === "football" && !spot ? { ...c.game, from: 13 } : c.game, arena = arenaOf(g, c.cast, { alone: spot, n: Math.max(4, Object.keys(c.cast).length) }); return { arena, play: playOf(g, arena, p.lo, p.hi, c.out, Math.max(1.5, s.dur || 5), seed + p.c), contest: p.c, shows: [p.lo, p.hi], game: g.id, cast: c.cast }; });
}
