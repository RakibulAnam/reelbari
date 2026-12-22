import { GENRES, type Genre } from "../stock/genres";
import type { Budget, Mode } from "./plan";
import { budgetBrief } from "./plan";

/**
 * The writers' room, written once. A reel is watched to the end and shared when a stranger can follow it on
 * first hearing, it is told the right way for what it is (a narrator telling a story, people talking in a
 * sketch, a narrator explaining, one person ranting) and it fits its length. The analysis picks the mode
 * (src/lib/director/analysis.ts), the budget comes from code (plan.ts), and the writer gets the rules of that
 * one mode with a worked example. Research and numbers: docs/SCRIPT_ENGINE.md.
 */

/** The machines a sketch can run on. The analysis picks one; a sketch with no engine is a list of lines. */
export const COMIC_ENGINES = ["misunderstanding", "status-reversal", "escalating-lie", "karma", "absurd-logic", "exaggerated-annoyance", "role-swap", "surprise-fact"] as const;

const ENGINES = `COMIC ENGINE (choose ONE; it drives every line):
- misunderstanding: two people talk about different things and neither notices, until the last line.
- status-reversal: the one with the power (boss, landlord, aunty, topper, the star player) ends up needing or losing to the weak one.
- escalating-lie: a small lie needs a bigger lie every line, until the truth walks in.
- karma: someone's own trick, boast or rule comes back and catches them.
- absurd-logic: one character defends a crazy position with perfectly calm logic.
- exaggerated-annoyance: a real Bangladeshi daily pain (load-shedding, traffic, the "server down" counter, a rising price, the guest who will not leave) pushed one step past real.
- role-swap: the child talks like the parent, the ghost is scared of the tenant, the patient treats the doctor.
- surprise-fact (explainers): the viewer believes X; the truth is Y; one everyday comparison makes Y obvious.`;

