import type { P3 } from "../../recipe/math";
import { Bench, DARK, LAMP, PALE, STEEL, WOOD, ring, tone, type Machine } from "./shapes";
import { attrsOf } from "./words";

/**
 * WHAT PEOPLE STAND ON WHILE IT GOES: the roof of a train, the bed of a truck, a deck, a raft, a wing. The other machines are looked
 * at; this one is the ground of the scene. Its top lies at height 0, under everybody's feet, its body below that, and the land, the
 * water or the clouds `low` metres lower still. What stands along the way is part of it: trees, poles and houses that slide past and
 * come round again (a joint with `loop`), so every engine that draws machines shows it going. x is ahead, z towards us; what is
 * tall stands behind the people (z below -1.2).
 */
const U: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], BACK = -1.35, /* (the people stand at 1.2: a hand behind the edge, so the side under them is in the picture) */ FRONT = 1.68, MID = (BACK + FRONT) / 2, DEEP = FRONT - BACK;
/** metres a second, and how deep the land lies, for each part it can be and for each vehicle */
const SPEED: Record<string, number> = { train: 14, bus: 10, truck: 9, van: 9, car: 11, cart: 1.3, tractor: 3, raft: 0.5, ship: 3.2, trawler: 2.6, submarine: 2.6, balloon: 1.2, cablecar: 0.7 };
const seeded = (i: number, k: number) => { const v = Math.sin(i * 91.7 + k * 47.3) * 9301.77; return v - Math.floor(v); };

export function mountOn(id: string, what: string): Machine {
  const [, part, noun = "", front] = what.split(" "), kind = part as string, a = attrsOf(noun), H = kind === "roof" ? Math.max(1.5, a.size[1]) : kind === "bed" ? 1.1 : kind === "deck" ? (noun === "ship" ? 3 : 1.3) : kind === "raft" ? 0.22 : kind === "hull" ? 1 : 9, b = new Bench(id, what, [8, H, DEEP]), v = / still$/.test(what) ? 0 : SPEED[noun] ?? 8, m = b.m as Machine & { low?: number };
  m.goes = { on: "space", by: "none", top: 0 }; m.low = noun === "cablecar" ? 16 : H; m.under = true;
  if (front === "front") { basket(b, true); return m; }
  b.part("top"); (BODY[kind] ?? BODY.roof)(b, a.c, a.c2, H, noun); if (noun === "cablecar") clouds(b, false, v); else if (kind === "wing" || kind === "basket") clouds(b, kind === "wing", v); else if (kind === "roof" || kind === "bed") land(b, H, v, noun === "train"); else sea(b, H, v);
  if (what.includes("+ship")) ship(b, H, v);
  if ((kind === "roof" || kind === "bed") && noun !== "cablecar") over(b, H); return m;
}
const planks = (b: Bench, x0: number, x1: number, z0: number, z1: number, c: string, step = 0.42) => { b.box([(x0 + x1) / 2, -0.09, (z0 + z1) / 2], [x1 - x0, 0.18, z1 - z0], c); for (let z = z0 + step; z < z1 - 0.05; z += step) b.line([[x0, 0.004, z], [x1, 0.004, z]], 0.018, tone(c, -0.3)); };
const wheel = (b: Bench, x: number, y: number, r: number) => { b.tube([x, y, FRONT - 0.3], [x, y, FRONT + 0.05], r, DARK).disc([x, y, FRONT + 0.052], Z, r * 0.5, STEEL, undefined, tone(STEEL, -0.2)); };
const rail = (b: Bench, x0: number, x1: number, z: number, h: number, c: string, n = 3) => { for (let x = x0; x <= x1 + 0.01; x += 1.15) b.tube([x, 0, z], [x, h, z], 0.035, c); for (let i = 1; i <= n; i++) b.line([[x0, (h * i) / n, z], [x1, (h * i) / n, z]], i === n ? 0.075 : 0.04, c); };

