import { close, during, has, hasThing, hook, isStrict, mid, only, people, plainTalk, styleOwn, type Look, type Pic, type Sc } from "./kit";

/**
 * The page designer: small, small, small, HUGE. A page is a stack of panels; each picture of it adds one, the earlier ones
 * stay frozen on their last drawing, and the white between two panels says how much time went by. Everything lies in px of
 * 1080 x 1920, and every panel names the picture whose camera it shows.
 *
 *   { pages: [{ id: "chase-strips", t: 0, d: 0.6, lay: "tiers", from: "left", panels: [{ r: [0, 0, 1080, 628], t: 0, key: 0, gutter: 0, slant: 5 }, ...] }] }
 */
export type Panel = { /** x, y, width, height */ r: [number, number, number, number]; t: number; /** the picture of the page it shows */ key: number; /** px of paper above it: 12 the same second, 28 moments later, 64 much later */ gutter: number; slant: number; /** what may break out over the edge */ out?: "foot" | "fist" | "wheel" };
export type ComicPage = { id: string; t: number; d: number; lay: "tiers" | "splash" | "inset" | "strips" | "single" | "below"; /** the side the panels slide in from, in 6 frames */ from: "left" | "right" | "below"; /** ink between the panels: paper, or black where nobody knows */ gap: "paper" | "black"; panels: Panel[]; /** a line of water across all panels, px high, one height a panel; it carries the gutters away in the last */ rise?: number[]; /** a hit: black and paper turn round for two frames */ impact?: number };
export type ComicOwn = { pages: ComicPage[] };

