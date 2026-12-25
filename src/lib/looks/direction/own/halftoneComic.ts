import { boxesAt, type Box, type Lay } from "../../../../remotion/stage/styles/halftoneComic/panels";
import type { InkId } from "../../../../remotion/stage/styles/halftoneComic/mood";
import { close, during, has, hasThing, hook, mid, only, people, plainTalk, styleOwn, type Look, type Pic, type Sc } from "./kit";

/**
 * The page designer: small, small, small, HUGE. A scene is a page: each of its pictures lays one more panel down, the
 * earlier ones stay, small and frozen on their last drawing, and the paper between them says how much time went by. So a
 * long talk in one room is a page that fills up, never one face after another. Where the panels lie: stage/styles/halftoneComic/panels.ts.
 *
 *   { pages: [{ id: "chase-strips", t: 0, d: 0.6, lay: "strips", from: "left", gap: "paper", panels: [{ r: [26, 26, 1028, 1868], t: 0, key: 0, gutter: 0, slant: 12 }, ...] }] }
 */
export type Panel = { /** x, y, width, height while it is the live one */ r: Box; t: number; /** the picture of the page it shows */ key: number; /** px of paper before it: 12 the same second, 28 moments later, 60 much later */ gutter: number; slant: number; /** whoever is in it breaks out over its edge */ out?: 1; /** it stands for long: after a while the page lays the face of whoever it is about beside it */ long?: 1 };
export type ComicPage = { id: string; t: number; d: number; lay: Lay; /** the side the panels slide in from, in 6 frames */ from: "left" | "right" | "below"; /** between the panels: paper, or black where nobody knows */ gap: "paper" | "black"; panels: Panel[]; /** the joke: one of the panels on the page comes loose and hangs crooked */ wrong?: 1; /** the few inks the page is printed in (stage/styles/halftoneComic/mood.ts) */ inks: InkId };
export type ComicOwn = { pages: ComicPage[] };

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const LAY: Record<string, Lay> = { "chase-strips": "strips", "water-line": "strips", "small-small-huge": "splash", splash: "splash", "scene-and-inset": "inset", "held-object": "inset", "shrinking-panels": "shrink", "white-below": "below", "tall-tower": "column", worm: "splash", "blow-by-blow": "splash", "kick-and-map": "splash", "eye-strip": "strips", "deep-strips": "strips", "ride-strips": "strips" };
/** the inks go by what happens, and in plain scenes by the place, so a room keeps its colour; a long fight or match burns every other scene only, and what ends one is told softly */
const airless = (s: Sc) => s.is === "space" || !s.f.indoor && Object.keys(s.f.shot.actors ?? {}).some((id) => s.c.staging.cast?.some((c) => c.id === id && /astronaut|cosmonaut/i.test(String((c as { role?: string }).role ?? ""))));
const inksOf = (s: Sc): InkId => (airless(s) ? "space" : s.is === "fear" || s.is === "water" || s.is === "flood" || s.real && !s.ending ? "cold" : (s.is === "fight" || s.is === "chase" || s.is === "sport") && !s.ending && s.turn[0] % 2 === 0 ? "hot" : s.grave || s.ending && s.turn[1] > 1 ? "tender" : (["sun", "mint", "rose"] as const)[(Math.trunc(s.f.shot.set ?? 0) + Math.trunc(Math.abs(Number(s.c.staging.seed) || 0))) % 3]);
function pageOf(s: Sc, l: Pic[], nth: number): ComicPage {
  const n = l.length, end = l[n - 1].t + l[n - 1].d, id = l.find((p) => LAY[p.id] && LAY[p.id] !== "below")?.id ?? l.at(-1)!.id, dir = (s.f.shot.travel?.dir ?? 1) < 0 ? "right" as const : "left" as const, hot = s.is === "chase" || s.is === "fight" || s.is === "sport", dark = s.is === "fear" || s.is === "water";
  const last = l[n - 1], close = last.id === "white-below" || !!last.m && last.m.purpose === "close-out", big = last.v.share >= 0.44 && last.v.frame.length === 1, thing = last.v.by === "thing";
  // the shape of the page: what the moment asks for, and else another one than the page before
  let lay: Lay = n === 1 ? (last.id === "white-below" ? "below" : "single") : close && !thing ? "below" : LAY[id] ?? (big ? (["corner", "tiers", "column"] as const)[nth % 3] : l.at(-1)!.v.frame.length > 1 || last.v.share < 0.3 ? "tiers" : (["tiers", "column"] as const)[nth % 2]);
  if (lay === "column" && n < 3) lay = "tiers"; if (lay === "inset" && !thing) lay = "tiers"; if (lay === "column" && last.v.frame.length > 1) lay = "tiers";
  const slant = s.grave || lay === "column" || lay === "below" ? 0 : hot ? 34 : lay === "inset" ? 6 : 13, joke = l.findIndex((p) => p.m?.joke);
  const panels = l.map((p, i): Panel => { const wait = i ? p.t - l[i - 1].t : 0, gutter = i ? (hot ? 14 : s.grave ? 34 : wait * s.sec > 4 ? 40 : 24) : 0; return { r: boxesAt(lay, n, i, gutter || 24)[i]!.map(Math.round) as Box, t: p.t, key: i, gutter, slant, ...(i && i === n - 1 && !s.grave && lay !== "inset" && lay !== "below" && p.v.frame.length < 3 && (hot || nth % 2 === 0) ? { out: 1 as const } : {}) }; });
  // no picture stands for more than two and a half seconds: the page may answer with the face of whoever it is about (page.tsx lays it down)
  if (last.d * s.sec > 2.6 && n < 4 && last.v.frame.length > 0 && !thing && last.v.share < 0.42 && !s.f.moving && lay !== "below" && lay !== "inset" && lay !== "shrink") panels[n - 1].long = 1;
  return { id, inks: inksOf(s), t: l[0].t, d: r3(end - l[0].t), lay, from: lay === "column" ? "below" : dir, gap: dark ? "black" : "paper", panels, ...(joke > 0 && n > 2 && !s.grave ? { wrong: 1 as const } : {}) };
}
/** a scene's pictures in pages of two to four: those that belong together stay together, and one alone is a splash */
function pagesOf(s: Sc, pics: Pic[]): ComicPage[] {
  const runs: Pic[][] = []; for (let i = 0; i < pics.length; ) { const n = Math.max(1, pics[i].of); runs.push(pics.slice(i, i + n)); i += n; }
  const out: Pic[][] = []; for (const r of runs) { const p = out.at(-1); if (p && p.length + r.length <= (s.f.crowd ? 3 : 4) && !(p.length >= 3 && r.length === 1 && pics.length > 5)) p.push(...r); else out.push([...r]); }
  // (a last picture is not left alone when the page before can spare it one)
  if (out.length > 1 && out.at(-1)!.length === 1 && out.at(-2)!.length > 2) out.at(-1)!.unshift(out.at(-2)!.pop()!);
  return out.map((l, i) => pageOf(s, l, s.c.scene + i));
}
const strip = (yaw: number, share: number, who: Look["who"], more: Partial<Look> = {}): Look => ({ yaw, share, who, by: "panel", ...more });
export const own = styleOwn({
  id: "halftoneComic", projection: "lens", cutOn: "hit", lens: 40, lean: -0.06, face: 0.36,
  // every contact is a place to cut, and a panel may land a little before it
  ticks: (s) => (s.f.shot.actions ?? []).flatMap((a) => [{ at: a.t * s.sec, kind: "hit" as const, strong: true }, { at: a.t * s.sec - 8 / 30, kind: "hit" as const }]),
  pages: [
    { id: "chase-strips", on: during("chase"), love: 3, cells: [1, 3], step: 0.6, looks: [strip(64, 0.2, "all"), strip(-20, 0.4, "a", { pitch: -12, fov: 48 }), strip(146, 0.3, "a"), { yaw: 24, pitch: 38, share: 0.16, who: "all", by: "panel" }] },
    { id: "water-line", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 3], looks: [strip(10, 0.24, "all"), strip(40, 0.4, "a", { pitch: -10 }), strip(-30, 0.18, "all", { pitch: 26 })] },
    { id: "what-is-left", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1.2, looks: [strip(24, 0.2, "all", { pitch: 34 }), strip(-16, 0.4, "ab")] },
    { id: "tall-tower", on: during("space"), love: 2.5, looks: [strip(16, 0.3, "a", { pitch: -16, fov: 48 }), strip(50, 0.18, "all"), strip(-20, 0.34, "a", { pitch: 22 })] },
    { id: "deep-strips", on: during("water"), love: 2.5, looks: [strip(20, 0.3, "ab"), strip(70, 0.16, "all"), strip(-24, 0.42, "a", { pitch: -8 })] },
    { id: "kick-and-map", on: (s, p) => during("sport")(s, p) && !s.ending, love: 2.5, cells: [1, 3], step: 0.75, looks: [strip(20, 0.32, "a", { pitch: -14, fov: 48 }), strip(24, 0.15, "all", { pitch: 38 }), strip(-34, 0.36, "ab")] },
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
  draw: (s, pics): ComicOwn => ({ pages: pagesOf(s, pics) }),
});
