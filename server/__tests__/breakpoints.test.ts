// Here rather than in src/ because it reads a file (Node types live in the
// server/config TypeScript project).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BREAKPOINTS } from "../../src/helpers/breakpoints.ts";

describe("BREAKPOINTS", () => {
  it("matches the --breakpoint-* values in src/index.css", () => {
    const css = readFileSync(new URL("../../src/index.css", import.meta.url), "utf8");
    const fromCss = Object.fromEntries(
      [...css.matchAll(/--breakpoint-(\w+):\s*([\d.]+)rem/g)].map(([, name, rem]) => [
        name,
        Number(rem),
      ]),
    );
    expect(fromCss).toEqual(BREAKPOINTS);
  });
});
