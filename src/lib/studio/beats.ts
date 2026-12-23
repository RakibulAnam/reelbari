/**
 * The script's verbs, read in code: what each person in a shot DOES (walks somewhere, climbs onto or off a ride,
 * sits down or stands up, picks something up, pours, mends, chases, runs off, waves, cries…), each turned into the
 * blocking tools the stage already has: a spot change with walk, an act, a hold, a role motion (`do`).
 *
 * Used by the Director's repair (blocking.ts repairRun): when the Director wrote nothing for a scene (no AI answer,
 * the studio's time used up) the reel still performs the script; when it did write, a beat it left out (a person who
 * climbs down still seated, one who walks off still standing there) is put in. English and Bangla; every rule is
 * about words any script may use, never about one story.
 */

export type BeatKind = "climbOff" | "climbOn" | "sitDown" | "standUp" | "ride" | "walkTo" | "exit" | "chase" | "stop" | "pickUp" | "pour" | "fix" | "kneel" | "share" | "act";
export type Beat = {
  kind: BeatKind;
  who: string;
  /** when in the shot, 0..1 (the sentence's place in the shot's words) */
  at: number;
  /** actor keys in the Director's own shape (spot, walk, act, hold, do), for `who`; more keys for other people */
  keys: Record<string, unknown>[];
};
export type BeatWorld = {
  /** who is in the front row of this shot */
  present: string[];
  /** id -> the words the script may call them by (id, name, a Bangla name) */
  aliases: Record<string, string[]>;
  /** the set's pieces and the spots they offer */
  pieces: { id: string; what: string }[];
  spots: { name: string; kind: string }[];
  /** small things that can be held (ids) */
  things?: string[];
  /** creatures: they move (walk, run, sit, lie) but have no acts and hold nothing */
  alive?: Set<string>;
  /** where each person stands as the shot starts */
  at?: Map<string, string>;
};

