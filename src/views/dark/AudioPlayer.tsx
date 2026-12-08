import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import styles from "./AudioPlayer.module.css";
import { numeralArtwork, numeralArtworkNow } from "../../helpers/mediaArtwork.ts";
import { numeralIcon, setFavicon } from "../../helpers/favicon.ts";
import { content, format } from "../../helpers/content.ts";
import { afterLoadIdle } from "../../helpers/idle.ts";
import { movementAt, type Movement } from "../../helpers/movements.ts";
import { PHONE_QUERY } from "../../helpers/breakpoints.ts";
import { useMediaQuery } from "../../hooks/useMediaQuery.ts";

const copy = content.common.player;

export type Track = {
  /** Stable key for saved progress and volume; never shown. */
  id: string;
  /** One file, or several played back to back as a single seamless track. */
  src: string | string[];
  title: string;
  /**
   * Treat this many seconds into the file as the track's 0:00. The clock,
   * seek bar and length all count from here; nothing before it is playable.
   */
  clipStart?: number;
  /** For the phone/OS media controls: who's playing. */
  artist?: string;
  /** For the media controls' artwork: the symphony numeral drawn on ink. */
  numeral?: string;
  /** Marked on the seek bar; the current one joins the title. */
  movements?: Movement[];
};

const partsOf = (track: Track) =>
  Array.isArray(track.src) ? track.src : [track.src];

const clipOf = (track: Track) => track.clipStart ?? 0;

const DEFAULT_VOLUME = 1;
const VOLUMES_KEY = "player:volumes";

// Where each track was left (track time, seconds), keyed by track id, so a
// return visit resumes there.
const PROGRESS_KEY = "player:progress";
const PROGRESS_SAVE_EVERY = 5; // seconds of playback between saves

const loadProgress = (): Record<string, number> => {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}");
    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
};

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

// How long playback may sit waiting for audio (e.g. the Internet Archive is
// down or crawling) before the player gives up and says so.
const LOAD_TIMEOUT_MS = 15_000;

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
   * track (looked up by id), resuming at the timestamp it faded out from.
   * No-ops if that track was never faded away from.
   */
  transitionBack: (id: string, fadeMs: number) => Promise<void>;
  /** Resumes `track` where it was left if previously played, else starts fresh. */
  switchTo: (track: Track, fadeMs: number) => Promise<void>;
  /** Pauses right away, cancelling any fade. Returns whether it was playing. */
  pause: () => boolean;
  /** Resumes playback where it was paused, fading in over fadeMs. */
  resume: (fadeMs?: number) => Promise<void>;
};

type Props = {
  tracks: Track[];
  /** Sound consent shared with light mode: null = not asked yet. */
  consent: boolean | null;
  onConsent: (accepted: boolean) => void;
  /** Owns the phone/OS media controls (false while light mode has them). */
  active: boolean;
  /** Which track follows `endedId` when it plays to its end (default: the next in the list). */
  nextAfter?: (endedId: string) => string | undefined;
  /** A track played to its end and the player moved on to `nextId`. */
  onTrackEnd?: (endedId: string, nextId: string) => void;
};

/**
 * Sets the OS media controls' title/artist/artwork for `track`. Returns
 * whether the artwork was included. Playback state is left to the <audio>
 * play/pause events: mid-swap the element briefly reports paused, and
 * telling the OS "paused" then can make it drop the widget.
 */
const setMediaSession = (track: Track) => {
  if (!("mediaSession" in navigator)) return true;
  const ms = navigator.mediaSession;
  const art = track.numeral ? numeralArtworkNow(track.numeral) : undefined;
  ms.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist ?? content.symphonies.mediaArtist,
    album: content.symphonies.mediaAlbum,
    artwork: art ? [{ src: art, sizes: "512x512", type: "image/png" }] : [],
  });
  return !!art || !track.numeral;
};

