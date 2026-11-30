import { symphonyTitle, type Symphony } from "./symphonies.ts";

type Props = {
  symphony: Symphony;
  /** "sheet": full-screen mobile deck page. "card": desktop gallery card. */
  variant: "sheet" | "card";
};

/** One page of the deck/gallery (positioned and animated by App + useDeck). */
const SymphonySection = ({ symphony: s, variant }: Props) => {
  const flip = s.number % 2 === 0;
  const shape =
    variant === "card"
      ? "rounded-[2rem] border border-parchment/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
      : "rounded-b-[2rem] shadow-[0_24px_60px_rgba(0,0,0,0.6)]";
  return (
    <section
      aria-label={symphonyTitle(s)}
      className={`relative flex h-full items-center overflow-hidden px-6 md:px-16 ${shape} ${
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

      <div
        className={`relative mx-auto w-full max-w-5xl ${
          variant === "card" ? "py-10" : "pt-16 pb-40 md:pb-28"
        } ${
          flip ? "md:text-right" : ""
        }`}
      >
        <div className={`max-w-2xl ${flip ? "md:ml-auto" : ""}`}>
          <p className="font-sans text-xs uppercase tracking-[0.35em] text-gold">
            {s.key} · {s.opus}
          </p>
          <h2 className="mt-3 font-serif text-4xl leading-tight text-parchment md:mt-4 md:text-7xl">
            {symphonyTitle(s)}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-parchment/75 md:mt-6 md:text-xl">
            {s.blurb}
          </p>
          <dl
            className={`mt-6 flex flex-wrap gap-x-12 gap-y-3 font-sans text-sm md:mt-10 ${
              flip ? "md:justify-end" : ""
            }`}
          >
            <div>
              <dt className="text-xs uppercase tracking-widest text-parchment/40">
                Composed
              </dt>
              <dd className="mt-1 text-parchment/85">{s.composed}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-widest text-parchment/40">
                Premiere
              </dt>
              <dd className="mt-1 text-parchment/85">{s.premiere}</dd>
            </div>
          </dl>
          {s.recording && (
            <figure className="mt-5 border-t border-parchment/10 pt-4 font-sans text-xs text-parchment/60 md:mt-8 md:pt-5 md:text-sm">
              <figcaption className="uppercase tracking-widest text-parchment/40">
                Recording
              </figcaption>
              <p className="mt-2 text-parchment/85">
                {s.recording.orchestra} — {s.recording.conductor}, conductor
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
                className="mt-2 inline-block text-gold/80 hover:text-gold"
              >
                Source: Internet Archive ↗
              </a>
            </figure>
          )}
        </div>
      </div>

      {/* Dims this sheet while it waits underneath / is being covered */}
      <div aria-hidden className="page-shade pointer-events-none absolute inset-0 bg-black" />
    </section>
  );
};

export default SymphonySection;
