import { content } from "../helpers/content.ts";
import type { Mode } from "../hooks/useMode.ts";

const copy = content.common.modeToggle;

/**
 * Top-right switch. It is styled as the mode it leads to: pixel/light-blue
 * while in dark mode, ink/gold serif while in light mode.
 */
const ModeToggle = ({
  mode,
  onToggle,
}: {
  mode: Mode;
  onToggle: () => void;
}) => {
  const toLight = mode === "dark";
  return (
    // A bar the same height as the "Beethoven" header (py-5 + text-xl line =
    // 68px), so the button's centre lines up with the title's text.
    <div className="pointer-events-none fixed top-0 right-4 z-[110] flex h-[68px] items-center md:right-6">
    <button
      onClick={onToggle}
      aria-label={toLight ? copy.toLightLabel : copy.toDarkLabel}
      className={`pointer-events-auto cursor-pointer transition-colors ${
        toLight
          ? "border-[3px] border-[#2b3440] bg-[#faf1dc] px-3 py-1.5 font-pixel text-xs text-[#2b3440] shadow-[4px_4px_0_#7ec8f2] hover:bg-[#7ec8f2] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#7ec8f2]"
          : "rounded-full border border-gold bg-ink px-4 py-1.5 font-serif text-lg tracking-wide text-parchment hover:text-gold"
      }`}
    >
      {toLight ? copy.toLight : copy.toDark}
    </button>
    </div>
  );
};

export default ModeToggle;
