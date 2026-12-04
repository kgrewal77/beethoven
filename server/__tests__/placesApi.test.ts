import type { IncomingMessage, ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { GeocodeUnavailableError, type ResolvedPlace } from "../geocode.ts";
import { placesApi } from "../placesApi.ts";

const springfield: ResolvedPlace = {
  city: "Springfield", region: "Illinois", country: "US", timezone: "America/Chicago",
};

const setup = (suggest = vi.fn(async () => [springfield])) => {
  const handler = placesApi(suggest);
  const call = async (url: string, { method = "GET", ip = "203.0.113.1" } = {}) => {
    const req = { url, method, headers: {}, socket: { remoteAddress: ip } };
    const reply = { status: 0, body: undefined as unknown };
    const res = {
      statusCode: 0,
      setHeader: () => {},
      end(body?: string) {
        reply.status = this.statusCode;
        reply.body = body ? JSON.parse(body) : undefined;
      },
    };
    const next = vi.fn();
    await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, next);
    return { ...reply, next };
  };
  return { call, suggest };
};

describe("GET /api/places", () => {
  it("passes other paths through and only accepts GET", async () => {
    const { call } = setup();
    expect((await call("/api/concerts")).next).toHaveBeenCalled();
    expect((await call("/api/places?q=spr", { method: "POST" })).status).toBe(405);
  });

  it("suggests places, without time zones", async () => {
    const { call, suggest } = setup();
    const reply = await call("/api/places?q=Springf");
    expect(reply.body).toEqual({
      places: [{ city: "Springfield", region: "Illinois", country: "US" }],
    });
    expect(suggest).toHaveBeenCalledWith("Springf", 5);
  });

  it("answers short or empty queries without a lookup", async () => {
    const { call, suggest } = setup();
    expect((await call("/api/places?q=s")).body).toEqual({ places: [] });
    expect((await call("/api/places?q=12")).body).toEqual({ places: [] });
    expect(suggest).not.toHaveBeenCalled();
  });

  it("caches by query, ignoring case", async () => {
    const { call, suggest } = setup();
    await call("/api/places?q=spring");
    await call("/api/places?q=SPRING");
    expect(suggest).toHaveBeenCalledTimes(1);
  });

  it("offers nothing (not an error) when the geocoder is down", async () => {
    const { call } = setup(vi.fn(async () => {
      throw new GeocodeUnavailableError("HTTP 503");
    }));
    const reply = await call("/api/places?q=spring");
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({ places: [] });
  });

  it("limits lookups per visitor per hour", async () => {
    const { call } = setup();
    // 300 distinct (uncached) queries: "aa", "ab", … in letters only.
    const word = (i: number) => String.fromCharCode(97 + Math.floor(i / 26), 97 + (i % 26));
    for (let i = 0; i < 300; i++) await call(`/api/places?q=q${word(i)}`);
    expect((await call("/api/places?q=zz")).status).toBe(429);
    expect((await call("/api/places?q=zz", { ip: "198.51.100.7" })).status).toBe(200);
  });
});
