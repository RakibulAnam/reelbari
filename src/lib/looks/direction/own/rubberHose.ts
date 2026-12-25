import { beatIn, beatMap, beatsIn } from "../../../../remotion/stage/beatmap";
import { eyeOf, rideRow, row, sheet, touching, unitsOf, type FlatPic, type Put } from "./flat";
import { close, during, has, hasThing, hook, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";

/**
 * The bandleader in the stalls. ONE tempo for the whole reel; the joke happens INSIDE an unbroken picture, eight beats long
 * (set-up, again, freeze, hit, hold, the look at us), and the view hardly ever moves. Low, high, top, near and far without a
 * lens: giant boots at our nose, a stair of three storeys, a plate seen from above with hats on it, a head that is blown up
 * like a balloon, a hole of light in black.
 *
 *   { beat: { T: 15, perBar: 4, from: 3 }, bounce: 1, pics: [{ t: 0, d: 0.6, id: "eight-beat-gag", eye: "level", lay: "stage", turn: 0, put: [...],
 *     gag: { what: "long-arm", who: "tom", at: { set: 0, again: 4, freeze: 5, hit: 6, look: 7 } } }] }
 */
export type HosePic = FlatPic & {
  lay: "stage" | "drum" | "seesaw" | "ladder" | "hole" | "plate" | "boots" | "balloon" | "bow" | "band";
  /** how fast the ground turns under them, radians a second */ turn: number;
  /** a row of beats counted from the picture's first beat; what: the thing that happens on the hit */ gag?: { what: "long-arm" | "door-swells" | "head-pops" | "sun-looks" | "houses-hop" | "stars" | "edge-bird" | "echo" | "knees-knock"; who?: string; at: Partial<Record<"set" | "again" | "freeze" | "hit" | "look", number>> };
  /** the round hole of light: middle and radius, px; it follows this many beats late */ hole?: [number, number, number]; late?: number; /** who tips the seesaw */ up?: string;
  /** the wave: a wall that tiptoes away or comes. plain: a real disaster has no face and no fingers */ wall?: { does: "tiptoe" | "returns" | "drips"; plain?: true };
};
/** beat.from: which beat of the reel is the first in this shot, and `lead` frames until it; bounce 0..1: how much everybody bobs; faces: things may have faces */
export type Hose = { beat: { T: number; perBar: number; from: number; lead: number }; bounce: number; faces?: true; /** what happens in this scene, for the sky, the houses and the sun; a flood: before, now, after */ is?: string; stage?: string; /** nothing funny */ grave?: 1; real?: 1; /** the first and the last scene of the reel */ open?: 1; end?: 1; /** who has whom by the wrist when the chase is over, from when on, 0..1 */ caught?: { who: string; by: string; t: number }; /** the many jump for joy from here on, 0..1 */ joy?: number; pics: HosePic[] };

const L = 90, R = 990, FOOT = 1420;
/** a town that already stands in the water is a flood too, also when no wave is told: no blue sky and no dancing over it */
const wet = (s: Sc): boolean => s.is === "none" && s.c.t.staging?.sets?.[s.f.shot.set ?? 0]?.recipe?.condition === "flooded";
/** somebody runs with another after them, or runs and is run after in the next scene: all of it is the chase */
const runs = (s: Sc): boolean => { const l = s.c.t.staging?.shots ?? [], i = l.indexOf(s.f.shot), n = (k: number) => Object.values(l[k]?.travel?.gait ?? {}).filter((g) => g === "run").length; return s.is === "none" && i >= 0 && n(i) > 0 && (n(i) > 1 || n(i + 1) > 1 || n(i - 1) > 1); };
/** the scene right after it still burns in the sky */
const ran = (s: Sc): boolean => { const l = s.c.t.staging?.shots ?? [], i = l.indexOf(s.f.shot); return s.is === "none" && i > 0 && Object.values(l[i - 1]?.travel?.gait ?? {}).filter((g) => g === "run").length > 1; };
const isOf = (s: Sc) => (wet(s) ? { is: "flood", stage: "now" } : runs(s) ? { is: "chase" } : ran(s) ? { is: "chase", stage: "after" } : s.is === "none" ? {} : { is: s.is, ...(s.is === "flood" ? { stage: s.stage } : {}) });
/** the jokes that go where nothing serious happens. Each is a thing of its own that happens three times: a little, more, and all the way */
function jokes(s: Sc, p: Pic): NonNullable<HosePic["gag"]>["what"][] {
  const st = s.c.t.staging?.sets?.[s.f.shot.set ?? 0], out = st?.place === "outdoor", day = !(st?.light === "night"); return ["head-pops", "edge-bird", ...(p.v.frame.length > 1 ? ["echo" as const] : []), ...(out && day ? ["sun-looks" as const] : []), ...(out && /city|market/.test(String(st?.backdrop)) ? ["door-swells" as const] : [])];
}
/** the jokes take turns, so that the same one never comes twice running where another would do */
const TURNS = ["head-pops", "edge-bird", "echo", "sun-looks", "door-swells", "edge-bird", "head-pops"] as const;
const turnOf = (can: readonly string[], k: number): NonNullable<HosePic["gag"]>["what"] => { for (let j = 0; j < TURNS.length; j++) { const w = TURNS[(k + j) % TURNS.length]; if (can.includes(w)) return w; } return "head-pops"; };
/** the word on which the many go wild; whoever cheered at the end of a scene has not sat down again in the next one */
const WILD = /\b(?:explod\w*|erupts?|erupted|cheer\w*|roars?|roared|goes? wild|went wild|applau\w*|claps?|clapped|celebrat\w*)\b|হাততালি|উল্লাস|জয়ধ্বনি|ফেটে পড়|হইহই|হৈহৈ/i;
function joyOf(s: Sc): number | undefined { const l = s.c.t.staging?.shots ?? [], i = l.indexOf(s.f.shot), say = (k: number) => String(s.c.t.scenes?.[k]?.voiceover ?? ""), at = (k: number) => { const w = say(k), m = WILD.exec(w); return m ? Math.min(0.95, m.index / Math.max(1, w.length)) : undefined; }; if (s.grave || /^(?:flood|chase|fight|fear)$/.test(s.is) || i < 0) return undefined; const now = at(i); return now !== undefined ? Math.round(now * 1000) / 1000 : i > 0 && (at(i - 1) ?? 0) > 0.4 ? 0 : undefined; }
/** the hand that has got hold of somebody who ran */
function caughtOf(s: Sc): Hose["caught"] { if (!(runs(s) || ran(s) || s.is === "chase")) return undefined; const g = (s.f.shot.steps ?? []).findLast((q) => /^(?:grip|hold|touch|reach)$/.test(q.do) && /\.(?:hand|arm|wrist|shoulder)$/.test(String(q.target))), who = g ? String(g.target).split(".")[0] : ""; return g && who !== g.who && g.who !== "self" && who !== "self" ? { who, by: g.who, t: Math.min(0.9, Math.round((g.t + g.d * 0.8) * 1000) / 1000) } : undefined; }
function gagOf(s: Sc, p: Pic): HosePic["gag"] {
  const T = beatMap(s.c.t).T, n = Math.floor((p.d * s.frames) / T); if (s.grave || n < 3 || s.is === "flood" || wet(s)) return undefined; // (nobody jokes about the water that takes a town)
  // as many of the eight beats as there is time for; the hit and the look never go
  const at = n >= 8 ? { set: 0, again: 2, freeze: 5, hit: 6, look: 7 } : n >= 6 ? { set: 0, again: 2, hit: 4, look: 5 } : n >= 4 ? { set: 0, again: 1, hit: 2, look: 3 } : { set: 0, again: 1, hit: 2 }, act = (s.f.shot.actions ?? []).some((a) => a.t >= p.t && a.t < p.t + p.d && a.to);
  const list = jokes(s, p), i = s.c.t.staging?.shots?.indexOf(s.f.shot) ?? 0, what = s.is === "chase" || runs(s) ? "houses-hop" : s.is === "fight" ? "stars" : s.is === "fear" ? (i % 2 ? null : "knees-knock") : act && p.m?.to ? "long-arm" : turnOf(list, Math.max(0, i) * 2 + (p.t > 0 ? 1 : 0));
  if (!what) return undefined;
  return { what, ...(p.m?.who ? { who: p.m.who } : {}), at };
}
function picture(s: Sc, p: Pic): HosePic {
  const eye = eyeOf(p), u = unitsOf(s, p), touch = touching(p), line = (o: Partial<Parameters<typeof row>[1]> = {}): Put[] => row(u, { l: L, r: R, y: FOOT, man: u.length > 2 ? 580 : 700, touch, most: 860, ...o }), gag = gagOf(s, p);
  const base = { t: p.t, d: p.d, id: p.id, ...(p.n ? { n: p.n } : {}), eye, turn: 0 }, plain = s.real ? { plain: true as const } : {};
  switch (p.id) {
    case "funnel-chase": return p.n === 1 ? { ...base, eye: "high", lay: "ladder", turn: 0.4, put: row(u, { l: L, r: R, y: 1500, man: 250, most: 300 }).map((q, k) => ({ ...q, y: [1500, 1010, 520, 520][Math.min(3, k)] })), gag } : { ...base, lay: "drum", turn: 0.75, put: line({ man: 420, most: 520, gap: p.n ? 60 : 170, ...(p.n === 2 ? { y: 1500 } : {}) }), gag };
    case "wall-of-water": return p.n === 0 ? { ...base, eye: "far", lay: "stage", put: line({ man: 460 }), wall: { does: s.stage === "before" ? "tiptoe" : "returns", ...plain } } : p.n === 1 ? { ...base, eye: "low", lay: "boots", put: line({ man: 230, most: 300, l: 520 }), wall: { does: "returns", ...plain } } : { ...base, eye: "high", lay: "drum", turn: 0.5, put: line({ man: 300, y: 900 }), wall: { does: "returns", ...plain } };
    case "wrung-out": return { ...base, lay: "stage", put: line(), wall: { does: "drips", ...plain } };
    case "climbing-stairs": return { ...base, eye: p.n ? "far" : "low", lay: "ladder", put: line({ y: [1500, 1010, 560][Math.min(2, p.n)], man: 300, most: 380 }), gag };
    case "under-the-drum": return { ...base, lay: "drum", turn: -0.18, put: line({ y: [1240, 980, 1360][Math.min(2, p.n)], man: 460 }), gag };
    case "seesaw-talk": return { ...base, lay: "seesaw", up: p.m?.who, put: line({ man: 760 }), gag };
    case "balloon-face": case "eyes-in-the-dark": if (eye === "near") return { ...base, lay: "balloon", put: row(u.slice(0, 1), { l: L, r: R, y: 1380, man: 960, most: 960 }) }; return { ...base, lay: "hole", hole: [540, 900, 330], late: 1, put: line({ man: 520 }), gag };
    case "hole-in-the-dark": return p.n ? { ...base, lay: "stage", put: line(), gag } : { ...base, lay: "hole", hole: [540, 980, 340], late: 1, put: line({ man: 520, y: 1250 }) };
    case "prop-bow": if (p.v.by === "thing") return { ...base, eye: "near", lay: "bow", put: row(u, { l: 200, r: 880, y: 1300, man: 480, most: 560 }) }; break;
    case "shoes-first": if (!p.n) return { ...base, eye: "low", lay: "boots", put: line({ man: 860, most: 1000 }) }; break;
    case "everybody-band": return { ...base, lay: "band", put: line({ man: 560 }), gag };
    case "iris-on-the-tail": { const put = (!p.n && rideRow(u, p, { l: L, r: R, y: FOOT, man: 640 })) || line(), q = put.find((x) => x.who === p.v.frame[0] || x.on?.includes(p.v.frame[0])) ?? put[0]; if (!p.n || !q) return { ...base, lay: "stage", put, gag };
      // (it closes round a head, or, where it is sad, round the whole body and slowly)
      return { ...base, lay: "hole", hole: s.grave || q.on ? [q.x, Math.round(q.y - q.h / 2), Math.round(q.h * 0.62)] : [q.x, Math.round(q.y - q.h * 0.86), 200], put }; }
  }
  const riding = s.f.moving && eye !== "top" && eye !== "near" ? rideRow(u, p, { l: L, r: R, y: FOOT, man: 640 }) : null; if (riding) return { ...base, lay: "drum", turn: 0.22, put: riding, gag };
  if (eye === "top") return { ...base, lay: "plate", put: plate(u) }; if (eye === "near" && p.v.by === "person") return { ...base, lay: "balloon", put: row(u.slice(0, 1), { l: L, r: R, y: 1380, man: 960, most: 960 }) };
  if (eye === "low") return { ...base, lay: "boots", put: line({ man: 980, most: 1050 }) }; if (eye === "high") return { ...base, lay: "ladder", put: line({ y: 1500, man: 330 }) };
  return { ...base, lay: s.f.moving ? "drum" : "stage", turn: s.f.moving ? 0.22 : 0, put: line({ man: p.v.share < 0.24 ? 470 : p.v.share >= 0.44 ? 860 : 700 }), gag };
}
/** a round plate from straight above, 860 px across: everybody a hat and two shoes on its rim */
function plate(u: ReturnType<typeof unitsOf>): Put[] { return u.slice(0, 7).map((q, i, l) => { const a = Math.PI * (0.5 + (2 * i) / l.length); return { who: q.who, x: Math.round(540 + Math.cos(a) * 270), y: Math.round(900 + Math.sin(a) * 270), h: q.on.length ? 230 : 170, as: "hat" as const, ...(q.on.length ? { on: q.on } : {}) }; }); }

const f = { yaw: 0 }, side = { yaw: 62 };
export const own = styleOwn({
  id: "rubberHose", projection: "drum", cutOn: "beat", lens: 22, lean: 0, face: 0.42,
  // the band's own beats, on the frames of the whole reel; the first of a bar is the strong one
  ticks: (s) => beatsIn(beatMap(s.c.t), s.first, s.frames).map((b) => ({ at: b.at / s.fps, kind: "beat" as const, strong: b.bar })),
  pages: [
    { id: "funnel-chase", on: (s, p) => s.is === "chase" && mid(s, p), love: 3, cells: [1, 3], looks: [{ ...side, share: 0.22, who: "all", move: { kind: "track", amount: 0.75 } }, { yaw: 0, pitch: 24, share: 0.14, who: "all" }, { yaw: -62, share: 0.24, who: "all", move: { kind: "track", amount: 0.75 } }] },
    { id: "wall-of-water", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 3], looks: [{ ...f, share: 0.26, who: "all" }, { ...side, pitch: -14, share: 0.13, who: "all" }, { ...f, pitch: 20, share: 0.17, who: "all" }] },
    { id: "wrung-out", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1, looks: [{ ...f, share: 0.36, who: "ab" }, { ...side, share: 0.26, who: "all" }] },
    { id: "climbing-stairs", on: during("space"), love: 2.5, looks: [{ ...f, pitch: -14, share: 0.24, who: "a" }, { ...side, share: 0.14, who: "all", move: { kind: "crane", amount: 1 } }, { ...f, pitch: 20, share: 0.2, who: "a" }] },
    { id: "under-the-drum", on: during("water"), love: 2.5, looks: [{ ...side, share: 0.28, who: "ab", move: { kind: "track", amount: 0.18 } }, { ...f, share: 0.16, who: "all" }, { yaw: -62, share: 0.34, who: "a" }] },
    { id: "goalpost-ducks", on: during("sport"), love: 2.5, looks: [{ ...f, share: 0.24, who: "all" }, { ...f, pitch: 75, share: 0.14, who: "all" }, { ...f, share: 0.4, who: "a" }] },
    { id: "eight-beat-round", on: during("fight"), love: 2.5, cells: [1, 3], hold: true, step: 2, looks: [{ ...f, share: 0.36, who: "ab" }] },
    { id: "eyes-in-the-dark", on: (s, p) => s.is === "fear" && mid(s, p) && people(s, p) > 0, love: 1.1, looks: [{ ...f, share: 0.3, who: "a" }, { ...f, share: 1.2, who: "a" }] },
    { id: "eight-beat-gag", on: (s, p) => mid(s, p) && !s.grave && s.is !== "chase" && !s.f.moving && has(p, "deed", "contact", "talk", "result"), love: 0.85, cells: [1, 3], hold: true, step: 2.4, looks: [{ ...f, share: 0.36, who: "ab" }] },
    { id: "seesaw-talk", on: (s, p) => plainTalk(s, p) && people(s, p) > 1, love: 0.9, looks: [{ ...f, share: 0.42, who: "ab" }, { ...side, share: 0.3, who: "ab" }] },
    { id: "turning-road", on: (s, p) => s.f.moving && s.is !== "chase" && mid(s, p), love: 1, looks: [{ ...side, share: 0.2, who: "all", move: { kind: "track", amount: 0.22 } }, { ...f, pitch: 75, share: 0.13, who: "all" }, { ...side, share: 0.34, who: "all" }] },
    { id: "from-the-boots-up", on: (s, p) => mid(s, p) && has(p, "turn") && !s.f.moving && people(s, p) > 0, love: 0.9, looks: [{ ...f, pitch: -16, share: 0.46, who: "a" }, { ...f, share: 0.26, who: "ab" }] },
    { id: "hats-on-a-plate", on: (s, p) => mid(s, p) && has(p, "place", "crowd") && !s.f.moving, love: 0.8, looks: [{ ...f, pitch: 75, share: 0.13, who: "all" }, { ...f, share: 0.36, who: "ab" }] },
    { id: "curtain-stage", on: (s, p) => hook(s, p), love: 0.8, looks: [{ ...f, share: 0.22, who: "all" }, { ...side, share: 0.38, who: "a" }] },
    { id: "prop-bow", on: (s, p) => hook(s, p) && hasThing(s, p), love: 0.95, looks: [{ ...f, share: 0.26, who: "th", by: "thing" }, { ...f, share: 0.36, who: "ab" }] },
    { id: "shoes-first", on: (s, p) => hook(s, p) && only(p, "hook") && people(s, p) > 0, love: 0.9, looks: [{ ...f, pitch: -12, share: 0.44, who: "a" }, { ...f, share: 0.26, who: "ab" }] },
    { id: "hole-in-the-dark", on: (s, p) => hook(s, p) && !s.f.moving, love: 0.9, looks: [{ ...f, share: 0.4, who: "a" }, { ...f, share: 0.24, who: "all" }] },
    { id: "iris-on-the-tail", on: close, love: 0.95, looks: [{ ...f, share: 0.36, who: "ab" }, { ...f, share: 0.18, who: "a" }] },
    { id: "everybody-band", on: (s, p) => close(s, p) && !s.grave && (s.is === "none" || s.is === "sport") && !runs(s) && !ran(s) && !wet(s), love: 0.9, looks: [{ ...f, share: 0.38, who: "ab" }, { ...side, share: 0.24, who: "all" }] },
  ],
  draw: (s, pics, had, keys) => { const m = beatMap(s.c.t), b = beatIn(m, s.first); return sheet<HosePic, Hose>(s, pics, had, keys, (p) => picture(s, p), () => ({ beat: { T: m.T, perBar: m.perBar, ...b }, bounce: s.real ? 0 : s.grave ? 0.25 : s.is === "fear" ? 0.1 : wet(s) || s.is === "flood" ? 0.4 : 1, ...(s.grave ? {} : { faces: true as const }), ...isOf(s), ...(caughtOf(s) ? { caught: caughtOf(s)! } : {}), ...(joyOf(s) !== undefined ? { joy: joyOf(s)! } : {}), ...(s.real ? { real: 1 as const } : s.grave ? { grave: 1 as const } : {}), ...(s.opening ? { open: 1 as const } : {}), ...(s.ending ? { end: 1 as const } : {}) })); },
});
