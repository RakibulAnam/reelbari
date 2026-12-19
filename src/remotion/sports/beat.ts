import { emptyPatch } from "../combat/patch";
import { planCricket, type CricketKind } from "./cricket";
import { planFootball, type FootballKind } from "./football";
import { planBadminton, planBoatRace, planCarrom, planKiteFight, planRace } from "./games";
import { planKabaddi, type KabaddiOutcome } from "./kabaddi";
import { teamOf, type SportCtx, type SportPlan } from "./kit";

/**
 * A SPORTS BEAT IN WORDS ("raider tags two and escapes", "রান আউট!", "keeper dives, goal") → the sport and its beat,
 * with the cast filled in from the teams (team a attacks: the raider, the batter, the striker; team b defends: the
 * defenders, the bowler and fielders, the keeper). Bangla and English words; a cast id named in the words is the
 * one who does it. Lenient: words that name no sport give null, never an error.
 */

export const SPORTS = ["kabaddi", "cricket", "football", "boat_race", "kite", "carrom", "badminton", "race"] as const;
export type Sport = (typeof SPORTS)[number];

const HAS: [Sport, RegExp][] = [
  ["kabaddi", /kabaddi|kabadi|raid(er)?\b|কাবাডি|হাডুডু|ha-?du-?du|super tackle/i],
  ["cricket", /cricket|ক্রিকেট|\bsix\b|ছক্কা|\bfour\b|চার মার|boundary|wicket|উইকেট|bowl(ed|er|s)?\b|বোল্ড|run[ -]?out|রান আউট|\bbat(ter|sman)?\b|ব্যাট|umpire/i],
  ["football", /football|soccer|ফুটবল|\bgoal\b|গোল|keeper|গোলকিপার|dribbl|penalty|পেনাল্টি|striker/i],
  ["boat_race", /boat race|nouka ?baich|নৌকা ?বাইচ|বাইচ|regatta|rowing race/i],
  ["kite", /\bkites?\b|ghuri|ঘুড়ি|bho ?katta|ভো কাট্টা|shakrain|সাকরাইন/i],
  ["carrom", /carrom|carom|ক্যারাম|ক্যারম/i],
  ["badminton", /badminton|ব্যাডমিন্টন|shuttle|smash|স্ম্যাশ/i],
  ["race", /\brace\b|sprint|দৌড়|sports ?day|ক্রীড়া|on your marks|finish line/i],
];
const NUM: Record<string, number> = { one: 1, a: 1, single: 1, two: 2, both: 2, three: 3, "এক": 1, "একজন": 1, "দুই": 2, "দু": 2, "দুজন": 2, "দুজনকে": 2, "তিনজনকে": 3, "দুইজন": 2, "তিন": 3, "তিনজন": 3, "১": 1, "২": 2, "৩": 3 };
const numIn = (s: string, after: RegExp): number | undefined => {
  const m = after.exec(s);
  if (!m) return undefined;
  const w = (m[1] ?? "").toLowerCase();
  return NUM[w] ?? (Number.isFinite(Number(w)) ? Number(w) : undefined);
};

export type ReadBeat =
  | { sport: "kabaddi"; beat: Parameters<typeof planKabaddi>[0] }
  | { sport: "cricket"; beat: Parameters<typeof planCricket>[0] }
  | { sport: "football"; beat: Parameters<typeof planFootball>[0] }
  | { sport: "boat_race"; beat: Parameters<typeof planBoatRace>[0] }
  | { sport: "kite"; beat: Parameters<typeof planKiteFight>[0] }
  | { sport: "carrom"; beat: Parameters<typeof planCarrom>[0] }
  | { sport: "badminton"; beat: Parameters<typeof planBadminton>[0] }
  | { sport: "race"; beat: Parameters<typeof planRace>[0] };