const B = "[\\u0980-\\u09FF]";
const VEHICLE = /\b(?:rickshaws?|van|cng|auto|tempo|cars?|taxi|bus|buses|truck|boats?|bikes?|bicycles?|cycles?|scooters?|cart|tonga|carriage)\b|রিকশা|ভ্যান|গাড়ি|বাস|নৌকা|সাইকেল|অটো|সিএনজি/i;
/** the verbs, in the order they are tried in each sentence (the first that matches is that sentence's beat for its doer) */
const VERBS: { kind: BeatKind; re: RegExp; act?: string; motion?: string }[] = [
  { kind: "climbOff", re: /\b(?:climbs? (?:down|off|out)|clambers? (?:down|off|out)|gets? (?:off|out|down)|steps? (?:down|off|out)|jumps? (?:down|off|out)|hops? (?:down|off|out)|alights?|dismounts?)\b|নেমে|নামে(?!র)|নামল|নামলেন|নামেন/i },
  { kind: "climbOn", re: /\b(?:climbs? (?:in|into|onto|on|up)|clambers? (?:in|into|onto|on|up)|gets? (?:in|into|on|onto)|hops? (?:in|into|on|onto)|boards?|mounts?|takes? (?:a|her|his|their) seat)\b|উঠে বস|উঠে পড়|উঠল|উঠলেন|ওঠে|চড়ে|চড়ল/i },
  { kind: "sitDown", re: /\b(?:sits?(?: down)?|sat down|drops? onto|settles? (?:onto|into|on|in)|plops? down|lies? down|lay down)\b|বসে(?! থাক)|বসল|বসলেন|বসেন|শুয়ে/i },
  { kind: "standUp", re: /\b(?:stands? up|gets? up|rises?(?! into)|jumps? up|springs? up|leaps? up)\b|উঠে দাঁড়া|দাঁড়িয়ে (?:যায়|পড়|ওঠ)/i },
  { kind: "ride", re: /\b(?:pedals?|pedalling|pedaling|rides?|riding|cycles? (?:hard|on|through|down|along)|rows?(?! of)|rowing|drives?|driving|steers?)\b|প্যাডেল|চালায়|চালাচ্ছ|চালিয়ে|বৈঠা|দাঁড় টান/i },
  { kind: "chase", re: /\b(?:chases?|chased|chasing|runs? after|goes? after|shoos?|drives? (?:it|him|her|them) (?:away|off|out)|sweeps? (?:it|him|her|them|the \w+) (?:out|away|off)|pushes (?:it|him|her|them) (?:out|away))\b|তাড়া (?:করে|করল|দেয়|দিল)|তাড়িয়ে|ঝেঁটিয়ে/i, motion: "sweep" },
  { kind: "exit", re: /\b(?:leaves|walks? (?:away|off|out)|runs? (?:away|off|out)|hurries (?:away|off|out)|exits?|disappears?|goes? (?:away|out|home)|heads? (?:off|out|home))\b|চলে (?:যায়|গেল|যান|গেলেন)|বেরিয়ে (?:যায়|গেল)|দৌড়ে পালা|পালিয়ে/i },
  { kind: "walkTo", re: /\b(?:walks?|walked|walking|goes|went|heads?|hurries|rushes|runs?|ran|steps? (?:aside|forward|back|in|closer|up)|strides?|wades?|crosses|approaches|enters|comes? (?:over|up|closer|in|back)|moves? (?:to|toward|towards|closer))\b|হেঁটে|হাঁটে|হাঁটছ|এগিয়ে (?:আসে|যায়|এল|গেল)|ছুটে|দৌড়ে|দৌড়ায়|কাছে (?:আসে|যায়)|ঢোকে|ঢুকল|ঢুকে|ফিরে আসে/i },
  { kind: "stop", re: /\b(?:stops?|stopped|brakes?|braked|halts?|pulls? up|freezes)\b|থামে|থামল|থেমে|ব্রেক/i, act: "stop" },
  { kind: "pickUp", re: /\b(?:picks? (?:up|it up)|picked up|scoops? up|lifts?(?! off)|takes? (?:out|the)|grabs?|catches|collects?)\b|তুলে (?:নেয়|নিল|নেন|ধর)|কুড়িয়ে|হাতে (?:নেয়|নিল|তুলে)/i },
  { kind: "pour", re: /\b(?:pours?|poured|pouring|tips? (?:the|a) (?:jug|cup|bottle|kettle|vinegar|water))\b|ঢাল(?:ে|ছে|ল|েন|লেন)(?!\S*\s*(?:তুলে|ধর))/i, motion: "pour_high", act: "give" },
  { kind: "fix", re: /\b(?:fix(?:es|ed|ing)?|repairs?|repaired|mends?|mended|patches|tightens|hammers?)\b|সারায়|সারাল|মেরামত|ঠিক কর/i, motion: "hammer", act: "leanIn" },
  { kind: "kneel", re: /\b(?:kneels?|knelt|crouch(?:es)?|squats?|bends? (?:down|over)|leans? (?:over|down))\b|হাঁটু গেড়ে|ঝুঁকে|নিচু হয়ে/i, act: "leanIn" },
  { kind: "share", re: /\b(?:under (?:one|the same|a single|the|his|her|their) (?:big |black |red |small )?umbrella|shar(?:e|es|ed|ing) (?:the|his|her|an|one|their) umbrella|huddle\w* together)\b|এক ছাতার নিচে|একই ছাতা/i },
  // gestures: a body that changes on the word
  { kind: "act", re: /\b(?:waves?|waving)\b|হাত নাড়/i, act: "wave" },
  { kind: "act", re: /\b(?:points?|pointing)\b|আঙুল (?:দিয়ে|তুলে)|দেখায়/i, act: "point" },
  { kind: "act", re: /\b(?:cries|crying|sobs?|weeps?|in tears)\b|কাঁদ|কান্না/i, act: "cry" },
  { kind: "act", re: /\b(?:laughs?|laughing|giggles?|grins?)\b|হাস(?:ে|ছে|ল|তে)/i, act: "laugh" },
  { kind: "act", re: /\b(?:claps?|applauds?)\b|হাততালি/i, act: "clap" },
  { kind: "act", re: /\b(?:cheers?|celebrates?|jumps? for joy|punches the air)\b|উল্লাস/i, act: "cheer" },
  { kind: "act", re: /\b(?:hugs?|embraces?)\b|জড়িয়ে/i, act: "leanIn" },
  { kind: "act", re: /\b(?:grips?|grabs? (?:his|her) (?:wrist|hand|arm)|holds? (?:his|her) (?:wrist|hand|arm)|clasps?)\b|হাত (?:ধরে|চেপে)/i, act: "beg" },
  { kind: "act", re: /\b(?:hands (?:it|him|her|them|the|a|an|his|her|over)|gives?(?! (?:way|in|up))|offers?|holds? out|passes? (?:it|the|a|him|her)|pushes (?:\w+ )?into (?:his|her) hands?)\b|তুলে দেয়|এগিয়ে দেয়|দেয়|দিল|দিলেন/i, act: "give" },
  { kind: "act", re: /\b(?:puts? (?:it |the \w+ )?down|sets? (?:it |the \w+ )?down|places? (?:it|the))\b|রেখে|রাখে|রাখল|নামিয়ে রাখ/i, act: "leanIn" },
  { kind: "act", re: /\b(?:holds? up|raises?|lifts? up|shows?)\b|উঁচু করে|তুলে ধর/i, act: "holdUp" },
  { kind: "act", re: /\b(?:phones?|calls?|dials?|texts?|scrolls?)\b|ফোন/i, act: "phone" },
  { kind: "act", re: /\b(?:reads?|reading)\b/i, act: "read" },
  { kind: "act", re: /\b(?:sleeps?|asleep|dozes?|naps?)\b|ঘুম/i, act: "sleep" },
  { kind: "act", re: /\b(?:drinks?|sips?|eats?|munches)\b|চুমুক|খায়|খাচ্ছ/i, act: "drink" },
  { kind: "act", re: /\b(?:shrugs?)\b/i, act: "shrug" },
  { kind: "act", re: /\b(?:hides?|ducks?)\b|লুকা/i, act: "hide" },
  { kind: "act", re: /\b(?:startled|jumps? back|flinches|gasps?)\b|চমকে/i, act: "startled" },
  { kind: "act", re: /\b(?:thinks?|ponders?|wonders?)\b|ভাব(?:ে|ছে)/i, act: "think" },
  { kind: "act", re: /\b(?:begs?|pleads?)\b|অনুনয়/i, act: "beg" },
  { kind: "act", re: /\b(?:tiptoes?|sneaks?|creeps?)\b|পা টিপে/i, act: "tiptoe" },
  { kind: "act", re: /\b(?:frowns?|scolds?|glares?)\b|বকা|ধমক/i, act: "handsHips" },
];
/** words that keep somebody on their feet in a shot: no seat is given to them */
export const STANDS = /\b(?:stands?|standing|holds? (?:the|a|his|her) seat back|blocks?|refuses? to (?:sit|move)|neither gives way|walks?|runs?|chases?)\b|দাঁড়িয়ে|দাঁড়ায়|হাঁটে|দৌড়/i;
/** words that put somebody on a seat, a bed or a ride */
export const SITS = /\b(?:sits?(?! (?:empty|idle|unused|untouched|alone on|in the (?:morning|evening|sun|light)))|sitting|seated|sat|lies?|lying|lay|asleep|in bed|rides?|riding|pedals?|on the (?:bench|seat|rickshaw|boat|chair|sofa|bed|stool|mat))\b|বসে|বসা|বসল|শুয়ে|ঘুমি|চড়ে|প্যাডেল|চালা|রিকশায়|নৌকায়/i;
/** the drivers of a ride: whoever the script calls the puller, rower, driver gets the driver spot, never a passenger seat */
export const DRIVER_WORDS = /\b(?:puller|rickshaw[- ]?wala|rickshawala|driver|boatman|majhi|rower|cyclist|chauffeur)\b|চালক|রিকশাওয়ালা|রিকশাচালক|মাঝি|ড্রাইভার/i;

