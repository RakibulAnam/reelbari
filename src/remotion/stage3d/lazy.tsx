import React, { useEffect, useState } from "react";
import { useDelayRender } from "remotion";
import type { TemplateSceneProps } from "../templates/types";

/**
 * The 3D stages (three.js, react-three-fiber, postprocessing: most of the player's weight), each loaded only when a
 * reel is in its style. The first frame waits for it (delayRender), so renders and the player never show a frame
 * without it; every other style never downloads it.
 */
type SceneComponent = React.FC<TemplateSceneProps>;

function lazyScene(name: string, load: () => Promise<SceneComponent>): SceneComponent {
  let loaded: SceneComponent | null = null, loading: Promise<SceneComponent> | null = null;
  const get = () => (loading ??= load().then((c) => (loaded = c)));
  const Lazy: SceneComponent = (props) => {
    const [C, setC] = useState<SceneComponent | null>(() => loaded);
    // the hook, not the global delayRender: the web renderer (a video made in the browser) sees only its waits
    const { delayRender, continueRender, cancelRender } = useDelayRender();
    const [handle] = useState(() => (loaded ? null : delayRender(`Loading the ${name} stage`)));
    useEffect(() => {
      if (C) return;
      let live = true;
      get().then((comp) => { if (live) setC(() => comp); }).catch((err) => cancelRender(err));
      return () => { live = false; };
    }, [C, cancelRender]);
    // let go once the stage is on the page, and when a shot goes away while its stage still loads
    useEffect(() => { if (C && handle !== null) continueRender(handle); }, [C, continueRender, handle]);
    useEffect(() => () => { if (handle !== null) continueRender(handle); }, [continueRender, handle]);
    return C ? <C {...props} /> : null;
  };
  Lazy.displayName = `Lazy(${name})`;
  return Lazy;
}

/** the stage of each 3D style, by template id */
const SCENES: Record<string, SceneComponent> = {
  toonWorld: lazyScene("Toon World", () => import("./Stage3D").then((m) => m.Stage3DScene)),
  clay: lazyScene("Clay", () => import("./clay").then((m) => m.ClayScene)),
  retro3d: lazyScene("Retro 3D", () => import("./retro").then((m) => m.RetroScene)),
};
/** the 3D stage a style plays on; undefined for the 2D styles */
export const scene3D = (template: string): SceneComponent | undefined => SCENES[template];
