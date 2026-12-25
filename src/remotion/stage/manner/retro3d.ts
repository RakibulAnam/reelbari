import type { Manner, Signs } from "./types";

/** retro3d: small steps, the head turns in pieces and nods on the stressed words, fifteen poses a second under a smooth camera */
export const manner: Manner = {
  acts: {
    gesture: { wind: 4, go: 8, over: 0, hold: 18, settle: 6 },
    look: { wind: 0, go: 6, over: 0, hold: 20, settle: 2 },
    walk: { wind: 4, go: 14, over: 0, hold: 0, settle: 2 },
    run: { wind: 4, go: 9, over: 0, hold: 0, settle: 2 },
    jump: { wind: 6, go: 8, over: 0, hold: 4, settle: 6 },
    give: { wind: 4, go: 12, over: 0, hold: 14, settle: 4 },
    take: { wind: 4, go: 12, over: 0, hold: 14, settle: 4 },
    hit: { wind: 8, go: 2, over: 0, hold: 6, settle: 12 },
    fall: { wind: 4, go: 8, over: 0, hold: 20, settle: 8 },
    sit: { wind: 6, go: 14, over: 0, hold: 16, settle: 4 },
    shock: { wind: 2, go: 4, over: 0, hold: 18, settle: 6 },
    laugh: { wind: 4, go: 8, over: 0, hold: 24, settle: 6 },
    cry: { wind: 6, go: 12, over: 0, hold: 40, settle: 8 },
  },
  size: 0.9, rate: { talk: 2, walk: 2, action: 2, tender: 2 }, ease: "hard", talk: { signs: 1, on: "word", with: "head" },
  idle: "breathe", listener: "turnsHead", walk: { bob: 0.014, step: 0.36, lean: 0, arms: 0.7 },
};
/** the signs: arms down, the head does the talking: a nod on the word, a turn in two pieces; now and then a stiff forearm */
export const signs: Signs = {
  home: { calm: { n: [6, 16], f: [-4, 12] }, glad: { n: [6, 20], f: [-4, 16], head: -3 }, cross: { n: [4, 14], f: [-8, 12], lean: 2, head: 3 }, low: { n: [8, 16], f: [2, 12], lean: 4, head: 11 }, scared: { n: [12, 50], f: [4, 40], lean: -3 } },
  talk: {
    calm: [{ F: [0.36, -0.42, 0.62], n: [6, 16], head: -2 }, { n: [6, 16], f: [-4, 12], turn: 24, head: 4 }, { n: [14, 62], f: [-4, 12], head: 2 }], glad: [{ F: [0.42, -0.24, 0.6], n: [6, 20], head: -5 }, { N: [0.44, -0.4, 0.5], F: [0.42, -0.4, 0.54], head: -4 }],
    cross: [{ F: [0.3, -0.1, 0.8], n: [4, 14], lean: 4, head: 2, finger: 1 }, { n: [-42, 46], f: [-8, 12], lean: 4, head: 4 }], low: [{ n: [8, 16], f: [2, 12], lean: 4, head: 17 }, { F: [0.36, -0.52, 0.5], n: [8, 16], lean: 4, head: 11 }], scared: [{ F: [0.34, -0.1, 0.66], n: [12, 50], lean: -6 }, { n: [16, 70], f: [12, 64], lean: -4, turn: 45 }],
  },
  hear: {
    calm: [{ n: [6, 16], f: [-4, 12] }, { n: [6, 16], f: [-4, 12], turn: 45 }, { n: [16, 70], f: [-4, 12], head: 13 }], glad: [{ n: [6, 20], f: [-4, 16], head: -3 }, { n: [6, 20], f: [-4, 16], turn: 45 }], cross: [{ n: [4, 14], f: [-8, 12], head: 3 }, { n: [-42, 46], f: [-8, 12], turn: -45 }],
    low: [{ n: [8, 16], f: [2, 12], head: 11, lean: 3 }, { n: [8, 16], f: [2, 12], head: 16, turn: -45, lean: 3 }], scared: [{ n: [12, 50], f: [4, 40], lean: -3 }, { n: [16, 70], f: [12, 64], lean: -5, turn: 45 }],
  },
  after: [{ n: [6, 16], f: [-4, 12], turn: 45 }, { n: [6, 16], f: [-4, 12], turn: -45, head: 6 }],
  idle: [{ n: [6, 16], f: [-4, 12], turn: 45 }, { n: [6, 16], f: [-4, 12] }, { n: [16, 70], f: [-4, 12], head: 13 }, { n: [6, 16], f: [-4, 12], turn: -45 }, { n: [-42, 46], f: [-4, 12], head: -4 }],
  shift: [{ turn: 45, lean: 11 }, { turn: -45, lean: -10 }],
  big: { startled: { lean: 0, head: -4, armN: [20, 30], armF: [20, 30], N: [0.98, 0, 0], F: [0.98, 0, 0], legN: [4, 0], legF: [-4, 0] }, laugh: { lean: -8, head: -18, armN: [24, 100], armF: [-8, 2], on: { n: "belly" } }, fallen: { armN: [6, 6], armF: [6, 6], legN: [-150, -40], legF: [-90, -90] }, slip: { lean: -6, head: 0, armN: [6, 12], armF: [-6, 2] }, ashamed: { lean: 10, head: 34, on: { n: "belly", f: "belly" } }, proudly: { lean: -8, head: -14, legN: [16, 0], legF: [-18, 0] }, rage: { lean: 14, head: -8, N: [0.86, -0.42, 0.1], F: [0.72, 0.1, 0.62], legN: [20, -4], legF: [-20, 2] }, terror: { lean: -16, head: -2, N: [0.5, 0.34, 0.6], F: [0.4, 0.42, 0.72] } },
  shake: { dip: 0.008, lean: 0, head: 17, len: 8 },
  seat: { lean: -2, head: 2, turn: 6, roll: 0, n: 9, f: -7 },
  stride: { n: [12, 26], f: [-12, 26], rock: 2 },
  into: 3, tilt: 0, ant: 0.1, sway: 0.12, weight: 0.35, bump: 0, lead: 0, every: 66, quiet: [2.1, 2.2],
};
