import { describe, expect, it } from "vitest";
import { SITE_URL } from "../../src/helpers/site.ts";
import { redirectTarget } from "../oldDomain.ts";

const OLD = "beethoven.storygrapher.app";

describe("redirectTarget", () => {
  it("sends the old address to the same page on SITE_URL", () => {
    expect(redirectTarget(OLD, "/")).toBe(`${SITE_URL}/`);
    expect(redirectTarget(OLD, "/de/sinfonie/5?a=1")).toBe(`${SITE_URL}/de/sinfonie/5?a=1`);
    expect(redirectTarget("Beethoven.Storygrapher.app:443", "/bio")).toBe(`${SITE_URL}/bio`);
  });

  it("serves every other host", () => {
    expect(redirectTarget(new URL(SITE_URL).host, "/")).toBeUndefined();
    expect(redirectTarget("localhost:8080", "/")).toBeUndefined();
    expect(redirectTarget(undefined, "/")).toBeUndefined();
  });

  it("keeps the API working for tabs open on the old address", () => {
    expect(redirectTarget(OLD, "/api/concerts?city=Bonn")).toBeUndefined();
  });

  it("never redirects to another site", () => {
    expect(redirectTarget(OLD, "//evil.example/x")).toBe(`${SITE_URL}//evil.example/x`);
    expect(redirectTarget(OLD, "@evil.example")).toBe(`${SITE_URL}/`);
  });
});
