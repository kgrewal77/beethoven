/** Seeded PRNG (mulberry32): same seed, same sequence. Returns [0, 1). */
export const createRng = (seed: number) => {
  let a = seed | 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)],
    between: (lo: number, hi: number) => lo + next() * (hi - lo),
    chance: (p: number) => next() < p,
  };
};

export type Rng = ReturnType<typeof createRng>;

/** `?seed=123` gives a repeatable chat; otherwise a fresh one each visit. */
export const seedFromUrl = () =>
  Number(new URLSearchParams(location.search).get("seed")) || Date.now();
