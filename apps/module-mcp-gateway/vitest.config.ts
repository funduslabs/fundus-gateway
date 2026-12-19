import { MODULE_TESTS } from "@fundusstack/module-sdk/playwright";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    // The module tests are Playwright's (`playwright.config.ts`).
    exclude: [...configDefaults.exclude, MODULE_TESTS],
    // The console flows click through several pages; under the parallel load of `pnpm test` they take seconds.
    testTimeout: 20_000,
  },
});
