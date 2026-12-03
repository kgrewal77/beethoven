import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clientLog, parseReport } from "../clientLog.ts";

let lines: string[];
let handler: ReturnType<typeof clientLog>;

beforeEach(() => {
  lines = [];
  handler = clientLog((line) => lines.push(line));
});

const call = async (
  body: string,
  { url = "/api/log", method = "POST", ip = "203.0.113.1" } = {},
) => {
  const req = Object.assign(Readable.from([Buffer.from(body)]), {
    url,
    method,
    headers: { "user-agent": "TestBrowser/1.0" },
    socket: { remoteAddress: ip },
  });
  const res = { statusCode: 0, setHeader: () => {}, end: () => {} };
  const next = vi.fn();
  await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, next);
  return { status: res.statusCode, next };
};

const report = { source: "error", message: "TypeError: x is undefined", page: "/de" };

describe("parseReport", () => {
  it("keeps a valid report", () => {
    expect(parseReport({ ...report, stack: "at App" })).toEqual({
      ...report,
      stack: "at App",
      componentStack: undefined,
    });
  });

  it("rejects payloads without a message or a known source", () => {
    expect(parseReport(null)).toBeUndefined();
    expect(parseReport({ source: "error" })).toBeUndefined();
    expect(parseReport({ source: "other", message: "x" })).toBeUndefined();
  });

  it("caps sizes and keeps only the page path", () => {
    const parsed = parseReport({
      ...report,
      message: "m".repeat(5000),
      page: "/de?seed=4#top",
    })!;
    expect(parsed.message).toHaveLength(500);
    expect(parsed.page).toBe("/de");
    expect(parseReport({ ...report, page: "https://evil.example" })!.page).toBeUndefined();
  });
});

describe("POST /api/log", () => {
  it("passes other paths through", async () => {
    expect((await call("{}", { url: "/api/concerts" })).next).toHaveBeenCalled();
  });

  it("only accepts POST", async () => {
    expect((await call("", { method: "GET" })).status).toBe(405);
  });

  it("writes one structured line per report", async () => {
    expect((await call(JSON.stringify(report))).status).toBe(204);
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({
      severity: "ERROR",
      message: "[client] TypeError: x is undefined",
      page: "/de",
      userAgent: "TestBrowser/1.0",
    });
  });

  it("rejects bad JSON, invalid reports and oversized bodies without logging", async () => {
    expect((await call("not json")).status).toBe(400);
    expect((await call(JSON.stringify({ message: "no source" }))).status).toBe(400);
    expect((await call(JSON.stringify({ ...report, stack: "s".repeat(10_000) }))).status).toBe(413);
    expect(lines).toEqual([]);
  });

  it("limits each visitor to 30 reports an hour", async () => {
    for (let i = 0; i < 30; i++) await call(JSON.stringify(report));
    expect((await call(JSON.stringify(report))).status).toBe(429);
    expect((await call(JSON.stringify(report), { ip: "198.51.100.7" })).status).toBe(204);
    expect(lines).toHaveLength(31);
  });
});
