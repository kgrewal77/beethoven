// Search and link-preview tags for index.html, one version per language.
// Built at build time (vite.config.ts) from the same copy as the app, so
// titles and descriptions never drift from what the page says.
import type common from "../content/en/common.json";
import type programme from "../content/en/programme.json";
import type symphonies from "../content/en/symphonies.json";
import { media } from "./media.ts";
import { DEFAULT_LANGUAGE, pathFor, ROUTE_PAGE_COUNT, SYMPHONY_COUNT, type RouteSlugs } from "./routes.ts";
import { AUTHOR, GITHUB_URL, LINKEDIN_URL, SITE_URL } from "./site.ts";

export type SeoCopy = {
  common: typeof common;
  programme: typeof programme;
  symphonies: typeof symphonies;
};

export { DEFAULT_LANGUAGE };
export const OG_IMAGE = "/og-image.jpg";

/** Every language's path words, by language. */
export type SlugsByLanguage = Record<string, RouteSlugs>;

/** Full URL of `page` in `lang`. */
export const pageUrl = (page: number, lang: string, slugs: SlugsByLanguage) =>
  `${SITE_URL}${pathFor(page, lang, slugs[lang])}`;

// Open Graph wants a territory too.
const OG_LOCALES: Record<string, string> = { en: "en_US", de: "de_DE" };
const ogLocale = (lang: string) => OG_LOCALES[lang] ?? lang;

const attr = (s: string) =>
  s.replace(/[&<>"]/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot" }[c]};`);

const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** "Symphony No. 3 “Eroica”", as the app titles it. */
export const symphonyName = (copy: SeoCopy["symphonies"], number: number) => {
  const item = copy.items[String(number) as keyof typeof copy.items];
  const nickname = "nickname" in item ? item.nickname : undefined;
  return nickname
    ? fill(copy.titleWithNickname, { number, nickname })
    : fill(copy.title, { number });
};

/** A search-result-sized summary: whole sentences up to `max`, else cut at a word. */
export const summarize = (text: string, max = 160) => {
  if (text.length <= max) return text;
  const sentences = text.match(/[^.!?]+[.!?]+(?:["”’)]+)?\s*/g) ?? [];
  let out = "";
  for (const sentence of sentences) {
    if ((out + sentence).trim().length > max) break;
    out += sentence;
  }
  if (out.trim()) return out.trim();
  return `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
};

/** Title and description for one page. */
export const pageMeta = (page: number, { common, symphonies }: Pick<SeoCopy, "common" | "symphonies">) => {
  const site = common.documentTitle.dark;
  const titled = (name: string) => fill(common.meta.pageTitle, { page: name, site });
  if (page >= 1 && page <= SYMPHONY_COUNT) {
    const item = symphonies.items[String(page) as keyof typeof symphonies.items];
    return { title: titled(symphonyName(symphonies, page)), description: summarize(item.blurb) };
  }
  if (page === SYMPHONY_COUNT + 1) {
    return { title: titled(common.meta.concertsTitle), description: common.meta.concertsDescription };
  }
  if (page === SYMPHONY_COUNT + 2) {
    return { title: titled(common.meta.bioTitle), description: common.meta.bioDescription };
  }
  return { title: site, description: common.meta.description };
};

/** schema.org data: the site, its author, and the nine recordings. */
export const structuredData = (lang: string, { common, programme, symphonies: copy }: SeoCopy) => {
  const site = `${SITE_URL}/`;
  const tracks = media.map((m, i) => {
    const number = i + 1;
    const item = copy.items[String(number) as keyof typeof copy.items];
    const name = symphonyName(copy, number);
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

type PageOptions = {
  lang: string;
  page: number;
  languages: readonly string[];
  slugs: SlugsByLanguage;
  copy: SeoCopy;
};

/** The <head> tags for one page in one language. */
export const seoHead = ({ lang, page, languages, slugs, copy }: PageOptions) => {
  const { common } = copy;
  const { title, description } = pageMeta(page, copy);
  const url = pageUrl(page, lang, slugs);
  const image = `${SITE_URL}${OG_IMAGE}`;
  // JSON in a <script>: "<" escaped so copy can never close the tag.
  const json = JSON.stringify(structuredData(lang, copy)).replace(/</g, "\\u003c");
  return [
    `<meta name="description" content="${attr(description)}" />`,
    `<meta name="author" content="${attr(AUTHOR)}" />`,
    `<meta name="theme-color" content="#0f0e0c" />`,
    `<link rel="canonical" href="${url}" />`,
    ...languages.map(
      (l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl(page, l, slugs)}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${pageUrl(page, DEFAULT_LANGUAGE, slugs)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${attr(common.siteTitle)}" />`,
    `<meta property="og:url" content="${url}" />`,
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

/** Every page in every language: [page, lang] pairs, English first. */
export const allPages = (languages: readonly string[]) =>
  Array.from({ length: ROUTE_PAGE_COUNT }, (_, page) => languages.map((lang) => [page, lang] as const)).flat();

/** sitemap.xml: every page in every language, each listing its translations. */
export const sitemap = (languages: readonly string[], slugs: SlugsByLanguage) => {
  const urls = allPages(languages).map(([page, lang]) => {
    const alternates = languages
      .map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${pageUrl(page, l, slugs)}"/>`)
      .join("\n");
    return `  <url>\n    <loc>${pageUrl(page, lang, slugs)}</loc>\n${alternates}\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
};
