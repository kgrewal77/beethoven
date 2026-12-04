// A plain, styled version of each page, written into #root at build time so
// crawlers that don't run JavaScript (Bing, DuckDuckGo, AI crawlers) still
// read the page's text and follow its links. The app replaces it on start.
// Built from the same copy as the app.
import type concerts from "../content/en/concerts.json";
import { escapeHtml as e, fill } from "./html.ts";
import { media, notesUrl } from "./media.ts";
import { pathFor, ROUTE_PAGE_COUNT, SYMPHONY_COUNT, type RouteSlugs } from "./routes.ts";
import { symphonyName, type SeoCopy } from "./seo.ts";
import { GITHUB_URL, LINKEDIN_URL } from "./site.ts";

export type PageCopy = SeoCopy & { concerts: typeof concerts };

const CONCERTS = SYMPHONY_COUNT + 1;
const BIO = SYMPHONY_COUNT + 2;

const LINK = "text-gold underline decoration-gold/40 underline-offset-2";
const link = (href: string, text: string, external = false, className = LINK) =>
  `<a href="${e(href)}"${external ? ' target="_blank" rel="noreferrer"' : ""} class="${className}">${e(text)}</a>`;

const eyebrow = (text: string) =>
  `<p class="font-sans text-xs uppercase tracking-[0.3em] text-gold">${e(text)}</p>`;
const heading = (text: string) =>
  `<h2 class="mt-3 font-serif text-5xl leading-tight text-parchment">${e(text)}</h2>`;
const subheading = (text: string) =>
  `<h3 class="mt-10 font-sans text-xs uppercase tracking-[0.25em] text-parchment/70">${e(text)}</h3>`;
const paragraph = (text: string, extra = "") =>
  `<p class="mt-4 text-lg leading-relaxed text-parchment/85 ${extra}">${e(text)}</p>`;

const symphonyPage = (n: number, { symphonies: copy }: PageCopy, href: (page: number) => string) => {
  const item = copy.items[String(n) as keyof typeof copy.items];
  const m = media[n - 1];
  const { recording } = item;
  const year = "year" in recording ? recording.year : undefined;
  const credit = fill(copy.recordingCredit, {
    orchestra: recording.orchestra,
    conductor: recording.conductor,
  });
  const neighbours = [
    n > 1 && link(href(n - 1), `← ${symphonyName(copy, n - 1)}`),
    n < SYMPHONY_COUNT && link(href(n + 1), `${symphonyName(copy, n + 1)} →`),
  ].filter(Boolean);
  return [
    eyebrow(`${item.key} · ${item.opus}`),
    heading(symphonyName(copy, n)),
    paragraph(item.blurb),
    `<p class="mt-4 font-sans text-sm">${link(notesUrl(n), copy.learnMore, true)}</p>`,
    `<dl class="mt-8 grid grid-cols-2 gap-4 font-sans text-sm">
<div><dt class="text-xs uppercase tracking-widest text-parchment/70">${e(copy.composed)}</dt><dd class="mt-1">${e(item.composed)}</dd></div>
<div><dt class="text-xs uppercase tracking-widest text-parchment/70">${e(copy.premiere)}</dt><dd class="mt-1">${e(item.premiere)}</dd></div>
</dl>`,
    subheading(copy.recording),
    `<p class="mt-2 font-sans text-sm">${e(credit)}${year ? ` · ${e(year)}` : ""}</p>`,
    `<p class="mt-2 font-sans text-sm">${link(m.source, copy.recordingSource, true)}</p>`,
    `<p class="mt-10 flex flex-wrap justify-between gap-4 font-sans text-sm">${neighbours.join("")}</p>`,
  ].join("\n");
};

const concertsPage = ({ concerts: copy }: PageCopy) =>
  [
    eyebrow(copy.eyebrow),
    heading(copy.heading),
    paragraph(copy.intro),
    subheading(copy.privacy.heading),
    `<ul class="mt-3 space-y-2 font-sans text-sm text-parchment/80">${copy.privacy.items
      .map((item) => `<li>${e(fill(item, { bigDataCloud: copy.privacy.bigDataCloud }))}</li>`)
      .join("")}</ul>`,
  ].join("\n");

const bioPage = ({ programme: copy }: PageCopy) =>
  [
    eyebrow(copy.season),
    heading(copy.name),
    paragraph(`${copy.role} · ${copy.since}`, "font-sans text-base"),
    paragraph(copy.summary),
    paragraph(copy.location, "font-sans text-sm"),
    `<p class="mt-4 flex gap-6 font-sans text-sm">${link(GITHUB_URL, copy.github, true)}${link(LINKEDIN_URL, copy.linkedin, true)}</p>`,
    subheading(copy.movementsHeading),
    `<ol class="mt-3 space-y-5">${copy.acts
      .map(
        (a) => `<li>
<p class="font-serif text-xl"><span class="text-gold">${e(a.act)}</span> ${e(a.title)}</p>
<p class="font-sans text-xs uppercase tracking-widest text-parchment/70">${e(a.where)} · ${e(a.when)}</p>
${"note" in a && a.note ? `<p class="mt-1 text-parchment/85">${e(a.note)}</p>` : ""}
</li>`,
      )
      .join("")}</ol>`,
    subheading(copy.orchestraHeading),
    `<dl class="mt-3 space-y-2 font-sans text-sm">${copy.orchestra
      .map(
        (o) =>
          `<div><dt class="inline font-semibold">${e(o.section)}:</dt> <dd class="inline text-parchment/85">${e(o.players.join(", "))}</dd></div>`,
      )
      .join("")}</dl>`,
  ].join("\n");

const introPage = ({ common }: PageCopy) =>
  [heading(common.intro.headline), paragraph(common.meta.description)].join("\n");

/** Links to every page, so crawlers can reach them all from any one. */
const pageLinks = ({ common, symphonies }: PageCopy, href: (page: number) => string, current: number) => {
  const label = (page: number) =>
    page === 0
      ? common.nav.home
      : page === CONCERTS
        ? common.nav.live
        : page === BIO
          ? common.nav.bio
          : symphonyName(symphonies, page);
  const items = Array.from({ length: ROUTE_PAGE_COUNT }, (_, page) =>
    page === current
      ? `<li><span aria-current="page" class="text-gold">${e(label(page))}</span></li>`
      : `<li><a href="${e(href(page))}" class="hover:text-parchment">${e(label(page))}</a></li>`,
  );
  return `<nav aria-label="${e(common.nav.label)}" class="mx-auto mt-16 max-w-2xl border-t border-parchment/15 pt-6">
<ul class="flex flex-wrap gap-x-5 gap-y-2 font-sans text-sm text-parchment/70">${items.join("")}</ul>
</nav>`;
};

/** #root's contents for one page in one language. */
export const pageBody = (page: number, lang: string, slugs: RouteSlugs, copy: PageCopy) => {
  const href = (p: number) => pathFor(p, lang, slugs);
  const main =
    page >= 1 && page <= SYMPHONY_COUNT
      ? symphonyPage(page, copy, href)
      : page === CONCERTS
        ? concertsPage(copy)
        : page === BIO
          ? bioPage(copy)
          : introPage(copy);
  return `<div class="min-h-dvh bg-ink px-6 pt-8 pb-16 text-parchment md:px-16">
<header class="mb-16"><h1 class="font-serif text-xl tracking-wide">${link(href(0), copy.common.siteTitle, false, "text-parchment")}</h1></header>
<main class="mx-auto max-w-2xl">
${main}
</main>
${pageLinks(copy, href, page)}
</div>`;
};