/**
 * What a shot shows, each note once. A section's picture comes back in brackets over every later line of it ("(Part 1: the
 * wave hits the street)"): the first shot plays it, and it is not played again. `told` holds what was read so far.
 */
export function noteOnce(shot: string, told: Set<string>): string {
  const key = (x: string) => x.normalize("NFC").replace(/[\s.।!?,;:]+/g, " ").trim().toLowerCase(), m = /^\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*/.exec(shot);
  const rest = (m ? shot.slice(m[0].length) : shot).trim(), head = m ? m[1].replace(/^[^:।.]{1,40}:\s*/, "").trim() : "";
  const had = !head || [...told].some((t) => t.includes(key(head)) || (key(head).length > 24 && key(head).includes(t) && t.length > 24));
  for (const x of [head, rest]) if (key(x)) told.add(key(x));
  return [had ? "" : head, rest].filter(Boolean).join(" ");
}
/** the shot's own words: a section's heading in brackets ("(The Ride: rickshaw splashing…)") belongs to another beat */
export const ownWords = (text: string) => text.replace(/^\s*\([^)]*\)\s*/, "").trim();
const sentences = (t: string) => (t.match(/[^.!?।]+[.!?।]*/g) ?? [t]).map((s) => s.trim()).filter(Boolean);
const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** where in `s` any of the words is first named (Infinity when none is) */
export function mention(s: string, words: string[]): number {
  let best = Infinity;
  for (const w of words) {
    if (!w || w.length < 2) continue;
    const re = /[ঀ-৿]/.test(w) ? new RegExp(`(?<!${B})${escape(w)}`) : new RegExp(`\\b${escape(w)}(?:'s|’s|s)?\\b`, "i");
    const i = s.search(re);
    if (i >= 0 && i < best) best = i;
  }
  return best;
}
const PLURAL = /\b(?:both|together|the two|two (?:small |little |tiny )?\w+|they|the pair|the kids|the children|the friends)\b|দুজন|দুজনে|একসাথে|ওরা|তারা/i;
const PRONOUN = /\b(?:he|she|they|it|him|her|his)\b|সে|তিনি|ও(?=\s)|তারা/i;

