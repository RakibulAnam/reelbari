/**
 * Load test: N users approve a script at the same moment. The real pipeline code runs (design team, director,
 * creature designer, validator) against a stand-in AI provider that answers slowly and fails some of the
 * time, the way a busy provider does. Reports how many reels came out directed, how long they took, and how
 * many needed the fallback provider.
 *   npx tsx --conditions=react-server scripts/load-test.ts [users=200] [failRate=0.08] [junkRate=0.05]
 * The stand-in answers each member of the studio's staff by the fixed opening line of its prompt (STAFF.*.opening).
 */
import http from "node:http";
import fs from "node:fs";

const USERS = Number(process.argv[2]) || 200, FAIL = Number(process.argv[3] ?? 0.08), JUNK = Number(process.argv[4] ?? 0.05);
const sample = JSON.parse(fs.readFileSync("test-videos/round-8/bench-gemini.timeline.json", "utf8"));
const staging = sample.staging;
type Sh = { say: string | null; cam: { t: number; size: string; on?: string }[]; actors?: Record<string, { t: number; at?: string; mood?: string }[]> };
/** What each member of the studio's staff would answer for the sample story, matched on the fixed opening line of its prompt. */
const answerFor = (system: string, user: string, STAFF: typeof import("../src/lib/studio").STAFF): object | null => {
  const is = (k: keyof typeof STAFF) => system.startsWith(STAFF[k].opening);
  const n = sample.scenes.length;
  if (is("brief")) return {
    why: "one rooftop at night",
    places: [{ id: "p1", name: "rooftop at night", kind: "rooftop", indoor: false, time: "night", backdrop: "city", pieces: [{ id: "tank", what: "rooftop water tank", use: "decor", size: "large", usedBy: [1] }, { id: "plasticchair", what: "red plastic chair", use: "seat", size: "small", usedBy: [1] }] }],
    roster: [{ id: "tutul", kind: "lead", role: "a young man who only wants wifi", relation: "" }, { id: "alien", kind: "creature", role: "a green alien", relation: "wants to take tutul away" }],
    scenes: sample.scenes.map((_: unknown, i: number) => ({ n: i + 1, place: "p1", present: i ? ["tutul", "alien"] : ["tutul"], emotion: i === 1 ? "shock" : "deadpan", beat: i === 0 ? "hook" : i === n - 1 ? "payoff" : "build", focus: i % 2 ? "alien" : "tutul", event: i === 1 ? "reveal" : "none" })),
  };
  if (is("art")) return { why: "a night on a roof", palette: "cool-night", warmth: "cool", density: "sparse" };
  if (is("casting")) return { id: "tutul", says: "A sleepy young man in a faded tshirt and lungi.", build: "slim", hair: "short", top: "tshirt", bottom: "lungi", extras: [], clothes: "c2", voice: { pitch: "mid", pace: "slow", energy: "calm", brief: "Dry and unbothered" },
    look2: { height: 1, weight: -0.3, skin: "#c98f62", hair: [{ shape: "blob", at: [-0.05, -0.55], size: [2.1, 1.2], color: "#1f1612" }], face: [], top: { color: "#5b8def", pattern: "plain", length: "hip", sleeves: "short", cut: "fitted" }, bottom: { color: "#3b5a7d", pattern: "checks", length: "ankle", cut: "straight" }, shoes: "#2a2a2e", extras: [] } };
  if (is("build")) return { id: "plasticchair", what: "red plastic chair", think: "seat 45, back to 85", use: "seat", places: 1, seatHeight: 45, seatX: [0], parts: [
    { shape: "box", at: [0, 43, 22], size: [46, 5, 44], color: "#ef6f6c", round: 0.3 }, { shape: "box", at: [0, 66, 3], size: [46, 40, 5], color: "#ef6f6c", round: 0.4 },
    { shape: "cyl", at: [-19, 20, 5], size: [4, 41, 4], color: "#ef6f6c" }, { shape: "cyl", at: [19, 20, 5], size: [4, 41, 4], color: "#ef6f6c" }, { shape: "cyl", at: [-19, 20, 40], size: [4, 41, 4], color: "#ef6f6c" }, { shape: "cyl", at: [19, 20, 40], size: [4, 41, 4], color: "#ef6f6c" }] };
  if (is("sets")) return { look: "a bare rooftop under a moonless sky", pieces: [{ build: "plasticchair", slot: "left" }, { build: "tank", slot: "right" }] };
  if (is("creature")) return sample.things.find((t: { id: string }) => user.includes(`id "${t.id}"`)) ?? sample.things[0];
  if (is("director")) return { shots: staging.shots.map((sh: Sh, i: number) => ({ n: i + 1, actors: Object.entries(sh.actors ?? {}).flatMap(([who, ks]) => ks.map((k) => ({ who, at: k.t, spot: k.at && !k.at.includes(".") ? k.at : i === 0 && who === "tutul" ? "plasticchair.sit" : undefined, act: "idle", mood: k.mood }))), pieces: [], fx: [] })) };
  if (is("camera")) return { shots: staging.shots.map((sh: Sh, i: number) => ({ n: i + 1, camera: sh.cam.map((c) => ({ at: c.t, shot: c.size, on: c.on, angle: "eye" })) })) };
  return null;
};
let calls = 0, failed = 0, peak = 0, live = 0, unknown = 0;
let STAFF: typeof import("../src/lib/studio").STAFF;
const server = (port: number, extraFail: number) => http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    calls++; live++; peak = Math.max(peak, live);
    const msgs = (JSON.parse(body).messages ?? []) as { content: string }[];
    // a busy provider: most answers in 2 to 9 s, one in ten takes up to 22 s
    setTimeout(() => {
      live--;
      if (Math.random() < FAIL + extraFail) { failed++; res.writeHead(Math.random() < 0.5 ? 502 : 429, { "content-type": "application/json" }); res.end(JSON.stringify({ error: { message: "Provider returned error" } })); return; }
      const answer = answerFor(msgs[0]?.content ?? "", msgs[1]?.content ?? "", STAFF);
      if (!answer) unknown++;
      // one answer in twenty is junk, the way a small model sometimes is
      const content = !answer || Math.random() < JUNK ? "Sure! Here is the JSON you asked for: {\"shots\": [oops" : JSON.stringify(answer);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "x", object: "chat.completion", choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }], usage: { prompt_tokens: 1800, completion_tokens: 900 } }));
    }, Math.random() < 0.1 ? 9000 + Math.random() * 13000 : 2000 + Math.random() * 7000);
  });
}).listen(port);

