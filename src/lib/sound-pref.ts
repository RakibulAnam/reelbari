"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * Whether sample reels play with sound. A browser will not start a video with sound until the visitor has
 * clicked something, so samples start silent with a clear "Sound" button; once it is turned on it stays on for
 * every sample on the site (and is remembered for the next visit).
 */
const KEY = "reelbari.sound";
const listeners = new Set<(on: boolean) => void>();

export function useSound(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    try { if (window.localStorage.getItem(KEY) === "on") setOn(true); } catch { /* private mode */ }
    listeners.add(setOn);
    return () => { listeners.delete(setOn); };
  }, []);
  const toggle = useCallback(() => {
    const next = !on;
    try { window.localStorage.setItem(KEY, next ? "on" : "off"); } catch { /* private mode */ }
    for (const l of listeners) l(next);
  }, [on]);
  return [on, toggle];
}

/** Plays a sample: with sound when it is on and the browser allows it, otherwise silently rather than not at all. */
export function playSample(v: HTMLVideoElement | null, sound: boolean) {
  if (!v) return;
  v.muted = !sound;
  void v.play().catch(() => { v.muted = true; void v.play().catch(() => undefined); });
}