/** The beats of one shot, in order: who does what, and the blocking keys that show it. */
export function beatsFromWords(text: string, w: BeatWorld): Beat[] {
  const own = ownWords(text ?? "");
  if (!own || !w.present.length) return [];
  const list = sentences(own);
  const out: Beat[] = [];
  const lead = w.present[0];
  let last = lead;
  const vehicle = w.pieces.find((p) => VEHICLE.test(`${p.id} ${p.what}`));
  const spotOf = (piece: string, ...ends: string[]) => { for (const e of ends) { const s = w.spots.find((x) => x.name === `${piece}.${e}` || (e === "sit" && x.name.startsWith(`${piece}.`) && x.kind === "sit")); if (s) return s.name; } return undefined; };
  const pieceIn = (s: string) => {
    const t = s.toLowerCase();
    // a piece is named by its id or by its own head noun ("a tin shelter at the edge of the field" is a shelter, not a field)
    const head = (what: string) => (what.toLowerCase().split(/,| with | of | at | on | in | by | near | under | beside /)[0].trim().split(/\s+/).pop() ?? "");
    return w.pieces.map((p) => ({ p, at: Math.min(...[p.id, head(p.what)].filter((x) => x.length > 2).map((x) => { const i = t.indexOf(x.toLowerCase()); return i < 0 ? Infinity : i; })) })).filter((x) => Number.isFinite(x.at)).sort((a, b) => a.at - b.at)[0]?.p;
  };
  const thingIn = (s: string) => (w.things ?? []).find((x) => mention(s, [x, x.replace(/[-_]+/g, " ")]) < Infinity);
  const where = new Map(w.at ?? []);
  // a free floor spot beside somebody: the side nearest them that nobody holds
  const beside = (other: string | undefined, me: string) => {
    const taken = new Set([...where].filter(([k]) => k !== me).map(([, v]) => v));
    const o = other ? where.get(other) : undefined;
    const order = o === "left" ? ["center", "right"] : o === "right" ? ["center", "left"] : o === "center" ? ["left", "right"] : ["center", "left", "right"];
    return order.find((x) => !taken.has(x)) ?? order[0];
  };
  list.forEach((s, si) => {
    const at0 = Math.min(0.8, 0.08 + (si / Math.max(1, list.length)) * 0.75);
    // the doer: the first person of the shot the sentence names, else a pronoun's (the last named), else the lead
    const named0 = w.present.map((id) => ({ id, i: mention(s, [id, id.replace(/[-_]+/g, " "), ...(w.aliases[id] ?? [])]) })).filter((x) => x.i < Infinity).sort((a, b) => a.i - b.i);
    // a name after "to", "at", "with"… is the verb's object, never its subject ("hands the umbrella to Maya and Leo,
    // then walks off": Maya and Leo do not walk off); so is the second of "to Maya and Leo"
    const OBJ = /\b(?:to|at|with|from|for|over|beside|towards?|into|onto|behind|of|by|after|past|around)\s+(?:the\s+)?$/i;
    const named = named0.filter((x, k) => !OBJ.test(s.slice(0, x.i)) && !(k > 0 && OBJ.test(s.slice(0, named0[k - 1].i)) && /^[\s,]*(?:and|&)\s*$/i.test(s.slice(named0[k - 1].i, x.i).replace(/^[^\s,]+/, ""))));
    // the doer's own clause: the verbs after another person's name belong to that person ("Rafiq brakes; Dadi climbs down")
    const done = new Map<string, number>();
    // the verbs in the order the sentence says them; overlapping matches (a "walks away" is an exit, not a walk too) once
    const hits = VERBS.map((v) => ({ v, m: s.match(v.re) })).filter((x): x is { v: (typeof VERBS)[number]; m: RegExpMatchArray } => !!x.m && x.m.index !== undefined)
      .sort((a, b) => a.m.index! - b.m.index! || VERBS.indexOf(a.v) - VERBS.indexOf(b.v))
      .filter((x, i, l) => !l.slice(0, i).some((y) => x.m.index! < y.m.index! + y.m[0].length && y.m.index! < x.m.index! + x.m[0].length));
    for (const { v, m } of hits) {
      const before = named.filter((x) => x.i <= m.index!);
      // "the two of them walk", "both kids", "they": everybody in the front row does it
      const plural = !before.length && PLURAL.test(s.slice(0, m.index));
      // a sentence that names nobody and says no "he", "she" or "they" is about the rain, the street, the rickshaw
      if (!named.length && !PRONOUN.test(s) && !plural) continue;
      // …and a verb whose own subject is a thing ("the window seat sits empty", "the volcano stands", "the rain stops")
      const from = before.length ? before[before.length - 1].i : 0;
      const lead_in = s.slice(from, m.index).replace(/^\S+/, before.length ? "" : "$&");
      // the people named only after the verb are its objects ("Miss Rumana hands the umbrella to Maya"): not theirs
      if (!before.length && !plural && (named.length || named0.length) && !PRONOUN.test(s.slice(0, m.index)) && !/[\u0980-\u09FF]/.test(s)) continue;
      if (!plural && /\b(?:the|a|an|its|this|that)\s+[\w'’-]+(?:\s+[\w'’-]+)?\s*$/i.test(lead_in) && !PRONOUN.test(lead_in)) continue;
      const who0 = before.length ? before[before.length - 1].id : plural ? w.present[0] : named.length && !PRONOUN.test(s.slice(0, m.index)) ? named[0].id : last;
      // "Rafi and Leo kneel", "মিতু আর মা হাঁটে": both do it
      const pair = plural ? w.present.slice(1, 2) : before.length >= 2 && /^[\s,]*(?:and|&|ও|আর|এবং)[\s,]*$/i.test(s.slice(before[before.length - 2].i, before[before.length - 1].i).replace(/^[^\s,]+/, "")) ? [before[before.length - 2].id] : [];
      // one share covers both people under it
      for (const who of v.kind === "share" ? [who0] : [...pair, who0]) {
      if (!who || (done.get(who) ?? 0) >= 2 || !w.present.includes(who)) continue;
      const at = Math.min(0.85, at0 + (done.get(who) ?? 0) * 0.16);
      const other = named.find((x) => x.id !== who)?.id ?? w.present.find((x) => x !== who);
      const creature = !!w.alive?.has(who);
      const keys: Record<string, unknown>[] = [];
      const push = (k: Record<string, unknown>) => keys.push({ who, at, ...k });
      const piece = pieceIn(s);
      switch (v.kind) {
        case "climbOff": {
          const from = vehicle ?? piece;
          const spot = (from && spotOf(from.id, "front")) ?? beside(other, who);
          push({ spot, walk: true });
          break;
        }
        case "climbOn": case "sitDown": {
          const on = (v.kind === "climbOn" ? vehicle ?? piece : piece ?? vehicle);
          const drives = DRIVER_WORDS.test(`${who} ${(w.aliases[who] ?? []).join(" ")}`);
          const spot = on ? (drives ? spotOf(on.id, "driver") : undefined) ?? spotOf(on.id, "seat", "sit", /\blie|lies|lay|শুয়ে/i.test(s) ? "lie" : "sit") : undefined;
          if (spot) push({ spot, walk: true });
          break;
        }
        case "standUp": {
          const cur = where.get(who) ?? "";
          const p = cur.split(".")[0];
          if (cur.includes(".")) push({ spot: spotOf(p, "front") ?? beside(other, who), walk: true });
          else if (!creature) push({ act: "startled" });
          break;
        }
        case "ride": {
          const drives = DRIVER_WORDS.test(`${who} ${(w.aliases[who] ?? []).join(" ")}`) || /\b(?:pedals?|rows?|drives?|steers?)\b|প্যাডেল|চালা|বৈঠা/i.test(m[0]);
          const ride = vehicle ?? piece;
          const spot = ride ? (drives ? spotOf(ride.id, "driver") : undefined) ?? spotOf(ride.id, "seat", "sit") : undefined;
          push({ ...(spot ? { spot } : {}), ...(drives && !creature ? { do: /row|বৈঠা|দাঁড়/i.test(m[0]) ? "row" : "pedal" } : {}) });
          break;
        }
        case "chase": {
          push({ spot: beside(other, who), walk: true, ...(creature ? {} : { act: "run" }) });
          if (other) keys.push({ who: other, at: Math.min(0.9, at + 0.1), spot: "offRight", walk: true, ...(w.alive?.has(other) ? {} : { act: "run" }) });
          break;
        }
        case "exit": push({ spot: /\bleft\b|বাঁ/i.test(s) ? "offLeft" : "offRight", walk: true, ...(/\brun|ran|hurr|rush|দৌড়|ছুট|পাল/i.test(m[0]) && !creature ? { act: "run" } : {}) }); break;
        case "walkTo": {
          const to = piece && piece.id !== vehicle?.id ? spotOf(piece.id, "front") : undefined;
          const spot = to ?? beside(other, who);
          if (spot === where.get(who)) break;
          push({ spot, walk: true, ...(/\b(?:runs?|ran|rush|hurr)|দৌড়|ছুটে/i.test(m[0]) && !creature ? { act: "run" } : {}) });
          break;
        }
        case "pickUp": {
          const th = thingIn(s);
          if (creature) break;
          push({ act: "leanIn" });
          if (th) keys.push({ who, at: Math.min(0.9, at + 0.12), hold: th, act: "holdUp" });
          break;
        }
        case "share": {
          // both under one umbrella: side by side, the holder in the middle
          const th = (w.things ?? []).find((x) => /umbrella|ছাতা/i.test(x));
          // the one the words have holding or tilting it holds it ("Leo tilts the umbrella over Maya")
          const hm = own.match(/\b(?:holds?|holding|tilts?|tilting|carries|raises?|opens?)\b[^.!?।]{0,20}umbrella|ছাতা (?:ধর|হেল)/i);
          const holder = hm?.index !== undefined ? w.present.map((id) => ({ id, i: own.slice(0, hm.index).lastIndexOf(own.slice(0, hm.index).match(new RegExp(`\\b${escape(id)}\\b`, "i"))?.[0] ?? "\u0000") })).filter((x) => x.i >= 0).sort((a, b) => b.i - a.i)[0]?.id ?? who : who;
          const mate = holder === who ? other : who;
          keys.push({ who: holder, at, spot: "center", walk: true, ...(th ? { hold: th } : {}) });
          if (mate) keys.push({ who: mate, at: Math.min(0.9, at + 0.04), spot: "left", walk: true });
          break;
        }
        default: {
          if (creature) break;
          push({ act: v.act ?? "point", ...(v.motion ? { do: v.motion } : {}) });
          // mending or pouring at a piece the sentence names: at the piece
          if ((v.kind === "fix" || v.kind === "pour") && piece && !where.get(who)?.startsWith(`${piece.id}.`)) { const f = spotOf(piece.id, "front"); if (f) keys.unshift({ who, at: Math.max(0, at - 0.06), spot: f, walk: true }); }
        }
      }
      if (!keys.length) continue;
      for (const k of keys) if (typeof k.spot === "string") where.set(String(k.who), k.spot);
      out.push({ kind: v.kind, who, at, keys });
      // at most two beats per person per sentence ("gets down and picks up the kitten"), a beat apart
      done.set(who, (done.get(who) ?? 0) + 1);
      last = who;
      }
    }
    // a thing handed TO somebody in the shot ends up in their hand, whoever handed it
    const given = s.match(/\b(?:hands?|gives?|passes?|pushes)\s+(?:the |his |her |a |an |their )?([\w-]+(?:\s[\w-]+)?)\s+(?:to|into (?:the hands of)?)\s+/i);
    if (given?.index !== undefined) {
      const th = (w.things ?? []).find((x) => mention(given[1], [x, x.replace(/[-_]+/g, " ")]) < Infinity);
      const to = named0.find((x) => x.i >= given.index! + given[0].length - 1)?.id;
      if (th && to && !w.alive?.has(to) && !out.some((b) => b.keys.some((k) => k.who === to && k.hold === th))) out.push({ kind: "pickUp", who: to, at: Math.min(0.85, at0 + 0.1), keys: [{ who: to, at: Math.min(0.85, at0 + 0.1), hold: th, act: "holdUp" }] });
    }
    if (named.length) last = named[named.length - 1].id === last ? last : named[0].id;
  });
  return out;
}

/** True when the shot's own words put somebody on a seat, a bed or a ride. */
export const sitsIn = (text: string) => SITS.test(ownWords(text ?? ""));
/** True when the shot's own words get somebody off a ride or a seat. */
export const alightsIn = (text: string) => VERBS[0].re.test(ownWords(text ?? ""));
export const FALL_WORDS = /\b(?:falls?|fell|falling|trips?|tripped|slips?|slipped|tumbles?|collapses?|faints?|topples?)\b|পড়ে (?:যায়|গেল|গেলেন)|আছাড়|উল্টে পড়|হোঁচট/i;
