import { useEffect, useRef, useState, type CSSProperties } from "react";
import { GITHUB_URL, LINKEDIN_URL } from "../../helpers/site.ts";
import { emojiIcon, setFavicon } from "../../helpers/favicon.ts";
import Chat from "./Chat.tsx";
import styles from "./LightStream.module.css";
import { loadYouTubeApi } from "../../helpers/youtubeApi.ts";
import { content, formatParts } from "../../helpers/content.ts";

const copy = content.stream;

const VIDEO_ID = "x4AR7BuYwgQ";
const VIDEO_URL = `https://www.youtube.com/watch?v=${VIDEO_ID}`;
const CHANNEL_NAME = "Lo-Fi Planet";
const CHANNEL_URL = "https://www.youtube.com/@lfplnt";
const THUMBNAIL_URL = `https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`;
const SKIP_SECONDS = 30;


/**
 * Autoplays (with sound) only once the visitor has agreed to sound: the music
 * popup's Yes, or pressing play on either player. Otherwise it waits for play.
 */
const embedSrc = (autoplay: boolean, start: number) => {
  const params = new URLSearchParams({
    autoplay: autoplay ? "1" : "0",
    ...(start > 0 && { start: String(Math.floor(start)) }), // resume point
    loop: "1",
    playlist: VIDEO_ID, // loop only works with a playlist of the same video
    controls: "1",
    rel: "0",
    enablejsapi: "1", // lets us hear when play is pressed
    origin: location.origin,
  });
  // Privacy-enhanced embed: no YouTube cookies until the visitor presses play.
  return `https://www.youtube-nocookie.com/embed/${VIDEO_ID}?${params}`;
};

// Where the video was left, so switching modes (or a return visit) resumes it.
const POSITION_KEY = "stream:position";
const POSITION_SAVE_MS = 5000;

const loadPosition = () => {
  try {
    const t = Number(localStorage.getItem(POSITION_KEY));
    return Number.isFinite(t) && t > 0 ? t : 0;
  } catch {
    return 0;
  }
};

const savePosition = (t: number) => {
  try {
    localStorage.setItem(POSITION_KEY, String(Math.floor(t)));
  } catch {
    // storage blocked: resumes from the start instead
  }
};

type Props = {
  /** Agreed to sound already: start playing straight away. */
  autoplay: boolean;
  /** The video started playing (the visitor pressed play = consent). */
  onPlay: () => void;
};

/** Light mode: one-screen pixel "live stream" — chat left, video and credits right. */
// Pixel badges for the bio tiles, in the same order as the copy's panels:
// a letter on each company's brand colour. Decorative: the text names them.
type Badge = { letter: string; bg: string; fg: string; dot?: string };
const PANEL_BADGES: Badge[][] = [
  [{ letter: "C", bg: "#cc0000", fg: "#ffffff" }], // CVS Aetna
  [{ letter: "D", bg: "#000000", fg: "#ffffff", dot: "#86bc25" }], // Deloitte
  [
    { letter: "B", bg: "#012169", fg: "#ffffff" }, // Bank of America
    { letter: "C", bg: "#e31937", fg: "#ffffff" }, // CGI
    { letter: "B", bg: "#f26722", fg: "#ffffff" }, // Bonfire
    { letter: "V", bg: "#5b2a86", fg: "#ffffff" }, // Viryl Technologies
  ],
  [{ letter: "W", bg: "#ffd54f", fg: "#000000" }], // University of Waterloo
];

const PixelBadges = ({ badges }: { badges: Badge[] }) => (
  <span aria-hidden className={`${styles.badges} ${badges.length > 1 ? styles.badgeGrid : ""}`}>
    {badges.map((b, i) => (
      <span
        key={i}
        className={styles.badge}
        style={{ "--badge-bg": b.bg, "--badge-fg": b.fg } as CSSProperties}
      >
        {b.letter}
        {b.dot && <span className={styles.badgeDot} style={{ background: b.dot }} />}
      </span>
    ))}
  </span>
);

