import { VEHICLE } from "./repair"; import type { Mark, Told } from "./types"; import { isBridge } from "./stage/supports"; import type { Scene } from "./stage/scene"; import type { WorldBlock } from "../../remotion/world/types";
/** a bridge with something on wheels on it is a road over the water: whole, cracked once it gives way, and after its fall what is left of it */
export function bridgeAt(told: Told, here: { id: string; has: string[] } | undefined, at: (m: Mark) => { scene: number }, i: number): "whole" | "cracked" | "broken" | undefined {
  const on = [...Object.entries(told.lies), ...Object.entries(told.is)].flatMap(([w, l]) => (VEHICLE.test(w.replace(/-/g, " ")) ? l.filter((x) => isBridge(x.v.of ?? "") && x.v.rel === "on").map((x) => x.v.of!) : [])).concat(/* (stuck halfway across it) */ told.deeds.filter((d) => VEHICLE.test(d.who.replace(/-/g, " ")) && !!d.to && isBridge(d.to) && /^(?:sit|stand|go|come|drive|run|stop|other)$/.test(d.do) && /\b(?:on|onto|across|over)\b/.test(d.how ?? "")).map((d) => d.to!)), ids = new Set(on.filter((id) => here?.id === id || here?.has.includes(id))); if (!ids.size) return undefined;
  const gone = told.deeds.filter((d) => ids.has(d.who) && at(d.at).scene <= i); return gone.some((d) => /^(?:fall|drop|slip)$/.test(d.do)) ? "broken" : told.deeds.some((d) => ids.has(d.who) && /break|broke|crack|split|collaps|give|gave/.test(`${d.how ?? ""} ${d.word ?? ""} ${d.do}`)) ? "cracked" : "whole";
}
/** what the last picture of it shows: the river, the bridge over it behind whoever got off, and its middle that comes down at its word (remotion/world/kits/span.ts) */
export function fallen(S: Scene): { assembly: NonNullable<WorldBlock["assemblies"]>[number]; support: NonNullable<WorldBlock["supports"]>[number] } | undefined {
  if (S.o.sets[S.set]?.bridge !== "broken") return undefined; /* (the great one falls, no small one beside it) */ S.lays = S.lays.filter((l) => !isBridge(l.thing)); const d = S.told.deeds.find((q) => isBridge(q.who) && /^(?:fall|drop|slip)$/.test(q.do)), s = d ? S.at(d.at) : -1, now = s > 0 && s < S.sec, u = (q: number) => Math.min(1, S.T(s + q));
  const keys = (l: [number, number][]) => ({ keys: now ? [{ t: 0, v: l[0][1] }, ...l.map(([q, v]) => ({ t: u(q), v }))].filter((k, i, a) => !i || k.t > a[i - 1].t) : [{ t: 0, v: l[l.length - 1][1] }] }), hang = (k: number): [number, number][] => [[0, 0], [0.15, 3 * k], [0.45, 16 * k], [0.75, 36 * k], [0.9, 33 * k], [1.1, 35 * k]];
  if (now) S.shakes.push(S.T(s + 0.75)); const part = (id: string, l: [number, number][]) => ({ id, solids: [], drive: keys(l) });
  return { assembly: { id: "the-bridge", what: "great bridge", size: [0, 0, 0], seats: [], parts: [part("fallL", hang(-1)), part("fallR", hang(1)), part("splash", [[0, -9], [0.7, -4], [0.95, 0.4], [1.25, 0.1], [1.9, -9]])] } as never, support: { who: "the-bridge", t: 0, by: "none", move: "still", turn: { pitch: 0, yaw: 90 }, path: [{ t: 0, at: [-0.6, 0, -13] }] } as never };
}

/** the falling bridge stands behind the others for the lens that sees it fall, whichever way that one looks: across the view, never over the lens */
export function behindLens<T extends { staging?: unknown }>(t: T): T {
  type Shot = { cam?: { t: number; lens?: { yaw?: number } }[]; shakes?: number[]; world?: { supports?: { who: string; turn?: { yaw?: number }; path?: { at: number[] }[] }[] } };
  for (const sh of ((t.staging as { shots?: Shot[] } | undefined)?.shots ?? [])) {
    const it = sh.world?.supports?.find((q) => q.who === "the-bridge"); if (!it?.path?.length) continue;
    const when = (sh.shakes ?? []).at(-1) ?? 0, yaw = sh.cam?.filter((c) => c.lens && c.t <= when + 0.001).at(-1)?.lens?.yaw ?? 0; if (Math.abs(yaw) < 15) continue;
    const a = (yaw * Math.PI) / 180, about = -3.4, far = 15; it.path = [{ ...it.path[0], at: [Math.round(-Math.sin(a) * far * 100) / 100, 0, Math.round((about - Math.cos(a) * far) * 100) / 100] }]; it.turn = { ...it.turn, yaw: 90 + yaw };
  }
  return t;
}