/** the sport a line of words is about (or the one asked), and its beat with the cast filled in */
export function readSportBeat(words: string, ctx: SportCtx = {}, sport?: Sport): ReadBeat | null {
  try {
    const s = typeof words === "string" ? words.slice(0, 300) : "";
    const which = sport && (SPORTS as readonly string[]).includes(sport) ? sport : HAS.find(([, re]) => re.test(s))?.[0];
    if (!which) return null;
    const A = teamOf(ctx, "a").players, B = teamOf(ctx, "b").players;
    const all = [...A, ...B];
    // a cast id named in the words is the one who does it
    const named = all.filter((id) => new RegExp(`(^|[^\\w])${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\w]|$)`, "i").test(s));
    const lead = named[0] ?? A[0];
    const no = /\b(miss(es|ed)?|loses?|fails?|drops?|wide|empty)\b|মিস|ফসকে|হেরে/i;
    switch (which) {
      case "kabaddi": {
        const outcome: KabaddiOutcome = /super ?tackle|সুপার/i.test(s) ? "super_tackle" : /\b(caught|held|tackled|stopped|trapped)\b|ধর(া|ে|ল)|আটকে/i.test(s) ? "caught" : /bonus|বোনাস/i.test(s) ? "bonus" : /empty|খালি/i.test(s) ? "empty" : "escape";
        const tags = numIn(s, /(?:tags?|touch(?:es)?|ছুঁয়ে|ছোঁয়)\s+(\S+)/i) ?? numIn(s, /(\S+)\s*(?:জন|defenders?|players?)/i) ?? (outcome === "escape" ? 1 : 0);
        return { sport: which, beat: { raider: lead, defenders: B.filter((x) => x !== lead), tags, outcome, ...(/ankle/i.test(s) ? { hold: "ankle_hold" as const } : /chain/i.test(s) ? { hold: "chain_tackle" as const } : {}) } };
      }
      case "cricket": {
        const kind: CricketKind = /run[ -]?out|রান আউট/i.test(s) ? "run_out" : /\bsix\b|ছক্কা/i.test(s) ? "six" : /\bfour\b|boundary|চার/i.test(s) ? "four" : /catch|caught|ক্যাচ/i.test(s) ? "catch" : /bowled|বোল্ড|stumps? (fly|flew|go)/i.test(s) ? "bowled" : /\bwide\b|ওয়াইড/i.test(s) ? "wide" : "dot";
        return { sport: which, beat: { kind, batter: lead, runner: A[1] ?? lead, bowler: B[0], fielder: B[1] ?? B[0], umpire: ctx.official } as Parameters<typeof planCricket>[0] };
      }
      case "football": {
        const kind: FootballKind = /\bsave[sd]?\b|সেভ|keeper (catches|saves|stops)/i.test(s) ? "save" : /\bgoal\b|গোল|scores?/i.test(s) && !no.test(s) ? "goal" : no.test(s) || /off target|post|বাইরে/i.test(s) ? "miss" : /\bpass(es)?\b|পাস/i.test(s) ? "pass" : /tackle|ট্যাকল|foul|ফাউল/i.test(s) ? "tackle" : /shoot|shot|শট/i.test(s) ? "goal" : "dribble";
        return { sport: which, beat: { kind, player: lead, to: A.find((x) => x !== lead), defender: B[0], keeper: B[B.length - 1] } as Parameters<typeof planFootball>[0] };
      }
      case "boat_race": return { sport: which, beat: { boats: numIn(s, /(\S+)\s*(?:boats|নৌকা)/i) ?? 3, winner: 0 } };
      case "kite": return { sport: which, beat: { flyers: [lead, B[0] ?? A.find((x) => x !== lead) ?? ""].filter(Boolean), winner: no.test(s) ? (B[0] ?? lead) : lead } };
      case "carrom": return { sport: which, beat: { players: [lead, ...all.filter((x) => x !== lead)].slice(0, 2), shooter: lead, pocket: !no.test(s), queen: /queen|রানি|রাণী/i.test(s) } };
      case "badminton": return { sport: which, beat: { players: [lead, B[0] ?? A[1] ?? ""].filter(Boolean), winner: no.test(s) ? (B[0] ?? lead) : lead, smash: !/drop|lob|ড্রপ/i.test(s), rally: numIn(s, /rally of (\S+)/i) ?? 2 } };
      case "race": return { sport: which, beat: { runners: [lead, ...all.filter((x) => x !== lead)].slice(0, 4), winner: no.test(s) ? all.find((x) => x !== lead) : lead, photoFinish: /photo|ফটো|close finish|neck and neck/i.test(s) } };
    }
    return null;
  } catch {
    return null;
  }
}

/** Plans a sports beat from words or from a read beat. Unknown sport: an empty patch with a note. Never throws. */
export function planSport(input: string | ReadBeat, ctx: SportCtx = {}, sport?: Sport): SportPlan {
  const r = typeof input === "string" ? readSportBeat(input, ctx, sport) : input && typeof input === "object" && "sport" in input ? input : null;
  if (!r) return { ...emptyPatch(), notes: ["no sport could be read from those words"], sport: "none", kind: "none", events: [] };
  switch (r.sport) {
    case "kabaddi": return planKabaddi(r.beat, ctx);
    case "cricket": return planCricket(r.beat, ctx);
    case "football": return planFootball(r.beat, ctx);
    case "boat_race": return planBoatRace(r.beat, ctx);
    case "kite": return planKiteFight(r.beat, ctx);
    case "carrom": return planCarrom(r.beat, ctx);
    case "badminton": return planBadminton(r.beat, ctx);
    case "race": return planRace(r.beat, ctx);
  }
  return { ...emptyPatch(), notes: ["unknown sport"], sport: "none", kind: "none", events: [] };
}
