import type Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { searchConcerts, type FoundConcert } from "../concertSearch.ts";

const TODAY = "2026-12-03";

const concert = (over: Partial<FoundConcert> = {}): FoundConcert => ({
  title: "Beethoven Birthday Bash",
  date: "2026-12-12",
  time: "14:00",
  venue: "King Library",
  city: "San Jose",
  performers: "The Lee Trio",
  program: ["Piano Trio Op. 97"],
  free: false,
  price: null,
  community: true,
  url: "https://example.org/event",
  ...over,
});

type Block = Record<string, unknown>;
const response = (content: Block[], stop_reason = "tool_use") => ({ content, stop_reason });
const report = (concerts: FoundConcert[]) =>
  response([{ type: "tool_use", id: "t1", name: "report_concerts", input: { concerts } }]);

const fakeClient = (...responses: ReturnType<typeof response>[]) => {
  const create = vi.fn();
  for (const r of responses) create.mockResolvedValueOnce(r);
  return { client: { messages: { create } } as unknown as Anthropic, create };
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
});
afterEach(() => vi.useRealTimers());

describe("searchConcerts", () => {
  it("returns reported concerts, dropping past, undated and unlinked ones", async () => {
    const good = concert();
    const { client } = fakeClient(
      report([
        good,
        concert({ date: "2026-12-01" }), // past
        concert({ date: "next Friday" }), // not YYYY-MM-DD
        concert({ url: "example.org/no-scheme" }),
        concert({ date: TODAY, title: "Today counts" }),
      ]),
    );
    const found = await searchConcerts(client, { city: "San Jose" });
    expect(found.map((c) => c.title)).toEqual([good.title, "Today counts"]);
  });

  it("marks an event free when its price says so", async () => {
    const { client } = fakeClient(
      report([
        concert({ title: "a", price: "Free" }),
        concert({ title: "b", price: "Free (donations welcome)" }),
        concert({ title: "c", price: "Donations only" }),
        concert({ title: "d", price: "$0" }),
        concert({ title: "e", price: "No charge" }),
        concert({ title: "f", price: "$10 (students free)" }),
        concert({ title: "g", price: "$25–$80" }),
        concert({ title: "h", price: null, free: true }),
      ]),
    );
    const found = await searchConcerts(client, { city: "San Jose" });
    expect(Object.fromEntries(found.map((c) => [c.title, c.free]))).toEqual({
      a: true, b: true, c: true, d: true, e: true, f: false, g: false, h: true,
    });
  });

  it("doesn't ask the model to verify the place (that's done before, for free)", async () => {
    const { client, create } = fakeClient(report([]));
    await searchConcerts(client, { city: "Denver" });
    const { tools, system } = create.mock.calls[0][0];
    expect(tools[1].input_schema.required).toEqual(["concerts"]);
    expect(system).not.toContain("place_found");
  });

  it("sends the place as the search location", async () => {
    const { client, create } = fakeClient(report([]));
    await searchConcerts(client, {
      city: "Denver", region: "Colorado", country: "US", timezone: "America/Denver",
    });
    const { tools, messages } = create.mock.calls[0][0];
    expect(tools[0].user_location).toEqual({
      type: "approximate", city: "Denver", region: "Colorado", country: "US",
      timezone: "America/Denver",
    });
    expect(messages[0].content).toContain("Denver, Colorado, US");
  });

  it("continues a paused turn until the report arrives", async () => {
    const searching = [{ type: "server_tool_use", id: "s1", name: "web_search", input: {} }];
    const { client, create } = fakeClient(
      response(searching, "pause_turn"),
      report([concert()]),
    );
    const found = await searchConcerts(client, { city: "San Jose" });
    expect(found).toHaveLength(1);
    expect(create).toHaveBeenCalledTimes(2);
    const resent = create.mock.calls[1][0].messages;
    expect(resent.at(-1)).toEqual({ role: "assistant", content: searching });
  });

  it("asks once for the report, then gives up with no results", async () => {
    const chat = [{ type: "text", text: "Here are some concerts..." }];
    const { client, create } = fakeClient(
      response(chat, "end_turn"),
      response(chat, "end_turn"),
    );
    expect(await searchConcerts(client, { city: "San Jose" })).toEqual([]);
    expect(create).toHaveBeenCalledTimes(2);
    // The one nudge (the messages array is shared, so check its contents).
    const asks = create.mock.calls[1][0].messages.filter(
      (m: { role: string }) => m.role === "user",
    );
    expect(asks).toHaveLength(2);
    expect(asks[1].content).toContain("report_concerts");
  });

  it("returns nothing on a refusal", async () => {
    const { client, create } = fakeClient(response([], "refusal"));
    expect(await searchConcerts(client, { city: "San Jose" })).toEqual([]);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