export { GENRES, type Genre };
/** What each kind needs in the middle and at the end: a comic engine and a punchline are right only for the first. */
const GENRE_CRAFT: Record<Genre, { middle: string; end: string }> = {
  comedy: { middle: "one funny idea that gets worse with every line. Everybody plays it seriously; nobody knows they are funny.", end: "the punchline turns something the viewer already knows, and its surprise is in its last words." },
  romance: { middle: "two people and something unsaid. Love is a small act the viewer SEES (an umbrella held a little too far to one side, a tea made the right way), never the word \"ভালোবাসি\". Something small stands between them.", end: "warm, with a small surprise: the unsaid thing shows in an act or an object, not in a confession." },
  horror: { middle: "something ordinary is slightly wrong, then more wrong. Few words, quiet, dark; leave silent moments. Nobody explains what it is. No blood.", end: "stop on the chilling fact, said flat or simply seen. Not a scream, not a monster jumping out, not \"it was a dream\"." },
  drama: { middle: "one hard choice, or one truth that somebody keeps not saying. Hold back: people talk about small things around the big one.", end: "the truth comes out in the quietest line, and that is where it hurts. No speech, no crowd in tears." },
  mystery: { middle: "one clear question. The clue is in the PICTURE early, where everyone can see it and nobody looks. Each line rules something out or makes it stranger.", end: "the answer, and it is fair: the viewer could have known it from the clue they saw." },
  action: { middle: "a clear goal, a clock running out, and a plan that breaks. Mostly doing: an action in every section, very few words, short lines said on the move.", end: "the goal is reached or lost by ONE thing somebody does, using something seen earlier." },
  family: { middle: "love hidden inside annoyance, a sacrifice or a small lie. They quarrel about something everyday.", end: "the viewer understands what the annoying one was really doing; nobody says thank you or sorry in a speech." },
  folktale: { middle: "a teller's voice, one magic rule said plainly near the start, and somebody who breaks it. Things may happen in threes.", end: "the rule itself catches the one who broke it, in a way nobody saw coming." },
  fantasy: { middle: "ONE impossible thing in a normal life, and everybody takes it seriously. It has a cost or a limit.", end: "the impossible thing changes something ordinary for good, or asks its price." },
  "life-lesson": { middle: "somebody makes a small mistake or is shown a small kindness, and it comes back to them step by step.", end: "they pay for it or are changed by it, and the viewer SEES that. The viewer works out the lesson; nobody says it." },
};
const GENRE_WORDS: [Genre, RegExp][] = [
  ["comedy", /comed|funny|humou?r|satire|sketch|কমেডি|মজা|হাসি|রম্য/i], ["romance", /roman|love|রোমা|প্রেম|ভালোবাসা/i], ["horror", /horror|scary|ghost|spook|creepy|হরর|ভয়|ভূত|ভৌতিক/i], ["mystery", /myster|detective|thriller|suspense|crime|রহস্য|থ্রিলার|গোয়েন্দা/i],
  ["action", /action|adventure|chase|sport|heroic|অ্যাকশন|অভিযান/i], ["folktale", /folk|fable|fairy|legend|রূপকথা|লোককথা|উপকথা/i], ["fantasy", /fantas|magic|sci-?fi|science fiction|surreal|কল্পনা|ফ্যান্টাসি|জাদু/i], ["family", /famil|পরিবার|পারিবারিক/i],
  ["life-lesson", /lesson|moral|inspir|motivat|শিক্ষা|অনুপ্রে/i], ["drama", /drama|sad|emotion|tragic|tragedy|নাটক|ড্রামা|আবেগ|কষ্ট|দুঃখ/i],
];
/** The kinds a report or a user names, as ours, most important first ("dark comedy", "ভূতের গল্প"). */
export const genresOf = (said: readonly string[] | undefined): Genre[] => [...new Set((said ?? []).flatMap((g) => { const w = g.normalize("NFC"); return (GENRES as readonly string[]).includes(w) ? [w as Genre] : GENRE_WORDS.filter(([, re]) => new RegExp(re.source.normalize("NFC"), "i").test(w)).map(([id]) => id); }))].slice(0, 3);
/** A story runs on the comic rules when comedy leads it, or when nobody said what it is (as before). */
export const isComic = (genres: readonly Genre[]) => !genres.length || genres[0] === "comedy";
/** The rules of the story's own kinds, for the writer's message: the first decides the ending, the next gives the flavour. */
export function genreCraft(genres: readonly Genre[]): string {
  if (!genres.length) return "";
  const [first, ...rest] = genres;
  return [`THIS IS ${/^[aeiou]/.test(first) ? "AN" : "A"} ${first.toUpperCase()} STORY. What it needs:`, `- the middle: ${GENRE_CRAFT[first].middle}`, `- the ending: ${GENRE_CRAFT[first].end}`,
    ...rest.map((g) => `- with the flavour of ${g} (in the middle, never the ending): ${GENRE_CRAFT[g].middle}`)].join("\n");
}
const GENRE_MENU = `WHAT EACH KIND OF STORY NEEDS (the first genre decides the ending, a second only gives the flavour):\n${GENRES.map((g) => `- ${g}: ${GENRE_CRAFT[g].middle} Ending: ${GENRE_CRAFT[g].end}`).join("\n")}`;

/** the rule for the last line, in a comedy and in every other kind of story */
const COMIC_END = `- THE PUNCHLINE IS THE LAST LINE, AND ITS SURPRISE IS ITS LAST WORDS. One idea, plain words, at most 10 words, understood on first hearing. It is a TURN, not the conclusion everyone saw coming and never a recap of what the viewer just watched ("আমি তো চোখ বন্ধ করেই জিতে গেলাম!"); it turns something the viewer ALREADY knows. Nothing comes after it: no reaction, no lesson, no "শিক্ষা:", no like/share request.`;
const STORY_END = `- THE LAST LINE LANDS THE STORY, AND WHAT IT CHANGES IS IN ITS LAST WORDS. One idea, plain words, at most 10 words, understood on first hearing. It makes the viewer see the first line differently. It is not a joke (this is not a comedy), not a recap, and it never explains the meaning or names the feeling. The turn itself is SEEN: somebody does something. After the last line at most one silent action or reaction: no lesson, no "শিক্ষা:", no like/share request.`;

