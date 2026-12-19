import type { SetPlan } from "../stage/catalog";
import type { Shot } from "../stage/types";
import type { ShowFormat } from "./contract";

/**
 * Show-in-show recipes: the studio a format is played in, built from the ordinary set kit so it is drawn in the
 * reel's own art style, and a first staging of its people and camera. A director (or the studio's code fallback)
 * adds the set to the staging's sets and the shot to its shots, with `show` on the shot (or on a feed that plays it).
 *  - news: an anchor at the desk in front of a wall screen
 *  - talk: the host in a chair, two guests on the sofa, a wall screen behind
 *  - game: the host on the floor, a contestant at the podium under the show's sign
 *  - cooking: the cook behind the counter, the fridge and a clock in a warm kitchen set
 */
export type ShowRecipe = { set: SetPlan; shot: Omit<Shot, "set">; show: Record<string, unknown> };

export function showRecipe(format: ShowFormat, o: { host: string; guests?: string[]; title?: string; names?: Record<string, { name: string; role?: string }> }): ShowRecipe {
  const host = o.host.toLowerCase(), guests = (o.guests ?? []).map((g) => g.toLowerCase()).slice(0, 2);
  const strap = (who: string, t: number) => { const n = o.names?.[who]; return n ? [{ t, name: n.name, ...(n.role ? { role: n.role } : {}) }] : []; };
  const title = o.title ? { title: o.title } : {};
  switch (format) {
    case "news":
      return {
        set: { place: "room", light: "day", wall: "#1d3557", floor: "#16213e", backdrop: "none", pieces: [{ id: "wallscreen", kind: "tv", x: 50 }, { id: "desk", kind: "desk", x: 50 }] },
        shot: { cam: [{ t: 0, size: "medium", on: host }], actors: { [host]: [{ t: 0, at: "desk.sit", pose: "sit", mood: "neutral", face: 1 }] }, setKeys: [{ t: 0, piece: "wallscreen", on: 1 }], say: host },
        show: { format, live: true, ...title, lowerThirds: strap(host, 0.08) },
      };
    case "talk":
      return {
        set: { place: "room", light: "day", wall: "#4a2c5e", floor: "#2b1d36", backdrop: "none", pieces: [{ id: "hostchair", kind: "chair", x: 16 }, { id: "sofa", kind: "sofa", x: 66 }, { id: "wallscreen", kind: "tv", x: 66 }] },
        shot: {
          cam: [{ t: 0, size: "wide" }, { t: 0.3, size: "medium", on: host, cut: true }, ...(guests[0] ? [{ t: 0.62, size: "medium" as const, on: guests[0], cut: true }] : [])],
          actors: { [host]: [{ t: 0, at: "hostchair.sit", pose: "sit", mood: "happy", face: 1 }], ...(guests[0] ? { [guests[0]]: [{ t: 0, at: "sofa.sitL", pose: "sit", mood: "neutral" }] } : {}), ...(guests[1] ? { [guests[1]]: [{ t: 0, at: "sofa.sitR", pose: "sit", mood: "neutral" }] } : {}) },
          setKeys: [{ t: 0, piece: "wallscreen", on: 1 }], say: host,
        },
        show: { format, live: true, ...title, lowerThirds: [...strap(host, 0.3), ...(guests[0] ? strap(guests[0], 0.62) : [])] },
      };
    case "game":
      return {
        set: { place: "room", light: "day", wall: "#5a189a", floor: "#240046", backdrop: "none", pieces: [{ id: "podium", kind: "counter", x: 68 }, { id: "showsign", kind: "sign", x: 50, label: o.title ?? "?" }] },
        shot: { cam: [{ t: 0, size: "wide" }, { t: 0.5, size: "two", cut: true }], actors: { [host]: [{ t: 0, at: "left", pose: "point", mood: "happy", face: 1 }], ...(guests[0] ? { [guests[0]]: [{ t: 0, at: "podium.behind", mood: "nervous", face: -1 }] } : {}) }, say: host },
        show: { format, live: false, ...title, lowerThirds: strap(guests[0] ?? host, 0.1) },
      };
    case "cooking":
    default:
      return {
        set: { place: "room", light: "day", wall: "#f6e7cb", floor: "#b5835a", backdrop: "none", pieces: [{ id: "fridge", kind: "fridge", x: 12 }, { id: "counter", kind: "counter", x: 58 }, { id: "clock", kind: "clock", x: 80 }] },
        shot: { cam: [{ t: 0, size: "wide" }, { t: 0.35, size: "medium", on: host, cut: true }], actors: { [host]: [{ t: 0, at: "counter.behind", mood: "happy", face: 1 }] }, say: host },
        show: { format: "cooking", live: false, ...title, lowerThirds: strap(host, 0.05) },
      };
  }
}
