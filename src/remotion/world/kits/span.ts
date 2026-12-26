import { Bench, STEEL, tone, type Machine } from "./shapes";
/**
 * The bridge behind whoever has just got off it: a river that comes towards us, a road on two piers over it, and a middle that hangs on one hinge at each side.
 * Its two halves and the water they strike are moved by the story (story/bridge.ts gives their keys). x along the road, y up, metres.
 */
const HALF = 5.6, DECK = 3.6, Z = 0, W = 3, FAR = 26, RUST = "#9c5238", ROAD = "#6a6d76", STONE = "#a39c90", WATER = "#5fa3bd";
export function bridgeOver(id: string, what: string): Machine {
  const b = new Bench(id, what, [44, 6, 4]);
  b.part("river").plate([[-HALF - 2.6, 0.02, 5], [HALF + 2.6, 0.02, 5], [HALF + 1.2, 0.02, -FAR], [-HALF - 1.2, 0.02, -FAR]], [0, -0.02, 0], WATER); for (let i = 0; i < 9; i++) { const z = 4 - i * 2.4, x = ((i * 37) % 9) - 4.5; b.line([[x, 0.05, z], [x + 0.7, 0.09, z], [x + 1.5, 0.05, z]], 0.08, tone(WATER, 0.55)); }
  const truss = (x0: number, x1: number, n: number) => { for (const z of [Z - W / 2, Z + W / 2]) { b.line([[x0, DECK + 1.7, z], [x1, DECK + 1.7, z]], 0.16, RUST); const s = (x1 - x0) / n; for (let i = 0; i <= n; i++) b.line([[x0 + i * s, DECK, z], [x0 + i * s, DECK + 1.7, z]], 0.12, RUST); for (let i = 0; i < n; i++) b.line([[x0 + i * s, DECK + (i % 2 ? 1.7 : 0), z], [x0 + (i + 1) * s, DECK + (i % 2 ? 0 : 1.7), z]], 0.1, tone(RUST, -0.15)); } };
  for (const s of [-1, 1]) { b.part(s < 0 ? "left" : "right").box([s * (HALF + 0.5), DECK / 2 - 0.2, Z], [1.3, DECK - 0.3, W + 0.6], STONE, { top: [0.8, 0.9] }).box([s * (HALF + 7.5), DECK - 0.2, Z], [15, 0.42, W], ROAD).box([s * (HALF + 13), DECK / 2 - 0.2, Z], [6, DECK - 0.3, W + 1.4], tone(STONE, -0.12), { top: [0.7, 0.8] }); truss(s * HALF, s * (HALF + 9), 5);
    b.part(s < 0 ? "fallL" : "fallR", { joint: { kind: "hinge", at: [s * HALF, DECK - 0.2, Z], axis: "z", range: [-60, 60] }, drive: { keys: [{ t: 0, v: 0 }] } }).box([(s * HALF) / 2, DECK - 0.2, Z], [HALF, 0.42, W], tone(ROAD, 0.08)); truss(0, s * HALF, 3); b.line([[s * 0.1, DECK - 0.1, W / 2], [s * -0.5, DECK - 0.35, W / 2 - 0.4]], 0.09, STEEL); }
  b.part("splash", { joint: { kind: "slide", at: [0, 0, 0], axis: "y" }, drive: { keys: [{ t: 0, v: -9 }] } }); for (const [x, y, r] of [[-2.2, 0.5, 1.3], [-1, 1.2, 1.5], [0.2, 1.7, 1.7], [1.3, 1.1, 1.4], [2.4, 0.5, 1.2]] as const) b.ball([x, y, Z + W / 2 + 0.6], [r, r * 1.15, 0.8], "#eef8fb");
  b.m.goes = { on: "ground", by: "none", top: 0 }; return b.m;
}
/** a chain between two machines, as long as the gap between them */
export function towLine(id: string, what: string): Machine { const b = new Bench(id, what, [1.6, 0.2, 0.2]); b.part("line"); for (let i = 0; i < 11; i++) { const x = -0.95 + i * 0.19, y = (q: number) => 0.72 - 0.1 * (1 - (q / 0.95) ** 2); b.line([[x - 0.1, y(x - 0.1), 0], [x + 0.1, y(x + 0.1), 0]], i % 2 ? 0.1 : 0.06, i % 2 ? STEEL : tone(STEEL, -0.35)); } b.m.goes = { on: "ground", by: "none", top: 0 }; return b.m; }