/** Rules every script follows, however it is told. */
const COMMON = `STORY CRAFT (the script is the product; follow every rule):
- THE STRANGER TEST. This rule beats every other. The viewer has NOT read the user's idea: they hear these lines once, cold. After scene 2 a stranger must know WHO these people are, WHERE they are and WHAT is being tried or wanted. Never open in the middle of something only the idea explains: "তুই পারবি? আমরা তিনজনই তো পারলাম না!" means nothing to someone who was never told what the contest is. Say the story to yourself in one plain sentence first: "X wants A, but B, so C, until D." If you cannot, it is too clever: make it simpler. Cause, then effect. Nothing appears in the last line that was not shown or said earlier.
- EVERY SCENE SAYS WHAT IS SEEN. The subtext field is the stage direction for the animators: what visibly happens while the line is said (who kicks, throws, gives, drops, falls, walks in, laughs; at what; hit or miss; how many). One sentence, at most 16 words. The line and the picture are two different things.
- ONE VOICE PER SCENE: a scene's line is EITHER the narrator (\`narrated\` true), OR the exact words one character says out loud (\`narrated\` false, \`speaker\` their id). Never both. A spoken line holds only the spoken words: no "চাচা বললেন", no name and colon, no brackets. A narrated line holds no quoted speech.
- SPOKEN BANGLA WITH RHYTHM: Dhaka colloquial the way people really talk and tell stories, short sentences, interjections where natural (আরে, ধুর, মানে কী, ইয়ে…). Never bookish words (যাহা, অতঃপর, তথাপি), never English sentences.
- SPECIFIC BEATS GENERIC: a number, a price, a place, a name or an object in most lines (৳৩০-এর চা, তিন তলার আন্টি, রাত ২টার লোডশেডিং). Brands stay generic.
- EVERY SCENE MOVES IT: each scene tells the next thing that happens, raises the stakes or flips who is winning. A scene that only agrees, repeats, explains or reacts ("কী বলছ!") is cut.
${COMIC_END}
- CALLBACK: the last line brings back a word, object or phrase planted in the first two scenes, with its meaning turned over.
- IT FITS ITS LENGTH, AND USES IT: the LENGTH BUDGET below is hard, and its aim is the target. A short reel is a small complete story, never a long one with the end cut off; a script far under its aim has left out set-up the stranger needed or a line worth hearing.`;

