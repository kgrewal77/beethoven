// Production server (Cloud Run): serves the built site from dist/ and the
// /api/concerts, /api/places, /api/log and /api/visit endpoints. Runs directly as TypeScript (Node type stripping).
// Text files go out pre-compressed (Brotli or gzip, written by the build),
// and every response carries the security headers.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { clientLog } from "./clientLog.ts";
import { acceptedEncodings, COMPRESSIBLE, SUFFIX } from "./compression.ts";
import { concertsApi } from "./concertsApi.ts";
import { oldDomain } from "./oldDomain.ts";
import { placesApi } from "./placesApi.ts";
import { readScriptHashes, securityHeaders } from "./securityHeaders.ts";
import { visitLog } from "./visitLog.ts";

const PORT = Number(process.env.PORT) || 8080;
const DIST = resolve(import.meta.dirname, "../dist");

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

const scriptHashes = readScriptHashes(DIST);
if (!scriptHashes.length) console.warn("No inline-script hashes in dist/: run the build first");
const SECURITY_HEADERS = Object.entries(securityHeaders(scriptHashes));

/** The file to send for `file`: its .br or .gz copy if the browser takes one. */
const encodedVariant = async (file: string, acceptEncoding: string | undefined) => {
  if (!COMPRESSIBLE.has(extname(file))) return { path: file, encoding: undefined };
  for (const encoding of acceptedEncodings(acceptEncoding)) {
    const path = file + SUFFIX[encoding];
    try {
      if ((await stat(path)).isFile()) return { path, encoding };
    } catch {
      // no copy in this encoding (small file, or not built with it)
    }
  }
  return { path: file, encoding: undefined };
};

const api = concertsApi();
const log = clientLog();
const visits = visitLog();
const places = placesApi();
const redirectOldDomain = oldDomain();

/** Resolves a URL path to a file inside dist/, or undefined. */
const findFile = async (pathname: string) => {
  const path = join(DIST, normalize(decodeURIComponent(pathname)));
  if (!path.startsWith(DIST + sep)) return undefined; // no escaping dist/
  try {
    const info = await stat(path);
    if (info.isFile()) return path;
    if (info.isDirectory()) {
      const index = join(path, "index.html");
      if ((await stat(index)).isFile()) return index;
    }
  } catch {
    // not found
  }
  return undefined;
};

const server = createServer((req, res) => {
  for (const [name, value] of SECURITY_HEADERS) res.setHeader(name, value);
  const serveFile = async () => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    let file: string | undefined;
    try {
      file = await findFile(pathname);
    } catch {
      file = undefined; // malformed URL encoding
    }
    // Unknown paths still get the app (so a mistyped link isn't a dead end),
    // but with a 404 so search engines don't index them as copies of /.
    if (!file) {
      res.statusCode = 404;
      file = join(DIST, "index.html");
    }

    res.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream");
    // Vite fingerprints everything in assets/, so it can be cached forever.
    res.setHeader(
      "Cache-Control",
      pathname.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=300",
    );
    const sent = await encodedVariant(file, req.headers["accept-encoding"]);
    if (COMPRESSIBLE.has(extname(file))) res.setHeader("Vary", "Accept-Encoding");
    if (sent.encoding) res.setHeader("Content-Encoding", sent.encoding);
    res.setHeader("Content-Length", (await stat(sent.path)).size);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(sent.path)
      .on("error", () => res.destroy())
      .pipe(res);
  };
  redirectOldDomain(req, res, () =>
    log(req, res, () =>
      visits(req, res, () => places(req, res, () => api(req, res, serveFile))),
    ),
  );
});

server.listen(PORT, () => console.log(`Listening on :${PORT}`));
process.on("SIGTERM", () => server.close());
