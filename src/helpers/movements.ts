// A symphony's movements on the player's timeline. Start times live with the
// recording (media.ts), since they belong to that performance; names are copy
// (content/<lang>/symphonies.json "movements").

export type Movement = {
  /** Seconds into the whole track (all parts joined, from its 0:00). */
  start: number;
  /** "II. Andante cantabile con moto" */
  label: string;
};

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** "9:35" or "1:02:03" → seconds; NaN if it isn't a time. */
export const parseTimestamp = (text: string) => {
  if (!/^\d+(:[0-5]\d){1,2}$/.test(text.trim())) return NaN;
  return text
    .trim()
    .split(":")
    .reduce((total, part) => total * 60 + Number(part), 0);
};

/**
 * Movements from start times and names, labelled with `label`
 * (e.g. "{numeral}. {name}"). Undefined unless both are given and line up,
 * so a symphony without timings (or with a typo) just shows no markers.
 */
export const buildMovements = (
  starts: readonly string[] | undefined,
  names: readonly string[] | undefined,
  label: (numeral: string, name: string) => string,
): Movement[] | undefined => {
  if (!starts?.length || starts.length !== names?.length) return undefined;
  const seconds = starts.map(parseTimestamp);
  const valid = seconds.every((s, i) => Number.isFinite(s) && (i === 0 ? s === 0 : s > seconds[i - 1]));
  if (!valid) return undefined;
  return seconds.map((start, i) => ({ start, label: label(NUMERALS[i] ?? String(i + 1), names[i]) }));
};

/** The movement playing at `time`, if the track has any. */
export const movementAt = (movements: readonly Movement[] | undefined, time: number) => {
  if (!movements) return undefined;
  let current: Movement | undefined;
  for (const m of movements) if (m.start <= time) current = m;
  return current;
};