const NARRATED = `HOW THIS ONE IS TOLD: A NARRATED STORY. A narrator tells it; the characters only speak the lines worth hearing.
- THE NARRATOR CARRIES THE STORY. Narrator scenes (\`narrated\` true) are the spine: third person, simple past (ছিল, গেল, মারল, পারল না), told the way a good storyteller tells it at a tea stall, not the way a book reads. Each narrator line says what HAPPENED next and pulls towards the turn: who they are, what they tried, what went wrong. The narrator never comments on the story ("ব্যাপারটা মজার ছিল"), never explains a feeling, never tells a thought the next line or the picture shows anyway ("সে ভাবল, এবার জিতবে"), never gives a moral.
- THE NARRATOR TALKS IN WHOLE, CALM SENTENCES: plain and deadpan, the way you tell a friend what happened. Never a headline or a hype line ("পাঁচ তারকা ফ্লপ!", "আজ চরম বিপদ!"), no exclamation marks in narration: the flatter the telling, the funnier the turn.
- SCENE 1 IS THE HOOK AND THE SET-UP IN ONE: a narrator line of at most 12 words that names the main person and the odd thing about them or the trouble coming ("মতিন চোর সেই রাতে ভুল বাড়িতে ঢুকেছিল।"). Start with the person and the itch, not with "একদিন এক গ্রামে…" alone. By the end of scene 2 the viewer has been TOLD, in plain words, who these people are, where they are and what is being attempted: a game is named WITH its rule before anyone plays it ("মেলায় একটা খেলা ছিল: রিং ছুড়ে বোতলের গলায় পরাতে পারলেই পুরস্কার।"), a bet with what is at stake, a plan with what it is for. In a 15-second reel scene 1 does all of it in one or two short sentences.
- CHARACTERS SPEAK ONLY THE KEY LINES: the boast before the fall, the taunt, the stunned word, the punchline. Short, in their own words, said in the moment (\`narrated\` false, \`speaker\` their id). Between a third and a half of the scenes; a character line answers what the narrator just told. Only the characters named in SPEAKERS get lines; everyone else is seen.
- EVENTS: every event under SHOWN gets its own scene, in order: the narrator says it in one short sentence while the picture shows it ("বড় ভাই সুতো ছাড়ল। প্রথম টানেই তার ঘুড়ি ভোকাট্টা।"), or a character says the line around it. An outcome is always SAID plainly, with its number (it failed; all three fell): the viewer must hear it, not guess it from a reaction. Events under TOLD get no scene: fold each into a narrator line as a clause ("বাকি দুজনেরও একই দশা হলো").
- TIME AND PLACE jump in the narrator's words ("পরের শুক্রবার, অফিস পিকনিক।").
- THE TURN AND THE END: the narrator states the surprising thing flat and short, with its number ("এক টানে তিনটা ঘুড়ি।"); the LAST scene is a character's punchline or the narrator's deadpan closer, and it adds something new: never what the narrator just said, said again. The last two scenes are two different voices.
- IN 15 SECONDS: scene 1, the narrator: who, what is being attempted and what went wrong so far (two short sentences); scene 2, the narrator: the turn, told plainly with its outcome; scene 3: one character's line that turns it once more (the innocent reason, the loser's excuse that makes it worse). Three scenes, and the last one is never the outcome said again.
- A narrated scene's \`speaker\` is "" or the id of the one DOING what is seen (they do not say the line); \`cast\` lists who is on screen.`;

const NARRATED_EXAMPLES = `WORKED EXAMPLES (another topic. Learn the shape; NEVER reuse the story, names, lines or twist; [x] is who says the scene):
30 seconds, engine karma:
1. [narrator] মতিন চোর সেই রাতে ভুল বাড়িতে ঢুকেছিল।
2. [narrator] বাড়িটা রিটায়ার্ড হেডমাস্টার করিম স্যারের। চল্লিশ বছর ছাত্র পিটিয়েছেন।
3. [narrator] মতিন আলমারিতে হাত দিতেই পেছনে টর্চ জ্বলে উঠল।
4. [করিম স্যার] মতিন না? নাইন বি, রোল বত্রিশ?
5. [মতিন] জি স্যার… আসসালামু আলাইকুম।
6. [narrator] সেই রাতে চোর কিছুই নিতে পারেনি। উল্টো দিয়ে এসেছে।
7. [করিম স্যার] কান ধর। কাল বাবাকে নিয়ে আসবি।
The same story in 15 seconds (one situation, one turn, still complete):
1. [narrator] মতিন চোর সেই রাতে ঢুকেছিল তার পুরোনো হেডস্যারের বাড়িতে।
2. [করিম স্যার] মতিন না? নাইন বি, রোল বত্রিশ?
3. [মতিন] জি স্যার… কান ধরব?`;

const SKETCH = `HOW THIS ONE IS TOLD: A DIALOGUE SKETCH. Two or three people, one place, one continuous conversation, no narrator.
- LINE 1 STOPS THE SCROLL AND PLACES US: at most 9 words, a claim, an accusation, a question or a line said in the middle of trouble, and it names the relationship or the thing fought over (a "জামাই", "মামা", "ভাই, রুই কত?", "স্যার") so nobody has to be introduced. Never a greeting, "একদিন…", or a line that would fit a different video.
- CLEAR IN TWO LINES: by the end of line 2 the viewer knows who these people are to each other and what one of them wants. A situation everyone has lived (getting money back, hiding the phone, bargaining, coming late, a guest who stays) beats an invented plot.
- TURNS: people take turns; the same character does not speak two scenes in a row; every line answers the line before it; nobody changes the subject or repeats a point.
- EVERY LINE MAKES IT WORSE for someone.
- CHARACTERS: specific and local, each wants something NOW and has one flaw in the way (stingy, show-off, liar, lazy, nosy, coward). They disagree and do not sound alike. A reply is shorter than the line before it.
- THE HOOK HIDES THE TWIST: line 1 opens a question; only the last line answers it.
- NO NARRATOR, except a time or place jump of 2-5 words ("দশ বছর পর।") when the joke needs one.
- THE LAST TWO SCENES ARE TWO DIFFERENT SPEAKERS: a set-up by one, the turn by the other.`;

