import { describe, expect, it } from "vitest";
import { fittedWidth, widestLine } from "../lines.ts";

const rect = (left: number, right: number, top: number) => ({
  left, right, top, bottom: top + 20, width: right - left,
});

describe("widestLine", () => {
  it("measures each line across all of its fragments", () => {
    expect(
      widestLine([
        rect(100, 160, 0), rect(165, 240, 0), // line 1: 140 wide
        rect(150, 240, 24), // line 2: 90 wide
      ]),
    ).toBe(140);
  });

  it("keeps fragments on one line despite subpixel differences in their tops", () => {
    expect(widestLine([rect(0, 50, 10.4), rect(55, 120, 10.6)])).toBe(120);
  });

  it("ignores empty fragments", () => {
    expect(widestLine([rect(0, 80, 0), { ...rect(-500, -500, 0), width: 0 }])).toBe(80);
  });

  it("is 0 with nothing to measure", () => {
    expect(widestLine([])).toBe(0);
  });
});

describe("fittedWidth", () => {
  it("shrinks a wrapped box to its widest line", () => {
    expect(fittedWidth(122, 280, 280)).toBe(123);
  });

  it("leaves a box alone when its text already fits on one line", () => {
    // 215.3px of text in a 215.3px box: rounding down would force a wrap.
    expect(fittedWidth(215.3, 215.3, 215.3)).toBeNull();
    expect(fittedWidth(214.6, 215.3, 215.3)).toBeNull();
  });

  it("converts on-screen sizes back to layout px under a scale transform", () => {
    // Card scaled to 90%: 108px on screen is 120px of layout.
    expect(fittedWidth(108, 252, 280)).toBe(121);
  });

  it("does nothing for a box that isn't rendered", () => {
    expect(fittedWidth(0, 280, 280)).toBeNull();
    expect(fittedWidth(100, 0, 0)).toBeNull();
  });
});
