type Props = {
  /** "sheet": full-screen mobile deck page. "card": desktop gallery card. */
  variant: "sheet" | "card";
};

/**
 * Thin double frame (the programme border) in the same faint gold as the
 * symphony numerals (gold at 10%), laid over a dark page.
 * Open at the bottom: the side rules run down off the page. On mobile sheets
 * the top stops short of the fixed header.
 */
const GoldFrame = ({ variant }: Props) => (
  <div
    aria-hidden
    className={`pointer-events-none absolute bottom-0 border border-b-0 border-gold/[0.1] p-1 pb-0 ${
      variant === "card" ? "inset-x-6 top-6 rounded-t-[1.25rem]" : "inset-x-5 top-16 md:inset-x-10"
    }`}
  >
    <div
      className={`h-full border-2 border-b-0 border-gold/[0.1] ${
        variant === "card" ? "rounded-t-[1rem]" : ""
      }`}
    />
  </div>
);

export default GoldFrame;
