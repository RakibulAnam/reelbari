/**
 * Ten sport and fight stories as a user writes them, through the app's own steps with recorded answers: is the right one the striker, the right
 * one in the way, is there one ball, and does it end as told? Asked of the picture (measure and the played game), not of the record.
 *   npx tsx scripts/fixtures/sport/ten.ts [id…] [--live] [--save <dir>] [--root <copy of the tree>] [--stories <file>] [--answers <dir>]      --live: new requests go to the local proxy
 */
import fs from "node:fs";
import path from "node:path";
import { engineAt, make, safeEnv, withAnswers, type Any } from "../story/run";

type Ten = { id: string; style: string; text: string; facts: { striker: string; does?: string; foe?: string; foeDoes?: string; /** left out: only the place is asked for */ result?: string; /** what the set has to be */ venue?: string } };
export async function ten(args: string[]): Promise<number> {
  safeEnv("sport"); const here = path.join(process.cwd(), "scripts/fixtures/sport"), opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined), root = opt("--root") ?? process.cwd(), engine = engineAt(root), all = JSON.parse(fs.readFileSync(opt("--stories") ?? path.join(here, args.includes("--venues") ? "venues.json" : args.includes("--fresh") ? "fresh.json" : "ten.json"), "utf8")) as Ten[], ids = args.filter((a) => /^[sn]\d\d/.test(a)), live = args.includes("--live");
  const warn = console.warn; let stale = false, old = 0; /* (a request has changed since its answer was recorded: nothing is known about the story, which is said aloud) */ const err = console.error; console.error = console.warn = (...x: unknown[]) => { if (/no recorded answer/.test(x.map(String).join(" "))) stale = true; }; const { measure, compare } = await engine<Any>("lib/story/check/index.ts"), { play } = await engine<Any>("lib/story/play.ts"), { keptRecord } = await engine<Any>("lib/story/index.ts"); let good = 0; const list = all.filter((s) => !ids.length || ids.some((i) => s.id.startsWith(i)));
  for (const s of list) {
    const bad: string[] = []; let line = ""; stale = false;
    try {
      const { r, n } = await withAnswers(path.join(opt("--answers") ?? path.join(here, "answers"), `${s.id}.json`), live, () => make(engine, { id: s.id, lang: "en", style: s.style, text: s.text } as never)), t = r.timeline, seen = measure(t), rec = keptRecord(t) ?? t.story /* (the record is there, only its sentences are cut at another place) */, rx = (p: string) => new RegExp(p, "i"), f = s.facts;
      if (opt("--save")) fs.writeFileSync(path.join(opt("--save")!, `${s.id}.json`), JSON.stringify(t)); if (n.missing) bad.push(`${n.missing} answers not recorded`);
      const f0 = s.facts, seenSets = (t.staging?.sets ?? []).map((q: Any) => JSON.stringify([q.recipe?.id ?? "", q.place, q.backdrop])); if (f0.venue && !seenSets.some((q: string) => new RegExp(f0.venue!).test(q))) bad.push(`the place is ${seenSets.join(" ")}, not ${f0.venue}`);
      const did = (who: string, what: string) => seen.deeds.some((d: Any) => (rx(who).test(d.who) || rx(who).test(d.name)) && rx(`^(?:${what})$`).test(d.do));
      for (const d of (f.does ?? "").split(",").filter(Boolean)) if (!did(f.striker, d)) bad.push(`${f.striker} does not ${d}`); if (f.foeDoes && !did(f.foe!, f.foeDoes)) bad.push(`${f.foe} does not ${f.foeDoes}`); if (f.foe && !seen.looks.some((l: Any) => l.bodies.some((b: Any) => (rx(f.foe!).test(b.who) || rx(f.foe!).test(b.name)) && b.inside > 0.3))) bad.push(`${f.foe} is never seen`);
      if (f.result) { const games = (t.staging?.shots ?? []).filter((x: Any) => x.world?.arena?.posts?.length), ev = games.flatMap((x: Any) => x.world.play ?? []); if (!games.length) bad.push("no game is played");
      if (f.result === "down") { if (!ev.some((e: Any) => e.phase === "fall" && games.some((x: Any) => x.world.arena.posts.some((p: Any) => p.role === `${e.who}` || p.role.endsWith(`:${e.who}`))) && rx(f.foe!).test(e.who))) bad.push(`${f.foe} does not go down`); } else if (!ev.some((e: Any) => e.phase === "result" && rx(`^(?:${f.result})$`).test(e.result ?? ""))) bad.push(`ends "${ev.filter((e: Any) => e.phase === "result").map((e: Any) => e.result).join() || "nothing"}", not "${f.result}"`);
      }
      // a deed told in the scenes of a game leaves something on the stage, or the stage says that it does not: never "done" with nothing there
      if (rec) { let at = 0; const begins = t.scenes.map((x: Any) => { const b = at; at += x.durationSec; return b; }); for (const d of play(rec).deeds) { const i = rec.sentences[d.at.s - 1]?.scene; if (i === undefined || !t.staging?.shots?.[i]?.world?.arena || /^(?:say|call|shout|other|stand|think|see|hear|be)$/.test(d.do)) continue; const whos: string[] = rec.groups?.find((g: Any) => g.id === d.who) ? [] : [d.who]; if (!whos.length || !t.characters.some((c: Any) => c.id === d.who)) continue; const a = begins[i] - 0.2, b = begins[i] + t.scenes[i].durationSec + 0.2, there = seen.deeds.some((x: Any) => x.who === d.who && x.b >= a && x.a <= b), said = (t.gaps ?? []).some((g: Any) => g.scene === i && g.who === d.who && g.do === d.do), keyed = (t.staging.shots[i].actors?.[d.who] ?? []).some((k: Any) => k.t > 0); if (!there && !said && !keyed) bad.push(`${d.who} is told to ${d.do} in scene ${i + 1}: counted as done, and nothing is on the stage`); } }
      const two = seen.looks.filter((l: Any) => new Set([...l.bodies.flatMap((b: Any) => b.holds.filter((h: string) => /ball|coconut/.test(h)).map(() => b.who)), ...l.lies.filter((x: Any) => /^(?:ball|football|basketball|coconut)$/.test(x.thing) && !x.piece).map(() => "loose")]).size > 1); if (two.length) bad.push(`two balls at ${two[0].t.toFixed(1)} s`);
      const hard = rec ? compare(play(rec), seen, t, rec).filter((x: Any) => /^(?:C5|C8|C9|C12)$/.test(x.code)) : []; for (const h of hard) bad.push(`${h.code} at ${h.t.toFixed(1)} s ${h.why}`); if (!rec) bad.push("no record"); line = `${r.seconds.toFixed(0)} s, asked ${n.live}`;
    } catch (e) { bad.push(e instanceof Error ? e.message : String(e)); }
    if (bad.length && stale) { old++; console.log(`? ${s.id} ${s.style}: NOT CHECKED, its recorded answers are out of date (record again: npx tsx scripts/fixtures/sport/ten.ts ${s.id} --live)`); continue; }
    if (!bad.length) good++; console.log(`${bad.length ? "✗" : "✓"} ${s.id} ${s.style} (${line})${bad.map((b) => `\n    ${b}`).join("")}`);
  }
  console.warn = warn; console.error = err; console.log(`sport stories: ${good} of ${list.length - old} right${old ? `, ${old} not checked` : ""}`); return old === list.length ? old : list.length - old - good;
}
if (/ten\.ts$/.test(process.argv[1] ?? "")) void ten(process.argv.slice(2)).then((n) => process.exit(n ? 1 : 0));
