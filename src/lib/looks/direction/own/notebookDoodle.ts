import { eyeOf, rideRow, row, sheet, touching, unitsOf, type FlatPic, type Put } from "./flat";
import { close, during, has, hasThing, hook, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";

/**
 * A ten-year-old with a pen. He has a PAGE and no camera: the next thing is drawn further along the same page and the page
 * slides to it, so a scene becomes a trail one can look back at. Feet stand on the ruled lines. Low and high are sizes (the
 * boss is drawn far too big, the one who is ashamed far too small), a place from above is a map with its houses tipped over,
 * near is the same thing drawn again, bigger, beside itself; and the red pen comments, corrects and measures.
 *
 *   { page: 2, turned: true, pics: [{ t: 0, d: 0.4, id: "rule-road", eye: "level", lay: "road", go: [0, 0], rules: { n: [7, 13, 19], does: "road" }, put: [...], notes: [{ t: 0.2, kind: "arrow", to: "tom"}] }] }
 */
export type Note = { t: number; kind: "arrow" | "ring" | "cross" | "measure" | "underline" | "tick" | "vs" | "xray"; to?: string; /** metres, for a measure, one correction after the other */ m?: number[] };
export type PagePic = FlatPic & {
  lay: "rule" | "road" | "map" | "stand" | "bigsmall" | "again" | "house" | "margin" | "navy" | "whole" | "bare" | "scribble";
  /** where on the page this is drawn, in px from where the scene began: the page slides there */ go: [number, number];
  /** which ruled lines count (y = 130 + 62 n) and what they do */ rules?: { n: number[]; does: "road" | "stand" | "end" | "rubbed" | "waves" }; notes?: Note[]; /** drawn 3 to 5 times bigger in this box: middle, width, height */ bigger?: [number, number, number, number]; /** how much of it the pen still has to draw when it begins */ pen?: number;
};
export type Trail = { /** which page of the notebook, and whether it was just turned to */ page: number; turned?: true; /** nothing to scrawl about */ grave?: true; /** danger, a chase, a fight: he does not scrawl in the margin meanwhile */ tense?: true; /** the mark the line itself ends on */ punct?: "?" | "!"; pics: PagePic[] };

export const ruleY = (n: number): number => 130 + 62 * n;
const L = 130, R = 990, FOOT = ruleY(21);
/** the red pen points only at who the line itself names */
const named = (s: Sc, who?: string): boolean => { const n = String((s.c.t.characters ?? []).find((c) => c.id === who)?.name ?? "").trim().split(/\s+/).filter((w) => w.length > 1), l = s.f.line.toLowerCase(); return n.some((w) => l.includes(w.toLowerCase())); };
const BLOWS = /\b(?:punch|hook|jab|uppercut|kick|struck|hits?\b|smack|slapp|knocked|whack|bump|bang(?:s|ed)\b)|ঘুষি|লাথি|ঠুক|চড়|থাপ্পড়/i;
/** who takes a blow in this picture, and when: a hit on the record, or a line that tells one and somebody who starts at it */
function blowIn(s: Sc, p: Pic): { t: number; who: string } | null {
  const inside = (t: number) => t >= p.t && t < p.t + p.d, at = (t: number) => Math.round(t * 1000) / 1000, a = (s.f.shot.actions ?? []).find((x) => x.kind === "hit" && x.to && x.result !== "miss" && s.f.here.includes(x.to) && inside(x.t)); if (a) return { t: at(a.t), who: a.to! };
  if (!BLOWS.test(s.f.line)) return null; for (const who of p.v.frame) { const k = (s.f.shot.actors?.[who] ?? []).find((q) => q.t > 0 && inside(q.t) && q.mood === "shock"); if (k) return { t: at(k.t), who }; } return null;
}
/** the red pen: at most two notes in a picture, none where it hurts */
function notesOf(s: Sc, p: Pic, lay: PagePic["lay"]): Note[] | undefined {
  if (s.grave && !(s.is === "flood")) return undefined; const who = p.v.frame[0], at = Math.round((p.t + p.d * 0.45) * 1000) / 1000, out: Note[] = [];
  // (in a real flood he measures nothing he does not know)
  if (lay === "stand" && !(p.n && s.stage === "before")) out.push({ t: at, kind: "measure", ...(s.real ? {} : { m: s.stage === "before" ? [5] : [5, 12, 30] }) }); if (s.grave) return out.length ? out : undefined;
  // a blow that lands on somebody: for a moment he draws their bones
  const blow = blowIn(s, p); if (blow) return [{ t: blow.t, kind: "xray", to: blow.who }];
  if (lay === "bigsmall") return undefined; else if (lay === "map" && who && named(s, who)) out.push({ t: at, kind: "cross", to: who }); else if (s.is === "fight" && p.v.frame.length > 1) out.push({ t: p.t, kind: "vs" });
  else if (p.v.by === "note" && who && named(s, who)) out.push({ t: at, kind: "arrow", to: who }); else if (lay === "again" && p.m?.thing) out.push({ t: at, kind: "ring", to: p.m.thing }); else if (p.m?.joke && who && named(s, who)) out.push({ t: at, kind: "arrow", to: who });
  return out.length ? out : undefined;
}
function picture(s: Sc, p: Pic, i: number): PagePic {
  const eye = eyeOf(p), u = unitsOf(s, p), touch = touching(p), line = (o: Partial<Parameters<typeof row>[1]> = {}): Put[] => row(u, { l: L, r: R, y: FOOT, man: u.length > 2 ? 440 : 520, touch, most: 700, ...o });
  // right, down to the next free place, back to the left: the trail
  const go: [number, number] = [[0, 860, 860, 0][i % 4], Math.floor(i / 2) * 760], done = (x: Omit<PagePic, "t" | "d" | "id" | "eye" | "go" | "notes"> & { eye?: PagePic["eye"]; go?: [number, number] }): PagePic => { const notes = notesOf(s, p, x.lay); return { t: p.t, d: p.d, id: p.id, ...(p.n ? { n: p.n } : {}), eye, go, ...x, ...(notes ? { notes } : {}) }; };
  switch (p.id) {
    case "rule-road": case "road-rubbed-out": { const n = [7, 13, 19], now = p.n % 3, back = now === 1, us = back ? [...u].reverse() : u; return done({ eye: "level", lay: "road", go: [0, now * 120], rules: { n, does: p.id === "road-rubbed-out" ? "rubbed" : "road" }, put: [...Array.from({ length: now }, (_, k) => row(u, { l: L, r: R, y: ruleY(n[k]), man: 170, most: 210, gap: [300, 180][k], as: "past" })).flat().slice(0, 4), ...row(us.map((q) => ({ ...q, face: (q.face * (back ? -1 : 1)) as 1 | -1 })), { l: L, r: R, y: ruleY(n[now]), man: 250, most: 300, gap: [300, 180, 70][now] })] }); }
    case "tipped-town": case "tipped-chase": if (eye === "top") return done({ lay: "map", rules: { n: [6, 21], does: "road" }, put: map(u) }); break;
    case "lines-stand-up": return p.n === 0 ? done({ eye: "far", lay: "stand", rules: { n: [21, 20, 19], does: "stand" }, put: line({ man: 300 }) }) : p.n === 1 ? done({ eye: "low", lay: "stand", rules: { n: [21, 18, 15, 12, 9, 6], does: "stand" }, put: line({ r: 470, man: 170, most: 220 }) }) : done({ eye: "high", lay: "map", rules: { n: [6, 21], does: "waves" }, put: map(u) });
    case "wet-page": return done({ lay: "bare", rules: { n: [21], does: "waves" }, put: line({ man: 400 }) });
    case "off-the-page": return done({ eye: p.n ? "far" : "low", lay: p.n ? "navy" : "rule", go: [0, -900 * p.n], put: line({ man: p.n ? 300 : 460, y: p.n ? 1000 : FOOT }) });
    case "under-the-rule": return done({ lay: "rule", rules: { n: [6], does: "waves" }, put: line({ y: ruleY([15, 19, 12][Math.min(2, p.n)]), man: 380 }) });
    case "drawn-match": if (eye === "top") return done({ lay: "map", rules: { n: [5, 22], does: "road" }, put: map(u) }); break;
    case "scribble-grows": return done({ lay: "scribble", put: line({ man: p.n ? 260 : 460, l: p.n ? 520 : L }), rules: { n: [21], does: "end" } });
    case "scribble-fight": return done({ lay: p.n === 1 ? "scribble" : "rule", put: line({ man: 520 }) });
    case "wrong-drawing": case "title-in-the-way": return done({ lay: "rule", pen: p.n ? 0 : 0.35, put: line({ man: p.n ? 520 : 480 }) });
    case "shoes-drawn-first": return done({ lay: "rule", pen: p.n ? 0 : 0.8, put: line({ man: 560 }) });
    case "whole-page": if (p.n) return done({ eye: "far", lay: "whole", go: [0, 0], put: line({ man: 360, y: ruleY(17) }) }); break;
    case "pen-taken": if (p.n) return done({ lay: "bare", pen: 0.5, put: line({ man: 760, most: 860 }) }); break;
    case "last-word": if (p.n) return done({ lay: "bare", pen: 0.6, put: line({ man: 780, most: 880 }) }); break;
  }
  const riding = s.f.moving && eye !== "top" && eye !== "near" ? rideRow(u, p, { l: L, r: R, y: FOOT, man: 520, line: (y) => ruleY(Math.round((y - 130) / 62)) }) : null; if (riding) return done({ lay: "rule", put: riding });
  if (eye === "top") return done({ lay: "map", rules: { n: [6, 21], does: "road" }, put: map(u) });
  if (eye === "near") return done({ lay: "again", bigger: [560, 760, 780, 700], put: line({ man: 260, y: ruleY(22) }) });
  if (p.v.share <= 0.16 && !s.f.moving && u.length) return done({ eye: "low", lay: "bigsmall", put: scale(u, p) });
  return done({ lay: "rule", put: line({ man: eye === "far" ? 260 : p.v.share >= 0.36 ? 640 : p.v.share < 0.24 ? 400 : 520 }) });
}
/** the way goes from the lower left to the upper right in two bends; people stay side view, as children draw them */
function map(u: ReturnType<typeof unitsOf>): Put[] { const at = [[300, 1460], [560, 1130], [760, 800], [820, 500], [240, 900], [840, 1360], [300, 560]]; return u.slice(0, 7).map((q, i) => ({ who: q.who, x: at[i][0], y: at[i][1], h: q.on.length ? 210 : 160, face: q.face, ...(q.on.length ? { on: q.on } : {}) })); }
/** he feels small: the other one is drawn much too big */
function scale(u: ReturnType<typeof unitsOf>, p: Pic): Put[] { const small = u.filter((q) => q.who === p.v.frame[0] || q.on.includes(p.v.frame[0])), big = u.filter((q) => !small.includes(q)); return big.length ? [...row(big, { l: 400, r: R, y: FOOT, man: 1040, most: 1080 }), ...row(small, { l: L, r: 340, y: FOOT, man: 170, most: 210 })] : row(small, { l: L, r: 420, y: FOOT, man: 170, most: 210 }); }

const side = { yaw: 62 };
export const own = styleOwn({
  id: "notebookDoodle", projection: "page", cutOn: "word", lens: 20, lean: -0.18, face: 0.42,
  // where the pen is lifted: a moment after an act is drawn
  ticks: (s) => (s.f.shot.actions ?? []).map((a) => ({ at: a.t * s.sec + 0.2, kind: "stroke" as const })),
  pages: [
    { id: "tipped-chase", on: (s, p) => s.is === "chase" && mid(s, p), love: 3, cells: [1, 2], looks: [{ yaw: 0, pitch: 75, share: 0.12, who: "all" }, { ...side, share: 0.18, who: "all", move: { kind: "pan", amount: 0.3 } }, { yaw: -62, share: 0.12, who: "all" }] },
    { id: "road-rubbed-out", on: (s, p) => s.is === "chase" && mid(s, p), love: 2.8, cells: [1, 3], looks: [{ ...side, share: 0.12, who: "all", move: { kind: "pan", amount: 0.3 } }, { yaw: -62, share: 0.17, who: "all", move: { kind: "pan", amount: -0.3 } }, { ...side, share: 0.12, who: "all" }] },
    { id: "rule-road", on: (s, p) => s.f.moving && s.is !== "chase" && mid(s, p), love: 1, looks: [{ ...side, share: 0.14, who: "all", move: { kind: "pan", amount: 0.3 } }, { yaw: -62, share: 0.2, who: "all" }] },
    { id: "lines-stand-up", on: (s, p) => s.is === "flood" && s.stage !== "after" && mid(s, p), love: 3, cells: [1, 3], looks: [{ ...side, share: 0.24, who: "all" }, { ...side, share: 0.1, who: "all", by: "drawing" }, { yaw: 0, pitch: 75, share: 0.13, who: "all" }] },
    { id: "wet-page", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1, looks: [{ ...side, share: 0.3, who: "ab" }, { ...side, share: 0.18, who: "a", by: "drawing" }] },
    { id: "off-the-page", on: during("space"), love: 2.5, looks: [{ ...side, share: 0.28, who: "a" }, { ...side, share: 0.14, who: "all", by: "drawing", move: { kind: "pan", amount: 0.6 } }, { yaw: 0, share: 0.22, who: "a" }] },
    { id: "under-the-rule", on: during("water"), love: 2.5, looks: [{ ...side, share: 0.26, who: "ab" }, { ...side, share: 0.14, who: "all", by: "drawing" }, { yaw: -62, share: 0.3, who: "a" }] },
    { id: "drawn-match", on: during("sport"), love: 2.5, looks: [{ ...side, share: 0.26, who: "all" }, { yaw: 0, pitch: 75, share: 0.12, who: "all", by: "drawing" }, { ...side, share: 0.36, who: "ab" }] },
    { id: "scribble-fight", on: during("fight"), love: 2.5, cells: [1, 3], step: 0.8, looks: [{ ...side, share: 0.32, who: "ab" }, { yaw: 0, share: 0.24, who: "ab" }, { yaw: -62, share: 0.34, who: "ab" }] },
    { id: "scribble-grows", on: during("fear"), love: 1, looks: [{ ...side, share: 0.32, who: "ab" }, { ...side, share: 0.13, who: "a", by: "drawing" }] },
    { id: "trail", on: (s, p) => plainTalk(s, p), love: 0.85, looks: [{ ...side, share: 0.27, who: "ab" }, { yaw: 0, share: 0.36, who: "a" }] },
    { id: "far-too-big", on: (s, p) => mid(s, p) && has(p, "turn", "look") && !s.f.moving && people(s, p) > 1, love: 0.9, looks: [{ ...side, share: 0.28, who: "ab" }, { yaw: -62, share: 0.13, who: "ab", by: "drawing" }] },
    { id: "town-and-door", on: (s, p) => mid(s, p) && has(p, "place", "crowd") && !s.f.moving, love: 0.8, looks: [{ yaw: 0, pitch: 75, share: 0.12, who: "all" }, { ...side, share: 0.3, who: "ab" }] },
    { id: "again-but-bigger", on: (s, p) => mid(s, p) && has(p, "thing") && hasThing(s, p), love: 1, looks: [{ ...side, share: 0.28, who: "ab" }, { ...side, share: 0.3, who: "th", by: "thing" }] },
    { id: "wrong-drawing", on: (s, p) => hook(s, p) && !s.grave, love: 0.9, looks: [{ ...side, share: 0.22, who: "a", by: "drawing" }, { ...side, share: 0.32, who: "ab" }] },
    { id: "title-in-the-way", on: (s, p) => hook(s, p), love: 0.85, looks: [{ ...side, share: 0.28, who: "ab" }, { yaw: 0, share: 0.38, who: "a" }] },
    { id: "shoes-drawn-first", on: (s, p) => hook(s, p) && only(p, "hook") && people(s, p) > 0, love: 0.85, looks: [{ ...side, share: 0.38, who: "a", by: "drawing" }, { ...side, share: 0.27, who: "ab" }] },
    { id: "tipped-town", on: (s, p) => hook(s, p) && !s.f.indoor, love: 0.85, looks: [{ yaw: 0, pitch: 75, share: 0.12, who: "all" }, { ...side, share: 0.3, who: "ab" }] },
    { id: "whole-page", on: close, love: 0.9, looks: [{ ...side, share: 0.3, who: "ab" }, { yaw: 0, share: 0.22, who: "all", by: "drawing", move: { kind: "pull", amount: 0.6 } }] },
    { id: "last-word", on: close, love: 0.85, looks: [{ ...side, share: 0.32, who: "ab" }, { ...side, share: 0.18, who: "a", by: "note" }] },
    { id: "pen-taken", on: (s, p) => close(s, p) && !s.grave && people(s, p) > 0, love: 0.85, looks: [{ ...side, share: 0.26, who: "ab" }, { yaw: 0, share: 0.4, who: "a" }] },
  ],
  draw: (s, pics, had, keys) => {
    const mark = /[?!](?=["”’\s]*$)/.exec(s.f.line)?.[0]; let page = 0; for (let i = 1; i <= s.f.i; i++) if ((s.c.staging.shots[i].set ?? 0) !== (s.c.staging.shots[i - 1].set ?? 0)) page++; const turned = s.f.i > 0 && (s.f.shot.set ?? 0) !== (s.c.staging.shots[s.f.i - 1].set ?? 0);
    return sheet<PagePic, Trail>(s, pics, had, keys, (p, i) => picture(s, p, i), () => ({ page, ...(turned ? { turned: true as const } : {}), ...(s.grave ? { grave: true as const } : {}), ...(/^(?:flood|chase|fight|fear|water|space)$/.test(String(s.is)) ? { tense: true as const } : {}), ...(mark ? { punct: mark as "?" | "!" } : {}) }));
  },
});
