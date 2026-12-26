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
import { symphonies, symphonyTrackId, tracks } from "../../helpers/symphonies.ts";
import { countPage } from "../../helpers/visits.ts";
import { pageStyle, useDeck } from "../../hooks/useDeck.ts";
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

// After a track ends: the next symphony, wrapping from the last back to the
// first ("Ode to Joy" also leads into the first, never back to it).
const symphonyTrackIds = symphonies
  .map(symphonyTrackId)
  .filter((id) => tracks.some((t) => t.id === id));
const nextAfter = (endedId: string) =>
  symphonyTrackIds[(symphonyTrackIds.indexOf(endedId) + 1) % symphonyTrackIds.length];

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
 * The dark site: a deck of pages, one per swipe, wheel or key (a vertical
 * strip of full-screen pages on phones and tablets, a horizontal strip of
 * centred cards on desktop), with the page
 * links, music player and address bar in step.
 */
const DarkTheme = ({ active, fadeIn, playerRef, soundConsent, onConsent }: Props) => {
  const concertsScrollRef = useRef<HTMLDivElement>(null);
  const playbillScrollRef = useRef<HTMLDivElement>(null);
  const desktop = useScreenSize() === "desktop";

  const getScroller = (i: number) =>
    i === CONCERTS_PAGE
      ? concertsScrollRef.current
      : i === PLAYBILL_PAGE
        ? playbillScrollRef.current
        : null;

  // All-or-nothing page turns; no input while light mode is showing.
  const { deckRef, current, goTo } = useDeck({
    count: PAGE_COUNT,
    getScroller,
    enabled: active,
    initial: initialPage,
  });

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
    countPage(path);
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

  // A track played to its end on its own page (the intro or a symphony):
  // follow the music to the next track's page (already playing, so no
  // crossfade). The concerts and programme pages stay put.
  const handleTrackEnd = (endedId: string, nextId: string) => {
    if (current === CONCERTS_PAGE || current === PLAYBILL_PAGE) return;
    if (trackIdForPage(current) !== endedId) return;
    const next = symphonies.findIndex((s) => symphonyTrackId(s) === nextId);
    if (next >= 0) goTo(symphonyPage(next));
  };

  const variant = desktop ? "card" : "sheet";

  // Every page, in order, as the deck below shows them.
  const pages: { key: string; node: ReactNode; framed?: boolean }[] = [
    { key: "intro", node: <IntroSlide variant={variant} /> },
    ...symphonies.map((s) => ({
      key: `symphony-${s.number}`,
      node: (
        <SymphonySection
          symphony={s}
          variant={variant}
        />
      ),
    })),
    {
      key: "concerts",
      framed: true, // no built-in frame, so the wrapper adds it
      node: (
        <>
          <div
            ref={concertsScrollRef}
            className="h-full overflow-y-auto overscroll-contain"
            style={{ touchAction: "pan-y" }}
          >
            <Suspense fallback={pageSpinner}>
              <Concerts compact />
            </Suspense>
          </div>
          <GoldFrame variant={variant} />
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

      <main ref={deckRef} className="deck fixed inset-0 overflow-hidden bg-black">
        {pages.map((p, i) => (
          <div
            key={p.key}
            className="page absolute inset-0"
            style={{ ...pageStyle(i, current, desktop ? "x" : "y"), zIndex: PAGE_COUNT - i }}
            {...a11y(i)}
          >
            {desktop ? (
              // Desktop: a card centred in the window.
              <div
                className={`page-card ${
                  p.framed ? "overflow-hidden rounded-[2rem] border border-parchment/10" : ""
                }`}
              >
                {p.node}
              </div>
            ) : (
              p.node
            )}
          </div>
        ))}
      </main>

      <AudioPlayer
        ref={playerRef}
        tracks={tracks}
        consent={soundConsent}
        onConsent={onConsent}
        active={active}
        nextAfter={nextAfter}
        onTrackEnd={handleTrackEnd}
      />
    </div>
  );
};

export default DarkTheme;
