// Overlays and maps (MASTER item 32, A11): maps with routes, charts (bar, line, pie, candlestick), counters, HUDs
// driven by `ui.<id>` curves, labels and callouts pointing at actors, a stage layer drawn in the world, handoffs
// (in a shot and across a cut) and calendar dressings. See OverlayLayer.tsx for how the layer is mounted.
export * from "./spec";
export * from "./geo";
export { along, arcPath, barGeom, candleGeom, chartSocket, lineGeom, niceRange, partial, pieGeom, pushedSeries, type BarGeom, type CandleGeom, type Slice } from "./charts";
export { CARRY_FRAMES, carryBox, carryU, endState, handoffAt, planCarry, slotBox, type CarryOut, type CarryState, type HandoffNow, type HandoffStyle, type Pt } from "./handoff";
export * from "./calendar";
export { overlayLook, fmtNum, type OverlayLook } from "./look";
export { Icon, ICON_NAMES } from "./icons";
export { MapView, ChartView, CounterView, HudView, CalloutView, LowerThirdView, IconView, DressingView, FlagBD, mapNow, mapPlan, riderAt, routePoints, clock } from "./views";
export { OverlayLayer, OverlayGroup, StageOverlayGroup, GroundArrow, resolveAnchor, specBox, overlaySocket, chartInner, endStates, handoffNow, type OverlayProps } from "./OverlayLayer";
export { StampView, stampTime, STAMP_ID } from "./stamp";
