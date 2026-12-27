// oxlint-disable-next-line import/no-unassigned-import -- the host's design system styles, for stories only
import "@fundusstack/module-sdk/styles/styles.css";
import { mockApiLoader } from "@fundusstack/module-sdk/fakes";
import type { Preview } from "@storybook/react-vite";
import type { IConsoleTestProviderProps as ConsoleTestProviderProps } from "../test/fixtures/interfaces/IConsoleTestProviderProps.ts";
import { ConsoleTestProvider } from "../test/fixtures/providers/ConsoleTestProvider.tsx";

/**
 * Every story answers its API requests with MSW's handlers of
 * `parameters.mockApi.handlers` (`mockApiLoader`). A page's story renders
 * inside what the host gives a page: a query client and a test platform,
 * configured per story with `parameters.platform` (permissions, language,
 * initial path). A route's story (`parameters.route`) mounts the module
 * configuration itself. The module ships no CSS; the stylesheet stands in
 * for the host's.
 */
const preview: Preview = {
  loaders: [mockApiLoader],
  decorators: [
    (Story, { parameters }) =>
      parameters["route"] === undefined ? (
        <ConsoleTestProvider {...(parameters["platform"] as ConsoleTestProviderProps | undefined)}>
          <Story />
        </ConsoleTestProvider>
      ) : (
        <Story />
      ),
  ],
};

export default preview;
