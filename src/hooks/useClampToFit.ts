import { useLayoutEffect, useRef, useState } from "react";

type Fit = { mode: "full" } | { mode: "clamped"; lines: number };

const MIN_LINES = 2;

/**
 * Fits a block into a fixed box without scrolling. First tries everything
 * ("full"). If that overflows, switches to "clamped": one text element is cut
 * to as many lines as the space left allows (show an ellipsis and a way to
 * read the rest). Re-measures when the box resizes or web fonts load.
 *
 * - `boxRef`: the box to fit (its padding is excluded).
 * - `contentRef`: everything inside it that must fit.
 * - `textRef`: the text to clamp (rendered in "clamped" mode).
 */
export const useClampToFit = <Content extends HTMLElement = HTMLDivElement>(enabled: boolean) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<Content>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const [fit, setFit] = useState<Fit>({ mode: "full" });

  // After each render: does it fit? If clamped, how many lines fit?
  useLayoutEffect(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!enabled || !box || !content) return;
    const style = getComputedStyle(box);
    const room =
      box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    if (room <= 0) return; // not laid out yet
    if (fit.mode === "full") {
      if (content.scrollHeight > room + 1) setFit({ mode: "clamped", lines: MIN_LINES });
      return;
    }
    const text = textRef.current;
    if (!text) return;
    const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
    const rest = content.scrollHeight - text.offsetHeight;
    const lines = Math.max(MIN_LINES, Math.floor((room - rest) / lineHeight));
    if (lines !== fit.lines) setFit({ mode: "clamped", lines });
  }, [enabled, fit]);

  // The box changed size (rotation, address bar) or fonts swapped in: start
  // over from "everything".
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!enabled || !box) return;
    const retry = () => setFit({ mode: "full" });
    let lastHeight = box.clientHeight;
    let lastWidth = box.clientWidth;
    const ro = new ResizeObserver(() => {
      if (box.clientHeight === lastHeight && box.clientWidth === lastWidth) return;
      lastHeight = box.clientHeight;
      lastWidth = box.clientWidth;
      retry();
    });
    ro.observe(box);
    document.fonts?.addEventListener("loadingdone", retry);
    return () => {
      ro.disconnect();
      document.fonts?.removeEventListener("loadingdone", retry);
    };
  }, [enabled]);

  return { boxRef, contentRef, textRef, fit };
};
