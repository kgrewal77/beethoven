import { describe, expect, it } from "vitest";
import common from "../../content/en/common.json";
import programme from "../../content/en/programme.json";
import symphonies from "../../content/en/symphonies.json";
import { pageUrl, seoHead, sitemap, structuredData } from "../seo.ts";
import { SITE_URL } from "../site.ts";

const copy = { common, programme, symphonies };
const languages = ["en", "de"];
const head = seoHead("en", languages, copy);

describe("pageUrl", () => {
  it("puts English at the root and other languages under their code", () => {
    expect(pageUrl("en")).toBe(`${SITE_URL}/`);
    expect(pageUrl("de")).toBe(`${SITE_URL}/de`);
  });
});

describe("seoHead", () => {
  it("describes the page from its copy", () => {
    expect(head).toContain(`<meta name="description" content="${common.meta.description}" />`);
    expect(head).toContain(`<meta property="og:title" content="${common.documentTitle.dark}" />`);
  });

  it("points to itself as canonical and lists every language", () => {
    expect(head).toContain(`<link rel="canonical" href="${SITE_URL}/" />`);
    expect(seoHead("de", languages, copy)).toContain(`<link rel="canonical" href="${SITE_URL}/de" />`);
    for (const lang of [...languages, "x-default"]) expect(head).toContain(`hreflang="${lang}"`);
  });

  it("names the page's locale and the others as alternates", () => {
    const de = seoHead("de", languages, copy);
    expect(de).toContain('<meta property="og:locale" content="de_DE" />');
    expect(de).toContain('<meta property="og:locale:alternate" content="en_US" />');
  });

  it("uses an absolute, full-size share image", () => {
    expect(head).toContain(`<meta property="og:image" content="${SITE_URL}/og-image.jpg" />`);
    expect(head).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it("escapes copy in attributes and the JSON-LD script", () => {
    const tricky = {
      ...copy,
      common: { ...common, meta: { ...common.meta, description: '"><script>x</script>' } },
    };
    const out = seoHead("en", languages, tricky);
    expect(out).not.toContain("<script>x");
    expect(out).toContain("&quot;&gt;&lt;script&gt;");
    expect(out).toContain(String.raw`\u003cscript>x`);
  });

  it("embeds valid structured data", () => {
    const json = head.match(/<script type="application\/ld\+json">(.*)<\/script>/)![1];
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
  it("lists every language's page with links to the others", () => {
    const xml = sitemap(languages);
    expect(xml.match(/<loc>/g)).toHaveLength(2);
    expect(xml).toContain(`<loc>${SITE_URL}/de</loc>`);
    expect(xml.match(/hreflang="de"/g)).toHaveLength(2);
  });
});
