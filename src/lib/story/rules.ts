import type { SceneTimeline } from "../../remotion/schema";
import { named, wordsOf } from "./sentences";
import type { Beat, Deed, Do, Feel, Is, Rec, Sentence } from "./types";

/**
 * The record without a model: poorer, never wrong. One list of roots per language and the names of the cast are all it reads; what no
 * root tells gives no deed, and the state goes on. This file and sentences.ts are the only two that look at the script's own words.
 */
const N = (s: string) => s.normalize("NFC");
const rx = (en: string, bn: string) => new RegExp(N(`\\b(?:${en})\\b|(?:${bn})`), "i");
const UNREAL = new RegExp(N("(?:\\b(?:could|would|might|nearly|almost|wanted to|refused to|did not|didn't|does not|doesn't|don't|do not|never|cannot|can't|won't|if only)\\b|পারত|পারতেন|প্রায়|চেয়েছিল)[^.!?।,;]*$"), "i"), BEHIND = new RegExp(N("^\\s*(?:[^\\s]+\\s+){0,1}(?:পারত|পারতেন|পারতো|না(?=[\\s।!?,]|$)|নি(?=[\\s।!?,]|$))"));
/** the sentence only thinks of it, or says it did not happen */
export function unreal(sentence: string, word: string): boolean {
  if (!word) return false; const s = N(sentence), i = s.toLowerCase().indexOf(N(word).toLowerCase()); if (i < 0) return UNREAL.test(N(word) + " "); if (UNREAL.test(N(word))) return true;
  const before = s.slice(0, i), after = s.slice(i + N(word).length).replace(/^[\p{L}\p{M}]+/u, ""); return UNREAL.test(before.slice(-40)) || BEHIND.test(after);
}
type Row = { re: RegExp; do: Do; end?: (d: { to?: string; with?: string; was: Is }) => Is | undefined; key?: true };
const at = (rel: Is["rel"], pose: Is["pose"] = "stand") => ({ to }: { to?: string }): Is => (to ? { pose, rel, of: to } : { pose });
const ROWS: Row[] = [
  { re: rx("(?:gets?|got|climbs?|steps?|jumps?) (?:off|down|out)|alights?|dismounts?", "থেকে নাম|নেমে (?:আস|এল|পড়|যা|গেল)"), do: "come", end: ({ to, was }) => ({ pose: "stand", ...(was.of ?? to ? { rel: "beside" as const, of: was.of ?? to } : {}) }) },
  { re: rx("crawl\\w*", "হামাগুড়ি"), do: "crawl", end: ({ to }) => (to ? { pose: "crawl", rel: "under", of: to } : { pose: "crawl" }) }, { re: rx("hang(?:s|ing)?|hung|dangl\\w+", "ঝুলে|ঝুলছ"), do: "hold", end: ({ to }) => ({ pose: "hang", ...(to ? { rel: "on" as const, of: to } : {}) }) },
  { re: rx("jump\\w*|leap\\w*|leapt", "লাফ"), do: "jump" }, { re: rx("climb\\w*", "বেয়ে|উঠে পড়"), do: "climb" }, { re: rx("slip(?:s|ped|ping)?", "পিছলে"), do: "slip" }, { re: rx("falls?|fell|trips?|tripped|stumbl\\w+", "পড়ে গেল|আছাড়"), do: "fall", end: () => ({ pose: "lie" }) },
  { re: rx("row(?:s|ed|ing)", "নৌকা বাই|নৌকা বেয়ে|দাঁড় টান"), do: "row", end: at("on", "ride") }, { re: rx("rid(?:e|es|ing)|rode", "চড়ে|চালিয়ে"), do: "ride", end: at("on", "ride") }, { re: rx("driv(?:e|es|ing)|drove", "চালা(?:চ্ছ|ন|য়|লেন|ল|তে)"), do: "drive", end: at("on", "ride") },
  { re: rx("chas\\w+|follow\\w*", "পিছু|ধাওয়া"), do: "follow", end: at("behind") }, { re: rx("runs?|ran|running|rush\\w*", "দৌড়|ছুট"), do: "run" }, { re: rx("leaves?|left|walks? away|goes away|disappears?", "চলে যা|চলে গেল|রওনা"), do: "leave", end: () => ({ pose: "gone" }) }, { re: rx("comes?|came|enters?|entered|arriv\\w+", "এলো|এল |আসে|আসেন|ঢুকল|ঢোকে"), do: "come", end: at("beside") }, { re: rx("walk\\w*|goes|went|steps?|stepped", "হাঁট|হেঁটে|গেল"), do: "go" },
  { re: rx("sits?|sat|sitting", "বসে|বসল|বসলেন"), do: "sit", end: at("on", "sit") }, { re: rx("kneels?|knelt|kneeling", "হাঁটু গেড়ে"), do: "kneel", end: at("beside", "kneel") }, { re: rx("lies|lying|lay down|sleeps?|slept", "শুয়ে|ঘুমি"), do: "lie", end: at("on", "lie") }, { re: rx("stands?|stood|standing", "দাঁড়ি|দাঁড়া"), do: "stand", end: ({ was }) => ({ pose: "stand", ...(was.of ? { rel: "beside" as const, of: was.of } : {}) }) }, { re: rx("hid(?:e|es|ing)?", "লুকি"), do: "hide", end: at("behind", "crouch") },
  { re: rx("gives?|gave|hands? (?:her|him|it|over)", "তুলে দে|তুলে দি|হাতে দি|দিলেন"), do: "give" }, { re: rx("pull\\w*", "টেনে|টানল"), do: "pull" }, { re: rx("push\\w*", "ঠেলে|ধাক্কা"), do: "push" }, { re: rx("lift\\w*", "তুলে"), do: "lift" }, { re: rx("catch\\w*|caught", "ধরে ফেল"), do: "catch" }, { re: rx("grab\\w*|takes?|took|picks?|picked", "নিল|নিয়ে"), do: "take" }, { re: rx("throw\\w*|threw", "ছুড়|ছুঁড়"), do: "throw" }, { re: rx("kick\\w*", "লাথি|কিক"), do: "kick" }, { re: rx("drop\\w*", "ফেলে"), do: "drop" },
  { re: rx("holds?|holding|held|carr(?:y|ies|ied|ying)", "হাতে (?:আছে|ধর|নিয়ে)|ধরে আছে|ধরে রেখেছে"), do: "hold" },
  { re: rx("open\\w*", "খুল"), do: "open" }, { re: rx("clos\\w+", "বন্ধ কর"), do: "close" }, { re: rx("bump\\w*|bang\\w*", "বাড়ি খে|ঠুকে"), do: "bump" }, { re: rx("wip(?:e|es|ed|ing)", "মুছ"), do: "wipe" }, { re: rx("wav(?:e|es|ed|ing)", "হাত নাড়"), do: "wave" }, { re: rx("point\\w*", "আঙুল|দেখিয়ে"), do: "point" }, { re: rx("search\\w*|look\\w* for", "খুঁজ"), do: "search" }, { re: rx("turn\\w*|spins?|spun", "ঘুরে"), do: "turn" }, { re: rx("dribbl\\w+", "ড্রিবল"), do: "dribble" }, { re: rx("hug\\w*|embrac\\w+", "জড়িয়ে"), do: "hug" },
  { re: rx("laugh\\w*", "হেসে|হাসল|হাসতে"), do: "laugh" }, { re: rx("cries|cried|crying|weeps?|wept", "কাঁদ|কেঁদে"), do: "cry" }, { re: rx("reads?|reading", "পড়ছ"), do: "read" }, { re: rx("writes?|wrote|writing", "লিখ"), do: "write" }, { re: rx("eats?|ate|eating", "খাচ্ছ|খেল "), do: "eat" }, { re: rx("drinks?|drank|drinking", "পান কর|চা খা"), do: "drink" }, { re: rx("cook\\w*", "রাঁধ|রান্না"), do: "cook" }, { re: rx("play\\w*", "খেলছ|খেলে"), do: "play" },
];
const PIECES: [RegExp, string][] = ([["sofa|couch", "সোফা", "sofa"], ["table", "টেবিল", "table"], ["bed", "খাট|বিছানা", "bed"], ["chair", "চেয়ার", "chair"], ["bench", "বেঞ্চ", "bench"], ["door", "দরজা", "door"], ["window", "জানালা", "window"], ["roof(?:top)?s?", "ছাদ", "roof"], ["tree", "গাছ", "tree"], ["boat", "নৌকা", "boat"], ["bicycle|bike", "(?<!মোটর)সাইকেল", "bicycle"], ["scooter", "স্কুটার", "scooter"], ["rickshaw", "রিকশা", "rickshaw"], ["bus", "বাস(?:ে|ের|টা)?(?=[\\s।,]|$)", "bus"], ["train", "ট্রেন", "train"], ["motor(?:bike|cycle)", "মোটরসাইকেল|মোটরবাইক", "motorbike"], ["cng", "সিএনজি", "cng"], ["car", "গাড়ি", "car"], ["chimney", "চিমনি", "chimney"], ["hoop|basket", "ঝুড়ি", "hoop"], ["wall", "দেয়াল", "wall"]] as const).map(([en, bn, id]) => [rx(en, bn), id]);
const CAR = /^(?:rickshaw|bicycle|scooter|car|boat|bus|train|cng|motorbike|van|truck|cart)$/;
const HE = rx("he|him|his", "$^"), SHE = rx("she|her|hers", "$^"), THEY = rx("they|all (?:of them|three|two)|together", "একসাথে|সবাই|তিনজন|দুজন|দু'জন|ওরা|তারা");
const WORLDS: [RegExp, Beat["world"]][] = [[rx("flood\\w*|broke its banks", "বান|বন্যা"), [{ what: "flood" }]], [rx("rain(?:s|ing|ed)?", "বৃষ্টি"), [{ what: "rain" }]], [rx("storm", "ঝড়"), [{ what: "storm" }]], [rx("fire|flames", "আগুন"), [{ what: "fire" }]], [rx("snow\\w*", "তুষার"), [{ what: "snow" }]], [rx("fog\\w*|mist", "কুয়াশা"), [{ what: "fog" }]]];
const STOPS = rx("(?:rain|storm|snow|wind)\\w* (?:has |had )?(?:stop\\w*|ends?|ended|is over)", "(?:বৃষ্টি|ঝড়) (?:থাম|থেমে|শেষ|ধরে এ)");
const HOURS: [RegExp, string][] = [[rx("night|midnight", "রাত"), "night"], [rx("dawn|sunrise", "ভোর"), "dawn"], [rx("evening|dusk|sunset", "সন্ধ্যা"), "evening"], [rx("afternoon", "বিকেল"), "afternoon"], [rx("morning|noon", "সকাল|দুপুর"), "day"]];

