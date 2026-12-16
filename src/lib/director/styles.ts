import type { TemplateId } from "../../remotion/schema";

/**
 * The house style for every reel, written down once so the AI, the offline generator and a human
 * writer all follow the same rules. Distilled from what makes viral short-form animation work:
 * a hook in the first second, one idea per beat, every picture showing exactly what is said,
 * and an ending that pays off.
 */

/** Rules for every template. */
export const UNIVERSAL_RULES = [
  "The first line is the hook and is on screen in the first second: a question, a bold claim or a surprising fact. No greetings, no 'in this video'.",
  "Short, punchy, spoken sentences: at most 12 words each (Bangla: about 10). One idea per scene.",
  "Pace: about 2.4 spoken words per second. A scene is 2 to 6 seconds; something new happens on screen at least every 3 seconds.",
  "Every scene shows exactly what its line says. If the line names a place, an object or a feeling, the scene shows it.",
  "True facts only. Never invent numbers, dates, quotes or names. If unsure, stay general.",
  "End on a payoff: a twist, a surprising last fact, a lesson in one line, or a question that makes people comment.",
  "The voiceover is only the words to say out loud: no stage directions, no emojis, no hashtags, no brackets.",
  "Characters keep the same look in every scene; their expression changes with each line.",
] as const;

/**
 * Formats: the shape of the story. Chosen from what the user asked for, independent of the art style
 * (a Flat Cartoon can tell a fact list, a Clay Pop reel can tell a story).
 */
export type Format = { id: string; when: string; hook: string; structure: string[]; tone: string; ending: string };
export const FORMATS: Format[] = [
  {
    id: "story",
    when: "a true event, history, a fable, a person's journey",
    hook: "A paradox stated as fact in one line, present tense (\"In 1833 a man shipped ice to Kolkata.\") or the rule of a world (\"In this village, nobody ever laughs.\").",
    structure: ["Hook", "Setting in one or two lines: when, where, who", "Escalation: three beats, each bigger", "A 'wait…?' mystery beat", "The real reason, through an everyday comparison", "Twist that calls back to the first line"],
    tone: "A storyteller: present tense, simple words, rising tension.",
    ending: "A twist or one-line moral that calls back to the opening.",
  },
  {
    id: "explainer",
    when: "how something works, why something happens, study topics",
    hook: "A surprising question the viewer has wondered about.",
    structure: ["Surprising question", "The simple idea behind it", "One or two steps or examples", "A mind-blowing or useful last line"],
    tone: "Calm and curious, a little dry humour. A good teacher.",
    ending: "A line that changes how the viewer sees it, or one step to try now.",
  },
  {
    id: "dialogue",
    when: "a skit, advice between people, a scam or social-awareness situation",
    hook: "A character asks or says the line that starts the problem.",
    structure: ["Problem line", "The other person reacts", "The answer, shown through what they do", "Payoff line"],
    tone: "Natural conversation, quick and a little funny.",
    ending: "A practical tip or a punchline.",
  },
  {
    id: "facts",
    when: "numbers, money, health, comparisons, rankings",
    hook: "One striking number up front.",
    structure: ["Striking number", "What it means in everyday life", "A comparison or breakdown", "What the viewer should do or think"],
    tone: "Bright and clear, like a smart friend who did the maths.",
    ending: "A takeaway or a question that makes people comment their own number.",
  },
  {
    id: "lesson",
    when: "motivation, habits, two choices compared, life lessons",
    hook: "Set up the same challenge for two people, or one bold claim.",
    structure: ["The shared challenge", "Early on: nothing seems to change", "Turning point", "The lesson in one line"],
    tone: "Calm, wise, few words. Let the picture work.",
    ending: "One punchy lesson line.",
  },
];

export type StyleGuide = {
  /** What the opening line must do. */
  hook: string;
  /** The beats of the story, in order. */
  structure: string[];
  tone: string;
  ending: string;
  /** How each scene is staged on screen. */
  staging: string[];
  /** Comfortable scene count. */
  scenes: [number, number];
};

