/** Transitions between shots and the camera's post moves (MASTER §6 item 10): see plan.ts and Transition.tsx. */
export { readJoin, transitionInto, type TransitionPlan } from "./plan";
export { CamPost, SceneFx, TransitionOverlap } from "./Transition";
export { JOINS, findJoin, joinProblems, type JoinDef } from "./styles";
