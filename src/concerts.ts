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

export const searchConcerts = async (place: Place): Promise<ConcertResults> => {
  const params = new URLSearchParams({ city: place.city });
  if (place.region) params.set("region", place.region);
  if (place.country) params.set("country", place.country);

  let res: Response;
  try {
    res = await fetch(`/api/concerts?${params}`);
  } catch {
    throw new SearchUnavailableError("Concert search couldn't be reached.");
  }
  const body = await res.json().catch(() => ({}));
  if (res.status >= 500) {
    throw new SearchUnavailableError(body.error ?? "Concert search is unavailable.");
  }
  if (!res.ok) throw new Error(body.error ?? "Concert search failed.");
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
  const where = [place.city, place.region].filter(Boolean).join(" ");
  return [
    {
      name: "Eventbrite",
      note: "Good for free, school and charity concerts",
      url: `https://www.eventbrite.com/d/${slug(place.city)}/beethoven/`,
    },
    {
      name: "Bachtrack",
      note: "Classical concert listings for the city",
      url: `https://bachtrack.com/search-events/city=${slug(place.city)}`,
    },
    {
      name: "Google",
      note: `“Beethoven concert ${where}”`,
      url: `https://www.google.com/search?${new URLSearchParams({
        q: `Beethoven concert ${where}`,
      })}`,
    },
  ];
};

/** Browser location → city name, via BigDataCloud's free client-side endpoint. */
export const locateCity = (): Promise<Place> =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location isn't available in this browser."));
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
          reject(new Error("Couldn't work out your city — try typing it."));
        }
      },
      () => reject(new Error("Location permission was denied.")),
      { timeout: 10000 },
    );
  });
