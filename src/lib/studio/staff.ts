import { CREATURE_OPENING } from "../director/creature";

/**
 * The studio's staff. Every role's system prompt starts with its fixed `opening` line, so a stand-in provider
 * (scripts/load-test.ts) and the logs can tell who is asking. Prompts follow one shape, written for small
 * models: the opening, the job in two sentences, what the role does NOT decide, the enums inline, one worked
 * example, and "Return ONLY JSON." last.
 */
export const STAFF = {
  brief: { opening: "You are the Script Supervisor of a short Bangla cartoon reel.", role: "brief", temperature: 0.3, maxTokens: 6000, timeoutMs: 32_000 },
  art: { opening: "You are the Art Director of a short Bangla cartoon reel.", role: "art", temperature: 0.6, maxTokens: 400, timeoutMs: 14_000 },
  casting: { opening: "You are the Casting Director of a short Bangla cartoon reel.", role: "characters", temperature: 0.6, maxTokens: 3000, timeoutMs: 24_000 },
  build: { opening: "You are the Set Builder of a short Bangla cartoon reel.", role: "sets", temperature: 0.5, maxTokens: 3000, timeoutMs: 24_000 },
  sets: { opening: "You are the Set Designer of a short Bangla cartoon reel.", role: "sets", temperature: 0.5, maxTokens: 600, timeoutMs: 14_000 },
  creature: { opening: CREATURE_OPENING, role: "creature", temperature: 0.7, maxTokens: 4000, timeoutMs: 26_000 },
  director: { opening: "You are the Director of a short Bangla cartoon reel.", role: "director", temperature: 0.6, maxTokens: 5000, timeoutMs: 38_000 },
  camera: { opening: "You are the Cameraman of a short Bangla cartoon reel.", role: "camera", temperature: 0.3, maxTokens: 3000, timeoutMs: 26_000 },
  screens: { opening: "You are the Screen Designer of a short Bangla cartoon reel.", role: "camera", temperature: 0.3, maxTokens: 1800, timeoutMs: 20_000 },
} as const;
export type StaffName = keyof typeof STAFF;
