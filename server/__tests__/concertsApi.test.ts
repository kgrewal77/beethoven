import type { IncomingMessage, ServerResponse } from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { FoundConcert } from "../concertSearch.ts";

// No real Claude calls: the search itself is replaced per test.
vi.mock("../claudeClient.ts", () => ({ createClaudeClient: () => ({}) }));
vi.mock("../concertSearch.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../concertSearch.ts")>()),
  searchConcerts: vi.fn(),
}));
// Place lookups: by default every place exists, as typed (country US).
vi.mock("../geocode.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../geocode.ts")>()),
  lookupPlace: vi.fn(),
}));

type Reply = { status: number; body: { error?: string; [key: string]: unknown } };
type Handler = ReturnType<typeof import("../concertsApi.ts").concertsApi>;

let handler: Handler;
let search: Mock;
let lookup: Mock;
let GeocodeUnavailableError: typeof import("../geocode.ts").GeocodeUnavailableError;

// The API keeps its cache and rate limits in module state: fresh per test.
beforeEach(async () => {
  vi.resetModules();
  const api = await import("../concertsApi.ts");
  const mocked = await import("../concertSearch.ts");
  search = mocked.searchConcerts as unknown as Mock;
  const geocode = await import("../geocode.ts");
  lookup = geocode.lookupPlace as unknown as Mock;
  lookup.mockImplementation(async (p) => ({ ...p, country: p.country ?? "US" }));
  GeocodeUnavailableError = geocode.GeocodeUnavailableError;
  handler = api.concertsApi();
});

const call = async (url: string, { method = "GET", ip = "203.0.113.1" } = {}) => {
  const req = { url, method, headers: {}, socket: { remoteAddress: ip } };
  const reply = { status: 0, body: {} } as Reply;
  const res = {
    statusCode: 0,
    setHeader: () => {},
    end(body: string) {
      reply.status = this.statusCode;
      reply.body = JSON.parse(body);
    },
  };
  const next = vi.fn();
  await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, next);
  return { ...reply, next };
};

const concert = { title: "Ninth", date: "2026-12-12" } as FoundConcert;

describe("GET /api/concerts", () => {
  it("passes other paths through", async () => {
    const { next } = await call("/api/other");
    expect(next).toHaveBeenCalled();
  });

  it("only accepts GET", async () => {
    expect((await call("/api/concerts?city=Denver", { method: "POST" })).status).toBe(405);
  });

  it.each(["/api/concerts", "/api/concerts?city=", "/api/concerts?city=12345"])(
    "asks for a city name when none is usable (%s)",
    async (url) => {
      const reply = await call(url);
      expect(reply.status).toBe(400);
      expect(reply.body.code).toBe("city_required");
      expect(search).not.toHaveBeenCalled();
    },
  );

  it("returns concerts with the cleaned place label", async () => {
    search.mockResolvedValue([concert]);
    const reply = await call("/api/concerts?city=Denver!&region=Colorado&country=us");
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({
      source: "ai", place: "Denver, Colorado, US", cached: false, concerts: [concert],
    });
    expect(search.mock.calls[0][1]).toEqual({
      city: "Denver", region: "Colorado", country: "US",
    });
  });

  it("drops a country that isn't a 2-letter code", async () => {
    search.mockResolvedValue([]);
    await call("/api/concerts?city=Denver&country=USA");
    expect(lookup.mock.calls[0][0].country).toBeUndefined();
  });

  it("searches the place the lookup found, and shares results between spellings", async () => {
    const denver = { city: "Denver", region: "Colorado", country: "US", timezone: "America/Denver" };
    lookup.mockResolvedValue(denver);
    search.mockResolvedValue([concert]);
    const first = await call("/api/concerts?city=denver");
    expect(first.body.place).toBe("Denver, Colorado, US");
    expect(search.mock.calls[0][1]).toEqual(denver);
    const other = await call("/api/concerts?city=Denver, CO");
    expect(other.body.cached).toBe(true);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("still searches, unverified, if the lookup service is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    lookup.mockRejectedValue(new GeocodeUnavailableError("HTTP 500"));
    search.mockResolvedValue([concert]);
    const reply = await call("/api/concerts?city=Denver&region=Colorado");
    expect(reply.status).toBe(200);
    expect(search.mock.calls[0][1]).toEqual({ city: "Denver", region: "Colorado" });
  });

  it("serves repeat searches from the cache, ignoring case", async () => {
    search.mockResolvedValue([concert]);
    await call("/api/concerts?city=Denver");
    const again = await call("/api/concerts?city=DENVER");
    expect(again.body.cached).toBe(true);
    expect(again.body.concerts).toEqual([concert]);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("shares one search between simultaneous requests", async () => {
    search.mockResolvedValue([concert]);
    const replies = await Promise.all([
      call("/api/concerts?city=Denver"),
      call("/api/concerts?city=Denver"),
    ]);
    expect(replies.map((r) => r.status)).toEqual([200, 200]);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("explains an unrecognised city without spending a search, and caches that answer", async () => {
    lookup.mockResolvedValue(undefined);
    const first = await call("/api/concerts?city=Asdfgh");
    expect(first.status).toBe(422);
    expect(first.body.code).toBe("unknown_city");
    expect(first.body.error).toContain('"Asdfgh"');
    const again = await call("/api/concerts?city=asdfgh");
    expect(again.status).toBe(422);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(search).not.toHaveBeenCalled();
  });

  it("limits place lookups per visitor per hour", async () => {
    lookup.mockResolvedValue(undefined);
    for (let i = 0; i < 60; i++) await call(`/api/concerts?city=Nowhere${"x".repeat(i + 1)}`);
    const limited = await call("/api/concerts?city=Elsewhere");
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe("rate_limited");
  });

  it("limits uncached searches per visitor per hour", async () => {
    search.mockResolvedValue([]);
    for (let i = 0; i < 10; i++) {
      expect((await call(`/api/concerts?city=City${"x".repeat(i + 1)}`)).status).toBe(200);
    }
    // Cached results are still served...
    expect((await call("/api/concerts?city=Cityx")).status).toBe(200);
    // ...but a new search is refused, for this visitor only.
    const limited = await call("/api/concerts?city=Boston");
    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe("rate_limited");
    expect((await call("/api/concerts?city=Boston", { ip: "198.51.100.7" })).status).toBe(200);
  });

  it("reports a busy service as 503 and other failures as 502, without caching", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    search.mockRejectedValueOnce(Object.create(Anthropic.RateLimitError.prototype));
    expect((await call("/api/concerts?city=Denver")).status).toBe(503);

    search.mockRejectedValueOnce(new Error("boom"));
    expect((await call("/api/concerts?city=Denver")).status).toBe(502);

    search.mockResolvedValueOnce([concert]);
    const retry = await call("/api/concerts?city=Denver");
    expect(retry.status).toBe(200);
    expect(retry.body.cached).toBe(false);
  });
});
