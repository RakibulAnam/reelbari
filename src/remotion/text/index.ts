// Text, captions and type for the stage engine (MASTER §2.9, §3.5): grapheme-safe splitting, caption layout,
// write-on animation and the text surface rule. The shaping fixture is not exported: it has its own entry point.
export * from "./graphemes";
export * from "./layout";
export * from "./surface";
export { WriteOn, revealCount, writeProgress, WRITE_SEC_PER_WORD, type WriteOnMode } from "./WriteOn";
export { SafeCaption, type SafeCaptionLook } from "./Caption";
// Phase 1 (MASTER item 14, A5): cluster layout, text effects, the SVG write-on with its tool, letters as particles.
export { layoutText, useTextLayout, cssFont, fontKeyOf, clusterAtShare, type TextLayout, type TextLine, type ClusterBox, type TextStyleSpec } from "./measure";
export { KINETIC_FX, readKineticFx, clusterLook, fxActive, fxWindow, asTextFx, type KineticFx, type KineticFxKind, type ClusterLook } from "./fx";
export { KineticText, KineticLayout, mixDark, type KineticTextProps } from "./KineticText";
export { WriteSvg, WriteTool, WRITE_LOOKS, writeTiming, writeHead, type WriteSvgProps, type WriteMedium, type ToolKind } from "./WriteSvg";
export { LetterParticles, ParticleLayout, letterFlight, type LetterParticlesProps } from "./LetterParticles";
// What is made in the world during a shot (writes, paints, a title with effects), mounted on both stages.
export { MadeLayer, type MadeLayerProps, type SurfaceBox } from "./MadeLayer";
