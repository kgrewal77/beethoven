import { describe, expect, it } from "vitest";
import common from "../../content/en/common.json";
import deCommon from "../../content/de/common.json";
import { CONCERTS_PAGE, PAGE_COUNT, PLAYBILL_PAGE, symphonyPage } from "../pages.ts";
import { pageFor, pathFor, ROUTE_PAGE_COUNT } from "../routes.ts";

const en = common.routes;
const de = deCommon.routes;

describe("routes", () => {
  it("number pages the same way as the app", () => {
    expect(ROUTE_PAGE_COUNT).toBe(PAGE_COUNT);
    expect(pathFor(symphonyPage(4), "en", en)).toBe("/symphony/5");
    expect(pathFor(CONCERTS_PAGE, "en", en)).toBe("/concerts");
    expect(pathFor(PLAYBILL_PAGE, "en", en)).toBe("/bio");
  });

  it("uses the language's own words under its prefix", () => {
    expect(pathFor(0, "de", de)).toBe("/de");
    expect(pathFor(5, "de", de)).toBe("/de/sinfonie/5");
    expect(pathFor(CONCERTS_PAGE, "de", de)).toBe("/de/konzerte");
    expect(pathFor(PLAYBILL_PAGE, "de", de)).toBe("/de/vita");
  });

  it("finds the page for every address it makes", () => {
    for (const [lang, slugs] of [["en", en], ["de", de]] as const) {
      for (let page = 0; page < PAGE_COUNT; page++) {
        expect(pageFor(pathFor(page, lang, slugs), lang, slugs)).toBe(page);
      }
    }
  });

  it("tolerates trailing slashes and capitals", () => {
    expect(pageFor("/Symphony/3/", "en", en)).toBe(3);
    expect(pageFor("/de/", "de", de)).toBe(0);
    expect(pageFor("/DE/Konzerte", "de", de)).toBe(CONCERTS_PAGE);
  });

  it("rejects addresses that aren't pages", () => {
    expect(pageFor("/symphony/0", "en", en)).toBeUndefined();
    expect(pageFor("/symphony/10", "en", en)).toBeUndefined();
    expect(pageFor("/symphony/five", "en", en)).toBeUndefined();
    expect(pageFor("/sinfonie/5", "en", en)).toBeUndefined(); // German word, English page
    expect(pageFor("/symphony/5", "de", de)).toBeUndefined(); // no /de prefix
    expect(pageFor("/elsewhere", "en", en)).toBeUndefined();
  });
});
