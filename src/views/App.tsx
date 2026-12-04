import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type MouseEvent,
  type ReactNode,
} from "react";
import AudioPlayer, { type AudioPlayerHandle } from "./dark/AudioPlayer.tsx";
import Concerts from "./dark/Concerts.tsx";
import GoldFrame from "./dark/GoldFrame.tsx";
import IntroSlide from "./dark/IntroSlide.tsx";
import Playbill from "./dark/Playbill.tsx";
import LightStream from "./light/LightStream.tsx";
import ModeToggle from "./ModeToggle.tsx";
import { useMode } from "../hooks/useMode.ts";
import { content, format } from "../helpers/content.ts";
import SymphonySection from "./dark/SymphonySection.tsx";
import {
  CONCERTS_PAGE,
  INTRO_PAGE,
  PAGE_COUNT,
  pageForPath,
  pathForPage,
  PLAYBILL_PAGE,
  symphonyPage,
  trackIdForPage,
} from "../helpers/pages.ts";
import { pageMeta } from "../helpers/seo.ts";
import { SITE_URL } from "../helpers/site.ts";
import { symphonies, symphonyTitle, tracks } from "../helpers/symphonies.ts";
import { pageStyle, useDeck } from "../hooks/useDeck.ts";
import { useGallery } from "../hooks/useGallery.ts";

const FADE_MS = 1500;
// Music waits for the page to settle, so flipping or gliding past several
// pages doesn't start each one's track.
const DESKTOP_SETTLE_MS = 400;
const PHONE_SETTLE_MS = 300;

// Desktop = wide screen with a mouse/trackpad → horizontal gallery.
// Phones and tablets (touch) keep the vertical swipe deck.
const DESKTOP_QUERY = "(min-width: 1024px) and (pointer: fine)";
const useIsDesktop = () =>
  useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(DESKTOP_QUERY);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );

/** Sets a <meta>/<link> attribute in <head>, if the tag is there. */
const setHead = (selector: string, attribute: string, value: string) =>
  document.head.querySelector(selector)?.setAttribute(attribute, value);

