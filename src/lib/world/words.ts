/**
 * Which country a story's own words name. A strong word (the country, a town, its money, an institution only it has)
 * weighs 3, a weak one (food, a way of speaking) 1, and it takes 3 to leave the default: a surname or a dish alone never
 * moves a story. A person's name, job or looks are no evidence at all. Figures of speech and things that only carry a
 * country's name ("French fries", "a Chinese phone", "like a London bus") say nothing about where it plays.
 */
const B = "(?<![\\u0980-\\u09ff])";
type Hint = [id: string, strong: string, weak?: string, bn?: string];
const HINTS: Hint[] = [
  ["bd", "Bangladesh|Dhaka|Chattogram|Chittagong|Sylhet|Khulna|Rajshahi|Barishal|Cox'?s Bazar|Sundarbans?|Gulshan|Dhanmondi|Mirpur|Sadarghat|taka|৳", "rickshaws?|biryani|lungi|tiffin", "বাংলাদেশ|ঢাকা(?!ই)|চট্টগ্রাম|সিলেট|খুলনা|রাজশাহী|বরিশাল|কক্সবাজার|সুন্দরবন|গুলশান|ধানমন্ডি|মিরপুর|সদরঘাট"],
  ["us", "USA|U\\.S\\.A?\\.?|United States|America|New York|NYC|Manhattan|Brooklyn|Queens, NY|the Bronx|Los Angeles|Hollywood|Chicago|Houston|Dallas|Austin|Texas|Boston|Miami|Florida|Seattle|San Francisco|San Diego|California|Las Vegas|Nevada|Denver|Colorado|Atlanta|Ohio|Kansas|Nebraska|Iowa|Michigan|Detroit|Minnesota|Wisconsin|Alaska|Hawaii|New Orleans|Louisiana|Tennessee|Nashville|Kentucky|Alabama|Arizona|Oregon|Montana|Wyoming|New Jersey|Philadelphia|Pennsylvania|Washington,? D\\.?C\\.?|Yellowstone|the FBI|the IRS|the DMV|Super Bowl|Fourth of July|state trooper", "\\$\\s?\\d[\\d.,]*|dollars?|diner|sidewalk|mailbox|middle school|high school|soccer mom|driveway|\\bMom\\b|sophomore|grade", "আমেরিকা|যুক্তরাষ্ট্র|নিউ ?ইয়র্ক|নিউ ?ইয়র্ক|শিকাগো|লস ?অ্যাঞ্জেলেস|ক্যালিফোর্নিয়া|ক্যালিফোর্নিয়া|টেক্সাস|ফ্লোরিডা|ওয়াশিংটন|ওয়াশিংটন"],
  ["gb", "UK|U\\.K\\.|United Kingdom|Britain|England|Scotland|Wales|London|Manchester|Liverpool|Birmingham|Leeds|Glasgow|Edinburgh|Cardiff|Belfast|Bristol|Cornwall|Yorkshire|Newcastle|Brighton|Oxford|Cambridge|Devon|Essex|Kent|the NHS|the BBC|Buckingham Palace|Big Ben|the Tube|£\\s?\\d[\\d.,]*|quid|GCSEs?|A-levels", "\\bMum\\b|pub|high street|corner shop|chippy|council (?:flat|estate)|petrol station|bin day|English pub|British pub|lorry|bloke", "যুক্তরাজ্য|ইংল্যান্ড|লন্ডন|ম্যানচেস্টার|বার্মিংহাম|স্কটল্যান্ড"],
  ["in", "India|Mumbai|Delhi|Kolkata|Bengaluru|Bangalore|Chennai|Hyderabad|Goa|Jaipur|Kerala|Punjab", "₹\\s?\\d[\\d.,]*|rupees?|auto ?rickshaw", "ভারত|কলকাতা|দিল্লি|মুম্বাই|চেন্নাই"],
  ["ng", "Nigeria|Lagos|Abuja|Kano|Ibadan|Port Harcourt|₦\\s?\\d[\\d.,]*|naira", "danfo|jollof|okada", "নাইজেরিয়া|নাইজেরিয়া"],
  ["pk", "Pakistan|Karachi|Lahore|Islamabad|Peshawar", undefined, "পাকিস্তান|করাচি|লাহোর"], ["lk", "Sri Lanka|Colombo", undefined, "শ্রীলঙ্কা"], ["np", "Nepal|Kathmandu|Everest", undefined, "নেপাল|কাঠমান্ডু"],
  ["ie", "Ireland(?! Baldwin)|Dublin|Galway|the Garda"], ["ca", "Canada|Toronto|Vancouver|Montreal|Ottawa|Calgary", undefined, "কানাডা|টরন্টো"], ["au", "Australia|Sydney (?:Harbour|Opera House|suburbs?|beach|street)|(?<=in |to |from )Sydney|Melbourne|Brisbane|Perth|Bondi|the Outback", "arvo|ute", "অস্ট্রেলিয়া|অস্ট্রেলিয়া|সিডনি|মেলবোর্ন"],
  ["nz", "New Zealand|Auckland|Queenstown"], ["za", "South Africa|Johannesburg|Cape Town|Durban|Soweto", "rand|braai"], ["ke", "Kenya|Nairobi|Mombasa", "matatu"], ["gh", "Ghana|Accra|Kumasi"], ["sg", "Singapore", undefined, "সিঙ্গাপুর"], ["ph", "the Philippines|Manila|Cebu"],
  ["ae", "Dubai|Abu Dhabi|the Emirates|UAE", undefined, "দুবাই|আবুধাবি"], ["sa", "Saudi Arabia|Riyadh|Jeddah|Mecca|Medina", undefined, "সৌদি|রিয়াদ|রিয়াদ|জেদ্দা|মক্কা|মদিনা"],
  ["fr", "France|(?<=in |to |from |of )Paris|Marseille|Eiffel Tower|the Louvre", undefined, "ফ্রান্স|প্যারিস"], ["de", "Germany|Berlin|Munich|Hamburg", undefined, "জার্মানি|বার্লিন"], ["it", "Italy|Rome|Venice|Milan|Naples|Tuscany", undefined, "ইতালি|রোমে|ভেনিস"], ["es", "Spain|Madrid|Barcelona|Seville", undefined, "স্পেন"],
  ["jp", "Japan|Tokyo|Kyoto|Osaka|Mount Fuji", undefined, "জাপান|টোকিও"], ["cn", "(?<=in |to |from |across )China|Beijing|Shanghai|Shenzhen|the Great Wall", undefined, "বেইজিং|চীনে(?!র)"], ["br", "Brazil|Rio de Janeiro|São Paulo|Sao Paulo", undefined, "ব্রাজিলে"], ["mx", "Mexico(?! ?-)|Cancún|Oaxaca"],
  // (a country that is also a bird, or a man's name, has to be somewhere somebody is)
  ["eg", "Egypt|Cairo|the Nile|Giza", undefined, "মিশরে|কায়রো|কায়রো"], ["tr", "Türkiye|Istanbul|Ankara|(?<=(?:in|to|from|across) )Turkey(?! (?:sandwich|breast|leg|soup|and))", undefined, "তুরস্কে|ইস্তাম্বুল"],
];
/** said, not there: a comparison, a dream of it, a thing that carries the name */
const NOT_THERE: RegExp[] = [
  /\b(?:like|as if|as though)\b[^.,;!?\n]*|\b(?:bigger|smaller|louder|colder|hotter|busier|worse|better|longer) than\b[^.,;!?\n]*|(?:\S+\s+){1,3}(?:মতো|মতন)(?=\s|$|[।,.])/gi,
  /\b(?:dream(?:s|t|ed|ing)? (?:of|about)|wants? to (?:go|move|fly|travel) to|poster of|postcard (?:of|from)|map of|book about|film about|movie about|call(?:s|ed)? from|never been to|always wanted to see)\b[^.,;!?\n]*/gi,
  /\b(?:New York|Chicago|London|Boston|Philadelphia|Kansas City|Texas|Kentucky|Hawaiian|Manchester|Oxford|Cambridge|Bristol|Paris|Berlin|Yorkshire|Cornish|Kent)[- ](?:cheesecake|pizza|style|fog|dry gin|broil|terrier|cream|cheese|cream pie|steak|toast|barbecue|bbq|fried|shoes?|shirt|comma|united|city fan|pudding|bus toy|times)\b/gi,
  // people called after a place
  /\b(?:Miss|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Aunt|Uncle|Coach|Officer|Professor)\s\p{Lu}\p{L}+/gu,
  /^[ \t]*(?:Austin|Dallas|Brooklyn|Chelsea|Paris|London|Sydney|Florence|Georgia|Carolina|Virginia|Kent|Devon|Boston|Milan|Savannah|Phoenix|Denver|Houston)\s*(?:\([^)\n]*\))?\s*:/gim,
  /\b(?:Austin|Dallas|Brooklyn|Paris|Sydney|Kent|Devon|Milan|Denver|Houston)(?=(?:'s)? (?:says?|said|runs?|ran|looks?|walks?|sits?|stands?|opens?|turns?|smiles?|laughs?|and I|is (?:my|a|the|late|angry|happy|sad|here|back|gone)|was (?:my|late|angry)|(?<='s )(?:late|here|back|gone|angry|right|wrong|not|my)|took|takes|grabs?|asks?|asked|whispers?|shouts?|has|had|wants?)\b)/g,
];
const RX = HINTS.map(([id, strong, weak, bn]) => ({
  id,
  // place names are written with a capital; "polish", "turkey", "china plate" are not places
  strong: new RegExp(`(?<![\\p{L}\\d])(?:${strong})(?![\\p{L}])${bn ? `|${B}(?:${bn})` : ""}`, "gu"),
  weak: weak ? new RegExp(`(?<![\\p{L}\\d])(?:${weak})(?![\\p{L}])`, "gu") : null,
}));

