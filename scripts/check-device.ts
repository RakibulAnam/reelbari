/**
 * Makes a real reel in a real Chrome, the way a customer does, and compares it with the server's video.
 * Needs the demo dev server on :3000 and Google Chrome; no AI and no paid voices are used.
 *   npx tsx scripts/check-device.ts <out-folder> <timeline.json> [--reload] [--server] [--slow N]
 * --reload: the page is reloaded half-way, the work must go on and not start again.
 * --server: the server renders the same reel too, and three frames of both are put side by side (compare.png).
 * --quick: the quicker way is tapped once it is offered (this device is made to look slow): its pictures are held, so the file has fewer. Without it the file must be full.
 * --minutes N: how long it may take (9).
 * --slow N: the processor is slowed N times, like a weak phone.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp"; // comes with Next
import { openPage } from "./chrome";

const args = process.argv.slice(2), [out, tl] = args, has = (f: string) => args.includes(f);
const quick = has("--quick"), minutes = has("--minutes") ? Number(args[args.indexOf("--minutes") + 1]) : 9;
const slow = has("--slow") ? Number(args[args.indexOf("--slow") + 1]) : 1;
const BASE = process.env.CHECK_BASE ?? "http://localhost:3000", STORE = path.join(process.cwd(), ".demo", "store.json");
const BIN = path.join(process.cwd(), "node_modules", "@remotion", `compositor-${process.platform}-${process.arch}`);
const env = { ...process.env, DYLD_LIBRARY_PATH: BIN, LD_LIBRARY_PATH: BIN };
const ff = (...a: string[]) => execFileSync(path.join(BIN, "ffmpeg"), ["-hide_banner", "-loglevel", "error", "-y", ...a], { env });
const probe = (f: string) => JSON.parse(execFileSync(path.join(BIN, "ffprobe"), ["-v", "error", "-show_streams", "-show_format", "-of", "json", f], { env }).toString()) as { streams: Record<string, string>[]; format: Record<string, string> };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name: string, pass: boolean, more = "") => { if (!pass) bad++; console.log(`${pass ? "  ok  " : " FAIL "} ${name}${more ? `: ${more}` : ""}`); };

type Store = { users: { id: string; email: string }[]; profiles: { id: string; credits: number; plan: string }[]; projects: unknown[]; renders: { id: string; project_id: string }[] };
const store = () => JSON.parse(fs.readFileSync(STORE, "utf8")) as Store;

async function main() {
  // only the comparison, of a video this check made before
  if (has("--compare")) { const v = probe(path.join(out, "device.mp4")).streams.find((x) => x.codec_type === "video")!; return compare(path.join(out, "device.mp4"), tl, Number(v.duration), Number(v.width)); }
  fs.mkdirSync(out, { recursive: true });
  const email = `${Date.now()}.device@example.com`;
  const auth = await fetch(`${BASE}/api/demo/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "signup", email, password: `t-${randomUUID()}`, name: "Device Check" }) });
  const cookie = (auth.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]);
  const h = { "content-type": "application/json", cookie: cookie.join("; ") };
  // a finished reel, paid for, put straight into the demo store: this check is about the video
  const timeline = JSON.parse(fs.readFileSync(tl, "utf8")) as { title: string; template: string; aspectRatio: string; language: string };
  const now = new Date().toISOString(), db = store(), user = db.users.find((u) => u.email === email)!, id = randomUUID();
  Object.assign(db.profiles.find((p) => p.id === user.id)!, { plan: "creator", credits: 1 });
  db.projects.push({ id, user_id: user.id, title: timeline.title, prompt: "check", template: timeline.template, aspect_ratio: timeline.aspectRatio, language: timeline.language, timeline, stage: "approved", rewrites: 0, versions: [{ n: 1, timeline, feedback: null, created_at: now }], keep: null, charge: { type: "credit", at: now }, created_at: now, updated_at: now });
  fs.writeFileSync(STORE, JSON.stringify(db, null, 2));

  const { js, shot, send, close } = await openPage(cookie, BASE, out);
  try {
    const at = () => js(`(()=>{const e=document.querySelector('[data-device]');return e?e.dataset.device+'|'+(e.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')??'')+'|'+e.innerText.slice(0,160).replace(/\\n+/g,' / '):''})()`) as Promise<string>;
    if (slow > 1) await send("Emulation.setCPUThrottlingRate", { rate: slow });
    await send("Page.navigate", { url: `${BASE}/studio/${id}` });
    if (quick) { await sleep(1500); await js(`localStorage.setItem(${JSON.stringify(`reelbari.work.${timeline.template}`)},JSON.stringify({work:99,at:Date.now(),ua:navigator.userAgent}))`); await send("Page.reload"); await sleep(1500); }
    const press = `document.querySelector('button[data-download]:not([disabled])')`;
    // (a dev server that builds again while the page loads hands out half a file: the page is then opened once more)
    for (let i = 0; i < 120 && !(await js(`!!${press}&&document.readyState==='complete'&&!/ChunkLoadError|Unhandled Runtime Error/.test(document.querySelector('nextjs-portal')?.shadowRoot?.textContent??document.body.innerText)`)); i++) { await sleep(1000); if (i % 30 === 29) await send("Page.reload"); }
    await sleep(3000);
    await js(`${press}.click()`);
    const t0 = Date.now();
    let chosen = !quick, state = "", reloaded = !has("--reload"), before = 0, after = -1, shotDraw = false, last = "";
    while (Date.now() - t0 < minutes * 60_000) {
      await sleep(400);
      state = (await at()) ?? "";
      const [step, pct] = state.split("|");
      if (step !== last) { console.log(`   ${((Date.now() - t0) / 1000).toFixed(0)} s ${state}`); last = step; if (step === "test") await shot("test"); }
      if (step === "draw" && !chosen && (await js("(()=>{const w=document.querySelector('[data-way=quick]');if(!w)return false;w.click();return true})()"))) { chosen = true; await sleep(800); continue; }
      if (step === "draw" && Number(pct) > 25 && !shotDraw) { shotDraw = true; await shot("draw"); }
      if (step === "draw" && !reloaded && Number(pct) >= 60 /* (a piece is 8 s: of a reel of 16 s the first is kept by then) */) { reloaded = true; before = Number(pct); console.log(`   reload at ${pct}%`); await send("Page.reload"); await sleep(1500); last = ""; continue; }
      // (a slow dev server may let the old page finish the drawing before the new one opens)
      if (before && after < 0 && ["draw", "sound", "join", "upload", "ready"].includes(step)) after = step === "draw" ? Number(pct) : 100;
      if (["ready", "cannot", "failed", "gone", "elsewhere"].includes(step)) break;
    }
    const took = (Date.now() - t0) / 1000;
    await shot(state.split("|")[0] || "nothing");
    ok("the browser made the video", state.startsWith("ready"), `${took.toFixed(0)} s, ${state.slice(0, 200)}`);
    if (!state.startsWith("ready")) return;
    if (has("--reload")) ok("after the reload it went on from what was kept", after > 5, `reloaded at ${before}%, went on at ${after}%`);
    const s = store(), r = s.renders.filter((x) => x.project_id === id), file = path.join(process.cwd(), "public", "demo", "renders", `${r[0]?.id}.mp4`);
    ok("one render, no second charge", r.length === 1 && s.profiles.find((p) => p.id === user.id)!.credits === 1, `${r.length} render(s)`);
    const mine = path.join(out, "device.mp4");
    fs.copyFileSync(file, mine);
    const p = probe(mine), v = p.streams.find((x) => x.codec_type === "video")!, a = p.streams.find((x) => x.codec_type === "audio")!;
    console.log(`   device.mp4: ${v.codec_name} ${v.width}x${v.height} ${v.r_frame_rate} ${v.nb_frames} frames, ${v.color_space}/${v.color_range}, ${a?.codec_name} ${a?.sample_rate} Hz, video ${v.duration} s, audio ${a?.duration} s, ${(Number(p.format.size) / 1048576).toFixed(1)} MB`);
    ok("H.264 with AAC sound", v.codec_name === "h264" && a?.codec_name === "aac");
    ok("picture and sound have the same length", Math.abs(Number(v.duration) - Number(a.duration)) < 0.12);
    // the pictures that were drawn, each on its frame: a held one simply stays longer
    const { ladderOf } = await import("../src/lib/render/device/draw"), { quickRung } = await import("../src/lib/render/device/plan"), { qualityAt } = await import("../src/remotion/stage/quality"), { isThreeD } = await import("../src/remotion/looks"), /* (the app has recorded the voices since, and moved the cuts to the words) */ l = ladderOf({ timeline: (s.projects.find((x) => (x as { id: string }).id === id) as { timeline: never }).timeline, watermark: false, appName: "", maxDurationSec: null }), step = quick ? quickRung(99, l.drawn, l.worth)! : 0, px = quick ? qualityAt(isThreeD(timeline.template) ? "solid" : "flat", step).px : 1080;
    ok(quick ? "the quicker way was made as it was tapped" : "full quality: 1080p, whatever the device", Math.min(Number(v.width), Number(v.height)) === px, `${v.width}x${v.height}`);
    ok(quick ? "the file holds the drawn pictures and no others" : "and every picture is drawn", quick ? Math.abs(Number(v.nb_frames) - l.drawn[step]) <= 8 : Number(v.nb_frames) === Math.round(l.seconds * 30), `${v.nb_frames} pictures for ${Math.round(l.seconds * 30)} frames, ${l.drawn[step]} expected`);
    ok("and lasts as long as the reel", Math.abs(Number(v.duration) - l.seconds) < 0.1, `${v.duration} of ${l.seconds} s`);
    // every packet decodes, and time never runs backwards
    const small = path.join(out, "decoded.mp4");
    ff("-xerror", "-i", mine, "-vf", "scale=90:160", /* (pictures that are held come at uneven times: none is left out or put in) */ "-fps_mode", "passthrough", "-enc_time_base:v", "1:90000", "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", small);
    ok("every frame decodes", Math.abs(Number(probe(small).streams.find((x) => x.codec_type === "video")!.nb_frames) - Number(v.nb_frames)) <= 1);
    // a page that starts afresh must wait for its fonts and its art style: a whole piece once came out blank
    const blank: string[] = [];
    for (let t = 0.5; t < Number(v.duration); t += 1.5) { const f = path.join(out, "look.png"); ff("-ss", t.toFixed(2), "-i", mine, "-frames:v", "1", "-vf", "scale=180:320", f); const st = await sharp(f).stats(); if (Math.max(...st.channels.map((c) => c.stdev)) < 4) blank.push(t.toFixed(1)); }
    ok("no blank frames", !blank.length, blank.length ? `at ${blank.join(", ")} s` : "");
    const link = await fetch(`${BASE}/api/render/${r[0].id}`, { headers: h }).then((x) => x.json()) as { render: { status: string; video_url: string; expires_at: string } };
    ok("our copy is there for a day", link.render.status === "done" && !!link.render.video_url && Date.parse(link.render.expires_at) > Date.now() + 23 * 3600_000, link.render.status);
    if (has("--server")) await compare(mine, tl, Number(v.duration), Number(v.width));
  } finally { await close(); }
}

