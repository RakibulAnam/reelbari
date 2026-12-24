/**
 * How a picture finds people. A script's "what is seen" often says more than its actions do: somebody is already
 * asleep in the bed with the guitar in his arms, two people are on their knees in the dark, a miser sits counting his
 * money. Nobody DOES these things in the script, so they are no actions; the scene opens with them. This reads them
 * from the words, sentence by sentence; acts.ts puts them on the stage. Pure.
 */
export type PicState = {
  who: string;
  /** where they are found: a piece of the place by its everyday name, or the floor */
  at?: "bed" | "chair" | "bench" | "table" | "tree" | "floor" | "door" | "tank" | "stairs";
  /** how: `up` = standing on top of it, `under` = below it */
  pose?: "sleep" | "lie" | "sit" | "kneel" | "stand" | "up" | "under" | "inside" | "climb";
  /** what is in their hand, in the script's words, and how it is held */
  hold?: string; grip?: "chest" | "front" | "mouth" | "ear";
  /** what the empty hands do */
  hands?: "head" | "ears" | "knees" | "search" | "count" | "nose" | "finger" | "eyes";
  /** well behind the others, small ("দূরে") */ far?: boolean; /** kneeling in front of this one */ before?: string; /** their face for as long as the picture lasts */ sad?: boolean;
  /** what they usually carry and have left behind this time ("লাঠি ছাড়াই") */ without?: string; /** on a mat spread on the ground */ mat?: boolean;
  /** a big thing they have come with (a boat) */ beside?: string; /** sits on without getting up: they were sitting before too */ still?: boolean;
  /** the wig is on their head */
  wig?: boolean; /** their wig is up in the air */ blown?: boolean;
  text: string;
};
export type PicPerson = { id: string; name: string; age?: string; gender?: string };

const BN = "\\u0980-\\u09ff";
const FLOOR = /মেঝে|মাটি|মাদুর|পাটি|ঘাসে|ধাপ|সিঁড়ি|সিঁড়ি|\b(?:floor|ground|mat|grass|steps?|sand|snow|deck|kerb|curb|pavement)\b|বালিতে/i;
const PLACE: [NonNullable<PicState["at"]>, RegExp][] = [["bed", /খাট|বিছানা|\bbed\b/i], ["bench", /বেঞ্চ|সিটে|\b(?:bench|seat)\b/i], ["chair", /চেয়ার|চেয়ার|টুল|সোফা|\b(?:chair|stool|sofa)\b/i], ["table", /টেবিল|\b(?:table|desk)\b/i], ["tree", /ডাল|\bbranch\b/i], ["floor", FLOOR], ["door", /দরজা|\bdoor/i]];
const ASLEEP = /ঘুমে|ঘুমন্ত|ঘুমাচ্ছে|ঘুমিয়ে|ঘুমিয়ে|নাক ডাক|\b(?:asleep|sleeping|sleeps)\b/i, LYING = /শুয়ে|শুয়ে|\blying\b/i;
const KNEEL = /হাঁটু গেড়ে|হাঁটু গেড়ে|হামাগুড়ি|হামাগুড়ি|\b(?:kneel\w*|on (?:his|her|their) knees|crawl\w*)\b/i;
const SIT = /(?:^|\s)বসা(?:\s|$)|বসে(?:\s|$|,)|বসেছ|বসে আছ|বসে পড়|বসে পড়|\b(?:sits?|sitting|seated)\b/i, STANDS_ON = /ওপর\s+দাঁড়ি|উপর\s+দাঁড়ি|ওপর\s+দাঁড়ি|উপর\s+দাঁড়ি|standing on (?:the|a) (?:table|bench|bed|chair)/i;
const HOLDS = /হাতে|জড়িয়ে|জড়িয়ে|চেপে|আঁকড়ে|আঁকড়ে|বগলে|মেলে ধর|উল্টে ধর|ধরে আছ|\b(?:holding|holds|clutch\w*|in (?:his|her) (?:hands?|arms)|hugging)\b/i;
const CLIMB = /(?:সিঁড়ি|সিঁড়ি)\S*\s+(?:\S+\s+)?(?:ভাঙছ|ভাঙে|বেয়ে|বেয়ে|উঠছ|দৌড়|দৌড়)|\b(?:climb\w*|run(?:s|ning)?) up the (?:stairs|steps)\b/i, RELAX = /আরাম কর|গা এলি|পা তুলে|\b(?:loung|relax|sprawl)\w*/i, PEEPS = /(?:ট্যাংক|ড্রাম|\btank\b)[^।]*মাথা (?:বের|উঁচ|দেখা)|head (?:is )?(?:sticking|poking|peeking) out of (?:the|a) .*tank/i, FINGER = /আঙুল\S*\s+(?:\S+\s+)?(?:আকাশে|ওপরে|উপরে|উঁচু)|আঙুল (?:তোলা|তুলে দাঁড়|তুলে দাঁড়)|finger (?:is )?(?:raised|up|in the air)|raised finger/i, SADLY = /মাথা নিচু|মন খারাপ|মুখ কালো|চোখে পানি|চোখে জল|কাঁদছ|\b(?:head (?:down|bowed|hung)|in tears|crying|sadly)\b/i, FARAWAY = /(?:^|\s)দূরে|\bin the distance\b|\bfar (?:off|away|behind)\b/i;
const BOTH = /বুকের কাছে|বুকে|জড়িয়ে|জড়িয়ে|আঁকড়ে|আঁকড়ে|\b(?:clutch\w*|hugging|to (?:his|her) chest)\b/i;

