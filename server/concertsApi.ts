import type { IncomingMessage, ServerResponse } from "node:http";
import Anthropic from "@anthropic-ai/sdk";
import { createClaudeClient } from "./claudeClient.ts";
import { clientIp, hourlyLimit, send } from "./http.ts";
import {
  searchConcerts,
  UnknownPlaceError,
  type FoundConcert,
  type Place,
} from "./concertSearch.ts";

export type ConcertsResponse = {
  source: "ai";
  place: string;
  cached: boolean;
  concerts: FoundConcert[];
};

const CACHE_MS = 24 * 60 * 60 * 1000;
// Uncached (billed) searches allowed per visitor IP per hour.
const SEARCHES_PER_HOUR = 10;

// In-memory: correct as long as one server instance runs (Cloud Run is
// deployed with --max-instances 1). Use a shared store to scale out.
// unknown: the place wasn't recognised (cached too, so repeats aren't billed).
const cache = new Map<
  string,
  { at: number; concerts: FoundConcert[]; unknown?: boolean }
>();
const inflight = new Map<string, Promise<FoundConcert[]>>();
const allow = hourlyLimit(SEARCHES_PER_HOUR);

const clean = (v: string | null, max: number) =>
  v?.replace(/[^\p{L}\p{M}\s.'-]/gu, "").trim().slice(0, max) || undefined;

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

    const label = [place.city, place.region, place.country].filter(Boolean).join(", ");
    const key = label.toLowerCase();

    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      if (hit.unknown) return unknownPlace(res, place.city);
      return send(res, 200, {
        source: "ai", place: label, cached: true, concerts: hit.concerts,
      } satisfies ConcertsResponse);
    }

    if (!inflight.has(key)) {
      if (!allow(clientIp(req))) {
        return send(res, 429, {
          code: "rate_limited",
          error: "Too many searches — try again later.",
        });
      }
      client ??= createClaudeClient();
      const job = searchConcerts(client, place)
        .then((concerts) => {
          cache.set(key, { at: Date.now(), concerts });
          return concerts;
        })
        .catch((error) => {
          if (error instanceof UnknownPlaceError) {
            cache.set(key, { at: Date.now(), concerts: [], unknown: true });
          }
          throw error;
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
      if (error instanceof UnknownPlaceError) return unknownPlace(res, place.city);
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
