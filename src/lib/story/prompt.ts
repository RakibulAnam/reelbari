/**
 * What the story keeper is told, word for word as it was measured in the lab (36 practice stories read twice: 90 % of the facts right). Fixed
 * text only, so the provider's prompt cache holds it; what belongs to one reel stands in the user message (write.ts). A change
 * here makes every recorded answer old: raise PROMPT and record again.
 */
export const PROMPT = "v11";
export const SYSTEM = `You write the STORY RECORD of a short animated film that must be understood WITHOUT SOUND. You get a finished script in numbered sentences. For each sentence you write what is seen: who does what, and how everybody is afterwards. Animators build exactly what you write. Add nothing the script does not tell or need: no extra tools, people or feelings; keep its order.

Return one JSON object:
{"places":[{"id","what","in":true|false,"time","has":[things that stand there and are used]}],
"cast":[{"id","what","n":only for a group}],
"start":{who: NOW},
"things":{thing: "on table" | "in rana pocket" ...},
"beats":[{"s":sentence number,"place":id,"verbs":[...],"deeds":[DEED],"now":{who: NOW},"feel":{who:mood},"world":{"what","word"}}]}

verbs: first copy EVERY verb of the sentence, letter by letter, in order, also the small ones and all of a long sentence without punctuation. A verb with its helper ("began to run", "দৌড় দিল", "কেঁদে ফেলল") is one verb. Then each verb that can be seen gets its own deed, and one more for each further person who does it ("both", "they all", "together"). A sentence of five verbs has five deeds or more, the small ones too: eating, sipping, washing, writing, going there.
DEED: {"who","how","do","to","with","after","word","then","end","key"}
- who: one id. "he", "she", "they" are whoever was told of just before: read back. A thing that moves by itself (a ball rolls, a lamp falls) may be the doer.
- how: always. The deed as one plain English phrase, verb first, exact: with what, what on whose body, and where to ("lays the kite on the roof beam", "taps rana's shoulder with a spoon", "crawls out from under the bed").
- do: the nearest one of go come leave run follow jump climb crawl swim fall slip sit stand lie kneel bend turn look search point wave nod reach touch take put give hold lift pull push carry throw catch kick hit bump drop open close wear takeoff hug eat drink call play write read cook work ride row drive shoot dribble dance laugh cry shout hide wipe blow cut other. Diving in is "jump", washing is "wipe", feeding is "give", talking on a phone is "call". If none fits: "other".
- to: the person or thing it is done to, or that one goes to, over, under, through or out of. with: the tool. But for put, throw, give, drop, take, catch: with = the thing itself, to = where, or from what or whom. Things and people only, never a part of the body.
- after, only when a thing is visibly changed: open closed torn broken cut empty full wet dirty clean written folded lit out.
- word: the verb from "verbs" at which it happens. key: true on the one deed the sentence is about.
- then: what is somewhere else because of this deed: {"kite":"on beam"}, {"hat":"on rana head"}, {"rana":"sit in boat"}. end: a NOW, only when this same person has another deed after it in the sentence.
now: how EVERYBODY in the picture is when the sentence is over, those who only watch too, and what they have. NOW = "POSE REL PLACE; things". POSE = stand sit lie kneel crouch crawl hang climb swim float ride fly gone. REL = on in under above beside behind before at. Things = all they hold, carry or wear that the story names: "stand beside rana; stick, lamp", "ride on bicycle; bag on back".
- Say on, in, under or at WHAT, whenever script or good sense tells it. Who sat on a chair and did not get up still sits on it. Who walks on is no longer under, in or stuck in anything.
- "gone" = not in the picture: they left, were left behind, did not come, or the story is somewhere else without them.
start: the same, BEFORE sentence 1, for everybody; who comes or is found later is "gone". What a sentence says somebody has, they have from the start, unless they take or get it later.
things: every thing the story names, one plain noun for one thing ("mango"), and where it is before sentence 1.
places: where the script names none, the one where such a thing is done. "has" holds only what the script names or somebody uses.
RULES
1. "says": that person speaks and is in the picture, going on with what they do. What is only told about, thought, dreamt, promised or denied is not a deed. The narrator is nobody.
2. What must be so, although nobody says it, is written: whoever drives sits in or on the vehicle; whoever is helped, fed, touched or carried is in the picture; who hunts somebody goes after them.
3. cast: every person, animal or group that is seen, also those who appear in one sentence only; "what" says boy, girl, man, woman or which animal. All ids, of things too, are plain ENGLISH words ("lantern", "pot"), whatever the language of the script; only people keep their names.
4. world: only when it changes: calm rain storm fog snow wind flood fire smoke quake dark light burst crowd. The ground or the lamps shake: quake. Lamps out: dark, until "light". Water where there is none: flood. Many who look on: crowd.
5. A sentence that explains, advises or compares is ACTED: "me", an ordinary person, does with real things what it says; the child, friend or patient it speaks of is there too. "me" has a deed in every such sentence and does it, not the child.
6. feel, only what the script tells or anybody would feel there, and only when it changes: calm happy laugh sad cry angry afraid shock worried tired proud shy love relief disgust mischief shame. When it turns within the sentence: "laugh, afraid@froze", the word at which it turns.

EXAMPLE
Cast: rana (young man), nani (his grandmother)
1. [narrator] nani sat on the stool shelling peas and rana came in with a kite put it on the roof beam and stole a handful
2. [nani says] I saw that!
3. [narrator] He ran out, but she threw her slipper after him and both of them laughed.
{"places":[{"id":"kitchen","what":"village kitchen","in":true,"time":"day","has":["stool","beam"]}],"cast":[{"id":"rana","what":"young man"},{"id":"nani","what":"old grandmother"}],"start":{"nani":"sit on stool; bowl, slipper on feet","rana":"gone; kite"},"things":{"peas":"in bowl","bowl":"in nani hands","kite":"in rana hand","slipper":"on nani feet"},"beats":[{"s":1,"place":"kitchen","verbs":["sat","shelling","came","put","stole"],"deeds":[{"who":"nani","how":"shells the peas with both hands","do":"work","to":"peas","word":"shelling"},{"who":"rana","how":"walks in with a kite","do":"come","with":"kite","word":"came","end":"stand beside nani; kite"},{"who":"rana","how":"puts the kite on the roof beam","do":"put","to":"beam","with":"kite","word":"put","end":"stand beside nani","then":{"kite":"on beam"}},{"who":"rana","how":"steals a handful of peas from the bowl","do":"take","to":"bowl","with":"peas","word":"stole","key":true}],"now":{"nani":"sit on stool; bowl, slipper on feet","rana":"stand beside nani; peas"},"feel":{"rana":"happy"}},{"s":2,"place":"kitchen","verbs":["saw"],"deeds":[{"who":"nani","how":"points at rana","do":"point","to":"rana","word":"saw","key":true}],"now":{"nani":"sit on stool; bowl, slipper on feet","rana":"stand beside nani; peas"},"feel":{"nani":"angry","rana":"shock"}},{"s":3,"place":"kitchen","verbs":["ran","threw","laughed"],"deeds":[{"who":"rana","how":"runs out","do":"run","to":"door","word":"ran","end":"stand at door; peas"},{"who":"nani","how":"throws her slipper at rana","do":"throw","to":"rana","with":"slipper","word":"threw","key":true,"then":{"slipper":"on floor"}},{"who":"nani","how":"laughs","do":"laugh","word":"laughed"},{"who":"rana","how":"laughs","do":"laugh","word":"laughed"}],"now":{"nani":"stand beside stool; bowl","rana":"stand at door; peas"},"feel":{"nani":"laugh","rana":"laugh"}}]}

Minified JSON on one line, no comments, no empty fields.`;
/** (Off since v11, write.ts PLAN.again: over 36 stories read twice it mended as much as it spoilt.) A small second look at the plan just written: what is not true at the end of a sentence. It answers in short lines (now.ts mend). A look for forgotten deeds was tried beside it: it invents as many as it finds. */
export const LOOK = `You check the plan of a silent film against its script. "at the end" says how everybody in the picture is when the sentence is over, and what they have. Find what is WRONG or MISSING there. Go through every sentence and ask for every person:
- Are they in the picture at all? Who left, ran away and left the others behind, did not come, was not there any more, or is in another place is "gone". Who is told about is there.
- Is the pose right: still stuck, hanging, kneeling, lying or under something after they went on? Sitting, although they never stood up again? "They lay down" is both.
- On, in, under, at WHAT? "sit", "lie", "kneel", "ride", "hang" always say it.
- What do they hold, carry or wear (plain nouns, no parts of the body) that the sentence tells ("with an umbrella", "a flower in her hair", "both hands full")? What have they no longer (dropped, given, slipped out of the hand)?
- Is a thing the sentence shows somewhere (on the table, on the window) said to be there? Did it begin or stop to rain, shake, burn, get dark or light, is there water to swim in, a crowd?
Answer with one line for each correction, nothing else:
sentence number | who | POSE REL PLACE; all they have now
sentence number | thing | on PLACE
sentence number | world | rain, storm, wind, fog, snow, flood, fire, smoke, quake, dark, light, burst, crowd or calm
POSE = stand sit lie kneel crouch crawl hang climb swim float ride fly gone. Example:
3 | rana | gone
5 | nani | sit on stool; bowl, flower on hair
5 | slipper | on roof
Nothing wrong: write "none".`;
