// POST /api/log: error reports from visitors' browsers, written to the server
// log (Cloud Logging in production) next to the server's own errors.
// Only what's needed to fix a bug is kept: the error, where it happened in
// the app, and the browser. No IP, no query string, no cookies.
import type { IncomingMessage, ServerResponse } from "node:http";
import { BodyTooLargeError, clientIp, hourlyLimit, readBody, send } from "./http.ts";

const MAX_BODY = 8 * 1024; // bytes
const REPORTS_PER_HOUR = 30; // per visitor IP

const SOURCES = ["error", "rejection", "render"] as const;
type Source = (typeof SOURCES)[number];

export type ClientErrorReport = {
  source: Source;
  message: string;
  stack?: string;
  componentStack?: string;
  /** Path only, e.g. "/de". */
  page?: string;
};

const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined;

/** A trimmed, size-capped report, or undefined if the payload isn't one. */
export const parseReport = (raw: unknown): ClientErrorReport | undefined => {
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  const message = text(r.message, 500);
  const source = SOURCES.find((s) => s === r.source);
  if (!message || !source) return undefined;
  const page = text(r.page, 100);
  return {
    source,
    message,
    stack: text(r.stack, 3000),
    componentStack: text(r.componentStack, 2000),
    page: page?.startsWith("/") ? page.split(/[?#]/)[0] : undefined,
  };
};

/**
 * Connect-style middleware. `log` gets one JSON line per report; Cloud
 * Logging reads `severity` and `message` from it.
 */
export const clientLog = (log: (line: string) => void = (line) => console.error(line)) => {
  const allow = hourlyLimit(REPORTS_PER_HOUR);

  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const { pathname } = new URL(req.url ?? "", "http://localhost");
    if (pathname !== "/api/log") return next();
    if (req.method !== "POST") return send(res, 405);
    if (!allow(clientIp(req))) return send(res, 429);

    let report: ClientErrorReport | undefined;
    try {
      report = parseReport(JSON.parse(await readBody(req, MAX_BODY)));
    } catch (error) {
      return send(res, error instanceof BodyTooLargeError ? 413 : 400);
    }
    if (!report) return send(res, 400);

    const userAgent = req.headers["user-agent"]?.slice(0, 300);
    log(
      JSON.stringify({
        ...report,
        severity: "ERROR",
        message: `[client] ${report.message}`,
        userAgent,
      }),
    );
    send(res, 204);
  };
};