const BODY: Record<string, (b: Bench, c: string, c2: string, H: number, noun: string) => void> = {
  // a metal roof with its ribs and vents, windows in the side under it; the next carriage beyond the gap
  roof: (b, c, c2, H, noun) => {
    // (its edge right under their feet: the windows below it say what they are on)
    const FRONT = 1.42, MID = (BACK + FRONT) / 2, DEEP = FRONT - BACK;
    const train = noun === "train", hung = noun === "cablecar", x0 = train ? -19 : hung ? -2.9 : -5.2, x1 = train ? 5.4 : hung ? 2.9 : 4.4, top = train ? "#8b959e" : tone(c, 0.12), car = (a: number, z: number) => {
      const L = z - a, mx = (a + z) / 2; b.box([mx, -H / 2 - 0.1, MID], [L, H - 0.5, DEEP - 0.16], c).box([mx, -0.1, MID], [L + 0.1, 0.2, DEEP], top).box([mx, -1.2, FRONT - 0.06], [L, 0.14, 0.05], c2);
      for (let x = a + 0.9; x < z - 0.6; x += 1.45) b.add({ k: "mark", pts: [[x - 0.48, -1, FRONT - 0.07], [x + 0.48, -1, FRONT - 0.07], [x + 0.48, -0.26, FRONT - 0.07], [x - 0.48, -0.26, FRONT - 0.07]], c: "#bfe0ea", fin: "glass" });
      for (let x = a + 0.5; x < z; x += train ? 1.5 : 1.9) b.line([[x, 0.012, BACK], [x, 0.012, FRONT]], 0.05, tone(top, -0.2)); b.line([[a, 0.05, BACK + 0.05], [z, 0.05, BACK + 0.05]], 0.09, tone(top, -0.3));
    };
    car(x0, x1); if (train) { car(6.3, 24); b.box([5.85, -1.6, MID], [0.9, 1.8, 1.6], DARK); for (const x of [-7.4, -4.3, -1.75, 1.75, 4.3, 8]) b.tube([x, 0, BACK + 0.55], [x, 0.24, BACK + 0.55], 0.12, STEEL).lathe([x, 0.22, BACK + 0.55], [x, 0.42, BACK + 0.55], [[0, 0.3], [0.5, 0.26], [1, 0.05]], tone(STEEL, 0.15)); }
    /* (it hangs on its arm from a wheel on the rope, behind who stands there) */ else if (hung) { b.box([0, 1.7, BACK + 0.1], [0.26, 3.4, 0.2], STEEL).box([0, 0.12, BACK + 0.25], [1.5, 0.24, 0.5], DARK); for (const x of [-0.42, 0.42]) b.tube([x, 3.5, BACK], [x, 3.5, BACK + 0.24], 0.3, DARK); b.box([0, 3.42, BACK + 0.12], [1.2, 0.2, 0.14], STEEL).line([[-60, 9.5, BACK + 0.12], [0, 3.84, BACK + 0.12], [60, 2.6, BACK + 0.12]], 0.09, "#30343c"); }
    else { rail(b, x0 + 0.2, x1 - 0.2, BACK + 0.12, 0.42, STEEL, 2); for (const x of [x0 + 0.15, x1 - 0.15]) b.line([[x, 0, BACK + 0.1], [x, 0.42, BACK + 0.1], [x, 0.42, FRONT - 0.2], [x, 0, FRONT - 0.2]], 0.06, STEEL); for (const [x, r, k] of [[-2.3, 0.42, 0], [-3.1, 0.36, 1], [2.5, 0.4, 2], [3.2, 0.34, 0]] as const) b.ball([x, r * 0.72, BACK + 0.62], [r * 2.2, r * 1.6, r * 1.7], ["#c8a46a", "#b98f56", "#d3b27c"][k]); for (const x of [x0 + 1.6, x1 - 1.6]) wheel(b, x, -H + 0.45, 0.45); }
  },
  // planks between low boards; ahead the cab, or the ox and the load of hay
  bed: (b, c, _c2, H, noun) => {
    const cart = noun === "cart", x0 = -3.1, x1 = 2.15, side = cart ? WOOD : c; planks(b, x0, x1, BACK, FRONT, "#a9804f"); b.box([(x0 + x1) / 2, 0.28, BACK - 0.05], [x1 - x0, 0.56, 0.1], side).box([x0 - 0.05, 0.28, MID], [0.1, 0.56, DEEP], tone(side, -0.12)).box([(x0 + x1) / 2, -0.32, FRONT - 0.03], [x1 - x0, 0.3, 0.1], tone(side, -0.08));
    if (cart) { for (const [x, y, r] of [[-2.4, 0.5, 0.85], [-1.5, 0.62, 0.8], [-0.5, 0.55, 0.78], [0.5, 0.6, 0.8], [1.4, 0.45, 0.72]] as const) b.ball([x, y, BACK + 0.45], [r * 2, r * 1.7, 1.1], x % 1 ? "#e3bd55" : "#d6ac44"); b.line([[x1, -0.25, 1.2], [5, -0.1, 1.2]], 0.12, WOOD); wheel(b, -0.5, -0.35, 0.75); for (const z of [0.1]) { b.ball([4, 0.02, z], [2, 0.95, 0.8], "#e6dccb").ball([5.15, 0.5, z], [0.75, 0.55, 0.5], "#ddd0bb").line([[5, 0.72, z - 0.2], [4.9, 1.1, z - 0.3]], 0.07, "#5b4636").line([[5, 0.72, z + 0.2], [4.9, 1.1, z + 0.3]], 0.07, "#5b4636"); for (const x of [3.3, 4.6]) b.tube([x, -0.3, z + 0.2], [x, -H, z + 0.2], 0.12, "#d6c8b2"); } }
    else { b.box([3.45, 0.35, MID], [2.2, 2.3, DEEP - 0.5], c, { top: [0.86, 0.94] }).add({ k: "mark", pts: [[2.3, 0.6, -0.9], [2.3, 0.6, 1.3], [2.42, 1.15, 1.25], [2.42, 1.15, -0.85]], c: "#bfe0ea", fin: "glass" }, { k: "mark", pts: [[2.8, 0.45, FRONT - 0.36], [3.9, 0.45, FRONT - 0.36], [3.8, 1.15, FRONT - 0.4], [2.9, 1.15, FRONT - 0.4]], c: "#bfe0ea", fin: "glass" }); for (const x of [-1.8, 3.6]) wheel(b, x, -H + 0.5, 0.5); }
  },
  deck: (b, c, c2, _H, noun) => {
    const big = noun === "ship", x0 = big ? -14 : -6.4, x1 = big ? 13 : 5.4, z0 = BACK; planks(b, x0, x1, z0, FRONT, "#c39a63"); b.box([(x0 + x1) / 2, -0.7, FRONT + 0.02], [x1 - x0, 1.1, 0.1], big ? c : "#3f7f8f").box([(x0 + x1) / 2, -0.24, FRONT + 0.08], [x1 - x0, 0.14, 0.06], big ? c2 : "#f0e3c4");
    if (!big) { b.plate([[x1, -1.3, FRONT], [x1 + 2.2, 0.55, MID], [x1, 0, FRONT]], [0, 0, -0.1], "#3f7f8f").plate([[x1, 0, z0], [x1, 0, FRONT], [x1 + 2.2, 0.4, MID]], [0, -0.1, 0], "#c39a63"); }
    rail(b, x0, x1, z0 + 0.08, big ? 1.05 : 0.7, big ? "#f2f0ea" : "#e8d9b4", big ? 3 : 2);
    // the wheelhouse stands behind the people and to one side
    const hx = big ? -2.5 : -2.1, w = big ? 2.4 : 1.7, h = big ? 2.7 : 2.15; b.box([hx, h / 2, z0 + 0.3], [w, h, 1.1], "#f3efe4").box([hx, h + 0.06, z0 + 0.3], [w + 0.3, 0.14, 1.4], big ? c2 : "#c9513c"); for (const dx of big ? [-0.75, 0, 0.75] : [-0.45, 0.45]) b.add({ k: "mark", pts: [[hx + dx - 0.27, h * 0.52, z0 + 0.855], [hx + dx + 0.27, h * 0.52, z0 + 0.855], [hx + dx + 0.27, h * 0.82, z0 + 0.855], [hx + dx - 0.27, h * 0.82, z0 + 0.855]], c: "#8fc4d8", fin: "glass" });
    if (big) b.tube([3.1, 0, z0 - 0.1], [2.9, 3.6, z0 - 0.1], 0.5, c2, 0.44).tube([2.95, 2.7, z0 - 0.1], [2.92, 3.2, z0 - 0.1], 0.52, "#d8433a"); else { b.tube([1.75, 0, z0 + 0.3], [1.75, 4.6, z0 + 0.3], 0.09, WOOD, 0.06).tube([1.75, 1.2, z0 + 0.3], [4, 3.2, z0 + 0.3], 0.05, WOOD).line([[1.75, 4.5, z0 + 0.3], [4, 3.2, z0 + 0.3]], 0.03, DARK).line([[1.75, 4.5, z0 + 0.3], [hx, h, z0 + 0.3]], 0.03, DARK); for (const [x, r] of [[3.1, 0.5], [2.5, 0.4]] as const) b.ball([x, r * 0.55, z0 + 0.45], [r * 2.4, r * 1.1, r * 1.8], "#4f8f7d"); }
    const lx = big ? 1.1 : 0.9, ly = big ? 0.62 : 0.42, r = big ? 0.36 : 0.3; b.line([...ring([lx, ly, z0 + 0.12], Z, r, 16), ring([lx, ly, z0 + 0.12], Z, r, 16)[0]], 0.15, "#e2602f"); for (const q of [0, 1, 2, 3]) { const t = Math.PI / 4 + (q * Math.PI) / 2; b.line([[lx + Math.cos(t - 0.16) * r, ly + Math.sin(t - 0.16) * r, z0 + 0.17], [lx + Math.cos(t + 0.16) * r, ly + Math.sin(t + 0.16) * r, z0 + 0.17]], 0.16, "#fbf6ea"); }
  },
  // logs side by side, tied with rope over two crossbars; a person's length across, with the sea on all sides
  raft: (b) => { const n = 6, z0 = -0.35, z1 = 1.55; for (let i = 0; i < n; i++) { const z = z0 + (i * (z1 - z0)) / (n - 1), a = 1.28 + seeded(i, 1) * 0.22, e = 1.28 + seeded(i, 2) * 0.22, c = i % 2 ? "#a9763f" : "#8f5f33"; b.tube([-a, -0.17, z], [e, -0.17, z], 0.19, c); for (const [x, s] of [[-a, -1], [e, 1]] as const) b.disc([x + s * 0.004, -0.17, z], [s, 0, 0], 0.15, "#e3c08a"); } for (const x of [-0.95, 0.95]) { b.tube([x, 0.04, z0 - 0.14], [x, 0.04, z1 + 0.14], 0.055, "#6f4826"); for (let i = 0; i < n; i++) b.line([[x - 0.09, 0.03, z0 + (i * (z1 - z0)) / (n - 1) - 0.12], [x + 0.09, 0.1, z0 + (i * (z1 - z0)) / (n - 1) + 0.12]], 0.035, "#e6d3a4"); } },
  hull: (b) => {
    const c = "#4d5a66"; b.lathe([-15, -0.95, MID], [12, -0.95, MID], [[0, 0.5], [0.1, 1.9], [0.5, 2.25], [0.9, 1.9], [1, 0.4]], c).box([-1, -0.02, MID], [24, 0.1, DEEP - 0.9], tone(c, 0.12)); for (let x = -12; x < 11; x += 1.6) b.line([[x, 0.035, BACK + 0.5], [x, 0.035, FRONT - 0.5]], 0.03, tone(c, -0.3));
    b.box([-3.3, 1.35, BACK + 0.4], [2.4, 2.7, 1.1], tone(c, 0.05), { top: [0.86, 0.8] }).box([-3.3, 1.9, BACK + 0.45], [4, 0.12, 0.5], tone(c, -0.1)).tube([-3.1, 2.6, BACK + 0.4], [-3.1, 4.3, BACK + 0.4], 0.09, STEEL).box([-3.1, 4.35, BACK + 0.45], [0.2, 0.26, 0.3], DARK); rail(b, 1.6, 7.5, BACK + 0.45, 0.8, STEEL, 2);
  },
  // it flies away from us: the engine ahead, the body to the right, the second wing overhead
  wing: (b, _c, c2, _H, noun) => {
    const c = noun === "biplane" ? "#d8593a" : "#e9edf0", x0 = -6.5, x1 = 3.1, two = noun === "biplane"; b.box([(x0 + x1) / 2, -0.13, MID], [x1 - x0, 0.26, DEEP], c).line([[x0, 0.02, FRONT - 0.9], [x1, 0.02, FRONT - 0.9]], 0.04, tone(c, -0.3)); for (let x = x0 + 1.2; x < x1; x += 1.3) b.line([[x, 0.012, BACK], [x, 0.012, FRONT]], 0.03, tone(c, -0.18));
    b.lathe([4.1, 0.25, 5.5], [4.1, 0.25, BACK - 3], [[0, 0.5], [0.2, 0.95], [0.7, 1.05], [1, 0.6]], two ? c2 : c); if (!two) b.lathe([-2.6, -0.35, 0.6], [-2.6, -0.2, BACK - 1.2], [[0, 0.2], [0.3, 0.55], [0.8, 0.6], [1, 0.42]], tone(c, -0.08));
    if (two) { b.box([(x0 + x1) / 2 + 1, 2.75, MID - 0.3], [x1 - x0 + 2, 0.2, DEEP - 1], c); for (const x of [-4.4, -2.1, 2.1]) b.tube([x, 0, BACK + 0.4], [x, 2.65, BACK + 0.4], 0.05, WOOD); b.line([[-4.4, 0, BACK + 0.4], [-2.1, 2.65, BACK + 0.4]], 0.02, DARK).line([[-4.4, 2.65, BACK + 0.4], [-2.1, 0, BACK + 0.4]], 0.02, DARK); }
    b.blades("prop", [two ? 4.1 : -2.6, two ? 0.25 : -0.2, BACK - (two ? 3.1 : 1.3)], "z", 1.25, 3, 2.6, DARK, 0.1);
  },
  basket: (b) => basket(b, false),
};
/** wicker as high as the hips; its near side is a machine of its own, so that it is painted before whoever stands in it */
function basket(b: Bench, front: boolean): void {
  const c = "#b98548", x = 1.85, h = 0.95, z0 = -1.3, z1 = 1.75, weave = (z: number) => { b.box([0, h / 2, z], [x * 2, h, 0.1], c); for (let i = 1; i < 6; i++) b.line([[-x, (h * i) / 6, z + 0.06], [x, (h * i) / 6, z + 0.06]], 0.022, tone(c, -0.28)); for (let i = -6; i <= 6; i++) b.line([[(i * x) / 6.5, 0.02, z + 0.06], [(i * x) / 6.5, h, z + 0.06]], 0.022, tone(c, -0.18)); b.line([[-x, h, z], [x, h, z]], 0.13, tone(c, -0.35)); };
  if (front) { b.part("near"); weave(0); /* (it stands at z1 by its path: studio/mount.ts) */ return; }
  planks(b, -x, x, z0, z1, tone(c, -0.1)); weave(z0); for (const s of [-1, 1]) { b.box([s * x, h / 2, (z0 + z1) / 2], [0.1, h, z1 - z0], tone(c, -0.12)); for (const z of [z0, z1]) b.line([[s * x, h, z], [s * 0.62, 3.55, 0.25 + (z > 0 ? 0.4 : -0.4)]], 0.045, DARK); }
  b.tube([0, 2.55, z0 + 0.6], [0, 2.85, z0 + 0.6], 0.2, STEEL).ball([0, 3.15, z0 + 0.6], [0.3, 0.7, 0.3], "#f7a531"); const top = [[0, 0.75], [0.12, 1.5], [0.3, 2.7], [0.55, 3.5], [0.8, 2.9], [0.94, 1.5], [1, 0.3]] as const, y0 = 3.5, y1 = 10.4, zc = 0.25;
  b.lathe([0, y0, zc], [0, y1, zc], top.map((q) => [q[0], q[1]]), "#e2574c"); /* (its panels) */ for (const w of [-0.62, 0, 0.62]) for (let i = 1; i < top.length; i++) { const at = (q: readonly [number, number], d: number): P3 => { const u = Math.max(-1.2, Math.min(1.2, w + d)); return [Math.sin(u) * q[1] * 1.01, y0 + (y1 - y0) * q[0], zc + Math.cos(u) * q[1] * 1.01]; }; b.add({ k: "mark", pts: [at(top[i - 1], -0.15), at(top[i - 1], 0.15), at(top[i], 0.15), at(top[i], -0.15)], c: "#f4c542" }); }
}