(async () => {
  const a = server(9811, 0), b = server(9812, 0.02);
  process.env.GEMINI_API_KEY = "test"; process.env.GEMINI_BASE_URL = "http://127.0.0.1:9811/";
  process.env.LLM_API_KEY = "test"; process.env.LLM_BASE_URL = "http://127.0.0.1:9812/";
  process.env.LLM_MODEL = "router-main"; process.env.LLM_CODER_MODEL = "router-second";
  const { directStage, usageSince } = await import("../src/lib/llm");
  STAFF = (await import("../src/lib/studio")).STAFF;
  const { SceneTimelineSchema } = await import("../src/remotion/schema");
  const quiet = console.warn; if (USERS > 3) { console.warn = () => undefined; console.info = () => undefined; }
  const base = SceneTimelineSchema.parse({ ...sample, staging: undefined });
  const t0 = Date.now();
  const times: number[] = [];
  const by: Record<string, Record<string, number>> = {};
  let crowded = 0, noBuild = 0;
  const results = await Promise.all(Array.from({ length: USERS }, async (_, i) => {
    await new Promise((r) => setTimeout(r, Math.random() * 3000)); // everybody presses the button within 3 s
    const s = Date.now();
    try {
      const r = await directStage({ ...base, title: `reel ${i}` }, { gen: 2 });
      times.push((Date.now() - s) / 1000);
      const brief = r.timeline.brief as { sources?: Record<string, string>; blocking?: { present: string[] }[] } | undefined;
      for (const [k, v] of Object.entries(brief?.sources ?? {})) { const role = k.split(":")[0]; (by[role] ??= {})[v] = (by[role][v] ?? 0) + 1; }
      if ((brief?.blocking ?? []).some((b) => b.present.length > 2)) crowded++;
      const st = r.timeline.staging as { sets?: { pieces: unknown[] }[]; shots?: unknown[] } | undefined;
      if (!st?.sets?.length || st.shots?.length !== base.scenes.length) return "plain";
      if (!(r.timeline.builds ?? []).length) noBuild++;
      return r.ok ? "directed" : "plain";
    } catch { return "error"; }
  }));
  console.warn = quiet;
  const count = (k: string) => results.filter((r) => r === k).length;
  times.sort((x, y) => x - y);
  const used = usageSince(0), onFallback = used.filter((u) => u.model.startsWith("direct:")).length;
  console.log(`${USERS} users at once, provider failing ${Math.round(FAIL * 100)}% of calls and answering junk ${Math.round(JUNK * 100)}% of the time`);
  console.log(`  staged by the studio: ${count("directed")}   no staging: ${count("plain")}   errors: ${count("error")}`);
  console.log(`  time per reel: median ${times[Math.floor(times.length / 2)]?.toFixed(0)} s, 95th ${times[Math.floor(times.length * 0.95)]?.toFixed(0)} s, slowest ${times[times.length - 1]?.toFixed(0)} s; all done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  console.log(`  provider calls: ${calls} (${failed} failed and were retried), most in flight at once: ${peak}, answered by the second provider: ${onFallback}, prompts the stand-in did not recognise: ${unknown}`);
  console.log(`  who did each job (ai / retry after a bad answer / code fallback):`);
  for (const [role, v] of Object.entries(by)) console.log(`    ${role.padEnd(9)} ai ${String(v.ai ?? 0).padStart(4)}   retry ${String(v.retry ?? 0).padStart(3)}   fallback ${String(v.fallback ?? 0).padStart(3)}${v.code ? `   by rule ${v.code}` : ""}`);
  console.log(`  reels with more than two people on stage in a scene: ${crowded}; reels whose chair was a stand-in rather than a build: ${noBuild}`);
  a.close(); b.close();
  process.exit(count("error") || count("plain") || unknown ? 1 : 0);
})();
