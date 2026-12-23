/** Two made-up little scripts for check-light.ts (nothing from the private stock): the same story told by its words, and by its `effect` data. */
const who = [{ id: "rina", name: "রিনা", kind: "human", gender: "female", age: "young", hair: "long", top: "kameez", bottom: "salwar", extras: [] }, { id: "karim", name: "করিম", kind: "human", gender: "male", age: "adult", hair: "short", top: "shirt", bottom: "trousers", extras: [] }];
const line = (w: string, text: string) => ({ kind: "line", who: w, text, mood: "calm" }), see = (text: string, effect?: string) => ({ kind: "visual", present: ["rina", "karim"], text, ...(effect ? { effect } : {}) });
const story = (id: string, pics: [string, string?][]) => ({
  id, seconds: 30, genres: ["horror"], mode: "dialogue-sketch", title: "আলোর খেলা", logline: "একটা ঘর, এক রাত।", music: "spooky", characters: who, props: [{ id: "mirror", what: "a tall standing mirror" }, { id: "candle", what: "a white candle" }], places: [{ id: "p1", kind: "bedroom", time: "night", detail: "ছোট ঘর" }],
  sections: pics.map(([text, effect], i) => ({ start: i * 5, end: i * 5 + 5, name: `দৃশ্য ${i + 1}`, place: "p1", items: [see(text, effect), line(i % 2 ? "karim" : "rina", ["চলো, এবার ঘুমাই।", "এটা কী হলো?", "দাঁড়াও, একটু দেখি।", "ওটা কে করছে?", "আমি তো এখানেই।", "যাক, বাঁচা গেল।"][i])] })),
});
export const SCRIPT_FORMAT_LIGHT = {
  words: story("S30-901", [["রিনা আর করিম ঘরে দাঁড়িয়ে গল্প করছে।"], ["হঠাৎ পুরো ঘর অন্ধকার হয়ে যায়।"], ["মোমের আলোয় দুজন মুখোমুখি, টেবিলে মোমবাতি।"], ["দেয়ালে রিনার দুইটা ছায়া, দ্বিতীয় ছায়াটা হাত নাড়ছে।"], ["করিম আয়নায় তাকায়, আয়নায় কেউ নেই।"], ["ঘরে আলো ফিরে আসে, দুজন হাসছে।"]]),
  data: story("S30-902", [["রিনা আর করিম ঘরে দাঁড়িয়ে গল্প করছে।"], ["দুজন অন্ধকার ঘরে।", "lights out"], ["টেবিলে মোমবাতি।", "candle lit"], ["রিনার পেছনে ছায়া।", "shadow rina double wave"], ["করিম আয়নার সামনে।", "mirror nobody"], ["ঘরে আলো ফিরে আসে।", "lights on"]]),
};
