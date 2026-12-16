/**
 * What the user typed: a topic to write about, or a script they already wrote.
 * A script keeps the user's own words as the narration; we only stage it.
 */
export type Brief = { mode: "topic"; text: string } | { mode: "script"; text: string; sentences: string[] };

/** Splits spoken text into sentences on । ! ? . and line breaks, keeping the end mark. */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/\n+/)
    .flatMap((para) => para.match(/[^।!?.]+[।!?.]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s.replace(/[।!?.\s]/g, "").length > 0);
}

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function readBrief(input: string): Brief {
  const text = input.trim();
  const sentences = splitSentences(text);
  const words = wordCount(text);
  // Three or more sentences, or a long paragraph, reads as a script rather than a topic.
  if ((sentences.length >= 3 && words >= 20) || words >= 45) return { mode: "script", text, sentences };
  return { mode: "topic", text };
}

/**
 * Groups sentences into scenes of about `perScene` spoken words, at most `maxScenes` scenes,
 * so a long script still becomes a few clear beats instead of a wall of narration.
 */
export function groupIntoScenes(sentences: string[], maxScenes = 7, perScene = 14): string[] {
  const groups: string[] = [];
  let cur = "";
  for (const s of sentences) {
    if (cur && wordCount(cur) + wordCount(s) > perScene) {
      groups.push(cur);
      cur = s;
    } else {
      cur = cur ? `${cur} ${s}` : s;
    }
  }
  if (cur) groups.push(cur);
  while (groups.length > maxScenes) {
    // merge the shortest neighbouring pair
    let best = 0;
    for (let i = 1; i < groups.length - 1; i++) if (wordCount(groups[i]) + wordCount(groups[i + 1]) < wordCount(groups[best]) + wordCount(groups[best + 1])) best = i;
    groups.splice(best, 2, `${groups[best]} ${groups[best + 1]}`);
  }
  return groups;
}

/** A short on-screen headline from a spoken line: the first clause, at most `max` words. */
export function headlineFrom(line: string, max = 6): string {
  const clause = line.split(/[,،;:—–]|(?<=[।!?.])/)[0].trim();
  const words = clause.split(/\s+/).filter(Boolean);
  const out = words.slice(0, max).join(" ").replace(/[।.]+$/, "");
  return words.length > max ? `${out}…` : out;
}
