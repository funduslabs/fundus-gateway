import { setupMockApi } from "@fundusstack/module-sdk/vitest";
import { setProjectAnnotations } from "@storybook/react-vite";
import { configure } from "@testing-library/react";
import preview from "./.storybook/preview.tsx";

// Stories rendered in tests get the decorators of Storybook's preview.
setProjectAnnotations(preview);

// MSW's server answers the stories' `parameters.mockApi.handlers`; an unanswered request below `/api/` fails.
setupMockApi();

// The first render of a test file loads its page lazily, which takes more than
// the default second on a CI runner with two CPUs.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no scrolling; the router restores the scroll position on navigation.
window.scrollTo = () => {};

// jsdom has no layout; Radix measures some controls (the checkbox) with it.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
