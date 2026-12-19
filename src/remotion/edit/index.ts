/** The edit layer (MASTER §1.9.1 A-1 replays, variants and branches; §1.9.2 A-2 stitched takes): see plan.ts and EditFrame.tsx. */
export { BRANCH_MARKERS, REPLAY_MODES, linkSource, readEdit, readEditWord, readStitch, type BranchMarker, type EditRead, type ReplayMode, type StitchRead } from "./contract";
export { composeShot, frozenAt, markerFrame, planEdits, runDrift, sourceFrame, withoutStitched, type EditPlan, type RunEdit, type SeamEdit, type ShotEdit } from "./plan";
export { EditFrame, type DrawPicture } from "./EditFrame";
export { penOf, type EditPen } from "./pen";
