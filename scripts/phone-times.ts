/**
 * How long a finished video takes at FULL quality on a slow device, every style: seconds of 30 s and 60 s of video with the processor slowed 4 and 6
 * times (the graphics chip and the encoder are not slowed). Worked out from stretches of the stored reel, every cut among them, drawn by the product's
 * own code; `--real=clay,6,30` makes one of them whole to hold the sum against. Times are for a quiet machine: each stretch is set against a fixed sum.
 *   npx tsx scripts/phone-times.ts [--only=clay,retro3d] [--slow=4,6] [--tale=street] [--rung=0]
 */
import nodeFs from "node:fs";
import type { SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import { fixture, reelId, STYLES, type TaleId } from "./fixtures/phone/make";
import { openLab } from "./fixtures/phone/lab";
const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1], only = arg("only")?.split(","), slows = (arg("slow") ?? "4,6").split(",").map(Number), tale = (arg("tale") ?? "street") as TaleId, rung = Number(arg("rung") ?? 0);
const min = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
void (async () => {
  const real = arg("real")?.split(","), lab = await openLab({ limitMs: 1_500_000 }); try {
    if (real) { const [s, n, sec] = real; await lab.slow(Number(n)); const a = await lab.call("sum"), w = await lab.call("whole", reelId(s as never, tale), rung, Number(sec)), z = await lab.call("sum"); console.log(`${s} ${n}x ${sec} s whole: ${min(w.ms / 1000)} as measured, ${min((w.ms / 1000) * Number(n) / ((a + z) / 2))} on a quiet machine; pieces ${w.pieces.join(" ")}`); return; }
    for (const s of STYLES.filter((x) => !only || only.includes(x))) {
      const id = reelId(s, tale), t = JSON.parse(nodeFs.readFileSync(fixture(id as never), "utf8")) as SceneTimeline, m = computeTimelineMeta(t, null), cuts: number[] = []; let f = 0; for (const n of m.sceneFrames) { if (f) cuts.push(f); f += n; }
      const still: [number, number][] = m.sceneFrames.flatMap((n, i) => { const a = m.sceneFrames.slice(0, i).reduce((x, y) => x + y, 0); return [0.3, 0.7].map((q) => [a + Math.floor(n * q), Math.min(a + n - 3, a + Math.floor(n * q) + 6)] as [number, number]); });
      const line: string[] = []; for (const n of slows) {
        await lab.fresh(); await lab.slow(n); const w = await lab.call("stretches", id, rung, [...still, ...cuts.map((c) => [c - 2, c + 5] as [number, number])]), k = w.map((q) => q.speed / n);
        const quiet = w.slice(0, still.length).flatMap((q, i) => q.each.map((v) => v / k[i])), each = quiet.reduce((a, b) => a + b, 0) / quiet.length, cut = w.slice(still.length).map((q, i) => (q.all - q.load) / k[still.length + i] - 7 * each).reduce((a, b) => a + Math.max(0, b), 0) / Math.max(1, cuts.length), load = w.slice(1).map((q, i) => q.load / k[i + 1]).sort((a, b) => a - b)[w.length >> 1], open = w[0].load / k[0], total = (sec: number) => (open + sec * 30 * each + (sec / (m.durationInFrames / 30)) * cuts.length * cut + (Math.ceil(sec / 8) - 1) * load) / 1000;
        line.push(`${n}x: ${Math.round(each)} ms a picture, cut +${Math.round(cut)}, piece +${Math.round(load)}, first ${Math.round(open)} | 30 s ${min(total(30))} | 60 s ${min(total(60))}`); await lab.slow(1);
      } console.log(`${s.padEnd(14)} ${line.join("  ||  ")}`);
    }
  } finally { await lab.close(); }
})().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
