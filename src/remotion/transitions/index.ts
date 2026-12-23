/** Transitions between shots and the camera's post moves (MASTER §6 item 10): see plan.ts and Transition.tsx. */
export { TRANSITIONS, fromBridge, readJoin, readTransition, transitionInto, type TransitionField, type TransitionKind, type TransitionPlan } from "./plan";
export { CamPost, SceneFx, TransitionOverlap, transitionLook } from "./Transition";
export { JOINS, findJoin, joinProblems, type JoinDef } from "./styles";
