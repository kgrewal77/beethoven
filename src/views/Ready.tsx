import { useLayoutEffect } from "react";

/**
 * Drops index.html's loading spinner once the app is on screen. A layout
 * effect runs before the first paint, so the pre-rendered text never shows.
 * Rendered outside the ErrorBoundary so it runs even if the app fails.
 */
const Ready = () => {
  useLayoutEffect(() => {
    delete document.documentElement.dataset.loading;
  }, []);
  return null;
};

export default Ready;
