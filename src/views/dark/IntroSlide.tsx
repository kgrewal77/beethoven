// Joseph Karl Stieler, "Beethoven mit dem Manuskript der Missa solemnis"
// (1820). Public domain, via Wikimedia Commons. Imported so Vite fingerprints
// them (cached for a year). AVIF for browsers that take it, JPEG otherwise:
// desktop 1920px AVIF (~255 KB) or 1280px (~125 KB, for smaller or
// standard-density screens) / 1600px JPEG (~330 KB), phones and tablets
// 900px AVIF (~64 KB) / JPEG (~150 KB).
import { content } from "../../helpers/content.ts";
import { NARROW_QUERY, WIDE_PORTRAIT_SIZES } from "../../helpers/breakpoints.ts";
import portraitAvif from "../../assets/images/beethoven-stieler.avif";
import portrait1280Avif from "../../assets/images/beethoven-stieler-1280.avif";
import portraitJpeg from "../../assets/images/beethoven-stieler.jpg";
import portraitMobileAvif from "../../assets/images/beethoven-stieler-mobile.avif";
import portraitMobileJpeg from "../../assets/images/beethoven-stieler-mobile.jpg";

const copy = content.common.intro;

const SOURCE =
  "https://commons.wikimedia.org/wiki/File:Joseph_Karl_Stieler%27s_Beethoven_mit_dem_Manuskript_der_Missa_solemnis.jpg";

type Props = {
  /** "sheet": full-screen mobile deck page. "card": desktop gallery card. */
  variant: "sheet" | "card";
};

/** Opening page: the Stieler portrait with the title over it. */
const IntroSlide = ({ variant }: Props) => {
  const shape =
    variant === "card"
      ? "rounded-[2rem] border border-parchment/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
      : "rounded-b-[2rem] shadow-[0_24px_60px_rgba(0,0,0,0.6)]";

  return (
    <section
      aria-label={copy.label}
      className={`relative flex h-full items-center justify-center overflow-hidden bg-ink ${shape}`}
    >
      <picture>
        {/* Below desktop width, the compressed copy (by width alone: a
            wide touch screen still gets the big one). */}
        <source media={NARROW_QUERY} type="image/avif" srcSet={portraitMobileAvif} />
        <source media={NARROW_QUERY} srcSet={portraitMobileJpeg} />
        <source
          type="image/avif"
          srcSet={`${portrait1280Avif} 1280w, ${portraitAvif} 1920w`}
          sizes={WIDE_PORTRAIT_SIZES}
        />
        <img
          src={portraitJpeg}
          alt={copy.portraitAlt}
          className="absolute inset-0 h-full w-full object-cover object-[50%_22%]"
          fetchPriority="high"
          draggable={false}
        />
      </picture>
      {/* Darken towards the edges so the title reads over the painting */}
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.25),rgba(0,0,0,0.7))]"
      />

      <h2 className="relative px-6 text-center font-serif text-6xl leading-[0.95] hyphens-auto max-[379px]:text-5xl font-medium text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.7)] md:text-8xl lg:text-9xl">
        {copy.headline}
      </h2>

      <a
        href={SOURCE}
        target="_blank"
        rel="noreferrer"
        className={`absolute right-6 font-sans text-[11px] text-white/80 underline decoration-white/30 underline-offset-2 hover:text-white hover:decoration-white ${
          variant === "card" ? "bottom-5" : "bottom-40 md:bottom-28"
        }`}
      >
        {copy.portraitCredit}
      </a>

      <div
        aria-hidden
        className="page-shade pointer-events-none absolute inset-0 bg-black"
      />
    </section>
  );
};

export default IntroSlide;
