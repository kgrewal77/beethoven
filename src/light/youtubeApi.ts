// Minimal loader + types for the YouTube IFrame Player API: hears when the
// visitor presses play, and drives the video from the OS media controls.

export type YTPlayerEvent = { data: number };

export type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
};

type YTNamespace = {
  Player: new (
    el: HTMLIFrameElement,
    opts: { events: { onStateChange: (e: YTPlayerEvent) => void } },
  ) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number };
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YTNamespace> | undefined;

export const loadYouTubeApi = () =>
  (api ??= new Promise((resolve) => {
    if (window.YT?.Player) return resolve(window.YT);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    document.head.append(script);
  }));
