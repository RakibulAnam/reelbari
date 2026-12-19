import React, { useEffect, useState } from "react";
import { cancelRender, continueRender, delayRender } from "remotion";
import type { Stage3DScene as Stage3DSceneType } from "./Stage3D";

/**
 * The 3D stage (three.js, react-three-fiber, postprocessing: most of the player's weight), loaded only when a reel
 * is in a 3D style. The first frame waits for it (delayRender), so renders and the player never show a frame
 * without it; every other style never downloads it.
 */
type Props = React.ComponentProps<typeof Stage3DSceneType>;
let loaded: typeof Stage3DSceneType | null = null;
let loading: Promise<typeof Stage3DSceneType> | null = null;
const load = () => (loading ??= import("./Stage3D").then((m) => (loaded = m.Stage3DScene)));

export const LazyStage3DScene: React.FC<Props> = (props) => {
  const [C, setC] = useState<typeof Stage3DSceneType | null>(() => loaded);
  const [handle] = useState(() => (loaded ? null : delayRender("Loading the 3D stage")));
  useEffect(() => {
    if (C) return;
    let live = true;
    load().then((comp) => { if (live) setC(() => comp); if (handle !== null) continueRender(handle); }).catch((err) => cancelRender(err));
    return () => { live = false; };
  }, [C, handle]);
  return C ? <C {...props} /> : null;
};