/** the names of the cast as they stand in a piece of text: where, whose, and whether something of theirs is meant ("মালেনার মাথায়") */
function namesIn(text: string, cast: readonly PicPerson[]): { at: number; id: string; own: boolean }[] {
  const out: { at: number; id: string; own: boolean }[] = [];
  for (const c of cast) for (const w of (c.name || c.id).split(/\s+/)) {
    if (w.length < 3) continue;
    for (const m of text.matchAll(new RegExp(`(?<![${BN}A-Za-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(ের|য়ের|য়ের|র|'s)?(?![${BN}]{4})`, "gi"))) if (!out.some((x) => x.id === c.id && Math.abs(x.at - m.index!) < 14)) out.push({ at: m.index!, id: c.id, own: !!m[1] });
  }
  // somebody the words only describe ("এক বৃদ্ধ"): the one person in the cast it can be
  const old = cast.filter((c) => c.age === "old"), m = text.match(/বৃদ্ধ(?:া)?|\bold (?:man|woman)\b/i);
  if (m && old.length === 1 && !out.some((x) => x.id === old[0].id)) out.push({ at: m.index!, id: old[0].id, own: /^(?:ের|র)/.test(text.slice(m.index! + m[0].length)) });
  return out.sort((a, b) => a.at - b.at);
}

