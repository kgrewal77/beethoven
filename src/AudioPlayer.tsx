import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import styles from "./AudioPlayer.module.css";

export type Track = {
  /** One file, or several played back to back as a single seamless track. */
  src: string | string[];
  title: string;
  /**
   * Treat this many seconds into the file as the track's 0:00. The clock,
   * seek bar and length all count from here; nothing before it is playable.
   */
  clipStart?: number;
};

const partsOf = (track: Track) =>
  Array.isArray(track.src) ? track.src : [track.src];

const clipOf = (track: Track) => track.clipStart ?? 0;

const DEFAULT_VOLUME = 1;
const VOLUMES_KEY = "player:volumes";

const loadVolumes = (): Record<string, number> => {
  try {
    const saved = JSON.parse(localStorage.getItem(VOLUMES_KEY) ?? "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
};

// iOS Safari ignores audio.volume (always 1; hardware buttons only), so a
// slider there would do nothing. Detect by setting it and reading it back.
const volumeIsSettable = (() => {
  try {
    const probe = new Audio();
    probe.volume = 0.5;
    return probe.volume === 0.5;
  } catch {
    return false;
  }
})();

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

// Ramps an <audio> element's volume from `from` to `to` over `ms`, cancellable
// via `shouldAbort` so an in-flight fade doesn't fight a newer transition.
// `to` may be a getter, so a fade-in follows the volume slider if it moves.
const fadeVolume = (
  audio: HTMLAudioElement,
  from: number,
  to: number | (() => number),
  ms: number,
  shouldAbort: () => boolean,
): Promise<void> =>
  new Promise((resolve) => {
    const target = typeof to === "function" ? to : () => to;
    if (ms <= 0) {
      audio.volume = target();
      resolve();
      return;
    }
    const start = performance.now();
    const step = () => {
      if (shouldAbort()) {
        resolve();
        return;
      }
      const t = Math.min((performance.now() - start) / ms, 1);
      audio.volume = from + (target() - from) * t;
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });

/** Speaker glyph with 0–2 waves for the volume level (muted shows a cross). */
const VolumeIcon = ({ level }: { level: number }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden fill="none"
    stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none" />
    {level === 0 ? (
      <path d="M17 9l5 6M22 9l-5 6" />
    ) : (
      <>
        <path d="M16.5 9.5a3.5 3.5 0 0 1 0 5" />
        {level > 0.5 && <path d="M19 7a7 7 0 0 1 0 10" />}
      </>
    )}
  </svg>
);

const MARQUEE_PX_PER_SEC = 30;
const MARQUEE_MOVING_SHARE = 0.7; // rest of each pass is the pause at either end

/**
 * Track title that, only when it doesn't fit, drifts slowly to reveal the
 * rest and back again. Re-measures on resize and when the text changes.
 */
const ScrollingTitle = ({ text }: { text: string }) => {
  const boxRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    const inner = textRef.current;
    if (!box || !inner) return;
    const measure = () =>
      setOverflow(Math.max(0, Math.ceil(inner.offsetWidth - box.clientWidth)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(inner); // catches web fonts finishing loading
    return () => observer.disconnect();
  }, [text]);

  const seconds = Math.max(
    4,
    overflow / MARQUEE_PX_PER_SEC / MARQUEE_MOVING_SHARE,
  );

  return (
    <span
      ref={boxRef}
      className={`${styles.title} ${overflow ? styles.titleOverflowing : ""}`}
      title={overflow ? text : undefined}
    >
      <span
        // Restart the animation from the start when the track changes.
        key={text}
        ref={textRef}
        className={`${styles.titleText} ${overflow ? styles.marquee : ""}`}
        style={
          {
            "--marquee-distance": `${overflow}px`,
            "--marquee-duration": `${seconds}s`,
          } as React.CSSProperties
        }
      >
        {text}
      </span>
    </span>
  );
};

export type AudioPlayerHandle = {
  /** Fades out the current track, then fades in `track`. Total time is 2x fadeMs. */
  transitionTo: (track: Track, fadeMs: number) => Promise<void>;
  /**
   * Fades out the current track, then fades back into a previously-departed
   * track (looked up by title), resuming at the timestamp it faded out from.
   * No-ops if that title was never faded away from.
   */
  transitionBack: (title: string, fadeMs: number) => Promise<void>;
  /** Resumes `track` where it was left if previously played, else starts fresh. */
  switchTo: (track: Track, fadeMs: number) => Promise<void>;
};

const AudioPlayer = forwardRef<AudioPlayerHandle, { tracks: Track[] }>(
  ({ tracks }, ref) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [trackIndex, setTrackIndex] = useState(0);
    const [currentTrack, setCurrentTrack] = useState<Track | undefined>(
      tracks[0],
    );
    const [isPlaying, setIsPlaying] = useState(false);
    const [showConsent, setShowConsent] = useState(tracks.length > 0);
    // Position/duration across the whole track, spanning all of its parts.
    const [currentTime, setCurrentTime] = useState(0);
    // Duration of each part file, keyed by src; ref mirror for callbacks.
    const [partDurations, setPartDurations] = useState<Record<string, number>>(
      {},
    );
    const durationsRef = useRef(partDurations);
    // Which part of the current track the <audio> element has loaded.
    const partIndexRef = useRef(0);

    const recordDuration = (src: string, d: number) => {
      if (!Number.isFinite(d) || durationsRef.current[src] === d) return;
      durationsRef.current = { ...durationsRef.current, [src]: d };
      setPartDurations(durationsRef.current);
    };

    // Per-track volume (0–1), keyed by title and remembered across visits.
    // Ref mirror so fades and callbacks always see the latest value.
    const [volumes, setVolumes] = useState(loadVolumes);
    const volumesRef = useRef(volumes);
    const volumeFor = (title: string) =>
      volumesRef.current[title] ?? DEFAULT_VOLUME;
    // Last non-zero volume per track, for unmuting.
    const unmuteTo = useRef(new Map<string, number>());

    // "Track time" (what the clock shows) is file time minus the track's
    // clipStart, summed across parts.

    // Start of part `part` within `track`, in track time.
    const partOffset = (track: Track, part: number) =>
      partsOf(track)
        .slice(0, part)
        .reduce((sum, src) => sum + (durationsRef.current[src] ?? 0), 0) -
      clipOf(track);

    // Maps a track time to the part holding it and the file time within it.
    const locate = (track: Track, time: number) => {
      const parts = partsOf(track);
      let remaining = Math.max(time, 0) + clipOf(track);
      for (let i = 0; i < parts.length - 1; i++) {
        const d = durationsRef.current[parts[i]];
        if (d === undefined || remaining < d) return { part: i, local: remaining };
        remaining -= d;
      }
      return { part: parts.length - 1, local: remaining };
    };

    // Points the <audio> element at `track`, positioned at whole-track `time`.
    const load = (track: Track, time: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const { part, local } = locate(track, time);
      partIndexRef.current = part;
      audio.src = partsOf(track)[part];
      audio.currentTime = local;
      setCurrentTime(time);
    };

    // Snapshot of tracks we've faded away from: title -> { track, time }, so
    // transitionBack can resume exactly where a track left off.
    const departedTracks = useRef(
      new Map<string, { track: Track; time: number }>(),
    );
    // Bumped on every transition so a stale, still-running fade can detect
    // it's been superseded and stop adjusting volume.
    const transitionId = useRef(0);
    // Mirrors currentTrack so back-to-back transitions see the latest track
    // without waiting for a re-render.
    const currentTrackRef = useRef(currentTrack);

    useEffect(() => {
      const audio = audioRef.current;
      if (audio && tracks[0] && !audio.src) {
        partIndexRef.current = 0;
        audio.src = partsOf(tracks[0])[0];
        // Seek to the clip start (applied once metadata loads).
        audio.currentTime = clipOf(tracks[0]);
        audio.volume = volumesRef.current[tracks[0].title] ?? DEFAULT_VOLUME;
        setCurrentTime(0);
      }
    }, [tracks]);

    // For multi-part tracks, read every part's duration up front so the seek
    // bar and clock can show the full length.
    useEffect(() => {
      if (!currentTrack) return;
      const unknown = partsOf(currentTrack).filter(
        (src) => durationsRef.current[src] === undefined,
      );
      if (unknown.length < 2) return; // single part: the <audio> reports it
      const probes = unknown.map((src) => {
        const probe = new Audio();
        probe.preload = "metadata";
        probe.onloadedmetadata = () => recordDuration(src, probe.duration);
        probe.src = src;
        return probe;
      });
      return () => {
        probes.forEach((p) => {
          p.onloadedmetadata = null;
          p.removeAttribute("src");
          p.load();
        });
      };
    }, [currentTrack]);

    // Length from the clip start to the end of the last part.
    const fileLength = currentTrack
      ? partsOf(currentTrack).reduce(
          (sum, src) => sum + (partDurations[src] ?? 0),
          0,
        )
      : 0;
    const totalDuration =
      currentTrack && fileLength
        ? Math.max(fileLength - clipOf(currentTrack), 0)
        : 0;

    const trackVolume = currentTrack
      ? (volumes[currentTrack.title] ?? DEFAULT_VOLUME)
      : DEFAULT_VOLUME;

    // Sets the current track's volume, remembers it, and applies it now.
    const setTrackVolume = (v: number) => {
      const track = currentTrackRef.current;
      if (!track) return;
      const value = Math.min(Math.max(v, 0), 1);
      if (value > 0) unmuteTo.current.set(track.title, value);
      volumesRef.current = { ...volumesRef.current, [track.title]: value };
      setVolumes(volumesRef.current);
      try {
        localStorage.setItem(VOLUMES_KEY, JSON.stringify(volumesRef.current));
      } catch {
        // storage full/blocked: still works for this visit
      }
      if (audioRef.current) audioRef.current.volume = value;
    };

    const toggleMute = () => {
      const track = currentTrackRef.current;
      if (!track) return;
      setTrackVolume(
        trackVolume > 0 ? 0 : (unmuteTo.current.get(track.title) ?? DEFAULT_VOLUME),
      );
    };

    const handleConsent = (accepted: boolean) => {
      setShowConsent(false);
      if (accepted) {
        audioRef.current?.play();
        setIsPlaying(true);
      }
    };

    const togglePlay = () => {
      if (isPlaying) {
        audioRef.current?.pause();
      } else {
        audioRef.current?.play();
      }
      setIsPlaying(!isPlaying);
    };

    const skip = (direction: 1 | -1, autoplay = isPlaying) => {
      const nextIndex =
        (trackIndex + direction + tracks.length) % tracks.length;
      const nextTrack = tracks[nextIndex];
      const audio = audioRef.current;
      setTrackIndex(nextIndex);
      currentTrackRef.current = nextTrack;
      setCurrentTrack(nextTrack);
      if (audio) {
        load(nextTrack, 0);
        audio.volume = volumeFor(nextTrack.title);
        if (autoplay) audio.play();
      }
    };

    // End of a part: roll straight into the next one, or on to the next track.
    const handleEnded = () => {
      const audio = audioRef.current;
      const track = currentTrackRef.current;
      if (!audio || !track) return;
      const parts = partsOf(track);
      if (partIndexRef.current < parts.length - 1) {
        partIndexRef.current += 1;
        audio.src = parts[partIndexRef.current];
        audio.play();
      } else {
        skip(1, true);
      }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = Number(e.target.value);
      const audio = audioRef.current;
      const track = currentTrackRef.current;
      if (audio && track) {
        const { part, local } = locate(track, value);
        if (part !== partIndexRef.current) {
          const wasPlaying = !audio.paused;
          partIndexRef.current = part;
          audio.src = partsOf(track)[part];
          audio.currentTime = local;
          if (wasPlaying) audio.play();
        } else {
          audio.currentTime = local;
        }
      }
      setCurrentTime(value);
    };

    // Shared by transitionTo/transitionBack: fades out whatever's currently
    // loaded (remembering where it was for later), then fades in `target`
    // starting at `startTime`.
    const fadeToTrack = useCallback(
      async (target: Track, fadeMs: number, startTime = 0) => {
        const audio = audioRef.current;
        const current = currentTrackRef.current;
        if (!audio || !current || current.title === target.title) return;

        const id = ++transitionId.current;
        const aborted = () => transitionId.current !== id;

        const swapIn = () => {
          departedTracks.current.set(current.title, {
            track: current,
            time: partOffset(current, partIndexRef.current) + audio.currentTime,
          });
          currentTrackRef.current = target;
          setCurrentTrack(target);
          const index = tracks.findIndex((t) => t.title === target.title);
          if (index >= 0) setTrackIndex(index);
          load(target, startTime);
        };

        // Paused (or no consent yet): swap silently, never start playback.
        if (audio.paused) {
          swapIn();
          audio.volume = volumeFor(target.title);
          return;
        }

        await fadeVolume(audio, audio.volume, 0, fadeMs, aborted);
        if (aborted()) return;

        audio.pause();
        swapIn();
        audio.volume = 0;

        await audio.play();
        setIsPlaying(true);
        if (aborted()) return;

        // Fade up to this track's own saved volume.
        await fadeVolume(audio, 0, () => volumeFor(target.title), fadeMs, aborted);
      },
      [tracks],
    );

    const transitionTo = useCallback(
      (track: Track, fadeMs: number) => fadeToTrack(track, fadeMs, 0),
      [fadeToTrack],
    );

    const transitionBack = useCallback(
      (title: string, fadeMs: number) => {
        const departed = departedTracks.current.get(title);
        if (!departed) return Promise.resolve();
        return fadeToTrack(departed.track, fadeMs, departed.time);
      },
      [fadeToTrack],
    );

    const switchTo = useCallback(
      (track: Track, fadeMs: number) => {
        const departed = departedTracks.current.get(track.title);
        return fadeToTrack(track, fadeMs, departed?.time ?? 0);
      },
      [fadeToTrack],
    );

    useImperativeHandle(
      ref,
      () => ({ transitionTo, transitionBack, switchTo }),
      [transitionTo, transitionBack, switchTo],
    );

    if (!currentTrack) return null;

    return (
      <>
        {showConsent && (
          <div className={styles.consentToast}>
            <p className={styles.consentText}>Play background music?</p>
            <div className={styles.consentActions}>
              <button
                className={styles.consentButton}
                onClick={() => handleConsent(true)}
              >
                Yes
              </button>
              <button
                className={styles.consentButtonSecondary}
                onClick={() => handleConsent(false)}
              >
                No
              </button>
            </div>
          </div>
        )}

        <div className={styles.player}>
          <div className={styles.controlsRow}>
            <button
              className={styles.playButton}
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? "⏸" : "▶"}
            </button>

            <ScrollingTitle text={currentTrack.title} />

            <span className={styles.time}>
              {formatTime(currentTime)} / {formatTime(totalDuration)}
            </span>

            {volumeIsSettable && (
              <div className={styles.volume}>
                <button
                  className={styles.muteButton}
                  onClick={toggleMute}
                  aria-label={trackVolume > 0 ? "Mute" : "Unmute"}
                >
                  <VolumeIcon level={trackVolume} />
                </button>
                <input
                  type="range"
                  className={styles.volumeSlider}
                  min={0}
                  max={1}
                  step={0.01}
                  value={trackVolume}
                  onChange={(e) => setTrackVolume(Number(e.target.value))}
                  aria-label={`Volume for ${currentTrack.title}`}
                  aria-valuetext={`${Math.round(trackVolume * 100)}%`}
                />
              </div>
            )}
          </div>

          <input
            type="range"
            className={styles.progress}
            min={0}
            max={totalDuration || 0}
            step={0.1}
            value={currentTime}
            onChange={handleSeek}
            aria-label="Seek"
          />

          <audio
            ref={audioRef}
            onEnded={handleEnded}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              const track = currentTrackRef.current;
              if (track) {
                recordDuration(
                  partsOf(track)[partIndexRef.current],
                  e.currentTarget.duration,
                );
              }
            }}
            onTimeUpdate={(e) => {
              const track = currentTrackRef.current;
              if (!track) return;
              setCurrentTime(
                Math.max(
                  0,
                  partOffset(track, partIndexRef.current) +
                    e.currentTarget.currentTime,
                ),
              );
            }}
          />
        </div>
      </>
    );
  },
);

AudioPlayer.displayName = "AudioPlayer";

export default AudioPlayer;
