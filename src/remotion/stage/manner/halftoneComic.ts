import type { Manner, Signs } from "./types";

/** halftoneComic: strikes in one drawing, then stands in the strongest pose */
export const manner: Manner = {
  acts: {
    gesture: { wind: 7, go: 2, over: 0.08, hold: 18, settle: 6 },
    look: { wind: 2, go: 2, over: 0, hold: 16, settle: 4 },
    walk: { wind: 4, go: 14, over: 0, hold: 0, settle: 4 },
    run: { wind: 5, go: 8, over: 0, hold: 0, settle: 4 },
    jump: { wind: 9, go: 4, over: 0.1, hold: 8, settle: 6 },
    give: { wind: 6, go: 4, over: 0.05, hold: 14, settle: 6 },
    take: { wind: 6, go: 4, over: 0.05, hold: 14, settle: 6 },
    hit: { wind: 9, go: 2, over: 0.15, hold: 14, settle: 6 },
    fall: { wind: 9, go: 3, over: 0.08, hold: 18, settle: 6 },
    sit: { wind: 6, go: 8, over: 0.05, hold: 14, settle: 6 },
    shock: { wind: 1, go: 2, over: 0.12, hold: 20, settle: 6 },
    laugh: { wind: 4, go: 4, over: 0.06, hold: 24, settle: 6 },
    cry: { wind: 5, go: 8, over: 0, hold: 34, settle: 6 },
  },
  size: 1.3, rate: { talk: 4, walk: 2, action: 2, tender: 4 }, ease: "hard", talk: { signs: 1, on: "word", with: "arm" },
  idle: "none", listener: "holdsPose", walk: { bob: 0.015, step: 0.46, lean: 12, arms: 1 },
};
/** the signs: a coil, one blow, and the strongest shape kept: a line from the back foot to the hand */
export const signs: Signs = {
  home: { calm: { n: [-42, 46], f: [-6, 14], lean: -3, turn: 10 }, glad: { n: [-42, 46], f: [44, -34], lean: -6, head: -5 }, cross: { n: [-8, 58], f: [-6, 52], lean: 9, head: -4 }, low: { n: [4, 18], f: [0, 12], lean: 9, head: 17, dip: 1 }, scared: { N: [0.5, -0.3, -0.3], F: [0.4, -0.1, 0.5], lean: -9, dip: 1.4 } },
  talk: {
    calm: [{ F: [0.34, 0.04, 0.93], n: [-42, 46], lean: 13, head: -5, dip: 1 }, { N: [0.94, -0.06, -0.25], F: [0.72, -0.24, 0.6], lean: -7, head: -6 }, { F: [0.3, -0.4, 0.82], N: [0.6, -0.5, -0.4], lean: 16, head: -9, dip: 2 }],
    glad: [{ N: [0.8, 0.5, -0.1], F: [0.66, 0.5, 0.4], lean: -10, head: -9 }, { F: [0.36, 0.3, 0.86], n: [-42, 46], lean: 9, head: -8 }],
    cross: [{ F: [0.26, 0.06, 0.97], N: [0.5, -0.4, -0.6], lean: 19, head: -9, dip: 2, finger: 1 }, { N: [0.76, -0.5, -0.2], F: [0.7, -0.5, 0.3], lean: 15, head: -12, dip: 2 }, { F: [0.5, 0.5, 0.6], n: [-42, 46], lean: 8, head: -3 }],
    low: [{ n: [9, 118], f: [0, 12], lean: 13, head: 20, dip: 1.6 }, { N: [0.6, -0.66, 0.1], F: [0.44, -0.6, 0.5], lean: 14, head: 14, dip: 2 }],
    scared: [{ F: [0.4, 0.1, 0.84], N: [0.6, -0.1, -0.5], lean: -17, head: -4, dip: 2 }, { N: [0.6, 0.14, 0.4], F: [0.56, 0.14, 0.6], lean: -14, dip: 1.6 }],
  },
  hear: {
    calm: [{ n: [30, 100], f: [28, 98], lean: -5, head: -2 }, { n: [-42, 46], f: [-6, 14], lean: 8, head: -6 }], glad: [{ n: [-42, 46], f: [44, -34], lean: -7, head: -6 }, { n: [30, 100], f: [28, 98], lean: 6, head: -7 }], cross: [{ n: [30, 100], f: [28, 98], lean: -8, head: 4 }, { n: [-8, 58], f: [-6, 52], lean: 13, head: -7, dip: 1.6 }],
    low: [{ n: [4, 18], f: [0, 12], lean: 9, head: 17, dip: 1 }, { n: [-42, 46], f: [0, 12], lean: 4, head: 20, turn: -34 }], scared: [{ N: [0.5, -0.3, -0.3], F: [0.4, -0.1, 0.5], lean: -9, dip: 1.4 }, { N: [0.7, -0.2, -0.5], F: [0.44, 0.06, 0.74], lean: -17, dip: 2.4 }],
  },
  after: [{ n: [30, 100], f: [28, 98], lean: -7, head: -3 }, { n: [-42, 46], f: [-6, 14], turn: -36, lean: -3, head: 6 }],
  idle: [{ n: [-42, 46], f: [-6, 14], lean: 7, head: -8 }, { n: [30, 100], f: [28, 98], lean: -6, turn: 30 }, { F: [0.4, 0.3, 0.76], n: [-42, 46], lean: 10, head: -9 }, { n: [-8, 58], f: [-6, 52], lean: 10, head: 6, dip: 1.4 }, { n: [-42, 46], f: [44, -34], lean: -8, turn: -34, head: -6 }],
  draw: { N: [0.6, -0.2, -0.66], F: [0.44, -0.3, -0.2], lean: -12, head: 7, dip: 2.4 },
  shift: [{ lean: 10, head: -8, turn: 20 }, { lean: -10, head: 4, turn: -34 }],
  big: { startled: { lean: -21, head: 6, armN: [20, 30], armF: [60, 80], N: [0.84, -0.36, -0.3], F: [0.42, 0.2, 0.88], legN: [22, 4], legF: [-26, -4], hip: -30 }, laugh: { lean: -13, head: -13, armN: [24, 104], armF: [44, -34], on: { n: "belly" } }, fallen: { armN: [212, 240], armF: [20, 14], legN: [-150, -40], legF: [-138, -140] }, slip: { lean: -24, head: 12, armN: [20, 30], armF: [60, 80], N: [0.96, 0.2, -0.2], F: [0.6, 0.66, 0.4], hip: -20 }, ashamed: { lean: 15, head: 34, on: { f: "belly" } }, relieved: { lean: -15, head: -24, on: { n: "heart" } }, proudly: { lean: -13, head: -13, legN: [20, 0], legF: [-22, 0] }, rage: { lean: 22, head: -14, legN: [30, -8], legF: [-28, 0], hip: -16, N: [0.78, -0.3, -0.45], F: [0.34, 0.36, 0.86] }, terror: { lean: -25, head: 4, hip: -20, legN: [30, -10], legF: [-24, -10], N: [0.86, 0.16, -0.2], F: [0.46, 0.46, 0.78] }, tender: { lean: 12, head: 14, on: { n: "heart", f: "heart" } } },
  shake: { dip: 0, lean: 1.5, head: 2, len: 8 },
  seat: { lean: 6, head: -8, turn: -12, roll: -2, n: -20, f: 18 },
  stride: { n: [10, 56], f: [-10, 56], head: -8, rock: 4 },
  into: 9, tilt: 0.75, ant: 0.1, sway: 0, weight: 0, bump: 0, lead: 0, every: 60, quiet: [2.2, 2.2],
};
