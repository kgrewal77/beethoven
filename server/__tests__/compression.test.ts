import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { afterEach, describe, expect, it } from "vitest";
import { acceptedEncodings, precompress } from "../compression.ts";

describe("acceptedEncodings", () => {
  it("prefers Brotli, then gzip", () => {
    expect(acceptedEncodings("gzip, deflate, br, zstd")).toEqual(["br", "gzip"]);
  });

  it("offers only what the browser lists", () => {
    expect(acceptedEncodings("gzip")).toEqual(["gzip"]);
    expect(acceptedEncodings("deflate")).toEqual([]);
    expect(acceptedEncodings(undefined)).toEqual([]);
    expect(acceptedEncodings("")).toEqual([]);
  });

  it("honours q=0 and the wildcard", () => {
    expect(acceptedEncodings("br;q=0, gzip;q=0.8")).toEqual(["gzip"]);
    expect(acceptedEncodings("*")).toEqual(["br", "gzip"]);
    expect(acceptedEncodings("*, br;q=0")).toEqual(["gzip"]);
    expect(acceptedEncodings("BR ; q=1.0")).toEqual(["br"]);
  });
});

describe("precompress", () => {
  let dir: string;
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("writes .br and .gz copies of text files, recursively, that decode back", () => {
    dir = mkdtempSync(join(tmpdir(), "precompress-"));
    mkdirSync(join(dir, "assets"));
    const js = "console.log('hello');\n".repeat(200);
    writeFileSync(join(dir, "assets", "app.js"), js);
    writeFileSync(join(dir, "index.html"), "<p>hi</p>".repeat(300));
    precompress(dir);
    expect(brotliDecompressSync(readFileSync(join(dir, "assets", "app.js.br"))).toString()).toBe(js);
    expect(gunzipSync(readFileSync(join(dir, "assets", "app.js.gz"))).toString()).toBe(js);
    expect(readdirSync(dir).sort()).toEqual(["assets", "index.html", "index.html.br", "index.html.gz"]);
  });

  it("skips small files and file types that are already compressed", () => {
    dir = mkdtempSync(join(tmpdir(), "precompress-"));
    writeFileSync(join(dir, "tiny.css"), "a{}");
    writeFileSync(join(dir, "photo.avif"), Buffer.alloc(5000));
    precompress(dir);
    expect(readdirSync(dir).sort()).toEqual(["photo.avif", "tiny.css"]);
  });
});
