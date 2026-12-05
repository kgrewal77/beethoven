import { Fragment, useLayoutEffect, useRef, type ReactNode, type Ref } from "react";
import { GITHUB_URL, LINKEDIN_URL } from "../../helpers/site.ts";
import { fittedWidth, widestLine } from "../../helpers/lines.ts";
import { content } from "../../helpers/content.ts";
import BottomSheet from "./BottomSheet.tsx";
import { useClampToFit } from "../../hooks/useClampToFit.ts";


type Props = {
  /** "sheet": full-screen mobile deck page. "card": desktop card. */
  variant: "sheet" | "card";
  /** The scrolling area, so the deck lets it scroll before turning the page. */
  scrollRef?: Ref<HTMLDivElement>;
};

// The acts (education as the Prelude) and the orchestra (skills) are copy.
const copy = content.programme;
const acts: { act: string; title: string; where: string; when: string; note?: string }[] =
  copy.acts;

/** A gold ornament between sections: rule, diamond, rule. */
const Ornament = ({ tight = false, className = "" }: { tight?: boolean; className?: string }) => (
  <div aria-hidden className={`${tight ? "my-3" : "my-5"} flex items-center gap-3 text-gold ${className}`}>
    <span className="h-px flex-1 bg-gold/50" />
    <span className="text-[10px]">◆</span>
    <span className="h-px flex-1 bg-gold/50" />
  </div>
);

/**
 * A <dd> as wide as its longest line. A wrapped box otherwise keeps the full
 * available width, leaving a gap between the dot leader and right-aligned text.
 */
const ShrinkDd = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const dd = ref.current;
    const row = dd?.parentElement;
    if (!dd || !row) return;
    const fit = () => {
      dd.style.width = "";
      // Measure the item spans only: the spaces between them can report a
      // width at a line end in some browsers, which would block the shrink.
      const rects = [...dd.children].flatMap((el) => [...el.getClientRects()]);
      const width = fittedWidth(
        widestLine(rects),
        dd.getBoundingClientRect().width,
        // Unrounded (offsetWidth rounds, and a box a fraction too narrow wraps).
        parseFloat(getComputedStyle(dd).width),
      );
      if (width !== null) dd.style.width = `${width}px`;
    };
    fit();
    // Observe the row, not the dd: setting the dd's width would re-trigger.
    const ro = new ResizeObserver(fit);
    ro.observe(row);
    // Re-fit when a web font swaps in: the row's size doesn't change then.
    document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", fit);
    };
  }, []);
  return (
    <dd ref={ref} className="text-right text-ink/80 max-[380px]:text-left">
      {children}
    </dd>
  );
};

const SmallCaps = ({ children }: { children: ReactNode }) => (
  <p className="font-sans text-[10px] uppercase tracking-[0.35em] text-ink/60">
    {children}
  </p>
);

/** Inside the programme: the acts (education as the Prelude), the orchestra. */
const Inside = () => (
  <>
    <SmallCaps>{copy.movementsHeading}</SmallCaps>
    <ol className="mt-4 space-y-5">
      {acts.map((a) => (
        <li key={a.act}>
          <div className="flex items-baseline justify-between gap-4">
            <p className="font-serif text-xl font-semibold">
              <span className="mr-2 text-[#7a5c10]">{a.act}</span>
              {a.title}
            </p>
            <p className="shrink-0 font-sans text-xs text-ink/60">
              {a.when}
            </p>
          </div>
          <p className="mt-0.5 font-sans text-xs uppercase tracking-widest text-ink/60">
            {a.where}
          </p>
          {a.note && (
            <p className="mt-1.5 font-serif text-base leading-snug text-ink/80">
              {a.note}
            </p>
          )}
        </li>
      ))}
    </ol>

    <Ornament />

    <SmallCaps>{copy.orchestraHeading}</SmallCaps>
    <dl className="mt-3 space-y-1.5 max-[380px]:space-y-3">
      {copy.orchestra.map((o) => (
        <div
          key={o.section}
          className="flex items-baseline gap-2 font-serif text-base max-[380px]:flex-col max-[380px]:gap-0"
        >
          <dt className="shrink-0 italic">{o.section}</dt>
          <span
            aria-hidden
            className="min-w-[clamp(1rem,3vw,3rem)] flex-1 border-b border-dotted border-ink/40 max-[380px]:hidden"
          />
          <ShrinkDd>
            {/* Each skill stays whole; lines break only after a "·". */}
            {o.players.map((p, i, all) => (
              <Fragment key={p}>
                <span className="whitespace-nowrap">
                  {p}
                  {i < all.length - 1 && " ·"}
                </span>{" "}
              </Fragment>
            ))}
          </ShrinkDd>
        </div>
      ))}
    </dl>
  </>
);

