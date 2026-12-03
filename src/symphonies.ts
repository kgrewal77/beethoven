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

export const symphonies: Symphony[] = [
  {
    number: 1,
    numeral: "I",
    key: "C major",
    opus: "Op. 21",
    composed: "1799–1800",
    premiere: "2 April 1800, Vienna",
    blurb:
      "Beethoven's First hews closest of the Nine to the Classical, orderly style of Haydn and Mozart, while its bold dynamics, dissonant opening chord progression, and accelerated 3rd movement Minuet foreshadow his emerging, expressive Romantic style. Note the greater prescence of wind instruments, transitioning from their pastoral supporting role to melodic prominence, possibly influenced by French Revolutionary martial music.",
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
      "Written in 1801–02 as Beethoven confronted his growing deafness, the Second still “smiles,” in Berlioz's phrase, while stretching Classical form further: a slow introduction almost three times the length of the First's, one of his longest slow movements, and a true Scherzo in place of the Minuet. Its finale's 149-bar coda swings abruptly between comic and tragic, the kind of innovation that made the Eroica possible.",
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
      "Once dedicated to Napoleon until Beethoven tore up the title page when he crowned himself Emperor, the Eroica was published “to celebrate the remembrance of a great man” and marked what Beethoven called his “new way.” Its funeral march brought death and commemoration into the symphony for the first time. Listen for the three horns, a first for the symphony, ringing out in the Scherzo's trio.",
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
      "Schumann called it “a slender Greek maiden between two Norse giants”: scored for Beethoven's smallest symphonic orchestra, the Fourth trades the Eroica's struggle for lightness and wit, after an introduction that drifts through B-flat minor and B minor before the home key breaks through. In the finale, a bassoon solo sneaks the theme back into the recapitulation, the so-called “bassoon joke,” ahead of a coda full of comic pauses.",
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
      "Four notes, short, short, short, long, dominate the first movement in what Schindler called “Fate knocks at the door,” and carry the symphony from C minor to C major, with the Scherzo crescendoing into the finale without pause. As the finale breaks through, piccolo, contrabassoon and three trombones enter together, the first time a symphony had combined them.",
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
      "One of only two symphonies Beethoven named himself, the Pastoral, or “Recollections of Country Life,” is “more the expression of feeling than tone painting,” its five movements titled for scenes from the countryside where he sought peace after his Heiligenstadt despair. By the brook, the flute, oboe and clarinets sing as nightingale, quail and cuckoo, and the timpani hold their fire until the storm.",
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
      "Premiered at an 1813 charity concert for soldiers wounded in the Napoleonic Wars, the Seventh opens with the longest introduction of any Beethoven symphony, then is driven by a rhythm that rarely lets up: Wagner called it “the apotheosis of the dance.” Its melancholy Allegretto has been a favourite ever since the premiere, where it was encored.",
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
      "Beethoven thought his Eighth “much better” than the Seventh, though it “did not create a furor” when the two shared a concert in 1814. Compact, with no slow introduction, it plays like a giant scherzo full of wit. Keep an ear out for the finale's half-step “mistakes,” like a C that lurches to C-sharp, and its timpani tuned in octaves.",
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
      "The culmination of Beethoven's career brings voices into the symphony, setting Schiller's “Ode to Joy” as a theme and variations, and swaps the inner movements so the Scherzo comes second. The finale opens with a “Horror Fanfare” and a recitative in the cellos and basses, until the bass soloist cuts in: “O friends, not these tones!”",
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

/** Programme notes source: Eastman School of Music's page for this symphony. */
export const notesSource = (s: Symphony) =>
  `https://www.esm.rochester.edu/beethoven/symphony-no-${s.number}/`;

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
      ? [
          {
            src: s.audio,
            title: symphonyTitle(s),
            numeral: s.numeral,
            artist: recordingArtist(s),
          },
        ]
      : [],
  ),
];
