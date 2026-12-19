import type { Mark } from "../../stage/design";
import { shade } from "./colour";
import type { FaceKit } from "./types";

/**
 * The face kit (03 §2.1) as marks on the engine's head. Units are head radii; (0,0) is the middle of the head, x the
 * way they face, y down; the art style's eyes sit at about (0.13,-0.08) and (0.65,-0.08), its brows at y -0.49, its
 * mouth at (0.4, 0.49) and the front of the face at x 1.
 *
 * The engine keeps the eyes, brows and mouth (they act: blink, moods, lip-sync), so the kit works AROUND them:
 *  - fills (noses, beards, lipstick, brow tufts) are drawn under the engine's features, so a tuft of white under an
 *    ink brow reads as a bushy white brow, and red under the mouth line reads as lips;
 *  - lines and rings (glasses, lid creases, kajal, age lines, sindoor) are drawn over them;
 *  - a face shape is a skin-coloured mark BEHIND the head that changes its outline (a square jaw, a long chin).
 * Eye shape and mouth shape are kept as parameters for a rig that draws them; only lids and lashes show today.
 */
const M = (shape: Mark["shape"], at: [number, number], size: [number, number], color: string, extra: Partial<Mark> = {}): Mark => ({ shape, at, size, color, ...extra });

/** a face shape as an outline mark behind the head; round and oval are the head itself */
export function faceShapeMarks(face: Pick<FaceKit, "shape">, skin: string): Mark[] {
  switch (face.shape) {
    case "square": return [M("rect", [0.06, 0.56], [1.52, 0.9], skin, { behind: true })];
    case "long": return [M("blob", [0.14, 0.46], [1.46, 1.56], skin, { behind: true })];
    case "pear": return [M("blob", [-0.02, 0.6], [1.98, 0.98], skin, { behind: true })];
    case "heart": return [M("tri", [0.3, 0.96], [0.82, 0.56], skin, { behind: true, turn: 180 })];
    default: return [];
  }
}