export const STYLE_GUIDE: Partial<Record<TemplateId, StyleGuide>> = {
  "stickman": {
    hook: "A one-line situation or question that makes the viewer need the next line (\"Rafi spent his coin on chips again.\").",
    structure: ["Hook: the situation", "The choice or problem", "What happens over time", "The turn", "Payoff or lesson"],
    tone: "A friendly storyteller: simple words, light humour, a warm point.",
    ending: "A payoff that flips the opening, or a one-line lesson shown through what the characters do.",
    staging: [
      "Every scene has someone on screen doing something: enter, walk-to, jump, fall, react, point, cheer, sit.",
      "Show what the line names as props (a coin, a bottle, a phone, a bicycle) and move place when the story moves.",
      "Use a number card for amounts and time jumps, an icon at the turn, a heart or check at the payoff.",
    ],
    scenes: [4, 7],
  },
  "flatCartoon": {
    hook: "A 'why' or 'what if' question the viewer has wondered about, asked by a character.",
    structure: ["Hook question", "One main character runs into the problem", "The surprising answer, explained through what the characters do", "Payoff line"],
    tone: "Friendly, quick and a little funny, like two friends explaining something at a tea stall.",
    ending: "A surprising payoff line or a practical tip the viewer can use today.",
    staging: [
      "A character's line is shown in their speech bubble, so write it as that character talking, in first person (\"আমার ফোনে কল এলো\", not \"রো-এর ফোনে কল এলো\"). A narrator's line (`narrated` true) has no bubble.",
      "Pick the `place` that matches what the line is about (shop for a tea-stall chat, office for work, home at night for secrets, market, street, village for everyday life) and move when the story moves.",
      "Keep the same one to three characters through the whole reel; show the objects the line names as props.",
      "Change the speaker's `mood` and `pose` on every line: worried or shock at the problem, think while working it out, happy or excited at the answer.",
      "When two characters talk, alternate the `speaker`.",
    ],
    scenes: [4, 6],
  },
  "toonWorld": {
    hook: "A dramatic first line in the present tense that drops us into the moment, or a rule of the world (\"In this village, nobody ever …\").",
    structure: ["Hook: the situation or the rule", "A first moment that breaks it", "A bigger second moment", "The biggest third moment", "Twist that calls back to the first line"],
    tone: "A storyteller by the fire: present tense, simple words, rising tension.",
    ending: "A twist or a one-line moral that calls back to the opening line.",
    staging: [
      "Open on a wide establishing scene of the place.",
      "Change the `setting` only when the story moves; keep the cast the same.",
      "Each of the three moments is bigger than the last: show it with stronger moods (worried, then scared, then shock).",
      "The headline is the one word or short phrase that carries the beat.",
    ],
    scenes: [4, 6],
  },
  "notebookDoodle": {
    hook: "A question or a moment the viewer recognises, written at the top of the first page (\"One month left. Who studies now?\").",
    structure: ["Hook page", "The situation or idea", "What happens / the steps", "The turn or the surprising part", "The lesson or takeaway page"],
    tone: "A friend's notebook: warm, clear, a little funny. A good teacher, not a lecturer.",
    ending: "A page that lands the point: a lesson doodle, a number, or a punchline.",
    staging: [
      "Story pages: people on the page (cast, mood, actions, the objects the line names, a card at the key moment).",
      "Explainer pages: no cast; one `doodle` that pictures the line literally (clock for time, money for cost, bulb for an idea) and a short `subtext` note.",
      "Headlines are handwritten notes: at most 6 words, key word in `emphasis` (it gets the highlighter).",
    ],
    scenes: [3, 7],
  },
};

/** The writing and staging brief for one template, as plain text for a model or a human writer. */
export function styleBrief(template: TemplateId): string {
  const g = STYLE_GUIDE[template];
  const lines = ["House rules:", ...UNIVERSAL_RULES.map((r) => `- ${r}`)];
  lines.push(
    "Pick the format that fits what the user asked for (the art style does not decide the story):",
    ...FORMATS.map((f) => `- ${f.id} (${f.when}): hook: ${f.hook} Beats: ${f.structure.join(" → ")}. Tone: ${f.tone} Ending: ${f.ending}`),
    "Art style staging (how this style shows it; the beats below are a default if no format fits better):",
  );
  if (g) {
    lines.push(
      `Hook: ${g.hook}`,
      `Story beats: ${g.structure.join(" → ")}`,
      `Tone: ${g.tone}`,
      `Ending: ${g.ending}`,
      `Scenes: ${g.scenes[0]} to ${g.scenes[1]}.`,
      "Staging:",
      ...g.staging.map((s) => `- ${s}`),
    );
  }
  return lines.join("\n");
}

/**
 * What the writer is told about staging in this art style, and nothing about how the story is told or how long
 * it is: the mode's craft and the length budget say that (craft.ts, plan.ts), and two sets of rules that
 * disagree ("4 to 7 scenes", "there is no narrator") were followed by neither.
 */
export function stagingBrief(template: TemplateId): string {
  const g = STYLE_GUIDE[template];
  return [
    "House rules:",
    "- Every scene shows exactly what its line says. If the line names a place, an object or a feeling, the scene shows it.",
    "- True facts only. Never invent numbers, dates, quotes or names. If unsure, stay general.",
    "- The voiceover is only the words to say out loud: no stage directions, no emojis, no hashtags, no brackets.",
    "- Characters keep the same look in every scene; their expression changes with each line.",
    ...(g ? ["Staging in this art style:", ...g.staging.map((x) => `- ${x}`)] : []),
  ].join("\n");
}
