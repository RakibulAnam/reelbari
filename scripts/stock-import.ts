/**
 * Puts ready scripts into the stock (the table script_stock, supabase/migrations/20261223000000_script_stock.sql):
 *   npx tsx --conditions=react-server scripts/stock-import.ts <file or folder> …            checks only, writes nothing
 *   npx tsx --conditions=react-server scripts/stock-import.ts <file or folder> … --write    also stores the good ones
 * Every script passes the same rules as docs/script-stock/check.ts (src/lib/stock/format.ts); the others are listed with
 * the reason. An id that is already stored gets the new text and keeps its count of reels. --write needs
 * NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment, and says which project it writes to.
 */
import fs from "node:fs";
import path from "node:path";
import { readStock } from "../src/lib/stock/format";

const main = async () => {
  const args = process.argv.slice(2), write = args.includes("--write"), from = args.filter((a) => !a.startsWith("--"));
  if (!from.length) { console.error("Name at least one file or folder of scripts."); process.exit(1); }
  const files = from.flatMap((f) => (fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter((n) => /\.(jsonl?|txt|md)$/i.test(n)).sort().map((n) => path.join(f, n)) : [f]));
  const { good, bad } = readStock(files.map((f) => fs.readFileSync(f, "utf8")));
  for (const b of bad) console.log(`${b.id}  ${b.why.join("; ")}`);
  console.log(`${good.length} good (${good.filter((s) => s.seconds === 30).length} of 30 s, ${good.filter((s) => s.seconds === 70).length} of 70 s), ${bad.length} left out`);
  if (!write) { console.log("Checked only. Add --write to store the good ones."); return; }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set: nothing was stored."); process.exit(1); }
  console.log(`Writing to ${new URL(url).host}`);
  const { createClient } = await import("@supabase/supabase-js");
  const db = createClient(url, key, { auth: { persistSession: false } });
  // reels_made and active are not in the row, so an update leaves them as they are
  for (let i = 0; i < good.length; i += 100) {
    const { error } = await db.from("script_stock").upsert(good.slice(i, i + 100).map((s) => ({ id: s.id, seconds: s.seconds, genres: s.genres, script: s })), { onConflict: "id" });
    if (error) { console.error(`Stopped at script ${i + 1}: ${error.message}`); process.exit(1); }
  }
  console.log(`${good.length} scripts stored.`);
};
void main();
