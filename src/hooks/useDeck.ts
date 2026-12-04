import { useCallback, useEffect, useRef, useState } from "react";

/** Fraction of a page the drag must pass before a flip commits. */
export const FLIP_THRESHOLD = 0.33;
/** Must match the .page transition duration in index.css. */
export const FLIP_MS = 700;

const WHEEL_SCALE = 0.6; // wheel travel of 60% of the viewport = a full page
const WHEEL_IDLE_MS = 160; // wheel gap that counts as "let go"
const INERTIA_GAP_MS = 200; // trackpad momentum to swallow after a flip
const FLICK_SPEED = 0.5; // px/ms — a fast short swipe also flips
const FLICK_MIN = 0.05; // ...if it moved at least 5% of the page

type Options = {
  count: number;
  /**
   * Returns the page's own scroll container, if it has one (e.g. the concerts
   * list). Gestures inside it scroll natively, except a pull-down from its top,
   * which flips back.
   */
  getScroller?: (index: number) => HTMLElement | null;
  /** Listen for input only when true (desktop uses useGallery instead). */
  enabled?: boolean;
  /** The page to start on (e.g. from the address), shown without a flip. */
  initial?: number;
};

/**
 * All-or-nothing page flipping driven by wheel, touch and keyboard. Live drag
 * progress is written to CSS vars on the deck element (--fwd, --back, both
 * 0→1) so dragging never re-renders React; only a committed flip does.
 */
