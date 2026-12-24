import { close, during, has, hasThing, hook, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";

/**
 * The camera on the bracket. It was there before anybody came: every place has two or three fixed SPOTS (metres; x to the
 * right, y up, z towards us, the middle of the acting floor is 0), it notices people a little late, waits in the empty place
 * after they left, and only once in a while leaves its bracket: behind a car, and then it stops dead.
 *
 *   { spots: [{ t: 0, d: 0.4, name: "corner", eye: [2.1, 3.3, 5.6], turn: 0.3, wait: 0.5 }] }
 */
export type Spot = { t: number; d: number; name: "corner" | "far-corner" | "kerb" | "lane" | "door" | "roof" | "behind" | "plan" | "shoulder" | "slab"; /** where it hangs */ eye: [number, number, number]; /** seconds it hangs back behind whoever walks, before it turns after them */ turn: number; /** seconds the place is empty: before they come (+) or after they left (-) */ wait?: number; /** rides behind them, and stops dead at this share of the shot */ stop?: number; /** pictures a second, for a real recording camera */ fps?: number; stamp?: string };
export type RetroOwn = { spots: Spot[] };
const r2 = (v: number) => Math.round(v * 100) / 100;
function spotOf(s: Sc, p: Pic): Spot {
  // one bracket for a place, on the same side as long as the story comes back to it
  const left = ((s.f.shot.set ?? 0) + Math.floor(s.c.seed)) % 2 ? -1 : 1, sec = p.d * s.sec, v = p.v, base = { t: p.t, d: p.d, turn: 0.3 }, back = Math.abs(v.yaw) > 110, spot = (name: Spot["name"], eye: Spot["eye"], more: Partial<Spot> = {}): Spot => ({ ...base, name, eye: [r2(eye[0]), eye[1], eye[2]], ...more });
  const empty = v.by === "emptyPlace" ? { wait: r2(p.n === p.of - 1 && s.ending ? -sec : sec) } : {};
  if (p.id === "car-behind") return p.n === 0 ? spot("behind", [0.6 * left, 1.6, 6.5], { turn: 0, stop: r2(p.t + p.d * 0.86) }) : p.n === 1 ? spot("far-corner", [5.2 * left, 3.4, 7.5], { turn: 0.45 }) : spot("kerb", [-1.4 * left, 0.3, 4.6]);
  if (p.id === "drain-then-roof") return p.n === 0 ? spot("kerb", [0.5 * left, 0.28, 4.3], s.stage === "before" ? { wait: r2(Math.min(0.8, sec * 0.5)) } : {}) : spot("roof", [1.2 * left, 7.5, 8]);
  if (p.id === "second-camera") return spot("far-corner", [-4.2 * left, 3, 6.4], { fps: 15, stamp: "CAM 02" });
  if (v.pitch >= 55) return spot("plan", [0, 7.6, 0.6], { turn: 0 }); if (back) return spot("behind", [0.8 * left, v.pitch > 12 ? 5.2 : 1.9, v.pitch > 12 ? 8 : 3.3]); if (v.pitch >= 18) return spot("corner", [1.9 * left, 3.3, 5.6], empty); if (v.pitch <= -8) return spot("kerb", [0.5 * left, 0.28, 4.3], empty);
  if (v.near?.kind === "shoulder") return spot("shoulder", [0.5 * left, 1.68, 2.75], { turn: 0 }); if (v.near?.kind === "door") return spot("door", [0, 1.35, 6.3], empty); if (v.share >= 0.75) return spot("slab", [0.35 * left, 1.5, 1.55], { turn: 0 }); if (v.share <= 0.24 && Math.abs(v.yaw) < 15) return spot("lane", [0, 1.55, 10.5], { turn: 0, ...empty });
  return spot(v.yaw < 0 ? "far-corner" : "corner", [r2((v.yaw < 0 ? -2.6 : 2.2) * left), 1.6, 5], empty);
}
const corner = { yaw: 20, pitch: 30, fov: 46, spot: "corner" };
export const own = styleOwn({
  id: "retro3d", projection: "lens", cutOn: "movement", lens: 42, lean: -0.24, face: 0.36,
  // it cuts when somebody starts to move, or when they have just stopped
  ticks: (s) => (s.f.shot.actions ?? []).flatMap((a) => [{ at: a.t * s.sec, kind: "hit" as const, strong: true }, { at: a.t * s.sec + 0.5, kind: "pose" as const }]),
  pages: [
    { id: "car-behind", on: during("chase"), love: 3, cells: [1, 3], looks: [{ yaw: 158, pitch: 6, fov: 48, share: 0.26, who: "all", move: { kind: "track", amount: 0.2 } }, { ...corner, share: 0.17, who: "all" }, { yaw: -24, pitch: -10, fov: 50, share: 0.24, who: "all" }] },
    { id: "drain-then-roof", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 2], looks: [{ yaw: 8, pitch: -10, fov: 50, share: 0.3, who: "ab" }, { yaw: 26, pitch: 42, fov: 42, share: 0.15, who: "all" }] },
    { id: "nobody-there", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1, looks: [{ yaw: 150, pitch: 8, share: 0.3, who: "ab" }, { ...corner, share: 0.2, who: "-", by: "emptyPlace" }] },
    { id: "gantry", on: during("space"), love: 2.5, looks: [{ yaw: 10, pitch: -14, fov: 50, share: 0.3, who: "a" }, { yaw: 24, pitch: 34, share: 0.16, who: "all" }, { yaw: 150, pitch: 4, share: 0.28, who: "a" }] },
    { id: "glass-tank", on: during("water"), love: 2.5, looks: [{ yaw: 0, pitch: 0, fov: 36, share: 0.2, who: "all" }, { yaw: 24, pitch: 26, share: 0.28, who: "a" }, { yaw: -40, pitch: -6, share: 0.36, who: "a" }] },
    { id: "referee-camera", on: during("sport"), love: 2.5, looks: [{ ...corner, share: 0.18, who: "all" }, { yaw: 8, pitch: -12, fov: 50, share: 0.36, who: "ab" }, { yaw: 158, pitch: 8, share: 0.26, who: "all" }] },
    { id: "round-and-again", on: during("fight"), love: 2.5, cells: [1, 3], step: 0.8, looks: [{ yaw: 24, pitch: 2, share: 0.34, who: "ab" }, { yaw: -30, pitch: -12, fov: 50, share: 0.36, who: "ab" }, { ...corner, share: 0.24, who: "ab" }] },
    { id: "it-waits", on: during("fear"), love: 1.1, looks: [{ yaw: 0, pitch: 0, fov: 36, share: 0.18, who: "ab" }, { ...corner, share: 0.24, who: "-", by: "emptyPlace" }, { yaw: 156, pitch: 6, share: 0.34, who: "a" }] },
    { id: "second-camera", on: (s, p) => mid(s, p) && !s.grave && has(p, "result", "deed") && !s.f.moving, love: 0.65, looks: [{ yaw: 14, pitch: -10, fov: 48, share: 0.38, who: "a" }, { yaw: -24, pitch: 30, fov: 46, share: 0.22, who: "all", spot: "corner" }] },
    { id: "corner-and-shoulder", on: (s, p) => plainTalk(s, p) && people(s, p) > 1, love: 0.75, looks: [{ ...corner, share: 0.26, who: "ab" }, { yaw: 40, pitch: 2, fov: 40, share: 0.5, who: "a" }] },
    { id: "empty-corner", on: (s, p) => hook(s, p) && only(p, "hook"), love: 0.85, looks: [{ ...corner, share: 0.24, who: "-", by: "emptyPlace" }, { yaw: 8, pitch: -10, fov: 50, share: 0.36, who: "ab" }] },
    { id: "long-lane", on: (s, p) => hook(s, p), love: 0.8, looks: [{ yaw: 0, pitch: 0, fov: 34, share: 0.18, who: "all" }, { yaw: 34, pitch: 4, share: 0.4, who: "a" }] },
    { id: "big-small-thing", on: (s, p) => hook(s, p) && hasThing(s, p), love: 0.9, looks: [{ yaw: 4, pitch: -6, fov: 56, share: 0.3, who: "th", by: "thing" }, { ...corner, share: 0.26, who: "ab" }] },
    { id: "empty-again", on: close, love: 0.8, looks: [{ yaw: -44, pitch: -9, fov: 48, share: 0.34, who: "ab" }, { ...corner, share: 0.24, who: "-", by: "emptyPlace" }] },
    { id: "leave-them", on: close, love: 0.8, looks: [{ yaw: -56, pitch: -9, fov: 48, share: 0.34, who: "ab" }, { yaw: 150, pitch: 20, fov: 42, share: 0.18, who: "all", move: { kind: "crane", amount: 1.5 } }] },
  ],
  draw: (s, pics): RetroOwn => ({ spots: pics.map((p) => spotOf(s, p)) }),
});
