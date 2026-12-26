// Counts visits: which link a visitor came from (?ref=acme), the pages they
// stop at, and clicks through to GitHub and LinkedIn. Sent to /api/visit,
// which writes them to the server log. No cookies and nothing stored in the
// browser: the visit id is random and lasts until the page is closed.
import { postBeacon } from "./beacon.ts";
import { GITHUB_URL, LINKEDIN_URL } from "./site.ts";

export type VisitEvent = {
  visit: string;
  event: "visit" | "page" | "click";
  page: string;
  /** The link's tag, on every event so one log line tells the story. */
  ref?: string;
  /** The site they came from (host only). */
  from?: string;
  target?: "github" | "linkedin";
};

/** Pages flipped past faster than this aren't counted. */
export const PAGE_SETTLE_MS = 2000;

/** The tag in `?ref=`, lower-cased, or undefined if missing or malformed. */
export const refFrom = (search: string) => {
  const ref = new URLSearchParams(search).get("ref")?.trim().toLowerCase();
  return ref && /^[a-z0-9_-]{1,40}$/.test(ref) ? ref : undefined;
};

/** The query string without `ref`, other parameters left as they were. */
export const withoutRef = (search: string) => {
  const kept = search
    .replace(/^\?/, "")
    .split("&")
    .filter((p) => p && p.split("=")[0] !== "ref");
  return kept.length ? `?${kept.join("&")}` : "";
};

/** The referring site's host, or undefined if there's none or it's us. */
export const referrerHost = (referrer: string, ownHost: string) => {
  try {
    const { hostname } = new URL(referrer);
    return hostname && hostname !== ownHost ? hostname : undefined;
  } catch {
    return undefined;
  }
};

/** Which profile a link goes to, if either. */
export const profileFor = (href: string): VisitEvent["target"] =>
  href === GITHUB_URL ? "github" : href === LINKEDIN_URL ? "linkedin" : undefined;

type Source = Pick<VisitEvent, "visit" | "ref" | "from">;

/** Records one visit; each page and each profile counts once. */
export const createVisit = (send: (event: VisitEvent) => void, source: Source, landing: string) => {
  const pages = new Set([landing]);
  const clicked = new Set<string>();
  let current = landing;
  let timer: ReturnType<typeof setTimeout> | undefined;
  send({ ...source, event: "visit", page: landing });

  return {
    page: (path: string) => {
      clearTimeout(timer);
      current = path;
      if (pages.has(path)) return;
      timer = setTimeout(() => {
        pages.add(path);
        send({ ...source, event: "page", page: path });
      }, PAGE_SETTLE_MS);
    },
    click: (target: NonNullable<VisitEvent["target"]>) => {
      if (clicked.has(target)) return;
      clicked.add(target);
      send({ ...source, event: "click", page: current, target });
    },
  };
};

let visit: ReturnType<typeof createVisit> | undefined;

/** Counts `path` once the visitor has stopped there. */
export const countPage = (path: string) => visit?.page(path);

/** Starts counting (production only; automated browsers are skipped). */
export const installVisits = () => {
  if (!import.meta.env.PROD || navigator.webdriver) return;
  const { pathname, search, hash } = location;
  visit = createVisit(
    (event) => postBeacon("/api/visit", event),
    {
      visit: Math.random().toString(36).slice(2, 12),
      ref: refFrom(search),
      from: referrerHost(document.referrer, location.hostname),
    },
    pathname,
  );
  // Drop the tag from the address, so a copied link isn't counted as theirs.
  if (new URLSearchParams(search).has("ref")) {
    history.replaceState(history.state, "", `${pathname}${withoutRef(search)}${hash}`);
  }
  const onClick = (e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest("a") : null;
    const target = link && profileFor(link.href);
    if (target) visit?.click(target);
  };
  document.addEventListener("click", onClick, { capture: true });
  // Middle click (open in a new tab).
  document.addEventListener("auxclick", (e) => e.button === 1 && onClick(e), { capture: true });
};
