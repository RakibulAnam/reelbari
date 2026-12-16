# The script engine: research and design

The owner's verdict on rounds 17-18: "the story telling is bad". Code: `src/lib/director/plan.ts` (budget,
pasted-script reading), `analysis.ts` (the plan), `craft.ts` (rules per mode), `repair.ts` + `llm.ts` (enforcement).

## 1. What was wrong (test-videos/round-17, round-18, round-13/15 scripts)

The football idea has a history, a place, a game with a rule, four events and six people. Every saved version
was six lines of dialogue by five or six voices, opening mid-situation: *"আমরা পাঁচজন ফেল, আর তুই ক্যান ভাঙবি?"*.

- **No set-up.** A stranger is never told these are colleagues, that it is a picnic, or what the game is.
- **Lines comment on events instead of telling them.** The misses live only in the stage note.
- **Everything is dialogue.** The craft allowed a narrator "only to jump time or place in 2-5 words"; Flat
  Cartoon's rules said "there is no narrator".
- **Too many voices**: six speakers in 20 seconds; nobody is a character.
- **Length was not planned.** The analysis never saw the length; the writer got "about N seconds" beside three
  scene counts that disagreed. A 15-second trial reel was a 30-second script cut at 15 s by the render.
- **Forced punchlines** that need a new fact. (One-line sketches were good: dialogue is right for them.)

## 2. Measured speed and what fits

Recorded scenes of rounds 17-18 (11 reels, 66 scenes; one broken take left out): 528 words in 233.6 s =
**2.26 words/s** (per-scene median 2.36). The engine uses **2.3 wps**, a **0.5 s breath after every line** and a
2.5 s floor per scene. A shown action with its reaction needs about 3 s.

`lengthBudget(seconds)`: scenes = seconds/5 (3..8); words = (seconds − 0.5 × scenes) × 2.3.

| Length | Scenes (min-aim-max) | Words max (aim) | Speaking characters | Events shown | What it can be |
|---|---|---|---|---|---|
| 15 s | 3-3-4 | 31 (28) | 2 | 2 | one situation, one turn |
| 30 s | 5-6-7 | 62 (56) | 3 | 4 | set-up, two escalations, turn, payoff |
| 60 s | 7-8-8 | 128 (115) | 4 | 6 | a full small arc |

A timeline holds at most 8 scenes, so past 40 s lines get longer, not more. The free trial is cut at 15 s in the
render, so the 15 s ceiling lands at 15.0 s on screen.

## 3. Video types and the decision rule

The analysis sets `plan.mode` and `plan.why`; `settlePlan()` in code makes it consistent.

| Mode | How it is told | Signals in the prompt |
|---|---|---|
| **narrated-story** | A narrator (third person, simple past) carries it; scenes 1-2 tell who, where, what is at stake; characters speak only the key lines | গল্প, কাহিনি, একদিন, ঘটনা; fables, animals; a true incident; third-person account with 3+ events; days or two places; a group of 4+; physical action (a game, a chase) |
| **dialogue-sketch** | 2-3 people, one place, one conversation, no narrator | a relationship or situation in a few words (জামাই শ্বশুরবাড়ি, বাজারে দরদাম), an argument, bargaining, banter, sample dialogue |
| **explainer** | One narrator to the viewer: fact, reason through one picture, takeaway | কেন, কীভাবে, উপায়, টিপস, তথ্য, lists, myths, numbers |
| **monologue** | One character talks to the viewer throughout | a rant, a confession, POV, "যখন তুমি…" |
| **pasted-script** | The user's words, laid out | section 4 |

Tie-break: if a stranger must be TOLD who these people are or what the game is, a narrator tells it. In code:
more events than the length can show is always narrated; `people: none` is always an explainer. `plan.show`
(at most the budget) get scenes; `plan.tell` are folded into a narrator's clause; no event is dropped.

## 4. Pasted scripts

`readPasted()` decides in code, before any model: a **script** when at least two lines (and half of them) start
with a speaker label (`নাম:`, `নাম - `, `Narrator:`, `বর্ণনাকারী:`), or there are two scene headings (`Scene 1`,
`দৃশ্য ২`), or most lines are quoted speech. Unlabelled prose goes to the analysis with one test: *could a voice
actor read this aloud as it is?* Text that talks ABOUT the video ("there should be 5-6 characters", "ভিডিও
বানাও") is an **outline** (the football paragraph): written, never spoken; code vetoes a model that says script.

`layoutPasted()` makes one scene per line: labels become speakers (matched to the designed cast by name),
narrator lines stay narration, bracketed directions are not spoken. The writer model adds only the headline,
what is seen, who is on screen and the delivery; **the voiceover is put back from the user's text in code**. Too
long for the length: whole lines are left out (the analysis names which, keeping replies with the lines they
answer; never the last line) and the script page says exactly which (`lengthNote()`). Only a script over 2.5×
the length is shortened by the writer, with a note saying so.

## 5. Enforcement in code

- The analysis and the writer both get the budget; the writer's JSON schema takes its scene range from it.
- Over the word ceiling or the scene maximum: the writer is asked once to tighten; if still over, `fitScenes()`
  drops scenes (`spare` ones first; never scene 1, never the last two).
- Repair: narrated scenes are legal in every style; too few scenes or too many voices goes back to the writer.
- A rewrite keeps the mode the script was told in and the length it was written for.
- The narrated shape follows the MIT reference repo's shorts (hook → setting → escalation → snap → callback),
  with character lines kept for the moments worth hearing.

Proof on real models: `scripts/eval-scripts.ts` → `test-videos/scripts-eval/`.
