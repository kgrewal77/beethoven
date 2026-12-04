import type { MouseEvent } from "react";
import { content, language } from "./content.ts";
import { pageFor, pathFor } from "./routes.ts";
import { odeToJoyTrack, symphonies, symphonyTrackId } from "./symphonies.ts";

// Pages: intro, Symphonies I–IX, concerts, then the programme (profile).
export const INTRO_PAGE = 0;
export const symphonyPage = (i: number) => i + 1;
export const CONCERTS_PAGE = symphonies.length + 1;
export const PLAYBILL_PAGE = symphonies.length + 2;
export const PAGE_COUNT = symphonies.length + 3;

/**
 * Track id for a page. The intro, concert finder and programme share "Ode
 * to Joy" (same track, so moving between them keeps one shared timestamp).
 */
export const trackIdForPage = (page: number) => {
  if (page === INTRO_PAGE || page === CONCERTS_PAGE || page === PLAYBILL_PAGE)
    return odeToJoyTrack.id;
  const symphony = symphonies[page - 1];
  return symphony && symphonyTrackId(symphony);
};

/** The address of a page in the visitor's language: /symphony/5, /de/sinfonie/5 … */
export const pathForPage = (page: number) =>
  pathFor(page, language, content.common.routes);

/** The page an address points to (the intro if it isn't one). */
export const pageForPath = (pathname: string) =>
  pageFor(pathname, language, content.common.routes) ?? INTRO_PAGE;

/**
 * Props for a link to a page. Real links (crawlable, open in a new tab with
 * Ctrl/Cmd); a plain click flips the deck instead of reloading the page.
 */
export const pageLink = (page: number, goTo: (page: number) => void) => ({
  href: pathForPage(page),
  onClick: (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    goTo(page);
  },
});
