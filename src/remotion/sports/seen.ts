import { gameAt, isPool, tryAt } from "../world/arena";
import { wayOf, type Ev } from "../world/onfoot";
import type { P3 } from "../recipe/math";
import type { WorldBlock } from "../world/types";

/**
 * WHAT A GAME SHOWS, for whoever checks a picture against the story: the deeds of its players out of the moments that are really played, and at
 * a second who has the ball, where it is, and who is down or in the air. Read from the same numbers as the drawing, never from the script.
 */
export type PlayedDeed = { who: string; do: "dribble" | "run" | "turn" | "jump" | "shoot" | "throw" | "kick" | "hit" | "catch" | "bend" | "fall" | "sit" | "lie" | "kneel" | "stand" | "swim" | "touch" | "pull"; /** shares of the shot */ a: number; b: number; to?: string; with?: "ball" | "rope" | "bow" };
type W = Pick<WorldBlock, "arena" | "play">;
const castOf = (w: W, id: unknown): string | undefined => { if (typeof id !== "string") return undefined; for (const p of w.arena?.posts ?? []) { const [role, who] = p.role.split(":"); if (who && (role === id || who === id)) return who; } return undefined; };

export function playedDeeds(w: W, sec: number): PlayedDeed[] {
  const { arena } = w, play = w.play ?? [], out: PlayedDeed[] = []; if (!arena) return out; const goal = arena.uprights[0]?.what ?? "goal", at = (u: number) => gameAt(w, { sec: u * sec, dur: sec });
  // (a race: all who are in it run or swim from the word to the line, and whoever is first touches it)
  if (arena.goal === "first") {
    const go = play.find((e) => e.phase === "serve" || e.phase === "travel"), end = play.find((e) => e.phase === "result"), wet = isPool(arena); if (go && go.t < 0.98) for (const p of arena.posts) { const who = castOf(w, p.role.split(":")[0]); if (!who) continue; const free = play.find((e) => e.phase === "free" && castOf(w, e.who) === who)?.t ?? 1, b = Math.min(end?.t ?? 1, free); if (b <= go.t) continue; if (wet && go.phase === "serve") out.push({ who, do: "jump", a: go.t, b: Math.min(b, go.t + 0.8 / sec) }); out.push({ who, do: wet ? "swim" : "run", a: go.t, b }); }
    const who = end ? castOf(w, end.who) : undefined; if (end && who) out.push({ who, do: "touch", a: end.t, b: Math.min(1, end.t + 0.6 / sec), to: wet ? "wall" : "tape" }); return out;
  }
  for (const e of play) {
    const who = castOf(w, e.who), to = castOf(w, e.to), b = Math.min(1, e.t + (e.d ?? 0.6 / sec)), put = (d: PlayedDeed["do"], more: Partial<PlayedDeed> = {}) => { if (who) out.push({ who, do: d, a: e.t, b, ...more }); }; if (!who) continue;
    if (e.phase === "move") {
      const mid = Math.min(0.999, (e.t + b) / 2), g = at(mid), ball = g?.ball?.held === who, me = g?.players.find((p) => p.who === who), side = arena.posts.find((p) => p.role.endsWith(`:${who}`))?.side, foe = me && ball ? g!.players.filter((p) => p.who && p.who !== who && p.side !== side && Math.hypot(p.at[0] - me.at[0], p.at[2] - me.at[2]) < 1.3).sort((p, q) => Math.hypot(p.at[0] - me.at[0], p.at[2] - me.at[2]) - Math.hypot(q.at[0] - me.at[0], q.at[2] - me.at[2]))[0]?.who : undefined;
      if (e.result === "spin") put("turn", foe ? { to: foe } : {}); put(ball ? "dribble" : "run", { ...(foe ? { to: foe } : {}), ...(ball ? { with: "ball" } : {}) });
    } else if (e.result === "draw") put("pull", { with: "bow" }); else if (e.phase === "jump") { if (e.result !== "up") put("jump"); } else if (e.phase === "duck") put("bend"); else if (e.phase === "take") put("catch", { with: "ball" }); else if (e.phase === "rise") put("stand");
    else if (e.phase === "fall") { put("fall"); put(e.result === "sit" || e.result === "kneel" ? e.result : "lie"); }
    else if (e.phase === "result" && /^(?:saved|caught)$/.test(e.result ?? "")) put("catch", { with: "ball" });
    else if (e.phase === "contact" || e.phase === "serve") {
      if (arena.tool === "rope") { put("pull", { with: "rope" }); continue; } if (!arena.ball) put(e.via === "foot" ? "kick" : "hit", to ? { to } : {}); else if (e.to === "goal" || (Array.isArray(e.to) && arena.goal === "into")) { put("shoot", { to: goal, with: "ball" }); put(e.via === "foot" ? "kick" : "throw", { to: goal, with: "ball" }); } else put(e.via === "foot" ? "kick" : e.via === "bat" || e.via === "racket" ? "hit" : "throw", { with: "ball", ...(to ? { to } : {}) });
    }
  }
  return out;
}
export type PlayedLook = { /** the ball: in whose hands, on what or in what, metres of the place */ ball?: { at: P3; held?: string; rel: "on" | "in" | "above"; of: string }; pose: Record<string, "stand" | "sit" | "lie" | "kneel" | "fly" | "swim">; /** what the game itself puts into their hands: a bat, a racket (only what is really drawn) */ tools: Record<string, string> };
/** the game at a share of the shot; null: there is none */
export function playedLook(w: W, u: number, sec: number): PlayedLook | null {
  const { arena } = w; if (!arena) return null; const s = u * sec, g = gameAt(w, { sec: s, dur: sec }), out: PlayedLook = { pose: {}, tools: {} }; if (!g) return null; const evs: Ev[] = tryAt(w.play ?? [], s, sec).map((e) => ({ ...e, sec: e.t * sec, ...(e.d !== undefined ? { dur: e.d * sec } : {}) })), up = arena.uprights[0], rim = evs.find((e) => e.phase === "rim"), end = evs.find((e) => e.phase === "result" || e.phase === "after");
  for (const p of g.players) if (p.who && !p.freed) {
    const post = { id: p.who, role: p.id, at: p.at, h: 1.7 }, last = evs.filter((e) => /^(?:fall|rise)$/.test(e.phase) && castOf(w, e.who) === p.who && e.sec <= s).at(-1), way = wayOf(post, evs.filter((e) => e.phase === "jump" || e.phase === "contact").map((e) => ({ ...e, who: castOf(w, e.who) })), s);
    if (p.tool) out.tools[p.who] = p.tool.what;
    out.pose[p.who] = last?.phase === "fall" ? (last.result === "sit" || last.result === "kneel" ? last.result : "lie") : way.up > 0.12 || isPool(arena) && p.act === "dive" ? "fly" : isPool(arena) && p.act === "run" ? "swim" : "stand";
  }
  if (g.ball) { const who = end && s >= end.sec && /^(?:saved|caught)$/.test(end.result ?? "") ? castOf(w, end.who) : g.players.find((p) => p.id === g.ball!.held || p.who === g.ball!.held)?.who, onRim = !!rim && s >= rim.sec && (!end || s < end.sec), scored = !!end && s >= end.sec && end.result === "goal" && !!up; out.ball = { at: g.ball.at, ...(who ? { held: who } : {}), ...(onRim && up ? { rel: "on" as const, of: up.what } : scored && s < end!.sec + 1.4 ? { rel: "in" as const, of: up!.what } : { rel: g.ball.at[1] > g.ball.r + 0.15 ? ("above" as const) : ("on" as const), of: "ground floor" }) }; }
  return out;
}
