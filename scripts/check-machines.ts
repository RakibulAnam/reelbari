/**
 * Things with parts (src/remotion/world/kits, world/assembly.ts): every machine a script can name is put together so that people fit
 * it. Hands and feet reach what the seat names, heads are under the roof, the driver looks ahead, wheels roll as far as the machine
 * goes, gears keep their ratio, a rocket leaves slowly, everything stays inside the limits of the world block, and it can be drawn from every
 * side. Free: no API.   npm run check:machines
 */
import { dist, dot, turned, unit, way, type P3 } from "../src/remotion/recipe/math";
import { fromMetres } from "../src/remotion/stage/room";
import { project } from "../src/remotion/stage/camera3";
import type { Cam } from "../src/remotion/stage/cam";
import { liftAt, LIFT, machinesAt, poseOf, riderOn, rolls, turnOf, type Running } from "../src/remotion/world/assembly";
import { worldAt } from "../src/remotion/world";
import { machineOf, NOUNS, attrsOf } from "../src/remotion/world/kits";
import { machineItems } from "../src/remotion/world/kits/view";
import { worldIn } from "../src/remotion/world/read";
import { machinesFor, vehicleParts } from "../src/lib/studio/builds";

let ok = 0; const bad: string[] = [], is = (c: boolean, what: string) => { if (c) ok++; else bad.push(what); };
/** things no list has, in both languages */
const ODD = ["a flying bicycle with wings", "ছয় পায়ের হাঁটা যন্ত্র", "a time machine with gears and a chimney", "a small flying car with propellers", "a drilling machine with tracks and two claws", "an underwater car with a lamp", "a giant robot", "a wooden cart with a sail", "a steam machine", "উড়ন্ত নৌকা", "a moon buggy with six wheels", "a snow vehicle", "a rescue pod for the deep sea", "a machine that washes elephants", "লাল রঙের একটা অদ্ভুত যান", "a toy car", "two-seat jet boat"];
const all = [...NOUNS(), ...ODD], ground: Running = { gone: 0, sec: 0, t: 0, on: 1, f: turned([0, 0, 0]) };
for (const what of all) {
  const m = machineOf({ id: "m", what }), at = (sec: number, gone = sec * 2) => poseOf(m, { ...ground, sec, gone, t: sec / 5 }, { v: 2 });
  is(m.parts.length > 0 && m.shapes.length >= 2, `${what}: nothing there`); is(m.parts.length <= 24 && m.parts.every((p) => p.solids.length <= 40) && m.seats.length <= 12 && (m.gives?.length ?? 0) <= 6, `${what}: over the limits of the block (${m.parts.length} parts, ${Math.max(...m.parts.map((p) => p.solids.length))} solids, ${m.seats.length} seats, ${m.gives?.length} outlets)`);
  is(new Set(m.parts.map((p) => p.id)).size === m.parts.length, `${what}: two parts of one name`); is(m.parts.every((p) => (!p.parent || m.parts.some((q) => q.id === p.parent)) && (!p.drive || "keys" in p.drive || ["drive", "engine"].includes(p.drive.from) || m.parts.some((q) => q.id === (p.drive as { from: string }).from))), `${what}: a part hangs on nothing`);
  for (const g of m.gives ?? []) is(!!m.grips[g.at] || m.parts.some((p) => p.id === g.at), `${what}: gives ${g.kind} at no place (${g.at})`);
  for (const h of [1.58, 1.7, 1.82]) for (const s of m.seats) for (const sec of [0, 0.37, 0.9, 1.6, 2.3]) {
    const n = at(sec), r = riderOn(n, s.id, h)!; for (const [k, d] of Object.entries(r.miss)) is(d < 0.02, `${what}.${s.id} ${h} m at ${sec}s: ${k} is ${d.toFixed(2)} m out of reach`); if (!Object.keys(r.miss).length) ok++;
    if (s.role === "drive" && s.support !== "feet") { const a = way(n.f, [1, 0, 0]), b: P3 = [Math.sin((r.yaw * Math.PI) / 180), 0, Math.cos((r.yaw * Math.PI) / 180)]; is(dot(a, b) > 0.98, `${what}: the driver looks aside`); }
    const roof = m.roof?.[s.id]; if (roof) { const top = 0.1 * (h / 1.7) + 0.5 * h * Math.cos((r.free.pitch * Math.PI) / 180) + 0.02; is(top < roof, `${what}.${s.id}: a head of ${h} m goes through the roof (${top.toFixed(2)} of ${roof.toFixed(2)})`); }
  }
  // wheels: a point of the rim on the road stands still, and driven parts keep their ratio
  for (const p of m.parts) if (p.drive && !("keys" in p.drive)) { const d = p.drive, a: Running = { ...ground, gone: 1, sec: 1 }, b: Running = { ...ground, gone: 3.5, sec: 2.5 }, turn = turnOf(m, p.id, b) - turnOf(m, p.id, a), src = d.from === "drive" ? 2.5 : d.from === "engine" ? 1.5 : turnOf(m, d.from, b) - turnOf(m, d.from, a); is(Math.abs(turn - src * d.ratio) < 1e-6, `${what}.${p.id}: does not follow its ratio`); if (/^w/.test(p.id) && p.joint?.kind === "spin" && p.joint.axis === "z" && !/track|tail/.test(p.id) && !m.parts.some((q) => q.id.startsWith("track"))) is(Math.abs(turn - rolls(p.joint.at[1], 2.5)) < Math.abs(turn) * 0.02 || m.goes?.on === "air", `${what}.${p.id}: slides on the road`); }
  // from every side something is seen, and the same twice
  for (const yaw of [0, 45, 90, 135, 180, 270]) { const c = fromMetres([0, m.size[1] * 0.45, 0]), d = Math.max(...m.size) * 9, cam = { kind: "lens", eye: [c[0] + Math.sin((yaw * Math.PI) / 180) * d, c[1] + d * 0.12, c[2] + Math.cos((yaw * Math.PI) / 180) * d], yaw, pitch: 7, roll: 0, f: 1600, cx: 540, cy: 960 } as unknown as Cam, go = () => JSON.stringify(machineItems({ ms: [at(1.2)], to: (p) => project(cam, p), dark: false, uid: "u" }).items.map((q) => q.node)), one = go(); is(one.length > 400 && !/NaN|Infinity/.test(one), `${what}: not drawn from ${yaw}`); if (yaw === 45) is(one === go(), `${what}: two drawings of one moment differ`); }
}
// the listed ones are what their names say
for (const [w, on, by] of [["rocket", "space", "rocket"], ["সাবমেরিন", "underwater", "screw"], ["হেলিকপ্টারটা", "air", "rotor"], ["পালতোলা নৌকা", "water", "sail"], ["surfboard", "water", "none"], ["ঘোড়ায়", "ground", "legs"], ["ক্রেন", "road", "wheels"], ["রোবট", "ground", "legs"], ["মহাকাশযান", "space", "jet"], ["a red bicycle", "road", "wheels"]] as const) { const a = attrsOf(w); is(a.on === on && a.by === by, `${w}: goes on ${a.on} by ${a.by}`); }
is(attrsOf("a flying car").on === "air" && attrsOf("six-legged walking machine").legs === 6 && attrsOf("a blue car").c !== attrsOf("a car").c, "the other words of a name change nothing");
// lift-off: 1.2 s of fire on the ground, then slowly, then faster
{ const h = [0.5, 1.2, 2.2, 3.2, 4.2].map((s) => liftAt(s).up); is(h[0] === 0 && h[1] === 0 && h[2] > 0 && h[2] < 0.8 && h[3] - h[2] < h[4] - h[3] && liftAt(1).fire > 0.9 && LIFT.a <= 3, `lift-off is not slow at first: ${h.map((v) => v.toFixed(2))}`); const e = 1e-3, t = LIFT.hold + LIFT.ramp; is(Math.abs(liftAt(t - e).up - liftAt(t + e).up) < 0.02, "lift-off jumps"); }
// in a shot: a path moves it, water carries it, and the reader lets the block through
{ const w = worldIn({ world: { surfaces: [{ id: "sea", kind: "waves", mat: "water", grip: 0.2, A: 0.6, L: 14 }], assemblies: [{ id: "boat", what: "sailing boat", size: [5.4, 6.4, 1.8], parts: [], seats: [] }, { id: "car", what: "car", size: [4.2, 1.6, 1.75], parts: [], seats: [] }], supports: [{ who: "car", t: 0, by: "none", turn: { pitch: 0 }, move: "glide", path: [{ t: 0, at: [-6, 0, -3] }, { t: 1, at: [6, 0, -3] }] }] } } as never) as never as Parameters<typeof worldAt>[0] | undefined; is(!!w?.assemblies?.length, "the reader drops machines"); if (w?.assemblies?.length) { const go = (sec: number) => machinesAt(w, worldAt(w, { sec, dur: 5 }), sec / 5, 5), [a, b] = [go(1), go(3)]; is(a.length === 2 && dist(a[1].f.p, b[1].f.p) > 3 && Math.abs(b[1].r.gone - a[1].r.gone - dist(a[1].f.p, b[1].f.p)) < 0.3, "a path does not move its machine, or its wheels count wrong"); is(Math.abs(a[0].f.p[1] - b[0].f.p[1]) > 0.005 || Math.abs(way(a[0].f, [1, 0, 0])[1] - way(b[0].f, [1, 0, 0])[1]) > 0.005, "a boat lies still on waves"); is(unit(way(b[1].f, [1, 0, 0]))[0] > 0.98, "a car drives sideways"); } }
// taken apart, nothing stays on top of the rest
{ const m = machineOf({ id: "m", what: "helicopter" }), a = poseOf(m, ground), b = poseOf(m, { ...ground, apart: 1 }); is([...b.parts].filter(([k, f]) => dist(f.p, a.parts.get(k)!.p) > 0.5).length >= m.parts.length - 1, "a machine that is taken apart stays whole"); }
// what floats floats, has no wheels, and nothing wears its own name
for (const w of ["small wooden boat", "small wooden country boat", "ship", "raft of logs", "canoe", "kayak", "dinghy", "lifeboat", "fishing trawler", "gondola", "ছোট কাঠের নৌকা", "জাহাজ", "ভেলা"]) { const a = attrsOf(w), m = machineOf({ id: "m", what: w }); is(a.on === "water" && !a.wheels && !m.parts.some((q) => /^w\d|wheel/.test(q.id)), `${w}: ${a.on}, ${a.wheels} wheels`); }
for (const w of ["strange machine", "old contraption", "a pod", "walking machine with six legs and two arms"]) is(attrsOf(w).wheels === 0, `${w}: wheels nobody asked for`); is(attrsOf("walking machine with six legs and two arms").legs === 6 && attrsOf("a delivery vehicle").wheels === 4, "legs or wheels are miscounted");
for (const what of ["small wooden country boat", "raft", "canoe", "cargo ship", "strange machine", "purple contraption"]) { const j = JSON.stringify(vehicleParts(what, "#d8743a")); is(!j.includes("label") && !what.split(" ").some((q) => q.length > 3 && j.includes(q)), `${what}: wears its name`); is(!vehicleParts(what, "#d8743a").parts.some((q) => q.shape === "ball" && q.size[2] === 5 && q.at[1] === q.size[1] / 2), `${what}: a stand-in with wheels`); }
// a board under an arm is no ride, and whoever sits on the sand beside it is on no wave
{ const t = (shot: string) => ({ characters: [{ id: "maya", name: "Maya" }, { id: "leo", name: "Leo" }], things: [], scenes: [{ shot }] }) as never, st = (world: object) => ({ sets: [{ pieces: [] }], shots: [{ actors: { maya: [], leo: [] }, world }] }) as never, run = (see: string, world: object) => (machinesFor(st(world), t(see)) as never as { shots: { world: { place?: { ground: string }; supports?: { who: string }[]; assemblies?: unknown[] } }[] }).shots[0].world;
  const a = run("The beach. Maya stands with her surfboard. Leo sits on the sand.", { place: { shell: "open", ground: "sand", marks: [], fill: [] } }); is(a.place?.ground === "sand" && !a.supports?.length && !a.assemblies?.length, "a surfboard in the hand floods the beach");
  const b = run("Maya stands on her surfboard. Leo sits on the sand.", { place: { shell: "open", ground: "sand", marks: [], fill: [] } }); is(!!b.supports?.some((q) => q.who === "maya") && !b.supports?.some((q) => q.who === "leo"), "Leo surfs from the sand"); }
console.log(`machines: ${ok} ok, ${bad.length} failed (${all.length} machines)`); for (const b of [...new Set(bad)].slice(0, 40)) console.log(`  FAILED ${b}`); process.exit(bad.length ? 1 : 0);
