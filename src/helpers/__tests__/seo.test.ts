import { describe, expect, it } from "vitest";
import common from "../../content/en/common.json";
import deCommon from "../../content/de/common.json";
import programme from "../../content/en/programme.json";
import symphonies from "../../content/en/symphonies.json";
import {
  allPages,
  pageMeta,
  pageUrl,
  seoHead,
  sitemap,
  structuredData,
  summarize,
  type SlugsByLanguage,
} from "../seo.ts";
import { escapeHtml } from "../html.ts";
import { SITE_URL } from "../site.ts";

const copy = { common, programme, symphonies };
const languages = ["en", "de"];
const slugs: SlugsByLanguage = { en: common.routes, de: deCommon.routes };
const head = (page = 0, lang = "en") => seoHead({ lang, page, languages, slugs, copy });

describe("pageUrl", () => {
  it("gives each page an address in each language", () => {
    expect(pageUrl(0, "en", slugs)).toBe(`${SITE_URL}/`);
    expect(pageUrl(0, "de", slugs)).toBe(`${SITE_URL}/de`);
    expect(pageUrl(5, "en", slugs)).toBe(`${SITE_URL}/symphony/5`);
    expect(pageUrl(5, "de", slugs)).toBe(`${SITE_URL}/de/sinfonie/5`);
    expect(pageUrl(10, "de", slugs)).toBe(`${SITE_URL}/de/konzerte`);
    expect(pageUrl(11, "de", slugs)).toBe(`${SITE_URL}/de/vita`);
  });
});

describe("summarize", () => {
  it("keeps short text whole", () => {
    expect(summarize("Short.")).toBe("Short.");
  });

  it("keeps whole sentences that fit", () => {
    const text = `${"a".repeat(80)}. ${"b".repeat(60)}. ${"c".repeat(60)}.`;
    expect(summarize(text)).toBe(`${"a".repeat(80)}. ${"b".repeat(60)}.`);
  });

  it("cuts a long first sentence at a word, with an ellipsis", () => {
    const out = summarize(`${"word ".repeat(60)}end.`);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out).toMatch(/word…$/);
  });
});

describe("pageMeta", () => {
  it("titles and describes each kind of page", () => {
    expect(pageMeta(0, copy)).toEqual({
      title: common.documentTitle.dark,
      description: common.meta.description,
    });
    expect(pageMeta(3, copy).title).toBe("Symphony No. 3 “Eroica” · Beethoven's Symphonies");
    expect(pageMeta(3, copy).description.length).toBeLessThanOrEqual(160);
    expect(symphonies.items["3"].blurb).toContain(pageMeta(3, copy).description.replace(/…$/, ""));
    expect(pageMeta(10, copy).title).toContain(common.meta.concertsTitle);
    expect(pageMeta(11, copy).description).toBe(common.meta.bioDescription);
  });
});

describe("seoHead", () => {
  it("describes the page from its copy", () => {
    const meta = pageMeta(5, copy);
    expect(head(5)).toContain(`<meta name="description" content="${escapeHtml(meta.description)}" />`);
    expect(head(5)).toContain(`<meta property="og:title" content="${escapeHtml(meta.title)}" />`);
  });

  it("points to itself as canonical and links the same page in every language", () => {
    const de = head(5, "de");
    expect(de).toContain(`<link rel="canonical" href="${SITE_URL}/de/sinfonie/5" />`);
    expect(de).toContain(`hreflang="en" href="${SITE_URL}/symphony/5"`);
    expect(de).toContain(`hreflang="x-default" href="${SITE_URL}/symphony/5"`);
    expect(de).toContain(`<meta property="og:url" content="${SITE_URL}/de/sinfonie/5" />`);
  });

  it("names the page's locale and the others as alternates", () => {
    expect(head(0, "de")).toContain('<meta property="og:locale" content="de_DE" />');
    expect(head(0, "de")).toContain('<meta property="og:locale:alternate" content="en_US" />');
  });

  it("uses an absolute, full-size share image", () => {
    expect(head()).toContain(`<meta property="og:image" content="${SITE_URL}/og-image.jpg" />`);
    expect(head()).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it("escapes copy in attributes and the JSON-LD script", () => {
    const tricky = {
      ...copy,
      common: { ...common, meta: { ...common.meta, description: '"><script>x</script>' } },
    };
    const out = seoHead({ lang: "en", page: 0, languages, slugs, copy: tricky });
    expect(out).not.toContain("<script>x");
    expect(out).toContain("&quot;&gt;&lt;script&gt;");
    expect(out).toContain("\\u003cscript>x"); // "<" escaped in the JSON
  });

  it("embeds valid structured data", () => {
    const json = head().match(/<script type="application\/ld\+json">(.*)<\/script>/)![1];
    expect(JSON.parse(json)).toEqual(structuredData("en", copy));
  });
});

describe("structuredData", () => {
  const graph = structuredData("en", copy)["@graph"];

  it("names the author with their profiles", () => {
    const person = graph.find((n) => n["@type"] === "Person")!;
    expect(person).toMatchObject({ name: "Kabir Grewal", jobTitle: programme.role });
    expect((person as { sameAs: string[] }).sameAs).toHaveLength(2);
  });

  it("lists the nine recordings as compositions by Beethoven", () => {
    const playlist = graph.find((n) => n["@type"] === "MusicPlaylist") as {
      track: { name: string; recordingOf: { composer: { name: string } } }[];
    };
    expect(playlist.track).toHaveLength(9);
    expect(playlist.track[2].name).toBe("Symphony No. 3 “Eroica”");
    expect(playlist.track[0].recordingOf.composer.name).toBe("Ludwig van Beethoven");
  });
});

describe("sitemap", () => {
  it("lists every page in every language, each with its translations", () => {
    const xml = sitemap(languages, slugs);
    expect(allPages(languages)).toHaveLength(24);
    expect(xml.match(/<loc>/g)).toHaveLength(24);
    expect(xml).toContain(`<loc>${SITE_URL}/de/sinfonie/9</loc>`);
    expect(xml).toContain(`<loc>${SITE_URL}/bio</loc>`);
    // Each page lists both languages' versions of itself.
    expect(xml.match(/hreflang="de"/g)).toHaveLength(24);
  });
});
