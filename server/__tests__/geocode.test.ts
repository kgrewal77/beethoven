import { describe, expect, it, vi } from "vitest";
import {
  GeocodeUnavailableError,
  listPlaces,
  lookupPlace,
  pickPlace,
  suggestPlaces,
} from "../geocode.ts";

const town = (name: string, admin1: string, country_code: string, feature_code = "PPL") => ({
  name, admin1, country_code, feature_code, timezone: "Etc/UTC",
});

const springfields = [
  town("Springfield", "Missouri", "US", "PPLA2"),
  town("Springfield", "Illinois", "US", "PPLA"),
  town("Springfield", "Tasmania", "AU"),
];

describe("pickPlace", () => {
  it("takes the most relevant town", () => {
    expect(pickPlace(springfields, { city: "Springfield" })).toEqual({
      city: "Springfield", region: "Missouri", country: "US", timezone: "Etc/UTC",
    });
  });

  it("prefers the given region, ignoring case and accents", () => {
    expect(pickPlace(springfields, { city: "Springfield", region: "illinois" })?.region).toBe(
      "Illinois",
    );
    expect(
      pickPlace([town("x", "Bavaria", "DE"), town("y", "Québec", "CA")], { city: "y", region: "Quebec" })
        ?.city,
    ).toBe("y");
  });

  it("keeps to the given country", () => {
    expect(pickPlace(springfields, { city: "Springfield", country: "au" })?.region).toBe(
      "Tasmania",
    );
    expect(pickPlace(springfields, { city: "Springfield", country: "NZ" })).toBeUndefined();
  });

  it("ignores things that aren't towns", () => {
    expect(pickPlace([town("Denver Creek", "Colorado", "US", "STM")], { city: "Denver" }))
      .toBeUndefined();
    expect(pickPlace([], { city: "Asdfgh" })).toBeUndefined();
  });
});

describe("lookupPlace", () => {
  const reply = (body: unknown, status = 200) =>
    vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

  it("asks for the city, within the country if known", async () => {
    const fetch = reply({ results: springfields });
    await lookupPlace({ city: "Springfield", country: "US" }, fetch);
    const url = new URL(fetch.mock.calls[0][0] as string);
    expect(url.searchParams.get("name")).toBe("Springfield");
    expect(url.searchParams.get("countryCode")).toBe("US");
  });

  it('reads "City, Region" typed into the city box', async () => {
    const fetch = reply({ results: springfields });
    const found = await lookupPlace({ city: "Springfield, Illinois" }, fetch);
    expect(new URL(fetch.mock.calls[0][0] as string).searchParams.get("name")).toBe("Springfield");
    expect(found?.region).toBe("Illinois");
  });

  it("returns undefined when nothing matches", async () => {
    expect(await lookupPlace({ city: "Asdfgh" }, reply({}))).toBeUndefined();
  });

  it("reports the service being down separately from no match", async () => {
    await expect(lookupPlace({ city: "Denver" }, reply({}, 503))).rejects.toBeInstanceOf(
      GeocodeUnavailableError,
    );
    const offline = vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(lookupPlace({ city: "Denver" }, offline)).rejects.toBeInstanceOf(
      GeocodeUnavailableError,
    );
  });
});

describe("listPlaces", () => {
  it("lists distinct towns, most relevant first, up to the limit", () => {
    const results = [
      ...springfields,
      town("Springfield", "Missouri", "US"), // duplicate
      town("Springfield Lake", "Ohio", "US", "LK"), // a lake
    ];
    expect(listPlaces(results, 5).map((p) => p.region)).toEqual(["Missouri", "Illinois", "Tasmania"]);
    expect(listPlaces(results, 2)).toHaveLength(2);
  });
});

describe("suggestPlaces", () => {
  it("looks up the name before any comma", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(
      async () => new Response(JSON.stringify({ results: springfields })),
    );
    expect(await suggestPlaces("Springfield, Ill", 2, fetch)).toHaveLength(2);
    expect(new URL(fetch.mock.calls[0][0] as string).searchParams.get("name")).toBe("Springfield");
  });

  it("doesn't look up fewer than 2 characters", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    expect(await suggestPlaces(" s ", 5, fetch)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