const SKETCH_EXAMPLES = `WORKED EXAMPLES (other topics. Learn the shape; NEVER reuse the jokes, names, lines or twists; [x] is the scene's speaker):
30 seconds, engine escalating-lie. Twist hidden until the end: the mother is at the field.
1. [মা] তুই কোচিংয়ে? তাহলে পেছনে "আউট! আউট!" করছে কে?
2. [রনি] ওটা… ওটা স্যারের রিংটোন, মা!
3. [মা] আচ্ছা। স্যারকে ফোনটা দে তো।
4. [রনি] জি আপা, রনি খুব মনোযোগী ছাত্র। একদম প্রথম বেঞ্চে।
5. [মা] তাই? তা স্যার, আপনার গলা হঠাৎ ক্লাস নাইনের মতো কেন?
6. [রনি] ইয়ে… ঠান্ডা লেগেছে আপা! এখন রাখি, ক্লাস চলছে!
7. [মা] রাখ। আর পেছনে তাকা। আম্পায়ারের পাশে আমি।
The same sketch in 15 seconds (one situation, one turn, still complete):
1. [মা] তুই কোচিংয়ে? পেছনে "আউট! আউট!" করছে কে?
2. [রনি] ওটা… স্যারের রিংটোন, মা!
3. [মা] পেছনে তাকা। আম্পায়ারের পাশে আমি।
30 seconds, engine status-reversal. Callback: "মিষ্টি খাবেন?" comes back with the power turned over.
1. [আন্টি] ভাবি, রেজাল্ট দিল তো! তোমার ছেলে কত পেল?
2. [মা] চার পয়েন্ট দুই। আলহামদুলিল্লাহ।
3. [আন্টি] মাত্র? আমার সাদ গোল্ডেন! নাও, মিষ্টি খাবে?
4. [narrator] দশ বছর পর। একই বারান্দা।
5. [আন্টি] ভাবি… তোমার ছেলেকে একটু বলবে? সাদের চাকরিটা যেন না যায়।
6. [মা] বলব, আপা। আগে বসেন। মিষ্টি খাবেন?`;

const EXPLAINER = `HOW THIS ONE IS TOLD: AN EXPLAINER. One narrator says every line (\`narrated\` true, \`speaker\` ""); the pictures carry it. Nobody on screen speaks.
- LINE 1 is the single most surprising true fact, stated flat, or the belief about to be broken. At most 10 words. Never "আজ আমরা জানব".
- Then "you think X… actually Y": one thing per scene, plain words, each line the next link of the reason. One vivid everyday comparison (a traffic jam, a lock and a wrong key, a guard at a gate) carries the whole explanation. A scientific name is allowed only when the same line says what it is in everyday words ("ক্লান্তির সংকেত", not "রিসেপ্টর ব্লক"); in a reel of 20 seconds or less use no technical names at all.
- The narrator talks TO the viewer (আপনি/তুমি), present tense, like a smart friend.
- THE LAST LINE is a punchy takeaway that turns line 1 over. No "তাই আমাদের উচিত…".
- Only true, checkable facts; no number you are not sure of.`;

