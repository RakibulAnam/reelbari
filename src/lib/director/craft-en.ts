/**
 * The writer's craft (craft.ts) as an English reel gets it: the same rules, with English lines where the Bangla ones
 * teach by example, and worked examples of their own. A model writes in the world and the tongue it is shown.
 *   englishCraft(craftFor("dialogue-sketch", budget))   nothing in it is in Bangla any more
 * A pair whose Bangla side craft.ts no longer has does nothing; what is still Bangla after all pairs is taken out.
 */
const PAIRS: [string | RegExp, string][] = [
  // worked examples: whole stories, one for each way of telling
  [/30 seconds, engine karma:\n[\s\S]*?The same story in 15 seconds([^\n]*)\n[\s\S]*?রোল বত্রিশ\?\n[^\n]*$/m, `30 seconds, engine karma:
1. [narrator] That night, Danny the burglar picked the wrong house.
2. [narrator] It belonged to Mrs Porter, who had taught maths for forty years.
3. [narrator] He had one hand in the drawer when a torch clicked on.
4. [Mrs Porter] Danny Webb? Back row, by the window?
5. [Danny] Yes, miss. Good evening, miss.
6. [narrator] He took nothing that night. He left with homework.
7. [Mrs Porter] Page ninety. And use the door this time.
The same story in 15 seconds$1
1. [narrator] That night, Danny the burglar broke into his old maths teacher's house.
2. [Mrs Porter] Danny Webb? Back row, by the window?
3. [Danny] Yes, miss. Is this about the homework?`],
  [/30 seconds, engine escalating-lie\.[\s\S]*?আগে বসেন। মিষ্টি খাবেন\?/, `30 seconds, engine escalating-lie. Twist hidden until the end: the mother is at the game.
1. [Mom] You're at the library? Then who is yelling "strike three"?
2. [Leo] That's… the librarian. She's very strict.
3. [Mom] Good. Put her on.
4. [Leo] Hello, ma'am. Leo is a lovely boy. Very quiet.
5. [Mom] Thank you. Why does your voice crack like a teenager's?
6. [Leo] It's… the dust. From the books. Got to go!
7. [Mom] Go. And wave. I'm behind the umpire.
The same sketch in 15 seconds (one situation, one turn, still complete):
1. [Mom] You're at the library? Then who is yelling "strike three"?
2. [Leo] That's… the librarian, Mom.
3. [Mom] Turn around. I'm behind the umpire.
30 seconds, engine status-reversal. Callback: "Need a hand with that?" comes back with the power turned over.
1. [Mr Hale] Still fixing your own car, neighbour? Mine is brand new.
2. [Ana] It starts every morning. That's all I ask of it.
3. [Mr Hale] Need a hand with that? I know a good scrapyard.
4. [narrator] One winter later. The same driveway.
5. [Mr Hale] Ana… it just says "updating". I'm late for my own wedding.
6. [Ana] Get in the old one. Need a hand with that bow tie?`],
  [/30 seconds:\n1\. \[narrator\] পেঁয়াজ[\s\S]*$/, `30 seconds:
1. [narrator] The onion isn't making you cry. It's defending itself.
2. [narrator] When the knife goes in, its cells burst and let out a gas.
3. [narrator] The gas meets the water in your eye and turns into a weak acid.
4. [narrator] Your eye thinks there's a fire, so it sends in the hoses.
5. [narrator] Chill the onion first, and less gas gets away.
6. [narrator] So those aren't tears. They're a false alarm.
The same in 15 seconds (the fact, the reason through one picture, the takeaway):
1. [narrator] The onion isn't making you cry. It's defending itself.
2. [narrator] Cut it, and a gas drifts up and turns to acid in your eye.
3. [narrator] So those aren't tears. They're a false alarm.`],
  [/1\. \[রাসেল\][\s\S]*$/, `1. [Russ] Four days to payday. My wallet is a museum.
2. [Russ] I skipped my morning coffee. By noon the barista called to ask if I was ill.
3. [Russ] My friend said, lunch is on you. I said, so is the bill.
4. [Russ] I walked home. My doctor says walking is good. My doctor drives.
5. [Russ] And then I got paid! …So did my landlord.`],
  // the rules' own examples
  [`"তুই পারবি? আমরা তিনজনই তো পারলাম না!"`, `"You think you can? All three of us failed!"`], [`"চাচা বললেন"`, `"the old man said"`],
  [/- SPOKEN BANGLA WITH RHYTHM:[^\n]*/, `- SPOKEN ENGLISH WITH RHYTHM: the way people really talk and tell stories: contractions, short sentences, a small word where it is natural (oh, come on, wait, what). Never bookish words (thus, moreover, whilst), never a slogan.`],
  [`(৳৩০-এর চা, তিন তলার আন্টি, রাত ২টার লোডশেডিং)`, `(a nine-dollar sandwich, the man from flat 3B, a phone at two in the morning)`], [`("কী বলছ!")`, `("No way!")`], [`("আমি তো চোখ বন্ধ করেই জিতে গেলাম!")`, `("I won with my eyes closed!")`], [/"শিক্ষা:"/g, `"the moral is"`],
  [`(ছিল, গেল, মারল, পারল না)`, `(was, went, hit, could not)`], [`tells it at a tea stall`, `tells it at a kitchen table`], [`("ব্যাপারটা মজার ছিল")`, `("it was a funny thing")`], [`("সে ভাবল, এবার জিতবে")`, `("he thought, this time I'll win")`], [`("পাঁচ তারকা ফ্লপ!", "আজ চরম বিপদ!")`, `("Five-star flop!", "Total disaster today!")`],
  [`("মতিন চোর সেই রাতে ভুল বাড়িতে ঢুকেছিল।")`, `("That night, Danny the burglar picked the wrong house.")`], [`"একদিন এক গ্রামে…"`, `"Once upon a time…"`], [`("মেলায় একটা খেলা ছিল: রিং ছুড়ে বোতলের গলায় পরাতে পারলেই পুরস্কার।")`, `("There was one game at the fair: throw a ring over a bottle and you win a prize.")`],
  [`("বড় ভাই সুতো ছাড়ল। প্রথম টানেই তার ঘুড়ি ভোকাট্টা।")`, `("The big brother let out his line. One tug, and his kite was gone.")`], [`("বাকি দুজনেরও একই দশা হলো")`, `("and the other two did no better")`], [`("পরের শুক্রবার, অফিস পিকনিক।")`, `("The next Friday, at the office picnic.")`], [`("এক টানে তিনটা ঘুড়ি।")`, `("One tug. Three kites.")`],
  [`(a "জামাই", "মামা", "ভাই, রুই কত?", "স্যার")`, `(a "Dad", "Coach", "Doctor", "How much for the bike?")`], [`"একদিন…"`, `"One day…"`], [`("দশ বছর পর।")`, `("Ten years later.")`], [`"আজ আমরা জানব"`, `"Today we will learn"`], [`("ক্লান্তির সংকেত", not "রিসেপ্টর ব্লক")`, `("the tired signal", not "receptor blocking")`],
  [`(আপনি/তুমি)`, `("you")`], [`"তাই আমাদের উচিত…"`, `"So we should all…"`], [`("ব্যাচেলর মানুষ, মাসের বিশ তারিখ…")`, `("I live alone, and it's the twentieth…")`], [`"চাচা, এবার আপনি পানি চাইবেন।"`, `"Now you ask for the water."`], [`"আব্বা, কাল থেকে ছাতাটা আমি ধরব।"`, `"Dad, tomorrow I'm holding the umbrella."`],
  [`the word "ভালোবাসি"`, `the words "I love you"`], [`(boss, landlord, aunty, topper, the star player)`, `(boss, landlord, head teacher, the star player)`], [/a real Bangladeshi daily pain \([^)]*\)/, `a real daily pain (a printer, a queue, a password, a rising price, the guest who will not leave)`],
];
const BANGLA = /[\u0980-\u09ff]/u;

export function englishCraft(craft: string): string {
  const t = PAIRS.reduce((s, [a, b]) => (typeof a === "string" ? s.replace(a, () => b) : s.replace(a, b)), craft);
  // a new Bangla example somebody adds to craft.ts later is left out until it has its pair here
  return BANGLA.test(t) ? t.replace(/\s*\([^()\n]*[\u0980-\u09ff][^()\n]*\)/gu, "").replace(/["“][^"“”\n]*[\u0980-\u09ff][^"“”\n]*["”]/gu, "").replace(/[\u0980-\u09ff]+/gu, "") : t;
}
