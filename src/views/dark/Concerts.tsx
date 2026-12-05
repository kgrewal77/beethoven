import { useState, type FormEvent } from "react";
import { content, format, formatParts, language } from "../../helpers/content.ts";
import {
  ConcertError,
  fallbackLinks,
  locateCity,
  searchConcerts,
  SearchUnavailableError,
  type ConcertResults,
  type Place,
} from "../../helpers/concerts.ts";
import { placeText } from "../../helpers/places.ts";
import BottomSheet from "./BottomSheet.tsx";
import CityCombobox from "./CityCombobox.tsx";

const copy = content.concerts;

// Dates and times in the language we serve.
const dateFmt = new Intl.DateTimeFormat(language, {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

// Parse YYYY-MM-DD as a local date (not UTC midnight, which can shift a day).
const localDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const formatTime = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(language, {
    hour: "numeric",
    minute: "2-digit",
  });
};

type Filter = "all" | "free" | "community";
const FILTERS: Filter[] = ["all", "free", "community"];

/** The copy for an error: by its code, filled in with the city searched for. */
const errorText = (error: unknown, city: string) => {
  const errors: Record<string, string> = copy.errors;
  const code = error instanceof ConcertError ? error.code : "failed";
  return format(errors[code] ?? errors.failed, { city });
};

// Searches aren't remembered between visits. Earlier versions saved the last
// city here: clear it so it doesn't linger in visitors' browsers.
try {
  localStorage.removeItem("concerts:lastCity");
} catch {
  // storage blocked: nothing saved anyway
}

/** What the concert finder does with location data. */
const PrivacyList = () => (
  <ul className="space-y-2">
    {copy.privacy.items.map((item) => (
      <li key={item}>
        {formatParts(item, {
          bigDataCloud: (
            <a
              key="bigDataCloud"
              href="https://www.bigdatacloud.com/privacy-policy"
              target="_blank"
              rel="noreferrer"
              className="text-gold underline decoration-gold/40 underline-offset-2 transition-colors hover:text-gold-bright hover:decoration-gold-bright"
            >
              {copy.privacy.bigDataCloud}
            </a>
          ),
        })}
      </li>
    ))}
  </ul>
);

type Props = {
  /** The privacy notes open in a sheet (or panel) instead of a footer. */
  compact?: boolean;
};

const Concerts = ({ compact = false }: Props) => {
  const [cityInput, setCityInput] = useState("");
  const [results, setResults] = useState<ConcertResults>();
  const [status, setStatus] = useState<"idle" | "locating" | "searching">(
    "idle",
  );
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<Filter>("all");
  // Set when the search service is down: offer searches on other sites.
  const [unavailable, setUnavailable] = useState<Place>();
  // The city box's suggestions, and the text they were found for.
  const [suggested, setSuggested] = useState<{ places: Place[]; text: string }>({
    places: [],
    text: "",
  });

  // The controls are disabled while busy, which drops keyboard focus: hand it
  // back to whatever had it (city box or button) once the task ends.
  const keepingFocus = async (task: () => Promise<void>) => {
    const hadFocus = document.activeElement as HTMLElement | null;
    try {
      await task();
    } finally {
      requestAnimationFrame(() => {
        const lost = !document.activeElement || document.activeElement === document.body;
        if (lost && hadFocus?.isConnected) hadFocus.focus();
      });
    }
  };

  const run = async (place: Place) => {
    setError(undefined);
    setUnavailable(undefined);
    setStatus("searching");
    try {
      setResults(await searchConcerts(place));
    } catch (e) {
      if (e instanceof SearchUnavailableError) {
        setResults(undefined);
        setUnavailable(place);
      } else {
        // e.g. a city that wasn't recognised: don't leave old results under it.
        setResults(undefined);
        setError(errorText(e, place.city));
      }
    } finally {
      setStatus("idle");
    }
  };

  // Search (button or Enter) takes the top suggestion for what's typed, so
  // "springf" searches Springfield, Missouri. Without suggestions for the
  // current text (not loaded yet, or none), the server works out the place.
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const city = cityInput.trim();
    if (!city || status !== "idle") return;
    const top = suggested.text === cityInput ? suggested.places[0] : undefined;
    if (top) setCityInput(placeText(top));
    keepingFocus(() => run(top ?? { city }));
  };

  const onLocate = () =>
    keepingFocus(async () => {
      setError(undefined);
      setStatus("locating");
      try {
        const place = await locateCity();
        setCityInput(place.city);
        await run(place);
      } catch (e) {
        setError(errorText(e, ""));
        setStatus("idle");
      }
    });

  const shown =
    results?.concerts
      .filter((c) =>
        filter === "free"
          ? c.free
          : filter === "community"
            ? c.community
            : true,
      )
      .sort((a, b) => a.date.localeCompare(b.date)) ?? [];

  const busy = status !== "idle";
  // Before any search the form sits in the middle of the page (tall screens);
  // once a search starts it moves to the top to make room for results.
  const searched = busy || !!results || !!error || !!unavailable;

  return (
    <section
      id="concerts"
      className="flex min-h-full flex-col bg-ink-2 px-10 pt-28 pb-48 md:px-24 md:pb-40"
    >
      {/* my-auto centres when there's room and falls back to the top when
          the content is taller than the page, so nothing gets cut off. */}
      <div className={`mx-auto w-full max-w-4xl ${searched ? "" : "my-auto"}`}>
        <p className="font-sans text-xs uppercase tracking-[0.35em] text-gold">
          {copy.eyebrow}
        </p>
        <h2 className="mt-3 font-serif text-5xl text-parchment md:text-6xl">
          {copy.heading}
        </h2>
        <p className="mt-4 max-w-xl text-lg text-parchment/70">
          {copy.intro}
        </p>

        <form
          onSubmit={onSubmit}
          className="mt-8 flex flex-wrap gap-3 font-sans"
        >
          <CityCombobox
            value={cityInput}
            onChange={setCityInput}
            onPick={(place) => {
              setCityInput(placeText(place));
              if (status === "idle") keepingFocus(() => run(place));
            }}
            onSuggestions={(places, text) => setSuggested({ places, text })}
            disabled={busy}
            className="min-w-0 flex-1 basis-60"
          />
          <button
            type="submit"
            disabled={busy || !cityInput.trim()}
            className={`relative rounded-full bg-gold px-5 py-2 text-sm text-ink transition hover:opacity-85 ${
              // Searching: stay solid so the spinner reads; otherwise dim when disabled.
              status === "searching" ? "cursor-wait" : "disabled:opacity-40"
            }`}
          >
            {/* The label keeps the button's width; a spinner replaces it while searching. */}
            <span className={status === "searching" ? "invisible" : undefined}>
              {copy.search}
            </span>
            {status === "searching" && (
              <span className="absolute inset-0 flex items-center justify-center">
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                  fill="none"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    stroke="currentColor"
                    strokeOpacity="0.25"
                    strokeWidth="3"
                  />
                  <path
                    d="M21 12a9 9 0 0 0-9-9"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="sr-only">{copy.searching}</span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onLocate}
            disabled={busy}
            className="rounded-full border border-gold/60 px-5 py-2 text-sm text-gold transition hover:bg-gold hover:text-ink disabled:opacity-40"
          >
            {status === "locating" ? copy.locating : copy.useLocation}
          </button>
        </form>

        {results && (
          <div
            role="radiogroup"
            aria-label={copy.filterLabel}
            className="mt-6 flex flex-wrap gap-2 font-sans text-sm"
          >
            {FILTERS.map((f) => (
              <button
                key={f}
                role="radio"
                aria-checked={filter === f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-4 py-1.5 transition ${
                  filter === f
                    ? "bg-parchment text-ink"
                    : "text-parchment/60 hover:text-parchment"
                }`}
              >
                {copy.filters[f]}
              </button>
            ))}
          </div>
        )}

        <div aria-live="polite" className="mt-6 font-sans text-sm">
          {status === "searching" && (
            <p className="text-parchment/60">
              {copy.searchingNote}
            </p>
          )}
          {error && <p className="text-red-300">{error}</p>}
          {unavailable && status === "idle" && (
            <div className="rounded-2xl border border-parchment/10 p-6">
              <p className="text-parchment/80">
                {format(copy.unavailable, { city: unavailable.city })}
              </p>
              <ul className="mt-4 flex flex-col gap-3 md:flex-row md:flex-wrap">
                {fallbackLinks(unavailable).map((l) => (
                  <li key={l.name}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-xl border border-gold/40 px-4 py-3 transition hover:border-gold hover:bg-gold/10"
                    >
                      <span className="text-gold">{l.name} ↗</span>
                      <span className="block text-xs text-parchment/60">
                        {l.note}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {results && status === "idle" && (
          <ul className="mt-4 divide-y divide-parchment/10 border-y border-parchment/10">
            {shown.length === 0 && (
              <li className="py-8 text-parchment/60">
                {format(copy.none[filter], { place: results.place })}
              </li>
            )}
            {shown.map((c) => (
              <li
                key={`${c.url}-${c.date}-${c.title}`}
                className="grid gap-4 py-6 md:grid-cols-[9rem_1fr_auto] md:items-center"
              >
                <div className="font-sans">
                  <div className="text-sm text-gold">
                    {dateFmt.format(localDate(c.date))}
                  </div>
                  {c.time && (
                    <div className="text-xs text-parchment/60">
                      {formatTime(c.time)}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-serif text-2xl text-parchment">
                    {c.title}
                    {c.free && (
                      <span className="ml-3 rounded-full bg-gold/15 px-2 py-0.5 align-middle font-sans text-[10px] uppercase tracking-widest text-gold">
                        {copy.badges.free}
                      </span>
                    )}
                    {c.community && (
                      <span className="ml-2 rounded-full bg-parchment/10 px-2 py-0.5 align-middle font-sans text-[10px] uppercase tracking-widest text-parchment/70">
                        {copy.badges.community}
                      </span>
                    )}
                  </h3>
                  <p className="mt-1 text-parchment/70">
                    {c.program.join(" · ")}
                  </p>
                  <p className="mt-1 font-sans text-sm text-parchment/60">
                    {c.performers} — {c.venue}, {c.city}
                    {!c.free && c.price && ` · ${c.price}`}
                  </p>
                </div>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className="justify-self-start rounded-full border border-gold/60 px-5 py-2 font-sans text-sm text-gold transition hover:bg-gold hover:text-ink md:justify-self-end"
                >
                  {copy.details}
                </a>
              </li>
            ))}
          </ul>
        )}

        {results && (
          <p className="mt-6 font-sans text-xs text-parchment/60">
            {results.cached ? copy.footnoteCached : copy.footnote}
          </p>
        )}

        {compact ? (
          <div className="mt-16 border-t border-parchment/10 pt-6">
            <BottomSheet
              label={copy.privacy.heading}
              triggerClassName="min-h-11 font-sans text-xs uppercase tracking-widest text-parchment/60 underline decoration-parchment/30 underline-offset-4 hover:text-parchment"
              title={copy.privacy.heading}
            >
              <div className="pt-2 font-sans text-sm leading-relaxed text-parchment/80">
                <PrivacyList />
              </div>
            </BottomSheet>
          </div>
        ) : (
        <footer className="mt-24 border-t border-parchment/10 pt-8 font-sans text-xs leading-relaxed text-parchment/60">
          <h2 className="mb-3 text-[10px] uppercase tracking-widest text-parchment/60">
            {copy.privacy.heading}
          </h2>
          <PrivacyList />
        </footer>
        )}
      </div>
    </section>
  );
};

export default Concerts;
