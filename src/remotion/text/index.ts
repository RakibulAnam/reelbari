// Text, captions and type for the stage engine (MASTER §2.9, §3.5): grapheme-safe splitting, caption layout,
// write-on animation and the text surface rule. The shaping fixture is not exported: it has its own entry point.
export * from "./graphemes";
export * from "./layout";
export * from "./surface";
export { WriteOn, revealCount, writeProgress, WRITE_SEC_PER_WORD, type WriteOnMode } from "./WriteOn";
export { SafeCaption, type SafeCaptionLook } from "./Caption";
