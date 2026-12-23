import type { BodyRows, BodyStyle, BuildSpec, Limits, LimbRows, Stance, Who } from "../types";

/**
 * A realistic person as numbers (shares of the height; bodies study 2.1, 3.1, 3.2, 3.4), and `rows`, which bends them into
 * a style by the few numbers that make its people. A style that needs a finer table writes its own `spec`.
 */
type Ring = readonly [y: number, rx: number, rz: number, cz: number];
const MAN: readonly Ring[] = [[0.468, 0.06, 0.046, -0.004], [0.5, 0.094, 0.063, -0.013], [0.53, 0.098, 0.066, -0.012], [0.575, 0.089, 0.058, -0.004], [0.625, 0.08, 0.053, 0.002], [0.68, 0.086, 0.059, 0.004], [0.735, 0.097, 0.066, 0.006], [0.775, 0.101, 0.062, 0.004], [0.805, 0.094, 0.05, -0.002], [0.83, 0.066, 0.038, -0.008], [0.848, 0.04, 0.035, -0.008]];
const WOMAN: readonly Ring[] = [[0.468, 0.066, 0.05, -0.004], [0.5, 0.101, 0.068, -0.014], [0.53, 0.103, 0.067, -0.012], [0.575, 0.087, 0.056, -0.002], [0.625, 0.07, 0.049, 0.003], [0.68, 0.074, 0.054, 0.003], [0.735, 0.082, 0.06, 0.003], [0.775, 0.085, 0.055, 0.001], [0.805, 0.081, 0.045, -0.003], [0.83, 0.057, 0.034, -0.008], [0.848, 0.033, 0.03, -0.007]];
const ARM: LimbRows = [[0, 0.98, 1.02, 0], [0.1, 1.17, 1.22, 0], [0.22, 1.04, 1.15, 0.06], [0.36, 0.92, 1.1, 0.1], [0.5, 0.78, 0.84, -0.02], [0.555, 0.8, 0.82, 0], [0.63, 0.92, 0.98, 0.02], [0.74, 0.8, 0.82, 0], [0.88, 0.56, 0.66, 0], [1, 0.47, 0.62, 0]];
const LEG: LimbRows = [[0, 1, 1.12, 0], [0.12, 1.12, 1.25, 0.04], [0.28, 1.02, 1.12, 0.1], [0.42, 0.8, 0.88, 0.07], [0.5, 0.68, 0.78, 0.04], [0.56, 0.66, 0.72, -0.04], [0.68, 0.8, 0.86, -0.2], [0.8, 0.6, 0.64, -0.14], [0.92, 0.41, 0.47, -0.03], [1, 0.4, 0.46, 0]];
/** the hip joint of each age as a share of an adult's */
const HIP: Record<Who["age"], number> = { toddler: 0.815, child: 0.93, teen: 0.99, adult: 1, old: 0.98 };
/** the chin of a real adult: 1 - 1 / 7.5 */
const CHIN = 0.867, HIPS = 0.515;
export type Bend = {
  /** hip joint and arm (shoulder to wrist), shares of the height; shoulder, hand, foot, girth: times a real person's */
  hipY: number; arm: number; shoulder: number; girth: number; anatomy: number; hand: number; handKind: BuildSpec["hand"]["kind"]; foot: number;
  /** share of the head's height */
  eye: number; hair: number; stretch: number; soft: boolean; weight: number; knee: number; elbow: number; stance: Stance;
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** muscles fade to a plain tube as anatomy goes to 0 */
const limb = (rows: LimbRows, girth: number, anatomy: number): LimbRows => rows.map(([t, s, f, d]) => [t, mix(1 - 0.35 * t, s, Math.min(1, anatomy)) * girth, mix(1 - 0.35 * t, f, Math.min(1, anatomy)) * girth, d * Math.min(1, anatomy)] as const);
export function rows(style: BodyStyle, heads: BodyRows["heads"], b: Bend, heroHeads?: number): BodyRows {
  return {
    heads, ...(heroHeads ? { heroHeads } : {}),
    spec: (w: Who, h: { heads: number }): BuildSpec => {
      const f = w.sex === "f", small = w.age === "toddler" || w.age === "child", hipY = b.hipY * HIP[w.age], ankle = 0.075 * hipY, leg = hipY - ankle, chin = 1 - 1 / h.heads;
      const wide = b.shoulder * (1 + 0.16 * w.mass + 0.12 * w.strength), deep = b.shoulder * (1 + 0.26 * w.mass + 0.08 * w.strength), girth = b.girth * (1 + 0.22 * w.mass + 0.2 * w.strength) * (small ? 0.9 : 1);
      const old = w.age === "old", limits: Limits = { knee: [0, old ? Math.min(120, b.knee) : b.knee], elbow: [0, old ? Math.min(135, b.elbow) : b.elbow], hipF: [0, old ? 100 : 115], hipB: [0, old ? 8 : 15], shoulderF: [0, old ? 135 : 165], shoulderB: [0, 50], neck: old ? [-45, 45] : [-60, 60], spine: old ? [-5, 45] : [-15, 70] };
      return {
        v: 2, style, hipY, upper: b.arm * 0.552, fore: b.arm * 0.448, thigh: leg * 0.52, shin: leg * 0.48, ankle, shoulderX: (f ? 0.088 : 0.1) * (small ? 0.88 : 1) * wide, hipX: (f ? 0.054 : 0.05) * Math.sqrt(b.shoulder),
        // the rings keep their order and are squeezed between this body's hip joint and its chin
        trunk: (f ? WOMAN : MAN).map(([y, x, z, c]) => [y < HIPS ? hipY * (y / HIPS) : mix(hipY, chin, (y - HIPS) / (CHIN - HIPS)), x * wide, z * deep, c] as const),
        arm: limb(ARM, (f ? 0.0222 : 0.0262) * girth, b.anatomy), leg: limb(LEG, 0.0445 * girth, b.anatomy), anatomy: b.anatomy * (small ? 0.4 : f || old ? 0.8 : 1 + 0.3 * w.strength),
        hand: { len: 0.108 * b.hand, kind: b.handKind }, foot: { len: 0.152 * b.foot, wide: 0.056 * b.foot, high: 0.04 * b.foot },
        // shares of the head's height from the chin up; a child's features sit lower
        face: { eyeY: small ? 0.42 : 0.5, browY: small ? 0.54 : 0.62, hair: b.hair, noseY: small ? 0.27 : 0.33, mouthY: small ? 0.15 : 0.19, eye: b.eye * (small ? 1.15 : 1) },
        limits, stretch: b.stretch, soft: b.soft, weight: b.weight * (1 + 0.25 * w.mass), stance: { ...b.stance, spine: b.stance.spine + 38 * w.stoop },
      };
    },
  };
}
