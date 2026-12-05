// Feature flags: try a change on the live site before it's on for everyone.
//
// Add a flag to DEFAULTS (off = today's behaviour), then check it where the
// change lives: `if (flag("my-flag")) …`. Each flag resolves, first match wins:
//   1. the address: ?flags=my-flag turns it on, ?flags=-my-flag off; several
//      comma-separated. Remembered in this browser (localStorage) until
//      ?flags=reset, so it survives navigation and reloads.
//   2. the build: VITE_FLAGS="my-flag,-other" (same format; the FLAGS
//      repository variable, passed to the build by the workflow and
//      Dockerfile), to turn a flag on for everyone without a code change.
//   3. DEFAULTS below.
// Flags are read once per page load. Remove a flag (and its old code path)
// once its change is permanent.

const DEFAULTS = {
  // "my-flag": false,
} satisfies Record<string, boolean>;

export type Flag = keyof typeof DEFAULTS;

const STORAGE_KEY = "flags";

/** "a,-b" → { a: true, b: false }. Unknown names are kept (harmless). */
export const parseFlags = (text: string): Record<string, boolean> => {
  const out: Record<string, boolean> = {};
  for (const raw of text.split(",")) {
    const item = raw.trim().toLowerCase();
    if (!item || item === "reset") continue;
    if (item.startsWith("-")) out[item.slice(1)] = false;
    else out[item] = true;
  }
  return out;
};

/**
 * Resolves every flag from its sources (pure, for tests): address overrides
 * beat saved ones, which beat the build, which beats the default.
 */
export const resolveFlags = (
  defaults: Record<string, boolean>,
  sources: { query?: string | null; saved?: string | null; build?: string | null },
) => {
  const reset = !!sources.query?.split(",").some((s) => s.trim().toLowerCase() === "reset");
  let saved: Record<string, boolean> = {};
  if (!reset && sources.saved) {
    try {
      const parsed = JSON.parse(sources.saved);
      if (parsed && typeof parsed === "object") saved = parsed;
    } catch {
      // ignore a corrupt entry
    }
  }
  const overrides = { ...saved, ...(sources.query ? parseFlags(sources.query) : {}) };
  const build = sources.build ? parseFlags(sources.build) : {};
  const values: Record<string, boolean> = {};
  for (const [name, fallback] of Object.entries(defaults)) {
    values[name] = overrides[name] ?? build[name] ?? fallback;
  }
  return { values, overrides, reset };
};

const load = () => {
  if (typeof window === "undefined") return { ...DEFAULTS } as Record<string, boolean>;
  const query = new URLSearchParams(location.search).get("flags");
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {
    // storage blocked: address flags still work for this page
  }
  const { values, overrides, reset } = resolveFlags(DEFAULTS, {
    query,
    saved,
    build: import.meta.env.VITE_FLAGS,
  });
  try {
    if (reset) localStorage.removeItem(STORAGE_KEY);
    if (query !== null && Object.keys(overrides).length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
    }
  } catch {
    // storage blocked
  }
  return values;
};

const values = load();

/** Whether `name` is on for this visit. */
export const flag = (name: Flag): boolean => values[name] ?? DEFAULTS[name];
