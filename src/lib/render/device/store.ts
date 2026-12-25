/**
 * What this device has already made of a reel, kept in the browser's own database (IndexedDB) so a reload, a crash or
 * a closed page goes on where it stopped. Everything is dropped after a day, like the copy on our server. Where the
 * browser refuses to store (private windows, a full disk) it all works from memory, only without the going on.
 */
const DB = "reelbari-device", STORE = "parts", KEEP_MS = 24 * 3600_000;
type Row = { key: string; blob: Blob; at: number };
const memory = new Map<string, Row>();
let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  return (opening ??= new Promise((done) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "key" }); };
      r.onsuccess = () => done(r.result);
      r.onerror = r.onblocked = () => done(null);
    } catch { done(null); }
  }));
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const db = await open();
  if (!db) return undefined;
  return new Promise((done) => {
    try {
      const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE));
      t.oncomplete = () => done(r.result);
      t.onerror = t.onabort = () => done(undefined);
    } catch { done(undefined); }
  });
}

/** Whether what is put here is still there after a reload. Asked by writing something and reading it back: a private window that refuses says so nowhere else. */
export async function lasting(): Promise<boolean> {
  const key = "probe/lasting"; await run("readwrite", (s) => s.put({ key, blob: new Blob(["1"]), at: Date.now() }));
  const row = (await run("readonly", (s) => s.get(key))) as Row | undefined; void run("readwrite", (s) => s.delete(key)); return row?.blob.size === 1;
}
/** Asks the browser not to throw the pieces away when the disk is full. A refusal is no fault: they are only a little less safe. */
export const persist = (): void => { try { void navigator.storage?.persist?.().catch(() => undefined); } catch { /* an old browser */ } };

export async function put(key: string, blob: Blob): Promise<void> {
  const row = { key, blob, at: Date.now() };
  // stored and readable again, or kept in memory (a full disk fails the write)
  await run("readwrite", (s) => s.put(row));
  if (!(await get(key))) memory.set(key, row);
}
export async function get(key: string): Promise<Blob | null> {
  const row = memory.get(key) ?? ((await run("readonly", (s) => s.get(key))) as Row | undefined);
  return row && Date.now() - row.at < KEEP_MS && row.blob.size > 0 ? row.blob : null;
}
async function drop(which: (r: { key: string; at: number }) => boolean): Promise<void> {
  for (const [k, r] of memory) if (which(r)) memory.delete(k);
  const db = await open();
  if (!db) return;
  await new Promise<void>((done) => {
    try {
      const t = db.transaction(STORE, "readwrite"), c = t.objectStore(STORE).openCursor();
      c.onsuccess = () => { const cur = c.result; if (!cur) return; if (which(cur.value as Row)) cur.delete(); cur.continue(); };
      t.oncomplete = t.onerror = t.onabort = () => done();
    } catch { done(); }
  });
}
/** Removes a reel's pieces (they are in the finished file), or with `all` everything this device has of it. */
export const clear = (id: string, all = false) => drop((r) => r.key.startsWith(`${id}/`) && (all || !r.key.endsWith("/reel")));
/** Removes whatever is over a day old, whichever reel it belongs to. */
export const sweep = () => drop((r) => Date.now() - r.at >= KEEP_MS);
