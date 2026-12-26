# The blueprint: one plan for a whole reel

Status: tried on plans only (26 December 2026, results at the end). Nothing in the app uses it yet. The instructions, the
checks and the test tool are in `src/lib/blueprint/` and `scripts/blueprint/`; `npx tsx scripts/blueprint/run.ts <folder> <out>` needs the local proxy.

One AI call reads the script and fills in one form. Our code checks the form, and then builds the reel from it. After
that, nobody reads the script again to guess what it meant.

**Why.** Today several AI jobs read the same script, each for its own part, and they can disagree. In the bicycle story
one job listed "me, the young girl riding the bicycle"; the job that writes the story record left her out, because its
instructions say the narrator is nobody. So nobody rode the bicycle.

## Four rules

1. **The AI says what. Our code says where, exactly.** The form has words such as "far behind", never metres or angles.
2. **Any story fits.** The AI names a thing in plain words ("haystack"). It never sees a list of our kits, so it is never
   limited by them. Our code looks for a kit with that name; if there is none, the thing is designed from simple shapes.
3. **Nothing may be left out in silence.** Every person, thing and action in the script is in the form, or is listed under
   `not_shown` with a reason.
4. **Our code adds nothing.** Whatever is not in the form is not in the picture. What the AI had to add itself (a bench for
   somebody who sits) is marked `added`.

## The form

It has two parts: the **lists** (each person, thing and place, described once) and the **scenes** (one per sentence; a sentence
that goes to several places, "under the bed, in the fridge, on the roof", has one for each, with the same `n`).

### Lists

| List | Field | Meaning | Example |
|---|---|---|---|
| `people` | `id` | a short English name, used everywhere | `apu` |
| | `kind` | **what it is**: human, or which animal, robot, ghost | `human`, `dinosaur`, `robot` |
| | `look` | age, sex, build, hair | `girl of 9, two plaits` |
| | `wears` | clothes and shoes; "barefoot" if so | `school dress, sandals` |
| | `count` | only for a group | `6` |
| | `narrator` | `true` for "I / আমি / me" who is in the story | `true` |
| `things` | `id`, `kind`, `look` | the same for each thing | `shoes`, `pair of shoes`, `brown, worn` |
| | `count` | how many, if more than one | `10` |
| `places` | `id`, `kind`, `look` | the same for each place | `carriage`, `train carriage`, `old, wooden` |
| | `inside` | `true` in a room, vehicle, cave or under water | `true` |
| | `around` | what is seen outside or behind it | `tunnel wall of dark rock` |
| | `has` | things that stand there and never move | `["bench-a","bench-b"]` |

`kind` always wins over `look`. A robot described as "old man" is a robot.

### Scenes

| Field | Meaning |
|---|---|
| `n`, `text` | the number and the sentence, letter by letter |
| `place`, `time`, `air` | where; day, night, dawn, dusk; clear, rain, fog, storm, sandstorm, smoke, dark |
| `start` | how everybody and everything is before it. **Left out when nothing changed since the last scene** |
| `why` | needed when `start` differs from the end of the last scene: how that came about |
| `actions` | what happens, in order (below) |
| `end` | how **everybody and every loose thing** is afterwards, also those who only watch |
| `names` | which word of the sentence is which entry of the lists |
| `see` | what a viewer without sound must notice, the most important first |
| `feel` | the feeling on a face, for whoever it matters |
| `not_shown` | words of the sentence that are not in the picture, each with a reason |

