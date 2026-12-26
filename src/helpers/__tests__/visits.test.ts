import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GITHUB_URL, LINKEDIN_URL } from "../site.ts";
import { createVisit, PAGE_SETTLE_MS, profileFor, referrerHost, refFrom, withoutRef } from "../visits.ts";

describe("reading the address", () => {
  it("reads the tag, ignoring malformed ones", () => {
    expect(refFrom("?ref=Acme")).toBe("acme");
    expect(refFrom("?seed=4&ref=acme-cv_2")).toBe("acme-cv_2");
    expect(refFrom("?ref=")).toBeUndefined();
    expect(refFrom("?ref=a%40example.com")).toBeUndefined();
    expect(refFrom("")).toBeUndefined();
  });

  it("removes only the tag", () => {
    expect(withoutRef("?ref=acme")).toBe("");
    expect(withoutRef("?seed=4&ref=acme&flags=a,b")).toBe("?seed=4&flags=a,b");
  });

  it("keeps the referring host only, never our own", () => {
    expect(referrerHost("https://www.linkedin.com/in/x?y=1", "me.dev")).toBe("www.linkedin.com");
    expect(referrerHost("https://me.dev/bio", "me.dev")).toBeUndefined();
    expect(referrerHost("", "me.dev")).toBeUndefined();
  });

  it("knows the profile links", () => {
    expect(profileFor(GITHUB_URL)).toBe("github");
    expect(profileFor(LINKEDIN_URL)).toBe("linkedin");
    expect(profileFor("https://example.com/")).toBeUndefined();
  });
});

describe("createVisit", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("counts the landing, pages stopped at and clicks, once each", () => {
    const send = vi.fn();
    const source = { visit: "v1", ref: "acme" };
    const visit = createVisit(send, source, "/");
    visit.page("/"); // where they landed
    visit.page("/symphony/1"); // flipped past
    visit.page("/bio");
    vi.advanceTimersByTime(PAGE_SETTLE_MS);
    visit.page("/");
    visit.page("/bio");
    vi.advanceTimersByTime(PAGE_SETTLE_MS);
    visit.click("github");
    visit.click("github");
    expect(send.mock.calls.map(([e]) => e)).toEqual([
      { ...source, event: "visit", page: "/" },
      { ...source, event: "page", page: "/bio" },
      { ...source, event: "click", page: "/bio", target: "github" },
    ]);
  });
});
