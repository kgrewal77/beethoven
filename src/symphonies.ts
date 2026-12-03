import type { Track } from "./AudioPlayer.tsx";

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

const B1 = "beethoven-symphony-no.-1-in-c-major-op.-21-herbert-von-karaja-1961-dvg";
const B2 = "beethoven-symphony-no.-2-in-d-major-op.-36-herbert-von-karajan-dvg";
const B3 = "beethoven-symphony-no.-3-in-e-flat-major-op.-55-eroica-herbert-von-karajan-1962-dvg";
const B4 = "beethoven-symphony-no.-4-in-b-flat-major-op.-60-herbert-von-karajan-1962-dvg";
const B5 = "beethoven-symphony-no.-5-in-c-minor-op.-67-herbert-von-karajan-1962-dvg";
const B6 = "dg-2535-305-beethoven-o-symphonie-n-6-pastorale-herbert-von-karajan";
const B7 = "beethoven-o-symphony-n-7-herbert-von-karajan";
const B8 = "beethoven-o-symphony-n-8-herbert-von-karajan";
const B9 ="30220921-beethoven-symphony-no.-9-in-d-minor-op.-125-herbert-von-karajan";

export const symphonies: Symphony[] = [
  {
    number: 1,
    numeral: "I",
    key: "C major",
    opus: "Op. 21",
    composed: "1799–1800",
    premiere: "2 April 1800, Vienna",
    blurb:
      "A bold debut that opens off-key — on a dissonant chord far from home — announcing a young composer who has mastered Haydn and Mozart and means to push past them.",
    audio: archive(
      B1,
      "Beethoven - Symphony no. 1 in C major, Op. 21 (Herbert von Karajan).mp3",
    ),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1961",
      source: details(B1),
    },
  },
  {
    number: 2,
    numeral: "II",
    key: "D major",
    opus: "Op. 36",
    composed: "1801–1802",
    premiere: "5 April 1803, Vienna",
    blurb:
      "Written the same year as the despairing Heiligenstadt Testament, yet bursting with energy and humour — a defiant answer to his encroaching deafness.",
    audio: archive(
      B2,
      "Beethoven - Symphony no. 2 in D major, Op. 36 (Herbert von Karajan).mp3",
    ),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1962",
      source: details(B2),
    },
  },
  {
    number: 3,
    numeral: "III",
    key: "E-flat major",
    opus: "Op. 55",
    nickname: "Eroica",
    composed: "1803–1804",
    premiere: "7 April 1805, Vienna",
    blurb:
      "Once dedicated to Napoleon until he crowned himself emperor, the Eroica doubled the scale of the symphony and opened the Romantic era.",
    audio: archive(
      B3,
      "Beethoven - Symphony no. 3 in E-flat major, Op. 55 “Eroica” (Herbert von Karajan).mp3",
    ),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1962",
      source: details(B3),
    },
  },
  {
    number: 4,
    numeral: "IV",
    key: "B-flat major",
    opus: "Op. 60",
    composed: "1806",
    premiere: "March 1807, Vienna",
    blurb:
      "Schumann called it “a slender Greek maiden between two Norse giants” — a work of lightness and wit that emerges from a mysterious, shadowed introduction.",
    audio: archive(
      B4,
      "Beethoven - Symphony no. 4 in B-flat major, Op. 60 (Herbert von Karajan).mp3",
    ),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1962",
      source: details(B4),
    },
  },
  {
    number: 5,
    numeral: "V",
    key: "C minor",
    opus: "Op. 67",
    composed: "1804–1808",
    premiere: "22 December 1808, Theater an der Wien",
    blurb:
      "Four notes — short, short, short, long — become an entire journey from struggle in C minor to blazing triumph in C major.",
    audio: archive(
      B5,
      "Beethoven - Symphony no. 5 in C minor, Op. 67 (Herbert von Karajan).mp3",
    ),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1962",
      source: details(B5),
    },
  },
  {
    number: 6,
    numeral: "VI",
    key: "F major",
    opus: "Op. 68",
    nickname: "Pastoral",
    composed: "1802–1808",
    premiere: "22 December 1808, Theater an der Wien",
    blurb:
      "“More the expression of feeling than painting” — brooks, birdsong, a village dance and a thunderstorm, from a composer who found peace in the countryside.",
    // LP transfer split across its two sides.
    audio: [
      archive(B6, "DG 2535 305•f1.mp3"),
      archive(B6, "DG 2535 305•f2.mp3"),
    ],
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      label: "Deutsche Grammophon 2535 305 (LP)",
      source: details(B6),
    },
  },
  {
    number: 7,
    numeral: "VII",
    key: "A major",
    opus: "Op. 92",
    composed: "1811–1812",
    premiere: "8 December 1813, Vienna",
    blurb:
      "Wagner called it “the apotheosis of the dance.” Its haunting Allegretto was encored at the premiere and has rarely left the repertoire since.",
    audio: archive(B7, "Beethoven • Symphony n° 7 (Herbert von Karajan).mp3"),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1963",
      label: "Deutsche Grammophon",
      source: details(B7),
    },
  },
  {
    number: 8,
    numeral: "VIII",
    key: "F major",
    opus: "Op. 93",
    composed: "1812",
    premiere: "27 February 1814, Vienna",
    blurb:
      "Beethoven's “little symphony in F” — compact, playful and full of musical jokes, including a ticking second movement often linked to the metronome.",
    audio: archive(B8, "Beethoven • Symphony n° 8 (Herbert von Karajan).mp3"),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "1963",
      label: "Deutsche Grammophon",
      source: details(B8),
    },
  },
  {
    number: 9,
    numeral: "IX",
    key: "D minor",
    opus: "Op. 125",
    nickname: "Choral",
    composed: "1822–1824",
    premiere: "7 May 1824, Kärntnertortheater, Vienna",
    blurb:
      "The first great symphony to bring in voices, setting Schiller's “Ode to Joy.” Completely deaf by then, Beethoven had to be turned to see the audience's applause.",
    audio: archive(
      B9,
      "Beethoven, L. van • Symphony no. 9 in D minor op. 125.mp3",
    ),
    recording: {
      conductor: "Herbert von Karajan",
      orchestra: "Berliner Philharmoniker",
      year: "℗ 1963",
      soloists: [
        "Gundula Janowitz, soprano",
        "Hilde Rössel-Majdan, contralto",
        "Waldemar Kmentt, tenor",
        "Walter Berry, baritone",
      ],
      chorus: "Wiener Singverein (chorus master Reinhold Schmidt)",
      label: "Deutsche Grammophon",
      source: details(B9),
    },
  },
];

/** Media-controls artist line: "Beethoven · conductor, orchestra". */
const recordingArtist = (s: Symphony) =>
  s.recording
    ? `Beethoven · ${s.recording.conductor}, ${s.recording.orchestra}`
    : "Ludwig van Beethoven";

export const symphonyTitle = (s: Symphony) =>
  `Symphony No. ${s.number}${s.nickname ? ` “${s.nickname}”` : ""}`;

// "Ode to Joy": the same Karajan No. 9 file as Symphony IX, but its own track
// (different title), so it keeps its own position. Used by the intro and the
// concert finder, which share it — and so share its timestamp.
export const odeToJoyTrack: Track = {
  src: archive(B9, "Beethoven, L. van • Symphony no. 9 in D minor op. 125.mp3"),
  title: "Symphony No. 9 Movement 4 “Ode to Joy”",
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
      ? [{ src: s.audio, title: symphonyTitle(s), numeral: s.numeral, artist: recordingArtist(s) }]
      : [],
  ),
];
