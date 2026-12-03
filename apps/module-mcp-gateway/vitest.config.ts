import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // The console flows click through several pages; under the parallel load of `pnpm test` they take seconds.
    testTimeout: 20_000,
  },
});
