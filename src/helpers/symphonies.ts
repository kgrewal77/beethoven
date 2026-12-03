import type { Track } from "../views/dark/AudioPlayer.tsx";
import { content, format } from "./content.ts";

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

const archive = (id: string, file: string) =>
  `https://archive.org/download/${id}/${encodeURIComponent(file)}`;

const details = (id: string) => `https://archive.org/details/${id}`;

const B1 =
  "beethoven-symphony-no.-1-in-c-major-op.-21-herbert-von-karaja-1961-dvg";
const B2 = "beethoven-symphony-no.-2-in-d-major-op.-36-herbert-von-karajan-dvg";
const B3 =
  "beethoven-symphony-no.-3-in-e-flat-major-op.-55-eroica-herbert-von-karajan-1962-dvg";
const B4 =
  "beethoven-symphony-no.-4-in-b-flat-major-op.-60-herbert-von-karajan-1962-dvg";
const B5 =
  "beethoven-symphony-no.-5-in-c-minor-op.-67-herbert-von-karajan-1962-dvg";
const B6 =
  "dg-2535-305-beethoven-o-symphonie-n-6-pastorale-herbert-von-karajan";
const B7 = "beethoven-o-symphony-n-7-herbert-von-karajan";
const B8 = "beethoven-o-symphony-n-8-herbert-von-karajan";
const B9 =
  "30220921-beethoven-symphony-no.-9-in-d-minor-op.-125-herbert-von-karajan";

// Media for each symphony. Everything displayed (key, dates, blurb, credits)
// is copy, in content/<lang>/symphonies.json under the same number.
const media: { numeral: string; audio: string | string[]; source: string }[] = [
  {
    numeral: "I",
    audio: archive(B1, "Beethoven - Symphony no. 1 in C major, Op. 21 (Herbert von Karajan).mp3"),
    source: details(B1),
  },
  {
    numeral: "II",
    audio: archive(B2, "Beethoven - Symphony no. 2 in D major, Op. 36 (Herbert von Karajan).mp3"),
    source: details(B2),
  },
  {
    numeral: "III",
    audio: archive(
      B3,
      "Beethoven - Symphony no. 3 in E-flat major, Op. 55 “Eroica” (Herbert von Karajan).mp3",
    ),
    source: details(B3),
  },
  {
    numeral: "IV",
    audio: archive(B4, "Beethoven - Symphony no. 4 in B-flat major, Op. 60 (Herbert von Karajan).mp3"),
    source: details(B4),
  },
  {
    numeral: "V",
    audio: archive(B5, "Beethoven - Symphony no. 5 in C minor, Op. 67 (Herbert von Karajan).mp3"),
    source: details(B5),
  },
  {
    numeral: "VI",
    // LP transfer split across its two sides.
    audio: [archive(B6, "DG 2535 305•f1.mp3"), archive(B6, "DG 2535 305•f2.mp3")],
    source: details(B6),
  },
  {
    numeral: "VII",
    audio: archive(B7, "Beethoven • Symphony n° 7 (Herbert von Karajan).mp3"),
    source: details(B7),
  },
  {
    numeral: "VIII",
    audio: archive(B8, "Beethoven • Symphony n° 8 (Herbert von Karajan).mp3"),
    source: details(B8),
  },
  {
    numeral: "IX",
    audio: archive(B9, "Beethoven, L. van • Symphony no. 9 in D minor op. 125.mp3"),
    source: details(B9),
  },
];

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
export const notesSource = (s: Symphony) =>
  `https://www.esm.rochester.edu/beethoven/symphony-no-${s.number}/`;

/** Player track id for a symphony; stable across languages. */
export const symphonyTrackId = (s: Symphony) => `symphony-${s.number}`;

export const symphonyTitle = (s: Symphony) =>
  s.nickname
    ? format(copy.titleWithNickname, { number: s.number, nickname: s.nickname })
    : format(copy.title, { number: s.number });

// "Ode to Joy": the same Karajan No. 9 file as Symphony IX, but its own track
// (different title), so it keeps its own position. Used by the intro and the
// concert finder, which share it — and so share its timestamp.
export const odeToJoyTrack: Track = {
  id: "ode-to-joy",
  src: archive(B9, "Beethoven, L. van • Symphony no. 9 in D minor op. 125.mp3"),
  title: copy.odeToJoy,
  clipStart: 46 * 60, // file 46:00 plays as 0:00; length runs from here to the end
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
          },
        ]
      : [],
  ),
];
