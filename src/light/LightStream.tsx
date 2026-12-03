import { useEffect, useRef, useState } from "react";
import { emojiIcon, setFavicon } from "../favicon.ts";
import Chat from "./Chat.tsx";
import styles from "./LightStream.module.css";
import { loadYouTubeApi } from "./youtubeApi.ts";

const VIDEO_ID = "x4AR7BuYwgQ";
const VIDEO_URL = `https://www.youtube.com/watch?v=${VIDEO_ID}`;
const CHANNEL_NAME = "Lo-Fi Planet";
const CHANNEL_URL = "https://www.youtube.com/@lfplnt";
const THUMBNAIL_URL = `https://i.ytimg.com/vi/${VIDEO_ID}/hqdefault.jpg`;
const SKIP_SECONDS = 30;

// Shown as video-style tags under the bio.
const SKILLS = [
  "React",
  "TypeScript",
  "Redux",
  "Node.js",
  "GraphQL",
  "Python",
  "SQL",
  "AWS",
  "Docker",
  "CI/CD",
  "Playwright",
  "A11y",
  "Micro Frontends",
  "Claude & AI tooling",
  "Mentoring",
  "Hiring",
] as const;
const GITHUB_URL = "https://github.com/kgrewal77";
const LINKEDIN_URL = "https://linkedin.com/in/kabir-grewal-9b8b8a10a";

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
const LightStream = ({ autoplay, onPlay }: Props) => {
  // Fixed at mount: changing src would reload the video.
  const [src] = useState(() => embedSrc(autoplay, loadPosition()));
  const iframeRef = useRef<HTMLIFrameElement>(null);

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
        title: "Lofi Beethoven",
        artist: CHANNEL_NAME,
        album: "Light mode stream",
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
        <h1 className="font-serif text-xl tracking-wide text-black">Beethoven</h1>
      </header>
      <Chat />
      <main className={styles.stage}>
        <div className={`${styles.pixel} ${styles.video}`}>
          <iframe
            ref={iframeRef}
            src={src}
            title="Lofi Beethoven stream"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
        <div className={`${styles.pixel} ${styles.info}`}>
          <div>
            <span className={styles.live}>Live</span>
            <span className={styles.title}>Lofi Beethoven</span>
            <span className={styles.tag}>study</span>
            <p className={styles.credit}>
              Video by{" "}
              <a href={VIDEO_URL} target="_blank" rel="noopener noreferrer">
                {CHANNEL_NAME}
              </a>{" "}
              on YouTube. All credit to the original creator.
            </p>
          </div>
          <a
            className={styles.channel}
            href={CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit channel ↗
          </a>
          {/* Phones only: the bio panel doesn't fit beside chat, so swap to it. */}
          <button
            ref={toBioRef}
            className={styles.bioToggle}
            onClick={() => swapBio(true)}
          >
            About me
          </button>
        </div>
        <section
          className={`${styles.pixel} ${styles.about}`}
          aria-label="About the streamer"
        >
          <button
            ref={toStreamRef}
            className={`${styles.bioToggle} ${styles.backToStream}`}
            onClick={() => swapBio(false)}
          >
            ← Back to chat
          </button>
          <div className={styles.aboutHead}>
            <div>
              <h2>About Kabir Grewal</h2>
              <p className={styles.role}>
                Senior Software Engineer · Team Lead · Denver, CO
              </p>
            </div>
            <div className={styles.socials}>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer">
                GitHub ↗
              </a>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">
                LinkedIn ↗
              </a>
            </div>
          </div>
          <p>
            Hey chat 👋 8+ years shipping production systems. These days I lead
            a team on a healthcare search and enrollment platform, steering a
            major project launch: micro frontends, CI/CD, accessibility,
            mentoring, arguing with Claude. Open to remote or relocation.
          </p>
          <ul className={styles.skillTags} aria-label="Skills">
            {SKILLS.map((skill) => (
              <li key={skill}>{skill}</li>
            ))}
          </ul>
          <dl className={styles.panels}>
            <div>
              <dt>Now Streaming</dt>
              <dd>Sr. SWE / Team Lead @ CVS Aetna · 2021 – now</dd>
            </div>
            <div>
              <dt>Past Stream</dt>
              <dd>Senior Analyst @ Deloitte · 2019 – 21</dd>
            </div>
            <div>
              <dt>Past Stream</dt>
              <dd>Co-ops @ Bank of America, CGI, Bonfire, Viryl · 2014 – 19</dd>
            </div>
            <div>
              <dt>Origin</dt>
              <dd>
                Computer Science (minor Political Science), Waterloo, 2019
              </dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
};

export default LightStream;
