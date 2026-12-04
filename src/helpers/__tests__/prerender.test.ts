import { describe, expect, it } from "vitest";
import common from "../../content/en/common.json";
import deCommon from "../../content/de/common.json";
import concerts from "../../content/en/concerts.json";
import programme from "../../content/en/programme.json";
import symphonies from "../../content/en/symphonies.json";
import { mergeContent } from "../merge.ts";
import { pageBody } from "../prerender.ts";

const copy = { common, concerts, programme, symphonies };
const en = (page: number) => pageBody(page, "en", common.routes, copy);

describe("pageBody", () => {
  it("gives each page one h1 (the site) and its own heading", () => {
    for (const page of [0, 5, 10, 11]) expect(en(page).match(/<h1/g)).toHaveLength(1);
    expect(en(5)).toContain(">Symphony No. 5</h2>");
    expect(en(10)).toContain(`>${concerts.heading}</h2>`);
    expect(en(11)).toContain(`>${programme.name}</h2>`);
  });

  it("includes the page's text", () => {
    expect(en(3)).toContain(symphonies.items["3"].blurb.slice(0, 40));
    expect(en(11)).toContain(programme.acts[0].note!.slice(0, 40));
    expect(en(10)).toContain("BigDataCloud"); // placeholder filled in
    expect(en(10)).not.toContain("{bigDataCloud}");
  });

  it("links every other page, marking the current one", () => {
    const html = en(5);
    const nav = html.slice(html.indexOf("<nav"));
    expect(nav.match(/<a href=/g)).toHaveLength(11);
    expect(nav).toContain('<span aria-current="page" class="text-gold">Symphony No. 5</span>');
    expect(nav).toContain('href="/symphony/9"');
    expect(nav).toContain('href="/bio"');
  });

  it("links a symphony to its neighbours, but not past the ends", () => {
    expect(en(5)).toContain('href="/symphony/4"');
    expect(en(5)).toContain('href="/symphony/6"');
    expect(en(1)).not.toContain("← ");
    expect(en(9)).not.toContain(" →");
  });

  it("uses the language's own addresses", () => {
    const de = mergeContent(common, deCommon);
    const html = pageBody(5, "de", de.routes, { ...copy, common: de });
    expect(html).toContain('href="/de/sinfonie/6"');
    expect(html).toContain('href="/de/konzerte"');
    expect(html).toContain('href="/de"');
  });

  it("escapes copy", () => {
    const tricky = {
      ...copy,
      symphonies: {
        ...symphonies,
        items: { ...symphonies.items, "1": { ...symphonies.items["1"], blurb: "<img src=x onerror=alert(1)>" } },
      },
    };
    const html = pageBody(1, "en", common.routes, tricky);
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});
