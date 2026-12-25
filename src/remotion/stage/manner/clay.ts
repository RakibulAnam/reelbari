import type { Manner, Signs } from "./types";

/** clay: squash two, stretch one, then a long stand; the eyes go before the body */
export const manner: Manner = {
  acts: {
    gesture: { wind: 4, go: 7, over: 0.06, hold: 18, settle: 4 },
    look: { wind: 4, go: 6, over: 0, hold: 14, settle: 2 },
    walk: { wind: 4, go: 12, over: 0, hold: 0, settle: 4 },
    run: { wind: 6, go: 8, over: 0.05, hold: 0, settle: 4 },
    jump: { wind: 8, go: 6, over: 0.08, hold: 5, settle: 6 },
    give: { wind: 4, go: 10, over: 0.04, hold: 10, settle: 4 },
    take: { wind: 4, go: 10, over: 0.04, hold: 10, settle: 4 },
    hit: { wind: 10, go: 2, over: 0.1, hold: 8, settle: 8 },
    fall: { wind: 4, go: 12, over: 0.05, hold: 16, settle: 6 },
    sit: { wind: 6, go: 14, over: 0.05, hold: 12, settle: 6 },
    shock: { wind: 2, go: 2, over: 0.08, hold: 16, settle: 6 },
    laugh: { wind: 4, go: 6, over: 0.05, hold: 24, settle: 6 },
    cry: { wind: 6, go: 12, over: 0, hold: 30, settle: 8 },
  },
  size: 1.15, rate: { talk: 2, walk: 2, action: 1, tender: 3 }, ease: "soft", talk: { signs: 1, on: "word", with: "hand" },
  idle: "weight", listener: "busy", walk: { bob: 0.018, step: 0.36, lean: 3, arms: 0.8 },
};
/** the signs: hands kept close and busy before the belly; a small thing held out, then a long stand */
export const signs: Signs = {
  home: { calm: { n: [20, 84], f: [18, 82], head: 1 }, glad: { n: [18, 88], f: [16, 86], lean: -3, head: -3 }, cross: { n: [-42, 46], f: [44, -34], lean: 5, head: 2 }, low: { n: [12, 40], f: [10, 36], lean: 6, head: 12, dip: 1 }, scared: { n: [24, 96], f: [22, 94], lean: -4, head: 4, dip: 1 } },
  talk: {
    calm: [{ F: [0.34, -0.26, 0.66], n: [20, 84], lean: 6, head: -2 }, { N: [0.56, -0.3, 0.42], F: [0.52, -0.1, 0.5], head: -6, dip: -0.4 }, { F: [0.26, -0.04, 0.62], n: [22, 92], head: 5, finger: 0.9, lean: 4 }, { N: [0.46, -0.52, 0.5], F: [0.44, -0.5, 0.56], lean: 7, head: 3, dip: 1.2 }],
    glad: [{ N: [0.62, 0.02, 0.34], F: [0.58, 0.06, 0.44], lean: -5, head: -7, dip: -0.6 }, { F: [0.4, -0.16, 0.66], n: [18, 88], lean: 5, head: -5 }, { N: [0.4, -0.2, 0.56], F: [0.36, -0.18, 0.6], lean: 3, dip: 0.8 }],
    cross: [{ F: [0.42, -0.02, 0.68], n: [-42, 46], lean: 9, finger: 1, dip: 0.6 }, { n: [-8, 58], f: [-6, 52], lean: 10, head: -5, dip: 1.6 }, { N: [0.5, -0.56, 0.34], F: [0.48, -0.56, 0.44], lean: 8, head: 4, dip: 1.4 }],
    low: [{ n: [9, 118], f: [10, 30], lean: 5, head: 12, dip: 0.6 }, { F: [0.44, -0.44, 0.5], n: [12, 40], head: 9, lean: 4 }, { n: [24, 92], f: [22, 90], head: 14, lean: 6, dip: 0.8 }],
    scared: [{ N: [0.4, -0.02, 0.5], F: [0.36, 0, 0.58], lean: -9, head: -3, dip: 1 }, { n: [26, 98], f: [24, 96], lean: 5, head: 6, dip: 1.4 }, { F: [0.52, -0.14, 0.5], n: [24, 96], lean: -5, turn: 16 }],
  },
  hear: {
    calm: [{ n: [22, 86], f: [20, 84], head: 9, lean: 4 }, { N: [0.36, -0.5, 0.58], F: [0.3, -0.42, 0.66], head: 11, lean: 6, dip: 0.6 }, { n: [30, 78], f: [10, 40], head: 12, lean: 6 }],
    glad: [{ n: [18, 90], f: [16, 88], head: -4, lean: -3 }, { N: [0.34, -0.34, 0.6], F: [0.3, -0.32, 0.62], head: 4, dip: 0.8 }], cross: [{ n: [-42, 46], f: [44, -34], head: -4, lean: -4 }, { n: [-8, 58], f: [-6, 52], lean: 6 }],
    low: [{ n: [24, 92], f: [22, 90], head: 14, lean: 5, dip: 0.8 }, { n: [9, 118], head: 10, lean: 3 }], scared: [{ n: [26, 98], f: [24, 96], head: 4, lean: -5, dip: 1.4 }, { N: [0.4, -0.06, 0.5], F: [0.36, -0.04, 0.56], lean: -8 }],
  },
  after: [{ n: [20, 84], f: [18, 82], turn: 30, head: 2 }, { n: [20, 84], f: [18, 82], head: 13, lean: 3 }],
  idle: [{ N: [0.36, -0.5, 0.58], F: [0.3, -0.42, 0.66], head: 11, lean: 6, dip: 0.6 }, { n: [20, 84], f: [18, 82], turn: 32, head: -3 }, { n: [30, 78], f: [10, 40], head: 12, lean: 7 }, { n: [-42, 46], f: [16, 60], turn: -30, head: -5, lean: -4 }, { n: [22, 86], f: [20, 84], head: 10, lean: 4 }],
  shift: [{ head: -5, lean: -7, turn: 30 }, { head: 12, lean: 6, turn: -14, dip: 1.5 }],
  big: { startled: { lean: -9, head: -7, armN: [36, 116], armF: [32, 112], legN: [6, 0], legF: [-8, 0], hip: -12, on: { n: "heart" } }, laugh: { lean: -12, head: -20, armN: [24, 104], armF: [20, 98], on: { n: "belly", f: "belly" } }, fallen: { armN: [44, 104], armF: [150, 168], legN: [-150, -40], legF: [-146, -44] }, slip: { lean: -12, head: 6, armN: [20, 30], armF: [50, 70], N: [0.7, -0.4, -0.2], F: [0.6, 0, 0.6] }, ashamed: { lean: 7, head: 30, on: { n: "belly", f: "belly" } }, proudly: { lean: -8, head: -13 }, rage: { lean: 9, head: -6, hip: -6, N: [0.6, -0.6, 0.1], F: [0.56, -0.56, 0.3] }, terror: { lean: -10, head: 2, on: { n: "mouth" }, F: [0.5, 0.3, 0.7] } },
  shake: { dip: 0.02, lean: 2, head: 4, len: 7 },
  seat: { lean: 2, head: 2, turn: 4, roll: 1, n: 6, f: -8 },
  stride: { n: [26, 34], f: [-10, 34], head: 3, rock: 5 },
  into: 5, tilt: 0.3, ant: 0.12, sway: 0.25, weight: 0.7, bump: 0.8, lead: 5, every: 44, quiet: [2, 2.4],
};