const AudioPlayer = forwardRef<AudioPlayerHandle, Props>(
  ({ tracks, consent, onConsent, active, nextAfter, onTrackEnd }, ref) => {
    const audioRef = useRef<HTMLAudioElement>(null);
    const [trackIndex, setTrackIndex] = useState(0);
    const [currentTrack, setCurrentTrack] = useState<Track | undefined>(
      tracks[0],
    );
    const [isPlaying, setIsPlaying] = useState(false);
    // "loading": playback asked for, audio not arriving yet (spinner).
    // "error": the file failed or took too long (message; play retries).
    const [loadState, setLoadState] = useState<"idle" | "loading" | "error">("idle");
    const showConsent = consent === null && tracks.length > 0;
    // Music only ever plays once the visitor has allowed it: "Yes" on the
    // popup, the play button, the OS media controls, or playing the video in
    // light mode. Anything else that starts playback is stopped at once (see
    // onPlay). A ref so it's current inside callbacks and set synchronously
    // before the play() that a click asks for.
    const allowedRef = useRef(consent === true);
    useEffect(() => {
      allowedRef.current = consent === true;
    }, [consent]);
    const allowSound = () => {
      allowedRef.current = true;
      if (consent !== true) onConsent(true);
    };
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

    // Per-track volume (0–1), keyed by track id and remembered across visits.
    // Ref mirror so fades and callbacks always see the latest value.
    const [volumes, setVolumes] = useState(loadVolumes);
    const volumesRef = useRef(volumes);
    const volumeFor = (id: string) =>
      volumesRef.current[id] ?? DEFAULT_VOLUME;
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
      // Tell the OS controls now, before the new track starts playing, and
      // drop the old track's progress (the new length isn't known yet).
      publishMetadata(track);
      if (activeRef.current && "mediaSession" in navigator) {
        try {
          navigator.mediaSession.setPositionState();
        } catch {
          // not supported
        }
      }
    };

    // Whether this player owns the OS media controls (mirror of `active`).
    // Synced before the media effects below, which run after this one.
    const activeRef = useRef(active);
    useEffect(() => {
      activeRef.current = active;
    }, [active]);

    // Pushes `track`'s title/artist/artwork to the phone/OS media controls.
    const publishMetadata = (track: Track) => {
      if (!activeRef.current) return;
      const hasArt = setMediaSession(track);
      // Artwork not drawn yet: publish again once it is, if still current.
      if (!hasArt && track.numeral) {
        numeralArtwork(track.numeral).then((src) => {
          if (src && currentTrackRef.current === track) publishMetadata(track);
        });
      }
    };

    // Snapshot of tracks we've faded away from: id -> { track, time }, so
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

    // Saved positions from earlier visits, and a helper to update them.
    const progressRef = useRef<Record<string, number>>({});
    const lastSavedRef = useRef(0);
    const saveProgress = (id: string, time: number) => {
      progressRef.current = { ...progressRef.current, [id]: Math.max(0, time) };
      lastSavedRef.current = time;
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressRef.current));
      } catch {
        // storage full/blocked: still works for this visit
      }
    };
    const currentPosition = () => {
      const audio = audioRef.current;
      const track = currentTrackRef.current;
      if (!audio || !track) return undefined;
      return { track, time: partOffset(track, partIndexRef.current) + audio.currentTime };
    };

    useEffect(() => {
      const audio = audioRef.current;
      if (audio && tracks[0] && !audio.src) {
        // Every track resumes where it was left on an earlier visit.
        progressRef.current = loadProgress();
        for (const t of tracks) {
          const time = progressRef.current[t.id];
          if (time > 0) departedTracks.current.set(t.id, { track: t, time });
        }
        const start = progressRef.current[tracks[0].id] ?? 0;
        const { part, local } = locate(tracks[0], start);
        partIndexRef.current = part;
        audio.src = partsOf(tracks[0])[part];
        // Applied once metadata loads (includes the clip start).
        audio.currentTime = local;
        audio.volume = volumesRef.current[tracks[0].id] ?? DEFAULT_VOLUME;
        setCurrentTime(start);
      }
      // locate only reads refs.
    }, [tracks]); // eslint-disable-line react-hooks/exhaustive-deps

    // The element starts with preload="none", so no audio downloads while the
    // page loads. Once it's idle, fetch the track's length (for the seek bar
    // and clock). Pressing play first loads it anyway.
    useEffect(
      () =>
        afterLoadIdle(() => {
          const audio = audioRef.current;
          if (!audio?.src) return;
          audio.preload = "metadata";
          if (audio.readyState > 0 || audio.networkState === audio.NETWORK_LOADING) return;
          const position = audio.currentTime; // load() resets it
          audio.load();
          audio.currentTime = position;
        }),
      [],
    );

    // Save the spot when the visitor leaves or hides the page. Goes through
    // a ref so the listener always uses the latest helpers.
    const saveNowRef = useRef(() => {});
    useEffect(() => {
      saveNowRef.current = () => {
        const pos = currentPosition();
        if (pos) saveProgress(pos.track.id, pos.time);
      };
    });
    useEffect(() => {
      const save = () => saveNowRef.current();
      window.addEventListener("pagehide", save);
      const onHidden = () => document.visibilityState === "hidden" && save();
      document.addEventListener("visibilitychange", onHidden);
      return () => {
        window.removeEventListener("pagehide", save);
        document.removeEventListener("visibilitychange", onHidden);
      };
    }, []);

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

    const movement = movementAt(currentTrack?.movements, currentTime);
    const position = { time: formatTime(currentTime), total: formatTime(totalDuration) };

    const trackVolume = currentTrack
      ? (volumes[currentTrack.id] ?? DEFAULT_VOLUME)
      : DEFAULT_VOLUME;

    // Sets the current track's volume, remembers it, and applies it now.
    const setTrackVolume = (v: number) => {
      const track = currentTrackRef.current;
      if (!track) return;
      const value = Math.min(Math.max(v, 0), 1);
      if (value > 0) unmuteTo.current.set(track.id, value);
      volumesRef.current = { ...volumesRef.current, [track.id]: value };
      setVolumes(volumesRef.current);
      try {
        localStorage.setItem(VOLUMES_KEY, JSON.stringify(volumesRef.current));
      } catch {
        // storage full/blocked: still works for this visit
      }
      if (audioRef.current) audioRef.current.volume = value;
    };

    // Narrow phones: no room for the slider in the bar, so the speaker opens
    // a vertical one in a popup (with its own mute button).
    const phone = useMediaQuery(PHONE_QUERY);
    const [volumeOpen, setVolumeOpen] = useState(false);
    const volumeRef = useRef<HTMLDivElement>(null);
    const speakerRef = useRef<HTMLButtonElement>(null);
    const popupOpen = phone && volumeOpen;
    useEffect(() => {
      if (!popupOpen) return;
      const onPointer = (e: PointerEvent) => {
        if (!volumeRef.current?.contains(e.target as Node)) setVolumeOpen(false);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Escape") return;
        setVolumeOpen(false);
        speakerRef.current?.focus();
      };
      document.addEventListener("pointerdown", onPointer);
      document.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("pointerdown", onPointer);
        document.removeEventListener("keydown", onKey);
      };
    }, [popupOpen]);

    const toggleMute = () => {
      const track = currentTrackRef.current;
      if (!track) return;
      setTrackVolume(
        trackVolume > 0 ? 0 : (unmuteTo.current.get(track.id) ?? DEFAULT_VOLUME),
      );
    };

    // After a failure the element won't play its source again on its own:
    // reload it at the same spot, then play.
    const play = () => {
      const audio = audioRef.current;
      if (!audio) return Promise.resolve();
      if (audio.error || loadStateRef.current === "error") {
        const position = audio.currentTime; // load() resets it
        audio.load();
        audio.currentTime = position;
      }
      setLoadState("idle");
      return audio.play().catch(() => {}); // failures land in onError
    };
    const loadStateRef = useRef(loadState);
    useEffect(() => {
      loadStateRef.current = loadState;
    }, [loadState]);

    // Still waiting after the timeout: stop trying and show the error.
    useEffect(() => {
      if (loadState !== "loading") return;
      const timer = setTimeout(() => {
        transitionId.current++; // cancel any fade waiting on this
        audioRef.current?.pause();
        setLoadState("error");
      }, LOAD_TIMEOUT_MS);
      return () => clearTimeout(timer);
    }, [loadState]);

    const handleConsent = (accepted: boolean) => {
      if (accepted) allowSound();
      else onConsent(false);
      if (accepted) {
        play();
        setIsPlaying(true);
      }
    };

    const togglePlay = () => {
      if (isPlaying) {
        audioRef.current?.pause();
      } else {
        // Pressing play is agreeing to sound: the popup goes away.
        allowSound();
        play();
      }
      setIsPlaying(!isPlaying);
    };

    const skip = (direction: 1 | -1, autoplay = isPlaying) =>
      startTrack((trackIndex + direction + tracks.length) % tracks.length, autoplay);

    // Loads tracks[nextIndex] from its beginning.
    const startTrack = (nextIndex: number, autoplay: boolean) => {
      const nextTrack = tracks[nextIndex];
      const audio = audioRef.current;
      setTrackIndex(nextIndex);
      // A ref, written outside render: safe despite the lint heuristic.
      // eslint-disable-next-line react/immutability
      currentTrackRef.current = nextTrack;
      setCurrentTrack(nextTrack);
      if (audio) {
        load(nextTrack, 0);
        audio.volume = volumeFor(nextTrack.id);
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
        // Finished: next visit starts this one from the top.
        saveProgress(track.id, 0);
        departedTracks.current.delete(track.id);
        const chosen = tracks.findIndex((t) => t.id === nextAfter?.(track.id));
        const nextIndex = chosen >= 0 ? chosen : (trackIndex + 1) % tracks.length;
        const next = tracks[nextIndex];
        // The next track plays from its beginning, not where it was left.
        departedTracks.current.delete(next.id);
        saveProgress(next.id, 0);
        startTrack(nextIndex, true);
        onTrackEnd?.(track.id, next.id);
      }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) =>
      seekTo(Number(e.target.value));

    // Jump to a whole-track time (used by the seek bar and the OS controls).
    const seekTo = (value: number) => {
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
        if (!audio || !current) return;

        // Every request cancels the one in flight, so the latest page wins,
        // including a return to the track that's still playing.
        const id = ++transitionId.current;
        const aborted = () => transitionId.current !== id;

        if (current.id === target.id) {
          // Possibly mid fade-out towards another track: fade back up.
          if (!audio.paused) {
            await fadeVolume(audio, audio.volume, () => volumeFor(target.id), fadeMs, aborted);
          }
          return;
        }

        const swapIn = () => {
          const leftAt = partOffset(current, partIndexRef.current) + audio.currentTime;
          departedTracks.current.set(current.id, { track: current, time: leftAt });
          saveProgress(current.id, leftAt);
          currentTrackRef.current = target;
          setCurrentTrack(target);
          const index = tracks.findIndex((t) => t.id === target.id);
          if (index >= 0) setTrackIndex(index);
          load(target, startTime);
        };

        // Paused (or no consent yet): swap silently, never start playback.
        if (audio.paused || !allowedRef.current) {
          swapIn();
          audio.volume = volumeFor(target.id);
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
        await fadeVolume(audio, 0, () => volumeFor(target.id), fadeMs, aborted);
      },
      // load/partOffset/volumeFor only read refs, so a stale copy is fine.
      [tracks], // eslint-disable-line react-hooks/exhaustive-deps
    );

    const transitionTo = useCallback(
      (track: Track, fadeMs: number) => fadeToTrack(track, fadeMs, 0),
      [fadeToTrack],
    );

    const transitionBack = useCallback(
      (id: string, fadeMs: number) => {
        const departed = departedTracks.current.get(id);
        if (!departed) return Promise.resolve();
        return fadeToTrack(departed.track, fadeMs, departed.time);
      },
      [fadeToTrack],
    );

    const switchTo = useCallback(
      (track: Track, fadeMs: number) => {
        const departed = departedTracks.current.get(track.id);
        return fadeToTrack(track, fadeMs, departed?.time ?? 0);
      },
      [fadeToTrack],
    );

    const pause = useCallback(() => {
      const audio = audioRef.current;
      if (!audio || audio.paused) return false;
      transitionId.current++; // stop any fade mid-way
      audio.pause();
      const track = currentTrackRef.current;
      if (track) audio.volume = volumeFor(track.id);
      return true;
      // volumeFor only reads refs.
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const playRef = useRef(play);
    useEffect(() => {
      playRef.current = play;
    });

    const resume = useCallback(async (fadeMs = 0) => {
      const audio = audioRef.current;
      const track = currentTrackRef.current;
      if (!audio || !track || !allowedRef.current) return;
      const id = ++transitionId.current;
      audio.volume = fadeMs > 0 ? 0 : volumeFor(track.id);
      await playRef.current();
      if (fadeMs > 0) {
        await fadeVolume(
          audio,
          0,
          () => volumeFor(track.id),
          fadeMs,
          () => transitionId.current !== id,
        );
      }
      // volumeFor only reads refs.
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useImperativeHandle(
      ref,
      () => ({ transitionTo, transitionBack, switchTo, pause, resume }),
      [transitionTo, transitionBack, switchTo, pause, resume],
    );

    // Phone lock screen / notification and desktop media controls.
    // Handlers go through a ref so they always see the latest state.
    const mediaActions = useRef({
      play: () => {},
      pause: () => {},
      previous: () => {},
      next: () => {},
      seek: (_t: number) => {},
    });
    useEffect(() => {
      mediaActions.current = {
        play: () => {
          allowSound();
          play();
        },
        pause: () => audioRef.current?.pause(),
        previous: () => skip(-1, true),
        next: () => skip(1, true),
        seek: seekTo,
      };
    });

    useEffect(() => {
      if (!active || !("mediaSession" in navigator)) return;
      const ms = navigator.mediaSession;
      const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
        ["play", () => mediaActions.current.play()],
        ["pause", () => mediaActions.current.pause()],
        ["previoustrack", () => mediaActions.current.previous()],
        ["nexttrack", () => mediaActions.current.next()],
        ["seekto", (d) => d.seekTime !== undefined && mediaActions.current.seek(d.seekTime)],
      ];
      for (const [action, handler] of actions) {
        try {
          ms.setActionHandler(action, handler);
        } catch {
          // action not supported by this browser
        }
      }
      return () => {
        for (const [action] of actions) {
          try {
            ms.setActionHandler(action, null);
          } catch {
            // ignore
          }
        }
        ms.metadata = null;
      };
    }, [active]);

    // Tab icon: the current track's numeral.
    useEffect(() => {
      if (active && currentTrack?.numeral) setFavicon(numeralIcon(currentTrack.numeral));
    }, [active, currentTrack]);

    // Title, artist and numeral artwork follow the track: on mode switch and
    // track change (effect), at each load, and again whenever playback
    // starts, since some OS widgets only refresh on a playback change.
    useEffect(() => {
      if (active && currentTrack) publishMetadata(currentTrack);
      // publishMetadata only reads refs.
    }, [active, currentTrack]); // eslint-disable-line react-hooks/exhaustive-deps

    // Warm the artwork for every track so switches can include it at once.
    useEffect(() => {
      tracks.forEach((t) => t.numeral && numeralArtwork(t.numeral));
    }, [tracks]);

    // Keep the OS progress bar and play/pause icon in step.
    useEffect(() => {
      if (!active || !("mediaSession" in navigator)) return;
      const ms = navigator.mediaSession;
      ms.playbackState = isPlaying ? "playing" : "paused";
      if (totalDuration > 0 && "setPositionState" in ms) {
        try {
          ms.setPositionState({
            duration: totalDuration,
            position: Math.min(Math.max(currentTime, 0), totalDuration),
            playbackRate: 1,
          });
        } catch {
          // ignore bad values mid-load
        }
      }
      // currentTime ticks constantly; the OS extrapolates while playing, so
      // only resync on play/pause, track length, or a jump (rounded seconds).
    }, [active, isPlaying, totalDuration, Math.round(currentTime / 5)]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!currentTrack) return null;

    return (
      <>
        {showConsent && (
          <section className={styles.consentToast} aria-label={copy.consentLabel}>
            <p className={styles.consentText}>{copy.consentQuestion}</p>
            <div className={styles.consentActions}>
              <button
                className={styles.consentButton}
                onClick={() => handleConsent(true)}
              >
                {copy.yes}
              </button>
              <button
                className={styles.consentButtonSecondary}
                onClick={() => handleConsent(false)}
              >
                {copy.no}
              </button>
            </div>
          </section>
        )}

        <section className={styles.player} aria-label={copy.label}>
          <div className={styles.controlsRow}>
            <button
              className={styles.playButton}
              onClick={togglePlay}
              aria-label={isPlaying ? copy.pause : copy.play}
              aria-busy={loadState === "loading"}
            >
              {/* Drawn icons: phones render ⏸ as a colour emoji. */}
              {loadState === "loading" ? (
                <svg aria-hidden viewBox="0 0 24 24" width="1em" height="1em" fill="none"
                  className={styles.loadingIcon}>
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
                  <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              ) : (
              <svg aria-hidden viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor">
                {isPlaying ? (
                  <>
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </>
                ) : (
                  <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" />
                )}
              </svg>
              )}
            </button>

            <ScrollingTitle
              text={
                movement
                  ? format(copy.titleWithMovement, { title: currentTrack.title, movement: movement.label })
                  : currentTrack.title
              }
            />

            <span className={styles.time}>
              {formatTime(currentTime)} / {formatTime(totalDuration)}
            </span>

            {volumeIsSettable && (
              <div className={styles.volume} ref={volumeRef}>
                {phone ? (
                  <button
                    ref={speakerRef}
                    className={styles.muteButton}
                    onClick={() => setVolumeOpen((o) => !o)}
                    aria-label={copy.volume}
                    aria-expanded={volumeOpen}
                    aria-controls="player-volume-popup"
                  >
                    <VolumeIcon level={trackVolume} />
                  </button>
                ) : (
                  <button
                    className={styles.muteButton}
                    onClick={toggleMute}
                    aria-label={trackVolume > 0 ? copy.mute : copy.unmute}
                  >
                    <VolumeIcon level={trackVolume} />
                  </button>
                )}
                {popupOpen && (
                  <div id="player-volume-popup" className={styles.volumePopup}>
                    <input
                      type="range"
                      className={styles.volumeSliderVertical}
                      min={0}
                      max={1}
                      step={0.01}
                      value={trackVolume}
                      onChange={(e) => setTrackVolume(Number(e.target.value))}
                      aria-label={format(copy.volumeFor, { title: currentTrack.title })}
                      aria-valuetext={`${Math.round(trackVolume * 100)}%`}
                      aria-orientation="vertical"
                    />
                    <button
                      className={styles.muteButton}
                      onClick={toggleMute}
                      aria-label={trackVolume > 0 ? copy.mute : copy.unmute}
                    >
                      <VolumeIcon level={trackVolume} />
                    </button>
                  </div>
                )}
                {!phone && <input
                  type="range"
                  className={styles.volumeSlider}
                  min={0}
                  max={1}
                  step={0.01}
                  value={trackVolume}
                  onChange={(e) => setTrackVolume(Number(e.target.value))}
                  aria-label={format(copy.volumeFor, { title: currentTrack.title })}
                  aria-valuetext={`${Math.round(trackVolume * 100)}%`}
                />}
              </div>
            )}
          </div>

          {/* Announced to screen readers as it changes. On failure it takes
              the seek bar's place, which has nothing to seek anyway. */}
          <p role="status" className={loadState === "error" ? styles.loadError : styles.srOnly}>
            {loadState === "error" ? copy.loadFailed : loadState === "loading" ? copy.loading : ""}
          </p>

          <div className={styles.progressWrap} hidden={loadState === "error"}>
            <input
              type="range"
              className={styles.progress}
              min={0}
              max={totalDuration || 0}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              aria-label={copy.seek}
              aria-valuetext={
                movement
                  ? format(copy.seekPositionMovement, { ...position, movement: movement.label })
                  : format(copy.seekPosition, position)
              }
            />
            {/* Where each movement after the first begins. */}
            {totalDuration > 0 &&
              currentTrack.movements?.slice(1).map((m) => (
                <span
                  key={m.start}
                  aria-hidden
                  className={styles.movementTick}
                  style={{ left: `${(m.start / totalDuration) * 100}%` }}
                />
              ))}
          </div>

          <audio
            ref={audioRef}
            preload="none"
            onEnded={handleEnded}
            onPlay={(e) => {
              // Started without the visitor allowing sound: stop it.
              if (!allowedRef.current) {
                e.currentTarget.pause();
                return;
              }
              setIsPlaying(true);
              // Nothing buffered to play from yet: show the spinner.
              if (e.currentTarget.readyState < e.currentTarget.HAVE_FUTURE_DATA) setLoadState("loading");
            }}
            onWaiting={() => setLoadState("loading")}
            onError={(e) => {
              // A src was set and failed (not the element starting empty).
              if (e.currentTarget.error) setLoadState("error");
            }}
            onPlaying={() => {
              setLoadState("idle");
              // Playback (re)started, e.g. a new track after a fade, or
              // coming back from light mode: refresh the OS widget.
              const track = currentTrackRef.current;
              if (track) publishMetadata(track);
              if (activeRef.current && "mediaSession" in navigator) {
                // Android only redraws its notification on a state change.
                // Flick paused→playing now that audio really is playing, so
                // the new title shows and the widget stays up.
                const ms = navigator.mediaSession;
                ms.playbackState = "paused";
                ms.playbackState = "playing";
              }
            }}
            onPause={() => {
              setIsPlaying(false);
              setLoadState((s) => (s === "loading" ? "idle" : s));
            }}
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
              const time = Math.max(
                0,
                partOffset(track, partIndexRef.current) + e.currentTarget.currentTime,
              );
              setCurrentTime(time);
              // Remember the spot every few seconds of playback.
              if (!e.currentTarget.paused && Math.abs(time - lastSavedRef.current) >= PROGRESS_SAVE_EVERY) {
                saveProgress(track.id, time);
              }
            }}
          />
        </section>
      </>
    );
  },
);

AudioPlayer.displayName = "AudioPlayer";

export default AudioPlayer;
