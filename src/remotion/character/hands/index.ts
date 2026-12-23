/**
 * Hands and grips (MASTER §6 item 23, A16h, 11 §5): hand shapes as numbers, two-hand gestures, and the grip
 * system that says how a held thing sits in a hand. The first-person layer (src/remotion/fp) draws these hands; on
 * the stage each art style draws its own, from the recipe.
 */
export { HAND_KINDS, HAND_STYLES, HANDS, handShape, handWiggle, readHandKind, readHandStyle } from "./shapes";
export type { Finger, HandDef, HandGeo, HandKind, HandStyle, HP, Seg, Thumb } from "./shapes";
export { handFrame, handToWorld, type HandFrame } from "./frame";
export { GRIP_TYPES, PROP_GRIPS, SOCKETS, gripFor, gripHands, gripPose, readProp, readSocket } from "./grips";
export type { Grip, GripType, Socket } from "./grips";
export { GESTURES, GESTURE_NAMES, gesturePose, readGesture } from "./gestures";
export type { Gesture, GestureName } from "./gestures";
