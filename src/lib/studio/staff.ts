import { CREATURE_OPENING } from "../director/creature";
import { homely, worldLine, worldOf } from "../world";
import type { Caller } from "./ask";

/**
 * The studio's staff. Every role's system prompt starts with its fixed `opening` line, so a stand-in provider
 * (scripts/load-test.ts) and the logs can tell who is asking. Prompts follow one shape, written for small
 * models: the opening, the job in two sentences, what the role does NOT decide, the enums inline, one worked
 * example, and "Return ONLY JSON." last.
 */
export const STAFF = {
  /** keeps the record of what happens (src/lib/story); its whole prompt is story/prompt.ts */
  story: { opening: "You keep the STORY RECORD of a short animated film.", role: "story", temperature: 0.2, maxTokens: 8000, timeoutMs: 45_000 },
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

type Told = Parameters<typeof worldOf>[0];
/**
 * A staff prompt for the reel at hand. A Bangla reel at home gets it word for word; an English one is called English, and
 * a story from anywhere else is told where it plays (lib/world worldLine). Said once, however often it is asked for.
 */
export function promptFor(system: string, t: Told): string {
  const world = worldOf(t), line = worldLine(world);
  const said = t.language === "en" ? system.replace("of a short Bangla cartoon reel", "of a short English cartoon reel") : system;
  return !line || said.includes(line.slice(0, 40)) ? said : `${said}\n\n${line}`;
}
/** The studio's caller with every staff prompt put into the story's world: one place, so no role can forget it. */
export function worldCaller(call: Caller, t: Told): Caller {
  const home = t.language === "bn" && homely(worldOf(t)); if (home) return call;
  return Object.assign(((role, req) => call(role, { ...req, messages: req.messages.map((m) => (m.role === "system" ? { ...m, content: promptFor(m.content, t) } : m)) })) as Caller, { report: call.report });
}
