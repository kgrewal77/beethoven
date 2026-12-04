import type { IncomingMessage, ServerResponse } from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { createClaudeClient } from "./claudeClient.ts";
import { clientIp, hourlyLimit, send } from "./http.ts";
import { searchConcerts, type FoundConcert, type Place } from "./concertSearch.ts";
import { GeocodeUnavailableError, lookupPlace } from "./geocode.ts";

export type ConcertsResponse = {
  source: "ai";
  place: string;
  cached: boolean;
  concerts: FoundConcert[];
};

const CACHE_MS = 24 * 60 * 60 * 1000;
// Uncached (billed) searches allowed per visitor IP per hour.
const SEARCHES_PER_HOUR = 10;
// Place lookups (free, but a third party's service) per visitor IP per hour.
const LOOKUPS_PER_HOUR = 60;

// In-memory: correct as long as one server instance runs (Cloud Run is
// deployed with --max-instances 1). Use a shared store to scale out.
// Concerts, by the verified place's label.
const cache = new Map<string, { at: number; concerts: FoundConcert[] }>();
const inflight = new Map<string, Promise<FoundConcert[]>>();
// Place lookups, by what was typed. null: no such place.
const places = new Map<string, { at: number; place: Place | null }>();
const allowSearch = hourlyLimit(SEARCHES_PER_HOUR);
const allowLookup = hourlyLimit(LOOKUPS_PER_HOUR);

// Letters, spaces, . ' - and commas ("Springfield, Illinois").
const clean = (v: string | null, max: number) =>
  v?.replace(/[^\p{L}\p{M}\s.,'-]/gu, "").trim().slice(0, max) || undefined;

const labelOf = (place: Place) =>
  [place.city, place.region, place.country].filter(Boolean).join(", ");

const rateLimited = (res: ServerResponse) =>
  send(res, 429, { code: "rate_limited", error: "Too many searches — try again later." });

const unknownPlace = (res: ServerResponse, city: string) =>
  send(res, 422, {
    code: "unknown_city",
    error: `We couldn't find a city called "${city}". Check the spelling, or try a nearby larger city.`,
  });

// Errors the visitor can act on carry a `code`; the page shows its own copy
// for it, in the visitor's language. `error` is the English fallback.

/** Connect-style middleware for GET /api/concerts?city=&region=&country= */
export const concertsApi = () => {
  let client: Anthropic | undefined;

  return async (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const url = new URL(req.url ?? "", "http://localhost");
    if (url.pathname !== "/api/concerts") return next();
    if (req.method !== "GET") return send(res, 405, { error: "GET only" });

    const country = url.searchParams.get("country")?.toUpperCase();
    const place: Place = {
      city: clean(url.searchParams.get("city"), 80) ?? "",
      region: clean(url.searchParams.get("region"), 80),
      country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    };
    if (!place.city) {
      return send(res, 400, { code: "city_required", error: "Please enter a city name." });
    }

    // 1. Is it a real place? A free lookup, so typos and gibberish never
    //    reach the (billed) search.
    const typed = labelOf(place).toLowerCase();
    let known = places.get(typed);
    if (!known || Date.now() - known.at >= CACHE_MS) {
      if (!allowLookup(clientIp(req))) return rateLimited(res);
      try {
        known = { at: Date.now(), place: (await lookupPlace(place)) ?? null };
        places.set(typed, known);
      } catch (error) {
        if (!(error instanceof GeocodeUnavailableError)) throw error;
        // Lookup service down: search for the place as typed, unverified.
        console.warn("[concerts] place lookup unavailable:", error.message);
        known = { at: Date.now(), place };
      }
    }
    if (!known.place) return unknownPlace(res, place.city);
    const found = known.place;

    // 2. Concerts near it, cached by the verified place, so "denver" and
    //    "Denver, Colorado" share one search.
    const label = labelOf(found);
    const key = label.toLowerCase();

    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      return send(res, 200, {
        source: "ai", place: label, cached: true, concerts: hit.concerts,
      } satisfies ConcertsResponse);
    }

    if (!inflight.has(key)) {
      if (!allowSearch(clientIp(req))) return rateLimited(res);
      client ??= createClaudeClient();
      const job = searchConcerts(client, found)
        .then((concerts) => {
          cache.set(key, { at: Date.now(), concerts });
          return concerts;
        })
        .finally(() => inflight.delete(key));
      inflight.set(key, job);
    }

    try {
      const concerts = await inflight.get(key)!;
      send(res, 200, {
        source: "ai", place: label, cached: false, concerts,
      } satisfies ConcertsResponse);
    } catch (error) {
      // Any 5xx (including the spend limit being hit) makes the browser
      // show pre-filled searches on other sites instead.
      if (error instanceof Anthropic.RateLimitError) {
        return send(res, 503, { error: "Search is busy — try again shortly." });
      }
      if (error instanceof Anthropic.AuthenticationError) {
        console.error(
          "[concerts] Claude credentials missing or invalid — check the federation " +
            "env vars (production) or run `ant auth login` (local dev)",
        );
      } else if (error instanceof Anthropic.APIError) {
        console.error(`[concerts] API error ${error.status}:`, error.message);
      } else {
        console.error("[concerts]", error);
      }
      send(res, 502, { error: "Concert search is unavailable right now." });
    }
  };
};