const App = () => {
  // Open on the page the address names (/symphony/5, /de/konzerte …).
  const [initialPage] = useState(() => pageForPath(location.pathname));
  const audioPlayerRef = useRef<AudioPlayerHandle>(null);
  const concertsScrollRef = useRef<HTMLDivElement>(null);
  const playbillScrollRef = useRef<HTMLDivElement>(null);
  // Symphony pages scroll when they don't fit (sheet body / whole card).
  const symphonyScrollRefs = useRef<(HTMLDivElement | null)[]>([]);
  const desktop = useIsDesktop();
  const [mode, toggleMode] = useMode();
  const light = mode === "light";

  // Light mode has its own audio (the video), so the music pauses on the way
  // in and picks up again on the way out if it was playing.
  const resumeMusic = useRef(false);
  // Sound consent, shared by the music popup, the dark player and the video:
  // null = not asked yet. Pressing play on either player counts as yes.
  const [soundConsent, setSoundConsent] = useState<boolean | null>(null);
  // Agreeing by pressing play on the video also starts the dark-mode music
  // when they switch back.
  const playMusicOnReturn = useRef(false);
  const handleVideoPlay = () => {
    if (soundConsent === true) return;
    playMusicOnReturn.current = true;
    setSoundConsent(true);
  };

  // Fade the dark site in when coming back from light mode (not on first load).
  const [switched, setSwitched] = useState(false);
  const handleToggle = () => {
    if (!light) {
      resumeMusic.current = audioPlayerRef.current?.pause() ?? false;
    } else if (resumeMusic.current || playMusicOnReturn.current) {
      playMusicOnReturn.current = false;
      audioPlayerRef.current?.resume(FADE_MS);
    }
    setSwitched(true);
    toggleMode();
  };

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
    enabled: !desktop && !light,
    initial: initialPage,
  });
  const gallery = useGallery({
    count: PAGE_COUNT,
    getScroller,
    enabled: desktop && !light,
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
  // shouldn't fill the Back button's history.
  useEffect(() => {
    if (light) {
      document.title = content.common.documentTitle.light;
      return;
    }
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
  }, [current, light]);

  // Nav links are real links (crawlable, open in a new tab with Ctrl/Cmd);
  // a plain click flips the deck instead of reloading the page.
  const linkTo = (page: number) => ({
    href: pathForPage(page),
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      goTo(page);
    },
  });

  // Phones/tablets: on the intro (nothing above it), let the browser's own
  // pull-to-refresh work. Everywhere else the deck owns vertical swipes.
  const allowPullRefresh = !desktop && !light && current === INTRO_PAGE;
  useEffect(() => {
    document.documentElement.classList.toggle("allow-pull-refresh", allowPullRefresh);
  }, [allowPullRefresh]);

  // Music follows the page once it settles (see the *_SETTLE_MS constants).
  useEffect(() => {
    const id = trackIdForPage(current);
    const track = id && tracks.find((t) => t.id === id);
    if (!track) return;
    const timer = setTimeout(
      () => audioPlayerRef.current?.switchTo(track, FADE_MS),
      desktop ? DESKTOP_SETTLE_MS : PHONE_SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [current, desktop]);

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
            <Concerts />
          </div>
          <GoldFrame variant={variant} />
          <div aria-hidden className="page-shade pointer-events-none absolute inset-0 bg-black" />
        </>
      ),
    },
    {
      key: "playbill",
      node: <Playbill variant={variant} scrollRef={playbillScrollRef} />,
    },
  ];

  const a11y = (i: number) => ({
    "aria-hidden": i !== current,
    inert: i !== current,
  });

  return (
    <>
      <ModeToggle mode={mode} onToggle={handleToggle} />
      {light && (
        <LightStream autoplay={soundConsent === true} onPlay={handleVideoPlay} />
      )}

      {/* Dark site stays mounted (keeps the deck/gallery position and the
          player's state) but hidden and inert in light mode. */}
      <div hidden={light} inert={light} className={switched ? "mode-fade-in" : undefined}>
      {/* Site title is the page's h1: always on screen, unlike the intro. */}
      <header className="fixed top-0 left-0 z-50 px-6 py-5 md:px-16">
        <h1>
          <a
            {...linkTo(INTRO_PAGE)}
            className="font-serif text-xl tracking-wide text-parchment"
          >
            {content.common.siteTitle}
          </a>
        </h1>
      </header>

      {/* Page links: a row across the bottom (just above the player) on
          phones, a column down the right edge from tablet width up. */}
      <nav
        aria-label={content.common.nav.label}
        className="fixed inset-x-0 bottom-[4.9rem] z-50 mx-auto flex w-fit max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center rounded-2xl bg-black/50 px-2 backdrop-blur-sm md:max-w-none md:flex-nowrap md:inset-x-auto md:top-1/2 md:right-4 md:bottom-auto md:-translate-y-1/2 md:flex-col md:items-end md:gap-3 md:rounded-none md:bg-transparent md:px-0 md:backdrop-blur-none"
      >
        <a
          {...linkTo(INTRO_PAGE)}
          aria-current={current === INTRO_PAGE ? "page" : undefined}
          className={`mr-1 border-r border-parchment/15 py-2 pr-3 pl-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:mr-0 md:mb-2 md:border-r-0 md:p-0 ${
            current === INTRO_PAGE
              ? "text-gold"
              : "text-parchment/60 hover:text-parchment/90"
          }`}
        >
          {content.common.nav.home}
        </a>
        {symphonies.map((s, i) => {
          const page = symphonyPage(i);
          return (
            <a
              key={s.number}
              {...linkTo(page)}
              aria-label={format(content.common.nav.symphonyLabel, {
                numeral: s.numeral,
                title: symphonyTitle(s),
              })}
              aria-current={page === current ? "page" : undefined}
              title={symphonyTitle(s)}
              className={`min-w-10 shrink-0 px-1 py-2 font-serif text-sm transition-colors md:min-w-0 md:p-0 ${
                page === current
                  ? "text-gold"
                  : "text-parchment/60 hover:text-parchment/90"
              }`}
            >
              {s.numeral}
            </a>
          );
        })}
        <a
          {...linkTo(CONCERTS_PAGE)}
          aria-current={current === CONCERTS_PAGE ? "page" : undefined}
          className={`ml-1 border-l border-parchment/15 py-2 pl-3 pr-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:mt-2 md:ml-0 md:border-l-0 md:p-0 ${
            current === CONCERTS_PAGE
              ? "text-gold"
              : "text-parchment/60 hover:text-parchment/90"
          }`}
        >
          {content.common.nav.live}
        </a>
        <a
          {...linkTo(PLAYBILL_PAGE)}
          aria-current={current === PLAYBILL_PAGE ? "page" : undefined}
          aria-label={content.common.nav.bioLabel}
          className={`py-2 pl-1 pr-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:p-0 ${
            current === PLAYBILL_PAGE
              ? "text-gold"
              : "text-parchment/60 hover:text-parchment/90"
          }`}
        >
          {content.common.nav.bio}
        </a>
      </nav>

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
        ref={audioPlayerRef}
        tracks={tracks}
        consent={soundConsent}
        onConsent={setSoundConsent}
        active={!light}
      />
      </div>
    </>
  );
};

export default App;
