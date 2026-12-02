import { setProjectAnnotations } from "@storybook/react-vite";
import preview from "./.storybook/preview.tsx";

// Stories rendered in tests get the decorators of Storybook's preview.
setProjectAnnotations(preview);

// jsdom has no scrolling; the router restores the scroll position on navigation.
window.scrollTo = () => {};

// jsdom has no layout; Radix measures some controls (the checkbox) with it.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
