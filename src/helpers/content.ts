// User-facing copy, CMS style: src/content/<language>/<namespace>.json.
// English is the reference: it defines the shape (and the types), and fills
// in anything another language hasn't translated yet. To add a language,
// add a folder with any of the same namespace files.
import chat from "../content/en/chat.json";
import common from "../content/en/common.json";
import concerts from "../content/en/concerts.json";
import programme from "../content/en/programme.json";
import stream from "../content/en/stream.json";
import symphonies from "../content/en/symphonies.json";
import { mergeContent } from "./merge.ts";

export { mergeContent };

const english = { chat, common, concerts, programme, stream, symphonies };

export type Content = typeof english;
export type Namespace = keyof Content;

export const DEFAULT_LANGUAGE = "en";

type Bundle = Partial<Record<Namespace, unknown>>;

/** Groups content files by language: "../content/fr/chat.json" → fr.chat. */
export const groupBundles = (files: Record<string, unknown>) => {
  const bundles: Record<string, Bundle> = {};
  for (const [path, data] of Object.entries(files)) {
    const match = path.match(/\/content\/([^/]+)\/([^/]+)\.json$/);
    if (!match) continue;
    const [, lang, namespace] = match;
    (bundles[lang.toLowerCase()] ??= {})[namespace as Namespace] = data;
  }
  return bundles;
};

// Every language's files, bundled at build time.
const bundles = groupBundles(
  import.meta.glob("../content/*/*.json", { eager: true, import: "default" }),
);

export const SUPPORTED_LANGUAGES = Object.keys(bundles);

/**
 * The best supported language for the browser's preferences, in order:
 * an exact tag match ("pt-br"), then the base language ("en-GB" → "en"),
 * then the default.
 */
export const resolveLanguage = (
  requested: readonly string[],
  supported: readonly string[] = SUPPORTED_LANGUAGES,
  fallback = DEFAULT_LANGUAGE,
) => {
  const available = new Set(supported.map((l) => l.toLowerCase()));
  for (const tag of requested) {
    const lower = tag.toLowerCase();
    if (available.has(lower)) return lower;
    const base = lower.split("-")[0];
    if (available.has(base)) return base;
  }
  return fallback;
};

/** All content for a language, falling back to English where it's missing. */
export const contentFor = (lang: string): Content =>
  mergeContent(english, bundles[lang.toLowerCase()] ?? {});

const browserLanguages = (): readonly string[] => {
  if (typeof navigator === "undefined") return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
};

/**
 * A language named by the URL's first path segment ("/de", "/de/…"), if
 * supported. Lets a link pick the language whatever the browser asks for.
 */
export const languageFromPath = (
  pathname: string,
  supported: readonly string[] = SUPPORTED_LANGUAGES,
) => {
  const segment = pathname.split("/")[1]?.toLowerCase();
  return segment && supported.some((l) => l.toLowerCase() === segment)
    ? segment
    : undefined;
};

/** The visitor's language, chosen once per page load: URL first, then browser. */
export const language =
  (typeof location !== "undefined" && languageFromPath(location.pathname)) ||
  resolveLanguage(browserLanguages());

/** The visitor's content. */
export const content = contentFor(language);

type Vars = Record<string, string | number>;

/** Fills `{name}` placeholders; unknown ones are left as they are. */
export const format = (template: string, vars: Vars) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );

/**
 * Like `format`, but values can be anything (e.g. a link element), so a
 * sentence can keep a link in its translated position. Returns the pieces.
 */
export const formatParts = <T>(template: string, vars: Record<string, T>) =>
  template
    .split(/(\{\w+\})/)
    .filter(Boolean)
    .map((part): string | T => {
      const key = part.match(/^\{(\w+)\}$/)?.[1];
      return key !== undefined && key in vars ? vars[key] : part;
    });
