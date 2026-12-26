import { VEHICLE } from "./repair"; import type { Mark, Told } from "./types"; import { isBridge } from "./stage/supports";
/** a bridge with something on wheels on it is a road over the water: whole, cracked once it gives way, and after its fall what is left of it */
export function bridgeAt(told: Told, here: { id: string; has: string[] } | undefined, at: (m: Mark) => { scene: number }, i: number): "whole" | "cracked" | "broken" | undefined {
  const on = [...Object.entries(told.lies), ...Object.entries(told.is)].flatMap(([w, l]) => (VEHICLE.test(w.replace(/-/g, " ")) ? l.filter((x) => isBridge(x.v.of ?? "") && x.v.rel === "on").map((x) => x.v.of!) : [])), ids = new Set(on.filter((id) => here?.id === id || here?.has.includes(id))); if (!ids.size) return undefined;
  const gone = told.deeds.filter((d) => ids.has(d.who) && at(d.at).scene <= i); return gone.some((d) => /^(?:fall|drop|slip)$/.test(d.do)) ? "broken" : told.deeds.some((d) => ids.has(d.who) && /break|broke|crack|split|collaps|give|gave/.test(`${d.how ?? ""} ${d.word ?? ""} ${d.do}`)) ? "cracked" : "whole";
}
