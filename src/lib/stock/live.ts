import "server-only";
import { composeDraft } from "../drafting";
import { queueFull } from "../draft-queue";
import { HttpError } from "../auth";
import { spendAiCall } from "../usage";
import type { Language, SceneTimeline, TemplateId } from "../../remotion/schema";
import { GENRES, type Genre } from "./genres";

/**
 * A story written on the spot, for a user who has seen every ready one for their choice (or wants another language).
 * Asked for "a horror story", a model writes the same few stories again and again; so each one starts from a person,
 * an object, a place and a turn drawn at random here. Written by the same models as any idea, and counted like one.
 */
export const LEADS = [
  "a tea-stall owner who never forgets a debt", "a lift operator in a twelve-storey building", "a wedding photographer on his last job", "a school peon who rings the bell", "a retired postman", "a girl selling flowers at a traffic light", "a night nurse", "a rickshaw painter", "a grandmother learning to text", "a boy who repairs umbrellas",
  "a bank cashier with a perfect record", "a ferry ticket seller", "a housemaid who can read faces", "twin brothers who share one phone", "a village doctor without a degree", "a librarian nobody visits", "a delivery rider on a borrowed bike", "a tailor with failing eyes", "a radio jockey on the midnight show", "a landlord who counts the light bulbs",
  "a new bride in a huge joint family", "a mechanic who talks to engines", "a private tutor paid in meals", "a fisherman who fears water", "a building guard with a whistle", "a cook who feeds forty students", "a mother waiting for a call from abroad", "a student who sells his exam notes", "a barber who gives advice", "a man who glues kites all winter",
  "a bus conductor with a golden memory", "a sign painter who cannot spell", "a cobbler outside a mosque gate", "a little sister who keeps accounts", "a wedding cook in a hurry", "a honey collector afraid of bees", "a security camera operator", "an ex-goalkeeper who teaches maths", "a pharmacist on the late shift", "a boatman at a ferry crossing",
  "a job seeker in a borrowed tie", "a grandfather with three alarm clocks", "a street magician", "a mobile repair boy", "a call-centre worker with a calm voice", "a potter with a cracked wheel", "a girl who collects lost keys", "a ticket checker on the slow train", "a vegetable seller who sings his prices", "an apartment committee president",
  "a keeper of one old elephant", "a lonely chess player", "a brick-kiln clerk", "a woman who drives a school van", "a puppeteer", "a baker who wakes at three", "a village mediator", "a scrap dealer who reads old diaries", "a newspaper hawker", "a dentist afraid of pain", "a lighthouse caretaker", "a girl who draws people in the park", "a weaver", "a scooter driver studying law",
] as const;
export const OBJECTS = [
  "a steel tiffin box", "a wall clock that runs backwards", "a single slipper", "a wedding invitation with the wrong name", "a red umbrella", "a bunch of unlabelled keys", "an old button phone", "a jar of mango pickle", "a train ticket for yesterday", "a school medal", "a torn hundred-taka note", "a cassette with no label", "a mirror with a cloth over it", "a bicycle bell", "a hand-knitted sweater", "a locked tin trunk",
  "a plate of cold food", "a cake with a name misspelt", "a water pump", "a hurricane lamp", "a photograph with one face cut out", "a new pair of glasses", "a lift button", "a handkerchief with initials", "a shopping list", "a sack of rice", "a toy bus", "a prescription nobody can read", "a cooker that whistles too early", "a ludo board with a missing piece", "a wooden walking stick", "a voice recorder",
  "a wrist watch that stopped", "a borrowed sari", "a parcel with no sender", "a goat with a ribbon", "a kite with writing on it", "a matchbox", "a broken doorbell", "a visitors' register", "a spare helmet", "a pot of money plant", "a net mended with red thread", "an answer sheet with no name", "a loudspeaker", "a glass of milk", "a blue ink pen", "a set of false teeth", "a mosquito net", "a television remote without batteries",
  "a street map drawn by hand", "a tea cup with a chip", "a satchel that is too heavy", "a seat with a scarf on it", "a ring too small for anyone", "a rubber stamp", "a hospital wristband", "a bag of guavas", "a silk scarf", "a ladder", "a cooking spoon", "a raffle ticket stub", "a paper boat", "a lost shoe-lace", "an empty picture frame",
] as const;
export const PLACES = [
  "a launch terminal at dusk", "a rooftop with drying clothes", "the last compartment of a night train", "a stairwell with one working bulb", "a crowded kitchen before a wedding", "a tea stall in the rain", "a closed school", "a village courtyard", "a barber shop", "a bus stuck in traffic", "a hospital corridor", "a paddy field at noon", "a pharmacy at midnight", "a two-room flat during load-shedding", "a fish market at dawn", "a police station bench",
  "a playground after a match", "a river bank in fog", "a printing shop", "a tailor's shop before Eid", "an exam hall", "a petrol pump", "a cinema that is about to close", "a guest room nobody uses", "a railway crossing", "a pond behind the house", "a lift between two floors", "a sweet shop", "a construction site at night", "a bus counter", "a hostel dining room", "a repair shop full of old radios",
  "a graveyard road", "a flower market", "a hilltop tea garden", "a chicken farm", "a small post office", "a wedding stage", "a boat in the middle of the river", "a job interview room", "a footbridge", "a library", "a courtyard under a jackfruit tree", "a flooded lane", "a village fair", "a photo studio", "a cold storage", "a balcony facing another balcony", "a cricket field", "a mango orchard at night", "a grocery shop",
  "an office after everyone has left", "a parking garage", "a veranda during a storm", "a maternity ward waiting room", "a salt field", "a book fair stall", "a laundry", "a brick path in a bamboo grove", "a bakery before sunrise", "a computer training centre", "a rented room with a shared wall", "a ferry deck", "a clinic for animals",
] as const;
export const TURNS = [
  "the person giving the warning is the danger", "the thing they were hiding was a gift", "the wrong address was the right one", "the one who laughed first pays last", "the stranger already knew the family", "the lie turns out to have been true all along", "the reward was the problem", "they were both keeping the same secret", "the quiet one had planned everything", "the thing was never lost", "the person they were waiting for was there from the start", "a small politeness opens the big door",
  "the shortcut takes them back to the beginning", "the help came from the one they had insulted", "the rule applies to the one who made it", "the noise was a call for help", "the thief came to return something", "the older one is the beginner", "what looked like greed was care", "the photograph was taken today", "the answer was in the question", "the debt had been paid long ago", "the test was a different test", "they were talking about two different people", "the winner gives the prize away for a reason",
  "the machine was not broken", "the guest was the owner", "the child was protecting the adult", "the joke was a goodbye", "the last one in line gets the only thing worth having", "the enemy did it for them every single day", "what they feared was afraid of them", "the promise is kept in the wrong way", "the door was open all the time", "the one being taught is the teacher", "the message was meant for someone else", "silence was the answer", "the price goes up because they bargained",
  "the thing they threw away is what they need", "the witness was asleep, and that is the clue", "the disguise worked on the wrong person", "the copy is more honest than the original", "the hurry made them late by exactly one day", "the favour was asked for by the one who gives it", "the empty seat was taken", "the habit everyone hated saves them", "the voice on the phone is in the same room", "the apology arrives before the mistake", "the number was counted wrong by one, and that one matters", "the loser had been letting them win",
  "the bad news was old news", "the plan works, on the planner", "the cure was the company", "the trap catches the one who set it", "the only one who believed was the one who was joking", "the gift goes round and comes back", "the person who left never went far", "the map was drawn from the end", "the light was on for someone else", "they both sold what the other needed", "the name on the list was their own", "the smallest one carried the most",
] as const;

