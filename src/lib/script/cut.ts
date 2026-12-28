/** Cuts a pasted text into small numbered pieces. Nothing is thrown away: every letter of the text is in a piece or in a gap with no letter or digit in it. */
export type Piece = { n: number; row: number; para: number; start: number; end: number; text: string };
const WORD = /[\p{L}\p{N}]/u;
const PAIR: Record<string, string> = { "(": ")", "[": "]", "“": "”", "‘": "’", "«": "»", "\"": "\"", "''": "''" };
const SAY = /(?:বলল|বললো|বললেন|বলে|বলেন|বলত|বলতেন|বলছে|said|says|asked|bollo|bole),\s/gu;
/** the ends of the parts of one stretch without brackets and quotes: labels, sentences, "he said," */
function cuts(s: string, atStart: boolean): number[] {
  const out = new Set<number>(), label = (from: number) => {
    const t = s.slice(from), m = t.match(/^[^\p{L}\p{N}]*(?=\S)[^:ঃ：\n]{1,60}?(?:[:：ঃ])[*_]*(?=\s|$|["“])/u);
    if (m && /\p{L}/u.test(m[0]) && m[0].trim().split(/\s+/).length <= 8 && !/[।!?]/.test(m[0])) { out.add(from + m[0].length); return; }
    const d = t.match(/^[^\p{L}\p{N}]*[\p{L}\p{M}\p{N}.']+(?:\s[\p{L}\p{M}\p{N}.']+){0,2}\s+[-–—]\s+(?=\S)/u);
    if (d && /\p{L}/u.test(d[0])) out.add(from + d[0].length);
  };
  const stamp = atStart ? s.match(/^\s*\[?\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?m\.?)?\]?\s*(?:[-–]\s*)?/iu) : null; // a chat's date and time
  if (stamp) out.add(stamp[0].length);
  if (atStart) label(stamp?.[0].length ?? 0);
  for (const m of s.matchAll(/(?:[।!?]+|\.{1,3}|…)[।!?.…]*[*_"”’)\]]*(?=\s|$)/gu)) {
    const at = m.index! + m[0].length, before = s.slice(0, m.index!);
    if (m[0][0] === "." && /(?:^|\s|[*(])(?:\p{N}{1,3}|\p{Lu}|Mr|Mrs|Dr|vs)$/u.test(before)) continue; // "1." "Mr."
    out.add(at); const sp = s.slice(at).match(/^\s*/)![0].length; label(at + sp);
  }
  for (const m of s.matchAll(SAY)) out.add(m.index! + m[0].length);
  return [...out].filter((x) => x > 0 && x < s.length).sort((a, b) => a - b);
}
/** The text as it is cut: one kind of line end, line breaks of web pages as breaks, one form of every Bangla letter. */
export const plain = (raw: string) => raw.replace(/\r\n?/g, "\n").replace(/<br\s*\/?>/gi, "    ").replace(/[\u200b\u2060\ufeff]/g, "").normalize("NFC");
export function cut(src: string): Piece[] {
  const spans: { s: number; e: number; row: number; para: number }[] = []; let at = 0, row = 0, para = 0, open = "";
  const json = (src.match(/"\w+"\s*:/g) ?? []).length >= 4;
  for (const line of src.split("\n")) {
    const base = at; at += line.length + 1; row++;
    if (!line.trim()) { para++; open = ""; continue; }
    // cells of a table
    const cells: [number, number][] = [], bar = /\t/.test(line) ? /\t/g : /^\s*\||\s\|\s/.test(line) ? /\|/g : null; let from = 0;
    if (bar) for (const m of line.matchAll(bar)) { cells.push([from, m.index!]); from = m.index! + 1; }
    cells.push([from, line.length]);
    for (const [a, b] of cells) {
      let i = a, plain = a; const flush = (to: number) => {
        const s = line.slice(plain, to); if (s) { let p = 0; for (const c of [...cuts(s, plain === a || /[)\]]/.test(line[plain - 1] ?? "")), s.length]) { spans.push({ s: base + plain + p, e: base + plain + c, row, para }); p = c; } }
      };
      if (open) { const k = line.indexOf(open, a); if (k >= 0 && k < b) { spans.push({ s: base + a, e: base + k + open.length, row, para }); i = plain = k + open.length; open = ""; } else { spans.push({ s: base + a, e: base + b, row, para }); continue; } }
      while (i < b) {
        const o = line.startsWith("''", i) ? "''" : line[i], c = json && o !== "\"" ? "" : PAIR[o];
        if (c) {
          const k = line.indexOf(c, i + o.length);
          if (k > 0 && k < b) {
            const end = k + c.length, inner = line.slice(i + o.length, k);
            if (json && o === "\"") { // a key is shown, not numbered
              flush(i); if (!/^\s*:/.test(line.slice(end))) spans.push({ s: base + i, e: base + end, row, para });
            } else {
              flush(i); // a long quote or bracket is cut into its sentences too
              const ends = inner.length > 60 ? cuts(inner, false) : []; let p = i;
              for (const x of ends) { spans.push({ s: base + p, e: base + i + o.length + x, row, para }); p = i + o.length + x; }
              spans.push({ s: base + p, e: base + end, row, para });
            }
            i = plain = end; continue;
          }
          if (o === "“" || o === "''" || o === "‘") { flush(i); spans.push({ s: base + i, e: base + b, row, para }); open = c; i = plain = b; break; }
        }
        i += o.length;
      }
      flush(b);
    }
  }
  const out: Piece[] = [];
  for (const x of spans) {
    let { s, e } = x; while (s < e && /\s/.test(src[s])) s++; while (e > s && /\s/.test(src[e - 1])) e--;
    const text = src.slice(s, e); if (!WORD.test(text)) continue;
    out.push({ n: out.length + 1, row: x.row, para: x.para, start: s, end: e, text });
  }
  return out;
}
/** The text as the model sees it: all of it, with <n> before every piece. A row that imitates the answer's own form is disarmed: a forged "KIND idea" once fooled the reader. */
export function numbered(src: string, ps: Piece[]): string {
  let out = "", at = 0; const safe = (t: string) => t.replace(/<(\/?\d+)>/g, "($1)").replace(/[ \u00a0]{3,}/g, "  ").replace(/[━─═_*-]{4,}/g, "---");
  for (const p of ps) { out += safe(src.slice(at, p.start)) + `<${p.n}>` + safe(p.text); at = p.end; }
  return (out + safe(src.slice(at))).replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").replace(/^(\W*(?:<\d+>)?\W*)(NOTE|KIND|LANG|TITLE|LENGTH|MOOD|NARRATOR|CAST|PIECES)\b(?=[\s:]|$)/gm, "$1(the text says) $2").replace(/^(\s*(?:<\d+>)?\s*\d+(?:\s*[-–]\s*\d+)?) ([SADMTWNHLVX])\b(?=\s*$|\s+[a-z_]+\s*$)/gm, "$1 (the text says) $2");
}
