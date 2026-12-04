// City suggestions for the concert finder's search box (server: /api/places).
import { language } from "./content.ts";
import type { Place } from "./concerts.ts";

/** Suggestions for what's been typed so far; empty on any problem. */
export const fetchPlaces = async (query: string, signal?: AbortSignal): Promise<Place[]> => {
  if (query.trim().length < 2) return [];
  try {
    const res = await fetch(`/api/places?${new URLSearchParams({ q: query.trim() })}`, {
      signal,
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { places?: Place[] };
    return body.places ?? [];
  } catch {
    return [];
  }
};

/** What goes in the search box when a suggestion is picked: "Springfield, Illinois". */
export const placeText = (place: Place) =>
  [place.city, place.region].filter(Boolean).join(", ");

/**
 * The suggestion's second line: region and country, the country named in the
 * page's language ("Illinois, United States" / "Illinois, Vereinigte Staaten").
 */
export const placeDetail = (place: Place, lang = language) => {
  let country = place.country;
  if (country) {
    try {
      country = new Intl.DisplayNames([lang], { type: "region" }).of(country) ?? country;
    } catch {
      // unknown code: show it as is
    }
  }
  return [place.region, country].filter(Boolean).join(", ");
};

/**
 * The highlighted suggestion after an arrow key, wrapping at both ends.
 * -1 means none is highlighted yet: Down goes to the first, Up to the last.
 */
export const nextIndex = (current: number, step: 1 | -1, count: number) => {
  if (count === 0) return -1;
  if (current < 0) return step > 0 ? 0 : count - 1;
  return (current + step + count) % count;
};

/** Stable key for a place. */
export const placeKey = (place: Place) =>
  [place.city, place.region, place.country].join("|");
