/**
 * The first complete JSON object in a model's answer: the whole text when it parses, else the first balanced
 * top-level {...} that parses (strings and escapes are respected, so a brace inside a string does not count).
 * Two objects, or prose with braces after the JSON, no longer make the answer unreadable.
 */
export function firstJsonObject(text: string): unknown {
  const cleaned = String(text ?? "").replace(/^\s*```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try { return JSON.parse(cleaned); } catch { /* look inside */ }
  for (let start = cleaned.indexOf("{"); start >= 0; start = cleaned.indexOf("{", start + 1)) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true;
      else if (ch === "{") depth++;
      else if (ch === "}" && --depth === 0) {
        try { return JSON.parse(cleaned.slice(start, i + 1)); } catch { break; }
      }
    }
  }
  throw new Error("the answer was not JSON");
}

/** As firstJsonObject, but only an object is an answer (null, a list or a number are refused here, once). */
export function jsonObject(text: string): Record<string, unknown> {
  const v = firstJsonObject(text);
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("LLM did not return a JSON object");
  return v as Record<string, unknown>;
}
