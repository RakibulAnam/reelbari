import type { SceneTimeline } from "../../remotion/schema";
import { namesMachine } from "../../remotion/prop/machines";
import { namesBeast } from "../../remotion/recipe/species";
import type { Sentence } from "./types";

/**
 * The user's own words, cut into numbered sentences. Nothing here changes a word: a sentence only knows which scene says it and
 * which of that scene's words are its own. What the script says and nobody reads aloud (a direction, a scene heading) is a
 * `picture`: the film shows it. A turn somebody speaks is one sentence, however many stops it has.
 */
const N = (s: string) => s.normalize("NFC");
const HEAD = new RegExp(N("^(?:#+\\s*)?(?:SCENE|দৃশ্য|সিন)\\s*[\\d০-৯]*\\s*[:：.\\-–]?\\s*(.*)$"), "i"), LINE = /^\**((?:Mrs\.|Mr\.|Dr\.|Ms\.)?[^:：.!?।"“]{1,28}?)\**\s*[:：]\**\s*(.+)$/, TELLER = new RegExp(N("^(?:narrator|narration|voice ?-?over|v\\.?o\\.?|বর্ণনাকারী|বর্ণনা|কথক)$"), "i");
const LATIN: Record<string, string> = Object.fromEntries("ক খ গ ঘ ঙ চ ছ জ ঝ ট ঠ ড ঢ ণ ত থ দ ধ ন প ফ ব ভ ম য র ল শ ষ স হ ং ৎ".split(" ").map((c, i) => [c, "k k g g n s s j j t t d d n t t d d n p p b b m j r l s s s h n t".split(" ")[i]]));
/** a name by its consonants, in whichever letters it is written: "গুল্টু" and "gultu" are the same person */
export const soundOf = (name: string): string => (/[\u0980-\u09ff]/.test(name) ? [...name.normalize("NFD")].map((c) => LATIN[c] ?? "").join("") : name.toLowerCase().replace(/ph/g, "p").replace(/bh|v|w(?=[aeiou])/g, "b").replace(/ch|c(?=[eih])/g, "s").replace(/([kgtdsj])h/g, "$1").replace(/z/g, "j").replace(/[cq]/g, "k").replace(/f/g, "p").replace(/[^bdghjklmnprst]/g, "")).replace(/(.)\1+/g, "$1");
export const wordsOf = (s: string): string[] => N(s).split(/\s+/).filter(Boolean);
const bare = (w: string) => N(w).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
/** at every full stop; "Mrs.", "3.5", "a.m." and "J. K." are none */
export function stops(text: string): string[] {
  return (N(text).replace(/\b(Mrs|Mr|Dr|Ms|St|Prof|vs|etc(?=\.,))\./g, "$1\u0001").replace(/\b([apAP])\.\s?[mM]\.(?=\s+\p{Ll}|,|;)/gu, "$1\u0001m\u0001").replace(/\b([ap])\.(?=m\b)/gi, "$1\u0001").replace(/\b\p{Lu}(?:\.\s?\p{Lu})+\.(?=\s\p{Lu})/gu, (m) => m.replace(/\./g, "\u0001")).match(/(?:[^।.!?]|\.(?=\d))+[।.!?…]*["”’)]*|[।.!?]+/g) ?? []).map((x) => x.replace(/\u0001/g, ".").trim()).filter((x) => /[\p{L}\p{N}]/u.test(x));
}
/** Text typed without stops is one sentence of fifty words to `stops`, and whoever has to say what happens in it says two things. It is cut into clauses: in Bangla behind the verb that ends one, in English before the next one's subject. Only a long stretch without any stop or comma is cut; no word changes. */
const ENDS = new RegExp(N("(?:লো|[িেইা]ছে|তেছে|তাছে|চ্ছে|ছিল|ছেন|লেন|লাম|ছি|ছস|ছো|বেন?)$|^(?:দিল|নিল|গেল|এল|হল|উঠল|বসল|পড়ল|বলল|করল|আইল|কইল|নাই|নেই|আছে|দেয়|নেয়|খায়|যায়|পায়|চায়|দ্?যা?খে|দেখে|টানে|হাসে|কান্দে|কাঁদে|দৌড়|শেষ|শ্যাষ)$")), TAIL = new RegExp(N("^(?:না|নাই|নি|নাকি|গা|রে|তো|যে|আছে|ছিল|দিল[োো]?|দিছে|গেছে|গেল[োো]?|রইল[োো]?|রাখল[োো]?|ফেলল[োো]?|আছেন?)$"));
const LINKS = /^(?:and|but|or|so|then|that|when|if|because|as|while|till|until|where|what|which|who|whom|than|how|why|whether|after|before|since|though|although|to|of|in|on|at|by|for|from|with|into|onto|over|under|behind|beside|past|through|across|around|near|off|up|down|out|like|about|towards?|against|between|is|are|was|were|be|not|no|the|a|an|his|her|their|my|your|our|its|this|these|those|gives?|gave|takes?|took|sees?|saw|tells?|told|asks?|asked|says?|said|makes?|made|lets?|puts?|and)$/i, WHO = /^(?:he|she|they|we|i|it|everyone|everybody|nobody|someone|somebody)$/i, DET = /^(?:the|a|an|his|her|their|my|our|one|two|three|four|five|six|seven|eight|nine|ten|twenty|all|some|many|another)$/i, VERB = /^(?:is|are|was|were|has|had|can|could|will|would|did|does|\p{Ll}{2,}(?:s|ed)|came|went|ran|sat|stood|fell|took|got|put|saw|said|told|gave|made|threw|held|found|left|began|broke|woke|kept|came|let|lost|met|rang|shook|slept|spoke|stole|swam|wore|wrote)$/iu, CUE = /^(?:then|suddenly|meanwhile|finally|later|next|but|so)$/i;
export function clauses(text: string): string[] {
  const w = text.trim().split(/\s+/); if (w.length < 11 || /[,;:।.!?—–](?=\s+\S)/u.test(text)) return [text]; const bangla = /[\u0980-\u09ff]/.test(text), cuts: number[] = []; let from = 0;
  for (let i = 1; i < w.length; i++) {
    if (i - from < 3 || w.length - i < 3) continue; const x = bare(w[i]), y = bare(w[i - 1]);
    const here = bangla ? (ENDS.test(y) || TAIL.test(y) && ENDS.test(bare(w[i - 2]))) && !TAIL.test(x) : i - from >= 4 && (CUE.test(x) && !LINKS.test(y) || (WHO.test(x) || DET.test(x) && [1, 2, 3].some((k) => VERB.test(bare(w[i + k] ?? "")) && k > 0 && ![...Array(k).keys()].some((j) => j > 0 && LINKS.test(bare(w[i + j] ?? ""))))) && (!LINKS.test(y) || WHO.test(x) && /^(?:out|up|down|off)$/.test(y)));
    const and = !bangla && x === "and" && i - from >= 4 && (WHO.test(bare(w[i + 1] ?? "")) || DET.test(bare(w[i + 1] ?? "")) && [2, 3].some((k) => VERB.test(bare(w[i + k] ?? ""))));
    if (here || and) { cuts.push(i); from = i; }
  }
  return [0, ...cuts].map((c, k) => w.slice(c, cuts[k] ?? w.length).join(" "));
}
/** what is told, sentence by sentence and in run-on text clause by clause */
const tells = (text: string): string[] => stops(text).flatMap(clauses);
type Unit = { text: string; label?: string; picture?: true; /** a line of a play with no name before it: told or only shown, the reel says which */ open?: true };
/** the script as it was typed: who says what, and what is only to be seen */
export function unitsOf(source: string): Unit[] {
  const out: Unit[] = [], play = source.split("\n").some((l) => LINE.test(l.trim())), /* (typed almost without stops: what is told goes on behind a spoken line, with nothing between them) */ loose = wordsOf(source).length > 12 * stops(source.replace(/\n/g, "। ")).length;
  for (const raw of source.split("\n")) {
    const l = raw.trim(); if (!l) continue;
    const h = HEAD.exec(l); if (h && /^(?:#|scene|সিন|দৃশ্য)/i.test(N(l))) { out.push(...stops(h[1]).map((text) => ({ text, picture: true as const }))); continue; }
    if (/^[([].*[)\]]$/.test(l)) { out.push(...stops(l.slice(1, -1)).map((text) => ({ text, picture: true as const }))); continue; }
    const m = LINE.exec(l);
    if (!m) { out.push(...tells(l).map((text): Unit => ({ text, ...(play ? { open: true } : {}) }))); continue; }
    // a direction inside a line ("(crying) Help!") is not read aloud
    const said = m[2].replace(/\s*[([][^)\]]{1,60}[)\]]\s*/g, " ").trim(), label = m[1].trim(); if (!said) continue;
    if (TELLER.test(N(label))) out.push(...tells(said).map((text) => ({ text }))); else out.push(...(loose ? tells(said) : [said]).map((text) => ({ text, label })));
  }
  return out;
}
/** the longest run of equal words of a and b in order, as pairs of places */
function pairs(a: string[], b: string[]): Map<number, number> {
  const W = b.length + 1, L = new Uint16Array((a.length + 1) * W), out = new Map<number, number>();
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i * W + j] = a[i] && a[i] === b[j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length;) if (a[i] && a[i] === b[j]) { out.set(i, j); i++; j++; } else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++;
  return out;
}
/** who says a scene's line, when nobody tells it */
export function speakerOf(t: SceneTimeline, n: number): string | undefined { const s = t.scenes[n]; return s?.speaker && s.narrated !== true && [...(t.characters ?? []), ...(t.things ?? [])].some((c) => c.id === s.speaker) ? s.speaker : undefined; }
export function sentencesOf(t: SceneTimeline, source?: string): Sentence[] {
  const said = t.scenes.map((s) => wordsOf(s.voiceover ?? "")), flat = said.flatMap((w, scene) => w.map((x, k) => ({ w: bare(x), scene, k })));
  const speaker = (n: number) => speakerOf(t, n);
  const units = source?.trim() ? unitsOf(source) : [], a = units.flatMap((u, n) => (u.picture ? [] : wordsOf(u.text).map((w) => ({ w: bare(w), n })))), hit = pairs(a.map((x) => x.w), flat.map((x) => x.w));
  const real = flat.filter((x) => x.w).length;
  // in a script with names before the lines, what has none is a direction, unless the reel reads it aloud
  units.forEach((u, i) => { if (!u.open) return; const l = a.flatMap((x, k) => (x.n === i && x.w ? [hit.has(k)] : [])); if (l.filter(Boolean).length < 0.6 * l.length) { u.picture = true; a.forEach((x, k) => { if (x.n === i) hit.delete(k); }); } });
  if (units.length && real && hit.size >= 0.7 * real) {
    let at = 0; const out: Sentence[] = [];
    units.forEach((u, i) => {
      const mine = u.picture ? [] : a.map((x, k) => (x.n === i ? hit.get(k) : undefined)).filter((k): k is number => k !== undefined).map((k) => flat[k]), n = out.length + 1;
      // a line the reel left out: nobody hears it, so nothing is shown for it either
      if (!u.picture && !mine.length) { if (wordsOf(u.text).length > 2 && !u.label) out.push({ n, text: u.text, picture: true, scene: at, from: -1, to: -1 }); return; }
      if (u.picture) { out.push({ n, text: u.text, picture: true, scene: at, from: -1, to: -1 }); return; }
      // (one sentence read over two scenes belongs to the one with most of it)
      // (a clause the draft cut in two has its words in both; half a sentence of three words and more is one of its own)
      const runs = mine.reduce<(typeof mine)[]>((l, m) => { const q = l[l.length - 1]; if (q && q[0].scene === m.scene) q.push(m); else l.push([m]); return l; }, []); if (!u.label && runs.length > 1 && runs.every((q) => q.length > 2)) { for (const q of runs) { at = q[0].scene; out.push({ n: out.length + 1, text: wordsOf(t.scenes[at].voiceover).slice(q[0].k, q[q.length - 1].k + 1).join(" "), scene: at, from: q[0].k, to: q[q.length - 1].k }); } return; }
      const count = new Map<number, number>(); for (const m of mine) count.set(m.scene, (count.get(m.scene) ?? 0) + 1);
      const scene = [...count].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0], ks = mine.filter((m) => m.scene === scene).map((m) => m.k); at = scene;
      const who = u.label ? speaker(scene) ?? named(t, u.label) : undefined;
      out.push({ n, text: u.text, ...(who ? { says: who } : {}), scene, from: Math.min(...ks), to: Math.max(...ks) });
    });
    // no word of a scene belongs to nobody: between two sentences the first one goes on
    for (const s of out) if (s.from >= 0) { const next = out.find((q) => q.n > s.n && q.scene === s.scene && q.from >= 0), first = !out.some((q) => q.n < s.n && q.scene === s.scene && q.from >= 0); if (first) s.from = 0; s.to = next ? Math.max(s.from, next.from - 1) : said[s.scene].length - 1; }
    // …and a scene nobody has a sentence for is told by its own words
    t.scenes.forEach((_, i) => { if (said[i].length && !out.some((s) => s.scene === i && s.from >= 0)) { const after = out.findIndex((s) => s.scene > i); out.splice(after < 0 ? out.length : after, 0, ...own(t, i, said[i], speaker(i))); } });
    return out.map((s, k) => ({ ...s, n: k + 1 }));
  }
  const out: Sentence[] = [];
  t.scenes.forEach((s, i) => {
    if (said[i].length) {
      // (no script was pasted: what happens stands in the scene's shot text, and over a spoken line nowhere else)
      const mine = own(t, i, said[i], speaker(i)), shot = (s.shot ?? "").trim(), words = wordsOf(shot).map(bare).filter((w) => w.length > 3), heard = new Set(said[i].map(bare)); if (mine.length && words.length > 1 && words.filter((w) => heard.has(w)).length < 0.6 * words.length) mine[0] = { ...mine[0], seen: shot.slice(0, 400) };
      out.push(...mine); return;
    }
    // a silent scene tells what its neighbours do not
    const text = (s.shot ?? "").trim(), near = new Set([t.scenes[i - 1], t.scenes[i + 1]].flatMap((q) => wordsOf(`${q?.voiceover ?? ""} ${q?.shot ?? ""}`)).map(bare).filter((w) => w.length > 3)), mine = wordsOf(text).map(bare).filter((w) => w.length > 3);
    if (mine.length && mine.filter((w) => near.has(w)).length < 0.5 * mine.length) out.push(...stops(text).slice(0, 3).map((x): Sentence => ({ n: 0, text: x, picture: true, scene: i, from: -1, to: -1 })));
  });
  return out.map((s, k) => ({ ...s, n: k + 1 }));
}
/** a scene's own words as sentences */
export function own(t: SceneTimeline, scene: number, words: string[], says?: string): Sentence[] {
  if (says) return [{ n: 0, text: t.scenes[scene].voiceover, says, scene, from: 0, to: words.length - 1 }];
  let k = 0; return tells(t.scenes[scene].voiceover).map((text) => { const n = wordsOf(text).length, from = Math.min(k, words.length - 1); k += n; return { n: 0, text, scene, from, to: Math.min(words.length - 1, k - 1) }; });
}
/** the person a label in the script names */
export function named(t: SceneTimeline, label: string): string | undefined {
  const l = N(label).toLowerCase(), w = wordsOf(l).map(bare).filter((x) => x.length > 1);
  return [...(t.characters ?? []).map((c) => ({ id: c.id, name: c.name ?? "" })), ...(t.things ?? []).map((x) => ({ id: x.id, name: x.what ?? "" }))].map((c) => ({ id: c.id, k: wordsOf(`${c.id.replace(/[-_]/g, " ")} ${c.name}`).map(bare).filter((x) => w.includes(x)).length })).filter((x) => x.k).sort((x, y) => y.k - x.k)[0]?.id;
}

const HER = /\b(?:wom[ae]n|girls?|mothers?|mom|mum|mama's girl|grandm\w*|granny|aunt\w*|sisters?|daughters?|wife|lady|ladies|bride|queen|princess|nurse|widow|waitress|actress|niece|female|ma|amma|apa|apu|bhabi|khala|dadi|nani|chachi|fupu|bua|didi|begum|bibi)\b|(?:মা|মেয়ে|বোন|আপা|আপু|ভাবি|ভাবী|খালা|দাদি|নানি|চাচি|ফুপু|বুয়া|দিদি|বেগম|বিবি|বউ|বুড়ি|মহিলা)(?![\p{L}\p{M}])/iu;
const HIS = /\b(?:m[ae]n|boys?|fathers?|dad|grandf\w*|grandpa|uncle|brothers?|sons?|husband|king|prince|male|baba|abba|bhai|vai|bhaiya|chacha|kaka|dada|nana|mia|sahib)\b|(?:বাবা|আব্বা|ছেলে|ভাই|চাচা|কাকা|দাদা|নানা|মিয়া|লোক|বুড়ো)(?![\p{L}\p{M}])/iu;
const HER_NAME = /^(?:mina|rina|mim|tia|tara|sita|rita|lina|nina|mita|sumi|rumi|shila|jorina|rohima|rahima|fatema|ayesha|aisha|amina|salma|nadia|sadia|maya|moyna|priya|priti|lucy|lucia|anna?|emma|ella|ellen|lena|zoe|kate|mary|martha|sara|sarah|ruth|lin|kit|nora|rosa|julia|laura|olivia|sophia|mia|lily|alice|jane|eva|meena|মিনা|রিনা|মিম|টিয়া|তারা|সীতা|রীতা|লিনা|মিতা|সুমি|শিলা|জরিনা|রহিমা|ফাতেমা|আয়েশা|আমিনা|সালমা|নাদিয়া|সাদিয়া|মায়া|ময়না|প্রিয়া|প্রীতি)$/iu;
const HIS_NAME = new RegExp(N("^(?:rafi|rafiq|rahim|karim|kamal|jamal|jasim|selim|salim|sumon|raju|rana|babu|tutul|hasan|hassan|hussain|hossain|arif|asif|imran|omar|ali|ahmed|mahmud|mamun|tanvir|tariq|sohel|rubel|shakib|nasir|bashir|harun|kashem|abdul|mohammad|farhan|noah|leo|liam|ben|jack|james|john|tom|tim|sam|max|david|daniel|paul|peter|mark|marco|luca|lucas|henry|george|oliver|victor|frank|adam|ethan|eli|jacob|ryan|kevin|bob|bill|mike|michael|robert|রাফি|রফিক|রহিম|করিম|কামাল|জামাল|জসিম|সেলিম|সুমন|রাজু|রানা|বাবু|হাসান|আরিফ|আসিফ|ওমর|আলী|মামুন|সোহেল|রুবেল|তানভীর|কাশেম|হারুন)$"), "i");
/** Man or woman, and how old: read from what somebody is called, then from "she" and "he" behind the name, then from the name. Undefined: nothing says it. */
export function sexAge(who: { id: string; name?: string; what?: string }, sentences: readonly Sentence[]): { gender?: "male" | "female"; age?: "child" | "young" | "adult" | "old" } {
  const said = `${who.id.replace(/-/g, " ")} ${who.name ?? ""} ${who.what ?? ""}`, name = (who.name || who.id).trim().split(/\s+/)[0], age = /\b(?:about|aged?|around|only) (?:[2-9]|1[0-2])\b(?!\d)|\b(?:[2-9]|1[0-2])[- ]years?[- ]old\b/i.test(said) ? "child" as const : /\b(?:child|kid|baby|toddler|little|small|schoolgirl|schoolboy|girl|boy|son|daughter)\b|বাচ্চা|শিশু|মেয়ে|ছেলে/i.test(said) ? "child" as const : /\b(?:old|elderly|aged|grand\w+|granny|dadi|nani|dada|nana)\b|বুড়|দাদি|নানি|দাদা|নানা/i.test(said) ? "old" as const : /\b(?:young|teen\w*|student)\b/i.test(said) ? "young" as const : undefined;
  const role = HER.test(said) ? "female" as const : HIS.test(said) ? "male" as const : undefined; let gender = role ?? (HER_NAME.test(name) ? "female" as const : HIS_NAME.test(name) ? "male" as const : undefined);
  if (!role) { const at = sentences.findIndex((s) => wordsOf(s.text).some((w) => bare(w).toLowerCase() === name.toLowerCase())), text = at < 0 ? "" : sentences.slice(at, at + 2).map((s) => s.text).join(" "), i = text.toLowerCase().indexOf(name.toLowerCase()), m = /\b(she|her|hers|he|his|him)\b/i.exec(text.slice(Math.max(0, i))); if (m) gender = /^(?:she|hers?)$/i.test(m[1]) ? "female" : "male"; }
  return { ...(gender ? { gender } : {}), ...(age ? { age } : {}) };
}

/** the part of a body a sentence names, both languages, the finest word first; hands are what does it and count last */
const PART_SAID: [RegExp, string][] = ([["fore-?heads?|\\bbrow\\b|(?:his|her|their|my|your|own) temples?\\b|কপাল", "forehead"], ["\\blips?\\b|mouth|teeth|tooth|tongue|ঠোঁট|মুখে|দাঁত|জিভ|জিব", "mouth"], ["\\bnos(?:e|trils?)\\b|নাক", "nose"], ["\\bears?\\b|\\bকান", "ear"], ["\\beyes?\\b|চোখ", "eyes"], ["\\bcheeks?\\b|গাল(?!ি)", "cheek"], ["\\bchins?\\b|\\bjaw|\\bbeard|থুতনি|চিবুক|দাড়ি", "chin"], ["\\bnecks?\\b|throat|ঘাড়|গলা", "neck"], ["\\bhair\\b|\\bbraid|চুল|বেণী", "hair"], ["shoulders?|কাঁধ", "shoulder"], ["\\bchests?\\b|\\bheart\\b|বুক", "chest"], ["\\bbelly|stomach|\\bwaist|পেট|কোমর", "belly"], ["\\blaps?\\b|\\bthighs?|কোল|উরু", "lap"], ["\\bknees?\\b|হাঁটু", "knee"], ["\\bcal(?:f|ves)\\b|\\bshins?\\b", "knee"], ["\\bankles?\\b|\\bfeet\\b|\\bfoot\\b|\\btoes?\\b|\\bheels?\\b|গোড়ালি|পায়ে", "foot"], ["\\belbows?|\\bsleeves?|\\bwrists?|কনুই|কব্জি|আস্তিন", "sleeve"], ["\\bfaces?\\b|মুখ", "face"], ["\\bheads?\\b|মাথা", "head"]] as const).map(([r, v]) => [new RegExp(r.normalize("NFC"), "i"), v]);
/** how big a sentence calls a thing: the word stands up to two words before its name */
/** somebody looks, leans or peeps over something: they are behind it */
/** something is in somebody's hand, says the sentence, and nobody does anything */
export const inHandSaid = (text: string): boolean => /\b(?:in|inside) (?:his|her|their|its|my|one|the other) (?:[a-z]+ )?(?:hands?|arms|lap|fist)\b|\b(?:holding|clutching|carrying)\b|(?:হাতে|কোলে|মুঠোয়|মুঠোয়)(?=[\s,।!?]|$)/i.test(text.normalize("NFC"));
export const overSaid = (text: string): boolean => /\b(?:peek|peep|look|lean|peer|glanc|star|gaz|watch)\w*\b.*\bover\b|(?:ওপর|উপর) দিয়ে/i.test(text.normalize("NFC"));
export const sizeSaid = (texts: readonly string[], id: string): "large" | "small" | undefined => { const n = id.split("-").pop()!.toLowerCase().replace(/s$/, ""); if (n.length < 3) return undefined; const r = new RegExp(`\\b(large|big|huge|giant|enormous|great|heavy|massive|tiny|small|little)\\s+(?:[\\w-]+\\s+){0,2}?${n.replace(/[^a-z]/g, "")}(?:s|es)?\\b`, "i"); for (const t of texts) { const m = r.exec(t); if (m) return /^(?:tiny|small|little)$/i.test(m[1]) ? "small" : "large"; } /* ("it was taller than the lighthouse", of what the sentence before it names) */ const own = new RegExp(`\\b${n.replace(/[^a-z]/g, "")}(?:s|es)?\\b`, "i"); return texts.some((t, i) => /\b(?:taller|higher|bigger|larger) than (?:a |the |any |their |his |her )?(?:light ?house|house|roofs?|trees?|buildings?|ship|hill|mountain|tower|temple|bus|elephant)\b/i.test(t) && (own.test(t.split(/\bthan\b/i)[0]) || /^\s*it\b/i.test(t) && own.test(texts[i - 1] ?? ""))) ? "large" : undefined; };
/** what is written on a thing, by the words of the script: "a bowl with a name on it: Lucky", "a sign that says CLOSED", "দরজায় লেখা: বন্ধ" */
export const labelSaid = (texts: readonly string[], id: string): string | undefined => { const n = id.split("-").pop()!.toLowerCase(); if (n.length < 3) return undefined; const own = new RegExp(`(?<![a-z])${n.replace(/[^a-z]/g, "") || "-"}(?:s|es)?(?![a-z])`, "i"); for (const t of texts) { if (!own.test(t)) continue; const m = /\b(?:names?|words?|labels?|letters?|title) (?:\w+ ){0,3}?(?:on|across) (?:it|them|its \w+|the \w+)\s*[:,]?\s*["“']?([A-Z][\w'’!-]*(?: [A-Z][\w'’!-]*){0,2})/.exec(t) ?? /\b(?:names?|words?) ["“']?([A-Z][\w'’!-]*)["”']? (?:\w+ ){0,2}?(?:on|across) (?:it|its)\b/.exec(t) ?? /\b(?:that|which) (?:says?|said|reads?)[:,]?\s*["“']?([A-Z][\w'’!-]*(?: [A-Z][\w'’!-]*){0,2})/.exec(t); if (m) return m[1].replace(/['’.]+$/, "").slice(0, 14); } return undefined; };
/** the sentence brings a thing nobody saw before: "that night there was a bowl on the floor", "one morning a letter lay on the mat" */
export const comesToLight = (text: string): boolean => /\b(?:(?:that|the next|the following|next|one|by) (?:night|evening|morning|day|noon|afternoon|dawn|week)|later|then|suddenly|when (?:he|she|they) (?:came|got|woke|returned))\b.*\b(?:there (?:was|were|is|are|stood|lay|sat|hung)|lay|stood|appeared|was waiting)\b.*\b(?:an?|two|three)\b|(?:রাতে|সকালে|পরদিন|হঠাৎ|তারপর).*(?:ছিল|আছে|পড়ে|রাখা)/iu.test(text.normalize("NFC"));
export const partSaid = (text: string): string | undefined => PART_SAID.find(([r]) => r.test(text.normalize("NFC")))?.[1];
/** a sentence names this animal or machine: by its name or its kind, in English or Bangla */
export const saysName = (text: string, id: string, what = ""): boolean => { const plain = id.replace(/-/g, " ").replace(/\d+$/, "").trim(); return plain.toLowerCase().split(" ").some((q) => q.length > 2 && new RegExp(`(?<![\\p{L}\\p{M}])${q}(?:s|es)?(?![\\p{L}\\p{M}])`, "iu").test(text)) || [plain, what].some((q) => !!q && (namesBeast(q, text) || namesMachine(q, text))); };
/** "it", "the animal": it speaks of whichever of them was spoken of last */
export const saysIt = (text: string): boolean => /(?<![\p{L}\p{M}])(?:it|its|itself|they|them|their|the (?:animal|beast|creature|bird|machine|vehicle)s?|সে|সেটা|সেটি|ওটা|এটা|এটি|ওটি|তাকে|ওকে|তার|ওর|তারা|তাদের|ওরা|ওদের|জন্তু(?:টা|টি)?|প্রাণী(?:টা|টি)?|পশু(?:টা|টি)?|পাখি(?:টা|টি)?|গাড়ি(?:টা|টি)?)(?![\p{L}\p{M}])/iu.test(text.normalize("NFC"));

/** is this thing (our English id) among the script's words? A script in another alphabet cannot say: yes */
/** the train, the bus the sentence calls moving: it goes on while whatever else happens in it */
export const underWay = (text: string): boolean => /\b(?:moving|speeding|racing|rushing|rolling|passing) (?:\w+ )?(?:train|bus|truck|lorry|car|van|tram|taxi|boat|ferry|rickshaw|carriage|cart|vehicle|ship|launch)\b/i.test(text) || /(?:চলন্ত|ছুটন্ত|চলতি)\s/.test(text.normalize("NFC"));
export function textHas(text: string, id: string): boolean { if (!/[a-z]{3}/i.test(text) || /[^\x00-\u024f\u2000-\u206f]/.test(text.replace(/[\p{P}\p{S}\s]/gu, ""))) return true; const w = id.split("-").pop()!.replace(/(?:es|s)$/, ""); return w.length > 1 && new RegExp(`\\b${w.replace(/[^a-z0-9]/g, "")}`, "i").test(text); }
/** what an English sentence says of a deed: its verb and what stands behind it, up to the next deed or the next stop. "" in any other language */
export function phraseAt(text: string, word: string, others: readonly string[] = []): string {
  if (!text || !/^[\x00-\u024f\u2000-\u206f]*$/.test(text)) return ""; const l = text.toLowerCase().split(/\s+/).filter(Boolean), plain = (x: string) => x.replace(/[^a-z0-9'-]/g, ""), w0 = plain(word.toLowerCase().split(/\s+/)[0] ?? ""), k = l.findIndex((x) => plain(x) === w0); if (!w0 || k < 0) return ""; const rest = new Set(others.map((x) => plain(x.toLowerCase().split(/\s+/)[0] ?? "")).filter((x) => x && x !== w0)), out: string[] = [];
  for (const x of l.slice(k, k + 12)) { if (out.length && (rest.has(plain(x)) || /^(?:and|but|while|then|when|as|so)$/.test(plain(x)))) break; out.push(plain(x)); if (/[,.;:!?\u2014]$/.test(x) && !/^(?:mrs|mr|dr|ms|st|prof)\.$/.test(x)) break; } while (out.length > 1 && /^(?:a|an|the|to|of|with|his|her|their|its|my|for|by|from|and|at|on|in|into|onto|under|over)$/.test(out[out.length - 1])) out.pop(); return out.filter(Boolean).join(" ");
}
/** it speaks to its viewer: it explains or advises */
const READER = /\b(?:you|your|yours|yourself|we|our|us|i|my|me|let's)\b|আপনি|আপনার|আপনাকে|তুমি|তোমার|তোমাকে|তোমরা|তুই|আমরা|আমাদের|আমি|আমার|আমাকে/i;
export const toViewer = (text: string): boolean => READER.test(text);

/** the script tells of an animal by the name of its kind ("a crow", কাক); "Robin" with a capital is somebody's name */
export const animalSaid = (text: string, id: string): boolean => { const w = id.replace(/-?\d+$/, "").split("-").pop()!; return namesBeast(w, text) && (/[\u0980-\u09ff]/.test(text) || new RegExp(`(?<![\\p{L}])${w}(?:s|es)?(?![\\p{L}])`, "u").test(text) || !new RegExp(`(?<![\\p{L}])${w}(?![\\p{L}])`, "iu").test(text)); };
/** Bangla says under, behind, inside behind the noun; one such word before the verb is where the deed goes. undefined: none, or two */
const POST: [RegExp, "under" | "behind" | "beside" | "in" | "before"][] = ([["(?:নিচে|নীচে|তলায়)", "under"], ["(?:পেছনে|পিছনে|আড়ালে)", "behind"], ["(?:পাশে|কাছে)", "beside"], ["(?:ভেতরে|ভিতরে|মধ্যে)", "in"], ["(?:সামনে)", "before"]] as const).map(([r, v]) => [new RegExp(`(?<![\\p{L}\\p{M}])${N(r)}(?![\\p{L}\\p{M}])`, "u"), v]);
export function relSaid(text: string, word: string): "under" | "behind" | "beside" | "in" | "before" | undefined { const s = N(text), i = word ? s.indexOf(N(word)) : -1, hit = POST.filter(([r]) => r.test(i > 0 ? s.slice(0, i) : s)); return hit.length === 1 ? hit[0][1] : undefined; }
/**
 * A Bangla verb leans on a second one that only colours it: কেঁদে ফেলল is "burst into tears" and nothing is dropped, ফেলে দিল gives nobody
 * anything. The list is closed, it is the language's own. Two words side by side, the first in -এ (or a noun: দৌড় দিল): the second is no deed.
 */
const LEANS: [RegExp, RegExp][] = ([["^(?:ফেল)", "^(?:drop|throw|put|fall)$"], ["^(?:দি|দে|দা)", "^(?:give|put|other)$"], ["^(?:নি|নে)(?!চ)", "^(?:take|hold|other)$"], ["^(?:পড়)", "^(?:fall|read|slip|other)$"], ["^(?:উঠ|ওঠ)", "^(?:stand|climb|lift|other|jump)$"], ["^(?:রাখ)", "^(?:put|hold|other)$"], ["^(?:তুল|তোল)", "^(?:lift|take|other)$"], ["^(?:বস)", "^(?:sit|other)$"], ["^(?:যা|গে|গি)", "^(?:go|leave|other)$"], ["^(?:চল|থাক|আছ)", "^(?:go|stand|other)$"]] as const).map(([a, b]) => [new RegExp(N(a), "u"), new RegExp(b)]);
export function leans(text: string, first: string, first_do: string, second: string, second_do: string): boolean { if (/^(?:go|leave)$/.test(second_do) && /^(?:take|hold|carry|put|give|eat|drink|pull)$/.test(first_do)) return false; const w = wordsOf(text).map(bare), a = bare(first), b = bare(second); return !!a && !!b && w.some((x, i) => i > 0 && x === b && w[i - 1] === a) && /[\u0980-\u09ff]/.test(b) && LEANS.some(([r, d]) => r.test(b) && d.test(second_do)); }
