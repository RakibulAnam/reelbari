import type { BodyRows, BodyStyle, BuildSpec, Limits, LimbRows, Stance, Who } from "../types";

/**
 * A realistic person as numbers (shares of the height, measured), and `rows`, which bends them into a style by the few
 * numbers that make its people. A style that needs a finer table writes its own `spec`.
 *
 * What makes one person differ from another is the same in every style and only pushed further or less far: weight, muscle,
 * age and sex change the trunk, the limbs and the neck each by their own amount.
 */
type Ring = readonly [y: number, rx: number, rz: number, cz: number];
const MAN: readonly Ring[] = [[0.468, 0.06, 0.046, -0.004], [0.5, 0.092, 0.063, -0.012], [0.53, 0.096, 0.066, -0.012], [0.575, 0.088, 0.059, -0.004], [0.625, 0.081, 0.055, 0.002], [0.68, 0.087, 0.06, 0.005], [0.735, 0.098, 0.068, 0.008], [0.775, 0.102, 0.063, 0.005], [0.805, 0.094, 0.051, -0.002], [0.83, 0.064, 0.039, -0.008], [0.848, 0.036, 0.035, -0.008]];
const WOMAN: readonly Ring[] = [[0.468, 0.064, 0.05, -0.004], [0.5, 0.098, 0.067, -0.013], [0.53, 0.1, 0.067, -0.012], [0.575, 0.085, 0.056, -0.002], [0.625, 0.07, 0.05, 0.003], [0.68, 0.074, 0.056, 0.006], [0.735, 0.082, 0.066, 0.012], [0.775, 0.085, 0.056, 0.004], [0.805, 0.079, 0.046, -0.003], [0.83, 0.053, 0.034, -0.008], [0.848, 0.029, 0.029, -0.007]];
const ARM: LimbRows = [[0, 0.98, 1.02, 0], [0.1, 1.17, 1.22, 0], [0.22, 1.04, 1.15, 0.06], [0.36, 0.92, 1.1, 0.1], [0.5, 0.78, 0.84, -0.02], [0.555, 0.8, 0.82, 0], [0.63, 0.92, 0.98, 0.02], [0.74, 0.8, 0.82, 0], [0.88, 0.56, 0.66, 0], [1, 0.47, 0.62, 0]];
const LEG: LimbRows = [[0, 1, 1.12, 0], [0.12, 1.12, 1.25, 0.04], [0.28, 1.02, 1.12, 0.1], [0.42, 0.8, 0.88, 0.07], [0.5, 0.68, 0.78, 0.04], [0.56, 0.66, 0.72, -0.04], [0.68, 0.8, 0.86, -0.2], [0.8, 0.6, 0.64, -0.14], [0.92, 0.41, 0.47, -0.03], [1, 0.4, 0.46, 0]];
/** the hip joint of each age as a share of an adult's: a child is mostly trunk and head */
const HIP: Record<Who["age"], number> = { toddler: 0.815, child: 0.925, teen: 0.99, adult: 1, old: 0.98 };
/** the chin of a real adult: 1 - 1 / 7.5 */
const CHIN = 0.867, HIPS = 0.515;
export type Bend = {
  /** hip joint and arm (shoulder to wrist), shares of the height; the rest times a real person's: shoulder joint, limbs, hands, feet */
  hipY: number; arm: number; shoulder: number; girth: number; anatomy: number; hand: number; handKind: BuildSpec["hand"]["kind"]; foot: number;
  /** the trunk's width at the chest, waist and hips and its depth, times a real person's [man, woman]; `shoulder` when left out */
  chest?: readonly [number, number]; waist?: readonly [number, number]; low?: readonly [number, number]; deep?: number;
  /** how far the style pushes what differs between people: 1 as in life */
  push?: number;
  /** share of the head's height */
  eye: number; hair: number; stretch: number; soft: boolean; weight: number; knee: number; elbow: number; stance: Stance;
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** muscles fade to a plain tube as anatomy goes to 0; every number comes out as a finished share of the height */
const limb = (rows: LimbRows, girth: number, anatomy: number, least: number): LimbRows => rows.map(([t, s, f, d]) => { const k = Math.min(1.25, anatomy), tube = mix(1.08, 0.72, t); return [t, Math.max(least, mix(tube, s, k) * girth), Math.max(least * 1.1, mix(tube, f, k) * girth), d * k * girth] as const; });

/** what weight and muscle do to a real body, times the ordinary one (the measured thin, stout and strong people) */
export function shapeOf(w: Who, push = 1) {
  const m = clamp(w.mass, -1, 1), fat = Math.max(0, m), thin = Math.max(0, -m), s = clamp(w.strength), f = w.sex === "f", small = w.age === "toddler" || w.age === "child", old = w.age === "old", P = (v: number) => 1 + (v - 1) * push;
  const by = (stout: number, lean: number, strong: number) => P((1 + (stout - 1) * fat) * (1 - (1 - lean) * thin) * (1 + (strong - 1) * s));
  return {
    chest: by(1.2, 0.86, f ? 1.1 : 1.2), waist: by(1.5, 0.8, 1.04), low: by(1.26, 0.82, 1.03), deep: by(1.4, 0.82, f ? 1.05 : 1.1) * (small ? 1.05 : 1), shoulder: by(1.06, 0.94, f ? 1.11 : 1.2),
    arm: by(1.3, 0.78, f ? 1.26 : 1.42) * (small ? 1 : old ? 0.86 : 1), leg: by(1.24, 0.82, 1.12) * (small ? 1.03 : old ? 0.88 : 1), neck: by(1.25, 0.88, f ? 1.12 : 1.22) * (old ? 0.93 : 1),
    belly: clamp(fat * (small ? 0.5 : 0.95) + (old ? 0.22 : 0) + (w.age === "toddler" ? 0.45 : 0)) * push,
  };
}
export function rows(style: BodyStyle, heads: BodyRows["heads"], b: Bend, heroHeads?: number): BodyRows {
  return {
    heads, ...(heroHeads ? { heroHeads } : {}),
    spec: (w: Who, h: { heads: number }): BuildSpec => {
      const f = w.sex === "f", q = f ? 1 : 0, small = w.age === "toddler" || w.age === "child", old = w.age === "old", S = shapeOf(w, b.push ?? 1), hipY = b.hipY * HIP[w.age], ankle = 0.075 * hipY, leg = hipY - ankle, chin = 1 - 1 / h.heads;
      // a child has no waist and no shoulders to speak of yet; a girl and a boy are built alike
      const base = small ? MAN.map((r, i) => [r[0], mix(r[1], WOMAN[i][1], 0.5) * (i >= 6 && i < 9 ? 0.9 : i === 4 || i === 5 ? 1.04 : 0.95), r[2], r[3]] as const) : f ? WOMAN : MAN;
      const chest = (b.chest?.[q] ?? b.shoulder) * S.chest, waist = (b.waist?.[q] ?? b.shoulder) * S.waist, low = (b.low?.[q] ?? b.shoulder) * S.low, deep = (b.deep ?? b.shoulder) * S.deep, neck = (b.deep ?? b.shoulder) ** 0.6 * S.neck;
      const trunk = base.map(([y, x, z, c]) => {
        const wide = y <= 0.53 ? low : y <= 0.625 ? mix(low, waist, (y - 0.53) / 0.095) : y <= 0.735 ? mix(waist, chest, (y - 0.625) / 0.11) : y <= 0.805 ? chest : y <= 0.83 ? mix(chest, neck, 0.6) : neck, thick = y <= 0.805 ? deep : y <= 0.83 ? mix(deep, neck, 0.6) : neck, be = S.belly * Math.exp(-(((y - 0.6) / 0.062) ** 2));
        return [y < HIPS ? hipY * (y / HIPS) : mix(hipY, chin, (y - HIPS) / (CHIN - HIPS)), x * wide * (1 + 0.16 * be), z * thick * (1 + 0.55 * be), c * (small ? 0.6 : 1) + 0.03 * be * (b.deep ?? b.shoulder)] as const;
      });
      const limits: Limits = { knee: [0, old ? Math.min(120, b.knee) : b.knee], elbow: [0, old ? Math.min(135, b.elbow) : b.elbow], hipF: [0, 115] /* (old people here sit on their heels too: it is the back and the knee that are stiffer) */, hipB: [0, old ? 8 : 15], shoulderF: [0, old ? 135 : 165], shoulderB: [0, 50], neck: old ? [-45, 45] : [-60, 60], spine: old ? [-5, 45] : [-15, 70] };
      const anatomy = b.anatomy * (small ? 0.4 : (f || old ? 0.8 : 1) + 0.3 * w.strength), legG = 0.0445 * b.girth * S.leg * (f ? 0.99 : 1), thigh = LEG[1][1] * legG, big = b.hand * (small ? 0.94 : f ? 0.96 : 1);
      // two thighs stand side by side under the hips, whatever their girth
      const hipX = Math.max(thigh * 0.86, Math.min(trunk[2][1] - thigh * 1.02, trunk[2][1] * 0.56));
      return {
        v: 2, style, hipY, upper: b.arm * 0.552 * (small ? 0.94 : 1), fore: b.arm * 0.448 * (small ? 0.94 : 1), thigh: leg * 0.52, shin: leg * 0.48, ankle, shoulderX: (small ? 0.084 : f ? 0.086 : 0.1) * b.shoulder * S.shoulder, hipX,
        trunk, arm: limb(ARM, (f ? 0.0216 : 0.0247) * b.girth * S.arm * (small ? 0.94 : 1), anatomy, 0.01), leg: limb(LEG, legG, anatomy, 0.015), anatomy,
        hand: { len: 0.108 * big, kind: b.handKind }, foot: { len: 0.152 * b.foot * (small ? 1.03 : 1), wide: 0.056 * b.foot, high: 0.04 * b.foot },
        // shares of the head's height from the chin up; a child's features sit lower
        face: { eyeY: small ? 0.45 : 0.5, browY: small ? 0.56 : 0.6, hair: b.hair, noseY: small ? 0.31 : 0.36, mouthY: small ? 0.18 : 0.22, eye: b.eye * (small ? 1.15 : 1) },
        limits, stretch: b.stretch, soft: b.soft, weight: b.weight * (1 + 0.25 * w.mass), stance: { ...b.stance, hip: b.stance.hip * (old || small ? 0.4 : 1), feet: b.stance.feet * (f || old || small ? 0.72 : 1), spine: b.stance.spine + 22 * w.stoop },
      };
    },
  };
}
