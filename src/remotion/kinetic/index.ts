// Kinetic type, era per panel and beat-locked speech (MASTER §1.9 A-4, A-5, A-7; item 30). Pure timing and
// geometry modules plus two components; the formats that use them are data in src/lib/formats.
export { kineticTiming, wordTimes, linesOf, pageAt, readTime, READ, ENTER_SEC, EXIT_SEC, LAG_MAX, type KTiming, type KUnit, type KPage, type KWord, type WordTime } from "./timing";
export { placePage, readLayout, PER_PAGE, KINETIC_PATHS, STRESS_SCALE, type Box, type KLayout, type KLayoutKind, type Placed } from "./place";
export { unitLook, readEntrance, readExit, KINETIC_ENTRANCES, KINETIC_EXITS, TYPE_SEC_PER_CLUSTER, type UnitLook, type KEntrance, type KExit } from "./look";
export { KineticType, type KineticTypeProps, type KineticTrack } from "./KineticType";
export { lyricTiming, beatsOf, type LyricTiming } from "./lyrics";
export { FLOW_ENABLED, flowFor, flowPlan, flowWordTimes, syllablesOf, bnSyllables, enSyllables, NATURAL_SYL_SEC, STRETCH_LIMITS, type FlowPlan, type FlowSyllable } from "./flow";
export { ERA_GRADES, gradeFor, eraGradeId, breatheAt, type EraGradeId, type EraGradeLook } from "./grade";
export { panelBoxes, panelsAt, coverFit, MERGE_SPAN, FRAME_W, FRAME_H, type PanelNow, type PanelsNow } from "./panels";
export { PanelFrame, GradedFrame, type PanelFrameProps } from "./PanelFrame";
