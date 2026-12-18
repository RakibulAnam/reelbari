import { arr, isObj, runCheck, sceneSec, str, type SafetyCheck } from "./types";

/**
 * Photosensitivity, before render (MASTER rules 23–25; 09 §5.3; WCAG 2.3.1, ITU-R BT.1702). The flash linter
 * (scripts/lint-flashes.ts) measures the finished MP4; this check stops the known causes in the staging first:
 *  - full-screen `flash` and `lightning`: at most 2 per second (our margin under WCAG's 3), each at least 2
 *    frames long. Extras are removed; a too-short one is lengthened;
 *  - no full-screen red flash: a red `flash` becomes warm white, and a red screen flash becomes amber;
 *  - a glitch on text flickers at most 2 times a second.
 * A small flashing area (a bulb, a phone notification) has no limit (rule 2 of 09 §5.3) and is not touched.
 */
const FULL = new Set(["flash", "lightning"]);
const MIN_FRAMES = 2;
const MAX_PER_SEC = 2;
const WARM_WHITE = "#fff1d6", AMBER = "#f59e0b";

/** a saturated red, the colour WCAG treats as harmful on its own: red carries most of the colour, and is bright */
export function isSaturatedRed(hex: string): boolean {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return /^(?:red|crimson|darkred|firebrick)$/i.test(hex.trim());
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  const lin = (i: number) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const r = lin(0), g = lin(2), b = lin(4);
  return r + g + b > 0.05 && r / (r + g + b) >= 0.8;
}

export const checkEffects: SafetyCheck = (input) => runCheck("flashes", input, (d) => {
  const fps = d.tl.fps ?? 30;
  arr<Record<string, unknown>>(d.st?.shots).forEach((sh, i) => {
    if (!isObj(sh)) return;
    const w = `scene ${i + 1}`;
    const sec = sceneSec(d.tl, i);
    const vfx = arr<Record<string, unknown>>(sh.vfx);
    if (vfx.length) {
      // full-screen flashes in time order; keep one only when the last two kept are a second or more before it
      const times: number[] = [];
      const gone = new Set<Record<string, unknown>>();
      for (const v of [...vfx].filter((x) => FULL.has(str(x.kind))).sort((a, b) => (Number(a.t) || 0) - (Number(b.t) || 0))) {
        const at = (Number(v.t) || 0) * sec;
        if (times.filter((x) => at - x < 1).length >= MAX_PER_SEC) { gone.add(v); continue; }
        times.push(at);
      }
      const kept = vfx.filter((v) => !gone.has(v));
      const dropped = gone.size;
      if (dropped) { sh.vfx = kept as typeof sh.vfx; d.fix("rule 23", w, `${dropped} full-screen flash(es) removed: at most ${MAX_PER_SEC} a second`); }
      for (const v of kept) {
        if (!FULL.has(str(v.kind))) continue;
        const minD = MIN_FRAMES / fps / Math.max(0.1, sec);
        if (typeof v.d === "number" && v.d < minD) { v.d = Math.ceil(minD * 1000) / 1000; d.fix("rule 23", w, `a ${str(v.kind)} lasts at least ${MIN_FRAMES} frames`); }
        if (v.kind === "flash" && typeof v.color === "string" && isSaturatedRed(v.color)) { v.color = WARM_WHITE; d.fix("rule 23", w, "no full-screen red flash: the flash is warm white"); }
      }
    }
    // text effects: a glitch at most 2 a second
    const fxLists: unknown[] = [isObj(sh.title) ? sh.title.fx : undefined, ...arr<Record<string, unknown>>(sh.writes).map((x) => x.fx)];
    for (const list of fxLists) for (const f of arr<Record<string, unknown>>(list)) {
      if (f.kind === "glitch" && typeof f.rate === "number" && f.rate > 2) { f.rate = 2; d.fix("rule 23", w, "a glitch flickers at most twice a second"); }
    }
  });
  d.tl.scenes.forEach((sc, i) => {
    const fl = sc.screen?.flash;
    if (fl && typeof fl.color === "string" && isSaturatedRed(fl.color)) { fl.color = AMBER; d.fix("rule 23", `scene ${i + 1} screen`, "no full-screen red flash: the screen flashes amber"); }
  });
});
