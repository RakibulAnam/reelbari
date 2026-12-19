/**
 * First-person hands (MASTER §6 item 29: A13 FP hands 2D + ~20 verbs, A19 cloth_action and tutorial step sets).
 *
 *   const plan = planFp({ sec: 4, props: [{ id: "cup", kind: "cup" }, { id: "kettle", kind: "kettle" }],
 *                         keys: [{ t: 0.1, d: 0.6, verb: "pour", hand: "R", with: "kettle", on: "cup" }],
 *                         look: povLook(character) });
 *   <FPLayer plan={plan} style="flatCartoon" />
 *   <FPLayer scene={planTutorial("cha", { sec: 20 })} style="notebookDoodle" />
 *
 * Not yet wired into the stage (a shot with `pov: "fp"` and `hands` keys): the layer is ready for that, and
 * `readFpShot` reads such a shot's fields into a scene. Everything is new; no old timeline changes.
 */
export { FP_H, FP_PROP_KINDS, FP_STYLES, FP_VERBS, FP_W } from "./types";
export type { FpCard, FpCutaway, FpHandUse, FpKey, FpLook, FpPropKind, FpPropSpec, FpResult, FpScene, FpSide, FpSocket, FpStyle, FpVerb } from "./types";
export { BASE_STATE, LIQUIDS, VERBS, armOf, fpFrame, fpSounds, gripPoint, handScale, planFp, planKey, readVerb, restPose } from "./plan";
export type { Arm, Cover, FpFrame, FpPlan, HandNow, HandPose, PlacedProp, PlannedKey, PropNow, PropState, Stream } from "./plan";
export { PROP_DEFS, TABLE_Y, familyOf, persp, placeOf, readPropKind, socketOf } from "./props";
export type { Family, PropDef } from "./props";
export { DEFAULT_LOOK, povLook, readLook } from "./look";
export { FP_CLOTH_ACTIONS, clothBeats, expandCloth, readClothAction } from "./cloth";
export type { FpClothAction, FpClothActionId, FpCover } from "./cloth";
export { TUTORIALS, TUTORIAL_IDS, planTutorial, tutorialLength } from "./tutorial";
export type { TutorialDef, TutorialKey, TutorialStep, Words } from "./tutorial";
export { PENS, penOf, readFpStyle } from "./pen";
export type { Pen } from "./pen";
export { PropArt } from "./propart";
export { ArmBody, FpHand } from "./arms";
export { FPLayer, FPLayerAt } from "./FPLayer";
export type { FPLayerProps } from "./FPLayer";
export { readFpShot } from "./shot";
