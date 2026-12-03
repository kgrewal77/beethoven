import { describe, expect, it, vi } from "vitest";
import { createReporter, toReport } from "../errorReporting.ts";

describe("toReport", () => {
  it("describes an Error with its name, message and stack", () => {
    const error = new TypeError("x is undefined");
    expect(toReport(error, "error", "/de")).toEqual({
      source: "error",
      message: "TypeError: x is undefined",
      stack: error.stack,
      componentStack: undefined,
      page: "/de",
    });
  });

  it("handles thrown strings, objects and nothing at all", () => {
    expect(toReport("boom", "rejection", "/").message).toBe("boom");
    expect(toReport({ code: 7 }, "rejection", "/").message).toBe('{"code":7}');
    expect(toReport(undefined, "rejection", "/").message).toBe("undefined");
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(toReport(circular, "rejection", "/").message).toBe("[object Object]");
  });

  it("keeps the component stack for render errors", () => {
    expect(toReport(new Error("x"), "render", "/", "\n  at App").componentStack).toBe(
      "\n  at App",
    );
  });
});

describe("createReporter", () => {
  it("sends each distinct error once", () => {
    const send = vi.fn();
    const report = createReporter(send, () => "/");
    report(new Error("a"), "error");
    report(new Error("a"), "error");
    report(new Error("b"), "rejection");
    expect(send.mock.calls.map(([r]) => r.message)).toEqual(["Error: a", "Error: b"]);
  });

  it("stops after the limit, so a loop can't flood the log", () => {
    const send = vi.fn();
    const report = createReporter(send, () => "/", 3);
    for (let i = 0; i < 10; i++) report(new Error(`e${i}`), "error");
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("never throws if sending fails", () => {
    const report = createReporter(() => {
      throw new Error("offline");
    }, () => "/");
    expect(() => report(new Error("a"), "error")).not.toThrow();
  });
});
