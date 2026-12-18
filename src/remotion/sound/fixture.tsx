import React from "react";
import { AbsoluteFill, Composition, staticFile } from "remotion";
import { SoundLayer } from "./SoundLayer";
import { readMix, type SoundContact, type SoundMix } from "./mix";

/**
 * A tiny composition that plays a SoundLayer and nothing else, so scripts/check-sound.ts --remotion can render a
 * mix through Remotion's real audio path and measure the result (ducking, contact hits, bed and music levels).
 * File URLs that are not http(s) are files in the bundle's public folder.
 */
type Props = { mix: SoundMix; contacts?: SoundContact[] };
const local = (u: string | undefined) => (u && !/^https?:\/\//.test(u) ? staticFile(u) : u);

const Fixture: React.FC<Props> = ({ mix, contacts }) => {
  const m = readMix(mix);
  const fixed: SoundMix = {
    ...m,
    bank: Object.fromEntries(Object.entries(m.bank).map(([k, v]) => [k, local(v)!])),
    beds: m.beds.map((b) => ({ ...b, url: local(b.url) })),
    ...(m.music ? { music: { ...m.music, url: local(m.music.url) } } : {}),
  };
  return <AbsoluteFill style={{ background: "#000" }}><SoundLayer mix={fixed} contacts={contacts ?? []} /></AbsoluteFill>;
};

export const SoundFixtureRoot: React.FC = () => (
  <Composition
    id="SoundMix"
    component={Fixture}
    width={64}
    height={64}
    fps={30}
    durationInFrames={120}
    defaultProps={{ mix: readMix(null) } as Props}
    calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, readMix(props.mix).totalFrames), fps: readMix(props.mix).fps })}
  />
);
