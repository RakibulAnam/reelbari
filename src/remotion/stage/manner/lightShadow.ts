import type { Manner, Signs } from "./types";

/** lightShadow: one clear sign a sentence, slow in and slow out, never past the pose; the shadow of the listener answers */
export const manner: Manner = {
  acts: {
    gesture: { wind: 6, go: 18, over: 0, hold: 20, settle: 12 },
    look: { wind: 0, go: 9, over: 0, hold: 18, settle: 10 },
    walk: { wind: 6, go: 18, over: 0, hold: 0, settle: 12 },
    run: { wind: 5, go: 9, over: 0, hold: 0, settle: 10 },
    jump: { wind: 7, go: 14, over: 0, hold: 4, settle: 12 },
    give: { wind: 6, go: 18, over: 0, hold: 16, settle: 12 },
    take: { wind: 6, go: 18, over: 0, hold: 16, settle: 12 },
    hit: { wind: 6, go: 2, over: 0, hold: 3, settle: 12 },
    fall: { wind: 4, go: 18, over: 0, hold: 20, settle: 14 },
    sit: { wind: 6, go: 20, over: 0, hold: 16, settle: 12 },
    shock: { wind: 0, go: 5, over: 0, hold: 8, settle: 14 },
    laugh: { wind: 4, go: 14, over: 0, hold: 20, settle: 12 },
    cry: { wind: 6, go: 22, over: 0, hold: 40, settle: 14 },
  },
  size: 1, rate: { talk: 1, walk: 1, action: 1, tender: 2 }, ease: "soft", talk: { signs: 1, on: "word", with: "arm" },
  idle: "breathe", listener: "shadowAnswers", walk: { bob: 0.012, step: 0.42, lean: 2, arms: 0.7 },
};
/** the signs: one long arm at a time, open to the side so the black shape reads; everything else hangs */
export const signs: Signs = {
  home: { calm: { n: [4, 12], f: [-3, 8] }, glad: { n: [6, 14], f: [-4, 8], head: -4 }, cross: { n: [2, 8], f: [-6, 10], lean: 2, head: 2 }, low: { n: [6, 16], f: [2, 10], lean: 6, head: 14 }, scared: { n: [12, 40], f: [6, 30], lean: -4, head: -2 } },
  talk: {
    calm: [{ F: [0.42, -0.22, 0.86], n: [4, 12], head: -3, lean: 2 }, { N: [0.88, -0.24, -0.05], f: [-3, 8], head: -4, turn: -14 }, { F: [0.4, 0.14, 0.86], n: [4, 12], head: -5 }],
    glad: [{ F: [0.5, 0.3, 0.74], n: [4, 12], head: -9, lean: -3 }, { N: [0.9, 0.06, 0.05], f: [-3, 8], head: -7, lean: -2 }],
    cross: [{ F: [0.24, 0.06, 0.96], n: [2, 8], lean: 6, head: 1, finger: 1 }, { N: [0.92, -0.14, 0], f: [-6, 10], lean: 3, head: 2, turn: -12 }],
    low: [{ n: [9, 118], f: [2, 10], lean: 6, head: 15 }, { F: [0.36, -0.46, 0.76], n: [6, 16], lean: 5, head: 11 }],
    scared: [{ F: [0.34, 0.1, 0.8], n: [12, 40], lean: -9, head: -5 }, { N: [0.84, -0.02, -0.2], f: [6, 30], lean: -6, turn: -26 }],
  },
  hear: {
    calm: [{ n: [4, 12], f: [-3, 8] }, { n: [9, 118], f: [-4, 8], head: 9, lean: -2 }], glad: [{ n: [6, 14], f: [-4, 8], head: -3 }, { n: [9, 118], f: [-4, 8], head: -6, lean: -2 }], cross: [{ n: [2, 8], f: [-6, 10], lean: -3, head: -3 }, { n: [-34, 20], f: [-30, 14], turn: -34, head: 2 }],
    low: [{ n: [6, 16], f: [2, 10], lean: 5, head: 12 }, { n: [9, 118], f: [2, 10], lean: 8, head: 20 }], scared: [{ n: [12, 40], f: [6, 30], lean: -4 }, { F: [0.4, -0.12, 0.7], n: [12, 40], lean: -10, head: -4 }],
  },
  after: [{ n: [4, 12], f: [-3, 8], head: 14, lean: 3 }, { n: [4, 12], f: [-3, 8], turn: 40, head: -3 }],
  idle: [{ n: [4, 12], f: [-3, 8], turn: 40, head: -4 }, { n: [-34, 20], f: [-30, 14], head: 12, lean: -2 }, { F: [0.5, -0.34, 0.68], n: [4, 12], head: 8, lean: 3 }, { n: [4, 12], f: [-3, 8], head: -16, lean: -4 }, { n: [9, 118], f: [-3, 8], head: 9 }],
  shift: [{ turn: 46, head: -3, lean: -9 }, { head: 13, lean: 12 }],
  big: { startled: { lean: -11, head: 7, armN: [4, 10], armF: [66, 132], F: [0.5, 0.42, 0.5], legN: [6, 0], legF: [-10, 0] }, laugh: { lean: 7, head: 15, armN: [6, 12], armF: [28, 112], on: { n: "heart" } }, fallen: { armN: [170, 176], armF: [14, 10], legN: [-90, -90], legF: [-90, -90] }, slip: { lean: -8, head: 8, armN: [-20, -10], armF: [40, 60] }, ashamed: { lean: 9, head: 38, armN: [2, 8], armF: [14, 34] }, relieved: { lean: -10, head: -22, on: { n: "heart" } }, rage: { lean: 15, head: -8, N: [0.3, -0.5, -0.7], F: [0.24, -0.1, 0.94] }, terror: { lean: -16, head: 2, N: [0.4, 0.1, -0.7], F: [0.4, 0.5, 0.76] } },
  shake: { dip: 0.004, lean: 0.8, head: 3, len: 9 },
  seat: { lean: -5, head: 4, turn: 14, roll: 2.5, n: 16, f: -14 },
  stride: { n: [2, 10], f: [-4, 10], head: 4, rock: 0 },
  into: 4, tilt: 0.2, ant: 0.05, sway: 0.4, weight: 0.45, bump: 0, lead: 0, every: 64, quiet: [2.4, 2.1],
};