/** Last page of the dark site: the engineer's profile as a theatre programme. */
const Playbill = ({ variant, scrollRef }: Props) => {
  // Phones/tablets: a tighter cover.
  const compact = variant === "sheet";
  // The whole programme if it fits; otherwise the cover, its summary
  // filling the space left (ending in an ellipsis), and the rest in a sheet.
  const { boxRef, contentRef, textRef, fit } = useClampToFit<HTMLElement>(true);
  const clamped = fit.mode === "clamped";
  // Short screens: drop the cover's decorative lines to make room.
  const decor = compact ? "[@media(max-height:44rem)]:hidden" : "[@media(max-height:60rem)]:hidden";
  const setScroller = (el: HTMLDivElement | null) => {
    boxRef.current = el;
    if (typeof scrollRef === "function") scrollRef(el);
    // A ref object, set from a ref callback: safe despite the lint heuristic.
    // eslint-disable-next-line react/immutability
    else if (scrollRef) scrollRef.current = el;
  };
  // No slide card behind it: the programme sits straight on the page.
  return (
    <section
      aria-label={copy.label}
      className="relative h-full overflow-hidden"
    >
      <div
        ref={setScroller}
        className={`flex h-full flex-col overflow-y-auto overscroll-contain px-4 md:px-10 ${
          variant === "card" ? "py-4" : "pt-20 pb-44 md:pb-32"
        }`}
        style={{ touchAction: "pan-y" }}
      >
        {/* The programme: parchment paper, double gold frame */}
        {/* Centred vertically (my-auto); sized to fit by useClampToFit. */}
        <article
          ref={contentRef}
          className={`mx-auto my-auto w-full max-w-5xl shrink-0 bg-parchment p-2 text-ink shadow-[0_20px_60px_rgba(0,0,0,0.5)]`}
        >
          <div className="border border-gold p-1">
            <div className={`grid border-2 border-gold ${clamped ? "" : "md:grid-cols-2"}`}>
              {/* Cover */}
              <div className={`flex flex-col items-center justify-center px-6 text-center ${compact ? "py-5" : "py-8 md:px-10 md:py-12"} ${clamped ? "" : "md:border-r md:border-gold/60"}`}>
                <SmallCaps>{copy.season}</SmallCaps>
                <Ornament tight={compact} className={decor} />
                <p className={`font-serif text-lg italic text-ink/70 ${decor}`}>
                  {copy.presenting}
                </p>
                <h2 className={`mt-2 ${compact ? "[@media(max-height:44rem)]:mt-0" : ""} font-serif leading-none font-semibold ${compact ? "text-4xl" : "text-5xl md:text-7xl"}`}>
                  {copy.name}
                </h2>
                <p className={`mt-4 font-serif text-lg italic text-ink/70 ${decor}`}>{copy.as}</p>
                <p className="mt-2 font-serif text-2xl md:text-3xl">
                  {copy.role}
                </p>
                <p className={`mt-3 font-sans text-xs uppercase tracking-[0.25em] text-ink/60 ${decor}`}>
                  {copy.since}
                </p>
                <Ornament tight={compact} className={decor} />
                <p
                  ref={textRef}
                  className={`max-w-sm font-serif text-ink/80 ${compact ? "text-[15px] leading-snug" : "text-base leading-relaxed"} overflow-hidden`}
                  style={
                    clamped
                      ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: fit.lines }
                      : undefined
                  }
                >
                  {copy.summary}
                </p>
                <p className={`${compact ? "mt-3" : "mt-6"} font-sans text-[11px] uppercase tracking-[0.25em] text-ink/60`}>
                  {copy.location}
                </p>
                <nav aria-label={copy.profilesLabel} className={`${compact ? "mt-4" : "mt-6"} flex gap-3`}>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-ink px-4 py-2 font-sans text-xs uppercase tracking-widest transition-colors hover:bg-ink hover:text-gold"
                  >
                    {copy.github}
                  </a>
                  <a
                    href={LINKEDIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-ink px-4 py-2 font-sans text-xs uppercase tracking-widest transition-colors hover:bg-ink hover:text-gold"
                  >
                    {copy.linkedin}
                  </a>
                </nav>
                {clamped && (
                  <BottomSheet
                    label={copy.readProgramme}
                    triggerClassName="mt-3 min-h-11 border border-[#7a5c10] bg-ink px-5 font-sans text-xs uppercase tracking-widest text-gold transition-colors hover:bg-ink/85"
                    tone="parchment"
                    eyebrow={copy.season}
                    title={copy.name}
                  >
                    <div className="pt-2">
                      <Inside />
                    </div>
                  </BottomSheet>
                )}
              </div>

              {/* Inside: the acts, the orchestra. When the whole programme
                  won't fit, it opens in a sheet instead, so the page never
                  scrolls and every swipe or wheel turns it. */}
              {!clamped && (
                <div className="border-t border-gold/60 px-6 py-8 md:border-t-0 md:px-10 md:py-12">
                  <Inside />
                </div>
              )}
            </div>
          </div>
        </article>
      </div>

    </section>
  );
};

export default Playbill;
