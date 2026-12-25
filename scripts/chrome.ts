import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * A page of the local app in a real, headless Google Chrome (its own empty profile), for checks that need what a customer's
 * browser has: H.264 encoding, WebGL, IndexedDB. `js` evaluates in the page, `shot` saves a picture to `out`.
 */
type Answer = { result?: { value?: unknown }; data?: string };
export async function openPage(cookie: string[], base: string, out: string, size = [1280, 1000]) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "device-check-")), port = 9700 + Math.floor(Math.random() * 250);
  const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", "--no-first-run", "--mute-audio", `--window-size=${size.join(",")}`, `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`, "about:blank"], { stdio: "ignore" });
  // it never outlives the check: not when the check ends early, and not when the check itself is killed (a small watcher of its own sees to that)
  const end = () => { try { chrome.kill("SIGKILL"); } catch { /* it is gone already */ } };
  process.once("exit", end); for (const s of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.once(s, () => { end(); process.exit(1); });
  if (chrome.pid) spawn("/bin/sh", ["-c", `while kill -0 ${process.pid} 2>/dev/null && kill -0 ${chrome.pid} 2>/dev/null; do sleep 1; done; kill -9 ${chrome.pid} 2>/dev/null`], { stdio: "ignore", detached: true }).unref();
  const close = async () => { const gone = new Promise((r) => { if (chrome.exitCode !== null || chrome.signalCode) r(0); else chrome.once("exit", r); }); chrome.kill(); await Promise.race([gone, new Promise((r) => setTimeout(r, 1500))]); end(); try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* it is still writing: a folder left in the system's own scratch is no fault of the page */ } };
  try {
    let page: { webSocketDebuggerUrl: string } | undefined;
    for (let i = 0; i < 60 && !page; i++) { await new Promise((r) => setTimeout(r, 200)); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => (l as { type: string; webSocketDebuggerUrl: string }[]).find((x) => x.type === "page")).catch(() => undefined); }
    const ws = new WebSocket(page!.webSocketDebuggerUrl), wait = new Map<number, (v: Answer) => void>(), seen = new Set<string>();
    await new Promise((r) => { ws.onopen = r; });
    let n = 0;
    const send = (method: string, params: object = {}) => new Promise<Answer>((r) => { const id = ++n; wait.set(id, r);
      // a page that reloads in the middle never answers
      setTimeout(() => { if (wait.delete(id)) r({}); }, 20_000); ws.send(JSON.stringify({ id, method, params })); });
    ws.onmessage = (m) => {
      const d = JSON.parse(String(m.data)) as { id?: number; result?: object; error?: object; method?: string; params?: { type?: string; args?: { value?: unknown; description?: string }[]; exceptionDetails?: { exception?: { description?: string } } } };
      if (d.id) { wait.get(d.id)?.((d.result ?? d.error) as Answer); wait.delete(d.id); }
      if (d.method === "Page.javascriptDialogOpening") void send("Page.handleJavaScriptDialog", { accept: true });
      const text = d.method === "Runtime.exceptionThrown" ? `EXCEPTION ${d.params?.exceptionDetails?.exception?.description}` : d.method === "Runtime.consoleAPICalled" && /error|warning/.test(d.params?.type ?? "") ? d.params!.args!.map((a) => a.value ?? a.description).join(" ") : "";
      if (text && !seen.has(text) && seen.size < 12) { seen.add(text); console.log("   browser:", text.slice(0, 260)); }
    };
    const js = async (expression: string) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
    const shot = async (name: string) => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(r.data!, "base64")); };
    await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable");
    for (const c of cookie) { const i = c.indexOf("="); await send("Network.setCookie", { name: c.slice(0, i), value: c.slice(i + 1), url: base }); }
    return { js, shot, send, close };
  } catch (e) { await close(); throw e; }
}
