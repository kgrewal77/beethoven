import { describe, expect, it, vi } from "vitest";
import {
  ConcertError,
  fallbackLinks,
  locateCity,
  searchConcerts,
  SearchUnavailableError,
} from "../concerts.ts";

const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe("searchConcerts", () => {
  it("queries the API with the place and returns its results", async () => {
    const results = { place: "Denver, CO", cached: false, concerts: [] };
    const fetch = vi.fn(() => reply(200, results));
    vi.stubGlobal("fetch", fetch);
    expect(await searchConcerts({ city: "Denver", region: "CO", country: "US" })).toEqual(
      results,
    );
    expect(fetch).toHaveBeenCalledWith("/api/concerts?city=Denver&region=CO&country=US");
  });

  it("treats an unreachable service as unavailable", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    await expect(searchConcerts({ city: "Denver" })).rejects.toBeInstanceOf(
      SearchUnavailableError,
    );
  });

  it("treats a server error as unavailable, keeping its message", async () => {
    vi.stubGlobal("fetch", () => reply(502, { error: "Concert search is unavailable." }));
    const error = await searchConcerts({ city: "Denver" }).catch((e) => e);
    expect(error).toBeInstanceOf(SearchUnavailableError);
    expect(error.message).toBe("Concert search is unavailable.");
  });

  it("passes on the server's error code for a bad request, like an unknown city", async () => {
    vi.stubGlobal("fetch", () => reply(422, { code: "unknown_city", error: "Not found" }));
    const error = await searchConcerts({ city: "Asdfgh" }).catch((e) => e);
    expect(error).toBeInstanceOf(ConcertError);
    expect(error.code).toBe("unknown_city");
    expect(error.message).toBe("Not found");
  });

  it("treats a bad request without a code as a failed search", async () => {
    vi.stubGlobal("fetch", () => reply(400, {}));
    const error = await searchConcerts({ city: "Denver" }).catch((e) => e);
    expect(error).toBeInstanceOf(ConcertError);
    expect(error.code).toBe("failed");
  });
});

describe("fallbackLinks", () => {
  it("builds searches for the place on other sites", () => {
    const links = fallbackLinks({ city: "São Paulo", region: "SP" });
    expect(links.map((l) => l.url)).toEqual([
      "https://www.eventbrite.com/d/sao-paulo/beethoven/",
      "https://bachtrack.com/search-events/city=sao-paulo",
      "https://www.google.com/search?q=Beethoven+concert+S%C3%A3o+Paulo+SP",
    ]);
  });
});

describe("locateCity", () => {
  const geolocation = (success: boolean) => ({
    getCurrentPosition: (ok: PositionCallback, fail: PositionErrorCallback) =>
      success
        ? ok({ coords: { latitude: 37.3, longitude: -121.9 } } as GeolocationPosition)
        : fail({ code: 1 } as GeolocationPositionError),
  });

  it("turns the browser's position into a place", async () => {
    vi.stubGlobal("navigator", { geolocation: geolocation(true) });
    vi.stubGlobal("fetch", () =>
      reply(200, { city: "San Jose", principalSubdivision: "California", countryCode: "US" }),
    );
    expect(await locateCity()).toEqual({
      city: "San Jose", region: "California", country: "US",
    });
  });

  it("falls back to the locality when there's no city", async () => {
    vi.stubGlobal("navigator", { geolocation: geolocation(true) });
    vi.stubGlobal("fetch", () => reply(200, { city: "", locality: "Cupertino" }));
    expect((await locateCity()).city).toBe("Cupertino");
  });

  it("asks the visitor to type a city when it can't work one out", async () => {
    vi.stubGlobal("navigator", { geolocation: geolocation(true) });
    vi.stubGlobal("fetch", () => reply(200, {}));
    await expect(locateCity()).rejects.toMatchObject({ code: "locate_failed" });
  });

  it("explains a denied permission", async () => {
    vi.stubGlobal("navigator", { geolocation: geolocation(false) });
    await expect(locateCity()).rejects.toMatchObject({ code: "locate_denied" });
  });

  it("explains when the browser has no location support", async () => {
    vi.stubGlobal("navigator", {});
    await expect(locateCity()).rejects.toMatchObject({ code: "locate_unsupported" });
  });
});
