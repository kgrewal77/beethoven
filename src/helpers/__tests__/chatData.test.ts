import { describe, expect, it } from "vitest";
import { makeMessage, makeReaction, makeUsers } from "../chatData.ts";
import { createRng } from "../rng.ts";

describe("createRng", () => {
  it("repeats the same sequence for the same seed (?seed= gives a repeatable chat)", () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 20 }, a.next);
    expect(Array.from({ length: 20 }, b.next)).toEqual(seqA);
    expect(Array.from({ length: 20 }, createRng(43).next)).not.toEqual(seqA);
  });

  it("stays within its ranges", () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const n = rng.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      const x = rng.between(800, 4000);
      expect(x).toBeGreaterThanOrEqual(800);
      expect(x).toBeLessThan(4000);
      expect(["a", "b", "c"]).toContain(rng.pick(["a", "b", "c"]));
    }
  });
});

describe("chat generator", () => {
  it("makes the requested number of named, coloured users", () => {
    const users = makeUsers(createRng(1), 30);
    expect(users).toHaveLength(30);
    for (const u of users) {
      expect(u.name).toMatch(/^[a-z]+_[a-z]+(\d{2})?$/);
      expect(u.color).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("fills in every placeholder in messages and reactions", () => {
    const rng = createRng(99);
    const users = makeUsers(rng, 30);
    for (let i = 0; i < 2000; i++) {
      expect(makeMessage(rng, users)).not.toMatch(/\{(piece|user|e)\}/);
      expect(makeReaction(rng)).not.toMatch(/\{/);
    }
  });

  it("mentions only real chat users", () => {
    const rng = createRng(5);
    const users = makeUsers(rng, 30);
    const names = new Set(users.map((u) => u.name));
    for (let i = 0; i < 2000; i++) {
      const m = makeMessage(rng, users).match(/^hi (\S+)!$|^(\S+) same tbh$/);
      if (m) expect(names.has(m[1] ?? m[2])).toBe(true);
    }
  });
});
