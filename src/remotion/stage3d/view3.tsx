import React, { useEffect, useLayoutEffect, useMemo, useReducer, useRef } from "react";
import { useVideoConfig } from "remotion";
import { shotFrame } from "../stage/shotframe";
import { useQuality } from "../stage/quality";
import type { Look3 } from "./look3";
import { eyeOf } from "./space3";
import { engineOf, assemble, camOf, cutOf, nowOf, rateOf, heldFrame, redraws, type WorldProps } from "./world3";

/* (apart from the forms themselves: the check of a finished film asks world3.tsx for them on the server, where no component with hooks may be) */
/** The world of a look: give it to an ArtStyle as `World`. */
export function makeWorld(look: Look3): React.FC<WorldProps> {
  const World: React.FC<WorldProps> = (p) => {
    const { width, height } = useVideoConfig(), ref = useRef<HTMLCanvasElement>(null), last = useRef(""), fps = p.timeline.fps || 30, quality = useQuality(), [, again] = useReducer((n: number) => n + 1, 0);
    const poses = fps / rateOf(p.timeline, p.index, quality.figures), q0 = heldFrame(p.frame, fps, poses);
    const at = (f: number) => (f === p.frame ? p.sf : shotFrame(p.timeline, p.scene, p.index, f, p.durationInFrames, p.from, 1));
    // the pose is struck at the last beat; the camera glides on. A cut strikes one of its own: nobody stands for a frame where the set-up before had them
    const [q, held] = useMemo(() => { let f = q0, sf = at(f); const c = p.sf.pl.cam; while (f < p.frame && (sf.pl.cam.t !== c.t || sf.pl.cam.on !== c.on || sf.pl.cam.size !== c.size)) sf = at(++f); return [f, sf] as const; }, [q0, p.frame, p.sf, p.timeline, p.scene, p.index, p.durationInFrames, p.from]);
    const uid = React.useId();
    useEffect(() => { const f = () => { last.current = ""; again(); }; redraws.add(f); return () => { redraws.delete(f); }; }, []);
    useLayoutEffect(() => {
      const c = ref.current; if (!c) return; const e = engineOf(look, quality), pose = `${uid}|${p.index}|${q}`, sh = p.sf.pl.shake; const cut = cutOf(look, p, p.sf), y = eyeOf(camOf(look, p.sf, nowOf(p.sf))), cam = sh ? { ...y, cx: y.cx + sh * 16, cy: y.cy - sh * 10 } : y, seen = `${y.eye.map((n) => n.toFixed(4)).join()}|${y.yaw.toFixed(3)}|${y.pitch.toFixed(3)}|${y.roll.toFixed(3)}|${y.f.toFixed(1)}|${cam.cx.toFixed(2)}|${cam.cy.toFixed(2)}`;
      const key = `${pose}|${seen}|${width}|${quality.step}`; if (last.current === key) return;
      const t0 = performance.now(), fresh = e.posed !== pose; if (fresh) { look.onPose?.(Math.round((q * poses) / fps)); assemble(e, p, held, q, quality.lite ? e.rough : look, cut); e.posed = pose; }
      e.draw(c, cam, fresh); last.current = e.lost ? "" : key;
      const T = (globalThis as { __ms3?: number[] }).__ms3; if (T) T.push(performance.now() - t0);
    });
    return <canvas ref={ref} width={width} height={height} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
  };
  return World;
}
