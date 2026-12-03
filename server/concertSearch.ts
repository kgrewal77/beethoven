import Anthropic from "@anthropic-ai/sdk";

// Server-only: runs in the Vite dev/preview server (and later a serverless
// function). Never import this from src/ — it needs ANTHROPIC_API_KEY.

export type Place = {
  city: string;
  region?: string;
  /** 2-letter ISO country code */
  country?: string;
};

/** The model couldn't identify the place as a real city or town. */
export class UnknownPlaceError extends Error {}

export type FoundConcert = {
  title: string;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM, 24h, local
  venue: string;
  city: string;
  performers: string;
  program: string[];
  free: boolean;
  price: string | null;
  community: boolean;
  url: string;
};

const MODEL = "claude-haiku-5-5";
const MAX_SEARCHES = 5; // $10 / 1,000 searches → at most $0.05 in search fees
const MAX_ROUNDS = 4; // pause_turn continuations + one nudge

const nullable = (type: string) => ({ type: [type, "null"] });

// Claude finishes by calling this tool; its input is our result. Using a
// strict tool (not output_config.format) because web search adds citations,
// which structured outputs reject.
const reportTool: Anthropic.Tool = {
  name: "report_concerts",
  description:
    "Report the final list of concerts found. Call exactly once, after searching.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      place_found: {
        type: "boolean",
        description:
          "False if the given place isn't a real city or town you can identify (gibberish, a typo you can't resolve, not a place)",
      },
      concerts: {
        type: "array",
        items: {
          type: "object",
          properties: {
            title: { type: "string" },
            date: { type: "string", description: "YYYY-MM-DD" },
            time: { ...nullable("string"), description: "HH:MM 24h local, or null" },
            venue: { type: "string" },
            city: { type: "string" },
            performers: { type: "string" },
            program: {
              type: "array",
              items: { type: "string" },
              description: "Works on the program, Beethoven first",
            },
            free: {
              type: "boolean",
              description:
                "Free admission (donations OK). True whenever the listing shows 'Free' anywhere, including as its price",
            },
            price: {
              ...nullable("string"),
              description: "e.g. '$25–$80', 'Free', or null if not stated",
            },
            community: {
              type: "boolean",
              description:
                "School, university, youth, amateur, church, library or charity event",
            },
            url: { type: "string", description: "Page where this event is listed" },
          },
          required: [
            "title", "date", "time", "venue", "city", "performers",
            "program", "free", "price", "community", "url",
          ],
          additionalProperties: false,
        },
      },
    },
    required: ["place_found", "concerts"],
    additionalProperties: false,
  },
};

const SYSTEM = `You find upcoming live concerts that include music by Ludwig van Beethoven.

Search the web, then call report_concerts once with what you found.

If the place isn't a real city or town you can identify, don't search: call report_concerts right away with place_found false and an empty list. Otherwise place_found is true, even when no concerts are found.

Priorities:
- Free and community events matter most: school and university ensembles, youth orchestras, community and amateur groups, church concerts, library series, charity benefits. Search specifically for these.
- Also include professional orchestras and recitals.
- Only events within about 50 km of the given place, from today through the next 90 days.
- Only include an event if a search result actually lists it with a date. Never invent or guess events, dates or venues. url must be the page that lists it.
- The program must include at least one Beethoven work.
- free = true if the listing says free admission, free entry, free event, donations only, or shows "Free" as the price. Otherwise false. Free and community are independent: an event can be both.

Return up to 12 events. An empty list is fine if nothing qualifies.`;

// The model sometimes puts "Free" in price but leaves free false. Only when
// the price itself is free ("Free (donations welcome)"), not "$10 (students free)".
const FREE_PRICE = /^\s*(?:free\b|no charge\b|donations?\b|\$0(?:\.00)?\b)/i;
const normalize = (c: FoundConcert): FoundConcert =>
  c.price && FREE_PRICE.test(c.price) ? { ...c, free: true } : c;

const isFoundConcert = (c: FoundConcert, today: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(c.date) &&
  c.date >= today &&
  /^https?:\/\//.test(c.url);

export const searchConcerts = async (
  client: Anthropic,
  place: Place,
): Promise<FoundConcert[]> => {
  const today = new Date().toISOString().slice(0, 10);
  const where = [place.city, place.region, place.country].filter(Boolean).join(", ");

  const webSearch: Anthropic.WebSearchTool20250305 = {
    type: "web_search_20250305",
    name: "web_search",
    max_uses: MAX_SEARCHES,
    user_location: {
      type: "approximate",
      city: place.city,
      ...(place.region && { region: place.region }),
      ...(place.country && { country: place.country }),
    },
  };

  const messages: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: `Today is ${today}. Find Beethoven concerts near ${where}.`,
    },
  ];
  let nudged = false;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: "low" },
      system: SYSTEM,
      tools: [webSearch, reportTool],
      messages,
    });

    const report = response.content.find(
      (b): b is Anthropic.ToolUseBlock =>
        b.type === "tool_use" && b.name === reportTool.name,
    );
    if (report) {
      const { place_found, concerts } = report.input as {
        place_found: boolean;
        concerts: FoundConcert[];
      };
      if (!place_found) throw new UnknownPlaceError(place.city);
      return concerts.filter((c) => isFoundConcert(c, today)).map(normalize);
    }

    if (response.stop_reason === "refusal") return [];
    if (response.stop_reason === "max_tokens") break;

    messages.push({ role: "assistant", content: response.content });

    // Server-side search loop paused: re-send as-is and it resumes.
    if (response.stop_reason === "pause_turn") continue;

    // Ended without reporting: ask once for the tool call.
    if (nudged) break;
    nudged = true;
    messages.push({
      role: "user",
      content: "Call report_concerts now with the events you found.",
    });
  }
  return [];
};
