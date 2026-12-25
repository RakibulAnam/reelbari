/**
 * The preview and the page that makes the video, as somebody with a phone meets them, in a real Chrome (its own empty profile, its own user in
 * the demo store; no AI, no paid voices). Needs a demo dev server whose .demo folder is in this folder:
 *   CHECK_BASE=http://localhost:3017 npx tsx scripts/check-waiting.ts <out-folder> <timeline.json> [--only=preview,private,choice,small,flow,offline] [--lang=en] [--slow=N]
 * preview: a device not known yet starts without a stutter to be seen. flow: test, pieces, locked and away in the middle, the end with its sound
 * and title. long (only when asked for, with a slowed processor): a quarter of an hour and more, paused, closed, put away and grown hot on the way.
 * offline: the sound file does not come. private: a window that keeps nothing says so before the start.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { openPage } from "./chrome";

const args = process.argv.slice(2), [out, tl] = args, opt = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3), only = opt("only")?.split(","), lang = opt("lang") ?? "bn", slow = Number(opt("slow") ?? 1);
const BASE = process.env.CHECK_BASE ?? "http://localhost:3000", STORE = path.join(process.cwd(), ".demo", "store.json"), sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const ok = (name: string, pass: boolean, more: unknown = "") => { if (!pass) bad++; console.log(`${pass ? "  ok  " : " FAIL "} ${name}${more !== "" ? `: ${typeof more === "string" ? more : JSON.stringify(more)}` : ""}`); };
type Page = Awaited<ReturnType<typeof openPage>>;

/** a new user with a finished, paid reel */
async function reel(): Promise<{ id: string; cookie: string[]; template: string }> {
  const email = `${Date.now()}.waiting@example.com`, auth = await fetch(`${BASE}/api/demo/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "signup", email, password: `t-${randomUUID()}`, name: "Waiting Check" }) });
  const cookie = [...(auth.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]), `rb_lang=${lang}`], t = JSON.parse(fs.readFileSync(tl, "utf8")) as { title: string; template: string; aspectRatio: string; language: string };
  const db = JSON.parse(fs.readFileSync(STORE, "utf8")) as { users: { id: string; email: string }[]; profiles: { id: string }[]; projects: unknown[] }, user = db.users.find((u) => u.email === email)!, id = randomUUID(), now = new Date().toISOString();
  Object.assign(db.profiles.find((p) => p.id === user.id)!, { plan: "creator", credits: 1 });
  db.projects.push({ id, user_id: user.id, title: t.title, prompt: "check", template: t.template, aspect_ratio: t.aspectRatio, language: t.language, timeline: t, stage: "approved", rewrites: 0, versions: [{ n: 1, timeline: t, feedback: null, created_at: now }], keep: null, charge: { type: "credit", at: now }, created_at: now, updated_at: now });
  fs.writeFileSync(STORE, JSON.stringify(db, null, 2));
  return { id, cookie, template: t.template };
}
/** what the page would do unseen: the sounds that go out, the questions about notifications, the changes of the preview's step */
const SPY = `(()=>{const w=window.__w={notes:0,asked:0,shown:0,log:[]};const s=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...a){w.notes++;return s.apply(this,a)};
 if(window.Notification){const r=Notification.requestPermission;Notification.requestPermission=function(){w.asked++;return r.apply(this,arguments)}}
 document.addEventListener('visibilitychange',()=>w.log.push(document.visibilityState));})()`;
const DOWNLOAD = "document.querySelector('button[data-download]:not([disabled])')";
async function open(r: { id: string; cookie: string[] }, before = ""): Promise<Page> {
  const p = await openPage(r.cookie, BASE, out, [375, 812]); await p.send("Emulation.setDeviceMetricsOverride", { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  await p.send("Page.addScriptToEvaluateOnNewDocument", { source: `${SPY};${before}` }); if (slow > 1) await p.send("Emulation.setCPUThrottlingRate", { rate: slow });
  await p.send("Page.navigate", { url: `${BASE}/studio/${r.id}` });
  for (let i = 0; i < 150 && !(await p.js(`!!${DOWNLOAD}&&document.readyState==='complete'`)); i++) await sleep(800);
  return p;
}
/** the page is looked at again (a frozen one stays hidden until somebody really turns to it: another tab first, then this one) */
async function front(p: Page): Promise<void> { const here = ((await p.send("Target.getTargetInfo")) as { targetInfo?: { targetId: string } }).targetInfo?.targetId, other = ((await p.send("Target.createTarget", { url: "about:blank" })) as { targetId?: string }).targetId; await p.send("Target.activateTarget", { targetId: other }); await sleep(500); await p.send("Target.activateTarget", { targetId: here }); await p.send("Target.closeTarget", { targetId: other }); }
/** a real tap: only that lets a sound out */
async function tap(p: Page, find: string): Promise<boolean> {
  const at = (await p.js(`(()=>{const e=${find};if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`)) as [number, number] | null; if (!at) return false;
  for (const type of ["mousePressed", "mouseReleased"]) await p.send("Input.dispatchMouseEvent", { type, x: at[0], y: at[1], button: "left", clickCount: 1 }); return true;
}
const step = (p: Page) => p.js("document.querySelector('[data-device]')?.dataset.device??''") as Promise<string>, percent = async (p: Page) => Number(await p.js("document.querySelector('[data-device] [role=progressbar]')?.getAttribute('aria-valuenow')??-1"));
async function until(p: Page, what: (s: string) => boolean | Promise<boolean>, ms = 240_000): Promise<string> { const t0 = Date.now(); let s = ""; while (Date.now() - t0 < ms) { s = (await step(p)) ?? ""; if (await what(s)) return s; await sleep(150); } return `timeout at ${s}`; }
const shot = async (p: Page, name: string) => { await p.js("document.querySelector('[data-device]')?.scrollIntoView({block:'center'})"); await sleep(250); await p.shot(`${name}-${lang}`); };

/** the finished file, as our server got it */
const probe = (p: string) => { const bin = path.join(process.cwd(), "node_modules", "@remotion", `compositor-${process.platform}-${process.arch}`); return execFileSync(path.join(bin, "ffprobe"), ["-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height,nb_frames,duration", "-of", "csv=p=0", p], { env: { ...process.env, DYLD_LIBRARY_PATH: bin, LD_LIBRARY_PATH: bin } }).toString().trim(); };
const parts: Record<string, () => Promise<void>> = {
  preview: async () => {
    const r = await reel(), p = await open(r); try {
      const box = "document.querySelector('[data-rung]')"; for (let i = 0; i < 200 && !(await p.js(`${box}?.dataset.ready==='true'`)); i++) await sleep(100);
      const first = await p.js(`${box}?.dataset.rung`); ok("the preview shows itself once a step is chosen", (await p.js(`${box}?.dataset.ready==='true'`)) === true, `step ${String(first)} after ${String(await p.js(`${box}?.dataset.look`))} ms, kept ${String(await p.js(`(localStorage.getItem('reelbari.watched.${r.template}')??'').slice(0,24)`))}`);
      await p.js(`window.__r=[];new MutationObserver(()=>window.__r.push([Math.round(performance.now()),${box}.dataset.rung])).observe(${box},{attributes:true,attributeFilter:['data-rung']})`);
      await tap(p, `${box}.querySelector('button')`); await p.js("window.__t=performance.now();window.__f=[];(function g(){window.__f.push(performance.now());requestAnimationFrame(g)})()"); await sleep(8000);
      const f = (await p.js("(()=>{const f=window.__f.filter(t=>t>window.__t+500),g=f.slice(1).map((t,i)=>t-f[i]);return {per:Math.round(f.length/((f.at(-1)-f[0])/1000)),longest:Math.round(Math.max(...g)),over100:g.filter(x=>x>100).length}})()")) as { per: number; longest: number; over100: number }, went = (await p.js("window.__r.map(([t,r])=>'step '+r+' after '+Math.round(t-window.__t)+' ms')")) as string[];
      ok("it plays without a stutter from the start", f.per >= 24 && f.over100 <= 1, { ...f, went });
    } finally { await p.close(); }
  },
  private: async () => {
    // (a window that refuses the database, as Firefox and Safari may do in private)
    const r = await reel(), p = await open(r, "indexedDB.open=()=>{throw new Error('refused')}"); try {
      await sleep(1000); const said = lang === "bn" ? "হারিয়ে যাবে" : "the work is lost"; ok("a window that keeps nothing says so before the start", !!(await p.js(`document.querySelector('[data-download]').closest('section').innerText.includes(${JSON.stringify(said)})`)));
    } finally { await p.close(); }
    const q = await open(await reel()); try { await sleep(1000); ok("and an ordinary window does not", !(await q.js("[...document.querySelectorAll('section strong')].some(e=>/private|প্রাইভেট/.test(e.innerText))"))); } finally { await q.close(); }
  },
  choice: async () => {
    // (a device that needs 60 seconds for one: only then is anything offered)
    const r = await reel(), work = (w: number) => `localStorage.setItem('reelbari.work.${r.template}',JSON.stringify({work:${w},at:Date.now(),ua:navigator.userAgent}))`, p = await open(r, work(60)); try {
      await tap(p, DOWNLOAD); await until(p, async (s) => s === "draw" && (await p.js("!!document.querySelector('[data-way=quick]')")) === true); await sleep(400);
      const now = () => p.js("[...document.querySelectorAll('[data-way]')].find(e=>e.checked)?.dataset.way"), says = String(await p.js("document.querySelector('fieldset')?.innerText"));
      ok("a long one offers a choice, and best quality is being made already", (await now()) === "full" && (await step(p)) === "draw", says.replace(/\n+/g, " / ")); await p.send("Emulation.setCPUThrottlingRate", { rate: 30 }); await sleep(15_000); await shot(p, "choice"); await p.send("Emulation.setCPUThrottlingRate", { rate: slow });
      /* one piece is done by then: 8 s of a reel of 16 s or more */ await until(p, async () => (await percent(p)) >= 54 || (await step(p)) !== "draw"); await tap(p, "document.querySelector('[data-way=quick]')"); await until(p, async (s) => s === "draw" && (await now()) === "quick", 20_000); ok("the quicker one comes with their tap", (await now()) === "quick");
      await sleep(1500); await tap(p, "document.querySelector('[data-way=full]')"); await until(p, async (s) => s === "draw" && (await now()) === "full" && (await percent(p)) > 0, 20_000); const back = await percent(p); ok("and back again nothing that was done is lost", back >= 38, `${back}%`);
    } finally { await p.close(); }
  },
  small: async () => {
    const r = await reel(), p = await open(r, "Object.defineProperty(Navigator.prototype,'deviceMemory',{get:()=>2})"); try {
      await sleep(1000); ok("a device that cannot make 1080p says so before the start", String(await p.js("document.querySelector('[data-download]').closest('section').innerText")).includes("720p")); await p.js("document.querySelector('[data-download]').scrollIntoView({block:'center'})"); await p.shot(`small-${lang}`);
      await tap(p, DOWNLOAD); const s = await until(p, (x) => ["draw", "small", "failed", "cannot"].includes(x)); ok("and then makes it without another question", s === "draw", s);
    } finally { await p.close(); }
    const q = await open(await reel(), "(()=>{const s=VideoEncoder.isConfigSupported.bind(VideoEncoder);VideoEncoder.isConfigSupported=c=>window.__no&&Math.max(c.width,c.height)>1280?Promise.resolve({supported:false,config:c}):s(c)})()"); try {
      await q.js("window.__no=true"); await tap(q, DOWNLOAD); const s = await until(q, (x) => ["draw", "small", "failed", "cannot"].includes(x)); await shot(q, "ask"); ok("where that shows only later, it asks and does not lower by itself", s === "small", s);
      await tap(q, "document.querySelector('[data-small]')"); const e = await until(q, (x) => ["draw", "failed", "cannot"].includes(x)); ok("720p comes with their tap", e === "draw", e);
    } finally { await q.close(); }
  },
  flow: async () => {
    const r = await reel(), p = await open(r); try {
      ok("an unknown device gets a range on the button", /[0-9০-৯]+ (to|থেকে) [0-9০-৯]+/.test(String(await p.js("document.querySelector('[data-takes]')?.innerText"))), String(await p.js("document.querySelector('[data-takes]')?.innerText")));
      ok("nothing scrolls sideways at 375", (await p.js("document.documentElement.scrollWidth<=375")) === true);
      await tap(p, DOWNLOAD); const bars: number[] = []; await until(p, async (s) => { if (s === "test") { const v = Number(await p.js("(d=>d?.dataset.device==='test'?d.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')??-1:-1)(document.querySelector('[data-device]'))")); if (v >= 0 && v !== bars.at(-1)) bars.push(v); } return s === "draw" || s === "failed" || s === "cannot"; });
      ok("the test has a bar, and it only grows", bars.length > 2 && bars.every((v, i) => !i || v >= bars[i - 1]), bars.join(" "));
      ok("the keyboard is not lost", (await p.js("document.activeElement!==document.body")) === true);
      let stills = 0; await until(p, async (s) => { stills = Math.max(stills, Number(await p.js("document.querySelector('[data-stills]')?.dataset.stills??0"))); return s !== "draw" || stills >= 2; }); await shot(p, "draw");
      ok("the finished part shows as pictures", stills >= 2, stills);
      ok("one place speaks, and it does not count percents", (await p.js("(()=>{const l=[...document.querySelectorAll('[role=status]')].filter(e=>e.closest('[data-device]')||e.classList.contains('sr-only'));return l.length===1&&!!l[0].innerText})()")) === true, String(await p.js("document.querySelector('p.sr-only[role=status]')?.innerText")));
      ok("nobody was asked about notifications", (await p.js("window.__w.asked")) === 0);
      await tap(p, "document.querySelector('[data-watch]')"); await sleep(150); ok("a tap on it is answered at once", (await p.js("(()=>{const b=document.querySelector('[data-watch]');return !!document.querySelector('[data-device] video')||!!b&&b.disabled&&/…/.test(b.innerText)})()")) === true);
      const tapped = Date.now(); for (let i = 0; i < 300 && !(await p.js("(()=>{const v=document.querySelector('[data-device] video');return !!v&&v.readyState>=2})()")); i++) await sleep(100);
      const film = (await p.js("(()=>{const v=document.querySelector('[data-device] video');return v?[v.duration,v.videoWidth,v.error&&v.error.message]:null})()")) as unknown[] | null; ok("the finished part can be watched meanwhile", !!film && Number(film[0]) > 6 && !film[2], `${JSON.stringify(film)}, ${((Date.now() - tapped) / 1000).toFixed(1)} s after the tap (it waits for the sound)`); await shot(p, "watch");
      // away: another tab in front, then the page frozen as a locked phone does it
      const here = ((await p.send("Target.getTargetInfo")) as { targetInfo?: { targetId: string } }).targetInfo?.targetId, other = ((await p.send("Target.createTarget", { url: "about:blank" })) as { targetId?: string }).targetId; await p.send("Target.activateTarget", { targetId: other }); await sleep(700);
      const seen = await p.js("document.visibilityState"), a = await percent(p); await sleep(6000); const b = await percent(p); console.log(`   behind another tab (${String(seen)}): ${a}% -> ${b}%, step ${await step(p)}`);
      await p.send("Target.activateTarget", { targetId: here }); await p.send("Target.closeTarget", { targetId: other }); await sleep(500);
      if ((await step(p)) === "draw") { await p.send("Page.setWebLifecycleState", { state: "frozen" }); await sleep(5000); await p.send("Page.setWebLifecycleState", { state: "active" }); await front(p); await sleep(300); console.log(`   after 5 s frozen: ${await step(p)} ${await percent(p)}%, seen by the page: ${String(await p.js("window.__w.log.join()"))}`); }
      const end = await until(p, (s) => ["ready", "failed", "cannot", "gone"].includes(s)); await sleep(500); await shot(p, "ready");
      ok("after being away the video was made all the same", end === "ready", end); ok("the title says it", /✓/.test(String(await p.js("document.title"))), String(await p.js("document.title")));
      ok("a soft sound, started by the tap", (await p.js("window.__w.notes")) === 2); ok("still nobody was asked about notifications", (await p.js("window.__w.asked")) === 0);
      await tap(p, "[...document.querySelectorAll('[data-device] button')].at(-1)"); await sleep(1500); const known = String(await p.js("document.querySelector('[data-takes]')?.innerText")); ok("the button knows this device now", /this device|এই ডিভাইসে/.test(known), known); await p.js("document.querySelector('[data-download]').scrollIntoView({block:'center'})"); await p.shot(`button-${lang}`);
    } finally { await p.close(); }
  },
  long: async () => {
    const r = await reel(), spy = `(()=>{if(!navigator.wakeLock)return;const q=navigator.wakeLock.request.bind(navigator.wakeLock);window.__lock={asked:0,held:false};navigator.wakeLock.request=async t=>{window.__lock.asked++;const l=await q(t);window.__lock.held=true;l.addEventListener('release',()=>{window.__lock.held=false});return l}})()`, p = await open(r, spy), t0 = Date.now(), min = () => `${((Date.now() - t0) / 60_000).toFixed(1)} min`; try {
      const past = (v: number) => until(p, async (s) => (s === "draw" && (await percent(p)) >= v) || !["", "load", "test", "draw"].includes(s), 1_800_000), line = () => p.js("document.querySelector('[data-device]')?.innerText.split('\\n').slice(0,3).join(' / ')"), note = async (what: string) => console.log(`   ${min()} ${what}: ${await percent(p)}%, ${String(await line())}, awake ${JSON.stringify(await p.js("window.__lock??null"))}, heap ${String(await p.js("Math.round((performance.memory?.usedJSHeapSize??0)/1048576)"))} MB`);
      const back = async (what: string, from: number, ms = 60_000) => { const s = await until(p, async (x) => (x === "draw" && (await percent(p)) > from) || x === "failed", ms); ok(`${what}: it goes on`, s === "draw", `from ${from}% to ${await percent(p)}%`); };
      await tap(p, DOWNLOAD); await past(5); await note("begun"); await shot(p, "long");
      await past(12); await tap(p, "[...document.querySelectorAll('[data-device] button')].at(-1)"); await until(p, (s) => s === "stopped", 20_000); await sleep(20_000); await note("paused"); const a = await percent(p); ok("a pause holds", (await step(p)) === "stopped"); await tap(p, "[...document.querySelectorAll('[data-device] button')][0]"); await back("after the pause", Math.max(8, a), 240_000);
      await past(30); const b = await percent(p); await p.send("Page.navigate", { url: "about:blank" }); await sleep(15_000); await p.send("Page.navigate", { url: `${BASE}/studio/${r.id}` }); await until(p, (s) => s === "draw", 60_000); await sleep(2500); const c = await percent(p); ok("the page was closed and opened again: at most one piece is lost", c >= b - 15, `${b}% -> ${c}%`); await note("opened again");
      await past(45); const here = ((await p.send("Target.getTargetInfo")) as { targetInfo?: { targetId: string } }).targetInfo?.targetId, other = ((await p.send("Target.createTarget", { url: "about:blank" })) as { targetId?: string }).targetId; await p.send("Target.activateTarget", { targetId: other }); await sleep(40_000); const d = await percent(p); await p.send("Target.activateTarget", { targetId: here }); await p.send("Target.closeTarget", { targetId: other }); await sleep(1000); await back("another app in front for 40 s", d, 120_000); await note("back in front"); ok("the screen is kept on again", (await p.js("window.__lock.held")) === true);
      await past(58); const f = await percent(p); await p.send("Page.setWebLifecycleState", { state: "frozen" }); await sleep(40_000); await p.send("Page.setWebLifecycleState", { state: "active" }); await front(p); await back("locked for 40 s", f, 120_000);
      // hot: the processor at half its speed
      await past(66); await p.send("Emulation.setCPUThrottlingRate", { rate: slow * 2 }); await until(p, async () => /গরম|hot/.test(String(await line())) || (await percent(p)) > 90, 900_000); await note("hot"); ok("a hot phone rests and says so, at the same quality", /গরম|hot/.test(String(await line()))); await p.send("Emulation.setCPUThrottlingRate", { rate: slow }); await back("after the rest", await percent(p), 240_000);
      const e = await until(p, (s) => ["ready", "failed", "cannot", "gone"].includes(s), 1_800_000); await note("the end"); const db = JSON.parse(fs.readFileSync(STORE, "utf8")) as { renders: { id: string; project_id: string }[] }, file = probe(path.join(process.cwd(), "public", "demo", "renders", `${db.renders.find((q) => q.project_id === r.id)?.id}.mp4`)); ok("the video is made, 1080p, every picture", e === "ready" && /^1080,1920/.test(file), `${min()}, ${file}`);
    } finally { await p.close(); }
  },
  offline: async () => {
    const r = await reel(), p = await open(r); try {
      await p.send("Network.setBlockedURLs", { urls: ["*/audio*"] }); await tap(p, DOWNLOAD); await until(p, async (s) => s === "draw" && (await p.js("!!document.querySelector('[data-watch]')")) === true); await tap(p, "document.querySelector('[data-watch]')");
      const s = await until(p, (x) => ["failed", "ready", "cannot"].includes(x)); await shot(p, "offline"); ok("without the sound it stops and says so", s === "failed", s); ok("no sound and no title for a video that is not there", (await p.js("window.__w.notes===0&&!/✓/.test(document.title)")) === true);
      await p.send("Network.setBlockedURLs", { urls: [] }); const t0 = Date.now(); await tap(p, "document.querySelector('[data-device] button')"); await until(p, (x) => x !== "failed", 5000); const least: number[] = [], when: string[] = []; let drew = 0, drawn = 0; const e = await until(p, async (x) => { if (!when.at(-1)?.startsWith(x)) when.push(`${x} at ${((Date.now() - t0) / 1000).toFixed(1)} s`); if (x === "draw") { least.push(await percent(p)); drew ||= Date.now(); drawn = Date.now() - drew; } return x === "ready" || x === "failed"; }); ok("with it again the kept pieces are used", e === "ready" && drawn < 8000, `${when.join(", ")}; ${least.join(" ")}`);
      ok("the tap on 'try again' lets the sound out", (await p.js("window.__w.notes")) === 2);
    } finally { await p.close(); }
  },
};
void (async () => { fs.mkdirSync(out, { recursive: true }); for (const [n, f] of Object.entries(parts)) if (only ? only.includes(n) : n !== "long") { console.log(n); await f().catch((e: unknown) => ok(n, false, String(e))); } console.log(bad ? `${bad} FAILED` : "waiting: all passed"); process.exit(bad ? 1 : 0); })();
