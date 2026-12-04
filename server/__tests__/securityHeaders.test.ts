import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, inlineScriptHashes, securityHeaders } from "../securityHeaders.ts";

const hash = (s: string) => `'sha256-${createHash("sha256").update(s).digest("base64")}'`;

describe("inlineScriptHashes", () => {
  it("hashes inline scripts exactly as written, skipping external scripts and JSON-LD", () => {
    const body = "\n  document.documentElement.dataset.loading = '';\n";
    const html = `<head>
<script>${body}</script>
<script type="module" crossorigin src="/assets/index.js"></script>
<script type="application/ld+json">{"@context":"https://schema.org"}</script>
<script type="module">import("/x.js")</script>
</head>`;
    expect(inlineScriptHashes(html)).toEqual([hash(body), hash('import("/x.js")')]);
  });

  it("hashes what the browser sees: CRLF and CR read as LF", () => {
    const lf = "\n  a();\n  b();\n";
    const crlf = lf.replace(/\n/g, "\r\n");
    const cr = lf.replace(/\n/g, "\r");
    expect(inlineScriptHashes(`<script>${crlf}</script>`)).toEqual([hash(lf)]);
    expect(inlineScriptHashes(`<script>${cr}</script>`)).toEqual([hash(lf)]);
  });
});

describe("contentSecurityPolicy", () => {
  it("allows inline scripts by hash only", () => {
    const csp = contentSecurityPolicy(["'sha256-abc'"]);
    const script = csp.split("; ").find((d) => d.startsWith("script-src "));
    expect(script).toBe("script-src 'self' 'report-sample' https://www.youtube.com 'sha256-abc'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe-inline/);
  });

  it("blocks plugins, framing and base-tag tricks", () => {
    const csp = contentSecurityPolicy([]);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
  });
});

describe("securityHeaders", () => {
  it("sends the full set", () => {
    expect(Object.keys(securityHeaders([])).sort()).toEqual([
      "Content-Security-Policy",
      "Cross-Origin-Opener-Policy",
      "Permissions-Policy",
      "Referrer-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "X-Frame-Options",
    ]);
  });
});
