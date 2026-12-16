import { composeStories } from "@storybook/react-vite";
import { act, cleanup, render, screen } from "@testing-library/react";
import axe from "axe-core";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it } from "vitest";

/**
 * Every story is a test: with its loaders run (MSW's handlers), it must
 * render its page heading, and axe must find no WCAG 2.2 AA violations. Colour contrast cannot be measured in jsdom;
 * the Storybook a11y panel checks it in a real browser.
 */
const modules = import.meta.glob<Parameters<typeof composeStories>[0]>("./**/*.stories.tsx", {
  eager: true,
});

afterEach(cleanup);

for (const [path, module] of Object.entries(modules)) {
  // oxlint-disable-next-line vitest/valid-title -- titles are the story file paths
  describe(path, () => {
    for (const [name, Story] of Object.entries(
      composeStories(module) as Record<string, ComponentType & { load(): Promise<void> }>,
    )) {
      it(`${name} renders accessibly`, async () => {
        await Story.load();
        // Route stories suspend until the module is registered, German texts until they are loaded.
        await act(async () => {
          render(<Story />);
        });
        await screen.findByRole("heading", { level: 1 });
        const { violations } = await axe.run(document.body, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"],
          },
          rules: { "color-contrast": { enabled: false }, region: { enabled: false } },
        });
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(", ")}`)).toEqual([]);
      });
    }
  });
}
