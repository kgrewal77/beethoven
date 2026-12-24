// Sends visitors on the site's old address to the same page on the new one.
import type { IncomingMessage, ServerResponse } from "node:http";

const OLD_HOST = "beethoven.storygrapher.app";
// Same as SITE_URL in src/helpers/site.ts (a test checks). Not imported: the
// production image has no src/.
const NEW_ORIGIN = "https://beethoven.kabirgrewal.dev";

/** Where a request should be redirected to, or undefined to serve it here. */
export const redirectTarget = (host: string | undefined, url = "/") => {
  if (host?.toLowerCase().replace(/:\d+$/, "") !== OLD_HOST) return undefined;
  // Tabs still open on the old address call the API from there, and the
  // browser would block a redirect to another origin.
  if (url.startsWith("/api/")) return undefined;
  return NEW_ORIGIN + (url.startsWith("/") ? url : "/");
};

export const oldDomain = () => (req: IncomingMessage, res: ServerResponse, next: () => void) => {
  const location = redirectTarget(req.headers.host, req.url);
  if (!location) return next();
  // Browsers may keep a 301 indefinitely; an hour leaves room to undo it.
  res.writeHead(301, { Location: location, "Cache-Control": "public, max-age=3600" }).end();
};
