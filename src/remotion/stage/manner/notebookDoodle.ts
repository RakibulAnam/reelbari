import type { Manner, Signs } from "./types";

/** notebookDoodle: each pose is a new drawing that stays; big acts are drawn again, not moved */
export const manner: Manner = {
  acts: {
    gesture: { wind: 4, go: 4, over: 0.1, hold: 14, settle: 0 },
    look: { wind: 0, go: 4, over: 0, hold: 16, settle: 0 },
    walk: { wind: 4, go: 12, over: 0, hold: 0, settle: 0 },
    run: { wind: 4, go: 8, over: 0, hold: 0, settle: 0 },
    jump: { wind: 6, go: 6, over: 0.15, hold: 6, settle: 4 },
    give: { wind: 4, go: 8, over: 0.05, hold: 14, settle: 0 },
    take: { wind: 4, go: 8, over: 0.05, hold: 14, settle: 0 },
    hit: { wind: 8, go: 4, over: 0.2, hold: 10, settle: 4 },
    fall: { wind: 8, go: 2, over: 0.1, hold: 20, settle: 0 },
    sit: { wind: 4, go: 8, over: 0.05, hold: 16, settle: 0 },
    shock: { wind: 2, go: 2, over: 0.2, hold: 18, settle: 4 },
    laugh: { wind: 4, go: 4, over: 0.1, hold: 24, settle: 0 },
    cry: { wind: 4, go: 8, over: 0, hold: 34, settle: 0 },
  },
  size: 1.35, rate: { talk: 4, walk: 3, action: 2, tender: 6 }, ease: "snap", talk: { signs: 1, on: "word", with: "prop" },
  idle: "none", listener: "holdsPose", walk: { bob: 0.02, step: 0.34, lean: -4, arms: 1.7 },
};
/** the signs: straight-armed scribbles: every sign is another drawing of the same doll */
export const signs: Signs = {
  home: { calm: { N: [0.86, -0.5, 0], F: [0.86, -0.5, 0.05] }, glad: { N: [0.8, 0.3, 0], F: [0.86, -0.4, 0.05], head: -5 }, cross: { n: [-42, 46], f: [44, -34], lean: 8 }, low: { n: [2, 4], f: [2, 4], lean: 15, head: 20, dip: 1 }, scared: { N: [0.9, -0.1, 0], F: [0.9, -0.1, 0], lean: -8 } },
  talk: {
    calm: [{ N: [0.42, 0.9, 0], F: [0.8, -0.56, 0.1], head: -7, lean: -3 }, { N: [0.98, 0.02, 0], F: [0.98, 0.02, 0.05], head: 4 }, { F: [0.86, 0.2, 0.44], N: [0.7, -0.7, 0], lean: 12, head: -4 }, { n: [2, 4], f: [2, 4], lean: 14, head: 14, dip: 1.4 }, { N: [0.7, 0.68, 0], F: [0.7, 0.68, 0.05], lean: -10, head: 5, dip: -1 }],
    glad: [{ N: [0.56, 0.8, 0], F: [0.56, 0.8, 0.05], head: -10, dip: -2 }, { N: [0.96, 0.24, 0], F: [0.7, -0.68, 0.1], lean: 13 }, { F: [0.6, 0.76, 0.1], N: [0.96, -0.1, 0], lean: -11, head: -6 }],
    cross: [{ F: [0.6, 0.16, 0.76], N: [0.7, -0.6, -0.3], lean: 19, finger: 1 }, { N: [0.62, 0.74, 0], F: [0.62, 0.74, 0.1], lean: 9, head: -6 }, { N: [0.76, -0.64, 0], F: [0.76, -0.64, 0.05], lean: 15, head: -12, dip: 2.4 }],
    low: [{ n: [2, 4], f: [2, 4], lean: 20, head: 24, dip: 2 }, { N: [0.84, -0.52, 0.1], F: [0.84, -0.52, 0.1], lean: 9, head: 18 }],
    scared: [{ N: [0.66, 0.7, 0], F: [0.7, 0.66, 0.1], lean: -17, head: -6 }, { n: [28, 98], f: [26, 96], lean: 12, dip: 4, head: 8 }],
  },
  hear: {
    calm: [{ N: [0.8, -0.58, 0], F: [0.8, -0.58, 0.05], turn: 14 }, { n: [-42, 46], f: [44, -34], lean: -8, head: 9 }, { n: [28, 98], f: [2, 4], lean: 7, head: -8 }], glad: [{ N: [0.8, 0.3, 0], F: [0.86, -0.4, 0], head: -5 }, { N: [0.62, 0.7, 0], F: [0.62, 0.7, 0.05], lean: -6, dip: -1.4 }], cross: [{ n: [-42, 46], f: [44, -34], lean: 11, head: -5 }, { n: [28, 98], f: [26, 96], lean: -10, turn: -36 }],
    low: [{ n: [2, 4], f: [2, 4], lean: 15, head: 20 }, { n: [28, 98], f: [2, 4], lean: 11, head: 24, dip: 2 }], scared: [{ N: [0.9, -0.1, 0], F: [0.9, -0.1, 0], lean: -9 }, { n: [28, 98], f: [26, 96], lean: 10, dip: 4, head: 6 }],
  },
  after: [{ N: [0.98, -0.12, 0], F: [0.98, -0.12, 0.05], head: 10, lean: -4 }, { n: [-42, 46], f: [44, -34], lean: -10, head: -8 }],
  idle: [{ n: [-42, 46], f: [44, -34], lean: -9, head: -6 }, { F: [0.6, 0.74, 0.1], N: [0.8, -0.56, 0], turn: 34 }, { n: [28, 98], f: [2, 4], lean: 11, head: 14 }, { N: [0.98, 0.04, 0], F: [0.98, 0.04, 0.05], lean: -9 }, { n: [2, 4], f: [2, 4], lean: 15, head: 18, dip: 1.4 }],
  shift: [{ lean: -14, head: 10 }, { lean: 7, head: -10, turn: 34, dip: 2 }],
  big: { startled: { lean: -3, head: -8, armN: [16, 24], armF: [12, 20], N: [0.3, 0.94, 0], F: [0.3, 0.94, 0], legN: [12, 0], legF: [-14, 0] }, laugh: { lean: -14, head: -16, armN: [40, 60], armF: [40, 60], N: [0.94, 0.16, 0], F: [0.94, 0.16, 0] }, fallen: { armN: [214, 250], armF: [140, 150], legN: [-120, -60], legF: [-76, -96] }, slip: { lean: -14, head: -6, armN: [40, 60], armF: [40, 60], N: [0.7, 0.68, 0], F: [0.95, -0.1, 0], hip: 10 }, ashamed: { lean: 7, head: 36, hip: -6, on: { n: "belly", f: "belly" } }, proudly: { lean: -14, head: -8 }, rage: { lean: 10, head: -4, N: [0.72, 0.5, 0], F: [0.72, 0.5, 0] }, terror: { lean: -12, head: -8, N: [0.34, 0.9, 0], F: [0.34, 0.9, 0], legN: [20, -14], legF: [-8, -20] }, tender: { lean: 8, head: 12, on: { n: "heart", f: "heart" } } },
  shake: { dip: 0.02, lean: 9, head: 9, len: 24 },
  seat: { lean: -1, head: 2, turn: 0, roll: 1.5, n: 12, f: -4 },
  stride: { n: [44, 6], f: [-44, 6], head: -5, rock: 7 },
  into: 4, tilt: 0.8, ant: 0.15, sway: 0, weight: 0, bump: 0, lead: 0, every: 36, quiet: [0.9, 1.7],
};