export const useDeck = ({ count, getScroller, enabled = true, initial = 0 }: Options) => {
  const deckRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(initial);
  const currentRef = useRef(initial);
  const drag = useRef(0); // +forward / -back, -1..1
  const lockUntil = useRef(0);
  // Latest getScroller without re-binding the listeners every render.
  const getScrollerRef = useRef(getScroller);
  useEffect(() => {
    getScrollerRef.current = getScroller;
  });

  const paint = useCallback((value: number, dragging: boolean) => {
    const deck = deckRef.current;
    if (!deck) return;
    drag.current = value;
    deck.style.setProperty("--fwd", Math.max(value, 0).toFixed(4));
    deck.style.setProperty("--back", Math.max(-value, 0).toFixed(4));
    deck.toggleAttribute("data-dragging", dragging);
  }, []);

  const goTo = useCallback(
    (index: number) => {
      const target = Math.min(Math.max(index, 0), count - 1);
      lockUntil.current = performance.now() + FLIP_MS;
      // Clearing the drag and switching page in the same frame, with
      // transitions back on, animates from where the finger left off.
      paint(0, false);
      if (target === currentRef.current) return;
      currentRef.current = target;
      setCurrent(target);
    },
    [count, paint],
  );

  useEffect(() => {
    if (!enabled) return;
    let wheelTimer = 0;
    const getScroller = (i: number) => getScrollerRef.current?.(i) ?? null;
    const commit = (dir: 1 | -1) => goTo(currentRef.current + dir);
    const snapBack = () => paint(0, false);

    // Clamp a proposed drag to the directions that have a page to go to.
    const clampDrag = (value: number) => {
      const i = currentRef.current;
      const min = i > 0 ? -1 : 0;
      const max = i < count - 1 ? 1 : 0;
      return Math.min(Math.max(value, min), max);
    };

    // Whether a scrollable page is already at the edge we're moving toward.
    const atTopEdge = (el: HTMLElement) => el.scrollTop <= 0;
    const atBottomEdge = (el: HTMLElement) =>
      el.scrollTop + el.clientHeight >= el.scrollHeight - 1;

    // Inside a scrollable page, the deck only takes over once it has scrolled
    // to the edge in that direction (top going back, bottom going forward).
    const scrollerOwns = (towardBack: boolean) => {
      const el = getScroller(currentRef.current);
      if (!el) return false;
      return towardBack ? !atTopEdge(el) : !atBottomEdge(el);
    };

    const onWheel = (e: WheelEvent) => {
      const now = performance.now();
      if (now < lockUntil.current) {
        // Keep swallowing trackpad momentum until it dies down.
        lockUntil.current = Math.max(lockUntil.current, now + INERTIA_GAP_MS);
        return;
      }
      // Either axis drives the deck (sideways trackpad swipes in gallery mode).
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const dy = raw * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      if (drag.current === 0 && scrollerOwns(dy < 0)) return;

      const next = clampDrag(drag.current + dy / (innerHeight * WHEEL_SCALE));
      clearTimeout(wheelTimer);
      if (Math.abs(next) >= FLIP_THRESHOLD) {
        lockUntil.current = now + FLIP_MS + INERTIA_GAP_MS;
        commit(next > 0 ? 1 : -1);
        return;
      }
      paint(next, true);
      wheelTimer = window.setTimeout(snapBack, WHEEL_IDLE_MS);
    };

    let startY = 0;
    let startT = 0;
    let tracking = false;
    let atTop = false;
    let atBottom = false;

    const onTouchStart = (e: TouchEvent) => {
      const onSlider = (e.target as HTMLElement).closest?.("input[type=range]");
      if (performance.now() < lockUntil.current || e.touches.length > 1 || onSlider) {
        tracking = false;
        return;
      }
      tracking = true;
      startY = e.touches[0].clientY;
      startT = performance.now();
      const el = getScroller(currentRef.current);
      atTop = !el || atTopEdge(el);
      atBottom = !el || atBottomEdge(el);
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking) return;
      const p = (startY - e.touches[0].clientY) / innerHeight;
      if (getScroller(currentRef.current) && !((atTop && p < 0) || (atBottom && p > 0))) {
        if (drag.current !== 0) paint(0, false);
        return; // native scrolling inside the page
      }
      paint(clampDrag(p), true);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!tracking) return;
      tracking = false;
      const p = drag.current;
      if (p === 0) return;
      const moved = (startY - e.changedTouches[0].clientY) / innerHeight;
      const speed = Math.abs(moved * innerHeight) / Math.max(performance.now() - startT, 1);
      if (Math.abs(p) >= FLIP_THRESHOLD || (speed > FLICK_SPEED && Math.abs(p) > FLICK_MIN)) {
        commit(p > 0 ? 1 : -1);
      } else {
        snapBack();
      }
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === " " && t.closest("button, a")) return; // Space activates those
      if (performance.now() < lockUntil.current) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        commit(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        commit(-1);
      } else if (["ArrowDown", "PageDown", " "].includes(e.key)) {
        if (scrollerOwns(false)) return;
        e.preventDefault();
        commit(1);
      } else if (["ArrowUp", "PageUp"].includes(e.key)) {
        if (scrollerOwns(true)) return;
        e.preventDefault();
        commit(-1);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", snapBack);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(wheelTimer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", snapBack);
      window.removeEventListener("keydown", onKey);
    };
  }, [count, enabled, goTo, paint]);

  return { deckRef, current, goTo };
};

/**
 * Transform/shade for page `i` given the current page. Pages above `current`
 * have been peeled off upward; the next page waits underneath, slightly
 * shrunk and dimmed, and settles as the top sheet lifts away.
 */
export const pageStyle = (i: number, current: number) => {
  let y = "0%";
  let s = "0.94";
  let shade = "0.6";
  if (i < current - 1) {
    y = "-100%"; s = "1"; shade = "0";
  } else if (i === current - 1) {
    // Comes back down over the current page when dragging back.
    y = "calc(-100% + var(--back) * 100%)"; s = "1"; shade = "0";
  } else if (i === current) {
    y = "calc(var(--fwd) * -100%)";
    s = "calc(1 - 0.06 * var(--back))";
    shade = "calc(0.6 * var(--back))";
  } else if (i === current + 1) {
    s = "calc(0.94 + 0.06 * var(--fwd))";
    shade = "calc(0.6 - 0.6 * var(--fwd))";
  }
  return { "--y": y, "--s": s, "--shade": shade } as React.CSSProperties;
};
