// Checks that a searched place is a real city or town, and fills in its
// region, country and time zone, before any (billed) concert search runs.
// Uses Open-Meteo's free geocoding API (GeoNames data, no key needed).
import type { Place } from "./concertSearch.ts";

const ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
const TIMEOUT_MS = 5000;

/** A place the geocoder recognised. */
export type ResolvedPlace = Required<Pick<Place, "city" | "country">> & {
  region?: string;
  /** IANA time zone, e.g. "America/Denver" */
  timezone?: string;
};

type Result = {
  name: string;
  admin1?: string;
  country_code?: string;
  feature_code?: string;
  timezone?: string;
};

/** The geocoder itself couldn't be reached or answered with an error. */
export class GeocodeUnavailableError extends Error {}

const same = (a?: string, b?: string) =>
  !!a && !!b && a.localeCompare(b, "en", { sensitivity: "base" }) === 0;

/** Populated places only (no rivers or parks), in the given country if any. */
const townsIn = (results: Result[], country?: string) =>
  results.filter(
    (r) =>
      r.feature_code?.startsWith("PPL") &&
      r.country_code &&
      (!country || same(r.country_code, country)),
  );

const toPlace = (r: Result): ResolvedPlace => ({
  city: r.name,
  region: r.admin1 || undefined,
  country: r.country_code!.toUpperCase(),
  timezone: r.timezone || undefined,
});

/**
 * The best match among the geocoder's results, preferring the given region.
 * Results arrive most relevant first.
 */
export const pickPlace = (results: Result[], place: Place): ResolvedPlace | undefined => {
  const towns = townsIn(results, place.country);
  const best =
    (place.region && towns.find((r) => same(r.admin1, place.region))) || towns[0];
  return best && toPlace(best);
};

/** Distinct towns for a typeahead, most relevant first. */
export const listPlaces = (results: Result[], max: number): ResolvedPlace[] => {
  const seen = new Set<string>();
  const places: ResolvedPlace[] = [];
  for (const r of townsIn(results)) {
    const place = toPlace(r);
    const key = [place.city, place.region, place.country].join("|").toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    places.push(place);
    if (places.length === max) break;
  }
  return places;
};

const search = async (name: string, fetchImpl: typeof fetch, country?: string) => {
  const params = new URLSearchParams({ name, count: "10", language: "en", format: "json" });
  if (country) params.set("countryCode", country);
  let response: Response;
  try {
    response = await fetchImpl(`${ENDPOINT}?${params}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new GeocodeUnavailableError(String(error));
  }
  if (!response.ok) throw new GeocodeUnavailableError(`HTTP ${response.status}`);
  const body = (await response.json()) as { results?: Result[] };
  return body.results ?? [];
};

/**
 * Looks the place up. "Springfield, Illinois" typed into the city box is
 * read as city + region. Returns undefined for places that don't exist.
 */
export const lookupPlace = async (
  place: Place,
  fetchImpl: typeof fetch = fetch,
): Promise<ResolvedPlace | undefined> => {
  const [name, ...rest] = place.city.split(",").map((s) => s.trim()).filter(Boolean);
  if (!name) return undefined;
  const wanted: Place = { ...place, city: name, region: place.region ?? rest[0] };
  return pickPlace(await search(name, fetchImpl, place.country), wanted);
};

/** Towns whose names start like `query`, for the city box's suggestions. */
export const suggestPlaces = async (
  query: string,
  max = 5,
  fetchImpl: typeof fetch = fetch,
): Promise<ResolvedPlace[]> => {
  const name = query.split(",")[0].trim();
  // The geocoder needs 2+ characters (3+ for fuzzy matching).
  if (name.length < 2) return [];
  return listPlaces(await search(name, fetchImpl), max);
};
