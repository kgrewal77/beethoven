import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Place } from "../../helpers/concerts.ts";
import { content, format } from "../../helpers/content.ts";
import { fetchPlaces, nextIndex, placeDetail, placeKey } from "../../helpers/places.ts";

const copy = content.concerts;
const DEBOUNCE_MS = 200;

type Props = {
  value: string;
  onChange: (text: string) => void;
  /** A suggestion was chosen (click, or arrow keys + Enter). */
  onPick: (place: Place) => void;
  /** The current suggestions, and the text they were found for. */
  onSuggestions?: (places: Place[], forText: string) => void;
  /** While a search runs: no typing, no list. */
  disabled?: boolean;
  className?: string;
};

/**
 * The city box, with matching towns suggested as you type (ARIA combobox:
 * arrows move through the list, Enter picks, Escape closes). The list only
 * shows while the box still holds the text it was found for.
 */
const CityCombobox = ({
  value,
  onChange,
  onPick,
  onSuggestions,
  disabled = false,
  className = "",
}: Props) => {
  const listId = useId();
  const [query, setQuery] = useState(""); // only what the visitor typed
  const [places, setPlaces] = useState<Place[]>([]);
  const [placesFor, setPlacesFor] = useState(""); // the text they match
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const focused = useRef(false);

  // Fetch suggestions shortly after typing stops; drop stale answers.
  useEffect(() => {
    if (query.trim().length < 2) return; // cleared in onChange
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const found = await fetchPlaces(query, controller.signal);
      if (controller.signal.aborted) return;
      setPlaces(found);
      setPlacesFor(query);
      onSuggestions?.(found, query);
      setActive(-1);
      setOpen(focused.current && found.length > 0);
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // onSuggestions is a callback, not an input to the fetch.
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const expanded = !disabled && open && places.length > 0 && placesFor === value;

  const pick = (place: Place) => {
    setOpen(false);
    setActive(-1);
    setQuery("");
    onPick(place);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!places.length) return;
      e.preventDefault();
      if (!expanded) {
        setOpen(true);
        setActive(e.key === "ArrowDown" ? 0 : places.length - 1);
        return;
      }
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => nextIndex(i, step, places.length));
    } else if (e.key === "Enter" && expanded && active >= 0) {
      e.preventDefault(); // pick instead of submitting what's typed
      pick(places[active]);
    } else if (e.key === "Escape" && expanded) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className={`relative ${className}`}>
      <input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setQuery(e.target.value);
          if (e.target.value.trim().length < 2) {
            setPlaces([]);
            onSuggestions?.([], e.target.value);
          }
        }}
        onKeyDown={onKeyDown}
        onFocus={() => {
          focused.current = true;
        }}
        onBlur={() => {
          focused.current = false;
          setOpen(false);
          setActive(-1);
        }}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        disabled={disabled}
        placeholder={copy.cityPlaceholder}
        aria-label={copy.cityLabel}
        maxLength={80}
        className="w-full rounded-full border border-parchment/20 bg-transparent px-5 py-2 text-sm text-parchment placeholder:text-parchment/60 focus:border-gold focus:outline-none disabled:cursor-wait disabled:opacity-40"
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={copy.suggestionsLabel}
        hidden={!expanded}
        className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-parchment/15 bg-ink py-1 shadow-[0_16px_40px_rgba(0,0,0,0.6)]"
      >
        {places.map((place, i) => (
          <li
            key={placeKey(place)}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            // Keep focus in the box so blur doesn't close the list first.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => pick(place)}
            onMouseMove={() => setActive(i)}
            className={`cursor-pointer truncate px-5 py-1.5 text-sm ${i === active ? "bg-gold/15" : ""}`}
          >
            <span className="text-parchment">{place.city}</span>
            <span className="text-parchment/70"> · {placeDetail(place)}</span>
          </li>
        ))}
      </ul>
      {/* Tells screen readers suggestions appeared, without moving focus. */}
      <p aria-live="polite" className="sr-only">
        {expanded ? format(copy.suggestionsCount, { count: places.length }) : ""}
      </p>
    </div>
  );
};

export default CityCombobox;
