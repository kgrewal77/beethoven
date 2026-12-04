import { lazy, Suspense, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { content } from "../../helpers/content.ts";
import {
  CONCERTS_PAGE,
  INTRO_PAGE,
  PAGE_COUNT,
  pageForPath,
  pageLink,
  pathForPage,
  PLAYBILL_PAGE,
  symphonyPage,
  trackIdForPage,
} from "../../helpers/pages.ts";
import { pageMeta } from "../../helpers/seo.ts";
import { SITE_URL } from "../../helpers/site.ts";
import { symphonies, tracks } from "../../helpers/symphonies.ts";
import { pageStyle, useDeck } from "../../hooks/useDeck.ts";
import { useGallery } from "../../hooks/useGallery.ts";
import { useScreenSize } from "../../hooks/useScreenSize.ts";
import AudioPlayer, { type AudioPlayerHandle } from "./AudioPlayer.tsx";
import GoldFrame from "./GoldFrame.tsx";
import IntroSlide from "./IntroSlide.tsx";
import PageNav from "./PageNav.tsx";
import SymphonySection from "./SymphonySection.tsx";
import Spinner from "../Spinner.tsx";

// The last two pages load in their own chunks, after the first screen.
const Concerts = lazy(() => import("./Concerts.tsx"));
const Playbill = lazy(() => import("./Playbill.tsx"));
const pageSpinner = <Spinner className="h-full" />;

/** Crossfade between tracks (and back in from light mode), ms. */
export const FADE_MS = 1500;
// Music waits for the page to settle, so flipping or gliding past several
// pages doesn't start each one's track.
const DESKTOP_SETTLE_MS = 400;
const PHONE_SETTLE_MS = 300;

/** Sets a <meta>/<link> attribute in <head>, if the tag is there. */
const setHead = (selector: string, attribute: string, value: string) =>
  document.head.querySelector(selector)?.setAttribute(attribute, value);

// Open on the page the address names (/symphony/5, /de/konzerte …). Read
// once per load: later address changes come from the deck itself.
const initialPage = pageForPath(location.pathname);

type Props = {
  /** False while light mode shows: hidden and inert, but kept mounted. */
  active: boolean;
  /** Fade in (coming back from light mode, not on first load). */
  fadeIn: boolean;
  /** The music player's controls (App pauses/resumes it on mode switches). */
  playerRef: RefObject<AudioPlayerHandle | null>;
  /** Sound consent, shared with light mode's video. null = not asked yet. */
  soundConsent: boolean | null;
  onConsent: (consent: boolean) => void;
};

/**
 * The dark site: the symphony gallery (desktop) or swipe deck (phones and
 * tablets), with the page links, music player and address bar in step.
 */
const DarkTheme = ({ active, fadeIn, playerRef, soundConsent, onConsent }: Props) => {
  const concertsScrollRef = useRef<HTMLDivElement>(null);
  const playbillScrollRef = useRef<HTMLDivElement>(null);
  // Symphony pages scroll when they don't fit (sheet body / whole card).
  const symphonyScrollRefs = useRef<(HTMLDivElement | null)[]>([]);
  const desktop = useScreenSize() === "desktop";

  const getScroller = (i: number) =>
    i === CONCERTS_PAGE
      ? concertsScrollRef.current
      : i === PLAYBILL_PAGE
        ? playbillScrollRef.current
        : i >= symphonyPage(0) && i <= symphonyPage(symphonies.length - 1)
          ? (symphonyScrollRefs.current[i - symphonyPage(0)] ?? null)
          : null;

  // Mobile/tablet: all-or-nothing flips. Desktop: free smooth scrolling.
  // Neither listens for input while light mode is showing.
  const deck = useDeck({
    count: PAGE_COUNT,
    getScroller,
    enabled: !desktop && active,
    initial: initialPage,
  });
  const gallery = useGallery({
    count: PAGE_COUNT,
    getScroller,
    enabled: desktop && active,
    initial: initialPage,
  });
  const { current, goTo } = desktop ? gallery : deck;
  const { trackRef: galleryTrackRef } = gallery;
  const { deckRef } = deck;

  // Keep the same page when the layout switches (e.g. window resized).
  // lastPage holds the previous layout's page: the switch effect reads it
  // before the effect below updates it to the new layout's page.
  const lastPage = useRef(initialPage);
  useEffect(() => {
    if (desktop) gallery.jumpTo(lastPage.current);
    else deck.goTo(lastPage.current);
    // Only on layout change.
  }, [desktop]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    lastPage.current = current;
  }, [current]);

  // The address, tab title and search tags follow the page, so any page can
  // be bookmarked or shared. Replaced, not pushed: flipping through the deck
  // shouldn't fill the Back button's history. Light mode sets its own title.
  useEffect(() => {
    if (!active) return;
    const { title, description } = pageMeta(current, content);
    const path = pathForPage(current);
    document.title = title;
    if (location.pathname !== path) {
      history.replaceState(history.state, "", `${path}${location.search}${location.hash}`);
    }
    setHead('meta[name="description"]', "content", description);
    setHead('link[rel="canonical"]', "href", `${SITE_URL}${path}`);
    setHead('meta[property="og:url"]', "content", `${SITE_URL}${path}`);
    setHead('meta[property="og:title"]', "content", title);
    setHead('meta[property="og:description"]', "content", description);
  }, [current, active]);

  // Phones/tablets: on the intro (nothing above it), let the browser's own
  // pull-to-refresh work. Everywhere else the deck owns vertical swipes.
  const allowPullRefresh = !desktop && active && current === INTRO_PAGE;
  useEffect(() => {
    document.documentElement.classList.toggle("allow-pull-refresh", allowPullRefresh);
  }, [allowPullRefresh]);

  // Music follows the page once it settles (see the *_SETTLE_MS constants).
  useEffect(() => {
    const id = trackIdForPage(current);
    const track = id && tracks.find((t) => t.id === id);
    if (!track) return;
    const timer = setTimeout(
      () => playerRef.current?.switchTo(track, FADE_MS),
      desktop ? DESKTOP_SETTLE_MS : PHONE_SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [current, desktop, playerRef]);

  const variant = desktop ? "card" : "sheet";

  // Every page, in order. Each is wrapped by the gallery or deck below.
  const pages: { key: string; node: ReactNode; framed?: boolean }[] = [
    { key: "intro", node: <IntroSlide variant={variant} /> },
    ...symphonies.map((s, i) => ({
      key: `symphony-${s.number}`,
      node: (
        <SymphonySection
          symphony={s}
          variant={variant}
          scrollRef={(el) => {
            symphonyScrollRefs.current[i] = el;
          }}
        />
      ),
    })),
    {
      key: "concerts",
      framed: true, // no built-in frame/shade, so the wrapper adds them
      node: (
        <>
          <div
            ref={concertsScrollRef}
            className="h-full overflow-y-auto overscroll-contain"
            style={{ touchAction: "pan-y" }}
          >
            <Suspense fallback={pageSpinner}>
              <Concerts />
            </Suspense>
          </div>
          <GoldFrame variant={variant} />
          <div aria-hidden className="page-shade pointer-events-none absolute inset-0 bg-black" />
        </>
      ),
    },
    {
      key: "playbill",
      node: (
        <Suspense fallback={pageSpinner}>
          <Playbill variant={variant} scrollRef={playbillScrollRef} />
        </Suspense>
      ),
    },
  ];

  const a11y = (i: number) => ({
    "aria-hidden": i !== current,
    inert: i !== current,
  });

  return (
    <div hidden={!active} inert={!active} className={fadeIn ? "mode-fade-in" : undefined}>
      {/* Site title is the page's h1: always on screen, unlike the intro. */}
      <header className="fixed top-0 left-0 z-50 px-6 py-5 md:px-16">
        <h1>
          <a
            {...pageLink(INTRO_PAGE, goTo)}
            className="font-serif text-xl tracking-wide text-parchment"
          >
            {content.common.siteTitle}
          </a>
        </h1>
      </header>

      <PageNav current={current} goTo={goTo} />

      {desktop ? (
        // Desktop: horizontal gallery, scrolled smoothly by useGallery (which
        // writes position/scale/shade vars directly — no React styles here).
        <main className="fixed inset-0 overflow-hidden bg-black">
          <div ref={galleryTrackRef} className="gallery-track">
            {pages.map((p, i) => (
              <div
                key={p.key}
                className={`gallery-card ${
                  p.framed ? "relative overflow-hidden rounded-[2rem] border border-parchment/10" : ""
                }`}
                {...a11y(i)}
              >
                {p.node}
              </div>
            ))}
          </div>
          {/* Progress through the gallery (--progress set by useGallery) */}
          <div className="pointer-events-none absolute right-16 bottom-28 left-16 h-px bg-parchment/10">
            <div className="h-full w-[calc(var(--progress,0)*100%)] bg-gold" />
          </div>
        </main>
      ) : (
        // Mobile/tablet: the intro is the top sheet; each flip peels one away.
        <main ref={deckRef} className="deck fixed inset-0 overflow-hidden bg-black">
          {pages.map((p, i) => (
            <div
              key={p.key}
              className="page absolute inset-0"
              style={{ ...pageStyle(i, current), zIndex: PAGE_COUNT - i }}
              {...a11y(i)}
            >
              {p.node}
            </div>
          ))}
        </main>
      )}

      <AudioPlayer
        ref={playerRef}
        tracks={tracks}
        consent={soundConsent}
        onConsent={onConsent}
        active={active}
      />
    </div>
  );
};

export default DarkTheme;