/** Facial hair, glasses, forehead marks, nose, brows, make-up and age, most readable first (the caller caps the count). */
export function faceKitMarks(face: FaceKit, skin: string, hair: string): Mark[] {
  const out: Mark[] = [];
  const fh = face.facialHairColor || hair;
  const ink = shade(skin, -0.45);
  // facial hair: the strongest face-at-a-glance lever after glasses (03 §7.2)
  switch (face.facialHair) {
    // stubble is a soft band with no outline (a line), so it reads as shadow, not as a beard
    case "stubble": out.push(M("line", [0.42, 0.72], [0.62, 0.34], shade(skin, -0.16))); break;
    case "moustache_thin": out.push(M("line", [0.42, 0.33], [0.5, 0.07], fh)); break;
    case "moustache_thick": out.push(M("line", [0.42, 0.34], [0.66, 0.15], fh)); break;
    case "handlebar": out.push(M("line", [0.42, 0.34], [0.6, 0.13], fh), M("line", [0.1, 0.43], [0.24, 0.08], fh, { turn: 62 }), M("line", [0.74, 0.43], [0.24, 0.08], fh, { turn: -62 })); break;
    case "beard_short": out.push(M("blob", [0.36, 0.8], [1.22, 0.92], fh), M("line", [0.42, 0.33], [0.6, 0.11], fh)); break;
    case "beard_long": out.push(M("blob", [0.32, 1.02], [1.12, 1.46], fh)); break;
    case "goatee": out.push(M("blob", [0.42, 0.88], [0.42, 0.44], fh), M("line", [0.42, 0.33], [0.5, 0.08], fh)); break;
    default: break;
  }
  // glasses: lines and rings go over the engine's eyes
  const gc = face.glassesColor || "#1d1b2e";
  switch (face.glasses) {
    case "round": out.push(M("ring", [0.13, -0.08], [0.48, 0.48], gc), M("ring", [0.65, -0.08], [0.46, 0.46], gc)); break;
    case "square": out.push(M("ring", [0.13, -0.08], [0.56, 0.42], gc), M("ring", [0.65, -0.08], [0.52, 0.42], gc)); break;
    case "thick": out.push(M("ring", [0.13, -0.08], [0.6, 0.52], gc), M("ring", [0.65, -0.08], [0.56, 0.52], gc)); break;
    // dark lenses: a fat round stroke over each eye
    case "sun": out.push(M("line", [0.13, -0.06], [0.1, 0.45], gc), M("line", [0.66, -0.06], [0.1, 0.45], gc)); break;
    case "half": out.push(M("ring", [0.13, 0.02], [0.46, 0.26], gc), M("ring", [0.65, 0.02], [0.44, 0.26], gc)); break;
    default: break;
  }
  switch (face.forehead) {
    case "tip_red": out.push(M("blob", [0.39, -0.37], [0.14, 0.14], "#c8102e")); break;
    case "tip_black": out.push(M("blob", [0.39, -0.37], [0.12, 0.12], "#1d1b22")); break;
    case "bindi_design": out.push(M("blob", [0.39, -0.37], [0.13, 0.17], "#c8102e"), M("line", [0.39, -0.52], [0.12, 0.05], "#d4a12a")); break;
    case "sindoor": out.push(M("line", [0.16, -0.86], [0.26, 0.07], "#c8102e", { turn: 72 })); break;
    case "tilak": out.push(M("line", [0.39, -0.6], [0.34, 0.07], "#e0662a", { turn: 90 })); break;
    case "prayer_mark": out.push(M("blob", [0.39, -0.64], [0.17, 0.13], shade(skin, -0.3))); break;
    default: break;
  }
  // a nose that sticks out past the face edge changes the profile (the engine's own nose line is drawn over it)
  const nskin = shade(skin, -0.06);
  switch (face.nose) {
    case "button": out.push(M("blob", [0.94, 0.16], [0.2, 0.18], nskin)); break;
    case "broad": out.push(M("blob", [0.9, 0.2], [0.28, 0.2], nskin)); break;
    case "hooked": out.push(M("tri", [1.0, 0.1], [0.3, 0.44], nskin, { turn: 32 })); break;
    case "long": out.push(M("tri", [1.0, 0.12], [0.24, 0.52], nskin, { turn: 18 })); break;
    case "bulbous": out.push(M("blob", [0.93, 0.21], [0.3, 0.28], nskin)); break;
    default: break;
  }
  switch (face.brows) {
    case "thick": out.push(M("blob", [0.1, -0.48], [0.44, 0.14], hair), M("blob", [0.69, -0.48], [0.42, 0.14], hair)); break;
    case "bushy_white": out.push(M("blob", [0.08, -0.52], [0.48, 0.2], "#ecebe6"), M("blob", [0.71, -0.52], [0.46, 0.2], "#ecebe6")); break;
    case "unibrow": out.push(M("blob", [0.4, -0.49], [0.3, 0.1], hair)); break;
    default: break;
  }
  switch (face.makeup) {
    case "kajal": out.push(M("line", [0.13, 0.13], [0.3, 0.04], "#1d1b22"), M("line", [0.65, 0.13], [0.28, 0.04], "#1d1b22")); break;
    case "lipstick": out.push(M("blob", [0.4, 0.47], [0.42, 0.14], "#b3122f")); break;
    case "bridal": out.push(M("blob", [0.4, 0.47], [0.42, 0.14], "#b3122f"), M("line", [0.13, 0.13], [0.3, 0.04], "#1d1b22")); break;
    default: break;
  }
  if (face.eyes === "hooded" || face.eyes === "sleepy") out.push(M("line", [0.13, -0.36], [0.36, 0.045], ink), M("line", [0.65, -0.36], [0.34, 0.045], ink));
  if (face.ageLines >= 0.35) out.push(M("line", [0.7, 0.3], [0.3, 0.035], ink, { turn: 64 }), M("line", [0.65, 0.09], [0.26, 0.03], ink));
  if (face.ageLines >= 0.7) out.push(M("line", [0.42, -0.7], [0.52, 0.035], ink));
  if (face.mole) out.push(M("blob", [0.8, 0.38], [0.12, 0.12], "#3a2418"));
  return out;
}
