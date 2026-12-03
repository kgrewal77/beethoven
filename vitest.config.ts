import { defineConfig } from "vitest/config";

// Separate from vite.config.ts so tests don't load the dev-server plugins or
// copy .env.local credentials into process.env. Tests cover app logic only
// (no browser/DOM), so plain Node is enough.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts"],
    environment: "node",
    restoreMocks: true,
    unstubGlobals: true,
  },
});
