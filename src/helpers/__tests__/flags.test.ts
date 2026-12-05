import { describe, expect, it } from "vitest";
import { parseFlags, resolveFlags } from "../flags.ts";

const defaults = { "new-nav": false, "big-player": true };

describe("parseFlags", () => {
  it("reads names as on and -names as off", () => {
    expect(parseFlags("new-nav, -Big-Player")).toEqual({ "new-nav": true, "big-player": false });
  });

  it("skips blanks and reset", () => {
    expect(parseFlags(",reset,,")).toEqual({});
  });
});

describe("resolveFlags", () => {
  it("falls back to the defaults", () => {
    expect(resolveFlags(defaults, {}).values).toEqual(defaults);
  });

  it("lets the build override a default", () => {
    expect(resolveFlags(defaults, { build: "new-nav,-big-player" }).values).toEqual({
      "new-nav": true,
      "big-player": false,
    });
  });

  it("lets a saved choice beat the build, and the address beat both", () => {
    const build = "-new-nav";
    const saved = JSON.stringify({ "new-nav": true, "big-player": false });
    expect(resolveFlags(defaults, { build, saved }).values).toEqual({ "new-nav": true, "big-player": false });
    expect(resolveFlags(defaults, { build, saved, query: "-new-nav" }).values["new-nav"]).toBe(false);
  });

  it("forgets saved choices on reset", () => {
    const saved = JSON.stringify({ "new-nav": true });
    const r = resolveFlags(defaults, { saved, query: "reset" });
    expect(r.reset).toBe(true);
    expect(r.values["new-nav"]).toBe(false);
  });

  it("ignores a corrupt saved entry", () => {
    expect(resolveFlags(defaults, { saved: "{nope" }).values).toEqual(defaults);
  });
});
