// Sends errors from the visitor's browser to /api/log, so they show up in the
// server log. Each distinct error is sent once per page load, and only the
// first few, so a loop can't flood the log.

export type ErrorSource = "error" | "rejection" | "render";

export type ErrorReport = {
  source: ErrorSource;
  message: string;
  stack?: string;
  componentStack?: string;
  page: string;
};

const MAX_PER_PAGE = 5;

/** Report body for any thrown value. `page` is a path, never a query string. */
export const toReport = (
  error: unknown,
  source: ErrorSource,
  page: string,
  componentStack?: string,
): ErrorReport => {
  const isError = error instanceof Error;
  const message = isError
    ? `${error.name}: ${error.message}`
    : typeof error === "string"
      ? error
      : (() => {
          try {
            return JSON.stringify(error) ?? String(error);
          } catch {
            return String(error);
          }
        })();
  return {
    source,
    message: message || "Unknown error",
    stack: isError ? error.stack : undefined,
    componentStack: componentStack || undefined,
    page,
  };
};

/** A reporter that skips repeats and stops after `max` reports. */
export const createReporter = (
  send: (report: ErrorReport) => void,
  page: () => string,
  max = MAX_PER_PAGE,
) => {
  const seen = new Set<string>();
  return (error: unknown, source: ErrorSource, componentStack?: string) => {
    if (seen.size >= max) return;
    const report = toReport(error, source, page(), componentStack);
    if (seen.has(report.message)) return;
    seen.add(report.message);
    try {
      send(report);
    } catch {
      // reporting must never cause errors of its own
    }
  };
};

const post = (report: ErrorReport) => {
  const body = JSON.stringify(report);
  // sendBeacon survives the page closing; fetch is the fallback.
  const blob = new Blob([body], { type: "application/json" });
  if (navigator.sendBeacon?.("/api/log", blob)) return;
  void fetch("/api/log", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
};

/** Reports an error (in production; in dev the console already shows it). */
export const reportError = createReporter(
  (report) => {
    if (import.meta.env.PROD) post(report);
  },
  () => location.pathname,
);

/** Reports uncaught errors and unhandled promise rejections. */
export const installErrorReporting = () => {
  window.addEventListener("error", (e) => {
    // Cross-origin scripts (extensions, embeds) only give "Script error."
    // with no detail: nothing we can act on.
    if (!e.error && (!e.message || e.message === "Script error.")) return;
    reportError(e.error ?? e.message, "error");
  });
  window.addEventListener("unhandledrejection", (e) =>
    reportError(e.reason, "rejection"),
  );
};
