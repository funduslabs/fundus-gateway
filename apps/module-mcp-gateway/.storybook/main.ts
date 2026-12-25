import { mockServiceWorker } from "@fundusstack/module-sdk/storybook";
import type { StorybookConfig } from "@storybook/react-vite";
import { mergeConfig } from "vite";

/**
 * Stories of the console's pages and routes, rendered without the host:
 * each gets the test platform of `@fundusstack/module-sdk/testing` (see
 * `preview.tsx`) and its API from MSW, whose worker `mockServiceWorker()`
 * serves.
 */
const config: StorybookConfig = {
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-a11y"],
  framework: "@storybook/react-vite",
  core: { disableTelemetry: true },
  viteFinal: (vite) =>
    mergeConfig(vite, {
      // The stories show the guided tour, which releases leave out until its texts are approved.
      define: { "globalThis.isTourOffered": "true" },
      plugins: [mockServiceWorker()],
    }),
};

export default config;
