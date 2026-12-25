import type { Manner, Signs } from "./types";

/** rubberHose: winds up long, snaps, stretches, wobbles; everybody bobs, also the listener */
export const manner: Manner = {
  acts: {
    gesture: { wind: 6, go: 5, over: 0.12, hold: 14, settle: 4 },
    look: { wind: 3, go: 4, over: 0.12, hold: 12, settle: 4 },
    walk: { wind: 4, go: 15, over: 0.08, hold: 0, settle: 4 },
    run: { wind: 4, go: 8, over: 0.1, hold: 0, settle: 4 },
    jump: { wind: 8, go: 7, over: 0.35, hold: 2, settle: 8 },
    give: { wind: 6, go: 6, over: 0.15, hold: 12, settle: 4 },
    take: { wind: 6, go: 6, over: 0.15, hold: 12, settle: 4 },
    hit: { wind: 15, go: 2, over: 0.4, hold: 4, settle: 6 },
    fall: { wind: 14, go: 4, over: 0.25, hold: 8, settle: 8 },
    sit: { wind: 5, go: 8, over: 0.2, hold: 10, settle: 6 },
    shock: { wind: 3, go: 3, over: 0.35, hold: 12, settle: 8 },
    laugh: { wind: 4, go: 5, over: 0.15, hold: 30, settle: 6 },
    cry: { wind: 6, go: 8, over: 0.12, hold: 30, settle: 6 },
  },
  size: 1.5, rate: { talk: 2, walk: 1, action: 1, tender: 2 }, ease: "snap", talk: { signs: 2, on: "beat", with: "wholeBody" },
  idle: "bounce", listener: "bobs", walk: { bob: 0.045, step: 0.45, lean: -7, arms: 1.8 },
};
/** the signs: the whole body throws the word from one side to the other, on the beat */
export const signs: Signs = {
  home: { calm: { N: [0.6, -0.6, 0.05], F: [0.58, -0.6, 0.2], lean: -2 }, glad: { n: [-42, 46], f: [44, -34], lean: -5, head: -5 }, cross: { n: [-8, 58], f: [-6, 52], lean: 8, head: -3 }, low: { n: [2, 10], f: [2, 8], lean: 12, head: 16, dip: 2 }, scared: { n: [24, 96], f: [22, 94], lean: -6, dip: 2.4 } },
  talk: {
    calm: [{ N: [0.94, 0.16, 0], F: [0.5, -0.5, 0.4], lean: -9, head: -8, dip: -1 }, { F: [0.8, 0.22, 0.4], N: [0.6, -0.6, -0.1], lean: 11, head: 4, dip: 1.6 }, { N: [0.95, -0.1, 0.05], F: [0.95, -0.1, 0.15], head: -6, lean: -5, dip: -1 }, { N: [0.5, -0.64, 0.4], F: [0.5, -0.64, 0.5], lean: 14, head: -8, dip: 3 }],
    glad: [{ N: [0.72, 0.6, 0], F: [0.72, 0.6, 0.1], lean: -10, head: -10, dip: -2 }, { N: [0.9, 0.3, 0], F: [0.6, -0.5, 0.4], lean: 8, dip: 2 }, { F: [0.88, 0.34, 0.2], N: [0.6, -0.5, 0.1], lean: -8, head: -6, dip: -1.6 }],
    cross: [{ F: [0.5, 0.2, 0.84], n: [-42, 46], lean: 16, dip: 1.6, finger: 1 }, { N: [0.8, -0.56, 0], F: [0.8, -0.56, 0.1], lean: 12, head: -10, dip: 3 }, { N: [0.8, 0.44, 0], F: [0.8, 0.44, 0.2], lean: -10, head: -4, dip: -1.6 }],
    low: [{ N: [0.7, -0.66, 0.1], F: [0.66, -0.66, 0.2], lean: 14, head: 14, dip: 2.6 }, { n: [9, 118], F: [0.7, -0.5, 0.4], lean: 8, head: 12, dip: 1.6 }],
    scared: [{ N: [0.9, 0.3, 0.1], F: [0.88, 0.3, 0.2], lean: -14, head: -6, dip: -1.4 }, { n: [26, 98], f: [24, 96], lean: 10, dip: 3.4, head: 5 }],
  },
  hear: {
    calm: [{ N: [0.6, -0.62, 0.05], F: [0.58, -0.62, 0.2], head: -3 }, { n: [-42, 46], f: [44, -34], lean: -5, head: 4 }], glad: [{ n: [-42, 46], f: [44, -34], lean: -5, head: -6 }, { N: [0.84, 0.2, 0.05], F: [0.82, 0.2, 0.15], lean: -7, head: -6, dip: -1 }], cross: [{ n: [-42, 46], f: [44, -34], lean: 7, head: -4 }, { n: [-8, 58], f: [-6, 52], lean: 12, dip: 1.6 }],
    low: [{ n: [2, 10], f: [2, 8], lean: 11, head: 16, dip: 2 }, { n: [24, 92], f: [22, 90], lean: 9, head: 14, dip: 2.4 }], scared: [{ n: [24, 96], f: [22, 94], lean: -8, dip: 2.4 }, { N: [0.88, 0.24, 0.1], F: [0.86, 0.24, 0.2], lean: -13, dip: -1 }],
  },
  after: [{ n: [-42, 46], f: [44, -34], lean: -8, head: -8 }, { N: [0.94, -0.06, 0], F: [0.94, -0.06, 0.1], head: 6, dip: -1.6 }],
  idle: [{ n: [-42, 46], f: [44, -34], lean: -6, head: -5 }, { N: [0.9, 0.1, 0], F: [0.6, -0.5, 0.3], turn: 34, dip: 1 }, { N: [0.5, -0.64, 0.3], F: [0.5, -0.64, 0.4], lean: 13, head: 10, dip: 2.4 }, { F: [0.86, 0.26, 0.2], N: [0.6, -0.5, 0], turn: -30, lean: -7 }],
  draw: { N: [0.56, -0.5, -0.5], F: [0.5, -0.5, -0.4], lean: -12, head: 8, dip: 4 },
  shift: [{ lean: -10, head: -5, turn: 24 }, { lean: 5, head: 9, turn: 30, dip: 1.5 }],
  big: { startled: { lean: -16, head: -10, armN: [16, 24], armF: [12, 20], N: [0.8, 0.62, 0], F: [0.8, 0.62, 0], legN: [14, 0], legF: [-16, 0] }, laugh: { lean: 26, head: -14, armN: [22, 40], armF: [40, 60], F: [0.76, 0.6, 0.1], hip: -14, on: { n: "belly" } }, fallen: { armN: [150, 186], armF: [120, 166], legN: [-140, -150], legF: [-122, -112] }, slip: { lean: -20, head: -8, armN: [40, 60], armF: [40, 60], N: [0.9, 0.3, 0], F: [0.9, 0.3, 0], hip: -16 }, ashamed: { lean: 20, head: 38, hip: -18, on: { n: "belly", f: "belly" } }, relieved: { lean: -20, head: -20, hip: -14, on: { n: "heart" } }, proudly: { lean: -24, head: -4, hip: 6 }, giggle: { lean: 20, head: 10, hip: -18, on: { n: "chest", f: "chest" } }, rage: { lean: 24, head: -14, hip: -10, N: [0.8, -0.5, -0.2], F: [0.8, -0.4, 0.3] }, terror: { lean: -20, head: -8, hip: -16, N: [0.74, 0.7, 0], F: [0.74, 0.7, 0] }, tender: { lean: 14, head: 16, on: { n: "heart", f: "heart" } } },
  shake: { dip: 0.06, lean: 8, head: 12, len: 8 },
  seat: { lean: 0, head: -2, turn: 6, roll: -2, n: 10, f: -12 },
  stride: { n: [16, 78], f: [-10, 78], head: -8, rock: 10 },
  into: 8, tilt: 0.6, ant: 0.18, sway: 0.2, weight: 0, bump: 0.6, lead: 2, every: 60, quiet: [1, 1.4],
};