**An action:** `who`, `does` (one plain phrase), `verb` (the nearest of the app's own list of verbs, or `other`), `to`, `with`, and
`word`: the word of the sentence at which it happens, letter by letter. A thing can be the doer: a launch sinks, a ball rolls.

**A state** is one short line, always in this order:

```text
person:  POSE where; what changed on the body        "sit on chair; bald"
thing:   where; HOW IT IS                            "on floor; burning"
either:  gone                                        not in the picture
```

- POSE: stand, sit, lie, kneel, crouch, crawl, hang, climb, swim, float, ride, fly.
- Who holds or wears a thing is said once only, on the thing: `match: in old-man hand`. Said twice, the two could disagree.
- Where: on, in, under, above, beside, behind, before, at. "far" may stand in front: `stand far behind me`.
- Carried: `carried by karim`. In a hand, on a head: `in moti hand`, `on chef head`.
- How it is: any plain word. The usual ones: open, closed, broken, empty, full, lit, out, burning, sunk, buried, wet, torn.

## What our code checks before anything is drawn

Slips of the form are put right by code. A form with a real gap goes back to the AI once, with the exact gaps named, and only the
scenes that change come back. If it fails again, the reel is made the way it is
made today, and the gap is noted.

| # | Check | The failed reel it would have caught |
|---|---|---|
| 1 | Every name used in a scene is in the lists | bicycle: "me" was used but never listed |
| 2 | Every word that carries meaning is a person, thing, place or action, or is under `not_shown` | milk bottle: no milkman; robot: "buried", "red flower" |
| 3 | `end` names everybody and every loose thing of that place | golden mango: the daughter was listed, but no scene said where she was |
| 4 | Each scene begins as the last one ended, or `why` says how it changed | train: the carriage became a second place between two sentences |
| 5 | Every action has its result in `end`: what is taken is held, what sinks is sunk | launch: it never sank; train: the shoes stayed behind |
| 6 | Nobody sits, stands or lies on another person, unless they are carried or it is an animal | train: the old man sat on the boy |
| 7 | A thing is in one place, and only what a person can carry is in a hand | golden mango: the tree was "in his hand" |
| 8 | Everybody and everything in `see` is there in that scene | none of these 14 |

These checks find gaps and contradictions. They cannot tell whether the AI misunderstood a joke.

After the reel is staged, `see` is used once more: our picture checker must find each of these in the picture. That is what
would have caught the moon in the bowl and the pram: both were in the record, and neither was drawn right.

## Example 1: the first bicycle ride

> আজ আমার প্রথম সাইকেল চালানো। আপু পেছন থেকে ধরে রেখেছিল। আমি পেছনে তাকিয়ে দেখি আপু অনেক দূরে দাঁড়িয়ে হাত নাড়ছে। আমি ভয়ে
> সোজা একটা খড়ের গাদায় ঢুকে পড়লাম। আপু হাসতে হাসতে আমাকে টেনে বের করল।

```json
{
  "people": [
    { "id": "me", "kind": "human", "look": "girl of 9, two plaits", "wears": "frock, sandals", "narrator": true },
    { "id": "apu", "kind": "human", "look": "older sister, about 17, long hair", "wears": "salwar kameez, sandals" }
  ],
  "things": [
    { "id": "bicycle", "kind": "bicycle", "look": "small, red" }
  ],
  "places": [
    { "id": "field", "kind": "village field path", "look": "dry, open, a dirt path through it", "inside": false, "around": "trees and huts far away", "has": ["path", "haystack"] }
  ],
  "scenes": [
    { "n": 1, "text": "আজ আমার প্রথম সাইকেল চালানো।", "place": "field", "time": "day", "air": "clear",
      "start": { "me": "ride on bicycle", "apu": "stand behind me", "bicycle": "on path" },
      "actions": [{ "who": "me", "does": "pedals slowly, wobbling", "verb": "ride", "to": "bicycle", "word": "চালানো" }],
      "end": { "me": "ride on bicycle", "apu": "stand behind me", "bicycle": "on path" },
      "see": { "me": "on the bicycle, wobbling" }, "feel": { "me": "worried" },
      "names": { "আমার": "me", "সাইকেল": "bicycle" },
      "not_shown": { "আজ": "time, only told", "প্রথম": "shown by the wobbling" } },
    { "n": 2, "text": "আপু পেছন থেকে ধরে রেখেছিল।", "place": "field", "time": "day", "air": "clear",
      "actions": [{ "who": "apu", "does": "holds the bicycle seat from behind and walks along", "verb": "hold", "to": "bicycle", "word": "ধরে রেখেছিল" }],
      "end": { "me": "ride on bicycle", "apu": "stand behind me", "bicycle": "on path" },
      "see": { "apu": "her hand on the seat of the bicycle" }, "feel": { "me": "happy" },
      "names": { "আপু": "apu", "পেছন": "me" }, "not_shown": {} },
    { "n": 3, "text": "আমি পেছনে তাকিয়ে দেখি আপু অনেক দূরে দাঁড়িয়ে হাত নাড়ছে।", "place": "field", "time": "day", "air": "clear",
      "start": { "me": "ride on bicycle", "apu": "stand far behind me", "bicycle": "on path" },
      "why": "apu let go without a word and I rode on alone",
      "actions": [
        { "who": "me", "does": "looks back over the shoulder while riding", "verb": "look", "to": "apu", "word": "তাকিয়ে" },
        { "who": "apu", "does": "waves from far away", "verb": "wave", "to": "me", "word": "নাড়ছে" }],
      "end": { "me": "ride on bicycle", "apu": "stand far behind me", "bicycle": "on path" },
      "see": { "me": "riding alone", "apu": "small and far away, waving" }, "feel": { "me": "shock", "apu": "happy" },
      "names": { "আমি": "me", "পেছনে": "apu", "দেখি": "me", "আপু": "apu", "দূরে": "apu", "দাঁড়িয়ে": "apu", "হাত": "apu" },
      "not_shown": { "অনেক": "said by far" } },
    { "n": 4, "text": "আমি ভয়ে সোজা একটা খড়ের গাদায় ঢুকে পড়লাম।", "place": "field", "time": "day", "air": "clear",
      "actions": [{ "who": "me", "does": "rides straight into the haystack", "verb": "ride", "to": "haystack", "with": "bicycle", "word": "ঢুকে পড়লাম" }],
      "end": { "me": "sit in haystack", "apu": "stand far behind me", "bicycle": "beside haystack; fallen over" },
      "see": { "me": "stuck in the haystack", "bicycle": "on its side" }, "feel": { "me": "afraid" },
      "names": { "আমি": "me", "ভয়ে": "me", "খড়ের": "haystack", "গাদায়": "haystack" }, "not_shown": { "সোজা": "how, in the action" } },
    { "n": 5, "text": "আপু হাসতে হাসতে আমাকে টেনে বের করল।", "place": "field", "time": "day", "air": "clear",
      "start": { "me": "sit in haystack", "apu": "stand beside haystack", "bicycle": "beside haystack; fallen over" },
      "why": "apu ran up",
      "actions": [
        { "who": "apu", "does": "laughs", "verb": "laugh", "word": "হাসতে হাসতে" },
        { "who": "apu", "does": "pulls me out by both hands", "verb": "pull", "to": "me", "word": "টেনে বের করল" }],
      "end": { "me": "stand beside apu", "apu": "stand beside haystack", "bicycle": "beside haystack; fallen over" },
      "see": { "apu": "laughing, pulls me out by the hands" }, "feel": { "apu": "laugh", "me": "relief" },
      "names": { "আপু": "apu", "আমাকে": "me" }, "not_shown": {} }
  ]
}
```

## Example 2: the train and the shoes

> The train stopped in a tunnel and the lights went out. An old man struck a match. Across from him sat a boy with no ticket and no
> shoes. The old man took off his own shoes and pushed them over. When the lights came back, the boy was gone, and so were the shoes.

```json
{
  "people": [
    { "id": "old-man", "kind": "human", "look": "old man, thin, white hair", "wears": "long coat, shoes" },
    { "id": "boy", "kind": "human", "look": "boy of 10, thin, untidy hair", "wears": "torn shirt, short trousers, barefoot" }
  ],
  "things": [
    { "id": "shoes", "kind": "pair of shoes", "look": "brown, worn, a man's size" },
    { "id": "match", "kind": "match", "look": "one small flame" },
    { "id": "lights", "kind": "ceiling lamps", "look": "two round lamps", "count": 2 }
  ],
  "places": [
    { "id": "carriage", "kind": "train carriage", "look": "old, wooden, two benches facing each other", "inside": true, "around": "dark rock of a tunnel outside the windows", "has": ["bench-a", "bench-b", "windows"] }
  ],
  "scenes": [
    { "n": 1, "text": "The train stopped in a tunnel and the lights went out.", "place": "carriage", "time": "night", "air": "clear",
      "start": { "old-man": "sit on bench-a", "boy": "sit on bench-b", "lights": "on ceiling; lit", "shoes": "on old-man feet", "match": "gone" },
      "actions": [
        { "who": "carriage", "does": "jolts and stands still", "verb": "other", "word": "stopped" },
        { "who": "lights", "does": "go out", "verb": "other", "word": "went out" }],
      "end": { "old-man": "sit on bench-a", "boy": "sit on bench-b", "lights": "on ceiling; out", "shoes": "on old-man feet", "match": "gone" },
      "see": { "lights": "going out", "windows": "tunnel rock outside" }, "feel": { "old-man": "worried" },
      "names": { "train": "carriage", "tunnel": "carriage", "lights": "lights" }, "not_shown": {} },
    { "n": 2, "text": "An old man struck a match.", "place": "carriage", "time": "night", "air": "dark",
      "actions": [{ "who": "old-man", "does": "strikes a match and holds up the flame", "verb": "other", "to": "match", "word": "struck" }],
      "end": { "old-man": "sit on bench-a", "boy": "sit on bench-b", "lights": "on ceiling; out", "shoes": "on old-man feet", "match": "in old-man hand; burning" },
      "see": { "old-man": "his face in the light of the match" }, "feel": {},
      "names": { "old": "old-man", "man": "old-man", "match": "match" }, "not_shown": {} },
    { "n": 3, "text": "Across from him sat a boy with no ticket and no shoes.", "place": "carriage", "time": "night", "air": "dark",
      "actions": [{ "who": "boy", "does": "sits still and pulls his bare feet back", "verb": "sit", "to": "bench-b", "word": "sat" }],
      "end": { "old-man": "sit on bench-a", "boy": "sit on bench-b", "lights": "on ceiling; out", "shoes": "on old-man feet", "match": "in old-man hand; burning" },
      "see": { "boy": "on the bench across, bare feet" }, "feel": { "boy": "afraid" },
      "names": { "across": "bench-b", "him": "old-man", "boy": "boy", "shoes": "boy" },
      "not_shown": { "no": "said by barefoot", "ticket": "he has none, so there is nothing to draw" } },
    { "n": 4, "text": "The old man took off his own shoes and pushed them over.", "place": "carriage", "time": "night", "air": "dark",
      "actions": [
        { "who": "old-man", "does": "takes off his shoes", "verb": "takeoff", "with": "shoes", "word": "took off" },
        { "who": "old-man", "does": "pushes the shoes across the floor to the boy", "verb": "push", "to": "boy", "with": "shoes", "word": "pushed" }],
      "end": { "old-man": "sit on bench-a", "boy": "sit on bench-b", "lights": "on ceiling; out", "shoes": "before boy", "match": "in old-man hand; burning" },
      "see": { "shoes": "sliding over to the boy", "old-man": "in bare feet" }, "feel": { "boy": "shock", "old-man": "love" },
      "names": { "old": "old-man", "man": "old-man", "shoes": "shoes", "them": "shoes" }, "not_shown": { "own": "said by whose feet they come from" } },
    { "n": 5, "text": "When the lights came back, the boy was gone, and so were the shoes.", "place": "carriage", "time": "night", "air": "clear",
      "start": { "old-man": "sit on bench-a", "boy": "gone", "lights": "on ceiling; out", "shoes": "gone", "match": "gone" },
      "why": "the match burnt out, and the boy left with the shoes in the dark",
      "actions": [
        { "who": "lights", "does": "come on again", "verb": "other", "word": "came back" },
        { "who": "old-man", "does": "looks at the empty bench", "verb": "look", "to": "bench-b", "word": "gone", "added": true }],
      "end": { "old-man": "sit on bench-a", "boy": "gone", "lights": "on ceiling; lit", "shoes": "gone", "match": "gone" },
      "see": { "bench-b": "empty, no shoes before it" }, "feel": { "old-man": "happy" },
      "names": { "lights": "lights", "boy": "boy", "shoes": "shoes" }, "not_shown": {} }
  ]
}
```

(`names` says which word of the sentence is which entry of the lists. It is what makes check 2 possible.)

## What the app needs to learn for this

- **New in the form, not in today's record:** `kind` as a rule that always wins, clothes and looks in the same answer, `around`, `far`,
  `names`, `not_shown`, `see`, `why`, any word for how a thing is, and the narrator as a person.
- **Kept from today's record:** poses, places, verbs, feelings and the word at which something happens. The parts of the
  app that build from the record stay; they get a fuller answer.
- **Not solved by the form:** mistakes in drawing, movement and camera. Those stay our code's work.

## How we find out whether it is better

1. **Plans only, no reels.** Fill in the form for the 28 stories of the last two rounds, and for 14 new ones. Count the plans with
   nothing missing or wrong, against today's record for the same stories.
2. **Go on only if** at least 12 of the 14 new plans are fully right. If not, the instructions are improved first.
3. **Then the reels.** Connect the form to the app, make 14 reels of new stories and count them the same way as before.
4. **Measure the price:** the length of the answer, the waiting time and the cost per reel, before it goes to customers.

## What the first test showed (26 December 2026, Haiku, plans only)

14 new stories, one try, read by hand by one reader:

| | Fully right | A small mistake | Wrong |
|---|---|---|---|
| Blueprint | 8 | 4 | 2 |
| Today's record instructions, asked directly | 7 | 5 | 2 |

- The goal of 12 fully right plans was **not** reached. Both ways misread the same boxing story: "One punch later, he was lying on
  the floor" was taken for the old boxer, not the champion.
- As a reader of stories the blueprint is about as good as today's instructions. It gives more: looks, clothes, places, what
  must be seen, and states that can be checked.
- Asked directly, today's instructions also got most of last round's failed stories right (the milkman, "me" on the bicycle, the sinking launch).
  In the app the same stories came out wrong. Some of that is our own code: "sit across from old man on seat" becomes "sit on old man"; "buried
  to the neck" is lost; a cast list from another job lets people drop out. Each story was asked once, so chance plays a part too.
- So the plan must be **obeyed as it is written**, not read and mended again. That matters more than better instructions.
- Time: 10 to 20 seconds for the first answer, 13 to 42 seconds with the correction (through the local proxy; a real provider may differ).