/** the same reel from the server's renderer, three moments side by side: the server's on the left, the device's on the right */
async function compare(mine: string, tl: string, seconds: number, width: number) {
  const server = path.join(out, "server.mp4");
  if (!fs.existsSync(server)) execFileSync("npx", ["tsx", "scripts/render-timeline.ts", tl, server], { stdio: "inherit" });
  // the sound: the same recording at the same moments (the lag at which the two match best)
  const pcm = (f: string) => { const w = `${f}.wav`; ff("-i", f, "-vn", "-ac", "1", "-ar", "8000", "-c:a", "pcm_s16le", w); const b = fs.readFileSync(w), d = b.indexOf("data") + 8; fs.rmSync(w); return Float32Array.from({ length: (b.length - d) >> 1 }, (_, i) => b.readInt16LE(d + i * 2) / 32768); };
  const X = pcm(server), Y = pcm(mine), n = Math.min(X.length, Y.length) - 4000;
  let best = { lag: 0, r: -1 };
  for (let lag = -2000; lag <= 2000; lag += 4) { let xy = 0, xx = 0, yy = 0; for (let i = 2000; i < n; i += 3) { const x = X[i], y = Y[i + lag]; xy += x * y; xx += x * x; yy += y * y; } const r = xy / Math.sqrt(xx * yy || 1); if (r > best.r) best = { lag, r }; }
  ok("the sound matches the server's, in time", best.r > 0.9 && Math.abs(best.lag) <= 8000 * 0.04, `${((best.lag / 8000) * 1000).toFixed(0)} ms apart, likeness ${best.r.toFixed(3)}`);
  const rows: string[] = [];
  for (const [i, k] of [0.2, 0.5, 0.8].entries()) {
    const t = (seconds * k).toFixed(2), a = path.join(out, `s${i}.png`), b = path.join(out, `d${i}.png`);
    ff("-ss", t, "-i", server, "-frames:v", "1", "-vf", "scale=540:960", a);
    ff("-ss", t, "-i", mine, "-frames:v", "1", "-vf", "scale=540:960", b);
    const raw = (f: string) => sharp(f).removeAlpha().raw().toBuffer(), [A, B] = await Promise.all([raw(a), raw(b)]);
    const sum = [0, 0, 0], abs = [0, 0, 0], px = A.length / 3;
    for (let p = 0; p < A.length; p++) { const d = B[p] - A[p]; sum[p % 3] += d; abs[p % 3] += Math.abs(d); }
    const mean = abs.reduce((x, y) => x + y, 0) / A.length;
    ok(`frame at ${t} s looks the same`, mean < 6, `mean difference ${mean.toFixed(2)} of 255, colour shift R ${(sum[0] / px).toFixed(2)} G ${(sum[1] / px).toFixed(2)} B ${(sum[2] / px).toFixed(2)}, drawn at ${width}`);
    rows.push(a, b);
  }
  await sharp({ create: { width: 720, height: 1920, channels: 3, background: "#000" } }).composite(await Promise.all(rows.map(async (f, i) => ({ input: await sharp(f).resize(360, 640).toBuffer(), left: (i % 2) * 360, top: Math.floor(i / 2) * 640 })))).png().toFile(path.join(out, "compare.png"));
}
main().catch((e) => { console.error(e); bad++; }).finally(() => { console.log(bad ? `${bad} FAILED` : "device: all passed"); process.exit(bad ? 1 : 0); });
