import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import AudioPlayer, { type AudioPlayerHandle } from "./AudioPlayer.tsx";
import Concerts from "./Concerts.tsx";
import IntroSlide from "./IntroSlide.tsx";
import SymphonySection from "./SymphonySection.tsx";
import { odeToJoyTrack, symphonies, symphonyTitle, tracks } from "./symphonies.ts";
import { pageStyle, useDeck } from "./useDeck.ts";
import { useGallery } from "./useGallery.ts";

const FADE_MS = 1500;
const DESKTOP_SETTLE_MS = 400;

// Pages: intro, Symphonies I–IX, then concerts.
const INTRO_PAGE = 0;
const symphonyPage = (i: number) => i + 1;
const CONCERTS_PAGE = symphonies.length + 1;
const PAGE_COUNT = symphonies.length + 2;

/**
 * Track title for a page. The intro and concert finder share "Ode to Joy"
 * (same track, so moving between them keeps one shared timestamp).
 */
const trackTitleForPage = (page: number) => {
  if (page === INTRO_PAGE || page === CONCERTS_PAGE) return odeToJoyTrack.title;
  const symphony = symphonies[page - 1];
  return symphony && symphonyTitle(symphony);
};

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

const App = () => {
  const audioPlayerRef = useRef<AudioPlayerHandle>(null);
  const concertsScrollRef = useRef<HTMLDivElement>(null);
  const desktop = useIsDesktop();

  const getScroller = (i: number) =>
    i === CONCERTS_PAGE ? concertsScrollRef.current : null;

  // Mobile/tablet: all-or-nothing flips. Desktop: free smooth scrolling.
  const deck = useDeck({ count: PAGE_COUNT, getScroller, enabled: !desktop });
  const gallery = useGallery({ count: PAGE_COUNT, getScroller, enabled: desktop });
  const { current, goTo } = desktop ? gallery : deck;
  const { trackRef: galleryTrackRef } = gallery;
  const { deckRef } = deck;

  // Keep the same page when the layout switches (e.g. window resized).
  // lastPage holds the previous layout's page: the switch effect reads it
  // before the effect below updates it to the new layout's page.
  const lastPage = useRef(0);
  useEffect(() => {
    if (desktop) gallery.jumpTo(lastPage.current);
    else deck.goTo(lastPage.current);
    // Only on layout change.
  }, [desktop]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    lastPage.current = current;
  }, [current]);

  // Music follows the page. Mobile flips switch it at the threshold; on
  // desktop it waits for the centred card to settle, so gliding past several
  // cards doesn't start each one.
  useEffect(() => {
    const title = trackTitleForPage(current);
    const track = title && tracks.find((t) => t.title === title);
    if (!track) return;
    const switchMusic = () => audioPlayerRef.current?.switchTo(track, FADE_MS);
    if (!desktop) {
      switchMusic();
      return;
    }
    const timer = setTimeout(switchMusic, DESKTOP_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [current, desktop]);

  const variant = desktop ? "card" : "sheet";

  // Every page, in order. Each is wrapped by the gallery or deck below.
  const pages: { key: string; node: ReactNode; framed?: boolean }[] = [
    { key: "intro", node: <IntroSlide variant={variant} /> },
    ...symphonies.map((s) => ({
      key: `symphony-${s.number}`,
      node: <SymphonySection symphony={s} variant={variant} />,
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
          <div aria-hidden className="page-shade pointer-events-none absolute inset-0 bg-black" />
        </>
      ),
    },
  ];

  const a11y = (i: number) => ({
    "aria-hidden": i !== current,
    inert: i !== current,
  });

  return (
    <>
      <header className="fixed top-0 left-0 z-50 px-6 py-5 md:px-16">
        <button
          onClick={() => goTo(INTRO_PAGE)}
          className="font-serif text-xl tracking-wide text-parchment"
        >
          Beethoven
        </button>
      </header>

      {/* Page links: a row across the bottom (just above the player) on
          phones, a column down the right edge from tablet width up. */}
      <nav
        aria-label="Pages"
        className="fixed inset-x-0 bottom-[4.9rem] z-50 mx-auto flex w-fit max-w-[calc(100vw-1rem)] items-center overflow-x-auto rounded-full bg-black/50 px-2 backdrop-blur-sm md:max-w-none md:overflow-visible md:inset-x-auto md:top-1/2 md:right-4 md:bottom-auto md:-translate-y-1/2 md:flex-col md:items-end md:gap-3 md:rounded-none md:bg-transparent md:px-0 md:backdrop-blur-none"
      >
        <button
          onClick={() => goTo(INTRO_PAGE)}
          aria-current={current === INTRO_PAGE ? "page" : undefined}
          className={`mr-1 border-r border-parchment/15 py-2 pr-3 pl-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:mr-0 md:mb-2 md:border-r-0 md:p-0 ${
            current === INTRO_PAGE
              ? "text-gold"
              : "text-parchment/50 hover:text-parchment/80 md:text-parchment/30 md:hover:text-parchment/70"
          }`}
        >
          Home
        </button>
        {symphonies.map((s, i) => {
          const page = symphonyPage(i);
          return (
            <button
              key={s.number}
              onClick={() => goTo(page)}
              aria-label={symphonyTitle(s)}
              aria-current={page === current ? "page" : undefined}
              title={symphonyTitle(s)}
              className={`min-w-7 shrink-0 px-1 py-2 font-serif text-sm transition-colors md:min-w-0 md:p-0 ${
                page === current
                  ? "text-gold"
                  : "text-parchment/50 hover:text-parchment/80 md:text-parchment/30 md:hover:text-parchment/70"
              }`}
            >
              {s.numeral}
            </button>
          );
        })}
        <button
          onClick={() => goTo(CONCERTS_PAGE)}
          aria-current={current === CONCERTS_PAGE ? "page" : undefined}
          className={`ml-1 border-l border-parchment/15 py-2 pl-3 pr-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:mt-2 md:ml-0 md:border-l-0 md:p-0 ${
            current === CONCERTS_PAGE
              ? "text-gold"
              : "text-parchment/50 hover:text-parchment/80 md:text-parchment/30 md:hover:text-parchment/70"
          }`}
        >
          Live
        </button>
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

      <AudioPlayer ref={audioPlayerRef} tracks={tracks} />
    </>
  );
};

export default App;
