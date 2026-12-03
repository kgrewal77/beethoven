import GoldFrame from "./GoldFrame.tsx";
import { content, format } from "../../helpers/content.ts";
import { notesSource, symphonyTitle, type Symphony } from "../../helpers/symphonies.ts";

const copy = content.symphonies;

type Props = {
  symphony: Symphony;
  /** "sheet": full-screen mobile deck page. "card": desktop gallery card. */
  variant: "sheet" | "card";
  /**
   * The scrolling area, so the deck/gallery lets it scroll before moving on.
   * Mobile sheets: the body under the fixed title. Desktop cards: everything.
   */
  scrollRef?: (el: HTMLDivElement | null) => void;
};

/** One page of the deck/gallery (positioned and animated by App + useDeck). */
const SymphonySection = ({ symphony: s, variant, scrollRef }: Props) => {
  const flip = s.number % 2 === 0;
  const sheet = variant === "sheet";
  // Phones / tablets get a side margin; desktop cards already sit apart.
  const shape =
    variant === "card"
      ? "rounded-[2rem] border border-parchment/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
      : "mx-4 rounded-b-[2rem] shadow-[0_24px_60px_rgba(0,0,0,0.6)]";
  return (
    <section
      aria-label={symphonyTitle(s)}
      className={`relative flex h-full items-center overflow-hidden px-10 md:px-24 ${shape} ${
        flip ? "bg-ink-2" : "bg-ink"
      }`}
    >
      {/* Oversized background numeral, centred on every layout */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap font-serif leading-none text-gold/[0.1] text-[42vw] md:text-[30vw]"
      >
        {s.numeral}
      </span>

      {/* Mobile sheets: everything sits below the fixed header buttons and
          above the page nav + player. The title stays put; the rest scrolls
          if it doesn't fit. Centred when it does fit. */}
      {/* Desktop cards: centred when it fits, scrolls when the window is
          too short (the gallery scrolls it before moving on). */}
      <div
        ref={sheet ? undefined : scrollRef}
        className={`relative mx-auto w-full max-w-5xl ${
          sheet
            ? "flex h-full flex-col justify-center pt-20 pb-40 md:pt-24 md:pb-28"
            : "frame-scroll max-h-full overflow-y-auto overscroll-contain pt-14 pb-10"
        } ${flip ? "md:text-right" : ""}`}
      >
        <div
          className={`max-w-2xl ${sheet ? "flex min-h-0 flex-col" : ""} ${
            flip ? "md:ml-auto md:w-full" : ""
          }`}
        >
          <div className="shrink-0">
            <p className="font-sans text-xs uppercase tracking-[0.35em] text-gold">
              {s.key} · {s.opus}
            </p>
            <h2 className="mt-3 font-serif text-4xl leading-tight text-parchment md:mt-4 md:text-7xl">
              {symphonyTitle(s)}
            </h2>
          </div>
          <div
            ref={sheet ? scrollRef : undefined}
            className={sheet ? "frame-scroll min-h-0 overflow-y-auto overscroll-contain pb-2" : ""}
            style={sheet ? { touchAction: "pan-y" } : undefined}
          >
          <p className="mt-4 text-base leading-relaxed text-parchment/75 md:mt-6 md:text-xl">
            {s.blurb}
          </p>
          <a
            href={notesSource(s)}
            target="_blank"
            rel="noreferrer"
            className="mt-2 inline-block font-sans text-xs text-gold underline decoration-gold/40 underline-offset-2 transition-colors hover:text-gold-bright hover:decoration-gold-bright md:text-sm"
          >
            {copy.learnMore}
          </a>
          <dl
            className={`mt-6 flex flex-wrap gap-x-12 gap-y-3 font-sans text-sm md:mt-10 ${
              flip ? "md:justify-end" : ""
            }`}
          >
            <div>
              <dt className="text-xs uppercase tracking-widest text-parchment/60">
                {copy.composed}
              </dt>
              <dd className="mt-1 text-parchment/85">{s.composed}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-parchment/60">
                {copy.premiere}
              </dt>
              <dd className="mt-1 text-parchment/85">{s.premiere}</dd>
            </div>
          </dl>
          {s.recording && (
            <figure className="mt-5 border-t border-parchment/10 pt-4 font-sans text-xs text-parchment/60 md:mt-8 md:pt-5 md:text-sm">
              <figcaption className="uppercase tracking-widest text-parchment/60">
                {copy.recording}
              </figcaption>
              <p className="mt-2 text-parchment/85">
                {format(copy.recordingCredit, {
                  orchestra: s.recording.orchestra,
                  conductor: s.recording.conductor,
                })}
                {s.recording.year && ` · ${s.recording.year}`}
                {s.recording.label && ` · ${s.recording.label}`}
              </p>
              {s.recording.soloists && (
                <p className="mt-1">{s.recording.soloists.join(" · ")}</p>
              )}
              {s.recording.chorus && <p className="mt-1">{s.recording.chorus}</p>}
              <a
                href={s.recording.source}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-block text-gold underline decoration-gold/40 underline-offset-2 transition-colors hover:text-gold-bright hover:decoration-gold-bright"
              >
                {copy.recordingSource}
              </a>
            </figure>
          )}
          </div>
        </div>
      </div>

      <GoldFrame variant={variant} />
      {/* Dims this sheet while it waits underneath / is being covered */}
      <div aria-hidden className="page-shade pointer-events-none absolute inset-0 bg-black" />
    </section>
  );
};

export default SymphonySection;