export function byRules(t: SceneTimeline, sentences: Sentence[]): Rec {
  const people = (t.characters ?? []).map((c) => ({ id: c.id, names: [c.name ?? "", c.id].flatMap((x) => wordsOf(x.replace(/[-_]/g, " "))).map((x) => N(x).toLowerCase()).filter((x) => x.length > 1), she: c.gender === "female" })), things: Rec["things"] = Object.fromEntries((t.things ?? []).filter((x) => !x.voice).map((x) => [x.id, "in place"]));
  const places: Rec["places"] = [], start: Rec["start"] = {}, st = new Map<string, Is>(), beats: Beat[] = []; let last: string[] = [], key = "";
  const IN = /home|house|room|office|shop|hospital|kitchen|bed|class|bank|gym|theat|restaurant|mosque|library|living/i;
  const who = (s: string): string[] => { const l = N(s).toLowerCase(), hit = people.map((p) => ({ id: p.id, k: Math.min(...p.names.map((n) => { const i = l.search(new RegExp(`(?<![\\p{L}\\p{M}])${n.replace(/[^\p{L}\p{M}\p{N}]/gu, ".")}`, "u")); return i < 0 ? Infinity : i; })) })).filter((x) => x.k < Infinity).sort((a, b) => a.k - b.k).map((x) => x.id); return hit; };
  /** what is told of a sentence, not said in it */
  const told = (s: Sentence) => N([s.says ? "" : s.text, s.seen ?? ""].filter(Boolean).join(" ")), OUT = rx("outside|outdoors|road|street|field|river|beach|sea|park|garden|village|roof\\w*", "রাস্তা|মাঠ|নদী|উঠান|বাইরে");
  for (const s of sentences) {
    const sc = t.scenes[s.scene], kind = sc?.place ? `${sc.place.kind}` : "", k = `${kind}|${sc?.place?.detail ?? ""}`;
    if (!places.length || kind && k !== key) { key = k; places.push({ id: `p${places.length + 1}`, what: `${sc?.place?.detail ?? ""} ${kind}`.trim() || told(s).slice(0, 160) || "a plain place", in: kind ? IN.test(kind) : /\bindoors?\b/i.test(told(s)) || IN.test(told(s)) && !OUT.test(told(s)), ...(sc?.place?.time ? { time: String(sc.place.time) } : {}), has: [] }); }
    const place = places[places.length - 1], deeds: Deed[] = [], world: NonNullable<Beat["world"]> = [], feel: Record<string, Feel> = {}, text = N(s.text), shown = told(s), hour = HOURS.find(([r]) => r.test(shown))?.[1];
    if (hour && !place.time) place.time = hour;
    if (s.says) {
      // what somebody says is not done now; the line itself is a deed
      const others = people.filter((p) => p.id !== s.says).map((p) => p.id), to = who(text).find((x) => x !== s.says) ?? last.find((x) => x !== s.says) ?? others[0]; deeds.push({ who: s.says, do: /!/.test(text) ? "shout" : "call", ...(to ? { to } : {}), word: wordsOf(text)[0] ?? "", end: st.get(s.says) ?? { pose: "stand" }, key: true }); last = [s.says, ...last.filter((x) => x !== s.says)];
    } for (const part of shown.split(/,|;|[.!?।]+(?=\s|$)|\band\b|\bthen\b|\bwhile\b|তারপর|আর /i)) {
      if (!part?.trim()) continue; const names = who(part), all = THEY.test(part) ? people.map((p) => p.id).filter((id) => st.has(id) || last.includes(id)) : [], he = HE.test(part.split(/\s+/).slice(0, 2).join(" ")) ? "m" : SHE.test(part.split(/\s+/).slice(0, 2).join(" ")) ? "f" : "";
      const doer = names[0] ?? (he ? [...last, ...people.map((p) => p.id)].find((id) => people.find((p) => p.id === id)!.she === (he === "f")) : undefined) ?? (s.seen && !/^\s*(?:is|are|then)?\s*\w+(?:s|ing)\b/.test(part) || s.seen && /^\s*[A-Z]/.test(part) ? undefined : last[0]); const row = ROWS.filter((r) => r.re.test(part)); if (!doer && !all.length) continue;
      const pieces = PIECES.filter(([r]) => r.test(part)).map(([, id]) => id), thing = Object.keys(things).find((id) => new RegExp(`\\b${id.replace(/[-_]/g, "[ -]")}`, "i").test(part) || wordsOf((t.things ?? []).find((x) => x.id === id)?.what ?? "").some((w) => w.length > 3 && part.toLowerCase().includes(w.toLowerCase())));
      for (const p of pieces) if (!place.has.includes(p)) place.has.push(p);
      const cars = pieces.filter((p) => CAR.test(p)), shared = !cars.length && row.some((x) => x.do === "sit") && !pieces.length ? [...st.values()].find((v) => v.of && CAR.test(v.of) && v.pose === "ride")?.of : undefined;
      for (const r of row[0]?.do === "come" && row[0] === ROWS[0] ? row.slice(0, 1) : row.filter((x) => x.do !== "hold" || x.end || thing).slice(0, 2)) { const m = r.re.exec(part)!, body = /^(?:give|pull|push|lift|catch|hug|follow|point|kick|call)$/.test(r.do), to = (body ? names[1] : undefined) ?? (/^(?:sit|ride|row|drive|come)$/.test(r.do) ? cars[0] ?? shared : undefined) ?? pieces[0]; for (const w of all.length ? all : [doer!]) { const was = st.get(w) ?? { pose: "stand" as const }, d: Deed = { who: w, do: r.do, ...(to && to !== w ? { to } : {}), ...(thing && /^(?:give|take|throw|drop|kick|lift|read|eat|drink|dribble|hold)$/.test(r.do) ? { with: thing } : {}), word: s.seen && !text.includes(m[0].trim()) ? wordsOf(text)[0] ?? "" : m[0].trim(), end: ((e) => (e.pose === "sit" && e.of && CAR.test(e.of) ? { ...e, pose: "ride" as const } : e))(r.end?.({ to, was }) ?? was), ...(deeds.length ? {} : { key: true as const }) }; deeds.push(d); if (r.do === "laugh" || r.do === "cry") feel[w] = r.do; if (d.end!.pose === "ride" && !st.has(w) && s === sentences[0]) start[w] = d.end!; st.set(w, d.end!); } }
      if (doer) last = [doer, ...last.filter((x) => x !== doer)];
    }
    if (STOPS.test(shown)) world.push({ what: "calm" }); else for (const [r, w] of WORLDS) if (r.test(shown)) world.push(...w!);
    beats.push({ s: s.n, place: place.id, ...(hour && place.time !== hour ? { time: hour } : {}), deeds, ...(Object.keys(feel).length ? { feel } : {}), ...(world.length ? { world } : {}) });
  }
  // whoever the script knows but no sentence names is there when the writer put them in a scene
  for (const p of people) if (!beats.some((b) => b.deeds.some((d) => d.who === p.id)) && t.scenes.some((s) => (s.present ?? s.cast?.map((c) => c.who) ?? []).includes(p.id))) start[p.id] = { pose: "stand" };
  void named; return { v: 1, by: "rules", sentences, places: places.length ? places : [{ id: "p1", what: "a plain place", in: false, has: [] }], cast: people.map((p) => ({ id: p.id, what: "" })), start, things, beats };
}