const any = <T>(list: readonly T[], rnd: () => number): T => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
/** The starting point of one live story, as the idea the writers get. No genre chosen: one is drawn too. */
export function liveIdea(chosen: readonly Genre[], rnd: () => number = Math.random): { topic: string; genres: Genre[] } {
  const genres = chosen.length ? chosen.slice(0, 3) : [any(GENRES, rnd)];
  return {
    genres: [...genres],
    topic: `Write a ${genres.join(" and ")} story set in Bangladesh. The main person is ${any(LEADS, rnd)}. An object that matters in it is ${any(OBJECTS, rnd)}. It happens at ${any(PLACES, rnd)}. The turn of the story: ${any(TURNS, rnd)}. Find your own story in these; do not explain the turn, let it be seen. Give the people ordinary Bangladeshi names that fit them.`,
  };
}

export async function liveGenreStory(userId: string, o: { template: TemplateId; language: Language; seconds: number; genres: readonly Genre[] }, opts: { tag?: string; ticket?: string } = {}): Promise<{ timeline: SceneTimeline; source: string }> {
  if (queueFull()) throw new HttpError(503, "Very many people are writing scripts right now. Please try again in a few minutes.");
  await spendAiCall(userId, "draft");
  const { topic, genres } = liveIdea(o.genres);
  const made = await composeDraft({ topic, template: o.template, language: o.language, targetSeconds: o.seconds, as: "idea", genres }, opts);
  // our own idea needs no answer from the user: a question back is a failed try
  if (made.kind === "question") throw new HttpError(503, "The AI writer is not answering right now. Please try again in a minute.");
  return made;
}
