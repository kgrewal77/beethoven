/**
 * Runs `fn` once the page has finished loading and the browser is idle, so
 * the work stays out of the way of the first screen. Returns a cancel.
 */
export const afterLoadIdle = (fn: () => void) => {
  let cancelled = false;
  let idle: number | undefined;
  const run = () => {
    if (cancelled) return;
    idle =
      "requestIdleCallback" in window
        ? requestIdleCallback(fn, { timeout: 5000 })
        : setTimeout(fn, 2000);
  };
  if (document.readyState === "complete") run();
  else addEventListener("load", run, { once: true });
  return () => {
    cancelled = true;
    removeEventListener("load", run);
    if (idle === undefined) return;
    if ("cancelIdleCallback" in window) cancelIdleCallback(idle);
    else clearTimeout(idle);
  };
};
