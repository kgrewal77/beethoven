import type { Track } from "../views/dark/AudioPlayer.tsx";
import { content, format } from "./content.ts";
import { archive, B9, media, notesUrl } from "./media.ts";
import { buildMovements, parseTimestamp } from "./movements.ts";

export type Symphony = {
  number: number;
  numeral: string;
  key: string;
  opus: string;
  nickname?: string;
  composed: string;
  premiere: string;
  blurb: string;
  /**
   * Direct media file URL(s) (archive.org "download/..."). Several = parts
   * played back to back (e.g. LP sides). Omit to skip audio sync.
   */
  audio?: string | string[];
  /** Credits for the recording in `audio`, as listed on its archive.org item. */
  recording?: Recording;
  /** Movement names, in order (copy). Their start times are in media.ts. */
  movements?: string[];
};

export type Recording = {
  conductor: string;
  orchestra: string;
  /** Recording year, or ℗ year when that's all the source gives. */
  year?: string;
  soloists?: string[];
  chorus?: string;
  label?: string;
  source: string; // archive.org details page
};

const copy = content.symphonies;
type Item = Omit<Symphony, "number" | "numeral" | "audio" | "recording"> & {
  recording: Omit<Recording, "source">;
};

export const symphonies: Symphony[] = media.map((m, i) => {
  const number = i + 1;
  const { recording, ...item } = copy.items[String(number) as keyof typeof copy.items] as Item;
  return {
    number,
    numeral: m.numeral,
    ...item,
    audio: m.audio,
    recording: { ...recording, source: m.source },
  };
});

/** Media-controls artist line: "Beethoven · conductor, orchestra". */
const recordingArtist = (s: Symphony) =>
  s.recording
    ? format(copy.mediaArtistRecording, {
        conductor: s.recording.conductor,
        orchestra: s.recording.orchestra,
      })
    : copy.mediaArtist;

/** Programme notes source: Eastman School of Music's page for this symphony. */
export const notesSource = (s: Symphony) => notesUrl(s.number);

/** Player track id for a symphony; stable across languages. */
export const symphonyTrackId = (s: Symphony) => `symphony-${s.number}`;

export const symphonyTitle = (s: Symphony) =>
  s.nickname
    ? format(copy.titleWithNickname, { number: s.number, nickname: s.nickname })
    : format(copy.title, { number: s.number });

// Where No. 9's finale (the fourth movement) starts in the file.
const finaleStart = parseTimestamp(media[8].movements?.[3] ?? "0:00");

// "Ode to Joy": the same Karajan No. 9 file as Symphony IX, but its own track
// (different title), so it keeps its own position. Used by the intro and the
// concert finder, which share it — and so share its timestamp.
export const odeToJoyTrack: Track = {
  id: "ode-to-joy",
  src: archive(B9, "Beethoven, L. van • Symphony no. 9 in D minor op. 125.mp3"),
  // As Symphony IX's track shows it during the finale.
  title: format(content.common.player.titleWithMovement, {
    title: symphonyTitle(symphonies[8]),
    movement: format(copy.movement, { numeral: "IV", name: symphonies[8].movements?.[3] ?? "" }),
  }),
  // The finale only: its start plays as 0:00; length runs to the end.
  clipStart: finaleStart,
  numeral: "IX",
  artist: recordingArtist(symphonies[8]), // same recording as Symphony IX
};

/**
 * Player tracks: "Ode to Joy" first (the intro, so it loads on arrival), then each
 * symphony with audio, titled to match its section. Multi-part audio stays
 * one track; the player joins the parts seamlessly.
 */
export const tracks: Track[] = [
  odeToJoyTrack,
  ...symphonies.flatMap((s) =>
    s.audio
      ? [
          {
            id: symphonyTrackId(s),
            src: s.audio,
            title: symphonyTitle(s),
            numeral: s.numeral,
            artist: recordingArtist(s),
            movements: buildMovements(media[s.number - 1].movements, s.movements, (numeral, name) =>
              format(copy.movement, { numeral, name }),
            ),
          },
        ]
      : [],
  ),
];
