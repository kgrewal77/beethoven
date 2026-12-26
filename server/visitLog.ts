// POST /api/visit: visit counts from the browser (src/helpers/visits.ts),
// written to the server log. Only the link's tag, the referring host, the
// page and profile clicks are kept. No IP, browser details or cookies.
import type { IncomingMessage, ServerResponse } from "node:http";
import { BodyTooLargeError, clientIp, hourlyLimit, readBody, send } from "./http.ts";

const MAX_BODY = 1024; // bytes
const EVENTS_PER_HOUR = 120; // per visitor IP (kept in memory only)
const BOTS = /bot|crawl|spider|preview|headless|lighthouse/i;

const match = (v: unknown, pattern: RegExp) =>
  typeof v === "string" && pattern.test(v) ? v : undefined;

/** The known fields of an event, or undefined if the payload isn't one. */
export const parseVisit = (raw: unknown) => {
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  const visit = match(r.visit, /^[a-z0-9]{1,16}$/);
  const event = match(r.event, /^(visit|page|click)$/);
  const page = match(r.page, /^\/[\w/%-]{0,99}$/);
  const target = match(r.target, /^(github|linkedin)$/);
  if (!visit || !event || !page || (event === "click") !== Boolean(target)) return undefined;
  return {
    visit,
    event,
    page,
    ref: match(r.ref, /^[a-z0-9_-]{1,40}$/),
    from: match(r.from, /^[a-z0-9.-]{1,100}$/),
    target,
  };
};

/** Connect-style middleware. `log` gets one JSON line per event. */
export const visitLog = (log: (line: string) => void = (line) => console.log(line)) => {
  const allow = hourlyLimit(EVENTS_PER_HOUR);

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url?.split("?")[0] !== "/api/visit") return next();
    if (req.method !== "POST") return send(res, 405);
    if (!allow(clientIp(req))) return send(res, 429);

    let event: ReturnType<typeof parseVisit>;
    try {
      event = parseVisit(JSON.parse(await readBody(req, MAX_BODY)));
    } catch (error) {
      return send(res, error instanceof BodyTooLargeError ? 413 : 400);
    }
    if (!event) return send(res, 400);

    if (!BOTS.test(req.headers["user-agent"] ?? "")) {
      const source = event.ref ?? event.from ?? "direct";
      log(
        JSON.stringify({
          severity: "INFO",
          message: `[visit] ${source}: ${event.event} ${event.target ?? event.page}`,
          ...event,
        }),
      );
    }
    send(res, 204);
  };
};
