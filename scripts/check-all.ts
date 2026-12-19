/**
 * Every check in one command:  npm run check
 * The type check first, then every `check:*` script in package.json (one at a time: several render or time
 * things), with a summary at the end. Exits 1 if any failed. `npm run check -- --only stage,sound` runs a subset;
 * `--skip sound,journey` leaves some out. `--no-net` (and CI=true) runs check:voice without calling Edge TTS.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? (process.argv[i + 1] ?? "").split(",").filter(Boolean) : null; };
const only = arg("--only"), skip = arg("--skip") ?? [];
const checks = Object.keys(pkg.scripts).filter((k) => k.startsWith("check:")).map((k) => k.slice(6)).filter((k) => (!only || only.includes(k)) && !skip.includes(k));

const results: { name: string; ok: boolean; sec: number }[] = [];
const run = (name: string, cmd: string, args: string[]) => {
  const t0 = Date.now();
  console.log(`\n── ${name} ──`);
  const r = spawnSync(cmd, args, { stdio: "inherit", shell: false });
  results.push({ name, ok: r.status === 0, sec: (Date.now() - t0) / 1000 });
};
if (!only || only.includes("tsc")) run("tsc", "npx", ["tsc", "--noEmit", "-p", "."]);
// in CI (or with --no-net) the checks that can call a free outside service (Edge TTS) run offline, so a network
// blip on the runner never fails the build for a reason that is not the code's
const offline = !!process.env.CI || process.argv.includes("--no-net");
const NET_CHECKS = new Set(["voice"]);
for (const c of checks) run(`check:${c}`, "npm", ["run", "-s", `check:${c}`, ...(offline && NET_CHECKS.has(c) ? ["--", "--no-net"] : [])]);

console.log("\n── summary ──");
for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name.padEnd(20)} ${r.sec.toFixed(1)} s`);
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `${failed.length} of ${results.length} failed` : `all ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
