import { content, format } from "./content.ts";

// Mirrors FoundConcert in server/concertSearch.ts (kept separate so the
// browser bundle never pulls in server code).
export type Concert = {
  title: string;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM
  venue: string;
  city: string;
  performers: string;
  program: string[];
  free: boolean;
  price: string | null;
  community: boolean;
  url: string;
};

export type Place = { city: string; region?: string; country?: string };

export type ConcertResults = {
  place: string;
  cached: boolean;
  concerts: Concert[];
};

/** The search service itself is down (server error, spend limit hit, offline). */
export class SearchUnavailableError extends Error {}

/**
 * A problem the visitor can act on. `code` picks the copy shown for it
 * (content concerts.errors); `message` is the server's English fallback.
 */
export class ConcertError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}

export const searchConcerts = async (place: Place): Promise<ConcertResults> => {
  const params = new URLSearchParams({ city: place.city });
  if (place.region) params.set("region", place.region);
  if (place.country) params.set("country", place.country);

  let res: Response;
  try {
    res = await fetch(`/api/concerts?${params}`);
  } catch {
    throw new SearchUnavailableError();
  }
  const body = await res.json().catch(() => ({}));
  if (res.status >= 500) {
    throw new SearchUnavailableError(body.error);
  }
  if (!res.ok) throw new ConcertError(body.code ?? "failed", body.error);
  return body as ConcertResults;
};

const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Pre-filled searches on other sites, for when our search is down. */
export const fallbackLinks = (place: Place) => {
  const copy = content.concerts.fallback;
  const where = [place.city, place.region].filter(Boolean).join(" ");
  const query = format(copy.query, { where });
  return [
    {
      name: "Eventbrite",
      note: copy.eventbrite,
      url: `https://www.eventbrite.com/d/${slug(place.city)}/beethoven/`,
    },
    {
      name: "Bachtrack",
      note: copy.bachtrack,
      url: `https://bachtrack.com/search-events/city=${slug(place.city)}`,
    },
    {
      name: "Google",
      note: format(copy.google, { query }),
      url: `https://www.google.com/search?${new URLSearchParams({ q: query })}`,
    },
  ];
};

/** Browser location → city name, via BigDataCloud's free client-side endpoint. */
export const locateCity = (): Promise<Place> =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new ConcertError("locate_unsupported"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const params = new URLSearchParams({
            latitude: String(coords.latitude),
            longitude: String(coords.longitude),
            localityLanguage: "en",
          });
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`,
          );
          const d = await res.json();
          const city = d.city || d.locality;
          if (!city) throw new Error();
          resolve({
            city,
            region: d.principalSubdivision || undefined,
            country: d.countryCode || undefined,
          });
        } catch {
          reject(new ConcertError("locate_failed"));
        }
      },
      () => reject(new ConcertError("locate_denied")),
      { timeout: 10000 },
    );
  });
