import type { Manner, Signs } from "./types";

/** nakshiKantha: set down like a patch: one held sign, arrives hard, settles once, and nothing sways */
export const manner: Manner = {
  acts: {
    gesture: { wind: 3, go: 6, over: 0.04, hold: 24, settle: 3 },
    look: { wind: 3, go: 6, over: 0, hold: 24, settle: 3 },
    walk: { wind: 3, go: 12, over: 0, hold: 0, settle: 3 },
    run: { wind: 3, go: 8, over: 0, hold: 0, settle: 3 },
    jump: { wind: 6, go: 8, over: 0.04, hold: 6, settle: 4 },
    give: { wind: 3, go: 9, over: 0.04, hold: 18, settle: 3 },
    take: { wind: 3, go: 9, over: 0.04, hold: 18, settle: 3 },
    hit: { wind: 6, go: 2, over: 0.04, hold: 5, settle: 6 },
    fall: { wind: 3, go: 15, over: 0.05, hold: 20, settle: 3 },
    sit: { wind: 3, go: 9, over: 0.04, hold: 18, settle: 3 },
    shock: { wind: 2, go: 2, over: 0.04, hold: 14, settle: 3 },
    laugh: { wind: 3, go: 6, over: 0.04, hold: 24, settle: 3 },
    cry: { wind: 3, go: 9, over: 0, hold: 36, settle: 3 },
  },
  size: 1.2, rate: { talk: 3, walk: 3, action: 2, tender: 4 }, ease: "set", talk: { signs: 1, on: "word", with: "arm" },
  idle: "none", listener: "still", walk: { bob: 0.01, step: 0.15, lean: 0, arms: 0 },
};
/** the signs: emblems: both arms make one flat figure to us, set down whole and kept until the next one */
export const signs: Signs = {
  home: { calm: { N: [0.62, -0.62, 0.1], F: [0.62, -0.62, 0.1] }, glad: { N: [0.7, -0.4, 0.1], F: [0.7, -0.4, 0.1], head: -3 }, cross: { n: [-42, 46], f: [44, -34] }, low: { n: [24, 92], f: [22, 90], head: 11 }, scared: { N: [0.5, -0.1, 0.4], F: [0.5, -0.1, 0.4], lean: -3 } },
  talk: {
    calm: [{ F: [0.7, 0.3, 0.12], n: [-42, 46], head: -3 }, { N: [0.84, -0.12, 0.1], F: [0.84, -0.12, 0.1] }, { N: [0.62, 0.34, 0.1], F: [0.84, -0.4, 0.1], head: 2 }, { N: [0.5, -0.42, 0.5], F: [0.5, -0.42, 0.5], lean: 3, head: 3 }],
    glad: [{ N: [0.66, 0.42, 0.08], F: [0.66, 0.42, 0.08], head: -5 }, { F: [0.72, 0.36, 0.1], N: [0.88, -0.3, 0.08], head: -4 }, { N: [0.86, 0.02, 0.08], F: [0.86, 0.02, 0.08], head: -3 }],
    cross: [{ F: [0.66, 0.36, 0.2], n: [-42, 46], lean: 4, finger: 1 }, { N: [0.8, -0.5, 0.1], F: [0.62, 0.2, 0.4], lean: 5 }, { N: [0.7, 0.12, 0.2], F: [0.7, 0.12, 0.2], lean: 5, dip: 0.8 }],
    low: [{ n: [9, 118], F: [0.8, -0.44, 0.1], head: 10 }, { N: [0.66, -0.52, 0.3], F: [0.66, -0.52, 0.3], head: 13, lean: 4 }],
    scared: [{ N: [0.66, 0.2, 0.2], F: [0.66, 0.2, 0.2], lean: -6 }, { F: [0.62, 0.1, 0.44], n: [9, 118], lean: -5 }],
  },
  hear: {
    calm: [{ n: [26, 100], f: [24, 98], head: 2 }, { F: [0.74, -0.3, 0.2], n: [-42, 46], head: -4 }], glad: [{ n: [26, 100], f: [24, 98], head: -4 }, { N: [0.72, 0.16, 0.1], F: [0.72, 0.16, 0.1], head: -4 }], cross: [{ n: [-42, 46], f: [44, -34], head: -3 }, { N: [0.8, -0.2, 0.1], F: [0.62, 0.16, 0.44], lean: -3 }],
    low: [{ n: [24, 92], f: [22, 90], head: 12 }, { n: [9, 118], f: [20, 86], head: 16, lean: 3 }], scared: [{ N: [0.5, -0.1, 0.4], F: [0.5, -0.1, 0.4], lean: -4 }, { N: [0.7, 0.24, 0.1], F: [0.7, 0.24, 0.1], lean: -7 }],
  },
  after: [{ n: [26, 100], f: [24, 98], head: 6 }, { N: [0.74, -0.36, 0.1], F: [0.74, -0.36, 0.1], head: -4 }],
  idle: [{ F: [0.72, 0.3, 0.1], n: [-42, 46], head: -3 }, { n: [26, 100], f: [24, 98], head: 5 }, { N: [0.84, -0.2, 0.1], F: [0.84, -0.2, 0.1], turn: 24 }, { N: [0.7, 0.26, 0.1], F: [0.84, -0.42, 0.1], head: -3 }, { n: [-42, 46], f: [44, -34], head: 7 }],
  shift: [{ turn: 24, lean: 11 }, { head: 8, lean: -10 }],
  big: { startled: { lean: 0, head: 0, armN: [16, 24], armF: [12, 20], N: [0.62, 0.5, 0.1], F: [0.62, 0.5, 0.1], legN: [6, 0], legF: [-8, 0] }, laugh: { lean: -4, head: -13, armN: [-42, 46], armF: [42, -46] }, fallen: { armN: [90, 90], armF: [90, 90], legN: [-106, -106], legF: [-106, -106] }, slip: { lean: 0, head: 10, armN: [20, 30], armF: [20, 30], N: [0.8, -0.1, 0.1], F: [0.8, -0.1, 0.1] }, ashamed: { lean: 13, head: 34, on: { f: "belly" } }, proudly: { lean: -8, head: -14 }, rage: { lean: 10, head: -6, N: [0.7, -0.3, 0.1], F: [0.36, 0.5, 0.75] }, terror: { lean: -10, head: 0, N: [0.7, 0.4, 0.1], F: [0.5, 0.55, 0.6] } },
  shake: { dip: 0, lean: 0, head: 5, len: 12 },
  seat: { lean: -2, head: 0, turn: 0, roll: 0, n: 0, f: 6 },
  stride: { n: [24, 96], f: [20, 92], rock: 0 },
  into: 3, tilt: 0, ant: 0.12, sway: 0, weight: 0, bump: 0, lead: 0, every: 54, quiet: [1.8, 2],
};
