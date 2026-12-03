import { useCallback, useEffect, useState } from "react";
import { content } from "../helpers/content.ts";

export type Mode = "dark" | "light";

const MODE_KEY = "mode";
const TITLES: Record<Mode, string> = content.common.documentTitle;

// index.html sets data-mode before React loads (no flash), so read it back.
const initialMode = (): Mode =>
  document.documentElement.dataset.mode === "light" ? "light" : "dark";

/** Site mode: the dark gallery or the light pixel stream. Remembered across visits. */
export const useMode = () => {
  const [mode, setMode] = useState<Mode>(initialMode);

  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    document.title = TITLES[mode];
    // Stops phone browsers' auto dark mode from darkening the light page.
    document
      .querySelector('meta[name="color-scheme"]')
      ?.setAttribute("content", mode === "light" ? "only light" : "dark");
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // storage blocked: still works for this visit
    }
  }, [mode]);

  const toggle = useCallback(
    () => setMode((m) => (m === "dark" ? "light" : "dark")),
    [],
  );

  return [mode, toggle] as const;
};