const EXPLAINER_EXAMPLES = `WORKED EXAMPLES (another topic. Learn the shape; never reuse the lines):
30 seconds:
1. [narrator] পেঁয়াজ আপনাকে কাঁদায় না। ও নিজেকে বাঁচাচ্ছে।
2. [narrator] ছুরি পড়লেই পেঁয়াজের কোষ ফেটে একটা গ্যাস ছাড়ে।
3. [narrator] গ্যাসটা চোখের পানিতে মিশে হালকা অ্যাসিড হয়ে যায়।
4. [narrator] চোখ ভাবে আগুন লেগেছে। দমকলের মতো পানি ঢালে।
5. [narrator] ফ্রিজে ঠান্ডা করে কাটুন, গ্যাস কম ওড়ে।
6. [narrator] মানে কান্নাটা দুঃখের না। চোখের ভুল ফায়ার অ্যালার্ম।
The same in 15 seconds (the fact, the reason through one picture, the takeaway):
1. [narrator] পেঁয়াজ আপনাকে কাঁদায় না। ও নিজেকে বাঁচাচ্ছে।
2. [narrator] কাটলেই একটা গ্যাস ছাড়ে, চোখে গিয়ে অ্যাসিড হয়ে যায়।
3. [narrator] কান্নাটা দুঃখের না। চোখের ভুল ফায়ার অ্যালার্ম।`;

const MONOLOGUE = `HOW THIS ONE IS TOLD: A MONOLOGUE. ONE character talks straight to the viewer in every scene (\`narrated\` false, the same \`speaker\`), first person, like a rant to a friend. No narrator, no second speaker.
- LINE 1 is the complaint, the confession or the claim, at most 9 words, and it tells us who is talking ("ব্যাচেলর মানুষ, মাসের বিশ তারিখ…").
- Each line is a NEW, more specific, worse example of the same pain: a price, a time, a person. Never the same point twice.
- THE LAST LINE turns on the speaker: the thing they complained about, they do themselves; or the one small win costs them more.
- The pictures (subtext) show each example happening to them.`;

const MONOLOGUE_EXAMPLE = `WORKED EXAMPLE (another topic. Learn the shape; never reuse the lines):
1. [রাসেল] মাসের পঁচিশ তারিখ। আমার মানিব্যাগ এখন জাদুঘর।
2. [রাসেল] সকালে চা খাইনি। বিকেলে চা-ওয়ালা মামাই জিজ্ঞেস করল, ভাই অসুস্থ?
3. [রাসেল] বন্ধু বলল ট্রিট দে। আমি বললাম দোয়া নে।
4. [রাসেল] রিকশা নিইনি, হেঁটেছি। ডাক্তার বলে হাঁটা ভালো। ডাক্তার ঠিকই বলে।
5. [রাসেল] অবশেষে বেতন ঢুকল! …আর বাড়িওয়ালার মেসেজও।`;

const MODE_CRAFT: Record<Exclude<Mode, "pasted-script">, [string, string]> = {
  "narrated-story": [NARRATED, NARRATED_EXAMPLES],
  "dialogue-sketch": [SKETCH, SKETCH_EXAMPLES],
  explainer: [EXPLAINER, EXPLAINER_EXAMPLES],
  monologue: [MONOLOGUE, MONOLOGUE_EXAMPLE],
};

/** What a pasted script gets instead of the craft: it is the user's writing, and it stays theirs. */
export const KEEP_WORDS_CRAFT = `THE USER WROTE THIS SCRIPT. It is theirs: you are the editor who lays it out, not a co-writer.
- Keep their sentences, in their order, in their words. Do not add jokes, lines, facts, a new hook or a new ending. Do not "improve" the wording or change the tone.
- The scenes and their voiceovers are FIXED and given to you numbered; return exactly those scenes in that order. Whatever you write in \`voiceover\` is replaced by the user's own words.
- A speaker label is not spoken: it tells you the scene's \`speaker\` (\`narrated\` false). A NARRATOR line is narration (\`narrated\` true, \`speaker\` ""). 
- Your work is everything around the words: a short \`headline\`, the \`subtext\` (what is SEEN while the line is said), who is on screen, where, and the \`delivery\`.
- ONE VOICE PER SCENE: a scene's line is either narration or one character's own words, never both.`;

