import { content } from "./content.ts";
import type { Rng } from "./rng.ts";

// Word lists are copy: content/<lang>/chat.json.
const { adjectives, nouns, pieces, messages, reactions, emojiLines } =
  content.chat.generator;

export const makeReaction = (rng: Rng) => rng.pick(reactions);

// Light blues and slates, with purple kept rare (minor accent).
const nameColors = ["#22679a", "#1d6a62", "#2b3440", "#3f4fb0", "#3d5f7f"] as const;
const LILAC_NAME = "#634bb0";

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