export type Named = { country: string; points: number; place?: string };
/** The country the words name, or null. Strong words in a heading or a "place" row weigh the same as in a sentence. */
export function countryIn(text: string): Named | null {
  const t = NOT_THERE.reduce((s, r) => s.replace(r, (m) => " ".repeat(m.length)), text.normalize("NFC"));
  const all = RX.map(({ id, strong, weak }) => {
    const s = [...new Set([...t.matchAll(strong)].map((m) => m[0]))], k = weak ? new Set([...t.matchAll(weak)].map((m) => m[0].replace(/[\d.,\s]/g, "").toLowerCase())).size : 0;
    const sure = s.length ? 3 * s.length + k : k;
    return { country: id, points: sure, place: s.find((x) => /^\p{Lu}\p{L}/u.test(x) && !/^the /.test(x)), at: s.length ? t.search(strong) : t.length };
  }).filter((x) => x.points >= 3).sort((a, b) => b.points - a.points || a.at - b.at);
  // (two countries named equally often: the first one named is where it begins)
  const hit = all[0]; return hit ? { country: hit.country, points: hit.points, ...(hit.place ? { place: hit.place } : {}) } : null;
}

const SETTING: [RegExp, "city" | "suburb" | "town" | "village" | "coast" | "wild"][] = [
  [/\b(?:suburb\w*|cul-de-sac|driveway|backyard)\b/i, "suburb"], [/\b(?:beach|seaside|harbou?r|surf\w*|pier|coast\w*)\b|সৈকত|সমুদ্রের পাড়/i, "coast"], [/\b(?:campsite|woods|forest|desert|mountains?|wilderness|ski slope|jungle)\b|জঙ্গল|মরুভূমি/i, "wild"],
  [/\b(?:village|farmhouse|farm)\b|গ্রাম/i, "village"], [/\b(?:small town|high street|market town)\b/i, "town"], [/\b(?:city|downtown|subway|skyscraper|apartment)\b|শহর/i, "city"],
];
export const settingIn = (text: string) => SETTING.find(([r]) => r.test(text))?.[1] ?? "none";
/** "in 1987", "1987 সালে": a year the story is set in, only where it is said as one */
export function yearIn(text: string): number | null {
  const m = text.match(/\b(?:in|since|summer of|winter of|spring of|autumn of|year is|it is|it's|,)\s(1[5-9]\d\d|20[0-4]\d)\b(?!\s[a-z]+s\b)/i) ?? text.match(/(?:^|\s)([১২][০-৯]{3}|1[5-9]\d\d|20[0-4]\d)\s?(?:সাল|সন)/u);
  if (!m) return null;
  return Number(m[1].replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))));
}
export const seasonIn = (text: string): "winter" | "autumn" | "summer" | "spring" | undefined => (/\b(?:snow(?:s|ing|y|ed)?|winter|Christmas)\b/i.test(text) ? "winter" : /\b(?:autumn|Halloween|Thanksgiving|fall leaves)\b/i.test(text) ? "autumn" : /\b(?:summer|heatwave)\b/i.test(text) ? "summer" : /\b(?:spring (?:morning|day|term|break)|Easter)\b/i.test(text) ? "spring" : undefined);
export const imaginary = (text: string): boolean => /\b(?:dragons?|wizards?|fairy ?tale|kingdom of|enchanted|elves|once upon a time)\b|রূপকথা|পরীর দেশ|ড্রাগন/i.test(text);
