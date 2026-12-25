import { eyeOf, rideRow, row, sheet, touching, unitsOf, type FlatPic, type Put } from "./flat";
import { close, during, has, hasThing, hook, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";

/**
 * The storyteller's cloth. Every scene has an ADDRESS on it (the same place always the same one), every picture a layout, and
 * the border acts along. Low, high, top, near and far without a lens: what threatens or triumphs is sewn BIG over a small
 * one, who is lost is small under empty cloth, a place seen from above is laid flat with its people standing round it, what
 * counts gets a patch of its own, and what is long ago or only told is a row upstairs in outline.
 *
 *   { at: [1, 0], border: { motif: "wheel", does: "flow", t: 0, d: 1, dir: 1 },
 *     pics: [{ t: 0, d: 0.5, id: "folding-road", eye: "level", lay: "lanes", lanes: { y: [560, 1010, 1460], now: 0 }, put: [{ who: "cycle", x: 760, y: 560, h: 300, on: ["vik"] }] }] }
 */
export type Motif = "lotus" | "paddy" | "wave" | "fish" | "diamond" | "eye" | "scorpion" | "ladder" | "wheel" | "amulet" | "star" | "pen" | "flag" | "ball";
export type Border = { motif: Motif; /** flow along; count down; look at who is meant; jump (echo); the tiny people do the opposite (gossip); come loose and climb in (break); stitches vanish (unpick); the last knot (close); open like a gate */ does: "flow" | "count" | "look" | "echo" | "gossip" | "break" | "unpick" | "close" | "gate"; t: number; d: number; dir?: 1 | -1; who?: string; /** the bath the border was dyed in, by the feeling of this part of the story; and the one it had just before (it is dyed over as we look) */ dye?: Dye; was?: Dye };
export type Dye = "madder" | "indigo" | "slate" | "turmeric";
export type ClothPic = FlatPic & {
  lay: "field" | "storeys" | "lanes" | "map" | "column" | "bigsmall" | "patch" | "bare" | "rows" | "quilt" | "tree" | "medal";
  /** line of the lanes, and which one the present is in; the road joins them at their ends */ lanes?: { y: number[]; now: number };
  /** the second storey, with what is told in it */ up?: { y: [number, number]; of: "memory" | "wish" | "elsewhere" | "danger" };
  /** a patch of its own: middle, width, height */ patch?: [number, number, number, number]; /** how much of the field the great thing fills, from which side */ big?: { fills: number; from: "left" | "right" | "below" };
  /** the red thread runs to this, before the word */ thread?: string; /** stars that stay sewn, one a blow */ stars?: number; /** px of cloth that slide past in this picture: along, up */ slide?: [number, number]; pucker?: number;
};
export type Cloth = { /** column and row of this place on the whole cloth */ at: [number, number]; again?: true; border: Border; pics: ClothPic[] };

const Y = { ground: 1450, up: [160, 740] as [number, number], lanes: [560, 1010, 1460] }, L = 96, R = 984;
const SAYS: [Motif, RegExp][] = [["wave", /\b(?:river|sea|water|boat|flood|rain|tsunami)\b|নদী|সাগর|পানি|নৌকা|বন্যা|বৃষ্টি/i], ["diamond", /\b(?:money|pay|price|rent|debt|steal|stole|thief|lie|lied|bag)\b|টাকা|ভাড়া|বাকি|চোর|মিথ্যা|দাম/i], ["pen", /\b(?:letter|school|exam|book|phone|write|pen|ticket)\b|চিঠি|স্কুল|কলেজ|পরীক্ষা|বই|ফোন|কলম|টিকিট/i], ["star", /\b(?:promise|wish|luck|pray|god|sky)\b|দোয়া|ভাগ্য|স্বপ্ন|আকাশ/i], ["paddy", /\b(?:tea|rice|food|soup|sugar|village|farm|cook)\b|চা|ভাত|খাব|গ্রাম|মিষ্টি|ধান/i], ["lotus", /\b(?:home|love|mother|father|marry|son|daughter)\b|মা\b|বাবা|ঘর|ভালোবাস|বিয়ে|ছেলে|মেয়ে/i]];
const DYE: Record<string, Dye> = { angry: "madder", stern: "madder", shock: "indigo", nervous: "indigo", sad: "slate", happy: "turmeric" };
const dyed = (s: Sc): Pick<Border, "dye" | "was"> => { const at = (i: number) => DYE[s.c.t.brief?.scenes?.[i]?.emotion ?? ""], dye = at(s.f.i), was = at(s.f.i - 1); return { ...(dye ? { dye } : {}), ...(was ? { was } : {}) }; };
function borderOf(s: Sc, pics: readonly { id: string; t: number; d: number }[]): Border {
  const words = `${s.f.line} ${s.c.t.scenes[s.f.i]?.shot ?? ""}`, motif: Motif = s.is === "flood" || s.is === "water" ? (s.stage === "before" ? "fish" : "wave") : s.is === "chase" || s.f.moving ? "wheel" : s.is === "fight" ? "flag" : s.is === "sport" && /\b(?:ball|match|goal|hoop|team|court|pitch|cricket|bat)\b|বল|খেলা|গোল|ম্যাচ|ক্রিকেট|মাঠ/i.test(words) ? "ball" : s.is === "space" ? "star" : s.is === "fear" ? "scorpion" : SAYS.find(([, re]) => re.test(words))?.[0] ?? (["lotus", "paddy", "eye"] as const)[Math.floor(s.rnd("motif") * 3)];
  const joke = s.c.moments.find((m) => m.joke), last = pics.at(-1), dir = (s.f.shot.travel?.dir ?? 1) < 0 ? -1 as const : 1 as const, act = (s.f.shot.actions ?? []).find((a) => a.kind === "hit" || a.kind === "kick" || a.kind === "fall"), whole = { t: 0, d: 1 };
  if (s.ending && last) return { motif, does: "close", t: last.t, d: last.d }; if (s.is === "flood") return s.stage === "before" ? { motif, does: "flow", dir: -1, ...whole } : s.stage === "now" ? { motif, does: "break", t: pics[0]?.t ?? 0, d: 0.6 } : { motif, does: s.real ? "unpick" : "flow", ...whole };
  if (s.is === "space") return { motif, does: "count", t: 0, d: 0.5 }; if (act) return { motif, does: "echo", t: Math.round(act.t * 1000) / 1000, d: 0.15 }; if (joke && !s.grave) return { motif, does: "gossip", t: joke.t0, d: Math.max(0.1, joke.t1 - joke.t0) };
  if (pics[0]?.id === "border-gate") return { motif, does: "gate", t: 0, d: pics[0].d }; if (s.is === "fear") return { motif, does: "look", who: s.f.say, ...whole }; return s.f.say && motif === "diamond" ? { motif: "eye", does: "look", who: s.f.say, ...whole } : { motif, does: "flow", dir, ...whole };
}
/** places in the order the story finds them: along a row of three, then the next row */
function address(s: Sc): Pick<Cloth, "at" | "again"> { const seen: number[] = []; let again = false; for (let i = 0; i <= s.f.i; i++) { const k = s.c.staging.shots[i].set ?? 0, had = seen.includes(k); if (!had) seen.push(k); if (i === s.f.i) again = had && (s.c.staging.shots[i - 1]?.set ?? 0) !== k; } const n = seen.indexOf(s.f.shot.set ?? 0); return { at: [n % 3, Math.floor(n / 3)], ...(again ? { again: true } : {}) }; }

function picture(s: Sc, p: Pic): ClothPic {
  const eye = eyeOf(p), u = unitsOf(s, p), touch = touching(p), base = { t: p.t, d: p.d, id: p.id, ...(p.n ? { n: p.n } : {}), eye }, line = (o: Partial<Parameters<typeof row>[1]> = {}): Put[] => row(u, { l: L, r: R, y: Y.ground, man: u.length > 2 ? 520 : 600, touch, ...o });
  const none = !p.v.frame.length, thread = p.m?.thing;
  switch (p.id) {
    case "folding-road": case "one-road": { const now = p.n % 3, dir = now % 2 ? -1 : 1, first = u.map((q) => ({ ...q, face: (q.face * dir) as 1 | -1 })), ride = row(dir < 0 ? [...first].reverse() : first, { l: L, r: R, y: Y.lanes[now], man: 260, gap: [300, 190, 80][now], most: 330 }), past = Array.from({ length: now }, (_, k) => row(u, { l: L, r: R, y: Y.lanes[k], man: 190, gap: [300, 190][k], most: 240, as: "past" })).flat(); return { ...base, eye: "level", lay: "lanes", lanes: { y: Y.lanes, now }, put: [...past.slice(0, 4), ...ride], slide: [Math.round(620 * dir * p.d * s.sec), 0], ...(p.n ? {} : { thread: u.at(-1)?.who }) }; }
    case "tide-from-the-border": return p.n === 0 ? { ...base, eye: "far", lay: "field", put: line({ man: 380, y: 1330 }), big: { fills: s.stage === "before" ? 0.05 : 0.18, from: "below" } } : p.v.pitch >= 18 ? { ...base, eye: "high", lay: "bigsmall", put: line({ man: 210, y: 620, most: 260 }), big: { fills: 0.62, from: "below" } } : { ...base, eye: "low", lay: "bigsmall", put: line({ l: 700, r: R, man: 200, most: 260 }), big: { fills: s.stage === "before" ? 0.12 : 0.6, from: "left" } };
    case "after-the-water": return { ...base, lay: "bare", put: line({ man: none ? 420 : 460, ...(none ? { as: "ghost" as const } : {}) }), thread: s.f.say };
    case "tall-cloth": case "column": return { ...base, eye: p.n === 0 ? "low" : p.n === 1 ? "far" : "high", lay: "column", put: line({ l: L, r: 420, y: p.n === 1 ? 1700 : 1560, man: [300, 180, 240][Math.min(2, p.n)], most: 340 }), slide: [0, [300, 1200, 500][Math.min(2, p.n)]] };
    case "rows-of-water": return { ...base, lay: "rows", put: line({ y: [1100, 760, 1300][Math.min(2, p.n)], man: 420 }), slide: [Math.round(40 * p.d * s.sec), 0] };
    case "three-signs": return { ...base, lay: "field", put: line({ man: 560, ...(p.n === 1 ? {} : { touch: false, gap: 260 }) }), stars: Math.min(9, (s.f.shot.actions ?? []).filter((a) => (a.kind === "hit" || a.kind === "kick") && a.t <= p.t + p.d).length) };
    case "pucker": return { ...base, lay: p.n === 2 ? "patch" : "field", put: line({ man: p.n === 1 ? 300 : 460 }), pucker: [0.1, 0.45, 0.8][Math.min(2, p.n)], ...(p.n === 2 ? { patch: [540, 780, 760, 620] as [number, number, number, number] } : {}) };
    case "two-storeys": case "upstairs-memory": { /* (upstairs is what has been: at the start of a scene nothing has) */ if (p.t <= 0) break; const up = { y: Y.up, of: /\b(?:will|would|want|wish|hope|tomorrow)\b|চাই|হবে|কাল\b/i.test(s.f.line) ? "wish" as const : "memory" as const }; return p.n === 1 ? { ...base, lay: "storeys", up, put: [...row(u, { l: 240, r: 840, y: 700, man: 400, most: 440, as: "ghost" }), ...row(u, { l: L, r: R, y: Y.ground, man: 420, most: 520 })], thread } : { ...base, lay: "storeys", up, put: line({ man: 560, most: 620 }) }; }
    case "whole-quilt": if (!p.n && p.of > 1) return { ...base, lay: "field", put: rideRow(u, p, { l: L, r: R, y: Y.ground, man: 560 }) ?? line() }; return { ...base, eye: "far", lay: "quilt", put: line({ man: 220, y: 1120 }), slide: [0, 0] };
    case "last-knot": case "empty-place": return { ...base, lay: "bare", put: none || p.v.by === "border" ? row(u, { l: L, r: R, y: Y.ground, man: 420, as: "ghost" }) : line(), thread };
  }
  const riding = s.f.moving && eye !== "top" && eye !== "near" ? rideRow(u, p, { l: L, r: R, y: Y.ground, man: 560 }) : null; if (riding) return { ...base, lay: "field", put: riding };
  if (eye === "top") return { ...base, lay: "map", put: ring(u) }; if (eye === "near") return { ...base, lay: "patch", patch: p.v.share >= 0.6 ? [540, 780, 760, 620] : [540, 780, 700, 700], put: line({ man: p.v.by === "thing" || p.v.by === "hands" ? 340 : 520, most: 560 }), thread };
  // two who only talk: a tree of life grows between them, or each has a round of their own on the cloth and a thread runs from mouth to ear
  const calm = !/^(?:flood|fight|chase|sport|water|space)$/.test(s.is) && !s.f.moving, talk = calm && !!s.f.say && !/^(?:deed|thing|contact|hook)$/.test(p.m?.purpose ?? "deed"), pair = Object.keys(s.f.shot.actors ?? {}).length >= 2;
  // (a lorry is not cut round: it stands on the cloth, whole)
  const engine = u.some((q) => s.f.machines.some((x) => x.id === q.who));
  if (pair && !engine && (p.id === "tree-between" || (talk && p.id === "full-profile"))) return { ...base, lay: "tree", put: line({ man: 600 }) };
  if (pair && talk && !engine && /^(?:two-profile|two-front|two-storeys|upstairs-memory|close-two)$/.test(p.id)) return { ...base, lay: "medal", put: line({ man: 600 }) };
  if (eye === "low") return { ...base, lay: "bigsmall", put: bigSmall(u, p) }; if (eye === "far" || eye === "high") return { ...base, lay: "bare", put: line({ man: eye === "far" ? 230 : 300, l: 520, r: R }) };
  return { ...base, lay: "field", put: line({ man: p.v.share < 0.24 ? 470 : p.v.share >= 0.44 ? 760 : 600, most: 960 }), ...(thread && has2(p) ? { thread } : {}) };
}
const has2 = (p: Pic) => p.m?.purpose === "thing" || p.m?.purpose === "hook";
/** people in side view round a place that lies flat like a carpet: the first ones below it, the others above */
function ring(u: ReturnType<typeof unitsOf>): Put[] { const low = Math.ceil(u.length / 2); return [...row(u.slice(low), { l: 160, r: 920, y: 800, man: 230, most: 300 }), ...row(u.slice(0, low), { l: 160, r: 920, y: 1420, man: 250, most: 320 })]; }
/** size is importance: whom it is about towers, the rest stand small beside their feet */
function bigSmall(u: ReturnType<typeof unitsOf>, p: Pic): Put[] { const a = u.filter((q) => q.who === p.v.frame[0] || q.on.includes(p.v.frame[0])), b = u.filter((q) => !a.includes(q)), left = !a[0] || !b[0] || a[0].x <= b[0].x; return b.length ? [...row(a, { l: left ? L : 420, r: left ? 660 : R, y: 1560, man: 1080, most: 1180 }), ...row(b, { l: left ? 720 : L, r: left ? R : 360, y: 1560, man: 330, most: 380 })] : row(a, { l: L, r: R, y: 1600, man: 1080, most: 1180 }); }

const side = 62, pan = (amount: number) => ({ kind: "pan" as const, amount });
export const own = styleOwn({
  id: "nakshiKantha", projection: "flat", cutOn: "stroke", lens: 20, lean: -0.22, face: 0.42,
  pages: [
    { id: "folding-road", on: (s, p) => s.is === "chase" && !close(s, p) && !hook(s, p), love: 3, cells: [1, 3], looks: [{ yaw: side, share: 0.12, who: "all", move: pan(0.24) }, { yaw: -side, share: 0.17, who: "all", move: pan(-0.24) }, { yaw: side, share: 0.12, who: "all", move: pan(0.24) }] },
    { id: "one-road", on: (s, p) => s.f.moving && s.is !== "chase" && mid(s, p), love: 1, looks: [{ yaw: side, share: 0.14, who: "all", move: pan(0.2) }, { yaw: 0, pitch: 75, share: 0.12, who: "all" }, { yaw: side, share: 0.3, who: "all" }] },
    { id: "tide-from-the-border", on: (s, p) => s.is === "flood" && s.stage !== "after" && !close(s, p) && !hook(s, p), love: 3, cells: [1, 3], looks: [{ yaw: side, share: 0.24, who: "all", by: "border" }, { yaw: side, pitch: -14, share: 0.12, who: "all" }, { yaw: side, pitch: 20, share: 0.14, who: "all", by: "border" }] },
    { id: "after-the-water", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1.1, looks: [{ yaw: side, share: 0.3, who: "ab" }, { yaw: side, share: 0.15, who: "all", by: "border" }] },
    { id: "tall-cloth", on: during("space"), love: 2.5, looks: [{ yaw: side, pitch: -14, share: 0.24, who: "a" }, { yaw: side, share: 0.12, who: "all", by: "drawing", move: pan(0.6) }, { yaw: side, pitch: 20, share: 0.2, who: "a" }] },
    { id: "rows-of-water", on: during("water"), love: 2.5, looks: [{ yaw: side, share: 0.26, who: "ab", move: pan(0.1) }, { yaw: side, share: 0.14, who: "all", by: "border" }, { yaw: -side, share: 0.3, who: "a" }] },
    { id: "flat-pitch", on: during("sport"), love: 2.5, looks: [{ yaw: 0, pitch: 75, share: 0.12, who: "all" }, { yaw: side, share: 0.3, who: "ab" }, { yaw: 0, pitch: 75, share: 0.2, who: "all", by: "drawing" }] },
    { id: "three-signs", on: (s, p) => s.is === "fight" && mid(s, p), love: 2.5, cells: [1, 3], step: 0.8, looks: [{ yaw: side, share: 0.32, who: "ab" }, { yaw: -side, share: 0.36, who: "ab" }, { yaw: 0, pitch: 75, share: 0.18, who: "ab" }] },
    { id: "pucker", on: during("fear"), love: 1, looks: [{ yaw: side, share: 0.28, who: "ab" }, { yaw: side, share: 0.15, who: "all", by: "border" }, { yaw: -side, share: 0.5, who: "a" }] },
    { id: "two-storeys", on: (s, p) => plainTalk(s, p) && !has(p, "deed"), love: 0.85, looks: [{ yaw: side, share: 0.28, who: "ab" }, { yaw: side, share: 0.2, who: "a", by: "drawing" }] },
    { id: "big-and-small", on: (s, p) => mid(s, p) && has(p, "turn") && !s.f.moving && people(s, p) > 0, love: 0.9, looks: [{ yaw: side, share: 0.26, who: "ab" }, { yaw: side, pitch: -16, share: 0.5, who: "a" }] },
    { id: "round-the-carpet", on: (s, p) => mid(s, p) && has(p, "place", "crowd") && !s.f.moving, love: 0.8, looks: [{ yaw: 0, pitch: 75, share: 0.13, who: "all" }, { yaw: side, share: 0.32, who: "ab" }] },
    { id: "field-and-patch", on: (s, p) => mid(s, p) && has(p, "thing") && hasThing(s, p), love: 1, looks: [{ yaw: side, share: 0.32, who: "ab" }, { yaw: side, share: 0.28, who: "th", by: "thing" }] },
    { id: "first-stitch", on: (s, p) => hook(s, p) && only(p, "hook"), love: 1, looks: [{ yaw: side, share: 0.18, who: "a", by: "drawing" }, { yaw: -side, share: 0.3, who: "ab" }] },
    { id: "border-gate", on: (s, p) => hook(s, p) && !s.f.moving, love: 0.9, looks: [{ yaw: side, share: 0.16, who: "all", by: "border" }, { yaw: side, share: 0.32, who: "ab" }] },
    { id: "from-above", on: (s, p) => hook(s, p) && only(p, "hook"), love: 0.85, looks: [{ yaw: 0, pitch: 75, share: 0.13, who: "all" }, { yaw: side, share: 0.32, who: "ab" }] },
    { id: "last-knot", on: close, love: 0.85, looks: [{ yaw: side, share: 0.3, who: "ab" }, { yaw: side, share: 0.16, who: "a", by: "border" }] },
    { id: "whole-quilt", on: close, love: 0.85, looks: [{ yaw: side, share: 0.32, who: "ab" }, { yaw: 0, share: 0.12, who: "all", by: "border", move: { kind: "pull", amount: 0.6 } }] },
    { id: "empty-place", on: (s, p) => close(s, p) && s.grave, love: 1, looks: [{ yaw: side, share: 0.3, who: "ab" }, { yaw: side, share: 0.15, who: "a", by: "drawing" }] },
  ],
  draw: (s, pics, had, keys) => sheet<ClothPic, Cloth>(s, pics, had, keys, (p) => picture(s, p), (l) => ({ ...address(s), border: { ...borderOf(s, l), ...dyed(s) } })),
});