/** What the picture finds people doing. `present`: who can be in it. */
export function readPicture(text: string, cast: readonly PicPerson[], present: readonly string[]): PicState[] {
  const here = cast.filter((c) => present.includes(c.id)), out: PicState[] = [];
  let last: string | undefined;
  const put = (who: string, s: Partial<PicState>, t: string) => { const had = out.find((x) => x.who === who); if (had) { for (const [k, v] of Object.entries(s)) if ((had as Record<string, unknown>)[k] === undefined) (had as Record<string, unknown>)[k] = v; had.text += ` ${t}`; } else out.push({ who, ...s, text: t }); };
  for (const sentence of text.split(/[।.!?]+/)) {
    let mine: string | undefined; const inSentence = namesIn(sentence, here);
    for (const part of sentence.split(/,\s*/)) {
      if (!part.trim()) continue;
      const names = namesIn(part, here), both = /দুজন|দুইজন|\bboth\b/i.test(sentence) && !inSentence.length;
      // the one who does it: named before the word for it, else after it, else whoever the sentence was about
      const of = (re: RegExp, owner = false): string[] => {
        const m = part.match(re); if (!m) return [];
        if (both) return here.slice(0, 2).map((c) => c.id);
        const l = names.filter((n) => owner || !n.own), before = l.filter((n) => n.at < m.index!).at(-1), after = l.find((n) => n.at > m.index!);
        const w = before?.id ?? after?.id ?? names.at(-1)?.id ?? mine ?? (inSentence.length ? inSentence[0].id : last) ?? (here.length === 1 ? here[0].id : undefined);
        return w ? [w] : [];
      };
      // where, by the last place word in front of the verb
      const whereAt = (re: RegExp) => { const i = part.search(re), head = part.slice(0, i < 0 ? undefined : i + 4); return PLACE.map(([id, r]) => ({ id, n: head.search(r) })).filter((x) => x.n >= 0 && !(x.id === "door" && re !== SIT)).sort((a, b) => b.n - a.n)[0]?.id; };
      const doubt = /পড়ে আছে|পড়ে আছে|রাখা|এলোমেলো/.test(part);
      if (PEEPS.test(part)) for (const w of of(/মাথা|head/i, true)) put(w, { pose: "inside", at: "tank" }, part);
      else if (CLIMB.test(part)) for (const w of of(CLIMB)) put(w, { pose: "climb", at: "stairs" }, part);
      else if (RELAX.test(part) && FLOOR.test(part)) for (const w of of(RELAX)) put(w, { pose: "lie", at: "floor", ...(/মাদুর|পাটি|\bmat\b/i.test(part) ? { mat: true } : {}) }, part);
      else if (ASLEEP.test(part)) for (const w of of(ASLEEP)) put(w, { pose: "sleep", at: whereAt(ASLEEP) ?? (PLACE[0][1].test(text) ? "bed" : undefined) }, part);
      else if (LYING.test(part) && !/উঠে বস/.test(sentence)) for (const w of of(LYING)) put(w, { pose: "lie", at: whereAt(LYING) ?? (/কাঁথা|লেপ|কম্বল|বালিশ|\b(?:quilt|blanket|pillow)\b/i.test(part) ? "bed" : undefined) }, part);
      else if (STANDS_ON.test(part)) for (const w of of(STANDS_ON)) put(w, { pose: "up", at: whereAt(STANDS_ON) ?? "table" }, part);
      else if (KNEEL.test(part)) for (const w of of(KNEEL)) put(w, /টেবিলের নিচে|under (?:the|a) table/i.test(part) ? { pose: "under", at: "table" } : { pose: "kneel", at: "floor", before: names.filter((n) => n.own && n.id !== w && /সামনে|in front of/i.test(part.slice(n.at))).at(-1)?.id }, part);
      else if (/টেবিলের নিচে|under (?:the|a) table/i.test(part) && /আবার|পিঠ|\bagain\b/i.test(part)) for (const w of of(/টেবিলের নিচে|under (?:the|a) table/i)) put(w, { pose: "under", at: "table" }, part);
      else if (SIT.test(part) && !/উঠে বস|ডেকে বস|খুলে বস(?!েছ)/.test(part)) for (const w of of(SIT)) { const at = whereAt(SIT); put(w, { pose: "sit", at: at === "table" ? "chair" : at }, part); }
      else if (/(?:চেয়ার|চেয়ার|টুল|বেঞ্চ|খাট) থেকে না উঠ/.test(part)) for (const w of of(/থেকে না উঠ/)) put(w, { pose: "sit", at: whereAt(/থেকে না উঠ/), still: true }, part);
      // "in the chair counting money", with no word for sitting: only for somebody the same words name
      else if (/(?:চেয়ারে|চেয়ারে|টুলে|সিটে|বেঞ্চে)(?=\s|$)/.test(part) && names.length && !doubt && !/দাঁড়ি|দাঁড়ি/.test(part)) for (const w of of(/চেয়ারে|চেয়ারে|টুলে|সিটে|বেঞ্চে/)) put(w, { pose: "sit", at: /বেঞ্চে/.test(part) ? "bench" : "chair" }, part);
      else if (/(?:এখনও|এখনো|still)\s+(?:\S+\s+)?(?:মেঝেতে|on the floor)/i.test(part)) for (const w of of(/মেঝেতে|on the floor/i)) put(w, { pose: "kneel", at: "floor" }, part);
      if (/হাঁটু জড়ি|হাঁটু জড়ি|hugging (?:his|her) knees/i.test(part)) for (const w of of(/হাঁটু|knees/i)) put(w, { hands: "knees", pose: "sit", at: "floor" }, part);
      if (HOLDS.test(part) && !/হাতে হাত|(?:তাঁর|তার) হাতের|\b(?:his|her) hand.s/.test(part)) for (const w of of(HOLDS, true)) put(w, { hold: part, ...(/মুখের কাছে|near (?:his|her) mouth/i.test(part) ? { grip: "mouth" as const } : BOTH.test(part) ? { grip: "chest" as const } : /মেলে ধর|উল্টে ধর|মুখের সামনে|spread|unfold/i.test(part) ? { grip: "front" as const } : {}) }, part);
      if (FARAWAY.test(part) && inSentence.some((n) => !n.own)) for (const w of names.some((n) => !n.own) ? of(/$/) : []) put(w, { far: true, ...(/গাছ|\btree\b/i.test(part) ? { at: "tree" as const } : {}) }, part);
      if (FINGER.test(part) && !/দিকে|\bat\b/i.test(part)) for (const w of of(FINGER, true)) put(w, { hands: "finger" }, part);
      if (SADLY.test(part)) for (const w of of(SADLY, true)) put(w, { sad: true }, part);
      if (/লাঠি ছাড়|লাঠি ছাড়|লাঠিটা\s+\S+\s+ঠেস|without (?:his|her) (?:stick|cane)/i.test(part)) for (const w of of(/লাঠি|stick|cane/i)) put(w, { without: "stick" }, part);
      if (/নৌকা\S*\s+নিয়ে|নৌকা\S*\s+নিয়ে|\bwith (?:a|the|his|her) boat/i.test(part)) for (const w of of(/নৌকা|boat/i)) put(w, { beside: "নৌকা boat" }, part);
      if (/কানে ফোন|ফোন কানে|phone (?:to|at) (?:his|her) ear/i.test(part)) for (const w of of(/কানে|ear/i, true)) put(w, { hold: "ফোন", grip: "ear" }, part);
      if (/(?:মোবাইল|ফোন)(?:টা|টি)?\s+(?:\S+\s+)?(?:টিপ|ঘাঁট|দেখছে|দেখছেন)|(?:tapping|scrolling|looking at) (?:on )?(?:his|her|a|the) (?:mobile|phone)/i.test(part)) for (const w of of(/মোবাইল|ফোন|mobile|phone/i, true)) put(w, { hold: "ফোন মোবাইল phone mobile", grip: "front" }, part);
      if (/মাইক মুখের কাছে|mic\w* (?:to|near) (?:his|her) mouth/i.test(part)) for (const w of of(/মাইক|mic/i)) put(w, { hold: part, grip: "mouth" }, part);
      if (/(?:হাতে|হাত দিয়ে|হাত দিয়ে)\s+(?:\S+\s+){0,3}মাথা\s+(?:ঢা|চে)|(?:cover\w*|hands over) (?:his|her) (?:bald )?head/i.test(part)) for (const w of of(/মাথা|head/i, true)) put(w, { hands: "head" }, part);
      if (/কানে আঙুল|fingers in (?:his|her) ears/i.test(part)) for (const w of of(/কানে আঙুল|ears/i, true)) put(w, { hands: "ears" }, part);
      if (/নাক চেপে|(?:holds?|pinch\w*) (?:his|her) nose/i.test(part)) for (const w of of(/নাক|nose/i)) put(w, { hands: "nose" }, part);
      if (/চোখ\s+মোছ|চোখ\s+মুছ|\bwip\w* (?:his|her) (?:eyes|tears)/i.test(part)) for (const w of of(/চোখ|eyes|tears/i)) put(w, { hands: "eyes" }, part);
      if (/হাতড়া|হাতড়া|\bgrop(?:es?|ing)\b/i.test(part) && KNEEL.test(part)) for (const w of of(/হাতড়া|হাতড়া|grop/i)) put(w, { hands: "search" }, part);
      if (/টাকা\s+(?:\S+\s+)?গুন|\bcount\w* (?:the |his |her )?(?:money|cash|notes)/i.test(part)) for (const w of of(/গুন|count/i)) put(w, { hands: "count", hold: "টাকা money" }, part);
      if (/মাথায় (?:\S+ )?(?:চুল|পরচুলা)|মাথায় (?:\S+ )?(?:চুল|পরচুলা)|\bwig (?:is )?(?:back )?on (?:his|her) head/i.test(part)) for (const w of of(/মাথায়|মাথায়|head/i, true)) put(w, { wig: true }, part);
      if (/পরচুলা\S*\s+(?:\S+\s+)?(?:উড়|উড়)|\bwig (?:is )?(?:flying|flies|in the air)/i.test(part)) { const w = namesIn(text, here).find((n) => /টাক|bald/i.test(text.slice(Math.max(0, n.at - 24), n.at + 24)))?.id; if (w) put(w, { blown: true }, part); }
      mine = names.filter((n) => !n.own).at(-1)?.id ?? mine;
    }
    last = mine ?? inSentence.filter((n) => !n.own).at(-1)?.id ?? last;
  }
  // the empty hands and the full ones are the same hands
  for (const s of out) if (s.hands && s.hands !== "count" && s.hold) delete s.hold;
  return out;
}

