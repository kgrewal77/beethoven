// Where each symphony's recording lives (Internet Archive). Plain data with
// no browser-only imports, so the build can use it too (the no-JavaScript
// fallback in index.html). Everything displayed is copy, in
// content/<lang>/symphonies.json under the same number.

/** A file in an archive.org item; `file` may sit in a folder ("CD 4/01. …"). */
export const archive = (id: string, file: string) =>
  `https://archive.org/download/${id}/${file.split("/").map(encodeURIComponent).join("/")}`;

export const details = (id: string) => `https://archive.org/details/${id}`;

/** Programme notes: Eastman School of Music's page for symphony `n`. */
export const notesUrl = (n: number) =>
  `https://www.esm.rochester.edu/beethoven/symphony-no-${n}/`;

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
// The whole 1963 cycle, one file per movement. Used for 7 and 8, whose
// single-file uploads are movements joined end to end: their headers give
// only the first movement's length, so Firefox can't seek past it.
const CYCLE = "flac-herbert-von-karajan-beethoven-9-symphonies-1963-dfe7e97f";
const cycle = (cd: number, files: string[]) =>
  files.map((f) => archive(CYCLE, `CD ${cd}/${f} (SACD Stereo).mp3`));
export const B9 =
  "30220921-beethoven-symphony-no.-9-in-d-minor-op.-125-herbert-von-karajan";

export type SymphonyMedia = {
  numeral: string;
  audio: string | string[];
  source: string;
  /**
   * Where each movement starts in this recording: "m:ss" (or "h:mm:ss"),
   * counted along the whole track (all parts joined), first one "0:00". Names
   * are copy (symphonies.json items.<n>.movements), one per start.
   */
  movements?: string[];
};

export const media: SymphonyMedia[] = [
  {
    numeral: "I",
    audio: archive(B1, "Beethoven - Symphony no. 1 in C major, Op. 21 (Herbert von Karajan).mp3"),
    source: details(B1),
    movements: ["0:00", "9:35", "15:21", "19:18"],
  },
  {
    numeral: "II",
    audio: archive(B2, "Beethoven - Symphony no. 2 in D major, Op. 36 (Herbert von Karajan).mp3"),
    source: details(B2),
    movements: ["0:00", "10:18", "20:52", "24:46"],
  },
  {
    numeral: "III",
    audio: archive(
      B3,
      "Beethoven - Symphony no. 3 in E-flat major, Op. 55 “Eroica” (Herbert von Karajan).mp3",
    ),
    source: details(B3),
    movements: ["0:00", "14:48", "31:55", "37:41"],
  },
  {
    numeral: "IV",
    audio: archive(B4, "Beethoven - Symphony no. 4 in B-flat major, Op. 60 (Herbert von Karajan).mp3"),
    source: details(B4),
    movements: ["0:00", "9:56", "19:54", "25:38"],
  },
  {
    numeral: "V",
    audio: archive(B5, "Beethoven - Symphony no. 5 in C minor, Op. 67 (Herbert von Karajan).mp3"),
    source: details(B5),
    movements: ["0:00", "7:20", "17:25", "22:19"],
  },
  {
    numeral: "VI",
    // LP transfer split across its two sides.
    audio: [archive(B6, "DG 2535 305•f1.mp3"), archive(B6, "DG 2535 305•f2.mp3")],
    source: details(B6),
    movements: ["0:00", "8:58", "20:31", "23:27", "26:47"],
  },
  {
    numeral: "VII",
    // One part per movement, so each starts where the last part ends.
    audio: cycle(4, [
      "01. Symphony No. 7 in A Major, Op. 92 - 1. Poco sostenuto - Vivace",
      "02. Symphony No. 7 in A Major, Op. 92 - 2. Allegretto",
      "03. Symphony No. 7 in A Major, Op. 92 - 3. Presto - Assai meno presto",
      "04. Symphony No. 7 in A Major, Op. 92 - 4. Allegro con brio",
    ]),
    source: details(CYCLE),
    movements: ["0:00", "11:27", "19:29", "27:18"],
  },
  {
    numeral: "VIII",
    audio: cycle(4, [
      "05. Symphony No. 8 in F Major, Op. 93 - 1. Allegro vivace e con brio",
      "06. Symphony No. 8 in F Major, Op. 93 - 2. Allegretto scherzando",
      "07. Symphony No. 8 in F Major, Op. 93 - 3. Tempo di menuetto",
      "08. Symphony No. 8 in F Major, Op. 93 - 4. Allegro vivace",
    ]),
    source: details(CYCLE),
    movements: ["0:00", "9:22", "13:20", "19:19"],
  },
  {
    numeral: "IX",
    audio: archive(B9, "Beethoven, L. van • Symphony no. 9 in D minor op. 125.mp3"),
    source: details(B9),
    movements: ["0:00", "15:23", "26:26", "42:54"],
  },
];
