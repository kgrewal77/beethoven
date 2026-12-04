// Deep merge used for translations: English decides the shape. Plain code
// with no browser-only imports, so the build can use it too.

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * `override` laid over `base`, key by key. Missing keys, and values of the
 * wrong kind, fall back to `base`. Lists are replaced whole.
 */
export const mergeContent = <T>(base: T, override: unknown): T => {
  if (isObject(base)) {
    if (!isObject(override)) return base;
    const merged: Record<string, unknown> = { ...base };
    for (const key of Object.keys(base)) {
      if (key in override) merged[key] = mergeContent(base[key], override[key]);
    }
    return merged as T;
  }
  if (Array.isArray(base)) return (Array.isArray(override) ? override : base) as T;
  return (typeof override === typeof base ? override : base) as T;
};