/** whose face the script asks to see from close by ("কাছ থেকে … মুখ") */
export function closeOn(text: string, cast: readonly PicPerson[]): string | undefined {
  const m = text.match(/(?:কাছ থেকে|ক্লোজ শট|\bclose.?up)[^।]*[।]?[^।]*/i); if (!m) return undefined;
  const l = namesIn(m[0], cast), at = m[0].search(/মুখ|\bface\b/i);
  return (at < 0 ? l[0] : l.filter((n) => n.at < at).at(-1) ?? l[0])?.id;
}
/** whose clothes get wet or dirty here ("চা … পড়ছে পরানের … পাঞ্জাবিতে") */
export function stainedIn(text: string, cast: readonly PicPerson[]): string | undefined {
  for (const s of text.split(/[।!?]+/)) {
    if (!/(?:^|\s)(?:চা|কফি|ঝোল|দুধ|কালি|রং|কাদা|tea|coffee|ink|paint|gravy)(?:য়ের|য়ের|র)?(?=[\s,])/i.test(s) || !/পড়|পড়|ঢাল|ছিট|দাগ|\b(?:spill|splash|stain)/i.test(s)) continue;
    const c = s.search(/পাঞ্জাবি|শার্ট|জামা|শাড়ি|শাড়ি|কাপড়|কাপড়|গেঞ্জি|\b(?:shirt|dress|clothes|saree|panjabi)\b/i), w = c < 0 ? undefined : namesIn(s, cast), who = w?.filter((n) => n.own && n.at < c).at(-1) ?? (/দাগ(?:ওয়ালা|ওয়ালা|মাখা)/.test(s) ? w?.find((n) => !n.own) : undefined);
    if (who) return who.id;
  }
  return undefined;
}
