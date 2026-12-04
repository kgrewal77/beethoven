import { describe, expect, it, vi } from "vitest";
import { fetchPlaces, nextIndex, placeDetail, placeText } from "../places.ts";

const springfield = { city: "Springfield", region: "Illinois", country: "US" };

describe("nextIndex", () => {
  it("starts at the first going down and the last going up", () => {
    expect(nextIndex(-1, 1, 5)).toBe(0);
    expect(nextIndex(-1, -1, 5)).toBe(4);
  });

  it("wraps at both ends", () => {
    expect(nextIndex(4, 1, 5)).toBe(0);
    expect(nextIndex(0, -1, 5)).toBe(4);
    expect(nextIndex(2, 1, 5)).toBe(3);
  });

  it("has nothing to highlight in an empty list", () => {
    expect(nextIndex(-1, 1, 0)).toBe(-1);
  });
});

describe("place text", () => {
  it("fills the box with city and region", () => {
    expect(placeText(springfield)).toBe("Springfield, Illinois");
    expect(placeText({ city: "Monaco", country: "MC" })).toBe("Monaco");
  });

  it("names the country in the page's language", () => {
    expect(placeDetail(springfield, "en")).toBe("Illinois, United States");
    expect(placeDetail(springfield, "de")).toBe("Illinois, Vereinigte Staaten");
    expect(placeDetail({ city: "X", country: "ZZ" }, "en")).toMatch(/ZZ|Unknown/);
  });
});

describe("fetchPlaces", () => {
  it("asks the server for suggestions", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ places: [springfield] })));
    vi.stubGlobal("fetch", fetch);
    expect(await fetchPlaces(" springf ")).toEqual([springfield]);
    expect(fetch.mock.calls[0]).toBeDefined();
  });

  it("returns nothing for short input or any failure", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("offline");
    });
    vi.stubGlobal("fetch", fetch);
    expect(await fetchPlaces("s")).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
    expect(await fetchPlaces("spring")).toEqual([]);
    vi.stubGlobal("fetch", async () => new Response("", { status: 429 }));
    expect(await fetchPlaces("spring")).toEqual([]);
  });
});
