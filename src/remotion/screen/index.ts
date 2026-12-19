/**
 * Screens, POVs and camera mounts (MASTER §6 item 30): the public surface for the wiring agent and the studio.
 * The old close-up (ScreenLayer.tsx, scene.screen) is unchanged; the kits below are new and drawn only when a
 * scene carries a kit.
 */
export { SCREEN_KITS, PRESENTATIONS, UI_EVENTS, readScreenKit, readEvent, kitOf, kitLength, contentSeed } from "./kitTypes";
export type { ScreenKitId, ScreenKitSpec, Presentation, UiEvent, UiEventKind, KitPerson } from "./kitTypes";
export { kitAt, withTyping, typeTime, clockAt, timerText, compact, taka } from "./kitState";
export type { KitNow, ShownMessage } from "./kitState";
export { fillKit } from "./kitFill";
export { kitFromWords, kitForWords, quotedLines, presentationFromWords } from "./kitWords";
export { checkHandle, fictionalHandle, fictionalName, channelName, fictionalBrand, fictionalPhone, isFictionalPhone, fictionalEmail, fictionalSite, scrubNumbers } from "./handles";
export { MOUNT_KINDS, MOUNTS, MOUNT_PROMPT, mountKindOf, mountForKey, mountForPov, mountPostAt, mountZoom, addPost } from "./mount";
export type { MountKind, MountProfile, MountOpts } from "./mount";
export { POVS, POV_INFO, povOf, povHeldFrame, povMount, PovView } from "./pov";
export type { PovId, PovInfo, PovViewProps } from "./pov";
export { ScreenKitView, ScreenKitLayer, ScreenKitSurface, KitDrawing, kitSize, deviceOf, presentationFor } from "./ScreenKit";
export { uiLook, themeOf, paintOf } from "./uiLook";
