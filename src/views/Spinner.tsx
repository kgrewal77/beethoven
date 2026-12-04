import { content } from "../helpers/content.ts";

type Props = {
  /** "dark": gold on the dark site. "light": blue on light mode's cream. */
  tone?: "dark" | "light";
  className?: string;
};

/**
 * Shown while a lazily loaded part of the site arrives. Looks like the
 * loading spinner in index.html, so the hand-over is seamless.
 */
const Spinner = ({ tone = "dark", className = "" }: Props) => (
  <div role="status" className={`grid place-items-center ${className}`}>
    <span
      aria-hidden
      className={`size-10 animate-spin rounded-full border-3 motion-reduce:animate-[spin_3s_linear_infinite] ${
        tone === "light"
          ? "border-[#22679a33] border-t-[#22679a]"
          : "border-gold/20 border-t-gold"
      }`}
    />
    <span className="sr-only">{content.common.loading}</span>
  </div>
);

export default Spinner;
