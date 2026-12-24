/**
 * The countries a story can play in, as facts: money, help number, school, homes, streets, names. bd, us, gb and "xx"
 * (nowhere named) are drawn; every other one is `drawn: false`: its facts are right, its pictures are the neutral ones,
 * never another country's. Names are first names of three generations and of all the families that live there.
 */
import type { Country } from "./types";

const w = (s: string) => s.split(" ");
const US = {
  m: w("Marcus Dale Hector Wyatt Darnell Kenji Leonard Omar Trent Caleb Desmond Walter Rafael Vince Andre Gil Theo Sanjay Clifford Mateo Jerome Russell Dmitri Elijah Hank Tyrell Vernon Luis Curtis Niko"),
  f: w("Denise Rosa Harper Yolanda Mei Gloria Tasha Brooke Lucia Priya Loretta Nadia Shauna Peggy Camila Joanne Imani Kendra Doris Paige Alma Renee Soo-ah Bernice Tiana Carmen Fay Leila Darlene Quinn"),
};
const GB = {
  m: w("Callum Nigel Imran Alfie Gareth Winston Rhys Dev Clive Hamish Kwame Barnaby Tariq Stuart Leon Ewan Terence Kofi Dylan Graham Rohan Lewis Desmond Piotr Angus Reuben Colin Femi Rory Gethin"),
  f: w("Niamh Bronwen Anjali Maureen Zara Freya Beverley Aisha Isla Pauline Chidi Morag Tamsin Shanice Gwen Hazel Meera Rhiannon Doreen Poppy Yasmin Una Kerry Precious Elsie Carys Joan Farida Hattie Agnieszka"),
};
const BD = {
  m: w("Rafi Karim Jamil Tanvir Shafiq Nayeem Babul Habib Rahim Sumon Kabir Fahim Mizan Selim Bijoy Arup Hasan Masud Rony Tareq"),
  f: w("Mitu Rumana Salma Nila Farzana Shirin Moyna Bithi Jhumur Rokeya Tania Sumi Lipi Nasrin Puja Shila Rina Kakoli Ayesha Mim"),
};

const DRAWN: Country[] = [
  { id: "bd", name: "Bangladesh", money: { sign: "৳", one: "taka", many: "taka" }, side: "left", help: "999", units: "metric", school: { year: "class", food: "tiffin", uniform: "yes" }, home: ["flat", "tin-roofed house"], street: ["rickshaws", "tea stall", "CNG autos"], spelling: "gb", voice: "bn-BD", names: BD, drawn: true },
  { id: "us", name: "the United States", money: { sign: "$", one: "dollar", many: "dollars" }, side: "right", help: "911", units: "us", school: { year: "grade", food: "lunch box", uniform: "no" }, home: ["apartment", "house with a porch and a driveway"], street: ["yellow road lines", "mailboxes", "fire hydrants", "yellow school bus"], spelling: "us", voice: "en-US", names: US, drawn: true },
  { id: "gb", name: "the United Kingdom", money: { sign: "£", one: "pound", many: "pounds" }, side: "left", help: "999", units: "uk", school: { year: "year", food: "packed lunch", uniform: "yes" }, home: ["flat", "brick terraced house"], street: ["brick terraces", "red post box", "corner shop", "high street"], spelling: "gb", voice: "en-GB", names: GB, drawn: true },
  // nowhere named: nothing on the picture says a country
  { id: "xx", name: "nowhere named", money: null, side: "any", help: "for help", units: "asWritten", school: { year: "class", food: "lunch", uniform: "some" }, home: ["flat", "house"], street: ["pavement", "shops", "parked cars"], spelling: "us", voice: "en", names: { m: [...US.m.slice(0, 15), ...GB.m.slice(0, 15)], f: [...US.f.slice(0, 15), ...GB.f.slice(0, 15)] }, drawn: true },
];

/** id | name | sign | one | many | side | help | voice */
const FACTS = `
in|India|₹|rupee|rupees|left|112|en-IN
ng|Nigeria|₦|naira|naira|right|112|en-NG
pk|Pakistan|Rs|rupee|rupees|left|15|en
lk|Sri Lanka|Rs|rupee|rupees|left|119|en
np|Nepal|Rs|rupee|rupees|left|100|en
ie|Ireland|€|euro|euros|left|999|en-IE
ca|Canada|$|dollar|dollars|right|911|en-CA
au|Australia|$|dollar|dollars|left|000|en-AU
nz|New Zealand|$|dollar|dollars|left|111|en-NZ
za|South Africa|R|rand|rand|left|10111|en-ZA
ke|Kenya|KSh|shilling|shillings|left|999|en-KE
gh|Ghana|₵|cedi|cedis|right|112|en
sg|Singapore|$|dollar|dollars|left|999|en-SG
ph|the Philippines|₱|peso|pesos|right|911|en-PH
ae|the Emirates|AED|dirham|dirhams|right|999|en
sa|Saudi Arabia|SAR|riyal|riyals|right|911|en
fr|France|€|euro|euros|right|112|en
de|Germany|€|euro|euros|right|112|en
it|Italy|€|euro|euros|right|112|en
es|Spain|€|euro|euros|right|112|en
jp|Japan|¥|yen|yen|left|110|en
cn|China|¥|yuan|yuan|right|110|en
br|Brazil|R$|real|reais|right|190|en
mx|Mexico|$|peso|pesos|right|911|en
eg|Egypt|E£|pound|pounds|right|122|en
tr|Türkiye|₺|lira|lira|right|112|en`;
const OTHERS: Country[] = FACTS.trim().split("\n").map((row) => {
  const [id, name, sign, one, many, side, help, voice] = row.split("|");
  return { id, name, money: { sign, one, many }, side: side as Country["side"], help, units: "metric", school: { year: "class", food: "lunch", uniform: "some" }, home: ["flat", "house"], street: ["shops", "parked cars"], spelling: ["ph"].includes(id) ? "us" : "gb", voice, names: { m: [], f: [] }, drawn: false, review: "pending" };
});

export const COUNTRIES: Record<string, Country> = Object.fromEntries([...DRAWN, ...OTHERS].map((c) => [c.id, c]));
/** A country's facts; one that is not on file is nowhere named. */
export const countryOf = (id: string): Country => COUNTRIES[id] ?? COUNTRIES.xx;
