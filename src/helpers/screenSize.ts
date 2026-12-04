import { DESKTOP_QUERY, TABLET_QUERY } from "./breakpoints.ts";

export type ScreenSize = "mobile" | "tablet" | "desktop";

/**
 * The screen size right now: desktop needs a mouse or trackpad as well as
 * the width (see breakpoints.ts). Use useScreenSize in components to follow
 * changes.
 */
export const getScreenSize = (): ScreenSize =>
  window.matchMedia(DESKTOP_QUERY).matches
    ? "desktop"
    : window.matchMedia(TABLET_QUERY).matches
      ? "tablet"
      : "mobile";
