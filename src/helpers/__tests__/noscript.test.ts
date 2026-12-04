import { describe, expect, it } from "vitest";
import common from "../../content/en/common.json";
import symphonies from "../../content/en/symphonies.json";
import { media, notesUrl } from "../media.ts";
import { noscriptBody } from "../noscript.ts";

const html = noscriptBody({ common, symphonies });

describe("noscriptBody", () => {
  it("lists all nine symphonies, titled like the app", () => {
    expect(html.match(/<h3>/g)).toHaveLength(9);
    expect(html).toContain("<h3>Symphony No. 1</h3>");
    expect(html).toContain("<h3>Symphony No. 3 “Eroica”</h3>");
  });

  it("gives every recording a player that downloads nothing until played", () => {
    const sources = media.flatMap((m) => (Array.isArray(m.audio) ? m.audio : [m.audio]));
    const players = html.match(/<audio [^>]*>/g) ?? [];
    expect(players).toHaveLength(sources.length);
    for (const player of players) expect(player).toContain('preload="none"');
    for (const src of sources) expect(html).toContain(`src="${src}"`);
  });

  it("labels the parts of multi-part recordings", () => {
    expect(html).toContain("<p>Part 1</p>");
    expect(html).toContain("<p>Part 2</p>");
  });

  it("links each recording's source and programme notes", () => {
    for (const [i, m] of media.entries()) {
      expect(html).toContain(`href="${m.source}"`);
      expect(html).toContain(`href="${notesUrl(i + 1)}"`);
    }
  });

  it("escapes copy so it can't break the page", () => {
    const tricky = {
      ...symphonies,
      items: { ...symphonies.items, "1": { ...symphonies.items["1"], blurb: '<script>alert("x")</script>' } },
    };
    const out = noscriptBody({ common, symphonies: tricky });
    expect(out).not.toContain("<script>");
    expect(out).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  });
});
