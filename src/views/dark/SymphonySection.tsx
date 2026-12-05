import { content, format } from "../../helpers/content.ts";
import {
  notesSource,
  symphonyTitle,
  type Symphony,
} from "../../helpers/symphonies.ts";
import BottomSheet from "./BottomSheet.tsx";
import GoldFrame from "./GoldFrame.tsx";
import { useClampToFit } from "../../hooks/useClampToFit.ts";

const copy = content.symphonies;

type Props = {
  symphony: Symphony;
  /** "sheet": full-screen phone/tablet page. "card": desktop card. */
  variant: "sheet" | "card";
};

/**
 * One page of the deck (positioned and animated by DarkTheme + useDeck).
 * Never scrolls, so every swipe or wheel turns the page: everything shows if
 * it fits; otherwise the blurb fills the space left (ending in an ellipsis)
 * and the full notes are behind "Read more".
 */
const SymphonySection = ({ symphony: s, variant }: Props) => {
  const flip = s.number % 2 === 0;
  const sheet = variant === "sheet";
  const { boxRef, contentRef, textRef, fit } = useClampToFit(true);
  // Phones / tablets get a side margin; desktop cards already sit apart.
  const shape = sheet
    ? "mx-4 rounded-b-[2rem] shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
    : "rounded-[2rem] border border-parchment/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)]";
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
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 select-none whitespace-nowrap font-serif leading-none text-gold/10 text-[42vw] md:text-[30vw]"
      >
        {s.numeral}
      </span>

      {/* The space to fill: on phones, below the fixed header buttons and
          above the page nav + player; centred vertically. */}
      <div
        ref={boxRef}
        className={`relative mx-auto flex h-full w-full max-w-5xl flex-col justify-center ${
          sheet ? "pt-20 pb-40 md:pt-24 md:pb-28" : "pt-14 pb-10"
        } ${flip ? "md:text-right" : ""}`}
      >
        <div
          ref={contentRef}
          className={`flex min-h-0 max-w-2xl flex-col ${flip ? "md:ml-auto md:w-full" : ""}`}
        >
          <p className="font-sans text-xs uppercase tracking-[0.35em] text-gold">
            {s.key} · {s.opus}
          </p>
          <h2 className="mt-3 font-serif text-4xl leading-tight text-parchment md:mt-4 md:text-7xl">
            {symphonyTitle(s)}
          </h2>
          {fit.mode === "full" ? (
            <Details symphony={s} flip={flip} />
          ) : (
            <>
              <p
                ref={textRef}
                className="mt-4 overflow-hidden text-base leading-relaxed text-parchment/75 md:mt-6 md:text-xl"
                style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: fit.lines }}
              >
                {s.blurb}
              </p>
              <BottomSheet
                label={copy.readMore}
                triggerClassName={`mt-4 self-start border border-gold/60 px-4 py-2.5 font-sans text-xs uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-ink ${flip ? "md:self-end" : ""}`}
                eyebrow={`${s.key} · ${s.opus}`}
                title={symphonyTitle(s)}
              >
                <Details symphony={s} flip={false} />
              </BottomSheet>
            </>
          )}
        </div>
      </div>

      <GoldFrame variant={variant} />
    </section>
  );
};

/** Blurb, notes link, dates and recording credits. */
const Details = ({ symphony: s, flip }: { symphony: Symphony; flip: boolean }) => (
          <>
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
                {s.recording.chorus && (
                  <p className="mt-1">{s.recording.chorus}</p>
                )}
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
          </>
);

export default SymphonySection;
