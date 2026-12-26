import { BOX, E, FLAG, I, KEYED, L, N, R, S, T0, T1, XY, XYZ, or, type Rd } from "../stage/contract";
import type { PlaceSpec, WorldBlock, WorldSurface } from "./types";

/**
 * The lenient reader of `shot.world`. Like the rest of the contract it repairs rather than rejects: an unknown word (a medium,
 * a surface, a support nobody can draw) leaves that one entry out and the rest stands. Never throws. A list that lacks a word
 * of world/types.ts does not compile.
 */
const MEDIUM = E("air|water|vacuum|thin|smoke"), POWER = I(0, 1, 2, 3), LEVELS = I(1, 2, 3);
const surface = { A: N(0, 100), L: N(0.01), dir: I(1, -1), speed: N(), curl: KEYED(0, 1), from: XY, to: XY, edges: E("drop|end"), breaks: R<NonNullable<WorldSurface["breaks"]>>({ t: T0, x: N(), r: N(0) }, {}) };
const SURFACE = E("flat|slope|steps|waves|breaker|wall|rope|deck|dunes|bounce");
const place = {
  shell: E("open|room|corridor|cabin|cave|void"), ground: E("earth|grass|sand|rust|rock|snow|ice|road|tiles|planks|metal|water|cloud|none"), horizon: R<PlaceSpec["horizon"]>({ kind: E("sky|sea|hills|mountains|city|forest|stars|wall|none"), at: N(0, 1, 0.45) }, {}),
  marks: (v: unknown) => L(R<PlaceSpec["marks"][number]>({ what: S, at: XY, h: N(0, 1e4, 2) }, { build: S }), 6)(v) ?? [], fill: (v: unknown) => L(R<PlaceSpec["fill"][number]>({ what: S, density: POWER, band: E("far|mid|near") }, {}), 4)(v) ?? [],
}, placed = { country: S, era: N(), night: FLAG };
const WORLD: Rd<WorldBlock> = R<WorldBlock>({}, {
  place: R({ ...place }, { ...placed, opening: R({ to: R({ ...place }, { ...placed }), at: E("window|hatch|door|screen") }, {}) }),
  medium: R({ base: R({ kind: MEDIUM, g: N(-100, 100), vt: N(0), tempo: N(0.05, 4), see: N(0, 1e9) }, { flow: XYZ, down: XY }) }, { parts: L(R({ kind: MEDIUM, region: E("below|above|box") }, { y: KEYED(), box: BOX }), 4) }),
  surfaces: L(R({ id: S, kind: SURFACE, mat: S, grip: N(0, 1, 0.8) }, surface), 6),
  supports: L(R({ who: S, t: T0, by: E("feet|seat|hands|hands+feet|belly|back|knees|head|medium|harness|person|none"), turn: R({ pitch: (v) => KEYED(-720, 720)(v) ?? 0 }, { roll: KEYED(-720, 720), yaw: KEYED(-720, 720) }), move: E("still|walk|run|kick|stroke|paddle|climb|crawl|slide|glide|spin|bounce|grip") }, { on: S, rate: N(0, 20), effort: POWER, path: L(R({ t: T1, at: XYZ }, {}), 16), board: (v) => (v === true ? true : undefined) }), 24),
  forces: L(R({ id: S, t: T0, d: N(0, 1, 0.3), kind: E("push|pull|shake|burst|flow|wind|heat|cold|spread|light|sound"), from: or(XYZ, S), shape: E("point|front|cone|everywhere"), size: N(0, 1e4, 1), power: (v) => POWER(v) ?? 1 }, { speed: N(0, 1e9), carries: R({}, { medium: MEDIUM, surface: R({}, { id: S, kind: SURFACE, mat: S, grip: T1, ...surface }), debris: L(S, 8) }), warns: T1 }), 6),
  scale: R({ m: N(1e-9, 1e12), far: N(0, 1e12) }, { hero: S, ref: S }),
  assemblies: L(R({ id: S, what: S, size: XYZ, parts: L(R({ id: S, solids: L(N(0), 40) }, { parent: S, joint: R({ kind: E("fix|hinge|spin|slide|steer|flex"), at: XYZ, axis: E("x|y|z") }, { range: XY }), drive: or(R({ from: S, ratio: N() }, { phase: N() }), R({ keys: L(R<{ t: number; v: number }>({ t: T1, v: N() }, {}), 12) }, {})), layer: E("shell|inside") }), 24), seats: L(R({ id: S, at: XYZ, role: E("drive|ride"), support: E("seat|feet|hands|back"), face: N(-360, 360, 0) }, { hands: L(S, 4), feet: L(S, 4) }), 12) }, { goes: R({ on: E("road|rail|water|underwater|air|space|ground|snow"), by: E("wheels|legs|sail|oar|screw|rotor|wing|jet|rocket|runner|none"), top: N(0, 1e6) }, { lean: N(-90, 90) }), gives: L(R({ at: S, kind: E("smoke|fire|steam|wake|dust|light|water"), with: E("drive|always") }, {}), 6), state: KEYED(0, 1) }), 4),
  arena: R({ area: XY, lines: L(R({ d: E("line|rect|circle|arc|lane"), at: L(N(), 8) }, { n: N(0, 40) }), 24), uprights: L(R({ what: S, at: XY, h: N(0) }, { w: N(0) }), 12), sides: L(R({ id: S, faces: N(), colour: N() }, {}), 4), posts: L(R({ role: S, at: XY }, { h: N(0.3, 4), side: S, faces: S, keeps: E("line|zone|mark|lane"), zone: L(N(), 8) }), 40), goal: E("into|over|past|touch|down|first|none") }, { ball: R({ what: S, r: N(0), bounce: N(0, 2, 0.6), drag: N(0, 10, 0) }, { curve: N() }), tool: S }),
  play: L(R({ phase: E("ready|serve|travel|contact|result|after|take|move|jump|rim|duck|fall|rise|free|join"), t: T1, via: E("foot|hand|bat|head|racket|body") }, { who: S, to: or(XYZ, S), peak: N(), result: S, d: T1, part: E("head|chest|belly|leg") }), 40),
  formations: L(R({ id: S, of: S, n: N(1, 1e6), shape: E("rows|ring|column|wedge|queue|school|scatter|stream|tiers"), area: BOX, faces: or(S, N()), does: L(R({ t: T0, act: S }, { from: S }), 8), vary: (v) => LEVELS(v) ?? 2 }, { gap: S, odd: L(R({ i: N(0), act: S }, {}), 6) }), 4),
  explain: L(R({ t: T0, d: N(0, 1, 0.5), say: N(0, 1e4, 0), form: E("count|compare|inside|path|change"), of: L(S, 8) }, { on: S, values: L(N(-1e15, 1e15), 8), unit: S }), 3),
});
const kept = new WeakMap<object, WorldBlock | null>();
/** The world of a shot, cleaned; undefined when it has none or nothing in it can be read. Read `shot.world` through this and never bare. The same object for the same shot. */
export function worldIn(shot: { world?: unknown } | null | undefined): WorldBlock | undefined {
  const raw = shot?.world;
  if (!raw || typeof raw !== "object") return undefined;
  let w = kept.get(raw);
  if (w === undefined) { const q = WORLD(raw); w = q && Object.values(q).some((x) => !Array.isArray(x) || x.length) ? q : null; kept.set(raw, w); }
  return w ?? undefined;
}
