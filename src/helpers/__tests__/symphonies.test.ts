import { describe, expect, it } from "vitest";
import { notesSource, odeToJoyTrack, symphonies, symphonyTitle, symphonyTrackId, tracks } from "../symphonies.ts";

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

describe("symphonies", () => {
  it("lists all nine in order with matching numerals", () => {
    expect(symphonies.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(symphonies.map((s) => s.numeral)).toEqual(NUMERALS);
  });

  it("gives every symphony a blurb, recording and notes link", () => {
    for (const s of symphonies) {
      expect(s.blurb.length, symphonyTitle(s)).toBeGreaterThan(80);
      expect(s.audio, symphonyTitle(s)).toBeTruthy();
      expect(s.recording?.source).toMatch(/^https:\/\/archive\.org\/details\//);
      expect(notesSource(s)).toBe(
        `https://www.esm.rochester.edu/beethoven/symphony-no-${s.number}/`,
      );
    }
  });

  it("streams audio only from archive.org downloads", () => {
    for (const s of symphonies) {
      for (const src of [s.audio].flat()) {
        expect(src).toMatch(/^https:\/\/archive\.org\/download\//);
      }
    }
  });

  it("titles nicknamed symphonies with the nickname", () => {
    expect(symphonyTitle(symphonies[2])).toBe("Symphony No. 3 “Eroica”");
    expect(symphonyTitle(symphonies[0])).toBe("Symphony No. 1");
  });
});

describe("tracks", () => {
  it("starts with Ode to Joy, then one track per symphony", () => {
    expect(tracks[0]).toBe(odeToJoyTrack);
    expect(tracks.slice(1).map((t) => t.title)).toEqual(symphonies.map(symphonyTitle));
  });

  it("has unique ids (the player keys progress and volume by id)", () => {
    const ids = tracks.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(["ode-to-joy", ...symphonies.map(symphonyTrackId)]);
  });

  it("keeps multi-part recordings as one track", () => {
    const pastoral = tracks.find((t) => t.id === symphonyTrackId(symphonies[5]))!;
    expect(Array.isArray(pastoral.src) && pastoral.src.length).toBe(2);
  });

  it("plays Ode to Joy from the Ninth's recording, clipped to the finale", () => {
    const ninth = tracks.find((t) => t.id === symphonyTrackId(symphonies[8]))!;
    expect(odeToJoyTrack.src).toBe(ninth.src);
    expect(odeToJoyTrack.clipStart).toBeGreaterThan(0);
    expect(odeToJoyTrack.artist).toBe(ninth.artist);
  });
});
