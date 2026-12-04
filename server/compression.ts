// Pre-compressed static files. The build writes a Brotli (.br) and a gzip
// (.gz) copy next to each text file in dist/; the server picks the best one
// the browser accepts. Compressing at build time means the slowest (smallest)
// settings cost nothing per request.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

/** File types worth compressing (images and fonts are compressed already). */
export const COMPRESSIBLE = new Set([".html", ".js", ".css", ".svg", ".xml", ".json", ".txt"]);

const MIN_BYTES = 1024; // below this, headers outweigh the saving

export type Encoding = "br" | "gzip";
export const SUFFIX: Record<Encoding, string> = { br: ".br", gzip: ".gz" };

/** Writes .br and .gz copies of every compressible file under `dir`. */
export const precompress = (dir: string) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      precompress(path);
      continue;
    }
    if (!COMPRESSIBLE.has(extname(path)) || statSync(path).size < MIN_BYTES) continue;
    const data = readFileSync(path);
    const br = brotliCompressSync(data, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
        [constants.BROTLI_PARAM_SIZE_HINT]: data.length,
      },
    });
    const gz = gzipSync(data, { level: 9 });
    if (br.length < data.length) writeFileSync(path + SUFFIX.br, br);
    if (gz.length < data.length) writeFileSync(path + SUFFIX.gzip, gz);
  }
};

/**
 * The encodings the browser accepts, best first (Brotli, then gzip), from an
 * Accept-Encoding header. Honours q=0 ("not this one") and "*".
 */
export const acceptedEncodings = (header: string | undefined): Encoding[] => {
  const q = new Map<string, number>();
  for (const part of (header ?? "").toLowerCase().split(",")) {
    const [rawName, ...params] = part.split(";");
    const name = rawName.trim();
    if (!name) continue;
    const weight = params.map((p) => p.trim().match(/^q=([\d.]+)$/)?.[1]).find(Boolean);
    q.set(name, weight === undefined ? 1 : Number(weight));
  }
  const ok = (name: Encoding) => (q.get(name) ?? (q.get("*") || 0)) > 0;
  return (["br", "gzip"] as const).filter(ok);
};
