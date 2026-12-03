// Joseph Karl Stieler, "Beethoven mit dem Manuskript der Missa solemnis"
// (1820). Public domain, via Wikimedia Commons. Local copies in public/images:
// full 1920px (~1.6 MB) for desktop, 900px q72 (~150 KB) for phones/tablets.
import { content } from "../../helpers/content.ts";

const copy = content.common.intro;

const PORTRAIT = "/images/beethoven-stieler.jpg";
const PORTRAIT_MOBILE = "/images/beethoven-stieler-mobile.jpg";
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
        {/* Small screens get the compressed copy (matches the desktop
            gallery breakpoint in App.tsx). */}
        <source media="(max-width: 1023px)" srcSet={PORTRAIT_MOBILE} />
        <img
          src={PORTRAIT}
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
