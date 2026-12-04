import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useMode } from "../hooks/useMode.ts";
import type { AudioPlayerHandle } from "./dark/AudioPlayer.tsx";
import DarkTheme, { FADE_MS } from "./dark/DarkTheme.tsx";
import { afterLoadIdle } from "../helpers/idle.ts";
import ModeToggle from "./ModeToggle.tsx";
import Spinner from "./Spinner.tsx";

// Light mode is its own chunk: most visitors start in dark mode, so it stays
// off the first load and is fetched once the page is idle (ready by the time
// they switch).
const loadLightTheme = () => import("./light/LightTheme.tsx");
const LightTheme = lazy(loadLightTheme);



/**
 * The two themes and what they share: the mode switch, and sound (one
 * consent for both; dark mode's music pauses while light mode's video plays).
 */
const App = () => {
  const audioPlayerRef = useRef<AudioPlayerHandle>(null);
  const [mode, toggleMode] = useMode();
  const light = mode === "light";

  // Light mode has its own audio (the video), so the music pauses on the way
  // in and picks up again on the way out if it was playing.
  const resumeMusic = useRef(false);
  // Sound consent, shared by the music popup, the dark player and the video:
  // null = not asked yet. Pressing play on either player counts as yes.
  const [soundConsent, setSoundConsent] = useState<boolean | null>(null);
  // Agreeing by pressing play on the video also starts the dark-mode music
  // when they switch back.
  const playMusicOnReturn = useRef(false);
  const handleVideoPlay = () => {
    if (soundConsent === true) return;
    playMusicOnReturn.current = true;
    setSoundConsent(true);
  };

  // Fade the dark site in when coming back from light mode (not on first load).
  const [switched, setSwitched] = useState(false);
  const handleToggle = () => {
    if (!light) {
      resumeMusic.current = audioPlayerRef.current?.pause() ?? false;
    } else if (resumeMusic.current || playMusicOnReturn.current) {
      playMusicOnReturn.current = false;
      audioPlayerRef.current?.resume(FADE_MS);
    }
    setSwitched(true);
    toggleMode();
  };

  useEffect(() => afterLoadIdle(() => void loadLightTheme()), []);

  return (
    <>
      <ModeToggle mode={mode} onToggle={handleToggle} />
      {light && (
        <Suspense fallback={<Spinner tone="light" className="fixed inset-0 bg-[#faf1dc]" />}>
          <LightTheme autoplay={soundConsent === true} onPlay={handleVideoPlay} />
        </Suspense>
      )}
      {/* The dark site stays mounted in light mode (hidden and inert), so the
          page position and the player's track and progress survive. */}
      <DarkTheme
        active={!light}
        fadeIn={switched}
        playerRef={audioPlayerRef}
        soundConsent={soundConsent}
        onConsent={setSoundConsent}
      />
    </>
  );
};

export default App;