/** How the rules and examples below (written for comedy first) are read for another kind of story. */
const NOT_COMIC = `THIS STORY IS NOT A COMEDY. Its own kind (told in the message) decides its middle and its ending. In the rules and examples below, "punchline" means the last line and "makes it worse" means more is at stake; learn their SHAPE and pace, never their jokes or their tone. Do not add jokes. Two endings in the right spirit (never reuse them):
- horror: a night guard hears a child behind a locked door asking for water. He unlocks it and carries a glass in; the room is empty, and the door shuts behind him. Last line, the child's voice, now from outside: "চাচা, এবার আপনি পানি চাইবেন।"
- family: a girl is angry that her father comes to school every day in the rain with the big torn umbrella; the picture shows whose side the hole is on. Last line: "আব্বা, কাল থেকে ছাতাটা আমি ধরব।"`;

/** The craft for one mode at one length: the engines, the common rules, that mode's rules and example, the budget. */
export function craftFor(mode: Mode, budget?: Budget, comic = true): string {
  if (mode === "pasted-script") return KEEP_WORDS_CRAFT;
  const [rules, examples] = MODE_CRAFT[mode];
  if (!comic && mode !== "explainer") return [NOT_COMIC, COMMON.replace(COMIC_END, STORY_END), rules, budget ? budgetBrief(budget) : "", examples].filter(Boolean).join("\n");
  return [mode === "explainer" ? "" : ENGINES, COMMON, rules, budget ? budgetBrief(budget) : "", examples].filter(Boolean).join("\n");
}

/** One paragraph a mode, for the analysis (it chooses the mode and develops the idea; it does not write lines). */
export const MODE_SUMMARY = `HOW A VIDEO CAN BE TOLD (the modes):
- narrated-story: a narrator tells the story in the simple past, third person; the first two scenes say who, where and what is at stake; the characters speak only the key lines (the boast, the taunt, the punchline), 2-4 of them in 30 seconds. The narrator can cross days and places in three words, tell what a crowd did, and say an outcome plainly.
- dialogue-sketch: 2-3 people in one place in one continuous conversation, no narrator; line 1 starts in the trouble and names the relationship; each line makes it worse; the last line is the turn.
- explainer: one narrator talks to the viewer; the surprising fact first, the reason through one everyday picture, a takeaway that turns line 1 over. Nobody on screen speaks.
- monologue: one character talks to the viewer in every scene, first person: a rant or a confession that gets more specific and worse, and turns on the speaker at the end.
- pasted-script: the user's own words, laid out and never rewritten.`;

/** The whole craft with no mode chosen (the dialogue sketch's): kept for code that has no plan. */
export const STORY_CRAFT = craftFor("dialogue-sketch");
/** What the analysis reads: the engines, the common rules and the modes in short. */
export const ANALYSIS_CRAFT = [`${ENGINES}\nThe engines are for COMEDY (and surprise-fact for explainers). For any other kind of story set the engine to "none" and develop it from what its own kind needs, below.`, GENRE_MENU, `WHAT EVERY SCRIPT MUST DO (you plan for it; the writer writes it):
- THE STRANGER TEST: the viewer has NOT read the user's idea and hears the lines once. After scene 2 they must know WHO these people are, WHERE they are and WHAT is being tried or wanted. The whole story fits one plain sentence: "X wants A, but B, so C, until D."
- THE LAST LINE CARRIES THE SURPRISE: one idea, at most 10 plain words, a turn on something the viewer already knows (a punchline in a comedy; in any other kind, what its ending above asks for), never a recap or a lesson. It brings back a word or object planted in the first two scenes.
- IT FITS ITS LENGTH: a short reel is a small complete story, never a long one with the end cut off.`, MODE_SUMMARY].join("\n");
/** The rules alone, for the script doctor (it judges a draft; it does not need the examples). */
export const CRAFT_RULES = COMMON;
/** The rules of one mode, for the script doctor. */
export const rulesFor = (mode: Mode) => (mode === "pasted-script" ? COMMON : [COMMON, MODE_CRAFT[mode][0]].join("\n"));
