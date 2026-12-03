import { describe, expect, it } from "vitest";
import {
  content,
  contentFor,
  DEFAULT_LANGUAGE,
  format,
  formatParts,
  groupBundles,
  languageFromPath,
  mergeContent,
  resolveLanguage,
  SUPPORTED_LANGUAGES,
} from "../content.ts";

// Every language's files, raw, to check them against English.
const files = import.meta.glob("../../content/*/*.json", { eager: true, import: "default" });

describe("resolveLanguage", () => {
  const supported = ["en", "fr", "pt-br"];

  it("serves English to English browsers, whatever the region", () => {
    expect(resolveLanguage(["en-US"], supported)).toBe("en");
    expect(resolveLanguage(["en-GB", "fr"], supported)).toBe("en");
  });

  it("takes the first preference it supports", () => {
    expect(resolveLanguage(["de-DE", "fr-CA", "en"], supported)).toBe("fr");
  });

  it("prefers an exact regional match, ignoring case", () => {
    expect(resolveLanguage(["PT-BR"], supported)).toBe("pt-br");
  });

  it("falls back to the default for unsupported or missing preferences", () => {
    expect(resolveLanguage(["ja", "ko"], supported)).toBe(DEFAULT_LANGUAGE);
    expect(resolveLanguage([], supported)).toBe(DEFAULT_LANGUAGE);
  });
});

describe("languageFromPath", () => {
  const supported = ["en", "de"];

  it("picks a supported language from the first path segment", () => {
    expect(languageFromPath("/de", supported)).toBe("de");
    expect(languageFromPath("/DE/", supported)).toBe("de");
    expect(languageFromPath("/de/anything", supported)).toBe("de");
  });

  it("ignores the root, unsupported languages and other paths", () => {
    expect(languageFromPath("/", supported)).toBeUndefined();
    expect(languageFromPath("/fr", supported)).toBeUndefined();
    expect(languageFromPath("/assets/de", supported)).toBeUndefined();
  });
});

describe("mergeContent", () => {
  const base = { a: "A", nested: { b: "B", c: "C" }, list: ["x", "y"] };

  it("uses the translation where there is one, English elsewhere", () => {
    expect(mergeContent(base, { nested: { b: "Bé" } })).toEqual({
      a: "A", nested: { b: "Bé", c: "C" }, list: ["x", "y"],
    });
  });

  it("replaces lists whole", () => {
    expect(mergeContent(base, { list: ["z"] }).list).toEqual(["z"]);
  });

  it("ignores values of the wrong kind and keys English doesn't have", () => {
    expect(mergeContent(base, { a: 5, nested: "oops", extra: "?" })).toEqual(base);
  });
});

describe("groupBundles", () => {
  it("groups files by language folder and namespace", () => {
    expect(
      groupBundles({
        "../content/en/chat.json": { a: 1 },
        "../content/FR/chat.json": { a: 2 },
        "../content/fr/common.json": { b: 3 },
        "../somewhere/else.json": {},
      }),
    ).toEqual({ en: { chat: { a: 1 } }, fr: { chat: { a: 2 }, common: { b: 3 } } });
  });
});

describe("format", () => {
  it("fills placeholders and leaves unknown ones", () => {
    expect(format("No concerts near {place}. {other}", { place: "Denver" })).toBe(
      "No concerts near Denver. {other}",
    );
  });

  it("returns pieces around non-text values, in the template's order", () => {
    const link = { link: true };
    expect(formatParts("Video by {channel} on YouTube.", { channel: link })).toEqual([
      "Video by ", link, " on YouTube.",
    ]);
  });
});

describe("content", () => {
  it("serves English by default", () => {
    expect(SUPPORTED_LANGUAGES).toContain("en");
    expect(contentFor("en")).toEqual(content);
    expect(contentFor("xx")).toEqual(contentFor("en"));
  });

  it("serves German, keeping English for anything untranslated", () => {
    expect(SUPPORTED_LANGUAGES).toContain("de");
    const de = contentFor("de");
    expect(de.common.player.yes).toBe("Ja");
    expect(de.symphonies.items["9"].recording.conductor).toBe("Herbert von Karajan");
  });

  it("has copy for every error code the app can show", () => {
    expect(Object.keys(content.concerts.errors).sort()).toEqual(
      [
        "city_required", "unknown_city", "rate_limited", "failed",
        "locate_unsupported", "locate_failed", "locate_denied",
      ].sort(),
    );
  });

  it("has a blurb for each of the nine symphonies", () => {
    expect(Object.keys(content.symphonies.items)).toEqual(
      ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
    );
  });

  // Guards translations: each file must match English's shape, so nothing
  // translated is silently dropped by the fallback.
  it("keeps every language's files in the same shape as English", () => {
    const shape = (v: unknown): unknown =>
      Array.isArray(v)
        ? "list"
        : typeof v === "object" && v !== null
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
          : typeof v;
    const keys = (v: unknown, prefix = ""): string[] =>
      typeof v === "object" && v !== null && !Array.isArray(v)
        ? Object.entries(v).flatMap(([k, x]) => keys(x, `${prefix}${k}.`))
        : [prefix];

    const bundles = groupBundles(files);
    for (const [lang, bundle] of Object.entries(bundles)) {
      for (const [namespace, data] of Object.entries(bundle)) {
        const english = bundles.en[namespace as keyof typeof bundle];
        expect(english, `${lang}/${namespace}.json has no English original`).toBeDefined();
        const extra = keys(data).filter((k) => !keys(english).includes(k));
        expect(extra, `${lang}/${namespace}.json keys not in English`).toEqual([]);
        expect(
          mergeContent(shape(english), shape(data)),
          `${lang}/${namespace}.json value types`,
        ).toEqual(shape(english));
      }
    }
  });
});
