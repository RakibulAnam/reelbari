/**
 * Hands and grips (MASTER §6 item 23, A16h, 11 §5): hand shapes as numbers drawn per 2D style, two-hand gestures,
 * and the grip system that puts a held thing in the right socket at the right angle.
 * The body builder (rig.tsx) draws an arm; it calls `handShape` / `<Hand2D>` for the hand and `gripFor` +
 * `placeProp` for what the hand holds.
 */
export { HAND_KINDS, HAND_STYLES, HANDS, fingerCurls, handShape, handWiggle, readHandKind, readHandStyle } from "./shapes";
export type { Finger, HandDef, HandGeo, HandKind, HandStyle, HP, Seg, Thumb } from "./shapes";
export { Hand2D, HandArt, handFrame, handToWorld } from "./draw";
export type { HandArtProps, HandFrame } from "./draw";
export { GRIP_TYPES, PROP_GRIPS, SOCKETS, gripFor, gripHands, gripPose, placeProp, readProp, readSocket } from "./grips";
export type { Grip, GripType, Placed, Socket } from "./grips";
export { GESTURES, GESTURE_NAMES, gesturePose, readGesture } from "./gestures";
export type { Gesture, GestureName } from "./gestures";
