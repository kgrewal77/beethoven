// Small helpers shared by the API middlewares.
import type { IncomingMessage, ServerResponse } from "node:http";

export const send = (res: ServerResponse, status: number, body?: unknown) => {
  res.statusCode = status;
  if (body === undefined) return void res.end();
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
};

// Behind Cloud Run's front end the socket address is Google's, so use the
// first X-Forwarded-For hop there. Elsewhere (dev) the header isn't trusted.
export const clientIp = (req: IncomingMessage) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (process.env.K_SERVICE && typeof forwarded === "string") {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress ?? "unknown";
};

/** A per-key sliding-window limit: true if another hit is allowed this hour. */
export const hourlyLimit = (max: number) => {
  const hits = new Map<string, number[]>();
  return (key: string) => {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < 3600_000);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
};

export class BodyTooLargeError extends Error {}

/** Reads a request body as text, giving up past `max` bytes. */
export const readBody = async (req: IncomingMessage, max: number) => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    size += buffer.length;
    if (size > max) throw new BodyTooLargeError();
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
};
