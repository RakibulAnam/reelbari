/**
 * A frame is the same picture whatever was drawn before it: phones and the server draw a reel in pieces, side by side and out of order, and
 * what hangs on who was drawn first flickers in the customer's video. Six frames of every style and story of fixtures/phone are drawn forwards,
 * backwards and each alone in a page that has drawn nothing yet, and must be equal to the last pixel.
 *
 *   npx tsx scripts/check-order.ts [--only=clay,rubberHose] [--tales=street,crowd,chase,flood] [--frames=60,200] [--rung=0]
 *
 * It fails? Look for something kept under a key that does not say all it hangs on (a Map outside a function), or for a `let` that holds "the
 * frame that is drawn now" and was set by another one. The two pictures are left in the folder it names.
 */
import nodeFs from "node:fs";
import nodeOs from "node:os";
import nodePath from "node:path";
import type { SceneTimeline } from "../src/remotion/schema";
import { fixture, reelId, STYLES, TALE_IDS, type TaleId } from "./fixtures/phone/make";
import { openLab } from "./fixtures/phone/lab";

const arg = (n: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1]?.split(","), only = arg("only"), tales = (arg("tales") as TaleId[] | undefined) ?? TALE_IDS, given = arg("frames")?.map(Number), step = arg("rung")?.map(Number)[0];
const styles = STYLES.filter((s) => !only || only.includes(s)), /* (each is a Chrome of its own: --lanes=1 opens one) */ LANES = Number(arg("lanes")?.[0] ?? 1), OUT = nodePath.join(nodeOs.tmpdir(), "check-order");
/** the first picture of a set-up, one in its middle, one before a cut: spread over the shots, each time others */
function framesOf(t: SceneTimeline): number[] {
  const cuts: [number, number][] = []; let n = 0; t.scenes.forEach((s, i) => { const d = Math.round(s.durationSec * 30), k = [0, ...(t.staging?.shots[i]?.cam ?? []).filter((c: { cut?: boolean }, j: number) => j > 0 && c.cut).map((c: { t: number }) => Math.ceil(c.t * d - 1e-6)), d]; for (let j = 1; j < k.length; j++) if (k[j] - k[j - 1] > 4) cuts.push([n + k[j - 1], n + k[j] - 1]); n += d; });
  const out = new Set<number>(); for (let i = 0; i < 6; i++) { const [a, b] = cuts[Math.min(cuts.length - 1, Math.floor(((i + 0.5) * cuts.length) / 6))]; out.add([a, Math.round((a + b) / 2), b - 1][i % 3]); } return [...out].sort((a, b) => a - b);
}
void (async () => {
  let bad = 0; const t0 = Date.now(), first = await openLab(), labs = [first]; nodeFs.rmSync(OUT, { recursive: true, force: true });
  try {
    for (let i = 1; i < LANES; i++) labs.push(await openLab({ from: first.dir }));
    // (at full quality and on the last step a style takes different ways)
    const todo = styles.flatMap((s) => tales.map((tale) => ({ s, tale, rung: step ?? (tale === "street" || tale === "chase" ? 0 : 4) })));
    await Promise.all(labs.map(async (lab) => {
      for (let j = todo.shift(); j; j = todo.shift()) {
        const id = reelId(j.s, j.tale), F = given ?? framesOf(JSON.parse(nodeFs.readFileSync(fixture(id), "utf8")) as SceneTimeline), save = `${id}-`, draw = async (how: string, f: number[]) => { await lab.fresh(); return lab.call("stills", id, j.rung, f, save + how, 0.5); };
        const look = async () => { const there = await draw("forwards", F), back = await draw("backwards", [...F].reverse()), out = new Map<string, () => void>();
          const differs = (how: string, f: number, p: string) => { if (p !== there[f]) out.set(`${f} ${how}`, () => { nodeFs.mkdirSync(OUT, { recursive: true }); for (const h of ["forwards", how]) nodeFs.copyFileSync(nodePath.join(lab.dir, `${save}${h}-${f}.png`), nodePath.join(OUT, `${save}${f}-${h}.png`)); }); };
          for (const f of F) { differs("backwards", f, back[f]); differs("alone", f, (await draw("alone", [f]))[f]); } return out; };
        // (a browser now and then rounds a dot or two of a drawing another way, and not again: what is wrong is wrong twice)
        const once = await look(), again = once.size ? await look() : once, wrong = [...once.keys()].filter((k) => again.has(k)); for (const k of wrong) again.get(k)!();
        if (wrong.length) bad++; console.log(`${wrong.length ? "FAIL" : "ok  "} ${j.s}, ${j.tale}: frames ${F.join(" ")} are the same forwards, backwards and alone${wrong.length ? `: not ${wrong.join(", ")}` : ""}`);
      }
    }));
  } finally { for (const l of labs) await l.close(); }
  console.log(bad ? `\n${bad} FAILED, the pictures are in ${OUT}` : "\nall ok", `(${Math.round((Date.now() - t0) / 1000)} s)`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
