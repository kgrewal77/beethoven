import { useCallback, useEffect, useRef, useState } from "react";

const WHEEL_SCALE = 0.9; // wheel travel (as a fraction of viewport width) per card
const EASE = 0.12; // per-frame easing toward the target; higher = snappier
const EASE_REDUCED = 0.4;

type Options = {
  count: number;
  enabled: boolean;
  /** A card's own vertical scroller (concerts); wheel inside it scrolls natively. */
  getScroller?: (index: number) => HTMLElement | null;
  /** The card to start on (e.g. from the address), shown without gliding. */
  initial?: number;
};

/**
 * Smooth, free horizontal gallery for desktop. Wheel/trackpad move a target
 * position; each frame the rendered position eases toward it. No snapping.
 * Writes CSS vars directly (no re-render per frame):
 *   track: --pos (float card index), --progress (0→1)
 *   each card: --card-scale, --shade (by distance from centre)
 * `current` (nearest card) only updates when it changes.
 */
export const useGallery = ({ count, enabled, getScroller, initial = 0 }: Options) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(initial);
  const pos = useRef(initial);
  const target = useRef(initial);
  const frame = useRef(0);
  const getScrollerRef = useRef(getScroller);
  useEffect(() => {
    getScrollerRef.current = getScroller;
  });

  const clamp = useCallback(
    (v: number) => Math.min(Math.max(v, 0), count - 1),
    [count],
  );

  const render = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const p = pos.current;
    track.style.setProperty("--pos", p.toFixed(4));
    // On the parent so the progress bar (a sibling of the track) can read it.
    track.parentElement?.style.setProperty(
      "--progress",
      (p / Math.max(count - 1, 1)).toFixed(4),
    );
    Array.from(track.children).forEach((el, i) => {
      const d = Math.min(Math.abs(i - p), 1);
      (el as HTMLElement).style.setProperty("--card-scale", (1 - 0.08 * d).toFixed(4));
      (el as HTMLElement).style.setProperty("--shade", (0.5 * d).toFixed(4));
    });
    setCurrent(Math.round(p));
  }, [count]);

  const tick = useCallback(
    function step() {
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const diff = target.current - pos.current;
      if (Math.abs(diff) < 0.0005) {
        pos.current = target.current;
        frame.current = 0;
      } else {
        pos.current += diff * (reduced ? EASE_REDUCED : EASE);
        frame.current = requestAnimationFrame(step);
      }
      render();
    },
    [render],
  );

  const start = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(tick);
  }, [tick]);

  /** Glide to a card. */
  const goTo = useCallback(
    (index: number) => {
      target.current = clamp(index);
      start();
    },
    [clamp, start],
  );

  /** Jump without animating (e.g. when switching in from the mobile layout). */
  const jumpTo = useCallback(
    (index: number) => {
      pos.current = target.current = clamp(index);
      render();
    },
    [clamp, render],
  );

  useEffect(() => {
    if (!enabled) return;
    render();

    // Wheel inside a scrollable card scrolls it, until it hits an edge.
    const scrollerTakes = (e: WheelEvent) => {
      const el = getScrollerRef.current?.(Math.round(pos.current));
      if (!el || !el.contains(e.target as Node)) return false;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return false;
      if (e.deltaY > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      return el.scrollTop > 0;
    };

    const onWheel = (e: WheelEvent) => {
      if (scrollerTakes(e)) return;
      e.preventDefault();
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const px = raw * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerWidth : 1);
      target.current = clamp(target.current + px / (innerWidth * WHEEL_SCALE));
      start();
    };

    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === " " && t.closest("button, a")) return;
      const step =
        e.key === "ArrowRight" || e.key === "PageDown" || e.key === " " ? 1
        : e.key === "ArrowLeft" || e.key === "PageUp" ? -1
        : e.key === "Home" ? -Infinity
        : e.key === "End" ? Infinity
        : 0;
      if (!step) return;
      e.preventDefault();
      goTo(Number.isFinite(step) ? Math.round(target.current) + step : step > 0 ? count - 1 : 0);
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [enabled, clamp, count, goTo, render, start]);

  return { trackRef, current, goTo, jumpTo };
};
