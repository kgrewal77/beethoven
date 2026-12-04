// Security headers for every response, shared by the production server and
// the a11y scan's preview server (so the scan catches anything the policy
// blocks).
//
// Content-Security-Policy: scripts only from this site and YouTube's player
// API, plus the inline scripts in the built HTML, allowed by hash (the build
// writes them to dist/csp.json). Styles allow inline: React style props and
// the inline <style> blocks are low-risk, and hashing every style isn't worth
// it. Everything else is listed per type.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Where the build records the inline-script hashes. */
export const CSP_FILE = "csp.json";

/**
 * CSP hashes ("'sha256-…'") of the inline scripts in `html` that run: every
 * <script> without a src, except data blocks such as JSON-LD. Line endings
 * are normalised to LF first, as the browser's HTML parser does before it
 * hashes (a Windows checkout has CRLF).
 */
export const inlineScriptHashes = (html: string) =>
  [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attrs]) => !/\bsrc\s*=/i.test(attrs) && !/\btype\s*=\s*["']?application\/(ld\+)?json/i.test(attrs))
    .map(([, , body]) => body.replace(/\r\n?/g, "\n"))
    .map((body) => `'sha256-${createHash("sha256").update(body).digest("base64")}'`);

/** The hashes the build recorded in `dist`, or none if it hasn't been built. */
export const readScriptHashes = (dist: string): string[] => {
  const file = join(dist, CSP_FILE);
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as string[]) : [];
};

export const contentSecurityPolicy = (scriptHashes: readonly string[]) =>
  [
    "default-src 'self'",
    // 'report-sample': violation reports include the blocked code's start.
    `script-src 'self' 'report-sample' https://www.youtube.com ${scriptHashes.join(" ")}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://i.ytimg.com",
    "font-src 'self' data:", // Vite inlines small font files into the CSS
    // Recordings stream from archive.org, which redirects to numbered hosts.
    "media-src 'self' https://archive.org https://*.archive.org",
    // Light mode's video (privacy-enhanced embed; the player API may use www).
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
    // City from the visitor's location (concert finder).
    "connect-src 'self' https://api.bigdatacloud.net",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

/** Headers for every response. */
export const securityHeaders = (scriptHashes: readonly string[]): Record<string, string> => ({
  "Content-Security-Policy": contentSecurityPolicy(scriptHashes),
  // Browsers ignore this over plain http (local runs), so it's safe to always send.
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY", // older browsers; frame-ancestors covers the rest
  // YouTube's embed needs the origin as referrer, so not "no-referrer".
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Location is used by the concert finder; nothing else is needed.
  "Permissions-Policy": "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)",
  "Cross-Origin-Opener-Policy": "same-origin",
});