// ───────────── what goes past ─────────────
/** something that stands along the way: it slides by at the speed of the ride and comes round again */
const pass = (b: Bench, id: string, axis: "x" | "z", from: number, span: number, v: number, z?: number): Bench => { if (z !== undefined) (b.m.far ??= {})[id] = z; return b.part(id, { joint: { kind: "slide", at: [0, 0, 0], axis, range: [-span / 2, span / 2], loop: true }, drive: { from: "engine", ratio: axis === "x" ? -v : v, phase: from } }); };
function land(b: Bench, H: number, v: number, wires: boolean): void {
  const y = -H, tree = (id: string, x: number, z: number, k: number, i: number) => { const c = ["#4f8f4c", "#6aa84f", "#3f7d4a"][i % 3]; pass(b, id, "x", x, 72, v, z).tube([0, y, z], [0, y + 2.6 * k, z], 0.2 * k, "#7a5636", 0.13 * k).ball([0, y + 3.5 * k, z], [3 * k, 2.6 * k, 2.6 * k], c).ball([0.9 * k, y + 2.9 * k, z + 0.3], [1.9 * k, 1.6 * k, 1.7 * k], tone(c, 0.12)); };
  for (let i = 0; i < 7; i++) tree(`tree${i}`, -36 + i * 10.3 + seeded(i, 3) * 4, -13 - seeded(i, 4) * 9, 1.25 + seeded(i, 5) * 0.7, i);
  for (let i = 0; i < 2; i++) { const z = -17 - i * 4, c = i ? "#e6cfa0" : "#d9b48a"; pass(b, `house${i}`, "x", -14 + i * 34, 72, v, z).box([0, y + 1.6, z], [4.4, 3.2, 3], c).box([0, y + 3.8, z], [5.2, 1.4, 3.8], i ? "#a94f3a" : "#8a6a45", { top: [0.6, 0.06] }).box([0.6, y + 1.1, z + 1.52], [0.8, 2, 0.05], "#6b4a35"); }
  // the poles along the line, one after the other: the eye counts the speed by them
  if (v > 2) for (let i = 0; i < 4; i++) { pass(b, `pole${i}`, "x", -36 + i * 18, 72, v, -7.5).tube([0, y, -7.5], [0, y + (wires ? 7 : 6.2), -7.5], 0.1, wires ? "#7d5f45" : STEEL, 0.08); if (wires) b.box([0, y + 6.5, -7.5], [0.12, 0.12, 1.5], "#6b4a35"); else b.line([[0, y + 6.1, -7.5], [0, y + 6.4, -6.3]], 0.09, STEEL).add({ k: "ball", at: [0, y + 6.3, -6.2], size: [0.3, 0.16, 0.5], c: LAMP, fin: "glow" }); }
}
function sea(b: Bench, H: number, v: number): void {
  const y = -H + 0.02; for (let i = 0; i < 10; i++) { const z = i < 7 ? -4 - i * i * 0.75 - seeded(i, 6) * 1.5 : 4 + (i - 7) * 2, w = 1.1 + seeded(i, 7) * 1.4; pass(b, `foam${i}`, "x", -22 + i * 4.7, 44, v, z).line([[-w, y, z], [-w * 0.4, y + 0.07, z], [w * 0.3, y, z], [w, y + 0.06, z]], 0.07, "#f1f8f9"); }
}
/** another vessel out there, broadside on, as far away as leaves it whole in the picture */
function ship(b: Bench, H: number, v: number): void {
  const y = -H, z = -26, h = "#c9513c"; pass(b, "ship", "x", 3, 90, Math.min(0.35, v), z).plate([[-6, y - 0.2, z], [5, y - 0.2, z], [6.8, y + 2.2, z], [-6.6, y + 2.2, z]], [0, 0, -2.4], h).box([-0.6, y + 2.35, z - 1.2], [13, 0.3, 2.5], PALE).box([-1.8, y + 3.4, z - 1.2], [6, 1.9, 1.9], "#f3efe4").box([-1.2, y + 4.9, z - 1.2], [3, 1.2, 1.5], "#f3efe4").tube([-3, y + 4, z - 1.2], [-3.1, y + 6.8, z - 1.2], 0.55, DARK, 0.5); for (let x = -4; x < 1; x += 0.9) b.add({ k: "mark", pts: [[x, y + 3.2, z - 0.24], [x + 0.5, y + 3.2, z - 0.24], [x + 0.5, y + 3.8, z - 0.24], [x, y + 3.8, z - 0.24]], c: "#8fc4d8", fin: "glass" });
}
function clouds(b: Bench, away: boolean, v: number): void { for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, x = away ? s * (7 + seeded(i, 8) * 16) : -30 + i * 7, z = away ? 0 : -14 - seeded(i, 8) * 22, y = -5 + seeded(i, 9) * 7, k = 1 + seeded(i, 10) * 0.9; pass(b, `cloud${i}`, away ? "z" : "x", away ? -40 + i * 7 : x, away ? 84 : 64, away ? 12 : v); for (const [dx, dy, r] of [[0, 0, 2.2], [1.9, -0.3, 1.6], [-1.9, -0.35, 1.7]] as const) b.ball([(away ? x : 0) + dx * k, y + dy * k, (away ? -22 : 0) + z], [r * 1.7 * k, r * 1.05 * k, r * 1.3 * k], dx ? "#eef3f8" : "#fbfdff"); } }
/** what comes over the heads of whoever is on top: far ahead until the story brings it (its `drive` is given keys, story/stage/world.ts) */
export const OVERHEAD = 400;
function over(b: Bench, H: number): void {
  const rock = "#5d5550", put = (id: string) => b.part(id, { joint: { kind: "slide", at: [0, 0, 0], axis: "x" }, drive: { keys: [{ t: 0, v: OVERHEAD }] } }), L = 90;
  put("tunnel").box([L / 2, 1, BACK - 1.6], [L, 2 * H + 8, 0.5], "#3a3438").box([L / 2, 7.2, 0.4], [L, 10, DEEP + 2.6], rock).box([L / 2, 2.13, 0.4], [L, 0.16, DEEP + 2.7], "#8a7d70").box([-0.25, 6.6, 0.5], [0.6, 9.4, DEEP + 3], "#a99a87"); for (let x = 4; x < L; x += 5) b.box([x, 0, BACK - 1.3], [0.45, 4.3, 0.2], "#5a5055"); for (let x = 6.5; x < L; x += 10) b.add({ k: "ball", at: [x, 1.5, BACK - 1.25], size: [0.4, 0.24, 0.2], c: LAMP, fin: "glow" });
  put("bridge").box([1.6, 2.65, -4], [3.2, 0.7, 16], "#9a8f86").box([0.05, 3.3, -4], [0.12, 0.7, 16], PALE).box([3.15, 3.3, -4], [0.12, 0.7, 16], PALE).box([1.6, -H / 2 + 1.1, BACK - 2.4], [1.6, H + 2.4, 0.9], "#887d75"); void U;
}
