import { describe, expect, it } from "vitest";
import english from "../../content/en/symphonies.json";
import { media } from "../media.ts";
import { buildMovements, movementAt, parseTimestamp } from "../movements.ts";

const label = (numeral: string, name: string) => `${numeral}. ${name}`;

describe("parseTimestamp", () => {
  it("reads m:ss and h:mm:ss", () => {
    expect(parseTimestamp("0:00")).toBe(0);
    expect(parseTimestamp("9:35")).toBe(575);
    expect(parseTimestamp("19:18")).toBe(1158);
    expect(parseTimestamp("1:02:03")).toBe(3723);
    expect(parseTimestamp(" 09:35 ")).toBe(575);
  });

  it("rejects anything else", () => {
    for (const bad of ["", "9", "9:5", "9:60", "end", "9.35", "-1:00"]) {
      expect(parseTimestamp(bad), bad).toBeNaN();
    }
  });
});

describe("buildMovements", () => {
  it("pairs starts with names and numbers them", () => {
    expect(buildMovements(["0:00", "9:35"], ["Adagio", "Andante"], label)).toEqual([
      { start: 0, label: "I. Adagio" },
      { start: 575, label: "II. Andante" },
    ]);
  });

  it("gives nothing when the data is missing or doesn't line up", () => {
    expect(buildMovements(undefined, ["A"], label)).toBeUndefined();
    expect(buildMovements(["0:00"], undefined, label)).toBeUndefined();
    expect(buildMovements(["0:00", "1:00"], ["A"], label)).toBeUndefined();
    expect(buildMovements(["0:05", "1:00"], ["A", "B"], label)).toBeUndefined(); // must start at 0
    expect(buildMovements(["0:00", "2:00", "1:00"], ["A", "B", "C"], label)).toBeUndefined(); // out of order
    expect(buildMovements(["0:00", "nope"], ["A", "B"], label)).toBeUndefined();
  });
});

describe("movementAt", () => {
  const movements = buildMovements(["0:00", "9:35", "15:21"], ["A", "B", "C"], label);

  it("finds the movement playing at a time, boundaries included", () => {
    expect(movementAt(movements, 0)?.label).toBe("I. A");
    expect(movementAt(movements, 574.9)?.label).toBe("I. A");
    expect(movementAt(movements, 575)?.label).toBe("II. B");
    expect(movementAt(movements, 5000)?.label).toBe("III. C");
  });

  it("is undefined for a track without movements", () => {
    expect(movementAt(undefined, 10)).toBeUndefined();
  });
});

// Guards the data as timings are added: a typo would otherwise just hide the
// markers for that symphony.
describe("movement data", () => {
  it("has a name for every start time, and valid times, for each recording", () => {
    media.forEach((m, i) => {
      const item = english.items[String(i + 1) as keyof typeof english.items];
      const names = "movements" in item ? item.movements : undefined;
      if (!m.movements && !names) return;
      expect(buildMovements(m.movements, names, label), `Symphony ${i + 1}`).toBeDefined();
    });
  });
});
