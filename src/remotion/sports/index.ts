/**
 * Sports and non-fiction planners (MASTER item 37, 11 §2–3): kabaddi, cricket, football, boat race, kite fighting,
 * carrom, badminton and a running race, each turning a beat of play into a shot patch (combat/patch.ts) the stages
 * already read; a sports beat in words (beat.ts); and the documentary re-enactment grammar (nonfiction.ts).
 */
export * from "./kit";
export { planKabaddi, type KabaddiBeat, type KabaddiOutcome } from "./kabaddi";
export { CRICKET_KINDS, planCricket, type CricketBeat, type CricketKind } from "./cricket";
export { FOOTBALL_KINDS, planFootball, type FootballBeat, type FootballKind } from "./football";
export { planBadminton, planBoatRace, planCarrom, planKiteFight, planRace, type BadmintonBeat, type BoatRaceBeat, type CarromBeat, type KiteBeat, type RaceBeat } from "./games";
export { SPORTS, planSport, readSportBeat, type ReadBeat, type Sport } from "./beat";
export { DOC_KINDS, planDoc, planDocReel, type DocBeat, type DocCtx, type DocKind, type DocPlan } from "./nonfiction";
