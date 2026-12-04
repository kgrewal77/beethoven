// Search and link-preview tags for index.html, one version per language.
// Built at build time (vite.config.ts) from the same copy as the app, so
// titles and descriptions never drift from what the page says.
import type common from "../content/en/common.json";
import type programme from "../content/en/programme.json";
import type symphonies from "../content/en/symphonies.json";
import { media } from "./media.ts";
import { AUTHOR, GITHUB_URL, LINKEDIN_URL, SITE_URL } from "./site.ts";

export type SeoCopy = {
  common: typeof common;
  programme: typeof programme;
  symphonies: typeof symphonies;
};

export const DEFAULT_LANGUAGE = "en";
export const OG_IMAGE = "/og-image.jpg";

/** Each language's address: English at the root, others under /<lang>. */
export const pagePath = (lang: string) => (lang === DEFAULT_LANGUAGE ? "/" : `/${lang}`);
export const pageUrl = (lang: string) => `${SITE_URL}${pagePath(lang)}`;

// Open Graph wants a territory too.
const OG_LOCALES: Record<string, string> = { en: "en_US", de: "de_DE" };
const ogLocale = (lang: string) => OG_LOCALES[lang] ?? lang;

const attr = (s: string) =>
  s.replace(/[&<>"]/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`);

const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** schema.org data: the site, its author, and the nine recordings. */
export const structuredData = (lang: string, { common, programme, symphonies: copy }: SeoCopy) => {
  const site = `${SITE_URL}/`;
  const tracks = media.map((m, i) => {
    const number = i + 1;
    const item = copy.items[String(number) as keyof typeof copy.items];
    const nickname = "nickname" in item ? item.nickname : undefined;
    const name = nickname
      ? fill(copy.titleWithNickname, { number, nickname })
      : fill(copy.title, { number });
    return {
      "@type": "MusicRecording",
      name,
      url: m.source,
      byArtist: { "@type": "MusicGroup", name: item.recording.orchestra },
      recordingOf: {
        "@type": "MusicComposition",
        name,
        musicalKey: item.key,
        composer: { "@type": "Person", name: "Ludwig van Beethoven" },
      },
    };
  });
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site}#website`,
        url: site,
        name: common.documentTitle.dark,
        description: common.meta.description,
        inLanguage: lang,
        author: { "@id": `${site}#author` },
      },
      {
        "@type": "Person",
        "@id": `${site}#author`,
        name: AUTHOR,
        jobTitle: programme.role,
        url: site,
        sameAs: [GITHUB_URL, LINKEDIN_URL],
      },
      {
        "@type": "MusicPlaylist",
        name: copy.mediaAlbum,
        numTracks: tracks.length,
        track: tracks,
      },
    ],
  };
};

/** The <head> tags for one language's page. */
export const seoHead = (lang: string, languages: readonly string[], copy: SeoCopy) => {
  const { common } = copy;
  const title = common.documentTitle.dark;
  const description = common.meta.description;
  const image = `${SITE_URL}${OG_IMAGE}`;
  // JSON in a <script>: "<" escaped so copy can never close the tag.
  const json = JSON.stringify(structuredData(lang, copy)).replace(/</g, "\\u003c");
  return [
    `<meta name="description" content="${attr(description)}" />`,
    `<meta name="author" content="${attr(AUTHOR)}" />`,
    `<meta name="theme-color" content="#0f0e0c" />`,
    `<link rel="canonical" href="${pageUrl(lang)}" />`,
    ...languages.map((l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl(l)}" />`),
    `<link rel="alternate" hreflang="x-default" href="${pageUrl(DEFAULT_LANGUAGE)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${attr(common.siteTitle)}" />`,
    `<meta property="og:url" content="${pageUrl(lang)}" />`,
    `<meta property="og:title" content="${attr(title)}" />`,
    `<meta property="og:description" content="${attr(description)}" />`,
    `<meta property="og:locale" content="${ogLocale(lang)}" />`,
    ...languages
      .filter((l) => l !== lang)
      .map((l) => `<meta property="og:locale:alternate" content="${ogLocale(l)}" />`),
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${attr(common.meta.imageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${attr(title)}" />`,
    `<meta name="twitter:description" content="${attr(description)}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    `<meta name="twitter:image:alt" content="${attr(common.meta.imageAlt)}" />`,
    `<script type="application/ld+json">${json}</script>`,
  ].join("\n    ");
};

/** sitemap.xml: every language's page, each listing the others. */
export const sitemap = (languages: readonly string[]) => {
  const alternates = languages
    .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${pageUrl(l)}"/>`)
    .join("\n");
  const urls = languages
    .map((l) => `  <url>\n    <loc>${pageUrl(l)}</loc>\n${alternates}\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
};