const LightStream = ({ autoplay, onPlay }: Props) => {
  // Fixed at mount: changing src would reload the video.
  const [src] = useState(() => embedSrc(autoplay, loadPosition()));
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Until YouTube's player has loaded in the frame, show our own spinner
  // over the empty box.
  const [videoLoaded, setVideoLoaded] = useState(false);

  // Phones: swap the credit + chat for the bio panel, and back.
  const [showBio, setShowBio] = useState(false);
  const toBioRef = useRef<HTMLButtonElement>(null);
  const toStreamRef = useRef<HTMLButtonElement>(null);
  const swapBio = (show: boolean) => {
    setShowBio(show);
    // Keep keyboard focus on the matching button once it's visible.
    requestAnimationFrame(() =>
      (show ? toStreamRef : toBioRef).current?.focus(),
    );
  };
  const onPlayRef = useRef(onPlay);
  useEffect(() => {
    onPlayRef.current = onPlay;
  }, [onPlay]);

  // Tab icon: a microphone for the lofi stream (dark mode resets it).
  useEffect(() => setFavicon(emojiIcon("🎤")), []);

  useEffect(() => {
    let cancelled = false;
    let stopSaving = () => {};
    const ms = "mediaSession" in navigator ? navigator.mediaSession : undefined;
    const actions: MediaSessionAction[] = [
      "play",
      "pause",
      "seekbackward",
      "seekforward",
      "seekto",
      "previoustrack",
      "nexttrack",
    ];
    const setAction = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        ms?.setActionHandler(action, handler);
      } catch {
        // action not supported by this browser
      }
    };

    loadYouTubeApi().then((YT) => {
      if (cancelled || !iframeRef.current) return;
      const player = new YT.Player(iframeRef.current, {
        events: {
          onStateChange: (e) => {
            if (cancelled) return;
            if (e.data === YT.PlayerState.PLAYING) onPlayRef.current();
            if (
              ms &&
              (e.data === YT.PlayerState.PLAYING ||
                e.data === YT.PlayerState.PAUSED)
            ) {
              ms.playbackState =
                e.data === YT.PlayerState.PLAYING ? "playing" : "paused";
              syncPosition();
            }
          },
        },
      });

      // Remember the spot every few seconds, when the page is hidden, and on
      // switching back to dark mode (the API caches the last reported time,
      // so it still reads after the iframe is gone).
      const save = () => {
        const t =
          typeof player.getCurrentTime === "function"
            ? player.getCurrentTime()
            : 0;
        if (t > 0) savePosition(t);
      };
      const timer = setInterval(save, POSITION_SAVE_MS);
      window.addEventListener("pagehide", save);
      stopSaving = () => {
        save();
        clearInterval(timer);
        window.removeEventListener("pagehide", save);
      };

      if (!ms) return;

      const syncPosition = () => {
        const duration = player.getDuration?.() ?? 0;
        if (!(duration > 0)) return;
        try {
          ms.setPositionState({
            duration,
            position: Math.min(player.getCurrentTime(), duration),
            playbackRate: 1,
          });
        } catch {
          // ignore bad values mid-load
        }
      };
      const seekBy = (delta: number) => {
        player.seekTo(Math.max(0, player.getCurrentTime() + delta), true);
        syncPosition();
      };

      // Best effort: browsers usually show the controls of the frame that's
      // actually playing (YouTube's), in which case these go unused.
      ms.metadata = new MediaMetadata({
        title: copy.mediaTitle,
        artist: CHANNEL_NAME,
        album: copy.mediaAlbum,
        artwork: [{ src: THUMBNAIL_URL, sizes: "480x360", type: "image/jpeg" }],
      });
      setAction("play", () => player.playVideo());
      setAction("pause", () => player.pauseVideo());
      setAction("seekbackward", (d) => seekBy(-(d.seekOffset ?? SKIP_SECONDS)));
      setAction("seekforward", (d) => seekBy(d.seekOffset ?? SKIP_SECONDS));
      setAction("seekto", (d) => {
        if (d.seekTime === undefined) return;
        player.seekTo(d.seekTime, true);
        syncPosition();
      });
      // A single looping video: no previous/next.
      setAction("previoustrack", null);
      setAction("nexttrack", null);
    });

    // No player.destroy(): it would remove the iframe React owns.
    return () => {
      cancelled = true;
      stopSaving();
      for (const action of actions) setAction(action, null);
      if (ms) ms.metadata = null;
    };
  }, []);

  return (
    <div className={styles.app} data-bio={showBio || undefined}>
      {/* Same site title as dark mode (top left), in black */}
      <header className="fixed top-0 left-0 z-50 px-6 py-5 md:px-16">
        <h1 className="font-serif text-xl tracking-wide text-black">
          {content.common.siteTitle}
        </h1>
      </header>
      <Chat />
      <main className={styles.stage}>
        <div className={`${styles.pixel} ${styles.video}`}>
          <iframe
            ref={iframeRef}
            src={src}
            title={copy.videoTitle}
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            onLoad={() => setVideoLoaded(true)}
          />
          {!videoLoaded && (
            <div role="status" className={styles.videoLoading}>
              <span aria-hidden className={styles.loadingDots}>
                <span />
                <span />
                <span />
              </span>
              <span className="sr-only">{copy.videoLoading}</span>
            </div>
          )}
        </div>
        <div className={`${styles.pixel} ${styles.info}`}>
          <div>
            <span className={styles.live}>{copy.live}</span>
            <span className={styles.title}>{copy.title}</span>
            <span className={styles.tag}>{copy.tag}</span>
            <p className={styles.credit}>
              {formatParts(copy.credit, {
                channel: (
                  <a key="channel" href={VIDEO_URL} target="_blank" rel="noopener noreferrer">
                    {CHANNEL_NAME}
                  </a>
                ),
              })}
            </p>
          </div>
          <a
            className={styles.channel}
            href={CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.visitChannel}
          </a>
          {/* Phones only: the bio panel doesn't fit beside chat, so swap to it. */}
          <button
            ref={toBioRef}
            className={styles.bioToggle}
            onClick={() => swapBio(true)}
          >
            {copy.aboutMe}
          </button>
        </div>
        <section
          className={`${styles.pixel} ${styles.about}`}
          aria-label={copy.aboutLabel}
        >
          <button
            ref={toStreamRef}
            className={`${styles.bioToggle} ${styles.backToStream}`}
            onClick={() => swapBio(false)}
          >
            {copy.backToChat}
          </button>
          <div className={styles.aboutHead}>
            <div>
              <h2>{copy.aboutHeading}</h2>
              <p className={styles.role}>
                {copy.role}
              </p>
            </div>
            <div className={styles.socials}>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                {copy.github}
              </a>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">
                {copy.linkedin}
              </a>
            </div>
          </div>
          <p>{copy.about}</p>
          <ul className={styles.skillTags} aria-label={copy.skillsLabel}>
            {copy.skills.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
          <dl className={styles.panels}>
            {copy.panels.map((p, i) => (
              <div key={p.text}>
                <dt>
                  {PANEL_BADGES[i] && <PixelBadges badges={PANEL_BADGES[i]} />}
                  {p.label}
                </dt>
                <dd>{p.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </div>
  );
};

export default LightStream;
