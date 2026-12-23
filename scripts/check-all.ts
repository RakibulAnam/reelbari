/**
 * Every check in one command:  npm run check
 * The type check first, then every `check:*` script in package.json (one at a time: several render or time
 * things), with a summary at the end. Exits 1 if any failed. `npm run check -- --only stage,sound` runs a subset;
 * A check that is still a stub ("STUB:" in its first line, it prints "not written yet: <owner>") is listed apart, never as passed.
 * `--skip sound,journey` leaves some out. `--no-net` (and CI=true) runs check:voice without calling Edge TTS.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
const arg = (name: string) => { const i = process.argv.indexOf(name); return i > 0 ? (process.argv[i + 1] ?? "").split(",").filter(Boolean) : null; };
const only = arg("--only"), skip = arg("--skip") ?? [];
const checks = Object.keys(pkg.scripts).filter((k) => k.startsWith("check:")).map((k) => k.slice(6)).filter((k) => (!only || only.includes(k)) && !skip.includes(k));

/** who will write a check that is only a stub so far; undefined for a real one */
const owner = (c: string): string | undefined => {
  const f = pkg.scripts[`check:${c}`].match(/scripts\/[\w-]+\.ts/)?.[0], src = f && existsSync(f) ? readFileSync(f, "utf8") : "";
  return src.split("\n", 1)[0].includes("STUB:") ? src.match(/not written yet: ([\w-]+)/)?.[1] ?? "nobody" : undefined;
};
const waiting = checks.flatMap((c) => { const o = owner(c); return o ? [{ c, o }] : []; });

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
for (const c of checks) if (!waiting.some((w) => w.c === c)) run(`check:${c}`, "npm", ["run", "-s", `check:${c}`, ...(offline && NET_CHECKS.has(c) ? ["--", "--no-net"] : [])]);

console.log("\n── summary ──");
for (const r of results) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.name.padEnd(20)} ${r.sec.toFixed(1)} s`);
if (waiting.length) console.log(`\nnot written yet (nothing was checked): ${waiting.map((w) => `${w.c} (${w.o})`).join(", ")}\n`);
const failed = results.filter((r) => !r.ok);
console.log(failed.length ? `${failed.length} of ${results.length} failed` : `all ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
