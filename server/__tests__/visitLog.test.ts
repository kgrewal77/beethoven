import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseVisit, visitLog } from "../visitLog.ts";

let lines: string[];
let handler: ReturnType<typeof visitLog>;

beforeEach(() => {
  lines = [];
  handler = visitLog((line) => lines.push(line));
});

const call = async (
  body: string,
  { url = "/api/visit", method = "POST", ip = "203.0.113.1", agent = "TestBrowser/1.0" } = {},
) => {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    url,
    method,
    headers: { "user-agent": agent },
    socket: { remoteAddress: ip },
  });
  const res = { statusCode: 0, setHeader: () => {}, end: () => {} };
  const next = vi.fn();
  await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, next);
  return { status: res.statusCode, next };
};

const visit = { visit: "abc123", event: "visit", page: "/bio", ref: "acme", from: "www.linkedin.com" };
const body = JSON.stringify(visit);

describe("parseVisit", () => {
  it("keeps known fields only", () => {
    expect(parseVisit({ ...visit, email: "x@example.com" })).toEqual({ ...visit, target: undefined });
  });

  it("drops a malformed tag or referrer, and rejects anything else malformed", () => {
    expect(parseVisit({ ...visit, ref: "a b\n", from: "<x>" })).toMatchObject({ ref: undefined, from: undefined });
    expect(parseVisit(null)).toBeUndefined();
    expect(parseVisit({ ...visit, event: "other" })).toBeUndefined();
    expect(parseVisit({ ...visit, page: "/bio?email=x" })).toBeUndefined();
    expect(parseVisit({ ...visit, event: "click" })).toBeUndefined();
  });
});

describe("POST /api/visit", () => {
  it("passes other paths through and only accepts POST", async () => {
    expect((await call("{}", { url: "/api/log" })).next).toHaveBeenCalled();
    expect((await call("", { method: "GET" })).status).toBe(405);
  });

  it("writes one line per event, without the IP or browser", async () => {
    expect((await call(body)).status).toBe(204);
    await call(JSON.stringify({ ...visit, event: "click", target: "github" }));
    expect(lines.map((l) => JSON.parse(l).message)).toEqual([
      "[visit] acme: visit /bio",
      "[visit] acme: click github",
    ]);
    expect(lines.join()).not.toMatch(/203\.0\.113\.1|TestBrowser/);
  });

  it("falls back to the referring site, then direct", async () => {
    await call(JSON.stringify({ ...visit, ref: undefined }));
    await call(JSON.stringify({ ...visit, ref: undefined, from: undefined }));
    expect(lines.map((l) => JSON.parse(l).message)).toEqual([
      "[visit] www.linkedin.com: visit /bio",
      "[visit] direct: visit /bio",
    ]);
  });

  it("ignores bots", async () => {
    expect((await call(body, { agent: "Googlebot/2.1" })).status).toBe(204);
    expect(lines).toEqual([]);
  });

  it("rejects bad and oversized bodies, and limits each visitor", async () => {
    expect((await call("not json")).status).toBe(400);
    expect((await call(JSON.stringify({ ...visit, x: "x".repeat(2000) }))).status).toBe(413);
    for (let i = 0; i < 118; i++) await call(body);
    expect((await call(body)).status).toBe(429);
    expect((await call(body, { ip: "198.51.100.7" })).status).toBe(204);
  });
});
