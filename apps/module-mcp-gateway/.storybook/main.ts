import type { StorybookConfig } from "@storybook/react-vite";

/**
 * Stories of the console's pages, rendered without the host: each gets the
 * test platform of `@funduslabs/module-sdk/testing` (see `preview.tsx`).
 */
const config: StorybookConfig = {
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-a11y"],
  framework: "@storybook/react-vite",
  core: { disableTelemetry: true },
};

export default config;
