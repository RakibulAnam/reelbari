/**
 * The sound layer for Remotion (MASTER item 11). The mix data and its pure helpers are in mix.ts (shared with the
 * server in src/lib/sound); SoundLayer.tsx plays it. The integrator mounts <SoundLayer mix={...} timeline={...} />
 * once at the top of the composition.
 */
export { SoundLayer, type SoundLayerProps } from "./SoundLayer";
export * from "./mix";
