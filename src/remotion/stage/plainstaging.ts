import type { SceneTimeline } from "../schema";
import { toStaging } from "./fromdirection";
import type { Act, Mood } from "./rig";
import type { Staging } from "./types";

// ───────────── a direction without a director ─────────────
const ROOMS = new Set(["home", "office", "shop", "school", "classroom", "hospital", "cafe", "restaurant", "kitchen", "bedroom", "room", "mosque", "station"]);
/** a map's own value for a key (never an inherited one such as "toString") */
const own = <V>(m: Record<string, V>, k: unknown): V | undefined => (typeof k === "string" && Object.hasOwn(m, k) ? m[k] : undefined);
const MOOD_OF: Record<string, Mood> = { happy: "happy", excited: "happy", proud: "happy", sad: "sad", crying: "sad", angry: "angry", scared: "nervous", nervous: "nervous", worried: "nervous", surprised: "shock", shocked: "shock", sleepy: "sleepy", tired: "sleepy", bored: "deadpan", smug: "deadpan", thinking: "neutral", neutral: "neutral" };
const ACT_OF: Record<string, Act> = { point: "point", wave: "wave", think: "think", shrug: "shrug", cheer: "cheer", facepalm: "facepalm", phone: "phone", read: "read", sit: "idle", cry: "cry", hands: "handsHips", arms: "armsCrossed" };

/**
 * A plain, sensible staging for a timeline nobody directed (an old project, the offline writer, a director
 * that could not be reached): the place from the script's own place note, the cast facing each other, the
 * camera on whoever speaks. Every video plays on the stage; a directed one just plays better.
 */
export function plainStaging(timeline: SceneTimeline): Staging {
  const place = timeline.scenes.find((s) => s.place)?.place;
  const kind = String(place?.kind ?? "home"), time = String(place?.time ?? "day");
  const room = ROOMS.has(kind) || /home|room|office|shop|school|class/.test(kind);
  const light = time === "night" ? (room ? "lit" : "night") : time === "golden" || time === "evening" ? "evening" : "day";
  const pal = place?.palette as { main?: string; second?: string } | null | undefined;
  const pieces = room
    ? [{ id: "window", kind: "window", x: 22 }, { id: "clock", kind: "clock", x: 52 }, { id: kind === "office" || kind === "school" ? "desk" : "sofa", kind: kind === "office" || kind === "school" ? "desk" : "sofa", x: 30 }, { id: "door", kind: "door", x: 86 }, { id: "rug", kind: "rug", x: 50 }]
    : [{ id: "tree", kind: "tree", x: 16 }, { id: /shop|market|stall|bazar/.test(kind) ? "stall" : "bench", kind: /shop|market|stall|bazar/.test(kind) ? "stall" : "bench", x: 62 }];
  const things = new Set((timeline.things ?? []).map((t) => t.id));
  const cast = new Set([...(timeline.characters ?? []).map((c) => c.id), ...things]);
  const placed = new Map<string, string>();
  const spots = ["left", "right", "center"];
  const shots = timeline.scenes.map((s, i) => {
    const who = [...new Set([...(s.cast ?? []).map((c) => c.who), ...(s.speaker ? [s.speaker] : [])])].filter((w) => cast.has(w)).slice(0, 3);
    const actors = who.map((w) => {
      const entry = (s.cast ?? []).find((c) => c.who === w);
      const first = !placed.has(w);
      if (first) placed.set(w, spots[placed.size % 3]);
      return { who: w, at: 0, spot: first ? placed.get(w) : undefined, act: own(ACT_OF, entry?.pose) ?? "idle", mood: own(MOOD_OF, entry?.mood ?? "neutral") ?? "neutral" };
    });
    const say = !s.narrated && s.speaker && cast.has(s.speaker) ? s.speaker : null;
    const camera = i === 0 ? [{ at: 0, shot: "wide" }, ...(say ?? who[0] ? [{ at: 0.45, shot: "medium", on: say ?? who[0] }] : [])]
      : who.length >= 2 && i % 3 === 2 ? [{ at: 0, shot: "two" }]
      : say ?? who[0] ? [{ at: 0, shot: i === timeline.scenes.length - 1 ? "medium" : "medium", on: say ?? who[0] }, ...(i === timeline.scenes.length - 1 ? [{ at: 0.6, shot: "close", on: say ?? who[0] }] : [])]
      : [{ at: 0, shot: "wide" }];
    return { set: 0, say, camera, actors, pieces: [], fx: [] };
  });
  return toStaging({ sets: [{ place: room ? "room" : "outdoor", light, wall: pal?.main ?? "#bfe0d2", floor: pal?.second ?? (room ? "#b9644c" : "#c9a36a"), backdrop: /village|field|farm/.test(kind) ? "village" : /river|ghat/.test(kind) ? "river" : "city", pieces }], shots }, timeline).staging;
}
