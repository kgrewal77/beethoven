// Screen-size breakpoints for JS. The widths match the --breakpoint-* values
// in src/index.css (the CSS side), checked by a test. No DOM here: the build
// config (vite.config.ts) uses these too.

/** Breakpoints in rem, as in the Tailwind theme. */
export const BREAKPOINTS = { xs: 30, md: 48, lg: 64 } as const;

/** Narrow phones, below the xs breakpoint. */
export const PHONE_QUERY = `(width < ${BREAKPOINTS.xs}rem)`;
/** Tablet width and up. */
export const TABLET_QUERY = `(width >= ${BREAKPOINTS.md}rem)`;
/** Desktop width and up, whatever the input (for picking image sizes). */
export const WIDE_QUERY = `(width >= ${BREAKPOINTS.lg}rem)`;
/** Below desktop width. */
export const NARROW_QUERY = `(width < ${BREAKPOINTS.lg}rem)`;
/**
 * Desktop: a wide screen with a mouse or trackpad. Wide touch screens
 * (an iPad in landscape) count as tablets.
 */
export const DESKTOP_QUERY = `${WIDE_QUERY} and (pointer: fine)`;

/**
 * The intro portrait's display width from desktop width up (for the browser
 * to pick an image size): a desktop card (.page-card in index.css, 78vw) with a mouse,
 * the full-screen deck on wide touch screens.
 */
export const WIDE_PORTRAIT_SIZES = "(pointer: fine) 78vw, 100vw";
