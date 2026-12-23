/**
 * Somebody the story says is not flesh and blood: made of rain, of light, of smoke, or a ghost. It is read from the look
 * the script gave them, so every style can draw such a one its own way and the studio can let them gather out of the air.
 */
export type Spirit = "water" | "light" | "smoke";
const OF = "(?:made|formed|shaped|woven|built|drawn)\\s+(?:\\w+\\s+)?(?:of|from|out of|by|in)\\s+(?:[\\w-]+\\s+){0,2}?";
const RULES: [Spirit, RegExp][] = [
  ["water", new RegExp(`\\b${OF}(?:rain\\w*|water|waves?|dew|droplets?|drops)\\b|(?:বৃষ্টি|পানি|জল|শিশির|ফোঁটা)\\S*\\s+(?:\\S+\\s+)?(?:তৈরি|গড়া|গড়া)`, "i")],
  ["light", new RegExp(`\\b${OF}(?:light|starlight|moonlight|stars|fire|flames?)\\b|আলো\\S*\\s+(?:\\S+\\s+)?(?:তৈরি|গড়া|গড়া)`, "i")],
  ["smoke", new RegExp(`\\b${OF}(?:smoke|mist|fog|clouds?|air|shadows?)\\b|\\b(?:ghost(?:ly)?|phantom|apparition)\\b|(?:ধোঁয়া|ধোঁয়া|কুয়াশা|কুয়াশা|মেঘ)\\S*\\s+(?:\\S+\\s+)?(?:তৈরি|গড়া|গড়া)|অশরীরী|প্রেতাত্মা`, "i")],
];
export const spiritOf = (c: { look?: unknown } | null | undefined): Spirit | null => { const s = typeof c?.look === "string" ? c.look : ""; return s ? RULES.find(([, re]) => re.test(s))?.[0] ?? null : null; };
