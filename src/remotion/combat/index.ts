/**
 * Combat by intensity (MASTER item 37, A8): a pure planner that turns a fight's intent into the fields the stages
 * already play (actions, combat beats for grapple.ts, actor keys, curves, camera moves, comic marks), capped by the
 * tone and the respect rules. patch.ts is the shared shot-patch kit the sports and non-fiction planners use too.
 */
export * from "./patch";
export * from "./moves";
export { LEVELS, cappedLevel, fightCtxFor, fightWords, levelOf, planFight, type FightAsk, type FightBeatAsk, type FightCtx, type FightPerson, type FightPlan, type Level, type PlannedBeat } from "./plan";
