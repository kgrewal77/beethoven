// GET /api/places?q=: city suggestions for the concert finder's search box.
// Free (Open-Meteo geocoding), so the limits are just to be a fair user of
// their service.
import type { IncomingMessage, ServerResponse } from "node:http";
import { GeocodeUnavailableError, suggestPlaces, type ResolvedPlace } from "./geocode.ts";
import { clientIp, hourlyLimit, send } from "./http.ts";

export type PlacesResponse = { places: Omit<ResolvedPlace, "timezone">[] };

const CACHE_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 5000; // entries; cleared when full (it's only a speed-up)
const LOOKUPS_PER_HOUR = 300; // per visitor IP; typing is debounced
const MAX_QUERY = 80;
const MAX_PLACES = 5;

/** Connect-style middleware for GET /api/places?q= */
export const placesApi = (suggest = suggestPlaces) => {
  const cache = new Map<string, { at: number; places: PlacesResponse["places"] }>();
  const allow = hourlyLimit(LOOKUPS_PER_HOUR);

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? "", "http://localhost");
    if (url.pathname !== "/api/places") return next();
    if (req.method !== "GET") return send(res, 405);

    const query = (url.searchParams.get("q") ?? "")
      .replace(/[^\p{L}\p{M}\s.,'-]/gu, "")
      .trim()
      .slice(0, MAX_QUERY);
    const key = query.toLowerCase();
    if (key.length < 2) return send(res, 200, { places: [] } satisfies PlacesResponse);

    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) {
      return send(res, 200, { places: hit.places } satisfies PlacesResponse);
    }
    if (!allow(clientIp(req))) return send(res, 429, { places: [] });

    try {
      const places = (await suggest(query, MAX_PLACES)).map(
        ({ city, region, country }) => ({ city, region, country }),
      );
      if (cache.size >= CACHE_MAX) cache.clear();
      cache.set(key, { at: Date.now(), places });
      send(res, 200, { places } satisfies PlacesResponse);
    } catch (error) {
      // Suggestions are a nicety: when the geocoder is down, offer none.
      if (!(error instanceof GeocodeUnavailableError)) console.error("[places]", error);
      send(res, 200, { places: [] } satisfies PlacesResponse);
    }
  };
};
