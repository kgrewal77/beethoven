// Each page's address, and the page for an address. Plain code with no
// browser-only imports, so the build can make one HTML file per address.
//   English:  /  /symphony/5  /concerts  /bio
//   German:   /de  /de/sinfonie/5  /de/konzerte  /de/vita
// The path words are copy (content/<lang>/common.json "routes").
import { media } from "./media.ts";

export type RouteSlugs = { symphony: string; concerts: string; bio: string };

export const DEFAULT_LANGUAGE = "en";

// Page order: intro, Symphonies I–IX, concerts, programme (as in pages.ts).
export const SYMPHONY_COUNT = media.length;
export const ROUTE_PAGE_COUNT = SYMPHONY_COUNT + 3;
const CONCERTS = SYMPHONY_COUNT + 1;
const BIO = SYMPHONY_COUNT + 2;

const prefix = (lang: string) => (lang === DEFAULT_LANGUAGE ? "" : `/${lang}`);

/** The address of `page` in `lang`. */
export const pathFor = (page: number, lang: string, slugs: RouteSlugs) => {
  const base = prefix(lang);
  if (page >= 1 && page <= SYMPHONY_COUNT) return `${base}/${slugs.symphony}/${page}`;
  if (page === CONCERTS) return `${base}/${slugs.concerts}`;
  if (page === BIO) return `${base}/${slugs.bio}`;
  return base || "/";
};

/** The page at `pathname` in `lang`, or undefined if it isn't one. */
export const pageFor = (pathname: string, lang: string, slugs: RouteSlugs) => {
  let path = decodeURIComponent(pathname).toLowerCase().replace(/\/+$/, "") || "/";
  const base = prefix(lang);
  if (base) {
    if (path !== base && !path.startsWith(`${base}/`)) return undefined;
    path = path.slice(base.length) || "/";
  }
  if (path === "/") return 0;
  if (path === `/${slugs.concerts}`) return CONCERTS;
  if (path === `/${slugs.bio}`) return BIO;
  const symphony = path.match(new RegExp(`^/${slugs.symphony}/(\\d+)$`));
  const n = symphony ? Number(symphony[1]) : NaN;
  return n >= 1 && n <= SYMPHONY_COUNT ? n : undefined;
};