const round = Math.round;
/** heights of stacked panels with their gutters; never under 420 px */
function tiers(shares: readonly number[], gutter: number, slant: number, top = 0, h = 1920): Pick<Panel, "r" | "gutter" | "slant">[] {
  const free = h - gutter * (shares.length - 1), sum = shares.reduce((a, b) => a + b, 0); let y = top;
  return shares.map((q, i) => { const tall = i === shares.length - 1 ? top + h - y : round((free * q) / sum), p = { r: [0, round(y), 1080, tall] as Panel["r"], gutter: i ? gutter : 0, slant: i % 2 ? -slant : slant }; y += tall + gutter; return p; });
}
function pageOf(s: Sc, l: Pic[]): ComicPage {
  const n = l.length, id = l[0].id, dir = (s.f.shot.travel?.dir ?? 1) < 0 ? "right" as const : "left" as const, acts = (s.f.shot.actions ?? []).filter((a) => (a.kind === "hit" || a.kind === "kick") && a.t >= l[0].t && a.t < l[n - 1].t + l[n - 1].d), hot = s.is === "chase" || s.is === "fight" || s.is === "sport", gutter = hot ? 12 : s.grave ? 34 : 28, slant = s.grave ? 0 : hot ? 7 : 2, base = { id, t: l[0].t, d: Math.round((l[n - 1].t + l[n - 1].d - l[0].t) * 1000) / 1000, from: dir as ComicPage["from"], gap: s.is === "fear" ? "black" as const : "paper" as const, ...(acts[0] && !s.grave ? { impact: Math.round(acts[0].t * 1000) / 1000 } : {}) };
  const full = (p: Pic, key: number): Panel => ({ r: [0, 0, 1080, 1920], t: p.t, key, gutter: 0, slant: 0 }), put = (shape: Pick<Panel, "r" | "gutter" | "slant">[]): Panel[] => shape.map((q, i) => ({ ...q, t: l[i].t, key: i }));
  if (n === 1) return { ...base, lay: "single", panels: [full(l[0], 0)] };
  switch (id) {
    // three strips that land on wheels, a hand, a mirror, and then the whole street over all of them
    case "chase-strips": return { ...base, lay: n > 2 ? "splash" : "strips", panels: n > 2 ? [...put(tiers([1, 0.85, 0.72].slice(0, n - 1), 12, 8)), full(l[n - 1], n - 1)].map((q, i) => (i === 1 ? { ...q, out: "wheel" as const } : q)) : put(tiers([1, 0.85], 12, 8)) };
    case "water-line": return { ...base, lay: "strips", panels: put(tiers(l.map(() => 1), 28, 0)), rise: s.stage === "before" ? l.map((_, i) => 90 - 30 * i) : [30, 90, 260, 420].slice(0, n), from: "below" };
    case "small-small-huge": case "splash": return { ...base, lay: "splash", panels: id === "splash" ? [full(l[0], 0), ...put(tiers(l.map(() => 1), gutter, slant)).slice(1).map((q) => ({ ...q, r: [60, 1240, 960, 560] as Panel["r"] }))] : [...put(tiers(l.slice(1).map(() => 1), gutter, slant)), full(l[n - 1], n - 1)] };
    case "scene-and-inset": case "held-object": return { ...base, lay: "inset", panels: [full(l[0], 0), ...l.slice(1).map((p, i): Panel => ({ r: [round(110 + 60 * i), 1010 - 0 * i, 820, 640], t: p.t, key: i + 1, gutter: 16, slant: s.grave ? 0 : -2 }))] };
    case "shrinking-panels": return { ...base, lay: "strips", panels: put(tiers([640, 460, 420].slice(0, n), 40, 0)) };
    case "white-below": return { ...base, lay: "below", panels: [full(l[0], 0), ...l.slice(1).map((p, i): Panel => ({ r: [0, 0, 1080, 1536], t: p.t, key: i + 1, gutter: 0, slant: 0 }))] };
    case "tall-tower": return { ...base, lay: "tiers", from: "below", panels: l.map((p, i) => ({ r: n === 2 ? [0, i ? 0 : 1120, 1080, i ? 1092 : 800] : [0, [1340, 660, 0][i], 1080, [580, 652, 632][i]], t: p.t, key: i, gutter: i ? 28 : 0, slant: 0 })) as Panel[] };
  }
  const still = !!l.some((p) => p.m?.joke) && !s.grave; return { ...base, lay: "tiers", panels: put(tiers(still ? l.map(() => 1) : l.map((p) => (isStrict(p.m!) ? 1.35 : 1)), gutter, still ? 0 : slant)).map((q, i) => (hot && i === 1 ? { ...q, out: "foot" as const } : q)) };
}
const strip = (yaw: number, share: number, who: Look["who"], more: Partial<Look> = {}): Look => ({ yaw, share, who, by: "panel", ...more });
export const own = styleOwn({
  id: "halftoneComic", projection: "lens", cutOn: "hit", lens: 40, lean: -0.06, face: 0.36,
  // every contact is a place to cut, and a panel may land a little before it
  ticks: (s) => (s.f.shot.actions ?? []).flatMap((a) => [{ at: a.t * s.sec, kind: "hit" as const, strong: true }, { at: a.t * s.sec - 8 / 30, kind: "hit" as const }]),
  pages: [
    { id: "chase-strips", on: during("chase"), love: 3, cells: [1, 3], step: 0.7, looks: [strip(64, 0.2, "all"), strip(-20, 0.4, "a", { pitch: -12, fov: 48 }), strip(146, 0.3, "a"), { yaw: 24, pitch: 38, share: 0.16, who: "all", by: "panel" }] },
    { id: "water-line", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 3], looks: [strip(10, 0.24, "all"), strip(40, 0.4, "a", { pitch: -10 }), strip(-30, 0.18, "all", { pitch: 26 })] },
    { id: "what-is-left", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1.2, looks: [strip(24, 0.2, "all", { pitch: 34 }), strip(-16, 0.4, "ab")] },
    { id: "tall-tower", on: during("space"), love: 2.5, looks: [strip(16, 0.3, "a", { pitch: -16, fov: 48 }), strip(50, 0.18, "all"), strip(-20, 0.34, "a", { pitch: 22 })] },
    { id: "deep-strips", on: during("water"), love: 2.5, looks: [strip(20, 0.3, "ab"), strip(70, 0.16, "all"), strip(-24, 0.42, "a", { pitch: -8 })] },
    { id: "kick-and-map", on: during("sport"), love: 2.5, cells: [1, 3], step: 0.75, looks: [strip(20, 0.32, "a", { pitch: -14, fov: 48 }), strip(24, 0.15, "all", { pitch: 38 }), strip(-40, 0.38, "ab")] },
    { id: "blow-by-blow", on: during("fight"), love: 2.8, cells: [1, 3], step: 0.75, looks: [strip(60, 0.34, "ab"), strip(-18, 0.38, "ab", { pitch: -14, fov: 48 }), strip(20, 0.24, "all", { pitch: 34 })] },
    { id: "shrinking-panels", on: during("fear"), love: 1.3, looks: [strip(20, 0.34, "ab"), strip(-34, 0.5, "a"), strip(10, 0.2, "all", { pitch: 28 })] },
    { id: "ride-strips", on: (s, p) => s.f.moving && s.is !== "chase" && mid(s, p), love: 1.25, looks: [strip(62, 0.2, "all"), strip(-24, 0.36, "all", { pitch: -10 }), strip(20, 0.15, "all", { pitch: 34 })] },
    { id: "talk-tiers", on: (s, p) => plainTalk(s, p) && people(s, p) > 0, love: 1.3, cells: [1, 3], looks: [strip(18, 0.32, "ab"), strip(-30, 0.52, "a"), strip(34, 0.4, "b", { pitch: 10 })] },
    { id: "small-small-huge", on: (s, p) => mid(s, p) && has(p, "turn", "contact", "scale") && !s.f.moving, love: 1.35, cells: [1, 3], looks: [strip(20, 0.34, "ab"), strip(-26, 0.5, "a"), strip(12, 0.32, "ab", { pitch: -16, fov: 46 })] },
    { id: "scene-and-inset", on: (s, p) => mid(s, p) && has(p, "thing") && hasThing(s, p), love: 1.3, looks: [strip(20, 0.32, "ab"), { yaw: -14, pitch: 18, share: 0.3, who: "th", by: "thing" }] },
    { id: "deed-tiers", on: (s, p) => mid(s, p) && has(p, "deed", "place", "result") && !s.f.moving && s.is !== "chase", love: 1.15, cells: [1, 3], looks: [strip(24, 0.26, "all", { pitch: 14 }), strip(-22, 0.42, "a", { pitch: -8 }), strip(40, 0.34, "ab")] },
    { id: "splash", on: (s, p) => hook(s, p), love: 1.05, looks: [strip(18, 0.28, "ab", { pitch: -18, fov: 46 }), strip(-24, 0.42, "a")] },
    { id: "eye-strip", on: (s, p) => hook(s, p) && only(p, "hook") && people(s, p) > 0, love: 1.05, looks: [strip(8, 0.6, "a", { fov: 28 }), strip(28, 0.28, "all", { pitch: 18 })] },
    { id: "worm", on: (s, p) => hook(s, p) && !s.f.indoor, love: 1, looks: [strip(16, 0.34, "ab", { pitch: -18, fov: 46 }), strip(-20, 0.24, "all", { pitch: 26 })] },
    { id: "white-below", on: close, love: 1.15, looks: [strip(-20, 0.36, "ab"), strip(24, 0.24, "all", { pitch: 14 })] },
    { id: "held-object", on: (s, p) => close(s, p) && hasThing(s, p), love: 1.15, looks: [strip(20, 0.32, "ab"), { yaw: -10, pitch: 18, share: 0.28, who: "th", by: "thing" }] },
  ],
  draw: (s, pics): ComicOwn => { const pages: ComicPage[] = []; for (let i = 0; i < pics.length; ) { const n = pics[i].of; pages.push(pageOf(s, pics.slice(i, i + n))); i += n; } return { pages }; },
});
