import { useId, useRef, type ReactNode } from "react";
import { content } from "../../helpers/content.ts";

type Props = {
  /** The button that opens the sheet. */
  label: ReactNode;
  triggerClassName: string;
  /** Shown at the top of the sheet; names it for screen readers. */
  title: ReactNode;
  /** Small line above the title. */
  eyebrow?: ReactNode;
  /** "ink": the dark pages. "parchment": the programme (Bio). */
  tone?: "ink" | "parchment";
  children: ReactNode;
};

const tones = {
  ink: { sheet: "bg-ink text-parchment", eyebrow: "text-gold", close: "text-parchment/80 hover:bg-parchment/10" },
  parchment: { sheet: "bg-parchment text-ink", eyebrow: "text-[#7a5c10]", close: "text-ink/80 hover:bg-ink/10" },
};

/**
 * A button that opens `children` in a sheet sliding up from the bottom (a
 * modal <dialog>: focus stays inside, Escape or a tap on the backdrop
 * closes it). For phones, so a page can fit one screen and keep the long
 * parts a tap away. The deck (useDeck) ignores gestures while it's open.
 */
const BottomSheet = ({ label, triggerClassName, title, eyebrow, tone = "ink", children }: Props) => {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const t = tones[tone];
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={triggerClassName}>
        {label}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        // A tap on the dimmed backdrop (the dialog itself) closes it.
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className={`notes-sheet frame-scroll overscroll-contain text-left ${t.sheet}`}
      >
        <div className={`sticky top-0 z-10 flex items-start justify-between gap-4 pt-6 pb-2 ${t.sheet}`}>
          <div>
            {eyebrow && (
              <p className={`font-sans text-xs uppercase tracking-[0.35em] ${t.eyebrow}`}>{eyebrow}</p>
            )}
            <h3 id={titleId} className="mt-2 font-serif text-3xl leading-tight">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={content.common.close}
            className={`grid size-11 shrink-0 place-items-center rounded-full ${t.close}`}
          >
            <svg aria-hidden viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="pb-[calc(2rem+env(safe-area-inset-bottom))]">{children}</div>
      </dialog>
    </>
  );
};

export default BottomSheet;
