import type { Page } from "playwright/test";

/**
 * Keeps every dialog on the page while it closes: its closing animation
 * stands still, so it never ends. A test can then click in a closing dialog,
 * as the second click of a double click does.
 * @param page The test's page, with a story open.
 */
export async function holdClosingDialogs(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '[data-state="closed"] { animation-play-state: paused !important; }',
  });
}
