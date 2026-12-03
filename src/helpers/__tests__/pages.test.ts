import { describe, expect, it } from "vitest";
import {
  CONCERTS_PAGE,
  INTRO_PAGE,
  PAGE_COUNT,
  PLAYBILL_PAGE,
  symphonyPage,
  trackIdForPage,
} from "../pages.ts";
import { odeToJoyTrack, symphonies, symphonyTrackId, tracks } from "../symphonies.ts";

describe("pages", () => {
  it("orders intro, the nine symphonies, concerts, then the programme", () => {
    expect(INTRO_PAGE).toBe(0);
    expect(symphonies.map((_, i) => symphonyPage(i))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([CONCERTS_PAGE, PLAYBILL_PAGE, PAGE_COUNT]).toEqual([10, 11, 12]);
  });

  it("plays Ode to Joy on the intro, concerts and programme pages", () => {
    for (const page of [INTRO_PAGE, CONCERTS_PAGE, PLAYBILL_PAGE]) {
      expect(trackIdForPage(page)).toBe(odeToJoyTrack.id);
    }
  });

  it("plays each symphony on its own page", () => {
    symphonies.forEach((s, i) => {
      expect(trackIdForPage(symphonyPage(i))).toBe(symphonyTrackId(s));
    });
  });

  it("has a playable track for every page", () => {
    const titles = new Set(tracks.map((t) => t.id));
    for (let page = 0; page < PAGE_COUNT; page++) {
      expect(titles.has(trackIdForPage(page)!), `page ${page}`).toBe(true);
    }
  });

  it("has no track outside the pages", () => {
    expect(trackIdForPage(PAGE_COUNT)).toBeUndefined();
  });
});
