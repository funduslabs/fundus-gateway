// oxlint-disable-next-line import/no-unassigned-import -- the host's design system styles, for stories only
import "@funduslabs/ui/styles.css";
import type { Preview } from "@storybook/react-vite";
import { ConsoleTestProvider, type ConsoleTestProviderProps } from "../src/testing/ConsoleTestProvider.tsx";

/**
 * Every story renders inside what the host gives a page: a query client and
 * a test platform, configured per story with `parameters.platform`
 * (permissions, language, `fetch`). The remote itself ships no CSS; the
 * stylesheet stands in for the host's.
 */
const preview: Preview = {
  decorators: [
    (Story, { parameters }) => (
      <ConsoleTestProvider {...(parameters["platform"] as ConsoleTestProviderProps | undefined)}>
        <Story />
      </ConsoleTestProvider>
    ),
  ],
};

export default preview;
