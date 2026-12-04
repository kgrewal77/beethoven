import { useSyncExternalStore } from "react";
import { DESKTOP_QUERY, TABLET_QUERY } from "../helpers/breakpoints.ts";
import { getScreenSize } from "../helpers/screenSize.ts";

const subscribe = (onChange: () => void) => {
  const queries = [DESKTOP_QUERY, TABLET_QUERY].map((q) => window.matchMedia(q));
  for (const mq of queries) mq.addEventListener("change", onChange);
  return () => {
    for (const mq of queries) mq.removeEventListener("change", onChange);
  };
};

/** "mobile", "tablet" or "desktop"; follows window resizes and input changes. */
export const useScreenSize = () => useSyncExternalStore(subscribe, getScreenSize);
