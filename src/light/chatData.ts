import type { Rng } from "./rng.ts";

const adjectives = [
  "sleepy", "cozy", "moonlit", "rainy", "quiet", "mellow", "tiny", "velvet",
  "sunny", "drowsy", "pastel", "lazy", "foggy", "humble", "dreamy", "soft",
] as const;

const nouns = [
  "sonata", "owl", "cello", "fugue", "teacup", "fox", "piano", "metronome",
  "cloud", "allegro", "maestro", "frog", "bassoon", "scherzo", "kettle", "moth",
] as const;

const pieces = [
  "Moonlight", "Für Elise", "the 5th", "Ode to Joy", "the Pathétique",
  "the 7th", "the Emperor", "the Pastoral",
] as const;

const messages = [
  "this slaps", "studying for 4 hrs now", "beethoven would approve",
  "{piece} lofi when", "hi chat", "rain + this = perfect",
  "anyone else on finals week", "the vinyl crackle tho", "back from coffee",
  "hi {user}!", "chat is so wholesome", "deaf composer, banger beats",
  "lo-fi ludwig", "{piece} goes hard", "brb feeding my cat",
  "first time here, love it", "this is my 3am playlist", "zzz", "same",
  "who else is coding rn", "taking notes to this", "is this {piece}?",
  "vibes", "lofi > everything", "my plants are thriving to this",
  "{user} same tbh", "focus mode: on", "one more chapter then bed",
  "the bass on this", "ludwig on the beat", "can't believe this is {piece}",
  "pomodoro #6 let's go", "good morning from somewhere rainy",
  "gn chat", "hydrate everyone", "this got me through my thesis",
] as const;

// When the visitor is doing most of the talking.
const reactions = [
  "@you is carrying this chat", "who is @you lol", "@you take a breath",
  "mods? 👀", "@you is speedrunning chat", "ok @you we hear you",
  "chat has become the @you show", "@you main character energy",
  "lmao @you", "@you touch grass (respectfully)", "let @you cook",
  "@you are you ok", "wow @you really likes beethoven",
  "@you typing faster than the 9th's finale", "slow mode when",
] as const;

export const makeReaction = (rng: Rng) => rng.pick(reactions);

// Light blues and slates, with purple kept rare (minor accent).
const nameColors = ["#2f86c2", "#4aa3d8", "#2b3440", "#3b9e8f", "#5a6fd6"] as const;
const LILAC_NAME = "#8a72d1";

export type ChatUser = { name: string; color: string };

export const makeUsers = (rng: Rng, count: number): ChatUser[] =>
  Array.from({ length: count }, () => ({
    name: `${rng.pick(adjectives)}_${rng.pick(nouns)}${
      rng.chance(0.5) ? Math.floor(rng.between(10, 100)) : ""
    }`,
    color: rng.chance(0.15) ? LILAC_NAME : rng.pick(nameColors),
  }));

// Cozy/lofi emoji: sent alone, as a little run, or spammed.
const emoji = [
  "🎹", "🎻", "🎶", "🎧", "☕", "🍵", "🌧️", "🌙", "✨", "📚", "💤", "😌",
  "🔥", "💙", "🫶", "🐈", "🌿", "🕯️", "👏", "😭", "🙏", "🥹", "📝", "🎼",
] as const;

// Emoji paired with a few words.
const emojiLines = [
  "{e} vibes {e}", "this is so {e}", "{e}{e} studying", "goodnight {e}",
  "ludwig {e}", "chat {e}", "{e} {piece} {e}", "back with tea {e}",
] as const;

const makeEmojiMessage = (rng: Rng) => {
  const roll = rng.next();
  if (roll < 0.4) return rng.pick(emoji); // one emoji
  if (roll < 0.7) {
    // a short mixed run
    return Array.from({ length: Math.floor(rng.between(2, 5)) }, () => rng.pick(emoji)).join("");
  }
  if (roll < 0.85) return rng.pick(emoji).repeat(Math.floor(rng.between(3, 7))); // spam
  return rng
    .pick(emojiLines)
    .replace("{piece}", rng.pick(pieces))
    .replace(/\{e\}/g, () => rng.pick(emoji));
};

export const makeMessage = (rng: Rng, users: ChatUser[]) =>
  rng.chance(0.25)
    ? makeEmojiMessage(rng)
    : rng
        .pick(messages)
        .replace("{piece}", rng.pick(pieces))
        .replace("{user}", rng.pick(users).name);
